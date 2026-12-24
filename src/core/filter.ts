import type { Level, PlainDocument, TagPath, UseCase } from './model';
import { searchDocuments } from './search';
import { isSameTag, isTagWithin } from './tags';

export type DocumentKind = Level | 'document';

/** 選んだタグの下のタグを持つ文書も当てはまる。kind が null なら、種類では絞らない。 */
export type DocumentFilter = { text: string; selectedTags: readonly TagPath[]; kind: DocumentKind | null };

export const NO_FILTER: DocumentFilter = { text: '', selectedTags: [], kind: null };

export function isFiltering({ text, selectedTags, kind }: DocumentFilter): boolean {
  return text.trim() !== '' || selectedTags.length > 0 || kind !== null;
}

export function filterDocuments<Document extends UseCase | PlainDocument>(documents: Document[], { text, selectedTags, kind }: DocumentFilter): Document[] {
  return searchDocuments(documents, text).filter((document) => {
    const isOfKind = kind === null || kindOf(document) === kind;
    return isOfKind && selectedTags.every((selected) => document.tags.some((tag) => isTagWithin(tag, selected)));
  });
}

/** レベルの分からない UC は null。 */
export function kindOf(document: UseCase | PlainDocument): DocumentKind | null {
  return document.kind === 'useCase' ? document.level : 'document';
}

export function isTagSelected({ selectedTags }: DocumentFilter, tag: TagPath): boolean {
  return selectedTags.some((selected) => isSameTag(selected, tag));
}

export function toggleTag(filter: DocumentFilter, tag: TagPath): DocumentFilter {
  const others = filter.selectedTags.filter((selected) => !isSameTag(selected, tag));
  return { ...filter, selectedTags: isTagSelected(filter, tag) ? others : [...others, tag] };
}

export function toggleKind(filter: DocumentFilter, kind: DocumentKind): DocumentFilter {
  return { ...filter, kind: filter.kind === kind ? null : kind };
}
