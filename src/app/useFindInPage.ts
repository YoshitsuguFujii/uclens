import { useEffect, useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { moveAmongMatches, type FindDirection } from './findPosition';
import { closedBranchAt, countRangesBehind, findRanges, scrollToCenter, startsAtSamePlace } from './findRanges';

/** current は、いまの一致の添字。まだどの一致にも移っていなければ null。 */
type Found = { ranges: Range[]; current: number | null };

const NOTHING_FOUND: Found = { ranges: [], current: null };

export type FindInPage = ReturnType<typeof useFindInPage>;

/** main の中の本文を探す。閉じた枝の中の一致へ移るときは、openBranch で枝を開く。 */
export function useFindInPage(main: RefObject<HTMLElement | null>, openBranch: (branchId: string) => void) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState(NOTHING_FOUND);
  const field = useRef<HTMLInputElement>(null);

  // 文書の移動・見せ方の切り替え・ファイルの変更のどれでも、本文の DOM が変わる。枝の開閉は属性だけが変わるので、取り直さない
  useEffect(() => {
    const container = main.current;
    if (!isOpen || !container) return;
    const observer = new MutationObserver(() => setFound((previous) => foundAgain(previous, findRanges(container, query))));
    observer.observe(container, { childList: true, characterData: true, subtree: true });
    return () => observer.disconnect();
  }, [main, isOpen, query]);

  useEffect(() => {
    if (!isOpen) return;
    highlight(found);
    return () => highlight(NOTHING_FOUND);
  }, [isOpen, found]);

  const moveTo = (ranges: Range[], current: number | null) => {
    const target = current === null ? undefined : ranges[current];
    const closedBranch = target ? closedBranchAt(target) : null;
    // 枝が開いてからでないと、一致の位置が決まらない
    flushSync(() => {
      setFound({ ranges, current });
      if (closedBranch !== null) openBranch(closedBranch);
    });
    if (main.current && target) scrollToCenter(main.current, target);
  };

  return {
    isOpen,
    query,
    count: found.ranges.length,
    current: found.current,
    field,
    open: () => {
      // 閉じた枝の中身と入力欄が DOM に置かれてから、探してフォーカスを移す
      flushSync(() => setIsOpen(true));
      if (main.current) {
        const ranges = findRanges(main.current, query);
        setFound((previous) => foundAgain(previous, ranges));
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
      const previous = found.current === null ? undefined : found.ranges[found.current];
      const countBehind = previous ? countRangesBefore(previous, ranges) : countRangesBehind(main.current, ranges);
      moveTo(ranges, moveAmongMatches('next', null, ranges.length, countBehind));
    },
    move: (direction: FindDirection) => {
      if (!main.current) return;
      const { ranges, current } = found;
      moveTo(ranges, moveAmongMatches(direction, current, ranges.length, countRangesBehind(main.current, ranges)));
    },
  };
}

/** 取り直しても同じ場所が一致していれば、いまの一致のままにする。 */
function foundAgain({ ranges: previousRanges, current }: Found, ranges: Range[]): Found {
  const previous = current === null ? undefined : previousRanges[current];
  const index = previous ? ranges.findIndex((range) => startsAtSamePlace(range, previous)) : -1;
  return { ranges, current: index === -1 ? null : index };
}

function countRangesBefore(place: Range, ranges: Range[]): number {
  return ranges.filter((range) => range.compareBoundaryPoints(Range.START_TO_START, place) < 0).length;
}

function highlight({ ranges, current }: Found) {
  // CSS Custom Highlight API の無いブラウザでは、件数と移動だけが動く
  if (!('highlights' in CSS)) return;
  const currentRange = current === null ? undefined : ranges[current];
  const currentHighlight = new Highlight(...(currentRange ? [currentRange] : []));
  currentHighlight.priority = 1;
  CSS.highlights.set('find-match', new Highlight(...ranges));
  CSS.highlights.set('find-current', currentHighlight);
}
