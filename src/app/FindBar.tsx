import { useEffect, useState, type ReactNode } from 'react';
import { describeFound, findDirectionOf } from './findPosition';
import { CloseIcon, NextMatchIcon, PreviousMatchIcon } from './icons';
import { isHandledByInputMethod } from './inputMethod';
import type { FindInPage } from './useFindInPage';

/** isBehindPanel は、Esc で先に閉じるものが手前に開いているか。 */
export function FindBar({ find, isBehindPanel }: { find: FindInPage; isBehindPanel: boolean }) {
  const { query, currentIndex, count, field, search, move, close } = find;
  const [text, setText] = useState(query);

  // 本文を読んでいるときも閉じられるように、入力欄ではなく window で受ける
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || isBehindPanel || isHandledByInputMethod(event)) return;
      event.preventDefault();
      close();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  return (
    <search
      aria-label="この文書の中を探す"
      className="absolute top-2 right-4 z-5 flex items-center gap-0.5 rounded-lg border border-line bg-surface py-1 pr-1 pl-2.5 shadow-lg"
    >
      <input
        ref={field}
        value={text}
        aria-label="探す語"
        placeholder="この文書の中を探す"
        className="w-44 outline-none"
        onChange={({ target, nativeEvent }) => {
          setText(target.value);
          // 変換の途中の文字で探すと、読んでいる位置が動き、関係の無い枝が開く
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
        {describeFound(query, currentIndex, count)}
      </span>
      <FindButton label="前の一致（Shift+Enter）" isDisabled={count === 0} onClick={() => move('previous')}>
        <PreviousMatchIcon />
      </FindButton>
      <FindButton label="次の一致（Enter）" isDisabled={count === 0} onClick={() => move('next')}>
        <NextMatchIcon />
      </FindButton>
      <FindButton label="検索を閉じる（Esc）" onClick={close}>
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
