import { foldWidthAndCase } from './foldWidthAndCase';
import { LEVEL_ORDER, type FieldRole, type Level } from './model';

const FIELD_LABELS: Record<FieldRole, string[]> = {
  level: ['レベル', '目的レベル', 'ゴールレベル', 'level', 'goal level'],
  primaryActor: ['主アクター', 'プライマリアクター', 'primary actor'],
  secondaryActor: ['二次アクター', 'セカンダリアクター', '支援アクター', 'secondary actor', 'secondary actors', 'supporting actor', 'supporting actors'],
  scope: ['スコープ', 'scope'],
  upperUseCase: ['上位の UC', '上位 UC', '上位のユースケース', '上位ユースケース', 'parent use case'],
  lowerUseCase: ['下位の UC', '下位 UC', '下位のユースケース', '下位ユースケース', 'child use cases'],
};

const LEVEL_WORDS: Record<Level, string[]> = {
  highSummary: ['非常に粗い要約', 'very high summary', 'very high level summary'],
  summary: ['要約', 'summary'],
  userGoal: ['ユーザー目的', 'ユーザ目的', 'ユーザーゴール', 'user goal'],
  subfunction: ['サブ機能', 'サブファンクション', 'subfunction'],
  lowSubfunction: ['下位のサブ機能', 'さらに下位のサブ機能', '細かすぎる', 'lower subfunction', 'too low'],
};

/** レベルの欄でだけ読む。ディレクトリでは、「魚」や cloud が業務領域の名前のことがある。 */
const LEVEL_METAPHORS: Record<Level, { names: string[]; emoji: string }> = {
  highSummary: { names: ['雲', 'cloud'], emoji: '☁' },
  summary: { names: ['凧', 'kite'], emoji: '🪁' },
  userGoal: { names: ['海面', 'sea level'], emoji: '🌊' },
  subfunction: { names: ['魚', 'fish'], emoji: '🐟' },
  lowSubfunction: { names: ['貝', 'clam'], emoji: '🐚' },
};

/** 「要約（雲）」のように、名前だけでは隣のレベルと見分けられない組。 */
const LEVELS_TOLD_BY_METAPHOR: Partial<Record<Level, Level>> = { summary: 'highSummary', subfunction: 'lowSubfunction' };

const HEADINGS = {
  mainScenario: ['主成功シナリオ', '基本フロー', 'main success scenario', 'basic flow'],
  extensions: ['拡張', '代替フロー', 'extensions'],
};

/** 文中で、後ろにステップの番号が続く語。 */
export const STEP_WORD = String.raw`ステップ|(?<![\w-])[Ss]teps?`;

/** 文中で、後ろに拡張の番号が続く語。 */
export const EXTENSION_WORD = '拡張|[Ee]xtensions?';

export function fieldRole(label: string): FieldRole | null {
  return lookUp(FIELD_LABELS, (words) => words.includes(normalize(label)));
}

/**
 * 2 つ目からの文は、レベルの語だけならレベルの候補、ほかの語があれば説明とみなす。
 * undecided は、違うレベルが並んでいて、どちらとも決められない欄。null は、レベルの名前もたとえも読み取れない欄。
 */
export function levelFromTexts(texts: string[]): Level | 'undecided' | null {
  const candidates = texts
    .map(readLevelTerms)
    .filter(({ explanation }, index) => index === 0 || !/\p{L}/u.test(explanation))
    .flatMap((read) => read.candidates);
  const metaphors = new Set(candidates.flatMap((candidate) => candidate.metaphors));
  const levels = new Set(candidates.map(levelOfCandidate).filter((level) => level !== null));
  if (metaphors.size > 1 || levels.size > 1) return 'undecided';
  const [level] = levels;
  return level ?? null;
}

/** 「または」などで区切った 1 つ分。 */
type LevelCandidate = { name: Level | null; metaphors: Level[] };
type LevelTerm = { kind: 'name' | 'metaphor'; level: Level } | { kind: 'conjunction' | 'filler' };

function levelOfCandidate({ name, metaphors: [metaphor] }: LevelCandidate): Level | null {
  return metaphor !== undefined && (name === null || LEVELS_TOLD_BY_METAPHOR[name] === metaphor) ? metaphor : name;
}

/** 先頭から、レベルの語が続くところまでを読む。後ろの説明には、ほかの UC のレベルや、業務の言葉の cloud が出てくることがある。 */
function readLevelTerms(text: string): { candidates: LevelCandidate[]; explanation: string } {
  let candidate: LevelCandidate = { name: null, metaphors: [] };
  const candidates = [candidate];
  let rest = foldWidthAndCase(text);
  while (true) {
    const found = nextLevelTerm(rest);
    if (!found || startsExplanation(found, candidate, candidates)) return { candidates, explanation: rest };
    const { term } = found;
    if (term.kind === 'conjunction' || (term.kind === 'name' && !canBeNamed(candidate, term.level))) {
      candidate = { name: null, metaphors: [] };
      candidates.push(candidate);
    }
    if (term.kind === 'name') candidate.name = term.level;
    if (term.kind === 'metaphor') candidate.metaphors.push(term.level);
    rest = found.after;
  }
}

function startsExplanation(found: FoundTerm, candidate: LevelCandidate, candidates: LevelCandidate[]): boolean {
  const { term, symbols } = found;
  if (term.kind === 'name') return !canBeNamed(candidate, term.level) && !/[/・]/.test(symbols);
  return term.kind === 'metaphor' && (isNamedWithoutMetaphor(candidates) || symbols.includes(')')) && isInPhrase(found);
}

/** 「海面、要約（凧）から呼ばれる」の「要約」のように、書かれたたとえと合わない名前は、同じ候補の名前ではない。 */
function canBeNamed({ name, metaphors }: LevelCandidate, level: Level): boolean {
  return name === null && metaphors.every((metaphor) => metaphor === level || LEVELS_TOLD_BY_METAPHOR[level] === metaphor);
}

function isNamedWithoutMetaphor(candidates: LevelCandidate[]): boolean {
  return candidates.some(({ name }) => name !== null) && candidates.every(({ metaphors }) => metaphors.length === 0);
}

/** symbols は、語の前にある、読み飛ばした記号と空白。 */
type FoundTerm = { symbols: string; term: LevelTerm; word: string; after: string };

function nextLevelTerm(text: string): FoundTerm | null {
  const [symbols = ''] = SYMBOLS.exec(text) ?? [];
  if (SENTENCE_END.test(symbols)) return null;
  const rest = text.slice(symbols.length);
  for (const { pattern, term } of LEVEL_TERMS) {
    const [word] = pattern.exec(rest) ?? [];
    if (word !== undefined) return { symbols, term, word, after: rest.slice(word.length) };
  }
  return null;
}

/** 「要約、雲を見る」の「雲」や、「Summary: cloud migration」の cloud は、たとえではなく業務の言葉。 */
function isInPhrase({ word, after }: FoundTerm): boolean {
  const phrase = /^[a-z]/.test(word) ? /^(?:\s+|[\p{Pd}_])?\p{L}/u : /^\p{L}/u;
  return phrase.test(after) && !isFollowedByLevel(after);
}

function isFollowedByLevel(text: string): boolean {
  const next = nextLevelTerm(text);
  return next !== null && (next.term.kind !== 'conjunction' || isFollowedByLevel(next.after));
}

export function levelFromDirectory(name: string): Level | null {
  return lookUp(LEVEL_WORDS, (words) => words.includes(normalize(name)));
}

export function headingRole(heading: string): keyof typeof HEADINGS | null {
  const words = normalize(heading.normalize('NFKC').replace(/^\d+(?:\.\d+)*(?:[.):]|(?=\s))/, ''));
  return lookUp(HEADINGS, (candidates) => candidates.includes(words));
}

function lookUp<Key extends string>(table: Record<Key, string[]>, matches: (words: string[]) => boolean): Key | null {
  for (const key in table) {
    if (matches(table[key].map(normalize))) return key;
  }
  return null;
}

function normalize(text: string): string {
  return foldWidthAndCase(text).replace(/[\s_-]/g, '');
}

const IN_WORD = String.raw`[\s_\p{Pd}]*`;
const END_OF_ENGLISH = '(?![a-z])';
/** 「海面下」「雲海」「fishing」のように、続けて書いた別の語の一部になっているたとえには当てない。 */
const END_OF_METAPHOR = String.raw`(?!(?!レベル|及び|又は|若しくは)[\p{Script=Han}\p{Script=Katakana}]|[a-z])`;

const LEVEL_TERMS: { pattern: RegExp; term: LevelTerm }[] = [
  ...LEVEL_ORDER.flatMap((level) => [
    ...levelTerms(LEVEL_WORDS[level], { kind: 'name', level }),
    ...levelTerms(LEVEL_METAPHORS[level].names, { kind: 'metaphor', level }, END_OF_METAPHOR),
    ...levelTerms([LEVEL_METAPHORS[level].emoji], { kind: 'metaphor', level }),
  ]),
  ...levelTerms(['または', '又は', 'もしくは', '若しくは', 'あるいは', 'および', '及び', 'と', 'や', 'か'], { kind: 'conjunction' }),
  ...levelTerms(['or', 'and'], { kind: 'conjunction' }, END_OF_ENGLISH),
  ...levelTerms(['レベル'], { kind: 'filler' }),
  ...levelTerms(['level'], { kind: 'filler' }, END_OF_ENGLISH),
];

function levelTerms(words: string[], term: LevelTerm, end = ''): { pattern: RegExp; term: LevelTerm }[] {
  return words.map((word) => ({ pattern: new RegExp(`^${Array.from(normalize(word)).join(IN_WORD)}${end}`, 'u'), term }));
}

const LEVEL_EMOJI = Object.values(LEVEL_METAPHORS).map(({ emoji }) => emoji).join('|');
const SYMBOLS = new RegExp(String.raw`^(?:(?!${LEVEL_EMOJI})\P{L})*`, 'u');
const SENTENCE_END = /。|\.\s|\n/;
