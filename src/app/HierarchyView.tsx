import { useMemo } from 'react';
import { hierarchyAround } from '../core/hierarchy';
import { BOX_HEIGHT, layOutHierarchy, type HierarchyBox } from '../core/hierarchyLayout';
import { findUseCase } from '../core/workspace';
import { fitInto } from './graphTransform';
import { CurrentBox, NeighborBox } from './HierarchyMap';
import { useReader } from './ReaderContext';
import { useCloseOnEscape } from './useCloseOnEscape';
import { usePanAndZoom } from './usePanAndZoom';

const MARGIN = { x: 28, y: 28 };

type HierarchyViewProps = { currentPath: string; isBehindPanel: boolean; onClose: () => void };

export function HierarchyView({ currentPath, isBehindPanel, onClose }: HierarchyViewProps) {
  const { workspace } = useReader();
  const { boxes, lines, width, height } = useMemo(() => layOutHierarchy(hierarchyAround(workspace.relations, currentPath), currentPath), [workspace, currentPath]);
  const corners = [
    { x: 0, y: 0 },
    { x: width, y: height },
  ];
  const { area, transform, grabbedAt, grab, wasDragged } = usePanAndZoom<HTMLDivElement>((size) => fitInto(size, corners, MARGIN), boxes.map(({ node }) => node.path).join('\n'));
  useCloseOnEscape(isBehindPanel, onClose);

  return (
    <section aria-label="全体の階層" className="absolute inset-0 bg-surface select-none print:hidden">
      <div
        ref={area}
        // hidden だと、Tab で領域の外の UC に移ったときに、ブラウザが中身をずらす
        className={`size-full touch-none overflow-clip ${grabbedAt ? 'cursor-grabbing **:cursor-grabbing' : 'cursor-grab [&_button]:cursor-pointer'}`}
        onPointerDown={grab}
        onClickCapture={(event) => {
          if (wasDragged()) event.stopPropagation();
        }}
      >
        {transform && (
          <div className="relative origin-top-left" style={{ width, height, transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})` }}>
            <svg className="absolute inset-0 size-full" aria-hidden>
              {lines.map(({ isInferred, ...ends }, index) => (
                <line key={index} {...ends} className="stroke-muted" strokeWidth="1.3" strokeDasharray={isInferred ? '3 3' : undefined} />
              ))}
            </svg>
            {boxes.map((box, index) => (
              <UseCaseBox key={index} box={box} isCurrent={box.node.path === currentPath} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function UseCaseBox({ box: { node, x, y, width }, isCurrent }: { box: HierarchyBox; isCurrent: boolean }) {
  const { workspace } = useReader();
  const useCase = findUseCase(workspace, node.path);
  if (!useCase) return null;
  const place = { left: x, top: y, width, height: BOX_HEIGHT };
  return isCurrent ? <CurrentBox useCase={useCase} place={place} /> : <NeighborBox useCase={useCase} relation={node.relation} place={place} />;
}
