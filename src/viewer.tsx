import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import type { WorkspaceSnapshot } from './core/snapshot';
import './index.css';
import { MESSAGES, pickLanguage } from './messages/messages';
import { createMemorySource } from './platform/memorySource';

const container = document.getElementById('root');
const embedded = document.getElementById('uclens-snapshot');
if (!container || !embedded) throw new Error('viewer.html に #root か #uclens-snapshot がありません');

const snapshot = JSON.parse(embedded.textContent) as WorkspaceSnapshot;
const [onlyFile] = snapshot.coverage === 'file' ? snapshot.files : [];
const language = pickLanguage(navigator.languages);
document.title = `${onlyFile?.path ?? MESSAGES[language].useCases} - UC Lens`;

createRoot(container).render(
  <StrictMode>
    <App source={createMemorySource(snapshot)} host="exportedHtml" language={language} />
  </StrictMode>,
);
