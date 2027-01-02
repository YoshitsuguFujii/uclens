import type { ExtensionLine } from './model';

export const USE_CASE_ID = String.raw`[A-Za-z][A-Za-z_]*-?\d+`;

/** 題名の中の、UC の番号と名前の区切り。 */
export const END_OF_USE_CASE_ID = String.raw`(?:\s*[:：.．]\s*|\s+)`;

/** UC の番号から数字を除いた、番号の付け方（UC-012 なら UC）。 */
export function useCasePrefix(id: string): string {
  return id.replace(/-?\d+$/, '').toUpperCase();
}

/** 主成功シナリオの番号か * のあとに、条件（英字）とステップ（数字）が交互に続く。 */
const EXTENSION_ID_WITHOUT_RANGE = String.raw`(?:\*|\d+)[A-Za-z](?:\d+[A-Za-z])*\d*`;

/** 2-5a のように、主成功シナリオの番号が - の範囲のものも含む。 */
export const EXTENSION_ID = String.raw`(?:\d+-(?=\d))?${EXTENSION_ID_WITHOUT_RANGE}`;

/** - で番号を区切る式には、これを使う。EXTENSION_ID では 1-2a の読み方が 2 通りになり、並んだ数に対して、調べる組み合わせが指数的に増える。 */
export const NUMBER_WITHOUT_RANGE = String.raw`(?:${EXTENSION_ID_WITHOUT_RANGE}|\d+)`;

/** 番号を並べるか、範囲を示す文字。 */
export const NUMBER_SEPARATORS = '・〜～~–';

/** 番号の後ろの、行の中身との区切り。半角の後ろに英数字が続くものは、小数・日付・時刻・ファイル名とみなす。 */
export const endOfNumber = (halfWidth: string, fullWidth: string) => String.raw`(?:[${fullWidth}]|[${halfWidth}](?![\dA-Za-z]))`;

const NUMBERS = String.raw`${NUMBER_WITHOUT_RANGE}(?:\s*[${NUMBER_SEPARATORS}、,-]\s*(?:${NUMBER_WITHOUT_RANGE}|[A-Za-z]\d*))*`;
const NUMBERED_LINE = new RegExp(String.raw`^\s*(?:\*\*|__)?\\?(${NUMBERS})(?:\*\*|__)?${endOfNumber('.):', '．）：')}`);
/** 「2a へ戻る。」「2b.txt に残す。」のような文の続きと見分けるため、条件の書き方（: で終わる）のときだけ、番号とみなす。 */
const CONDITION_WITH_UNCLEAR_NUMBER = new RegExp(
  String.raw`^\s*(?:\*\*|__)?\\?(${EXTENSION_ID})(?:\*\*|__)?[\s.):].*[:：](?:\*\*|__)?\s*$`,
);
const MARKDOWN_LIST_ITEM = /^\s*\d+[.)](?:\s|$)/;

/** ステップか拡張の番号らしく始まるのに、1 つの番号とは言い切れない行の、その番号の部分。 */
export function unreadableNumber(line: string): string | null {
  if (MARKDOWN_LIST_ITEM.test(line)) return null;
  const [, number = null] = NUMBERED_LINE.exec(line) ?? CONDITION_WITH_UNCLEAR_NUMBER.exec(line) ?? [];
  return number;
}

/** 全部を「1.」と書き、通し番号にするのを表示に任せる流儀。 */
export function isAutoNumbered(numbers: string[]): boolean {
  return numbers.every((number) => number === '1');
}

export function hasInvalidRange(extensionId: string): boolean {
  const [, first, last] = /^(\d+)-(\d+)/.exec(extensionId) ?? [];
  return first !== undefined && Number(first) >= Number(last);
}

export function describeExtensionId(id: string): Pick<ExtensionLine, 'kind' | 'anchor' | 'branch' | 'depth'> {
  const parts = id.match(/\*|\d+(?:-\d+)?|[A-Za-z]/g) ?? [];
  const [steps = '', condition = ''] = parts;
  return {
    kind: parts.length % 2 === 0 ? 'condition' : 'step',
    anchor: steps.replace(/-\d+$/, ''),
    branch: steps + condition,
    depth: parts.length - 2,
  };
}

export function groupNumbers(numbers: string[]): { steps: string[]; extensions: string[] } {
  const steps = numbers.filter((number) => /^\d+$/.test(number));
  return { steps, extensions: numbers.filter((number) => !steps.includes(number)) };
}
