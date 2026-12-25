import { isMap, isNode, isScalar, isSeq, parseDocument, visit, type Node } from 'yaml';
import { parseMarkdown, plainText } from './mdast';
import type { TagPath } from './model';
import { END_OF_USE_CASE_ID } from './numbering';
import { readTag, withoutSameTags } from './tags';

/** text は、開きと閉じの --- を含む、書かれたままの行。 */
export type FrontMatter =
  | { kind: 'absent' }
  | { kind: 'read'; text: string; tags: TagPath[] }
  | { kind: 'unreadable'; text: string };

export function readFrontMatter(source: string): FrontMatter {
  const [text, yaml] = BLOCK.exec(source) ?? [];
  if (text === undefined || yaml === undefined || BLANK_LINE.test(yaml) || BODY_LIST.test(yaml)) return { kind: 'absent' };
  const items = readItems(yaml);
  if (includesUseCaseTitle(yaml)) {
    // 後ろにも UC の題名があれば、中の行はコメントかもしれない。本文にすると、その行が文書の番号と名前になる
    return items && includesUseCaseTitle(source.slice(text.length)) ? { kind: 'unreadable', text } : { kind: 'absent' };
  }
  const tags = items && readTags(items);
  if (tags) return { kind: 'read', text, tags };
  const isMeantAsItems = items !== null || TAGS_KEY.test(yaml) || STARTS_WITH_KEY.test(yaml);
  return isMeantAsItems ? { kind: 'unreadable', text } : { kind: 'absent' };
}

/** 閉じの --- を忘れた文書では、次の区切り線までに題名が入る。YAML は見出しをコメントとして読むので、Front Matter とみなすと画面から消える。 */
function includesUseCaseTitle(markdown: string): boolean {
  return parseMarkdown(markdown).children.some((node) => node.type === 'heading' && node.depth === 1 && USE_CASE_TITLE.test(plainText(node)));
}

/** 本文の行番号が変わらないように、Front Matter の行数を保つ。 */
export function bodySource(source: string, frontMatter: FrontMatter): string {
  switch (frontMatter.kind) {
    case 'absent':
      return source;
    case 'read':
      return frontMatter.text.replace(/.+/g, '') + source.slice(frontMatter.text.length);
    case 'unreadable':
      // Markdown のままだと、--- が区切り線や見出しの下線に、# のコメントが題名になるので、コードブロックにする
      return frontMatter.text.replace(/^/gm, '    ') + source.slice(frontMatter.text.length);
  }
}

const BLOCK = /^---[ \t]*\n(?!---[ \t]*\n)(.*?)\n---[ \t]*(?=\n|$)/s;
/** 閉じの --- を忘れた文書では、空行で区切った本文が中に入る。 */
const BLANK_LINE = /^[ \t]*$/m;
/** 「# v2: 追加」のようなコメントに当てないように、UC で始まらない番号は、ハイフンのあるものだけを題名とみなす。 */
const USE_CASE_TITLE = new RegExp(String.raw`^(?:UC-?|[a-z][a-z_]*-)\d+${END_OF_USE_CASE_ID}`, 'i');
/** YAML は、「1. 注意: 下書き」を項目に読む。 */
const BODY_LIST = /^(?:\+|\d+[.)])[ \t]/m;
/** YAML として読めなくても、タグを書こうとした行は分かる。 */
const TAGS_KEY = /^[ \t]*(["']?)tags\1[ \t]*[:：]/m;
const STARTS_WITH_KEY = /^(?:[ \t]*#[^\n]*\n)*\{?\s*[^\s#\->|*`[].*?:(?:\s|$)/;
/** コメントだけの中身は、区切り線に挟まれた見出しと見分けられないので、tags の行があるときだけ Front Matter とみなす。 */
const COMMENTED_OUT_TAGS = /^(?:#.*\n)*#[ \t]*tags[ \t]*:.*(?:\n#.*)*$/;

function readTags(items: ReadonlyMap<string, Node | null>): TagPath[] | null {
  // 「tags:["荷上げ: 夏"]」は、「tags:["荷上げ」という名前の項目になる
  if ([...items.keys()].some((key) => key !== 'tags' && /^\s*tags\s*(?:[:：]|$)/.test(key))) return null;
  const node = items.get('tags');
  if (!node) return [];
  if (hasLostText(node)) return null;
  if (isScalar(node) && !node.value) return [];
  if (!isSeq(node)) return null;
  const tags = node.items.flatMap((item) => (isScalar(item) && typeof item.value === 'string' && item.value !== '' ? [item.value] : []));
  if (tags.length < node.items.length) return null;
  return withoutSameTags(tags.map(readTag).filter((tag) => tag.length > 0));
}

/** 「#貸出」はコメントに、「!food」は型の指定に、「&food」は別名の指定になり、値から消える。「# まだ無い」「#- 貸出」は、書いた人がコメントにしている。 */
function hasLostText(node: Node): boolean {
  let isLost = false;
  visit(node, {
    Node: (_, part) => {
      const isTagInComment = [part.comment, part.commentBefore].some((text) => /^[^\s-]/m.test(text ?? ''));
      if (isTagInComment || part.tag !== undefined || ('anchor' in part && part.anchor !== undefined)) isLost = true;
    },
  });
  return isLost;
}

/** リンクの定義の「[guide]: ./guide.md」は、リストをキーにした項目として読めるので、文字列のキーだけを認める。 */
function readItems(yaml: string): ReadonlyMap<string, Node | null> | null {
  if (COMMENTED_OUT_TAGS.test(yaml)) return new Map();
  // failsafe は、どの値も書かれた文字のまま読む。ほかの読み方では、2026 や 1.10 というタグが数になり、書き方が変わる
  const { contents, errors } = parseDocument(yaml, { schema: 'failsafe' });
  if (errors.length > 0 || !isMap(contents)) return null;
  const items = new Map<string, Node | null>();
  for (const { key, value } of contents.items) {
    if (!isScalar(key) || typeof key.value !== 'string') return null;
    items.set(key.value, isNode(value) ? value : null);
  }
  return items;
}
