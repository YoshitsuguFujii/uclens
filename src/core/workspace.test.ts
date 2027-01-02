import { describe, expect, it } from 'vitest';
import { fixtureSnapshot } from '../../fixtures';
import type { MarkdownFile } from './snapshot';
import { buildWorkspace, createWorkspaceBuilder, entryDocument, surroundingsOf, unreadablePaths } from './workspace';

const demo = buildWorkspace(fixtureSnapshot);
const demoPath = (id: string) => {
  const useCase = demo.useCases.find((candidate) => candidate.id === id);
  if (!useCase) throw new Error(`${id} が無い`);
  return useCase.path;
};

const snapshotOf = (files: MarkdownFile[]) => ({ rootPath: '/work/use-cases', coverage: 'directory' as const, files, unloaded: [] });
const build = (files: MarkdownFile[]) => buildWorkspace(snapshotOf(files));
const useCase = (id: string, level: string, body: string): MarkdownFile => ({
  path: `${id}.md`,
  text: `# ${id}: 名前\n\n- レベル: ${level}\n\n## 主成功シナリオ\n\n${body}`,
});
const withoutLevel = (id: string, body: string): MarkdownFile => ({ path: `${id}.md`, text: `# ${id}: 名前\n\n## 主成功シナリオ\n\n${body}` });
const plain = (path: string): MarkdownFile => ({ path, text: '# 文書' });
const hierarchy = (files: MarkdownFile[]) => build(files).relations.filter((relation) => relation.kind === 'hierarchy');

it('UC は番号の順、ほかの文書は README を先頭にしたパスの順に並べる', () => {
  const { useCases, plainDocuments } = build([
    { ...useCase('UC-10', '要約', '1. 頼む。'), path: 'a/UC-10.md' },
    { ...useCase('UC-9', '要約', '1. 頼む。'), path: 'b/UC-9.md' },
    plain('notes/b.md'),
    plain('a.md'),
    plain('README.md'),
  ]);

  expect(useCases.map(({ id }) => id)).toEqual(['UC-9', 'UC-10']);
  expect(plainDocuments.map(({ path }) => path)).toEqual(['README.md', 'a.md', 'notes/b.md']);
});

it('濁点を分けて表すファイル名（NFD）にも、合成した文字のリンクでたどれる', () => {
  const files = [{ path: 'ガイド.md'.normalize('NFD'), text: '# ガイド' }, { path: 'a.md', text: '[ガイド](./ガイド.md)' }];

  expect(build(files).relations).toEqual([{ kind: 'reference', from: 'a.md', to: 'ガイド.md' }]);
});

describe('最初に見せる文書', () => {
  it.each([
    ['直下の README', [plain('README.markdown'), plain('hut/README.md'), useCase('UC-010', '要約', '1. 頼む。')], 'README.markdown'],
    ['直下に README が無ければ、番号が最初の UC', [plain('hut/README.md'), useCase('UC-10', '要約', '1. 頼む。'), useCase('UC-9', '要約', '1. 頼む。')], 'UC-9.md'],
    ['UC も無ければ、最初の文書', [plain('b.md'), plain('a.md')], 'a.md'],
    ['文書が無ければ、無し', [], undefined],
  ])('%s', (_, files, path) => {
    expect(entryDocument(build(files))?.path).toBe(path);
  });
});

it('在るのに読めなかったものだけを、読み込めなかったものとして挙げる', () => {
  const unloaded = [
    { path: 'hut/UC-010.md', reason: 'unreadable' as const },
    { path: 'hut/図.png', reason: 'notMarkdown' as const },
    { path: 'node_modules', reason: 'skippedDirectory' as const },
    { path: 'shared', reason: 'outsideRoot' as const },
  ];

  expect(unreadablePaths(buildWorkspace({ rootPath: '/work', coverage: 'directory', files: [], unloaded }))).toEqual(['hut/UC-010.md']);
});

describe('スコープ', () => {
  it('README に書かれた名前を使い、説明の括弧は含めない', () => {
    expect(demo.useCases.find(({ id }) => id === 'UC-009')?.scope).toEqual({ directory: 'hut-operations', name: '山小屋の運営' });
  });

  it('上のディレクトリに UC も README の名前も無ければ、レベルのディレクトリを除いたディレクトリ名を使う', () => {
    const [found] = build([{ path: 'hut/summary/UC-010.md', text: '# UC-010: 名前\n\n- レベル: 要約' }]).useCases;

    expect(found?.scope).toEqual({ directory: 'hut', name: 'hut' });
  });

  it('上のディレクトリに UC も README の名前も無ければ、レベル名でないディレクトリを、そのままスコープにする', () => {
    expect(build([{ ...useCase('UC-010', '要約', '1. 頼む。'), path: 'service/hut/UC-010.md' }]).useCases[0]?.scope).toEqual({
      directory: 'service/hut',
      name: 'hut',
    });
  });

  it('README のディレクトリ名は、末尾に / があっても読む', () => {
    const files = [{ path: 'README.md', text: '- `hut/`: 山小屋' }, { ...useCase('UC-010', '要約', '1. 頼む。'), path: 'hut/UC-010.md' }];

    expect(build(files).useCases[0]?.scope.name).toBe('山小屋');
  });

  it('同じディレクトリの名前が複数の README にあるときは、UC に近い方の名前を使う', () => {
    const files = [
      { path: 'README.md', text: '- `hut`: 遠い名前' },
      { path: 'service/README.md', text: '- `hut`: 近い名前' },
      { ...useCase('UC-010', '要約', '1. 頼む。'), path: 'service/hut/UC-010.md' },
    ];

    expect(build(files).useCases[0]?.scope.name).toBe('近い名前');
  });

  it('読み込んだ場所の直下に UC があるときは、その場所の名前を使う', () => {
    expect(build([useCase('UC-010', '要約', '1. 頼む。')]).useCases[0]?.scope.name).toBe('use-cases');
  });

  it('書き出した HTML では、読み込んだ場所の名前が分からないので、直下の UC のスコープに名前を付けない', () => {
    const { useCases } = buildWorkspace({
      rootPath: null,
      coverage: 'directory',
      files: [useCase('UC-001', '要約', '1. 頼む。')],
      unloaded: [],
    });

    expect(useCases.map(({ scope }) => scope.name)).toEqual([null]);
  });
});

describe('カテゴリ', () => {
  const at = (path: string): MarkdownFile => ({ ...useCase(/UC-\d+/.exec(path)?.[0] ?? '', '要約', '1. 頼む。'), path });
  const placements = (paths: string[]) =>
    build(paths.map(at)).useCases.map(({ id, scope, category }) => [id, scope.directory, category.map(({ directory }) => directory)]);

  it('スコープのディレクトリとレベルのディレクトリの間にあるディレクトリを、外側から順にカテゴリとする', () => {
    expect(placements(['hut/summary/UC-1.md', 'hut/予約/user-goal/UC-2.md', 'hut/予約/空き状況/subfunction/UC-3.md'])).toEqual([
      ['UC-1', 'hut', []],
      ['UC-2', 'hut', ['hut/予約']],
      ['UC-3', 'hut', ['hut/予約', 'hut/予約/空き状況']],
    ]);
  });

  it.each([
    ['スコープの直下に UC がある', 'hut/UC-1.md'],
    ['スコープのレベルのディレクトリに UC がある', 'hut/summary/UC-1.md'],
  ])('%sとき、UC が孫のディレクトリにだけあっても、間のディレクトリをカテゴリとし、スコープを分けない', (_, path) => {
    expect(placements([path, 'hut/予約/空き状況/UC-2.md'])).toEqual([
      ['UC-1', 'hut', []],
      ['UC-2', 'hut', ['hut/予約', 'hut/予約/空き状況']],
    ]);
  });

  it('読み込んだ場所の直下に UC があるときは、その場所をスコープとし、下のディレクトリをカテゴリとする', () => {
    expect(placements(['UC-1.md', '予約/UC-2.md'])).toEqual([
      ['UC-1', '', []],
      ['UC-2', '', ['予約']],
    ]);
  });

  describe('上のディレクトリにも UC があり、README に下のディレクトリの名前があるとき', () => {
    const named = (names: string, paths: string[]) =>
      build([{ path: 'README.md', text: names }, ...paths.map(at)]).useCases.map(({ id, scope, category }) => [id, scope.name, category.map(({ name }) => name)]);

    it('名前のあるディレクトリを、カテゴリにせずスコープとし、その下をカテゴリとする', () => {
      expect(named('- `reserve`: 予約サイト\n- `hut`: 山小屋', ['summary/UC-1.md', 'reserve/user-goal/UC-2.md', 'hut/受付/user-goal/UC-3.md', 'other/UC-4.md'])).toEqual([
        ['UC-1', 'use-cases', []],
        ['UC-2', '予約サイト', []],
        ['UC-3', '山小屋', ['受付']],
        ['UC-4', 'use-cases', ['other']],
      ]);
    });

    it('README のすぐ下に名前のあるディレクトリがあれば、別の場所の同じ名前のディレクトリは、カテゴリのままにする', () => {
      expect(named('- `booking`: 予約サイト', ['hut/UC-1.md', 'hut/booking/UC-2.md', 'booking/UC-3.md'])).toEqual([
        ['UC-1', 'hut', []],
        ['UC-2', 'hut', ['booking']],
        ['UC-3', '予約サイト', []],
      ]);
    });

    it('README のすぐ下の名前のあるディレクトリに、UC が無く補助資料だけがあるときも、別の場所の同じ名前のディレクトリは、カテゴリのままにする', () => {
      const readme = { path: 'README.md', text: '- `booking`: 予約サイト' };
      const { useCases } = build([readme, plain('booking/資料/料金.md'), at('hut/UC-1.md'), at('hut/booking/UC-2.md')]);

      expect(useCases[1]).toMatchObject({ scope: { name: 'hut' }, category: [{ name: 'booking' }] });
    });

    it('レベルのディレクトリに名前があっても、スコープにしない', () => {
      expect(named('- `summary`: 全体の流れ', ['UC-1.md', 'summary/予約/UC-2.md'])).toEqual([
        ['UC-1', 'use-cases', []],
        ['UC-2', 'use-cases', ['予約']],
      ]);
    });
  });

  it('上のディレクトリが UC も README の名前も持たなければ、並んだディレクトリをそれぞれスコープとし、カテゴリは無い', () => {
    expect(placements(['systems/hut/UC-1.md', 'systems/shop/summary/UC-2.md', 'systems/hut-annex/UC-3.md'])).toEqual([
      ['UC-1', 'systems/hut', []],
      ['UC-2', 'systems/shop', []],
      ['UC-3', 'systems/hut-annex', []],
    ]);
  });

  it('上のディレクトリが UC を持たなくても、README に名前があれば、それをスコープとし、並んだディレクトリをカテゴリとする', () => {
    const readme = { path: 'README.md', text: '- `library`: 図書館\n- `lending`: 貸出' };
    const { useCases } = build([readme, at('library/lending/user-goal/UC-1.md'), at('library/reservation/user-goal/UC-2.md')]);

    expect(useCases.map(({ id, scope, category }) => [id, scope.name, category.map(({ name }) => name)])).toEqual([
      ['UC-1', '図書館', ['lending']],
      ['UC-2', '図書館', ['reservation']],
    ]);
  });

  it('README に名前のあるスコープの下で、レベルのディレクトリが重なっていても、レベルをカテゴリに含めない', () => {
    const readme = { path: 'README.md', text: '- `library`: 図書館' };

    expect(build([readme, at('library/summary/user-goal/UC-1.md')]).useCases[0]).toMatchObject({ scope: { name: '図書館' }, category: [] });
  });

  it('レベルのディレクトリの下にカテゴリのディレクトリがあるときも、レベルをカテゴリに含めない', () => {
    expect(placements(['hut/user-goal/UC-1.md', 'hut/user-goal/予約/UC-2.md'])).toEqual([
      ['UC-1', 'hut', []],
      ['UC-2', 'hut', ['hut/user-goal/予約']],
    ]);
  });

  it('いちばん外側のディレクトリの名前がレベルの名前でも、UC を直下のレベルのディレクトリに持てば、スコープとする', () => {
    expect(placements(['summary/user-goal/UC-1.md'])).toEqual([['UC-1', 'summary', []]]);
  });

  it('スコープの名前が README にあれば、カテゴリの名前は、README にあってもディレクトリ名のままにする', () => {
    const readme = { path: 'README.md', text: '- `hut`: 山小屋\n- `booking`: 予約と宿泊' };
    const { useCases } = build([readme, at('hut/UC-1.md'), at('hut/booking/空き状況/UC-2.md')]);

    expect(useCases[1]?.scope.name).toBe('山小屋');
    expect(useCases[1]?.category.map(({ name }) => name)).toEqual(['booking', '空き状況']);
  });

  it.each([
    ['カテゴリの直下', 'hut/予約/README.md', ['hut/予約']],
    ['UC の無いディレクトリを挟んだ、カテゴリの下', 'hut/予約/空き状況/資料/表.md', ['hut/予約', 'hut/予約/空き状況']],
    ['スコープの直下', 'hut/README.md', undefined],
    ['UC の無いディレクトリ', 'hut/資料/表.md', undefined],
    ['名前がカテゴリの名前で始まる、別のディレクトリ', 'hut/予約メモ/表.md', undefined],
  ])('%sにある補助資料が置かれているカテゴリを求める', (_, path, category) => {
    const { plainDocuments } = build([at('hut/UC-1.md'), at('hut/予約/空き状況/UC-2.md'), plain(path)]);

    expect(plainDocuments[0]?.placement?.category.map(({ directory }) => directory)).toEqual(category);
  });

  it('カテゴリの中に別のスコープがあるとき、そのスコープの直下の補助資料は、外側のカテゴリに入れない', () => {
    const readme = { path: 'README.md', text: '- `reserve`: 予約サイト' };
    const { plainDocuments } = build([readme, at('UC-1.md'), at('sites/UC-2.md'), at('sites/reserve/UC-3.md'), plain('sites/reserve/料金.md'), plain('sites/表.md')]);

    expect(plainDocuments.map(({ path, placement }) => [path, placement?.category.map(({ directory }) => directory)])).toEqual([
      ['README.md', undefined],
      ['sites/reserve/料金.md', undefined],
      ['sites/表.md', ['sites']],
    ]);
  });
});

describe('上位・下位', () => {
  it('明記された上位と、上位のステップ内のリンクからの推定を区別する', () => {
    expect(surroundingsOf(demo, demoPath('UC-005')).uppers).toEqual([
      { kind: 'hierarchy', upper: demoPath('UC-001'), lower: demoPath('UC-005'), evidence: 'stated', callingNumbers: ['4'] },
      { kind: 'hierarchy', upper: demoPath('UC-002'), lower: demoPath('UC-005'), evidence: 'inferred', callingNumbers: ['2'] },
    ]);
  });

  it('「上位の UC」「下位の UC」以外の項目のリンクは、階層にしない', () => {
    expect(surroundingsOf(demo, demoPath('UC-006'))).toMatchObject({ uppers: [], lowers: [] });
  });

  it('「下位の UC」の欄のリンクから、下位の関係を作る', () => {
    const upper = useCase('UC-010', '要約', '1. 頼む。\n\n## 関連情報\n\n- 下位の UC: [UC-011](./UC-011.md)');

    expect(hierarchy([upper, useCase('UC-011', 'ユーザー目的', '1. 示す。')])).toEqual([
      { kind: 'hierarchy', upper: 'UC-010.md', lower: 'UC-011.md', evidence: 'stated', callingNumbers: [] },
    ]);
  });

  it('コメントにした「上位の UC」の欄は関係に使わず、同じ一覧の残りの欄は使う', () => {
    const related = '- 上位の UC: [UC-010](./UC-010.md) ステップ 1\n<!--\n- 上位の UC: [UC-012](./UC-012.md) ステップ 1\n-->';
    const lower = useCase('UC-011', 'ユーザー目的', `1. 示す。\n\n## 関連情報\n\n${related}`);

    expect(hierarchy([useCase('UC-010', '要約', '1. 頼む。'), lower, useCase('UC-012', '要約', '1. 頼む。')])).toEqual([
      { kind: 'hierarchy', upper: 'UC-010.md', lower: 'UC-011.md', evidence: 'stated', callingNumbers: ['1'] },
    ]);
  });

  it('「上位の UC」の欄に並べて書かれた番号を、どれも呼び出し元の番号にする', () => {
    const upper = useCase('UC-010', '要約', '1. 頼む。\n2. 示す。\n3. 決める。\n\n## 拡張\n\n3a. 雨:');
    const lower = useCase('UC-011', 'ユーザー目的', '1. 示す。\n\n## 関連情報\n\n- 上位の UC: [UC-010](./UC-010.md) ステップ 1、ステップ 3 の拡張 3a');

    expect(hierarchy([upper, lower])).toEqual([
      { kind: 'hierarchy', upper: 'UC-010.md', lower: 'UC-011.md', evidence: 'stated', callingNumbers: ['1', '3', '3a'] },
    ]);
  });

  it.each([
    ['ラベルの無い項目が混ざる', '- 小屋番の手引きを参照\n- 上位の UC: [UC-010](./UC-010.md) ステップ 1'],
    ['一覧の前に文がある', '2026 年に見直した。\n\n- 上位の UC: [UC-010](./UC-010.md) ステップ 1'],
    ['一覧の前にコードがある', '```\n- 上位の UC: なし\n```\n\n- 上位の UC: [UC-010](./UC-010.md) ステップ 1'],
    ['文を挟んだ 2 つ目の一覧にある', '- 二次アクター: 運送会社\n\n呼び出し元:\n\n- 上位の UC: [UC-010](./UC-010.md) ステップ 1'],
  ])('「上位の UC」の欄は、%sときも関係に使う', (_, related) => {
    const lower = useCase('UC-011', 'ユーザー目的', `1. 示す。\n\n## 関連情報\n\n${related}`);

    expect(hierarchy([useCase('UC-010', '要約', '1. 頼む。'), lower])).toEqual([
      { kind: 'hierarchy', upper: 'UC-010.md', lower: 'UC-011.md', evidence: 'stated', callingNumbers: ['1'] },
    ]);
  });

  it('同じ UC を複数のステップから呼ぶときは、1 つの関係にまとめる', () => {
    const upper = useCase('UC-010', '要約', '1. [示す](./UC-011.md)。\n2. もう一度[示す](./UC-011.md)。');

    expect(hierarchy([upper, useCase('UC-011', '要約', '1. 示す。')])).toMatchObject([{ evidence: 'inferred', callingNumbers: ['1', '2'] }]);
  });

  it('明記された上位が 2 つあるときは、それぞれの番号を、その UC を呼び出す番号にする', () => {
    const uppers = ['UC-010', 'UC-011'].map((id) => useCase(id, '要約', '1. 頼む。\n2. 示す。\n\n## 拡張\n\n1a. 雨:\n2a. 雪:'));
    const lower = useCase(
      'UC-012',
      'ユーザー目的',
      '1. 示す。\n\n## 関連情報\n\n- 上位の UC: [UC-010](./UC-010.md) ステップ 1 の拡張 1a。[UC-011](./UC-011.md) ステップ 2 の拡張 2a',
    );

    expect(hierarchy([...uppers, lower])).toMatchObject([
      { upper: 'UC-010.md', callingNumbers: ['1', '1a'] },
      { upper: 'UC-011.md', callingNumbers: ['2', '2a'] },
    ]);
  });

  it('上位と下位の両方に明記された関係を、1 つにまとめる', () => {
    const upper = useCase('UC-010', '要約', '1. 頼む。\n\n## 関連情報\n\n- 下位の UC: [UC-011](./UC-011.md)');
    const lower = useCase('UC-011', 'ユーザー目的', '1. 示す。\n\n## 関連情報\n\n- 上位の UC: [UC-010](./UC-010.md) ステップ 1');

    expect(hierarchy([upper, lower])).toEqual([
      { kind: 'hierarchy', upper: 'UC-010.md', lower: 'UC-011.md', evidence: 'stated', callingNumbers: ['1'] },
    ]);
  });

  it('「下位の UC」の欄に UC でない文書へのリンクがあっても、階層にしない', () => {
    const upper = useCase('UC-010', '要約', '1. 頼む。\n\n## 関連情報\n\n- 下位の UC: [一覧](./README.md)');

    expect(hierarchy([upper, plain('README.md')])).toEqual([]);
  });

  it('同じレベルの UC がステップで互いにリンクしているときは、どちらも上位と推定せず、参照元にする', () => {
    const files = [useCase('UC-010', '要約', '1. [示す](./UC-011.md)。'), useCase('UC-011', '要約', '1. [頼む](./UC-010.md)。')];

    expect(hierarchy(files)).toEqual([]);
    expect(surroundingsOf(build(files), 'UC-010.md').referrers.map(({ path }) => path)).toEqual(['UC-011.md']);
  });

  it('明記された関係と逆向きの推定を、重ねて出さない', () => {
    const upper = useCase('UC-010', '要約', '1. 頼む。');
    const lower = useCase('UC-011', '要約', '1. [全体](./UC-010.md)に従う。\n\n## 関連情報\n\n- 上位の UC: [UC-010](./UC-010.md)');

    expect(hierarchy([upper, lower])).toMatchObject([{ upper: 'UC-010.md', lower: 'UC-011.md', evidence: 'stated' }]);
  });

  it.each([
    ['ステップの補足', '1. 頼む。\n   - [示す](./UC-011.md)', '1'],
    ['リンクの定義に見えるステップ', '1. [先に]: [示す](./UC-011.md)。', '1'],
    ['拡張', '1. 頼む。\n\n## 拡張\n\n1a. 急ぎ:\n  1a1. [示す](./UC-011.md)。', '1a1'],
  ])('%sの中のリンクからも、下位を推定する', (_, body, number) => {
    expect(hierarchy([useCase('UC-010', '要約', body), useCase('UC-011', '要約', '1. 示す。')])).toMatchObject([
      { upper: 'UC-010.md', lower: 'UC-011.md', evidence: 'inferred', callingNumbers: [number] },
    ]);
  });

  it.each([
    ['リンク先', useCase('UC-010', 'サブ機能', '1. [示す](./UC-011.md)。'), withoutLevel('UC-011', '1. 示す。')],
    ['リンク元', withoutLevel('UC-010', '1. [示す](./UC-011.md)。'), useCase('UC-011', '要約', '1. 示す。')],
  ])('%sのレベルが分からないときは、ステップの中のリンクから下位と推定する', (_, upper, lower) => {
    expect(hierarchy([upper, lower])).toMatchObject([{ upper: 'UC-010.md', lower: 'UC-011.md', evidence: 'inferred' }]);
  });

  it('自分自身へのリンクは、階層にも参照にもしない', () => {
    expect(build([useCase('UC-010', '要約', '1. [この UC](./UC-010.md)を見直す。')]).relations).toEqual([]);
  });

  it.each([
    ['ユーザー目的', '要約'],
    ['要約', '雲'],
    ['貝', 'サブ機能'],
  ])('ステップの中のリンク先のレベルが 1 段だけ高いとき（%s から %s）も、下位と推定しない', (level, higher) => {
    expect(hierarchy([useCase('UC-010', level, '1. [全体](./UC-011.md)のために調べる。'), useCase('UC-011', higher, '1. 開ける。')])).toEqual([]);
  });

  it('ステップの中に、レベルの高い UC へのリンクや、リンクの無い番号があっても、下位と推定しない', () => {
    const lower = useCase('UC-010', 'サブ機能', '1. [全体](./UC-011.md)のために調べる。');
    const upper = useCase('UC-011', '要約', '1. UC-012 で決めた日に開ける。');

    expect(hierarchy([lower, upper, useCase('UC-012', '要約', '1. 決める。')])).toEqual([]);
  });
});

describe('参照元', () => {
  it('階層に出る UC を除いて、リンクしている文書を挙げる', () => {
    const { referrers } = surroundingsOf(demo, demoPath('UC-003'));

    expect(referrers.map(({ title }) => title)).toEqual(['予約を変更・取り消す', 'アクターと目的の一覧', '小屋への聞き取りの記録', 'UC-003 の実装で足りないこと']);
  });
});

it('範囲外のリンク・リンク切れ・解析できない節を、行番号とともに挙げる', () => {
  const text = `# UC-010: 名前

## 主成功シナリオ

1. [決めた理由](../reasons.md)を読む。
2. [料金](./fee.md)を見る。

## 拡張

2a1. 料金が無い。`;

  expect(build([{ path: 'UC-010.md', text }]).problems).toEqual([
    { kind: 'outsideLink', path: 'UC-010.md', line: 5, href: '../reasons.md' },
    { kind: 'missingLink', path: 'UC-010.md', line: 6, href: './fee.md' },
    { kind: 'unparsedSection', path: 'UC-010.md', line: 9, reason: { kind: 'missingBranch', id: '2a1', branch: '2a' } },
  ]);
});

it('書き出した HTML では、見つからないファイルへのリンクを、問題に挙げない', () => {
  const files = [{ path: 'README.md', text: '[料金](./fee.md) [理由](/work/use-cases/reasons.md)' }];

  expect(buildWorkspace({ rootPath: null, coverage: 'directory', files, unloaded: [] }).problems).toEqual([]);
});

describe('読み直し', () => {
  const referrer = { path: 'note.md', text: '# メモ\n\n[手順](./UC-1.md)を見る。' };
  const target = useCase('UC-1', '要約', '1. 頼む。');
  const relationsAndProblems = ({ relations, problems }: ReturnType<typeof buildWorkspace>) => ({ relations, problems });

  it('中身の変わっていない文書のリンクも、ほかの文書が増えたり消えたりすれば、行き先が変わる', () => {
    const rebuild = createWorkspaceBuilder();
    const reference = { kind: 'reference', from: 'note.md', to: 'UC-1.md' };

    expect(relationsAndProblems(rebuild(snapshotOf([referrer, target])))).toEqual({ relations: [reference], problems: [] });
    expect(relationsAndProblems(rebuild(snapshotOf([referrer])))).toMatchObject({ relations: [], problems: [{ path: 'note.md' }] });
    expect(relationsAndProblems(rebuild(snapshotOf([referrer, target])))).toEqual({ relations: [reference], problems: [] });
  });

  it('同じパスの文書の中身が変われば、変わったあとの内容になる', () => {
    const rebuild = createWorkspaceBuilder();
    rebuild(snapshotOf([referrer, target]));

    const { useCases, relations } = rebuild(snapshotOf([{ ...referrer, text: '# メモ' }, { ...target, text: target.text.replace('名前', '荷上げ') }]));
    expect(useCases.map(({ title }) => title)).toEqual(['荷上げ']);
    expect(relations).toEqual([]);
  });
});
