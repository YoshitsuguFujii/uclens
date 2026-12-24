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
const LEVEL_METAPHORS: Record<Level, { name: string; emoji: string }> = {
  highSummary: { name: '雲|cloud', emoji: '☁' },
  summary: { name: '凧|kite', emoji: '🪁' },
  userGoal: { name: String.raw`海面|sea[\s_-]?level`, emoji: '🌊' },
  subfunction: { name: '魚|fish', emoji: '🐟' },
  lowSubfunction: { name: '貝|clam', emoji: '🐚' },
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

export function levelFromText(text: string): Level | null {
  const searched = separated(text);
  const [metaphor = null, ...others] = LEVEL_ORDER.filter((level) => metaphorPattern(level).test(searched));
  if (others.length > 0) return null;
  const written = normalize(text.replace(/^[\s\p{Extended_Pictographic}\uFE0F]+/u, ''));
  const named = lookUp(LEVEL_WORDS, (words) => words.some((word) => written.startsWith(word)));
  if (named === null) return metaphor !== null && metaphorPattern(metaphor, '^\\s*').test(searched) ? metaphor : null;
  return metaphor !== null && LEVELS_TOLD_BY_METAPHOR[named] === metaphor ? metaphor : named;
}

/** 「海面下」や「貝殻」のように、ほかの語の一部になっている文字には当てない。 */
function metaphorPattern(level: Level, before = ''): RegExp {
  const { name, emoji } = LEVEL_METAPHORS[level];
  return new RegExp(String.raw`${before}(?:${emoji}|(?<!\p{L})(?:${name})(?:レベル)?(?!\p{L}))`, 'u');
}

/** 「雲と凧」を、「雲」と「凧」に分ける。 */
function separated(text: string): string {
  return foldWidthAndCase(text).replace(/または|もしくは|[とやか]/g, ' ');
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
