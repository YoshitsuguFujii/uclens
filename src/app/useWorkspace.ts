import { useEffect, useReducer } from 'react';
import type { FileSource } from '../platform/fileSource';
import { followSource } from './followSource';
import { nextWorkspaceState, type WorkspaceState } from './workspaceState';

export function useWorkspace(source: FileSource): { state: WorkspaceState; dismissOpenError: () => void } {
  const [state, dispatch] = useReducer(nextWorkspaceState, { phase: 'loading' });
  useEffect(() => followSource(source, dispatch), [source]);
  return { state, dismissOpenError: () => dispatch({ kind: 'openErrorDismissed' }) };
}
