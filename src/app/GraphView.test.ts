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
    { path: 'UC-2.md', text: '# UC-2: 宿泊を予約する\n\n- レベル: ユーザー目的\n\n## 主成功シナリオ\n\n1. 登山者が日を選ぶ。' },
    { path: '料金.md', text: '# 料金' },
    { path: '案内.md', text: '# 案内\n\n[料金](料金.md)' },
  ],
  unloaded: [],
};

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  stubMissingInJsdom();
  resizeArea(1000, 800);
  source = createMemorySource(snapshot);
  container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
  await act(async () => root.render(createElement(App, { source, host: 'app' })));
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** jsdom はレイアウトをしないので、グラフの領域の大きさを決める。 */
function resizeArea(width: number, height: number) {
  vi.spyOn(SVGSVGElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, width, height));
}

const find = (selector: string): HTMLElement => {
  const element = container.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`${selector} が無い`);
  return element;
};
const click = (selector: string) => act(async () => find(selector).dispatchEvent(new MouseEvent('click', { bubbles: true })));
const press = (key: string, options: KeyboardEventInit = {}) => act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key, ...options })));
const pointer = (type: string, target: EventTarget, options: PointerEventInit = {}) => act(async () => target.dispatchEvent(new PointerEvent(type, { bubbles: true, ...options })));
const send = (target: EventTarget, event: Event) => act(async () => target.dispatchEvent(event));

const GRAPH_BUTTON = 'header [aria-label="文書のつながりを見渡す"]';
const GRAPH = '[aria-label="文書のつながり"]';
const isGraphOpen = () => container.querySelector(GRAPH) !== null;
const isButtonPressed = () => find(GRAPH_BUTTON).getAttribute('aria-pressed') === 'true';
const title = () => container.querySelector('main h1')?.textContent;
const dot = (path: string) => `[data-path="${path}"]`;
const dots = () => [...container.querySelectorAll('[data-path]')];
const pathsOf = (elements: Element[]) => elements.map((element) => element.getAttribute('data-path'));
const names = () => [...container.querySelectorAll(`${GRAPH} text`)];
const textsOf = (elements: Element[]) => elements.map(({ textContent }) => textContent);
const transform = () => find(`${GRAPH} svg > g`).getAttribute('transform');
const scale = () => Number(/scale\((.+)\)/.exec(transform() ?? '')?.[1]);
const turnWheel = (deltaY: number) => send(find(`${GRAPH} svg`), new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true }));

// どれだけ薄いかは見た目の調整なので、薄くする印と、消す印の有無だけを見る
const isFaded = (element: Element | null) => /(^|\s)opacity-/.test(element?.getAttribute('class') ?? '');
const isHidden = (element: Element) => element.classList.contains('opacity-0');

const closingWays: [string, () => Promise<unknown>][] = [
  ['ボタン', () => click(GRAPH_BUTTON)],
  ['Esc', () => press('Escape')],
  ['読んでいる文書の点', () => click(dot('UC-1.md'))],
  ['一覧の、読んでいる文書の行', () => click('aside nav [aria-current]')],
];

describe('開閉', () => {
  it('ボタンを押すと、すべての文書の点と名前を表示する', async () => {
    await click(GRAPH_BUTTON);

    expect(isButtonPressed()).toBe(true);
    expect(pathsOf(dots())).toEqual(['UC-1.md', 'UC-2.md', '案内.md', '料金.md']);
    expect(textsOf(names().filter((name) => !isFaded(name)))).toEqual(['UC-1 小屋を営む', 'UC-2 宿泊を予約する', '案内', '料金']);
  });

  it.each(closingWays)('%sで閉じると、本文は、読んでいた文書の読んでいた位置のままになる', async (_, close) => {
    find('main').scrollTop = 120;
    await click(GRAPH_BUTTON);

    await close();

    expect([isGraphOpen(), isButtonPressed()]).toEqual([false, false]);
    expect([title(), find('main').scrollTop]).toEqual(['小屋を営む', 120]);
  });

  it.each(closingWays)('%sで閉じると、本文をキーでスクロールできるように、本文にフォーカスを戻す', async (_, close) => {
    await click(GRAPH_BUTTON);
    find('aside input').focus();

    await close();

    expect(document.activeElement).toBe(find('main'));
  });

  it('開いている間だけ、隠れた本文を操作できなくする', async () => {
    await click(GRAPH_BUTTON);
    expect(find('main').hasAttribute('inert')).toBe(true);

    await click(GRAPH_BUTTON);

    expect(find('main').hasAttribute('inert')).toBe(false);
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

  it('一覧を絞り込む欄で、変換を取り消す Esc では閉じない', async () => {
    await click(GRAPH_BUTTON);

    await send(find('aside input'), new KeyboardEvent('keydown', { key: 'Escape', isComposing: true, bubbles: true }));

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
  it('読んでいない文書の点をクリックすると、その文書を開いて、グラフを閉じる', async () => {
    await click(GRAPH_BUTTON);

    await click(dot('UC-2.md'));

    expect(title()).toBe('宿泊を予約する');
    expect(isGraphOpen()).toBe(false);
  });

  it('一覧から読んでいない文書を開くか、戻るボタンで前の文書へ戻ると、グラフを閉じる', async () => {
    await click(GRAPH_BUTTON);
    await click('aside nav button[title="料金.md"]');
    expect([title(), isGraphOpen()]).toEqual(['料金', false]);

    await click(GRAPH_BUTTON);
    await click('header [aria-label^="戻る"]');

    expect([title(), isGraphOpen()]).toEqual(['小屋を営む', false]);
  });
});

describe('点の見た目', () => {
  it('レベルの色で塗り、レベルの書かれていない UC と補助資料は、別の色にする', async () => {
    await click(GRAPH_BUTTON);

    const colorOf = (path: string) => [...find(dot(path)).classList].find((name) => name.startsWith('text-'));
    expect(['UC-1.md', 'UC-2.md', '料金.md'].map(colorOf)).toEqual(['text-muted', 'text-user-goal', 'text-document']);
  });

  it('読んでいる文書の点だけを、輪で囲む', async () => {
    const ringedDots = () => pathsOf(dots().filter((element) => element.parentElement?.querySelector('.stroke-accent')));
    await click(GRAPH_BUTTON);
    expect(ringedDots()).toEqual(['UC-1.md']);

    await click(dot('UC-2.md'));
    await click(GRAPH_BUTTON);

    expect(ringedDots()).toEqual(['UC-2.md']);
  });
});

describe('拡大と縮小', () => {
  it('ホイールを上へ回すと拡大し、ブラウザ自身の拡大とスクロールは起こさない', async () => {
    await click(GRAPH_BUTTON);
    const before = scale();
    const wheel = new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true });

    await send(find(`${GRAPH} svg`), wheel);

    expect(scale()).toBeGreaterThan(before);
    expect(wheel.defaultPrevented).toBe(true);
  });

  it('Safari でピンチを始めても、ブラウザ自身の拡大は起こさない', async () => {
    await click(GRAPH_BUTTON);
    const pinchStart = new Event('gesturestart', { bubbles: true, cancelable: true });

    await send(find(`${GRAPH} svg`), pinchStart);

    expect(pinchStart.defaultPrevented).toBe(true);
  });

  it('大きく縮小すると名前を消し、拡大して戻すと、また表示する', async () => {
    await click(GRAPH_BUTTON);

    await turnWheel(1000);
    expect(names().every(isHidden)).toBe(true);
    await turnWheel(-1000);

    expect(names().some(isHidden)).toBe(false);
  });

  it('収めるために大きく縮小して開くときは、名前を一瞬も表示しない', async () => {
    resizeArea(200, 120);
    const changes = new MutationObserver(() => {});
    changes.observe(container, { subtree: true, attributeFilter: ['class'] });

    // 待つと、記録が observer の関数に渡り、takeRecords では取れなくなる
    act(() => find(GRAPH_BUTTON).click());
    const changedAfterDrawn = changes.takeRecords().filter(({ target }) => target.nodeName === 'text');

    expect(names().every(isHidden)).toBe(true);
    expect(changedAfterDrawn).toEqual([]);
  });
});

describe('ドラッグ', () => {
  async function dragFrom(target: Element, distance: number, pressed: PointerEventInit = { buttons: 1 }) {
    await pointer('pointerdown', target, { clientX: 100, ...pressed });
    await pointer('pointermove', window, { clientX: 100 + distance, ...pressed });
    await pointer('pointerup', window, { clientX: 100 + distance });
  }
  const dragAndClick = async (target: Element, distance: number) => {
    await dragFrom(target, distance);
    await send(target, new MouseEvent('click', { bubbles: true }));
  };

  it('点の上から始めても図が動き、離したときに文書は開かない。続けてクリックすれば開く', async () => {
    await click(GRAPH_BUTTON);
    const before = transform();

    await dragAndClick(find(dot('UC-2.md')), 40);
    expect(transform()).not.toBe(before);
    expect([title(), isGraphOpen()]).toEqual(['小屋を営む', true]);
    await dragAndClick(find(dot('UC-2.md')), 0);

    expect([title(), isGraphOpen()]).toEqual(['宿泊を予約する', false]);
  });

  it.each([
    ['3px までのぶれは、クリックとして扱い、文書を開く', 3, '宿泊を予約する'],
    ['4px 動かすと、ドラッグとして扱い、文書を開かない', 4, '小屋を営む'],
  ])('点を押している間の %s', async (_, distance, opened) => {
    await click(GRAPH_BUTTON);

    await dragAndClick(find(dot('UC-2.md')), distance);

    expect(title()).toBe(opened);
  });

  it('余白を押して動かすと図が動き、離したあとは、ほかの場所を押したまま動かしても図は動かない', async () => {
    await click(GRAPH_BUTTON);
    const before = transform();
    await dragFrom(find(`${GRAPH} svg`), 40);
    const after = transform();
    expect(after).not.toBe(before);

    await pointer('pointermove', window, { clientX: 300, buttons: 1 });

    expect(transform()).toBe(after);
  });

  it('離した知らせが届かなくても、ボタンが離れていれば、図は動かない', async () => {
    await click(GRAPH_BUTTON);
    await pointer('pointerdown', find(`${GRAPH} svg`), { clientX: 100, buttons: 1 });
    await pointer('pointermove', window, { clientX: 140, buttons: 1 });
    const dragged = transform();

    await pointer('pointermove', window, { clientX: 300, buttons: 0 });

    expect(transform()).toBe(dragged);
  });

  it.each([
    ['右ボタン', { button: 2, buttons: 2 }],
    ['コンテキストメニューを開く Control+クリック', { ctrlKey: true, buttons: 1 }],
  ])('%sでは、図を動かさない', async (_, pressed) => {
    await click(GRAPH_BUTTON);
    const before = transform();

    await dragFrom(find(`${GRAPH} svg`), 40, pressed);

    expect(transform()).toBe(before);
  });
});

describe('点にポインターを乗せる', () => {
  const fadedDots = () => pathsOf(dots().filter((element) => isFaded(element.parentElement)));
  const hover = (path: string) => pointer('pointerover', find(dot(path)));

  it('つながらない点だけを薄くし、離すと戻す', async () => {
    await click(GRAPH_BUTTON);

    await hover('UC-1.md');
    expect(fadedDots()).toEqual(['案内.md', '料金.md']);
    await pointer('pointerout', find(dot('UC-1.md')));

    expect(fadedDots()).toEqual([]);
  });

  it.each([
    ['始点', 'UC-1.md', { hierarchy: false, reference: true }],
    ['終点', '料金.md', { hierarchy: true, reference: false }],
  ])('線の%sに乗せると、その線はそのままで、つながらない線を薄くする', async (_, path, faded) => {
    await click(GRAPH_BUTTON);

    await hover(path);

    // UC-1 から UC-2 への線は推定なので破線、案内から料金への線は参照なので実線
    const hierarchy = find(`${GRAPH} svg > g > line[stroke-dasharray]`);
    const reference = find(`${GRAPH} svg > g > line:not([stroke-dasharray])`);
    expect({ hierarchy: isFaded(hierarchy), reference: isFaded(reference) }).toEqual(faded);
  });

  it('名前を消す倍率でも、乗せた点とつながる点の名前は表示する', async () => {
    await click(GRAPH_BUTTON);
    await turnWheel(1000);

    await hover('UC-1.md');

    expect(textsOf(names().filter((name) => !isFaded(name)))).toEqual(['UC-1 小屋を営む', 'UC-2 宿泊を予約する']);
  });

  it('乗せた点の名前だけを、下へずらす', async () => {
    await click(GRAPH_BUTTON);

    await hover('UC-1.md');

    expect(textsOf(names().filter((name) => /(^|\s)translate-y-/.test(name.getAttribute('class') ?? '')))).toEqual(['UC-1 小屋を営む']);
  });

  it('乗せている点の文書が消えたら、ほかの点を薄いままにしない', async () => {
    await click(GRAPH_BUTTON);
    await hover('料金.md');
    expect(fadedDots()).toEqual(['UC-1.md', 'UC-2.md']);

    await act(async () => source.replace({ ...snapshot, files: snapshot.files.filter(({ path }) => path !== '料金.md') }));

    expect(fadedDots()).toEqual([]);
  });
});
