import type { PlainDocument, UseCase } from './model';

/** 空白で区切った語を、番号・題名・タグのどれかにすべて含む文書。 */
export function searchDocuments<Document extends UseCase | PlainDocument>(documents: Document[], query: string): Document[] {
  const words = foldWidthAndCase(query).split(/\s+/).filter((word) => word !== '');
  return documents.filter((document) => {
    const id = document.kind === 'useCase' ? document.id : '';
    const text = foldWidthAndCase([id, document.title, ...document.tags].join(' '));
    return words.every((word) => text.includes(word));
  });
}

export function foldWidthAndCase(text: string): string {
  return text.normalize('NFKC').toLowerCase();
}
