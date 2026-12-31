import { useMemo } from 'react';
import { hierarchyAround } from '../core/hierarchy';
import { BOX, layOutHierarchy, type HierarchyBox } from '../core/hierarchyLayout';
import { findUseCase } from '../core/workspace';
import { fitInto } from './figureTransform';
import { CurrentBox, OtherUseCaseBox } from './HierarchyMap';
import { useMessages } from './MessagesContext';
import { useReader } from './ReaderContext';
import { useCloseOnEscape } from './useCloseOnEscape';
import { usePanAndZoom } from './usePanAndZoom';

const MARGIN = { x: 28, y: 28 };

type HierarchyViewProps = { currentPath: string; isBehindPanel: boolean; onClose: () => void };

export function HierarchyView({ currentPath, isBehindPanel, onClose }: HierarchyViewProps) {
  const messages = useMessages();
  const { workspace } = useReader();
  const { boxes, lines, width, height } = useMemo(() => layOutHierarchy(hierarchyAround(workspace.relations, currentPath), currentPath), [workspace, currentPath]);
  const corners = [
    { x: 0, y: 0 },
    { x: width, y: height },
  ];
  const { area, transform, grabbedAt, grab, wasDragged } = usePanAndZoom<HTMLDivElement>((size) => fitInto(size, corners, MARGIN), boxes.map(({ node }) => node.path).join('\n'));
  useCloseOnEscape(isBehindPanel, onClose);

  return (
    <section aria-label={messages.wholeHierarchy} className="absolute inset-0 bg-surface select-none print:hidden">
      <div
        ref={area}
        // hidden だと、Tab で領域の外の UC に移ったときに、ブラウザが中身をずらす
        className={`size-full touch-none overflow-clip ${grabbedAt ? 'cursor-grabbing **:cursor-grabbing' : 'cursor-grab [&_button]:cursor-pointer'}`}
        onPointerDown={grab}
        onClickCapture={(event) => {
          // キーで選んだときの click は、前のドラッグの続きではない
          if (event.detail > 0 && wasDragged()) event.stopPropagation();
        }}
      >
        {transform && (
          <div className="relative origin-top-left" style={{ width, height, transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})` }}>
            <svg className="absolute inset-0 size-full" aria-hidden>
              {lines.map((line, index) => (
                <line key={index} {...line} className="stroke-muted" strokeWidth="1.3" />
              ))}
            </svg>
            {boxes.map((box, index) => (
              <UseCaseBox key={index} box={box} isCurrent={box.node.path === currentPath} onReturnToText={onClose} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function UseCaseBox({ box: { node, x, y, width }, isCurrent, onReturnToText }: { box: HierarchyBox; isCurrent: boolean; onReturnToText: () => void }) {
  const { workspace } = useReader();
  const useCase = findUseCase(workspace, node.path);
  if (!useCase) return null;
  const place = { left: x, top: y, width, height: BOX.height };
  return isCurrent ? <CurrentBox useCase={useCase} place={place} relation={node.relation} onReturnToText={onReturnToText} /> : <OtherUseCaseBox useCase={useCase} relation={node.relation} place={place} />;
}
