// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMemorySource } from '../platform/memorySource';
import { App } from './App';
import { stubMissingInJsdom } from './testing';

let root: Root;
let container: HTMLElement;
let source: ReturnType<typeof createMemorySource>;

const fileOf = (id: string, name: string, step: string) => ({ path: `${id}.md`, text: `# ${id}: ${name}\n\n## 主成功シナリオ\n\n1. ${step}` });
const snapshot = {
  rootPath: '/work',
  coverage: 'directory' as const,
  files: [
    fileOf('UC-1', '小屋に泊まる', '[UC-2](UC-2.md) と [UC-3](UC-3.md)'),
    fileOf('UC-2', '予約する', '[UC-4](UC-4.md)'),
    fileOf('UC-3', '出発する', '支払う。'),
    fileOf('UC-4', '空きを探す', '示す。'),
    fileOf('UC-5', '道を直す', '直す。'),
    { path: '料金.md', text: '# 料金' },
  ],
  unloaded: [],
};

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  stubMissingInJsdom();
  // jsdom はレイアウトをしない
  vi.spyOn(HTMLDivElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 800));
  source = createMemorySource(snapshot);
  container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
  await act(async () => root.render(createElement(App, { source, host: 'app', language: 'ja' })));
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const find = (selector: string): HTMLElement => {
  const element = container.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`${selector} が無い`);
  return element;
};
const send = (target: EventTarget, event: Event) => act(async () => target.dispatchEvent(event));
const click = (target: EventTarget) => send(target, new MouseEvent('click', { bubbles: true, detail: 1 }));
const pressKeyOn = (target: EventTarget) => send(target, new MouseEvent('click', { bubbles: true, detail: 0 }));
const pointer = (type: string, target: EventTarget, options: PointerEventInit = {}) => send(target, new PointerEvent(type, { bubbles: true, isPrimary: true, buttons: 1, ...options }));
const HIERARCHY = '[aria-label="全体の階層"]';
const isOpen = () => container.querySelector(HIERARCHY) !== null;
const paneButtons = () => [...container.querySelectorAll<HTMLElement>('main [aria-label="本文と図の切り替え"] button')];
const open = (path: string) => click(find(`aside nav button[title="${path}"]`));
const openHierarchy = async () => {
  const button = paneButtons().find(({ textContent }) => textContent === '階層');
  if (!button) throw new Error('「階層」が無い');
  await click(button);
};
const box = (title: string) => find(`${HIERARCHY} button[title^="${title}"]`);
const canvas = () => find(`${HIERARCHY} > div`);
const transform = () => find(`${HIERARCHY} > div > div`).style.transform;
const scale = () => Number(/scale\((.+)\)/.exec(transform())?.[1]);
const title = () => find('main h1').textContent;

it('「階層」を押すと、読んでいる UC の上位・下位だけでなく、その UC を含む階層の UC をすべて表示する', async () => {
  await open('UC-4.md');

  await openHierarchy();

  expect([...find(HIERARCHY).querySelectorAll('.rounded-lg')].map(({ textContent }) => /UC-\d/.exec(textContent)?.[0]).sort()).toEqual(['UC-1', 'UC-2', 'UC-3', 'UC-4']);
  expect(paneButtons().map(({ textContent }) => textContent)).toEqual(['本文', '階層', 'グラフ']);
  expect(paneButtons().map((button) => button.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false']);
});

it.each([
  ['上位も下位も無い UC', 'UC-5.md'],
  ['補助資料', '料金.md'],
])('%sには、「階層」を出さない', async (_, path) => {
  await open(path);

  expect(paneButtons().map(({ textContent }) => textContent)).toEqual(['本文', 'グラフ']);
});

it('ほかの UC を押すと、その UC の本文を開く', async () => {
  await openHierarchy();

  await click(box('出発する'));

  expect([title(), isOpen()]).toEqual(['出発する', false]);
});

it.each<[string, () => Promise<unknown>]>([
  ['Esc', () => send(window, new KeyboardEvent('keydown', { key: 'Escape' }))],
  ['読んでいる UC を押すこと', () => click(box('小屋に泊まる'))],
])('%sで、読んでいた UC の本文に戻る', async (_, close) => {
  await openHierarchy();

  await close();

  expect([title(), isOpen()]).toEqual(['小屋に泊まる', false]);
});

it('ステップの中のリンクから推定した上位・下位だけ、UC に乗せたときの説明で、推定だと知らせる', async () => {
  await act(async () =>
    source.replace({ ...snapshot, files: [...snapshot.files, { path: 'UC-6.md', text: '# UC-6: 荷物を預ける\n\n- 上位の UC: [UC-1](UC-1.md)\n\n## 主成功シナリオ\n\n1. 預ける。' }] }),
  );
  await openHierarchy();

  expect([box('予約する').title, box('荷物を預ける').title]).toEqual(['予約する（ステップの中のリンクからの推定）', '荷物を預ける']);
});

it('読んでいる UC も、上位との関係が推定なら、読んでいる UC に乗せたときの説明で知らせる', async () => {
  await open('UC-2.md');
  await openHierarchy();

  expect(box('予約する').title).toBe('予約する（ステップの中のリンクからの推定）');
});

it('領域より幅の広い階層は、縮小して全体を収め、ホイールを上へ回すと拡大する', async () => {
  await openHierarchy();
  const fitted = scale();
  const width = parseFloat(find(`${HIERARCHY} > div > div`).style.width);
  expect(width).toBeGreaterThan(200);
  expect(width * fitted).toBeLessThanOrEqual(200);

  await send(canvas(), new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }));

  expect(scale()).toBeGreaterThan(fitted);
});

it('UC の上からつかんでも図が動き、離したときに文書は開かない', async () => {
  await openHierarchy();
  const before = transform();

  await pointer('pointerdown', box('出発する'), { clientX: 100, clientY: 100 });
  await pointer('pointermove', window, { clientX: 140, clientY: 130 });
  expect(canvas().className).toContain('cursor-grabbing');
  await pointer('pointerup', window, { clientX: 140, clientY: 130 });
  await click(box('出発する'));

  expect(transform()).not.toBe(before);
  expect([title(), isOpen()]).toEqual(['小屋に泊まる', true]);
});

it('図を動かしたあとでも、キーボードで UC を選ぶと、その UC の本文を開く', async () => {
  await openHierarchy();
  await pointer('pointerdown', canvas(), { clientX: 100, clientY: 100 });
  await pointer('pointermove', window, { clientX: 140, clientY: 130 });
  await pointer('pointerup', window, { clientX: 140, clientY: 130 });

  await pressKeyOn(box('出発する'));

  expect([title(), isOpen()]).toEqual(['出発する', false]);
});

it('開いている間に、上位・下位の関係が無くなったら、本文に戻る', async () => {
  await openHierarchy();

  await act(async () => source.replace({ ...snapshot, files: [fileOf('UC-1', '小屋に泊まる', '泊まる。')] }));

  expect([title(), isOpen()]).toEqual(['小屋に泊まる', false]);
});
