import { foldWidthAndCase } from '../foldWidthAndCase';
import type { FieldRole, Level } from '../model';
import { en } from './en';
import { ja } from './ja';

type HeadingRole = 'mainScenario' | 'extensions';

/** UC の読み取りに使う、1 つの言語の語。 */
export type Vocabulary = {
  fieldLabels: Record<FieldRole, string[]>;
  levelNames: Record<Level, string[]>;
  /** レベルの欄でだけ読む。ディレクトリでは、「魚」や cloud が業務領域の名前のことがある。 */
  levelMetaphors: Record<Level, string[]>;
  /** レベルの名前やたとえに添える語（「要約レベル」の「レベル」）。 */
  levelSuffixes: string[];
  /** レベルの欄で、2 つのレベルを並べる語。 */
  conjunctions: string[];
  headings: Record<HeadingRole, string[]>;
  /** 文中で、後ろにステップの番号が続く語。 */
  stepWords: string[];
  /** 文中で、後ろに拡張の番号が続く語。 */
  extensionWords: string[];
  /** UC の名前と、その UC の番号をつなぐ語（「UC-001 の拡張 2a」の「の」）。 */
  possessives: string[];
  /** 文中で、番号を並べる語。 */
  referenceConjunctions: string[];
};

/** 1 つの場所に複数の言語の UC が混ざりうるので、画面の言語によらず、いつも全部を引く。 */
export const VOCABULARIES: Vocabulary[] = [ja, en];

export function fieldRole(label: string): FieldRole | null {
  return lookUp(VOCABULARIES.map(({ fieldLabels }) => fieldLabels), normalize(label));
}

export function levelFromDirectory(name: string): Level | null {
  return lookUp(VOCABULARIES.map(({ levelNames }) => levelNames), normalize(name));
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
  return foldWidthAndCase(text).replace(/[\s_-]/g, '');
}
