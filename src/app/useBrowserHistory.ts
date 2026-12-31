import { useEffect, type RefObject } from 'react';
import { addressOf, placeAt } from './address';
import { startHistory, travelTo, type History, type Place } from './history';

// 履歴を始め直す前に積んだ位置は、いまの履歴の位置と対応しないので、始め直すたびに変える
let session = Date.now();

type BrowserEntry = { session: number; position: number; address: string };

export function placeInBrowser(): Place | null {
  return placeAt(browserEntry()?.address ?? window.location.hash);
}

/** 開いている場所を URL に出し、ブラウザの戻る・進むで履歴を移る。 */
export function useBrowserHistory(
  isEnabled: boolean,
  history: History,
  entryPlace: Place,
  main: RefObject<HTMLElement | null>,
  onArrive: (history: History) => void,
) {
  useEffect(() => {
    if (!isEnabled) return;
    const entry = browserEntry();
    const current = { session, position: history.back.length, address: addressOf(history.current.place) };
    if (entry?.session !== session) record('replaceState', current);
    else if (entry.position !== current.position) record('pushState', current);
  }, [isEnabled, history]);

  useEffect(() => {
    if (!isEnabled) return;
    const handle = () => {
      const entry = browserEntry();
      const arrived = entry?.session === session ? travelTo(history, entry.position, main.current?.scrollTop ?? 0) : null;
      if (arrived) return onArrive(arrived);
      // URL を書き換えて移ったときと、履歴を始め直す前の場所へ移ったときは、そこから履歴を始める
      session += 1;
      onArrive(startHistory(placeInBrowser() ?? entryPlace));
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
