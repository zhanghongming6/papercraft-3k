import {
  BUILDING_CONFIGS,
  STRATAGEM_CONFIGS,
  UNIT_ECONOMY,
  type NodeBuildingId,
  type StratagemId,
} from '../data/guanduMap';
import type { GeneralId } from '../data/generals';
import {
  getScenarioConfig,
  isScenarioId,
  type ScenarioConfig,
  type ScenarioId,
} from '../data/scenarios';
import { getUnitConfig, type Faction } from '../data/units';
import { runYuanAI } from './CampaignAI';
import {
  createScenarioEvent,
  type CampaignEventId,
  type CampaignEventModalData,
} from './EventSystem';
import { computeSuppliedNodes, getReachableNodes } from './MapGraph';

export type { CampaignEventId };

export interface MapNodeState {
  id: number;
  name: string;
  x: number;
  z: number;
  owner: Faction | null;
  tag: string;
  goldIncome: number;
  grainIncome: number;
  neighbors: number[];
  isFoodSource: boolean;
  isCapital: boolean;
  isWuchao: boolean;
  revealed: boolean;
  fortified: boolean;
  building: NodeBuildingId | null;
  sabotagedTurns: number;
}

export function getRecruitCost(
  node: MapNodeState | null,
  unitType: 0 | 1 | 2 | 3
): { gold: number; grain: number } {
  const econ = UNIT_ECONOMY[unitType];
  if (unitType === 2 && node?.building === 'stable') {
    const mult = 1 - BUILDING_CONFIGS.stable.cavalryDiscount;
    return {
      gold: Math.round(econ.recruitGold * mult),
      grain: Math.round(econ.recruitGrain * mult),
    };
  }
  return { gold: econ.recruitGold, grain: econ.recruitGrain };
}

export interface LegionUnit {
  unitType: 0 | 1 | 2 | 3;
  count: number;
  maxCount: number;
}

export interface CampaignLegion {
  id: string;
  name: string;
  faction: Faction;
  nodeId: number;
  movesLeft: number;
  forcedMarchUsed: boolean;
  sealedTurns: number;
  inSupply: boolean;
  units: LegionUnit[];
  generals: GeneralId[];
}

export interface BattleLaunchConfig {
  nodeId: number;
  title: string;
  playerLegionId: string;
  enemyLegionId: string | null;
  playerIsAttacker: boolean;
  playerUnits: LegionUnit[];
  enemyUnits: LegionUnit[];
  playerGenerals: GeneralId[];
  enemyGenerals: GeneralId[];
  playerMoraleCapMod: number;
  enemyMoraleCapMod: number;
  isBaimaRaid?: boolean;
}

export interface BattleOutcomeWriteback {
  playerWon: boolean;
  retreated: boolean;
  playerSurvivingUnits: LegionUnit[];
  enemySurvivingUnits: LegionUnit[];
  defeatedGenerals: GeneralId[];
}

export type CampaignEnding = null | 'victory' | 'defeat';
export type CampaignDifficulty = 'normal' | 'hard';

const VALID_EVENT_IDS: readonly CampaignEventId[] = [
  'baima',
  'xuyou',
  'wuchao',
  'chibi_arrows',
  'chibi_wind',
  'chibi_fire',
  'yiling_camp',
  'yiling_heat',
  'yiling_fire',
];

export interface CampaignSaveData {
  version: 2;
  scenarioId?: ScenarioId;
  turn: number;
  resources: Record<Faction, { gold: number; grain: number }>;
  nodes: Array<{
    id: number;
    owner: Faction | null;
    revealed: boolean;
    fortified: boolean;
    building: NodeBuildingId | null;
    sabotagedTurns: number;
    grainIncome: number;
    isFoodSource: boolean;
    tag: string;
  }>;
  legions: CampaignLegion[];
  selectedNodeId: number | null;
  selectedLegionId: string | null;
  stratagemUsedThisTurn: boolean;
  wuchaoBurned: boolean;
  guanduFortified: boolean;
  yuanYanliangDebuffTurns: number;
  slainGenerals: GeneralId[];
  eventsTriggered: { baima: boolean; xuyou: boolean; wuchao: boolean };
  activeEventId: CampaignEventId | null;
  lastLog: string;
}

export interface ReachableTargetSummary {
  nodeId: number;
  name: string;
  owner: Faction | null;
  revealed: boolean;
  hasEnemy: boolean;
  enemyTroops: number;
  enemyLegionName: string | null;
  isForcedMarchStep: boolean;
}

export interface NodeAttackerOption {
  legionId: string;
  legionName: string;
  fromNodeName: string;
  needsForcedMarch: boolean;
  canAfford: boolean;
}

const FORCED_MARCH_GRAIN_COST = 30;
const MAX_UNITS_PER_LEGION = 12;

export class CampaignState {
  scenarioId: ScenarioId = 'guandu';
  difficulty: CampaignDifficulty = 'normal';
  turn = 1;
  resources: Record<Faction, { gold: number; grain: number }> = {
    0: { gold: 600, grain: 400 },
    1: { gold: 1200, grain: 900 },
  };
  nodes: MapNodeState[] = [];
  legions: CampaignLegion[] = [];
  suppliedNodes: Record<Faction, Set<number>> = {
    0: new Set(),
    1: new Set(),
  };

  selectedNodeId: number | null = 2;
  selectedLegionId: string | null = 'cao_main';
  forcedMarchArmed = false;
  stratagemUsedThisTurn = false;

  wuchaoBurned = false;
  guanduFortified = false;
  yuanYanliangDebuffTurns = 0;
  slainGenerals = new Set<GeneralId>();
  eventsTriggered = { baima: false, xuyou: false, wuchao: false };

  activeEvent: CampaignEventModalData | null = null;
  pendingBattle: BattleLaunchConfig | null = null;
  ending: CampaignEnding = null;
  lastLog = '';
  recentlyRevealedNodeIds: number[] = [];
  fireBurstRequested = false;

  get scenario(): ScenarioConfig {
    return getScenarioConfig(this.scenarioId);
  }

  constructor(scenarioId: ScenarioId = 'guandu') {
    this.reset(scenarioId);
  }

  setDifficulty(difficulty: CampaignDifficulty): void {
    this.difficulty = difficulty === 'hard' ? 'hard' : 'normal';
  }

  switchScenario(scenarioId: ScenarioId): void {
    this.reset(scenarioId);
  }

  reset(scenarioId: ScenarioId = this.scenarioId): void {
    this.scenarioId = isScenarioId(scenarioId) ? scenarioId : 'guandu';
    const sc = this.scenario;

    this.turn = 1;
    this.resources = {
      0: { ...sc.initialResources[0] },
      1: { ...sc.initialResources[1] },
    };
    this.nodes = sc.nodes.map((cfg) => ({
      id: cfg.id,
      name: cfg.name,
      x: cfg.x,
      z: cfg.z,
      owner: cfg.initialOwner,
      tag: cfg.tag,
      goldIncome: cfg.goldIncome,
      grainIncome: cfg.grainIncome,
      neighbors: [...cfg.neighbors],
      isFoodSource: Boolean(cfg.isFoodSource),
      isCapital: Boolean(cfg.isCapital),
      isWuchao: Boolean(cfg.isWuchao),
      revealed: !cfg.initiallyHidden,
      fortified: false,
      building: null,
      sabotagedTurns: 0,
    }));
    this.legions = sc.initialLegions.map((cfg) => ({
      id: cfg.id,
      name: cfg.name,
      faction: cfg.faction,
      nodeId: cfg.nodeId,
      movesLeft: 1,
      forcedMarchUsed: false,
      sealedTurns: 0,
      inSupply: true,
      units: cfg.units.map((u) => ({ unitType: u.unitType, count: u.count, maxCount: u.count })),
      generals: [...cfg.generals],
    }));

    this.selectedNodeId = sc.defaultSelectedNodeId;
    this.selectedLegionId = sc.defaultSelectedLegionId;
    this.forcedMarchArmed = false;
    this.stratagemUsedThisTurn = false;
    this.wuchaoBurned = false;
    this.guanduFortified = false;
    this.yuanYanliangDebuffTurns = 0;
    this.slainGenerals.clear();
    this.eventsTriggered = { baima: false, xuyou: false, wuchao: false };
    this.activeEvent = null;
    this.pendingBattle = null;
    this.ending = null;
    this.lastLog = sc.initialLog;
    this.recentlyRevealedNodeIds = [];
    this.fireBurstRequested = false;

    this.refreshSupply();
  }

  getNode(id: number): MapNodeState | undefined {
    for (let i = 0; i < this.nodes.length; i++) {
      if (this.nodes[i].id === id) return this.nodes[i];
    }
    return undefined;
  }

  getLegion(id: string | null): CampaignLegion | undefined {
    if (!id) return undefined;
    for (let i = 0; i < this.legions.length; i++) {
      if (this.legions[i].id === id) return this.legions[i];
    }
    return undefined;
  }

  getLegionAtNode(nodeId: number, faction?: Faction): CampaignLegion | undefined {
    for (let i = 0; i < this.legions.length; i++) {
      const l = this.legions[i];
      if (l.nodeId === nodeId && l.units.length > 0 && (faction === undefined || l.faction === faction)) {
        return l;
      }
    }
    return undefined;
  }

  getLegionsAtNode(nodeId: number, faction?: Faction): CampaignLegion[] {
    const list: CampaignLegion[] = [];
    for (let i = 0; i < this.legions.length; i++) {
      const l = this.legions[i];
      if (l.nodeId === nodeId && l.units.length > 0 && (faction === undefined || l.faction === faction)) {
        list.push(l);
      }
    }
    return list;
  }

  private hasOtherFriendlyLegionAt(nodeId: number, excludeLegionId: string): boolean {
    for (let i = 0; i < this.legions.length; i++) {
      const l = this.legions[i];
      if (l.faction === 0 && l.units.length > 0 && l.id !== excludeLegionId && l.nodeId === nodeId) {
        return true;
      }
    }
    return false;
  }

  private findSafeFallbackNode(excludeLegionId: string): number {
    const sc = this.scenario;
    for (let i = 0; i < sc.fallbackNodeIds.length; i++) {
      const n = this.getNode(sc.fallbackNodeIds[i]);
      if (n && n.owner === 0 && !this.hasOtherFriendlyLegionAt(n.id, excludeLegionId)) {
        return n.id;
      }
    }
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.owner === 0 && !this.hasOtherFriendlyLegionAt(n.id, excludeLegionId)) {
        return n.id;
      }
    }
    if (this.getNode(sc.frontlineNodeId)?.owner === 0) return sc.frontlineNodeId;
    return sc.playerCapitalId;
  }

  refreshSupply(): void {
    this.suppliedNodes[0] = computeSuppliedNodes(0, this.nodes, this.wuchaoBurned);
    this.suppliedNodes[1] = computeSuppliedNodes(1, this.nodes, this.wuchaoBurned);

    for (let i = 0; i < this.legions.length; i++) {
      const l = this.legions[i];
      l.inSupply = this.suppliedNodes[l.faction].has(l.nodeId);
    }
  }

  getNetIncome(faction: Faction): { gold: number; grain: number } {
    let gold = 0;
    let grain = 0;
    const enemyIncomeMult = faction === 1 && this.difficulty === 'hard' ? 1.25 : 1.0;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.owner === faction) {
        gold += Math.round(n.goldIncome * enemyIncomeMult);
        grain += Math.round(n.grainIncome * enemyIncomeMult);
        if (n.building) {
          const b = BUILDING_CONFIGS[n.building];
          gold += Math.round(b.goldBonus * enemyIncomeMult);
          grain += Math.round(b.grainBonus * enemyIncomeMult);
        }
      }
    }
    for (let i = 0; i < this.legions.length; i++) {
      const l = this.legions[i];
      if (l.faction !== faction) continue;
      for (let u = 0; u < l.units.length; u++) {
        const econ = UNIT_ECONOMY[l.units[u].unitType];
        gold -= econ.upkeepGold;
        grain -= econ.upkeepGrain;
      }
    }
    return { gold, grain };
  }

  selectLegion(legionId: string): void {
    const leg = this.getLegion(legionId);
    if (!leg || leg.faction !== 0 || leg.units.length === 0) return;
    this.selectedLegionId = leg.id;
    this.selectedNodeId = leg.nodeId;
    this.forcedMarchArmed = false;
  }

  selectNode(nodeId: number): void {
    const node = this.getNode(nodeId);
    if (!node) return;
    this.selectedNodeId = nodeId;
    this.forcedMarchArmed = false;

    const caoLegions = this.getLegionsAtNode(nodeId, 0);
    if (caoLegions.length > 0) {
      const ready = caoLegions.find((l) => l.movesLeft > 0);
      this.selectedLegionId = (ready ?? caoLegions[0]).id;
      return;
    }

    const current = this.getLegion(this.selectedLegionId);
    if (current && current.faction === 0 && current.units.length > 0) {
      return;
    }
    const livingCao = this.legions.filter((l) => l.faction === 0 && l.units.length > 0);
    const readyCao = livingCao.find((l) => l.movesLeft > 0);
    this.selectedLegionId = readyCao ? readyCao.id : livingCao[0]?.id ?? null;
  }

  toggleForcedMarch(): void {
    const leg = this.getLegion(this.selectedLegionId);
    if (!leg || leg.faction !== 0 || leg.movesLeft <= 0 || leg.forcedMarchUsed) return;
    if (!this.forcedMarchArmed && this.resources[0].grain < FORCED_MARCH_GRAIN_COST) {
      this.lastLog = '粮草不足 30，无法强行军！';
      return;
    }
    this.forcedMarchArmed = !this.forcedMarchArmed;
  }

  getMoveTargetsForLegion(legionId: string, useForcedMarch = false): Set<number> {
    const leg = this.getLegion(legionId);
    if (!leg || leg.faction !== 0 || leg.units.length === 0 || leg.movesLeft <= 0 || this.ending || this.activeEvent) {
      return new Set();
    }
    const steps =
      useForcedMarch && !leg.forcedMarchUsed && this.resources[0].grain >= FORCED_MARCH_GRAIN_COST
        ? 2
        : 1;
    const targets = getReachableNodes(leg.nodeId, steps, this.nodes);
    for (const targetId of Array.from(targets)) {
      if (this.hasOtherFriendlyLegionAt(targetId, leg.id)) {
        targets.delete(targetId);
      }
    }
    return targets;
  }

  getMoveTargetsForSelected(): Set<number> {
    if (!this.selectedLegionId) return new Set();
    return this.getMoveTargetsForLegion(this.selectedLegionId, this.forcedMarchArmed);
  }

  attackOrMoveLegion(
    legionId: string,
    targetNodeId: number,
    allowForcedMarch = false
  ): BattleLaunchConfig | null {
    const leg = this.getLegion(legionId);
    if (!leg || leg.faction !== 0 || leg.units.length === 0 || leg.movesLeft <= 0 || this.activeEvent || this.ending) {
      return null;
    }

    const oneStepTargets = this.getMoveTargetsForLegion(leg.id, false);
    this.selectedLegionId = leg.id;

    if (oneStepTargets.has(targetNodeId)) {
      this.forcedMarchArmed = false;
      return this.moveSelectedLegion(targetNodeId);
    }

    if (allowForcedMarch && !leg.forcedMarchUsed && this.resources[0].grain >= FORCED_MARCH_GRAIN_COST) {
      const twoStepTargets = this.getMoveTargetsForLegion(leg.id, true);
      if (twoStepTargets.has(targetNodeId)) {
        this.forcedMarchArmed = true;
        return this.moveSelectedLegion(targetNodeId);
      }
    }
    return null;
  }

  getTargetSummariesForSelected(): ReachableTargetSummary[] {
    const leg = this.getLegion(this.selectedLegionId);
    if (!leg || leg.faction !== 0 || leg.units.length === 0 || leg.movesLeft <= 0 || this.ending || this.activeEvent) {
      return [];
    }
    const reachable = this.getMoveTargetsForSelected();
    const curNode = this.getNode(leg.nodeId);
    const summaries: ReachableTargetSummary[] = [];

    for (const nodeId of reachable) {
      const node = this.getNode(nodeId);
      if (!node) continue;
      const enemy = this.getLegionAtNode(nodeId, 1);
      const isDirectNeighbor = curNode ? curNode.neighbors.includes(nodeId) : false;
      summaries.push({
        nodeId: node.id,
        name: node.name,
        owner: node.owner,
        revealed: node.revealed,
        hasEnemy: Boolean(enemy),
        enemyTroops: enemy ? enemy.units.reduce((acc, u) => acc + u.count, 0) : 0,
        enemyLegionName: enemy ? enemy.name : null,
        isForcedMarchStep: !isDirectNeighbor,
      });
    }

    const rank = (s: ReachableTargetSummary): number => {
      if (s.hasEnemy) return 0;
      if (s.owner === 1) return 1;
      if (s.owner === null) return 2;
      return 3;
    };
    summaries.sort((a, b) => rank(a) - rank(b) || a.nodeId - b.nodeId);
    return summaries;
  }

  getAttackableLegionsForNode(targetNodeId: number): NodeAttackerOption[] {
    if (this.activeEvent || this.ending) return [];
    if (this.getLegionAtNode(targetNodeId, 0)) return [];

    const options: NodeAttackerOption[] = [];
    for (let i = 0; i < this.legions.length; i++) {
      const leg = this.legions[i];
      if (leg.faction !== 0 || leg.units.length === 0 || leg.movesLeft <= 0) continue;
      const fromNode = this.getNode(leg.nodeId);
      const fromNodeName = fromNode ? fromNode.name : '';

      const oneStep = this.getMoveTargetsForLegion(leg.id, false);
      if (oneStep.has(targetNodeId)) {
        options.push({
          legionId: leg.id,
          legionName: leg.name,
          fromNodeName,
          needsForcedMarch: false,
          canAfford: true,
        });
        continue;
      }

      if (!leg.forcedMarchUsed) {
        const twoStep = getReachableNodes(leg.nodeId, 2, this.nodes);
        if (twoStep.has(targetNodeId) && !this.hasOtherFriendlyLegionAt(targetNodeId, leg.id)) {
          options.push({
            legionId: leg.id,
            legionName: leg.name,
            fromNodeName,
            needsForcedMarch: true,
            canAfford: this.resources[0].grain >= FORCED_MARCH_GRAIN_COST,
          });
        }
      }
    }
    return options;
  }

  moveSelectedLegion(targetNodeId: number): BattleLaunchConfig | null {
    const leg = this.getLegion(this.selectedLegionId);
    if (!leg || leg.faction !== 0 || leg.movesLeft <= 0 || this.activeEvent || this.ending) return null;

    const reachable = this.getMoveTargetsForSelected();
    if (!reachable.has(targetNodeId)) return null;

    const curNode = this.getNode(leg.nodeId);
    const targetNode = this.getNode(targetNodeId);
    if (!curNode || !targetNode) return null;

    const isAdjacent = curNode.neighbors.includes(targetNodeId);
    if (!isAdjacent) {
      // Consumed 2-step forced march
      this.resources[0].grain = Math.max(0, this.resources[0].grain - FORCED_MARCH_GRAIN_COST);
      leg.forcedMarchUsed = true;
    }
    this.forcedMarchArmed = false;
    leg.movesLeft = 0;

    // Reveal destination and adjacent fogged nodes
    this.revealAround(targetNodeId);

    const enemyLeg = this.getLegionAtNode(targetNodeId, 1);
    if (enemyLeg) {
      const cfg = this.buildBattleConfig(targetNode, leg, enemyLeg, true);
      this.pendingBattle = cfg;
      this.lastLog = `${leg.name}挥师${targetNode.name}，与「${enemyLeg.name}」展开决战！`;
      return cfg;
    }

    // Move uncontested into friendly or neutral/unguarded enemy node
    leg.nodeId = targetNodeId;
    this.selectedNodeId = targetNodeId;
    const prevOwner = targetNode.owner;
    targetNode.owner = 0;

    if (targetNode.isWuchao && prevOwner === 1 && !this.wuchaoBurned) {
      this.triggerWuchaoBurned();
    } else if (prevOwner !== 0) {
      this.lastLog = `${leg.name}顺利占领「${targetNode.name}」！`;
    } else {
      this.lastLog = `${leg.name}移师进驻「${targetNode.name}」。`;
    }

    this.refreshSupply();
    this.checkEnding();
    return null;
  }

  private revealAround(nodeId: number): void {
    const node = this.getNode(nodeId);
    if (!node) return;
    if (!node.revealed) {
      node.revealed = true;
      this.recentlyRevealedNodeIds.push(node.id);
    }
    for (let i = 0; i < node.neighbors.length; i++) {
      const nb = this.getNode(node.neighbors[i]);
      if (nb && !nb.revealed) {
        nb.revealed = true;
        this.recentlyRevealedNodeIds.push(nb.id);
      }
    }
  }

  recruitUnit(legionId: string, unitType: 0 | 1 | 2 | 3): boolean {
    const leg = this.getLegion(legionId);
    if (!leg || leg.faction !== 0) return false;
    if (leg.units.length >= MAX_UNITS_PER_LEGION) {
      this.lastLog = '该军团编队已达上限（12 队）。';
      return false;
    }
    const node = this.getNode(leg.nodeId);
    if (!node || node.owner !== 0 || !leg.inSupply) {
      this.lastLog = '仅粮道畅通的己方据点可征兵！';
      return false;
    }
    const cost = getRecruitCost(node, unitType);
    if (this.resources[0].gold < cost.gold || this.resources[0].grain < cost.grain) {
      this.lastLog = '钱币或粮草不足，无法征兵。';
      return false;
    }

    this.resources[0].gold -= cost.gold;
    this.resources[0].grain -= cost.grain;
    const cfg = getUnitConfig(unitType);
    leg.units.push({ unitType, count: cfg.count, maxCount: cfg.count });
    this.lastLog = `${leg.name}新募一队「${cfg.name}」。`;
    return true;
  }

  buildStructure(nodeId: number, buildingId: NodeBuildingId): boolean {
    if (this.activeEvent || this.ending) return false;
    const node = this.getNode(nodeId);
    if (!node || node.owner !== 0 || node.building !== null) return false;
    if (!this.suppliedNodes[0].has(nodeId)) {
      this.lastLog = '仅粮道畅通的己方据点可兴建！';
      return false;
    }
    const cfg = BUILDING_CONFIGS[buildingId];
    if (this.resources[0].gold < cfg.costGold) {
      this.lastLog = `钱币不足 ${cfg.costGold}，无法建造「${cfg.name}」。`;
      return false;
    }
    this.resources[0].gold -= cfg.costGold;
    node.building = buildingId;
    this.lastLog = `${node.name}建成「${cfg.name}」（${cfg.desc}）！`;
    this.refreshSupply();
    return true;
  }

  useStratagem(stratagemId: StratagemId, targetNodeId: number): boolean {
    if (this.activeEvent || this.ending) return false;
    if (this.stratagemUsedThisTurn) {
      this.lastLog = '本回合已施展过锦囊计策。';
      return false;
    }
    const node = this.getNode(targetNodeId);
    if (!node) return false;
    const cfg = STRATAGEM_CONFIGS[stratagemId];
    if (this.resources[0].gold < cfg.costGold || this.resources[0].grain < cfg.costGrain) {
      this.lastLog = `钱粮不足，无法施展「${cfg.name}」。`;
      return false;
    }

    if (stratagemId === 'fire_raid') {
      const enemy = this.getLegionAtNode(targetNodeId, 1);
      if (!node.revealed || (node.owner !== 1 && !enemy)) return false;
      this.resources[0].gold -= cfg.costGold;
      this.resources[0].grain -= cfg.costGrain;
      this.resources[1].grain = Math.max(0, this.resources[1].grain - 120);
      node.sabotagedTurns = 2;
      if (enemy) {
        for (let i = 0; i < enemy.units.length; i++) {
          enemy.units[i].count = Math.max(1, Math.floor(enemy.units[i].count * 0.85));
        }
      }
      this.fireBurstRequested = true;
      this.stratagemUsedThisTurn = true;
      this.lastLog = `火计袭粮成功！烧损${node.name}敌粮120${enemy ? '，守军减员15%' : ''}，2回合内敌军士气-15！`;
      return true;
    }

    if (stratagemId === 'ambush_seal') {
      const enemy = this.getLegionAtNode(targetNodeId, 1);
      if (!node.revealed || !enemy) return false;
      this.resources[0].gold -= cfg.costGold;
      this.resources[0].grain -= cfg.costGrain;
      enemy.sealedTurns = 1;
      this.stratagemUsedThisTurn = true;
      this.lastLog = `伏兵断道成功！「${enemy.name}」受困${node.name}，下回合无法移动出击！`;
      return true;
    }

    const friendly = this.getLegionAtNode(targetNodeId, 0);
    if (!friendly) return false;
    this.resources[0].gold -= cfg.costGold;
    this.resources[0].grain -= cfg.costGrain;
    friendly.movesLeft = Math.max(1, friendly.movesLeft + 1);
    for (let i = 0; i < friendly.units.length; i++) {
      const u = friendly.units[i];
      u.count = Math.min(u.maxCount, Math.ceil(u.count + u.maxCount * 0.1));
    }
    this.stratagemUsedThisTurn = true;
    this.lastLog = `鼓噪犒军成功！「${friendly.name}」重振旗鼓，恢复行动力并补员10%！`;
    return true;
  }

  private buildBattleConfig(
    node: MapNodeState,
    playerLeg: CampaignLegion,
    enemyLeg: CampaignLegion,
    playerIsAttacker: boolean,
    isBaimaRaid = false
  ): BattleLaunchConfig {
    let playerMoraleMod = playerLeg.inSupply ? 0 : -20;
    if (node.id === this.scenario.frontlineNodeId && this.guanduFortified && !playerIsAttacker) {
      playerMoraleMod += 10;
    }
    if (!playerIsAttacker && node.building === 'watchtower') {
      playerMoraleMod += BUILDING_CONFIGS.watchtower.defenseMoraleBonus;
    }

    let enemyMoraleMod = enemyLeg.inSupply ? 0 : -20;
    if (this.wuchaoBurned) enemyMoraleMod = Math.min(enemyMoraleMod, -30);
    if (this.yuanYanliangDebuffTurns > 0) enemyMoraleMod -= 15;
    if (node.sabotagedTurns > 0) enemyMoraleMod -= 15;

    return {
      nodeId: node.id,
      title: isBaimaRaid ? this.scenario.vanguardRaid.title : `${node.name}之战`,
      playerLegionId: playerLeg.id,
      enemyLegionId: enemyLeg.id,
      playerIsAttacker,
      playerUnits: playerLeg.units.map((u) => ({ ...u })),
      enemyUnits: enemyLeg.units.map((u) => ({ ...u })),
      playerGenerals: playerLeg.generals.filter((g) => !this.slainGenerals.has(g)),
      enemyGenerals: enemyLeg.generals.filter((g) => !this.slainGenerals.has(g)),
      playerMoraleCapMod: playerMoraleMod,
      enemyMoraleCapMod: enemyMoraleMod,
      isBaimaRaid,
    };
  }

  handleEventChoice(eventId: string, choiceId: string): BattleLaunchConfig | null {
    if (!this.activeEvent || this.activeEvent.id !== eventId) return null;
    this.activeEvent = null;
    const sc = this.scenario;

    if (eventId === sc.events.vanguard) {
      this.eventsTriggered.baima = true;
      const raid = sc.vanguardRaid;
      if (choiceId === 'raid') {
        this.resources[0].grain = Math.max(0, this.resources[0].grain - raid.grainCost);
        const vanguardNode = this.getNode(sc.vanguardNodeId)!;
        const playerLeg =
          this.getLegion(sc.vanguardPlayerLegionId) ??
          this.getLegion(sc.defaultSelectedLegionId) ??
          this.legions.find((l) => l.faction === 0 && l.units.length > 0)!;
        const raidCfg: BattleLaunchConfig = {
          nodeId: vanguardNode.id,
          title: raid.title,
          playerLegionId: playerLeg.id,
          enemyLegionId: sc.vanguardEnemyLegionId,
          playerIsAttacker: true,
          playerUnits: raid.playerUnits.map((u) => ({ ...u })),
          enemyUnits: raid.enemyUnits.map((u) => ({ ...u })),
          playerGenerals: raid.playerGenerals.filter((g) => !this.slainGenerals.has(g)),
          enemyGenerals: raid.enemyGenerals.filter((g) => !this.slainGenerals.has(g)),
          playerMoraleCapMod: 10,
          enemyMoraleCapMod: -5,
          isBaimaRaid: true,
        };
        this.pendingBattle = raidCfg;
        this.lastLog = raid.startLog;
        return raidCfg;
      } else {
        // Option B: abandon vanguard, fortify frontline
        const vanguardNode = this.getNode(sc.vanguardNodeId)!;
        const frontNode = this.getNode(sc.frontlineNodeId)!;
        vanguardNode.owner = 1;
        frontNode.fortified = true;
        this.guanduFortified = true;
        const vLeg = this.getLegion(sc.vanguardPlayerLegionId);
        if (vLeg) vLeg.nodeId = this.findSafeFallbackNode(vLeg.id);
        this.resources[0].gold += 200;
        this.resources[0].grain += 150;
        this.refreshSupply();
        this.lastLog = raid.abandonLog;
      }
    } else if (eventId === sc.events.reveal) {
      this.eventsTriggered.xuyou = true;
      const depot = this.getNode(sc.keyDepotNodeId);
      if (depot) {
        depot.revealed = true;
        this.recentlyRevealedNodeIds.push(sc.keyDepotNodeId);
      }
      this.lastLog = sc.events.revealLog;
    } else if (eventId === sc.events.burn) {
      this.eventsTriggered.wuchao = true;
      this.lastLog = sc.events.burnLog;
    }
    return null;
  }

  private triggerWuchaoBurned(): void {
    const sc = this.scenario;
    this.wuchaoBurned = true;
    this.eventsTriggered.wuchao = true;
    this.fireBurstRequested = true;
    const depot = this.getNode(sc.keyDepotNodeId);
    if (depot) {
      depot.grainIncome = 0;
      depot.isFoodSource = false;
      depot.revealed = true;
      depot.tag = sc.events.burnedTag;
    }
    this.activeEvent = createScenarioEvent(sc.events.burn);
    this.refreshSupply();
  }

  applyBattleOutcome(outcome: BattleOutcomeWriteback): void {
    const cfg = this.pendingBattle;
    this.pendingBattle = null;
    if (!cfg) return;

    const node = this.getNode(cfg.nodeId);
    const pLeg = this.getLegion(cfg.playerLegionId);
    const eLeg = cfg.enemyLegionId ? this.getLegion(cfg.enemyLegionId) : null;

    // Record slain generals
    for (let i = 0; i < outcome.defeatedGenerals.length; i++) {
      this.slainGenerals.add(outcome.defeatedGenerals[i]);
    }

    if (cfg.isBaimaRaid && outcome.playerWon && !outcome.retreated) {
      const raid = this.scenario.vanguardRaid;
      this.slainGenerals.add(raid.slainOnWin);
      if (raid.goldOnWin > 0) this.resources[0].gold += raid.goldOnWin;
      this.yuanYanliangDebuffTurns = 3;
      this.lastLog = raid.winLog;
      this.refreshSupply();
      return;
    }

    if (pLeg) {
      pLeg.units = outcome.playerSurvivingUnits.filter((u) => u.count > 0);
      pLeg.generals = pLeg.generals.filter((g) => !this.slainGenerals.has(g));
    }
    if (eLeg) {
      eLeg.units = outcome.enemySurvivingUnits.filter((u) => u.count > 0);
      eLeg.generals = eLeg.generals.filter((g) => !this.slainGenerals.has(g));
      if (eLeg.units.length === 0) {
        this.legions = this.legions.filter((l) => l.id !== eLeg.id);
      }
    }

    if (outcome.playerWon && !outcome.retreated) {
      if (node) {
        const prevOwner = node.owner;
        node.owner = 0;
        if (pLeg) {
          pLeg.nodeId = node.id;
          this.selectedNodeId = node.id;
          this.selectedLegionId = pLeg.id;
        }
        if (node.isWuchao && prevOwner === 1 && !this.wuchaoBurned) {
          this.triggerWuchaoBurned();
        } else {
          this.lastLog = `「${cfg.title}」大胜！占领${node.name}。`;
        }
      }
    } else {
      // Player retreated or lost: bounce attacking player legion back toward Xuchang/Guandu
      if (pLeg) {
        if (pLeg.units.length === 0) {
          this.legions = this.legions.filter((l) => l.id !== pLeg.id);
        } else if (cfg.playerIsAttacker) {
          const fallbackNodeId = this.findSafeFallbackNode(pLeg.id);
          pLeg.nodeId = fallbackNodeId;
          this.selectedNodeId = fallbackNodeId;
        }
      }
      if (!cfg.playerIsAttacker && node && eLeg && eLeg.units.length > 0) {
        node.owner = 1;
        eLeg.nodeId = node.id;
      }
      this.lastLog = `「${cfg.title}」暂告失利，收拢残兵整顿再战。`;
    }

    this.refreshSupply();
    this.checkEnding();
  }

  endTurn(): BattleLaunchConfig | null {
    if (this.activeEvent || this.ending) return null;

    // 1. Run Yuan Shao strategic AI (may trigger a defensive battle for the player)
    const aiAttack = runYuanAI(this);
    if (aiAttack) {
      const eLeg = this.getLegion(aiAttack.attackFromLegionId);
      const targetNode = this.getNode(aiAttack.targetNodeId);
      const pLeg = this.getLegionAtNode(aiAttack.targetNodeId, 0);
      if (eLeg && targetNode && pLeg) {
        const cfg = this.buildBattleConfig(targetNode, pLeg, eLeg, false);
        this.pendingBattle = cfg;
        this.lastLog = `${this.scenario.enemyArmyShort}「${eLeg.name}」来袭${targetNode.name}，迎敌决战！`;
        return cfg;
      }
    }

    // 2. Apply economy income - upkeep for both factions
    for (const f of [0, 1] as Faction[]) {
      const net = this.getNetIncome(f);
      this.resources[f].gold = Math.max(0, this.resources[f].gold + net.gold);
      this.resources[f].grain = Math.max(0, this.resources[f].grain + net.grain);
    }

    // 3. Supply BFS, -15% attrition if unsupplied, +20% replenish if supplied
    this.refreshSupply();
    for (let i = 0; i < this.legions.length; i++) {
      const leg = this.legions[i];
      if (!leg.inSupply) {
        for (let u = 0; u < leg.units.length; u++) {
          leg.units[u].count = Math.max(1, Math.floor(leg.units[u].count * 0.85));
        }
      } else {
        const node = this.getNode(leg.nodeId);
        if (node && node.owner === leg.faction) {
          for (let u = 0; u < leg.units.length; u++) {
            const unit = leg.units[u];
            unit.count = Math.min(unit.maxCount, Math.ceil(unit.count + unit.maxCount * 0.2));
          }
        }
      }
      leg.movesLeft = 1;
      leg.forcedMarchUsed = false;
    }

    if (this.yuanYanliangDebuffTurns > 0) this.yuanYanliangDebuffTurns--;
    for (let i = 0; i < this.nodes.length; i++) {
      if (this.nodes[i].sabotagedTurns > 0) this.nodes[i].sabotagedTurns--;
    }
    for (let i = 0; i < this.legions.length; i++) {
      if (this.legions[i].sealedTurns > 0) this.legions[i].sealedTurns--;
    }
    this.stratagemUsedThisTurn = false;
    this.forcedMarchArmed = false;
    this.turn++;

    // 4. Historical events check (SPEC §7.3)
    const ev = this.scenario.events;
    if (this.turn >= ev.vanguardTurn && !this.eventsTriggered.baima) {
      this.activeEvent = createScenarioEvent(ev.vanguard);
    } else if (
      (this.turn >= ev.revealTurn || this.resources[0].grain < ev.revealLowGrain) &&
      !this.eventsTriggered.xuyou &&
      !this.wuchaoBurned
    ) {
      this.activeEvent = createScenarioEvent(ev.reveal);
    }

    this.checkEnding();
    return null;
  }

  private checkEnding(): void {
    const enemyCap = this.getNode(this.scenario.enemyCapitalId);
    const playerCap = this.getNode(this.scenario.playerCapitalId);
    const playerLegions = this.legions.filter((l) => l.faction === 0 && l.units.length > 0);
    const enemyLegions = this.legions.filter((l) => l.faction === 1 && l.units.length > 0);

    if ((enemyCap && enemyCap.owner === 0) || enemyLegions.length === 0) {
      this.ending = 'victory';
    } else if ((playerCap && playerCap.owner === 1) || playerLegions.length === 0) {
      this.ending = 'defeat';
    }
  }

  serialize(): CampaignSaveData {
    const rawEventId = this.activeEvent?.id;
    const activeEventId: CampaignEventId | null =
      rawEventId && VALID_EVENT_IDS.includes(rawEventId) ? rawEventId : null;

    return {
      version: 2,
      scenarioId: this.scenarioId,
      turn: this.turn,
      resources: {
        0: { gold: this.resources[0].gold, grain: this.resources[0].grain },
        1: { gold: this.resources[1].gold, grain: this.resources[1].grain },
      },
      nodes: this.nodes.map((n) => ({
        id: n.id,
        owner: n.owner,
        revealed: n.revealed,
        fortified: n.fortified,
        building: n.building,
        sabotagedTurns: n.sabotagedTurns,
        grainIncome: n.grainIncome,
        isFoodSource: n.isFoodSource,
        tag: n.tag,
      })),
      legions: this.legions.map((l) => ({
        id: l.id,
        name: l.name,
        faction: l.faction,
        nodeId: l.nodeId,
        movesLeft: l.movesLeft,
        forcedMarchUsed: l.forcedMarchUsed,
        sealedTurns: l.sealedTurns,
        inSupply: l.inSupply,
        units: l.units.map((u) => ({
          unitType: u.unitType,
          count: u.count,
          maxCount: u.maxCount,
        })),
        generals: [...l.generals],
      })),
      selectedNodeId: this.selectedNodeId,
      selectedLegionId: this.selectedLegionId,
      stratagemUsedThisTurn: this.stratagemUsedThisTurn,
      wuchaoBurned: this.wuchaoBurned,
      guanduFortified: this.guanduFortified,
      yuanYanliangDebuffTurns: this.yuanYanliangDebuffTurns,
      slainGenerals: Array.from(this.slainGenerals),
      eventsTriggered: { ...this.eventsTriggered },
      activeEventId,
      lastLog: this.lastLog,
    };
  }

  hydrate(raw: unknown): boolean {
    if (!raw || typeof raw !== 'object') {
      this.reset();
      return false;
    }
    const d = raw as Record<string, unknown>;
    const res = d.resources as Record<string, { gold?: unknown; grain?: unknown }> | undefined;
    const r0 = res?.[0];
    const r1 = res?.[1];
    const nodes = d.nodes;
    const legions = d.legions;
    if (
      d.version !== 2 ||
      typeof d.turn !== 'number' ||
      !Number.isFinite(d.turn) ||
      d.turn < 1 ||
      !r0 ||
      !r1 ||
      typeof r0.gold !== 'number' ||
      !Number.isFinite(r0.gold) ||
      typeof r0.grain !== 'number' ||
      !Number.isFinite(r0.grain) ||
      typeof r1.gold !== 'number' ||
      !Number.isFinite(r1.gold) ||
      typeof r1.grain !== 'number' ||
      !Number.isFinite(r1.grain) ||
      !Array.isArray(nodes) ||
      nodes.length === 0 ||
      !Array.isArray(legions) ||
      legions.length === 0
    ) {
      this.reset();
      return false;
    }

    const targetScenarioId: ScenarioId = isScenarioId(d.scenarioId) ? d.scenarioId : 'guandu';
    this.reset(targetScenarioId);
    this.turn = Math.max(1, Math.floor(d.turn));
    this.resources = {
      0: { gold: Math.max(0, Math.floor(r0.gold)), grain: Math.max(0, Math.floor(r0.grain)) },
      1: { gold: Math.max(0, Math.floor(r1.gold)), grain: Math.max(0, Math.floor(r1.grain)) },
    };

    const nodeById = new Map<number, MapNodeState>();
    for (let i = 0; i < this.nodes.length; i++) {
      nodeById.set(this.nodes[i].id, this.nodes[i]);
    }
    for (let i = 0; i < nodes.length; i++) {
      const sn = nodes[i] as Record<string, unknown>;
      if (!sn || typeof sn !== 'object' || typeof sn.id !== 'number') continue;
      const target = nodeById.get(sn.id);
      if (!target) continue;
      if (typeof sn.owner === 'number' || sn.owner === null) {
        if (sn.owner === 0 || sn.owner === 1 || sn.owner === null) target.owner = sn.owner;
      }
      if (typeof sn.revealed === 'boolean') target.revealed = sn.revealed;
      if (typeof sn.fortified === 'boolean') target.fortified = sn.fortified;
      if (
        sn.building === 'granary' ||
        sn.building === 'market' ||
        sn.building === 'watchtower' ||
        sn.building === 'stable' ||
        sn.building === null
      ) {
        target.building = sn.building;
      }
      if (typeof sn.sabotagedTurns === 'number' && Number.isFinite(sn.sabotagedTurns)) {
        target.sabotagedTurns = Math.max(0, Math.floor(sn.sabotagedTurns));
      }
      if (typeof sn.grainIncome === 'number' && Number.isFinite(sn.grainIncome)) {
        target.grainIncome = Math.max(0, Math.floor(sn.grainIncome));
      }
      if (typeof sn.isFoodSource === 'boolean') target.isFoodSource = sn.isFoodSource;
      if (typeof sn.tag === 'string') target.tag = sn.tag;
    }

    const restoredLegions: CampaignLegion[] = [];
    for (let i = 0; i < legions.length; i++) {
      const sl = legions[i] as Record<string, unknown>;
      if (
        !sl ||
        typeof sl !== 'object' ||
        typeof sl.id !== 'string' ||
        typeof sl.name !== 'string' ||
        (sl.faction !== 0 && sl.faction !== 1) ||
        typeof sl.nodeId !== 'number' ||
        !nodeById.has(sl.nodeId) ||
        !Array.isArray(sl.units)
      ) {
        continue;
      }
      const units: LegionUnit[] = [];
      for (let u = 0; u < sl.units.length; u++) {
        const su = sl.units[u] as Record<string, unknown>;
        if (
          !su ||
          typeof su !== 'object' ||
          (su.unitType !== 0 && su.unitType !== 1 && su.unitType !== 2 && su.unitType !== 3) ||
          typeof su.count !== 'number' ||
          !Number.isFinite(su.count) ||
          typeof su.maxCount !== 'number' ||
          !Number.isFinite(su.maxCount)
        ) {
          continue;
        }
        const count = Math.max(1, Math.floor(su.count));
        const maxCount = Math.max(count, Math.floor(su.maxCount));
        units.push({ unitType: su.unitType, count, maxCount });
      }
      if (units.length === 0) continue;
      const generals = Array.isArray(sl.generals)
        ? (sl.generals.filter((g) => typeof g === 'string') as GeneralId[])
        : [];
      restoredLegions.push({
        id: sl.id,
        name: sl.name,
        faction: sl.faction,
        nodeId: sl.nodeId,
        movesLeft: typeof sl.movesLeft === 'number' && sl.movesLeft > 0 ? Math.floor(sl.movesLeft) : 0,
        forcedMarchUsed: Boolean(sl.forcedMarchUsed),
        sealedTurns:
          typeof sl.sealedTurns === 'number' && Number.isFinite(sl.sealedTurns)
            ? Math.max(0, Math.floor(sl.sealedTurns))
            : 0,
        inSupply: Boolean(sl.inSupply),
        units,
        generals,
      });
    }

    if (restoredLegions.length === 0) {
      this.reset();
      return false;
    }
    this.legions = restoredLegions;

    this.stratagemUsedThisTurn = Boolean(d.stratagemUsedThisTurn);
    this.wuchaoBurned = Boolean(d.wuchaoBurned);
    this.guanduFortified = Boolean(d.guanduFortified);
    this.yuanYanliangDebuffTurns =
      typeof d.yuanYanliangDebuffTurns === 'number' && Number.isFinite(d.yuanYanliangDebuffTurns)
        ? Math.max(0, Math.floor(d.yuanYanliangDebuffTurns))
        : 0;
    this.slainGenerals.clear();
    if (Array.isArray(d.slainGenerals)) {
      for (let i = 0; i < d.slainGenerals.length; i++) {
        if (typeof d.slainGenerals[i] === 'string') {
          this.slainGenerals.add(d.slainGenerals[i] as GeneralId);
        }
      }
    }
    if (d.eventsTriggered && typeof d.eventsTriggered === 'object') {
      const et = d.eventsTriggered as Record<string, unknown>;
      this.eventsTriggered = {
        baima: Boolean(et.baima),
        xuyou: Boolean(et.xuyou),
        wuchao: Boolean(et.wuchao),
      };
    }

    if (
      typeof d.activeEventId === 'string' &&
      VALID_EVENT_IDS.includes(d.activeEventId as CampaignEventId)
    ) {
      this.activeEvent = createScenarioEvent(d.activeEventId as CampaignEventId);
    } else {
      this.activeEvent = null;
    }

    this.selectedNodeId =
      typeof d.selectedNodeId === 'number' && nodeById.has(d.selectedNodeId)
        ? d.selectedNodeId
        : this.nodes[0]?.id ?? null;

    const savedLegId = typeof d.selectedLegionId === 'string' ? d.selectedLegionId : null;
    const matchedLeg = this.legions.find(
      (l) => l.id === savedLegId && l.faction === 0 && l.units.length > 0
    );
    const fallbackLeg = this.legions.find((l) => l.faction === 0 && l.units.length > 0);
    this.selectedLegionId = matchedLeg ? matchedLeg.id : fallbackLeg ? fallbackLeg.id : null;

    if (typeof d.lastLog === 'string') this.lastLog = d.lastLog;
    this.pendingBattle = null;
    this.forcedMarchArmed = false;

    this.refreshSupply();
    this.checkEnding();
    return true;
  }
}
