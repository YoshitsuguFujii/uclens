import { describe, expect, it } from 'vitest';
import type { GraphNode } from './graph';
import { layOutGraph, makeRoomForNames, type GraphPoint } from './graphLayout';
import type { Level } from './model';

it('線でつながっていなければ、目的の高い UC ほど上に、補助資料はユーザー目的の UC と同じあたりに置く', () => {
  const node = (path: string, level: Level | null): GraphNode => ({ path, label: path, level, kind: level ? 'useCase' : 'document', degree: 0 });
  const layout = layOutGraph({
    nodes: [node('貝', 'lowSubfunction'), node('海面', 'userGoal'), node('資料', null), node('雲', 'highSummary'), node('魚', 'subfunction'), node('凧', 'summary')],
    edges: [],
  });
  const fromTop = [...layout].sort(([, a], [, b]) => a.y - b.y).map(([path]) => path);

  expect(fromTop.filter((path) => path !== '資料')).toEqual(['雲', '凧', '海面', '魚', '貝']);
  expect(fromTop.slice(2, 4).sort()).toEqual(['海面', '資料'].sort());
});

describe('名前の場所を空ける', () => {
  const makeRoom = (points: Record<string, GraphPoint>) => {
    const nameWidths = new Map(Object.keys(points).map((path) => [path, 100]));
    return Object.fromEntries(makeRoomForNames(new Map(Object.entries(points)), nameWidths, 40));
  };

  it('横は名前の幅より、縦は点と名前の高さより近い点は、下の点を、点と名前の高さだけ離れるまで下げる', () => {
    expect(makeRoom({ 下: { x: 99, y: 39 }, 上: { x: 0, y: 0 } })).toEqual({ 上: { x: 0, y: 0 }, 下: { x: 99, y: 40 } });
  });

  it.each([
    ['横に名前の幅', { x: 100, y: 0 }],
    ['縦に点と名前の高さ', { x: 0, y: 40 }],
  ])('%sだけ離れていれば、動かさない', (_, away) => {
    expect(makeRoom({ 元: { x: 0, y: 0 }, 隣: away })).toEqual({ 元: { x: 0, y: 0 }, 隣: away });
  });

  it('下げた先で別の名前と重なるときは、それも避けるまで下げる', () => {
    const room = makeRoom({ 一: { x: 0, y: 0 }, 二: { x: 0, y: 1 }, 三: { x: 60, y: 2 }, 離れた点: { x: 160, y: 3 }, 間の点: { x: 110, y: 4 } });

    expect(room).toEqual({ 一: { x: 0, y: 0 }, 二: { x: 0, y: 40 }, 三: { x: 60, y: 80 }, 離れた点: { x: 160, y: 3 }, 間の点: { x: 110, y: 120 } });
  });
});
