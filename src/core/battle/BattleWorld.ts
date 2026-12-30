import { CAO_GENERAL_IDS, GENERAL_CONFIGS, YUAN_GENERAL_IDS, type GeneralId } from '../data/generals';
import type { BattleLaunchConfig, BattleOutcomeWriteback, LegionUnit } from '../campaign/CampaignState';
import {
  FACTION_CAO,
  FACTION_YUAN,
  SOLDIER_CHARGE,
  SOLDIER_DEAD,
  SOLDIER_IDLE,
  SOLDIER_MARCH,
  UNIT_ARCHER,
  UNIT_CAVALRY,
  UNIT_GENERAL,
  UNIT_SHIELD,
  UNIT_SPEAR,
  getUnitConfig,
  type Faction,
  type FormationType,
  type UnitType,
} from '../data/units';
import { BattleAI } from './BattleAI';
import { getBattleTerrain, type BattleTerrainLayout, type BattleThemeId } from './BattleTerrain';
import { CombatSystem } from './CombatSystem';
import { GeneralSystem, type BattleEvent, type BattleEventType } from './GeneralSystem';
import { SoldierStore } from './SoldierStore';
import { SpatialGrid } from './SpatialGrid';
import {
  computeSquadSlots,
  issueAttackOrder,
  setSquadFormation,
  updateMovement,
  type Squad,
} from './SquadSystem';

export const BATTLEFIELD_HALF_SIZE = 120;
export const DEPLOY_MIN_Z = 10;
export const FIXED_DT = 1 / 30;
export type ArmyScale = 0.5 | 1 | 2;

export type BattlePhase = 'deploy' | 'fighting' | 'ended';
export type BattleVerdict = '大胜' | '险胜' | '惜败' | '溃败';
export type DeployPresetId = 'balanced' | 'flank' | 'turtle' | 'wedge_rush';

export interface FactionReportSummary {
  total: number;
  dead: number;
  routed: number;
  alive: number;
}

export interface SquadReportItem {
  id: number;
  unitType: UnitType;
  name: string;
  aliveCount: number;
  maxCount: number;
  kills: number;
  isRouting: boolean;
}

export interface BattleReportData {
  verdict: BattleVerdict;
  durationSec: number;
  player: FactionReportSummary;
  enemy: FactionReportSummary;
  playerSquads: SquadReportItem[];
  mvpSquadId: number;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function getTerrainHeight(x: number, z: number): number {
  const ax = Math.abs(x);
  let h = 0;

  if (ax > 52) {
    h += smoothstep(52, 60, ax) * 1.4;
    h += smoothstep(74, 83, ax) * 1.4;
  }

  const hillNE = Math.hypot(x - 76, z + 62);
  const hillNW = Math.hypot(x + 78, z + 56);
  const hillSE = Math.hypot(x - 78, z - 58);
  const hillSW = Math.hypot(x + 74, z - 64);

  h += (1 - smoothstep(14, 24, hillNE)) * 1.4;
  h += (1 - smoothstep(16, 28, hillNW)) * 1.4;
  h += (1 - smoothstep(14, 24, hillSE)) * 1.4;
  h += (1 - smoothstep(16, 28, hillSW)) * 1.4;

  const az = Math.abs(z);
  if (az > 80) {
    h += smoothstep(80, 92, az) * 1.4;
  }

  return h;
}

interface ArmyBlueprintItem {
  unitType: UnitType;
  x: number;
  zOffset: number;
}

const ARMY_BLUEPRINT: ArmyBlueprintItem[] = [
  { unitType: UNIT_SHIELD, x: -28, zOffset: 0 },
  { unitType: UNIT_SHIELD, x: 0, zOffset: 0 },
  { unitType: UNIT_SHIELD, x: 28, zOffset: 0 },
  { unitType: UNIT_SPEAR, x: -28, zOffset: 9.5 },
  { unitType: UNIT_SPEAR, x: 0, zOffset: 9.5 },
  { unitType: UNIT_SPEAR, x: 28, zOffset: 9.5 },
  { unitType: UNIT_ARCHER, x: -16, zOffset: 19.5 },
  { unitType: UNIT_ARCHER, x: 16, zOffset: 19.5 },
  { unitType: UNIT_CAVALRY, x: -56, zOffset: 4 },
  { unitType: UNIT_CAVALRY, x: -56, zOffset: 15 },
  { unitType: UNIT_CAVALRY, x: 56, zOffset: 4 },
  { unitType: UNIT_CAVALRY, x: 56, zOffset: 15 },
];

const GENERAL_X_OFFSETS = [0, -34, -6, 22];
const GENERAL_Z_OFFSETS = [14, 10, 18, 6];
const MAX_EVENTS = 64;

export class BattleWorld {
  readonly store = new SoldierStore();
  readonly grid = new SpatialGrid();
  readonly combat = new CombatSystem();
  readonly generalSystem = new GeneralSystem();
  readonly ai = new BattleAI();
  readonly squads: Squad[] = [];
  readonly selectedSquadIds = new Set<number>();

  armyScale: ArmyScale = 1;
  theme: BattleThemeId = 'plains';
  terrain: BattleTerrainLayout = getBattleTerrain('plains');
  phase: BattlePhase = 'deploy';
  paused = false;
  timeScale: 1 | 2 = 1;
  report: BattleReportData | null = null;

  elapsedTime = 0;
  battleTime = 0;
  accumulator = 0;
  alpha = 1;
  private endGraceTimer = 0;
  private lastRetreated = false;
  private playerWonBattle = false;

  // Pre-allocated event queue (zero per-frame GC)
  private readonly events: BattleEvent[] = [];
  private eventCount = 0;
  readonly emitEvent = (type: BattleEventType, x: number, z: number): void => {
    if (this.eventCount >= MAX_EVENTS) return;
    const ev = this.events[this.eventCount++];
    ev.type = type;
    ev.x = x;
    ev.z = z;
  };

  constructor(initialScale: ArmyScale = 1) {
    this.armyScale = initialScale;
    for (let i = 0; i < MAX_EVENTS; i++) {
      this.events.push({ type: 'paper_fold', x: 0, z: 0 });
    }
    this.initArmies();
  }

  setArmyScale(scale: ArmyScale): void {
    this.armyScale = scale;
  }

  setTheme(theme: BattleThemeId): void {
    this.theme = theme;
    this.terrain = getBattleTerrain(theme);
  }

  drainEvents(cb: (ev: BattleEvent) => void): void {
    for (let i = 0; i < this.eventCount; i++) {
      cb(this.events[i]);
    }
    this.eventCount = 0;
  }

  initArmies(): void {
    this.store.reset();
    this.combat.reset();
    this.generalSystem.reset();
    this.ai.reset();
    this.squads.length = 0;
    this.selectedSquadIds.clear();
    this.phase = 'deploy';
    this.paused = false;
    this.timeScale = 1;
    this.report = null;
    this.elapsedTime = 0;
    this.battleTime = 0;
    this.accumulator = 0;
    this.alpha = 1;
    this.endGraceTimer = 0;
    this.eventCount = 0;
    this.lastRetreated = false;
    this.playerWonBattle = false;

    // Cao Cao (Blue, faction 0): South (+Z), facing North (PI)
    this.spawnArmy(FACTION_CAO, 28, 1, Math.PI, CAO_GENERAL_IDS);
    // Yuan Shao (Red, faction 1): North (-Z), facing South (0)
    this.spawnArmy(FACTION_YUAN, -28, -1, 0, YUAN_GENERAL_IDS);
    this.generalSystem.bindGenerals(this.squads);
  }

  initFromCampaign(cfg: BattleLaunchConfig): void {
    this.store.reset();
    this.combat.reset();
    this.generalSystem.reset();
    this.ai.reset();
    this.squads.length = 0;
    this.selectedSquadIds.clear();
    this.phase = 'deploy';
    this.paused = false;
    this.timeScale = 1;
    this.report = null;
    this.elapsedTime = 0;
    this.battleTime = 0;
    this.accumulator = 0;
    this.alpha = 1;
    this.endGraceTimer = 0;
    this.eventCount = 0;
    this.lastRetreated = false;
    this.playerWonBattle = false;

    this.spawnCampaignArmy(
      FACTION_CAO,
      28,
      1,
      Math.PI,
      cfg.playerUnits,
      cfg.playerGenerals,
      cfg.playerMoraleCapMod
    );
    this.spawnCampaignArmy(
      FACTION_YUAN,
      -28,
      -1,
      0,
      cfg.enemyUnits,
      cfg.enemyGenerals,
      cfg.enemyMoraleCapMod
    );
    this.generalSystem.bindGenerals(this.squads);
  }

  private spawnCampaignArmy(
    faction: Faction,
    baseZ: number,
    zSign: 1 | -1,
    facing: number,
    units: LegionUnit[],
    generalIds: GeneralId[],
    moraleMod: number
  ): void {
    const startMorale = Math.max(25, Math.min(100, 100 + moraleMod));
    const n = units.length;
    const colsPerRow = Math.max(1, Math.min(4, n));
    const rowGapX = 28;
    const rowGapZ = 12;

    for (let i = 0; i < n; i++) {
      const u = units[i];
      const uCfg = getUnitConfig(u.unitType);
      const count = Math.max(1, Math.min(u.count, 240));
      const row = Math.floor(i / colsPerRow);
      const col = i % colsPerRow;
      const rowLen = Math.min(colsPerRow, n - row * colsPerRow);
      const targetX = (col - (rowLen - 1) * 0.5) * rowGapX;
      const targetZ = baseZ + row * rowGapZ * zSign;
      const squadId = this.squads.length;
      const startIdx = this.store.activeCount;
      const initialWidth = uCfg.defaultCols * uCfg.spacingX;

      for (let s = 0; s < count; s++) {
        this.store.spawn(targetX, targetZ, facing, uCfg.hp, uCfg.speed, uCfg.radius, squadId, faction, u.unitType);
      }

      const squad: Squad = {
        id: squadId,
        faction,
        unitType: u.unitType,
        formation: 'normal',
        centerX: targetX,
        centerZ: targetZ,
        targetX,
        targetZ,
        facing,
        width: initialWidth,
        depth: Math.ceil(count / uCfg.defaultCols) * uCfg.spacingZ,
        morale: startMorale,
        moraleCap: startMorale,
        baseMoraleMod: moraleMod,
        fatigue: 0,
        isRouting: false,
        aliveCount: count,
        maxCount: Math.max(count, u.maxCount),
        routedCount: 0,
        kills: 0,
        startIdx,
        count,
        targetSquadId: null,
        flankState: 0,
        underFireTimer: 0,
        engagedCount: 0,
        lossBuckets: new Float32Array(5),
        lossBucketIdx: 0,
        panicCooldown: 0,
        hasGeneralAura: false,
        buffAtkMult: 1.0,
        buffArmorMult: 1.0,
        buffSpeedMult: 1.0,
        buffChargeMult: 1.0,
        buffTimer: 0,
      };
      computeSquadSlots(squad, this.store);
      for (let idx = startIdx; idx < startIdx + count; idx++) {
        this.store.x[idx] = this.store.slotX[idx];
        this.store.z[idx] = this.store.slotZ[idx];
        this.store.prevX[idx] = this.store.slotX[idx];
        this.store.prevZ[idx] = this.store.slotZ[idx];
      }
      this.squads.push(squad);
    }

    for (let g = 0; g < generalIds.length; g++) {
      const gId = generalIds[g];
      const gCfg = GENERAL_CONFIGS[gId];
      if (!gCfg) continue;
      const squadId = this.squads.length;
      const startIdx = this.store.activeCount;
      const gx = (g - (generalIds.length - 1) * 0.5) * 14;
      const gz = baseZ + 14 * zSign;

      this.store.spawn(gx, gz, facing, gCfg.hp, gCfg.speed, 0.85, squadId, faction, UNIT_GENERAL);
      this.squads.push({
        id: squadId,
        faction,
        unitType: UNIT_GENERAL,
        formation: 'normal',
        centerX: gx,
        centerZ: gz,
        targetX: gx,
        targetZ: gz,
        facing,
        width: 3.0,
        depth: 3.0,
        morale: startMorale,
        moraleCap: startMorale,
        baseMoraleMod: moraleMod,
        fatigue: 0,
        isRouting: false,
        aliveCount: 1,
        maxCount: 1,
        routedCount: 0,
        kills: 0,
        generalId: gId,
        startIdx,
        count: 1,
        targetSquadId: null,
        flankState: 0,
        underFireTimer: 0,
        engagedCount: 0,
        lossBuckets: new Float32Array(5),
        lossBucketIdx: 0,
        panicCooldown: 0,
        hasGeneralAura: true,
        buffAtkMult: 1.0,
        buffArmorMult: 1.0,
        buffSpeedMult: 1.0,
        buffChargeMult: 1.0,
        buffTimer: 0,
      });
    }
  }

  getCampaignOutcome(): BattleOutcomeWriteback {
    const playerSurvivingUnits: LegionUnit[] = [];
    const enemySurvivingUnits: LegionUnit[] = [];
    const defeatedGenerals: GeneralId[] = [];

    for (let i = 0; i < this.squads.length; i++) {
      const sq = this.squads[i];
      if (sq.unitType === UNIT_GENERAL) {
        if (sq.aliveCount === 0 && sq.generalId) {
          defeatedGenerals.push(sq.generalId as GeneralId);
        }
        continue;
      }
      if (sq.aliveCount <= 0) continue;
      const item: LegionUnit = {
        unitType: sq.unitType as 0 | 1 | 2 | 3,
        count: sq.aliveCount,
        maxCount: sq.maxCount,
      };
      if (sq.faction === FACTION_CAO) playerSurvivingUnits.push(item);
      else enemySurvivingUnits.push(item);
    }

    return {
      playerWon: this.playerWonBattle,
      retreated: this.lastRetreated,
      playerSurvivingUnits,
      enemySurvivingUnits,
      defeatedGenerals,
    };
  }

  private spawnArmy(
    faction: Faction,
    baseZ: number,
    zSign: 1 | -1,
    facing: number,
    generalIds: GeneralId[]
  ): void {
    for (let i = 0; i < ARMY_BLUEPRINT.length; i++) {
      const item = ARMY_BLUEPRINT[i];
      const cfg = getUnitConfig(item.unitType);
      const count = Math.max(1, Math.round(cfg.count * this.armyScale));
      const cols = Math.max(4, Math.round(cfg.defaultCols * Math.sqrt(this.armyScale)));
      const squadId = this.squads.length;
      const startIdx = this.store.activeCount;
      const targetX = item.x;
      const targetZ = baseZ + item.zOffset * zSign;
      const initialWidth = cols * cfg.spacingX;

      for (let s = 0; s < count; s++) {
        this.store.spawn(
          targetX,
          targetZ,
          facing,
          cfg.hp,
          cfg.speed,
          cfg.radius,
          squadId,
          faction,
          item.unitType
        );
      }

      const squad: Squad = {
        id: squadId,
        faction,
        unitType: item.unitType,
        formation: 'normal',
        centerX: targetX,
        centerZ: targetZ,
        targetX,
        targetZ,
        facing,
        width: initialWidth,
        depth: Math.ceil(count / cols) * cfg.spacingZ,
        morale: 100,
        moraleCap: 100,
        baseMoraleMod: 0,
        fatigue: 0,
        isRouting: false,
        aliveCount: count,
        maxCount: count,
        routedCount: 0,
        kills: 0,
        startIdx,
        count,
        targetSquadId: null,
        flankState: 0,
        underFireTimer: 0,
        engagedCount: 0,
        lossBuckets: new Float32Array(5),
        lossBucketIdx: 0,
        panicCooldown: 0,
        hasGeneralAura: false,
        buffAtkMult: 1.0,
        buffArmorMult: 1.0,
        buffSpeedMult: 1.0,
        buffChargeMult: 1.0,
        buffTimer: 0,
      };

      computeSquadSlots(squad, this.store);
      for (let idx = startIdx; idx < startIdx + count; idx++) {
        this.store.x[idx] = this.store.slotX[idx];
        this.store.z[idx] = this.store.slotZ[idx];
        this.store.prevX[idx] = this.store.slotX[idx];
        this.store.prevZ[idx] = this.store.slotZ[idx];
      }
      this.squads.push(squad);
    }

    // Spawn 4 iconic generals behind the formation
    for (let g = 0; g < generalIds.length; g++) {
      const gId = generalIds[g];
      const gCfg = GENERAL_CONFIGS[gId];
      const squadId = this.squads.length;
      const startIdx = this.store.activeCount;
      const gx = GENERAL_X_OFFSETS[g];
      const gz = baseZ + GENERAL_Z_OFFSETS[g] * zSign;

      this.store.spawn(gx, gz, facing, gCfg.hp, gCfg.speed, 0.85, squadId, faction, UNIT_GENERAL);
      this.squads.push({
        id: squadId,
        faction,
        unitType: UNIT_GENERAL,
        formation: 'normal',
        centerX: gx,
        centerZ: gz,
        targetX: gx,
        targetZ: gz,
        facing,
        width: 3.0,
        depth: 3.0,
        morale: 100,
        moraleCap: 100,
        baseMoraleMod: 0,
        fatigue: 0,
        isRouting: false,
        aliveCount: 1,
        maxCount: 1,
        routedCount: 0,
        kills: 0,
        generalId: gId,
        startIdx,
        count: 1,
        targetSquadId: null,
        flankState: 0,
        underFireTimer: 0,
        engagedCount: 0,
        lossBuckets: new Float32Array(5),
        lossBucketIdx: 0,
        panicCooldown: 0,
        hasGeneralAura: true,
        buffAtkMult: 1.0,
        buffArmorMult: 1.0,
        buffSpeedMult: 1.0,
        buffChargeMult: 1.0,
        buffTimer: 0,
      });
    }
  }

  startBattle(): void {
    if (this.phase !== 'deploy') return;
    this.phase = 'fighting';
    this.paused = false;
    this.accumulator = 0;
    this.emitEvent('war_drum', 0, 0);
  }

  togglePause(): void {
    if (this.phase !== 'fighting') return;
    this.paused = !this.paused;
  }

  setTimeScale(scale: 1 | 2): void {
    this.timeScale = scale;
  }

  setSelectedFormation(formation: FormationType): void {
    const snap = this.phase === 'deploy';
    this.selectedSquadIds.forEach((id) => {
      const sq = this.squads[id];
      if (sq && sq.faction === FACTION_CAO && sq.unitType !== UNIT_GENERAL) {
        setSquadFormation(sq, formation, this.store, snap);
      }
    });
  }

  castSelectedGeneralSkill(): boolean {
    if (this.phase !== 'fighting') return false;
    let cast = false;
    this.selectedSquadIds.forEach((id) => {
      if (cast) return;
      const sq = this.squads[id];
      if (sq && sq.faction === FACTION_CAO && sq.unitType === UNIT_GENERAL) {
        cast = this.generalSystem.castSkill(id, this.squads, this.store, this.emitEvent);
      }
    });
    return cast;
  }

  requestSelectedGeneralDuel(): boolean {
    if (this.phase !== 'fighting') return false;
    let started = false;
    this.selectedSquadIds.forEach((id) => {
      if (started) return;
      const sq = this.squads[id];
      if (sq && sq.faction === FACTION_CAO && sq.unitType === UNIT_GENERAL) {
        started = this.generalSystem.requestDuel(id, this.squads, this.store, this.emitEvent);
      }
    });
    return started;
  }

  retreatBattle(): void {
    if (this.phase === 'ended') return;
    this.phase = 'ended';
    this.paused = false;
    this.lastRetreated = true;
    this.playerWonBattle = false;
    this.report = this.buildReport(false, true);
  }

  restartBattle(): void {
    this.initArmies();
  }

  stepFrame(frameDt: number): void {
    const clampedDt = frameDt > 0.1 ? 0.1 : frameDt;
    this.elapsedTime += clampedDt;

    if (this.phase === 'deploy') {
      this.alpha = 1;
      return;
    }

    if (this.phase === 'ended') {
      for (let i = 0; i < this.store.activeCount; i++) {
        if (this.store.state[i] === SOLDIER_DEAD && this.store.foldAngle[i] < 1) {
          this.store.foldAngle[i] = Math.min(1, this.store.foldAngle[i] + clampedDt * 2.4);
        }
      }
      this.alpha = 1;
      return;
    }

    if (this.paused) {
      return;
    }

    const scaledDt = clampedDt * this.timeScale;
    this.accumulator += scaledDt;
    this.battleTime += scaledDt;

    while (this.accumulator >= FIXED_DT) {
      this.ai.update(FIXED_DT, this.squads, this.store, this.generalSystem, this.emitEvent);
      updateMovement(
        FIXED_DT,
        this.squads,
        this.store,
        this.grid,
        true,
        this.generalSystem.duelRing,
        this.terrain
      );
      this.combat.update(
        FIXED_DT,
        this.squads,
        this.store,
        this.grid,
        getTerrainHeight,
        this.emitEvent,
        this.generalSystem.duelRing,
        this.terrain
      );
      this.generalSystem.update(FIXED_DT, this.squads, this.store, this.emitEvent);
      this.accumulator -= FIXED_DT;
    }

    this.alpha = this.accumulator / FIXED_DT;
    this.checkBattleEnd(scaledDt);
  }

  private checkBattleEnd(dt: number): void {
    let blueActive = 0;
    let redActive = 0;
    for (let i = 0; i < this.squads.length; i++) {
      const sq = this.squads[i];
      if (sq.aliveCount > 0 && !sq.isRouting) {
        if (sq.faction === FACTION_CAO) blueActive++;
        else redActive++;
      }
    }

    if (redActive === 0 || blueActive === 0) {
      this.endGraceTimer += dt;
      if (this.endGraceTimer >= 1.5) {
        this.phase = 'ended';
        this.playerWonBattle = redActive === 0;
        this.lastRetreated = false;
        this.report = this.buildReport(redActive === 0, false);
      }
    } else {
      this.endGraceTimer = 0;
    }
  }

  private buildReport(playerWon: boolean, retreated: boolean): BattleReportData {
    const player: FactionReportSummary = { total: 0, dead: 0, routed: 0, alive: 0 };
    const enemy: FactionReportSummary = { total: 0, dead: 0, routed: 0, alive: 0 };
    const playerSquads: SquadReportItem[] = [];
    let mvpSquadId = 0;
    let bestKills = -1;
    let bestAlive = -1;

    for (let i = 0; i < this.squads.length; i++) {
      const sq = this.squads[i];
      const bucket = sq.faction === FACTION_CAO ? player : enemy;
      const dead = sq.maxCount - sq.aliveCount;
      const routed = sq.isRouting ? sq.aliveCount : 0;
      const alive = sq.isRouting ? 0 : sq.aliveCount;
      bucket.total += sq.maxCount;
      bucket.dead += dead;
      bucket.routed += routed;
      bucket.alive += alive;

      if (sq.faction === FACTION_CAO) {
        const gCfg = sq.generalId ? GENERAL_CONFIGS[sq.generalId as GeneralId] : undefined;
        playerSquads.push({
          id: sq.id,
          unitType: sq.unitType,
          name: gCfg ? `武将·${gCfg.name}` : getUnitConfig(sq.unitType).name,
          aliveCount: sq.aliveCount,
          maxCount: sq.maxCount,
          kills: sq.kills,
          isRouting: sq.isRouting,
        });
        if (sq.kills > bestKills || (sq.kills === bestKills && sq.aliveCount > bestAlive)) {
          bestKills = sq.kills;
          bestAlive = sq.aliveCount;
          mvpSquadId = sq.id;
        }
      }
    }

    const playerLossRatio = player.total > 0 ? (player.dead + player.routed) / player.total : 1;
    const enemyLossRatio = enemy.total > 0 ? (enemy.dead + enemy.routed) / enemy.total : 0;

    let verdict: BattleVerdict;
    if (playerWon && !retreated) {
      verdict = playerLossRatio < 0.35 ? '大胜' : '险胜';
    } else {
      verdict = enemyLossRatio >= 0.4 ? '惜败' : '溃败';
    }

    return {
      verdict,
      durationSec: Math.round(this.battleTime),
      player,
      enemy,
      playerSquads,
      mvpSquadId,
    };
  }

  selectAllPlayerSquads(): void {
    this.selectedSquadIds.clear();
    for (let i = 0; i < this.squads.length; i++) {
      const sq = this.squads[i];
      if (sq.faction === FACTION_CAO && sq.aliveCount > 0 && !sq.isRouting) {
        this.selectedSquadIds.add(sq.id);
      }
    }
  }

  orderAllAttack(onlySelected = false): boolean {
    if (this.phase === 'ended') return false;
    if (this.phase === 'deploy') {
      this.startBattle();
    }

    let hasLivingEnemy = false;
    for (let i = 0; i < this.squads.length; i++) {
      const sq = this.squads[i];
      if (sq.faction === FACTION_YUAN && sq.aliveCount > 0) {
        hasLivingEnemy = true;
        break;
      }
    }
    if (!hasLivingEnemy) return false;

    if (!onlySelected || this.selectedSquadIds.size === 0) {
      this.selectAllPlayerSquads();
    }

    const singleIdBuf = [0];
    let issued = false;
    this.selectedSquadIds.forEach((id) => {
      const sq = this.squads[id];
      if (!sq || sq.faction !== FACTION_CAO || sq.aliveCount === 0 || sq.isRouting) return;

      let bestId = -1;
      let bestDist = Infinity;
      let fallbackId = -1;
      let fallbackDist = Infinity;

      for (let i = 0; i < this.squads.length; i++) {
        const enemy = this.squads[i];
        if (enemy.faction !== FACTION_YUAN || enemy.aliveCount === 0) continue;
        const d = Math.hypot(enemy.centerX - sq.centerX, enemy.centerZ - sq.centerZ);
        if (d < fallbackDist) {
          fallbackDist = d;
          fallbackId = enemy.id;
        }
        if (!enemy.isRouting && d < bestDist) {
          bestDist = d;
          bestId = enemy.id;
        }
      }

      const targetId = bestId >= 0 ? bestId : fallbackId;
      if (targetId >= 0) {
        singleIdBuf[0] = sq.id;
        issueAttackOrder(singleIdBuf, targetId, this.squads, this.store);
        issued = true;
      }
    });

    if (issued) {
      this.emitEvent('war_drum', 0, 0);
    }
    return issued;
  }

  selectSquads(ids: number[], additive: boolean): void {
    if (!additive) {
      this.selectedSquadIds.clear();
    }
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      const squad = this.squads[id];
      if (!squad || squad.faction !== FACTION_CAO || squad.isRouting || squad.aliveCount === 0) continue;
      if (additive && this.selectedSquadIds.has(id)) {
        this.selectedSquadIds.delete(id);
      } else {
        this.selectedSquadIds.add(id);
      }
    }
  }

  selectSquadsByUnitType(unitType: UnitType, additive = false): number {
    if (!additive) {
      this.selectedSquadIds.clear();
    }
    let matched = 0;
    for (let i = 0; i < this.squads.length; i++) {
      const sq = this.squads[i];
      if (
        sq.faction === FACTION_CAO &&
        sq.unitType === unitType &&
        sq.aliveCount > 0 &&
        !sq.isRouting
      ) {
        this.selectedSquadIds.add(sq.id);
        matched++;
      }
    }
    return matched;
  }

  holdSelectedSquads(): boolean {
    if (this.phase !== 'fighting') return false;
    let held = false;
    this.selectedSquadIds.forEach((id) => {
      const sq = this.squads[id];
      if (!sq || sq.faction !== FACTION_CAO || sq.aliveCount === 0 || sq.isRouting) return;
      sq.targetSquadId = null;
      sq.targetX = sq.centerX;
      sq.targetZ = sq.centerZ;
      if (sq.count === 1) {
        this.store.slotX[sq.startIdx] = sq.centerX;
        this.store.slotZ[sq.startIdx] = sq.centerZ;
      } else {
        computeSquadSlots(sq, this.store);
      }
      const end = sq.startIdx + sq.count;
      for (let i = sq.startIdx; i < end; i++) {
        const st = this.store.state[i];
        if (st === SOLDIER_MARCH || st === SOLDIER_CHARGE) {
          this.store.state[i] = SOLDIER_IDLE;
        }
      }
      held = true;
    });
    return held;
  }

  rotateSelectedSquads(deltaRad: number): boolean {
    if (this.phase === 'ended') return false;
    let rotated = false;
    this.selectedSquadIds.forEach((id) => {
      const sq = this.squads[id];
      if (!sq || sq.faction !== FACTION_CAO || sq.aliveCount === 0 || sq.isRouting) return;
      let nextFacing = sq.facing + deltaRad;
      while (nextFacing > Math.PI) nextFacing -= Math.PI * 2;
      while (nextFacing < -Math.PI) nextFacing += Math.PI * 2;
      sq.facing = nextFacing;
      sq.targetSquadId = null;
      if (sq.count === 1) {
        this.store.slotX[sq.startIdx] = sq.centerX;
        this.store.slotZ[sq.startIdx] = sq.centerZ;
        if (this.phase === 'deploy') {
          this.store.facing[sq.startIdx] = nextFacing;
          this.store.prevFacing[sq.startIdx] = nextFacing;
        }
      } else {
        computeSquadSlots(sq, this.store);
        if (this.phase === 'deploy') {
          const end = sq.startIdx + sq.count;
          for (let i = sq.startIdx; i < end; i++) {
            if (this.store.state[i] === SOLDIER_DEAD) continue;
            this.store.x[i] = this.store.slotX[i];
            this.store.z[i] = this.store.slotZ[i];
            this.store.prevX[i] = this.store.slotX[i];
            this.store.prevZ[i] = this.store.slotZ[i];
            this.store.facing[i] = nextFacing;
            this.store.prevFacing[i] = nextFacing;
            this.store.vx[i] = 0;
            this.store.vz[i] = 0;
          }
          sq.centerX = sq.targetX;
          sq.centerZ = sq.targetZ;
        }
      }
      rotated = true;
    });
    return rotated;
  }

  private snapSquadImmediate(sq: Squad): void {
    const minCenterZ = DEPLOY_MIN_Z + sq.depth * 0.5;
    if (sq.targetZ < minCenterZ) sq.targetZ = minCenterZ;
    if (sq.count === 1) {
      this.store.slotX[sq.startIdx] = sq.targetX;
      this.store.slotZ[sq.startIdx] = sq.targetZ;
    } else {
      computeSquadSlots(sq, this.store);
    }
    const end = sq.startIdx + sq.count;
    for (let i = sq.startIdx; i < end; i++) {
      if (this.store.state[i] === SOLDIER_DEAD) continue;
      this.store.x[i] = this.store.slotX[i];
      this.store.z[i] = this.store.slotZ[i];
      this.store.prevX[i] = this.store.slotX[i];
      this.store.prevZ[i] = this.store.slotZ[i];
      this.store.facing[i] = sq.facing;
      this.store.prevFacing[i] = sq.facing;
      this.store.vx[i] = 0;
      this.store.vz[i] = 0;
    }
    sq.centerX = sq.targetX;
    sq.centerZ = sq.targetZ;
    sq.targetSquadId = null;
  }

  applyDeployPreset(preset: DeployPresetId): boolean {
    if (this.phase !== 'deploy') return false;

    const shields: Squad[] = [];
    const spears: Squad[] = [];
    const cavalry: Squad[] = [];
    const archers: Squad[] = [];
    const generals: Squad[] = [];

    for (let i = 0; i < this.squads.length; i++) {
      const sq = this.squads[i];
      if (sq.faction !== FACTION_CAO || sq.aliveCount === 0) continue;
      if (sq.unitType === UNIT_SHIELD) shields.push(sq);
      else if (sq.unitType === UNIT_SPEAR) spears.push(sq);
      else if (sq.unitType === UNIT_CAVALRY) cavalry.push(sq);
      else if (sq.unitType === UNIT_ARCHER) archers.push(sq);
      else if (sq.unitType === UNIT_GENERAL) generals.push(sq);
    }

    const placeRow = (
      list: Squad[],
      z: number,
      xSpan: number,
      facing: number,
      formation?: FormationType
    ) => {
      const n = list.length;
      if (n === 0) return;
      for (let i = 0; i < n; i++) {
        const sq = list[i];
        const x = n === 1 ? 0 : (i / (n - 1) - 0.5) * xSpan;
        sq.targetX = x;
        sq.targetZ = z;
        sq.facing = facing;
        if (formation && sq.unitType !== UNIT_GENERAL) {
          if (!setSquadFormation(sq, formation, this.store, true)) {
            setSquadFormation(sq, 'normal', this.store, true);
          }
        }
        this.snapSquadImmediate(sq);
      }
    };

    const placeWings = (
      list: Squad[],
      wingX: number,
      baseZ: number,
      rowGapZ: number,
      leftFacing: number,
      rightFacing: number,
      formation: FormationType
    ) => {
      const half = Math.ceil(list.length / 2);
      for (let i = 0; i < list.length; i++) {
        const sq = list[i];
        const isLeft = i < half;
        const idxInWing = isLeft ? i : i - half;
        sq.targetX = isLeft ? -wingX : wingX;
        sq.targetZ = baseZ + idxInWing * rowGapZ;
        sq.facing = isLeft ? leftFacing : rightFacing;
        if (!setSquadFormation(sq, formation, this.store, true)) {
          setSquadFormation(sq, 'normal', this.store, true);
        }
        this.snapSquadImmediate(sq);
      }
    };

    if (preset === 'balanced') {
      placeRow(shields, 26, 56, Math.PI, 'normal');
      placeRow(spears, 36, 56, Math.PI, 'normal');
      placeRow(archers, 46, 34, Math.PI, 'normal');
      placeWings(cavalry, 56, 30, 12, Math.PI, Math.PI, 'normal');
      placeRow(generals, 41, 44, Math.PI);
    } else if (preset === 'flank') {
      placeRow(shields, 29, 42, Math.PI, 'normal');
      placeRow(spears, 38, 42, Math.PI, 'spear_brace');
      placeRow(archers, 47, 34, Math.PI, 'normal');
      placeWings(cavalry, 64, 20, 10, Math.PI - 0.28, Math.PI + 0.28, 'wedge');
      placeRow(generals, 40, 32, Math.PI);
    } else if (preset === 'turtle') {
      placeRow(shields, 32, 36, Math.PI, 'shield_wall');
      placeRow(spears, 40, 52, Math.PI, 'spear_brace');
      placeRow(archers, 46, 24, Math.PI, 'loose');
      placeWings(cavalry, 40, 48, 10, Math.PI, Math.PI, 'normal');
      placeRow(generals, 42, 18, Math.PI);
    } else {
      // 'wedge_rush'
      placeRow(cavalry, 19, 48, Math.PI, 'wedge');
      placeRow(shields, 28, 54, Math.PI, 'normal');
      placeRow(spears, 37, 54, Math.PI, 'normal');
      placeRow(archers, 47, 38, Math.PI, 'loose');
      placeRow(generals, 25, 36, Math.PI);
    }

    this.emitEvent('paper_fold', 0, 32);
    return true;
  }
}
