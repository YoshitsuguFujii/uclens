// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseUseCase } from '../core/testing';
import type { Destination } from '../core/model';
import { reveal, visibleDestination } from './reveal';
import { renderUseCase } from './testing';

const useCaseWith = (extensions: string, heading = '拡張') =>
  parseUseCase(`# UC-010: 荷上げを頼む\n\n## 主成功シナリオ\n\n1. 頼む。\n2. 示す。\n\n## ${heading}\n\n${extensions}`);
const heading = (fragment: string | null): Destination => ({ kind: 'document', path: 'UC-010.md', fragment });

describe('拡張の節を指すリンクの行き先', () => {
  const attached = useCaseWith('2a. 日程が無い:\n  2a1. 近い日を示す。\n1a. 急ぎ:');

  it('フローで節が出ないときは、最初に書かれた枝', () => {
    expect(visibleDestination(heading('拡張'), attached, 'flow')).toEqual({ kind: 'extension', path: 'UC-010.md', id: '2a' });
  });

  it('節の見出しに番号があっても、最初に書かれた枝', () => {
    expect(visibleDestination(heading('3-拡張'), useCaseWith('1a. 急ぎ:', '3. 拡張'), 'flow')).toMatchObject({ kind: 'extension', id: '1a' });
  });

  it.each([
    ['原文の並びでは、節の見出し', attached, 'source', '拡張'],
    ['ステップの無い拡張が節に残るときは、節の見出し', useCaseWith('9a. 急ぎ:'), 'flow', '拡張'],
    ['ほかの見出しを指すときは、その見出し', attached, 'flow', '主成功シナリオ'],
    ['文書を指すときは、文書', attached, 'flow', null],
  ] as const)('%s', (_, useCase, view, fragment) => {
    expect(visibleDestination(heading(fragment), useCase, view)).toEqual(heading(fragment));
  });
});

describe('検索のために閉じた枝の中身が DOM にあるとき', () => {
  beforeEach(() => {
    // jsdom に無いもの
    vi.stubGlobal('CSS', { escape: (text: string) => text });
    Element.prototype.scrollIntoView = () => {};
  });
  afterEach(() => vi.unstubAllGlobals());

  const revealedIn = (isOpen: boolean, destination: Destination) => {
    const body = '## 主成功シナリオ\n\n1. 頼む。\n\n## 拡張\n\n1a. 雨:\n\n   ### 備考\n\n  1a1. 延ばす。\n\n## 備考\n\n前日まで。';
    document.body.innerHTML = renderUseCase(`# UC-010: 荷上げ\n\n${body}`, 'flow', { isOpen, keepsClosedBranchesInDom: true });
    const isFound = reveal(document.body, destination);
    return { isFound, tag: document.querySelector('.arrival-flash')?.tagName };
  };

  it('枝の中のステップへは、枝が開いているときだけ移る', () => {
    const step: Destination = { kind: 'extension', path: 'UC-010.md', id: '1a1' };

    expect(revealedIn(true, step)).toEqual({ isFound: true, tag: 'DIV' });
    expect(revealedIn(false, step)).toEqual({ isFound: false, tag: undefined });
  });

  it('枝の中に同じ名前の見出しがあっても、見えている見出しへ移る', () => {
    expect(revealedIn(true, heading('備考'))).toEqual({ isFound: true, tag: 'H3' });
    expect(revealedIn(false, heading('備考'))).toEqual({ isFound: true, tag: 'H2' });
  });
});
