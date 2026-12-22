import { expect, it } from 'vitest';
import { quickOpenActionOf } from './quickOpenKeys';

it.each([
  ['Escape で閉じる', 'Escape', 0, 3, { kind: 'close' }],
  ['↓ で次を選ぶ', 'ArrowDown', 1, 3, { kind: 'highlight', index: 2 }],
  ['最後を選んでいれば、↓ を押しても最後のまま', 'ArrowDown', 2, 3, { kind: 'highlight', index: 2 }],
  ['見つかったものが無いときの ↓ では、次に見つかったものの最初を選ぶ', 'ArrowDown', 0, 0, { kind: 'highlight', index: 0 }],
  ['↑ で前を選ぶ', 'ArrowUp', 2, 3, { kind: 'highlight', index: 1 }],
  ['最初を選んでいれば、↑ を押しても最初のまま', 'ArrowUp', 0, 3, { kind: 'highlight', index: 0 }],
  ['Enter で、選んでいるものを開く', 'Enter', 2, 3, { kind: 'open', index: 2 }],
  ['見つかったものが無ければ、Enter では開かない', 'Enter', 0, 0, null],
  ['Tab で入力欄の外へ出ない', 'Tab', 0, 3, { kind: 'keepFocus' }],
  ['文字のキーは、入力欄に渡す', 'a', 0, 3, null],
] as const)('%s', (_, key, highlighted, count, action) => {
  expect(quickOpenActionOf(key, highlighted, count)).toEqual(action);
});
