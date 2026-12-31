import { useState, type ReactNode } from 'react';
import { describeFound, findDirectionOf } from './findPosition';
import { CloseIcon, NextMatchIcon, PreviousMatchIcon } from './icons';
import { isHandledByInputMethod } from './inputMethod';
import { useMessages } from './MessagesContext';
import { useCloseOnEscape } from './useCloseOnEscape';
import type { FindInPage } from './useFindInPage';

export function FindBar({ find, isBehindPanel }: { find: FindInPage; isBehindPanel: boolean }) {
  const messages = useMessages();
  const { query, position, count, field, search, move, close } = find;
  const [text, setText] = useState(query);

  useCloseOnEscape(isBehindPanel, close);

  return (
    <search
      aria-label={messages.findInDocument}
      className="absolute top-2 right-4 z-5 flex items-center gap-0.5 rounded-lg border border-line bg-surface py-1 pr-1 pl-2.5 shadow-lg print:hidden"
    >
      <input
        ref={field}
        value={text}
        aria-label={messages.findQuery}
        placeholder={messages.findInDocument}
        className="w-44 outline-none"
        onChange={({ target, nativeEvent }) => {
          setText(target.value);
          // 変換の途中の文字で探すと、読んでいる位置が、関係の無い一致へ動く
          if (!(nativeEvent instanceof InputEvent && nativeEvent.isComposing)) search(target.value);
        }}
        onCompositionEnd={({ currentTarget }) => search(currentTarget.value)}
        onKeyDown={(event) => {
          if (isHandledByInputMethod(event.nativeEvent)) return;
          const direction = findDirectionOf(event);
          if (!direction) return;
          event.preventDefault();
          move(direction);
        }}
      />
      <span role="status" className="min-w-[7em] px-1.5 text-right text-xs text-muted tabular-nums">
        {describeFound(query, position, count, messages)}
      </span>
      <FindButton label={messages.previousMatch + messages.inParentheses('Shift+Enter')} isDisabled={count === 0} onClick={() => move('previous')}>
        <PreviousMatchIcon />
      </FindButton>
      <FindButton label={messages.nextMatch + messages.inParentheses('Enter')} isDisabled={count === 0} onClick={() => move('next')}>
        <NextMatchIcon />
      </FindButton>
      <FindButton label={messages.closeFind + messages.inParentheses('Esc')} onClick={close}>
        <CloseIcon />
      </FindButton>
    </search>
  );
}

type FindButtonProps = { label: string; isDisabled?: boolean; onClick: () => void; children: ReactNode };

function FindButton({ label, isDisabled = false, onClick, children }: FindButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={isDisabled}
      className="grid size-6 place-items-center rounded-md text-muted enabled:hover:bg-hover disabled:opacity-30"
      // 入力欄からフォーカスが移ると、続けて打つ Enter がボタンに届く
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
