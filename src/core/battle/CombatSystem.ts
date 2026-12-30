import { FORMATION_CONFIGS } from '../data/formations';
import { GENERAL_CONFIGS, type GeneralId } from '../data/generals';
import {
  SOLDIER_CHARGE,
  SOLDIER_DEAD,
  SOLDIER_ENGAGE,
  SOLDIER_IDLE,
  SOLDIER_MARCH,
  UNIT_ARCHER,
  UNIT_CAVALRY,
  UNIT_GENERAL,
  UNIT_SPEAR,
  getUnitConfig,
  type UnitType,
} from '../data/units';
import { isInForest, isInShallowWater, type BattleTerrainLayout } from './BattleTerrain';
import type { EventEmitter } from './GeneralSystem';
import type { SoldierStore } from './SoldierStore';
import type { SpatialGrid } from './SpatialGrid';
import type { Squad } from './SquadSystem';

export const MAX_ARROWS = 2048;
const ARROW_SPEED = 28.0;
const ARROW_STICK_DURATION = 10.0;
const MAX_SQUADS_BUFFER = 64;

export class ArrowPool {
  readonly active = new Uint8Array(MAX_ARROWS); // 0=free, 1=flying, 2=stuck
  readonly faction = new Uint8Array(MAX_ARROWS);
  readonly shooterSquadId = new Uint16Array(MAX_ARROWS);

  readonly x = new Float32Array(MAX_ARROWS);
  readonly y = new Float32Array(MAX_ARROWS);
  readonly z = new Float32Array(MAX_ARROWS);
  readonly vx = new Float32Array(MAX_ARROWS);
  readonly vy = new Float32Array(MAX_ARROWS);
  readonly vz = new Float32Array(MAX_ARROWS);

  readonly startX = new Float32Array(MAX_ARROWS);
  readonly startY = new Float32Array(MAX_ARROWS);
  readonly startZ = new Float32Array(MAX_ARROWS);
  readonly endX = new Float32Array(MAX_ARROWS);
  readonly endY = new Float32Array(MAX_ARROWS);
  readonly endZ = new Float32Array(MAX_ARROWS);
  readonly elapsed = new Float32Array(MAX_ARROWS);
  readonly duration = new Float32Array(MAX_ARROWS);
  readonly arcHeight = new Float32Array(MAX_ARROWS);
  readonly stickTimer = new Float32Array(MAX_ARROWS);
  readonly damage = new Float32Array(MAX_ARROWS);

  private cursor = 0;

  spawn(
    sx: number,
    sy: number,
    sz: number,
    ex: number,
    ey: number,
    ez: number,
    damage: number,
    faction: number,
    shooterSquadId: number
  ): void {
    // Prefer a free slot, fall back to overwriting oldest cursor slot.
    let idx = -1;
    for (let tries = 0; tries < 32; tries++) {
      const c = this.cursor;
      this.cursor = (c + 1) & (MAX_ARROWS - 1);
      if (this.active[c] === 0) {
        idx = c;
        break;
      }
    }
    if (idx === -1) {
      idx = this.cursor;
      this.cursor = (idx + 1) & (MAX_ARROWS - 1);
    }

    const dist = Math.max(2, Math.hypot(ex - sx, ez - sz));
    const dur = dist / ARROW_SPEED;
    const arc = 0.15 * dist;

    this.active[idx] = 1;
    this.faction[idx] = faction;
    this.shooterSquadId[idx] = shooterSquadId;
    this.startX[idx] = sx;
    this.startY[idx] = sy;
    this.startZ[idx] = sz;
    this.endX[idx] = ex;
    this.endY[idx] = ey;
    this.endZ[idx] = ez;
    this.x[idx] = sx;
    this.y[idx] = sy;
    this.z[idx] = sz;
    this.vx[idx] = (ex - sx) / dur;
    this.vy[idx] = (ey - sy + 4 * arc) / dur;
    this.vz[idx] = (ez - sz) / dur;
    this.elapsed[idx] = 0;
    this.duration[idx] = dur;
    this.arcHeight[idx] = arc;
    this.stickTimer[idx] = 0;
    this.damage[idx] = damage;
  }

  reset(): void {
    this.active.fill(0);
    this.cursor = 0;
  }
}

export class CombatSystem {
  readonly arrows = new ArrowPool();

  private moraleTimer = 0;
  private rngState = 20001017;

  // Reusable per-tick flank accumulators (zero allocations)
  private readonly flankHits = new Uint16Array(MAX_SQUADS_BUFFER);
  private readonly rearHits = new Uint16Array(MAX_SQUADS_BUFFER);

  private nextRand(): number {
    let x = this.rngState;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.rngState = x >>> 0;
    return (this.rngState & 0x00ffffff) / 0x01000000;
  }

  reset(): void {
    this.arrows.reset();
    this.moraleTimer = 0;
    this.rngState = 20001017;
    this.flankHits.fill(0);
    this.rearHits.fill(0);
  }

  update(
    dt: number,
    squads: Squad[],
    store: SoldierStore,
    grid: SpatialGrid,
    getTerrainHeight: (x: number, z: number) => number,
    emit?: EventEmitter,
    duelRing?: { active: boolean; blueSoldier: number; redSoldier: number },
    terrain?: BattleTerrainLayout
  ): void {
    const squadCount = squads.length;
    for (let s = 0; s < squadCount; s++) {
      squads[s].engagedCount = 0;
      this.flankHits[s] = 0;
      this.rearHits[s] = 0;
    }

    this.updateMeleeAndCharge(dt, squads, store, grid, getTerrainHeight, emit, duelRing, terrain);
    this.updateRangedFiring(squads, store, getTerrainHeight, emit);
    this.updateArrows(dt, squads, store, grid, getTerrainHeight, emit, duelRing, terrain);

    this.moraleTimer += dt;
    if (this.moraleTimer >= 1.0) {
      this.moraleTimer -= 1.0;
      this.updateMoraleAndRouting(squads, emit);
    }
  }

  private updateMeleeAndCharge(
    dt: number,
    squads: Squad[],
    store: SoldierStore,
    grid: SpatialGrid,
    getTerrainHeight: (x: number, z: number) => number,
    emit?: EventEmitter,
    duelRing?: { active: boolean; blueSoldier: number; redSoldier: number },
    terrain?: BattleTerrainLayout
  ): void {
    const active = store.activeCount;
    const xArr = store.x;
    const zArr = store.z;
    const vxArr = store.vx;
    const vzArr = store.vz;
    const facingArr = store.facing;
    const hpArr = store.hp;
    const cdArr = store.attackCooldown;
    const stateArr = store.state;
    const factionArr = store.faction;
    const unitArr = store.unitType;
    const squadIdArr = store.squadId;
    const radiusArr = store.radius;
    const maxSpeedArr = store.maxSpeed;
    const foldArr = store.foldAngle;
    const targetArr = store.targetSoldier;
    const chargeTimerArr = store.chargeTimer;
    const chargeBonusArr = store.chargeBonus;
    const kbVxArr = store.knockbackVx;
    const kbVzArr = store.knockbackVz;
    const kbVyArr = store.knockbackVy;
    const atkAnimArr = store.attackAnim;

    const head = grid.cellHead;
    const next = grid.next;
    const cols = grid.cols;
    const minX = grid.minX;
    const minZ = grid.minZ;
    const invCell = grid.invCellSize;

    for (let i = 0; i < active; i++) {
      if (stateArr[i] === SOLDIER_DEAD) {
        if (foldArr[i] < 1) {
          foldArr[i] = Math.min(1, foldArr[i] + dt * 2.4);
        }
        continue;
      }

      if (cdArr[i] > 0) cdArr[i] -= dt;
      if (chargeTimerArr[i] > 0) {
        chargeTimerArr[i] -= dt;
        if (chargeTimerArr[i] <= 0) {
          chargeTimerArr[i] = 0;
          chargeBonusArr[i] = 0;
        }
      }

      const atkSquad = squads[squadIdArr[i]];
      if (atkSquad.isRouting) {
        targetArr[i] = -1;
        continue;
      }
      if (duelRing && duelRing.active && (i === duelRing.blueSoldier || i === duelRing.redSoldier)) {
        continue;
      }

      const px = xArr[i];
      const pz = zArr[i];
      const ri = radiusArr[i];
      const myFaction = factionArr[i];
      const myType = unitArr[i] as UnitType;
      const atkCfg = getUnitConfig(myType);
      const atkForm = FORMATION_CONFIGS[atkSquad.formation];
      const atkSpeed = Math.hypot(vxArr[i], vzArr[i]);
      const effMaxSpeed = maxSpeedArr[i] * atkForm.speedMult;

      let cx = ((px - minX) * invCell) | 0;
      let cz = ((pz - minZ) * invCell) | 0;
      if (cx < 0) cx = 0;
      else if (cx >= cols) cx = cols - 1;
      if (cz < 0) cz = 0;
      else if (cz >= cols) cz = cols - 1;

      const scanRadius = myType === UNIT_CAVALRY ? 3 : 2;
      const x0 = cx - scanRadius >= 0 ? cx - scanRadius : 0;
      const x1 = cx + scanRadius < cols ? cx + scanRadius : cols - 1;
      const z0 = cz - scanRadius >= 0 ? cz - scanRadius : 0;
      const z1 = cz + scanRadius < cols ? cz + scanRadius : cols - 1;

      let nearestEnemy = -1;
      let nearestDistSq = Infinity;

      for (let gz = z0; gz <= z1; gz++) {
        const rowOffset = gz * cols;
        for (let gx = x0; gx <= x1; gx++) {
          let j = head[rowOffset + gx];
          while (j !== -1) {
            if (factionArr[j] !== myFaction && stateArr[j] !== SOLDIER_DEAD) {
              if (duelRing && duelRing.active && (j === duelRing.blueSoldier || j === duelRing.redSoldier)) {
                j = next[j];
                continue;
              }
              const dx = xArr[j] - px;
              const dz = zArr[j] - pz;
              const dSq = dx * dx + dz * dz;
              if (dSq < nearestDistSq) {
                nearestDistSq = dSq;
                nearestEnemy = j;
              }
            }
            j = next[j];
          }
        }
      }

      // Trigger cavalry charge state when closing fast inside 18m.
      let isCharging = false;
      if (myType === UNIT_CAVALRY && nearestEnemy !== -1 && nearestDistSq < 324) {
        if (effMaxSpeed > 0.1 && atkSpeed > effMaxSpeed * 0.7) {
          isCharging = true;
          stateArr[i] = SOLDIER_CHARGE;
        }
      }

      if (nearestEnemy === -1) {
        targetArr[i] = -1;
        if (!isCharging && (stateArr[i] === SOLDIER_ENGAGE || stateArr[i] === SOLDIER_CHARGE)) {
          stateArr[i] = atkSpeed > 0.25 ? SOLDIER_MARCH : SOLDIER_IDLE;
        }
        continue;
      }

      const rj = radiusArr[nearestEnemy];
      const meleeReach = ri + rj + 1.15;
      const nearestDist = Math.sqrt(nearestDistSq);

      if (nearestDist <= meleeReach) {
        targetArr[i] = nearestEnemy;
        stateArr[i] = SOLDIER_ENGAGE;
        atkSquad.engagedCount++;

        // Lock in cavalry charge momentum upon first collision.
        if (myType === UNIT_CAVALRY && (isCharging || chargeTimerArr[i] <= 0) && atkSpeed > atkCfg.speed * 0.55) {
          const ratio = Math.min(1.2, atkSpeed / atkCfg.speed);
          const waterChargePenalty = terrain && isInShallowWater(terrain, px, pz) ? 0.55 : 1.0;
          const effCharge = atkCfg.charge * ratio * ratio * atkForm.chargeMult * waterChargePenalty;
          if (effCharge > chargeBonusArr[i]) {
            chargeBonusArr[i] = effCharge;
            chargeTimerArr[i] = 4.0;
          }
        }

        if (cdArr[i] <= 0) {
          const defSquadId = squadIdArr[nearestEnemy];
          const defSquad = squads[defSquadId];
          const defType = unitArr[nearestEnemy] as UnitType;
          const defCfg = getUnitConfig(defType);
          const defForm = FORMATION_CONFIGS[defSquad.formation];

          // Flanking angle between defender facing and vector from defender to attacker
          const toAtkX = (px - xArr[nearestEnemy]) / (nearestDist || 1);
          const toAtkZ = (pz - zArr[nearestEnemy]) / (nearestDist || 1);
          const dfx = Math.sin(facingArr[nearestEnemy]);
          const dfz = Math.cos(facingArr[nearestEnemy]);
          const dot = dfx * toAtkX + dfz * toAtkZ;

          let flankZone: 0 | 1 | 2 = 0;
          let mDef = 1.0;
          if (dot > 0.5) {
            flankZone = 0;
            mDef = 1.0;
          } else if (dot >= -0.5) {
            flankZone = 1;
            mDef = 0.7;
            this.flankHits[defSquadId]++;
          } else {
            flankZone = 2;
            mDef = 0.4;
            this.rearHits[defSquadId]++;
          }

          const atkGenCfg =
            myType === UNIT_GENERAL && atkSquad.generalId
              ? GENERAL_CONFIGS[atkSquad.generalId as GeneralId]
              : undefined;
          const defGenCfg =
            defType === UNIT_GENERAL && defSquad.generalId
              ? GENERAL_CONFIGS[defSquad.generalId as GeneralId]
              : undefined;

          const baseAtk = atkGenCfg ? atkGenCfg.atk : atkCfg.atk;
          const baseArmor = defGenCfg ? defGenCfg.armor : defCfg.armor;
          const armorEff = baseArmor * mDef * defForm.armorMult * defSquad.buffArmorMult;
          const dr = armorEff / (armorEff + 100);

          const hAtk = getTerrainHeight(px, pz);
          const hDef = getTerrainHeight(xArr[nearestEnemy], zArr[nearestEnemy]);
          const mHeight = hAtk - hDef > 1.0 ? 1.15 : 1.0;

          let mCounter = 1.0;
          if (myType === UNIT_SPEAR && defType === UNIT_CAVALRY) {
            mCounter = atkForm.immuneCavalryKnockback && atkSpeed < 0.35 ? 3.0 : 2.0;
          }

          const mFatigue = atkSquad.fatigue > 70 ? 0.85 : 1.0;
          const effectiveCharge = chargeBonusArr[i] * atkSquad.buffChargeMult;
          const rawDmg = (baseAtk * atkSquad.buffAtkMult + effectiveCharge) * (1 - dr) * mCounter * mHeight * mFatigue;
          const damage = rawDmg < 2 ? 2 : rawDmg;

          hpArr[nearestEnemy] -= damage;
          cdArr[i] = atkCfg.cd * (0.9 + this.nextRand() * 0.2);
          atkAnimArr[i] = 1.0;

          // Cavalry charge knockback + paper pop bounce
          if (myType === UNIT_CAVALRY && chargeBonusArr[i] > 25) {
            const immuneSpear = defType === UNIT_SPEAR && defForm.immuneCavalryKnockback;
            const immuneShield = defForm.immuneFrontKnockback && flankZone === 0;
            if (!immuneSpear && !immuneShield) {
              kbVxArr[nearestEnemy] = -toAtkX * 3.5;
              kbVzArr[nearestEnemy] = -toAtkZ * 3.5;
              kbVyArr[nearestEnemy] = 3.2;
            }
          }

          if (hpArr[nearestEnemy] <= 0) {
            stateArr[nearestEnemy] = SOLDIER_DEAD;
            hpArr[nearestEnemy] = 0;
            vxArr[nearestEnemy] = 0;
            vzArr[nearestEnemy] = 0;
            targetArr[i] = -1;
            atkSquad.kills++;
            defSquad.lossBuckets[defSquad.lossBucketIdx]++;
            emit?.('paper_fold', xArr[nearestEnemy], zArr[nearestEnemy]);
          }
        }
      } else if (nearestDist < 6.5 && myType !== UNIT_ARCHER && !atkForm.immuneCavalryKnockback) {
        targetArr[i] = nearestEnemy;
        if (!isCharging && stateArr[i] === SOLDIER_ENGAGE) {
          stateArr[i] = atkSpeed > 0.25 ? SOLDIER_MARCH : SOLDIER_IDLE;
        }
      } else {
        targetArr[i] = -1;
        if (!isCharging && stateArr[i] === SOLDIER_ENGAGE) {
          stateArr[i] = atkSpeed > 0.25 ? SOLDIER_MARCH : SOLDIER_IDLE;
        }
      }
    }
  }

  private updateRangedFiring(
    squads: Squad[],
    store: SoldierStore,
    getTerrainHeight: (x: number, z: number) => number,
    emit?: EventEmitter
  ): void {
    const archerRange = getUnitConfig(UNIT_ARCHER).range;
    const rangeSq = archerRange * archerRange;
    const xArr = store.x;
    const zArr = store.z;
    const stateArr = store.state;
    const cdArr = store.attackCooldown;

    for (let sIdx = 0; sIdx < squads.length; sIdx++) {
      const sq = squads[sIdx];
      if (sq.unitType !== UNIT_ARCHER || sq.isRouting || sq.aliveCount === 0) continue;

      let targetSq: Squad | null = null;
      if (sq.targetSquadId !== null) {
        const cand = squads[sq.targetSquadId];
        if (cand && cand.aliveCount > 0) {
          const dSq =
            (cand.centerX - sq.centerX) * (cand.centerX - sq.centerX) +
            (cand.centerZ - sq.centerZ) * (cand.centerZ - sq.centerZ);
          if (dSq <= rangeSq + 160) targetSq = cand;
        }
      }

      if (!targetSq) {
        let bestDistSq = rangeSq + 64;
        for (let t = 0; t < squads.length; t++) {
          const cand = squads[t];
          if (cand.faction === sq.faction || cand.aliveCount === 0) continue;
          const dx = cand.centerX - sq.centerX;
          const dz = cand.centerZ - sq.centerZ;
          const dSq = dx * dx + dz * dz;
          // Prefer non-routing enemy squads within bow range
          const score = cand.isRouting ? dSq * 1.5 : dSq;
          if (dSq <= rangeSq + 64 && score < bestDistSq) {
            bestDistSq = score;
            targetSq = cand;
          }
        }
      }

      if (!targetSq) continue;

      const tStart = targetSq.startIdx;
      const tCount = targetSq.count;
      const end = sq.startIdx + sq.count;
      let volleyFired = false;

      for (let i = sq.startIdx; i < end; i++) {
        if (stateArr[i] === SOLDIER_DEAD || stateArr[i] === SOLDIER_ENGAGE || cdArr[i] > 0) continue;

        // Pick a live soldier inside target squad (try up to 4 random probes)
        let tgtIdx = -1;
        for (let p = 0; p < 4; p++) {
          const candIdx = tStart + ((this.nextRand() * tCount) | 0);
          if (stateArr[candIdx] !== SOLDIER_DEAD) {
            tgtIdx = candIdx;
            break;
          }
        }
        if (tgtIdx === -1) continue;

        const sx = xArr[i];
        const sz = zArr[i];
        const ex = xArr[tgtIdx] + (this.nextRand() - 0.5) * 3.2;
        const ez = zArr[tgtIdx] + (this.nextRand() - 0.5) * 3.2;
        const dSq = (ex - sx) * (ex - sx) + (ez - sz) * (ez - sz);
        if (dSq > rangeSq) continue;

        const sy = getTerrainHeight(sx, sz) + 1.25;
        const ey = getTerrainHeight(ex, ez) + 0.15;
        this.arrows.spawn(sx, sy, sz, ex, ey, ez, 14, sq.faction, sq.id);
        cdArr[i] = 2.8 + this.nextRand() * 0.45;
        volleyFired = true;
      }
      if (volleyFired) {
        emit?.('arrow_volley', sq.centerX, sq.centerZ);
      }
    }
  }

  private updateArrows(
    dt: number,
    squads: Squad[],
    store: SoldierStore,
    grid: SpatialGrid,
    getTerrainHeight: (x: number, z: number) => number,
    emit?: EventEmitter,
    duelRing?: { active: boolean; blueSoldier: number; redSoldier: number },
    terrain?: BattleTerrainLayout
  ): void {
    const arrows = this.arrows;
    const activeArr = arrows.active;
    const head = grid.cellHead;
    const next = grid.next;
    const cols = grid.cols;
    const minX = grid.minX;
    const minZ = grid.minZ;
    const invCell = grid.invCellSize;

    for (let i = 0; i < MAX_ARROWS; i++) {
      const st = activeArr[i];
      if (st === 0) continue;

      if (st === 2) {
        arrows.stickTimer[i] -= dt;
        if (arrows.stickTimer[i] <= 0) {
          activeArr[i] = 0;
        }
        continue;
      }

      // Flying parabola
      const elapsed = arrows.elapsed[i] + dt;
      arrows.elapsed[i] = elapsed;
      const dur = arrows.duration[i];
      const t = elapsed >= dur ? 1.0 : elapsed / dur;

      const sx = arrows.startX[i];
      const sy = arrows.startY[i];
      const sz = arrows.startZ[i];
      const ex = arrows.endX[i];
      const ey = arrows.endY[i];
      const ez = arrows.endZ[i];
      const arc = arrows.arcHeight[i];

      arrows.x[i] = sx + (ex - sx) * t;
      arrows.z[i] = sz + (ez - sz) * t;
      arrows.y[i] = sy + (ey - sy) * t + 4 * arc * t * (1 - t);
      arrows.vx[i] = (ex - sx) / dur;
      arrows.vz[i] = (ez - sz) / dur;
      arrows.vy[i] = (ey - sy + 4 * arc * (1 - 2 * t)) / dur;

      if (t >= 1.0) {
        const myFaction = arrows.faction[i];
        const shooterSq = squads[arrows.shooterSquadId[i]];
        const hitX = ex;
        const hitZ = ez;

        let cx = ((hitX - minX) * invCell) | 0;
        let cz = ((hitZ - minZ) * invCell) | 0;
        if (cx < 0) cx = 0;
        else if (cx >= cols) cx = cols - 1;
        if (cz < 0) cz = 0;
        else if (cz >= cols) cz = cols - 1;

        const x0 = cx > 0 ? cx - 1 : 0;
        const x1 = cx < cols - 1 ? cx + 1 : cols - 1;
        const z0 = cz > 0 ? cz - 1 : 0;
        const z1 = cz < cols - 1 ? cz + 1 : cols - 1;

        let victim = -1;
        let bestDistSq = Infinity;
        for (let gz = z0; gz <= z1; gz++) {
          const rowOffset = gz * cols;
          for (let gx = x0; gx <= x1; gx++) {
            let j = head[rowOffset + gx];
            while (j !== -1) {
              if (store.faction[j] !== myFaction && store.state[j] !== SOLDIER_DEAD) {
                if (duelRing && duelRing.active && (j === duelRing.blueSoldier || j === duelRing.redSoldier)) {
                  j = next[j];
                  continue;
                }
                const defForm = FORMATION_CONFIGS[squads[store.squadId[j]].formation];
                const hitRad = 0.95 * defForm.arrowRadiusMult;
                const dx = store.x[j] - hitX;
                const dz = store.z[j] - hitZ;
                const dSq = dx * dx + dz * dz;
                if (dSq <= hitRad * hitRad && dSq < bestDistSq) {
                  bestDistSq = dSq;
                  victim = j;
                }
              }
              j = next[j];
            }
          }
        }

        if (victim !== -1) {
          const defSq = squads[store.squadId[victim]];
          const defCfg = getUnitConfig(store.unitType[victim] as UnitType);
          const defForm = FORMATION_CONFIGS[defSq.formation];
          defSq.underFireTimer = 3.0;

          // Front shield block check (< 75 deg => cos(75°) ≈ 0.2588)
          const invLen = 1 / (Math.hypot(sx - ex, sz - ez) || 1);
          const toShooterX = (sx - ex) * invLen;
          const toShooterZ = (sz - ez) * invLen;
          const dfx = Math.sin(store.facing[victim]);
          const dfz = Math.cos(store.facing[victim]);
          const dot = dfx * toShooterX + dfz * toShooterZ;
          const shieldChance = defForm.shieldBlockOverride ?? defCfg.shieldBlock;

          const blocked = dot > 0.2588 && this.nextRand() < shieldChance;
          if (blocked) {
            emit?.('shield_block', hitX, hitZ);
          } else {
            const armorEff = defCfg.armor * defForm.armorMult * defSq.buffArmorMult;
            const dr = armorEff / (armorEff + 100);
            const hRatio = sy - 1.25 - getTerrainHeight(ex, ez) > 1.0 ? 1.15 : 1.0;
            const forestCover =
              terrain && isInForest(terrain, store.x[victim], store.z[victim]) ? 0.65 : 1.0;
            const dmg = Math.max(2, arrows.damage[i] * (1 - dr) * hRatio * forestCover);
            store.hp[victim] -= dmg;
            if (store.hp[victim] <= 0) {
              store.state[victim] = SOLDIER_DEAD;
              store.hp[victim] = 0;
              store.vx[victim] = 0;
              store.vz[victim] = 0;
              shooterSq.kills++;
              defSq.lossBuckets[defSq.lossBucketIdx]++;
            }
          }
          // Hit arrows embed cleanly for brief feedback then clear
          activeArr[i] = 0;
        } else {
          // Missed arrows stick in the cardstock ground for 10 seconds
          activeArr[i] = 2;
          arrows.stickTimer[i] = ARROW_STICK_DURATION;
          arrows.y[i] = getTerrainHeight(hitX, hitZ);
        }
      }
    }
  }

  private updateMoraleAndRouting(squads: Squad[], emit?: EventEmitter): void {
    for (let i = 0; i < squads.length; i++) {
      const sq = squads[i];
      if (sq.aliveCount === 0) continue;

      if (sq.underFireTimer > 0) sq.underFireTimer = Math.max(0, sq.underFireTimer - 1.0);
      if (sq.panicCooldown > 0) sq.panicCooldown = Math.max(0, sq.panicCooldown - 1.0);

      // Determine flank state from this second's melee impacts
      if (this.rearHits[i] >= 2) {
        sq.flankState = 2;
      } else if (this.flankHits[i] >= 2) {
        sq.flankState = 1;
      } else {
        sq.flankState = 0;
      }

      // 5-second rolling casualty panic check (> 15% loss in 5s => -12 morale)
      let loss5s = 0;
      for (let b = 0; b < 5; b++) loss5s += sq.lossBuckets[b];
      if (sq.panicCooldown <= 0 && loss5s / sq.maxCount > 0.15) {
        sq.morale = Math.max(0, sq.morale - 12);
        sq.panicCooldown = 6;
      }
      sq.lossBucketIdx = (sq.lossBucketIdx + 1) % 5;
      sq.lossBuckets[sq.lossBucketIdx] = 0;

      // Permanent morale cap drop: -6 per 10% lost (+15 aura, plus campaign supply/event modifier)
      const lostRatio = 1 - sq.aliveCount / sq.maxCount;
      const auraCapBonus = sq.hasGeneralAura ? 15 : 0;
      sq.moraleCap = Math.max(
        15,
        Math.min(100, 100 - Math.floor(lostRatio * 10) * 6 + auraCapBonus + sq.baseMoraleMod)
      );

      if (!sq.isRouting) {
        if (sq.engagedCount === 0 && sq.underFireTimer <= 0) {
          sq.morale = Math.min(sq.moraleCap, sq.morale + 1.5);
        }
        if (sq.hasGeneralAura) {
          sq.morale = Math.min(sq.moraleCap, sq.morale + 1.0);
        }
        if (sq.flankState === 1) sq.morale -= 3.0;
        else if (sq.flankState === 2) sq.morale -= 6.0;

        if (sq.engagedCount > 0) {
          // Gradual grind from active casualties/pressure
          sq.morale -= 0.4;
        }
        sq.morale = Math.max(0, Math.min(sq.moraleCap, sq.morale));

        if (sq.morale < 15) {
          sq.isRouting = true;
          sq.targetSquadId = null;
          emit?.('rout', sq.centerX, sq.centerZ);
          // Domino morale chain: -12 shock to friendly squads within 25m
          for (let f = 0; f < squads.length; f++) {
            const ally = squads[f];
            if (ally.id === sq.id || ally.faction !== sq.faction || ally.aliveCount === 0 || ally.isRouting) {
              continue;
            }
            const dist = Math.hypot(ally.centerX - sq.centerX, ally.centerZ - sq.centerZ);
            if (dist <= 25) {
              ally.morale = Math.max(0, ally.morale - 12);
            }
          }
        }
      } else {
        // Rally if > 35m from any live enemy and > 25% remaining
        let minEnemyDist = Infinity;
        for (let e = 0; e < squads.length; e++) {
          const foe = squads[e];
          if (foe.faction === sq.faction || foe.aliveCount === 0 || foe.isRouting) continue;
          const d = Math.hypot(foe.centerX - sq.centerX, foe.centerZ - sq.centerZ);
          if (d < minEnemyDist) minEnemyDist = d;
        }
        if (minEnemyDist > 35 && sq.aliveCount / sq.maxCount > 0.25) {
          sq.morale = Math.min(sq.moraleCap, sq.morale + 3.0);
          if (sq.morale >= 35) {
            sq.isRouting = false;
          }
        }
      }
    }
  }
}
