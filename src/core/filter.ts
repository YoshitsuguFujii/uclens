import type { PlainDocument, TagPath, UseCase } from './model';
import { searchDocuments } from './search';
import { isSameTag, isTagWithin } from './tags';

/** tags は、選んだタグ。その下のタグを持つ文書も当てはまる。 */
export type DocumentFilter = { text: string; tags: readonly TagPath[] };

export const NO_FILTER: DocumentFilter = { text: '', tags: [] };

export function isFiltering({ text, tags }: DocumentFilter): boolean {
  return text.trim() !== '' || tags.length > 0;
}

export function filterDocuments<Document extends UseCase | PlainDocument>(documents: Document[], { text, tags }: DocumentFilter): Document[] {
  return searchDocuments(documents, text).filter((document) => tags.every((selected) => document.tags.some((tag) => isTagWithin(tag, selected))));
}

export function isTagSelected({ tags }: DocumentFilter, tag: TagPath): boolean {
  return tags.some((selected) => isSameTag(selected, tag));
}

export function toggleTag(filter: DocumentFilter, tag: TagPath): DocumentFilter {
  const others = filter.tags.filter((selected) => !isSameTag(selected, tag));
  return { ...filter, tags: isTagSelected(filter, tag) ? others : [...others, tag] };
}

export function withoutTags(filter: DocumentFilter): DocumentFilter {
  return { ...filter, tags: NO_FILTER.tags };
}
