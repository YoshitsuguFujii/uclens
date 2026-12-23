import type { ReactNode } from 'react';
import type { PlainDocument, UseCase } from '../core/model';
import { BackIcon, FindIcon, ForwardIcon } from './icons';
import { LEVELS } from './level';

type TopBarProps = {
  document: UseCase | PlainDocument | undefined;
  onBack: (() => void) | null;
  onForward: (() => void) | null;
  onFind: () => void;
  onQuickOpen: () => void;
  readingMenu: ReactNode;
};

export function TopBar({ document, onBack, onForward, onFind, onQuickOpen, readingMenu }: TopBarProps) {
  return (
    <header data-tauri-drag-region className="flex h-[38px] flex-none items-center gap-1 border-b border-line px-2.5">
      <TravelButton label="戻る（⌘[）" onClick={onBack}>
        <BackIcon />
      </TravelButton>
      <TravelButton label="進む（⌘]）" onClick={onForward}>
        <ForwardIcon />
      </TravelButton>
      <nav aria-label="現在の場所" className="pointer-events-none min-w-0 flex-1 truncate pl-2 text-muted">
        {document && breadcrumbs(document).map((crumb) => <span key={crumb}>{crumb}<span className="mx-1.5 text-faint">›</span></span>)}
        <span className="text-ink">{document?.kind === 'useCase' ? `${document.id} ${document.title}` : document?.title}</span>
      </nav>
      <button
        type="button"
        title="この文書の中を探す（⌘F）"
        aria-label="この文書の中を探す（⌘F）"
        className="grid h-6 w-8 flex-none place-items-center rounded-md border border-line text-muted hover:bg-hover"
        onClick={onFind}
      >
        <FindIcon />
      </button>
      {readingMenu}
      <button
        type="button"
        className="flex h-6 flex-none items-center gap-3 rounded-md border border-line px-2.5 text-muted hover:bg-hover"
        onClick={onQuickOpen}
      >
        ユースケースを探す <kbd className="font-sans text-faint">⌘P</kbd>
      </button>
    </header>
  );
}

function breadcrumbs(document: UseCase | PlainDocument): string[] {
  if (document.kind === 'document') return ['補助資料'];
  return [document.scope.name, ...(document.level ? [LEVELS[document.level].label] : [])];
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
