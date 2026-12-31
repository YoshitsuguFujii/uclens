import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { Menu } from '@tauri-apps/api/menu';
import type { Messages } from '../messages/messages';
import type { FileSource, LoadResult, SourceEvent } from './fileSource';

export const createTauriSource = ({ back, forward }: Pick<Messages, 'back' | 'forward'>): FileSource => ({
  load: () => invoke<LoadResult>('load_workspace'),
  watch: (listener) => listen<SourceEvent>('source-event', ({ payload }) => listener(payload)),
  exportHtml: () => invoke<void>('export_html'),
  showTravelMenu: async ({ onBack, onForward }) => {
    const item = (text: string, accelerator: string, onSelect: (() => void) | null) => ({ text, accelerator, enabled: onSelect !== null, action: () => onSelect?.() });
    const menu = await Menu.new({ items: [item(back, 'Cmd+[', onBack), item(forward, 'Cmd+]', onForward)] });
    await menu.popup();
  },
});
