import type { Faction } from '../data/units';
import type { MapNodeState } from './CampaignState';

function getNodeById(nodes: MapNodeState[], id: number): MapNodeState | undefined {
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].id === id) return nodes[i];
  }
  return undefined;
}

/**
 * BFS supply-line check per SPEC §7.2 & §7.3.
 * Starts from all owned food sources with remaining grain output and walks only owned nodes.
 * Once Wuchao burns, Yuan Shao's armies are permanently unsupplied.
 */
export function computeSuppliedNodes(
  faction: Faction,
  nodes: MapNodeState[],
  wuchaoBurned: boolean
): Set<number> {
  const supplied = new Set<number>();
  if (faction === 1 && wuchaoBurned) {
    return supplied;
  }

  const queue: number[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.owner === faction && n.isFoodSource && n.grainIncome > 0) {
      supplied.add(n.id);
      queue.push(n.id);
    }
  }

  let head = 0;
  while (head < queue.length) {
    const curId = queue[head++];
    const cur = getNodeById(nodes, curId);
    if (!cur) continue;
    for (let i = 0; i < cur.neighbors.length; i++) {
      const nbId = cur.neighbors[i];
      if (supplied.has(nbId)) continue;
      const nb = getNodeById(nodes, nbId);
      if (nb && nb.owner === faction) {
        supplied.add(nbId);
        queue.push(nbId);
      }
    }
  }
  return supplied;
}

export function getReachableNodes(
  startNodeId: number,
  maxSteps: number,
  nodes: MapNodeState[]
): Set<number> {
  const reachable = new Set<number>();
  const visited = new Set<number>([startNodeId]);
  const queue: { id: number; dist: number }[] = [{ id: startNodeId, dist: 0 }];

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    if (cur.dist >= maxSteps) continue;
    const node = getNodeById(nodes, cur.id);
    if (!node) continue;
    for (let i = 0; i < node.neighbors.length; i++) {
      const nbId = node.neighbors[i];
      if (visited.has(nbId)) continue;
      visited.add(nbId);
      reachable.add(nbId);
      queue.push({ id: nbId, dist: cur.dist + 1 });
    }
  }
  return reachable;
}

export function getShortestDistance(
  fromId: number,
  toId: number,
  nodes: MapNodeState[]
): number {
  if (fromId === toId) return 0;
  const visited = new Set<number>([fromId]);
  const queue: { id: number; dist: number }[] = [{ id: fromId, dist: 0 }];
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const node = getNodeById(nodes, cur.id);
    if (!node) continue;
    for (let i = 0; i < node.neighbors.length; i++) {
      const nbId = node.neighbors[i];
      if (nbId === toId) return cur.dist + 1;
      if (visited.has(nbId)) continue;
      visited.add(nbId);
      queue.push({ id: nbId, dist: cur.dist + 1 });
    }
  }
  return 999;
}
