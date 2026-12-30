import { GENERAL_CONFIGS, type GeneralConfig, type GeneralId } from '../data/generals';
import {
  FACTION_CAO,
  SOLDIER_DEAD,
  UNIT_CAVALRY,
  UNIT_GENERAL,
  UNIT_SHIELD,
  UNIT_SPEAR,
  type Faction,
} from '../data/units';
import type { SoldierStore } from './SoldierStore';
import type { Squad } from './SquadSystem';

export type BattleEventType =
  | 'paper_fold'
  | 'war_drum'
  | 'arrow_volley'
  | 'shield_block'
  | 'duel_start'
  | 'duel_clash'
  | 'rout'
  | 'skill_cast'
  | 'fire_ignite';

export interface BattleEvent {
  type: BattleEventType;
  x: number;
  z: number;
}

export type EventEmitter = (type: BattleEventType, x: number, z: number) => void;

export interface FireZone {
  active: boolean;
  faction: Faction;
  casterSquadId: number;
  x: number;
  z: number;
  radius: number;
  remaining: number;
  tickAccum: number;
}

export interface ActiveDuel {
  active: boolean;
  blueGenIdx: number;
  redGenIdx: number;
  pendingBlueIdx: number;
  pendingRedIdx: number;
  centerX: number;
  centerZ: number;
  strikeTimer: number;
  slashFlashTimer: number;
}

export interface GeneralRuntime {
  squadId: number;
  soldierIdx: number;
  config: GeneralConfig;
  cooldown: number;
  duelBonusTimer: number;
  defeated: boolean;
}

export interface DuelRingInfo {
  active: boolean;
  x: number;
  z: number;
  blueSoldier: number;
  redSoldier: number;
}

export interface GeneralCutInInfo {
  seq: number;
  generalId: GeneralId;
  generalName: string;
  title: string;
  subtitle: string;
  faction: Faction;
  isDuel: boolean;
}

export const MAX_FIRE_ZONES = 8;
const GENERAL_AURA_RADIUS = 22;
const DUEL_TRIGGER_DIST = 10;
const DUEL_REQUEST_MAX_DIST = 40;
const DUEL_STRIKE_INTERVAL = 1.2;

export class GeneralSystem {
  readonly generals: GeneralRuntime[] = [];
  readonly fireZones: FireZone[] = [];
  readonly duel: ActiveDuel = {
    active: false,
    blueGenIdx: -1,
    redGenIdx: -1,
    pendingBlueIdx: -1,
    pendingRedIdx: -1,
    centerX: 0,
    centerZ: 0,
    strikeTimer: 0,
    slashFlashTimer: 0,
  };
  readonly duelRing: DuelRingInfo = {
    active: false,
    x: 0,
    z: 0,
    blueSoldier: -1,
    redSoldier: -1,
  };
  readonly lastCutIn: GeneralCutInInfo = {
    seq: 0,
    generalId: 'caocao',
    generalName: '',
    title: '',
    subtitle: '',
    faction: 0,
    isDuel: false,
  };

  private readonly squadToGenIdx = new Map<number, number>();

  constructor() {
    for (let i = 0; i < MAX_FIRE_ZONES; i++) {
      this.fireZones.push({
        active: false,
        faction: 0,
        casterSquadId: 0,
        x: 0,
        z: 0,
        radius: 10,
        remaining: 0,
        tickAccum: 0,
      });
    }
  }

  reset(): void {
    this.generals.length = 0;
    this.squadToGenIdx.clear();
    for (let i = 0; i < this.fireZones.length; i++) {
      this.fireZones[i].active = false;
      this.fireZones[i].remaining = 0;
      this.fireZones[i].tickAccum = 0;
    }
    this.duel.active = false;
    this.duel.blueGenIdx = -1;
    this.duel.redGenIdx = -1;
    this.duel.pendingBlueIdx = -1;
    this.duel.pendingRedIdx = -1;
    this.duel.strikeTimer = 0;
    this.duel.slashFlashTimer = 0;
    this.duelRing.active = false;
    this.lastCutIn.seq = 0;
    this.lastCutIn.title = '';
  }

  bindGenerals(squads: Squad[]): void {
    this.reset();
    for (let i = 0; i < squads.length; i++) {
      const sq = squads[i];
      if (sq.unitType !== UNIT_GENERAL || !sq.generalId) continue;
      const cfg = GENERAL_CONFIGS[sq.generalId as GeneralId];
      if (!cfg) continue;
      const idx = this.generals.length;
      this.generals.push({
        squadId: sq.id,
        soldierIdx: sq.startIdx,
        config: cfg,
        cooldown: 0,
        duelBonusTimer: 0,
        defeated: false,
      });
      this.squadToGenIdx.set(sq.id, idx);
    }
  }

  getRuntimeBySquad(squadId: number): GeneralRuntime | undefined {
    const idx = this.squadToGenIdx.get(squadId);
    return idx !== undefined ? this.generals[idx] : undefined;
  }

  canStartDuel(blueSquadId: number, squads: Squad[]): boolean {
    if (this.duel.active) return false;
    const blueIdx = this.squadToGenIdx.get(blueSquadId);
    if (blueIdx === undefined) return false;
    const blue = this.generals[blueIdx];
    if (blue.defeated) return false;
    const bSq = squads[blue.squadId];
    if (!bSq || bSq.aliveCount === 0 || bSq.isRouting) return false;

    for (let i = 0; i < this.generals.length; i++) {
      const g = this.generals[i];
      if (g.config.faction === FACTION_CAO || g.defeated) continue;
      const rSq = squads[g.squadId];
      if (!rSq || rSq.aliveCount === 0 || rSq.isRouting) continue;
      if (Math.hypot(rSq.centerX - bSq.centerX, rSq.centerZ - bSq.centerZ) <= DUEL_REQUEST_MAX_DIST) {
        return true;
      }
    }
    return false;
  }

  requestDuel(
    blueSquadId: number,
    squads: Squad[],
    store: SoldierStore,
    emit: EventEmitter
  ): boolean {
    if (this.duel.active) return false;
    const blueIdx = this.squadToGenIdx.get(blueSquadId);
    if (blueIdx === undefined) return false;
    const blue = this.generals[blueIdx];
    if (blue.defeated) return false;
    const bSq = squads[blue.squadId];
    if (!bSq || bSq.aliveCount === 0 || bSq.isRouting) return false;

    let bestRedIdx = -1;
    let bestDist = DUEL_REQUEST_MAX_DIST;
    for (let i = 0; i < this.generals.length; i++) {
      const g = this.generals[i];
      if (g.config.faction === FACTION_CAO || g.defeated) continue;
      const rSq = squads[g.squadId];
      if (!rSq || rSq.aliveCount === 0 || rSq.isRouting) continue;
      const d = Math.hypot(rSq.centerX - bSq.centerX, rSq.centerZ - bSq.centerZ);
      if (d <= bestDist) {
        bestDist = d;
        bestRedIdx = i;
      }
    }
    if (bestRedIdx === -1) return false;

    if (bestDist <= DUEL_TRIGGER_DIST) {
      this.activateDuel(blueIdx, bestRedIdx, squads, store, emit);
    } else {
      this.duel.pendingBlueIdx = blueIdx;
      this.duel.pendingRedIdx = bestRedIdx;
      const rSq = squads[this.generals[bestRedIdx].squadId];
      const mx = (bSq.centerX + rSq.centerX) * 0.5;
      const mz = (bSq.centerZ + rSq.centerZ) * 0.5;
      bSq.targetX = mx;
      bSq.targetZ = mz;
      bSq.targetSquadId = rSq.id;
      store.slotX[blue.soldierIdx] = mx;
      store.slotZ[blue.soldierIdx] = mz;
      rSq.targetX = mx;
      rSq.targetZ = mz;
      rSq.targetSquadId = bSq.id;
      store.slotX[this.generals[bestRedIdx].soldierIdx] = mx;
      store.slotZ[this.generals[bestRedIdx].soldierIdx] = mz;
    }
    return true;
  }

  private activateDuel(
    blueIdx: number,
    redIdx: number,
    squads: Squad[],
    store: SoldierStore,
    emit: EventEmitter
  ): void {
    const bGen = this.generals[blueIdx];
    const rGen = this.generals[redIdx];
    const bSq = squads[bGen.squadId];
    const rSq = squads[rGen.squadId];
    const cx = (bSq.centerX + rSq.centerX) * 0.5;
    const cz = (bSq.centerZ + rSq.centerZ) * 0.5;

    this.duel.active = true;
    this.duel.blueGenIdx = blueIdx;
    this.duel.redGenIdx = redIdx;
    this.duel.pendingBlueIdx = -1;
    this.duel.pendingRedIdx = -1;
    this.duel.centerX = cx;
    this.duel.centerZ = cz;
    this.duel.strikeTimer = 0.6;
    this.duel.slashFlashTimer = 0;

    this.duelRing.active = true;
    this.duelRing.x = cx;
    this.duelRing.z = cz;
    this.duelRing.blueSoldier = bGen.soldierIdx;
    this.duelRing.redSoldier = rGen.soldierIdx;

    store.vx[bGen.soldierIdx] = 0;
    store.vz[bGen.soldierIdx] = 0;
    store.vx[rGen.soldierIdx] = 0;
    store.vz[rGen.soldierIdx] = 0;

    this.lastCutIn.seq += 1;
    this.lastCutIn.generalId = bGen.config.id;
    this.lastCutIn.generalName = bGen.config.name;
    this.lastCutIn.title = '演义单挑';
    this.lastCutIn.subtitle = `${bGen.config.name} 战 ${rGen.config.name}`;
    this.lastCutIn.faction = 0;
    this.lastCutIn.isDuel = true;

    emit('duel_start', cx, cz);
  }

  castSkill(
    squadId: number,
    squads: Squad[],
    store: SoldierStore,
    emit: EventEmitter
  ): boolean {
    const idx = this.squadToGenIdx.get(squadId);
    if (idx === undefined) return false;
    const gen = this.generals[idx];
    if (gen.defeated || gen.cooldown > 0) return false;
    const sq = squads[squadId];
    if (!sq || sq.aliveCount === 0 || sq.isRouting) return false;

    const cfg = gen.config;
    const gx = store.x[gen.soldierIdx];
    const gz = store.z[gen.soldierIdx];
    const myFaction = cfg.faction;

    switch (cfg.id) {
      case 'caocao':
      case 'zhouyu':
      case 'liubei': {
        // 魏武号令: +25 morale & clear routing for allies within 30m
        for (let i = 0; i < squads.length; i++) {
          const ally = squads[i];
          if (ally.faction !== myFaction || ally.aliveCount === 0) continue;
          if (Math.hypot(ally.centerX - gx, ally.centerZ - gz) <= cfg.radius) {
            ally.isRouting = false;
            ally.morale = Math.min(ally.moraleCap, ally.morale + 25);
          }
        }
        break;
      }
      case 'zhangliao':
      case 'zhaoyun': {
        // 威震逍遥: self & cavalry within 20m: +30% speed, x1.8 charge for 10s
        for (let i = 0; i < squads.length; i++) {
          const ally = squads[i];
          if (ally.faction !== myFaction || ally.aliveCount === 0) continue;
          const isCavOrSelf = ally.unitType === UNIT_CAVALRY || ally.id === sq.id;
          if (isCavOrSelf && Math.hypot(ally.centerX - gx, ally.centerZ - gz) <= cfg.radius) {
            ally.buffSpeedMult = Math.max(ally.buffSpeedMult, 1.3);
            ally.buffChargeMult = Math.max(ally.buffChargeMult, 1.8);
            ally.buffTimer = Math.max(ally.buffTimer, cfg.duration);
          }
        }
        break;
      }
      case 'guojia':
      case 'zhugeliang':
      case 'luxun': {
        // 十胜火计: spawn 10m fire zone targeting nearest enemy within 45m
        let tx = gx;
        let tz = gz + (myFaction === 0 ? -24 : 24);
        let bestDist = cfg.range;
        for (let i = 0; i < squads.length; i++) {
          const foe = squads[i];
          if (foe.faction === myFaction || foe.aliveCount === 0) continue;
          const d = Math.hypot(foe.centerX - gx, foe.centerZ - gz);
          if (d <= bestDist) {
            bestDist = d;
            tx = foe.centerX;
            tz = foe.centerZ;
          }
        }
        this.spawnFireZone(myFaction, sq.id, tx, tz, cfg.radius, cfg.duration);
        emit('fire_ignite', tx, tz);
        break;
      }
      case 'xuchu':
      case 'huanggai':
      case 'zhangfei': {
        // 虎痴狂袭: 60 AoE damage & forced knockback within 10m
        this.applyAoEKnockbackDamage(gx, gz, cfg.radius, 60, myFaction, sq, squads, store);
        break;
      }
      case 'yuanshao':
      case 'caimao': {
        // 四世三公: allies within 35m gain +20% melee attack for 12s
        for (let i = 0; i < squads.length; i++) {
          const ally = squads[i];
          if (ally.faction !== myFaction || ally.aliveCount === 0) continue;
          if (Math.hypot(ally.centerX - gx, ally.centerZ - gz) <= cfg.radius) {
            ally.buffAtkMult = Math.max(ally.buffAtkMult, 1.2);
            ally.buffTimer = Math.max(ally.buffTimer, cfg.duration);
          }
        }
        break;
      }
      case 'yanliang':
      case 'xiahoudun': {
        // 勇冠三军: +30% duel damage for 12s + knockback nearby enemies
        gen.duelBonusTimer = cfg.duration;
        this.applyAoEKnockbackDamage(gx, gz, cfg.radius, 25, myFaction, sq, squads, store);
        break;
      }
      case 'wenchou':
      case 'xuhuang': {
        // 突骑破阵: self & nearby cavalry +50% charge bonus for 10s
        for (let i = 0; i < squads.length; i++) {
          const ally = squads[i];
          if (ally.faction !== myFaction || ally.aliveCount === 0) continue;
          const isCavOrSelf = ally.unitType === UNIT_CAVALRY || ally.id === sq.id;
          if (isCavOrSelf && Math.hypot(ally.centerX - gx, ally.centerZ - gz) <= cfg.radius) {
            ally.buffChargeMult = Math.max(ally.buffChargeMult, 1.5);
            ally.buffTimer = Math.max(ally.buffTimer, cfg.duration);
          }
        }
        break;
      }
      case 'zhanghe':
      case 'caoren':
      case 'lvmeng': {
        // 巧变固守: friendly infantry within 25m gain +40% armor for 12s
        for (let i = 0; i < squads.length; i++) {
          const ally = squads[i];
          if (ally.faction !== myFaction || ally.aliveCount === 0) continue;
          const isInf = ally.unitType === UNIT_SHIELD || ally.unitType === UNIT_SPEAR;
          if (isInf && Math.hypot(ally.centerX - gx, ally.centerZ - gz) <= cfg.radius) {
            ally.buffArmorMult = Math.max(ally.buffArmorMult, 1.4);
            ally.buffTimer = Math.max(ally.buffTimer, cfg.duration);
          }
        }
        break;
      }
    }

    gen.cooldown = cfg.cooldown;
    this.lastCutIn.seq += 1;
    this.lastCutIn.generalId = cfg.id;
    this.lastCutIn.generalName = cfg.name;
    this.lastCutIn.title = cfg.skillName;
    this.lastCutIn.subtitle = cfg.skillDesc;
    this.lastCutIn.faction = cfg.faction;
    this.lastCutIn.isDuel = false;
    emit('skill_cast', gx, gz);
    return true;
  }

  private spawnFireZone(
    faction: Faction,
    casterSquadId: number,
    x: number,
    z: number,
    radius: number,
    duration: number
  ): void {
    let slot = this.fireZones[0];
    for (let i = 0; i < this.fireZones.length; i++) {
      if (!this.fireZones[i].active) {
        slot = this.fireZones[i];
        break;
      }
    }
    slot.active = true;
    slot.faction = faction;
    slot.casterSquadId = casterSquadId;
    slot.x = x;
    slot.z = z;
    slot.radius = radius;
    slot.remaining = duration;
    slot.tickAccum = 0.0;
  }

  private applyAoEKnockbackDamage(
    cx: number,
    cz: number,
    radius: number,
    dmg: number,
    myFaction: Faction,
    casterSq: Squad,
    squads: Squad[],
    store: SoldierStore
  ): void {
    const rSq = radius * radius;
    for (let i = 0; i < store.activeCount; i++) {
      if (store.faction[i] === myFaction || store.state[i] === SOLDIER_DEAD) continue;
      const dx = store.x[i] - cx;
      const dz = store.z[i] - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq > rSq) continue;

      const d = Math.sqrt(dSq) || 1;
      store.knockbackVx[i] = (dx / d) * 4.8;
      store.knockbackVz[i] = (dz / d) * 4.8;
      store.knockbackVy[i] = 3.8;

      store.hp[i] -= dmg;
      if (store.hp[i] <= 0) {
        store.hp[i] = 0;
        store.state[i] = SOLDIER_DEAD;
        store.vx[i] = 0;
        store.vz[i] = 0;
        casterSq.kills++;
        const defSq = squads[store.squadId[i]];
        if (defSq) defSq.lossBuckets[defSq.lossBucketIdx]++;
      }
    }
  }

  update(dt: number, squads: Squad[], store: SoldierStore, emit: EventEmitter): void {
    // 1. Cooldowns & non-duel general deaths
    for (let i = 0; i < this.generals.length; i++) {
      const g = this.generals[i];
      if (g.cooldown > 0) g.cooldown = Math.max(0, g.cooldown - dt);
      if (g.duelBonusTimer > 0) g.duelBonusTimer = Math.max(0, g.duelBonusTimer - dt);

      if (!g.defeated && store.state[g.soldierIdx] === SOLDIER_DEAD) {
        g.defeated = true;
        this.applyFactionMoraleShock(g.config.faction, -25, squads);
        emit('rout', store.x[g.soldierIdx], store.z[g.soldierIdx]);
      }
    }

    // 2. Squad buff timers & 22m general morale aura
    for (let i = 0; i < squads.length; i++) {
      const sq = squads[i];
      if (sq.buffTimer > 0) {
        sq.buffTimer -= dt;
        if (sq.buffTimer <= 0) {
          sq.buffTimer = 0;
          sq.buffAtkMult = 1.0;
          sq.buffArmorMult = 1.0;
          sq.buffSpeedMult = 1.0;
          sq.buffChargeMult = 1.0;
        }
      }

      let aura = false;
      if (sq.aliveCount > 0) {
        for (let gIdx = 0; gIdx < this.generals.length; gIdx++) {
          const g = this.generals[gIdx];
          if (g.defeated || g.config.faction !== sq.faction) continue;
          const dist = Math.hypot(
            store.x[g.soldierIdx] - sq.centerX,
            store.z[g.soldierIdx] - sq.centerZ
          );
          if (dist <= GENERAL_AURA_RADIUS) {
            aura = true;
            break;
          }
        }
      }
      sq.hasGeneralAura = aura;
    }

    // 3. Fire zones (15 armor-ignoring dmg/sec + -20 morale on first hit)
    for (let i = 0; i < this.fireZones.length; i++) {
      const fz = this.fireZones[i];
      if (!fz.active) continue;
      fz.remaining -= dt;
      fz.tickAccum += dt;
      if (fz.tickAccum >= 1.0) {
        fz.tickAccum -= 1.0;
        const rSq = fz.radius * fz.radius;
        const casterSq = squads[fz.casterSquadId];
        for (let s = 0; s < store.activeCount; s++) {
          if (store.faction[s] === fz.faction || store.state[s] === SOLDIER_DEAD) continue;
          const dx = store.x[s] - fz.x;
          const dz = store.z[s] - fz.z;
          if (dx * dx + dz * dz <= rSq) {
            store.hp[s] -= 15;
            if (store.hp[s] <= 0) {
              store.hp[s] = 0;
              store.state[s] = SOLDIER_DEAD;
              store.vx[s] = 0;
              store.vz[s] = 0;
              if (casterSq) casterSq.kills++;
              const defSq = squads[store.squadId[s]];
              if (defSq) defSq.lossBuckets[defSq.lossBucketIdx]++;
            }
          }
        }
        for (let q = 0; q < squads.length; q++) {
          const foeSq = squads[q];
          if (foeSq.faction === fz.faction || foeSq.aliveCount === 0) continue;
          if (Math.hypot(foeSq.centerX - fz.x, foeSq.centerZ - fz.z) <= fz.radius + 3) {
            foeSq.morale = Math.max(0, foeSq.morale - 2.5);
          }
        }
      }
      if (fz.remaining <= 0) {
        fz.active = false;
      }
    }

    // 4. Duel pending approach & active duel clash loop
    if (this.duel.slashFlashTimer > 0) {
      this.duel.slashFlashTimer = Math.max(0, this.duel.slashFlashTimer - dt);
    }

    if (!this.duel.active && this.duel.pendingBlueIdx >= 0 && this.duel.pendingRedIdx >= 0) {
      const bGen = this.generals[this.duel.pendingBlueIdx];
      const rGen = this.generals[this.duel.pendingRedIdx];
      if (bGen.defeated || rGen.defeated) {
        this.duel.pendingBlueIdx = -1;
        this.duel.pendingRedIdx = -1;
      } else {
        const d = Math.hypot(
          store.x[bGen.soldierIdx] - store.x[rGen.soldierIdx],
          store.z[bGen.soldierIdx] - store.z[rGen.soldierIdx]
        );
        if (d <= DUEL_TRIGGER_DIST) {
          this.activateDuel(this.duel.pendingBlueIdx, this.duel.pendingRedIdx, squads, store, emit);
        }
      }
    }

    if (this.duel.active) {
      const bGen = this.generals[this.duel.blueGenIdx];
      const rGen = this.generals[this.duel.redGenIdx];
      const bi = bGen.soldierIdx;
      const ri = rGen.soldierIdx;

      // Pin both generals face-to-face inside the duel ring
      const cx = this.duel.centerX;
      const cz = this.duel.centerZ;
      store.x[bi] = cx;
      store.z[bi] = cz + 1.35;
      store.slotX[bi] = cx;
      store.slotZ[bi] = cz + 1.35;
      store.facing[bi] = Math.PI;

      store.x[ri] = cx;
      store.z[ri] = cz - 1.35;
      store.slotX[ri] = cx;
      store.slotZ[ri] = cz - 1.35;
      store.facing[ri] = 0;

      this.duel.strikeTimer -= dt;
      if (this.duel.strikeTimer <= 0) {
        this.duel.strikeTimer = DUEL_STRIKE_INTERVAL;
        this.duel.slashFlashTimer = 0.28;
        store.attackAnim[bi] = 1.0;
        store.attackAnim[ri] = 1.0;

        const bBonus = bGen.duelBonusTimer > 0 ? 1.3 : 1.0;
        const rBonus = rGen.duelBonusTimer > 0 ? 1.3 : 1.0;
        const bDmg =
          Math.max(8, bGen.config.atk * bBonus * (1 - rGen.config.armor / (rGen.config.armor + 100)));
        const rDmg =
          Math.max(8, rGen.config.atk * rBonus * (1 - bGen.config.armor / (bGen.config.armor + 100)));

        store.hp[ri] -= bDmg;
        store.hp[bi] -= rDmg;
        emit('duel_clash', cx, cz);

        const bLost = store.hp[bi] <= bGen.config.hp * 0.15;
        const rLost = store.hp[ri] <= rGen.config.hp * 0.15;
        if (bLost || rLost) {
          const loser = rLost ? rGen : bGen;
          const winner = rLost ? bGen : rGen;
          loser.defeated = true;
          store.hp[loser.soldierIdx] = 0;
          store.state[loser.soldierIdx] = SOLDIER_DEAD;
          squads[winner.squadId].kills++;
          this.applyFactionMoraleShock(loser.config.faction, -25, squads);

          for (let q = 0; q < squads.length; q++) {
            const ally = squads[q];
            if (ally.faction !== winner.config.faction || ally.aliveCount === 0) continue;
            if (Math.hypot(ally.centerX - cx, ally.centerZ - cz) <= 30) {
              ally.morale = Math.min(ally.moraleCap, ally.morale + 15);
            }
          }

          this.duel.active = false;
          this.duelRing.active = false;
          this.duel.blueGenIdx = -1;
          this.duel.redGenIdx = -1;
          emit('rout', cx, cz);
        }
      }
    }
  }

  private applyFactionMoraleShock(faction: Faction, delta: number, squads: Squad[]): void {
    for (let i = 0; i < squads.length; i++) {
      const sq = squads[i];
      if (sq.faction === faction && sq.aliveCount > 0) {
        sq.morale = Math.max(0, Math.min(sq.moraleCap, sq.morale + delta));
      }
    }
  }
}
