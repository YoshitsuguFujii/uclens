import { describe, expect, it } from 'vitest';
import { MESSAGES } from '../messages/messages';
import { keyLabelOf, shortcutOf, withKeyLabel, type KeyEnvironment, type Shortcut } from './shortcuts';

const COMMAND = { metaKey: true, ctrlKey: false, altKey: false, shiftKey: false };
const CONTROL = { ...COMMAND, metaKey: false, ctrlKey: true };

const APP: KeyEnvironment = { host: 'app', isMac: true };
const APP_OUTSIDE_MAC: KeyEnvironment = { host: 'app', isMac: false };
const HTML_ON_MAC: KeyEnvironment = { host: 'exportedHtml', isMac: true };
const HTML_OUTSIDE_MAC: KeyEnvironment = { host: 'exportedHtml', isMac: false };

it.each([
  ['⌘[', { ...COMMAND, key: '[' }, 'back'],
  ['⌘]', { ...COMMAND, key: ']' }, 'forward'],
  ['⌘←', { ...COMMAND, key: 'ArrowLeft' }, 'back'],
  ['⌘→', { ...COMMAND, key: 'ArrowRight' }, 'forward'],
  ['⌘ の無い ←', { ...COMMAND, metaKey: false, key: 'ArrowLeft' }, null],
  ['⌘P', { ...COMMAND, key: 'p' }, 'quickOpen'],
  ['⌘F', { ...COMMAND, key: 'f' }, 'find'],
  ['CapsLock の入った ⌘P', { ...COMMAND, key: 'P' }, 'quickOpen'],
  ['Shift を押して打つ ⌘＋', { ...COMMAND, shiftKey: true, key: '+' }, 'largerText'],
  ['US 配列で Shift を押さない ⌘＋', { ...COMMAND, key: '=' }, 'largerText'],
  ['JIS 配列で Shift を押さない ⌘＋', { ...COMMAND, key: ';' }, 'largerText'],
  ['⌘−', { ...COMMAND, key: '-' }, 'smallerText'],
  ['⌘0', { ...COMMAND, key: '0' }, 'defaultText'],
  ['割り当ての無い ⌘K', { ...COMMAND, key: 'k' }, null],
  ['⌃F', { ...CONTROL, key: 'f' }, null],
  ['⌘ の無い P', { ...COMMAND, metaKey: false, key: 'p' }, null],
  ['⌃⌘P', { ...COMMAND, ctrlKey: true, key: 'p' }, null],
  ['⌥⌘P', { ...COMMAND, altKey: true, key: 'p' }, null],
  ['⇧⌘P', { ...COMMAND, shiftKey: true, key: 'P' }, null],
  ['CapsLock の入った ⇧⌘P', { ...COMMAND, shiftKey: true, key: 'p' }, null],
])('アプリで %s に割り当てた操作を決める', (_, press, shortcut) => {
  expect(shortcutOf(press, APP)).toBe(shortcut);
});

it('アプリでは、macOS かどうかに関わらず、⌘ を使う', () => {
  expect(shortcutOf({ ...COMMAND, key: 'f' }, APP_OUTSIDE_MAC)).toBe('find');
  expect(shortcutOf({ ...CONTROL, key: 'f' }, APP_OUTSIDE_MAC)).toBeNull();
});

describe('書き出した HTML', () => {
  it.each([
    ['macOS の ⌘F は、検索の操作にする', HTML_ON_MAC, { ...COMMAND, key: 'f' }, 'find'],
    ['macOS の ⌃F は、ブラウザに任せる', HTML_ON_MAC, { ...CONTROL, key: 'f' }, null],
    ['macOS のほかの Ctrl+F は、検索の操作にする', HTML_OUTSIDE_MAC, { ...CONTROL, key: 'f' }, 'find'],
    ['macOS のほかの、CapsLock の入った Ctrl+F は、検索の操作にする', HTML_OUTSIDE_MAC, { ...CONTROL, key: 'F' }, 'find'],
    ['macOS のほかの Windows キー+F は、OS に任せる', HTML_OUTSIDE_MAC, { ...COMMAND, key: 'f' }, null],
    ['macOS のほかの Ctrl+Shift+F は、ブラウザに任せる', HTML_OUTSIDE_MAC, { ...CONTROL, shiftKey: true, key: 'f' }, null],
    ['macOS のほかの Ctrl+Alt+F は、ブラウザに任せる', HTML_OUTSIDE_MAC, { ...CONTROL, altKey: true, key: 'f' }, null],
  ])('%s', (_, environment, press, shortcut) => {
    expect(shortcutOf(press, environment)).toBe(shortcut);
  });

  it.each(['p', '[', ']', 'ArrowLeft', 'ArrowRight', '+', '=', '-', '0'])('印刷・履歴の移動・拡大と縮小に使う %s のキーは、ブラウザに任せる', (key) => {
    expect(shortcutOf({ ...COMMAND, key }, HTML_ON_MAC)).toBeNull();
    expect(shortcutOf({ ...CONTROL, key }, HTML_OUTSIDE_MAC)).toBeNull();
  });
});

describe('画面に出すキーの名前', () => {
  it.each<[string, Shortcut, KeyEnvironment, string | null]>([
    ['アプリの検索は ⌘F', 'find', APP, '⌘F'],
    ['アプリの UC を探す欄は ⌘P', 'quickOpen', APP, '⌘P'],
    ['macOS で開いた HTML の検索は ⌘F', 'find', HTML_ON_MAC, '⌘F'],
    ['macOS のほかで開いた HTML の検索は Ctrl+F', 'find', HTML_OUTSIDE_MAC, 'Ctrl+F'],
    ['HTML では効かない UC を探す欄は、無し', 'quickOpen', HTML_ON_MAC, null],
  ])('%s', (_, shortcut, environment, label) => {
    expect(keyLabelOf(shortcut, environment)).toBe(label);
  });

  it('効くキーがあるときだけ、ボタンの説明に添える', () => {
    expect(withKeyLabel('戻る', 'back', APP, MESSAGES.ja)).toBe('戻る（⌘[）');
    expect(withKeyLabel('戻る', 'back', HTML_ON_MAC, MESSAGES.ja)).toBe('戻る');
  });
});
