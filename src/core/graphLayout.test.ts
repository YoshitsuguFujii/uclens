import { expect, it } from 'vitest';
import type { GraphNode } from './graph';
import { layOutGraph } from './graphLayout';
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
