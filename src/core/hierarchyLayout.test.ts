import { expect, it } from 'vitest';
import type { HierarchyNode } from './hierarchy';
import { BOX_HEIGHT, layOutHierarchy, type HierarchyLayout } from './hierarchyLayout';

const node = (path: string, children: HierarchyNode[] = [], evidence: 'stated' | 'inferred' = 'stated'): HierarchyNode => ({
  path,
  relation: { kind: 'hierarchy', upper: '', lower: path, evidence, callingNumbers: [] },
  children,
});
const boxOf = ({ boxes }: HierarchyLayout, path: string) => {
  const box = boxes.find((candidate) => candidate.node.path === path);
  if (!box) throw new Error(`${path} が無い`);
  return { ...box, center: box.x + box.width / 2 };
};
const pyramid = node('要約', [node('予約', [node('検索'), node('控え')]), node('宿泊', [node('照合'), node('割当'), node('案内')]), node('出発')]);

it.each(['要約', '予約', '割当'])('%sを読んでいるとき、どの UC も重ならず、図の大きさに収まる', (current) => {
  const { boxes, width, height } = layOutHierarchy([pyramid, node('別の要約')], current);
  const overlapping = boxes.flatMap((a, index) =>
    boxes.slice(index + 1).filter((b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + BOX_HEIGHT && b.y < a.y + BOX_HEIGHT).map((b) => `${a.node.path} と ${b.node.path}`),
  );

  expect(boxes).toHaveLength(10);
  expect(overlapping).toEqual([]);
  expect(boxes.filter(({ x, y, width: own }) => x < 0 || y < 0 || x + own > width || y + BOX_HEIGHT > height)).toEqual([]);
});

it('下に UC を持つものが並ぶところは、同じ高さに横に並べ、上の UC をその中央に置く', () => {
  const layout = layOutHierarchy([node('要約', [node('予約', [node('検索')]), node('宿泊', [node('割当')])])], '要約');

  expect(boxOf(layout, '予約').y).toBe(boxOf(layout, '宿泊').y);
  expect(boxOf(layout, '要約').center).toBe((boxOf(layout, '予約').center + boxOf(layout, '宿泊').center) / 2);
});

it('いちばん下の UC だけが並ぶところは、2 列に積む', () => {
  const layout = layOutHierarchy([node('宿泊', [node('照合'), node('割当'), node('案内')])], '宿泊');

  expect(boxOf(layout, '照合').y).toBe(boxOf(layout, '割当').y);
  expect([boxOf(layout, '案内').x, boxOf(layout, '案内').y > boxOf(layout, '照合').y]).toEqual([boxOf(layout, '照合').x, true]);
});

it.each([
  ['2 列に積む', []],
  ['横に並べる', [node('検索')]],
])('%sところでは、推定した関係の線だけを、推定とする', (_, below) => {
  const { boxes, lines } = layOutHierarchy([node('要約', [node('明記', below), node('推定', below, 'inferred')])], '要約');
  const touching = (path: string) => {
    const { x, y, width } = boxes.find((box) => box.node.path === path) ?? { x: NaN, y: NaN, width: NaN };
    return lines.filter(({ x2, y2 }) => (y2 === y && x2 === x + width / 2) || (y2 === y + BOX_HEIGHT / 2 && (x2 === x || x2 === x + width))).map(({ isInferred }) => isInferred);
  };

  expect([touching('明記'), touching('推定')]).toEqual([[false], [true]]);
});
