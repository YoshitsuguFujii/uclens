import { describe, expect, it } from 'vitest';
import type { MarkdownFile } from './snapshot';
import { buildDirectoryTree, groupByLevel, hasCategories, pruneDirectoryTree, type DirectoryNode, type LevelGroup } from './tree';
import { buildWorkspace } from './workspace';

const build = (files: MarkdownFile[]) => buildWorkspace({ rootPath: '/work/use-cases', coverage: 'directory', files, unloaded: [] });
const useCase = (path: string, level?: string): MarkdownFile => {
  const id = /UC-\d+/.exec(path)?.[0] ?? '';
  return { path, text: `# ${id}: 名前\n\n${level ? `- レベル: ${level}\n\n` : ''}## 主成功シナリオ\n\n1. 頼む。` };
};
const idsByLevel = (levels: LevelGroup[]) => levels.map(({ level, useCases }) => [level, useCases.map(({ id }) => id)]);

it('レベルの高い順に UC をまとめ、レベルの分からない UC を最後に置き、UC の無いレベルは出さない', () => {
  const { useCases } = build([
    useCase('UC-1.md'),
    useCase('UC-2.md', 'サブ機能'),
    useCase('UC-3.md', '要約'),
    useCase('UC-4.md', 'サブ機能'),
    useCase('UC-5.md', '貝'),
    useCase('UC-6.md', '雲'),
  ]);

  expect(idsByLevel(groupByLevel(useCases))).toEqual([
    ['highSummary', ['UC-6']],
    ['summary', ['UC-3']],
    ['subfunction', ['UC-2', 'UC-4']],
    ['lowSubfunction', ['UC-5']],
    [null, ['UC-1']],
  ]);
});

it('スコープごとに、その中の UC をレベルでまとめる', () => {
  const { useCases } = build([useCase('hut/UC-1.md', '要約'), useCase('shop/UC-2.md', '要約'), useCase('hut/UC-3.md', 'サブ機能')]);

  expect(buildDirectoryTree(useCases, []).map(({ name, levels }) => [name, idsByLevel(levels)])).toEqual([
    ['hut', [['summary', ['UC-1']], ['subfunction', ['UC-3']]]],
    ['shop', [['summary', ['UC-2']]]],
  ]);
});

describe('カテゴリでのまとめ方', () => {
  const outline = ({ name, levels, documents, children }: DirectoryNode): unknown => ({
    name,
    levels: idsByLevel(levels),
    documents: documents.map(({ path }) => path),
    children: children.map(outline),
  });
  const { useCases, plainDocuments } = build([
    useCase('hut/予約/空き状況/subfunction/UC-1.md', 'サブ機能'),
    useCase('hut/summary/UC-2.md', '要約'),
    useCase('hut/予約/user-goal/UC-3.md', 'ユーザー目的'),
    useCase('hut/予約/summary/UC-4.md', '要約'),
    useCase('shop/UC-5.md', '要約'),
    { path: 'hut/予約/料金.md', text: '# 料金' },
    { path: 'hut/README.md', text: '# 小屋' },
    { path: 'メモ.md', text: '# メモ' },
  ]);

  it('スコープ、カテゴリ、レベルの順にまとめ、カテゴリに置かれた補助資料だけを、そのカテゴリに入れる', () => {
    expect(buildDirectoryTree(useCases, plainDocuments).map(outline)).toEqual([
      {
        name: 'hut',
        levels: [['summary', ['UC-2']]],
        documents: [],
        children: [
          {
            name: '予約',
            levels: [['summary', ['UC-4']], ['userGoal', ['UC-3']]],
            documents: ['hut/予約/料金.md'],
            children: [{ name: '空き状況', levels: [['subfunction', ['UC-1']]], documents: [], children: [] }],
          },
        ],
      },
      { name: 'shop', levels: [['summary', ['UC-5']]], documents: [], children: [] },
    ]);
  });

  it('UC が 1 件も残っていないカテゴリも、補助資料が残っていれば出す', () => {
    expect(pruneDirectoryTree(buildDirectoryTree(useCases, plainDocuments), new Set(plainDocuments)).map(outline)).toEqual([
      { name: 'hut', levels: [], documents: [], children: [{ name: '予約', levels: [], documents: ['hut/予約/料金.md'], children: [] }] },
    ]);
  });

  it('残さない補助資料を、カテゴリから外す', () => {
    const [hut] = pruneDirectoryTree(buildDirectoryTree(useCases, plainDocuments), new Set(useCases));

    expect(hut?.children.map(({ name, documents }) => [name, documents])).toEqual([['予約', []]]);
  });

  it('文書を絞っても、まとまりの順は変えず、何も残らないまとまりだけを外す', () => {
    const { useCases: numbered } = build([useCase('hut/UC-9.md'), useCase('hut/売店/UC-1.md'), useCase('hut/予約/UC-2.md'), useCase('hut/売店/UC-3.md'), useCase('shop/UC-4.md')]);
    const kept = new Set(numbered.filter(({ id }) => id === 'UC-2' || id === 'UC-3'));

    const names = ({ name, children }: DirectoryNode): unknown => [name, children.map(names)];
    expect(pruneDirectoryTree(buildDirectoryTree(numbered, []), kept).map(names)).toEqual([['hut', [['売店', []], ['予約', []]]]]);
  });

  it('UC が 1 件でもカテゴリにあれば、カテゴリがあるとみなす', () => {
    expect(hasCategories(useCases)).toBe(true);
    expect(hasCategories(useCases.filter(({ id }) => id === 'UC-2' || id === 'UC-5'))).toBe(false);
  });
});
