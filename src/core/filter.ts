import type { PlainDocument, TagPath, UseCase } from './model';
import { searchDocuments } from './search';
import { isSameTag, isTagWithin } from './tags';

/** 選んだタグの下のタグを持つ文書も当てはまる。 */
export type DocumentFilter = { text: string; selectedTags: readonly TagPath[] };

export const NO_FILTER: DocumentFilter = { text: '', selectedTags: [] };

export function isFiltering({ text, selectedTags }: DocumentFilter): boolean {
  return text.trim() !== '' || selectedTags.length > 0;
}

export function filterDocuments<Document extends UseCase | PlainDocument>(documents: Document[], { text, selectedTags }: DocumentFilter): Document[] {
  return searchDocuments(documents, text).filter((document) => selectedTags.every((selected) => document.tags.some((tag) => isTagWithin(tag, selected))));
}

export function isTagSelected({ selectedTags }: DocumentFilter, tag: TagPath): boolean {
  return selectedTags.some((selected) => isSameTag(selected, tag));
}

export function toggleTag(filter: DocumentFilter, tag: TagPath): DocumentFilter {
  const others = filter.selectedTags.filter((selected) => !isSameTag(selected, tag));
  return { ...filter, selectedTags: isTagSelected(filter, tag) ? others : [...others, tag] };
}

export function withoutTags(filter: DocumentFilter): DocumentFilter {
  return { ...filter, selectedTags: NO_FILTER.selectedTags };
}
