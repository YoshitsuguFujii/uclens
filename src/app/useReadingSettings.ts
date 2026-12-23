import { useLayoutEffect, useState } from 'react';
import { CHARACTERS_PER_LINE, parseReadingSettings, type ReadingSettings } from './readingSettings';

const STORAGE_KEY = 'uclens.reading';

export function useReadingSettings(): [ReadingSettings, (settings: ReadingSettings) => void] {
  const [settings, setSettings] = useState(() => parseReadingSettings(localStorage.getItem(STORAGE_KEY)));
  useLayoutEffect(() => {
    const { style } = document.documentElement;
    style.setProperty('--reading-size', `${settings.size}px`);
    style.setProperty('--reading-measure', String(CHARACTERS_PER_LINE[settings.measure]));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  }, [settings]);
  return [settings, setSettings];
}
