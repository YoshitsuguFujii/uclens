import { topOf, type HierarchyRelation, type UseCase } from '../core/model';
import { describeNumbers } from '../core/numbering';
import { findUseCase } from '../core/workspace';
import { LEVELS } from './level';
import type { CSSProperties } from 'react';
import { TitleWithoutOrphan } from './TitleWithoutOrphan';
import { useReader } from './ReaderContext';

const WIDTH = 276;
const CENTER = WIDTH / 2;
const BOX = { width: 128, height: 62 };
const CURRENT_BOX = { width: 220, height: 62 };
const ROW_GAP = 10;
const CONNECTOR_LENGTH = 16;

type Point = { x: number; y: number };
type Line = { from: Point; to: Point; isInferred: boolean };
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
    <div className="relative" style={{ width: WIDTH, height: above.height + CURRENT_BOX.height + below.height }}>
      <svg className="absolute inset-0 size-full" aria-hidden>
        {[...above.lines, ...below.lines].map(({ from, to, isInferred }, index) => (
          <line
            key={index}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            className="stroke-muted"
            strokeWidth="1.3"
            strokeDasharray={isInferred ? '3 3' : undefined}
          />
        ))}
      </svg>
      {[...above.boxes, ...below.boxes].map(({ relation, useCase, x, y }) => (
        <NeighborBox key={`${relation.upper}\n${relation.lower}`} relation={relation} useCase={useCase} place={{ ...BOX, left: x, top: y }} />
      ))}
      <CurrentBox useCase={current} place={{ ...CURRENT_BOX, left: CENTER - CURRENT_BOX.width / 2, top: above.height }} />
    </div>
  );
}

export function CurrentBox({ useCase, place }: { useCase: UseCase; place: CSSProperties }) {
  return (
    <div
      className={`absolute overflow-hidden rounded-lg border-2 border-current bg-surface px-2.5 py-1 ${useCase.level ? LEVELS[useCase.level].color : 'text-muted'}`}
      style={place}
    >
      <BoxText useCase={useCase} note="閲覧中" />
    </div>
  );
}

/** relation が null なら、どのステップから呼ばれるかを出さない。 */
export function NeighborBox({ relation, useCase, place }: { relation: HierarchyRelation | null; useCase: UseCase; place: CSSProperties }) {
  const { navigate } = useReader();
  const isInferred = relation?.evidence === 'inferred';
  return (
    <button
      type="button"
      title={isInferred ? `${useCase.title}（ステップの中のリンクからの推定）` : useCase.title}
      className={`absolute flex flex-col overflow-hidden rounded-lg border bg-surface px-2 py-1 hover:border-accent ${isInferred ? 'border-dashed border-muted' : 'border-line'}`}
      style={place}
      onClick={() => navigate(topOf(useCase.path))}
    >
      <BoxText useCase={useCase} note={relation ? describeNumbers(relation.callingNumbers) : ''} />
    </button>
  );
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
    x: isSingle ? CENTER - BOX.width / 2 : index % 2 === 0 ? 0 : WIDTH - BOX.width,
    y: firstRow + Math.floor(index / 2) * (BOX.height + ROW_GAP),
  }));

  const middle = (row: number) => firstRow + row * (BOX.height + ROW_GAP) + BOX.height / 2;
  const isInferred = neighbors.every(({ relation }) => relation.evidence === 'inferred');
  const trunk = side === 'above' ? [isSingle ? firstRow + BOX.height : middle(0), top + height] : [top, isSingle ? firstRow : middle(rows - 1)];
  const [start = 0, end = 0] = trunk;
  const lines: Line[] = [{ from: { x: CENTER, y: start }, to: { x: CENTER, y: end }, isInferred }];
  if (!isSingle) {
    boxes.forEach(({ x, relation }, index) => {
      const y = middle(Math.floor(index / 2));
      const edge = x === 0 ? BOX.width : x;
      lines.push({ from: { x: CENTER, y }, to: { x: edge, y }, isInferred: relation.evidence === 'inferred' });
    });
  }
  return { boxes, lines, height };
}
