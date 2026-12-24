import { foldWidthAndCase } from './foldWidthAndCase';
import type { PlainDocument, UseCase } from './model';
import { tagName } from './tags';

export function searchDocuments<Document extends UseCase | PlainDocument>(documents: Document[], query: string): Document[] {
  const words = wordsOf(query);
  return documents.filter((document) => includesAll([nameOf(document), ...document.tags.map(tagName)].join(' '), words));
}

/** 番号と題名だけで当たる文書を、タグを使って当たる文書より先に並べる。それぞれの中の順は変えない。 */
export function searchNamesFirst<Document extends UseCase | PlainDocument>(documents: Document[], query: string): Document[] {
  const words = wordsOf(query);
  const found = searchDocuments(documents, query);
  const foundByName = new Set(found.filter((document) => includesAll(nameOf(document), words)));
  return [...foundByName, ...found.filter((document) => !foundByName.has(document))];
}

function wordsOf(query: string): string[] {
  return foldWidthAndCase(query).split(/\s+/).filter((word) => word !== '');
}

function nameOf(document: UseCase | PlainDocument): string {
  return document.kind === 'useCase' ? `${document.id} ${document.title}` : document.title;
}

function includesAll(text: string, words: string[]): boolean {
  const folded = foldWidthAndCase(text);
  return words.every((word) => folded.includes(word));
}
