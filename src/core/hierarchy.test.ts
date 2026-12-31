import { describe, expect, it } from 'vitest';
import { hierarchyAround, type HierarchyNode } from './hierarchy';
import type { HierarchyRelation, Relation } from './model';

const above = (upper: string, lower: string): HierarchyRelation => ({ kind: 'hierarchy', upper, lower, evidence: 'stated', callingNumbers: ['1'] });
type Outline = { [path: string]: Outline };
const outlineOf = (nodes: HierarchyNode[]): Outline => Object.fromEntries(nodes.map(({ path, children }) => [path, outlineOf(children)]));

describe('ある UC を含む階層', () => {
  const relations: Relation[] = [
    above('要約', '予約'),
    above('要約', '宿泊'),
    above('予約', '検索'),
    above('宿泊', '割当'),
    above('別の要約', '別の目的'),
    { kind: 'reference', from: '検索', to: '別の目的' },
  ];

  it.each(['要約', '予約', '割当'])('%sから見ても、いちばん上から下まで、つながる UC をすべて含み、参照しているだけの UC は含まない', (path) => {
    expect(outlineOf(hierarchyAround(relations, path))).toEqual({ 要約: { 予約: { 検索: {} }, 宿泊: { 割当: {} } } });
  });

  it('上位が 2 つある UC を、それぞれの下に置く', () => {
    const shared = [above('予約', '本人確認'), above('宿泊', '本人確認')];

    expect(outlineOf(hierarchyAround(shared, '本人確認'))).toEqual({ 予約: { 本人確認: {} }, 宿泊: { 本人確認: {} } });
  });

  it('互いを上位とする UC があっても、同じ UC の下に、その UC を繰り返さない', () => {
    const loop = [above('予約', '宿泊'), above('宿泊', '予約')];

    expect(outlineOf(hierarchyAround(loop, '予約'))).toEqual({ 予約: { 宿泊: {} } });
  });
});
