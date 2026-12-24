import { describe, expect, it } from 'vitest';
import { readFrontMatter } from './frontMatter';
import { parseDocument } from './parseDocument';
import { parseUseCase } from './testing';
import { buildWorkspace } from './workspace';

const USE_CASE = '# UC-010: 荷上げを頼む\n\n- レベル: 要約\n\n## 主成功シナリオ\n\n1. 小屋番は、荷上げを頼む。\n\n## 拡張\n\n2a1. 日程が無い。';
const withFrontMatter = (yaml: string, body = USE_CASE) => `---\n${yaml}\n---\n${body}`;

describe('タグの書き方', () => {
  it.each([
    ['行ごとに並べる', 'tags:\n  - 荷上げ\n  - Food', [['荷上げ'], ['Food']]],
    ['字下げせずに並べる', 'tags:\n- 荷上げ\n- Food', [['荷上げ'], ['Food']]],
    ['[ ] の中に並べる', 'tags: [荷上げ, Food]', [['荷上げ'], ['Food']]],
    ['引用符で囲む', `tags: ["荷上げ: 夏", 'Food']`, [['荷上げ: 夏'], ['Food']]],
    ['1 つだけ', 'tags: [荷上げ]', [['荷上げ']]],
    ['数字や、数字に見える値', 'tags: [2026, 1.10]', [['2026'], ['1.10']]],
    ['ほかの項目やコメントの後ろ', '# 分類\ntitle: 荷上げ\ntags: [荷上げ]', [['荷上げ']]],
    ['コメントと空行の後ろ', '# 分類\n\ntags: [荷上げ]', [['荷上げ']]],
    ['コメントの前', 'tags: [荷上げ]\n# 状態\nstatus: 下書き', [['荷上げ']]],
    ['前後を空けたコメントの前', 'tags: [荷上げ]\n\n# 状態\n\nstatus: 下書き', [['荷上げ']]],
    ['前を空けた、末尾のコメントの前', 'tags: [荷上げ]\n\n# status: 下書き', [['荷上げ']]],
    ['値が無い', 'tags:', []],
    ['空のリスト', 'tags: []', []],
    ['tags の項目が無い', 'title: 荷上げ', []],
  ])('%s', (_, yaml, tags) => {
    expect(readFrontMatter(withFrontMatter(yaml))).toMatchObject({ kind: 'read', tags });
  });

  it('全角と半角、大文字と小文字だけが違うタグを、最初の書き方で 1 つにまとめる', () => {
    expect(readFrontMatter(withFrontMatter('tags: [ＡＰＩ, 荷上げ, api, API]'))).toMatchObject({ tags: [['ＡＰＩ'], ['荷上げ']] });
  });

  it.each([
    ['/ で区切ると、上の階層から並べた部分になる', '機能/予約/変更', [['機能', '予約', '変更']]],
    ['全角の / でも区切る', '機能／予約', [['機能', '予約']]],
    ['部分の前後の空白は除き、中の空白は残す', ' 機能 / front desk ', [['機能', 'front desk']]],
    ['先頭と末尾の / は無いものとする', '/機能/予約/', [['機能', '予約']]],
    ['続いた / や、間が空白だけの / は 1 つとみなす', '機能// /予約', [['機能', '予約']]],
    ['/ と空白だけなら、タグとして扱わない', ' / ／ ', []],
  ])('%s', (_, tag, tags) => {
    expect(readFrontMatter(withFrontMatter(`tags: ["${tag}"]`))).toMatchObject({ kind: 'read', tags });
  });

  it('階層のあるタグも、文字や / の書き方の違いだけなら 1 つにまとめ、親のタグとは分ける', () => {
    expect(readFrontMatter(withFrontMatter('tags: [機能/ＡＰＩ, 機能 ／ api/, 機能]'))).toMatchObject({ tags: [['機能', 'ＡＰＩ'], ['機能']] });
  });

  it.each([
    ['コメントと空行の後ろに tags があり、本文に題名が無い', '# 分類\n\ntags: [荷上げ]', '大人は 9000 円。'],
    ['すぐ後ろに項目の続くコメントがあり、本文に題名が無い', 'tags: [荷上げ]\n# 状態\nstatus: 下書き', '大人は 9000 円。'],
    ['後ろにコメントと空行があり、本文の題名を下線で書いた', 'tags: [荷上げ]\n\n# 状態\n\nstatus: 下書き', '聞き取り\n==='],
  ])('%s文書からも読む', (_, yaml, body) => {
    expect(readFrontMatter(withFrontMatter(yaml, body))).toMatchObject({ kind: 'read', tags: [['荷上げ']] });
  });

  it.each([
    ['見出しの後ろに箇条書きが続くときは、本文に題名があっても', '- 起動する', '# 付録'],
    ['見出しの後ろに項目が続くときも、本文に題名が無ければ', '担当: 小屋番', '```sh\n# 記録\n```'],
  ])('閉じの --- を忘れた補助資料で、%s、書かれたままにする', (_, following, rest) => {
    const text = `---\ntags:\n- 運用\n\n# 手順\n\n${following}\n\n---\n\n${rest}`;

    expect(readFrontMatter(text)).toEqual({ kind: 'absent' });
  });

  it('UC でない文書からも読む', () => {
    expect(parseDocument({ path: 'notes.md', text: withFrontMatter('tags: [荷上げ]', '# 聞き取り') })).toMatchObject({
      kind: 'document',
      title: '聞き取り',
      tags: [['荷上げ']],
    });
  });

  it('BOM と CRLF のあるファイルからも読む', () => {
    expect(parseUseCase(`\uFEFF${withFrontMatter('tags: [荷上げ]')}`.replaceAll('\n', '\r\n')).tags).toEqual([['荷上げ']]);
  });
});

it.each([
  ['Front Matter が無い', USE_CASE],
  ['--- で閉じていない', '---\ntags: [荷上げ]\n\n# UC-010: 荷上げを頼む\n\n- レベル: 要約'],
  ['先頭の行から始まっていない', `\n${withFrontMatter('tags: [荷上げ]')}`],
  ['区切り線で始まり、見出しと箇条書きの後ろにも区切り線がある', `---\n${USE_CASE}\n\n---\n\n- 備考: 無し`],
  ['区切り線の次に空行がある', `---\n\n作成: 小屋番\n\n---\n\n${USE_CASE}`],
  ['区切り線に挟まれた中に、tags の項目が無く、題名と本文がある', `---\n作成: 小屋番\n\n${USE_CASE}\n\n---\n本文`],
  ['区切り線に挟まれた中に、1 行の注記と題名だけがある', '---\n作成: 小屋番\n\n# UC-010: 荷上げを頼む\n\n---\n- レベル: 要約'],
  ['tags の後ろの --- を忘れ、本文の後ろに区切り線がある', `---\ntags: [荷上げ]\n\n${USE_CASE}\n\n---\n\n備考`],
  ['tags の後ろの --- を忘れ、続く属性の一覧までがタグのリストに見える', '---\ntags:\n- 荷上げ\n\n# UC-010: 荷上げを頼む\n\n- レベル: 要約\n\n---\n\n備考'],
  ['tags の後ろの --- を忘れ、題名の後ろに「項目: 値」の行が続く', '---\ntags: [荷上げ]\n\n# UC-010: 荷上げを頼む\n\nレベル: 要約\n\n---\n\n- レベル: 要約'],
  ['tags の後ろの --- を忘れ、題名のすぐ後ろに区切り線がある', '---\ntags: [荷上げ]\n\n# UC-010: 荷上げを頼む\n---\n\n- レベル: 要約'],
  ['tags の後ろの --- を忘れ、本文の箇条書きまでがタグのリストに見える', '---\ntags:\n- 荷上げ\n\n# UC-010: 荷上げを頼む\n\n- 夏\n- 冬\n\n---\n\n## 主成功シナリオ\n\n1. 頼む。'],
  ['tags の後ろの --- を忘れ、題名の前に空行が無い', '---\ntags:\n- 荷上げ\n# UC-010: 荷上げを頼む\n\n- 夏\n---\n\n- レベル: 要約'],
  ['tags の後ろの --- を忘れ、後ろの本文にも見出し 1 がある', '---\ntags: [荷上げ]\n\n# UC-010: 荷上げを頼む\n\n- レベル: 要約\n\n---\n\n# 付録'],
  ['tags の後ろの --- を忘れ、本文の箇条書きがタグのリストに見え、後ろの本文にも見出し 1 がある', '---\ntags:\n- 荷上げ\n\n# UC-010: 荷上げを頼む\n\n- 夏\n- 冬\n\n---\n\n## 主成功シナリオ\n\n1. 頼む。\n\n# 付録'],
  ['tags の後ろの --- を忘れ、題名のすぐ後ろに「項目: 値」の行が続く', '---\ntags: [荷上げ]\n\n# UC-010: 荷上げを頼む\nレベル: 要約\n---\n\n- レベル: 要約'],
  ['tags の後ろの --- を忘れ、後ろのコードに # の行がある', '---\ntags: [荷上げ]\n\n# UC-010: 荷上げを頼む\n\n---\n\n- レベル: 要約\n\n```sh\n# 記録\n```'],
  ['区切り線が 2 行続いて始まる', `---\n---\n作成: 小屋番\n---\n\n${USE_CASE}`],
  ['区切り線に挟まれた中に、+ の箇条書きだけがある', `---\n+ 備考: 無し\n---\n\n${USE_CASE}`],
  ['区切り線に挟まれた中に、1) の番号付きリストだけがある', `---\n1) 注意: 下書き\n---\n\n${USE_CASE}`],
  ['区切り線に挟まれた中に、リンクの定義だけがある', `---\n[guide]: ./guide.md\n---\n\n${USE_CASE}`],
  ['区切り線に挟まれた中に、段落だけがある', `---\nただの段落\n---\n\n${USE_CASE}`],
  ['区切り線に挟まれた中に、箇条書きだけがある', `---\n- 備考: 無し\n---\n\n${USE_CASE}`],
  ['区切り線に挟まれた中に、番号付きリストだけがある', `---\n1. 注意: 下書き\n---\n\n${USE_CASE}`],
])('%s文書は、書かれたままにする', (_, text) => {
  const document = parseUseCase(text);

  expect(document).toMatchObject({ id: 'UC-010', tags: [], source: text });
});

describe('読み取れた Front Matter', () => {
  it('本文に出さず、UC の番号・題名・レベル・節を、Front Matter の無いファイルと同じに読む', () => {
    const { tags, source, sections, id, title, level, stepNumbers } = parseUseCase(withFrontMatter('title: 別の題名\ntags: [荷上げ]'));
    const plain = parseUseCase(USE_CASE);

    expect(tags).toEqual([['荷上げ']]);
    expect(source.trimStart()).toBe(USE_CASE);
    expect({ id, title, level, stepNumbers }).toEqual({ id: plain.id, title: plain.title, level: plain.level, stepNumbers: plain.stepNumbers });
    expect(sections.map(({ kind, heading }) => [kind, heading])).toEqual(plain.sections.map(({ kind, heading }) => [kind, heading]));
  });

  it('リンク切れと読み取れない節の行番号を、ファイルの中の行番号で示す', () => {
    const text = withFrontMatter('tags:\n  - 荷上げ', '# UC-010: 荷上げを頼む\n\n[料金](./fee.md)\n\n## 主成功シナリオ\n\n1. 頼む。\n\n## 拡張\n\n2a1. 日程が無い。');
    const { problems } = buildWorkspace({ rootPath: '/work', coverage: 'directory', files: [{ path: 'UC-010.md', text }], unloaded: [] });
    const lineOf = (written: string) => text.split('\n').indexOf(written) + 1;

    expect(problems.map(({ kind, line }) => [kind, line])).toEqual([
      ['missingLink', lineOf('[料金](./fee.md)')],
      ['unparsedSection', lineOf('## 拡張') + 1],
    ]);
  });
});

describe('読み取れない Front Matter', () => {
  it.each([
    ['YAML として読めない', 'title: 荷上げ\ntags: [荷上げ'],
    ['tags が文字列の', 'tags: 荷上げ'],
    ['tags が文字列で、後ろにコメントがある', 'tags: 荷上げ\n# 状態\nstatus: 下書き'],
    ['波括弧で書いた tags が文字列の', '{tags: 荷上げ}'],
    ['tags の中に、文字列でない項目がある', 'tags:\n  - 荷上げ\n  - 夏: 7 月'],
    ['同じ項目が 2 つある', 'tags: [荷上げ]\ntags: [夏]'],
    ['コメントで始まり、tags が文字列の', '# 分類\ntags: 荷上げ'],
    ['tags: の後ろに空白が無い', 'tags:[荷上げ]'],
    ['tags の後ろが全角のコロンの', 'tags：[荷上げ]'],
    ['tags: の後ろに空白が無く、末尾にコメントがある', 'tags:[荷上げ]\n# 状態: 下書き'],
    ['どの項目も、コロンの後ろに空白が無い', 'title:荷上げ\ntags:[荷上げ]'],
    ['tags が無く、YAML として読めない', 'title: 荷上げ: 夏'],
    ['コメントで始まり、tags が無く、YAML として読めない', '# 分類\ntitle: [荷上げ'],
  ])('%sときは、タグは無いものとし、書かれた文字のまま本文の先頭に出し、残りは UC として読む', (_, yaml) => {
    const { id, title, tags, sections } = parseUseCase(withFrontMatter(yaml));
    const [first, ...rest] = sections;

    expect({ id, title, tags }).toEqual({ id: 'UC-010', title: '荷上げを頼む', tags: [] });
    expect(first).toMatchObject({ kind: 'markdown', heading: null });
    expect(first?.kind === 'markdown' && first.markdown.replace(/^ {4}/gm, '')).toBe(`---\n${yaml}\n---`);
    expect(rest.map(({ kind }) => kind)).toEqual(['fields', 'steps', 'markdown']);
  });
});
