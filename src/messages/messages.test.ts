import { describe, expect, it } from 'vitest';
import { LEVEL_ORDER, type UnparsedReason } from '../core/model';
import { parseUseCase } from '../core/testing';
import { MESSAGES, pickLanguage } from './messages';

it.each([
  ['日本語', ['ja-JP', 'en-JP'], 'ja'],
  ['英語', ['en-GB', 'ja'], 'en'],
  ['地域の無いタグ', ['ja'], 'ja'],
  ['大文字のタグ', ['JA-jp'], 'ja'],
  ['対応していない言語が先にあっても、次に読みたい言語', ['it-IT', 'ja-JP', 'en-US'], 'ja'],
  ['対応していない言語だけなら、英語', ['it-IT', 'ru'], 'en'],
  ['中国本土の中国語は、簡体字', ['zh-CN'], 'zh-Hans'],
  ['シンガポールの中国語は、簡体字', ['zh-SG'], 'zh-Hans'],
  ['文字の種類も地域も無い中国語は、簡体字', ['zh'], 'zh-Hans'],
  ['文字の種類が簡体字', ['zh-Hans-CN'], 'zh-Hans'],
  ['地域が香港でも、文字の種類が簡体字なら、簡体字', ['zh-Hans-HK'], 'zh-Hans'],
  ['台湾の中国語は、繁体字', ['zh-TW'], 'zh-Hant'],
  ['香港の中国語は、繁体字', ['zh-HK'], 'zh-Hant'],
  ['マカオの中国語は、繁体字', ['zh-MO'], 'zh-Hant'],
  ['文字の種類が繁体字', ['zh-Hant'], 'zh-Hant'],
  ['文字の種類と地域のある繁体字', ['zh-Hant-TW'], 'zh-Hant'],
  ['地域が中国本土でも、文字の種類が繁体字なら、繁体字', ['zh-Hant-CN'], 'zh-Hant'],
  ['韓国語', ['ko-KR'], 'ko'],
  ['メキシコのスペイン語', ['es-MX'], 'es'],
  ['フランス語', ['fr-CA'], 'fr'],
  ['ドイツ語', ['de-DE'], 'de'],
  ['ブラジルのポルトガル語', ['pt-BR'], 'pt'],
  ['ポルトガルのポルトガル語', ['pt-PT'], 'pt'],
  ['オブジェクトがもとから持つ名前と同じでも、英語', ['constructor'], 'en'],
  ['何も分からなければ、英語', [], 'en'],
])('表示する言語を、読みたい順の言語から選ぶ: %s', (_, preferred, language) => {
  expect(pickLanguage(preferred)).toBe(language);
});

describe('上位の UC で下位を呼ぶ番号を、日本語と英語の、数に合わせた呼び名で書く', () => {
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

it.each([
  ['es', 'Paso 2', 'Pasos 2, 4'],
  ['fr', 'Étape 2', 'Étapes 2, 4'],
  ['de', 'Schritt 2', 'Schritte 2, 4'],
  ['pt', 'Passo 2', 'Passos 2, 4'],
] as const)('上位の UC で下位を呼ぶステップの呼び名は、1 つなら単数、2 つ以上なら複数で書く: %s', (language, one, several) => {
  const { callingNumbers } = MESSAGES[language];

  expect(callingNumbers({ steps: ['2'], extensions: [] })).toBe(one);
  expect(callingNumbers({ steps: ['2', '4'], extensions: [] })).toBe(several);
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
])('読み取れなかった理由 %o を、日本語と英語の文にする', (reason, japanese, english) => {
  expect(MESSAGES.ja.unparsedReason(reason)).toBe(japanese);
  expect(MESSAGES.en.unparsedReason(reason)).toBe(english);
});

it.each([
  ['zh-Hans', '没有2a1所属的2a'],
  ['zh-Hant', '沒有2a1所屬的2a'],
  ['ko', '2a1의 상위 항목 2a 없음'],
  ['es', 'falta 2a, a la que pertenece 2a1'],
  ['fr', 'l’extension 2a, dont dépend 2a1, est absente'],
  ['de', 'die Erweiterung 2a, zu der 2a1 gehört, fehlt'],
  ['pt', 'falta 2a, a que 2a1 pertence'],
] as const)('元になる条件が無い理由の文で、無い条件と、それを元にする番号を取り違えない: %s', (language, sentence) => {
  expect(MESSAGES[language].unparsedReason({ kind: 'missingBranch', id: '2a1', branch: '2a' })).toBe(sentence);
});

it.each([['ja', 'レベル'], ['en', 'Level'], ['zh-Hans', '级别'], ['zh-Hant', '層級'], ['ko', '수준'], ['es', 'Nivel'], ['fr', 'Niveau'], ['de', 'Ebene'], ['pt', 'Nível']] as const)('画面に出るレベルの名前とたとえは、同じ言語の項目名の欄に書いても、そのレベルとして読める: %s', (language, label) => {
  for (const level of LEVEL_ORDER) {
    const { name, metaphor } = MESSAGES[language].levels[level];
    for (const written of [name, metaphor]) expect(parseUseCase(`# UC-010: 荷上げを頼む\n\n- ${label}: ${written}`).level, written).toBe(level);
  }
});

it('英語の件数は、1 件のときだけ単数で書く', () => {
  const { matchCount, filteredUseCases, filteredSupportingDocuments } = MESSAGES.en;

  expect([matchCount(1), matchCount(2)]).toEqual(['1 match', '2 matches']);
  expect([filteredUseCases(0, 1), filteredUseCases(1, 12)]).toEqual(['0 of 1 use case', '1 of 12 use cases']);
  expect(filteredSupportingDocuments(1, 3)).toBe('1 of 3 supporting documents');
});

it.each([
  ['es', ['1 coincidencia', '2 coincidencias'], ['0 de 1 caso de uso', '1 de 12 casos de uso'], ['0 de 1 documento de apoyo', '1 de 3 documentos de apoyo']],
  ['fr', ['1 résultat', '2 résultats'], ['0 cas d’utilisation sur 1', '1 cas d’utilisation sur 12'], ['0 document annexe sur 1', '1 document annexe sur 3']],
  ['de', ['1 Treffer', '2 Treffer'], ['0 von 1 Use Case', '1 von 12 Use Cases'], ['0 von 1 Begleitdokument', '1 von 3 Begleitdokumenten']],
  ['pt', ['1 resultado', '2 resultados'], ['0 de 1 caso de uso', '1 de 12 casos de uso'], ['0 de 1 documento de apoio', '1 de 3 documentos de apoio']],
] as const)('件数は、数に合わせて、その言語の単数と複数を書き分ける: %s', (language, matches, useCases, supportingDocuments) => {
  const { matchCount, filteredUseCases, filteredSupportingDocuments } = MESSAGES[language];

  expect([matchCount(1), matchCount(2)]).toEqual(matches);
  expect([filteredUseCases(0, 1), filteredUseCases(1, 12)]).toEqual(useCases);
  expect([filteredSupportingDocuments(0, 1), filteredSupportingDocuments(1, 3)]).toEqual(supportingDocuments);
});

it('ドイツ語の、残りのタグを出すボタンは、1 件のときだけ単数で書く', () => {
  const { showMoreTags } = MESSAGES.de;

  expect([showMoreTags(1), showMoreTags(2)]).toEqual(['1 weiteres anzeigen', '2 weitere anzeigen']);
});

it('フランス語の補助資料の件数は、出している件数が 2 件以上なら複数で書く', () => {
  expect(MESSAGES.fr.filteredSupportingDocuments(2, 3)).toBe('2 documents annexes sur 3');
});
