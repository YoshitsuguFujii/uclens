import type { CSSProperties } from 'react';
import { BOX, CURRENT_BOX, ROW_GAP, TWO_COLUMN_WIDTH, CONNECTOR_LENGTH } from '../core/hierarchyLayout';
import { topOf, type HierarchyRelation, type UseCase } from '../core/model';
import { groupNumbers } from '../core/numbering';
import { findUseCase } from '../core/workspace';
import type { Messages } from '../messages/messages';
import { LEVELS } from './level';
import { useMessages } from './MessagesContext';
import { TitleWithoutOrphan } from './TitleWithoutOrphan';
import { useReader } from './ReaderContext';

const CENTER = TWO_COLUMN_WIDTH / 2;

type Point = { x: number; y: number };
type Line = { from: Point; to: Point };
type Neighbor = { relation: HierarchyRelation; useCase: UseCase };
type Side = { boxes: (Neighbor & Point)[]; lines: Line[]; height: number };

type HierarchyMapProps = { current: UseCase; uppers: HierarchyRelation[]; lowers: HierarchyRelation[] };

export function HierarchyMap({ current, uppers, lowers }: HierarchyMapProps) {
  const { workspace } = useReader();
  const neighbors = (relations: HierarchyRelation[], end: 'upper' | 'lower') =>
    relations.flatMap((relation): Neighbor[] => {
      const useCase = findUseCase(workspace, relation[end]);
      return useCase ? [{ relation, useCase }] : [];
    });
  const above = layOut(neighbors(uppers, 'upper'), 'above', 0);
  const below = layOut(neighbors(lowers, 'lower'), 'below', above.height + CURRENT_BOX.height);

  return (
    <div className="relative" style={{ width: TWO_COLUMN_WIDTH, height: above.height + CURRENT_BOX.height + below.height }}>
      <svg className="absolute inset-0 size-full" aria-hidden>
        {[...above.lines, ...below.lines].map(({ from, to }, index) => (
          <line
            key={index}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            className="stroke-muted"
            strokeWidth="1.3"
          />
        ))}
      </svg>
      {[...above.boxes, ...below.boxes].map(({ relation, useCase, x, y }) => (
        <OtherUseCaseBox key={`${relation.upper}\n${relation.lower}`} relation={relation} useCase={useCase} place={{ ...BOX, left: x, top: y }} />
      ))}
      <CurrentBox useCase={current} place={{ ...CURRENT_BOX, left: CENTER - CURRENT_BOX.width / 2, top: above.height }} />
    </div>
  );
}

type CurrentBoxProps = { useCase: UseCase; place: CSSProperties; relation?: HierarchyRelation | null; onReturnToText?: () => void };

export function CurrentBox({ useCase, place, relation = null, onReturnToText }: CurrentBoxProps) {
  const messages = useMessages();
  const className = `absolute flex flex-col overflow-hidden rounded-lg border-2 border-current bg-surface px-2.5 py-1 ${useCase.level ? LEVELS[useCase.level].color : 'text-muted'}`;
  const text = <BoxText useCase={useCase} note={messages.reading} />;
  if (!onReturnToText) {
    return (
      <div className={className} style={place}>
        {text}
      </div>
    );
  }
  return (
    <button type="button" title={explanationOf(useCase, relation, messages)} className={className} style={place} onClick={onReturnToText}>
      {text}
    </button>
  );
}

export function OtherUseCaseBox({ relation, useCase, place }: { relation: HierarchyRelation | null; useCase: UseCase; place: CSSProperties }) {
  const messages = useMessages();
  const { navigate } = useReader();
  return (
    <button
      type="button"
      title={explanationOf(useCase, relation, messages)}
      className="absolute flex flex-col overflow-hidden rounded-lg border border-line bg-surface px-2 py-1 hover:border-accent"
      style={place}
      onClick={() => navigate(topOf(useCase.path))}
    >
      <BoxText useCase={useCase} note={relation ? messages.callingNumbers(groupNumbers(relation.callingNumbers)) : ''} />
    </button>
  );
}

function explanationOf({ title }: UseCase, relation: HierarchyRelation | null, messages: Messages): string {
  return relation?.evidence === 'inferred' ? title + messages.inParentheses(messages.inferredFromStep) : title;
}

function BoxText({ useCase, note }: { useCase: UseCase; note: string }) {
  return (
    <>
      {useCase.level && <span className={`absolute inset-0 bg-current/10 ${LEVELS[useCase.level].color}`} />}
      <span className="relative flex gap-1.5 text-[10.5px] whitespace-nowrap text-muted tabular-nums">
        {useCase.id}
        <span className="ml-auto truncate">{note}</span>
      </span>
      <span className="relative line-clamp-2 text-xs leading-[1.45] text-ink">
        <TitleWithoutOrphan title={useCase.title} />
      </span>
    </>
  );
}

function layOut(neighbors: Neighbor[], side: 'above' | 'below', top: number): Side {
  if (neighbors.length === 0) return { boxes: [], lines: [], height: 0 };

  const isSingle = neighbors.length === 1;
  const rows = Math.ceil(neighbors.length / 2);
  const height = rows * BOX.height + (rows - 1) * ROW_GAP + CONNECTOR_LENGTH;
  const firstRow = side === 'above' ? top : top + CONNECTOR_LENGTH;
  const boxes = neighbors.map((neighbor, index) => ({
    ...neighbor,
    x: isSingle ? CENTER - BOX.width / 2 : index % 2 === 0 ? 0 : TWO_COLUMN_WIDTH - BOX.width,
    y: firstRow + Math.floor(index / 2) * (BOX.height + ROW_GAP),
  }));

  const middle = (row: number) => firstRow + row * (BOX.height + ROW_GAP) + BOX.height / 2;
  const trunk = side === 'above' ? [isSingle ? firstRow + BOX.height : middle(0), top + height] : [top, isSingle ? firstRow : middle(rows - 1)];
  const [start = 0, end = 0] = trunk;
  const lines: Line[] = [{ from: { x: CENTER, y: start }, to: { x: CENTER, y: end } }];
  if (!isSingle) {
    boxes.forEach(({ x }, index) => {
      const y = middle(Math.floor(index / 2));
      const edge = x === 0 ? BOX.width : x;
      lines.push({ from: { x: CENTER, y }, to: { x: edge, y } });
    });
  }
  return { boxes, lines, height };
}
