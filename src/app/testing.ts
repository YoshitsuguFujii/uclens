import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { vi } from 'vitest';
import type { ScenarioView } from '../core/scenario';
import { buildWorkspace, type Workspace } from '../core/workspace';
import { ReaderContext } from './ReaderContext';
import { UseCasePage } from './UseCasePage';

type UseCaseOptions = { path?: string; isOpen?: boolean; isDiagramOpen?: boolean; keepsClosedBranchesInDom?: boolean };

export function renderUseCase(
  text: string,
  view: ScenarioView,
  { path = 'UC-010.md', isOpen = true, isDiagramOpen = false, keepsClosedBranchesInDom = false }: UseCaseOptions = {},
): string {
  const workspace = buildWorkspace({ rootPath: '/work', coverage: 'directory', files: [{ path, text }], unloaded: [] });
  const [useCase] = workspace.useCases;
  if (!useCase) throw new Error('UC として読めていない');
  const disclosure = { isOpen: () => isOpen, toggle: () => {}, keepsClosedBranchesInDom };
  const page = createElement(UseCasePage, { useCase, view, onViewChange: () => {}, disclosure, diagramDisclosure: { isOpen: isDiagramOpen, toggle: () => {} } });
  return renderInReader(workspace, page);
}

export function renderInReader(workspace: Workspace, content: ReactNode): string {
  return renderToStaticMarkup(createElement(ReaderContext, { value: { workspace, navigate: () => {} } }, content));
}

/** jsdom に無いもののうち、画面が使うものを補う。レイアウトをしないので、範囲の位置はどれも 0 とする。 */
export function stubMissingInJsdom() {
  vi.stubGlobal('CSS', { escape: (text: string) => text });
  Range.prototype.getBoundingClientRect = () => new DOMRect();
  Element.prototype.scrollIntoView = () => {};
}
