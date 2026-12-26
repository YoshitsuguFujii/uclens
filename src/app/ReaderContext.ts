import { createContext, use } from 'react';
import type { DocumentFilter } from '../core/filter';
import type { Destination } from '../core/model';
import type { Workspace } from '../core/workspace';

export type ReaderContextValue = {
  workspace: Workspace;
  navigate: (destination: Destination) => void;
  /** 読んでいる文書を選んだときは、読んでいた位置を変えずに、その文書を見せる。 */
  openDocument: (path: string) => void;
  /** サイドバーの一覧に効く。開いている文書は変えない。 */
  filter: DocumentFilter;
  setFilter: (filter: DocumentFilter) => void;
};

export const ReaderContext = createContext<ReaderContextValue | null>(null);

export function useReader(): ReaderContextValue {
  const value = use(ReaderContext);
  if (!value) throw new Error('ReaderContext の外で使っています');
  return value;
}
