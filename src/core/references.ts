import type { FootnoteDefinition, FootnoteReference, Html, Link, LinkReference, Nodes, Parents, PhrasingContent, Root, Text } from 'mdast';
import { mayBeUseCase, resolveHref, type DocumentIndex } from './links';
import { parseInlineMarkdown, parseMarkdown, plainText, withoutComments } from './mdast';
import { topOf, type Destination, type LinkTarget, type ParsedDocument } from './model';
import { EXTENSION_ID, isAutoNumbered, NUMBER_SEPARATORS, NUMBER_WITHOUT_RANGE, USE_CASE_ID, useCasePrefix } from './numbering';
import { en } from './vocabulary/en';
import { JAPANESE_AND_ENGLISH, VOCABULARIES, type Vocabulary } from './vocabulary/vocabulary';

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

const NUMBER = String.raw`(?:${EXTENSION_ID}|\d+)`;
const NUMBER_LIST = String.raw`${NUMBER}(?:\s*[${NUMBER_SEPARATORS}]\s*${NUMBER})*`;
const USE_CASE_NAME = String.raw`(?<![\w*/.-])(?<useCase>${USE_CASE_ID})(?![\w-])`;
const REFERENCE = new RegExp(
  [
    String.raw`(?<stepWord>(?:${anyOf(VOCABULARIES.flatMap(stepPatterns))})\s*)(?<list>${NUMBER_LIST})(?![A-Za-z\d])`,
    USE_CASE_NAME,
    String.raw`(?<![\w*.])(?<extension>${EXTENSION_ID})(?![A-Za-z\d])`,
  ].join('|'),
  'gu',
);
const TRAILING_EXTENSION_WORD = new RegExp(String.raw`(${anyOf(VOCABULARIES.flatMap(extensionPatterns))})\s*$`, 'u');

function stepPatterns(vocabulary: Vocabulary): string[] {
  return vocabulary.stepWords.map((word) => wordInText(word, vocabulary));
}

function extensionPatterns(vocabulary: Vocabulary): string[] {
  return vocabulary.extensionWords.map((word) => wordInText(word, vocabulary));
}

/** ラテン文字の語は、文の初めの大文字も読み、next_step2 のような別の語の途中には当てない。 */
function wordInText(word: string, vocabulary: Vocabulary): string {
  const [first = '', ...rest] = word;
  if (/\p{Script=Latin}/u.test(first)) return String.raw`(?<![\w\p{Script=Latin}-])[${first.toLowerCase()}${first.toUpperCase()}]${rest.join('')}`;
  // 韓国語の「2단계 3회」や中国語の「第2步骤3次」は、前の 2 がステップの番号
  return JAPANESE_AND_ENGLISH.includes(vocabulary) ? word : String.raw`(?<!(?<![\w-])${NUMBER}\s*)${word}`;
}

/** 同じ語が重なっていると、繰り返しに当てるときに、調べる組み合わせが指数的に増える。 */
function anyOf(patterns: string[]): string {
  return [...new Set(patterns)].join('|');
}

/** 英語とフランス語の extension は、英語の読み方を変えないように、英語とする。 */
function vocabularyOfNumberWord(word: string): Vocabulary | null {
  return VOCABULARIES.find(({ stepWords, extensionWords }) => [...stepWords, ...extensionWords].some((candidate) => candidate.toLowerCase() === word.toLowerCase())) ?? null;
}

/** 番号の前に名前の出た UC。null は、UC の名前らしいが、どの文書か決められないもの。 */
type Owner = ParsedDocument | null;

type Connectives = {
  /** 「UC-001 の拡張 2a」のように、前の名前か番号にじかに続く書き方。 */
  directlyFollows: RegExp;
  /** 「ステップ 2、ステップ 4」のような並べ書きと、かっこの閉じ・脚注の印・HTML のタグも含めた、間に文の無い書き方。 */
  follows: RegExp;
};

// つなぎの語は、日本語・英語と、番号に付いた「ステップ」の語の言語のものを読む。中国語の「中」を、日本語の「UC-001 の中のステップ 2」に当てないため
const CONNECTIVES = new Map(VOCABULARIES.map((vocabulary) => [vocabulary, connectivesIn([...JAPANESE_AND_ENGLISH, vocabulary])]));
/** 「UC-001的2a」「UC-001의 2a」のように、語の付かない番号は言語が分からない。日本語と英語の文に出ない語だけを足す。 */
const CONNECTIVES_WITHOUT_WORD = connectivesIn(JAPANESE_AND_ENGLISH, ['的', '의']);

function connectivesIn(vocabularies: Vocabulary[], ownerSuffixesInAnyLanguage: string[] = []): Connectives {
  const wordsAfterOwner = anyOf([...ownerSuffixesInAnyLanguage, ...vocabularies.flatMap(({ ownerSuffixes }) => ownerSuffixes), ...vocabularies.flatMap(extensionPatterns)]);
  const conjunctions = anyOf(vocabularies.flatMap(({ referenceConjunctions }) => referenceConjunctions.map(wholeWord)));
  return {
    directlyFollows: new RegExp(String.raw`^(?:[\s(（「]|${wordsAfterOwner})*$`, 'u'),
    follows: new RegExp(String.raw`^(?:[\s()（）「」[\]、，,${NUMBER_SEPARATORS}/／]|${wordsAfterOwner}|${conjunctions}|\[\^[^\]]+\]|<[^<>]*>)*$`, 'u'),
  };
}

function wholeWord(word: string): string {
  return /\p{Script=Latin}/u.test(word) ? String.raw`(?<!\p{Script=Latin})${word}(?!\p{Script=Latin})` : word;
}

/** 「Nr. UC-001」のような、短い略語の点は数えない。 */
const SENTENCE_END = /[;:!?。；：！？]|(?<!(?<!\p{L})\p{L}{1,3})\.(?=\s|$)/u;

/** 英語の「steps 1 and 2 of the use case UC-001」の、番号から UC の名前の手前まで。 */
const ENGLISH_NUMBERS_OF_OWNER = new RegExp(
  String.raw`^${NUMBER_WITHOUT_RANGE}(?:(?:\s*[,/${NUMBER_SEPARATORS}-]\s*|\s+)(?:(?:and|or|to|through|&)\s+)?(?:(?:${anyOf([...en.stepWords, ...en.extensionWords])})\s+)?${NUMBER_WITHOUT_RANGE})*\s+(?:of|in)\s+(?:the\s+)?(?:use\s+case\s+)?$`,
  'iu',
);

/** 段落などの文字を、強調やリンクをまたいでつないだもの。 */
type Block = { text: string; starts: Map<Nodes, number>; otherUseCasePositions: number[] };

const CLOSES_BRACKET = /[)）」\]]/;

class ReferenceLinker {
  readonly links: LinkOccurrence[] = [];
  readonly #context: LinkContext;
  readonly #definitions: ReadonlyMap<string, string>;
  /** 直前の名前か番号と、その後ろに書かれた文字。強調などの入れ子をまたいで持ち越す。 */
  #previous: { owner: Owner; isName: boolean; following: string; vocabulary: Vocabulary | null };
  #block: Block = { text: '', starts: new Map(), otherUseCasePositions: [] };

  constructor(context: LinkContext, definitions: ReadonlyMap<string, string>) {
    this.#context = context;
    this.#definitions = definitions;
    this.#previous = this.#startOfBlock();
  }

  visit(parent: Parents): void {
    if (!continuesText(parent)) {
      this.#previous = this.#startOfBlock();
      this.#block = this.#readBlock(parent);
    }
    const children = parent.children.flatMap((child): Nodes[] => {
      if (child.type === 'text') return this.#splitText(child.value, lineOf(child), this.#block.starts.get(child) ?? 0);
      if (child.type === 'link' || child.type === 'linkReference') {
        const target = this.#targetOf(child);
        if (!target) return [child];
        this.#previous = { owner: this.#ownerAt(target, plainText(child)), isName: true, following: '', vocabulary: null };
        return [this.#link(target, child.children, lineOf(child), true)];
      }
      if ('children' in child) this.visit(child);
      else if ('value' in child) this.#previous.following += child.value;
      return [child];
    });
    Object.assign(parent, { children });
  }

  #splitText(text: string, line: number, startInBlock: number): PhrasingContent[] {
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
        this.#previous = { owner: mentioned, isName: true, following: '', vocabulary: null };
        continue;
      }

      const vocabulary = this.#vocabularyOfNumber(stepWord);
      const numberStart = startInBlock + start + (stepWord?.length ?? 0);
      const namedBefore = this.#ownerOfNumber(vocabulary);
      const owner = namedBefore === this.#context.document && this.#mayBelongToLaterUseCase(numberStart, vocabulary) ? null : namedBefore;
      if (extension !== undefined) {
        addLink(numberedDestination(owner, extension), start, end);
      } else if (stepWord !== undefined && list !== undefined) {
        const listStart = start + stepWord.length;
        for (const number of list.matchAll(new RegExp(NUMBER, 'g'))) {
          const eachStart = listStart + number.index;
          addLink(numberedDestination(owner, number[0]), number.index === 0 ? start : eachStart, eachStart + number[0].length);
        }
      }
      this.#previous = { owner, isName: false, following: '', vocabulary };
    }
    this.#previous.following += text.slice(previousEnd);
    addText(text.length);
    return nodes;
  }

  #readBlock(parent: Parents): Block {
    const block: Block = { text: '', starts: new Map(), otherUseCasePositions: [] };
    const read = (node: Nodes) => {
      if (node.type === 'text') {
        block.starts.set(node, block.text.length);
        for (const { 0: name, index } of node.value.matchAll(new RegExp(USE_CASE_NAME, 'g'))) {
          const isOther = this.#isNameOfUseCase(name) && this.#context.index.useCaseById.get(name)?.path !== this.#context.document.path;
          if (isOther) block.otherUseCasePositions.push(block.text.length + index);
        }
      } else if (node.type === 'link' || node.type === 'linkReference') {
        const target = this.#targetOf(node);
        if (target && this.#ownerAt(target, plainText(node))?.path !== this.#context.document.path) block.otherUseCasePositions.push(block.text.length);
      } else if ('children' in node) {
        if (continuesText(node)) node.children.forEach(read);
        return;
      }
      block.text += plainText(node);
    };
    parent.children.forEach(read);
    return block;
  }

  #targetOf(node: Link | LinkReference): LinkTarget | null {
    const url = node.type === 'link' ? node.url : this.#definitions.get(node.identifier);
    return url === undefined ? null : resolveHref(url, this.#context.document.path, this.#context.index);
  }

  #vocabularyOfNumber(stepWord: string | undefined): Vocabulary | null {
    const { following, vocabulary } = this.#previous;
    const word = stepWord?.trim() ?? TRAILING_EXTENSION_WORD.exec(following)?.[1];
    if (word !== undefined) return vocabularyOfNumberWord(word);
    return SENTENCE_END.test(following) ? null : vocabulary;
  }

  /**
   * 「paso 2 del caso de uso UC-001」は UC-001 の番号。続く言葉の意味までは読まず、どちらの番号か言い切れないものも含める。
   * 英語は「In step 2 do UC-001」のように、いま読んでいる UC の番号のことも多いので、of か in でじかに続くものだけにする。
   */
  #mayBelongToLaterUseCase(numberStart: number, vocabulary: Vocabulary | null): boolean {
    const nameStart = this.#block.otherUseCasePositions.find((position) => position > numberStart);
    if (nameStart === undefined) return false;
    const between = this.#block.text.slice(numberStart, nameStart);
    return ENGLISH_NUMBERS_OF_OWNER.test(between) || (vocabulary?.anyLaterUseCaseMayOwnNumber === true && !SENTENCE_END.test(between));
  }

  #startOfBlock() {
    return { owner: this.#context.document, isName: false, following: '', vocabulary: null };
  }

  #ownerOfNumber(vocabulary: Vocabulary | null): Owner {
    const { owner, isName, following } = this.#previous;
    const { follows, directlyFollows } = (vocabulary && CONNECTIVES.get(vocabulary)) ?? CONNECTIVES_WITHOUT_WORD;
    const reading = this.#context.document;
    if (owner?.path === reading.path || !follows.test(following)) return reading;
    if (directlyFollows.test(following)) return owner;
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
