import type { Messages } from '../messages/messages';

/** Range の位置は、DOM が書き換わると動くので、値で持つ。 */
export type MatchStart = { node: Node; offset: number };

/**
 * candidate は、次に移る先が決まっていて、まだ移っていないこと。
 * searchFrom は、語を変えたときに探し始める位置で、最後に移った一致の始まり。null なら、読んでいる位置から探す。
 */
export type FindPosition =
  | { kind: 'nowhere'; searchFrom: MatchStart | null }
  | { kind: 'candidate'; index: number; searchFrom: MatchStart | null }
  | { kind: 'at'; index: number; searchFrom: MatchStart };

export type FindDirection = 'next' | 'previous';

export function findDirectionOf({ key, shiftKey }: Pick<KeyboardEvent, 'key' | 'shiftKey'>): FindDirection | null {
  if (key !== 'Enter') return null;
  return shiftKey ? 'previous' : 'next';
}

/** before の index は、最後の一致の後ろなら、一致の数と同じになる。 */
export type StartPoint = { kind: 'at' | 'before'; index: number };

export function matchIndexToMoveTo(direction: FindDirection, { kind, index }: StartPoint, count: number): number | null {
  if (count === 0) return null;
  if (direction === 'previous') return (index - 1 + count) % count;
  return (kind === 'at' ? index + 1 : index) % count;
}

export function describeFound(query: string, position: FindPosition, count: number, { noMatch, matchCount }: Pick<Messages, 'noMatch' | 'matchCount'>): string {
  if (query.trim() === '') return '';
  if (count === 0) return noMatch;
  return position.kind === 'at' ? `${position.index + 1} / ${count}` : matchCount(count);
}
