import type { PlainDocument, UseCase } from './model';
import { searchDocuments } from './search';
import { tagKey } from './tags';

/** tagKeys は、選んだタグを tagKey でそろえたもの。 */
export type DocumentFilter = { text: string; tagKeys: ReadonlySet<string> };

export const NO_FILTER: DocumentFilter = { text: '', tagKeys: new Set() };

export function isFiltering({ text, tagKeys }: DocumentFilter): boolean {
  return text.trim() !== '' || tagKeys.size > 0;
}

export function filterDocuments<Document extends UseCase | PlainDocument>(documents: Document[], { text, tagKeys }: DocumentFilter): Document[] {
  return searchDocuments(documents, text).filter((document) => {
    const written = new Set(document.tags.map(tagKey));
    return [...tagKeys].every((key) => written.has(key));
  });
}

export function isTagSelected({ tagKeys }: DocumentFilter, tag: string): boolean {
  return tagKeys.has(tagKey(tag));
}

export function toggleTag(filter: DocumentFilter, tag: string): DocumentFilter {
  const tagKeys = new Set(filter.tagKeys);
  if (!tagKeys.delete(tagKey(tag))) tagKeys.add(tagKey(tag));
  return { ...filter, tagKeys };
}

export function withoutTags(filter: DocumentFilter): DocumentFilter {
  return { ...filter, tagKeys: NO_FILTER.tagKeys };
}
