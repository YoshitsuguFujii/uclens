import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { buildGraph, type Graph, type GraphEdge, type GraphNode } from '../core/graph';
import { layOutGraph, type GraphLayout, type GraphPoint } from '../core/graphLayout';
import { fitInto, zoomAt, zoomFactorOf, type GraphTransform } from './graphTransform';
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

type GraphViewProps = { currentPath: string; isBehindPanel: boolean; onClose: () => void };

export function GraphView({ currentPath, isBehindPanel, onClose }: GraphViewProps) {
  const { workspace, openDocument } = useReader();
  const graph = useMemo(() => buildGraph(workspace), [workspace]);
  const layout = useMemo(() => layOutGraph(graph), [graph]);
  const area = useRef<SVGSVGElement>(null);
  const [transform, setTransform] = useState<GraphTransform | null>(null);
  const { grabbedAt, grab, wasDragged } = useDrag((dx, dy) => setTransform((current) => current && { ...current, x: current.x + dx, y: current.y + dy }));

  const showWhole = useEffectEvent(() => {
    if (area.current) setTransform(fitInto(area.current.getBoundingClientRect(), [...layout.values()]));
  });
  useLayoutEffect(() => showWhole(), []);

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
    <section aria-label="文書のつながり" className="absolute inset-0 z-5 bg-surface select-none print:hidden">
      <svg ref={area} className={`size-full touch-none ${grabbedAt ? 'cursor-grabbing **:cursor-grabbing' : 'cursor-grab'}`} onPointerDown={grab}>
        {transform && (
          <g transform={`translate(${transform.x} ${transform.y}) scale(${transform.scale})`}>
            <Marks
              graph={graph}
              layout={layout}
              currentPath={currentPath}
              scale={transform.scale}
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
  const isDragged = useRef(false);
  const moveBy = useEffectEvent(onMove);

  // pointer capture を使うと、click が、押した点ではなく capture した要素に届く
  useEffect(() => {
    if (!grabbedAt) return;
    let last = grabbedAt;
    const release = () => setGrabbedAt(null);
    const move = ({ buttons, clientX: x, clientY: y }: PointerEvent) => {
      // メニューが開いたときや、ほかのボタンも押しているときは、離した知らせが届かないことがある
      if (!(buttons & 1)) return release();
      if (!isDragged.current && Math.hypot(x - last.x, y - last.y) < DRAG_THRESHOLD) return;
      isDragged.current = true;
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
    grab: ({ button, ctrlKey, clientX: x, clientY: y }: ReactPointerEvent) => {
      isDragged.current = false;
      // macOS の Control+クリックは、左ボタンのまま、コンテキストメニューを開く
      if (button !== 0 || ctrlKey) return;
      setGrabbedAt({ x, y });
    },
    /** 離した直後の click からも、ドラッグの終わりかどうかが分かる。 */
    wasDragged: () => isDragged.current,
  };
}

type MarksProps = { graph: Graph; layout: GraphLayout; currentPath: string; scale: number; onOpen: (path: string) => void };

function Marks({ graph: { nodes, edges }, layout, currentPath, scale, onOpen }: MarksProps) {
  const [pointed, setPointed] = useState<string | null>(null);
  // 乗せている間に文書が消えると、離れた知らせが届かない
  const hovered = nodes.some(({ path }) => path === pointed) ? pointed : null;
  const isLit = (edge: GraphEdge) => edge.source === hovered || edge.target === hovered;
  const lit = new Set([hovered, ...edges.filter(isLit).flatMap(({ source, target }) => [source, target])]);
  const placed = nodes.flatMap((node) => {
    const point = layout.get(node.path);
    return point ? [{ node, radius: radiusOf(node), ...point }] : [];
  });
  const isReference = ({ kind }: GraphEdge) => kind === 'reference';
  const referencesFirst = [...edges.filter(isReference), ...edges.filter((edge) => !isReference(edge))];
  const shrunkRatio = Math.sqrt(scale);
  const dotRatio = Math.max(shrunkRatio, SMALLEST_DOT_RATIO);
  const dotScale = dotRatio / scale;
  const nameState = (path: string) => {
    if (path === hovered) return 'translate-y-1';
    if (lit.has(path)) return '';
    if (scale < NAMES_SHOWN_FROM_SCALE) return 'opacity-0';
    return hovered === null ? '' : 'opacity-15';
  };
  const dotGroup = ({ node, x, y }: (typeof placed)[number]) => ({
    className: `${FADE} ${hovered !== null && !lit.has(node.path) ? 'opacity-25' : ''}`,
    transform: `translate(${x} ${y}) scale(${dotScale})`,
  });
  const nameOf = ({ node, radius, x, y }: (typeof placed)[number], entrance = '') => (
    <g key={node.path} className="pointer-events-none" transform={`translate(${x} ${y + radius * dotScale}) scale(${1 / scale})`}>
      <text
        y="15"
        textAnchor="middle"
        strokeWidth="3"
        strokeLinejoin="round"
        className={`fill-ink stroke-surface text-[11px] transition-[opacity,translate] duration-150 ease-out [paint-order:stroke] motion-reduce:transition-none ${nameState(node.path)} ${entrance}`}
      >
        {node.label}
      </text>
    </g>
  );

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
            className={`${className} ${FADE} ${hovered !== null && !isLit(edge) ? 'opacity-25' : ''}`}
            strokeDasharray={dashes}
            vectorEffect="non-scaling-stroke"
          />
        );
      })}
      {placed.map((dot) => (
        <g key={dot.node.path} {...dotGroup(dot)}>
          {/* 縮小した点にもポインターを乗せやすいように、見えない縁でも受ける。縁が太いままだと、混んだ図で隣の点を覆う */}
          <circle
            data-path={dot.node.path}
            r={dot.radius}
            className={`cursor-pointer fill-current stroke-transparent ${colorOf(dot.node)}`}
            strokeWidth={(10 * shrunkRatio) / dotRatio}
            vectorEffect="non-scaling-stroke"
            pointerEvents="all"
            onPointerEnter={() => setPointed(dot.node.path)}
            onPointerLeave={() => setPointed(null)}
            onClick={() => onOpen(dot.node.path)}
          >
            <title>{dot.node.path}</title>
          </circle>
        </g>
      ))}
      {placed.filter(({ node }) => node.path === currentPath).map((dot) => (
        <g key={dot.node.path} {...dotGroup(dot)} pointerEvents="none">
          {/* 混んだ図では、輪がまわりの点と線に紛れるので、下に地の色を敷く */}
          {dotRatio > shrunkRatio && <circle r={dot.radius + 4} className="fill-none stroke-surface" strokeWidth="6" vectorEffect="non-scaling-stroke" />}
          <circle r={dot.radius + 4} className="fill-none stroke-accent" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </g>
      ))}
      {placed.map((dot) => nameOf(dot))}
      {/* 並べ替えて最後に描くと、名前が下へ動く途中が途切れるので、同じ名前を重ねて描く */}
      {placed.filter(({ node }) => node.path === hovered).map((dot) => nameOf(dot, 'starting:translate-y-0 starting:opacity-0'))}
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
