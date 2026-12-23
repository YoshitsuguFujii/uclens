export type FindDirection = 'next' | 'previous';

export function findDirectionOf({ key, shiftKey }: Pick<KeyboardEvent, 'key' | 'shiftKey'>): FindDirection | null {
  if (key !== 'Enter') return null;
  return shiftKey ? 'previous' : 'next';
}

export function matchIndexToMoveTo(
  direction: FindDirection,
  currentIndex: number | null,
  count: number,
  countBeforeReadingPosition: number,
): number | null {
  if (count === 0) return null;
  if (direction === 'next') return (currentIndex === null ? countBeforeReadingPosition : currentIndex + 1) % count;
  return ((currentIndex ?? countBeforeReadingPosition) - 1 + count) % count;
}

export function describeFound(query: string, currentIndex: number | null, count: number): string {
  if (query.trim() === '') return '';
  if (count === 0) return '見つかりません';
  return currentIndex === null ? `${count} 件` : `${currentIndex + 1} / ${count}`;
}
