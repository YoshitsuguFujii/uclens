import { expect, it } from 'vitest';
import { distributionConcern } from './licensePolicy';

it.each([
  ['本文のある依存', 'Apache-2.0', true],
  ['GPL とほかのライセンスから選べる依存', 'MIT OR GPL-3.0', true],
  ['本文が無くても、標準の条文を載せているライセンスの依存', 'Zlib OR Apache-2.0 OR MIT', false],
])('%sは、配布してよい', (_, license, hasLicenseText) => {
  expect(distributionConcern(license, hasLicenseText)).toBeNull();
});

it.each([
  ['ライセンスの表記が無い依存', undefined, true, 'ライセンスの表記が無い'],
  ['GPL だけの依存', 'GPL-3.0', true, 'ソースの公開などの条件がある'],
  ['EPL だけの依存', 'EPL-2.0', true, 'ソースの公開などの条件がある'],
  ['本文も標準の条文も無い依存', 'ISC', false, 'ライセンスの本文が無い'],
])('%sは、理由を挙げて止める', (_, license, hasLicenseText, concern) => {
  expect(distributionConcern(license, hasLicenseText)).toBe(concern);
});
