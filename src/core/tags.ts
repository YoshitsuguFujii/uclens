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
