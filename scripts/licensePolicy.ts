/** 本文を持たない依存のために、同梱するファイルの末尾に載せる条文。 */
const STANDARD_LICENSES = ['MIT', 'BSD-3-Clause', 'MPL-2.0'];

/** 配布してよいと言い切れない依存なら、その理由を返す。 */
export function distributionConcern(license: string | null | undefined, hasLicenseText: boolean): string | null {
  if (!license) return 'ライセンスの表記が無い';
  if (/GPL|EPL/.test(license) && !/\bOR\b/.test(license)) return 'ソースの公開などの条件がある';
  if (!hasLicenseText && !STANDARD_LICENSES.some((standard) => license.split(/[\s/()]+/).includes(standard))) return 'ライセンスの本文が無い';
  return null;
}
