// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { closedBranchIdAt, findRanges } from './findRanges';
import { renderUseCase } from './testing';

function find(body: string, query: string, { isOpen = true, isDiagramOpen = false } = {}): Range[] {
  document.body.innerHTML = renderUseCase(`# UC-010: 荷上げ\n\n- レベル: 要約\n\n${body}`, 'flow', { isOpen, isDiagramOpen });
  return findRanges(document.body, query);
}
const found = (body: string, query: string) => find(body, query).map(String);

it('強調やリンクの途中で要素が分かれていても、続けて読める語に一致する', () => {
  expect(found('小屋を**予約**[する](https://example.com/)前に確かめる。', '予約する')).toEqual(['予約する']);
});

it.each([
  ['段落', '前日に頼む。\n\n日程を示す。', '頼む。 日程'],
  ['ステップ', '## 主成功シナリオ\n\n1. 前日に頼む。\n2. 日程を示す。', '頼む。2日程'],
  ['改行', '前日に頼む。  \n日程を示す。', '頼む。 日程'],
])('%sで分かれた文は、続けて読んだ語に一致しない', (_, body, query) => {
  expect(found(body, query)).toEqual([]);
  expect(found(body, '日程')).toEqual(['日程']);
});

describe('画面が原文に足した文字', () => {
  const steps = '## 主成功シナリオ\n\n1. 頼む。';

  it.each([
    ['開けないリンクの印', '[見積](./見積.xlsx)を送る。', 'リンク切れ'],
    ['画像の代わりに出す印', '![小屋](./hut.png)', '画像'],
    ['説明の無い画像の、ファイルのパス', '![](./hut.png)', 'hut.png'],
    ['原文に無いスコープ', steps, 'スコープ'],
    ['どのステップでも起きる拡張の見出し', `${steps}\n\n## 拡張\n\n*a. 雨:`, 'どのステップでも'],
    ['枝の形にできない理由', '## 主成功シナリオ\n\n1. 頼む。\n1. 示す。\n3. 送る。', '枝の形にできない'],
    ['見せ方の切り替え', `${steps}\n\n## 拡張\n\n1a. 雨:`, '原文の並び'],
    ['図を開くボタン', `- 主アクター: 小屋番\n\n${steps}`, '図で見る'],
  ])('%sには、一致しない', (_, body, added) => {
    expect(found(body, added)).toEqual([]);
    expect(document.body.textContent).toContain(added);
  });

  it('アクターと境界の図の中の文字には、一致しない', () => {
    expect(find(`- 主アクター: 小屋番\n\n${steps}`, '小屋番', { isDiagramOpen: true }).map(String)).toEqual(['小屋番']);
    expect(document.querySelector('figure')?.textContent).toContain('小屋番');
  });

  it('ディレクトリの名前から決めたレベルには、一致しない', () => {
    document.body.innerHTML = renderUseCase(`# UC-010: 荷上げ\n\n${steps}`, 'flow', { path: 'summary/UC-010.md' });

    expect(findRanges(document.body, '要約')).toEqual([]);
    expect(document.body.textContent).toContain('要約');
  });

  it.each([
    ['開けないリンクの印', '[見積](./見積.xlsx)を送る。', '見積を送る'],
    ['画像の代わりに出す印', '荷を![小屋の図](./hut.png)で示す。', '荷を小屋の図で示す'],
  ])('%sの前後の原文は、続けて読める語として一致する', (_, body, query) => {
    expect(found(body, query)).toHaveLength(1);
  });
});

describe('枝の中の一致', () => {
  const body = '## 主成功シナリオ\n\n1. 予約を頼む。\n2. 予約を示す。\n\n## 拡張\n\n1a. 雨:\n  1a1. 予約を延ばす。\n2a. 雪:\n  2a1. 予約を消す。';

  it('閉じた枝の中も、画面に並ぶ順に、枝の番号とともに見つける', () => {
    expect(find(body, '予約', { isOpen: false }).map(closedBranchIdAt)).toEqual([null, '1a', null, '2a']);
  });

  it('開いた枝の中なら、枝の番号を返さない', () => {
    expect(find(body, '予約').map(closedBranchIdAt)).toEqual([null, null, null, null]);
  });
});
