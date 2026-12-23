import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ScenarioView } from '../core/scenario';
import { buildWorkspace } from '../core/workspace';
import { ReaderContext } from './ReaderContext';
import { UseCasePage } from './UseCasePage';

type Disclosed = { isOpen?: boolean; isDiagramOpen?: boolean; keepsClosedBranchesInDom?: boolean };

export function renderUseCase(
  text: string,
  view: ScenarioView,
  { isOpen = true, isDiagramOpen = false, keepsClosedBranchesInDom = false }: Disclosed = {},
): string {
  const workspace = buildWorkspace({ rootPath: '/work', coverage: 'directory', files: [{ path: 'UC-010.md', text }], unloaded: [] });
  const [useCase] = workspace.useCases;
  if (!useCase) throw new Error('UC として読めていない');
  const disclosure = { isOpen: () => isOpen, toggle: () => {}, keepsClosedBranchesInDom };
  const page = createElement(UseCasePage, { useCase, view, onViewChange: () => {}, disclosure, diagramDisclosure: { isOpen: isDiagramOpen, toggle: () => {} } });
  return renderToStaticMarkup(createElement(ReaderContext, { value: { workspace, host: 'app', navigate: () => {} } }, page));
}
