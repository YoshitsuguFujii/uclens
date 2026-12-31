import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { buildWorkspace } from '../core/workspace';
import { Screen } from './App';

const empty = buildWorkspace({ rootPath: '/docs', coverage: 'directory', files: [], unloaded: [] });

it.each([
  ['ほかの場所を開けなかった', { openError: '見つかりません', reloadError: null }],
  ['読み直せなかった', { openError: null, reloadError: '見つかりません' }],
])('読み込めた文書が無くても、%s理由を出す', (_, errors) => {
  const state = { phase: 'ready' as const, openedPath: '/docs', workspace: empty, ...errors };
  const html = renderToStaticMarkup(createElement(Screen, { state, host: 'app', onExport: null, onShowTravelMenu: null, onDismissOpenError: () => {} }));

  expect(html).toContain('Markdown のファイルがありません');
  expect(html).toMatch(/role="alert".*見つかりません/);
});
