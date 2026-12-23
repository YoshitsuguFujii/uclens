import { useLayoutEffect, useState } from 'react';
import { CHARACTERS_PER_LINE, DEFAULT_READING_SETTINGS, parseReadingSettings, type ReadingSettings } from './readingSettings';

const STORAGE_KEY = 'uclens.reading';

export function useReadingSettings(): [ReadingSettings, (settings: ReadingSettings) => void] {
  const [settings, setSettings] = useState(loadReadingSettings);
  useLayoutEffect(() => {
    const { style } = document.documentElement;
    style.setProperty('--reading-size', `${settings.size}px`);
    style.setProperty('--reading-measure', String(CHARACTERS_PER_LINE[settings.measure]));
    saveReadingSettings(settings);
  }, [settings]);
  return [settings, setSettings];
}

// サンドボックスの iframe の中では、localStorage を参照しただけで例外になる
export function loadReadingSettings(): ReadingSettings {
  try {
    return parseReadingSettings(localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_READING_SETTINGS;
  }
}

export function saveReadingSettings(settings: ReadingSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // 保存できなくても、いま開いている画面の見せ方は変えられる
  }
}
