import { useEffect, type RefObject } from 'react';
import type { Destination } from '../core/model';
import { addressOf, destinationAt } from './address';
import { startHistory, travelTo, type History } from './history';

// 読み込み直す前に積んだ位置は、いまの履歴の位置と対応しない
const LOADED_AT = Date.now();

type BrowserEntry = { loadedAt: number; position: number; address: string };

export function destinationInBrowser(): Destination | null {
  return destinationAt(browserEntry()?.address ?? window.location.hash);
}

/** 開いている場所を URL に出し、ブラウザの戻る・進むで履歴を移る。 */
export function useBrowserHistory(
  isEnabled: boolean,
  history: History,
  entryDestination: Destination,
  main: RefObject<HTMLElement | null>,
  onArrive: (history: History) => void,
) {
  useEffect(() => {
    if (!isEnabled) return;
    const entry = browserEntry();
    const current = { loadedAt: LOADED_AT, position: history.back.length, address: addressOf(history.current.destination) };
    if (entry?.loadedAt !== LOADED_AT) record('replaceState', current);
    else if (entry.position !== current.position) record('pushState', current);
  }, [isEnabled, history]);

  useEffect(() => {
    if (!isEnabled) return;
    const handle = () => {
      const entry = browserEntry();
      const destination = destinationInBrowser() ?? entryDestination;
      const arrived = entry && travelTo(history, entry.position, main.current?.scrollTop ?? 0);
      if (arrived && addressOf(arrived.current.destination) === addressOf(destination)) return onArrive(arrived);
      // URL を書き換えて移ったときと、読み込み直す前の場所へ戻ったときは、そこから履歴を始める
      window.history.replaceState(null, '');
      onArrive(startHistory(destination));
    };
    window.addEventListener('popstate', handle);
    return () => window.removeEventListener('popstate', handle);
  });
}

function browserEntry(): BrowserEntry | null {
  return window.history.state as BrowserEntry | null;
}

function record(method: 'pushState' | 'replaceState', entry: BrowserEntry) {
  try {
    window.history[method](entry, '', `#${entry.address}`);
  } catch {
    // ほかのページに埋め込まれていると、URL を書き換えられないことがある。戻る・進むは、そのまま使える
    window.history[method](entry, '');
  }
}
