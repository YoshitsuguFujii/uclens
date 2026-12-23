import type { UseCase } from './model';

export function searchUseCases(useCases: UseCase[], query: string): UseCase[] {
  const words = foldWidthAndCase(query).split(/\s+/).filter((word) => word !== '');
  return useCases.filter(({ id, title }) => {
    const text = foldWidthAndCase(`${id} ${title}`);
    return words.every((word) => text.includes(word));
  });
}

export function foldWidthAndCase(text: string): string {
  return text.normalize('NFKC').toLowerCase();
}
