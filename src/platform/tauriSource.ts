import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { Menu } from '@tauri-apps/api/menu';
import type { FileSource, LoadResult, SourceEvent } from './fileSource';

export const tauriSource: FileSource = {
  load: () => invoke<LoadResult>('load_workspace'),
  watch: (listener) => listen<SourceEvent>('source-event', ({ payload }) => listener(payload)),
  exportHtml: () => invoke<void>('export_html'),
  showTravelMenu: async ({ onBack, onForward }) => {
    const item = (text: string, accelerator: string, onSelect: (() => void) | null) => ({ text, accelerator, enabled: onSelect !== null, action: () => onSelect?.() });
    const menu = await Menu.new({ items: [item('戻る', 'Cmd+[', onBack), item('進む', 'Cmd+]', onForward)] });
    await menu.popup();
  },
};
