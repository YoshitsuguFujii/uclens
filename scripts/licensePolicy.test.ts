import { expect, it } from 'vitest';
import { distributionConcern } from './licensePolicy';

it.each([
  ['Apache-2.0 で本文がある', 'Apache-2.0', true],
  ['GPL でないほうを選べて本文がある', 'MIT OR GPL-3.0', true],
  ['本文は無いが、標準の条文を載せているライセンスを選べる', 'Zlib OR Apache-2.0 OR MIT', false],
  ['本文は無いが、古い書き方の式で MIT を選べる', 'Unlicense/MIT', false],
  ['本文は無いが、両方とも標準の条文を載せている', 'BSD-3-Clause AND MIT', false],
])('%s依存には、懸念を挙げない', (_, license, hasLicenseText) => {
  expect(distributionConcern(license, hasLicenseText)).toBeNull();
});

it.each([
  ['ライセンスの表記が無い', undefined, true, 'ライセンスの表記が無い'],
  ['GPL だけの', 'GPL-3.0', true, 'ソースの公開などの条件がある'],
  ['EPL だけの', 'EPL-2.0', true, 'ソースの公開などの条件がある'],
  ['どれを選んでも GPL が付いてくる', '(MIT OR Apache-2.0) AND GPL-3.0', true, 'ソースの公開などの条件がある'],
  ['かっこの中のどれを選んでも GPL になる', '(GPL-2.0 OR GPL-3.0) AND MIT', true, 'ソースの公開などの条件がある'],
  ['本文も標準の条文も無い', 'ISC', false, 'ライセンスの本文が無い'],
  ['両方が要るのに片方の条文しか無い', 'MIT AND Unicode-3.0', false, 'ライセンスの本文が無い'],
  ['かっこが閉じていなくて読めない', '(MIT', true, 'ソースの公開などの条件がある'],
])('%s依存には、理由を返す', (_, license, hasLicenseText, concern) => {
  expect(distributionConcern(license, hasLicenseText)).toBe(concern);
});
