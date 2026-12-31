import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { buildGraph, neighborhoodOf, type Graph, type GraphEdge, type GraphNode } from '../core/graph';
import { layOutGraph, makeRoomForNames, type GraphLayout, type GraphPoint } from '../core/graphLayout';
import { centerOf, fitInto, zoomAt, zoomFactorOf, type GraphTransform } from './graphTransform';
import { isHandledByInputMethod } from './inputMethod';
import { LEVELS } from './level';
import { useReader } from './ReaderContext';

const NAMES_SHOWN_FROM_SCALE = 0.8;
const SMALLEST_DOT_RATIO = 0.5;
const DRAG_THRESHOLD = 4;
const FADE = 'transition-opacity duration-150 ease-out motion-reduce:transition-none';

const EDGE_STYLES: Record<GraphEdge['kind'], { label: string; className: string; dashes?: string }> = {
  stated: { label: '上位・下位', className: 'stroke-muted' },
  inferred: { label: '上位・下位（推定）', className: 'stroke-muted', dashes: '3 3' },
  reference: { label: '参照', className: 'stroke-muted/60' },
};

type ShownGraphProps = { currentPath: string; isBehindPanel: boolean; onClose: () => void };

export function WholeGraph(props: ShownGraphProps) {
  const { workspace } = useReader();
  const graph = useMemo(() => buildGraph(workspace), [workspace]);
  const layout = useMemo(() => layOutGraph(graph), [graph]);
  return <GraphView {...props} graph={graph} layout={layout} label="文書のつながり" emphasizesLinked />;
}

export function LocalGraph(props: ShownGraphProps) {
  const { workspace } = useReader();
  const { currentPath } = props;
  const graph = useMemo(() => neighborhoodOf(buildGraph(workspace), currentPath), [workspace, currentPath]);
  const layout = useMemo(() => makeRoomForNames(layOutGraph(graph), nameWidthsOf(graph), 44 / NAMES_SHOWN_FROM_SCALE), [graph]);
  // - 目立たせるためにほかを薄くすると、どれも読んでいる文書とつながるのに、関係が無いように見える
  // - つながる文書の名前を、名前を消す倍率でも出すと、間隔が足りずに重なる
  return <GraphView {...props} graph={graph} layout={layout} label="この文書のつながり" emphasizesLinked={false} />;
}

/** 名前は、縮小しても画面の上の大きさが変わらないので、名前を出すいちばん小さい倍率でも重ならない幅にする。 */
function nameWidthsOf({ nodes }: Graph): Map<string, number> {
  const widthOnScreen = (label: string) => [...label].reduce((width, character) => width + (character > '\u00ff' ? 11 : 7), 0);
  return new Map(nodes.map(({ path, label }) => [path, widthOnScreen(label) / NAMES_SHOWN_FROM_SCALE]));
}

type GraphViewProps = ShownGraphProps & { graph: Graph; layout: GraphLayout; label: string; emphasizesLinked: boolean };

function GraphView({ graph, layout, label, emphasizesLinked, currentPath, isBehindPanel, onClose }: GraphViewProps) {
  const { openDocument } = useReader();
  const area = useRef<SVGSVGElement>(null);
  const [transform, setTransform] = useState<GraphTransform | null>(null);
  const { grabbedAt, grab, wasDragged } = useDrag((dx, dy) => setTransform((current) => current && { ...current, x: current.x + dx, y: current.y + dy }));

  const showWhole = useEffectEvent(() => {
    if (area.current) setTransform(fitInto(area.current.getBoundingClientRect(), [...layout.values()]));
  });
  // 文書が増減すると配置が変わり、見ていた場所に点が残るとは限らない
  const documentPaths = graph.nodes.map(({ path }) => path).join('\n');
  useLayoutEffect(() => showWhole(), [documentPaths]);

  // React の onWheel では preventDefault が効かず、ブラウザ自身の拡大を止められない
  useEffect(() => {
    const element = area.current;
    if (!element) return;
    const zoom = (event: WheelEvent) => {
      event.preventDefault();
      const { left, top } = element.getBoundingClientRect();
      const pointer = { x: event.clientX - left, y: event.clientY - top };
      setTransform((current) => current && zoomAt(current, pointer, zoomFactorOf(event)));
    };
    // Safari は、これを止めないと、ピンチでページ全体を拡大し、wheel を届けない
    const keepPageSize = (event: Event) => event.preventDefault();
    element.addEventListener('wheel', zoom, { passive: false });
    element.addEventListener('gesturestart', keepPageSize);
    return () => {
      element.removeEventListener('wheel', zoom);
      element.removeEventListener('gesturestart', keepPageSize);
    };
  }, []);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || isBehindPanel || isHandledByInputMethod(event)) return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  return (
    <section aria-label={label} className="absolute inset-0 z-5 bg-surface select-none print:hidden">
      <svg ref={area} className={`size-full touch-none ${grabbedAt ? 'cursor-grabbing **:cursor-grabbing' : 'cursor-grab'}`} onPointerDown={grab}>
        {transform && (
          <g transform={`translate(${transform.x} ${transform.y}) scale(${transform.scale})`}>
            <Marks
              graph={graph}
              layout={layout}
              currentPath={currentPath}
              scale={transform.scale}
              emphasizesLinked={emphasizesLinked}
              onOpen={(path) => {
                if (!wasDragged()) openDocument(path);
              }}
            />
          </g>
        )}
      </svg>
      <Legend />
    </section>
  );
}

function useDrag(onMove: (dx: number, dy: number) => void) {
  const [grabbedAt, setGrabbedAt] = useState<GraphPoint | null>(null);
  const hasDragged = useRef(false);
  const moveBy = useEffectEvent(onMove);

  // pointer capture を使うと、click が、押した点ではなく capture した要素に届く
  useEffect(() => {
    if (!grabbedAt) return;
    let last = grabbedAt;
    const stop = () => setGrabbedAt(null);
    const release = ({ isPrimary }: PointerEvent) => {
      if (isPrimary) stop();
    };
    const move = ({ isPrimary, buttons, clientX: x, clientY: y }: PointerEvent) => {
      if (!isPrimary) return;
      // メニューが開いたときや、ほかのボタンも押しているときは、離した知らせが届かないことがある
      if (!(buttons & 1)) return stop();
      if (!hasDragged.current && Math.hypot(x - last.x, y - last.y) < DRAG_THRESHOLD) return;
      hasDragged.current = true;
      moveBy(x - last.x, y - last.y);
      last = { x, y };
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    };
  }, [grabbedAt]);

  return {
    grabbedAt,
    grab: ({ isPrimary, button, ctrlKey, clientX: x, clientY: y }: ReactPointerEvent) => {
      if (!isPrimary) return;
      hasDragged.current = false;
      // macOS の Control+クリックは、左ボタンのまま、コンテキストメニューを開く
      if (button !== 0 || ctrlKey) return;
      setGrabbedAt({ x, y });
    },
    /** 離した直後の click からも、ドラッグの終わりかどうかが分かる。 */
    wasDragged: () => hasDragged.current,
  };
}

type MarksProps = { graph: Graph; layout: GraphLayout; currentPath: string; scale: number; emphasizesLinked: boolean; onOpen: (path: string) => void };

function Marks({ graph: { nodes, edges }, layout, currentPath, scale, emphasizesLinked, onOpen }: MarksProps) {
  const [pointed, setPointed] = useState<string | null>(null);
  // 開くときの動きの class を残すと、開いたままの文書の変更で並び順が変わった点・線・名前が、動きをやり直す
  // - 外すのは名前の動きの終わりなので、点の動きがそれより後に終わる時間にすると、途中の点が最後の位置へ跳ぶ
  const [isOpening, setIsOpening] = useState(true);
  const settle = isOpening ? 'graph-settle' : '';
  // 乗せている間に文書が消えると、離れた知らせが届かない
  const hovered = nodes.some(({ path }) => path === pointed) ? pointed : null;
  const isEmphasizing = emphasizesLinked && hovered !== null;
  const lit = new Set(isEmphasizing ? neighborhoodOf({ nodes, edges }, hovered).nodes.map(({ path }) => path) : []);
  const isLit = ({ source, target }: GraphEdge) => lit.has(source) && lit.has(target);
  const currentLast = nodes
    .flatMap((node) => {
      const point = layout.get(node.path);
      return point ? [{ node, isCurrent: node.path === currentPath, radius: radiusOf(node), ...point }] : [];
    })
    .sort((a, b) => Number(a.isCurrent) - Number(b.isCurrent));
  const center = centerOf([...layout.values()]);
  const fromCenter = ({ x, y }: GraphPoint) => Math.hypot(x - center.x, y - center.y);
  const outward = [...currentLast].sort((a, b) => fromCenter(a) - fromCenter(b));
  const delayOf = new Map(outward.map(({ node }, index) => [node.path, (index / outward.length) * 600]));
  const isReference = ({ kind }: GraphEdge) => kind === 'reference';
  const referencesFirst = [...edges.filter(isReference), ...edges.filter((edge) => !isReference(edge))];
  const unclampedDotRatio = Math.sqrt(scale);
  const dotRatio = Math.max(unclampedDotRatio, SMALLEST_DOT_RATIO);
  const dotScale = dotRatio / scale;
  const nameState = (path: string) => {
    if (path === hovered) return 'translate-y-1';
    if (lit.has(path)) return '';
    if (scale < NAMES_SHOWN_FROM_SCALE) return 'opacity-0';
    return isEmphasizing ? 'opacity-15' : '';
  };

  return (
    <>
      {referencesFirst.map((edge) => {
        const from = layout.get(edge.source);
        const to = layout.get(edge.target);
        const { className, dashes } = EDGE_STYLES[edge.kind];
        return (
          <line
            key={`${edge.source}\n${edge.target}`}
            x1={from?.x}
            y1={from?.y}
            x2={to?.x}
            y2={to?.y}
            className={`${settle} ${className} ${FADE} ${isEmphasizing && !isLit(edge) ? 'opacity-25' : ''}`}
            strokeDasharray={dashes}
            vectorEffect="non-scaling-stroke"
          />
        );
      })}
      {currentLast.map(({ node, isCurrent, radius, x, y }) => (
        <g
          key={node.path}
          className={isOpening ? 'graph-spiral' : undefined}
          style={isOpening ? { animationDelay: `${delayOf.get(node.path)}ms`, transformOrigin: `${center.x}px ${center.y}px` } : undefined}
        >
          <g
            className={`${FADE} ${isEmphasizing && !lit.has(node.path) ? 'opacity-25' : ''}`}
            transform={`translate(${x} ${y}) scale(${dotScale})`}
          >
            {isCurrent && (
              <circle r={radius + 4} className="fill-none stroke-accent" strokeWidth="2" vectorEffect="non-scaling-stroke" pointerEvents="none" />
            )}
            {/* 縮小した点にもポインターを乗せやすいように、見えない縁でも受ける。縁が太いままだと、混んだ図で隣の点を覆う */}
            <circle
              data-path={node.path}
              r={radius}
              className={`cursor-pointer fill-current stroke-transparent ${colorOf(node)}`}
              strokeWidth={(10 * unclampedDotRatio) / dotRatio}
              vectorEffect="non-scaling-stroke"
              pointerEvents="all"
              onPointerEnter={() => setPointed(node.path)}
              onPointerLeave={() => setPointed(null)}
              onClick={() => onOpen(node.path)}
            >
              <title>{node.path}</title>
            </circle>
          </g>
        </g>
      ))}
      {currentLast.map(({ node, radius, x, y }) => (
        <g
          key={node.path}
          className={`${settle} pointer-events-none`}
          transform={`translate(${x} ${y + radius * dotScale}) scale(${1 / scale})`}
          onAnimationEnd={() => setIsOpening(false)}
        >
          <text
            y="15"
            textAnchor="middle"
            strokeWidth="3"
            strokeLinejoin="round"
            className={`fill-ink stroke-surface text-[11px] transition-[opacity,translate] duration-150 ease-out [paint-order:stroke] motion-reduce:transition-none ${nameState(node.path)}`}
          >
            {node.label}
          </text>
        </g>
      ))}
    </>
  );
}

function colorOf({ kind, level }: GraphNode): string {
  if (kind === 'document') return 'text-document';
  return level ? LEVELS[level].color : 'text-muted';
}

function radiusOf({ degree }: GraphNode): number {
  return 4 + Math.sqrt(degree) * 1.6;
}

function Legend() {
  return (
    <ul className="pointer-events-none absolute bottom-3 left-4 flex gap-4 bg-surface text-xs text-muted">
      {Object.values(EDGE_STYLES).map(({ label, className, dashes }) => (
        <li key={label} className="flex items-center gap-1.5">
          <svg width="22" height="2" aria-hidden>
            <line x2="22" y1="1" y2="1" className={className} strokeDasharray={dashes} />
          </svg>
          {label}
        </li>
      ))}
    </ul>
  );
}
