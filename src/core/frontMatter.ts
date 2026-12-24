import { parse } from 'yaml';
import { parseMarkdown } from './mdast';
import type { TagPath } from './model';
import { USE_CASE_ID } from './numbering';
import { readTag, withoutSameTags } from './tags';

/** text は、開きと閉じの --- を含む、書かれたままの行。 */
export type FrontMatter =
  | { kind: 'absent' }
  | { kind: 'read'; text: string; tags: TagPath[] }
  | { kind: 'unreadable'; text: string };

export function readFrontMatter(source: string): FrontMatter {
  const [text, yaml] = BLOCK.exec(source) ?? [];
  if (text === undefined || yaml === undefined) return { kind: 'absent' };
  const items = readItems(yaml);
  const tags = items && readTags(items);
  const [fromTags] = FROM_TAGS.exec(yaml) ?? [];
  const searched = fromTags ?? yaml;
  if (BODY_LIST.test(searched) || hasBodyHeading(searched, source.slice(text.length))) return { kind: 'absent' };
  if (tags) return { kind: 'read', text, tags };
  const isMeantAsItems = items !== null || fromTags !== undefined || STARTS_WITH_KEY.test(yaml);
  return isMeantAsItems ? { kind: 'unreadable', text } : { kind: 'absent' };
}

/**
 * 区切り線で始まる文書や、閉じの --- を忘れた文書では、次の区切り線までに本文が入る。YAML は、その見出しをコメントとして読むので、本文が画面から消える。
 * コメントとみなすのは、すぐ後ろに続きがあるときと、題名が別にあって、後ろに項目しか無いとき。UC の題名の形なら、いつも見出しとみなす。
 */
function hasBodyHeading(yaml: string, rest: string): boolean {
  return [...yaml.matchAll(HASH_LINE)].some(({ 0: line, index }) => {
    const following = yaml.slice(index + line.length);
    if (USE_CASE_TITLE.test(line)) return true;
    if (!/^(?:\n[ \t]*\n|\s*$)/.test(following)) return false;
    return !hasTitle(rest) || !/^\s*(?:$|[^\s#-][^\n]*:)/.test(following);
  });
}

function hasTitle(markdown: string): boolean {
  return parseMarkdown(markdown).children.some((node) => node.type === 'heading' && node.depth === 1);
}

/** 本文の行番号が変わらないように、Front Matter の行数を保つ。 */
export function bodySource(source: string, frontMatter: FrontMatter): string {
  switch (frontMatter.kind) {
    case 'absent':
      return source;
    case 'read':
      return frontMatter.text.replace(/.+/g, '') + source.slice(frontMatter.text.length);
    case 'unreadable':
      // Markdown のままだと、--- が区切り線や見出しの下線に、# のコメントが題名になる。字下げして、書かれた文字のまま出るコードにする
      return frontMatter.text.replace(/^/gm, '    ') + source.slice(frontMatter.text.length);
  }
}

const BLOCK = /^---[ \t]*\n(?![ \t]*\n|---)(.*?)\n---[ \t]*(?=\n|$)/s;
/** YAML として読めなくても、タグを書こうとした行は分かる。tags より前にある # の行は、見出しではなくコメントとみなす。 */
const FROM_TAGS = /^tags[ \t]*[:：].*/ms;
const HASH_LINE = /^#{1,6}[ \t].*$/gm;
const USE_CASE_TITLE = new RegExp(String.raw`^#[ \t]+${USE_CASE_ID}(?![\w-])`);
/** YAML は、「1. 注意: 下書き」を項目に読む。 */
const BODY_LIST = /^(?:\+|\d+[.)])[ \t]/m;
const STARTS_WITH_KEY = /^(?:[ \t]*(?:#[^\n]*)?\n)*[^\s#\->|*`[{].*?:(?:\s|$)/;

function readTags(items: ReadonlyMap<string, unknown>): TagPath[] | null {
  // 値を書かずに「tags:」とだけある行は、空の文字列になる
  const tags = items.get('tags') ?? '';
  if (tags === '') return [];
  if (!Array.isArray(tags) || !tags.every((tag) => typeof tag === 'string')) return null;
  return withoutSameTags(tags.map(readTag).filter((tag) => tag.length > 0));
}

/** リンクの定義の「[guide]: ./guide.md」は、リストをキーにした項目として読めるので、文字列のキーだけを認める。 */
function readItems(yaml: string): ReadonlyMap<string, unknown> | null {
  const content = parseYaml(yaml);
  return content instanceof Map && [...content.keys()].every((key) => typeof key === 'string') ? content : null;
}

function parseYaml(yaml: string): unknown {
  try {
    // failsafe は、どの値も書かれた文字のまま読む。ほかの読み方では、2026 や 1.10 というタグが数になり、書き方が変わる
    return parse(yaml, { schema: 'failsafe', mapAsMap: true, logLevel: 'error' });
  } catch {
    return null;
  }
}
