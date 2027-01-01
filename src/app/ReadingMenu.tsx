import { useEffect } from 'react';
import { useMessages } from './MessagesContext';
import { canResize, MEASURES, resized, type ReadingSettings, type Resize } from './readingSettings';
import { SegmentedControl } from './SegmentedControl';
import { withKeyLabel, type KeyEnvironment } from './shortcuts';

type SettingsProps = { settings: ReadingSettings; onChange: (settings: ReadingSettings) => void };

type ReadingMenuProps = SettingsProps & { keyEnvironment: KeyEnvironment; isOpen: boolean; onOpen: () => void; onClose: () => void };

export function ReadingMenu({ settings, onChange, keyEnvironment, isOpen, onOpen, onClose }: ReadingMenuProps) {
  const messages = useMessages();
  // 開いた直後のフォーカスはメニューの外にあるので、メニューではなく window で受ける
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  return (
    <div className="relative flex-none">
      <button
        type="button"
        title={messages.textSizeAndWidth}
        aria-label={messages.textSizeAndWidth}
        aria-expanded={isOpen}
        className="grid h-6 w-8 place-items-center rounded-md border border-line text-muted hover:bg-hover aria-expanded:bg-selected aria-expanded:text-ink"
        onClick={isOpen ? onClose : onOpen}
      >
        Aa
      </button>
      {isOpen && (
        <>
          <button type="button" aria-label={messages.close} tabIndex={-1} className="fixed inset-0 z-10" onClick={onClose} />
          <div className="absolute top-8 right-0 z-20 grid w-max grid-cols-[auto_auto] items-center gap-x-4 gap-y-2.5 rounded-lg border border-line bg-surface px-3.5 py-3 shadow-lg">
            <span className="text-muted">{messages.textSize}</span>
            <span className="flex items-center gap-1.5">
              <ResizeButton settings={settings} resize="smaller" label={withKeyLabel(messages.smallerText, 'smallerText', keyEnvironment, messages)} onChange={onChange}>
                −
              </ResizeButton>
              <span className="w-10 text-center tabular-nums">{settings.size}</span>
              <ResizeButton settings={settings} resize="larger" label={withKeyLabel(messages.largerText, 'largerText', keyEnvironment, messages)} onChange={onChange}>
                ＋
              </ResizeButton>
            </span>
            <span className="text-muted">{messages.textWidth}</span>
            <SegmentedControl
              label={messages.textWidth}
              options={MEASURES.map((measure) => ({ value: measure, label: messages.measures[measure] }))}
              selected={settings.measure}
              onSelect={(measure) => onChange({ ...settings, measure })}
            />
          </div>
        </>
      )}
    </div>
  );
}

type ResizeButtonProps = SettingsProps & { resize: Resize; label: string; children: string };

function ResizeButton({ settings, resize, label, onChange, children }: ResizeButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={!canResize(settings, resize)}
      className="grid size-6 place-items-center rounded-md border border-line text-muted enabled:hover:bg-hover disabled:opacity-30"
      onClick={() => onChange(resized(settings, resize))}
    >
      {children}
    </button>
  );
}
