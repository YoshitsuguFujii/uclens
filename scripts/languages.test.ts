import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { MESSAGES } from '../src/messages/messages.ts';

const read = (path: string) => readFileSync(join(import.meta.dirname, '..', path), 'utf8');
const screenLanguages = Object.keys(MESSAGES).sort();

const moduleOf = (language: string) => language.replace('-', '_').toLowerCase();

function nativeLanguages(list: string) {
  const [, modules = ''] = new RegExp(`const ${list}: [^=]*= \\[(.*?)\\];`, 's').exec(read('src-tauri/src/messages/mod.rs')) ?? [];
  return [...modules.matchAll(/&(\w+)::MESSAGES/g)].map(([, module]) => /\blanguage: "(.*?)"/.exec(read(`src-tauri/src/messages/${module}.rs`))?.[1]).sort();
}

it('画面・メニューとダイアログ・macOS が用意する文言にある言語が、そろっている', () => {
  const [, localizations = ''] = /<key>CFBundleLocalizations<\/key>\s*<array>(.*?)<\/array>/s.exec(read('src-tauri/Info.plist')) ?? [];
  const system = [...localizations.matchAll(/<string>(.*?)<\/string>/g)].map(([, language]) => language).sort();

  expect({ native: nativeLanguages('ALL'), system }).toEqual({ native: screenLanguages, system: screenLanguages });
});

it('コマンド・install.sh・アプリの --export が選ぶ言語は、どれも日本語と英語で、画面の言語に含まれる', () => {
  const chosenBy = (script: string) => [...new Set([...read(script).matchAll(/\) echo ([\w-]+); return ;;/g)].map(([, language]) => language))].sort();

  expect({ command: chosenBy('cli/uclens'), installer: chosenBy('scripts/install.sh'), native: nativeLanguages('IN_TERMINAL') }).toEqual({
    command: ['en', 'ja'],
    installer: ['en', 'ja'],
    native: ['en', 'ja'],
  });
  expect(screenLanguages).toEqual(expect.arrayContaining(['en', 'ja']));
});

it.each(screenLanguages)('書き出しの名前は、画面の文言とメニューの文言で同じ: %s', (language) => {
  const [, inMenu] = /\bexport: "(.*?)"/.exec(read(`src-tauri/src/messages/${moduleOf(language)}.rs`)) ?? [];
  const shownInMenu = inMenu?.replace(/\\u\{(\w+)\}/g, (_, code: string) => String.fromCodePoint(parseInt(code, 16)));

  expect(shownInMenu).toBe(MESSAGES[language as keyof typeof MESSAGES].exportHtml);
});

it('言語ごとに書体を決めている言語は、どれも画面の言語にある', () => {
  const styled = [...read('src/index.css').matchAll(/:lang\(([\w-]+)\)/g)].map(([, language]) => language);

  expect(styled).toEqual(['zh-Hans', 'zh-Hant', 'ko']);
  expect(screenLanguages).toEqual(expect.arrayContaining(styled));
});
