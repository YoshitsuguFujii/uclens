// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { FileSource } from '../platform/fileSource';
import { createMemorySource } from '../platform/memorySource';
import { App } from './App';
import type { Host } from './host';
import { stubMissingInJsdom } from './testing';

let root: Root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  stubMissingInJsdom();
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

const memorySource = createMemorySource({
  rootPath: '/work',
  coverage: 'directory',
  files: [{ path: 'README.md', text: '予約' }],
  unloaded: [],
});
const exportButton = () => document.querySelector<HTMLElement>('header [aria-label^="HTML として書き出す"]');

async function openApp(source: FileSource, host: Host) {
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root.render(createElement(App, { source, host, language: 'ja' })));
}

it('アプリでは、上の帯の書き出しのボタンを押すと、書き出しを始める', async () => {
  const exportHtml = vi.fn(async () => {});
  await openApp({ ...memorySource, exportHtml }, 'app');
  expect(exportHtml).not.toHaveBeenCalled();

  await act(async () => exportButton()?.click());

  expect(exportHtml).toHaveBeenCalledOnce();
});

it('書き出しのボタンを押しても、本文からフォーカスを移さない', async () => {
  await openApp({ ...memorySource, exportHtml: async () => {} }, 'app');
  const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });

  await act(async () => exportButton()?.dispatchEvent(press));

  // jsdom は、押したときのフォーカスの移動をまねない。ブラウザに移動させないことを確かめる
  expect(press.defaultPrevented).toBe(true);
});

it('書き出した HTML には、書き出しのボタンを出さない', async () => {
  await openApp(memorySource, 'exportedHtml');

  expect(document.querySelector('header [aria-label^="この文書の中を探す"]')).not.toBeNull();
  expect(exportButton()).toBeNull();
});
