import { afterEach, expect, it, vi } from 'vitest';
import { DEFAULT_READING_SETTINGS } from './readingSettings';
import { loadReadingSettings, saveReadingSettings } from './useReadingSettings';

afterEach(() => vi.restoreAllMocks());

it('ブラウザが保存を禁じていても、既定の設定で始まり、設定を変えても例外にならない', () => {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => undefined });
  vi.spyOn(globalThis, 'localStorage', 'get').mockImplementation(() => {
    throw new DOMException('The operation is insecure.', 'SecurityError');
  });

  expect(loadReadingSettings()).toEqual(DEFAULT_READING_SETTINGS);
  expect(() => saveReadingSettings({ size: 20, measure: 'wide' })).not.toThrow();
});
