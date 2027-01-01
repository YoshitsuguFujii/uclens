// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMemorySource } from '../platform/memorySource';
import { App } from './App';
import type { Host } from './host';
import { stubMissingInJsdom } from './testing';

let root: Root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  stubMissingInJsdom();
  window.history.replaceState(null, '', '#');
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const source = createMemorySource({
  rootPath: null,
  coverage: 'directory',
  files: [
    { path: 'UC-010.md', text: '# UC-010: 荷上げを頼む\n\n## 主成功シナリオ\n\n1. 小屋番が日程を示す。\n\n## 拡張\n\n1a. 日程が合わない:\n  1a1. 小屋番が別の日を示す。' },
    { path: '予約/UC-011.md', text: '# UC-011: 宿泊を予約する\n\n## 主成功シナリオ\n\n1. 登山者が日を選ぶ。' },
  ],
  unloaded: [],
});
const title = () => document.querySelector('main h1')?.textContent;
const UC_011_ADDRESS = '%E4%BA%88%E7%B4%84/UC-011.md';
const isBranchOpen = () => document.querySelector('main [data-extension="1a1"]')?.closest('[data-closed]') === null;

function backButton(): HTMLButtonElement {
  const button = document.querySelector<HTMLButtonElement>('header [aria-label="戻る"]');
  if (!button) throw new Error('戻るボタンが無い');
  return button;
}

async function openApp(host: Host) {
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root.render(createElement(App, { source, host, language: 'ja' })));
}

async function openFromList(label: string) {
  const item = [...document.querySelectorAll<HTMLElement>('aside nav button[title]')].find(({ textContent }) => textContent === label);
  if (!item) throw new Error(`一覧に無い: ${label}`);
  await act(async () => item.click());
}

async function travelInBrowser(move: () => void) {
  await act(async () => {
    const arrived = new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }));
    move();
    await arrived;
  });
}

it('書き出した HTML は、URL の # の後ろで指した文書を最初に開く', async () => {
  window.history.replaceState(null, '', `#${UC_011_ADDRESS}`);

  await openApp('exportedHtml');

  expect(title()).toBe('宿泊を予約する');
});

it('書き出した HTML で文書を移ると URL がその文書を指し、ブラウザの戻る・進むで前後の文書に移る', async () => {
  await openApp('exportedHtml');
  expect(window.location.hash).toBe('#UC-010.md');

  await openFromList('UC-011宿泊を予約する');
  expect(window.location.hash).toBe(`#${UC_011_ADDRESS}`);

  await travelInBrowser(() => window.history.back());
  expect(title()).toBe('荷上げを頼む');
  expect(window.location.hash).toBe('#UC-010.md');

  await travelInBrowser(() => window.history.forward());
  expect(title()).toBe('宿泊を予約する');
});

it('書き出した HTML の戻るボタンは、ブラウザの履歴も戻す', async () => {
  await openApp('exportedHtml');
  await openFromList('UC-011宿泊を予約する');

  await travelInBrowser(() => backButton().click());

  expect(title()).toBe('荷上げを頼む');
  expect(window.location.hash).toBe('#UC-010.md');
  expect(backButton().disabled).toBe(true);
});

it('書き出した HTML の右クリックは、ブラウザのメニューに任せる', async () => {
  await openApp('exportedHtml');
  const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });

  await act(async () => document.querySelector('main')?.dispatchEvent(event));

  expect(event.defaultPrevented).toBe(false);
});

it('書き出した HTML では、マウスの戻るボタンはブラウザに任せ、二重に戻さない', async () => {
  const go = vi.spyOn(window.history, 'go');
  await openApp('exportedHtml');
  await openFromList('UC-011宿泊を予約する');

  await act(async () => window.dispatchEvent(new MouseEvent('mouseup', { button: 3, cancelable: true })));

  expect(go).not.toHaveBeenCalled();
});

it('書き出した HTML で URL の # の後ろを書き換えると、その文書に移り、ブラウザの戻るで前の文書に戻る', async () => {
  await openApp('exportedHtml');

  await travelInBrowser(() => (window.location.hash = `#${UC_011_ADDRESS}`));
  expect(title()).toBe('宿泊を予約する');

  await travelInBrowser(() => window.history.back());
  expect(title()).toBe('荷上げを頼む');
});

it('書き出した HTML を、閉じた枝の中の拡張を指す URL で開くと、その枝を開いて見せる', async () => {
  window.history.replaceState(null, '', '#UC-010.md?extension=1a1');

  await openApp('exportedHtml');

  expect(isBranchOpen()).toBe(true);
});

it('書き出した HTML で、URL の # の後ろを、閉じた枝の中の拡張に書き換えると、その枝を開いて見せる', async () => {
  await openApp('exportedHtml');
  expect(isBranchOpen()).toBe(false);

  await travelInBrowser(() => (window.location.hash = '#UC-010.md?extension=1a1'));

  expect(isBranchOpen()).toBe(true);
});

it.each([
  ['グラフ', 'graph', '[aria-label="この文書のつながり"]'],
  ['階層', 'hierarchy', '[aria-label="全体の階層"]'],
  ['全体グラフ', 'whole-graph', '[aria-label="文書のつながり"]'],
])('書き出した HTML で「%s」を押すと URL がそれを指し、ブラウザの戻る・進むでも、その URL で開いても、同じ文書の同じ図を見せる', async (label, view, figure) => {
  const linked = createMemorySource({
    rootPath: null,
    coverage: 'directory',
    files: [
      { path: 'UC-010.md', text: '# UC-010: 荷上げを頼む' },
      { path: 'UC-020.md', text: '# UC-020: 小屋を営む\n\n## 主成功シナリオ\n\n1. [UC-021](UC-021.md)' },
      { path: 'UC-021.md', text: '# UC-021: 薪を割る\n\n## 主成功シナリオ\n\n1. 割る。' },
    ],
    unloaded: [],
  });
  const open = async () => {
    root = createRoot(document.body.appendChild(document.createElement('div')));
    await act(async () => root.render(createElement(App, { source: linked, host: 'exportedHtml', language: 'ja' })));
  };
  await open();
  await openFromList('UC-020小屋を営む');
  await act(async () => [...document.querySelectorAll('button')].find(({ textContent }) => textContent === label)?.click());
  expect(window.location.hash).toBe(`#UC-020.md?view=${view}`);

  await travelInBrowser(() => window.history.back());
  expect(document.querySelector(figure)).toBeNull();
  await travelInBrowser(() => window.history.forward());
  expect(document.querySelector(figure)).not.toBeNull();

  await act(async () => root.unmount());
  window.history.replaceState(null, '', window.location.hash);
  await open();

  expect([title(), document.querySelector(figure) !== null]).toEqual(['小屋を営む', true]);
});

it('書き出した HTML を、上位も下位も無い UC の階層を指す URL で開くと、その UC の本文を見せる', async () => {
  window.history.replaceState(null, '', '#UC-010.md?view=hierarchy');

  await openApp('exportedHtml');

  expect([title(), document.querySelector('main [aria-pressed="true"]')?.textContent]).toEqual(['荷上げを頼む', '本文']);
});

it('書き出した HTML を、上位も下位も無い UC の階層を指す URL で開いて読み進めたあと、文書の中を探す欄を開いても、読んでいた位置のままにする', async () => {
  window.history.replaceState(null, '', '#UC-010.md?view=hierarchy');
  await openApp('exportedHtml');
  const main = document.querySelector('main');
  if (!main) throw new Error('本文が無い');
  main.scrollTop = 120;

  await act(async () => document.querySelector<HTMLElement>('header [aria-label^="この文書の中を探す"]')?.click());

  expect(document.querySelector('search')).not.toBeNull();
  expect(main.scrollTop).toBe(120);
});

it('書き出した HTML を読み込み直したあとは、ブラウザの履歴のいまの位置が指していた文書を開き、履歴を積み増さない', async () => {
  window.history.replaceState({ session: 1, position: 1, address: UC_011_ADDRESS }, '');
  const length = window.history.length;

  await openApp('exportedHtml');

  expect(title()).toBe('宿泊を予約する');
  expect(window.history.length).toBe(length);
});

it('書き出した HTML で、読み込み直す前に積んだ場所へ移ると、いまの履歴の同じ位置の文書ではなく、その場所の文書を開いて、そこから履歴を始める', async () => {
  await openApp('exportedHtml');
  await openFromList('UC-011宿泊を予約する');

  await act(async () => {
    window.history.replaceState({ session: 1, position: 0, address: UC_011_ADDRESS }, '');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });

  expect(title()).toBe('宿泊を予約する');
  expect(backButton().disabled).toBe(true);
});

it('書き出した HTML は、URL を書き換えられない場所に置かれても、文書を開き、ブラウザの戻る・進むで前後の文書に移る', async () => {
  for (const method of ['pushState', 'replaceState'] as const) {
    const record = window.history[method].bind(window.history);
    vi.spyOn(window.history, method).mockImplementation((entry, unused, url) => {
      if (url !== undefined) throw new DOMException('URL を書き換えられない', 'SecurityError');
      record(entry, unused);
    });
  }

  await openApp('exportedHtml');
  await openFromList('UC-011宿泊を予約する');
  expect(title()).toBe('宿泊を予約する');
  expect(window.location.hash).toBe('');

  await travelInBrowser(() => window.history.back());
  expect(title()).toBe('荷上げを頼む');

  await travelInBrowser(() => window.history.forward());
  expect(title()).toBe('宿泊を予約する');
});

it('アプリは、URL を読まず、書き換えない', async () => {
  window.history.replaceState(null, '', `#${UC_011_ADDRESS}`);

  await openApp('app');
  expect(title()).toBe('荷上げを頼む');

  await openFromList('UC-011宿泊を予約する');
  expect(window.location.hash).toBe(`#${UC_011_ADDRESS}`);
  await openFromList('UC-010荷上げを頼む');
  expect(title()).toBe('荷上げを頼む');
  expect(window.location.hash).toBe(`#${UC_011_ADDRESS}`);

  await act(async () => window.dispatchEvent(new PopStateEvent('popstate')));
  expect(title()).toBe('荷上げを頼む');
});
