// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemorySource } from '../platform/memorySource';
import { App } from './App';
import { stubMissingInJsdom } from './testing';

let root: Root;
let container: HTMLElement;
let source: ReturnType<typeof createMemorySource>;

const snapshot = {
  rootPath: '/work',
  coverage: 'directory' as const,
  files: [
    { path: 'UC-1.md', text: '# UC-1: 小屋を営む\n\n## 主成功シナリオ\n\n1. [UC-2](UC-2.md)' },
    { path: 'UC-2.md', text: '# UC-2: 宿泊を予約する\n\n## 主成功シナリオ\n\n1. 登山者が日を選ぶ。' },
    { path: '料金.md', text: '# 料金' },
  ],
  unloaded: [],
};

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  stubMissingInJsdom();
  source = createMemorySource(snapshot);
  container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
  await act(async () => root.render(createElement(App, { source, host: 'app' })));
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const find = (selector: string): Element => {
  const element = container.querySelector(selector);
  if (!element) throw new Error(`${selector} が無い`);
  return element;
};
const click = (selector: string) => act(async () => find(selector).dispatchEvent(new MouseEvent('click', { bubbles: true })));
const press = (key: string, options: KeyboardEventInit = {}) => act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key, ...options })));
const pointer = (type: string, target: EventTarget, clientX: number) => act(async () => target.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX })));

const GRAPH_BUTTON = 'header [aria-label="文書のつながりを見渡す"]';
const GRAPH = '[aria-label="文書のつながり"]';
const isGraphOpen = () => container.querySelector(GRAPH) !== null;
const isButtonPressed = () => find(GRAPH_BUTTON).getAttribute('aria-pressed') === 'true';
const title = () => container.querySelector('main h1')?.textContent;
const dot = (path: string) => `[data-path="${path}"]`;

describe('開閉', () => {
  it('ボタンを押すと、すべての文書の点と名前を表示し、もう一度押すと、読んでいた文書に戻る', async () => {
    await click(GRAPH_BUTTON);
    expect(isButtonPressed()).toBe(true);
    expect([...container.querySelectorAll('[data-path]')].map((element) => element.getAttribute('data-path'))).toEqual(['UC-1.md', 'UC-2.md', '料金.md']);
    expect([...container.querySelectorAll(`${GRAPH} text`)].map(({ textContent }) => textContent)).toEqual(['UC-1 小屋を営む', 'UC-2 宿泊を予約する', '料金']);

    await click(GRAPH_BUTTON);

    expect(isGraphOpen()).toBe(false);
    expect(isButtonPressed()).toBe(false);
    expect(title()).toBe('小屋を営む');
  });

  it('Esc で閉じ、本文をキーでスクロールできるように、本文にフォーカスを戻す', async () => {
    await click(GRAPH_BUTTON);

    await press('Escape');

    expect(isGraphOpen()).toBe(false);
    expect(document.activeElement).toBe(find('main'));
  });

  it.each([
    ['ユースケースを探す欄', () => press('p', { metaKey: true }), '[role="dialog"]'],
    ['文字の大きさのメニュー', () => click('[aria-label="文字の大きさと本文の幅"]'), '[aria-label="本文の幅"]'],
  ])('%sを開いているときの Esc は、それだけを閉じる', async (_, openPanel, panel) => {
    await click(GRAPH_BUTTON);
    await openPanel();
    expect(container.querySelector(panel)).not.toBeNull();

    await press('Escape');

    expect(container.querySelector(panel)).toBeNull();
    expect(isGraphOpen()).toBe(true);
  });

  it('文書の中を探す欄とは、同時に開かない', async () => {
    const isFindOpen = () => container.querySelector('search') !== null;
    await press('f', { metaKey: true });
    await click(GRAPH_BUTTON);
    expect([isGraphOpen(), isFindOpen()]).toEqual([true, false]);

    await press('f', { metaKey: true });

    expect([isGraphOpen(), isFindOpen()]).toEqual([false, true]);
  });
});

describe('文書を移る', () => {
  it('点をクリックすると、その文書を開いて、グラフを閉じる', async () => {
    await click(GRAPH_BUTTON);

    await click(dot('UC-2.md'));

    expect(title()).toBe('宿泊を予約する');
    expect(isGraphOpen()).toBe(false);
  });

  it('一覧から文書を開くか、戻るボタンで前の文書へ戻ると、グラフを閉じる', async () => {
    await click(GRAPH_BUTTON);
    await click('aside nav button[title="料金.md"]');
    expect([title(), isGraphOpen()]).toEqual(['料金', false]);

    await click(GRAPH_BUTTON);
    await click('header [aria-label^="戻る"]');

    expect([title(), isGraphOpen()]).toEqual(['小屋を営む', false]);
  });
});

const position = () => find(`${GRAPH} svg > g`).getAttribute('transform');

it('ホイールを回すと図の倍率を変え、ブラウザ自身の拡大とスクロールは起こさない', async () => {
  await click(GRAPH_BUTTON);
  const before = position();
  const wheel = new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true });

  await act(async () => find(`${GRAPH} svg`).dispatchEvent(wheel));

  expect(position()).not.toBe(before);
  expect(wheel.defaultPrevented).toBe(true);
});

describe('ドラッグ', () => {
  async function dragFrom(target: Element, distance: number) {
    await pointer('pointerdown', target, 100);
    await pointer('pointermove', window, 100 + distance);
    await pointer('pointerup', window, 100 + distance);
    await act(async () => target.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  }

  it('点の上から始めても図が動き、離したときに文書は開かない。続けてクリックすれば開く', async () => {
    await click(GRAPH_BUTTON);
    const before = position();

    await dragFrom(find(dot('UC-2.md')), 40);
    expect(position()).not.toBe(before);
    expect([title(), isGraphOpen()]).toEqual(['小屋を営む', true]);
    await dragFrom(find(dot('UC-2.md')), 0);

    expect([title(), isGraphOpen()]).toEqual(['宿泊を予約する', false]);
  });

  it('押している間に少しだけ手がぶれても、クリックとして扱う', async () => {
    await click(GRAPH_BUTTON);

    await dragFrom(find(dot('UC-2.md')), 2);

    expect(title()).toBe('宿泊を予約する');
  });

  it('余白を押して動かすと図が動き、離したあとは、ポインターを動かしても図は動かない', async () => {
    await click(GRAPH_BUTTON);
    const before = position();
    await dragFrom(find(`${GRAPH} svg`), 40);
    const after = position();
    expect(after).not.toBe(before);

    await pointer('pointermove', window, 300);

    expect(position()).toBe(after);
  });
});

describe('点にポインターを乗せる', () => {
  // どれだけ薄いかは見た目の調整なので、薄くする印の有無だけを見る
  const isFaded = (element: Element | null | undefined) => /(^|\s)opacity-/.test(element?.getAttribute('class') ?? '');
  const fadedDots = () => [...container.querySelectorAll('[data-path]')].filter((element) => isFaded(element.parentElement)).map((element) => element.getAttribute('data-path'));

  it('つながらない点だけを薄くし、離すと戻す', async () => {
    await click(GRAPH_BUTTON);

    await pointer('pointerover', find(dot('UC-1.md')), 0);
    expect(fadedDots()).toEqual(['料金.md']);
    await pointer('pointerout', find(dot('UC-1.md')), 0);

    expect(fadedDots()).toEqual([]);
  });

  it('乗せている点の文書が消えたら、ほかの点を薄いままにしない', async () => {
    await click(GRAPH_BUTTON);
    await pointer('pointerover', find(dot('料金.md')), 0);
    expect(fadedDots()).toEqual(['UC-1.md', 'UC-2.md']);

    await act(async () => source.replace({ ...snapshot, files: snapshot.files.filter(({ path }) => path !== '料金.md') }));

    expect(fadedDots()).toEqual([]);
  });
});
