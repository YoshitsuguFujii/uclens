import { expect, it } from 'vitest';
import type { MarkdownFile } from './snapshot';
import { groupByLevel, groupByScope, type LevelGroup } from './tree';
import { buildWorkspace } from './workspace';

const build = (files: MarkdownFile[]) => buildWorkspace({ rootPath: '/work/use-cases', coverage: 'directory', files, unloaded: [] });
const useCase = (path: string, level?: string): MarkdownFile => {
  const id = /UC-\d+/.exec(path)?.[0] ?? '';
  return { path, text: `# ${id}: 名前\n\n${level ? `- レベル: ${level}\n\n` : ''}## 主成功シナリオ\n\n1. 頼む。` };
};
const idsByLevel = (levels: LevelGroup[]) => levels.map(({ level, useCases }) => [level, useCases.map(({ id }) => id)]);

it('レベルの高い順に UC をまとめ、レベルの分からない UC を最後に置く', () => {
  const { useCases } = build([useCase('UC-1.md'), useCase('UC-2.md', 'サブ機能'), useCase('UC-3.md', '要約'), useCase('UC-4.md', 'サブ機能'), useCase('UC-5.md', 'ユーザー目的')]);

  expect(idsByLevel(groupByLevel(useCases))).toEqual([
    ['summary', ['UC-3']],
    ['userGoal', ['UC-5']],
    ['subfunction', ['UC-2', 'UC-4']],
    [null, ['UC-1']],
  ]);
});

it('UC の無いレベルは出さない', () => {
  const { useCases } = build([useCase('UC-1.md', 'ユーザー目的')]);

  expect(idsByLevel(groupByLevel(useCases))).toEqual([['userGoal', ['UC-1']]]);
});

it('スコープを、番号の小さい UC を持つものから並べ、名前が同じでもディレクトリが違えば分けて、その中の UC をレベルでまとめる', () => {
  const { useCases } = build([useCase('b/hut/UC-3.md', '要約'), useCase('shop/UC-4.md', 'サブ機能'), useCase('a/hut/UC-2.md', '要約'), useCase('shop/UC-1.md', '要約')]);

  expect(groupByScope(useCases).map(({ scope, levels }) => [scope.directory, scope.name, idsByLevel(levels)])).toEqual([
    ['shop', 'shop', [['summary', ['UC-1']], ['subfunction', ['UC-4']]]],
    ['a/hut', 'hut', [['summary', ['UC-2']]]],
    ['b/hut', 'hut', [['summary', ['UC-3']]]],
  ]);
});
