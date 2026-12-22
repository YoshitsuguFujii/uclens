import type { Workspace } from '../core/workspace';

export type WorkspaceState =
  | { phase: 'loading' }
  | { phase: 'nothingOpened' }
  | { phase: 'failed'; message: string }
  /** openError は、ほかの場所を開けなかった理由。 */
  | { phase: 'ready'; openedPath: string; workspace: Workspace; reloadError: string | null; openError: string | null };

export type WorkspaceAction =
  | { kind: 'nothingOpened' }
  | { kind: 'loaded'; openedPath: string; workspace: Workspace }
  | { kind: 'failed'; openedPath: string | null; message: string }
  | { kind: 'openFailed'; message: string }
  | { kind: 'openErrorDismissed' };

export function nextWorkspaceState(state: WorkspaceState, action: WorkspaceAction): WorkspaceState {
  switch (action.kind) {
    case 'nothingOpened':
      return { phase: 'nothingOpened' };
    case 'loaded': {
      const { openedPath, workspace } = action;
      const openError = isShowing(state, openedPath) ? state.openError : null;
      return { phase: 'ready', openedPath, workspace, reloadError: null, openError };
    }
    case 'failed':
      return isShowing(state, action.openedPath) ? { ...state, reloadError: action.message } : { phase: 'failed', message: action.message };
    case 'openFailed':
      return state.phase === 'ready' ? { ...state, openError: action.message } : { phase: 'failed', message: action.message };
    case 'openErrorDismissed':
      return state.phase === 'ready' ? { ...state, openError: null } : state;
  }
}

function isShowing(state: WorkspaceState, openedPath: string | null): state is Extract<WorkspaceState, { phase: 'ready' }> {
  return state.phase === 'ready' && state.openedPath === openedPath;
}
