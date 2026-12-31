import { useEffect, useState } from 'react';
import { topOf, type UseCase } from '../core/model';
import { searchNamesFirst } from '../core/search';
import { isHandledByInputMethod } from './inputMethod';
import { DocumentTile } from './IconTile';
import { useMessages } from './MessagesContext';
import { quickOpenActionOf } from './quickOpenKeys';
import { useReader } from './ReaderContext';
import { scopeName } from './scopeName';

export function QuickOpen({ onClose }: { onClose: () => void }) {
  const messages = useMessages();
  const { workspace, navigate } = useReader();
  const [query, setQuery] = useState('');
  const [highlighted, setHighlighted] = useState(0);
  const found = searchNamesFirst(workspace.useCases, query);

  const open = (useCase: UseCase) => {
    onClose();
    navigate(topOf(useCase.path));
  };
  // 入力欄からフォーカスが外れても閉じられるように、入力欄ではなく window で受ける
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (isHandledByInputMethod(event)) return;
      const action = quickOpenActionOf(event.key, highlighted, found.length);
      if (!action) return;
      event.preventDefault();
      const chosen = action.kind === 'open' ? found[action.index] : undefined;
      if (action.kind === 'close') onClose();
      else if (action.kind === 'highlight') setHighlighted(action.index);
      else if (chosen) open(chosen);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  return (
    <div
      className="fixed inset-0 z-10 bg-black/20 pt-[14vh] print:hidden"
      onMouseDown={(event) => {
        // 既定の動作に任せると、閉じたあとに本文へ移したフォーカスが外れる
        event.preventDefault();
        onClose();
      }}
    >
      <div
        role="dialog"
        aria-label={messages.findUseCase}
        className="mx-auto w-[560px] max-w-[92vw] overflow-hidden rounded-xl border border-line bg-surface shadow-2xl"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <input
          autoFocus
          value={query}
          placeholder={messages.findUseCaseHint}
          className="w-full border-b border-line px-3.5 py-3 text-[15px] outline-none"
          onChange={(event) => {
            setQuery(event.target.value);
            setHighlighted(0);
          }}
        />
        <ul className="max-h-80 overflow-auto p-1.5">
          {found.map((useCase, index) => (
            <li key={useCase.path}>
              <button
                type="button"
                tabIndex={-1}
                ref={(button) => {
                  if (index === highlighted) button?.scrollIntoView({ block: 'nearest' });
                }}
                className={`flex w-full items-center gap-2 rounded-md px-2 py-1 ${index === highlighted ? 'bg-selected' : 'hover:bg-hover'}`}
                onClick={() => open(useCase)}
              >
                <DocumentTile document={useCase} />
                <span className="flex-none text-muted tabular-nums">{useCase.id}</span>
                <span className="min-w-0 truncate">{useCase.title}</span>
                <span className="ml-auto flex-none pl-3 text-xs text-faint">{scopeName(useCase.scope, messages)}</span>
              </button>
            </li>
          ))}
          {found.length === 0 && <li className="px-2 py-1 text-muted">{messages.noUseCaseFound}</li>}
        </ul>
      </div>
    </div>
  );
}
