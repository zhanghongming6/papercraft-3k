import {
  GUANDU_NODES,
  INITIAL_LEGIONS,
  INITIAL_RESOURCES,
  UNIT_ECONOMY,
} from '../data/guanduMap';
import type { GeneralId } from '../data/generals';
import { getUnitConfig, type Faction } from '../data/units';
import { runYuanAI } from './CampaignAI';
import {
  createBaimaEvent,
  createWuchaoBurnedEvent,
  createXuyouEvent,
  type CampaignEventModalData,
} from './EventSystem';
import { computeSuppliedNodes, getReachableNodes } from './MapGraph';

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
  turn = 1;
  resources: Record<Faction, { gold: number; grain: number }> = {
    0: { ...INITIAL_RESOURCES[0] },
    1: { ...INITIAL_RESOURCES[1] },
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

  wuchaoBurned = false;
  guanduFortified = false;
  yuanYanliangDebuffTurns = 0;
  slainGenerals = new Set<GeneralId>();
  eventsTriggered = { baima: false, xuyou: false, wuchao: false };

  activeEvent: CampaignEventModalData | null = null;
  pendingBattle: BattleLaunchConfig | null = null;
  ending: CampaignEnding = null;
  lastLog = '建安五年，曹袁两军对峙官渡。请点选蓝方军团行军或攻伐。';
  recentlyRevealedNodeIds: number[] = [];
  fireBurstRequested = false;

  constructor() {
    this.reset();
  }

  reset(): void {
    this.turn = 1;
    this.resources = {
      0: { ...INITIAL_RESOURCES[0] },
      1: { ...INITIAL_RESOURCES[1] },
    };
    this.nodes = GUANDU_NODES.map((cfg) => ({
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
    }));
    this.legions = INITIAL_LEGIONS.map((cfg) => ({
      id: cfg.id,
      name: cfg.name,
      faction: cfg.faction,
      nodeId: cfg.nodeId,
      movesLeft: 1,
      forcedMarchUsed: false,
      inSupply: true,
      units: cfg.units.map((u) => ({ unitType: u.unitType, count: u.count, maxCount: u.count })),
      generals: [...cfg.generals],
    }));

    this.selectedNodeId = 2;
    this.selectedLegionId = 'cao_main';
    this.forcedMarchArmed = false;
    this.wuchaoBurned = false;
    this.guanduFortified = false;
    this.yuanYanliangDebuffTurns = 0;
    this.slainGenerals.clear();
    this.eventsTriggered = { baima: false, xuyou: false, wuchao: false };
    this.activeEvent = null;
    this.pendingBattle = null;
    this.ending = null;
    this.lastLog = '建安五年，曹袁两军对峙官渡。请点选蓝方军团行军或攻伐。';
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
    const preferred = [2, 1, 3, 6];
    for (let i = 0; i < preferred.length; i++) {
      const n = this.getNode(preferred[i]);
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
    if (this.getNode(2)?.owner === 0) return 2;
    return 1;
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
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.owner === faction) {
        gold += n.goldIncome;
        grain += n.grainIncome;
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
    const econ = UNIT_ECONOMY[unitType];
    if (this.resources[0].gold < econ.recruitGold || this.resources[0].grain < econ.recruitGrain) {
      this.lastLog = '钱币或粮草不足，无法征兵。';
      return false;
    }

    this.resources[0].gold -= econ.recruitGold;
    this.resources[0].grain -= econ.recruitGrain;
    const cfg = getUnitConfig(unitType);
    leg.units.push({ unitType, count: cfg.count, maxCount: cfg.count });
    this.lastLog = `${leg.name}新募一队「${cfg.name}」。`;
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
    if (node.id === 2 && this.guanduFortified && !playerIsAttacker) {
      playerMoraleMod += 10;
    }

    let enemyMoraleMod = enemyLeg.inSupply ? 0 : -20;
    if (this.wuchaoBurned) enemyMoraleMod = Math.min(enemyMoraleMod, -30);
    if (this.yuanYanliangDebuffTurns > 0) enemyMoraleMod -= 15;

    return {
      nodeId: node.id,
      title: isBaimaRaid ? '白马解围突袭战' : `${node.name}之战`,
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

    if (eventId === 'baima') {
      this.eventsTriggered.baima = true;
      if (choiceId === 'raid') {
        this.resources[0].grain = Math.max(0, this.resources[0].grain - 100);
        const baimaNode = this.getNode(6)!;
        const playerLeg = this.getLegion('cao_baima') ?? this.getLegion('cao_main')!;
        const yuanRaidUnits = [
          { unitType: 0 as const, count: 100, maxCount: 100 },
          { unitType: 1 as const, count: 100, maxCount: 100 },
          { unitType: 2 as const, count: 60, maxCount: 60 },
        ];
        const raidCfg: BattleLaunchConfig = {
          nodeId: baimaNode.id,
          title: '白马解围突袭战',
          playerLegionId: playerLeg.id,
          enemyLegionId: 'yuan_yanjin',
          playerIsAttacker: true,
          playerUnits: [
            { unitType: 2, count: 60, maxCount: 60 },
            { unitType: 2, count: 60, maxCount: 60 },
            { unitType: 0, count: 100, maxCount: 100 },
            { unitType: 3, count: 80, maxCount: 80 },
          ],
          enemyUnits: yuanRaidUnits,
          playerGenerals: ['zhangliao', 'caocao'].filter((g) => !this.slainGenerals.has(g as GeneralId)) as GeneralId[],
          enemyGenerals: ['yanliang'].filter((g) => !this.slainGenerals.has(g as GeneralId)) as GeneralId[],
          playerMoraleCapMod: 10,
          enemyMoraleCapMod: -5,
          isBaimaRaid: true,
        };
        this.pendingBattle = raidCfg;
        this.lastLog = '白马轻骑突袭展开！获胜可斩杀颜良！';
        return raidCfg;
      } else {
        // Option B: abandon Baima, fortify Guandu
        const baimaNode = this.getNode(6)!;
        const guanduNode = this.getNode(2)!;
        baimaNode.owner = 1;
        guanduNode.fortified = true;
        this.guanduFortified = true;
        const baimaLeg = this.getLegion('cao_baima');
        if (baimaLeg) baimaLeg.nodeId = this.findSafeFallbackNode(baimaLeg.id);
        this.resources[0].gold += 200;
        this.resources[0].grain += 150;
        this.refreshSupply();
        this.lastLog = '弃白马退守官渡：获 +200 钱、+150 粮，官渡城防强化！';
      }
    } else if (eventId === 'xuyou') {
      this.eventsTriggered.xuyou = true;
      const wuchao = this.getNode(8);
      if (wuchao) {
        wuchao.revealed = true;
        this.recentlyRevealedNodeIds.push(8);
      }
      this.lastLog = '许攸献策：乌巢迷雾掀开，仅两队步卒守备！';
    } else if (eventId === 'wuchao') {
      this.eventsTriggered.wuchao = true;
      this.lastLog = '火烧乌巢大获成功，袁军永久断粮！';
    }
    return null;
  }

  private triggerWuchaoBurned(): void {
    this.wuchaoBurned = true;
    this.eventsTriggered.wuchao = true;
    this.fireBurstRequested = true;
    const wuchao = this.getNode(8);
    if (wuchao) {
      wuchao.grainIncome = 0;
      wuchao.isFoodSource = false;
      wuchao.revealed = true;
      wuchao.tag = '焦土废墟';
    }
    this.activeEvent = createWuchaoBurnedEvent();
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
      this.slainGenerals.add('yanliang');
      this.yuanYanliangDebuffTurns = 3;
      this.lastLog = '白马突袭大胜！斩杀颜良，袁军 3 回合士气 -15！';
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
        this.lastLog = `袁军「${eLeg.name}」来袭${targetNode.name}，迎敌决战！`;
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
    this.forcedMarchArmed = false;
    this.turn++;

    // 4. Historical events check (SPEC §7.3)
    if (this.turn >= 3 && !this.eventsTriggered.baima) {
      this.activeEvent = createBaimaEvent();
    } else if (
      (this.turn >= 7 || this.resources[0].grain < 150) &&
      !this.eventsTriggered.xuyou &&
      !this.wuchaoBurned
    ) {
      this.activeEvent = createXuyouEvent();
    }

    this.checkEnding();
    return null;
  }

  private checkEnding(): void {
    const ye = this.getNode(10);
    const xuchang = this.getNode(1);
    const caoLegions = this.legions.filter((l) => l.faction === 0 && l.units.length > 0);
    const yuanLegions = this.legions.filter((l) => l.faction === 1 && l.units.length > 0);

    if ((ye && ye.owner === 0) || yuanLegions.length === 0) {
      this.ending = 'victory';
    } else if ((xuchang && xuchang.owner === 1) || caoLegions.length === 0) {
      this.ending = 'defeat';
    }
  }
}
