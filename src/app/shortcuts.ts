export type Shortcut = 'back' | 'forward' | 'quickOpen' | 'find' | 'largerText' | 'smallerText' | 'defaultText';

/** 画面をどこで動かしているか。exportedHtml は、書き出した HTML をブラウザで開いた状態。 */
export type Host = 'app' | 'exportedHtml';

export type KeyEnvironment = { host: Host; isMac: boolean };

// 書き出した HTML では、印刷・履歴の移動・拡大と縮小のキーをブラウザに任せる
const SHORTCUTS: Record<Host, ReadonlySet<Shortcut>> = {
  app: new Set(['back', 'forward', 'quickOpen', 'find', 'largerText', 'smallerText', 'defaultText']),
  exportedHtml: new Set(['find']),
};

const KEY_NAMES: Record<Shortcut, string> = {
  back: '[',
  forward: ']',
  quickOpen: 'P',
  find: 'F',
  largerText: '＋',
  smallerText: '−',
  defaultText: '0',
};

type KeyPress = Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>;

export function shortcutOf(press: KeyPress, environment: KeyEnvironment): Shortcut | null {
  const isControl = usesControl(environment);
  if (press.ctrlKey !== isControl || press.metaKey === isControl || press.altKey) return null;
  const shortcut = shortcutOfKey(press);
  return shortcut !== null && SHORTCUTS[environment.host].has(shortcut) ? shortcut : null;
}

/** 画面に出すキーの名前。効かないショートカットでは null。 */
export function keyLabelOf(shortcut: Shortcut, environment: KeyEnvironment): string | null {
  if (!SHORTCUTS[environment.host].has(shortcut)) return null;
  return `${usesControl(environment) ? 'Ctrl+' : '⌘'}${KEY_NAMES[shortcut]}`;
}

export function withKeyLabel(label: string, shortcut: Shortcut, environment: KeyEnvironment): string {
  const key = keyLabelOf(shortcut, environment);
  return key === null ? label : `${label}（${key}）`;
}

/** アプリは macOS だけで動くので、どの環境でも ⌘ を使う。 */
function usesControl({ host, isMac }: KeyEnvironment): boolean {
  return host === 'exportedHtml' && !isMac;
}

function shortcutOfKey({ key, shiftKey }: KeyPress): Shortcut | null {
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
