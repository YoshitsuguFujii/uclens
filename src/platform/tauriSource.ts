import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type { FileSource, LoadResult, SourceEvent } from './fileSource';

export const tauriSource: FileSource = {
  load: () => invoke<LoadResult>('load_workspace'),
  watch: (listener) => listen<SourceEvent>('source-event', ({ payload }) => listener(payload)),
  exportHtml: () => invoke<void>('export_html'),
};
