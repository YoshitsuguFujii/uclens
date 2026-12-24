import type { Level, PlainDocument, TagPath, UseCase } from './model';
import { searchDocuments } from './search';
import { isSameTag, isTagWithin } from './tags';

export type DocumentKind = Level | 'document';

/** 選んだタグの下のタグを持つ文書も当てはまる。kinds は、どれか 1 つに当たればよい。空なら、種類では絞らない。 */
export type DocumentFilter = { text: string; selectedTags: readonly TagPath[]; kinds: ReadonlySet<DocumentKind> };

export const NO_FILTER: DocumentFilter = { text: '', selectedTags: [], kinds: new Set() };

export function isFiltering({ text, selectedTags, kinds }: DocumentFilter): boolean {
  return text.trim() !== '' || selectedTags.length > 0 || kinds.size > 0;
}

export function filterDocuments<Document extends UseCase | PlainDocument>(documents: Document[], { text, selectedTags, kinds }: DocumentFilter): Document[] {
  return searchDocuments(documents, text).filter((document) => {
    const kind = kindOf(document);
    const isOfKind = kinds.size === 0 || (kind !== null && kinds.has(kind));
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
  const kinds = new Set(filter.kinds);
  if (!kinds.delete(kind)) kinds.add(kind);
  return { ...filter, kinds };
}
