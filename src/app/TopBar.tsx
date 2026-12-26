import type { ReactNode } from 'react';
import type { PlainDocument, UseCase } from '../core/model';
import { BackIcon, ExportIcon, FindIcon, ForwardIcon, GraphIcon } from './icons';
import { LEVELS } from './level';
import { keyLabelOf, withKeyLabel, type KeyEnvironment } from './shortcuts';

type TopBarProps = {
  document: UseCase | PlainDocument | undefined;
  keyEnvironment: KeyEnvironment;
  onBack: (() => void) | null;
  onForward: (() => void) | null;
  onFind: () => void;
  isGraphOpen: boolean;
  onToggleGraph: () => void;
  onExport: (() => void) | null;
  onQuickOpen: () => void;
  readingMenu: ReactNode;
};

export function TopBar({
  document,
  keyEnvironment,
  onBack,
  onForward,
  onFind,
  isGraphOpen,
  onToggleGraph,
  onExport,
  onQuickOpen,
  readingMenu,
}: TopBarProps) {
  const quickOpenKey = keyLabelOf('quickOpen', keyEnvironment);
  return (
    <header data-tauri-drag-region className="flex h-[38px] flex-none items-center gap-1 border-b border-line px-2.5 print:hidden">
      <TravelButton label={withKeyLabel('戻る', 'back', keyEnvironment)} onClick={onBack}>
        <BackIcon />
      </TravelButton>
      <TravelButton label={withKeyLabel('進む', 'forward', keyEnvironment)} onClick={onForward}>
        <ForwardIcon />
      </TravelButton>
      <nav aria-label="現在の場所" className="pointer-events-none min-w-0 flex-1 truncate pl-2 text-muted">
        {document && breadcrumbs(document).map((crumb, index) => <span key={index}>{crumb}<span className="mx-1.5 text-faint">›</span></span>)}
        <span className="text-ink">{document?.kind === 'useCase' ? `${document.id} ${document.title}` : document?.title}</span>
      </nav>
      <ActionButton label="文書のつながりを見渡す" isPressed={isGraphOpen} onClick={onToggleGraph}>
        <GraphIcon />
      </ActionButton>
      {onExport && (
        <ActionButton label="HTML として書き出す…（⇧⌘E）" onClick={onExport}>
          <ExportIcon />
        </ActionButton>
      )}
      <ActionButton label={withKeyLabel('この文書の中を探す', 'find', keyEnvironment)} onClick={onFind}>
        <FindIcon />
      </ActionButton>
      {readingMenu}
      <button
        type="button"
        className="flex h-6 flex-none items-center gap-3 rounded-md border border-line px-2.5 text-muted hover:bg-hover"
        onClick={onQuickOpen}
      >
        ユースケースを探す {quickOpenKey && <kbd className="font-sans text-faint">{quickOpenKey}</kbd>}
      </button>
    </header>
  );
}

function breadcrumbs(document: UseCase | PlainDocument): string[] {
  if (document.kind === 'document') return ['補助資料'];
  const { scope, category, level } = document;
  // レベルは題名の下にも出るので、場所を示すカテゴリがあれば、そちらを優先する
  if (category.length > 0) return [scope.name, ...category.map(({ name }) => name)];
  return [scope.name, ...(level ? [LEVELS[level].label] : [])];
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

type ActionButtonProps = { label: string; isPressed?: boolean; onClick: () => void; children: ReactNode };

function ActionButton({ label, isPressed, onClick, children }: ActionButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={isPressed}
      className="grid h-6 w-8 flex-none place-items-center rounded-md border border-line text-muted hover:bg-hover aria-pressed:bg-selected aria-pressed:text-ink"
      // 本文からフォーカスが外れると、キーで本文をスクロールできなくなる
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
