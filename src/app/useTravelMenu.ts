import { useEffect, useEffectEvent } from 'react';
import type { Travel } from '../platform/fileSource';

/** show が null なら、ブラウザのメニューに任せる。 */
export function useTravelMenu(show: ((travel: Travel) => void) | null, travel: Travel) {
  const showTravel = useEffectEvent(() => show?.(travel));
  const isEnabled = show !== null;

  useEffect(() => {
    if (!isEnabled) return;
    let hadSelection = false;
    const rememberSelection = () => (hadSelection = document.getSelection()?.isCollapsed === false);
    const handle = (event: MouseEvent) => {
      // 選んだ文字や入力欄では、OS のメニューの、コピーや調べるを使えるようにする
      if (hadSelection || event.target instanceof HTMLInputElement) return;
      event.preventDefault();
      // WebKit は、右クリックした場所の語を選んでから、contextmenu を届ける
      document.getSelection()?.removeAllRanges();
      showTravel();
    };
    window.addEventListener('mousedown', rememberSelection, true);
    window.addEventListener('contextmenu', handle);
    return () => {
      window.removeEventListener('mousedown', rememberSelection, true);
      window.removeEventListener('contextmenu', handle);
    };
  }, [isEnabled]);
}
