import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { vi } from 'vitest';
import { NO_FILTER } from '../core/filter';
import type { ScenarioView } from '../core/scenario';
import { buildWorkspace, type Workspace } from '../core/workspace';
import { MESSAGES, type Language } from '../messages/messages';
import { MessagesContext } from './MessagesContext';
import { ReaderContext } from './ReaderContext';
import { UseCasePage } from './UseCasePage';

type UseCaseOptions = { path?: string; isOpen?: boolean; isDiagramOpen?: boolean };

export function renderUseCase(
  text: string,
  view: ScenarioView,
  { path = 'UC-010.md', isOpen = true, isDiagramOpen = false }: UseCaseOptions = {},
): string {
  const workspace = buildWorkspace({ rootPath: '/work', coverage: 'directory', files: [{ path, text }], unloaded: [] });
  const [useCase] = workspace.useCases;
  if (!useCase) throw new Error('UC として読めていない');
  const disclosure = { isOpen: () => isOpen, toggle: () => {} };
  const page = createElement(UseCasePage, { useCase, view, onViewChange: () => {}, disclosure, diagramDisclosure: { isOpen: isDiagramOpen, toggle: () => {} }, pane: { shown: 'text', show: () => {}, hasHierarchy: false } });
  return renderInReader(workspace, page);
}

export function renderInReader(workspace: Workspace, content: ReactNode, language: Language = 'ja'): string {
  const reader = createElement(ReaderContext, { value: { workspace, navigate: () => {}, openDocument: () => {}, filter: NO_FILTER, setFilter: () => {} } }, content);
  return renderToStaticMarkup(createElement(MessagesContext, { value: MESSAGES[language] }, reader));
}

/** jsdom はレイアウトをしないので、範囲の位置はどれも 0 とする。 */
export function stubMissingInJsdom() {
  vi.stubGlobal('CSS', { escape: (text: string) => text });
  Range.prototype.getBoundingClientRect = () => new DOMRect();
  Element.prototype.scrollIntoView = () => {};
}
