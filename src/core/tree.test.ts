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

it('レベルの高い順に UC をまとめ、レベルの分からない UC を最後に置き、UC の無いレベルは出さない', () => {
  const { useCases } = build([useCase('UC-1.md'), useCase('UC-2.md', 'サブ機能'), useCase('UC-3.md', '要約'), useCase('UC-4.md', 'サブ機能')]);

  expect(idsByLevel(groupByLevel(useCases))).toEqual([
    ['summary', ['UC-3']],
    ['subfunction', ['UC-2', 'UC-4']],
    [null, ['UC-1']],
  ]);
});

it('スコープごとに、その中の UC をレベルでまとめる', () => {
  const { useCases } = build([useCase('hut/UC-1.md', '要約'), useCase('shop/UC-2.md', '要約'), useCase('hut/UC-3.md', 'サブ機能')]);

  expect(groupByScope(useCases).map(({ scope, levels }) => [scope.name, idsByLevel(levels)])).toEqual([
    ['hut', [['summary', ['UC-1']], ['subfunction', ['UC-3']]]],
    ['shop', [['summary', ['UC-2']]]],
  ]);
});
