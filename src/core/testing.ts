import type { ParsedUseCase } from './model';
import { parseDocument } from './parseDocument';

export function parseUseCase(text: string, path = 'UC-010.md'): ParsedUseCase {
  const document = parseDocument({ path, text });
  if (document.kind !== 'useCase') throw new Error('UC として読めていない');
  return document;
}
