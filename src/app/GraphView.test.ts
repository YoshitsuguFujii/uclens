// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemorySource } from '../platform/memorySource';
import { App } from './App';
import type { Host } from './host';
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
  placeArea(1000, 800);
  source = createMemorySource(snapshot);
  container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
  await openApp('app');
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const openApp = (host: Host) => act(async () => root.render(createElement(App, { key: host, source, host })));

/** jsdom はレイアウトをしないので、グラフの領域の大きさと位置を決める。 */
function placeArea(width: number, height: number, left = 0, top = 0) {
  vi.spyOn(SVGSVGElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(left, top, width, height));
}

const find = (selector: string): HTMLElement => {
  const element = container.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`${selector} が無い`);
  return element;
};
const click = (selector: string) => act(async () => find(selector).dispatchEvent(new MouseEvent('click', { bubbles: true })));
const press = (key: string, options: KeyboardEventInit = {}) => act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key, ...options })));
const pointer = (type: string, target: EventTarget, options: PointerEventInit = {}) => act(async () => target.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, ...options })));
const send = (target: EventTarget, event: Event) => act(async () => target.dispatchEvent(event));

const WHOLE_GRAPH_BUTTON = 'aside [data-tauri-drag-region] button';
const WHOLE_GRAPH = '[aria-label="文書のつながり"]';
const isWholeGraphOpen = () => container.querySelector(WHOLE_GRAPH) !== null;
const isWholeGraphButtonPressed = () => find(WHOLE_GRAPH_BUTTON).getAttribute('aria-pressed') === 'true';
const title = () => container.querySelector('main h1')?.textContent;
const dot = (path: string) => `[data-path="${path}"]`;
const dots = () => [...container.querySelectorAll('[data-path]')];
const pathsOf = (elements: Element[]) => elements.map((element) => element.getAttribute('data-path'));
const names = () => [...container.querySelectorAll(`${WHOLE_GRAPH} text`)];
const textsOf = (elements: Element[]) => elements.map(({ textContent }) => textContent);
const ring = () => find(`${WHOLE_GRAPH} .stroke-accent`);
const groupTransformOf = (circle: Element) => circle.parentElement?.getAttribute('transform') ?? '';
const lines = () => [...container.querySelectorAll(`${WHOLE_GRAPH} svg > g > line`)];
const lineBetween = (source: string, target: string) => {
  const ends = [source, target].map((path) => /translate\((.+?)\)/.exec(groupTransformOf(find(dot(path))))?.[1]).join(' ');
  return lines().find((line) => ['x1', 'y1', 'x2', 'y2'].map((name) => line.getAttribute(name)).join(' ') === ends) ?? null;
};
const hierarchyLine = () => lineBetween('UC-1.md', 'UC-2.md');
const referenceLine = () => lineBetween('案内.md', '料金.md');
const transform = () => find(`${WHOLE_GRAPH} svg > g`).getAttribute('transform') ?? '';
const scaleIn = (value: string) => Number(/scale\((.+)\)/.exec(value)?.[1]);
const scale = () => scaleIn(transform());
const position = () => {
  const [x = NaN, y = NaN] = (transform().match(/-?[\d.]+/g) ?? []).map(Number);
  return { x, y };
};
const diameterOnScreen = (circle: Element) => 2 * Number(circle.getAttribute('r')) * scaleIn(groupTransformOf(circle)) * scale();
const turnWheel = (deltaY: number, at: WheelEventInit = {}) => send(find(`${WHOLE_GRAPH} svg`), new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true, ...at }));

// どれだけ薄いかは見た目の調整なので、薄くする印と、消す印の有無だけを見る
const isDimmedOrHidden = (element: Element | null) => /(^|\s)opacity-/.test(element?.getAttribute('class') ?? '');
const isHidden = (element: Element) => element.classList.contains('opacity-0');

const closingWays: [string, () => Promise<unknown>][] = [
  ['もう一度「全体グラフ」のボタンを押すこと', () => click(WHOLE_GRAPH_BUTTON)],
  ['Esc', () => press('Escape')],
  ['読んでいる文書の点', () => click(dot('UC-1.md'))],
  ['一覧の、読んでいる文書の行', () => click('aside nav [aria-current]')],
];

describe('全体のグラフの開閉', () => {
  it('等倍で収まるときは、「全体グラフ」のボタンを押すと、すべての文書の点と名前を表示する', async () => {
    await click(WHOLE_GRAPH_BUTTON);

    expect(isWholeGraphButtonPressed()).toBe(true);
    expect(pathsOf(dots())).toEqual(['UC-2.md', '案内.md', '料金.md', 'UC-1.md']);
    expect(textsOf(names().filter((name) => !isDimmedOrHidden(name)))).toEqual(['UC-2 宿泊を予約する', '案内', '料金', 'UC-1 小屋を営む']);
  });

  it.each(closingWays)('%sで閉じると、本文は、読んでいた文書の読んでいた位置のままになる', async (_, close) => {
    find('main').scrollTop = 120;
    await click(WHOLE_GRAPH_BUTTON);

    await close();

    expect([isWholeGraphOpen(), isWholeGraphButtonPressed()]).toEqual([false, false]);
    expect([title(), find('main').scrollTop]).toEqual(['小屋を営む', 120]);
  });

  it.each(closingWays)('%sで閉じると、本文をキーでスクロールできるように、本文にフォーカスを戻す', async (_, close) => {
    await click(WHOLE_GRAPH_BUTTON);
    find('aside input').focus();

    await close();

    expect(document.activeElement).toBe(find('main'));
  });

  it('開いている間だけ、隠れた本文を操作できなくする', async () => {
    await click(WHOLE_GRAPH_BUTTON);
    expect(find('main').hasAttribute('inert')).toBe(true);

    await click(WHOLE_GRAPH_BUTTON);

    expect(find('main').hasAttribute('inert')).toBe(false);
  });

  it.each([
    ['ユースケースを探す欄', () => press('p', { metaKey: true }), '[role="dialog"]'],
    ['文字の大きさのメニュー', () => click('[aria-label="文字の大きさと本文の幅"]'), '[aria-label="本文の幅"]'],
  ])('%sを開いているときの Esc は、それだけを閉じる', async (_, openPanel, panel) => {
    await click(WHOLE_GRAPH_BUTTON);
    await openPanel();
    expect(container.querySelector(panel)).not.toBeNull();

    await press('Escape');

    expect(container.querySelector(panel)).toBeNull();
    expect(isWholeGraphOpen()).toBe(true);
  });

  it('一覧を絞り込む欄で、変換を取り消す Esc では閉じない', async () => {
    await click(WHOLE_GRAPH_BUTTON);

    await send(find('aside input'), new KeyboardEvent('keydown', { key: 'Escape', isComposing: true, bubbles: true }));

    expect(isWholeGraphOpen()).toBe(true);
  });

  it('文書の中を探す欄とは、同時に開かない', async () => {
    const isFindOpen = () => container.querySelector('search') !== null;
    await press('f', { metaKey: true });
    await click(WHOLE_GRAPH_BUTTON);
    expect([isWholeGraphOpen(), isFindOpen()]).toEqual([true, false]);

    await press('f', { metaKey: true });

    expect([isWholeGraphOpen(), isFindOpen()]).toEqual([false, true]);
  });
});

describe('文書を移る', () => {
  it('読んでいない文書の点をクリックすると、その文書を開いて、グラフを閉じる', async () => {
    await click(WHOLE_GRAPH_BUTTON);

    await click(dot('UC-2.md'));

    expect(title()).toBe('宿泊を予約する');
    expect(isWholeGraphOpen()).toBe(false);
  });

  it('一覧から読んでいない文書を開くと、グラフを閉じる', async () => {
    await click(WHOLE_GRAPH_BUTTON);

    await click('aside nav button[title="料金.md"]');

    expect([title(), isWholeGraphOpen()]).toEqual(['料金', false]);
  });

  it('全体グラフから文書を開いたあと、戻るボタンで、全体グラフ、読んでいた文書の順に戻る', async () => {
    find('main').scrollTop = 120;
    await click(WHOLE_GRAPH_BUTTON);
    await click(dot('UC-2.md'));

    await click('header [aria-label^="戻る"]');
    expect(isWholeGraphOpen()).toBe(true);
    await click('header [aria-label^="戻る"]');

    expect([title(), isWholeGraphOpen(), find('main').scrollTop]).toEqual(['小屋を営む', false, 120]);
  });
});

describe('点の見た目', () => {
  it('レベルの色で塗り、レベルの書かれていない UC と補助資料は、別の色にする', async () => {
    await click(WHOLE_GRAPH_BUTTON);

    const colorOf = (path: string) => [...find(dot(path)).classList].find((name) => name.startsWith('text-'));
    expect(['UC-1.md', 'UC-2.md', '料金.md'].map(colorOf)).toEqual(['text-muted', 'text-user-goal', 'text-document']);
  });

  it('読んでいる文書の点だけを、輪で囲む', async () => {
    const ringedDots = () => pathsOf(dots().filter((element) => groupTransformOf(element) === groupTransformOf(ring())));
    await click(WHOLE_GRAPH_BUTTON);
    expect(ringedDots()).toEqual(['UC-1.md']);

    await click(dot('UC-2.md'));
    await click(WHOLE_GRAPH_BUTTON);

    expect(ringedDots()).toEqual(['UC-2.md']);
  });

  it('読んでいる文書の点と輪を、ほかのすべての点より手前に描く', async () => {
    await click(WHOLE_GRAPH_BUTTON);

    const dotsAndRing = [...container.querySelectorAll(`[data-path], ${WHOLE_GRAPH} .stroke-accent`)];
    expect(new Set(dotsAndRing.slice(-2))).toEqual(new Set([ring(), find(dot('UC-1.md'))]));
  });
});

describe('開くときの動き', () => {
  const AREA_CENTER = { x: 500, y: 400 };
  const onScreen = ([x = NaN, y = NaN]: number[]) => ({ x: x * scale() + position().x, y: y * scale() + position().y });
  const spiralOf = (circle: Element) => circle.parentElement?.parentElement?.style;

  const openWithOnlySubfunctions = async () => {
    const subfunction = (number: number) => ({ path: `UC-${number}.md`, text: `# UC-${number}: 手順 ${number}\n\n- レベル: サブ機能\n\n[次](UC-${(number % 5) + 1}.md)` });
    await act(async () => source.replace({ ...snapshot, files: [1, 2, 3, 4, 5].map(subfunction) }));
    await click(WHOLE_GRAPH_BUTTON);
  };

  it('レベルが片寄った文書群でも、領域の中央に近い点ほど、先に動き始める', async () => {
    await openWithOnlySubfunctions();
    const distanceFromAreaCenter = (circle: Element) => {
      const { x, y } = onScreen((/translate\((.+?)\)/.exec(groupTransformOf(circle))?.[1] ?? '').split(' ').map(Number));
      return Math.hypot(x - AREA_CENTER.x, y - AREA_CENTER.y);
    };

    const delaysFromCenter = dots()
      .sort((a, b) => distanceFromAreaCenter(a) - distanceFromAreaCenter(b))
      .map((circle) => parseFloat(spiralOf(circle)?.animationDelay ?? ''));

    expect(delaysFromCenter[0]).toBe(0);
    expect(delaysFromCenter).toEqual([...new Set(delaysFromCenter)].sort((a, b) => a - b));
  });

  it('レベルが片寄った文書群でも、どの点の渦も、軸を領域の中央に置く', async () => {
    await openWithOnlySubfunctions();

    const axes = dots().map((circle) => onScreen((spiralOf(circle)?.transformOrigin ?? '').split(' ').map(parseFloat)));

    expect(axes).toHaveLength(5);
    for (const axis of axes) {
      expect(axis.x).toBeCloseTo(AREA_CENTER.x);
      expect(axis.y).toBeCloseTo(AREA_CENTER.y);
    }
  });

  it('動きが終わったあとに、開いたまま文書とリンクが増えても、点・線・名前を、もう動かさない', async () => {
    const marksInMotion = () => [...container.querySelectorAll(`${WHOLE_GRAPH} .graph-spiral, ${WHOLE_GRAPH} .graph-settle`)];
    await click(WHOLE_GRAPH_BUTTON);
    expect(marksInMotion()).not.toHaveLength(0);
    const lastToSettle = names().at(-1)?.parentElement;
    if (!lastToSettle) throw new Error('名前が無い');
    // jsdom には AnimationEvent が無いので、React は、動きの終わりを、古い名前の知らせで待つ
    await send(lastToSettle, new Event('webkitAnimationEnd', { bubbles: true }));

    await act(async () => source.replace({ ...snapshot, files: [...snapshot.files, { path: '索引.md', text: '# 索引\n\n[料金](料金.md)' }] }));

    expect(pathsOf(dots())).toContain('索引.md');
    expect(marksInMotion()).toHaveLength(0);
  });
});

describe('線の描き分け', () => {
  beforeEach(() => click(WHOLE_GRAPH_BUTTON));

  it('参照の線を、上位・下位の線の下に描く', () => {
    // 後に描いた線が上に重なる
    expect(lines()).toEqual([referenceLine(), hierarchyLine()]);
  });

  it('参照の線だけを、点線にする', () => {
    expect(lines().filter((line) => line.hasAttribute('stroke-dasharray'))).toEqual([referenceLine()]);
  });
});

describe('拡大と縮小', () => {
  it('ホイールを上へ回すと拡大し、ブラウザ自身の拡大とスクロールは起こさない', async () => {
    await click(WHOLE_GRAPH_BUTTON);
    const before = scale();
    const wheel = new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true });

    await send(find(`${WHOLE_GRAPH} svg`), wheel);

    expect(scale()).toBeGreaterThan(before);
    expect(wheel.defaultPrevented).toBe(true);
  });

  it('Safari でピンチを始めても、ブラウザ自身の拡大は起こさない', async () => {
    await click(WHOLE_GRAPH_BUTTON);
    const pinchStart = new Event('gesturestart', { bubbles: true, cancelable: true });

    await send(find(`${WHOLE_GRAPH} svg`), pinchStart);

    expect(pinchStart.defaultPrevented).toBe(true);
  });

  it('領域が画面の左上から離れていても、拡大したときに、ポインターの下にある図の位置は動かない', async () => {
    const area = { left: 330, top: 50 };
    const pointer = { clientX: 600, clientY: 200 };
    placeArea(1000, 800, area.left, area.top);
    await click(WHOLE_GRAPH_BUTTON);
    const underPointer = () => ({
      x: (pointer.clientX - area.left - position().x) / scale(),
      y: (pointer.clientY - area.top - position().y) / scale(),
    });
    const before = { scale: scale(), under: underPointer() };

    await turnWheel(-100, pointer);

    expect(scale()).toBeGreaterThan(before.scale);
    expect(underPointer().x).toBeCloseTo(before.under.x);
    expect(underPointer().y).toBeCloseTo(before.under.y);
  });

  it('開いている間に文書が増えたら、拡大していても、開き直したときと同じ倍率と位置に収め直す', async () => {
    await click(WHOLE_GRAPH_BUTTON);
    await turnWheel(-300, { clientX: 100, clientY: 100 });

    await act(async () => source.replace({ ...snapshot, files: [...snapshot.files, { path: '索引.md', text: '# 索引' }] }));

    const afterAdded = transform();
    await click(WHOLE_GRAPH_BUTTON);
    await click(WHOLE_GRAPH_BUTTON);
    expect(afterAdded).toBe(transform());
  });

  it('開いている間に本文だけが変わったら、拡大した倍率と位置のままにする', async () => {
    await click(WHOLE_GRAPH_BUTTON);
    await turnWheel(-300);
    const zoomed = transform();

    await act(async () => source.replace({ ...snapshot, files: snapshot.files.map((file) => (file.path === '料金.md' ? { ...file, text: '# 料金\n\n一泊の料金。' } : file)) }));

    expect(transform()).toBe(zoomed);
  });

  it('点に乗せていなければ、倍率が 0.8 を下回ると名前を消し、上回ると、また表示する', async () => {
    await click(WHOLE_GRAPH_BUTTON);

    await turnWheel(160);
    expect(scale()).toBeCloseTo(0.801, 3);
    expect(names().some(isHidden)).toBe(false);
    await turnWheel(2);
    expect(scale()).toBeCloseTo(0.799, 3);
    expect(names().every(isHidden)).toBe(true);
    await turnWheel(-2);

    expect(names().some(isHidden)).toBe(false);
  });

  it('等倍では、点をもとの大きさのまま描く', async () => {
    await click(WHOLE_GRAPH_BUTTON);

    expect(scale()).toBe(1);
    expect(dots().map(diameterOnScreen)).toEqual(dots().map((element) => 2 * Number(element.getAttribute('r'))));
  });

  it('どれだけ縮小しても、いちばん小さい、つながりの無い点は直径 4px、それを囲む輪は直径 8px に留める', async () => {
    await act(async () => source.replace({ ...snapshot, files: [...snapshot.files, { path: '索引.md', text: '# 索引' }] }));
    await click('aside nav button[title="索引.md"]');
    await click(WHOLE_GRAPH_BUTTON);

    await turnWheel(10000);

    expect(Math.min(...dots().map(diameterOnScreen))).toBeCloseTo(4);
    expect(diameterOnScreen(ring())).toBeCloseTo(8);
  });

  it('点のまわりの、ポインターを受ける縁は、0.5 倍では等倍と同じ太さで、いちばん縮小すると、細くなっても残る', async () => {
    const rimWidth = () => Number(find(dot('UC-1.md')).getAttribute('stroke-width'));
    await click(WHOLE_GRAPH_BUTTON);
    const original = rimWidth();

    await turnWheel(500);
    expect(scale()).toBeCloseTo(0.5);
    expect(rimWidth()).toBeCloseTo(original);
    await turnWheel(10000);

    expect(rimWidth()).toBeLessThan(original);
    expect(rimWidth()).toBeGreaterThan(0);
  });

  it('収めるために大きく縮小して開くときは、名前を消したまま描き、描いたあとに表示を切り替えない', async () => {
    placeArea(200, 120);
    const changes = new MutationObserver(() => {});
    changes.observe(container, { subtree: true, attributeFilter: ['class'] });

    // 待つと、記録が observer の関数に渡り、takeRecords では取れなくなる
    act(() => find(WHOLE_GRAPH_BUTTON).click());
    const changedAfterDrawn = changes.takeRecords().filter(({ target }) => target.nodeName === 'text');

    expect(names().every(isHidden)).toBe(true);
    expect(changedAfterDrawn).toEqual([]);
  });
});

describe('ドラッグ', () => {
  async function dragFrom(target: Element, dx: number, dy = 0) {
    await pointer('pointerdown', target, { clientX: 100, clientY: 100, buttons: 1 });
    await pointer('pointermove', window, { clientX: 100 + dx, clientY: 100 + dy, buttons: 1 });
    await pointer('pointerup', window, { clientX: 100 + dx, clientY: 100 + dy });
  }
  const dragAndClick = async (target: Element, dx: number, dy = 0) => {
    await dragFrom(target, dx, dy);
    await send(target, new MouseEvent('click', { bubbles: true }));
  };

  it('点の上から始めても図が動き、離したときに文書は開かない。続けてクリックすれば開く', async () => {
    await click(WHOLE_GRAPH_BUTTON);
    const before = transform();

    await dragAndClick(find(dot('UC-2.md')), 40);
    expect(transform()).not.toBe(before);
    expect([title(), isWholeGraphOpen()]).toEqual(['小屋を営む', true]);
    await dragAndClick(find(dot('UC-2.md')), 0);

    expect([title(), isWholeGraphOpen()]).toEqual(['宿泊を予約する', false]);
  });

  it.each([
    ['3px までのぶれは、クリックとして扱い、文書を開く', 3, '宿泊を予約する'],
    ['4px の動きは、ドラッグとして扱い、文書を開かない', 4, '小屋を営む'],
  ])('点を押している間の %s', async (_, distance, opened) => {
    await click(WHOLE_GRAPH_BUTTON);

    await dragAndClick(find(dot('UC-2.md')), distance);

    expect(title()).toBe(opened);
  });

  it('点の上から縦だけに 4px 動かしても、図が動き、離したときに文書は開かない', async () => {
    await click(WHOLE_GRAPH_BUTTON);
    const before = position();

    await dragAndClick(find(dot('UC-2.md')), 0, 4);

    expect(position().y - before.y).toBeCloseTo(4);
    expect([title(), isWholeGraphOpen()]).toEqual(['小屋を営む', true]);
  });

  it('ポインターは、ふだんは開いた手、左ボタンを押している間は点の上でも握った手、離すと開いた手に戻る。点の上では指差しになる', async () => {
    await click(WHOLE_GRAPH_BUTTON);
    const cursors = () => [...find(`${WHOLE_GRAPH} svg`).classList].filter((name) => name.includes('cursor-'));
    expect(cursors()).toEqual(['cursor-grab']);
    expect(find(dot('UC-2.md')).classList.contains('cursor-pointer')).toBe(true);

    await pointer('pointerdown', find(`${WHOLE_GRAPH} svg`), { clientX: 100, clientY: 100, buttons: 1 });
    expect(cursors()).toEqual(['cursor-grabbing', '**:cursor-grabbing']);

    await pointer('pointerup', window, { clientX: 100, clientY: 100 });
    expect(cursors()).toEqual(['cursor-grab']);
  });

  it('余白を押して動かすと図が動き、離したあとは、ほかの場所を押したまま動かしても図は動かない', async () => {
    await click(WHOLE_GRAPH_BUTTON);
    const before = transform();
    await dragFrom(find(`${WHOLE_GRAPH} svg`), 40);
    const after = transform();
    expect(after).not.toBe(before);

    await pointer('pointermove', window, { clientX: 300, buttons: 1 });

    expect(transform()).toBe(after);
  });

  it('タッチで 2 本目の指を置いて、動かして、離しても、図は 1 本目の指が動いた分だけ動く', async () => {
    await click(WHOLE_GRAPH_BUTTON);
    await pointer('pointerdown', find(`${WHOLE_GRAPH} svg`), { clientX: 400, clientY: 100, buttons: 1 });
    await pointer('pointermove', window, { clientX: 440, clientY: 100, buttons: 1 });
    const before = position();

    await pointer('pointerdown', find(`${WHOLE_GRAPH} svg`), { clientX: 500, clientY: 100, buttons: 1, isPrimary: false });
    await pointer('pointermove', window, { clientX: 520, clientY: 100, buttons: 1, isPrimary: false });
    expect(position().x - before.x).toBeCloseTo(0);

    await pointer('pointerup', window, { clientX: 520, clientY: 100, isPrimary: false });
    await pointer('pointermove', window, { clientX: 441, clientY: 100, buttons: 1 });

    expect(position().x - before.x).toBeCloseTo(1);
  });

  it('押したまま何度動かしても、図は、ポインターが縦と横に動いた分だけ、同じ向きへ動く', async () => {
    await click(WHOLE_GRAPH_BUTTON);
    const before = position();

    await pointer('pointerdown', find(`${WHOLE_GRAPH} svg`), { clientX: 100, clientY: 100, buttons: 1 });
    await pointer('pointermove', window, { clientX: 130, clientY: 80, buttons: 1 });
    await pointer('pointermove', window, { clientX: 80, clientY: 150, buttons: 1 });

    expect(position().x - before.x).toBeCloseTo(-20);
    expect(position().y - before.y).toBeCloseTo(50);
  });

  it('ドラッグが始まったあとは、4px に満たない動きにも、図が付いてくる', async () => {
    await click(WHOLE_GRAPH_BUTTON);
    await pointer('pointerdown', find(`${WHOLE_GRAPH} svg`), { clientX: 100, clientY: 100, buttons: 1 });
    await pointer('pointermove', window, { clientX: 140, clientY: 100, buttons: 1 });
    const before = position();

    await pointer('pointermove', window, { clientX: 141, clientY: 102, buttons: 1 });

    expect(position().x - before.x).toBeCloseTo(1);
    expect(position().y - before.y).toBeCloseTo(2);
  });

  it.each([
    ['どのボタンも押していなければ', 0],
    ['右ボタンだけを押していれば', 2],
  ])('離した知らせが届かなくても、%s、図は動かない', async (_, buttons) => {
    await click(WHOLE_GRAPH_BUTTON);
    await pointer('pointerdown', find(`${WHOLE_GRAPH} svg`), { clientX: 100, buttons: 1 });
    await pointer('pointermove', window, { clientX: 140, buttons: 1 });
    const dragged = transform();

    await pointer('pointermove', window, { clientX: 300, buttons });

    expect(transform()).toBe(dragged);
  });

  it('ブラウザがドラッグを打ち切ったあとは、押したまま動かしても図は動かない', async () => {
    await click(WHOLE_GRAPH_BUTTON);
    await pointer('pointerdown', find(`${WHOLE_GRAPH} svg`), { clientX: 100, buttons: 1 });
    await pointer('pointermove', window, { clientX: 140, buttons: 1 });
    const dragged = transform();

    await pointer('pointercancel', window);
    await pointer('pointermove', window, { clientX: 300, buttons: 1 });

    expect(transform()).toBe(dragged);
  });

  it.each([
    ['右ボタンを押したあとは、左ボタンも押して動かしても', { button: 2, buttons: 2 }, 3],
    ['コンテキストメニューを開く Control+クリックでは、押したまま動かしても', { ctrlKey: true, buttons: 1 }, 1],
  ])('%s、図は動かない', async (_, pressed, buttons) => {
    await click(WHOLE_GRAPH_BUTTON);
    const before = transform();

    await pointer('pointerdown', find(`${WHOLE_GRAPH} svg`), { clientX: 100, ...pressed });
    await pointer('pointermove', window, { clientX: 140, buttons });

    expect(transform()).toBe(before);
  });
});

describe('全体のグラフで点にポインターを乗せる', () => {
  const fadedDots = () => pathsOf(dots().filter((element) => isDimmedOrHidden(element.parentElement)));
  const fadedNames = () => textsOf(names().filter(isDimmedOrHidden));
  const fadedLines = () => ({ hierarchy: isDimmedOrHidden(hierarchyLine()), reference: isDimmedOrHidden(referenceLine()) });
  const hover = (path: string) => pointer('pointerover', find(dot(path)));
  const leave = (path: string) => pointer('pointerout', find(dot(path)));

  it('乗せたときにブラウザが出す説明として、点に、その文書のパスを付けておく', async () => {
    await click(WHOLE_GRAPH_BUTTON);

    expect(find(`${dot('案内.md')} > title`).textContent).toBe('案内.md');
  });

  it('名前を出す倍率では、つながらない点を薄くし、その名前も、消さずに薄くする。離すと戻す', async () => {
    await click(WHOLE_GRAPH_BUTTON);

    await hover('UC-1.md');
    expect([fadedDots(), fadedNames()]).toEqual([['案内.md', '料金.md'], ['案内', '料金']]);
    expect(names().some(isHidden)).toBe(false);
    await leave('UC-1.md');

    expect([fadedDots(), fadedNames()]).toEqual([[], []]);
  });

  it.each([
    ['始点', 'UC-1.md', { hierarchy: false, reference: true }],
    ['終点', '料金.md', { hierarchy: true, reference: false }],
  ])('線の%sに乗せている間だけ、その線はそのままで、乗せた点とつながらない文書の線を薄くする', async (_, path, faded) => {
    const noneFaded = { hierarchy: false, reference: false };
    await click(WHOLE_GRAPH_BUTTON);
    expect(fadedLines()).toEqual(noneFaded);

    await hover(path);
    expect(fadedLines()).toEqual(faded);
    await leave(path);

    expect(fadedLines()).toEqual(noneFaded);
  });

  it('乗せた点とつながる文書どうしの間の線も、薄くしない', async () => {
    const link = (path: string) => `[${path}](${path})`;
    await act(async () =>
      source.replace({
        ...snapshot,
        files: [
          { path: '案内.md', text: `# 案内\n\n${link('料金.md')} ${link('地図.md')}` },
          { path: '料金.md', text: `# 料金\n\n${link('地図.md')} ${link('規約.md')}` },
          { path: '地図.md', text: '# 地図' },
          { path: '規約.md', text: '# 規約' },
        ],
      }),
    );
    await click(WHOLE_GRAPH_BUTTON);

    await hover('案内.md');

    expect([isDimmedOrHidden(lineBetween('料金.md', '地図.md')), isDimmedOrHidden(lineBetween('料金.md', '規約.md'))]).toEqual([false, true]);
  });

  it('名前を消す倍率でも、乗せた点とつながる点の名前は表示する', async () => {
    await click(WHOLE_GRAPH_BUTTON);
    await turnWheel(1000);

    await hover('UC-1.md');

    expect(textsOf(names().filter((name) => !isDimmedOrHidden(name)))).toEqual(['UC-2 宿泊を予約する', 'UC-1 小屋を営む']);
  });

  it('乗せた点の名前だけを、下へずらす', async () => {
    await click(WHOLE_GRAPH_BUTTON);

    await hover('UC-1.md');

    expect(textsOf(names().filter((name) => /(^|\s)translate-y-/.test(name.getAttribute('class') ?? '')))).toEqual(['UC-1 小屋を営む']);
  });

  it('乗せている点の文書が消えたら、ほかの点を薄いままにしない', async () => {
    await click(WHOLE_GRAPH_BUTTON);
    await hover('料金.md');
    expect(fadedDots()).toEqual(['UC-2.md', 'UC-1.md']);

    await act(async () => source.replace({ ...snapshot, files: snapshot.files.filter(({ path }) => path !== '料金.md') }));

    expect(fadedDots()).toEqual([]);
  });
});

describe('読んでいる文書のグラフ', () => {
  const SWITCH = 'main [aria-label="本文と図の切り替え"]';
  const LOCAL_TEXT_BUTTON = `${SWITCH} button:first-child`;
  const LOCAL_GRAPH_BUTTON = `${SWITCH} button:last-child`;
  const LOCAL_GRAPH = '[aria-label="この文書のつながり"]';
  const isLocalGraphOpen = () => container.querySelector(LOCAL_GRAPH) !== null;
  // jsdom は CSS を当てないので、隠す印の有無だけを見る
  const isShown = (element: Element | null | undefined) => element != null && element.closest('.hidden, .invisible') === null;
  const elementWithText = (selector: string, text: string) => [...container.querySelectorAll(selector)].find(({ textContent }) => textContent === text);
  const replaceFile = (path: string, text: string) => act(async () => source.replace({ ...snapshot, files: snapshot.files.map((file) => (file.path === path ? { path, text } : file)) }));

  it.each([
    ['ユースケース', 'UC-1.md', ['UC-2.md', 'UC-1.md']],
    ['補助資料', '料金.md', ['案内.md', '料金.md']],
  ])('%sの「グラフ」を押すと、その文書と、直接つながる文書だけの点を表示する', async (_, path, around) => {
    await click(`aside nav button[title="${path}"]`);

    await click(LOCAL_GRAPH_BUTTON);

    expect(find(LOCAL_GRAPH_BUTTON).getAttribute('aria-pressed')).toBe('true');
    expect(pathsOf(dots())).toEqual(around);
  });

  it('ユースケースのグラフの間は、番号と題名を残して、シナリオと、右の「ほかの文書との関係」を隠す', async () => {
    const shown = () => ({
      id: isShown(elementWithText('main header div', 'UC-1')),
      title: isShown(container.querySelector('main h1')),
      scenario: isShown(elementWithText('main h2', '主成功シナリオ')),
      relations: isShown(container.querySelector('[aria-label="ほかの文書との関係"]')),
    });
    expect(shown()).toEqual({ id: true, title: true, scenario: true, relations: true });

    await click(LOCAL_GRAPH_BUTTON);

    expect(shown()).toEqual({ id: true, title: true, scenario: false, relations: false });
  });

  it('補助資料のグラフの間は、題名を残して、題名の後ろの文章を隠す', async () => {
    const shown = () => ({ title: isShown(container.querySelector('main h1')), text: isShown(elementWithText('main p', '料金')) });
    await click('aside nav button[title="案内.md"]');
    expect(shown()).toEqual({ title: true, text: true });

    await click(LOCAL_GRAPH_BUTTON);

    expect(shown()).toEqual({ title: true, text: false });
  });

  it.each<[string, () => Promise<unknown>]>([
    ['「本文」のボタン', () => click(LOCAL_TEXT_BUTTON)],
    ['Esc', () => press('Escape')],
    ['読んでいる文書の点', () => click(dot('UC-1.md'))],
    ['一覧の、読んでいる文書の行', () => click('aside nav [aria-current]')],
  ])('%sで本文に戻り、キーでスクロールできるように、本文にフォーカスを移す', async (_, close) => {
    await click(LOCAL_GRAPH_BUTTON);
    find('aside input').focus();

    await close();

    expect([title(), isLocalGraphOpen()]).toEqual(['小屋を営む', false]);
    expect(isShown(elementWithText('main h2', '主成功シナリオ'))).toBe(true);
    expect(document.activeElement).toBe(find('main'));
  });

  it.each([
    ['点', dot('UC-2.md')],
    ['一覧', 'aside nav button[title="UC-2.md"]'],
  ])('%sから別の文書を選ぶと、その文書の本文を表示し、戻るボタンで、前の文書のグラフに戻る', async (_, selected) => {
    await click(LOCAL_GRAPH_BUTTON);

    await click(selected);
    expect([title(), isLocalGraphOpen()]).toEqual(['宿泊を予約する', false]);
    await click('header [aria-label^="戻る"]');

    expect([title(), isLocalGraphOpen()]).toEqual(['小屋を営む', true]);
  });

  it('「本文」に戻ると、グラフにする前に読んでいた位置から読め、戻るボタンで、もう一度グラフを見られる', async () => {
    find('main').scrollTop = 120;
    await click(LOCAL_GRAPH_BUTTON);
    // 本文が隠れると、ブラウザは、スクロールできる高さに合わせて位置を縮める
    find('main').scrollTop = 0;

    await click(LOCAL_TEXT_BUTTON);
    expect([isLocalGraphOpen(), find('main').scrollTop]).toEqual([false, 120]);
    await click('header [aria-label^="戻る"]');

    expect(isLocalGraphOpen()).toBe(true);
  });

  it('選ばれている「グラフ」をもう一度押しても、戻る先を増やさない', async () => {
    await click(LOCAL_GRAPH_BUTTON);
    await click(LOCAL_GRAPH_BUTTON);

    await click('header [aria-label^="戻る"]');

    expect(isLocalGraphOpen()).toBe(false);
  });

  it('文書の中を探す欄を開いたまま、戻るボタンでグラフに戻ると、欄を閉じる', async () => {
    await click(LOCAL_GRAPH_BUTTON);
    await click(LOCAL_TEXT_BUTTON);
    await press('f', { metaKey: true });

    await click('header [aria-label^="戻る"]');

    expect([isLocalGraphOpen(), container.querySelector('search')]).toEqual([true, null]);
  });

  it('題名の下から、同じ文書のステップへのリンクをたどると、本文に戻る', async () => {
    await replaceFile('UC-1.md', '# UC-1: 小屋を営む\n\n- 主アクター: ステップ 1 の登山者\n\n## 主成功シナリオ\n\n1. [UC-2](UC-2.md)');
    await click(LOCAL_GRAPH_BUTTON);

    await click('main header a');

    expect(isLocalGraphOpen()).toBe(false);
  });

  it('同じ高さに並ぶ長い名前の文書でも、名前どうしが重ならないように、点を上下に離す', async () => {
    const summaryUseCase = (id: string, name: string) => ({ path: `${id}.md`, text: `# ${id}: ${name}\n\n- レベル: 要約\n\n## 主成功シナリオ\n\n1. 頼む。\n\n[一覧](一覧.md)` });
    await act(async () =>
      source.replace({
        ...snapshot,
        files: [
          summaryUseCase('UC-1', '釣り場と釣果を記録し、仲間と共有して次の釣りに生かす'),
          summaryUseCase('UC-2', '釣り人が安心して使い続けられるようにサービスを運営する'),
          { path: '一覧.md', text: '# 一覧' },
        ],
      }),
    );
    await click('aside nav button[title="一覧.md"]');

    await click(LOCAL_GRAPH_BUTTON);

    const heightOf = (path: string) => Number(/translate\(\S+ (\S+)\)/.exec(groupTransformOf(find(dot(path))))?.[1]) * scaleIn(find(`${LOCAL_GRAPH} > svg > g`).getAttribute('transform') ?? '');
    expect(Math.abs(heightOf('UC-1.md') - heightOf('UC-2.md'))).toBeGreaterThanOrEqual(40);
  });

  it('どれも読んでいる文書とつながるので、点に乗せても、乗せた点とつながらない文書や線を薄くしない', async () => {
    const documentLinkingToIndex = (path: string, title: string) => ({ path, text: `# ${title}\n\n[一覧](一覧.md)` });
    await act(async () => source.replace({ ...snapshot, files: [{ path: '一覧.md', text: '# 一覧' }, documentLinkingToIndex('料金.md', '料金'), documentLinkingToIndex('案内.md', '案内')] }));
    await click('aside nav button[title="一覧.md"]');
    await click(LOCAL_GRAPH_BUTTON);

    await pointer('pointerover', find(dot('料金.md')));

    const marks = [...dots().map(({ parentElement }) => parentElement), ...container.querySelectorAll(`${LOCAL_GRAPH} text, ${LOCAL_GRAPH} > svg > g > line`)];
    expect(marks.filter(isDimmedOrHidden)).toEqual([]);
  });

  it('名前を消す倍率では、間隔が足りずに重なるので、つながる点の名前は出さず、乗せた点の名前だけを表示する', async () => {
    await click(LOCAL_GRAPH_BUTTON);
    await send(find(`${LOCAL_GRAPH} svg`), new WheelEvent('wheel', { deltaY: 1000, bubbles: true, cancelable: true }));

    await pointer('pointerover', find(dot('UC-1.md')));

    const shownNames = [...container.querySelectorAll(`${LOCAL_GRAPH} text`)].filter((name) => !isDimmedOrHidden(name));
    expect(textsOf(shownNames)).toEqual(['UC-1 小屋を営む']);
  });

  it('開いている間に全体のグラフを開いて閉じると、読んでいる文書のグラフではなく、本文に戻る', async () => {
    await click(LOCAL_GRAPH_BUTTON);

    await click(WHOLE_GRAPH_BUTTON);
    expect([isWholeGraphOpen(), isLocalGraphOpen()]).toEqual([true, false]);
    await click(WHOLE_GRAPH_BUTTON);

    expect([isWholeGraphOpen(), isLocalGraphOpen()]).toEqual([false, false]);
  });

  it('文書の中を探す欄とは、同時に開かない', async () => {
    const isFindOpen = () => container.querySelector('search') !== null;
    await press('f', { metaKey: true });
    await click(LOCAL_GRAPH_BUTTON);
    expect([isLocalGraphOpen(), isFindOpen()]).toEqual([true, false]);

    await press('f', { metaKey: true });

    expect([isLocalGraphOpen(), isFindOpen()]).toEqual([false, true]);
  });

  it('開いている間に、読んでいる文書のファイルが消えたら、グラフではなく、消えたことを知らせる', async () => {
    await click(LOCAL_GRAPH_BUTTON);

    await act(async () => source.replace({ ...snapshot, files: snapshot.files.filter(({ path }) => path !== 'UC-1.md') }));

    expect(isLocalGraphOpen()).toBe(false);
    expect(find('main').textContent).toContain('移動されたか削除されました（UC-1.md）');
  });
});
