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
const LEVEL_METAPHORS: Record<Level, string[]> = {
  highSummary: ['雲', 'cloud', '☁', '要約（雲）', 'summary (cloud)'],
  summary: ['凧', 'kite', '🪁'],
  userGoal: ['海面', 'sea level', '🌊'],
  subfunction: ['魚', 'fish', '🐟'],
  lowSubfunction: ['貝', 'clam', '🐚', 'サブ機能（貝）', 'subfunction (clam)'],
};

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
  const written = normalize(text);
  const matches = LEVEL_ORDER.flatMap((level) => [
    ...LEVEL_WORDS[level].map(normalize).filter((word) => written.startsWith(word)),
    ...LEVEL_METAPHORS[level].map(normalize).filter((word) => written.startsWith(word) && !continuesList(written.slice(word.length))),
  ].map((word) => ({ level, length: word.length })));
  // 「要約（雲）」は「要約」でも始まるので、長く一致した方を採る
  return matches.sort((a, b) => b.length - a.length)[0]?.level ?? null;
}

/** 「雲・凧」のように並べて書いてあれば、どちらのレベルかを言い切れない。 */
function continuesList(rest: string): boolean {
  return /^[・、,/~〜]/.test(rest);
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
  return text.normalize('NFKC').toLowerCase().replace(/[\s_-]/g, '');
}
