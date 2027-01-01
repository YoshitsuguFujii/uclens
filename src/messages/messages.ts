import { de } from './de';
import { en } from './en';
import { es } from './es';
import { fr } from './fr';
import { ja } from './ja';
import { ko } from './ko';
import { pt } from './pt';
import { zhHans } from './zh-Hans';
import { zhHant } from './zh-Hant';

export type Messages = typeof en;

/** 訳がそろっていない言語は、英語を元にして { ...en, 訳した項目 } と書く。 */
export const MESSAGES = { en, ja, 'zh-Hans': zhHans, 'zh-Hant': zhHant, ko, es, fr, de, pt } satisfies Record<string, Messages>;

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
