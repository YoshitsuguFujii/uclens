import { useEffect, useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { matchIndexToMoveTo, type FindDirection, type FindPosition, type MatchStart, type StartPoint } from './findPosition';
import {
  closedBranchIdAt,
  countRangesBefore,
  countRangesBeforeReadingPosition,
  findRanges,
  nearestInSameNode,
  scrollToCenter,
  startOf,
} from './findRanges';

type Found = { ranges: Range[]; position: FindPosition };

const NOTHING_FOUND: Found = { ranges: [], position: { kind: 'nowhere', searchFrom: null } };

export type FindInPage = ReturnType<typeof useFindInPage>;

export function useFindInPage(main: RefObject<HTMLElement | null>, openBranch: (branchId: string) => void) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState(NOTHING_FOUND);
  const field = useRef<HTMLInputElement>(null);

  // 文書の移動・見せ方の切り替え・ファイルの変更のどれでも、本文の DOM が変わる。枝の開閉は属性だけが変わるので、取り直さない
  useEffect(() => {
    const container = main.current;
    if (!isOpen || !container) return;
    const observer = new MutationObserver(() => setFound(({ position }) => foundAgain(position, container, findRanges(container, query))));
    observer.observe(container, { childList: true, characterData: true, subtree: true });
    return () => observer.disconnect();
  }, [main, isOpen, query]);

  useEffect(() => {
    if (!isOpen) return;
    highlight(found);
    return () => highlight(NOTHING_FOUND);
  }, [isOpen, found]);

  const moveTo = (container: HTMLElement, ranges: Range[], target: Range) => {
    const closedBranch = closedBranchIdAt(target);
    // 枝が開いてからでないと、一致の位置が決まらない
    flushSync(() => {
      setFound({ ranges, position: positionAt(target, ranges) });
      if (closedBranch !== null) openBranch(closedBranch);
    });
    scrollToCenter(container, target);
  };

  return {
    isOpen,
    query,
    count: found.ranges.length,
    position: found.position,
    field,
    open: () => {
      // 閉じた枝の中身と入力欄が DOM に置かれてから、探してフォーカスを移す
      flushSync(() => setIsOpen(true));
      const container = main.current;
      if (container) setFound(({ position }) => foundAgain(position, container, findRanges(container, query)));
      field.current?.focus();
      field.current?.select();
    },
    close: () => {
      setIsOpen(false);
      setFound(NOTHING_FOUND);
      main.current?.focus({ preventScroll: true });
    },
    search: (nextQuery: string) => {
      setQuery(nextQuery);
      if (!main.current) return;
      const ranges = findRanges(main.current, nextQuery);
      const searchFrom = nextQuery.trim() === '' ? null : found.position.searchFrom;
      const position = candidateFrom(searchFrom, main.current, ranges);
      const first = position.kind === 'candidate' ? ranges[position.index] : undefined;
      // 打っている途中の語で枝を開くと、打ち終えたあとも、関係の無い枝が開いたまま残る
      if (first && closedBranchIdAt(first) === null) moveTo(main.current, ranges, first);
      else setFound({ ranges, position });
    },
    move: (direction: FindDirection) => {
      if (!main.current) return;
      const { ranges, position } = found;
      const index = matchIndexToMoveTo(direction, startPointOf(position, main.current, ranges), ranges.length);
      const target = index === null ? undefined : ranges[index];
      if (target) moveTo(main.current, ranges, target);
    },
  };
}

function positionAt(range: Range, ranges: Range[]): FindPosition {
  return { kind: 'at', index: ranges.indexOf(range), searchFrom: startOf(range) };
}

function candidateFrom(searchFrom: MatchStart | null, container: HTMLElement, ranges: Range[]): FindPosition {
  const index = matchIndexToMoveTo('next', startPointOf({ kind: 'nowhere', searchFrom }, container, ranges), ranges.length);
  return index === null ? { kind: 'nowhere', searchFrom } : { kind: 'candidate', index, searchFrom };
}

function startPointOf(position: FindPosition, container: HTMLElement, ranges: Range[]): StartPoint {
  switch (position.kind) {
    case 'at':
      return { kind: 'at', index: position.index };
    case 'candidate':
      return { kind: 'before', index: position.index };
    case 'nowhere':
      return { kind: 'before', index: position.searchFrom ? countRangesBefore(position.searchFrom, ranges) : countRangesBeforeReadingPosition(container, ranges) };
  }
}

function foundAgain(position: FindPosition, container: HTMLElement, ranges: Range[]): Found {
  if (position.kind === 'at') {
    const current = nearestInSameNode(position.searchFrom, ranges);
    return { ranges, position: current ? positionAt(current, ranges) : { kind: 'nowhere', searchFrom: null } };
  }
  const searchFrom = position.searchFrom?.node.isConnected ? position.searchFrom : null;
  return { ranges, position: position.kind === 'candidate' ? candidateFrom(searchFrom, container, ranges) : { kind: 'nowhere', searchFrom } };
}

function highlight({ ranges, position }: Found) {
  // CSS Custom Highlight API の無いブラウザでは、件数と移動だけが動く
  if (!('highlights' in CSS)) return;
  const currentRange = position.kind === 'at' ? ranges[position.index] : undefined;
  showRanges('find-match', ranges, 0);
  showRanges('find-current', currentRange ? [currentRange] : [], 1);
}

// 新しい Highlight に置き換えると、WebKit は前の範囲を描き直さず、前の語の色が画面に残る。登録した Highlight の中身を入れ替える
function showRanges(name: string, ranges: Range[], priority: number) {
  let shown = CSS.highlights.get(name);
  if (!shown) {
    shown = new Highlight();
    shown.priority = priority;
    CSS.highlights.set(name, shown);
  }
  shown.clear();
  for (const range of ranges) shown.add(range);
}
