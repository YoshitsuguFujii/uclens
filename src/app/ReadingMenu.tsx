import { useEffect } from 'react';
import { canResize, MEASURES, resized, type Measure, type ReadingSettings, type Resize } from './readingSettings';
import { SegmentedControl } from './SegmentedControl';
import { withKeyLabel, type KeyEnvironment } from './shortcuts';

const MEASURE_LABELS: Record<Measure, string> = { narrow: '狭い', standard: '標準', wide: '広い' };

type SettingsProps = { settings: ReadingSettings; onChange: (settings: ReadingSettings) => void };

type ReadingMenuProps = SettingsProps & { keyEnvironment: KeyEnvironment; isOpen: boolean; onOpen: () => void; onClose: () => void };

export function ReadingMenu({ settings, onChange, keyEnvironment, isOpen, onOpen, onClose }: ReadingMenuProps) {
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
        title="文字の大きさと本文の幅"
        aria-label="文字の大きさと本文の幅"
        aria-expanded={isOpen}
        className="grid h-6 w-8 place-items-center rounded-md border border-line text-muted hover:bg-hover aria-expanded:bg-selected aria-expanded:text-ink"
        onClick={isOpen ? onClose : onOpen}
      >
        Aa
      </button>
      {isOpen && (
        <>
          <button type="button" aria-label="閉じる" tabIndex={-1} className="fixed inset-0 z-10" onClick={onClose} />
          <div className="absolute top-8 right-0 z-20 grid w-max grid-cols-[auto_auto] items-center gap-x-4 gap-y-2.5 rounded-lg border border-line bg-surface px-3.5 py-3 shadow-lg">
            <span className="text-muted">文字</span>
            <span className="flex items-center gap-1.5">
              <ResizeButton settings={settings} resize="smaller" label={withKeyLabel('文字を小さくする', 'smallerText', keyEnvironment)} onChange={onChange}>
                −
              </ResizeButton>
              <span className="w-10 text-center tabular-nums">{settings.size}</span>
              <ResizeButton settings={settings} resize="larger" label={withKeyLabel('文字を大きくする', 'largerText', keyEnvironment)} onChange={onChange}>
                ＋
              </ResizeButton>
            </span>
            <span className="text-muted">本文の幅</span>
            <SegmentedControl
              label="本文の幅"
              options={MEASURES.map((measure) => ({ value: measure, label: MEASURE_LABELS[measure] }))}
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
