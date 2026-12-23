import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import type { WorkspaceSnapshot } from './core/snapshot';
import './index.css';
import { createMemorySource } from './platform/memorySource';

const container = document.getElementById('root');
const embedded = document.getElementById('uclens-snapshot');
if (!container || !embedded) throw new Error('viewer.html に #root か #uclens-snapshot がありません');

const snapshot = JSON.parse(embedded.textContent) as WorkspaceSnapshot;
const [onlyFile] = snapshot.coverage === 'file' ? snapshot.files : [];
document.title = `${onlyFile?.path ?? snapshot.rootPath} - UC Lens`;

createRoot(container).render(
  <StrictMode>
    <App source={createMemorySource(snapshot)} host="exportedHtml" />
  </StrictMode>,
);
