import type { Root as HtmlRoot } from 'hast';
import remarkRehype from 'remark-rehype';
import { unified } from 'unified';
import { parseInlineMarkdown } from './mdast';
import type { LinkTarget } from './model';
import { linkReferences, type LinkContext } from './references';

const toHtml = unified().use(remarkRehype);

/** tree の a 要素は、dataLink に links の添字を持つ。 */
export type RenderedMarkdown = { tree: HtmlRoot; links: LinkTarget[] };

export function renderMarkdown(markdown: string, context: LinkContext): RenderedMarkdown {
  return toRendered(linkReferences(markdown, context));
}

export function renderInlineMarkdown(markdown: string, context: LinkContext): RenderedMarkdown {
  const { tree, links } = toRendered(linkReferences(markdown, context, parseInlineMarkdown));
  const children = tree.children.flatMap((node) =>
    node.type === 'element' && node.tagName === 'p' ? node.children : [node],
  );
  return { tree: { ...tree, children }, links };
}

function toRendered({ root, links }: ReturnType<typeof linkReferences>): RenderedMarkdown {
  return { tree: toHtml.runSync(root), links: links.map(({ target }) => target) };
}
