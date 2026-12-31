import { invoke, isTauri } from '@tauri-apps/api/core';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './index.css';
import { MESSAGES, pickLanguage, type Language } from './messages/messages';
import type { FileSource } from './platform/fileSource';
import { createTauriSource } from './platform/tauriSource';

/** アプリでは、メニューやダイアログと違う言語にならないように、Native が選んだ言語に合わせる。 */
async function selectLanguage(): Promise<Language> {
  return pickLanguage(isTauri() ? [await invoke<string>('display_language')] : navigator.languages);
}

async function selectSource(language: Language): Promise<FileSource> {
  // 配布するアプリに架空のデータを含めないように、開発時だけ読み込む
  if (import.meta.env.DEV && !isTauri()) return (await import('./platform/fixtureSource')).fixtureSource;
  return createTauriSource(MESSAGES[language]);
}

const container = document.getElementById('root');
if (!container) throw new Error('index.html に #root がありません');

const language = await selectLanguage();

createRoot(container).render(
  <StrictMode>
    <App source={await selectSource(language)} host="app" language={language} />
  </StrictMode>,
);
