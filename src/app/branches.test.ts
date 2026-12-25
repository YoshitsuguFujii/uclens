import { describe, expect, it } from 'vitest';
import { branchKey, branchesToOpen, togglesBranch } from './branches';

describe('移った先が見えるように開く枝', () => {
  it('入れ子の拡張へ移るときは、その根元の条件の枝', () => {
    expect(branchesToOpen({ kind: 'extension', path: 'UC-010.md', id: '2b2a1' })).toEqual([branchKey('UC-010.md', '2b')]);
  });

  it('ステップや文書へ移るときは、無し', () => {
    expect(branchesToOpen({ kind: 'step', path: 'UC-010.md', number: '2' })).toEqual([]);
    expect(branchesToOpen({ kind: 'document', path: 'UC-010.md', fragment: null })).toEqual([]);
  });
});

describe('条件の行を押したとき', () => {
  const text = { closest: () => null };
  const button = { closest: (selector: string) => (selector === 'button' ? {} : null) };
  const link = { closest: (selector: string) => (selector === 'a' ? {} : null) };

  it.each([
    ['文字の上なら、開閉する', text, { isCollapsed: true }, true],
    ['選択の情報が無くても、開閉する', text, null, true],
    ['リンクの上なら、開閉しない', link, { isCollapsed: true }, false],
    ['文字を選択していれば、開閉しない', text, { isCollapsed: false }, false],
    ['番号のボタンなら、文字を選択していても開閉する', button, { isCollapsed: false }, true],
  ])('%s', (_, clicked, selection, expected) => {
    expect(togglesBranch(clicked, selection)).toBe(expected);
  });
});
