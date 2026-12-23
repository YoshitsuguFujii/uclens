export const MEASURES = ['narrow', 'standard', 'wide'] as const;
export type Measure = (typeof MEASURES)[number];

export type ReadingSettings = { size: number; measure: Measure };
export type Resize = 'larger' | 'smaller' | 'reset';

const SIZES = [14, 15, 16, 17, 18, 20, 22, 24];
/** 本文の 1 行に入る全角の文字数。 */
export const CHARACTERS_PER_LINE: Record<Measure, number> = { narrow: 40, standard: 48, wide: 60 };
export const DEFAULT_READING_SETTINGS: ReadingSettings = { size: 18, measure: 'standard' };

export function resized(settings: ReadingSettings, resize: Resize): ReadingSettings {
  if (resize === 'reset') return { ...settings, size: DEFAULT_READING_SETTINGS.size };
  const index = SIZES.indexOf(settings.size) + (resize === 'larger' ? 1 : -1);
  return { ...settings, size: SIZES[Math.max(0, Math.min(SIZES.length - 1, index))] ?? settings.size };
}

export function canResize(settings: ReadingSettings, resize: Resize): boolean {
  return resized(settings, resize).size !== settings.size;
}

export function parseReadingSettings(stored: string | null): ReadingSettings {
  try {
    const { size, measure } = JSON.parse(stored ?? '') as Partial<ReadingSettings>;
    if (typeof size === 'number' && SIZES.includes(size) && MEASURES.some((known) => known === measure)) {
      return { size, measure: measure as Measure };
    }
  } catch {
    return DEFAULT_READING_SETTINGS;
  }
  return DEFAULT_READING_SETTINGS;
}
