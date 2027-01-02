import { describe, expect, it } from 'vitest';
import type { ParsedUseCase, Section } from './model';
import { parseDocument } from './parseDocument';
import { parseUseCase } from './testing';

function sectionOf<Kind extends Section['kind']>(useCase: ParsedUseCase, kind: Kind) {
  return useCase.sections.find((section): section is Extract<Section, { kind: Kind }> => section.kind === kind);
}

const withExtensions = (extensions: string) => `# UC-010: 荷上げを頼む

## 主成功シナリオ

1. 小屋番は、荷上げを頼む。
2. システムは、日程を示す。

## 拡張

${extensions}`;

describe('題名と属性', () => {
  it('見出しの番号と名前を分ける', () => {
    expect(parseUseCase('# UC-010: 荷上げを頼む\n\n- レベル: 要約')).toMatchObject({ id: 'UC-010', title: '荷上げを頼む' });
  });

  it('属性を原文の順に並べ、入れ子の箇条書きの値も残す', () => {
    const useCase = parseUseCase(`# UC-010: 荷上げを頼む

- 主アクター: 小屋番
- 利害関係者と利益:
  - 小屋番: 荷が届く
    - 天候が悪い日を除く
- **トリガー**: 食料が減る`);

    expect(sectionOf(useCase, 'fields')?.fields).toEqual([
      { label: '主アクター', role: 'primaryActor', text: '小屋番', detail: '' },
      { label: '利害関係者と利益', role: null, text: '', detail: '- 小屋番: 荷が届く\n  - 天候が悪い日を除く' },
      { label: 'トリガー', role: null, text: '食料が減る', detail: '' },
    ]);
  });

  it.each([
    ['全角のコロン', '- 主アクター：小屋番', { label: '主アクター', text: '小屋番' }],
    ['空白を挟んだ半角のコロン', '- 主アクター: 小屋番', { label: '主アクター', text: '小屋番' }],
    ['行末の半角のコロン', '- 主アクター:\n  - 小屋番', { label: '主アクター', text: '', detail: '- 小屋番' }],
    ['強調の中の半角のコロン', '- **主アクター:** 小屋番', { label: '主アクター', text: '小屋番' }],
    ['強調の外の全角のコロン', '- **主アクター**：小屋番', { label: '主アクター', text: '小屋番' }],
    ['全角のコロンにじかに続く、強調した値', '- 主アクター：**小屋番**', { label: '主アクター', text: '**小屋番**' }],
    ['半角のコロンにじかに続く、強調した値', '- 主アクター:**小屋番**', { label: '主アクター', text: '**小屋番**' }],
    ['全角のコロンにじかに続く、下線の値', '- 呼び出し：__init__', { label: '呼び出し', text: '__init__' }],
    ['強調したラベルにじかに続く、強調した値', '- **主アクター**：**小屋番**', { label: '主アクター', text: '**小屋番**' }],
    ['ラベルと値をまとめた強調は、ラベル無し', '- **主アクター: 小屋番**', { label: null, detail: '**主アクター: 小屋番**' }],
    ['空白の無い半角のコロン（URL など）は、ラベル無し', '- https://example.com/', { label: null, detail: 'https://example.com/' }],
  ])('属性のラベルの区切り: %s', (_, line, field) => {
    const useCase = parseUseCase(`# UC-010: 荷上げを頼む\n\n- レベル: 要約\n${line}`);

    expect(sectionOf(useCase, 'fields')?.fields[1]).toMatchObject(field);
  });

  it('属性の次の行に続く文を、字下げの有無や空行によらず、その属性の値に含める', () => {
    const useCase = parseUseCase('# UC-010: 荷上げを頼む\n\n- トリガー: 食料が\n減る\n\n  燃料が減る\n- レベル: 要約\n\n去年の実績。');

    expect(useCase.sections).toMatchObject([
      { kind: 'fields', fields: [{ label: 'トリガー', text: '食料が\n減る', detail: '  燃料が減る' }, { label: 'レベル' }] },
      { kind: 'markdown', markdown: '去年の実績。' },
    ]);
  });

  it('題名の下の箇条書きに、ラベルのある項目が 1 つも無ければ、Markdown のまま残す', () => {
    const useCase = parseUseCase('# UC-010: 荷上げを頼む\n\n- 手引きを参照\n\n## 主成功シナリオ\n\n1. 頼む。');

    expect(useCase.sections[0]).toEqual({ kind: 'markdown', heading: null, markdown: '- 手引きを参照', unparsed: null });
  });

  it('BOM と CRLF の改行があっても、同じに読む', () => {
    const text = '# UC-010: 荷上げを頼む\n\n- レベル: 要約\n\n## 主成功シナリオ\n\n1. 頼む。\n2. 示す。';

    expect(parseUseCase(`\uFEFF${text.replaceAll('\n', '\r\n')}`)).toEqual(parseUseCase(text));
  });

  it.each([
    ['本文に記載があれば、ディレクトリ名より優先する', '- レベル: 要約', 'hut/user-goal/UC-010.md', 'summary'],
    ['本文の記載は、装飾があっても読む', '- レベル: **要約**（凧）', 'hut/user-goal/UC-010.md', 'summary'],
    ['本文の記載に、レベルの名前もたとえも無ければ、ディレクトリ名から決める', '- レベル: 未定', 'hut/user-goal/UC-010.md', 'userGoal'],
    ['本文に記載が無ければ、ディレクトリ名から決める', '', 'hut/user-goal/UC-010.md', 'userGoal'],
    ['UC に近いディレクトリ名を使う', '', 'summary/user-goal/UC-010.md', 'userGoal'],
    ['どこからも読み取れなければ、決めない', '', 'hut/UC-010.md', null],
  ])('レベル: %s', (_, field, path, level) => {
    expect(parseUseCase(`# UC-010: 荷上げを頼む\n\n- 主アクター: 小屋番\n${field}`, path).level).toBe(level);
  });

  it.each([
    ['highSummary', ['非常に粗い要約', '雲', '雲（非常に粗い要約）', '要約（雲）', '要約（雲レベル）', '雲レベル', '要約（☁️）', '要約 ☁️', '☁️ 要約', 'Very high summary', 'Very high level summary', 'Cloud', 'Summary (cloud)', 'Summary (cloud level)', 'Cloud level']],
    ['summary', ['要約', '凧', '凧（要約）', '要約（凧）', '🪁 要約', 'Summary', 'Kite']],
    ['userGoal', ['ユーザー目的', 'ユーザー 目的', '海面', '🌊 ユーザー目的', 'User goal', 'user-goal', 'Sea level', 'sea-level']],
    ['subfunction', ['サブ機能', '魚', '魚（サブ機能）', 'サブ機能（魚）', '🐟 サブ機能', 'Subfunction', 'Sub-function', 'Fish']],
    ['lowSubfunction', ['下位のサブ機能', 'さらに下位のサブ機能', '貝', '貝（細かすぎる）', '細かすぎる', 'サブ機能（貝）', 'サブ機能（🐚）', '🐚 サブ機能', 'Lower subfunction', 'Too low', 'Clam', 'Subfunction (clam)', 'Subfunction (clam level)']],
  ])('レベルの欄の日本語・英語・たとえの名前・絵文字から、%s と読む', (level, texts) => {
    const levels = texts.map((text) => [text, parseUseCase(`# UC-010: 荷上げを頼む\n\n- レベル: ${text}`).level]);

    expect(levels).toEqual(texts.map((text) => [text, level]));
  });

  it.each(['雲・凧', '雲、凧', '雲 凧', '雲と凧', '凧または海面', '雲（凧）', '☁️・🪁', '🌊🐟', 'Cloud or kite', 'Cloud and kite', 'Cloud or kite level', '雲あるいは凧', '雲・凧のどちらか', '雲・凧で迷っている', '要約（雲・凧）', '要約（雲と凧）', '要約（雲や凧）', '要約（雲か凧）', '要約（雲または凧）', '要約（雲もしくは凧）', '要約（雲および凧）', '要約（雲及び凧）', '要約 ☁️ / 🪁（候補）', '雲及び凧', '雲又は凧', '雲若しくは凧', '雲か凧で迷っている', '雲と凧の間', '雲（非常に粗い要約）または凧（要約）', '雲（要約）または凧（要約）', '\n  - 雲\n  - 凧', '\n  - 雲。\n  - 凧。', '\n  - 雲（会社全体）\n  - 凧', '\n  - 雲\n  - 凧（部門）', '雲、凧、海面', '要約（凧）、海面', '雲\n  - 凧', '要約（雲 凧）', '要約（雲） / Summary（凧）', '雲\n- ゴールレベル: 凧'])(
    '欄に違うたとえが並ぶ「%s」は、レベルのディレクトリにあっても、レベルを決めない',
    (text) => {
      expect(parseUseCase(`# UC-010: 荷上げを頼む\n\n- レベル: ${text}`, 'hut/summary/UC-010.md').level).toBeNull();
    },
  );

  it.each(['要約またはユーザー目的', '要約（凧）またはユーザー目的（海面）', 'ユーザー目的（海面）または要約（凧）', 'Summary (kite) or User goal (sea level)', '雲か要約', 'サブ機能または貝', '要約 / ユーザー目的 / サブ機能', '要約・ユーザー目的', '要約 | ユーザー目的 | サブ機能', 'Summary & User goal', '要約〜ユーザー目的', '要約、ユーザー目的', 'ユーザー目的、魚', '海面、要約', '要約または\n  海面', '要約、雲', '要約（雲）または要約', '要約、要約（雲）', '要約 / 要約（雲）', '要約（雲） / 要約', 'Summary / Summary (cloud)', 'サブ機能 / サブ機能（貝）', '要約 / Summary / 要約（雲）', '\n  - 要約（雲）: 会社全体\n  - 要約: 部門', '要約（あるいは雲）', '要約〜雲', '要約→海面', '要約 + 海面', '要約 ~ 海面', '要約（雲）または Summary', '海面、要約【UC-001】', '海面、要約 [UC-001]', '海面、要約〔UC-001〕', '1) 海面、要約', '要約（雲、ユーザー目的）', '細かすぎる、サブ機能', '要約、ユーザー目的（雲）', 'ユーザー目的 / 魚', 'ユーザー目的・魚', 'ユーザー目的 | 魚', 'ユーザー目的 & 魚', '要約 / 雲', '要約または\n  ユーザー目的', '\n  - 要約（凧）: 全体\n  - ユーザー目的（海面）: 個別', '\n  - 要約\n  - ユーザー目的', '要約\n- ゴールレベル: ユーザー目的', '要約\n- ゴールレベル: 要約 / ユーザー目的'])(
    '欄に違うレベルが並ぶ「%s」は、レベルのディレクトリにあっても、レベルを決めない',
    (text) => {
      expect(parseUseCase(`# UC-010: 荷上げを頼む\n\n- レベル: ${text}`, 'hut/summary/UC-010.md').level).toBeNull();
    },
  );

  it.each([
    ['ユーザー目的（クラウドの貝殻を選ぶ）', 'userGoal'],
    ['User goal (cloud storage)', 'userGoal'],
    ['Summary (cloud services)', 'summary'],
    ['要約（積乱雲）', 'summary'],
    ['ユーザー目的（凧）', 'userGoal'],
    ['ユーザー目的（凧）/ User goal (kite)', 'userGoal'],
    ['海面下の作業', null],
    ['魚市場の担当者', null],
    ['魚マーケットの担当者', null],
    ['Fishing permits', null],
    ['Summary: cloud migration', 'summary'],
    ['Summary: cloud-based sync', 'summary'],
    ['要約 cloud 版の同期', 'summary'],
    ['要約 cloudを使う同期', 'summary'],
    ['要約、雲を見る', 'summary'],
    ['要約、雲の運用', 'summary'],
    ['要約、雲と風を見る', 'summary'],
    ['要約、雲からの取り込み', 'summary'],
    ['Summary: cloud and on-premise sync', 'summary'],
    ['サブ機能（貝と海藻の仕分け）', 'subfunction'],
    ['ユーザー目的と、魚や野菜の仕入れ', 'userGoal'],
    ['ユーザー目的（海面）: 魚を注文する', 'userGoal'],
    ['ユーザー目的と、魚の仕入れ', 'userGoal'],
    ['User goal and cloud storage', 'userGoal'],
    ['海面、魚市場の担当者が行う', 'userGoal'],
    ['海面、魚を注文する', 'userGoal'],
    ['海面．魚を注文する', 'userGoal'],
    ['海面；魚を注文する', 'userGoal'],
    ['海面！魚を注文する', 'userGoal'],
    ['海面？魚を注文する', 'userGoal'],
    ['要約（雲か凧で迷っている）', 'summary'],
    ['要約、雲・風を見る', 'summary'],
    ['海面、🐟を注文する', 'userGoal'],
    ['ユーザー目的と🐟を注文する', 'userGoal'],
    ['要約（☁️か🪁で迷っている）', 'summary'],
    ['要約 ☁️か🪁で迷っている', 'summary'],
    ['要約 ☁️ 会社全体の目的', 'summary'],
    ['サブ機能 🐚ログの 1 行を書く', 'subfunction'],
    ['凧 ユーザー目的を束ねる', 'summary'],
    ['ユーザー目的（会員が一度に終える）。要約: UC-001 から呼ばれる', 'userGoal'],
    ['海面、要約（UC-001）から呼ばれる', 'userGoal'],
    ['細かすぎる 魚を注文する', 'lowSubfunction'],
    ['海面、要約（凧、UC-001）から呼ばれる', 'userGoal'],
    ['\n  - 要約\n  - （雲のように高い）', 'summary'],
    ['大きな要約', null],
    ['Summary: cloud/on-premise sync', 'summary'],
    ['Summary or user goalkeeping', 'summary'],
    ['ユーザー目的（海面）と、魚の仕入れ', 'userGoal'],
    ['ユーザー目的【海面】: 魚を注文する', 'userGoal'],
    ['ユーザー目的 / 要約から呼ばれる', 'userGoal'],
    ['要約 雲 会社全体の目的', 'summary'],
    ['未定（雲）', null],
    ['⚠️ 未定（雲）', null],
  ])('欄が「%s」なら、レベルの語に見える文字があっても、レベルは %s のまま', (text, level) => {
    expect(parseUseCase(`# UC-010: 荷上げを頼む\n\n- レベル: ${text}`, 'hut/UC-010.md').level).toBe(level);
  });

  it.each([
    ['海面\n  - 一人が一度に終える', 'userGoal'],
    ['雲\n\n  会社全体の目的。', 'highSummary'],
    ['ユーザー目的（海面）\n  - 上位の要約（凧）から呼ばれる', 'userGoal'],
    ['ユーザー目的（海面）。要約（凧）から呼ばれる', 'userGoal'],
    ['ユーザー目的（海面）\n要約（凧）から呼ばれる', 'userGoal'],
    ['雲 会社全体の目的', 'highSummary'],
    ['要約（雲）。会社全体の目的', 'highSummary'],
    ['User goal (sea level). Called from Summary (kite).', 'userGoal'],
    ['ユーザー目的（海面）、要約（凧）から呼ばれる', 'userGoal'],
    ['\n  - ユーザー目的（海面）\n  - 上位の要約（凧）から呼ばれる', 'userGoal'],
    ['要約\n  - 対象は cloud 版', 'summary'],
    ['\n  - 海面\n  - 一人が一度に終える', 'userGoal'],
    ['Sub-function (login)', 'subfunction'],
    ['サブ 機能（ログイン）', 'subfunction'],
    ['要約レベル（雲）。会社全体の目的', 'highSummary'],
    ['Summary level (cloud). Company-wide.', 'highSummary'],
    ['サブ機能レベル（貝）: ログの 1 行', 'lowSubfunction'],
    ['要約に近い', 'summary'],
    ['ユーザー目的 魚を注文する', 'userGoal'],
    ['海面。魚を注文する', 'userGoal'],
    ['海面\n魚を注文する', 'userGoal'],
    ['Sea level. Cloud files are stored.', 'userGoal'],
    ['海面。要約（凧）から呼ばれる', 'userGoal'],
    ['Sea level. Files are stored in the cloud.', 'userGoal'],
    ['Sea level (called from kite)', 'userGoal'],
    ['Sea level fishing rights', 'userGoal'],
    ['🌊 一人が一度に終える', 'userGoal'],
    ['雲レベル 会社全体の目的', 'highSummary'],
    ['要約（雲、会社全体の目的）', 'highSummary'],
    ['要約、ユーザー目的から呼ばれる', 'summary'],
    ['サブ機能（貝: 細かすぎる）', 'lowSubfunction'],
    ['Summary (cloud, company-wide)', 'highSummary'],
    ['雲レベルの目的', 'highSummary'],
    ['\n  - 雲レベルの目的', 'highSummary'],
    ['海面: 海面レベルとは、一人が一度に終える目的', 'userGoal'],
    ['海面、要約（凧）から呼ばれる', 'userGoal'],
    ['⚠️ 要約（候補）', 'summary'],
    ['User\n  goal', 'userGoal'],
    ['User goals', 'userGoal'],
    ['海面  \n  一人が一度に終える', 'userGoal'],
    ['Cloud\\\n  Company-wide', 'highSummary'],
    ['要約 / Summary（雲）', 'highSummary'],
    ['☁️ 要約 / Summary', 'highSummary'],
    ['Summary / 要約（雲）', 'highSummary'],
    ['要約（雲）\n- Goal level: Cloud', 'highSummary'],
    ['未定\n- ゴールレベル: 要約', 'summary'],
    ['サブ機能（貝） / Subfunction', 'lowSubfunction'],
    ['要約 / 要約（凧）', 'summary'],
    ['要約（雲）会社全体の目的', 'highSummary'],
    ['Summary (cloud) - company-wide', 'highSummary'],
    ['要約（☁️）会社全体の目的', 'highSummary'],
    ['要約【雲】会社全体の目的', 'highSummary'],
    ['Summary [cloud] - company-wide', 'highSummary'],
    ['要約〔雲〕会社全体の目的', 'highSummary'],
    ['要約（雲のように高い）', 'summary'],
    ['サブ機能（貝）ログの 1 行を書く', 'lowSubfunction'],
    ['要約（非常に粗い要約）', 'highSummary'],
    ['要約（Summary、雲）', 'highSummary'],
    ['「要約」（雲）', 'highSummary'],
    ['「要約に近い」', 'summary'],
    ['要約（雲', 'highSummary'],
    ['サブ機能（細かすぎる）', 'lowSubfunction'],
    ['ユーザー目的（海面）\n\n  上の目的は、上位の\n  要約（凧）。', 'userGoal'],
    ['要約\n\n  ```\n  雲\n  ```', 'summary'],
    ['Sea–level', 'userGoal'],
    ['\n  - ユーザー目的（海面）\n  - 魚を仕入れる担当が行う', 'userGoal'],
  ])('レベルの欄が「%s」なら、レベルは %s', (text, level) => {
    expect(parseUseCase(`# UC-010: 荷上げを頼む\n\n- レベル: ${text}`, 'hut/UC-010.md').level).toBe(level);
  });

  it.each([
    ['very-high-summary', 'highSummary'],
    ['非常に粗い要約', 'highSummary'],
    ['too-low', 'lowSubfunction'],
    ['cloud', null],
    ['魚', null],
  ])('ディレクトリ名 %s から読むレベルは %s（たとえの名前は、業務領域の名前のことがあるので読まない）', (directory, level) => {
    expect(parseUseCase('# UC-010: 荷上げを頼む\n\n- 主アクター: 小屋番', `hut/${directory}/UC-010.md`).level).toBe(level);
  });

  it('題名に番号が無ければ、ファイル名の番号を使い、題名はそのまま残す', () => {
    expect(parseUseCase('# 荷上げを頼む\n\n- レベル: 要約', 'hut/UC-010-order-supplies.md')).toMatchObject({ id: 'UC-010', title: '荷上げを頼む' });
  });

  it.each([
    ['レベルだけ', '- レベル: 要約'],
    ['主アクターだけ', '- 主アクター: 小屋番'],
    ['読めたステップだけ', '## 主成功シナリオ\n\n1. 頼む。'],
    ['読めなかった主成功シナリオだけ', '## 主成功シナリオ\n\n小屋番が荷上げを頼む。'],
  ])('%sでも、UC とみなす', (_, body) => {
    expect(parseDocument({ path: 'UC-010.md', text: `# UC-010: 荷上げを頼む\n\n${body}` }).kind).toBe('useCase');
  });

  it('題名にもファイル名にも番号が無ければ、レベルやシナリオがあっても UC とみなさない', () => {
    const text = '# 荷上げを頼む\n\n- レベル: 要約\n\n## 主成功シナリオ\n\n1. 頼む。';

    expect(parseDocument({ path: 'order-supplies.md', text })).toMatchObject({ kind: 'document', title: '荷上げを頼む' });
  });

  it('題名が UC の番号で始まっていても、属性もシナリオも無ければ UC とみなさない', () => {
    const document = parseDocument({ path: 'UC-010-gaps.md', text: '# UC-010 の実装で足りないこと\n\n返金が手作業。' });

    expect(document).toMatchObject({ kind: 'document', title: 'UC-010 の実装で足りないこと' });
  });
});

describe('シナリオと拡張のほかの節', () => {
  const sectionsOf = (body: string) => parseUseCase(`# UC-010: 荷上げを頼む\n\n- レベル: 要約\n\n## 関連情報\n\n${body}`).sections.slice(1);

  it('どの項目にもラベルがあれば、属性の一覧として読み、後ろの文章を残す', () => {
    expect(sectionsOf('- 二次アクター: 運送会社\n- 頻度: 月に 1 回\n\n頻度は去年の実績。')).toEqual([
      {
        kind: 'fields',
        heading: '関連情報',
        fields: [
          { label: '二次アクター', role: 'secondaryActor', text: '運送会社', detail: '' },
          { label: '頻度', role: null, text: '月に 1 回', detail: '' },
        ],
      },
      { kind: 'markdown', heading: null, markdown: '頻度は去年の実績。', unparsed: null },
    ]);
  });

  it.each([
    ['ラベルの無い項目だけ', '- 手引きを参照'],
    ['ラベルの無い項目が混ざる', '- 二次アクター: 運送会社\n- 手引きを参照'],
    ['一覧の前に文章がある', '去年の実績:\n\n- 頻度: 月に 1 回'],
    ['一覧が無い', '手引きを参照。'],
  ])('%s節は、Markdown のまま残す', (_, body) => {
    expect(sectionsOf(body)).toEqual([{ kind: 'markdown', heading: '関連情報', markdown: body, unparsed: null }]);
  });
});

it('属性の一覧より前にあるコードの中の箇条書きは、属性として読まない', () => {
  const useCase = parseUseCase('# UC-010: 荷上げを頼む\n\n```\n- レベル: 例\n```\n\n- レベル: 要約');

  expect(useCase.sections).toEqual([
    { kind: 'markdown', heading: null, markdown: '```\n- レベル: 例\n```', unparsed: null },
    { kind: 'fields', heading: null, fields: [{ label: 'レベル', role: 'level', text: '要約', detail: '' }] },
  ]);
});

describe('コメントを含む一覧は、属性として読まず、Markdown のまま残す', () => {
  const STEPS = '## 主成功シナリオ\n\n1. 頼む。';

  it.each([
    ['一覧の途中の項目がコメントになっている', '- レベル: 要約\n<!--\n- 主アクター: 旧い担当\n-->\n- トリガー: 食料が減る'],
    ['一覧の最初の項目がコメントになっている', '<!--\n- 主アクター: 旧い担当\n-->\n- レベル: 要約'],
    ['項目と同じ行にコメントがある', '- レベル: 要約 <!-- 仮 -->\n- 主アクター: 小屋番'],
  ])('題名の下で、%s', (_, list) => {
    expect(parseUseCase(`# UC-010: 荷上げを頼む\n\n${list}\n\n${STEPS}`).sections[0]).toEqual({ kind: 'markdown', heading: null, markdown: list, unparsed: null });
  });

  it('ほかの節で、項目がコメントになっている', () => {
    const list = '- 頻度: 月に 1 回\n<!--\n- 二次アクター: 旧い業者\n-->';

    expect(parseUseCase(`# UC-010: 荷上げを頼む\n\n${STEPS}\n\n## 関連情報\n\n${list}`).sections.at(-1)).toEqual({
      kind: 'markdown',
      heading: '関連情報',
      markdown: list,
      unparsed: null,
    });
  });

  it('一覧の前で閉じたコメントは、一覧を読む妨げにしない', () => {
    const useCase = parseUseCase(`# UC-010: 荷上げを頼む\n\n<!-- 下書き -->\n\n- レベル: 要約\n\n${STEPS}`);

    expect(sectionOf(useCase, 'fields')?.fields).toMatchObject([{ label: 'レベル', text: '要約' }]);
  });
});

describe('主成功シナリオ', () => {
  it('ステップの後ろにある段落を、最後のステップに含めずに残す', () => {
    const useCase = parseUseCase(`# UC-010: 荷上げを頼む

## 主成功シナリオ

1. 小屋番は、荷上げを頼む。
   急ぎなら、そう伝える。
2. システムは、日程を示す。

この UC の言葉:
- 荷上げ: ヘリコプターで荷を運ぶこと`);

    expect(sectionOf(useCase, 'steps')).toMatchObject({
      steps: [
        { number: '1', text: '小屋番は、荷上げを頼む。\n急ぎなら、そう伝える。' },
        { number: '2', text: 'システムは、日程を示す。' },
      ],
      tail: 'この UC の言葉:\n- 荷上げ: ヘリコプターで荷を運ぶこと',
    });
  });

  it('字下げした番号付きの行は、ステップに数えず、元のステップの中に残す', () => {
    const useCase = parseUseCase('# UC-010: 荷上げを頼む\n\n## 主成功シナリオ\n\n1. 頼む。\n   1. 食料\n   2. 燃料\n2. 示す。');

    expect(sectionOf(useCase, 'steps')?.steps).toEqual([
      { number: '1', text: '頼む。', detail: '1. 食料\n2. 燃料' },
      { number: '2', text: '示す。', detail: '' },
    ]);
  });

  it.each([
    ['ステップの途中に段落がある', '1. 頼む。\n\n途中の説明。\n\n2. 示す。', { kind: 'paragraphBetweenNumbers' }],
    ['番号の付いたステップが無い', '小屋番が荷上げを頼む。', { kind: 'noSteps' }],
    ['同じ番号が 2 回ある', '1. 頼む。\n2. 示す。\n2. 決める。', { kind: 'repeatedStep', number: '2' }],
    ['ステップの番号が範囲で書かれている', '1. 頼む。\n2〜3. 示して決める。\n4. 運ぶ。', { kind: 'unreadableNumber', number: '2〜3' }],
    ['ステップの番号が強調されている', '1. 頼む。\n**2.** 示す。', { kind: 'unreadableNumber', number: '2' }],
    ['ステップのあいだに拡張が書かれている', '1. 頼む。\n   1a. 急ぎ:\n2. 示す。', { kind: 'unreadableNumber', number: '1a' }],
    ['元のステップの中かどうか分からない字下げの番号がある', '1. 頼む。\n  1. 食料\n  2. 燃料\n2. 示す。', { kind: 'repeatedStep', number: '1' }],
    ['コードブロックが、番号と同じ行から始まる', '1. ```\n   頼む\n   ```\n2. 示す。', { kind: 'unclosedCodeBlock' }],
    ['ステップの次の行から、番号の行がコメントになっている', '1. 頼む。\n<!--\n2. 旧手順。\n-->\n2. 示す。', { kind: 'commentInNumbers' }],
    ['最初のステップより前で、番号の行がコメントになっている', '<!--\n1. 旧手順。\n-->\n1. 頼む。', { kind: 'commentInNumbers' }],
    ['最初のステップより前で、範囲の番号の行がコメントになっている', '<!--\n1〜2. 旧手順。\n-->\n1. 頼む。', { kind: 'commentInNumbers' }],
    ['空行のあとで、番号の行がコメントになっている', '1. 頼む。\n\n<!--\n2. 旧手順。\n-->', { kind: 'commentInNumbers' }],
    ['字下げした番号の行がコメントになっている', '1. 頼む。\n\n   <!--\n   2. 旧手順。\n   -->', { kind: 'commentInNumbers' }],
    ['ステップと同じ行にコメントがある', '1. 頼む。<!-- 要確認 -->\n2. 示す。', { kind: 'commentInNumbers' }],
  ])('%sときは、理由を添えて、節を原文の Markdown のまま残す', (_, steps, reason) => {
    expect(parseUseCase(`# UC-010: 荷上げを頼む\n\n## 主成功シナリオ\n\n${steps}`).sections).toEqual([
      { kind: 'markdown', heading: '主成功シナリオ', markdown: steps, unparsed: { reason, line: 4 } },
    ]);
  });

  it.each([
    ['日付で始まる前書き', '2026.4.1 に改定した。\n\n1. 頼む。\n2. 示す。', '2026.4.1 に改定した。', ['頼む。', '示す。']],
    ['小数で始まる続きの行', '1. 日程を\n3.5 秒以内に示す。\n2. 決める。', '', ['日程を\n3.5 秒以内に示す。', '決める。']],
    ['時刻で始まる続きの行', '1. 日程を\n10:30 までに示す。\n2. 決める。', '', ['日程を\n10:30 までに示す。', '決める。']],
    ['拡張の番号で始まる続きの行', '1. 日程が無ければ、\n2a へ進む。\n2. 決める。', '', ['日程が無ければ、\n2a へ進む。', '決める。']],
  ])('%sを、ステップの番号とみなさない', (_, steps, lead, texts) => {
    const section = sectionOf(parseUseCase(`# UC-010: 荷上げを頼む\n\n## 主成功シナリオ\n\n${steps}`), 'steps');

    expect(section?.lead).toBe(lead);
    expect(section?.steps.map(({ text }) => text)).toEqual(texts);
  });

  it.each([
    ['桁をそろえて右に寄せた番号', ' 9. 頼む。\n10. 示す。', ['9', '10']],
    ['区切りの後ろに空白の無い番号', '1.頼む。\n2.示す。', ['1', '2']],
    ['全角の区切りの番号', '1．頼む。\n2）示す。', ['1', '2']],
  ])('%sを、並んだステップとして読む', (_, steps, numbers) => {
    const section = sectionOf(parseUseCase(`# UC-010: 荷上げを頼む\n\n## 主成功シナリオ\n\n${steps}`), 'steps');

    expect(section?.steps.map(({ number, text }) => [number, text])).toEqual([
      [numbers[0], '頼む。'],
      [numbers[1], '示す。'],
    ]);
  });

  it.each([
    ['引用', '> 前日まで'],
    ['見出し', '### 前日まで'],
    ['表', '| 期限 |\n|---|\n| 前日 |'],
    ['箇条書き', '- 404: 見つからない'],
  ])('ステップの次の行から始まる%sを、ステップの文につなげずに残す', (_, block) => {
    const section = sectionOf(parseUseCase(`# UC-010: 荷上げを頼む\n\n## 主成功シナリオ\n\n1. 頼む。\n${block}\n2. 示す。`), 'steps');

    expect(section?.steps).toEqual([
      { number: '1', text: '頼む。', detail: block },
      { number: '2', text: '示す。', detail: '' },
    ]);
  });

  it.each([
    ['前にある', '<!-- 急ぎの手順は書かない -->\n\n1. 頼む。'],
    ['空行を挟んで後ろにある', '1. 頼む。\n\n<!--\n急ぎの手順は書かない\n-->'],
    ['ステップの中のコードにある', '1. 頼む。\n   ```\n   <!-- 急ぎ -->\n   ```'],
  ])('番号の行を含まないコメントが%sだけなら、ステップとして読む', (_, steps) => {
    const section = sectionOf(parseUseCase(`# UC-010: 荷上げを頼む\n\n## 主成功シナリオ\n\n${steps}`), 'steps');

    expect(section?.steps).toMatchObject([{ number: '1', text: '頼む。' }]);
  });

  it('主成功シナリオの見出しが 2 つあるときは、最初の節だけをステップとして読む', () => {
    const useCase = parseUseCase('# UC-010: 荷上げを頼む\n\n## 主成功シナリオ\n\n1. 頼む。\n\n## 基本フロー\n\n1. 示す。');

    expect(useCase.sections).toMatchObject([
      { kind: 'steps', steps: [{ number: '1', text: '頼む。' }] },
      { kind: 'markdown', heading: '基本フロー', markdown: '1. 示す。' },
    ]);
  });

  it('すべて「1.」と書かれたステップは、通し番号になる', () => {
    const useCase = parseUseCase('# UC-010: 荷上げを頼む\n\n## 主成功シナリオ\n\n1. 頼む。\n1. 示す。');

    expect(sectionOf(useCase, 'steps')?.steps.map((step) => step.number)).toEqual(['1', '2']);
  });
});

it.each(['3. 主成功シナリオ', '3.1 主成功シナリオ', '3) 主成功シナリオ', '３．主成功シナリオ'])('番号の付いた見出し「%s」の節も、主成功シナリオとして読み、見出しをそのまま残す', (heading) => {
  expect(parseUseCase(`# UC-010: 荷上げを頼む\n\n## ${heading}\n\n1. 頼む。`).sections).toMatchObject([{ kind: 'steps', heading }]);
});

it('コードブロックの中の見出しの記号では、節を分けない', () => {
  const useCase = parseUseCase('# UC-010: 荷上げを頼む\n\n- レベル: 要約\n\n## 記録の形\n\n```\n## 拡張\n2a. 例\n```');

  expect(useCase.sections.at(-1)).toMatchObject({ kind: 'markdown', heading: '記録の形', markdown: '```\n## 拡張\n2a. 例\n```' });
});

describe('拡張', () => {
  it('番号から、条件とステップの区別と、根元の条件からの深さを決める', () => {
    const useCase = parseUseCase(
      withExtensions(`2a. 日程が無い:
  2a1. システムは、近い日を示す。
  2a1a. 近い日も無い:
    2a1a1. 失敗で終わる。

*a. 電波が無い:
  *a1. システムは、後で送る。`),
    );

    expect(sectionOf(useCase, 'extensions')?.lines).toMatchObject([
      { id: '2a', kind: 'condition', anchor: '2', branch: '2a', depth: 0, text: '日程が無い:' },
      { id: '2a1', kind: 'step', anchor: '2', branch: '2a', depth: 1 },
      { id: '2a1a', kind: 'condition', anchor: '2', branch: '2a', depth: 2 },
      { id: '2a1a1', kind: 'step', anchor: '2', branch: '2a', depth: 3 },
      { id: '*a', kind: 'condition', anchor: '*', branch: '*a', depth: 0 },
      { id: '*a1', kind: 'step', anchor: '*', branch: '*a', depth: 1 },
    ]);
  });

  it('ハイフンで範囲を書いた番号は、範囲の最初のステップの拡張になり、番号は書かれたまま残る', () => {
    const useCase = parseUseCase(withExtensions('9-10a. やめた:\n  9-10a1. 確かめる。\n  9-10a1a. 続けると答えた:'));

    expect(sectionOf(useCase, 'extensions')?.lines).toMatchObject([
      { id: '9-10a', kind: 'condition', anchor: '9', branch: '9-10a', depth: 0, text: 'やめた:' },
      { id: '9-10a1', kind: 'step', anchor: '9', branch: '9-10a', depth: 1 },
      { id: '9-10a1a', kind: 'condition', anchor: '9', branch: '9-10a', depth: 2 },
    ]);
  });

  it('範囲の番号を多く並べた続きの行も、待たせずに読む', { timeout: 2000 }, () => {
    const continuation = `${Array(26).fill('1-2b').join(', ')} でも同じ。`;
    const useCase = parseUseCase(withExtensions(`2a. 日程が無い:\n  ${continuation}`));

    expect(sectionOf(useCase, 'extensions')?.lines).toMatchObject([{ id: '2a', text: `日程が無い:\n${continuation}` }]);
  });

  it('入れ子の拡張が離れた場所に書かれていても、原文の順に並べる', () => {
    const useCase = parseUseCase(withExtensions('*a. やめた:\n  *a1. 確かめる。\n  *a2. 消す。\n  *a1a. 続けると答えた:\n    *a1a1. 残す。'));

    expect(sectionOf(useCase, 'extensions')?.lines.map((line) => line.id)).toEqual(['*a', '*a1', '*a2', '*a1a', '*a1a1']);
  });

  it('コードブロックの中にある番号を、拡張として数えない', () => {
    const useCase = parseUseCase(withExtensions('2a. 日程が無い:\n  2a1. 次の形で示す。\n    ```\n    2b. 例\n    ```'));

    expect(sectionOf(useCase, 'extensions')?.lines).toMatchObject([{ id: '2a' }, { id: '2a1', detail: '```\n2b. 例\n```' }]);
  });

  it.each([
    ['拡張の番号', '2a へ戻る。'],
    ['小数', '1.5 秒だけ待つ。'],
    ['人数', '3 名まで受ける。'],
    ['ファイル名', '2b.txt に残す。'],
  ])('%sで始まる続きの行を、拡張の番号とみなさない', (_, continuation) => {
    const useCase = parseUseCase(withExtensions(`2a. 日程が無い:\n  2a1. 近い日を示す。\n  ${continuation}\n2b. 雨:`));

    expect(sectionOf(useCase, 'extensions')?.lines).toMatchObject([{ id: '2a' }, { id: '2a1', text: `近い日を示す。\n${continuation}` }, { id: '2b' }]);
  });

  it('条件の下の番号付きリストと、番号で始まる箇条書きを、条件の中に残す', () => {
    const useCase = parseUseCase(withExtensions('2a. 日程が無い:\n  1. 近い日を示す。\n  2. 日を選び直す。\n  - 404: 見つからない\n2b. 雨:'));

    expect(sectionOf(useCase, 'extensions')?.lines).toMatchObject([
      { id: '2a', text: '日程が無い:', detail: '1. 近い日を示す。\n2. 日を選び直す。\n- 404: 見つからない' },
      { id: '2b' },
    ]);
  });

  it.each([
    ['箇条書きの項目', '- 2a. 日程が無い:'],
    ['エスケープした *', '\\*a. 日程が無い:'],
  ])('%sとして書かれた番号も、拡張として読む', (_, line) => {
    expect(sectionOf(parseUseCase(withExtensions(line)), 'extensions')?.lines).toMatchObject([{ text: '日程が無い:' }]);
  });

  it.each([
    ['番号の付いた拡張が無い', '日程が無ければ、日を改める。', { kind: 'noExtensions' }],
    ['元になる条件が無い', '2a1. システムは、近い日を示す。', { kind: 'missingBranch', id: '2a1', branch: '2a' }],
    ['同じ番号が 2 回ある', '2a. 日程が無い:\n2a. 小屋が閉まっている:', { kind: 'repeatedExtension', id: '2a' }],
    ['拡張の途中に段落がある', '2a. 日程が無い:\n\n途中の説明。\n\n2c. 雨:', { kind: 'paragraphBetweenNumbers' }],
    ['番号の範囲が「〜」で書かれている', '2a. 日程が無い:\n  2a1. 近い日を示す。\n2〜3b. どちらか:\n  2〜3b1. 残す。\n3a. 雨:', { kind: 'unreadableNumber', number: '2〜3b' }],
    ['空行のあとの番号の範囲が「〜」で書かれている', '2a. 日程が無い:\n\n2〜3b. どちらか:', { kind: 'unreadableNumber', number: '2〜3b' }],
    ['範囲の終わりが始まりより前にある', '2a. 日程が無い:\n10-9b. どちらか:', { kind: 'unreadableNumber', number: '10-9b' }],
    ['範囲の始まりと終わりが同じ', '2a. 日程が無い:\n3-3b. どちらか:', { kind: 'unreadableNumber', number: '3-3b' }],
    ['最初の番号が、並べて書かれている', '1a、2a. 日程が無い:\n2b. 雨:', { kind: 'unreadableNumber', number: '1a、2a' }],
    ['番号が強調されている', '2a. 日程が無い:\n**2b.** 雨:', { kind: 'unreadableNumber', number: '2b' }],
    ['箇条書きの番号の範囲が「〜」で書かれている', '- 2a. 日程が無い:\n- 2〜3b. 雨:', { kind: 'unreadableNumber', number: '2〜3b' }],
    ['番号の行がコメントになっている', '2a. 日程が無い:\n<!--\n2b. 廃止:\n-->\n3a. 雨:', { kind: 'commentInNumbers' }],
    ['条件の番号に区切りが無い', '2a. 日程が無い:\n  2a1. 近い日を示す。\n2b 雨が降る:', { kind: 'unreadableNumber', number: '2b' }],
    ['範囲の条件の番号に区切りが無い', '2a. 日程が無い:\n2-3b 雨が降る:', { kind: 'unreadableNumber', number: '2-3b' }],
    ['条件の番号の区切りに、英字がじかに続く', '2a. 日程が無い:\n  2a1. 近い日を示す。\n2b.SMS が届かない:\n  1. 再送する。', { kind: 'unreadableNumber', number: '2b' }],
    ['どのステップでも起きる条件の番号の区切りに、英字がじかに続く', '2a. 日程が無い:\n*a.GPS が切れる:', { kind: 'unreadableNumber', number: '*a' }],
    ['エスケープした * の番号の区切りに、英字がじかに続く', '2a. 日程が無い:\n\\*a.GPS が切れる:', { kind: 'unreadableNumber', number: '*a' }],
    ['箇条書きの番号の区切りに、英字がじかに続く', '- 2a. 日程が無い:\n- 2b.SMS が届かない:', { kind: 'unreadableNumber', number: '2b' }],
    ['強調した条件の番号の区切りに、英字がじかに続く', '2a. 日程が無い:\n**2b.SMS が届かない:**', { kind: 'unreadableNumber', number: '2b' }],
  ])('%sときは、理由を添えて、節を原文の Markdown のまま残す', (_, extensions, reason) => {
    expect(parseUseCase(withExtensions(extensions)).sections.at(-1)).toEqual({
      kind: 'markdown',
      heading: '拡張',
      markdown: extensions,
      unparsed: { reason, line: 9 },
    });
  });
});
