import { en } from './en';
import { ja } from './ja';

export type Messages = typeof en;

/** 訳がそろっていない言語は、英語を元にして { ...en, 訳した項目 } と書く。 */
export const MESSAGES = { en, ja } satisfies Record<string, Messages>;

export type Language = keyof typeof MESSAGES;

/** preferred は、読みたい順に並んだ言語タグ（ja-JP など）。どれにも対応していなければ、英語にする。 */
export function pickLanguage(preferred: readonly string[]): Language {
  return preferred.map(primaryLanguage).find(isSupported) ?? 'en';
}

function primaryLanguage(tag: string): string {
  return tag.split('-')[0]?.toLowerCase() ?? '';
}

function isSupported(language: string): language is Language {
  return Object.hasOwn(MESSAGES, language);
}
