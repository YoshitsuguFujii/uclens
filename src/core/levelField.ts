import { foldWidthAndCase } from './foldWidthAndCase';
import { LEVEL_ORDER, type Level } from './model';
import { LEVEL_METAPHORS, LEVEL_WORDS, normalize } from './vocabulary';

/** undecided は、ディレクトリ名からもレベルを決めないように、何も書かれていない null と分ける。 */
export function readLevelField(paragraphs: string[]): Level | 'undecided' | null {
  const statements = paragraphs.flatMap((paragraph, index) => statementsIn(beforeExplanation(tokensOf(paragraph), index === 0)));
  const levels = new Set(mergeSameNames(statements).flatMap(levelsOf));
  if (levels.size > 1) return 'undecided';
  const [level] = levels;
  return level ?? null;
}

type Term = { kind: 'name' | 'metaphor' | 'emoji'; level: Level } | { kind: 'conjunction' | 'filler' | 'delimiter' | 'open' | 'close' | 'other' };
/** depth は、かっこの深さ。かっこの記号は、外側の深さとする。 */
type Token = Term & { depth: number };
/** 1 つのレベルを指す語の集まり。「要約（雲）」は、名前の「要約」とたとえの「雲」で 1 つ。 */
type Statement = { names: Level[]; metaphors: Level[] };

/** 説明には、ほかの UC のレベルや、業務の言葉の cloud が出てくることがある。 */
function beforeExplanation(tokens: Token[], isStartOfField: boolean): Token[] {
  const read: Token[] = [];
  for (const clause of splitBefore(tokens, ({ kind, depth }) => kind === 'delimiter' && depth === 0)) {
    const isFirst = isStartOfField && !read.some(isLevel);
    // 「海面、要約（凧）から呼ばれる」の要約と凧は、続きを見るまで、説明の中の語だと分からない
    if (!isFirst && clause.some(({ kind, depth }) => kind === 'other' && depth === 0)) return read;
    // 絵文字は、「☁️会社全体の目的」のように続けて書いても、後ろの語の一部にならない
    for (const part of splitBefore(clause, (token, previous) => PART_STARTS.includes(token.kind) || previous?.kind === 'emoji')) {
      const end = part.findIndex(({ kind }) => kind === 'other');
      if (end !== -1) return isFirst && !read.some(isLevel) ? firstNameOrMetaphors(part.slice(0, end)) : read;
      read.push(...part);
    }
  }
  return read;
}

const PART_STARTS: Term['kind'][] = ['delimiter', 'open', 'close'];

function firstNameOrMetaphors(tokens: Token[]): Token[] {
  const name = tokens.findIndex(({ kind }) => kind === 'name');
  if (name === -1) return tokens;
  return tokens.slice(0, name).some(isLevel) ? tokens.slice(0, name) : tokens.slice(0, name + 1);
}

function statementsIn(tokens: Token[]): Statement[] {
  const groups = splitBefore(tokens, ({ kind, depth }) => (kind === 'delimiter' || kind === 'conjunction') && depth === 0);
  return groups.map((group) => ({ names: levelsIn(group, ['name']), metaphors: levelsIn(group, ['metaphor', 'emoji']) }));
}

/** 「要約 / Summary（雲）」のように、1 つのレベルを 2 つの言葉で書いた欄がある。 */
function mergeSameNames(statements: Statement[]): Statement[] {
  const merged: Statement[] = [];
  for (const { names, metaphors } of statements) {
    const same = merged.find((statement) => String(statement.names) === String(names));
    if (same) same.metaphors = [...new Set([...same.metaphors, ...metaphors])];
    else merged.push({ names, metaphors });
  }
  return merged;
}

/** 違うレベルを指していれば、そのすべてを返す。 */
function levelsOf({ names, metaphors }: Statement): Level[] {
  if (names.length === 0 || metaphors.length > 1) return metaphors;
  const levels = [...names, ...metaphors];
  const adjoining = names.map((name) => ADJOINING_LEVELS[name]).find((level) => level && levels.includes(level));
  if (adjoining && levels.every((level) => level === adjoining || ADJOINING_LEVELS[level] === adjoining)) return [adjoining];
  return names;
}

/** 「要約（雲）」「サブ機能（細かすぎる）」のように、隣のレベルの名前に言葉を添えて表すレベル。 */
const ADJOINING_LEVELS: Partial<Record<Level, Level>> = { summary: 'highSummary', subfunction: 'lowSubfunction' };

function levelsIn(tokens: Token[], kinds: Term['kind'][]): Level[] {
  return [...new Set(tokens.flatMap((token) => ('level' in token && kinds.includes(token.kind) ? [token.level] : [])))];
}

function isLevel(token: Token): boolean {
  return 'level' in token;
}

function splitBefore(tokens: Token[], isStart: (token: Token, previous: Token | undefined) => boolean): Token[][] {
  const groups: Token[][] = [[]];
  tokens.forEach((token, index) => {
    if (isStart(token, tokens[index - 1])) groups.push([]);
    groups.at(-1)?.push(token);
  });
  return groups;
}

function tokensOf(text: string): Token[] {
  const tokens: Token[] = [];
  let rest = foldWidthAndCase(text);
  let depth = 0;
  while (rest !== '') {
    const found = TERMS.find(({ pattern }) => pattern.test(rest));
    if (found?.term.kind === 'close') depth = Math.max(0, depth - 1);
    if (found) tokens.push({ ...found.term, depth });
    if (found?.term.kind === 'open') depth += 1;
    rest = rest.replace(found?.pattern ?? /^./su, '');
  }
  return tokens;
}

/** 「海面下」「雲海」のように、続けて書いた別の語の一部になっているたとえには当てない。 */
const END_OF_METAPHOR = String.raw`(?!(?!レベル|及び|又は|若しくは)[\p{Script=Han}\p{Script=Katakana}])`;

const TERMS: { pattern: RegExp; term: Term }[] = [
  ...LEVEL_ORDER.flatMap((level) => [
    ...toPatterns(LEVEL_WORDS[level], { kind: 'name', level }),
    ...toPatterns(LEVEL_METAPHORS[level].names, { kind: 'metaphor', level }, END_OF_METAPHOR),
    ...toPatterns([LEVEL_METAPHORS[level].emoji], { kind: 'emoji', level }),
  ]),
  ...toPatterns(['または', '又は', 'もしくは', '若しくは', 'あるいは', 'および', '及び', 'と', 'や', 'か', 'or', 'and'], { kind: 'conjunction' }),
  ...toPatterns(['レベル', 'level'], { kind: 'filler' }),
  { pattern: /^[/・|&]/, term: { kind: 'conjunction' } },
  { pattern: /^[、。,.:;!?\n]/, term: { kind: 'delimiter' } },
  { pattern: /^\(/, term: { kind: 'open' } },
  { pattern: /^\)/, term: { kind: 'close' } },
  { pattern: /^\p{L}/u, term: { kind: 'other' } },
];

function toPatterns(words: string[], term: Term, end = ''): { pattern: RegExp; term: Term }[] {
  return words.map((word) => ({ pattern: new RegExp(`^${wordPattern(word)}${end}`, 'u'), term }));
}

/** 語の途中の空白・ハイフン・折り返しと、英語の複数形を許す。 */
function wordPattern(word: string): string {
  return Array.from(normalize(word)).join(String.raw`[\s_\p{Pd}]*`) + (/[a-z]$/.test(word) ? 's?(?![a-z])' : '');
}
