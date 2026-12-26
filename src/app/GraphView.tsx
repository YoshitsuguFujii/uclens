import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { buildGraph, type Graph, type GraphEdge, type GraphNode } from '../core/graph';
import { layOutGraph, type GraphLayout, type GraphPoint } from '../core/graphLayout';
import { topOf } from '../core/model';
import { fitInto, zoomAt, zoomFactorOf, type GraphTransform } from './graphTransform';
import { isHandledByInputMethod } from './inputMethod';
import { LEVELS } from './level';
import { useReader } from './ReaderContext';

/** これより縮小すると、隣の点の名前と重なる。 */
const NAMES_SHOWN_FROM = 0.8;
const DRAG_THRESHOLD = 4;
const FADE = 'transition-opacity duration-150 ease-out motion-reduce:transition-none';

const EDGE_STYLES: Record<GraphEdge['kind'], { label: string; className: string; dashes?: string }> = {
  stated: { label: '上位・下位', className: 'stroke-muted' },
  inferred: { label: '推定', className: 'stroke-muted', dashes: '3 3' },
  reference: { label: '参照', className: 'stroke-(--tree-line)' },
};

type GraphViewProps = { currentPath: string; isBehindPanel: boolean; onClose: () => void };

export function GraphView({ currentPath, isBehindPanel, onClose }: GraphViewProps) {
  const { workspace, navigate } = useReader();
  const graph = useMemo(() => buildGraph(workspace), [workspace]);
  const layout = useMemo(() => layOutGraph(graph), [graph]);
  const area = useRef<SVGSVGElement>(null);
  const [transform, setTransform] = useState<GraphTransform>({ x: 0, y: 0, scale: 1 });
  const { grabbedAt, grab, wasDragged } = useDrag((dx, dy) => setTransform(({ x, y, scale }) => ({ x: x + dx, y: y + dy, scale })));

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
      setTransform((current) => zoomAt(current, pointer, zoomFactorOf(event)));
    };
    element.addEventListener('wheel', zoom, { passive: false });
    return () => element.removeEventListener('wheel', zoom);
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
        <g
          transform={`translate(${transform.x} ${transform.y}) scale(${transform.scale})`}
          style={{ '--dot-scale': transform.scale ** -0.5 } as CSSProperties}
        >
          <Marks
            graph={graph}
            layout={layout}
            currentPath={currentPath}
            showsNames={transform.scale >= NAMES_SHOWN_FROM}
            onOpen={(path) => {
              if (!wasDragged()) navigate(topOf(path));
            }}
          />
        </g>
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
    const move = ({ clientX: x, clientY: y }: PointerEvent) => {
      if (!isDragged.current && Math.hypot(x - last.x, y - last.y) < DRAG_THRESHOLD) return;
      isDragged.current = true;
      moveBy(x - last.x, y - last.y);
      last = { x, y };
    };
    const release = () => setGrabbedAt(null);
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
    grab: ({ button, clientX: x, clientY: y }: ReactPointerEvent) => {
      if (button !== 0) return;
      isDragged.current = false;
      setGrabbedAt({ x, y });
    },
    /** 離した直後の click からも、ドラッグの終わりかどうかが分かる。 */
    wasDragged: () => isDragged.current,
  };
}

type MarksProps = { graph: Graph; layout: GraphLayout; currentPath: string; showsNames: boolean; onOpen: (path: string) => void };

function Marks({ graph: { nodes, edges }, layout, currentPath, showsNames, onOpen }: MarksProps) {
  const [pointed, setPointed] = useState<string | null>(null);
  // 乗せている間に文書が消えると、離れた知らせが届かない
  const hovered = nodes.some(({ path }) => path === pointed) ? pointed : null;
  const isLit = (edge: GraphEdge) => edge.source === hovered || edge.target === hovered;
  const lit = new Set([hovered, ...edges.filter(isLit).flatMap(({ source, target }) => [source, target])]);
  const placed = nodes.flatMap((node) => {
    const point = layout.get(node.path);
    return point ? [{ node, radius: radiusOf(node), ...point }] : [];
  });
  const nameState = (path: string) => {
    if (path === hovered) return 'translate-y-1';
    if (lit.has(path)) return '';
    if (!showsNames) return 'opacity-0';
    return hovered === null ? '' : 'opacity-15';
  };

  return (
    <>
      {edges.map((edge) => {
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
      {placed.map(({ node, radius, x, y }) => (
        <g
          key={node.path}
          className={`${FADE} ${hovered !== null && !lit.has(node.path) ? 'opacity-25' : ''}`}
          style={{ transform: `translate(${x}px, ${y}px) scale(var(--dot-scale))` }}
        >
          {node.path === currentPath && (
            <circle r={radius + 4} className="fill-none stroke-accent" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          )}
          {/* 縮小した点にもポインターを乗せやすいように、見えない縁でも受ける */}
          <circle
            data-path={node.path}
            r={radius}
            className={`cursor-pointer fill-current stroke-transparent ${node.level ? LEVELS[node.level].color : 'text-document'}`}
            strokeWidth="10"
            vectorEffect="non-scaling-stroke"
            pointerEvents="all"
            onPointerEnter={() => setPointed(node.path)}
            onPointerLeave={() => setPointed(null)}
            onClick={() => onOpen(node.path)}
          />
        </g>
      ))}
      {placed.map(({ node, radius, x, y }) => (
        <g
          key={node.path}
          className="pointer-events-none"
          // --dot-scale を 2 回掛けると、図の倍率が打ち消され、名前はいつも同じ大きさになる
          style={{ transform: `translate(${x}px, ${y}px) scale(var(--dot-scale)) translateY(${radius}px) scale(var(--dot-scale))` }}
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
