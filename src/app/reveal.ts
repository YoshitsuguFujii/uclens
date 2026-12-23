import GithubSlugger, { slug } from 'github-slugger';
import { parseInlineMarkdown, plainText } from '../core/mdast';
import type { Destination, ParsedDocument } from '../core/model';
import { layOutScenario, type ScenarioView } from '../core/scenario';
import { closedBranchContaining } from './branches';

/** フローでは、拡張がすべて枝に付くと、拡張の節の見出しが出ない。その見出しを指すリンクは、最初の枝へ移す。 */
export function visibleDestination(destination: Destination, document: ParsedDocument | undefined, view: ScenarioView): Destination {
  if (destination.kind !== 'document' || destination.fragment === null || document?.kind !== 'useCase') return destination;
  const section = document.sections.find((candidate) => candidate.kind === 'extensions');
  const firstBranch = section?.lines.find(({ depth }) => depth === 0);
  if (!section || !firstBranch || layOutScenario(document, view).extensionLines !== null) return destination;
  const isExtensionsHeading = slug(plainText(parseInlineMarkdown(section.heading))) === destination.fragment;
  return isExtensionsHeading ? { kind: 'extension', path: destination.path, id: firstBranch.id } : destination;
}

/** 移る先が見つからなければ、何も動かさずに false を返す。 */
export function reveal(container: HTMLElement, destination: Destination): boolean {
  const target = findTarget(container, destination);
  if (!target) return false;
  target.scrollIntoView({ block: 'center' });
  target.classList.add('arrival-flash');
  target.addEventListener('animationend', () => target.classList.remove('arrival-flash'), { once: true });
  return true;
}

function findTarget(container: HTMLElement, destination: Destination): Element | null {
  switch (destination.kind) {
    case 'step':
      return shownElements(container, `[data-step="${CSS.escape(destination.number)}"]`)[0] ?? null;
    case 'extension':
      return shownElements(container, `[data-extension="${CSS.escape(destination.id)}"]`)[0] ?? null;
    case 'document':
      return destination.fragment === null ? null : findHeading(container, destination.fragment);
  }
}

function findHeading(container: HTMLElement, fragment: string): Element | null {
  const slugger = new GithubSlugger();
  return shownElements(container, 'article :is(h1, h2, h3, h4, h5, h6)').find((heading) => slugger.slug(heading.textContent) === fragment) ?? null;
}

function shownElements(container: HTMLElement, selector: string): Element[] {
  return [...container.querySelectorAll(selector)].filter((element) => closedBranchContaining(element) === null);
}
