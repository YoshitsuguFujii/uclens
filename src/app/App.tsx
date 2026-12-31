import { useLayoutEffect, type ReactNode } from 'react';
import { entryDocument, unreadablePaths, type Workspace } from '../core/workspace';
import { MESSAGES, type Language } from '../messages/messages';
import type { FileSource, Travel } from '../platform/fileSource';
import type { Host } from './host';
import { MessagesContext, useMessages } from './MessagesContext';
import { Reader } from './Reader';
import { useWorkspace } from './useWorkspace';
import type { WorkspaceState } from './workspaceState';

export function App({ source, host, language }: { source: FileSource; host: Host; language: Language }) {
  const { state, dismissOpenError } = useWorkspace(source);
  useLayoutEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  return (
    <MessagesContext value={MESSAGES[language]}>
      <Screen state={state} host={host} onExport={source.exportHtml} onShowTravelMenu={source.showTravelMenu} onDismissOpenError={dismissOpenError} />
    </MessagesContext>
  );
}

type ScreenProps = { state: WorkspaceState; host: Host; onExport: (() => void) | null; onShowTravelMenu: ((travel: Travel) => void) | null; onDismissOpenError: () => void };

export function Screen({ state, host, onExport, onShowTravelMenu, onDismissOpenError }: ScreenProps) {
  const messages = useMessages();
  switch (state.phase) {
    case 'loading':
      return null;
    case 'nothingOpened':
      return (
        <Notice title={messages.nothingOpened.title}>
          {messages.nothingOpened.beforeCommand}
          <code className="rounded bg-side px-1.5 py-0.5">{messages.nothingOpened.command}</code>
          {messages.nothingOpened.afterCommand}
        </Notice>
      );
    case 'failed':
      return <Notice title={messages.loadFailed}>{state.message}</Notice>;
    case 'ready': {
      const { openedPath, workspace, reloadError, openError } = state;
      const entryPath = entryDocument(workspace)?.path;
      const alerts = (
        <>
          {openError && <Alert onDismiss={onDismissOpenError}>{messages.openFailed(openError)}</Alert>}
          {reloadError && <Alert>{messages.reloadFailed(reloadError)}</Alert>}
        </>
      );
      if (entryPath === undefined) {
        return (
          <div className="flex h-full flex-col">
            {/* macOS の閉じる・しまうボタンは、この帯の左に重なる */}
            <div data-tauri-drag-region className="h-[38px] flex-none" />
            {alerts}
            <NothingToRead workspace={workspace} />
          </div>
        );
      }
      return (
        <Reader key={openedPath} workspace={workspace} entryPath={entryPath} host={host} onExport={onExport} onShowTravelMenu={onShowTravelMenu}>
          {alerts}
        </Reader>
      );
    }
  }
}

function NothingToRead({ workspace }: { workspace: Workspace }) {
  const messages = useMessages();
  const unreadable = unreadablePaths(workspace);
  if (unreadable.length === 0) return <Notice title={messages.noMarkdown}>{workspace.rootPath}</Notice>;
  return <Notice title={messages.noReadableMarkdown}>{messages.unreadablePaths(messages.list(unreadable))}</Notice>;
}

function Alert({ onDismiss, children }: { onDismiss?: () => void; children: ReactNode }) {
  const messages = useMessages();
  return (
    <div role="alert" className="flex items-baseline gap-3 border-b border-line px-4 py-1.5 text-bad">
      <p className="min-w-0 flex-1 [overflow-wrap:anywhere]">{children}</p>
      {onDismiss && (
        <button type="button" className="flex-none rounded-md px-1.5 text-muted hover:bg-hover" onClick={onDismiss}>
          {messages.close}
        </button>
      )}
    </div>
  );
}

function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div data-tauri-drag-region className="grid h-full place-content-center gap-2 text-center">
      <h1 className="text-[15px] font-semibold">{title}</h1>
      <p className="text-muted">{children}</p>
    </div>
  );
}
