import type { Element, Nodes } from 'hast';
import { describe, expect, it } from 'vitest';
import { parseDocument } from './parseDocument';
import { collectLinks } from './references';
import { renderInlineMarkdown, renderMarkdown } from './renderMarkdown';
import type { WorkspaceSnapshot } from './snapshot';
import { buildWorkspace } from './workspace';

const orderSupplies = {
  path: 'hut/UC-010.md',
  text: `# UC-010: 荷上げを頼む

## 主成功シナリオ

1. 頼む。
2. 示す。
3. 決める。

## 拡張

2a. 日程が無い:
  2a1. 近い日を示す。
*b. 電波が無い:`,
};
const openHut = {
  path: 'hut/UC-011.md',
  text: '# UC-011: 小屋を開ける\n\n## 主成功シナリオ\n\n1. 開ける。\n2. 知らせる。\n\n## 拡張\n\n2a. 雪が残る:\n  2a1. 日を改める。',
};
const note = { path: 'notes/調査.md', text: '# 調査' };

function contextOf(path: string, overrides: Partial<WorkspaceSnapshot> = {}) {
  const snapshot: WorkspaceSnapshot = { rootPath: '/work/use-cases', coverage: 'directory', files: [orderSupplies, openHut, note], unloaded: [], ...overrides };
  const file = snapshot.files.find((candidate) => candidate.path === path);
  if (!file) throw new Error(`${path} が無い`);
  return { document: parseDocument(file), index: buildWorkspace(snapshot).index };
}

const targets = (markdown: string, path = orderSupplies.path, overrides?: Partial<WorkspaceSnapshot>) =>
  collectLinks(markdown, contextOf(path, overrides)).map(({ target }) => target);
const step = (number: string, path = orderSupplies.path) => ({ kind: 'step', path, number });
const extension = (id: string, path = orderSupplies.path) => ({ kind: 'extension', path, id });
const page = (path: string) => ({ kind: 'document', path, fragment: null });

describe('文中の番号', () => {
  it('その UC にあるステップと拡張の番号だけを参照にする', () => {
    expect(targets('ステップ 3 へ進む。ステップ 9 と 2a1 と 2c（2a・*b）、12a')).toEqual([
      step('3'),
      extension('2a1'),
      extension('2a'),
      extension('*b'),
    ]);
  });

  it('ハイフンの範囲は、拡張の番号なら全体で 1 つの参照に（その拡張が無ければ参照にしない）、ステップの番号なら最初の番号だけを参照にする', () => {
    const withRange = { files: [{ ...orderSupplies, text: `${orderSupplies.text}\n1-3a. やめた:` }] };

    expect(targets('1-3a のあと、ステップ 1-3 へ進む', orderSupplies.path, withRange)).toEqual([extension('1-3a'), step('1')]);
    expect(targets('1-2a のとおりにする', orderSupplies.path, withRange)).toEqual([]);
  });

  it('ほかの UC の名前の前に範囲の番号を多く並べた文も、待たせずに読む', { timeout: 2000 }, () => {
    expect(targets(`${Array(26).fill('1-2b').join(', ')} also apply to UC-011`)).toEqual([page(openHut.path)]);
  });

  it('並べて書かれたステップの番号を、1 つずつ参照にする', () => {
    expect(targets('ステップ 1・2〜3 を繰り返す')).toEqual([step('1'), step('2'), step('3')]);
  });

  it('コードの中の番号は参照にしない', () => {
    expect(targets('`2a` と `ステップ 1`')).toEqual([]);
  });

  it('UC でない文書の番号は参照にしない', () => {
    expect(targets('- ステップ 1: 頼む（2a）', note.path)).toEqual([]);
  });

  it('読んでいる UC 自身の名前（UC-010）は、リンクにしない', () => {
    expect(targets('UC-010 のステップ 2')).toEqual([step('2')]);
  });

  describe('ほかの UC の名前に続く番号は、その UC の番号とする', () => {
    it.each([
      ['番号だけの名前', 'UC-011 ステップ 1', [step('1', openHut.path)]],
      ['リンクの名前', '[小屋を開ける](./UC-011.md) ステップ 2', [step('2', openHut.path)]],
      ['助詞とかっこ', '[小屋を開ける](./UC-011.md) の（ステップ 2）', [step('2', openHut.path)]],
      ['拡張', 'UC-011 の拡張 2a', [extension('2a', openHut.path)]],
      ['ステップに続く拡張', 'UC-011 のステップ 2（2a1）', [step('2', openHut.path), extension('2a1', openHut.path)]],
      ['読点で並べたステップ', '[小屋を開ける](./UC-011.md) ステップ 1、ステップ 2', [step('1', openHut.path), step('2', openHut.path)]],
      ['中点で並べたステップ', '[小屋を開ける](./UC-011.md) ステップ 1・ステップ 2', [step('1', openHut.path), step('2', openHut.path)]],
      ['「と」で並べたステップ', '[小屋を開ける](./UC-011.md) ステップ 1 とステップ 2', [step('1', openHut.path), step('2', openHut.path)]],
      ['強調した名前', '**[小屋を開ける](./UC-011.md)** ステップ 2', [step('2', openHut.path)]],
      ['強調した番号', '[小屋を開ける](./UC-011.md) の**ステップ 2**', [step('2', openHut.path)]],
      ['取り消し線を引いた番号', '[小屋を開ける](./UC-011.md) の~~ステップ 2~~', [step('2', openHut.path)]],
    ])('%s', (_, markdown, numbers) => {
      expect(targets(markdown)).toEqual([page(openHut.path), ...numbers]);
    });
  });

  describe('ほかの UC の名前のあとに文か段落が挟まれば、読んでいる UC の番号とする', () => {
    it.each([
      ['文の区切り', 'UC-011 ステップ 1。ステップ 2', [step('1', openHut.path), step('2')]],
      ['文', 'UC-011 で決めた日に、ステップ 2 へ戻る', [step('2')]],
      ['コード', 'UC-011 `open` ステップ 2', [step('2')]],
      ['段落', '- UC-011\n- ステップ 2', [step('2')]],
    ])('%s', (_, markdown, numbers) => {
      expect(targets(markdown)).toEqual([page(openHut.path), ...numbers]);
    });
  });

  it.each([
    ['UC でない文書へのリンク', '[調査](../notes/調査.md)（ステップ 2）', [page(note.path)]],
    ['外部のページへのリンク', '[料金表](https://example.com/fee)（ステップ 2）', [{ kind: 'external', href: 'https://example.com/fee' }]],
    ['Markdown でないファイルへのリンク', '[料金表](../料金表.pdf)（ステップ 2）', [{ kind: 'missing', href: '../料金表.pdf' }]],
    ['ディレクトリへのリンク', '[調査](../notes/)（ステップ 2）', [{ kind: 'unavailable', href: '../notes/', reason: 'directory' }]],
    ['規則の番号', '規則 BR-3（ステップ 2）', []],
    ['エラーの番号', 'エラー E01、ステップ 2', []],
    ['用紙の大きさ', '帳票は A4、ステップ 2', []],
    ['文字コード', 'UTF-8（ステップ 2）', []],
  ])('%sに続く番号も、読んでいる UC の番号とする', (_, markdown, links) => {
    expect(targets(markdown)).toEqual([...links, step('2')]);
  });

  it('外部のページへのリンクでも、読み込んだ UC の名前が書かれていれば、続く番号をその UC の番号とする', () => {
    expect(targets('[UC-011](https://example.com/) ステップ 1')).toEqual([{ kind: 'external', href: 'https://example.com/' }, step('1', openHut.path)]);
  });

  it.each([
    'paso 2 de UC-011', 'pasos 1 y 2 de la UC-011', 'passo 2a do UC-011', 'étape 2 de UC-011', 'Schritt 2 von UC-011',
    'pasos 1, 2 de UC-011', 'pasos 1, 2, y 3 de UC-011', 'pasos 2-3 de UC-011', 'pasos 1 a 3 de UC-011', 'Schritte 1 bis 3 von UC-011', 'paso 1 y paso 2 de UC-011', 'extensión 2a de UC-011', 'pasos 1 y 2a de UC-011',
    'paso 2 del caso de uso UC-011', 'étape 2 du cas d’utilisation UC-011', 'étape 2 de l’UC-011', 'étape 2 d’UC-011', 'Schritt 2 in UC-011', 'paso 2 en UC-011',
    'paso 2 de **UC-011**', '**paso 2** de UC-011', 'paso 2 de la *versión* UC-011', 'paso 2 del caso de uso\nUC-011', 'paso 2, de UC-011', 'paso 2 (de UC-011)', 'extensiones 1a, 2a, 2b, 3a, 3b y 2a de UC-011', 'Schritt 2 der Beschreibung UC-011', 'paso 2 de [UC-011](./UC-011.md)', 'paso 2 del caso de uso **[UC-011](./UC-011.md)**',
    'paso 2 del caso de uso «Reservar 24 h» (UC-011)', 'Schritt 2 des Use Case Nr. UC-011', 'paso 2 descrito en UC-011', 'paso 2 de `reserva`, UC-011',
  ])('スペイン語・フランス語・ドイツ語・ポルトガル語の「%s」のように、同じ文の後ろに別の UC が出てくる番号は、参照にしない', (markdown) => {
    expect(targets(markdown)).toEqual([page(openHut.path)]);
  });

  it.each(['No passo 2 do fluxo básico', 'paso 2 del **flujo básico**', 'Führe Schritt 2 aus', 'paso 2 del formulario A4', 'Schritt 2 in UTF-8', 'paso 2 de UC-010', 'Vuelve al paso 2. Lee UC-099'])(
    '「%s」のように、同じ文の後ろに別の UC が無ければ、いま読んでいる UC の番号とする',
    (markdown) => {
      expect(targets(markdown)).toEqual([step('2')]);
    },
  );

  it('前の文に書いた UC は、後ろに出てくる UC とみなさない', () => {
    expect(targets('Lee UC-011. Vuelve al paso 2')).toEqual([page(openHut.path), step('2')]);
  });

  it('名前のすぐ後ろの番号は、同じ文の後ろに別の UC があっても、前の UC の番号とする', () => {
    expect(targets('UC-011 paso 1, UC-099')).toEqual([page(openHut.path), step('1', openHut.path)]);
  });

  it.each(['UC-011的2a', 'UC-011의 2a'])('語の付かない番号でも、「%s」は、名前の出た UC の拡張', (markdown) => {
    expect(targets(markdown)).toEqual([page(openHut.path), extension('2a', openHut.path)]);
  });

  it.each(['UC-011 步骤 1', 'UC-011 단계 1'])('「%s」の UC の番号は、「ステップ」の語の前に書いた番号とみなさない', (markdown) => {
    expect(targets(markdown)).toEqual([page(openHut.path), step('1', openHut.path)]);
  });

  it('日本語では、「ステップ」の前に数があっても、後ろの番号を読む', () => {
    expect(targets('残り 2 ステップ 3')).toEqual([step('3')]);
  });

  it.each([
    'step 2 of UC-011', 'Step 2 in UC-011', 'step 2 of use case UC-011', 'step 2 of the use case UC-011', 'step 2 of Use Case UC-011', 'step 2 of the UC-011', 'step 2\nof UC-011',
    'steps 1, 2 of UC-011', 'steps 1–3 of UC-011', 'steps 1-3 of UC-011', 'steps 1/2 of UC-011', 'steps 1 and 2 of UC-011', 'steps 1, 2, and 3 of UC-011', 'steps 1 to 3 of UC-011', 'steps 1 through 3 of UC-011', 'steps 1 & 2 of UC-011', 'step 1 or step 2 of UC-011', 'step 2 and extension 2a of UC-011',
    'extension 2a of UC-011', '2a in UC-011',
    'step 2 of **UC-011**', '**step 2** of UC-011', 'step 2 of [UC-011](./UC-011.md)', 'step 2 of [Open the hut](./UC-011.md)',
  ])('英語の「%s」のように、番号（並べ書きを含む）のすぐ後ろに of か in で別の UC が続けば、その番号は参照にしない', (markdown) => {
    expect(targets(markdown)).toEqual([page(openHut.path)]);
  });

  it.each([
    ['In step 2 do UC-011 first', step('2')],
    ['Return to step 2 and run UC-011', step('2')],
    ['Return to step 2 and check step 3 of UC-011', step('2')],
    ['Repeat step 2 of this flow, then run UC-011', step('2')],
    ['In extension 2a de-duplication runs as in UC-011', extension('2a')],
  ])('英語の「%s」のように、後ろの別の UC が of か in で番号に続いていなければ、いま読んでいる UC の番号とする', (markdown, number) => {
    expect(targets(markdown)).toEqual([number, page(openHut.path)]);
  });

  it.each(['step 2 of UC-010', 'step 2 of UTF-8'])('英語の「%s」のように、of の後ろが別の UC でなければ、いま読んでいる UC の番号とする', (markdown) => {
    expect(targets(markdown)).toEqual([step('2')]);
  });

  it.each(['you', 'yet'])('UC の名前と番号の間に「%s」があれば、いま読んでいる UC の番号とする', (word) => {
    expect(targets(`UC-011 ${word} step 2`)).toEqual([page(openHut.path), step('2')]);
  });

  it.each(['extensions', 'Schritte', 'pasos'])('「%s」のあとに拡張の番号が長く並んでも、止まらずに読む', (word) => {
    const ids = Array.from({ length: 60 }, (_, index) => `${Math.floor(index / 3) + 1}${'abc'.charAt(index % 3)}`).join(', ');

    expect(targets(`See ${word} ${ids} de la`)).toEqual([extension('2a')]);
  });

  it.each(['UC-011 の中のステップ 2', 'UC-011 の中、ステップ 2'])('「%s」の「中」に、中国語のつなぎの語を当てず、いま読んでいる UC の番号とする', (markdown) => {
    expect(targets(markdown)).toEqual([page(openHut.path), step('2')]);
  });

  it('語の付かない番号は、同じ文の前の番号と同じ言語として読み、次の文には持ち越さない', () => {
    expect(targets('paso 1 luego 2a de UC-011')).toEqual([page(openHut.path)]);
    expect(targets('Schritt 1. See 2a before UC-011')).toEqual([step('1'), extension('2a'), page(openHut.path)]);
  });

  it('次の文に書いた UC は、前の文の番号の持ち主とみなさない', () => {
    expect(targets('Vuelve al paso 2 de este flujo. Lee UC-011')).toEqual([step('2'), page(openHut.path)]);
  });

  it('語の付かない番号には、中国語のつなぎの語を当てない', () => {
    expect(targets('UC-011 中 2a')).toEqual([page(openHut.path), extension('2a')]);
  });

  it('後ろが、UC の名前の無い外部のページへのリンクなら、いま読んでいる UC の番号とする', () => {
    expect(targets('paso 2 de la [guía](https://example.com/)')).toEqual([step('2'), { kind: 'external', href: 'https://example.com/' }]);
  });

  it('並べる語が長く続いても、止まらずに読む', () => {
    expect(targets(`UC-011 ${'ou '.repeat(40)}x step 2`)).toEqual([page(openHut.path), step('2')]);
  });

  it.each(['2단계 3회 반복한다', '2 단계 3회 반복한다', '第2步骤3次', '第 2 步驟 3 次'])('番号が「ステップ」の語の前にある「%s」の 3 は、ステップの番号とみなさない', (markdown) => {
    expect(targets(markdown)).toEqual([]);
  });

  it.each(['UC-011 Erweiterung 2a', 'UC-011 extensión 2a', 'UC-011 extension 2a', 'UC-011 extensão 2a', 'UC-011的扩展2a', 'UC-011的擴充2a', 'UC-011의 확장 2a'])('「%s」は、名前の出た UC の拡張', (markdown) => {
    expect(targets(markdown)).toEqual([page(openHut.path), extension('2a', openHut.path)]);
  });

  it.each(['UC-011 Schritt 1 und Schritt 2', 'UC-011的步骤1和步骤2', 'UC-011 中的步骤1和步骤2', 'UC-011的步骤1或者步骤2', 'UC-011의 단계 1과 단계 2', 'UC-011의 단계 1 혹은 단계 2'])('「%s」の 2 つの番号は、どちらも名前の出た UC のもの', (markdown) => {
    expect(targets(markdown)).toEqual([page(openHut.path), step('1', openHut.path), step('2', openHut.path)]);
  });

  it('空白の無い Step2 も、ステップの番号とする', () => {
    expect(targets('Step2 へ戻る。next_step2 は変数。')).toEqual([step('2')]);
  });

  it('名前の出た UC に無い番号は、参照にしない', () => {
    expect(targets('[小屋を開ける](./UC-011.md) ステップ 3')).toEqual([page(openHut.path)]);
  });

  describe('どの UC の番号かを決められないときは、参照にしない', () => {
    it.each([
      ['読み込んだ場所の外の UC', '[UC-001](../../other/UC-001.md) ステップ 2', [{ kind: 'outside', href: '../../other/UC-001.md' }]],
      ['リンク切れの UC', '[UC-012](./UC-012.md) ステップ 2', [{ kind: 'missing', href: './UC-012.md' }]],
      ['リンクの文字に番号の無い、リンク切れの文書', '[小屋を閉める](./close.md) ステップ 2', [{ kind: 'missing', href: './close.md' }]],
      ['リンク切れの UC に、読点で続く番号', '[UC-012](./UC-012.md) ステップ 1、ステップ 2', [{ kind: 'missing', href: './UC-012.md' }]],
      ['読み込んでいない番号の UC', 'UC-099 ステップ 2 の拡張 2a', []],
      ['読み込んでいない UC の、外部のページ', '[UC-099 の写し](https://example.com/UC-099) ステップ 2', [{ kind: 'external', href: 'https://example.com/UC-099' }]],
      ['名前に読点で続く番号', 'UC-011、ステップ 2', [page(openHut.path)]],
      ['脚注の印のあとの番号', 'UC-011[^急ぎ] ステップ 2', [page(openHut.path)]],
      ['HTML のタグの中の番号', 'UC-011 <b>ステップ 2</b>', [page(openHut.path)]],
      ['かっこの外に続く番号', 'ステップ 1（UC-011 ステップ 1）、ステップ 2', [step('1'), page(openHut.path), step('1', openHut.path)]],
    ])('%s', (_, markdown, found) => {
      expect(targets(markdown)).toEqual(found);
    });

    it('読み込んだ UC と同じ付け方（HUT-）で、読み込んでいない番号の UC', () => {
      const files = [orderSupplies, { ...openHut, text: openHut.text.replace('UC-011', 'HUT-1') }];

      expect(targets('HUT-2 ステップ 2', orderSupplies.path, { files })).toEqual([]);
    });

    it('読み込んだ UC の付け方が違っていても、UC で始まる番号の UC', () => {
      const files = [{ ...orderSupplies, text: orderSupplies.text.replace('UC-010', 'HUT-1') }];

      expect(targets('UC-099 ステップ 2', orderSupplies.path, { files })).toEqual([]);
    });

    it('同じ番号の UC が 2 つあるときの、その番号と続くステップ', () => {
      const files = [orderSupplies, openHut, { ...openHut, path: 'other/UC-011.md' }];

      expect(targets('UC-011 ステップ 2 を参照', orderSupplies.path, { files })).toEqual([]);
    });

    it('ファイルを 1 つだけ開いたときの、ほかの UC に続く番号', () => {
      const only = { coverage: 'file' as const, files: [orderSupplies] };

      expect(targets('- 上位の UC: [UC-011](./UC-011.md) ステップ 2', orderSupplies.path, only)).toEqual([{ kind: 'outside', href: './UC-011.md' }]);
    });
  });
});

describe('リンク', () => {
  it('相対パスを、リンクを書いた文書の場所から解決する', () => {
    expect(targets('[調査](../notes/%E8%AA%BF%E6%9F%BB.md#人に確かめること)')).toEqual([
      { kind: 'document', path: note.path, fragment: '人に確かめること' },
    ]);
  });

  it('読み込んだ場所の外・リンク切れ・外部のページを区別する', () => {
    expect(targets('[a](../../thinking/a.md) [b](./b.md) [c](https://example.com/) [d](../../use-cases/hut/UC-011.md)')).toEqual([
      { kind: 'outside', href: '../../thinking/a.md' },
      { kind: 'missing', href: './b.md' },
      { kind: 'external', href: 'https://example.com/' },
      { kind: 'document', path: openHut.path, fragment: null },
    ]);
  });

  it.each([
    ['スキームを省いた外部のページ', '//example.com/a.md', { kind: 'external', href: '//example.com/a.md' }],
    ['見出しだけの指定は、いまの文書', '#拡張', { ...page(orderSupplies.path), fragment: '拡張' }],
    ['/ で始まり、読み込んだ場所の中にあるもの', '/work/use-cases/hut/UC-011.md', page(openHut.path)],
    ['/ で始まり、読み込んだ場所の外にあるもの', '/hut/UC-011.md', { kind: 'outside', href: '/hut/UC-011.md' }],
  ])('%sを見分ける', (_, href, target) => {
    expect(targets(`[a](${href})`)).toEqual([target]);
  });

  it('在るが読み込んでいないものを、リンク切れにしない', () => {
    const unloaded = [
      { path: 'hut/図.png', reason: 'notMarkdown' as const },
      { path: 'node_modules', reason: 'skippedDirectory' as const },
      { path: 'shared', reason: 'outsideRoot' as const },
      { path: 'images/地図.png', reason: 'notMarkdown' as const },
    ];

    expect(targets('[a](./図.png) [b](../node_modules/x/README.md) [c](../notes/) [d](../shared/x.md) [e](../images)', orderSupplies.path, { unloaded })).toEqual([
      { kind: 'unavailable', href: './図.png', reason: 'notMarkdown' },
      { kind: 'unavailable', href: '../node_modules/x/README.md', reason: 'skippedDirectory' },
      { kind: 'unavailable', href: '../notes/', reason: 'directory' },
      { kind: 'outside', href: '../shared/x.md' },
      { kind: 'unavailable', href: '../images', reason: 'directory' },
    ]);
  });

  it('書き出した HTML の相対パスのリンクでは、見つからないファイルだけを、確かめられないものにする', () => {
    expect(targets('[a](./図.png) [b](./UC-012.md) [c](../notes/) [d](../../外.md)', orderSupplies.path, { rootPath: null })).toEqual([
      { kind: 'unverifiable', href: './図.png' },
      { kind: 'unverifiable', href: './UC-012.md' },
      { kind: 'unavailable', href: '../notes/', reason: 'directory' },
      { kind: 'outside', href: '../../外.md' },
    ]);
  });

  it('ファイルを 1 つだけ開いたときは、同じディレクトリのほかのファイルも範囲外にする', () => {
    expect(targets('[a](./UC-011.md)', orderSupplies.path, { coverage: 'file', files: [orderSupplies] })).toEqual([
      { kind: 'outside', href: './UC-011.md' },
    ]);
  });

  describe('ルートの場所を渡されていないとき', () => {
    const linksFromHut = (hrefs: string[]) => targets(hrefs.map((href) => `[a](${href})`).join(' '), orderSupplies.path, { rootPath: null });

    it('ルートの中の、読み込んだ文書を指す相対パスのリンクはたどれる', () => {
      expect(linksFromHut(['../notes/調査.md', './UC-011.md'])).toEqual([page(note.path), page(openHut.path)]);
    });

    it.each(['../../notes/調査.md', '../../use-cases/notes/調査.md'])('ルートの外を指すリンク %s を、ルートの中の文書と取り違えない', (href) => {
      expect(linksFromHut([href])).toEqual([{ kind: 'outside', href }]);
    });

    it.each(['/work/use-cases/notes/調査.md', '/use-cases/notes/調査.md', '/notes/調査.md'])(
      '絶対パスのリンク %s は、ルートの中か外かを決めない',
      (href) => {
        expect(linksFromHut([href])).toEqual([{ kind: 'unverifiable', href }]);
      },
    );
  });

  it('節の外にある参照形式のリンクの定義を使う', () => {
    const files = [{ ...orderSupplies, text: `${orderSupplies.text}\n\n[開ける]: ./UC-011.md` }, openHut];

    expect(targets('先に[小屋を開ける][開ける]', orderSupplies.path, { files })).toEqual([{ kind: 'document', path: openHut.path, fragment: null }]);
  });
});

describe('原文の文字を、表示から落とさない', () => {
  const render = (markdown: string) => renderMarkdown(markdown, contextOf(orderSupplies.path)).tree;

  it('生の HTML は要素にせず、書かれた文字のまま出す', () => {
    const tree = render('前<img src=x onerror="alert(1)">後\n\n<script>alert(1)</script>');

    expect(elementNames(tree)).toEqual(['p', 'pre', 'code']);
    expect(textOf(tree)).toContain('前<img src=x onerror="alert(1)">後');
    expect(textOf(tree)).toContain('<script>alert(1)</script>');
  });

  it.each([
    ['引用', '> <div>枠</div>', ['blockquote', 'pre', 'code']],
    ['箇条書き', '- <div>枠</div>', ['ul', 'li', 'pre', 'code']],
    ['脚注', '[^急ぎ]: <div>枠</div>', ['p', 'pre', 'code']],
  ])('%sの中の HTML のブロックも、コードとして出す', (_, markdown, elements) => {
    const tree = render(markdown);

    expect(elementNames(tree)).toEqual(elements);
    expect(textOf(tree)).toContain('<div>枠</div>');
  });

  it.each([
    ['重複や欠番のある番号', '1. 一\n2. 二\n2. 二の重複\n5. 五', [1, 2, 2, 5]],
    ['右に寄せた番号', ' 9. 九\n10. 十\n12. 十二', [9, 10, 12]],
    ['入れ子の番号', '3. 三\n\n   7) 七\n   9) 九', [3, 7, 9]],
    ['引用の中の番号', '> 4. 四\n> 4. 四の重複', [4, 4]],
    ['すべて「1.」と書かれた番号は、通し番号にするため、番号無し', '1. 一\n1. 二', [undefined, undefined]],
  ])('番号付きリストの項目に、書かれた番号を付ける: %s', (_, markdown, numbers) => {
    expect(listItemsOf(render(markdown)).map(({ properties }) => properties.value)).toEqual(numbers);
  });

  it.each([
    ['番号付きの見出し', '1. 概要', '1. 概要'],
    ['かっこの番号の見出し', '2) 前提', '2) 前提'],
    ['不等号で始まる条件', '> 10 名の団体だった:', '> 10 名の団体だった:'],
    ['2 行目が不等号で始まる文', '人数が\n> 10 名', '人数が\n> 10 名'],
    ['見出しの記号で始まる文', '# 3 の札を渡す', '# 3 の札を渡す'],
    ['箇条書きの記号で始まる文', '- 5 度まで', '- 5 度まで'],
    ['区切り線に見える文', '***', '***'],
    ['コードブロックに見える文', '~~~ 波線', '~~~ 波線'],
    ['表に見える文', '| 期限 |\n|---|', '| 期限 |\n|---|'],
    ['見出しの下線に見える文', '頼む\n---', '頼む\n---'],
    ['HTML のタグで始まる文', '<div>枠</div>', '<div>枠</div>'],
    ['リンクの定義に見える文', '[再送]: システムは再送する。', '[再送]: システムは再送する。'],
    ['どの行もリンクの定義に見える文', '[再送]: 再送する。\n[中止]: 中止する。', '[再送]: 再送する。\n[中止]: 中止する。'],
    ['脚注の定義に見える文', '[^急ぎ]: 前日まで。', '[^急ぎ]: 前日まで。'],
  ])('行の中の Markdown では、%sの記号を残す', (_, markdown, text) => {
    const { tree } = renderInlineMarkdown(markdown, contextOf(orderSupplies.path));

    expect(textOf(tree).trim()).toBe(text);
    expect(elementNames(tree)).toEqual([]);
  });

  it('行の中の Markdown でも、強調・参照形式のリンク・コメントを読む', () => {
    const files = [{ ...orderSupplies, text: `${orderSupplies.text}\n\n[開ける]: ./UC-011.md` }, openHut];
    const { tree, links } = renderInlineMarkdown('1. **先に**[小屋を開ける][開ける]<!-- 下書き -->', contextOf(orderSupplies.path, { files }));

    expect(textOf(tree).trim()).toBe('1. 先に小屋を開ける');
    expect(elementNames(tree)).toEqual(['strong', 'a']);
    expect(links).toEqual([page(openHut.path)]);
  });

  it('文の中の <br> は、改行にする', () => {
    expect(elementNames(render('頼む<br>示す'))).toEqual(['p', 'br']);
  });

  it('リンクの文字の中の HTML も出す', () => {
    expect(textOf(render('[<date> と **<hut>** の扱い](./UC-011.md)'))).toBe('<date> と <hut> の扱い');
  });

  it.each([
    ['1 つのコメント', '<!-- 下書き -->'],
    ['続けて書いた 2 つのコメント', '<!-- 下書き --> <!-- 後で消す -->'],
    ['空行を挟むコメント', '<!-- 下書き\n\n後で消す -->'],
  ])('%sだけの HTML は出さない', (_, markdown) => {
    expect(textOf(render(markdown)).trim()).toBe('');
  });

  it.each([
    ['コメントのあと', '<!-- 下書き --> 予約は 3 日前まで'],
    ['2 つのコメントのあいだ', '<!-- 下書き --> 予約は 3 日前まで <!-- ここまで -->'],
    ['改行を含むコメントのあと', '<!-- 下書き\n\n後で消す --> 予約は 3 日前まで'],
  ])('%sに書かれた文だけを出す', (_, markdown) => {
    expect(textOf(render(markdown)).trim()).toBe('予約は 3 日前まで');
  });

  it.each([
    ['参照と定義が同じ場所にある脚注', '頼む[^急ぎ]。\n\n[^急ぎ]: 前日まで。', '頼む[^急ぎ]。\n[^急ぎ]: 前日まで。'],
    ['参照だけがある脚注', '頼む[^急ぎ]。', '頼む[^急ぎ]。'],
    ['定義だけがある脚注', '[^急ぎ]: 前日まで。', '[^急ぎ]: 前日まで。'],
    ['段落でない中身で始まる脚注', '[^急ぎ]: - 前日まで', '[^急ぎ]: \n\n前日まで\n'],
  ])('%sを、書かれた印と場所のまま出す', (_, markdown, text) => {
    expect(textOf(render(markdown)).trim()).toBe(text.trim());
  });

  it('脚注の本文の番号とリンクも、参照にする', () => {
    expect(targets('[^急ぎ]: [小屋を開ける](./UC-011.md) ステップ 1')).toEqual([page(openHut.path), step('1', openHut.path)]);
  });
});

function elementNames(node: Nodes): string[] {
  const children = 'children' in node ? node.children.flatMap(elementNames) : [];
  return node.type === 'element' ? [node.tagName, ...children] : children;
}

function listItemsOf(node: Nodes): Element[] {
  const children = 'children' in node ? node.children.flatMap(listItemsOf) : [];
  return node.type === 'element' && node.tagName === 'li' ? [node, ...children] : children;
}

function textOf(node: Nodes): string {
  if (node.type === 'text') return node.value;
  return 'children' in node ? node.children.map(textOf).join('') : '';
}
