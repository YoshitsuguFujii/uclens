import type { HierarchyRelation, Relation } from './model';

/** relation は、いちばん上の UC では null。 */
export type HierarchyNode = { path: string; relation: HierarchyRelation | null; children: HierarchyNode[] };

export function hasHierarchy(relations: Relation[], path: string): boolean {
  return placingRelationsIn(relations).some(({ upper, lower }) => upper === path || lower === path);
}

export function hierarchyAround(relations: Relation[], path: string): HierarchyNode[] {
  const hierarchy = placingRelationsIn(relations);
  const uppersOf = (lower: string) => hierarchy.filter((relation) => relation.lower === lower).map(({ upper }) => upper);
  const lowersOf = (upper: string) => hierarchy.filter((relation) => relation.upper === upper).map(({ lower }) => lower);

  const selfAndAncestors = [...reachableFrom([path], uppersOf)];
  const tops = selfAndAncestors.filter((found) => uppersOf(found).length === 0);
  // 上位をたどると輪になる UC には、いちばん上の UC が無い
  for (const found of selfAndAncestors.toReversed()) if (!reachableFrom(tops, lowersOf).has(found)) tops.push(found);

  const nodeOf = (at: string, relation: HierarchyRelation | null, above: string[]): HierarchyNode => ({
    path: at,
    relation,
    children: hierarchy
      // 上位をたどると輪になる UC があると、下へたどり続けて終わらない
      .filter(({ upper, lower }) => upper === at && !above.includes(lower))
      .map((below) => nodeOf(below.lower, below, [...above, at])),
  });
  return tops.map((top) => nodeOf(top, null, []));
}

function reachableFrom(starts: string[], nextOf: (path: string) => string[]): Set<string> {
  const reached = new Set(starts);
  for (const path of reached) nextOf(path).forEach((next) => reached.add(next));
  return reached;
}

/** 上位が書かれている UC を、手順の途中で呼ぶ UC の下にも置くと、同じ UC が何度も出る。 */
function placingRelationsIn(relations: Relation[]): HierarchyRelation[] {
  const hierarchy = relations.filter((relation) => relation.kind === 'hierarchy');
  const placed = new Set(hierarchy.filter(({ evidence }) => evidence === 'stated').map(({ lower }) => lower));
  return hierarchy.filter(({ evidence, lower }) => evidence === 'stated' || !placed.has(lower));
}
