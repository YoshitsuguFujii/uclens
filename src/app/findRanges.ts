import { findInBlock } from '../core/findText';

/** 本文から語を探す。閉じた枝の中も含め、書かれた順に返す。 */
export function findRanges(container: HTMLElement, query: string): Range[] {
  return [...container.querySelectorAll('.reading')].flatMap(textBlocksOf).flatMap((texts) =>
    findInBlock(texts.map(({ data }) => data), query).flatMap(({ start, end }) => {
      const [startText, endText] = [texts[start.chunk], texts[end.chunk]];
      if (!startText || !endText) return [];
      const range = new Range();
      range.setStart(startText, start.offset);
      range.setEnd(endText, end.offset);
      return [range];
    }),
  );
}

/** 本文のテキストノードを、行の途中で切れずに続くまとまりごとに分ける。 */
function textBlocksOf(root: Element): Text[][] {
  let current: Text[] = [];
  const blocks = [current];
  const startBlock = () => {
    current = [];
    blocks.push(current);
  };
  const visit = (node: Node) => {
    if (node instanceof Text) current.push(node);
    if (!(node instanceof Element) || node.matches('[data-find-skip]')) return;
    const isInline = getComputedStyle(node).display === 'inline' && node.tagName !== 'BR';
    if (!isInline) startBlock();
    node.childNodes.forEach(visit);
    if (!isInline) startBlock();
  };
  visit(root);
  return blocks;
}

export function startsAtSamePlace(one: Range, other: Range): boolean {
  return one.startContainer === other.startContainer && one.startOffset === other.startOffset;
}

/** 一致が閉じた枝の中にあれば、その枝の条件の番号。 */
export function closedBranchAt(range: Range): string | null {
  return closedPartAt(range)?.dataset.branch ?? null;
}

/** 読んでいる位置（画面の上端）より前にある一致の数。 */
export function countRangesBehind(container: HTMLElement, ranges: Range[]): number {
  const { top } = container.getBoundingClientRect();
  const firstAhead = ranges.findIndex((range) => {
    // 閉じた枝の中には位置が無いので、枝の条件の行で比べる
    const shown = closedPartAt(range)?.parentElement ?? range;
    return shown.getBoundingClientRect().bottom > top;
  });
  return firstAhead === -1 ? ranges.length : firstAhead;
}

export function scrollToCenter(container: HTMLElement, range: Range) {
  const sideways = range.startContainer.parentElement?.closest('.table-scroll, pre');
  if (sideways) {
    const [target, frame] = [range.getBoundingClientRect(), sideways.getBoundingClientRect()];
    sideways.scrollLeft += target.left + target.width / 2 - (frame.left + frame.width / 2);
  }
  const [target, frame] = [range.getBoundingClientRect(), container.getBoundingClientRect()];
  container.scrollTop += target.top + target.height / 2 - (frame.top + frame.height / 2);
}

function closedPartAt(range: Range): HTMLElement | null {
  return range.startContainer.parentElement?.closest<HTMLElement>('[hidden]') ?? null;
}
