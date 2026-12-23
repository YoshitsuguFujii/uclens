import { describe, expect, it } from 'vitest';
import { findInBlock, type TextPosition } from './findText';

function matchedTexts(chunks: string[], query: string): string[] {
  const indexOf = ({ chunkIndex, offset }: TextPosition) => chunks.slice(0, chunkIndex).join('').length + offset;
  return findInBlock(chunks, query).map(({ start, end }) => chunks.join('').slice(indexOf(start), indexOf(end)));
}

it.each([
  ['大文字で書かれた語を、小文字で', 'UC-003 を開く', 'uc-003', 'UC-003'],
  ['小文字で書かれた語を、大文字で', 'uc-003 を開く', 'UC-003', 'uc-003'],
  ['全角で書かれた番号を、半角で', '「ＵＣ－００３」を開く', 'uc-003', 'ＵＣ－００３'],
  ['半角で書かれた番号を、全角で', '「UC-003」を開く', 'ＵＣ－００３', 'UC-003'],
  ['半角カナで書かれた語を、全角で', '次のﾍﾟｰｼﾞへ', 'ページ', 'ﾍﾟｰｼﾞ'],
  ['濁点を分けて書いた語を、合成済みの文字で', 'まと\u3099から', 'まど', 'まと\u3099'],
  ['そろえると文字が増える記号の後ろの語を、そのまま', '㌔と㍉の予約', '予約', '予約'],
  ['UTF-16 で 2 つ分の文字の後ろの語を、そのまま', '𠮷野家の予約', '予約', '予約'],
  ['改行で分かれた語を、空白で', 'book\na stay', 'book a stay', 'book\na stay'],
  ['続く空白を挟む語を、空白 1 つで', 'book  a stay', 'book a', 'book  a'],
])('%s探すと、書かれたままの文字の範囲を返す', (_, text, query, expected) => {
  expect(matchedTexts([text], query)).toEqual([expected]);
});

it('濁点を分けて書いた文字を、濁点の無い文字では拾わない', () => {
  expect(findInBlock(['か\u3099'], 'か')).toEqual([]);
});

it('すべての一致を、前から順に、重ならないように返す', () => {
  expect(findInBlock(['ああああ、ああ'], 'ああ').map(({ start }) => start.offset)).toEqual([0, 2, 5]);
});

it('そろえると同じ文字の繰り返しになる 1 文字は、1 つの一致にする', () => {
  expect(matchedTexts(['ﬀ'], 'f')).toEqual(['ﬀ']);
});

it.each([
  ['空の語', ''],
  ['空白だけの語', ' 　'],
])('%sは、どこにも一致しない', (_, query) => {
  expect(findInBlock(['予約 する'], query)).toEqual([]);
});

describe('装飾で分かれた文字のかたまり', () => {
  it('またいだ一致の始まりと終わりを、それぞれのかたまりの中の位置で返す', () => {
    expect(findInBlock(['日程を', '予', '約する'], '程を予約')).toEqual([
      { start: { chunkIndex: 0, offset: 1 }, end: { chunkIndex: 2, offset: 1 } },
    ]);
  });

  it('1 つのかたまりの端から端までの一致は、隣のかたまりの位置を使わない', () => {
    expect(findInBlock(['日程を', '予約', 'する'], '予約')).toEqual([
      { start: { chunkIndex: 1, offset: 0 }, end: { chunkIndex: 1, offset: 2 } },
    ]);
  });
});
