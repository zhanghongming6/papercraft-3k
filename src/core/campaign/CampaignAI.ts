import { UNIT_ECONOMY } from '../data/guanduMap';
import type { CampaignLegion, CampaignState } from './CampaignState';
import { getShortestDistance } from './MapGraph';

function estimateLegionPower(legion: CampaignLegion): number {
  let power = legion.generals.length * 160;
  for (let i = 0; i < legion.units.length; i++) {
    const u = legion.units[i];
    const mult = u.unitType === 2 ? 1.55 : u.unitType === 3 ? 1.1 : 1.0;
    power += u.count * mult;
  }
  return power;
}

/**
 * Utility-scoring strategic AI for Yuan Shao.
 * Shifts into defensive contraction around Ye (10) & Liyang (7) after Wuchao burns.
 */
export function runYuanAI(state: CampaignState): {
  attackFromLegionId: string;
  targetNodeId: number;
} | null {
  // 1. Recruit affordable troops at supplied owned nodes
  const yuanRes = state.resources[1];
  for (let i = 0; i < state.legions.length; i++) {
    const leg = state.legions[i];
    if (leg.faction !== 1 || leg.units.length >= 10) continue;
    const node = state.getNode(leg.nodeId);
    if (!node || node.owner !== 1 || !leg.inSupply) continue;
    const type: 0 | 1 | 2 | 3 =
      state.turn % 3 === 0 ? 2 : state.turn % 2 === 0 ? 1 : 0;
    const cost = UNIT_ECONOMY[type];
    if (yuanRes.gold >= cost.recruitGold && yuanRes.grain >= cost.recruitGrain) {
      yuanRes.gold -= cost.recruitGold;
      yuanRes.grain -= cost.recruitGrain;
      leg.units.push({
        unitType: type,
        count: type === 2 ? 60 : 100,
        maxCount: type === 2 ? 60 : 100,
      });
    }
  }

  // 2. Evaluate up to 2 strategic moves across active Yuan legions (supports 3-front map)
  for (let actionIdx = 0; actionIdx < 2; actionIdx++) {
    let bestLegionId: string | null = null;
    let bestTargetId = -1;
    let bestScore = 10; // Threshold avoids pointless shuffling

    for (let i = 0; i < state.legions.length; i++) {
      const leg = state.legions[i];
      if (
        leg.faction !== 1 ||
        leg.movesLeft <= 0 ||
        leg.sealedTurns > 0 ||
        leg.units.length === 0
      ) {
        continue;
      }
      // Key depot garrison stays put unless burned/attacked
      if (leg.id === state.scenario.keyGarrisonLegionId && !state.wuchaoBurned) continue;

      const curNode = state.getNode(leg.nodeId);
      if (!curNode) continue;
      const myPower = estimateLegionPower(leg);

      for (let j = 0; j < curNode.neighbors.length; j++) {
        const nbId = curNode.neighbors[j];
        const nb = state.getNode(nbId);
        if (!nb) continue;

        const allyAtNb = state.getLegionAtNode(nbId, 1);
        if (allyAtNb) continue; // Keep one legion per node for clarity

        const enemyAtNb = state.getLegionAtNode(nbId, 0);
        let score = 0;

        if (state.wuchaoBurned) {
          // Defensive contraction toward enemy capital
          const dBefore = getShortestDistance(curNode.id, state.scenario.enemyCapitalId, state.nodes);
          const dAfter = getShortestDistance(nbId, state.scenario.enemyCapitalId, state.nodes);
          if (dAfter < dBefore && !enemyAtNb) score += 35;
          else score -= 25;
        } else {
          if (nb.owner === 0 && !enemyAtNb) {
            score += 55 + (nb.isCapital ? 80 : 0);
          } else if (nb.owner === null) {
            score += 32;
          } else if (enemyAtNb) {
            const enemyPower = estimateLegionPower(enemyAtNb);
            const atkRatio = state.difficulty === 'hard' ? 1.0 : 1.15;
            if (myPower > enemyPower * atkRatio) {
              score += 42 + (nb.id === state.scenario.frontlineNodeId ? 25 : 0);
            } else {
              score -= 55;
            }
          }
        }

        if (score > bestScore) {
          bestScore = score;
          bestLegionId = leg.id;
          bestTargetId = nbId;
        }
      }
    }

    if (!bestLegionId || bestTargetId === -1) break;

    const leg = state.legions.find((l) => l.id === bestLegionId)!;
    const targetNode = state.getNode(bestTargetId)!;
    const enemy = state.getLegionAtNode(bestTargetId, 0);
    leg.movesLeft = 0;

    if (enemy) {
      return { attackFromLegionId: leg.id, targetNodeId: bestTargetId };
    }

    leg.nodeId = bestTargetId;
    targetNode.owner = 1;
    state.lastLog = `${state.scenario.enemyArmyShort}「${leg.name}」进驻${targetNode.name}`;
  }
  return null;
}
