import { foldWidthAndCase } from './foldWidthAndCase';
import { LEVEL_ORDER, type Level } from './model';
import { JAPANESE_AND_ENGLISH, languageOfLabel, normalize, VOCABULARIES, type Vocabulary } from './vocabulary/vocabulary';

export type WrittenLevel = { label: string; paragraphs: string[] };

/** undecided は、ディレクトリ名からもレベルを決めないように、レベルの語が無い null と分ける。 */
export function readLevelField({ label, paragraphs }: WrittenLevel): Level | 'undecided' | null {
  return readWith(languageOfLabel(label) === 'other' ? ALL_PATTERNS : JAPANESE_AND_ENGLISH_PATTERNS, paragraphs);
}

/** 英語の項目名は、ほかの言語の UC でも使う（ドイツ語の「Level: Anwenderziel」など）。 */
export function readForeignLevelUnderEnglishLabel({ label, paragraphs }: WrittenLevel): Level | 'undecided' | null {
  return languageOfLabel(label) === 'english' ? readWith(ALL_PATTERNS, paragraphs) : null;
}

function readWith(patterns: Pattern[], paragraphs: string[]): Level | 'undecided' | null {
  const phrases = paragraphs.flatMap((paragraph, index) => levelPhrasesIn(beforeExplanation(tokensOf(paragraph, patterns), index === 0)));
  const levels = new Set(phrases.flatMap(levelsOf));
  if (levels.size > 1) return 'undecided';
  const [level] = levels;
  return level ?? null;
}

type Term = { kind: 'name' | 'metaphor'; level: Level } | { kind: 'conjunction' | 'filler' | 'delimiter' | 'open' | 'close' | 'other' };
type Pattern = { pattern: RegExp; term: Term };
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
    // 「要約 / Summary（雲）」は、1 つのレベルを 2 つの言語で書いている。「要約 / 要約（雲）」は、違うレベルを並べている
    if (previous && group[0]?.word === '/' && String(previous.names) === String(names) && !sharesLanguage(previous.nameWords, nameWords)) {
      previous.nameWords.push(...nameWords);
      previous.metaphors.push(...metaphors);
    } else phrases.push({ names, nameWords, metaphors });
  }
  return phrases;
}

function sharesLanguage(words: string[], others: string[]): boolean {
  return VOCABULARIES.some((vocabulary) => [words, others].every((side) => side.some((word) => isLevelName(word, vocabulary))));
}

function isLevelName(word: string, { levelNames }: Vocabulary): boolean {
  return Object.values(levelNames).flat().some((name) => new RegExp(`^${wordPattern(name)}$`, 'u').test(word));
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

function tokensOf(text: string, patterns: Pattern[]): Token[] {
  const tokens: Token[] = [];
  let rest = foldWidthAndCase(text);
  let depth = 0;
  while (rest !== '') {
    const found = patterns.find(({ pattern }) => pattern.test(rest));
    const [word = ''] = (found?.pattern ?? /^./su).exec(rest) ?? [];
    if (found?.term.kind === 'close') depth = Math.max(0, depth - 1);
    if (found) tokens.push({ ...found.term, word, parenthesisDepth: depth });
    if (found?.term.kind === 'open') depth += 1;
    rest = rest.slice(word.length);
  }
  return tokens;
}

const METAPHOR_EMOJI: Record<Level, string> = { highSummary: '☁', summary: '🪁', userGoal: '🌊', subfunction: '🐟', lowSubfunction: '🐚' };

/** 「海面下」「雲海」のように、続けて書いた別の語の一部になっているたとえには当てない。 */
const endOfMetaphorBefore = (followingWords: string[]) => String.raw`(?!(?!${followingWords.join('|')})[\p{Script=Han}\p{Script=Katakana}\p{Script=Hangul}])`;

const PATTERNS_IN_ANY_LANGUAGE: Pattern[] = [
  ...LEVEL_ORDER.flatMap((level) => toPatterns([METAPHOR_EMOJI[level]], { kind: 'metaphor', level })),
  { pattern: /^[/・|&+~〜→]/, term: { kind: 'conjunction' } },
  { pattern: /^[、。,.:;!?\n]/, term: { kind: 'delimiter' } },
  { pattern: /^[([【〔]/, term: { kind: 'open' } },
  { pattern: /^[)\]】〕]/, term: { kind: 'close' } },
  { pattern: /^\p{L}/u, term: { kind: 'other' } },
];

const JAPANESE_AND_ENGLISH_PATTERNS = patternsIn(JAPANESE_AND_ENGLISH);
const ALL_PATTERNS = patternsIn(VOCABULARIES);

function patternsIn(vocabularies: Vocabulary[]): Pattern[] {
  const endOfMetaphor = endOfMetaphorBefore(vocabularies.flatMap(({ levelFillers, levelConjunctions }) => [...levelFillers, ...levelConjunctions]));
  // 長い語から当てる。「Subfunción inferior」を「Subfunción」と読まないため
  const patterns = vocabularies.flatMap((vocabulary) => patternsOf(vocabulary, endOfMetaphor)).sort((a, b) => b.length - a.length);
  return [...patterns, ...PATTERNS_IN_ANY_LANGUAGE];
}

function patternsOf({ levelNames, levelMetaphors, levelFillers, levelConjunctions }: Vocabulary, endOfMetaphor: string) {
  return [
    ...LEVEL_ORDER.flatMap((level) => [
      ...toPatterns(levelNames[level], { kind: 'name', level }),
      ...toPatterns(levelMetaphors[level], { kind: 'metaphor', level }, endOfMetaphor),
    ]),
    ...toPatterns(levelConjunctions, { kind: 'conjunction' }),
    ...toPatterns(levelFillers, { kind: 'filler' }),
  ];
}

function toPatterns(words: string[], term: Term, end = ''): { pattern: RegExp; term: Term; length: number }[] {
  // 「Resumen (US nube)」の us を、並べる語の u の複数形としない
  const suffix = term.kind === 'conjunction' ? '' : 's?';
  return words.map((word) => ({ pattern: new RegExp(`^${wordPattern(word, suffix)}${end}`, 'u'), term, length: normalize(word).length }));
}

function wordPattern(word: string, latinSuffix = 's?'): string {
  const letters = Array.from(normalize(word)).join(String.raw`[\s_\p{Pd}]*`);
  return /\p{Script=Latin}$/u.test(word) ? String.raw`${letters}${latinSuffix}(?!\p{Script=Latin})` : letters;
}
