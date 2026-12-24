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

/** undecided は、2 つのたとえが並んでいて、どちらとも決められない欄。null は、レベルが書かれていない欄。 */
export function levelFromText(text: string): Level | 'undecided' | null {
  const value = statedLevel(foldWidthAndCase(text).trim());
  const [metaphor = null, ...others] = LEVEL_ORDER.filter((level) => {
    const { names, emoji } = LEVEL_METAPHORS[level];
    return value.includes(emoji) || names.some((name) => normalize(value).includes(normalize(name)));
  });
  if (others.length > 0) return 'undecided';
  const named = lookUp(LEVEL_WORDS, (words) => words.some((word) => withoutSymbols(value).startsWith(word)));
  return metaphor !== null && (named === null || LEVELS_TOLD_BY_METAPHOR[named] === metaphor) ? metaphor : named;
}

/** レベルの名前で始まれば、「要約（雲）」までを読む。後ろの説明には、ほかの UC のレベルや、業務の言葉の cloud が出てくることがある。 */
function statedLevel(text: string): string {
  if (hasOnlyLevelTerms(text)) return text;
  const [name] = FIRST_NAME.exec(text) ?? [];
  if (name === undefined) return FIRST_METAPHOR.test(text) ? text : '';
  const [gloss = ''] = /^\s*(?:\([^()]*\)|\p{Extended_Pictographic})/u.exec(text.slice(name.length)) ?? [];
  return hasOnlyLevelTerms(gloss) ? name + gloss : name;
}

function hasOnlyLevelTerms(text: string): boolean {
  return ONLY_LEVEL_TERMS.test(withoutSymbols(text));
}

function withoutSymbols(text: string): string {
  return text.replace(/[^\p{L}]/gu, '');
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

const LEVEL_NAMES = Object.values(LEVEL_WORDS).flat();
const METAPHOR_NAMES = Object.values(LEVEL_METAPHORS).flatMap(({ names }) => names);
const ONLY_LEVEL_TERMS = new RegExp(`^(?:${[...LEVEL_NAMES, ...METAPHOR_NAMES].map(normalize).join('|')}|レベル|level|または|もしくは|あるいは|の|いずれか|どちらか|および|及び|と|や|か|or|and)*$`);

const EMOJIS = String.raw`(?:\p{Extended_Pictographic}\uFE0F?\s*)`;
const FIRST_NAME = new RegExp(`^${EMOJIS}*(?:${anyOf(LEVEL_NAMES)})`, 'u');

/** 「海面下の作業」の海面のように、続けて書いた語の一部になっているたとえには当てない。 */
const FIRST_METAPHOR = new RegExp(String.raw`^(?:${EMOJIS}+|(?:${anyOf(METAPHOR_NAMES)})(?:\s*(?:レベル|level))?(?!\p{L}))`, 'u');

function anyOf(words: string[]): string {
  return words.join('|').replaceAll(' ', String.raw`[\s_-]*`);
}
