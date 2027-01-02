import { foldWidthAndCase } from '../foldWidthAndCase';
import type { FieldRole, Level } from '../model';
import { de } from './de';
import { en } from './en';
import { es } from './es';
import { fr } from './fr';
import { ja } from './ja';
import { ko } from './ko';
import { pt } from './pt';
import { zhHans } from './zh-Hans';
import { zhHant } from './zh-Hant';

type HeadingRole = 'mainScenario' | 'extensions';

export type Vocabulary = {
  fieldLabels: Record<FieldRole, string[]>;
  levelNames: Record<Level, string[]>;
  /** レベルの欄でだけ読む。ディレクトリでは、「魚」や cloud が業務領域の名前のことがある。 */
  levelMetaphors: Record<Level, string[]>;
  /** レベルの名前やたとえに添える語（「要約レベル」の「レベル」、「niveau nuage」の niveau）。 */
  levelFillers: string[];
  levelConjunctions: string[];
  headings: Record<HeadingRole, string[]>;
  /** 文中で、後ろにステップの番号が続く語。 */
  stepWords: string[];
  /** 文中で、後ろに拡張の番号が続く語。 */
  extensionWords: string[];
  /** UC の名前と、その UC の番号をつなぐ語（「UC-001 の拡張 2a」の「の」）。 */
  ownerSuffixes: string[];
  /** 「paso 2 de UC-001」のように、同じ文で番号の後ろに出てくる UC を、つなぐ語を問わず、その番号の UC かもしれないとみなす言語か。 */
  anyLaterUseCaseMayOwnNumber: boolean;
  /** 文中で、番号を並べる語。 */
  referenceConjunctions: string[];
};

/** 1 つの場所に複数の言語の UC が混ざりうるので、画面の言語によらず、全部を引く。レベルの欄とディレクトリ名は例外。 */
export const VOCABULARIES: Vocabulary[] = [ja, en, zhHans, zhHant, ko, es, fr, de, pt];

/** ほかの言語の語を混ぜると、「ユーザー目的（概要）」のような、日本語と英語の普通の言葉の読み方が変わる。 */
export const JAPANESE_AND_ENGLISH = [ja, en];

export type LabelLanguage = 'japanese' | 'english' | 'other';

export function languageOfLabel(label: string): LabelLanguage {
  const isIn = (vocabulary: Vocabulary) => lookUp([vocabulary.fieldLabels], normalize(label)) !== null;
  if (isIn(ja)) return 'japanese';
  return isIn(en) ? 'english' : 'other';
}

export function fieldRole(label: string): FieldRole | null {
  return lookUp(VOCABULARIES.map(({ fieldLabels }) => fieldLabels), normalize(label));
}

/** ほかの言語の名前は読まない。「概要」や resumen は、概要の資料を置くディレクトリの名前でもある。 */
export function levelFromDirectory(name: string): Level | null {
  return lookUp(JAPANESE_AND_ENGLISH.map(({ levelNames }) => levelNames), normalize(name));
}

export function headingRole(heading: string): HeadingRole | null {
  const words = normalize(heading.normalize('NFKC').replace(/^\d+(?:\.\d+)*(?:[.):]|(?=\s))/, ''));
  return lookUp(VOCABULARIES.map(({ headings }) => headings), words);
}

function lookUp<Key extends string>(tables: Record<Key, string[]>[], word: string): Key | null {
  for (const table of tables) {
    for (const key in table) {
      if (table[key].some((candidate) => normalize(candidate) === word)) return key;
    }
  }
  return null;
}

export function normalize(text: string): string {
  return foldWidthAndCase(text).replace(/[\s_-]/g, '').replaceAll('’', "'");
}
