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
  if (text === undefined || yaml === undefined) return { kind: 'absent' };
  const items = readItems(yaml);
  const tags = items && readTags(items);
  const [fromTags] = FROM_TAGS.exec(yaml) ?? [];
  const searched = fromTags ?? yaml;
  const isCommentRatherThanHeading = items !== null && TITLE.test(source.slice(text.length));
  if ((BODY_HEADING.test(searched) && !isCommentRatherThanHeading) || BODY_LIST.test(searched)) return { kind: 'absent' };
  if (tags) return { kind: 'read', text, tags };
  const isMeantAsItems = items !== null || fromTags !== undefined || STARTS_WITH_KEY.test(yaml);
  return isMeantAsItems ? { kind: 'unreadable', text } : { kind: 'absent' };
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
/**
 * 区切り線で始まる文書や、閉じの --- を忘れた文書では、次の区切り線までに本文が入る。YAML は、見出しをコメントに、「1. 注意: 下書き」を項目に読む。
 * すぐ後ろに項目が続く # の行は、YAML のコメントなので、後ろが空いている # の行だけを見出しとみなす。
 */
const BODY_HEADING = /(?:^|\n)#{1,6}[ \t][^\n]*(?:\n[ \t]*\n|\n?$)/;
const BODY_LIST = /^(?:\+|\d+[.)])[ \t]/m;
/** 題名が後ろにあれば、間にある # の行は題名ではない。 */
const TITLE = /^#[ \t]/m;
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
