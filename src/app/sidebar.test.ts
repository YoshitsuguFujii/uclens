// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MarkdownFile } from '../core/snapshot';
import { createMemorySource } from '../platform/memorySource';
import { App } from './App';
import { stubMissingInJsdom } from './testing';

let root: Root;
let container: HTMLElement;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  stubMissingInJsdom();
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

async function openApp(files: MarkdownFile[]) {
  const snapshot = (current: MarkdownFile[]) => ({ rootPath: '/work', coverage: 'directory' as const, files: current, unloaded: [] });
  const source = createMemorySource(snapshot(files));
  container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
  await act(async () => root.render(createElement(App, { source, host: 'app', language: 'ja' })));
  return { rewrite: (changed: MarkdownFile[]) => act(async () => source.replace(snapshot(changed))) };
}

const useCase = (path: string, title: string, tags: string[] = []): MarkdownFile => ({
  path,
  text: `---\ntags: [${tags.join(', ')}]\n---\n# ${/UC-\d+/.exec(path)?.[0]}: ${title}\n\n- レベル: 要約`,
});

const TREE = 'aside nav';
const TAGS = 'aside [aria-label="タグ"]';
const KINDS = 'aside [aria-label="種類で絞り込む"]';
const SELECTED_TAGS = 'aside [aria-label="選んでいるタグ"]';

const textsOf = (selector: string) => [...container.querySelectorAll(selector)].map(({ textContent }) => textContent);
const groupHeaders = () => [...container.querySelectorAll(`${TREE} [aria-expanded]`)];
const labelOf = (header: Element) => header.querySelector('span:not([aria-hidden])')?.textContent;
const groupLabels = () => groupHeaders().map(labelOf);
const rows = () => textsOf(`${TREE} button:not([aria-expanded])`);
const selectedTags = () => textsOf(`${SELECTED_TAGS} button`);

async function click(area: string, label: string) {
  const button = [...container.querySelectorAll<HTMLElement>(`${area} button`)].find(({ textContent }) => textContent?.startsWith(label));
  if (!button) throw new Error(`${area} に「${label}」のボタンが無い`);
  await act(async () => button.click());
}

async function type(label: string, text: string) {
  const field = container.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`);
  if (!field) throw new Error(`「${label}」の欄が無い`);
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field, text);
    field.dispatchEvent(new InputEvent('input', { bubbles: true }));
  });
}

describe('まとめ方', () => {
  const files = [useCase('hut/UC-1.md', '小屋を営む'), useCase('hut/予約/UC-2.md', '宿泊を予約する'), { path: 'hut/予約/料金.md', text: '# 料金' }];

  it('カテゴリのある UC が無ければレベルでまとめ、1 つのレベルを閉じても、ほかのレベルは開いたままにする', async () => {
    await openApp([useCase('UC-1.md', '小屋を営む'), { path: 'UC-2.md', text: '# UC-2: 宿泊を予約する\n\n- レベル: ユーザー目的' }, { path: 'UC-3.md', text: '# UC-3: 掃除する\n\n- 主アクター: 小屋番' }]);
    expect(groupLabels()).toEqual(['work', '要約', 'ユーザー目的', 'レベル不明']);

    await click(TREE, '要約');

    expect(rows()).toEqual(['UC-2宿泊を予約する', 'UC-3掃除する']);
  });

  it('カテゴリのある UC があれば、カテゴリでまとめ、補助資料もカテゴリの中に表示する', async () => {
    await openApp(files);

    expect(groupLabels()).toEqual(['hut', '予約']);
    expect(rows()).toEqual(['UC-1小屋を営む', 'UC-2宿泊を予約する', '料金']);
    await click(TREE, '予約');
    expect(rows()).toEqual(['UC-1小屋を営む']);
  });

  it('カテゴリのある UC が無くなれば、スコープとレベルでまとめる', async () => {
    const { rewrite } = await openApp(files);

    await rewrite([useCase('hut/UC-1.md', '小屋を営む'), { path: 'hut/予約/料金.md', text: '# 料金' }]);

    expect(groupLabels()).toEqual(['hut', '要約', '補助資料']);
    expect(rows()).toEqual(['UC-1小屋を営む', '料金']);
  });
});

it('パンくずに、カテゴリがあればスコープとカテゴリを、無ければスコープとレベルを出す', async () => {
  await openApp([useCase('hut/UC-1.md', '小屋を営む'), useCase('hut/予約/UC-2.md', '宿泊を予約する')]);
  const breadcrumbs = () => container.querySelector('[aria-label="現在の場所"]')?.textContent;
  expect(breadcrumbs()).toBe('hut›要約›UC-1 小屋を営む');

  await click(TREE, 'UC-2');

  expect(breadcrumbs()).toBe('hut›予約›UC-2 宿泊を予約する');
});

it('読んでいる文書の行を押しても、本文は読んでいた位置のままになる', async () => {
  await openApp([useCase('UC-1.md', '小屋を営む')]);
  const main = container.querySelector('main');
  if (main) main.scrollTop = 120;

  await click(TREE, 'UC-1');

  expect(main?.scrollTop).toBe(120);
});

describe('スコープとカテゴリの見出し', () => {
  const titles = () => groupHeaders().map((header) => [labelOf(header), header.getAttribute('title')]);

  it('スコープは README に書いた名前、カテゴリはディレクトリ名で表示し、どちらも実際のディレクトリのパスを title で示す', async () => {
    await openApp([
      { path: 'README.md', text: '# 山小屋\n\n- `hut`: 小屋の運営\n- `booking`: 予約' },
      useCase('hut/UC-1.md', '小屋を営む'),
      useCase('hut/booking/UC-2.md', '宿泊を予約する'),
    ]);

    expect(titles()).toEqual([['小屋の運営', 'hut'], ['booking', 'hut/booking'], ['補助資料', null]]);
  });

  it('読み込んだ場所そのものがスコープなら、title を付けない', async () => {
    await openApp([useCase('UC-1.md', '小屋を営む')]);

    expect(titles()).toEqual([['work', null], ['要約', null]]);
  });
});

describe('絞り込み', () => {
  const files = [
    useCase('UC-1.md', '小屋を営む', ['電話']),
    useCase('予約/UC-2.md', '宿泊を予約する', ['お金', '電話']),
    useCase('予約/UC-3.md', '予約を取り消す', ['お金']),
  ];

  it('選んだタグをすべて持つ UC だけを一覧に表示し、開いている文書は変えない', async () => {
    await openApp(files);

    await click(TAGS, 'お金');
    expect(rows()).toEqual(['UC-2宿泊を予約する', 'UC-3予約を取り消す']);
    await click(TAGS, '電話');

    expect(rows()).toEqual(['UC-2宿泊を予約する']);
    expect(selectedTags()).toEqual(['お金', '電話']);
    expect(textsOf('main h1')).toEqual(['小屋を営む']);
  });

  it('選んだタグを、経路を付けて並べ、押すと 1 つずつ外れる', async () => {
    await openApp([useCase('UC-1.md', '小屋を営む', ['関心事/安全', '電話'])]);
    await click(TAGS, '安全');
    await click(TAGS, '電話');
    expect(selectedTags()).toEqual(['関心事/安全', '電話']);

    await click(SELECTED_TAGS, '関心事/安全');

    expect(selectedTags()).toEqual(['電話']);
  });

  it('「絞り込みを解除」で、選んだタグと打った文字をまとめて外す', async () => {
    await openApp(files);
    await click(TAGS, 'お金');
    await click(TAGS, '電話');
    await type('一覧を絞り込む', '予約');

    await click('aside', '絞り込みを解除');

    expect(selectedTags()).toEqual([]);
    expect(container.querySelector<HTMLInputElement>('input[aria-label="一覧を絞り込む"]')?.value).toBe('');
    expect(rows()).toHaveLength(3);
  });

  it('本文の題名の下のタグを押しても、そのタグで一覧を絞り込む', async () => {
    await openApp(files);

    await click('main header', '電話');

    expect(selectedTags()).toEqual(['電話']);
    expect(rows()).toEqual(['UC-1小屋を営む', 'UC-2宿泊を予約する']);
  });

  it.each([
    ['題名があれば、その下', '前書き。\n\n# 料金\n\n大人は 9000 円。', ['前書き。料金', '大人は 9000 円。']],
    ['題名が無ければ、先頭', '大人は 9000 円。', ['', '大人は 9000 円。']],
  ])('補助資料のタグは、%sに表示し、押すとそのタグで一覧を絞り込む', async (_, body, aroundTags) => {
    await openApp([...files, { path: '料金.md', text: `---\ntags: [お金]\n---\n${body}` }]);
    await click(TREE, body.includes('#') ? '料金' : '料金.md');

    const tags = container.querySelector('main [aria-label="タグ"]');
    expect([tags?.previousElementSibling, tags?.nextElementSibling].map((part) => part?.textContent.replaceAll('\n', ''))).toEqual(aroundTags);
    await click('main', 'お金');

    expect(selectedTags()).toEqual(['お金']);
    expect(rows()).toEqual(['UC-2宿泊を予約する', 'UC-3予約を取り消す', body.includes('#') ? '料金' : '料金.md']);
  });

  it('補助資料だけにあるタグは、0 件として一覧に表示し、押すとその補助資料だけを残す', async () => {
    await openApp([...files, { path: '料金.md', text: '---\ntags: [お金, 改定]\n---\n# 料金' }]);
    expect(textsOf(`${TAGS} li`)).toEqual(['お金2', '電話2', '改定0']);

    await click(TAGS, '改定');

    expect(rows()).toEqual(['料金']);
  });

  it('打った文字とタグの両方に当てはまる UC だけを一覧に表示し、残った件数を示す', async () => {
    await openApp(files);
    await click(TAGS, '電話');

    await type('一覧を絞り込む', '予約');

    expect(rows()).toEqual(['UC-2宿泊を予約する']);
    expect(textsOf('aside [role="status"]')).toEqual(['ユースケース 3 件中 1 件']);
  });

  it.each([
    ['UC と補助資料の両方が残れば、UC の件数', null, '予約', 'ユースケース 3 件中 2 件'],
    ['どちらも残らなければ、UC の件数', null, '釜飯', 'ユースケース 3 件中 0 件'],
    ['補助資料だけが残れば、補助資料の件数', null, '料金', '補助資料 1 件中 1 件'],
    ['補助資料に絞って 1 件も残らなければ、補助資料の件数', '補助資料', '釜飯', '補助資料 1 件中 0 件'],
  ])('%sを示す', async (_, kind, text, status) => {
    await openApp([...files, { path: '料金.md', text: '# 予約の料金' }]);
    if (kind) await click(KINDS, kind);

    await type('一覧を絞り込む', text);

    expect(textsOf('aside [role="status"]')).toEqual([status]);
  });

  it('補助資料のボタンを押すと、補助資料だけを一覧に表示して件数を示し、「絞り込みを解除」で戻る', async () => {
    await openApp([...files, { path: '料金.md', text: '# 料金' }]);

    await click(KINDS, '補助資料');
    expect(rows()).toEqual(['料金']);
    expect(textsOf(`${TREE} p`)).toEqual([]);
    expect(textsOf('aside [role="status"]')).toEqual(['補助資料 1 件中 1 件']);
    await click('aside', '絞り込みを解除');

    expect(rows()).toHaveLength(4);
    expect(textsOf('aside [role="status"]')).toEqual([]);
  });

  it('別の種類のボタンを押すと切り替わり、もう一度押すと外れる。文書を開いただけでは、どれも押された状態にならない', async () => {
    await openApp([...files, { path: '料金.md', text: '# 料金' }]);
    const pressed = () => textsOf(`${KINDS} [aria-pressed="true"]`);

    await click(TREE, '料金');
    expect(pressed()).toEqual([]);
    await click(KINDS, '補助資料');
    await click(KINDS, '要約');
    expect(pressed()).toEqual(['要約（凧）']);
    expect(rows()).toHaveLength(3);
    await click(KINDS, '要約');

    expect(pressed()).toEqual([]);
    expect(rows()).toHaveLength(4);
  });

  it('種類のボタンは、レベルの高い順にいつもすべて表示し、選んでいなくてフォルダにも無い種類は押せない', async () => {
    await openApp([...files, { path: '料金.md', text: '# 料金' }]);

    expect(textsOf(`${KINDS} button`)).toEqual(['非常に粗い要約（雲）', '要約（凧）', 'ユーザー目的（海面）', 'サブ機能（魚）', '下位のサブ機能（貝）', '補助資料']);
    expect(textsOf(`${KINDS} button:enabled`)).toEqual(['要約（凧）', '補助資料']);
  });

  it('選んだ種類がフォルダから無くなっても、もう一度押して外せる', async () => {
    const { rewrite } = await openApp([...files, { path: '料金.md', text: '# 料金' }]);
    await click(KINDS, '補助資料');
    await rewrite(files);
    expect(rows()).toEqual([]);

    await click(KINDS, '補助資料');

    expect(rows()).toHaveLength(3);
  });

  it.each([
    ['タグ', () => click(TAGS, '電話')],
    ['打った文字', () => type('一覧を絞り込む', '予約')],
  ])('絞り込んだまま%sを変えると、一覧を先頭から表示する', async (_, change) => {
    await openApp(files);
    await click(TAGS, 'お金');
    const tree = container.querySelector(TREE);
    if (tree) tree.scrollTop = 100;
    await change();

    expect(container.querySelector(TREE)?.scrollTop).toBe(0);
  });

  it('絞り込みを始めると一覧を先頭から表示し、解除すると開いている文書の行を表示する', async () => {
    await openApp(files);
    await click(TREE, 'UC-3');
    const tree = container.querySelector(TREE);
    const scrolledTo: (string | null)[] = [];
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
      scrolledTo.push(this.textContent);
    });
    if (tree) tree.scrollTop = 100;

    await click(TAGS, 'お金');
    expect(tree?.scrollTop).toBe(0);
    expect(scrolledTo).toEqual([]);
    await click('aside', '絞り込みを解除');

    expect(scrolledTo).toEqual(['UC-3予約を取り消す']);
  });

  it('当てはまるものが無ければ、無いことを示す', async () => {
    await openApp(files);

    await type('一覧を絞り込む', '釜飯');

    expect(textsOf(TREE)).toEqual(['当てはまるものがありません']);
  });

  describe('まとまりを閉じているとき', () => {
    it('絞り込みを始めると、閉じていたカテゴリの中の UC も、当てはまれば表示する', async () => {
      await openApp(files);
      await click(TREE, '予約');
      expect(rows()).toEqual(['UC-1小屋を営む']);

      await click(TAGS, 'お金');

      expect(rows()).toEqual(['UC-2宿泊を予約する', 'UC-3予約を取り消す']);
    });

    it.each([
      ['タグ', () => click(TAGS, '電話'), ['UC-2宿泊を予約する']],
      ['打った文字', () => type('一覧を絞り込む', '取り消'), ['UC-3予約を取り消す']],
    ])('絞り込み中に閉じたカテゴリの中の UC も、%sを変えて当てはまれば表示する', async (_, changeFilter, found) => {
      await openApp(files);
      await click(TAGS, 'お金');
      await click(TREE, '予約');
      expect(rows()).toEqual([]);

      await changeFilter();

      expect(rows()).toEqual(found);
    });

    it('絞り込み中に閉じたまとまりは、ほかの文書を開いても閉じたままにする', async () => {
      await openApp([...files, useCase('UC-4.md', '小屋を閉める', ['電話'])]);
      await click(TAGS, '電話');
      await click(TREE, '予約');

      await click(TREE, 'UC-4');

      expect(textsOf('main h1')).toEqual(['小屋を閉める']);
      expect(rows()).toEqual(['UC-1小屋を営む', 'UC-4小屋を閉める']);
    });

    it('絞り込みを解除すると、絞り込む前に閉じていたまとまりだけを閉じた状態に戻す', async () => {
      await openApp([...files, useCase('受付/UC-4.md', '到着を受け付ける', ['お金'])]);
      await click(TREE, '予約');
      await click(TAGS, 'お金');
      await click(TREE, '受付');

      await click('aside', '絞り込みを解除');

      expect(rows()).toEqual(['UC-1小屋を営む', 'UC-4到着を受け付ける']);
    });
  });

  it.each([
    ['ほかのタグが残っている', ['電話']],
    ['タグが 1 つも残っていない', []],
  ])('選んだタグがファイルから無くなり、%sときも、選んだタグとして表示し、押すと外れる', async (_, remaining) => {
    const { rewrite } = await openApp(files);
    await click(TAGS, 'お金');
    await rewrite([useCase('UC-1.md', '小屋を営む', remaining)]);
    expect(selectedTags()).toEqual(['お金']);
    expect(rows()).toEqual([]);

    await click(SELECTED_TAGS, 'お金');

    expect(rows()).toEqual(['UC-1小屋を営む']);
  });
});

describe('タグの一覧', () => {
  const tagRows = () => textsOf(`${TAGS} [aria-pressed]`);
  const toggleGroup = (name: string) => act(async () => container.querySelector<HTMLElement>(`${TAGS} [aria-label="「${name}」の下のタグ"]`)?.click());
  const manyTags = (count: number) => Array.from({ length: count }, (_, index) => `タグ${index + 1}`);

  it('見出しを押すと一覧を閉じ、もう一度押すと開く', async () => {
    await openApp([useCase('UC-1.md', '小屋を営む', ['電話'])]);

    await click(TAGS, 'タグ');
    expect(tagRows()).toEqual([]);
    await click(TAGS, 'タグ');

    expect(tagRows()).toEqual(['電話1']);
  });

  it('タグが 1 つも無ければ、表示しない', async () => {
    await openApp([useCase('UC-1.md', '小屋を営む')]);

    expect(container.querySelector(TAGS)).toBeNull();
  });

  it.each([
    [12, false],
    [13, true],
  ])('タグが %i 個のとき、タグを探す欄を表示するか: %s', async (count, isShown) => {
    await openApp([useCase('UC-1.md', '小屋を営む', manyTags(count))]);

    expect(container.querySelector(`${TAGS} input`) !== null).toBe(isShown);
  });

  describe('/ で階層にしたタグ', () => {
    const files = [
      useCase('UC-1.md', '小屋を営む', ['機能/予約/変更', '電話']),
      useCase('UC-2.md', '宿泊を予約する', ['機能/予約']),
      useCase('UC-3.md', '空きを知らせる', ['機能/空き状況']),
      useCase('UC-4.md', '小屋を閉める'),
      useCase('UC-5.md', '小屋を点検する', ['機能']),
    ];

    it('下のタグを持つタグを、件数が少なくても先に並べ、それぞれの下に、1 段ずつ下げて表示する', async () => {
      const calls = Array.from({ length: 5 }, (_, index) => useCase(`UC-${index + 6}.md`, '電話を受ける', ['電話']));
      await openApp([...files, ...calls]);

      expect(tagRows()).toEqual(['機能4', '予約2', '変更1', '空き状況1', '電話6']);
      expect(textsOf(`${TAGS} li li [aria-pressed]`)).toEqual(['予約2', '変更1', '空き状況1']);
      expect(textsOf(`${TAGS} li li li [aria-pressed]`)).toEqual(['変更1']);
    });

    it('親のタグを押すと、そのタグか、その下のタグを持つ UC だけを一覧に表示し、もう一度押すと外れる', async () => {
      await openApp(files);

      await click(TAGS, '機能');
      expect(selectedTags()).toEqual(['機能']);
      expect(rows()).toEqual(['UC-1小屋を営む', 'UC-2宿泊を予約する', 'UC-3空きを知らせる', 'UC-5小屋を点検する']);

      await click(TAGS, '機能');
      expect(selectedTags()).toEqual([]);
      expect(rows()).toHaveLength(5);
    });

    it('本文の題名の下には経路をすべて表示し、押すとそのタグで一覧を絞り込む', async () => {
      await openApp(files);
      expect(textsOf('main header [aria-label="タグ"] [aria-pressed]')).toEqual(['機能/予約/変更', '電話']);

      await click('main header', '機能/予約/変更');

      expect(selectedTags()).toEqual(['機能/予約/変更']);
      expect(rows()).toEqual(['UC-1小屋を営む']);
    });

    it('親のタグも数えて、タグを探す欄を表示するかを決める', async () => {
      const underOneParent = (count: number) => manyTags(count).map((tag) => `機能/${tag}`);
      const { rewrite } = await openApp([useCase('UC-1.md', '小屋を営む', underOneParent(11))]);
      expect(container.querySelector(`${TAGS} input`)).toBeNull();

      await rewrite([useCase('UC-1.md', '小屋を営む', underOneParent(12))]);

      expect(container.querySelector(`${TAGS} input`)).not.toBeNull();
    });
  });

  it('タグを探す欄に文字を打つと、階層の無いタグは、その文字を含むものだけを表示する', async () => {
    await openApp([useCase('UC-1.md', '小屋を営む', manyTags(13))]);

    await type('タグを名前で探す', '１3');

    expect(textsOf(`${TAGS} li`)).toEqual(['タグ131']);
  });

  it('タグを探す欄に打った文字を含むタグが無ければ、無いことを示す', async () => {
    await openApp([useCase('UC-1.md', '小屋を営む', manyTags(13))]);

    await type('タグを名前で探す', '釜飯');

    expect(tagRows()).toEqual([]);
    expect(textsOf(`${TAGS} p`)).toEqual(['当てはまるタグがありません']);
  });

  it('タグが 12 個までなら、階層の無いタグが 8 個を超えても、すべて表示する', async () => {
    await openApp([useCase('UC-1.md', '小屋を営む', manyTags(12))]);

    expect(tagRows()).toHaveLength(12);
  });

  it('探しているあいだにタグが 12 個に減って、探す欄が消えたら、すべてのタグを表示する', async () => {
    const { rewrite } = await openApp([useCase('UC-1.md', '小屋を営む', manyTags(13))]);
    await type('タグを名前で探す', 'タグ12');
    expect(tagRows()).toHaveLength(1);

    await rewrite([useCase('UC-1.md', '小屋を営む', manyTags(12))]);

    expect(tagRows()).toHaveLength(12);
  });

  describe('タグが多いとき', () => {
    const files = [useCase('UC-1.md', '小屋を営む', [...manyTags(12), '機能/予約']), useCase('UC-2.md', '宿泊を予約する', ['タグ12', '機能/予約'])];

    it.each([
      [8, [], 8],
      [9, ['ほか 1 件を表示'], 8],
    ])('階層の無いタグが %i 個のとき、残りを表示するボタンは %j', async (count, buttons, shown) => {
      const layered = Array.from({ length: 5 }, (_, index) => `機能/${index + 1}`);
      await openApp([useCase('UC-1.md', '小屋を営む', [...manyTags(count), ...layered])]);

      expect(textsOf(`${TAGS} button`).filter((text) => text?.startsWith('ほか'))).toEqual(buttons);
      expect(tagRows()).toHaveLength(shown + 1);
    });

    it('タグを探す欄に当てはまるタグは、8 個を超えても、すべて表示する', async () => {
      await openApp(files);

      await type('タグを名前で探す', 'タグ');

      expect(tagRows()).toHaveLength(12);
    });

    it('下のタグは閉じておき、階層の無いタグは件数の多い 8 個だけを表示する', async () => {
      await openApp(files);

      expect(tagRows()).toEqual(['機能2', 'タグ122', 'タグ11', 'タグ21', 'タグ31', 'タグ41', 'タグ51', 'タグ61', 'タグ71']);
    });

    it('「ほか」を押すと残りのタグも、三角を押すと下のタグも表示し、「件数の多いものだけにする」で残りのタグを隠す', async () => {
      await openApp(files);

      await click(TAGS, 'ほか 4 件を表示');
      await toggleGroup('機能');

      expect(tagRows()).toHaveLength(14);
      expect(tagRows().slice(0, 2)).toEqual(['機能2', '予約2']);
      await click(TAGS, '件数の多いものだけにする');
      expect(tagRows()).toHaveLength(10);
    });

    it('タグを探す欄に文字を打つと、閉じたまとまりの中のタグも、当てはまれば表示する', async () => {
      await openApp(files);

      await type('タグを名前で探す', '予約');

      expect(tagRows()).toEqual(['機能2', '予約2']);
    });

    it('タグを探しているあいだに三角を押しても、開いていたまとまりは、探し終えたあとも開いたままにする', async () => {
      await openApp(files);
      await toggleGroup('機能');

      await type('タグを名前で探す', '予約');
      await toggleGroup('機能');
      expect(tagRows()).toEqual(['機能2', '予約2']);
      await type('タグを名前で探す', '');

      expect(tagRows()).toContain('予約2');
    });
  });
});
