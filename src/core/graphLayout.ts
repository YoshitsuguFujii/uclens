import { forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force';
import type { Graph } from './graph';
import { LEVEL_ORDER, type Level } from './model';

export type GraphPoint = { x: number; y: number };
export type GraphLayout = ReadonlyMap<string, GraphPoint>;

type PlacedNode = SimulationNodeDatum & { path: string; level: Level | null };

/** 目的の高い UC ほど上へ寄せる。つながりの近さも効くので、段には並ばない。 */
export function layOutGraph({ nodes, edges }: Graph): GraphLayout {
  const placed = nodes.map(({ path, level }): PlacedNode => ({ path, level }));
  // 点が増えるほど全体が広がるので、段差も同じ割合で広げないと、レベルの上下が見えなくなる
  const levelGap = Math.sqrt(nodes.length) * 45;
  const links = edges.map(({ source, target }) => ({ source, target }));
  forceSimulation(placed)
    .force('link', forceLink<PlacedNode, (typeof links)[number]>(links).id(({ path }) => path).distance(150))
    .force('charge', forceManyBody().strength(-900))
    .force('x', forceX().strength(0.06))
    .force('y', forceY<PlacedNode>(({ level }) => levelsBelowSea(level) * levelGap).strength(0.14))
    .stop()
    .tick(300);
  return new Map(placed.map(({ path, x = 0, y = 0 }) => [path, { x, y }]));
}

/** ユーザー目的（海面）と、レベルの無い文書を 0 とする。 */
function levelsBelowSea(level: Level | null): number {
  return level === null ? 0 : LEVEL_ORDER.indexOf(level) - LEVEL_ORDER.indexOf('userGoal');
}
