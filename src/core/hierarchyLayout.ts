import type { HierarchyNode } from './hierarchy';

export type HierarchyBox = { node: HierarchyNode; x: number; y: number; width: number };
export type HierarchyLine = { x1: number; y1: number; x2: number; y2: number; isInferred: boolean };
export type HierarchyLayout = { boxes: HierarchyBox[]; lines: HierarchyLine[]; width: number; height: number };

export const BOX_HEIGHT = 62;
const BOX_WIDTH = 128;
const CURRENT_BOX_WIDTH = 220;
const PAIR_WIDTH = 276;
const PAIR_ROW = BOX_HEIGHT + 10;
const TO_PAIR = 16;
const TO_BRANCHES = 28;
const BRANCH_GAP = 22;

/** 上の UC を、その下のまとまりの中央に置く。下に何も無い UC だけが並ぶところは、横に広がりすぎないように 2 列に積む。 */
export function layOutHierarchy(tops: HierarchyNode[], currentPath: string): HierarchyLayout {
  const boxes: HierarchyBox[] = [];
  const lines: HierarchyLine[] = [];
  const boxWidthOf = ({ path }: HierarchyNode) => (path === currentPath ? CURRENT_BOX_WIDTH : BOX_WIDTH);
  const widthOf = (node: HierarchyNode): number => Math.max(boxWidthOf(node), isPaired(node) ? PAIR_WIDTH : rowWidthOf(node.children));
  const rowWidthOf = (nodes: HierarchyNode[]) => nodes.reduce((sum, node) => sum + widthOf(node), 0) + Math.max(nodes.length - 1, 0) * BRANCH_GAP;

  const place = (node: HierarchyNode, left: number, top: number) => {
    const center = left + widthOf(node) / 2;
    const width = boxWidthOf(node);
    boxes.push({ node, x: center - width / 2, y: top, width });
    if (node.children.length === 0) return;
    if (isPaired(node)) placePairs(node.children, center, top + BOX_HEIGHT);
    else placeBranches(node.children, center, top + BOX_HEIGHT);
  };

  const placePairs = (nodes: HierarchyNode[], center: number, top: number) => {
    const middleOf = (index: number) => top + TO_PAIR + Math.floor(index / 2) * PAIR_ROW + BOX_HEIGHT / 2;
    lines.push({ x1: center, y1: top, x2: center, y2: middleOf(nodes.length - 1), isInferred: nodes.every(isInferred) });
    nodes.forEach((node, index) => {
      const isLeft = index % 2 === 0;
      const y = middleOf(index);
      const x = isLeft ? center - PAIR_WIDTH / 2 : center + PAIR_WIDTH / 2 - BOX_WIDTH;
      boxes.push({ node, x, y: y - BOX_HEIGHT / 2, width: BOX_WIDTH });
      lines.push({ x1: center, y1: y, x2: isLeft ? x + BOX_WIDTH : x, y2: y, isInferred: isInferred(node) });
    });
  };

  const placeBranches = (nodes: HierarchyNode[], center: number, top: number) => {
    const bar = top + TO_BRANCHES / 2;
    const isAllInferred = nodes.every(isInferred);
    let left = center - rowWidthOf(nodes) / 2;
    const centers = nodes.map((node) => {
      const x = left + widthOf(node) / 2;
      place(node, left, top + TO_BRANCHES);
      lines.push({ x1: x, y1: bar, x2: x, y2: top + TO_BRANCHES, isInferred: isInferred(node) });
      left += widthOf(node) + BRANCH_GAP;
      return x;
    });
    lines.push({ x1: center, y1: top, x2: center, y2: bar, isInferred: isAllInferred });
    lines.push({ x1: Math.min(...centers), y1: bar, x2: Math.max(...centers), y2: bar, isInferred: isAllInferred });
  };

  let left = 0;
  for (const top of tops) {
    place(top, left, 0);
    left += widthOf(top) + BRANCH_GAP;
  }
  return { boxes, lines, width: rowWidthOf(tops), height: Math.max(...boxes.map(({ y }) => y)) + BOX_HEIGHT };
}

function isPaired({ children }: HierarchyNode): boolean {
  return children.length > 1 && children.every((child) => child.children.length === 0);
}

function isInferred({ relation }: HierarchyNode): boolean {
  return relation?.evidence === 'inferred';
}
