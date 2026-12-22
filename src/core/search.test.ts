import { expect, it } from 'vitest';
import { fixtureSnapshot } from '../../fixtures';
import { searchUseCases } from './search';
import { buildWorkspace } from './workspace';

const { useCases } = buildWorkspace(fixtureSnapshot);

it.each([
  ['番号の一部', '007', ['UC-007']],
  ['名前の一部', '予約', ['UC-003', 'UC-004']],
  ['小文字の番号と、名前', 'uc 変更', ['UC-004']],
  ['全角の番号', 'ＵＣ－００８', ['UC-008']],
  ['どの UC にも無い語', '釜飯', []],
])('%sで UC を絞り込む', (_, query, ids) => {
  expect(searchUseCases(useCases, query).map(({ id }) => id)).toEqual(ids);
});
