import { findInBlock } from '../core/findText';
import { closedBranchContaining } from './branches';
import type { MatchStart } from './findPosition';

/** 閉じた枝の中も含め、書かれた順に返す。 */
export function findRanges(container: HTMLElement, query: string): Range[] {
  return [...container.querySelectorAll('.reading')].flatMap(inlineRunsOf).flatMap((texts) =>
    findInBlock(texts.map(({ data }) => data), query).flatMap(({ start, end }) => {
      const [startText, endText] = [texts[start.chunkIndex], texts[end.chunkIndex]];
      if (!startText || !endText) return [];
      const range = new Range();
      range.setStart(startText, start.offset);
      range.setEnd(endText, end.offset);
      return [range];
    }),
  );
}

function inlineRunsOf(root: Element): Text[][] {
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

export function startOf({ startContainer, startOffset }: Range): MatchStart {
  return { node: startContainer, offset: startOffset };
}

export function closedBranchIdAt(range: Range): string | null {
  return closedBranchContaining(range.startContainer.parentElement)?.dataset.branch ?? null;
}

export function nearestInSameNode({ node, offset }: MatchStart, ranges: Range[]): Range | undefined {
  const distanceOf = ({ startOffset }: Range) => Math.abs(startOffset - offset);
  return ranges.filter(({ startContainer }) => startContainer === node).sort((a, b) => distanceOf(a) - distanceOf(b))[0];
}

export function countRangesBefore({ node, offset }: MatchStart, ranges: Range[]): number {
  return ranges.filter(({ startContainer, startOffset }) =>
    startContainer === node ? startOffset < offset : (node.compareDocumentPosition(startContainer) & Node.DOCUMENT_POSITION_PRECEDING) !== 0,
  ).length;
}

export function countRangesBeforeReadingPosition(container: HTMLElement, ranges: Range[]): number {
  const { top } = container.getBoundingClientRect();
  const firstAhead = ranges.findIndex((range) => {
    // 閉じた枝の中には位置が無いので、枝の条件の行で比べる
    const shown = closedBranchContaining(range.startContainer.parentElement)?.parentElement ?? range;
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
