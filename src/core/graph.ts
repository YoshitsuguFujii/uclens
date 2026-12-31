import type { Level, Relation } from './model';
import type { Workspace } from './workspace';

/** level は、レベルの書かれていない UC と、補助資料では null。 */
export type GraphNode = { path: string; label: string; level: Level | null; kind: 'useCase' | 'document'; degree: number };

export type GraphEdge = { source: string; target: string; kind: 'stated' | 'inferred' | 'reference' };

/** 線は、1 組の文書に 1 本。 */
export type Graph = { nodes: GraphNode[]; edges: GraphEdge[] };

const EDGE_PRIORITY = ['stated', 'inferred', 'reference'] as const satisfies GraphEdge['kind'][];

export function buildGraph({ useCases, plainDocuments, relations }: Workspace): Graph {
  const edges = onePerPair(relations.map(edgeOf));
  const degreeOf = (path: string) => edges.filter(({ source, target }) => source === path || target === path).length;
  return {
    nodes: [
      ...useCases.map(({ path, id, title, level }): GraphNode => ({ path, label: `${id} ${title}`, level, kind: 'useCase', degree: degreeOf(path) })),
      ...plainDocuments.map(({ path, title }): GraphNode => ({ path, label: title, level: null, kind: 'document', degree: degreeOf(path) })),
    ],
    edges,
  };
}

/** degree は数え直さない。点の大きさを、全体のグラフとそろえるため。 */
export function neighborhoodOf({ nodes, edges }: Graph, path: string): Graph {
  const linked = edges.filter(({ source, target }) => source === path || target === path);
  const around = new Set([path, ...linked.flatMap(({ source, target }) => [source, target])]);
  return {
    nodes: nodes.filter((node) => around.has(node.path)),
    edges: edges.filter(({ source, target }) => around.has(source) && around.has(target)),
  };
}

function edgeOf(relation: Relation): GraphEdge {
  if (relation.kind === 'reference') return { source: relation.from, target: relation.to, kind: 'reference' };
  return { source: relation.upper, target: relation.lower, kind: relation.evidence };
}

function onePerPair(edges: GraphEdge[]): GraphEdge[] {
  const byPair = new Map<string, GraphEdge>();
  for (const kind of EDGE_PRIORITY) {
    for (const edge of edges) {
      const pair = [edge.source, edge.target].sort().join('\n');
      if (edge.kind === kind && !byPair.has(pair)) byPair.set(pair, edge);
    }
  }
  return [...byPair.values()];
}
