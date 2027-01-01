import { expect, it } from 'vitest';
import { groupNumbers } from './numbering';

it.each([
  ['ステップだけ', ['2', '4'], { steps: ['2', '4'], extensions: [] }],
  ['拡張だけ', ['2a1', '*a1'], { steps: [], extensions: ['2a1', '*a1'] }],
  ['ステップと拡張', ['3a', '2'], { steps: ['2'], extensions: ['3a'] }],
])('%sの番号を、ステップの番号と拡張の番号に分ける', (_, numbers, groups) => {
  expect(groupNumbers(numbers)).toEqual(groups);
});
