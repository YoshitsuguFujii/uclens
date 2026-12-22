import { expect, it } from 'vitest';
import { isHandledByInputMethod } from './inputMethod';

it.each([
  ['変換中のキー', { isComposing: true, keyCode: 13 }, true],
  ['WebKit で変換を確定する Enter', { isComposing: false, keyCode: 229 }, true],
  ['変換していないときの Enter', { isComposing: false, keyCode: 13 }, false],
])('%sを、日本語入力が使うキーかどうかで見分ける', (_, event, expected) => {
  expect(isHandledByInputMethod(event)).toBe(expected);
});
