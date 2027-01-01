import type { FootnoteDefinition, FootnoteReference, Html, Link, Nodes, Parents, PhrasingContent, Root, Text } from 'mdast';
import { mayBeUseCase, resolveHref, type DocumentIndex } from './links';
import { parseInlineMarkdown, parseMarkdown, plainText, withoutComments } from './mdast';
import { topOf, type Destination, type LinkTarget, type ParsedDocument } from './model';
import { EXTENSION_ID, isAutoNumbered, NUMBER_SEPARATORS, USE_CASE_ID, useCasePrefix } from './numbering';
import { VOCABULARIES } from './vocabulary/vocabulary';

export type LinkContext = { document: ParsedDocument; index: DocumentIndex };

export type LinkOccurrence = { target: LinkTarget; line: number; isMarkdownLink: boolean };

type Parse = typeof parseInlineMarkdown;

export function collectLinks(markdown: string, context: LinkContext, parse?: Parse): LinkOccurrence[] {
  return linkReferences(markdown, context, parse).links;
}

/** リンクのノードには links の添字を持たせる。 */
export function linkReferences(markdown: string, context: LinkContext, parse: Parse = parseMarkdown): { root: Root; links: LinkOccurrence[] } {
  const source = `${markdown}\n\n${context.document.linkDefinitions}`;
  const root = parse(source, markdown.length);
  literalNodes(root, root);
  keepWrittenNumbers(root, source);
  const linker = new ReferenceLinker(context, definitionsOf(root));
  linker.visit(root);
  return { root, links: linker.links };
}

function definitionsOf(node: Nodes, found = new Map<string, string>()): Map<string, string> {
  if (node.type === 'definition' && !found.has(node.identifier)) found.set(node.identifier, node.url);
  if ('children' in node) node.children.forEach((child) => definitionsOf(child, found));
  return found;
}

const STEP_WORD = VOCABULARIES.flatMap(({ stepWords }) => stepWords.map(wordInText)).join('|');
const EXTENSION_WORD = VOCABULARIES.flatMap(({ extensionWords }) => extensionWords.map(wordInText)).join('|');
const POSSESSIVE = VOCABULARIES.flatMap(({ possessives }) => possessives).join('|');
const CONJUNCTION = VOCABULARIES.flatMap(({ referenceConjunctions }) => referenceConjunctions).join('|');

/** 英字の語は、文の初めの大文字も読み、next_step2 のような別の語の途中には当てない。 */
function wordInText(word: string): string {
  const [first = '', ...rest] = word;
  if (!/[a-z]/.test(first)) return word;
  return String.raw`(?<![\w-])[${first}${first.toUpperCase()}]${rest.join('')}`;
}

const NUMBER = String.raw`(?:${EXTENSION_ID}|\d+)`;
const NUMBER_LIST = String.raw`${NUMBER}(?:\s*[${NUMBER_SEPARATORS}]\s*${NUMBER})*`;
const USE_CASE_NAME = String.raw`(?<![\w*/.-])(?<useCase>${USE_CASE_ID})(?![\w-])`;
const REFERENCE = new RegExp(
  [
    String.raw`(?<stepWord>(?:${STEP_WORD})\s*)(?<list>${NUMBER_LIST})(?![A-Za-z\d])`,
    USE_CASE_NAME,
    String.raw`(?<![\w*.])(?<extension>${EXTENSION_ID})(?![A-Za-z\d])`,
  ].join('|'),
  'g',
);

/** 番号の前に名前の出た UC。null は、UC の名前らしいが、どの文書か決められないもの。 */
type Owner = ParsedDocument | null;

/** 「UC-001 の拡張 2a」のように、前の名前か番号にじかに続く書き方。 */
const DIRECTLY_FOLLOWS = new RegExp(String.raw`^(?:[\s(（「]|${POSSESSIVE}|${EXTENSION_WORD})*$`);
/** 「ステップ 2、ステップ 4」のような並べ書きと、かっこの閉じ・脚注の印・HTML のタグも含めた、間に文の無い書き方。 */
const FOLLOWS = new RegExp(String.raw`^(?:[\s()（）「」[\]、，,${NUMBER_SEPARATORS}/／]|${POSSESSIVE}|${CONJUNCTION}|${EXTENSION_WORD}|\[\^[^\]]+\]|<[^<>]*>)*$`);
const CLOSES_BRACKET = /[)）」\]]/;

class ReferenceLinker {
  readonly links: LinkOccurrence[] = [];
  readonly #context: LinkContext;
  readonly #definitions: ReadonlyMap<string, string>;
  /** 直前の名前か番号と、その後ろに書かれた文字。強調などの入れ子をまたいで持ち越す。 */
  #previous: { owner: Owner; isName: boolean; following: string };

  constructor(context: LinkContext, definitions: ReadonlyMap<string, string>) {
    this.#context = context;
    this.#definitions = definitions;
    this.#previous = this.#startOfBlock();
  }

  visit(parent: Parents): void {
    if (!continuesText(parent)) this.#previous = this.#startOfBlock();
    const children = parent.children.flatMap((child): Nodes[] => {
      if (child.type === 'text') return this.#splitText(child.value, lineOf(child));
      if (child.type === 'link' || child.type === 'linkReference') {
        const url = child.type === 'link' ? child.url : this.#definitions.get(child.identifier);
        if (url === undefined) return [child];
        const target = resolveHref(url, this.#context.document.path, this.#context.index);
        this.#previous = { owner: this.#ownerAt(target, plainText(child)), isName: true, following: '' };
        return [this.#link(target, child.children, lineOf(child), true)];
      }
      if ('children' in child) this.visit(child);
      else if ('value' in child) this.#previous.following += child.value;
      return [child];
    });
    Object.assign(parent, { children });
  }

  #splitText(text: string, line: number): PhrasingContent[] {
    const nodes: PhrasingContent[] = [];
    let position = 0;
    const lineAt = (offset: number) => line + text.slice(0, offset).split('\n').length - 1;
    const addText = (end: number) => {
      if (end > position) nodes.push({ type: 'text', value: text.slice(position, end) });
      position = end;
    };
    const addLink = (target: Destination | null, start: number, end: number) => {
      if (!target) return;
      addText(start);
      nodes.push(this.#link(target, [{ type: 'text', value: text.slice(start, end) }], lineAt(start), false));
      position = end;
    };

    let previousEnd = 0;
    for (const match of text.matchAll(REFERENCE)) {
      const { useCase, stepWord, list, extension } = match.groups ?? {};
      const start = match.index;
      const end = start + match[0].length;
      this.#previous.following += text.slice(previousEnd, start);
      previousEnd = end;

      if (useCase !== undefined) {
        if (!this.#isNameOfUseCase(useCase)) {
          this.#previous.following += useCase;
          continue;
        }
        const mentioned = this.#context.index.useCaseById.get(useCase) ?? null;
        if (mentioned && mentioned.path !== this.#context.document.path) {
          addLink(topOf(mentioned.path), start, end);
        }
        this.#previous = { owner: mentioned, isName: true, following: '' };
        continue;
      }

      const owner = this.#ownerOfNumber();
      if (extension !== undefined) {
        addLink(numberedDestination(owner, extension), start, end);
      } else if (stepWord !== undefined && list !== undefined) {
        const listStart = start + stepWord.length;
        for (const number of list.matchAll(new RegExp(NUMBER, 'g'))) {
          const numberStart = listStart + number.index;
          const linkStart = number.index === 0 ? start : numberStart;
          addLink(numberedDestination(owner, number[0]), linkStart, numberStart + number[0].length);
        }
      }
      this.#previous = { owner, isName: false, following: '' };
    }
    this.#previous.following += text.slice(previousEnd);
    addText(text.length);
    return nodes;
  }

  #startOfBlock() {
    return { owner: this.#context.document, isName: false, following: '' };
  }

  #ownerOfNumber(): Owner {
    const { owner, isName, following } = this.#previous;
    const reading = this.#context.document;
    if (owner?.path === reading.path || !FOLLOWS.test(following)) return reading;
    if (DIRECTLY_FOLLOWS.test(following)) return owner;
    // 「UC-001、ステップ 2」や「（UC-001 ステップ 1）、ステップ 2」は、どちらの UC の番号とも読める
    return isName || CLOSES_BRACKET.test(following) ? null : owner;
  }

  #link(target: LinkTarget, children: PhrasingContent[], line: number, isMarkdownLink: boolean): Link {
    const index = this.links.push({ target, line, isMarkdownLink }) - 1;
    // url は使わない。どのリンクも、画面側が links から行き先を引いて開く
    return { type: 'link', url: '', children: [...children] as Link['children'], data: { hProperties: { dataLink: index } } };
  }

  #isNameOfUseCase(word: string): boolean {
    return this.#context.index.useCasePrefixes.has(useCasePrefix(word));
  }

  #ownerAt(target: LinkTarget, label: string): Owner {
    const { index, document: reading } = this.#context;
    if ('path' in target) {
      const document = index.byPath.get(target.path);
      // UC でない文書には番号の付いたステップが無いので、続く番号は、いま読んでいる UC のもの
      return document?.kind === 'useCase' ? document : reading;
    }
    if (mayBeUseCase(target)) return null;
    const name = [...label.matchAll(new RegExp(USE_CASE_NAME, 'g'))].map(([id]) => id).find((id) => this.#isNameOfUseCase(id));
    return name === undefined ? reading : (index.useCaseById.get(name) ?? null);
  }
}

function continuesText({ type }: Parents): boolean {
  return ['emphasis', 'strong', 'delete'].includes(type);
}

function numberedDestination(document: Owner, number: string): Destination | null {
  if (document?.kind !== 'useCase') return null;
  if (document.stepNumbers.has(number)) return { kind: 'step', path: document.path, number };
  if (document.extensionIds.has(number)) return { kind: 'extension', path: document.path, id: number };
  return null;
}

/** HTML への変換は、リストの最初の番号しか引き継がない。 */
function keepWrittenNumbers(node: Nodes, source: string): void {
  if (!('children' in node)) return;
  node.children.forEach((child) => keepWrittenNumbers(child, source));
  if (node.type !== 'list' || !node.ordered) return;
  const numbers = node.children.map((item) => /^\d+/.exec(source.slice(item.position?.start.offset))?.[0] ?? '');
  if (isAutoNumbered(numbers)) return;
  node.children.forEach((item, index) => Object.assign(item, { data: { hProperties: { value: Number(numbers[index]) } } }));
}

/** HTML への変換が捨てるか、書かれた番号を付け直すノードを、書かれた文字に置き換える。 */
function literalNodes(node: Nodes, parent: Parents): Nodes[] {
  if (node.type === 'html') return literalHtml(node, parent);
  if (node.type === 'footnoteReference') return [{ type: 'text', value: footnoteMark(node) }];
  if (!('children' in node)) return [node];
  Object.assign(node, { children: node.children.flatMap((child) => literalNodes(child, node)) });
  return node.type === 'footnoteDefinition' ? markedFootnote(node) : [node];
}

/** コメントは、Markdown の表示と同じく出さない。 */
function literalHtml(node: Html, parent: Parents): Nodes[] {
  const value = withoutComments(node.value).trim();
  if (value === '') return [];
  const isBlock = ['root', 'blockquote', 'listItem', 'footnoteDefinition'].includes(parent.type);
  if (isBlock) return [{ type: 'code', value }];
  return /^<br\s*\/?>$/i.test(value) ? [{ type: 'break' }] : [{ type: 'text', value }];
}

function markedFootnote(definition: FootnoteDefinition): Nodes[] {
  const mark: Text = { type: 'text', value: `${footnoteMark(definition)}: ` };
  const [first, ...rest] = definition.children;
  if (first?.type === 'paragraph') return [{ ...first, children: [mark, ...first.children] }, ...rest];
  return [{ type: 'paragraph', children: [mark] }, ...definition.children];
}

function footnoteMark({ label, identifier }: FootnoteDefinition | FootnoteReference): string {
  return `[^${label ?? identifier}]`;
}

function lineOf(node: Nodes): number {
  return node.position?.start.line ?? 1;
}
