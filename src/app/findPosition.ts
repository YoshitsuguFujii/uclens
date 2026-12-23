export type FindDirection = 'next' | 'previous';

/** 検索の入力欄で打ったキーが、どちらの一致へ移るか。移らないキーは null。 */
export function findDirectionOf({ key, shiftKey }: Pick<KeyboardEvent, 'key' | 'shiftKey'>): FindDirection | null {
  if (key !== 'Enter') return null;
  return shiftKey ? 'previous' : 'next';
}

/**
 * 端まで行ったら、反対の端へ回る。一致が無ければ null。
 * countBehind は、読んでいる位置より前にある一致の数。まだどの一致にも移っていない（current が null の）ときの起点になる。
 */
export function moveAmongMatches(direction: FindDirection, current: number | null, count: number, countBehind: number): number | null {
  if (count === 0) return null;
  if (direction === 'next') return (current === null ? countBehind : current + 1) % count;
  return ((current ?? countBehind) - 1 + count) % count;
}

export function describeFound(query: string, current: number | null, count: number): string {
  if (query.trim() === '') return '';
  if (count === 0) return '見つかりません';
  return current === null ? `${count} 件` : `${current + 1} / ${count}`;
}
