import type { Messages } from '../messages/messages';
import type { Host } from './host';

export type Shortcut = 'back' | 'forward' | 'quickOpen' | 'find' | 'largerText' | 'smallerText' | 'defaultText';

export type KeyEnvironment = { host: Host; isMac: boolean };

const KEY_NAMES: Record<Shortcut, string> = {
  back: '[',
  forward: ']',
  quickOpen: 'P',
  find: 'F',
  largerText: '＋',
  smallerText: '−',
  defaultText: '0',
};

// 書き出した HTML では、印刷・履歴の移動・拡大と縮小のキーをブラウザに任せる
const SHORTCUTS: Record<Host, ReadonlySet<Shortcut>> = {
  app: new Set(Object.keys(KEY_NAMES) as Shortcut[]),
  exportedHtml: new Set(['find']),
};

type KeyPress = Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>;

export function shortcutOf(press: KeyPress, environment: KeyEnvironment): Shortcut | null {
  const isControl = usesControl(environment);
  if (press.ctrlKey !== isControl || press.metaKey === isControl || press.altKey) return null;
  const shortcut = shortcutOfKey(press);
  return shortcut !== null && SHORTCUTS[environment.host].has(shortcut) ? shortcut : null;
}

export function keyLabelOf(shortcut: Shortcut, environment: KeyEnvironment): string | null {
  if (!SHORTCUTS[environment.host].has(shortcut)) return null;
  return `${usesControl(environment) ? 'Ctrl+' : '⌘'}${KEY_NAMES[shortcut]}`;
}

export function withKeyLabel(label: string, shortcut: Shortcut, environment: KeyEnvironment, { inParentheses }: Pick<Messages, 'inParentheses'>): string {
  const key = keyLabelOf(shortcut, environment);
  return key === null ? label : label + inParentheses(key);
}

/** アプリは macOS だけで動くので、isMac を見ずに ⌘ を使う。 */
function usesControl({ host, isMac }: KeyEnvironment): boolean {
  return host === 'exportedHtml' && !isMac;
}

function shortcutOfKey({ key, shiftKey }: KeyPress): Shortcut | null {
  // ＋ は、配列によって Shift を押して打つ
  if (key === '+') return 'largerText';
  if (shiftKey) return null;
  switch (key.toLowerCase()) {
    case '[':
    case 'arrowleft':
      return 'back';
    case ']':
    case 'arrowright':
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
