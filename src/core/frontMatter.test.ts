import { describe, expect, it } from 'vitest';
import { readFrontMatter } from './frontMatter';
import { parseDocument } from './parseDocument';
import { parseUseCase } from './testing';
import { buildWorkspace } from './workspace';

const USE_CASE = '# UC-010: 荷上げを頼む\n\n- レベル: 要約\n\n## 主成功シナリオ\n\n1. 小屋番は、荷上げを頼む。\n\n## 拡張\n\n2a1. 日程が無い。';
const withFrontMatter = (yaml: string, body = USE_CASE) => `---\n${yaml}\n---\n${body}`;

describe('Front Matter の読み取り', () => {
  it.each([
    ['行ごとに並べる', 'tags:\n  - 荷上げ\n  - Food', [['荷上げ'], ['Food']]],
    ['字下げせずに並べる', 'tags:\n- 荷上げ\n- Food', [['荷上げ'], ['Food']]],
    ['[ ] の中に並べる', 'tags: [荷上げ, Food]', [['荷上げ'], ['Food']]],
    ['引用符で囲む', `tags: ["荷上げ: 夏", 'Food']`, [['荷上げ: 夏'], ['Food']]],
    ['1 つだけ', 'tags: [荷上げ]', [['荷上げ']]],
    ['数字や、数字に見える値', 'tags: [2026, 1.10]', [['2026'], ['1.10']]],
    ['ほかの項目やコメントの後ろ', '# 分類\ntitle: 荷上げ\ntags: [荷上げ]', [['荷上げ']]],
    ['--- で始まる項目の後ろ', '---draft: 下書き\ntags: [荷上げ]', [['荷上げ']]],
    ['コメントの前', 'tags: [荷上げ]\n# 状態\nstatus: 下書き', [['荷上げ']]],
    ['番号に見える語で始まるコメントの前', 'tags: [荷上げ]\n# v2: 追加\nstatus: 下書き', [['荷上げ']]],
    ['番号だけのコメントの前', 'tags: [荷上げ]\n# UC-011\nstatus: 下書き', [['荷上げ']]],
    ['tags をコメントにした', '# tags: [荷上げ]', []],
    ['ほかの項目と一緒に、tags をコメントにした', '# title: 荷上げ\n# tags: [荷上げ]\n# 状態', []],
    ['値が無い', 'tags:', []],
    ['値が無く、後ろにコメントがある', 'tags: # まだ無い\n# 状態', []],
    ['空のリスト', 'tags: []', []],
    ['空の文字列', 'tags: ""', []],
    ['波括弧の中で、値が無い', '{title: 荷上げ, tags}', []],
    ['題名の無い番号だけのコメントを、太字で書いた', 'tags: [荷上げ]\n# **UC-011**', [['荷上げ']]],
    ['見出し 2 の形で、番号と名前を書いたコメントの前', 'tags: [荷上げ]\n## UC-011: 荷を下ろす\nstatus: 下書き', [['荷上げ']]],
    ['番号と名前が途中にあるコメントの前', 'tags: [荷上げ]\n# 詳しくは UC-011: 荷を下ろす\nstatus: 下書き', [['荷上げ']]],
    ['ほかの項目に # で始まる語がある', 'title: 荷上げ #夏\ntags: [荷上げ]\n#status: 下書き', [['荷上げ']]],
    ['字下げの深い # の行の前', 'tags: [荷上げ]\n    # UC-010: 荷上げを頼む', [['荷上げ']]],
    ['コメントにしたタグの後ろ', 'tags:\n  #- 夏\n  - 荷上げ', [['荷上げ']]],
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

  it('本文に題名が無くても、Front Matter の最後の行のコメントを題名にしない', () => {
    const text = withFrontMatter('tags: [荷上げ]\n# 状態', '大人は 9000 円。');

    expect(parseDocument({ path: 'notes.md', text })).toMatchObject({ title: 'notes.md', tags: [['荷上げ']] });
  });

  it('UC でない文書からも読む', () => {
    expect(parseDocument({ path: 'notes.md', text: withFrontMatter('tags: [荷上げ]', '# 聞き取り') })).toMatchObject({
      kind: 'document',
      title: '聞き取り',
      tags: [['荷上げ']],
    });
  });

  it.each([
    ['--- の後ろに空白がある', '--- \ntags: [荷上げ]\n---\t\n# 聞き取り'],
    ['本文が無く、--- で終わる', '---\ntags: [荷上げ]\n---'],
  ])('%sファイルからも読む', (_, text) => {
    expect(readFrontMatter(text)).toMatchObject({ kind: 'read', tags: [['荷上げ']] });
  });

  it('BOM と CRLF のあるファイルからも読む', () => {
    expect(parseUseCase(`\uFEFF${withFrontMatter('tags: [荷上げ]')}`.replaceAll('\n', '\r\n')).tags).toEqual([['荷上げ']]);
  });
});

it.each([
  ['UC010', ': '],
  ['uc-010', ': '],
  ['SYS_BK-010', ': '],
  ['UC010', ' '],
  ['BK-010', ' '],
])('tags の後に「%s%s名前」の題名があり、空行も、後ろの UC の題名も無い文書は、書かれたままにする', (id, separator) => {
  const text = `---\ntags: [荷上げ]\n# ${id}${separator}荷上げを頼む\n---\n- レベル: 要約`;

  expect(parseUseCase(text)).toMatchObject({ id, tags: [], source: text });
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
  ['区切り線に挟まれた中の、項目のあいだに空行がある', `---\ntags: [荷上げ]\n\nstatus: 下書き\n---\n${USE_CASE}`],
  ['区切り線に挟まれた中の最後に、空白だけの行がある', `---\ntags: [荷上げ]\n \n---\n${USE_CASE}`],
  ['tags の前に題名があり、空行も、後ろの UC の題名も無い', '---\n# UC-010: 荷上げを頼む\ntags: [荷上げ]\n---\n- レベル: 要約'],
  ['tags の後に題名があり、空行も、後ろの UC の題名も無い', '---\ntags: [荷上げ]\n# UC-010: 荷上げを頼む\n---\n- レベル: 要約'],
  ['tags の後に、全角のコロンで書いた題名があり、空行も、後ろの UC の題名も無い', '---\ntags: [荷上げ]\n# UC-010：荷上げを頼む\n---\n- レベル: 要約'],
  ['tags の後に、ピリオドで区切った題名があり、空行も、後ろの UC の題名も無い', '---\ntags: [荷上げ]\n# UC-010. 荷上げを頼む\n---\n- レベル: 要約'],
  ['tags の後に、全角のピリオドで区切った題名があり、空行も、後ろの UC の題名も無い', '---\ntags: [荷上げ]\n# UC-010．荷上げを頼む\n---\n- レベル: 要約'],
  ['tags の後に、空白で区切った題名があり、空行も、後ろの UC の題名も無い', '---\ntags: [荷上げ]\n# UC-010 荷上げを頼む\n---\n- レベル: 要約'],
  ['tags の後に、全角の空白で区切った題名があり、空行も、後ろの UC の題名も無い', '---\ntags: [荷上げ]\n# UC-010　荷上げを頼む\n---\n- レベル: 要約'],
  ['tags の後に、番号を太字にした題名があり、空行も、後ろの UC の題名も無い', '---\ntags: [荷上げ]\n# **UC-010** 荷上げを頼む\n---\n- レベル: 要約'],
  ['tags の後に、番号をリンクにした題名があり、空行も、後ろの UC の題名も無い', '---\ntags: [荷上げ]\n# [UC-010](./a.md): 荷上げを頼む\n---\n- レベル: 要約'],
  ['tags の後に、番号をコードにした題名があり、空行も、後ろの UC の題名も無い', '---\ntags: [荷上げ]\n# `UC-010` 荷上げを頼む\n---\n- レベル: 要約'],
  ['tags の後に題名があって空行が無く、後ろの本文に、UC の番号の無い見出し 1 がある', '---\ntags: [荷上げ]\n# UC-010: 荷上げを頼む\n---\n- レベル: 要約\n\n# 付録'],
  ['区切り線に挟まれた中に題名と属性の一覧があり、後ろに別の UC の題名がある', '---\n# UC-010: 荷上げを頼む\n- レベル: 要約\n---\n\n# UC-011: 荷を下ろす'],
  ['tags の後に、字下げした題名があり、空行も、後ろの UC の題名も無い', '---\ntags: [荷上げ]\n   # UC-010: 荷上げを頼む\n---\n- レベル: 要約'],
  ['tags の後に番号付きリストがあり、空行が無い', `---\ntags: [荷上げ]\n1. 注意: 下書き\n---\n\n${USE_CASE}`],
  ['区切り線に挟まれた中に、: のある見出しだけがある', `---\n# 手順: 夏\n---\n\n${USE_CASE}`],
  ['区切り線に挟まれた中に、: のある引用だけがある', `---\n> 注意: 下書き\n---\n\n${USE_CASE}`],
  ['区切り線に挟まれた中に、: のある表だけがある', `---\n| 注意: 下書き |\n---\n\n${USE_CASE}`],
  ['区切り線に挟まれた中に、強調した語で始まる注記だけがある', `---\n**注意**: 下書き\n---\n\n${USE_CASE}`],
  ['区切り線に挟まれた中に、コードの語で始まる注記だけがある', `---\n\`tags\`: 下書き\n---\n\n${USE_CASE}`],
  ['先頭の --- の後の区切り線が、- 4 つで書いてある', `---\n作成: 小屋番\n----\n\n${USE_CASE}`],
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

it('区切り線に挟まれた見出しだけがある文書は、見出しを題名にする', () => {
  expect(parseDocument({ path: 'notes.md', text: '---\n# 手順\n---\n起動する。' }).title).toBe('手順');
});

describe('読み取れない Front Matter', () => {
  it.each([
    ['YAML として読めない', 'title: 荷上げ\ntags: [荷上げ'],
    ['tags が文字列の', 'tags: 荷上げ'],
    ['tags が文字列で、後ろにコメントがある', 'tags: 荷上げ\n# 状態\nstatus: 下書き'],
    ['波括弧で書いた tags が文字列の', '{tags: 荷上げ}'],
    ['波括弧と引用符で書き、: の後ろに空白が無く、tags が文字列の', '{"tags":"荷上げ"}'],
    ['字下げして書き、tags: の後ろに空白が無く、末尾にコメントがある', '  tags:[荷上げ]\n# 状態: 下書き'],
    ['字下げして書き、YAML として読めない', '  tags: [荷上げ\n  note: 下書き'],
    ['波括弧で書き、YAML として読めない', '{tags: [荷上げ}'],
    ['波括弧を行に分けて書き、YAML として読めない', '{\n  title: 荷上げ,\n  tags: [荷上げ\n}'],
    ['tags の値が、項目の集まりの', 'tags: {夏: 7 月}'],
    ['tags の値が、ほかの値の別名の', 'base: &food [荷上げ]\ntags: *food'],
    ['tags の中に、文字列でない項目がある', 'tags:\n  - 荷上げ\n  - 夏: 7 月'],
    ['tags の後ろに、# で始まるタグがある', 'tags: #荷上げ'],
    ['tags の次の行に、# で始まるタグがある', 'tags:\n  #荷上げ'],
    ['tags の後ろの : の前に空白があり、# で始まるタグが続く', 'tags : #荷上げ'],
    ['引用符で囲んだ tags の後ろに、# で始まるタグがある', '"tags": #荷上げ'],
    ['tags の後ろのコメントの次に、# で始まるタグがある', 'tags:\n  # 分類\n  #荷上げ'],
    ['tags の後ろに、! で始まるタグがある', 'tags: !food'],
    ['tags: の後ろに空白が無く、タグに : がある', 'tags:["荷上げ: 夏"]'],
    ['tags の後ろの : の前に空白があり、後ろに空白が無く、タグに : がある', 'tags :["荷上げ: 夏"]'],
    ['tags と : のあいだに全角の空白がある', 'tags　: [荷上げ]'],
    ['tags の前に全角の空白がある', '　tags: [荷上げ]'],
    ['単引用符で囲んだ tags の後ろに、# で始まるタグがある', "'tags': #荷上げ"],
    ['引用符で囲んだ tags: の後ろに空白が無い', '"tags":[荷上げ]'],
    ['# で始まるタグの次に、ほかのタグがある', 'tags: #荷上げ\n  - 夏'],
    ['タグの後ろに、# で始まるタグがある', 'tags:\n  - 荷上げ #夏'],
    ['[ ] の中に、# で始まるタグがある', 'tags: [荷上げ, #夏,\n  冬]'],
    ['[ ] の後ろに、# で始まるタグがある', 'tags: [荷上げ] #夏'],
    ['# だけの行の次に、# で始まるタグがある', 'tags:\n  #\n  #荷上げ'],
    ['波括弧の中に、! で始まるタグがある', '{title: 荷上げ, tags: !food}'],
    ['リストの中に、! で始まる語がある', 'tags:\n  - !food 荷上げ'],
    ['tags の後ろに、& で始まるタグがある', 'tags: &food'],
    ['字下げした tags の後ろに、# で始まるタグがある', '  tags: #荷上げ'],
    ['tags の後ろが全角のコロンで、タグに半角の : がある', 'tags：["荷上げ: 夏"]'],
    ['波括弧の中で、tags: の後ろに空白が無い', '{title: 荷上げ, tags:荷上げ}'],
    ['tags の中に、# で始まるタグがある', 'tags:\n  - #荷上げ\n  - 夏'],
    ['tags の中に、空の項目がある', 'tags:\n  - 荷上げ\n  -'],
    ['同じ項目が 2 つある', 'tags: [荷上げ]\ntags: [夏]'],
    ['UC の題名に見えるコメントがあり、後ろに UC の題名がある', 'tags: [荷上げ]\n# UTF-8 で保存'],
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
