import { useMemo, useState } from 'react';
import { buildGraph, neighborhoodOf, type Graph, type GraphEdge, type GraphNode } from '../core/graph';
import { layOutGraph, makeRoomForNames, type GraphLayout, type GraphPoint } from '../core/graphLayout';
import { centerOf, fitInto } from './figureTransform';
import { LEVELS } from './level';
import { useMessages } from './MessagesContext';
import { useReader } from './ReaderContext';
import { useCloseOnEscape } from './useCloseOnEscape';
import { usePanAndZoom } from './usePanAndZoom';

const NAMES_SHOWN_FROM_SCALE = 0.8;
const SMALLEST_DOT_RATIO = 0.5;
const FADE = 'transition-opacity duration-150 ease-out motion-reduce:transition-none';

const EDGE_STYLES: Record<GraphEdge['kind'], { messageKey: 'parentAndChild' | 'reference'; className: string; dashes?: string }> = {
  hierarchy: { messageKey: 'parentAndChild', className: 'stroke-muted' },
  reference: { messageKey: 'reference', className: 'stroke-muted/60', dashes: '3 3' },
};

type ShownGraphProps = { currentPath: string; isBehindPanel: boolean; onClose: () => void };

export function WholeGraph(props: ShownGraphProps) {
  const messages = useMessages();
  const { workspace } = useReader();
  const graph = useMemo(() => buildGraph(workspace), [workspace]);
  const layout = useMemo(() => layOutGraph(graph), [graph]);
  return <GraphView {...props} graph={graph} layout={layout} label={messages.linksAmongDocuments} emphasizesLinked />;
}

export function LocalGraph(props: ShownGraphProps) {
  const messages = useMessages();
  const { workspace } = useReader();
  const { currentPath } = props;
  const graph = useMemo(() => neighborhoodOf(buildGraph(workspace), currentPath), [workspace, currentPath]);
  const layout = useMemo(() => makeRoomForNames(layOutGraph(graph), nameWidthsOf(graph), 44 / NAMES_SHOWN_FROM_SCALE), [graph]);
  // - 目立たせるためにほかを薄くすると、どれも読んでいる文書とつながるのに、関係が無いように見える
  // - つながる文書の名前を、名前を消す倍率でも出すと、間隔が足りずに重なる
  return <GraphView {...props} graph={graph} layout={layout} label={messages.linksOfDocument} emphasizesLinked={false} />;
}

/** 名前は、縮小しても画面の上の大きさが変わらないので、名前を出すいちばん小さい倍率でも重ならない幅にする。 */
function nameWidthsOf({ nodes }: Graph): Map<string, number> {
  const widthOnScreen = (label: string) => [...label].reduce((width, character) => width + (character > '\u00ff' ? 11 : 7), 0);
  return new Map(nodes.map(({ path, label }) => [path, widthOnScreen(label) / NAMES_SHOWN_FROM_SCALE]));
}

type GraphViewProps = ShownGraphProps & { graph: Graph; layout: GraphLayout; label: string; emphasizesLinked: boolean };

function GraphView({ graph, layout, label, emphasizesLinked, currentPath, isBehindPanel, onClose }: GraphViewProps) {
  const { openDocument } = useReader();
  // 文書が増減すると配置が変わり、見ていた場所に点が残るとは限らない
  const documentPaths = graph.nodes.map(({ path }) => path).join('\n');
  const { area, transform, grabbedAt, grab, wasDragged } = usePanAndZoom<SVGSVGElement>((size) => fitInto(size, [...layout.values()]), documentPaths);
  useCloseOnEscape(isBehindPanel, onClose);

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
            />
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
  const messages = useMessages();
  return (
    <ul className="pointer-events-none absolute bottom-3 left-4 flex gap-4 bg-surface text-xs text-muted">
      {Object.values(EDGE_STYLES).map(({ messageKey, className, dashes }) => (
        <li key={messageKey} className="flex items-center gap-1.5">
          <svg width="22" height="2" aria-hidden>
            <line x2="22" y1="1" y2="1" className={className} strokeDasharray={dashes} />
          </svg>
          {messages[messageKey]}
        </li>
      ))}
    </ul>
  );
}
