import { createWorkspaceBuilder } from '../core/workspace';
import type { FileSource } from '../platform/fileSource';
import { oneAtATime } from './oneAtATime';
import type { WorkspaceAction } from './workspaceState';

/** 読み込みと、変化のたびの読み直しの結果を dispatch に渡す。戻り値を呼ぶと、監視を止め、以後は何も渡さない。 */
export function followSource(source: FileSource, dispatch: (action: WorkspaceAction) => void): () => void {
  let isActive = true;
  let stop = () => {};
  const rebuildWorkspace = createWorkspaceBuilder();

  const dispatchIfActive = (action: WorkspaceAction) => {
    if (isActive) dispatch(action);
  };
  const reload = oneAtATime(async () => dispatchIfActive(await load(source, rebuildWorkspace).catch(failure)));
  const start = async () => {
    const stopWatching = await source.watch((event) => (event.kind === 'changed' ? void reload() : dispatchIfActive(event)));
    if (!isActive) return stopWatching();
    stop = stopWatching;
    await reload();
  };
  start().catch((error: unknown) => dispatchIfActive(failure(error)));

  return () => {
    isActive = false;
    stop();
  };
}

async function load(source: FileSource, rebuildWorkspace: ReturnType<typeof createWorkspaceBuilder>): Promise<WorkspaceAction> {
  const result = await source.load();
  if (result.kind !== 'loaded') return result;
  return { kind: 'loaded', openedPath: result.openedPath, workspace: rebuildWorkspace(result.snapshot) };
}

function failure(error: unknown): WorkspaceAction {
  return { kind: 'failed', openedPath: null, message: error instanceof Error ? error.message : String(error) };
}
