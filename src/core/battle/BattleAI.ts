import {
  FACTION_CAO,
  FACTION_YUAN,
  UNIT_ARCHER,
  UNIT_CAVALRY,
  UNIT_GENERAL,
  UNIT_SHIELD,
  UNIT_SPEAR,
} from '../data/units';
import type { EventEmitter, GeneralSystem } from './GeneralSystem';
import type { SoldierStore } from './SoldierStore';
import {
  issueAttackOrder,
  issueMoveOrder,
  setSquadFormation,
  type Squad,
} from './SquadSystem';

const DECISION_INTERVAL = 1.5;

export class BattleAI {
  private timer = 0.25;
  private readonly singleIdBuf: number[] = [0];

  reset(): void {
    this.timer = 0.25;
  }

  update(
    dt: number,
    squads: Squad[],
    store: SoldierStore,
    generalSystem?: GeneralSystem,
    emit?: EventEmitter
  ): void {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = DECISION_INTERVAL;

    for (let i = 0; i < squads.length; i++) {
      const sq = squads[i];
      if (sq.faction !== FACTION_YUAN || sq.isRouting || sq.aliveCount === 0) continue;

      this.singleIdBuf[0] = sq.id;

      if (sq.unitType === UNIT_SHIELD) {
        this.thinkShield(sq, squads, store);
      } else if (sq.unitType === UNIT_SPEAR) {
        this.thinkSpear(sq, squads, store);
      } else if (sq.unitType === UNIT_CAVALRY) {
        this.thinkCavalry(sq, squads, store);
      } else if (sq.unitType === UNIT_ARCHER) {
        this.thinkArcher(sq, squads, store);
      } else if (sq.unitType === UNIT_GENERAL && generalSystem && emit) {
        this.thinkGeneral(sq, squads, store, generalSystem, emit);
      }
    }
  }

  private thinkGeneral(
    sq: Squad,
    squads: Squad[],
    store: SoldierStore,
    generalSystem: GeneralSystem,
    emit: EventEmitter
  ): void {
    const rt = generalSystem.getRuntimeBySquad(sq.id);
    if (!rt || rt.defeated) return;
    if (generalSystem.duel.active && (rt.soldierIdx === generalSystem.duelRing.blueSoldier || rt.soldierIdx === generalSystem.duelRing.redSoldier)) {
      return;
    }

    const nearestEnemy = this.findNearestEnemy(sq, squads);
    if (nearestEnemy) {
      const d = Math.hypot(nearestEnemy.centerX - sq.centerX, nearestEnemy.centerZ - sq.centerZ);
      if (d < 28 && rt.cooldown <= 0) {
        generalSystem.castSkill(sq.id, squads, store, emit);
      }
      if (d > 14 && sq.generalId === 'yuanshao') {
        // Yuan Shao stays slightly behind frontline to project aura
        const tx = nearestEnemy.centerX;
        const tz = nearestEnemy.centerZ - 16;
        issueMoveOrder(this.singleIdBuf, squads, store, tx, tz, tx, tz);
      } else if (d > 8 && sq.generalId !== 'yuanshao') {
        issueAttackOrder(this.singleIdBuf, nearestEnemy.id, squads, store);
      }
    }
  }

  private findNearestEnemy(sq: Squad, squads: Squad[], preferredType?: number): Squad | null {
    let best: Squad | null = null;
    let bestScore = Infinity;
    for (let i = 0; i < squads.length; i++) {
      const e = squads[i];
      if (e.faction !== FACTION_CAO || e.aliveCount === 0 || e.isRouting) continue;
      let d = Math.hypot(e.centerX - sq.centerX, e.centerZ - sq.centerZ);
      if (preferredType !== undefined && e.unitType === preferredType) {
        d *= 0.65;
      }
      if (d < bestScore) {
        bestScore = d;
        best = e;
      }
    }
    return best;
  }

  private thinkShield(sq: Squad, squads: Squad[], store: SoldierStore): void {
    const target = this.findNearestEnemy(sq, squads, UNIT_SHIELD);
    if (!target) return;
    const dist = Math.hypot(target.centerX - sq.centerX, target.centerZ - sq.centerZ);
    if (sq.underFireTimer > 0 && dist < 38) {
      if (sq.formation !== 'shield_wall') setSquadFormation(sq, 'shield_wall', store, false);
    } else if (sq.formation !== 'normal' && dist > 18) {
      setSquadFormation(sq, 'normal', store, false);
    }
    issueAttackOrder(this.singleIdBuf, target.id, squads, store);
  }

  private thinkSpear(sq: Squad, squads: Squad[], store: SoldierStore): void {
    // Auto-brace when enemy cavalry closes within 22m
    let cavThreat: Squad | null = null;
    let cavDist = 22;
    for (let i = 0; i < squads.length; i++) {
      const e = squads[i];
      if (e.faction !== FACTION_CAO || e.unitType !== UNIT_CAVALRY || e.aliveCount === 0 || e.isRouting) continue;
      const d = Math.hypot(e.centerX - sq.centerX, e.centerZ - sq.centerZ);
      if (d < cavDist) {
        cavDist = d;
        cavThreat = e;
      }
    }

    if (cavThreat) {
      if (sq.formation !== 'spear_brace') setSquadFormation(sq, 'spear_brace', store, false);
      sq.facing = Math.atan2(cavThreat.centerX - sq.centerX, cavThreat.centerZ - sq.centerZ);
      return;
    }

    if (sq.formation !== 'normal') setSquadFormation(sq, 'normal', store, false);
    const target = this.findNearestEnemy(sq, squads, UNIT_CAVALRY);
    if (target) issueAttackOrder(this.singleIdBuf, target.id, squads, store);
  }

  private thinkCavalry(sq: Squad, squads: Squad[], store: SoldierStore): void {
    if (sq.formation !== 'wedge') setSquadFormation(sq, 'wedge', store, false);

    // Prefer player archers for flanking charges
    const target = this.findNearestEnemy(sq, squads, UNIT_ARCHER);
    if (!target) return;

    const dist = Math.hypot(target.centerX - sq.centerX, target.centerZ - sq.centerZ);
    if (dist > 30 && Math.abs(sq.centerX) < 42) {
      // Swing wide around the flank first
      const side = sq.centerX >= 0 ? 1 : -1;
      const wx = target.centerX + side * 38;
      const wz = target.centerZ - 6;
      issueMoveOrder(this.singleIdBuf, squads, store, wx, wz, wx, wz);
    } else {
      issueAttackOrder(this.singleIdBuf, target.id, squads, store);
    }
  }

  private thinkArcher(sq: Squad, squads: Squad[], store: SoldierStore): void {
    // Check for close melee threat and kite backwards
    let threat: Squad | null = null;
    let minD = 14;
    for (let i = 0; i < squads.length; i++) {
      const e = squads[i];
      if (e.faction !== FACTION_CAO || e.aliveCount === 0 || e.isRouting) continue;
      if (e.unitType === UNIT_ARCHER) continue;
      const d = Math.hypot(e.centerX - sq.centerX, e.centerZ - sq.centerZ);
      if (d < minD) {
        minD = d;
        threat = e;
      }
    }

    if (threat) {
      const dx = sq.centerX - threat.centerX;
      const dz = sq.centerZ - threat.centerZ;
      const len = Math.hypot(dx, dz) || 1;
      const rx = sq.centerX + (dx / len) * 20;
      const rz = sq.centerZ + (dz / len) * 20;
      issueMoveOrder(this.singleIdBuf, squads, store, rx, rz, rx, rz);
      return;
    }

    const target = this.findNearestEnemy(sq, squads, UNIT_SPEAR);
    if (target) {
      issueAttackOrder(this.singleIdBuf, target.id, squads, store);
    }
  }
}
