import { describe, expect, it } from 'vitest';
import { LEVEL_ORDER, type UnparsedReason } from '../core/model';
import { parseUseCase } from '../core/testing';
import { MESSAGES, pickLanguage } from './messages';

it.each([
  ['日本語', ['ja-JP', 'en-JP'], 'ja'],
  ['英語', ['en-GB', 'ja'], 'en'],
  ['地域の無いタグ', ['ja'], 'ja'],
  ['大文字のタグ', ['JA-jp'], 'ja'],
  ['対応していない言語が先にあっても、次に読みたい言語', ['fr-FR', 'ja-JP', 'en-US'], 'ja'],
  ['対応していない言語だけなら、英語', ['fr-FR', 'ko'], 'en'],
  ['オブジェクトがもとから持つ名前と同じでも、英語', ['constructor'], 'en'],
  ['何も分からなければ、英語', [], 'en'],
])('表示する言語を、読みたい順の言語から選ぶ: %s', (_, preferred, language) => {
  expect(pickLanguage(preferred)).toBe(language);
});

describe('上位の UC で下位を呼ぶ番号を、数に合わせた呼び名で、それぞれの言語で書く', () => {
  it.each([
    ['ステップが 1 つ', { steps: ['2'], extensions: [] }, 'ステップ 2', 'Step 2'],
    ['ステップが 2 つ以上', { steps: ['2', '4'], extensions: [] }, 'ステップ 2・4', 'Steps 2, 4'],
    ['拡張が 2 つ以上', { steps: [], extensions: ['2a1', '*a1'] }, '拡張 2a1・*a1', 'Exts. 2a1, *a1'],
    ['ステップと拡張', { steps: ['2'], extensions: ['3a'] }, 'ステップ 2、拡張 3a', 'Step 2; Ext. 3a'],
    ['無い', { steps: [], extensions: [] }, '', ''],
  ])('%s', (_, numbers, japanese, english) => {
    expect(MESSAGES.ja.callingNumbers(numbers)).toBe(japanese);
    expect(MESSAGES.en.callingNumbers(numbers)).toBe(english);
  });
});

it.each<[UnparsedReason, string, string]>([
  [{ kind: 'noSteps' }, '番号の付いたステップが無い', 'there are no numbered steps'],
  [{ kind: 'noExtensions' }, '番号の付いた拡張が無い', 'there are no numbered extensions'],
  [{ kind: 'repeatedStep', number: '2' }, 'ステップ 2 が 2 回以上ある', 'step 2 appears more than once'],
  [{ kind: 'repeatedExtension', id: '2a' }, '2a が 2 回以上ある', '2a appears more than once'],
  [{ kind: 'missingBranch', id: '2a1', branch: '2a' }, '2a1 の元になる 2a が無い', '2a1 has no 2a to belong to'],
  [{ kind: 'unreadableNumber', number: '2〜3' }, '番号「2〜3」を読み取れない行がある', 'a line has the number “2〜3”, which cannot be read'],
  [{ kind: 'paragraphBetweenNumbers' }, '番号の並びの途中に、別の段落がある', 'another paragraph comes between the numbered lines'],
  [{ kind: 'commentInNumbers' }, '番号の並びに、コメントが混ざっている', 'there is a comment among the numbered lines'],
  [{ kind: 'unclosedCodeBlock' }, 'コードブロックの始まりと終わりを読み取れない', 'the start and end of a code block cannot be determined'],
])('読み取れなかった理由 %o を、それぞれの言語の文にする', (reason, japanese, english) => {
  expect(MESSAGES.ja.unparsedReason(reason)).toBe(japanese);
  expect(MESSAGES.en.unparsedReason(reason)).toBe(english);
});

it.each(['ja', 'en'] as const)('画面に出るレベルの名前とたとえは、レベルの欄に書いても、そのレベルとして読める: %s', (language) => {
  for (const level of LEVEL_ORDER) {
    const { name, metaphor } = MESSAGES[language].levels[level];
    for (const written of [name, metaphor]) expect(parseUseCase(`# UC-010: 荷上げを頼む\n\n- レベル: ${written}`).level, written).toBe(level);
  }
});

it('英語の件数は、1 件のときだけ単数で書く', () => {
  const { matchCount, filteredUseCases, filteredSupportingDocuments } = MESSAGES.en;

  expect([matchCount(1), matchCount(2)]).toEqual(['1 match', '2 matches']);
  expect([filteredUseCases(0, 1), filteredUseCases(1, 12)]).toEqual(['0 of 1 use case', '1 of 12 use cases']);
  expect(filteredSupportingDocuments(1, 3)).toBe('1 of 3 supporting documents');
});
