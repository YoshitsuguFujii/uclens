import { foldWidthAndCase } from './foldWidthAndCase';
import { LEVEL_ORDER, type Level } from './model';
import { normalize, VOCABULARIES, type Vocabulary } from './vocabulary/vocabulary';

/** undecided は、ディレクトリ名からもレベルを決めないように、レベルの語が無い null と分ける。 */
export function readLevelField(paragraphs: string[]): Level | 'undecided' | null {
  const phrases = paragraphs.flatMap((paragraph, index) => levelPhrasesIn(beforeExplanation(tokensOf(paragraph), index === 0)));
  const levels = new Set(phrases.flatMap(levelsOf));
  if (levels.size > 1) return 'undecided';
  const [level] = levels;
  return level ?? null;
}

type Term = { kind: 'name' | 'metaphor'; level: Level } | { kind: 'conjunction' | 'filler' | 'delimiter' | 'open' | 'close' | 'other' };
/** かっこの記号は、外側の深さとする。 */
type Token = Term & { word: string; parenthesisDepth: number };
/** 「要約（雲）」は、名前の「要約」とたとえの「雲」で 1 つ。 */
type LevelPhrase = { names: Level[]; nameWords: string[]; metaphors: Level[] };

/** 説明には、ほかの UC のレベルや、業務の言葉の cloud が出てくることがある。 */
function beforeExplanation(tokens: Token[], isStartOfField: boolean): Token[] {
  const read: Token[] = [];
  for (const clause of splitBefore(tokens, ({ kind, parenthesisDepth }) => kind === 'delimiter' && parenthesisDepth === 0)) {
    const isBeforeFirstLevel = isStartOfField && !read.some(isLevel);
    // 「海面、要約（凧）から呼ばれる」の要約と凧は、続きを見るまで、説明の中の語だと分からない
    if (!isBeforeFirstLevel && clause.some(({ kind, parenthesisDepth }) => kind === 'other' && parenthesisDepth === 0)) return read;
    for (const part of splitBefore(clause, ({ kind }) => kind === 'delimiter' || kind === 'open' || kind === 'close')) {
      const end = part.findIndex(({ kind }) => kind === 'other');
      if (end !== -1) return isBeforeFirstLevel && !read.some(isLevel) ? firstNameOrMetaphors(part.slice(0, end)) : read;
      read.push(...part);
    }
  }
  return read;
}

function firstNameOrMetaphors(tokens: Token[]): Token[] {
  const name = tokens.findIndex(({ kind }) => kind === 'name');
  if (name === -1) return tokens;
  if (tokens.slice(0, name).some(isLevel)) return tokens.slice(0, name);
  return tokens.slice(0, name + 1);
}

function levelPhrasesIn(tokens: Token[]): LevelPhrase[] {
  const phrases: LevelPhrase[] = [];
  for (const group of splitBefore(tokens, ({ kind, parenthesisDepth }) => kind === 'conjunction' || (kind === 'delimiter' && parenthesisDepth === 0))) {
    const names = levelsIn(group, 'name');
    const nameWords = group.flatMap(({ kind, word }) => (kind === 'name' ? [word] : []));
    const metaphors = levelsIn(group, 'metaphor');
    const previous = phrases.at(-1);
    // 「要約 / Summary（雲）」は、1 つのレベルを日本語と英語で書いている。「要約 / 要約（雲）」は、違うレベルを並べている
    if (previous && group[0]?.word === '/' && String(previous.names) === String(names) && !sharesLanguage(previous.nameWords, nameWords)) {
      previous.nameWords.push(...nameWords);
      previous.metaphors.push(...metaphors);
    } else phrases.push({ names, nameWords, metaphors });
  }
  return phrases;
}

function sharesLanguage(words: string[], others: string[]): boolean {
  const isEnglish = (word: string) => /[a-z]/.test(word);
  return words.some((word) => others.some((other) => isEnglish(word) === isEnglish(other)));
}

function levelsOf({ names, metaphors }: LevelPhrase): Level[] {
  if (names.length === 0 || new Set(metaphors).size > 1) return metaphors;
  const levels = [...names, ...metaphors];
  const adjoining = names.map((name) => ADJOINING_LEVELS[name]).find((level) => level && levels.includes(level));
  if (adjoining && levels.every((level) => level === adjoining || ADJOINING_LEVELS[level] === adjoining)) return [adjoining];
  return names;
}

/** 「要約（雲）」「サブ機能（細かすぎる）」のように、隣のレベルの名前に言葉を添えて表すレベル。 */
const ADJOINING_LEVELS: Partial<Record<Level, Level>> = { summary: 'highSummary', subfunction: 'lowSubfunction' };

function levelsIn(tokens: Token[], kind: 'name' | 'metaphor'): Level[] {
  return [...new Set(tokens.flatMap((token) => (token.kind === kind ? [token.level] : [])))];
}

function isLevel(token: Token): boolean {
  return 'level' in token;
}

function splitBefore(tokens: Token[], isStart: (token: Token) => boolean): Token[][] {
  const groups: Token[][] = [[]];
  for (const token of tokens) {
    if (isStart(token)) groups.push([]);
    groups.at(-1)?.push(token);
  }
  return groups;
}

function tokensOf(text: string): Token[] {
  const tokens: Token[] = [];
  let rest = foldWidthAndCase(text);
  let depth = 0;
  while (rest !== '') {
    const found = TERMS.find(({ pattern }) => pattern.test(rest));
    const [word = ''] = (found?.pattern ?? /^./su).exec(rest) ?? [];
    if (found?.term.kind === 'close') depth = Math.max(0, depth - 1);
    if (found) tokens.push({ ...found.term, word, parenthesisDepth: depth });
    if (found?.term.kind === 'open') depth += 1;
    rest = rest.slice(word.length);
  }
  return tokens;
}

const METAPHOR_EMOJI: Record<Level, string> = { highSummary: '☁', summary: '🪁', userGoal: '🌊', subfunction: '🐟', lowSubfunction: '🐚' };

const WORDS_AFTER_METAPHOR = VOCABULARIES.flatMap(({ levelSuffixes, conjunctions }) => [...levelSuffixes, ...conjunctions]);
/** 「海面下」「雲海」のように、続けて書いた別の語の一部になっているたとえには当てない。 */
const END_OF_METAPHOR = String.raw`(?!(?!${WORDS_AFTER_METAPHOR.join('|')})[\p{Script=Han}\p{Script=Katakana}])`;

const TERMS: { pattern: RegExp; term: Term }[] = [
  ...VOCABULARIES.flatMap(termsOf),
  ...LEVEL_ORDER.flatMap((level) => toPatterns([METAPHOR_EMOJI[level]], { kind: 'metaphor', level })),
  { pattern: /^[/・|&+~〜→]/, term: { kind: 'conjunction' } },
  { pattern: /^[、。,.:;!?\n]/, term: { kind: 'delimiter' } },
  { pattern: /^[([【〔]/, term: { kind: 'open' } },
  { pattern: /^[)\]】〕]/, term: { kind: 'close' } },
  { pattern: /^\p{L}/u, term: { kind: 'other' } },
];

function termsOf({ levelNames, levelMetaphors, levelSuffixes, conjunctions }: Vocabulary) {
  return [
    ...LEVEL_ORDER.flatMap((level) => [
      ...toPatterns(levelNames[level], { kind: 'name', level }),
      ...toPatterns(levelMetaphors[level], { kind: 'metaphor', level }, END_OF_METAPHOR),
    ]),
    ...toPatterns(conjunctions, { kind: 'conjunction' }),
    ...toPatterns(levelSuffixes, { kind: 'filler' }),
  ];
}

function toPatterns(words: string[], term: Term, end = ''): { pattern: RegExp; term: Term }[] {
  return words.map((word) => ({ pattern: new RegExp(`^${wordPattern(word)}${end}`, 'u'), term }));
}

/** 語の途中の空白・ハイフン・折り返しと、英語の複数形を許す。 */
function wordPattern(word: string): string {
  return Array.from(normalize(word)).join(String.raw`[\s_\p{Pd}]*`) + (/[a-z]$/.test(word) ? 's?(?![a-z])' : '');
}
