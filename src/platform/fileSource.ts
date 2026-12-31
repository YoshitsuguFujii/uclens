import type { WorkspaceSnapshot } from '../core/snapshot';

/** openedPath は、開いた場所の絶対パス。何も開けていないときの失敗では null。message は利用者に見せる文。 */
export type LoadResult =
  | { kind: 'nothingOpened' }
  | { kind: 'loaded'; openedPath: string; snapshot: WorkspaceSnapshot }
  | { kind: 'failed'; openedPath: string | null; message: string };

/** openFailed は、開いている場所を保ったまま、別の場所を開けなかったこと。 */
export type SourceEvent = { kind: 'changed' } | { kind: 'openFailed'; message: string };

/** 移れない向きは null。 */
export type Travel = { onBack: (() => void) | null; onForward: (() => void) | null };

export type FileSource = {
  load: () => Promise<LoadResult>;
  /** 監視が始まってから解決し、止める関数を返す。 */
  watch: (listener: (event: SourceEvent) => void) => Promise<() => void>;
  /** 保存先を選ばせて、開いている場所を HTML に書き出す。失敗と、HTML に入らなかったものは、Native が知らせる。書き出せない環境では null。 */
  exportHtml: (() => Promise<void>) | null;
  /** 戻る・進むのメニューを、ポインターの位置に出す。ブラウザのメニューに任せる環境では null。 */
  showTravelMenu: ((travel: Travel) => Promise<void>) | null;
};
