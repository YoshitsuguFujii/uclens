import { describe, expect, it } from 'vitest';
import { buildGraph, neighborhoodOf } from './graph';
import type { MarkdownFile, UnloadedEntry } from './snapshot';
import { buildWorkspace } from './workspace';

const graphOf = (files: MarkdownFile[], unloaded: UnloadedEntry[] = []) => buildGraph(buildWorkspace({ rootPath: '/work', coverage: 'directory', files, unloaded }));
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
    ['上位の UC の欄に書かれた関係は、上位から下位への hierarchy', [upper, useCase('UC-2', 'ユーザー目的', '- 上位の UC: [UC-1](UC-1.md)')], 'UC-1.md', 'UC-2.md', 'hierarchy'],
    ['ステップの中のリンクだけでも、上位から下位への hierarchy', [useCase('UC-1', '要約', '', '[UC-2](UC-2.md)'), lower], 'UC-1.md', 'UC-2.md', 'hierarchy'],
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

it('読み込めなかった文書へのリンクがあっても、線の両端は、どちらも点のある文書になる', () => {
  const files = [
    useCase('UC-1', '要約', '- 上位の UC: [UC-8](UC-8.md)', '[UC-9](UC-9.md) と [UC-2](UC-2.md)'),
    useCase('UC-2', 'ユーザー目的', ''),
    document('料金.md', '[UC-9](UC-9.md) と [UC-1](UC-1.md)'),
  ];
  const { nodes, edges } = graphOf(files, [
    { path: 'UC-8.md', reason: 'unreadable' },
    { path: 'UC-9.md', reason: 'unreadable' },
  ]);

  expect(nodes.map(({ path }) => path)).toEqual(['UC-1.md', 'UC-2.md', '料金.md']);
  expect(edges.map(({ source, target }) => [source, target])).toEqual([
    ['UC-1.md', 'UC-2.md'],
    ['料金.md', 'UC-1.md'],
  ]);
});

it('degree は、向きを問わず、その文書につながる線の数になる', () => {
  const { nodes } = graphOf([document('a.md', '[b](b.md) [c](c.md)'), document('b.md', '[a](a.md)'), document('c.md', '')]);

  expect(nodes.map(({ path, degree }) => [path, degree])).toEqual([
    ['a.md', 2],
    ['b.md', 1],
    ['c.md', 1],
  ]);
});

describe('文書の周り', () => {
  const graph = graphOf([
    document('中心.md', '[先](参照先.md)'),
    document('参照元.md', '[中心](中心.md) [先](参照先.md)'),
    document('参照先.md', '[遠い](2つ先.md)'),
    document('2つ先.md', ''),
    document('孤立.md', ''),
  ]);

  it('その文書と、直接つながる文書だけを点にし、2 つ先の文書と、つながらない文書は外す', () => {
    expect(neighborhoodOf(graph, '中心.md').nodes.map(({ path }) => path)).toEqual(['参照元.md', '参照先.md', '中心.md']);
  });

  it('線は、周りの文書どうしの間のものも残し、外した文書への線は除く', () => {
    expect(neighborhoodOf(graph, '中心.md').edges.map(({ source, target }) => [source, target])).toEqual([
      ['中心.md', '参照先.md'],
      ['参照元.md', '中心.md'],
      ['参照元.md', '参照先.md'],
    ]);
  });

  it('degree は、外した文書への線も含めた、全体での線の数のままにする', () => {
    expect(neighborhoodOf(graph, '中心.md').nodes.map(({ path, degree }) => [path, degree])).toEqual([
      ['参照元.md', 2],
      ['参照先.md', 3],
      ['中心.md', 2],
    ]);
  });

  it('つながりの無い文書では、その文書だけを点にする', () => {
    const { nodes, edges } = neighborhoodOf(graph, '孤立.md');

    expect(nodes.map(({ path }) => path)).toEqual(['孤立.md']);
    expect(edges).toEqual([]);
  });

  it('グラフに無い文書では、点も線も無い', () => {
    expect(neighborhoodOf(graph, '無い.md')).toEqual({ nodes: [], edges: [] });
  });
});
