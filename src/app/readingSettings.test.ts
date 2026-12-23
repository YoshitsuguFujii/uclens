import { describe, expect, it } from 'vitest';
import { canResize, DEFAULT_READING_SETTINGS, parseReadingSettings, resized } from './readingSettings';

describe('文字の大きさ', () => {
  it('1 段ずつ大きく・小さくし、本文の幅は変えない', () => {
    const settings = { size: 17, measure: 'wide' } as const;
    expect(resized(settings, 'larger')).toEqual({ size: 18, measure: 'wide' });
    expect(resized(settings, 'smaller')).toEqual({ size: 16, measure: 'wide' });
  });

  it.each([
    ['いちばん大きいとき、それ以上は大きくしない', 24, 'larger'],
    ['いちばん小さいとき、それ以上は小さくしない', 14, 'smaller'],
  ] as const)('%s', (_, size, resize) => {
    const settings = { size, measure: 'standard' } as const;
    expect(resized(settings, resize)).toEqual(settings);
    expect(canResize(settings, resize)).toBe(false);
  });

  it('元に戻すと、既定の大きさになり、本文の幅は変えない', () => {
    expect(resized({ size: 22, measure: 'narrow' }, 'reset')).toEqual({ size: DEFAULT_READING_SETTINGS.size, measure: 'narrow' });
  });
});

describe('保存した設定', () => {
  it('保存した大きさと幅で始める', () => {
    expect(parseReadingSettings('{"size":20,"measure":"narrow"}')).toEqual({ size: 20, measure: 'narrow' });
  });

  it.each([
    ['保存した値が無いとき', null],
    ['保存した値が JSON でないとき', '{size'],
    ['選べない大きさのとき', '{"size":99,"measure":"wide"}'],
    ['選べない幅のとき', '{"size":17,"measure":"huge"}'],
  ])('%sは、既定の設定で始める', (_, stored) => {
    expect(parseReadingSettings(stored)).toEqual(DEFAULT_READING_SETTINGS);
  });
});
