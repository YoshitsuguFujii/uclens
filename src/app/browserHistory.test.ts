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
    { path: 'UC-010.md', text: '# UC-010: 荷上げを頼む\n\n## 主成功シナリオ\n\n1. 小屋番が日程を示す。' },
    { path: '予約/UC-011.md', text: '# UC-011: 宿泊を予約する\n\n## 主成功シナリオ\n\n1. 登山者が日を選ぶ。' },
  ],
  unloaded: [],
});
const title = () => document.querySelector('main h1')?.textContent;
const backButton = () => document.querySelector<HTMLButtonElement>('header [aria-label="戻る"]');

async function openApp(host: Host) {
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root.render(createElement(App, { source, host })));
}

async function openFromList(label: string) {
  await act(async () => [...document.querySelectorAll<HTMLElement>('aside nav button[title]')].find(({ textContent }) => textContent === label)?.click());
}

async function travelInBrowser(move: () => void) {
  await act(async () => {
    const arrived = new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }));
    move();
    await arrived;
  });
}

it('書き出した HTML は、URL の # の後ろで指した文書を最初に開く', async () => {
  window.history.replaceState(null, '', '#%E4%BA%88%E7%B4%84/UC-011.md');

  await openApp('exportedHtml');

  expect(title()).toBe('宿泊を予約する');
});

it('書き出した HTML で文書を移ると URL がその文書を指し、ブラウザの戻る・進むで前後の文書に移る', async () => {
  await openApp('exportedHtml');
  expect(window.location.hash).toBe('#UC-010.md');

  await openFromList('UC-011宿泊を予約する');
  expect(window.location.hash).toBe('#%E4%BA%88%E7%B4%84/UC-011.md');

  await travelInBrowser(() => window.history.back());
  expect(title()).toBe('荷上げを頼む');
  expect(window.location.hash).toBe('#UC-010.md');

  await travelInBrowser(() => window.history.forward());
  expect(title()).toBe('宿泊を予約する');
});

it('書き出した HTML の戻るボタンは、ブラウザの履歴も戻す', async () => {
  await openApp('exportedHtml');
  await openFromList('UC-011宿泊を予約する');

  await travelInBrowser(() => backButton()?.click());

  expect(title()).toBe('荷上げを頼む');
  expect(window.location.hash).toBe('#UC-010.md');
  expect(backButton()?.disabled).toBe(true);
});

it('書き出した HTML で URL の # の後ろを書き換えると、その文書に移る', async () => {
  await openApp('exportedHtml');

  await travelInBrowser(() => (window.location.hash = '#%E4%BA%88%E7%B4%84/UC-011.md'));

  expect(title()).toBe('宿泊を予約する');
});

it('URL を書き換えられない場所に置かれても、文書を開き、ブラウザの戻るで前の文書に移る', async () => {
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
  window.history.replaceState(null, '', '#%E4%BA%88%E7%B4%84/UC-011.md');

  await openApp('app');
  expect(title()).toBe('荷上げを頼む');

  await openFromList('UC-011宿泊を予約する');
  expect(window.location.hash).toBe('#%E4%BA%88%E7%B4%84/UC-011.md');
  await openFromList('UC-010荷上げを頼む');
  expect(window.location.hash).toBe('#%E4%BA%88%E7%B4%84/UC-011.md');
});
