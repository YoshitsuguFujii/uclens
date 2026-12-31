import { describe, expect, it } from 'vitest';
import { hasHierarchy, hierarchyAround, type HierarchyNode } from './hierarchy';
import type { HierarchyRelation, Relation } from './model';

const above = (upper: string, lower: string): HierarchyRelation => ({ kind: 'hierarchy', upper, lower, evidence: 'stated', callingNumbers: ['1'] });
const calling = (upper: string, lower: string): HierarchyRelation => ({ ...above(upper, lower), evidence: 'inferred' });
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

  it.each(['要約', '予約', '割当'])('%sから見ても、いちばん上から下までの UC をすべて含み、参照しているだけの UC は含まない', (path) => {
    expect(outlineOf(hierarchyAround(relations, path))).toEqual({ 要約: { 予約: { 検索: {} }, 宿泊: { 割当: {} } } });
  });

  it('上位が 2 つある UC から見ると、その UC を、それぞれの上位の下に置く', () => {
    const shared = [above('予約', '本人確認'), above('宿泊', '本人確認')];

    expect(outlineOf(hierarchyAround(shared, '本人確認'))).toEqual({ 予約: { 本人確認: {} }, 宿泊: { 本人確認: {} } });
  });

  it('上位が書かれている UC は、手順の途中で呼ぶ UC の下には置かず、上位が書かれていない UC は、呼ぶ UC の下に置く', () => {
    const called = [above('要約', '貸出'), above('要約', '予約'), calling('貸出', '予約'), calling('貸出', '本人確認')];

    expect(outlineOf(hierarchyAround(called, '予約'))).toEqual({ 要約: { 貸出: { 本人確認: {} }, 予約: {} } });
  });

  it('上位が書かれている UC を呼ぶだけの UC には、見せる階層が無い', () => {
    const called = [above('要約', '予約'), calling('案内', '予約')];

    expect([hasHierarchy(called, '案内'), hasHierarchy(called, '予約')]).toEqual([false, true]);
  });

  describe('互いを上位とする UC があるとき', () => {
    const loop = [above('予約', '宿泊'), above('宿泊', '予約')];

    it('同じ UC の下に、その UC を繰り返さない', () => {
      expect(outlineOf(hierarchyAround(loop, '予約'))).toEqual({ 宿泊: { 予約: {} } });
    });

    it('その下の UC から見ても、互いを上位とする UC を欠かさない', () => {
      expect(outlineOf(hierarchyAround([...loop, above('予約', '検索')], '検索'))).toEqual({ 宿泊: { 予約: { 検索: {} } } });
    });

    it('その下の UC に、ほかの上位もあれば、その UC から見ると、どちらの上位からも並べる', () => {
      expect(outlineOf(hierarchyAround([...loop, above('予約', '検索'), above('案内', '検索')], '検索'))).toEqual({ 案内: { 検索: {} }, 宿泊: { 予約: { 検索: {} } } });
    });
  });
});
