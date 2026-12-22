import { describe, expect, it } from 'vitest';
import { parseUseCase } from '../core/testing';
import type { Destination } from '../core/model';
import { visibleDestination } from './reveal';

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
