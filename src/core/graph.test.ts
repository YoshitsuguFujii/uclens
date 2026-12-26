import { describe, expect, it } from 'vitest';
import { buildGraph } from './graph';
import type { MarkdownFile } from './snapshot';
import { buildWorkspace } from './workspace';

const graphOf = (files: MarkdownFile[]) => buildGraph(buildWorkspace({ rootPath: '/work', coverage: 'directory', files, unloaded: [] }));
const useCase = (id: string, level: string, fields: string, step = '頼む。'): MarkdownFile => ({
  path: `${id}.md`,
  text: `# ${id}: 名前\n\n- レベル: ${level}\n${fields}\n\n## 主成功シナリオ\n\n1. ${step}`,
});
const document = (path: string, text: string): MarkdownFile => ({ path, text: `# ${path}\n\n${text}` });

it('UC と補助資料を、つながりの無いものも含めて、すべて点にする', () => {
  const { nodes, edges } = graphOf([
    useCase('UC-1', '要約', ''),
    { path: 'UC-2.md', text: '# UC-2: 宿泊を予約する\n\n## 主成功シナリオ\n\n1. 頼む。' },
    document('料金.md', '大人は 9000 円。'),
  ]);

  expect(nodes).toEqual([
    { path: 'UC-1.md', label: 'UC-1 名前', level: 'summary', kind: 'useCase', degree: 0 },
    { path: 'UC-2.md', label: 'UC-2 宿泊を予約する', level: null, kind: 'useCase', degree: 0 },
    { path: '料金.md', label: '料金.md', level: null, kind: 'document', degree: 0 },
  ]);
  expect(edges).toEqual([]);
});

describe('線の種類', () => {
  const upper = useCase('UC-1', '要約', '');
  const lower = useCase('UC-2', 'ユーザー目的', '');

  it.each([
    ['上位の UC の欄に書かれた関係は、上位から下位への stated', [upper, useCase('UC-2', 'ユーザー目的', '- 上位の UC: [UC-1](UC-1.md)')], 'UC-1.md', 'UC-2.md', 'stated'],
    ['ステップの中のリンクだけなら、上位から下位への inferred', [useCase('UC-1', '要約', '', '[UC-2](UC-2.md)'), lower], 'UC-1.md', 'UC-2.md', 'inferred'],
    ['補助資料からのリンクは、書いた文書からリンク先への reference', [upper, document('料金.md', '[UC-1](UC-1.md)')], '料金.md', 'UC-1.md', 'reference'],
  ])('%s', (_, files, source, target, kind) => {
    expect(graphOf(files).edges).toEqual([{ source, target, kind }]);
  });
});

it('互いにリンクしている 2 つの文書も、1 本の線にする', () => {
  const { edges } = graphOf([document('a.md', '[b](b.md)'), document('b.md', '[a](a.md)')]);

  expect(edges).toEqual([{ source: 'a.md', target: 'b.md', kind: 'reference' }]);
});

it('読み込んでいない文書へのリンクは、線にしない', () => {
  const { nodes, edges } = graphOf([document('a.md', '[無い](missing.md) [外](../outside.md)')]);

  expect(nodes.map(({ path }) => path)).toEqual(['a.md']);
  expect(edges).toEqual([]);
});

it('degree は、向きを問わず、その文書につながる線の数になる', () => {
  const { nodes } = graphOf([document('a.md', '[b](b.md) [c](c.md)'), document('b.md', '[a](a.md)'), document('c.md', '')]);

  expect(nodes.map(({ path, degree }) => [path, degree])).toEqual([
    ['a.md', 2],
    ['b.md', 1],
    ['c.md', 1],
  ]);
});
