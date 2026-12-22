/** WebKit は、変換を確定する Enter の keydown で isComposing を false にする。keyCode だけが変換中を示す。 */
export function isHandledByInputMethod({ isComposing, keyCode }: Pick<KeyboardEvent, 'isComposing' | 'keyCode'>): boolean {
  return isComposing || keyCode === 229;
}
