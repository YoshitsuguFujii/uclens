// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MarkdownFile } from '../core/snapshot';
import { createMemorySource } from '../platform/memorySource';
import { App } from './App';
import { stubMissingInJsdom } from './testing';

let root: Root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  stubMissingInJsdom();
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function openApp(files: MarkdownFile[]) {
  const snapshot = (current: MarkdownFile[]) => ({ rootPath: '/work', coverage: 'directory' as const, files: current, unloaded: [] });
  const source = createMemorySource(snapshot(files));
  const container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
  await act(async () => root.render(createElement(App, { source, host: 'app', language: 'ja' })));
  return { rewrite: (changed: MarkdownFile[]) => act(async () => source.replace(snapshot(changed))) };
}

const element = <T extends Element = HTMLElement>(selector: string) => {
  const found = document.querySelector<T & Element>(selector);
  if (!found) throw new Error(`${selector} が無い`);
  return found;
};
const field = () => element<HTMLInputElement>('search input');
const status = () => element('search [role=status]').textContent;
const press = (key: string, options: KeyboardEventInit = {}) =>
  act(async () => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...options })));
const openFind = () => press('f', { metaKey: true });

async function type(text: string, { isComposing = false } = {}) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field(), text);
    field().dispatchEvent(new InputEvent('input', { bubbles: true, isComposing }));
  });
}

const note = (text: string): MarkdownFile => ({ path: 'README.md', text });
const firstMatchInBranch1a: MarkdownFile = {
  path: 'UC-010.md',
  text: '# UC-010: 荷上げ\n\n## 主成功シナリオ\n\n1. 頼む。\n2. 予約を示す。\n\n## 拡張\n\n1a. 雨:\n  1a1. 予約を延ばす。',
};

describe('検索の欄を開くとき', () => {
  it('上の帯のボタンで開き、欄にフォーカスを移す', async () => {
    await openApp([note('予約')]);

    await act(async () => element('header [aria-label^="この文書の中を探す"]').click());

    expect(document.activeElement).toBe(field());
  });

  it('本文を読んでいるときにもう一度 ⌘F を押すと、欄にフォーカスを戻し、前の語をすべて選ぶ', async () => {
    await openApp([note('予約')]);
    await openFind();
    await type('予約');
    element('main').focus();

    await openFind();

    expect(document.activeElement).toBe(field());
    expect([field().selectionStart, field().selectionEnd]).toEqual([0, 2]);
    expect(status()).toBe('1 / 1');
  });
});

it('右の欄に出る、ほかの文書の題名には、一致しない', async () => {
  await openApp([
    { path: 'UC-010.md', text: '# UC-010: 荷上げ\n\n- レベル: ユーザー目的\n\n## 主成功シナリオ\n\n1. [小屋を開ける](UC-011.md)。' },
    { path: 'UC-011.md', text: '# UC-011: 鍵を借りる\n\n- レベル: サブ機能\n\n## 主成功シナリオ\n\n1. 頼む。' },
  ]);
  await openFind();

  await type('鍵を借りる');

  expect(element('main aside').textContent).toContain('鍵を借りる');
  expect(status()).toBe('見つかりません');
});

it.each([
  ['UC', '# UC-010: 荷上げ\n\n- レベル: 要約\n- 備考: 天候が悪い日を除く'],
  ['補助資料', '# 荷上げの記録\n\n天候が悪い日を除く。'],
])('%sの題名の下に出るタグには、一致しない', async (_, body) => {
  await openApp([{ path: '荷上げ.md', text: `---\ntags: [天候]\n---\n${body}` }]);
  await openFind();

  await type('天候');

  expect(element('main [aria-label="タグ"]').textContent).toBe('天候');
  expect(status()).toBe('1 / 1');
});

describe('前後のボタン', () => {
  const button = (label: string) => element<HTMLButtonElement>(`search [aria-label^="${label}の一致"]`);

  it('次と前の一致へ移る', async () => {
    await openApp([note('予約一\n\n予約二\n\n予約三')]);
    await openFind();
    await type('予約');

    await act(async () => button('次').click());
    expect(status()).toBe('2 / 3');
    await act(async () => button('前').click());
    await act(async () => button('前').click());

    expect(status()).toBe('3 / 3');
  });

  it('一致が無ければ、押せない', async () => {
    await openApp([note('予約')]);
    await openFind();
    await type('予約');
    expect([button('前').disabled, button('次').disabled]).toEqual([false, false]);

    await type('無い語');

    expect([button('前').disabled, button('次').disabled]).toEqual([true, true]);
  });
});

describe('横に長い部分の中の一致へ移るとき', () => {
  it.each([
    ['表', '| 期限 |\n|---|\n| 予約の前日 |', '.table-scroll'],
    ['コードブロック', '```\n予約の前日\n```', 'pre'],
  ])('%sを横にも動かし、一致を枠の中央に出す', async (_, text, frame) => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 0, 100, 50));
    Range.prototype.getBoundingClientRect = () => new DOMRect(300, 0, 40, 10);
    await openApp([note(text)]);
    await openFind();

    await type('予約');

    const [centerOfMatch, centerOfFrame] = [320, 70];
    expect(element(`main ${frame}`).scrollLeft).toBe(centerOfMatch - centerOfFrame);
  });
});

describe('最初の一致が、閉じた枝の中にあるとき', () => {
  const isBranchOpen = () => !element('[data-branch="1a"]').matches('[data-closed]');

  it('打っている間は、枝を開かず、どの一致にも移らない', async () => {
    await openApp([firstMatchInBranch1a]);
    await openFind();

    await type('予約');

    expect(status()).toBe('2 件');
    expect(isBranchOpen()).toBe(false);
  });

  it('Enter で移ると、枝を開く', async () => {
    await openApp([firstMatchInBranch1a]);
    await openFind();
    await type('予約');

    await press('Enter');

    expect(status()).toBe('1 / 2');
    expect(isBranchOpen()).toBe(true);
  });
});

describe('語を打ち足したり、打ち直したりしたとき', () => {
  const moveToLastOf = async (texts: string[], separator = '\n\n') => {
    await openApp([note(texts.join(separator))]);
    await openFind();
    await type('予');
    for (let moved = 1; moved < texts.length; moved++) await press('Enter');
    expect(status()).toBe(`${texts.length} / ${texts.length}`);
  };

  it.each([
    ['別の段落', '\n\n'],
    ['同じ段落', 'と'],
  ])('いまの一致が、打ち足した語にも一致すれば、前の一致が%sにあっても、その一致に残る', async (_, separator) => {
    await moveToLastOf(['予定', '予約一', '予約二'], separator);

    await type('予約');

    expect(status()).toBe('2 / 2');
  });

  it('一致の無い語になっても、直せば、最後に移った一致から探す', async () => {
    await moveToLastOf(['予定', '予約一', '予約二']);

    await type('予う');
    expect(status()).toBe('見つかりません');
    await type('予約');

    expect(status()).toBe('2 / 2');
  });

  it('語を消してから打てば、最後に移った一致ではなく、読んでいる位置から探す', async () => {
    await moveToLastOf(['予定', '予約一', '予約二']);

    await type('');
    await type('予約');

    expect(status()).toBe('1 / 2');
  });

  describe('次の一致が、閉じた枝の中になったとき', () => {
    const withLastStep = (lastStep: string): MarkdownFile => ({
      path: 'UC-010.md',
      text: `# UC-010: 荷上げ\n\n## 主成功シナリオ\n\n1. 予約を頼む。\n2. 予定を示す。\n3. ${lastStep}\n\n## 拡張\n\n2a. 雨:\n  2a1. 予約を延ばす。`,
    });
    const typeUntilClosedBranch = async () => {
      const app = await openApp([withLastStep('予約を終える。')]);
      await openFind();
      await type('予');
      await press('Enter');
      expect(status()).toBe('2 / 4');

      await type('予約');

      expect(status()).toBe('3 件');
      expect(element('[data-branch="2a"]').matches('[data-closed]')).toBe(true);
      return app;
    };

    it('Enter で、その一致へ移る', async () => {
      await typeUntilClosedBranch();

      await press('Enter');

      expect(status()).toBe('2 / 3');
      expect(element('[data-branch="2a"]').matches('[data-closed]')).toBe(false);
    });

    it('移る前にファイルが書き換わっても、Enter で、その一致へ移る', async () => {
      const { rewrite } = await typeUntilClosedBranch();
      await rewrite([withLastStep('予約を終え、次の予約を待つ。')]);
      expect(status()).toBe('4 件');

      await press('Enter');

      expect(status()).toBe('2 / 4');
    });
  });
});

describe('読んでいる位置から探し始めるとき', () => {
  const TOP_OF_MAIN = 100;
  const bottomAt = (y: number) => new DOMRect(0, y, 0, 0);

  beforeEach(() => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(bottomAt(TOP_OF_MAIN));
  });

  it.each([
    ['本文の上端までに終わる一致は、飛ばす', TOP_OF_MAIN, '2 / 2'],
    ['1px でも見えている一致は、飛ばさない', TOP_OF_MAIN + 1, '1 / 2'],
  ])('%s', async (_, bottomOfFirst, shown) => {
    Range.prototype.getBoundingClientRect = function () {
      return bottomAt(this.startContainer.textContent === '予約一' ? bottomOfFirst : TOP_OF_MAIN + 50);
    };
    await openApp([note('予約一\n\n予約二')]);
    await openFind();

    await type('予約');

    expect(status()).toBe(shown);
  });

  it('最後に移った一致のある文書から、ほかの文書へ移ったあとは、移った先で読んでいる位置から探す', async () => {
    Range.prototype.getBoundingClientRect = function () {
      return bottomAt(this.startContainer.textContent === '予約二' ? TOP_OF_MAIN : TOP_OF_MAIN + 50);
    };
    await openApp([note('予約一'), { path: 'b.md', text: '# 二つ目\n\n予約二\n\n予約三' }]);
    await openFind();
    await type('予約');
    await type('予約の控え');
    expect(status()).toBe('見つかりません');

    await act(async () => element('nav [title="b.md"]').click());
    await type('予約');

    expect(status()).toBe('2 / 2');
  });

  it.each([
    ['条件の行が本文の上端までに終わっていれば、飛ばす', TOP_OF_MAIN, '2 / 2'],
    ['条件の行が 1px でも見えていれば、飛ばさない', TOP_OF_MAIN + 1, '2 件'],
  ])('閉じた枝の中の一致は、%s', async (_, bottomOfCondition, shown) => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return bottomAt(this.querySelector(':scope > [data-extension="1a"]') ? bottomOfCondition : TOP_OF_MAIN);
    });
    Range.prototype.getBoundingClientRect = function () {
      return bottomAt(this.startContainer.parentElement?.closest('[data-closed]') ? 0 : TOP_OF_MAIN + 50);
    };
    await openApp([firstMatchInBranch1a]);
    await openFind();

    await type('予約');

    expect(status()).toBe(shown);
  });
});

describe('検索の途中で、ファイルが書き換わったとき', () => {
  it('いまの一致が残っていれば、前に一致が増えても、その一致のままにする', async () => {
    const { rewrite } = await openApp([note('予約一\n\n- 予約二')]);
    await openFind();
    await type('予約');
    await press('Enter');
    expect(status()).toBe('2 / 2');

    await rewrite([note('予約一と予約の控え\n\n- 予約二')]);

    expect(status()).toBe('3 / 3');
  });

  it.each([
    ['後ろの文字が変わっても', { before: '予約一と予約二', after: '予約一と予約二。', moves: 1, shown: '2 / 2' }],
    ['前に文字が増えても', { before: '予約一と予約二', after: '予約一と、次の予約二', moves: 1, shown: '2 / 2' }],
    ['段落の先頭に一致が無くても', { before: '今日も明日も予約', after: '今日も明日も予約。', moves: 0, shown: '1 / 1' }],
  ])('いまの一致がある段落が書き換わったとき、%s、いちばん近い一致に残る', async (_, { before, after, moves, shown }) => {
    const { rewrite } = await openApp([note(before)]);
    await openFind();
    await type('予約');
    for (let moved = 0; moved < moves; moved++) await press('Enter');
    expect(status()).toBe(shown);

    await rewrite([note(after)]);

    expect(status()).toBe(shown);
  });

  it('いまの一致が無くなれば、どの一致にもいないことにする', async () => {
    const { rewrite } = await openApp([note('予約一\n\n- 予約二')]);
    await openFind();
    await type('予約');
    await press('Enter');

    await rewrite([note('予約一')]);

    expect(status()).toBe('1 件');
  });
});

describe('日本語を変換している間', () => {
  it('変換の途中の文字では探さず、確定した文字で探す', async () => {
    await openApp([note('予約')]);
    await openFind();

    await type('予約', { isComposing: true });
    expect(status()).toBe('');

    await act(async () => field().dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })));
    expect(status()).toBe('1 / 1');
  });

  it.each([
    ['変換中と伝える', { isComposing: true }],
    ['keyCode だけで変換中を示す', { keyCode: 229 }],
  ])('変換を確定する Enter では、%sブラウザでも、次の一致へ移らない', async (_, composing) => {
    await openApp([note('予約一\n\n予約二')]);
    await openFind();
    await type('予約');

    await press('Enter', composing);

    expect(status()).toBe('1 / 2');
  });

  it('変換を取り消す Esc では、検索を閉じない', async () => {
    await openApp([note('予約')]);
    await openFind();

    await press('Escape', { isComposing: true });

    expect(document.querySelector('search')).not.toBeNull();
  });
});

const closingWays: [string, () => Promise<unknown>][] = [
  ['Esc', () => press('Escape')],
  ['閉じるボタン', () => act(async () => element('search [aria-label^="検索を閉じる"]').click())],
];

describe('検索を閉じるとき', () => {
  it.each(closingWays)('%sで、欄を消し、本文にフォーカスを移す', async (_, close) => {
    await openApp([note('予約')]);
    await openFind();

    await close();

    expect(document.querySelector('search')).toBeNull();
    expect(document.activeElement).toBe(element('main'));
  });

  it('Esc を押したとき、文字の大きさのメニューが手前に開いていれば、メニューだけを閉じる', async () => {
    await openApp([note('予約')]);
    await openFind();
    const menuButton = () => element('[aria-label="文字の大きさと本文の幅"]');
    await act(async () => menuButton().click());

    await press('Escape');

    expect(menuButton().getAttribute('aria-expanded')).toBe('false');
    expect(document.querySelector('search')).not.toBeNull();
  });
});

describe('ほかの文書へ移ったとき', () => {
  const openSecondDocument = async () => {
    await openApp([note('予約'), { path: 'b.md', text: '# 二つ目' }]);
    await act(async () => element('nav [title="b.md"]').click());
  };

  it('検索の欄を使っていれば、続けて探せるように、欄にフォーカスを残す', async () => {
    await openSecondDocument();
    await openFind();

    await press('[', { metaKey: true });

    expect(element('main .markdown').textContent).toBe('予約');
    expect(document.activeElement).toBe(field());
  });

  it('検索の欄を使っていなければ、本文にフォーカスを移す', async () => {
    await openSecondDocument();

    expect(element('main .markdown').textContent).toBe('二つ目');
    expect(document.activeElement).toBe(element('main'));
  });
});

describe('ユースケースを探す欄を開いている間', () => {
  const openQuickOpen = async () => {
    await openApp([note('予約'), { path: 'b.md', text: '# 二つ目' }]);
    await act(async () => element('nav [title="b.md"]').click());
    await press('p', { metaKey: true });
    element('[role=dialog]');
  };

  it('⌘F を押すと、欄を閉じて、文書の中の検索を開く', async () => {
    await openQuickOpen();

    await openFind();

    expect(document.querySelector('[role=dialog]')).toBeNull();
    expect(document.activeElement).toBe(field());
  });

  it('⌘[ を押しても、欄を開いたまま、文書を移らない', async () => {
    await openQuickOpen();

    await press('[', { metaKey: true });

    expect(document.querySelector('[role=dialog]')).not.toBeNull();
    expect(element('main .markdown').textContent).toBe('二つ目');
  });
});

describe('一致に付ける色', () => {
  class FakeHighlight extends Set<Range> {
    priority = 0;
  }
  const texts = (name: string) => [...(CSS.highlights.get(name) ?? [])].map(String);

  beforeEach(() => {
    vi.stubGlobal('Highlight', FakeHighlight);
    vi.stubGlobal('CSS', { ...CSS, highlights: new Map() });
  });

  it('語を変えると、前の語の一致から色を外し、新しい語の一致だけに付ける', async () => {
    await openApp([note('# 手引き\n\nシステムとシナリオ。キャンセルの手順。')]);
    await openFind();
    await type('シ');
    expect(texts('find-match')).toEqual(['シ', 'シ']);

    await type('キャンセル');

    expect(texts('find-match')).toEqual(['キャンセル']);
    expect(texts('find-current')).toEqual(['キャンセル']);
  });

  it('語を変えても、登録した Highlight を取り替えない', async () => {
    await openApp([note('システムとキャンセル')]);
    await openFind();
    await type('シ');
    const forFirstWord = CSS.highlights.get('find-match');

    await type('キャンセル');

    expect(CSS.highlights.get('find-match')).toBe(forFirstWord);
  });

  it('語を消すと、どの一致からも色を外す', async () => {
    await openApp([note('# 手引き\n\nシステムとシナリオ。')]);
    await openFind();
    await type('シ');
    const forWord = [CSS.highlights.get('find-match'), CSS.highlights.get('find-current')];

    await type('');

    expect(forWord.map((highlight) => highlight?.size)).toEqual([0, 0]);
  });

  it('最初の一致が閉じた枝の中にあって、まだ移っていなければ、いまの一致の色は付けない', async () => {
    await openApp([firstMatchInBranch1a]);
    await openFind();

    await type('予約');

    expect(texts('find-match')).toEqual(['予約', '予約']);
    expect(texts('find-current')).toEqual([]);
  });

  it.each(closingWays)('%sで検索を閉じると、どの一致からも色を外す', async (_, close) => {
    await openApp([note('# 手引き\n\nシステムとシナリオ。')]);
    await openFind();
    await type('シ');
    const forWord = [CSS.highlights.get('find-match'), CSS.highlights.get('find-current')];

    await close();

    expect(forWord.map((highlight) => highlight?.size)).toEqual([0, 0]);
  });
});
