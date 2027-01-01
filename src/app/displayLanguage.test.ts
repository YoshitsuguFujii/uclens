// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { MarkdownFile, UnloadedEntry } from '../core/snapshot';
import type { Language } from '../messages/messages';
import type { FileSource, LoadResult, SourceEvent } from '../platform/fileSource';
import { App } from './App';
import { stubMissingInJsdom } from './testing';

const JAPANESE = /[\u3000-\u30ff\u3400-\u9fff（）［］：]/;

let root: Root;
let container: HTMLElement;
let tell: (event: SourceEvent) => void;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  stubMissingInJsdom();
  // 大きさが無いと、図の中身が描かれない
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 1000, 800));
  container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function open(result: LoadResult, language: Language) {
  const source: FileSource = {
    load: async () => result,
    watch: async (listener) => {
      tell = listener;
      return () => {};
    },
    exportHtml: async () => {},
    showTravelMenu: null,
  };
  await act(async () => root.render(createElement(App, { source, host: 'app', language })));
}

const loaded = (files: MarkdownFile[], unloaded: UnloadedEntry[] = [], rootPath: string | null = '/work'): LoadResult => ({
  kind: 'loaded',
  openedPath: '/work',
  snapshot: { rootPath, coverage: 'directory', files, unloaded },
});

const click = (selector: string) =>
  act(async () => {
    const button = container.querySelector<HTMLElement>(selector);
    if (!button) throw new Error(`${selector} が無い`);
    button.click();
  });
const press = (key: string) => act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key, metaKey: true })));
const type = (selector: string, text: string) =>
  act(async () => {
    const field = container.querySelector<HTMLInputElement>(selector);
    if (!field) throw new Error(`${selector} が無い`);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field, text);
    field.dispatchEvent(new InputEvent('input', { bubbles: true }));
  });

const shownTexts = () =>
  [container, ...container.querySelectorAll('*')].flatMap((element) => [
    ...[...element.childNodes].flatMap((node) => (node.nodeType === Node.TEXT_NODE ? [node.textContent ?? ''] : [])),
    ...['title', 'aria-label', 'placeholder'].flatMap((name) => element.getAttribute(name) ?? []),
  ]);
const japaneseTexts = () => shownTexts().filter((text) => JAPANESE.test(text));

const LIBRARY: MarkdownFile[] = [
  { path: 'README.md', text: '# Library\n\n[gone](gone.md) [outside](../x.md) [site](https://example.com) [picture](a.png) [folder](lending/) [skipped](node_modules/x.md) [broken](bad.md)\n\n![](a.png)' },
  { path: 'UC-1.md', text: '---\ntags: [desk/phone, desk/web]\n---\n# UC-1: Read a book\n\n- Level: Summary\n\n## Main Success Scenario\n\n1. [Borrow](UC-2.md)' },
  {
    path: 'UC-2.md',
    text: '# UC-2: Borrow books\n\n- Level: User goal\n- Primary actor: Member\n- Secondary actor: Clerk\n- Trigger: A visit\n\n## Main Success Scenario\n\n1. Ask.\n2. Lend.\n\n## Extensions\n\n2a. No copy:\n  2a1. Reserve.\n*a. Closed:\n  *a1. Wait.',
  },
  { path: 'UC-3.md', text: '# UC-3: Return books\n\n- Parent use case: [UC-1](UC-1.md) step 1\n\n## Main Success Scenario\n\nNo numbers.' },
];
const UNLOADED: UnloadedEntry[] = [
  { path: 'a.png', reason: 'notMarkdown' },
  { path: 'node_modules', reason: 'skippedDirectory' },
  { path: 'bad.md', reason: 'unreadable' },
];

it('英語で開くと、一覧・本文・図・探す欄・設定のどれにも、日本語の文言が出ない', async () => {
  await open(loaded(LIBRARY, UNLOADED), 'en');
  expect(document.documentElement.lang).toBe('en');
  const main = () => container.querySelector('main')?.textContent;
  expect(main()).toMatch(/Broken link.*Outside.*External.*Unavailable.*\[Image: a\.png\]/s);
  expect(japaneseTexts()).toEqual([]);

  await click('aside nav [title="UC-2.md"]');
  await click('main header button[aria-expanded]');
  expect(main()).toContain('Scope: work');
  expect(main()).toContain('At any step');
  expect(main()).toContain('Trigger:');
  expect(container.querySelector('figure')?.getAttribute('aria-label')).toBe('Actors and boundary');
  expect(japaneseTexts()).toEqual([]);

  await click('main [aria-label="Switch between text and figures"] button:nth-child(2)');
  expect(container.querySelector('[aria-label="Whole hierarchy"] button')).not.toBeNull();
  expect(japaneseTexts()).toEqual([]);

  await click('main [aria-label="Switch between text and figures"] button:nth-child(3)');
  expect(container.querySelector('[aria-label="Links of this document"]')?.textContent).toContain('Parent and child');
  expect(japaneseTexts()).toEqual([]);

  await click('aside [aria-pressed]');
  expect(container.querySelector('[aria-label="Links among the documents"]')).not.toBeNull();
  expect(japaneseTexts()).toEqual([]);

  await click('aside nav [title="UC-3.md"]');
  expect(main()).toContain('Shown as written because it cannot be shown as branches (there are no numbered steps)');

  await press('f');
  await type('search input', 'numbers');
  expect(container.querySelector('search')?.textContent).toBe('1 / 1');
  await type('search input', 'zzz');
  expect(container.querySelector('search')?.textContent).toBe('Not found');
  await click('header [aria-label="Text size and width"]');
  expect(container.querySelector('header [aria-label="Text width"]')?.textContent).toBe('NarrowStandardWide');
  expect(japaneseTexts()).toEqual([]);
  await click('aside [aria-label="Filter by kind"] button');
  await click('aside [title="Filter the list by “desk”"]');
  expect(container.querySelector('aside [role="status"]')?.textContent).toBe('1 of 3 use cases');
  await press('p');
  await type('[role="dialog"] input', 'nothing');
  expect(container.querySelector('[role="dialog"]')?.textContent).toBe('No use cases match');
  expect(japaneseTexts()).toEqual([]);
});

it('英語で開き、文書の場所からも読み込んだ場所からもスコープの名前が決まらなければ、スコープに、英語の決まった名前を出す', async () => {
  await open(loaded([{ path: 'UC-1.md', text: '# UC-1: Read a book\n\n- Primary actor: Member' }], [], null), 'en');
  await click('main header button[aria-expanded]');
  await press('p');

  const textOf = (selector: string) => container.querySelector(selector)?.textContent;
  expect(textOf('main header')).toContain('Scope: Use cases');
  expect(textOf('header nav')).toContain('Use cases');
  expect(textOf('aside nav [aria-expanded]')).toBe('Use cases');
  expect(textOf('figure')).toContain('Use cases');
  expect(textOf('[role="dialog"] li')).toContain('Use cases');
});

it('英語で開くと、読む場所や文書が無いとき・読み込めなかったとき・渡された場所を開けなかったときの知らせを、英語で出す', async () => {
  const texts: string[] = [];
  const show = async (key: string, result: LoadResult) => {
    await act(async () => root.unmount());
    root = createRoot(container);
    await open(result, 'en');
    texts.push(`${key}: ${container.textContent}`);
    expect(japaneseTexts()).toEqual([]);
  };
  await show('nothing', { kind: 'nothingOpened' });
  await show('failed', { kind: 'failed', openedPath: null, message: 'Not found: docs' });
  await show('empty', loaded([]));
  await show('unreadable', loaded([], [{ path: 'a.md', reason: 'unreadable' }, { path: 'b.md', reason: 'unreadable' }]));
  await act(async () => tell({ kind: 'openFailed', message: 'Not found: docs' }));

  expect(texts).toEqual([
    'nothing: No location to read was givenRun uclens <directory> in Terminal.',
    'failed: Could not loadNot found: docs',
    'empty: There are no Markdown files/work',
    'unreadable: None of the Markdown files could be readCould not read: a.md, b.md',
  ]);
  expect(container.querySelector('[role="alert"]')?.textContent).toBe('Could not open the location you gave. The current location is still shown (Not found: docs)Close');
});

it('日本語で開くと、ページの言語の指定を日本語にし、開けないリンクと画像の印を日本語で出す', async () => {
  await open(loaded(LIBRARY, UNLOADED), 'ja');

  expect(document.documentElement.lang).toBe('ja');
  expect(container.querySelector('main')?.textContent).toMatch(/リンク切れ.*範囲外.*外部.*対象外.*［画像: a\.png］/s);
});
