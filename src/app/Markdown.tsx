import { toJsxRuntime, type Components } from 'hast-util-to-jsx-runtime';
import { createContext, use, useMemo, type ReactNode } from 'react';
import { Fragment, jsx, jsxs } from 'react/jsx-runtime';
import type { BlockedLink, LinkTarget, ParsedDocument } from '../core/model';
import { renderInlineMarkdown, renderMarkdown, type RenderedMarkdown } from '../core/renderMarkdown';
import type { Host } from './host';
import { useReader } from './ReaderContext';

type MarkdownProps = { source: string; document: ParsedDocument };

export function Markdown({ source, document }: MarkdownProps) {
  return <div className="markdown">{useRendered(renderMarkdown, source, document)}</div>;
}

export function InlineMarkdown({ source, document }: MarkdownProps) {
  return useRendered(renderInlineMarkdown, source, document);
}

function useRendered(render: typeof renderMarkdown, source: string, document: ParsedDocument): ReactNode {
  const { index } = useReader().workspace;
  return useMemo(() => {
    const { tree, links }: RenderedMarkdown = render(source, { document, index });
    return <LinksContext value={links}>{toJsxRuntime(tree, { Fragment, jsx, jsxs, components: COMPONENTS })}</LinksContext>;
  }, [render, source, document, index]);
}

const LinksContext = createContext<LinkTarget[]>([]);

// 描くたびに関数を作ると別の部品とみなされ、読み直しのたびに DOM が作り直されて、フォーカスや表の横位置が失われる
const COMPONENTS: Partial<Components> = {
  a: function Anchor({ children, ...properties }) {
    const target = use(LinksContext)[Number((properties as { 'data-link'?: number })['data-link'])];
    return target ? <LinkView target={target}>{children}</LinkView> : <span>{children}</span>;
  },
  // 画像は読み込まない。外部のアドレスを指すと、通信が起きるため
  img: ({ alt, src }) => <span className="text-muted">［画像: {alt || String(src)}］</span>,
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
  const { host } = useReader();
  const { label, explanation, isBroken = false } = describeBlockedLink(link, host);
  return (
    <span title={`${explanation}: ${link.href}`} className="cursor-help">
      <span className={`underline underline-offset-3 ${isBroken ? 'text-bad decoration-wavy' : 'text-muted decoration-dashed'}`}>
        {children}
      </span>
      <small data-find-skip className={`mx-1 rounded border px-1 text-[11px] whitespace-nowrap ${isBroken ? 'text-bad' : 'text-muted'}`}>{label}</small>
    </span>
  );
}

function describeBlockedLink(link: BlockedLink, host: Host): { label: string; explanation: string; isBroken?: boolean } {
  switch (link.kind) {
    case 'outside':
      return { label: '範囲外', explanation: '読み込んだ場所の外にあるため、開けません' };
    case 'missing':
      // 書き出した HTML は、入れなかったファイルの名前を持たない。元の場所にファイルが在るかどうかは分からない
      if (host === 'exportedHtml') return { label: '未収録', explanation: 'リンク先は、この HTML に入っていません' };
      return { label: 'リンク切れ', explanation: 'リンク先のファイルがありません', isBroken: true };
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
