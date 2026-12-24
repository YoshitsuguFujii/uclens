export function foldWidthAndCase(text: string): string {
  return text.normalize('NFKC').toLowerCase();
}
