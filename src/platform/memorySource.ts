import type { WorkspaceSnapshot } from '../core/snapshot';
import type { FileSource, SourceEvent } from './fileSource';

export type MemorySource = FileSource & { replace: (snapshot: WorkspaceSnapshot) => void };

export function createMemorySource(initial: WorkspaceSnapshot): MemorySource {
  let current = initial;
  const listeners = new Set<(event: SourceEvent) => void>();
  return {
    load: async () => ({ kind: 'loaded', openedPath: current.rootPath ?? '', snapshot: current }),
    watch: async (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    exportHtml: null,
    showTravelMenu: null,
    replace: (snapshot) => {
      current = snapshot;
      listeners.forEach((listener) => listener({ kind: 'changed' }));
    },
  };
}
