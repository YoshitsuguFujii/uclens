import type { UseCase } from './model';
import { byNaturalOrder } from './naturalOrder';
import { foldWidthAndCase } from './search';

/** 全角と半角、大文字と小文字だけが違うタグを、同じタグとみなすための値。 */
export function tagKey(tag: string): string {
  return foldWidthAndCase(tag);
}

/** 書かれた順のまま、同じタグは最初の書き方だけを残す。 */
export function withoutSameTags(tags: string[]): string[] {
  const written = new Map<string, string>();
  for (const tag of tags) {
    if (!written.has(tagKey(tag))) written.set(tagKey(tag), tag);
  }
  return [...written.values()];
}

export type TagCount = { tag: string; count: number };

/** UC の多い順。同じ数なら名前の順。書き方が分かれているタグは、最初の UC の書き方で出す。 */
export function countTags(useCases: UseCase[]): TagCount[] {
  const byKey = Map.groupBy(useCases.flatMap(({ tags }) => tags), tagKey);
  return [...byKey.values()]
    .flatMap((written) => (written[0] === undefined ? [] : [{ tag: written[0], count: written.length }]))
    .sort((a, b) => b.count - a.count || byNaturalOrder(a.tag, b.tag));
}

export function searchTags(tags: TagCount[], query: string): TagCount[] {
  return tags.filter(({ tag }) => tagKey(tag).includes(tagKey(query.trim())));
}
