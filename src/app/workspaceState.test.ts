import { describe, expect, it } from 'vitest';
import { buildWorkspace } from '../core/workspace';
import { nextWorkspaceState, type WorkspaceAction, type WorkspaceState } from './workspaceState';

const workspaceAt = (rootPath: string) => buildWorkspace({ rootPath, coverage: 'directory', files: [], unloaded: [] });
const docs = workspaceAt('/docs');
const loaded = (openedPath: string, workspace = docs): WorkspaceAction => ({ kind: 'loaded', openedPath, workspace });
const stateAfter = (...actions: WorkspaceAction[]) => actions.reduce<WorkspaceState>(nextWorkspaceState, { phase: 'loading' });

describe('読み込みの失敗', () => {
  it('同じ場所の読み直しに失敗したら、前の内容を残して理由を示し、次に読めたら理由を消す', () => {
    const failed = stateAfter(loaded('/docs'), { kind: 'failed', openedPath: '/docs', message: '見つかりません' });

    expect(failed).toEqual({ phase: 'ready', openedPath: '/docs', workspace: docs, reloadError: '見つかりません', openError: null });
    expect(nextWorkspaceState(failed, loaded('/docs'))).toMatchObject({ phase: 'ready', reloadError: null });
  });

  it.each([
    ['開き直した別の場所', '/other'],
    ['どの場所か分からないもの', null],
  ])('%sを読めなければ、前の場所の内容を残さない', (_, openedPath) => {
    expect(stateAfter(loaded('/docs'), { kind: 'failed', openedPath, message: '見つかりません' })).toEqual({ phase: 'failed', message: '見つかりません' });
  });
});

describe('ほかの場所を開けなかったとき', () => {
  const failed = stateAfter(loaded('/docs'), { kind: 'openFailed', message: 'Markdown のファイルではありません' });

  it('いまの内容を残し、読み直しの失敗とは別に理由を示す', () => {
    expect(failed).toEqual({ phase: 'ready', openedPath: '/docs', workspace: docs, reloadError: null, openError: 'Markdown のファイルではありません' });
  });

  it('理由は、いまの場所を読み直しても残り、閉じるか別の場所を開くと消える', () => {
    expect(nextWorkspaceState(failed, loaded('/docs'))).toMatchObject({ openError: 'Markdown のファイルではありません' });
    expect(nextWorkspaceState(failed, { kind: 'openErrorDismissed' })).toMatchObject({ openedPath: '/docs', openError: null });
    expect(nextWorkspaceState(failed, loaded('/other'))).toMatchObject({ openedPath: '/other', openError: null });
  });

  it('見せている内容が無ければ、理由だけを示す', () => {
    expect(stateAfter({ kind: 'openFailed', message: '見つかりません' })).toEqual({ phase: 'failed', message: '見つかりません' });
  });
});
