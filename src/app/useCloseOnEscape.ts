import { useEffect } from 'react';
import { isHandledByInputMethod } from './inputMethod';

/** どこにフォーカスがあっても閉じられるように、window で受ける。 */
export function useCloseOnEscape(isBehindPanel: boolean, onClose: () => void) {
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || isBehindPanel || isHandledByInputMethod(event)) return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });
}
