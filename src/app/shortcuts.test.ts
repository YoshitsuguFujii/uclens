import { expect, it } from 'vitest';
import { shortcutOf } from './shortcuts';

const COMMAND = { metaKey: true, ctrlKey: false, altKey: false, shiftKey: false };

it.each([
  ['⌘[', { ...COMMAND, key: '[' }, 'back'],
  ['⌘]', { ...COMMAND, key: ']' }, 'forward'],
  ['⌘P', { ...COMMAND, key: 'p' }, 'quickOpen'],
  ['⌘F', { ...COMMAND, key: 'f' }, 'find'],
  ['Shift を押して打つ ⌘＋', { ...COMMAND, shiftKey: true, key: '+' }, 'largerText'],
  ['US 配列で Shift を押さない ⌘＋', { ...COMMAND, key: '=' }, 'largerText'],
  ['JIS 配列で Shift を押さない ⌘＋', { ...COMMAND, key: ';' }, 'largerText'],
  ['⌘−', { ...COMMAND, key: '-' }, 'smallerText'],
  ['⌘0', { ...COMMAND, key: '0' }, 'defaultText'],
  ['割り当ての無い ⌘K', { ...COMMAND, key: 'k' }, null],
  ['⌘ の無い P', { ...COMMAND, metaKey: false, key: 'p' }, null],
  ['⌃⌘P', { ...COMMAND, ctrlKey: true, key: 'p' }, null],
  ['⌥⌘P', { ...COMMAND, altKey: true, key: 'p' }, null],
  ['⇧⌘P', { ...COMMAND, shiftKey: true, key: 'p' }, null],
])('%s に割り当てた操作を決める', (_, press, shortcut) => {
  expect(shortcutOf(press)).toBe(shortcut);
});
