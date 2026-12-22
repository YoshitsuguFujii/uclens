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
  const previous = history.back.at(-1);
  if (!previous) return history;
  return {
    back: history.back.slice(0, -1),
    current: previous,
    forward: [...history.forward, { ...history.current, scrollTop: leavingScrollTop }],
  };
}

export function goForward(history: History, leavingScrollTop: number): History {
  const next = history.forward.at(-1);
  if (!next) return history;
  return {
    back: [...history.back, { ...history.current, scrollTop: leavingScrollTop }],
    current: next,
    forward: history.forward.slice(0, -1),
  };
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
