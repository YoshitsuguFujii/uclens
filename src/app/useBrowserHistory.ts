import { useEffect, type RefObject } from 'react';
import type { Destination } from '../core/model';
import { addressOf, destinationAt } from './address';
import { startHistory, travelTo, type History } from './history';

// 読み込み直す前に積んだ位置は、いまの履歴の位置と対応しない
const LOADED_AT = Date.now();

type BrowserEntry = { loadedAt: number; position: number; address: string };

/** ブラウザの履歴のいまの位置が指す場所。場所として読めなければ null。 */
export function destinationInBrowser(): Destination | null {
  const entry = window.history.state as BrowserEntry | null;
  return destinationAt(entry?.address ?? window.location.hash);
}

/** 開いている場所を URL に出し、ブラウザの戻る・進むで履歴を移る。 */
export function useBrowserHistory(
  isEnabled: boolean,
  history: History,
  firstDestination: Destination,
  main: RefObject<HTMLElement | null>,
  onArrive: (history: History) => void,
) {
  useEffect(() => {
    if (!isEnabled) return;
    const entry = window.history.state as BrowserEntry | null;
    const current = { loadedAt: LOADED_AT, position: history.back.length, address: addressOf(history.current.destination) };
    if (entry?.loadedAt !== LOADED_AT) record('replaceState', current);
    else if (entry.position !== current.position) record('pushState', current);
  }, [isEnabled, history]);

  useEffect(() => {
    if (!isEnabled) return;
    const handle = (event: PopStateEvent) => {
      const entry = event.state as BrowserEntry | null;
      const destination = destinationInBrowser() ?? firstDestination;
      const arrived = entry?.loadedAt === LOADED_AT ? travelTo(history, entry.position, main.current?.scrollTop ?? 0) : null;
      if (arrived && addressOf(arrived.current.destination) === addressOf(destination)) return onArrive(arrived);
      // URL を書き換えて移ったときと、読み込み直す前の場所へ戻ったときは、そこから履歴を始める
      window.history.replaceState(null, '');
      onArrive(startHistory(destination));
    };
    window.addEventListener('popstate', handle);
    return () => window.removeEventListener('popstate', handle);
  });
}

function record(method: 'pushState' | 'replaceState', entry: BrowserEntry) {
  try {
    window.history[method](entry, '', `#${entry.address}`);
  } catch {
    // ほかのページに埋め込まれていると、URL を書き換えられないことがある。戻る・進むは、そのまま使える
    window.history[method](entry, '');
  }
}
