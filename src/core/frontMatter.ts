import { parse } from 'yaml';
import type { TagPath } from './model';
import { readTag, withoutSameTags } from './tags';

/** text は、開きと閉じの --- を含む、書かれたままの行。 */
export type FrontMatter =
  | { kind: 'absent' }
  | { kind: 'read'; text: string; tags: TagPath[] }
  | { kind: 'unreadable'; text: string };

export function readFrontMatter(source: string): FrontMatter {
  const [text, yaml] = BLOCK.exec(source) ?? [];
  if (text === undefined || yaml === undefined || includesBody(yaml)) return { kind: 'absent' };
  const items = readItems(yaml);
  const tags = items && readTags(items, yaml);
  if (tags) return { kind: 'read', text, tags };
  const isMeantAsItems = items !== null || TAGS_KEY.test(yaml) || STARTS_WITH_KEY.test(yaml);
  return isMeantAsItems ? { kind: 'unreadable', text } : { kind: 'absent' };
}

/** 区切り線で始まる文書や、閉じの --- を忘れた文書では、次の区切り線までに本文が入る。YAML は、本文の見出しをコメントとして読むので、Front Matter とみなすと画面から消える。 */
function includesBody(yaml: string): boolean {
  return BLANK_LINE.test(yaml) || USE_CASE_TITLE.test(yaml) || BODY_LIST.test(yaml);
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
const BLANK_LINE = /^[ \t]*$/m;
/** 「# v2: 追加」のようなコメントに当てないように、UC のほかの番号は、ハイフンのあるものだけを題名とみなす。 */
const USE_CASE_TITLE = /^ {0,3}#[ \t]+(?:UC-?|[a-z][a-z_]*-)\d+[ \t]*[:：.．]/im;
/** YAML は、「1. 注意: 下書き」を項目に読む。 */
const BODY_LIST = /^(?:\+|\d+[.)])[ \t]/m;
/** YAML として読めなくても、タグを書こうとした行は分かる。 */
const TAGS_KEY = /^[ \t]*tags[ \t]*[:：]/m;
const STARTS_WITH_KEY = /^(?:[ \t]*#[^\n]*\n)*\{?\s*[^\s#\->|*`[].*?:(?:\s|$)/;
/** コメントだけの中身は、区切り線に挟まれた見出しと見分けられないので、tags の行があるときだけ Front Matter とみなす。 */
const COMMENTED_OUT_TAGS = /^(?:#.*\n)*#[ \t]*tags[ \t]*:.*(?:\n#.*)*$/;

/** 「tags: #貸出」は # から後ろがコメントに、「tags: !food」は !food が値の型の指定になり、どちらも値が無くなる。 */
const TAG_READ_AS_SYNTAX = /^[ \t]*(["']?)tags\1[ \t]*:(?:\s|#[ \t].*\n)*(?:#\S|!\S)/m;

function readTags(items: ReadonlyMap<string, unknown>, yaml: string): TagPath[] | null {
  // 「tags:["荷上げ: 夏"]」は、「tags:["荷上げ」という名前の項目になる
  if ([...items.keys()].some((key) => /^tags[:：]/.test(key))) return null;
  // 値を書かずに「tags:」とだけある行は、空の文字列になる
  const tags = items.get('tags') ?? '';
  if (tags === '') return TAG_READ_AS_SYNTAX.test(yaml) ? null : [];
  // 「- #貸出」は、# から後ろがコメントになり、空の文字列になる
  if (!Array.isArray(tags) || !tags.every((tag) => typeof tag === 'string' && tag !== '')) return null;
  return withoutSameTags(tags.map(readTag).filter((tag) => tag.length > 0));
}

/** リンクの定義の「[guide]: ./guide.md」は、リストをキーにした項目として読めるので、文字列のキーだけを認める。 */
function readItems(yaml: string): ReadonlyMap<string, unknown> | null {
  if (COMMENTED_OUT_TAGS.test(yaml)) return new Map();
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
