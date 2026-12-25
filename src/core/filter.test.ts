import { describe, expect, it } from 'vitest';
import { filterDocuments, isFiltering, isTagSelected, NO_FILTER, toggleKind, toggleTag, type DocumentFilter, type DocumentKind } from './filter';
import { readTag } from './tags';
import { buildWorkspace } from './workspace';

const useCase = (id: string, title: string, tags: string) => ({
  path: `${id}.md`,
  text: `---\ntags: [${tags}]\n---\n# ${id}: ${title}\n\n- レベル: 要約`,
});
const { useCases, plainDocuments } = buildWorkspace({
  rootPath: '/work',
  coverage: 'directory',
  files: [
    useCase('UC-1', '宿泊を予約する', '会員, 電話'),
    useCase('UC-2', '会員の登録をする', '会員, ＡＰＩ'),
    useCase('UC-3', '宿泊を取り消す', '電話, 会員, api'),
    useCase('UC-4', '小屋を閉める', ''),
    { path: 'notes.md', text: '---\ntags: [電話, 聞き取り]\n---\n# 聞き取りの記録' },
    { path: 'rules.md', text: '# 宿泊のきまり' },
  ],
  unloaded: [],
});

const afterPressingTags = (...tags: string[]) => tags.map(readTag).reduce(toggleTag, NO_FILTER);
const idsIn = (filter: DocumentFilter) => filterDocuments(useCases, filter).map(({ id }) => id);

describe('絞り込み', () => {
  it.each([
    ['何も指定しなければ、すべての UC が残る', NO_FILTER, ['UC-1', 'UC-2', 'UC-3', 'UC-4']],
    ['タグを 1 つ選ぶと、そのタグを持つ UC だけになる', afterPressingTags('電話'), ['UC-1', 'UC-3']],
    ['タグを 2 つ選ぶと、両方を持つ UC だけになる', afterPressingTags('会員', 'API'), ['UC-2', 'UC-3']],
    ['文字を打つと、その文字に当てはまる UC だけになる', { ...NO_FILTER, text: '宿泊' }, ['UC-1', 'UC-3']],
    ['タグを選んで文字を打つと、両方に当てはまる UC だけになる', { ...afterPressingTags('api'), text: '宿泊' }, ['UC-3']],
  ])('%s', (_, filter, ids) => {
    expect(idsIn(filter)).toEqual(ids);
  });

  it('補助資料も、同じタグで絞り込む', () => {
    expect(filterDocuments(plainDocuments, afterPressingTags('電話')).map(({ path }) => path)).toEqual(['notes.md']);
  });

  it('選んだタグをもう一度選ぶと外れ、全角と半角、大文字と小文字だけが違うタグも同じタグとして扱う', () => {
    expect(isTagSelected(afterPressingTags('API'), readTag('ａｐｉ'))).toBe(true);
    expect(isTagSelected(afterPressingTags('API', 'ａｐｉ'), readTag('API'))).toBe(false);
  });

  describe('階層のあるタグ', () => {
    const { useCases: layered } = buildWorkspace({
      rootPath: '/work',
      coverage: 'directory',
      files: [
        useCase('UC-1', '宿泊を予約する', '機能/予約, 電話'),
        useCase('UC-2', '予約を変更する', '機能／予約/変更'),
        useCase('UC-3', '小屋の機能を確かめる', '機能'),
        useCase('UC-4', '寝具を選ぶ', '機能性, 予約'),
        useCase('UC-5', '空きを知らせる', '機能/空き状況, 電話'),
      ],
      unloaded: [],
    });

    it.each([
      ['親のタグを選ぶと、そのタグか、その下のタグを持つ UC になる', afterPressingTags('機能'), ['UC-1', 'UC-2', 'UC-3', 'UC-5']],
      ['途中の階層のタグを選ぶと、上や横のタグだけを持つ UC と、名前が同じだけのタグを持つ UC は外れる', afterPressingTags('機能/予約'), ['UC-1', 'UC-2']],
      ['いちばん下のタグを選ぶと、上のタグだけを持つ UC は外れる', afterPressingTags('機能/予約/変更'), ['UC-2']],
      ['親のタグとほかのタグを選ぶと、両方に当てはまる UC になる', afterPressingTags('機能', '電話'), ['UC-1', 'UC-5']],
      ['1 つの親の下にある 2 つのタグを選ぶと、両方を持つ UC が無ければ空になる', afterPressingTags('機能/予約', '機能/空き状況'), []],
    ])('%s', (_, filter, ids) => {
      expect(filterDocuments(layered, filter).map(({ id }) => id)).toEqual(ids);
    });

    it('親のタグを選んでも、その下のタグは選んだことにならず、別に選べる', () => {
      expect(isTagSelected(afterPressingTags('機能'), readTag('機能/予約'))).toBe(false);
      expect(isTagSelected(afterPressingTags('機能', '機能/予約'), readTag('機能'))).toBe(true);
      expect(isTagSelected(afterPressingTags('機能', '機能/予約'), readTag('機能/予約'))).toBe(true);
    });
  });

  describe('種類', () => {
    const file = (path: string, body: string) => ({ path, text: `# ${body}` });
    const { useCases: ofSeveralLevels, plainDocuments: documents } = buildWorkspace({
      rootPath: '/work',
      coverage: 'directory',
      files: [
        file('a.md', 'UC-1: 小屋を営む\n\n- レベル: 要約'),
        file('b.md', 'UC-2: 宿泊を予約する\n\n- レベル: ユーザー目的'),
        file('c.md', 'UC-3: 支払いを受け付ける\n\n- レベル: サブ機能'),
        file('d.md', 'UC-4: 小屋を閉める\n\n- 主アクター: 小屋番'),
        file('e.md', 'UC-5: 荷上げを頼む\n\n- レベル: 要約'),
        file('notes.md', '聞き取りの記録'),
      ],
      unloaded: [],
    });
    const pathsIn = (filter: DocumentFilter) => filterDocuments([...ofSeveralLevels, ...documents], filter).map(({ path }) => path);
    const afterPressingKinds = (...kinds: DocumentKind[]) => kinds.reduce(toggleKind, NO_FILTER);

    it.each([
      ['選ばなければ、レベルの分からない UC も含めて、すべて残る', afterPressingKinds(), ['a.md', 'b.md', 'c.md', 'd.md', 'e.md', 'notes.md']],
      ['レベルを選ぶと、そのレベルの UC だけになる', afterPressingKinds('userGoal'), ['b.md']],
      ['補助資料を選ぶと、補助資料だけになる', afterPressingKinds('document'), ['notes.md']],
      ['別の種類を選ぶと、その種類だけに切り替わる', afterPressingKinds('summary', 'subfunction'), ['c.md']],
      ['選んでいる種類をもう一度選ぶと、すべてに戻る', afterPressingKinds('summary', 'summary'), ['a.md', 'b.md', 'c.md', 'd.md', 'e.md', 'notes.md']],
      ['種類を選んで文字を打つと、両方に当てはまるものだけになる', { ...afterPressingKinds('summary'), text: '小屋' }, ['a.md']],
    ])('%s', (_, filter, paths) => {
      expect(pathsIn(filter)).toEqual(paths);
    });
  });

  it('種類とタグを選ぶと、両方に当てはまるものだけになる', () => {
    const both = toggleKind(afterPressingTags('電話'), 'summary');

    expect(filterDocuments([...useCases, ...plainDocuments], both).map(({ path }) => path)).toEqual(['UC-1.md', 'UC-3.md']);
  });

  it.each([
    ['何も指定していない', NO_FILTER, false],
    ['空白だけを打った', { ...NO_FILTER, text: ' 　' }, false],
    ['文字を打った', { ...NO_FILTER, text: '宿泊' }, true],
    ['タグを選んだ', afterPressingTags('電話'), true],
    ['種類を選んだ', toggleKind(NO_FILTER, 'summary'), true],
  ])('%sときに、絞り込み中かどうかを見分ける', (_, filter, expected) => {
    expect(isFiltering(filter)).toBe(expected);
  });
});
