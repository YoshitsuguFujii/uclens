import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { buildWorkspace } from '../core/workspace';
import { MESSAGES } from '../messages/messages';
import { Screen } from './App';
import { MessagesContext } from './MessagesContext';

const empty = buildWorkspace({ rootPath: '/docs', coverage: 'directory', files: [], unloaded: [] });

it.each([
  ['ほかの場所を開けなかった', { openError: '見つかりません', reloadError: null }],
  ['読み直せなかった', { openError: null, reloadError: '見つかりません' }],
])('読み込めた文書が無くても、%s理由を出す', (_, errors) => {
  const state = { phase: 'ready' as const, openedPath: '/docs', workspace: empty, ...errors };
  const screen = createElement(Screen, { state, host: 'app', onExport: null, onShowTravelMenu: null, onDismissOpenError: () => {} });
  const html = renderToStaticMarkup(createElement(MessagesContext, { value: MESSAGES.ja }, screen));

  expect(html).toContain('Markdown のファイルがありません');
  expect(html).toMatch(/role="alert".*見つかりません/);
});
