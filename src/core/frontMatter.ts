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
  if (text === undefined || yaml === undefined || !STARTS_WITH_KEY.test(yaml)) return { kind: 'absent' };
  const tags = readTags(yaml);
  return tags === null ? { kind: 'unreadable', text } : { kind: 'read', text, tags };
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

const BLOCK = /^---[ \t]*\n(.*?)\n---[ \t]*(?=\n|$)/s;
/** 区切り線で始まり、次の区切り線までに見出しや箇条書きがある文書と見分ける。 */
const STARTS_WITH_KEY = /^(?:#.*\n)*[^\s#\->|*`].*?:(?:\s|$)/;

function readTags(yaml: string): TagPath[] | null {
  const content = parseYaml(yaml);
  if (typeof content !== 'object' || content === null) return null;
  // 値を書かずに「tags:」とだけある行は、空の文字列になる
  const tags = 'tags' in content ? content.tags : '';
  if (tags === '') return [];
  if (!Array.isArray(tags) || !tags.every((tag) => typeof tag === 'string')) return null;
  return withoutSameTags(tags.map(readTag).filter((tag) => tag.length > 0));
}

function parseYaml(yaml: string): unknown {
  try {
    // failsafe は、どの値も書かれた文字のまま読む。ほかの読み方では、2026 や 1.10 というタグが数になり、書き方が変わる
    return parse(yaml, { schema: 'failsafe', logLevel: 'error' });
  } catch {
    return null;
  }
}
