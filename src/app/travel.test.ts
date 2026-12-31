// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Travel } from '../platform/fileSource';
import { createMemorySource } from '../platform/memorySource';
import { App } from './App';
import { stubMissingInJsdom } from './testing';

let root: Root;
let container: HTMLElement;
let shownMenu: Travel | null;

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  stubMissingInJsdom();
  shownMenu = null;
  const source = {
    ...createMemorySource({
      rootPath: '/work',
      coverage: 'directory',
      files: [
        { path: '案内.md', text: '# 案内' },
        { path: '料金.md', text: '# 料金' },
      ],
      unloaded: [],
    }),
    showTravelMenu: async (travel: Travel) => {
      shownMenu = travel;
    },
  };
  container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
  await act(async () => root.render(createElement(App, { source, host: 'app', language: 'ja' })));
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const find = (selector: string): HTMLElement => {
  const element = container.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`${selector} が無い`);
  return element;
};
const title = () => find('main h1').textContent;
const open = (path: string) => act(async () => find(`aside nav button[title="${path}"]`).click());
const press = (key: string, target: EventTarget = window) => act(async () => target.dispatchEvent(new KeyboardEvent('keydown', { key, metaKey: true, bubbles: true })));
const rightClick = async (target: EventTarget, selectWord = () => {}) => {
  const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
  await act(async () => {
    target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 2 }));
    selectWord();
    target.dispatchEvent(event);
  });
  return { isSystemMenuShown: !event.defaultPrevented };
};

it('⌘← で前の文書に戻り、⌘→ で進む', async () => {
  await open('料金.md');

  await press('ArrowLeft');
  expect(title()).toBe('案内');
  await press('ArrowRight');

  expect(title()).toBe('料金');
});

it('入力欄では、⌘← でカーソルを動かせるように、文書を移らない', async () => {
  await open('料金.md');

  await press('ArrowLeft', find('aside input'));

  expect(title()).toBe('料金');
});

it('マウスの戻るボタンで前の文書に戻り、進むボタンで進む。ほかのボタンでは移らない', async () => {
  const release = (button: number) => act(async () => find('main').dispatchEvent(new MouseEvent('mouseup', { button, bubbles: true, cancelable: true })));
  await open('料金.md');

  await release(3);
  expect(title()).toBe('案内');
  await release(0);
  expect(title()).toBe('案内');
  await release(4);

  expect(title()).toBe('料金');
});

it('ユースケースを探す欄を開いている間は、マウスの戻るボタンでは移らない', async () => {
  await open('料金.md');
  await press('p');

  await act(async () => window.dispatchEvent(new MouseEvent('mouseup', { button: 3, cancelable: true })));

  expect(title()).toBe('料金');
});

it('右クリックのメニューは、移れる向きだけを選べて、「戻る」で前の文書に戻る', async () => {
  await open('料金.md');

  expect(await rightClick(find('main'))).toEqual({ isSystemMenuShown: false });
  expect(shownMenu?.onForward).toBeNull();
  await act(async () => shownMenu?.onBack?.());

  expect(title()).toBe('案内');
});

it('右クリックで WebKit がその場所の語を選んでも、戻る・進むのメニューを出す', async () => {
  await rightClick(find('main h1'), () => document.getSelection()?.selectAllChildren(find('main h1')));

  expect(shownMenu).not.toBeNull();
});

it('文字を選んでから右クリックしたときと、入力欄では、コピーなどを使えるように、OS のメニューに任せる', async () => {
  expect(await rightClick(find('aside input'))).toEqual({ isSystemMenuShown: true });

  document.getSelection()?.selectAllChildren(find('main h1'));
  expect(await rightClick(find('main h1'))).toEqual({ isSystemMenuShown: true });

  expect(shownMenu).toBeNull();
});
