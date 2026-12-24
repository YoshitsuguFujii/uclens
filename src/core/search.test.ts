import { expect, it } from 'vitest';
import { fixtureSnapshot } from '../../fixtures';
import { searchDocuments, searchNamesFirst } from './search';
import { buildWorkspace } from './workspace';

const { useCases } = buildWorkspace(fixtureSnapshot);

it.each([
  ['番号の一部', '007', ['UC-007']],
  ['名前の一部', '受け付ける', ['UC-005', 'UC-008']],
  ['小文字の番号と、名前', 'uc 公開', ['UC-006']],
  ['全角の番号', 'ＵＣ－００８', ['UC-008']],
  ['どの UC にも無い語', '釜飯', []],
])('%sで UC を絞り込む', (_, query, ids) => {
  expect(searchDocuments(useCases, query).map(({ id }) => id)).toEqual(ids);
});

const tagged = buildWorkspace({
  rootPath: '/work',
  coverage: 'directory',
  files: [
    { path: 'UC-1.md', text: '---\ntags: [荷上げの手配, API]\n---\n# UC-1: 食材を頼む\n\n- レベル: 要約' },
    { path: 'UC-2.md', text: '---\ntags: [会員/登録]\n---\n# UC-2: 荷上げを待つ\n\n- レベル: 要約' },
    { path: 'notes.md', text: '---\ntags: [荷上げの手配]\n---\n# 聞き取り' },
    { path: 'rules.md', text: '# きまり' },
  ],
  unloaded: [],
});

it.each([
  ['タグの一部', '手配', ['UC-1']],
  ['タグにも名前にもある語', '荷上げ', ['UC-1', 'UC-2']],
  ['大文字と小文字の違うタグ', 'api', ['UC-1']],
  ['階層のあるタグの、上の部分', '会員', ['UC-2']],
  ['階層のあるタグの、下の部分', '登録', ['UC-2']],
  ['階層のあるタグの、/ をまたぐ文字', '員/登', ['UC-2']],
  ['名前とタグに分かれた 2 語', '食材 api', ['UC-1']],
  ['別々の UC にある 2 語', '会員 api', []],
])('%sで UC を絞り込む', (_, query, ids) => {
  expect(searchDocuments(tagged.useCases, query).map(({ id }) => id)).toEqual(ids);
});

it.each([
  ['1 語なら、番号か題名に含む UC を、タグだけに含む UC より先に', '予約', ['UC-2', 'UC-4', 'UC-1', 'UC-3']],
  ['2 語なら、どちらも番号か題名に含む UC を、片方をタグに含む UC より先に', '予約 取り消', ['UC-4', 'UC-3']],
  ['何も打たなければ、書かれた順のまま', '', ['UC-1', 'UC-2', 'UC-3', 'UC-4']],
])('%s並べる', (_, query, ids) => {
  const useCase = (id: string, title: string, tags: string) => ({ path: `${id}.md`, text: `---\ntags: [${tags}]\n---\n# ${id}: ${title}\n\n- レベル: 要約` });
  const files = [
    useCase('UC-1', '空きを確かめる', '予約'),
    useCase('UC-2', '宿泊を予約する', ''),
    useCase('UC-3', '支払いを取り消す', '予約'),
    useCase('UC-4', '予約を取り消す', '予約'),
  ];
  const { useCases } = buildWorkspace({ rootPath: '/work', coverage: 'directory', files, unloaded: [] });

  expect(searchNamesFirst(useCases, query).map(({ id }) => id)).toEqual(ids);
});

it.each([
  ['題名', 'きまり', ['rules.md']],
  ['タグ', '手配', ['notes.md']],
])('補助資料を、%sで絞り込む', (_, query, paths) => {
  expect(searchDocuments(tagged.plainDocuments, query).map(({ path }) => path)).toEqual(paths);
});
