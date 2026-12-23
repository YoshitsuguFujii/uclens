import { describe, expect, it } from 'vitest';
import { buildWorkspace } from './workspace';

const texts = import.meta.glob<string>('../../examples/**/*.md', { query: '?raw', import: 'default', eager: true });

function example(language: 'ja' | 'en') {
  const root = `../../examples/${language}/`;
  const files = Object.entries(texts).flatMap(([path, text]) => (path.startsWith(root) ? [{ path: path.slice(root.length), text }] : []));
  return buildWorkspace({ rootPath: `/examples/${language}`, coverage: 'directory', files, unloaded: [] });
}

describe.each(['ja', 'en'] as const)('サンプルの UC（%s）', (language) => {
  it('5 件の UC を読み込み、開けないリンクも、枝にできない節も無い', () => {
    const { useCases, problems } = example(language);

    expect(useCases).toHaveLength(5);
    expect(problems).toEqual([]);
  });
});

it('日本語と英語のサンプルは、ファイルの配置・番号・レベル・ステップ・拡張・文書どうしの関係がそろっている', () => {
  const outline = (language: 'ja' | 'en') => {
    const { useCases, relations } = example(language);
    return {
      useCases: useCases.map(({ path, id, level, stepNumbers, extensionIds }) => ({ path, id, level, stepNumbers, extensionIds })),
      relations,
    };
  };

  expect(outline('en')).toEqual(outline('ja'));
});
