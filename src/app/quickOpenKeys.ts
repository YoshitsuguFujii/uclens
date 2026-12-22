export type QuickOpenAction = { kind: 'close' } | { kind: 'highlight'; index: number } | { kind: 'open'; index: number } | { kind: 'keepFocus' };

/** ユースケースを探す欄が受け持つキーの動き。受け持たないキーは null。 */
export function quickOpenActionOf(key: string, highlighted: number, count: number): QuickOpenAction | null {
  switch (key) {
    case 'Escape':
      return { kind: 'close' };
    case 'ArrowDown':
      return { kind: 'highlight', index: Math.max(Math.min(highlighted + 1, count - 1), 0) };
    case 'ArrowUp':
      return { kind: 'highlight', index: Math.max(highlighted - 1, 0) };
    case 'Enter':
      return highlighted < count ? { kind: 'open', index: highlighted } : null;
    case 'Tab':
      return { kind: 'keepFocus' };
    default:
      return null;
  }
}
