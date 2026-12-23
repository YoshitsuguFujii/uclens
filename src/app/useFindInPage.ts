import { useEffect, useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { matchIndexToMoveTo, type FindDirection } from './findPosition';
import { closedBranchIdAt, countRangesBeforeReadingPosition, findRanges, scrollToCenter, startsAtSamePlace } from './findRanges';

/** currentIndex は、まだどの一致にも移っていなければ null。 */
type Found = { ranges: Range[]; currentIndex: number | null };

const NOTHING_FOUND: Found = { ranges: [], currentIndex: null };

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
    const observer = new MutationObserver(() => setFound((previous) => foundKeepingCurrent(previous, findRanges(container, query))));
    observer.observe(container, { childList: true, characterData: true, subtree: true });
    return () => observer.disconnect();
  }, [main, isOpen, query]);

  useEffect(() => {
    if (!isOpen) return;
    highlight(found);
    return () => highlight(NOTHING_FOUND);
  }, [isOpen, found]);

  const moveTo = (ranges: Range[], currentIndex: number | null) => {
    const target = currentIndex === null ? undefined : ranges[currentIndex];
    const closedBranch = target ? closedBranchIdAt(target) : null;
    // 枝が開いてからでないと、一致の位置が決まらない
    flushSync(() => {
      setFound({ ranges, currentIndex });
      if (closedBranch !== null) openBranch(closedBranch);
    });
    if (main.current && target) scrollToCenter(main.current, target);
  };

  return {
    isOpen,
    query,
    count: found.ranges.length,
    currentIndex: found.currentIndex,
    field,
    open: () => {
      // 閉じた枝の中身と入力欄が DOM に置かれてから、探してフォーカスを移す
      flushSync(() => setIsOpen(true));
      if (main.current) {
        const ranges = findRanges(main.current, query);
        setFound((previous) => foundKeepingCurrent(previous, ranges));
      }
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
      const previous = found.currentIndex === null ? undefined : found.ranges[found.currentIndex];
      const countBefore = previous ? countRangesBeforeMatch(previous, ranges) : countRangesBeforeReadingPosition(main.current, ranges);
      moveTo(ranges, matchIndexToMoveTo('next', null, ranges.length, countBefore));
    },
    move: (direction: FindDirection) => {
      if (!main.current) return;
      const { ranges, currentIndex } = found;
      moveTo(ranges, matchIndexToMoveTo(direction, currentIndex, ranges.length, countRangesBeforeReadingPosition(main.current, ranges)));
    },
  };
}

function foundKeepingCurrent({ ranges: previousRanges, currentIndex }: Found, ranges: Range[]): Found {
  const previous = currentIndex === null ? undefined : previousRanges[currentIndex];
  const index = previous ? ranges.findIndex((range) => startsAtSamePlace(range, previous)) : -1;
  return { ranges, currentIndex: index === -1 ? null : index };
}

function countRangesBeforeMatch(place: Range, ranges: Range[]): number {
  return ranges.filter((range) => range.compareBoundaryPoints(Range.START_TO_START, place) < 0).length;
}

function highlight({ ranges, currentIndex }: Found) {
  // CSS Custom Highlight API の無いブラウザでは、件数と移動だけが動く
  if (!('highlights' in CSS)) return;
  const currentRange = currentIndex === null ? undefined : ranges[currentIndex];
  const currentHighlight = new Highlight(...(currentRange ? [currentRange] : []));
  currentHighlight.priority = 1;
  CSS.highlights.set('find-match', new Highlight(...ranges));
  CSS.highlights.set('find-current', currentHighlight);
}
