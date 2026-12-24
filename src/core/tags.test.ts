import { describe, expect, it } from 'vitest';
import { buildTagTree, flattenTagTree, searchTagTree, tagName, type TagNode } from './tags';
import { buildWorkspace } from './workspace';

/** tagLists は、UC ごとのタグ。 */
function treeOf(...tagLists: string[]): TagNode[] {
  const files = tagLists.map((tags, index) => ({ path: `UC-${index}.md`, text: `---\ntags: [${tags}]\n---\n# UC-${index}: 名前\n\n- レベル: 要約` }));
  const memo = { path: 'notes.md', text: '---\ntags: [会員, 聞き取り]\n---\n# 聞き取りの記録' };
  return buildTagTree(buildWorkspace({ rootPath: '/work', coverage: 'directory', files: [...files, memo], unloaded: [] }).useCases);
}

const namesOf = (nodes: TagNode[]) => flattenTagTree(nodes).map(({ tag }) => tagName(tag));

describe('タグの木', () => {
  it('UC の多い順、同じ数なら名前の順に並べ、書き方だけが違うタグを合わせて数え、補助資料は数えない', () => {
    expect(treeOf('会員, 電話', '会員, ＡＰＩ', '電話, 会員, api', 'b10, b9')).toEqual([
      { tag: ['会員'], count: 3, children: [] },
      { tag: ['ＡＰＩ'], count: 2, children: [] },
      { tag: ['電話'], count: 2, children: [] },
      { tag: ['b9'], count: 1, children: [] },
      { tag: ['b10'], count: 1, children: [] },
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
