import { expect, it } from 'vitest';
import { describeNumbers } from './numbering';

it.each([
  ['ステップだけなら', ['2', '4'], 'ステップ 2・4'],
  ['拡張だけなら', ['2a1', '*a1'], '拡張 2a1・*a1'],
  ['ステップと拡張があれば、呼び分けて', ['3a', '2'], 'ステップ 2、拡張 3a'],
  ['番号が無ければ、空の', [], ''],
])('%s、番号の呼び名を組み立てる', (_, numbers, description) => {
  expect(describeNumbers(numbers)).toBe(description);
});
