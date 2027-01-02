import { expect, it } from 'vitest';
import type { FileSource, LoadResult, SourceEvent } from '../platform/fileSource';
import { followSource } from './followSource';
import type { WorkspaceAction } from './workspaceState';

const loadedAt = (openedPath: string): LoadResult => ({
  kind: 'loaded',
  openedPath,
  snapshot: { rootPath: openedPath, coverage: 'directory', files: [{ path: 'UC-010.md', text: '# UC-010: 荷上げ\n\n- レベル: 要約' }], unloaded: [] },
});

/** 読み込みの結果を、呼ばれた順に results から返す。最後まで返したら、最後の結果を返し続ける。 */
function follow(results: (LoadResult | Error)[]) {
  const actions: WorkspaceAction[] = [];
  const listeners = new Set<(event: SourceEvent) => void>();
  const source: FileSource = {
    load: async () => {
      const result = results.length > 1 ? results.shift() : results[0];
      if (!result || result instanceof Error) throw result;
      return result;
    },
    watch: async (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    exportHtml: null,
    showTravelMenu: null,
  };
  const stop = followSource(source, (action) => actions.push(action));
  return { actions, listeners, stop, emit: (event: SourceEvent) => listeners.forEach((listener) => listener(event)) };
}
const settle = () => new Promise((resolve) => setTimeout(resolve));

it('最初に読み込み、変化の知らせのたびに読み直す', async () => {
  const { actions, emit } = follow([loadedAt('/docs'), loadedAt('/other')]);
  await settle();
  expect(actions).toMatchObject([{ kind: 'loaded', openedPath: '/docs', workspace: { useCases: [{ id: 'UC-010' }] } }]);

  emit({ kind: 'changed' });
  await settle();
  expect(actions.slice(1)).toMatchObject([{ kind: 'loaded', openedPath: '/other' }]);
});

it('読み直しても、中身の変わっていない文書は解析し直さない', async () => {
  const { actions, emit } = follow([loadedAt('/docs'), loadedAt('/docs')]);
  await settle();
  emit({ kind: 'changed' });
  await settle();

  const [first, second] = actions.map((action) => (action.kind === 'loaded' ? action.workspace.useCases[0]?.sections : undefined));
  expect(first).toBeDefined();
  expect(second).toBe(first);
});

it('ほかの場所を開けなかった知らせは、読み直さずに渡す', async () => {
  const { actions, emit } = follow([loadedAt('/docs')]);
  await settle();

  emit({ kind: 'openFailed', message: '見つかりません' });
  await settle();
  expect(actions.slice(1)).toEqual([{ kind: 'openFailed', message: '見つかりません' }]);
});

it.each([
  ['何も開いていない', { kind: 'nothingOpened' }, { kind: 'nothingOpened' }],
  ['読み込めなかった', { kind: 'failed', openedPath: '/docs', message: '見つかりません' }, { kind: 'failed', openedPath: '/docs', message: '見つかりません' }],
  ['アプリの側で失敗した', new Error('応答が無い'), { kind: 'failed', openedPath: null, message: '応答が無い' }],
] as const)('%sことを、そのまま渡す', async (_, result, action) => {
  const { actions } = follow([result]);
  await settle();

  expect(actions).toEqual([action]);
});

it('止めたあとは、読み込みの途中でも結果を渡さず、監視も残さない', async () => {
  const beforeWatching = follow([loadedAt('/docs')]);
  beforeWatching.stop();
  await settle();
  expect(beforeWatching.actions).toEqual([]);
  expect(beforeWatching.listeners.size).toBe(0);

  const whileLoading = follow([loadedAt('/docs')]);
  await settle();
  whileLoading.emit({ kind: 'changed' });
  whileLoading.stop();
  await settle();
  expect(whileLoading.actions).toHaveLength(1);
  expect(whileLoading.listeners.size).toBe(0);
});
