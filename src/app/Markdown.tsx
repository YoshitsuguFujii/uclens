import type { Element, ElementContent, Root as HtmlRoot } from 'hast';
import { toJsxRuntime, type Components } from 'hast-util-to-jsx-runtime';
import { createContext, use, useMemo, type ReactNode } from 'react';
import { Fragment, jsx, jsxs } from 'react/jsx-runtime';
import type { BlockedLink, LinkTarget, ParsedDocument } from '../core/model';
import { renderInlineMarkdown, renderMarkdown, type RenderedMarkdown } from '../core/renderMarkdown';
import { useReader } from './ReaderContext';

type MarkdownProps = { source: string; document: ParsedDocument };

export function Markdown({ source, document }: MarkdownProps) {
  return <div className="markdown">{useRendered(renderMarkdown, source, document)}</div>;
}

/** 見出し 1 が無ければ、belowTitle を先頭に置く。 */
export function MarkdownWithTitle({ source, document, belowTitle, hidesAfterTitleOnScreen }: MarkdownProps & { belowTitle: ReactNode; hidesAfterTitleOnScreen: boolean }) {
  const { index } = useReader().workspace;
  const [throughTitle, afterTitle] = useMemo(() => {
    const { tree, links } = renderMarkdown(source, { document, index });
    const titleEnd = tree.children.findIndex((node) => node.type === 'element' && node.tagName === 'h1') + 1;
    return [tree.children.slice(0, titleEnd), tree.children.slice(titleEnd)].map((children) => toContent({ tree: { ...tree, children }, links }));
  }, [source, document, index]);
  return (
    <>
      <div className="markdown">{throughTitle}</div>
      {belowTitle}
      <div className={`markdown mt-[1em] ${hidesAfterTitleOnScreen ? 'hidden print:block' : ''}`}>{afterTitle}</div>
    </>
  );
}

export function InlineMarkdown({ source, document }: MarkdownProps) {
  return useRendered(renderInlineMarkdown, source, document);
}

function useRendered(render: typeof renderMarkdown, source: string, document: ParsedDocument): ReactNode {
  const { index } = useReader().workspace;
  return useMemo(() => toContent(render(source, { document, index })), [render, source, document, index]);
}

function toContent({ tree, links }: RenderedMarkdown): ReactNode {
  return <LinksContext value={links}>{toJsxRuntime(withItemTextApartFromBlocks(tree), { Fragment, jsx, jsxs, components: COMPONENTS })}</LinksContext>;
}

// 項目の文を、下の箇条書きやコードと同じ要素の直下に並べると、WebKit は、その文に検索の色を付けない
function withItemTextApartFromBlocks<T extends HtmlRoot | Element>(node: T): T {
  const children = node.children.map((child) => (child.type === 'element' ? withItemTextApartFromBlocks(child) : child));
  const isItemWithBlocks = node.type === 'element' && node.tagName === 'li' && children.some(isBlock);
  return { ...node, children: isItemWithBlocks ? groupedText(children as ElementContent[]) : children };
}

function groupedText(children: ElementContent[]): ElementContent[] {
  const grouped: ElementContent[] = [];
  let text: ElementContent[] = [];
  const closeText = () => {
    const isBlank = text.every((child) => child.type === 'text' && child.value.trim() === '');
    grouped.push(...(isBlank ? text : [{ type: 'element' as const, tagName: 'div', properties: {}, children: text }]));
    text = [];
  };
  for (const child of children) {
    if (!isBlock(child)) {
      text.push(child);
      continue;
    }
    closeText();
    grouped.push(child);
  }
  closeText();
  return grouped;
}

function isBlock(node: HtmlRoot['children'][number]): boolean {
  return node.type === 'element' && ['p', 'ul', 'ol', 'pre', 'blockquote', 'table', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(node.tagName);
}

const LinksContext = createContext<LinkTarget[]>([]);

// 描くたびに関数を作ると別の部品とみなされ、読み直しのたびに DOM が作り直されて、フォーカスや表の横位置が失われる
const COMPONENTS: Partial<Components> = {
  a: function Anchor({ children, ...properties }) {
    const target = use(LinksContext)[Number((properties as { 'data-link'?: number })['data-link'])];
    return target ? <LinkView target={target}>{children}</LinkView> : <span>{children}</span>;
  },
  // 画像は読み込まない。外部のアドレスを指すと、通信が起きるため
  img: ({ alt, src }) => (
    <span className="text-muted">
      <span data-find-skip>［画像: </span>
      {alt || <span data-find-skip>{String(src)}</span>}
      <span data-find-skip>］</span>
    </span>
  ),
  table: (properties) => (
    <div className="table-scroll">
      <table {...properties} />
    </div>
  ),
};

function LinkView({ target, children }: { target: LinkTarget; children: ReactNode }) {
  const { navigate } = useReader();
  switch (target.kind) {
    case 'document':
    case 'step':
    case 'extension':
      return (
        <a
          href="#"
          className={
            target.kind === 'document'
              ? 'text-accent underline decoration-accent/35 underline-offset-3 hover:decoration-accent'
              : 'underline decoration-faint decoration-dotted underline-offset-3 hover:text-accent'
          }
          onClick={(event) => {
            event.preventDefault();
            navigate(target);
          }}
        >
          {children}
        </a>
      );
    default:
      return <BlockedLinkView link={target}>{children}</BlockedLinkView>;
  }
}

function BlockedLinkView({ link, children }: { link: BlockedLink; children: ReactNode }) {
  const isMissing = link.kind === 'missing';
  const { label, explanation } = describeBlockedLink(link);
  return (
    <span title={`${explanation}: ${link.href}`} className="cursor-help">
      <span className={`underline underline-offset-3 ${isMissing ? 'text-bad decoration-wavy' : 'text-muted decoration-dashed'}`}>
        {children}
      </span>
      <small data-find-skip className={`mx-1 rounded border px-1 text-[11px] whitespace-nowrap ${isMissing ? 'text-bad' : 'text-muted'}`}>{label}</small>
    </span>
  );
}

function describeBlockedLink(link: BlockedLink): { label: string; explanation: string } {
  switch (link.kind) {
    case 'outside':
      return { label: '範囲外', explanation: '読み込んだ場所の外にあるため、開けません' };
    case 'missing':
      return { label: 'リンク切れ', explanation: 'リンク先のファイルがありません' };
    case 'unverifiable':
      return { label: '未収録', explanation: 'リンク先は、この HTML に入っていないか、絶対パスで書かれているため、開けません' };
    case 'external':
      return { label: '外部', explanation: '外部のページは開きません' };
    case 'unavailable':
      return { label: '対象外', explanation: UNAVAILABLE_EXPLANATIONS[link.reason] };
  }
}

export const UNREADABLE_EXPLANATION = '読む権限が無い、UTF-8 の文書ではない、リンク先のファイルが無い、のどれかのため、読み込めませんでした';

const UNAVAILABLE_EXPLANATIONS: Record<Extract<BlockedLink, { kind: 'unavailable' }>['reason'], string> = {
  notMarkdown: 'Markdown ではないため、開けません',
  directory: 'ディレクトリのため、開けません',
  skippedDirectory: '読み込みの対象にしていない場所にあるため、開けません',
  unreadable: UNREADABLE_EXPLANATION,
};
