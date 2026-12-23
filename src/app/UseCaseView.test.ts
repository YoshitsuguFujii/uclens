import { describe, expect, it } from 'vitest';
import { renderUseCase } from './testing';

const EXTENSIONS = '## 拡張\n\n2a. 日程が無い:\n  2a1. 近い日を示す。\n*a. 電波が無い:\n  *a1. 後で送る。\n3a. 荷が多い:';

describe.each(['flow', 'source'] as const)('%s の表示で枝をすべて開くと、ステップと拡張の文を、どれもちょうど 1 回出す', (view) => {
  it.each([
    ['ステップを読める UC', '## 主成功シナリオ\n\n1. 荷上げを頼む。\n2. 日程を示す。'],
    ['ステップの途中に段落があって読めない UC', '## 主成功シナリオ\n\n1. 荷上げを頼む。\n\n途中の説明。\n\n2. 日程を示す。'],
  ])('%s', (_, steps) => {
    const html = renderUseCase(`# UC-010: 荷上げ\n\n- レベル: 要約\n\n${steps}\n\n${EXTENSIONS}`, view);

    for (const text of ['荷上げを頼む。', '日程を示す。', '日程が無い:', '近い日を示す。', '電波が無い:', '後で送る。', '荷が多い:']) {
      expect(html.split(text), text).toHaveLength(2);
    }
  });
});

it.each([
  ['見出し', '## [未決]: 後で決める\n\n本文。', '[未決]: 後で決める'],
  ['ステップ', '## 主成功シナリオ\n\n1. 頼む。\n2. [小屋番]: 日程を示す。', '[小屋番]: 日程を示す。'],
  ['拡張の条件', '## 拡張\n\n2a. [圏外]: 保存できない。', '[圏外]: 保存できない。'],
  ['拡張のステップ', '## 拡張\n\n2a. 圏外:\n  2a1. [端末]: 後で送る。', '[端末]: 後で送る。'],
  ['属性', '- 備考: [注意]: 前日まで。', '[注意]: 前日まで。'],
  ['属性の次の行', '- 備考:\n  [注意]: 前日まで。', '[注意]: 前日まで。'],
])('リンクの定義に見える%sの文を、書かれた文字のまま出す', (_, body, text) => {
  expect(renderUseCase(`# UC-010: 荷上げ\n\n- レベル: 要約\n\n${body}`, 'source')).toContain(text);
});

it.each([
  ['不等号', '> 99%', '&gt; 99%'],
  ['見出しの記号', '# 3 の札', '# 3 の札'],
  ['負の符号', '- 5 度', '- 5 度'],
  ['正の符号', '+ 10%', '+ 10%'],
  ['箇条書きの記号', '* 必須', '* 必須'],
  ['番号', '3. 番目', '3. 番目'],
])('%sで始まる属性の値を、書かれた記号のまま出す', (_, value, shown) => {
  expect(renderUseCase(`# UC-010: 荷上げ\n\n- レベル: 要約\n- 備考: ${value}`, 'source')).toContain(`<p>${shown}</p>`);
});

it('ラベルのある項目と無い項目が混ざる一覧では、ラベルのある項目だけにコロンを付ける', () => {
  const html = renderUseCase('# UC-010: 荷上げ\n\n- レベル: 要約\n- 備考: 前日まで\n- 手引きを参照', 'source');

  expect(html).toContain('手引きを参照');
  expect(html.match(/[^>]*：/g)).toEqual(['備考：']);
});

it('属性の下に続く箇条書きは、箇条書きのまま出す', () => {
  const html = renderUseCase('# UC-010: 荷上げ\n\n- レベル: 要約\n- 備考: 前日まで\n  - 雨の日を除く', 'source');

  expect(html).toContain('<p>前日まで</p>');
  expect(html).toMatch(/<li>雨の日を除く<\/li>/);
});

it('番号の重複で枝にできない主成功シナリオを、書かれた番号のまま出す', () => {
  const html = renderUseCase('# UC-1: 題\n\n- レベル: 要約\n\n## 主成功シナリオ\n\n1. 一\n2. 二\n2. 二の重複\n5. 五\n', 'flow');

  expect(html).toContain('ステップ 2 が 2 回以上ある');
  expect([...html.matchAll(/<li value="(\d+)">([^<]*)/g)].map(([, number, text]) => [number, text])).toEqual([
    ['1', '一'],
    ['2', '二'],
    ['2', '二の重複'],
    ['5', '五'],
  ]);
});

it('条件の下にリストで書かれた中身を、枝を開いたときだけ出す', () => {
  const text = '# UC-010: 荷上げ\n\n## 主成功シナリオ\n\n1. 頼む。\n\n## 拡張\n\n1a. 日程が無い:\n  1. 近い日を示す。\n  2. 日を選び直す。';

  const closed = renderUseCase(text, 'flow', { isOpen: false });
  expect(closed).toContain('日程が無い:');
  expect(closed).not.toContain('近い日を示す。');
  expect(renderUseCase(text, 'flow')).toContain('近い日を示す。');
});

it('閉じた枝の中身も DOM に置くときは、閉じた枝の中身だけを隠す', () => {
  const text = '# UC-010: 荷上げ\n\n## 主成功シナリオ\n\n1. 頼む。\n\n## 拡張\n\n1a. 日程が無い:\n  1a1. 近い日を示す。';

  expect(renderUseCase(text, 'flow', { isOpen: false, keepsClosedBranchesInDom: true })).toMatch(/<div hidden="" data-branch="1a".*近い日を示す。/);
  expect(renderUseCase(text, 'flow', { keepsClosedBranchesInDom: true })).not.toContain('hidden=""');
});

it.each(['flow', 'source'] as const)('中身の無い節の見出しを、%s の表示でも出す', (view) => {
  const html = renderUseCase('# UC-010: 荷上げ\n\n- レベル: 要約\n\n## 未決事項\n\n## 主成功シナリオ\n\n1. 頼む。\n\n## 関連情報\n', view);

  expect(html).toContain('未決事項');
  expect(html).toContain('関連情報');
});

it.each(['flow', 'source'] as const)('コメントにしたステップ・拡張・属性を、%s の表示に出さない', (view) => {
  const comment = (line: string) => `<!--\n${line}\n-->`;
  const html = renderUseCase(
    `# UC-010: 荷上げ\n\n- レベル: 要約\n${comment('- 主アクター: 旧担当')}\n\n## 主成功シナリオ\n\n1. 頼む。\n${comment('2. 旧手順')}\n3. 示す。\n\n## 拡張\n\n1a. 雨:\n${comment('1b. 廃止:')}\n3a. 雪:`,
    view,
  );

  for (const text of ['旧担当', '旧手順', '廃止', '--']) expect(html).not.toContain(text);
  for (const text of ['要約', '頼む。', '示す。', '1a. 雨:', '3a. 雪:']) expect(html).toContain(text);
});

describe('アクターと境界の図', () => {
  const page = (fields: string, isDiagramOpen: boolean) => renderUseCase(`# UC-010: 荷上げ\n\n- レベル: 要約\n${fields}`, 'flow', { isDiagramOpen });

  it.each([
    ['主アクターがあれば、開くボタンを出す', '- 主アクター: 小屋番', true],
    ['二次アクターだけでも、開くボタンを出す', '- 二次アクター: 運送会社', true],
    ['アクターの欄が無ければ、開くボタンを出さない', '- トリガー: 食料が減る', false],
  ])('%s', (_, fields, isShown) => {
    expect(page(fields, false).includes('アクターと境界を図で見る')).toBe(isShown);
  });

  it('開くまでは、図を出さない', () => {
    expect(page('- 主アクター: 小屋番', false)).not.toContain('<figure');
  });

  it('開くと、境界の名前を出し、主アクター、UC、二次アクターの順に並べ、アクターごとに線を引く', () => {
    const figure = page('- 主アクター: 小屋番\n- 二次アクター: 運送会社、倉庫', true).match(/<figure.*<\/figure>/s)?.[0] ?? '';
    const positions = ['小屋番', '荷上げ', '運送会社', '倉庫'].map((text) => figure.indexOf(text));

    expect(figure).toContain('>work<');
    expect(positions).not.toContain(-1);
    expect(positions).toEqual(positions.toSorted((a, b) => a - b));
    expect(figure.match(/<line /g)).toHaveLength(3);
  });

  it('アクターの欄が無くなれば、開いていても図を出さない', () => {
    expect(page('- トリガー: 食料が減る', true)).not.toContain('<figure');
  });
});

describe('題名の下に出した属性だけの節', () => {
  const page = (after: string) => renderUseCase(`# UC-010: 荷上げ\n\n## 基本情報\n\n- レベル: 要約\n- 主アクター: 小屋番\n\n${after}`, 'flow');

  it('見出しも一覧も出さない', () => {
    const html = page('## 主成功シナリオ\n\n1. 頼む。');

    expect(html).not.toContain('基本情報');
    expect(html).not.toContain('<dl');
  });

  it('後ろに文章が続くときは、見出しを残す', () => {
    const html = page('去年から変わらない。\n\n## 主成功シナリオ\n\n1. 頼む。');

    expect(html.indexOf('基本情報')).toBeGreaterThan(-1);
    expect(html.indexOf('基本情報')).toBeLessThan(html.indexOf('去年から変わらない。'));
  });

  it('題名の下に出さない属性があれば、見出しとその属性を残す', () => {
    const html = page('- トリガー: 食料が減る');

    expect(html).toContain('基本情報');
    expect(html).toContain('食料が減る');
  });
});

describe('検索の色が付くように、文を入れる要素', () => {
  it('枝を持つステップの文を、枝の一覧とは別の要素に入れる', () => {
    const html = renderUseCase('# UC-010: 荷上げ\n\n- レベル: 要約\n\n## 主成功シナリオ\n\n1. 頼む。\n2. 日程を示す。\n\n## 拡張\n\n2a. 日程が無い:\n  2a1. 近い日を示す。', 'flow');

    expect(html).toContain('<div>日程を示す。</div><ul');
  });

  it.each([
    ['レベル', /<svg[^>]*>(?:(?!<\/svg>).)*<\/svg><span>要約<\/span>/],
    ['ステップの番号', /<span class="grid [^>]*><span>2<\/span><\/span>/],
    ['枝の番号', /<button [^>]*><span>2a<\/span><\/button>/],
  ])('%sを、並べ方を決める要素やボタンの直下に置かず、文字だけの要素に入れる', (_, shown) => {
    expect(renderUseCase('# UC-010: 荷上げ\n\n- レベル: 要約\n\n## 主成功シナリオ\n\n1. 頼む。\n2. 日程を示す。\n\n## 拡張\n\n2a. 日程が無い:\n  2a1. 近い日を示す。', 'flow')).toMatch(shown);
  });

  it('行を空けた箇条書きの、段落と段落の間には、空の要素を足さない', () => {
    const html = renderUseCase('# UC-010: 荷上げ\n\n- レベル: 要約\n\n## 備考\n\n- 予約金は返す\n\n  休業のときは必ず返す', 'source');

    expect(html).toContain('休業のときは必ず返す');
    expect(html).not.toMatch(/<div>\s*<\/div>/);
  });

  it.each([
    ['下に箇条書きを持つ項目', '- 予約金は返す\n  - 休業のときは必ず返す', '<li><div>予約金は返す\n</div><ul>'],
    ['下にコードを持つ項目', '- 次を打つ\n  ```\n  uclens .\n  ```', '<li><div>次を打つ\n</div><pre>'],
  ])('%sの文を、下のものとは別の要素に入れる', (_, list, shown) => {
    expect(renderUseCase(`# UC-010: 荷上げ\n\n- レベル: 要約\n\n## 備考\n\n${list}`, 'source')).toContain(shown);
  });

  it('下に何も持たない項目は、項目の直下に文を置く', () => {
    expect(renderUseCase('# UC-010: 荷上げ\n\n- レベル: 要約\n\n## 備考\n\n- 予約金は返す', 'source')).toContain('<li>予約金は返す</li>');
  });
});
