import type { Destination } from '../core/model';

/** scrollTop は、離れたときの位置。まだ離れていなければ null。 */
export type HistoryEntry = { destination: Destination; scrollTop: number | null };

/** back と forward は、どちらも現在に近いものが末尾。 */
export type History = { back: HistoryEntry[]; current: HistoryEntry; forward: HistoryEntry[] };

export function startHistory(destination: Destination): History {
  return { back: [], current: { destination, scrollTop: null }, forward: [] };
}

export function visit(history: History, destination: Destination, leavingScrollTop: number): History {
  return {
    back: [...history.back, { ...history.current, scrollTop: leavingScrollTop }],
    current: { destination, scrollTop: null },
    forward: [],
  };
}

export function goBack(history: History, leavingScrollTop: number): History {
  return travelTo(history, history.back.length - 1, leavingScrollTop) ?? history;
}

export function goForward(history: History, leavingScrollTop: number): History {
  return travelTo(history, history.back.length + 1, leavingScrollTop) ?? history;
}

/** position は、最初の文書を 0 として数えた、履歴の中の位置。履歴に無い位置なら null。 */
export function travelTo(history: History, position: number, leavingScrollTop: number): History | null {
  const entries = [...history.back, { ...history.current, scrollTop: leavingScrollTop }, ...history.forward.toReversed()];
  const current = entries[position];
  if (!current) return null;
  return { back: entries.slice(0, position), current, forward: entries.slice(position + 1).reverse() };
}

export type Arrival =
  | { kind: 'restore'; scrollTop: number }
  | { kind: 'reveal'; destination: Destination; whenNotFound: 'top' | 'stay' };

export function arrivalOf({ back, current: { destination, scrollTop } }: History): Arrival {
  if (scrollTop !== null) return { kind: 'restore', scrollTop };
  const isInSameDocument = back.at(-1)?.destination.path === destination.path;
  const isPartOfDocument = destination.kind !== 'document' || destination.fragment !== null;
  return { kind: 'reveal', destination, whenNotFound: isInSameDocument && isPartOfDocument ? 'stay' : 'top' };
}
