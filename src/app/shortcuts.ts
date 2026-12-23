export type Shortcut = 'back' | 'forward' | 'quickOpen' | 'find' | 'largerText' | 'smallerText' | 'defaultText';

type KeyPress = Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>;

export function shortcutOf({ key, metaKey, ctrlKey, altKey, shiftKey }: KeyPress): Shortcut | null {
  if (!metaKey || ctrlKey || altKey) return null;
  // ＋ は、配列によって Shift を押して打つ
  if (key === '+') return 'largerText';
  if (shiftKey) return null;
  switch (key) {
    case '[':
      return 'back';
    case ']':
      return 'forward';
    case 'p':
      return 'quickOpen';
    case 'f':
      return 'find';
    case '=':
    case ';':
      return 'largerText';
    case '-':
      return 'smallerText';
    case '0':
      return 'defaultText';
    default:
      return null;
  }
}
