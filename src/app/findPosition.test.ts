import { describe, expect, it } from 'vitest';
import { MESSAGES } from '../messages/messages';
import { describeFound, findDirectionOf, matchIndexToMoveTo, type FindPosition } from './findPosition';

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
  ] as const)('%s', (_, direction, index, expected) => {
    expect(matchIndexToMoveTo(direction, { kind: 'at', index }, 4)).toBe(expected);
  });

  it.each([
    ['次へ移ると、探し始める位置から後ろの最初の一致', 'next', 2, 2],
    ['前へ移ると、探し始める位置より前の最後の一致', 'previous', 2, 1],
    ['探し始める位置から後ろに一致が無ければ、次は最初', 'next', 4, 0],
    ['探し始める位置より前に一致が無ければ、前は最後', 'previous', 0, 3],
  ] as const)('まだ移っていないとき、%s', (_, direction, index, expected) => {
    expect(matchIndexToMoveTo(direction, { kind: 'before', index }, 4)).toBe(expected);
  });

  it.each(['next', 'previous'] as const)('一致が無ければ、%s でも移らない', (direction) => {
    expect(matchIndexToMoveTo(direction, { kind: 'before', index: 0 }, 0)).toBeNull();
  });
});

const nowhere: FindPosition = { kind: 'nowhere', searchFrom: null };

it.each<[string, string, FindPosition, number, string]>([
  ['いまの一致の位置と件数を示す', '予約', { kind: 'at', index: 2, searchFrom: { node: {} as Node, offset: 0 } }, 12, '3 / 12'],
  ['どの一致にもいなければ、件数だけを示す', '予約', nowhere, 12, '12 件'],
  ['次に移る先が決まっていても、まだ移っていなければ、件数だけを示す', '予約', { kind: 'candidate', index: 2, searchFrom: null }, 12, '12 件'],
  ['一致が無ければ、見つからないことを示す', '釜飯', nowhere, 0, '見つかりません'],
  ['語が空なら、何も示さない', '', nowhere, 0, ''],
  ['語が空白だけなら、何も示さない', ' ', nowhere, 0, ''],
])('検索の結果として、%s', (_, query, position, count, text) => {
  expect(describeFound(query, position, count, MESSAGES.ja)).toBe(text);
});
