import { describe, expect, it } from 'vitest';
import { buildTagTree, flattenTagTree, searchTagTree, tagName, type TagNode, isSameTag } from './tags';
import { buildWorkspace } from './workspace';

function treeOf(...tagsPerUseCase: string[]): TagNode[] {
  const files = tagsPerUseCase.map((tags, index) => ({ path: `UC-${index}.md`, text: `---\ntags: [${tags}]\n---\n# UC-${index}: 名前\n\n- レベル: 要約` }));
  return buildTagTree(buildWorkspace({ rootPath: '/work', coverage: 'directory', files, unloaded: [] }));
}

const namesOf = (nodes: TagNode[]) => flattenTagTree(nodes).map(({ tag }) => tagName(tag));

describe('タグの木', () => {
  it('UC の多い順、同じ数なら名前の順に並べ、書き方だけが違うタグを合わせて数える', () => {
    expect(treeOf('会員, 電話', '会員, ＡＰＩ', '電話, 会員, api', 'b10, b9')).toEqual([
      { tag: ['会員'], count: 3, children: [] },
      { tag: ['ＡＰＩ'], count: 2, children: [] },
      { tag: ['電話'], count: 2, children: [] },
      { tag: ['b9'], count: 1, children: [] },
      { tag: ['b10'], count: 1, children: [] },
    ]);
  });

  it('そろえると / を含む字になるタグを、/ で区切ったタグと混ぜない', () => {
    expect(isSameTag(['℅'], ['c', 'o'])).toBe(false);
  });

  it('改行を含むタグを、/ で区切ったタグと混ぜない', () => {
    expect(treeOf('"機能\\n予約"', '機能/予約')).toEqual([
      { tag: ['機能'], count: 1, children: [{ tag: ['機能', '予約'], count: 1, children: [] }] },
      { tag: ['機能\n予約'], count: 1, children: [] },
    ]);
  });

  it('/ で区切ったタグを親の下に入れ、どの階層でも UC の多い順に並べる', () => {
    expect(treeOf('機能/受付', '機能/予約/変更', '機能／予約/取消, 電話', '機能/予約/取消', '機能性')).toEqual([
      {
        tag: ['機能'],
        count: 4,
        children: [
          {
            tag: ['機能', '予約'],
            count: 3,
            children: [
              { tag: ['機能', '予約', '取消'], count: 2, children: [] },
              { tag: ['機能', '予約', '変更'], count: 1, children: [] },
            ],
          },
          { tag: ['機能', '受付'], count: 1, children: [] },
        ],
      },
      { tag: ['機能性'], count: 1, children: [] },
      { tag: ['電話'], count: 1, children: [] },
    ]);
  });

  it('親のタグの件数では、親のタグとその下のタグをいくつ持つ UC も 1 件と数える', () => {
    const [parent] = treeOf('機能, 機能/予約, 機能/空き状況', '機能/予約', '機能');

    expect(parent?.count).toBe(3);
    expect(parent?.children.map(({ tag, count }) => [tagName(tag), count])).toEqual([
      ['機能/予約', 2],
      ['機能/空き状況', 1],
    ]);
  });
});

it('補助資料のタグも木に入れ、件数には数えず、書き方は UC に合わせる', () => {
  const files = [
    { path: 'a.md', text: '---\ntags: [api, 機能/聞き取り, 取材]\n---\n# 聞き取りの記録' },
    { path: 'UC-1.md', text: '---\ntags: [ＡＰＩ, 機能]\n---\n# UC-1: 名前\n\n- レベル: 要約' },
  ];

  expect(buildTagTree(buildWorkspace({ rootPath: '/work', coverage: 'directory', files, unloaded: [] }))).toEqual([
    { tag: ['ＡＰＩ'], count: 1, children: [] },
    { tag: ['機能'], count: 1, children: [{ tag: ['機能', '聞き取り'], count: 0, children: [] }] },
    { tag: ['取材'], count: 0, children: [] },
  ]);
});

describe('タグの木を名前で絞る', () => {
  const tree = treeOf('機能/予約/変更, ＡＰＩ', '機能/受付, 予約', '電話');

  it.each([
    ['上の部分に当たると、その下のタグもすべて残る', '機能', ['機能', '機能/受付', '機能/予約', '機能/予約/変更']],
    ['途中の部分に当たると、その上と下のタグが残る', '予約', ['機能', '機能/予約', '機能/予約/変更', '予約']],
    ['いちばん下の部分に当たると、そこまでの親が残る', '変更', ['機能', '機能/予約', '機能/予約/変更']],
    ['/ をまたいで打っても当たる', '能／予', ['機能', '機能/予約', '機能/予約/変更']],
    ['前後の空白と、文字の書き方の違いを問わない', ' api ', ['ＡＰＩ']],
    ['どのタグにも当たらなければ、何も残らない', '釜飯', []],
  ])('%s', (_, query, names) => {
    expect(namesOf(searchTagTree(tree, query)).toSorted()).toEqual(names.toSorted());
  });
});
