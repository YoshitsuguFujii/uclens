import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { MESSAGES } from '../src/messages/messages.ts';

const read = (path: string) => readFileSync(join(import.meta.dirname, '..', path), 'utf8');
const screenLanguages = Object.keys(MESSAGES).sort();

it('画面・メニューとダイアログ・macOS が用意する文言にある言語と、コマンドと install.sh が選ぶ言語が、そろっている', () => {
  const [, all = ''] = /const ALL: [^=]*= \[(.*?)\];/s.exec(read('src-tauri/src/messages/mod.rs')) ?? [];
  const native = [...all.matchAll(/&(\w+)::MESSAGES/g)].map(([, module]) => /\blanguage: "(.*?)"/.exec(read(`src-tauri/src/messages/${module}.rs`))?.[1]).sort();
  const [, localizations = ''] = /<key>CFBundleLocalizations<\/key>\s*<array>(.*?)<\/array>/s.exec(read('src-tauri/Info.plist')) ?? [];
  const system = [...localizations.matchAll(/<string>(.*?)<\/string>/g)].map(([, language]) => language).sort();
  const chosenBy = (script: string) => [...new Set([...read(script).matchAll(/\) echo (\w+); return ;;/g)].map(([, language]) => language))].sort();

  expect({ native, system, command: chosenBy('cli/uclens'), installer: chosenBy('scripts/install.sh') }).toEqual({
    native: screenLanguages,
    system: screenLanguages,
    command: screenLanguages,
    installer: screenLanguages,
  });
});

it.each(screenLanguages)('書き出しの名前は、画面の文言とメニューの文言で同じ: %s', (language) => {
  const [, inMenu] = /\bexport: "(.*?)"/.exec(read(`src-tauri/src/messages/${language}.rs`)) ?? [];

  expect(inMenu).toBe(MESSAGES[language as keyof typeof MESSAGES].exportHtml);
});
