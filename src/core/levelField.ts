import { foldWidthAndCase } from './foldWidthAndCase';
import { LEVEL_ORDER, type Level } from './model';
import { LEVEL_METAPHORS, LEVEL_WORDS, normalize } from './vocabulary';

/**
 * レベルの欄を、段落か箇条書きの項目ごとに読む。
 * 句読点・コロン・かっこ・改行で区切り、先頭から、レベルの語だけの区切りが続くところまでを読む。後ろの説明には、ほかの UC のレベルや、業務の言葉の cloud が出てくることがある。
 * undecided は、違うレベルが並んでいて、どちらとも決められない欄。null は、レベルの名前もたとえも読み取れない欄。
 */
export function readLevelField(paragraphs: string[]): Level | 'undecided' | null {
  const levels = new Set(paragraphs.flatMap((paragraph, index) => statedLevels(leadingClauses(foldForClauses(paragraph), index === 0))));
  if (levels.size > 1) return 'undecided';
  const [level] = levels;
  return level ?? null;
}

type Term = { kind: 'name' | 'metaphor' | 'emoji'; level: Level } | { kind: 'conjunction' | 'filler' };
type Clause = Term[];

/** 違うレベルが並んでいれば、そのすべてを返す。 */
function statedLevels(clauses: Clause[]): Level[] {
  const names = levelsIn(clauses.flat(), ['name']);
  const metaphors = levelsIn(clauses.flat(), ['metaphor', 'emoji']);
  const joined = clauses.filter((terms) => terms.some(({ kind }) => kind === 'conjunction')).map((terms) => levelsIn(terms, ['name', 'metaphor', 'emoji']));
  const rivals = [names, metaphors, ...joined].find((levels) => levels.length > 1);
  if (rivals) return rivals;
  const [name] = names;
  const [metaphor] = metaphors;
  if (name === undefined || (metaphor !== undefined && LEVELS_TOLD_BY_METAPHOR[name] === metaphor)) return metaphors;
  return names;
}

function levelsIn(terms: Term[], kinds: Term['kind'][]): Level[] {
  return [...new Set(terms.flatMap((term) => ('level' in term && kinds.includes(term.kind) ? [term.level] : [])))];
}

function leadingClauses(text: string, isStartOfField: boolean): Clause[] {
  const read: Clause[] = [];
  for (const [clause] of text.matchAll(CLAUSE)) {
    const { terms, hasOtherWord } = readTerms(clause.replace(PARENTHESES, ' '));
    const isStart = isStartOfField && read.flat().length === 0;
    if (hasOtherWord) return [...read, beforeExplanation(terms, isStart)];
    read.push(terms);
    for (const [inside] of clause.matchAll(PARENTHESES)) read.push(...leadingClauses(inside.slice(1), isStart && terms.length === 0));
  }
  return read;
}

/**
 * 「要約に近い」「雲 会社全体の目的」のように、最初の区切りに説明が混ざる欄は、先頭の名前か、先頭に並ぶたとえを読む。
 * 絵文字は業務の言葉には使われないので、どの区切りでも、その手前までをレベルの語とみなす。
 */
function beforeExplanation(terms: Term[], isStart: boolean): Clause {
  const endOfEmoji = terms.findLastIndex(({ kind }) => kind === 'emoji') + 1;
  if (endOfEmoji > 0 || !isStart) return terms.slice(0, endOfEmoji);
  return terms[0]?.kind === 'name' ? terms.slice(0, 1) : terms;
}

/** ほかの語が混ざっていれば、その手前までを返す。 */
function readTerms(text: string): { terms: Term[]; hasOtherWord: boolean } {
  const terms: Term[] = [];
  let rest = text;
  while (rest !== '') {
    const found = TERMS.find(({ pattern }) => pattern.test(rest));
    if (!found && /^\p{L}/u.test(rest)) return { terms, hasOtherWord: true };
    if (found) terms.push(found.term);
    rest = rest.replace(found?.pattern ?? /^./su, '');
  }
  return { terms, hasOtherWord: false };
}

/** 折り返しで 2 行に分かれた user goal を、改行で区切らないようにする。 */
function foldForClauses(text: string): string {
  return foldWidthAndCase(text).replace(WRAPPED_NAME, (name) => name.replace(/\s+/g, ' '));
}

/** 「要約（雲）」のように、名前だけでは隣のレベルと見分けられない組。 */
const LEVELS_TOLD_BY_METAPHOR: Partial<Record<Level, Level>> = { summary: 'highSummary', subfunction: 'lowSubfunction' };

const PARENTHESES = /\([^()]*\)/g;
const CLAUSE = /(?:\([^()]*\)|[^()、。,.:;!?\n])+/g;
/** 「海面下」「雲海」のように、続けて書いた別の語の一部になっているたとえには当てない。 */
const END_OF_METAPHOR = String.raw`(?!(?!レベル|及び|又は|若しくは)[\p{Script=Han}\p{Script=Katakana}])`;

const TERMS: { pattern: RegExp; term: Term }[] = [
  ...LEVEL_ORDER.flatMap((level) => [
    ...toPatterns(LEVEL_METAPHORS[level].names, { kind: 'metaphor', level }, END_OF_METAPHOR),
    ...toPatterns([LEVEL_METAPHORS[level].emoji], { kind: 'emoji', level }),
    ...toPatterns(LEVEL_WORDS[level], { kind: 'name', level }),
  ]),
  ...toPatterns(['または', '又は', 'もしくは', '若しくは', 'あるいは', 'および', '及び', 'と', 'や', 'か', 'or', 'and'], { kind: 'conjunction' }),
  { pattern: /^[/・|&]/, term: { kind: 'conjunction' } },
  ...toPatterns(['レベル', 'level'], { kind: 'filler' }),
];

function toPatterns(words: string[], term: Term, end = ''): { pattern: RegExp; term: Term }[] {
  return words.map((word) => ({ pattern: new RegExp(`^${wordPattern(word)}${end}`, 'u'), term }));
}

/** 語の途中の空白・ハイフンと、英語の複数形を許す。 */
function wordPattern(word: string): string {
  return Array.from(normalize(word)).join(String.raw`[\s_\p{Pd}]*`) + (/[a-z]$/.test(word) ? 's?(?![a-z])' : '');
}

const WRAPPED_NAME = new RegExp(LEVEL_ORDER.flatMap((level) => [...LEVEL_WORDS[level], ...LEVEL_METAPHORS[level].names]).map(wordPattern).join('|'), 'gu');
