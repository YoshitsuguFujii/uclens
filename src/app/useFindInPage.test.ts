// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MarkdownFile } from '../core/snapshot';
import { createMemorySource } from '../platform/memorySource';
import { App } from './App';

let root: Root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // jsdom に無いもの。レイアウトをしないので、位置はどれも 0 とする
  vi.stubGlobal('CSS', { escape: (text: string) => text });
  Range.prototype.getBoundingClientRect = () => new DOMRect();
  Element.prototype.scrollIntoView = () => {};
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

async function openApp(files: MarkdownFile[]) {
  const snapshot = (current: MarkdownFile[]) => ({ rootPath: '/work', coverage: 'directory' as const, files: current, unloaded: [] });
  const source = createMemorySource(snapshot(files));
  const container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
  await act(async () => root.render(createElement(App, { source, host: 'app' })));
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

describe('最初の一致が、閉じた枝の中にあるとき', () => {
  const useCase = {
    path: 'UC-010.md',
    text: '# UC-010: 荷上げ\n\n## 主成功シナリオ\n\n1. 頼む。\n2. 予約を示す。\n\n## 拡張\n\n1a. 雨:\n  1a1. 予約を延ばす。',
  };
  const isBranchOpen = () => !element('[data-branch="1a"]').hidden;

  it('打っている間は、枝を開かず、どの一致にも移らない', async () => {
    await openApp([useCase]);
    await openFind();

    await type('予約');

    expect(status()).toBe('2 件');
    expect(isBranchOpen()).toBe(false);
  });

  it('Enter で移ると、枝を開く', async () => {
    await openApp([useCase]);
    await openFind();
    await type('予約');

    await press('Enter');

    expect(status()).toBe('1 / 2');
    expect(isBranchOpen()).toBe(true);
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

  it('変換を取り消す Esc では、検索を閉じない', async () => {
    await openApp([note('予約')]);
    await openFind();

    await press('Escape', { isComposing: true });

    expect(document.querySelector('search')).not.toBeNull();
  });
});

describe('Esc', () => {
  it('検索を閉じ、本文にフォーカスを移す', async () => {
    await openApp([note('予約')]);
    await openFind();

    await press('Escape');

    expect(document.querySelector('search')).toBeNull();
    expect(document.activeElement).toBe(element('main'));
  });

  it('文字の大きさのメニューが手前に開いていれば、メニューだけを閉じる', async () => {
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

    expect(element('main').textContent).toBe('予約');
    expect(document.activeElement).toBe(field());
  });

  it('検索の欄を使っていなければ、本文にフォーカスを移す', async () => {
    await openSecondDocument();

    expect(element('main').textContent).toBe('二つ目');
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
    expect(element('main').textContent).toBe('二つ目');
  });
});

describe('一致に付ける色', () => {
  class FakeHighlight extends Set<Range> {
    priority = 0;
  }
  const texts = (name: string) => [...(CSS.highlights.get(name) ?? [])].map(String);

  beforeEach(() => {
    vi.stubGlobal('Highlight', FakeHighlight);
    vi.stubGlobal('CSS', { escape: (text: string) => text, highlights: new Map() });
  });

  it('語を変えると、前の語の一致から色を外し、新しい語の一致だけに付ける', async () => {
    await openApp([note('# 手引き\n\nシステムとシナリオ。キャンセルの手順。')]);
    await openFind();
    await type('シ');
    const forFirstWord = CSS.highlights.get('find-match');
    expect(texts('find-match')).toEqual(['シ', 'シ']);

    await type('キャンセル');

    expect(texts('find-match')).toEqual(['キャンセル']);
    expect(texts('find-current')).toEqual(['キャンセル']);
    // 描き直しが起きるように、登録した Highlight を取り替えずに、中身を入れ替える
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

  it('検索を閉じると、どの一致からも色を外す', async () => {
    await openApp([note('# 手引き\n\nシステムとシナリオ。')]);
    await openFind();
    await type('シ');
    const forWord = [CSS.highlights.get('find-match'), CSS.highlights.get('find-current')];

    await press('Escape');

    expect(forWord.map((highlight) => highlight?.size)).toEqual([0, 0]);
  });
});
