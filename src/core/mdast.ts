import type { Nodes, Root } from 'mdast';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';

// 「1~4 と 5~6」のような範囲の書き方が、取り消し線にならないようにする
const parser = unified().use(remarkParse).use(remarkGfm, { singleTilde: false }).freeze();

// 参照形式のリンクを読めるように、定義（definition）だけは残す
const BLOCK_CONSTRUCTS = [
  'blockQuote',
  'codeFenced',
  'codeIndented',
  'gfmFootnoteDefinition',
  'headingAtx',
  'htmlFlow',
  'list',
  'setextUnderline',
  'table',
  'thematicBreak',
];
const inlineParser = parser();
inlineParser.data('micromarkExtensions', [...(inlineParser.data('micromarkExtensions') ?? []), { disable: { null: BLOCK_CONSTRUCTS } }]);

export function parseMarkdown(source: string): Root {
  return parser.parse(source);
}

/**
 * 見出しやステップの文のような、行の中身を読む。「1. 」「> 」「[語]: 」などで始まっても、リスト・引用・リンクの定義にしない。
 * source に参照形式のリンクの定義を足したときは、その前までの長さを textLength に渡す。
 */
export function parseInlineMarkdown(source: string, textLength = source.length): Root {
  const root = inlineParser.parse(source);
  const starts = root.children
    .filter(({ type }) => type === 'definition')
    .map(({ position }) => position?.start.offset ?? 0)
    .filter((start) => start < textLength);
  if (starts.length === 0) return root;
  return inlineParser.parse(starts.reduceRight((text, start) => `${text.slice(0, start)}\\${text.slice(start)}`, source));
}

export function plainText(node: Nodes): string {
  if ('value' in node) return node.value;
  if (node.type === 'break') return '\n';
  return 'children' in node ? node.children.map(plainText).join('') : '';
}

export function withoutComments(html: string): string {
  return html.replace(/<!--[\s\S]*?-->/g, '');
}

/** 区切り線・リンクの定義・コメントのほかに、読むものがあるか。 */
export function hasProse(markdown: string): boolean {
  return parseMarkdown(markdown).children.some((node) => {
    if (node.type === 'html') return withoutComments(node.value).trim() !== '';
    return node.type !== 'thematicBreak' && node.type !== 'definition';
  });
}
