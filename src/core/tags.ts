import { foldWidthAndCase } from './foldWidthAndCase';
import type { TagPath, UseCase } from './model';
import { byNaturalOrder } from './naturalOrder';

/** 空の部分は詰める。区切りと空白だけなら、部分の無い並びになる。 */
export function readTag(written: string): TagPath {
  return written
    .split(/[/／]/)
    .map((part) => part.trim())
    .filter((part) => part !== '');
}

export function tagName(tag: TagPath): string {
  return tag.join('/');
}

/** 全角と半角、大文字と小文字だけが違うタグを、同じタグとみなすための値。 */
export function tagKey(tag: TagPath): string {
  return foldWidthAndCase(tagName(tag));
}

export function isSameTag(a: TagPath, b: TagPath): boolean {
  return tagKey(a) === tagKey(b);
}

/** 同じタグか、その下のタグか。名前の部分ごとに比べるので、「機能性」は「機能」の下にならない。 */
export function isTagWithin(tag: TagPath, ancestor: TagPath): boolean {
  return isSameTag(tag.slice(0, ancestor.length), ancestor);
}

/** 書かれた順のまま、同じタグは最初の書き方だけを残す。 */
export function withoutSameTags(tags: TagPath[]): TagPath[] {
  return tags.filter((tag, index) => tags.findIndex((earlier) => isSameTag(earlier, tag)) === index);
}

export type TagCount = { tag: TagPath; count: number };

/** UC の多い順。同じ数なら名前の順。書き方が分かれているタグは、最初の UC の書き方で出す。 */
export function countTags(useCases: UseCase[]): TagCount[] {
  const byKey = Map.groupBy(useCases.flatMap(({ tags }) => tags), tagKey);
  return [...byKey.values()]
    .flatMap((written) => (written[0] === undefined ? [] : [{ tag: written[0], count: written.length }]))
    .sort((a, b) => b.count - a.count || byNaturalOrder(tagName(a.tag), tagName(b.tag)));
}

export function searchTags(tags: TagCount[], query: string): TagCount[] {
  return tags.filter(({ tag }) => tagKey(tag).includes(tagKey(readTag(query))));
}
