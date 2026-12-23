import { createContext, use } from 'react';
import type { Destination } from '../core/model';
import type { Workspace } from '../core/workspace';
import type { Host } from './host';

export type ReaderContextValue = {
  workspace: Workspace;
  host: Host;
  navigate: (destination: Destination) => void;
};

export const ReaderContext = createContext<ReaderContextValue | null>(null);

export function useReader(): ReaderContextValue {
  const value = use(ReaderContext);
  if (!value) throw new Error('ReaderContext の外で使っています');
  return value;
}
