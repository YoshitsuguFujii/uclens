import { isTauri } from '@tauri-apps/api/core';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './index.css';
import type { FileSource } from './platform/fileSource';
import { tauriSource } from './platform/tauriSource';

async function selectSource(): Promise<FileSource> {
  // 配布するアプリに架空のデータを含めないように、開発時だけ読み込む
  if (import.meta.env.DEV && !isTauri()) return (await import('./platform/fixtureSource')).fixtureSource;
  return tauriSource;
}

const container = document.getElementById('root');
if (!container) throw new Error('index.html に #root がありません');

createRoot(container).render(
  <StrictMode>
    <App source={await selectSource()} host="app" />
  </StrictMode>,
);
