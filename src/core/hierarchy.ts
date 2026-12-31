import type { HierarchyRelation, Relation } from './model';

/** relation は、上の UC との関係。いちばん上では null。 */
export type HierarchyNode = { path: string; relation: HierarchyRelation | null; children: HierarchyNode[] };

export function hasHierarchy(relations: Relation[], path: string): boolean {
  return hierarchyRelationsIn(relations).some(({ upper, lower }) => upper === path || lower === path);
}

/** path の UC を含む階層を、いちばん上の UC から並べる。上位が 2 つ以上ある UC は、それぞれの下に置く。 */
export function hierarchyAround(relations: Relation[], path: string): HierarchyNode[] {
  const hierarchy = hierarchyRelationsIn(relations);
  const uppersOf = (lower: string) => hierarchy.filter((relation) => relation.lower === lower).map(({ upper }) => upper);

  const andAbove = new Set([path]);
  for (const found of andAbove) uppersOf(found).forEach((upper) => andAbove.add(upper));
  const tops = [...andAbove].filter((found) => uppersOf(found).length === 0);

  const nodeOf = (at: string, relation: HierarchyRelation | null, above: string[]): HierarchyNode => ({
    path: at,
    relation,
    children: hierarchy
      // 互いを上位と書いた UC があると、下へたどり続けて終わらない
      .filter(({ upper, lower }) => upper === at && !above.includes(lower))
      .map((below) => nodeOf(below.lower, below, [...above, at])),
  });
  return (tops.length > 0 ? tops : [path]).map((top) => nodeOf(top, null, []));
}

function hierarchyRelationsIn(relations: Relation[]): HierarchyRelation[] {
  return relations.filter((relation) => relation.kind === 'hierarchy');
}
