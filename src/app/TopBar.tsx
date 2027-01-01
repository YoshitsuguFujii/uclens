import type { ReactNode } from 'react';
import type { PlainDocument, UseCase } from '../core/model';
import type { Messages } from '../messages/messages';
import { BackIcon, ExportIcon, FindIcon, ForwardIcon } from './icons';
import { useMessages } from './MessagesContext';
import { scopeName } from './scopeName';
import { keyLabelOf, withKeyLabel, type KeyEnvironment } from './shortcuts';

type TopBarProps = {
  document: UseCase | PlainDocument | undefined;
  keyEnvironment: KeyEnvironment;
  onBack: (() => void) | null;
  onForward: (() => void) | null;
  onFind: () => void;
  onExport: (() => void) | null;
  onQuickOpen: () => void;
  readingMenu: ReactNode;
};

export function TopBar({ document, keyEnvironment, onBack, onForward, onFind, onExport, onQuickOpen, readingMenu }: TopBarProps) {
  const messages = useMessages();
  const quickOpenKey = keyLabelOf('quickOpen', keyEnvironment);
  return (
    <header data-tauri-drag-region className="flex h-[38px] flex-none items-center gap-1 border-b border-line px-2.5 print:hidden">
      <TravelButton label={withKeyLabel(messages.back, 'back', keyEnvironment, messages)} onClick={onBack}>
        <BackIcon />
      </TravelButton>
      <TravelButton label={withKeyLabel(messages.forward, 'forward', keyEnvironment, messages)} onClick={onForward}>
        <ForwardIcon />
      </TravelButton>
      <nav aria-label={messages.currentLocation} className="pointer-events-none min-w-0 flex-1 truncate pl-2 text-muted">
        {document && breadcrumbs(document, messages).map((crumb, index) => <span key={index}>{crumb}<span className="mx-1.5 text-faint">›</span></span>)}
        <span className="text-ink">{document?.kind === 'useCase' ? `${document.id} ${document.title}` : document?.title}</span>
      </nav>
      {onExport && (
        <ActionButton label={messages.exportHtml + messages.inParentheses('⇧⌘E')} onClick={onExport}>
          <ExportIcon />
        </ActionButton>
      )}
      <ActionButton label={withKeyLabel(messages.findInDocument, 'find', keyEnvironment, messages)} onClick={onFind}>
        <FindIcon />
      </ActionButton>
      {readingMenu}
      <button
        type="button"
        className="flex h-6 flex-none items-center gap-3 rounded-md border border-line px-2.5 text-muted hover:bg-hover"
        onClick={onQuickOpen}
      >
        {messages.findUseCase} {quickOpenKey && <kbd className="font-sans text-faint">{quickOpenKey}</kbd>}
      </button>
    </header>
  );
}

function breadcrumbs(document: UseCase | PlainDocument, messages: Messages): string[] {
  if (document.kind === 'document') return [messages.supportingDocuments];
  const { scope, category, level } = document;
  // レベルは題名の下にも出るので、場所を示すカテゴリがあれば、そちらを優先する
  if (category.length > 0) return [scopeName(scope, messages), ...category.map(({ name }) => name)];
  return [scopeName(scope, messages), ...(level ? [messages.levels[level].name] : [])];
}

function TravelButton({ label, onClick, children }: { label: string; onClick: (() => void) | null; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={onClick === null}
      className="grid h-6 w-[26px] place-items-center rounded-md text-muted enabled:hover:bg-hover disabled:opacity-30"
      onClick={onClick ?? undefined}
    >
      {children}
    </button>
  );
}

function ActionButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className="grid h-6 w-8 flex-none place-items-center rounded-md border border-line text-muted hover:bg-hover"
      // 本文からフォーカスが外れると、キーで本文をスクロールできなくなる
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
