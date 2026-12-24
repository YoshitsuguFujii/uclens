import { foldWidthAndCase } from './foldWidthAndCase';

/** offset は、かたまりの中の UTF-16 の位置。 */
export type TextPosition = { chunkIndex: number; offset: number };

export type TextMatch = { start: TextPosition; end: TextPosition };

export function findInBlock(chunks: string[], query: string): TextMatch[] {
  const word = joinFolded(foldCharacters(query));
  if (word.trim() === '') return [];
  const characters = foldCharacters(chunks.join(''));
  const text = joinFolded(characters);
  const origins = characters.flatMap((character) => Array.from({ length: character.folded.length }, () => character));

  const matches: TextMatch[] = [];
  let index = text.indexOf(word);
  while (index !== -1) {
    const first = origins[index];
    const last = origins[index + word.length - 1];
    if (!first || !last) break;
    matches.push({ start: positionOf(chunks, first.originalStart), end: endPositionOf(chunks, last.originalEnd) });
    let next = index + word.length;
    while (origins[next] === last) next += 1;
    index = text.indexOf(word, next);
  }
  return matches;
}

type FoldedCharacter = { folded: string; originalStart: number; originalEnd: number };

// 濁点を分けて書いた文字は、濁点と合わせて 1 文字としてそろえる。分けてそろえると、合成済みの文字と一致しない
const CHARACTER = /.[\p{M}ﾞﾟ]*/gsu;

function foldCharacters(text: string): FoldedCharacter[] {
  let isAfterSpace = false;
  return Array.from(text.matchAll(CHARACTER), ({ 0: character, index }) => {
    const isSpace = /^\s+$/.test(character);
    // 改行や続く空白は、画面では 1 つの空白に見える
    const folded = isSpace ? (isAfterSpace ? '' : ' ') : foldWidthAndCase(character);
    isAfterSpace = isSpace;
    return { folded, originalStart: index, originalEnd: index + character.length };
  });
}

function joinFolded(characters: FoldedCharacter[]): string {
  return characters.map(({ folded }) => folded).join('');
}

function positionOf(chunks: string[], index: number): TextPosition {
  let chunkStart = 0;
  for (const [chunkIndex, { length }] of chunks.entries()) {
    if (index < chunkStart + length) return { chunkIndex, offset: index - chunkStart };
    chunkStart += length;
  }
  throw new RangeError('文字のかたまりの外の位置です');
}

/** 一致の終わりは、次のかたまりの先頭ではなく、最後の文字があるかたまりの中に置く。 */
function endPositionOf(chunks: string[], end: number): TextPosition {
  const { chunkIndex, offset } = positionOf(chunks, end - 1);
  return { chunkIndex, offset: offset + 1 };
}
