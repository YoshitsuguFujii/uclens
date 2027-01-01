import { en } from './en';
import { ja } from './ja';

export type Messages = typeof en;

/** 訳がそろっていない言語は、英語を元にして { ...en, 訳した項目 } と書く。 */
export const MESSAGES = { en, ja } satisfies Record<string, Messages>;

export type Language = keyof typeof MESSAGES;

/** preferred は、読みたい順に並んだ言語タグ（ja-JP など）。 */
export function pickLanguage(preferred: readonly string[]): Language {
  return preferred.map(languageOf).find(isSupported) ?? 'en';
}

/** 中国語は、文字の種類（無ければ地域）で、簡体字と繁体字に分ける。src-tauri/src/messages/mod.rs も、同じ決まりで選ぶ。 */
function languageOf(tag: string): string {
  const [language = '', ...subtags] = tag.toLowerCase().split('-');
  if (language !== 'zh') return language;
  if (subtags.includes('hans')) return 'zh-Hans';
  return ['hant', 'tw', 'hk', 'mo'].some((traditional) => subtags.includes(traditional)) ? 'zh-Hant' : 'zh-Hans';
}

function isSupported(language: string): language is Language {
  return Object.hasOwn(MESSAGES, language);
}
