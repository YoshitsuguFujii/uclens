// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { closedBranchIdAt, findRanges } from './findRanges';
import { renderUseCase } from './testing';

function find(body: string, query: string, { isOpen = true } = {}): Range[] {
  document.body.innerHTML = renderUseCase(`# UC-010: 荷上げ\n\n- レベル: 要約\n\n${body}`, 'flow', { isOpen, keepsClosedBranchesInDom: true });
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
  const body = '[見積](./見積.xlsx)を送る。';

  it('一致しない', () => {
    expect(found(body, 'リンク切れ')).toEqual([]);
    expect(document.body.textContent).toContain('リンク切れ');
  });

  it('前後の原文は、続けて読める語として一致する', () => {
    expect(found(body, '見積を送る')).toHaveLength(1);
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
