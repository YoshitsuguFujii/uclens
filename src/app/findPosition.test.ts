import { describe, expect, it } from 'vitest';
import { describeFound, findDirectionOf, matchIndexToMoveTo } from './findPosition';

it.each([
  ['Enter で次へ移る', { key: 'Enter', shiftKey: false }, 'next'],
  ['Shift+Enter で前へ移る', { key: 'Enter', shiftKey: true }, 'previous'],
  ['文字のキーでは移らない', { key: 'a', shiftKey: false }, null],
] as const)('%s', (_, press, direction) => {
  expect(findDirectionOf(press)).toBe(direction);
});

describe('一致を移る先', () => {
  it.each([
    ['次へ', 'next', 1, 2],
    ['最後の一致から次へ移ると、最初', 'next', 3, 0],
    ['前へ', 'previous', 1, 0],
    ['最初の一致から前へ移ると、最後', 'previous', 0, 3],
  ] as const)('%s', (_, direction, currentIndex, expected) => {
    expect(matchIndexToMoveTo(direction, currentIndex, 4, 0)).toBe(expected);
  });

  it.each([
    ['次へ移ると、読んでいる位置から後ろの最初の一致', 'next', 2, 2],
    ['前へ移ると、読んでいる位置より前の最後の一致', 'previous', 2, 1],
    ['読んでいる位置から後ろに一致が無ければ、次は最初', 'next', 4, 0],
    ['読んでいる位置より前に一致が無ければ、前は最後', 'previous', 0, 3],
  ] as const)('まだ移っていないとき、%s', (_, direction, countBeforeReadingPosition, expected) => {
    expect(matchIndexToMoveTo(direction, null, 4, countBeforeReadingPosition)).toBe(expected);
  });

  it.each(['next', 'previous'] as const)('一致が無ければ、%s でも移らない', (direction) => {
    expect(matchIndexToMoveTo(direction, null, 0, 0)).toBeNull();
  });
});

it.each([
  ['いまの一致の位置と件数を示す', '予約', 2, 12, '3 / 12'],
  ['まだ移っていなければ、件数だけを示す', '予約', null, 12, '12 件'],
  ['一致が無ければ、見つからないことを示す', '釜飯', null, 0, '見つかりません'],
  ['語が空なら、何も示さない', '', null, 0, ''],
  ['語が空白だけなら、何も示さない', ' ', null, 0, ''],
])('検索の結果として、%s', (_, query, currentIndex, count, text) => {
  expect(describeFound(query, currentIndex, count)).toBe(text);
});
