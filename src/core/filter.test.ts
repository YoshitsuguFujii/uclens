import { describe, expect, it } from 'vitest';
import { filterDocuments, isFiltering, isTagSelected, NO_FILTER, toggleTag, withoutTags, type DocumentFilter } from './filter';
import { countTags, readTag, searchTags } from './tags';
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

const select = (...tags: string[]) => tags.map(readTag).reduce(toggleTag, NO_FILTER);
const idsIn = (filter: DocumentFilter) => filterDocuments(useCases, filter).map(({ id }) => id);

describe('絞り込み', () => {
  it.each([
    ['何も指定しない', NO_FILTER, ['UC-1', 'UC-2', 'UC-3', 'UC-4']],
    ['タグを 1 つ選ぶ', select('電話'), ['UC-1', 'UC-3']],
    ['タグを 2 つ選ぶと、両方を持つ UC だけになる', select('会員', 'API'), ['UC-2', 'UC-3']],
    ['文字だけ', { ...NO_FILTER, text: '宿泊' }, ['UC-1', 'UC-3']],
    ['文字とタグの両方に当てはまる UC だけになる', { ...select('api'), text: '宿泊' }, ['UC-3']],
  ])('%s', (_, filter, ids) => {
    expect(idsIn(filter)).toEqual(ids);
  });

  it('補助資料も、同じタグで絞り込む', () => {
    expect(filterDocuments(plainDocuments, select('電話')).map(({ path }) => path)).toEqual(['notes.md']);
  });

  it('選んだタグをもう一度選ぶと外れ、文字の違いだけのタグも同じタグとして扱う', () => {
    expect(isTagSelected(select('API'), readTag('ａｐｉ'))).toBe(true);
    expect(isTagSelected(select('API', 'ａｐｉ'), readTag('API'))).toBe(false);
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
      ['親のタグを選ぶと、そのタグか、その下のタグを持つ UC になる', select('機能'), ['UC-1', 'UC-2', 'UC-3', 'UC-5']],
      ['途中の階層のタグを選ぶと、別の親の下にある UC や、同じ名前だけのタグの UC は外れる', select('機能/予約'), ['UC-1', 'UC-2']],
      ['いちばん下のタグを選ぶと、上のタグだけを持つ UC は外れる', select('機能/予約/変更'), ['UC-2']],
      ['親のタグとほかのタグを選ぶと、両方に当てはまる UC になる', select('機能', '電話'), ['UC-1', 'UC-5']],
      ['1 つの親の下にある 2 つのタグを選ぶと、両方を持つ UC が無ければ空になる', select('機能/予約', '機能/空き状況'), []],
    ])('%s', (_, filter, ids) => {
      expect(filterDocuments(layered, filter).map(({ id }) => id)).toEqual(ids);
    });

    it('親のタグを選んでも、その下のタグは選んだことにならず、別に選べる', () => {
      expect(isTagSelected(select('機能'), readTag('機能/予約'))).toBe(false);
      expect(isTagSelected(select('機能', '機能/予約'), readTag('機能'))).toBe(true);
    });
  });

  it('タグをまとめて外しても、文字での絞り込みは残す', () => {
    expect(idsIn(withoutTags({ ...select('会員', 'API'), text: '予約' }))).toEqual(['UC-1']);
  });

  it.each([
    ['何も指定していない', NO_FILTER, false],
    ['空白だけを打った', { ...NO_FILTER, text: ' 　' }, false],
    ['文字を打った', { ...NO_FILTER, text: '宿泊' }, true],
    ['タグを選んだ', select('電話'), true],
  ])('%sときに、絞り込み中かどうかを見分ける', (_, filter, expected) => {
    expect(isFiltering(filter)).toBe(expected);
  });
});

describe('タグの一覧', () => {
  it('UC の多い順、同じ数なら名前の順に並べ、書き方だけが違うタグを合わせて数え、補助資料は数えない', () => {
    const more = buildWorkspace({ rootPath: '/work', coverage: 'directory', files: [useCase('UC-5', '', 'b10, b9')], unloaded: [] });

    expect(countTags([...useCases, ...more.useCases])).toEqual([
      { tag: ['会員'], count: 3 },
      { tag: ['ＡＰＩ'], count: 2 },
      { tag: ['電話'], count: 2 },
      { tag: ['b9'], count: 1 },
      { tag: ['b10'], count: 1 },
    ]);
  });

  it('名前の一部で、一覧を絞る', () => {
    expect(searchTags(countTags(useCases), ' api ').map(({ tag }) => tag)).toEqual([['ＡＰＩ']]);
  });
});
