import { expect, it } from 'vitest';
import type { Destination } from '../core/model';
import { addressOf, destinationAt } from './address';

it.each<[string, Destination, string]>([
  ['文書', { kind: 'document', path: 'lending/UC-002.md', fragment: null }, 'lending/UC-002.md'],
  ['ステップ', { kind: 'step', path: 'UC-002.md', number: '3' }, 'UC-002.md?step=3'],
  ['拡張', { kind: 'extension', path: 'UC-002.md', id: '*a' }, 'UC-002.md?extension=*a'],
  ['見出し', { kind: 'document', path: 'README.md', fragment: 'スコープ' }, 'README.md?heading=%E3%82%B9%E3%82%B3%E3%83%BC%E3%83%97'],
  ['? と # を含む名前の文書', { kind: 'document', path: '予約/なぜ?#1.md', fragment: null }, '%E4%BA%88%E7%B4%84/%E3%81%AA%E3%81%9C%3F%231.md'],
])('%sの場所を URL に置く形にし、その形から同じ場所を読み取る', (_, destination, address) => {
  expect(addressOf(destination)).toBe(address);
  expect(destinationAt(`#${address}`)).toEqual(destination);
});

it.each([
  ['# の後ろが空', ''],
  ['# だけ', '#'],
  ['% の後ろが文字にならない', '#UC-%E3.md'],
])('%sなら、場所として読まない', (_, hash) => {
  expect(destinationAt(hash)).toBeNull();
});
