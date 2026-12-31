import { topOf, type Destination } from '../core/model';

/** wholeGraph も、輪で囲む文書と、閉じたあとに読む文書を決めるために、path を持つ。 */
export type Figure = { kind: 'graph' | 'hierarchy' | 'wholeGraph'; path: string };

/** 文書の本文の中の場所か、文書の図。 */
export type Place = Destination | Figure;

/** scrollTop は、離れたときの位置。まだ離れていなければ null。 */
export type HistoryEntry = { place: Place; scrollTop: number | null };

/** back と forward は、どちらも現在に近いものが末尾。 */
export type History = { back: HistoryEntry[]; current: HistoryEntry; forward: HistoryEntry[] };

export function startHistory(place: Place): History {
  return { back: [], current: { place, scrollTop: null }, forward: [] };
}

export function visit(history: History, place: Place, leavingScrollTop: number): History {
  return {
    back: [...history.back, { ...history.current, scrollTop: leavingScrollTop }],
    current: { place, scrollTop: null },
    forward: [],
  };
}

/** 図から、その文書の本文へ移る。続けて同じ文書を見ていた間に本文を読んでいれば、その位置から読めるようにする。 */
export function leaveFigure(history: History, leavingScrollTop: number): History {
  const { path } = history.current.place;
  const before = history.back.slice(history.back.findLastIndex(({ place }) => place.path !== path) + 1);
  const lastRead = before.findLast(({ place }) => !isFigure(place));
  return { ...visit(history, topOf(path), leavingScrollTop), current: lastRead ?? { place: topOf(path), scrollTop: null } };
}

export function isFigure(place: Place): place is Figure {
  return place.kind === 'graph' || place.kind === 'hierarchy' || place.kind === 'wholeGraph';
}

export function goBack(history: History, leavingScrollTop: number): History {
  return travelTo(history, history.back.length - 1, leavingScrollTop) ?? history;
}

export function goForward(history: History, leavingScrollTop: number): History {
  return travelTo(history, history.back.length + 1, leavingScrollTop) ?? history;
}

/** position は、最初の文書を 0 として数えた、履歴の中の位置。 */
export function travelTo(history: History, position: number, leavingScrollTop: number): History | null {
  const entries = [...history.back, { ...history.current, scrollTop: leavingScrollTop }, ...history.forward.toReversed()];
  const current = entries[position];
  if (!current) return null;
  return { back: entries.slice(0, position), current, forward: entries.slice(position + 1).reverse() };
}

export type Arrival =
  | { kind: 'restore'; scrollTop: number }
  | { kind: 'reveal'; destination: Destination; whenNotFound: 'top' | 'stay' };

export function arrivalOf({ back, current: { place, scrollTop } }: History): Arrival {
  if (scrollTop !== null) return { kind: 'restore', scrollTop };
  if (isFigure(place)) return { kind: 'restore', scrollTop: 0 };
  const isInSameDocument = back.at(-1)?.place.path === place.path;
  const isPartOfDocument = place.kind !== 'document' || place.fragment !== null;
  return { kind: 'reveal', destination: place, whenNotFound: isInSameDocument && isPartOfDocument ? 'stay' : 'top' };
}
