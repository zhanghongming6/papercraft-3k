import { SOLDIER_IDLE, type Faction, type UnitType } from '../data/units';

export const MAX_SOLDIERS = 4096;

export class SoldierStore {
  readonly x = new Float32Array(MAX_SOLDIERS);
  readonly z = new Float32Array(MAX_SOLDIERS);
  readonly prevX = new Float32Array(MAX_SOLDIERS);
  readonly prevZ = new Float32Array(MAX_SOLDIERS);
  readonly vx = new Float32Array(MAX_SOLDIERS);
  readonly vz = new Float32Array(MAX_SOLDIERS);
  readonly facing = new Float32Array(MAX_SOLDIERS);
  readonly prevFacing = new Float32Array(MAX_SOLDIERS);
  readonly slotX = new Float32Array(MAX_SOLDIERS);
  readonly slotZ = new Float32Array(MAX_SOLDIERS);
  readonly hp = new Float32Array(MAX_SOLDIERS);
  readonly attackCooldown = new Float32Array(MAX_SOLDIERS);
  readonly animPhase = new Float32Array(MAX_SOLDIERS);
  readonly foldAngle = new Float32Array(MAX_SOLDIERS);
  readonly maxSpeed = new Float32Array(MAX_SOLDIERS);
  readonly radius = new Float32Array(MAX_SOLDIERS);

  // Phase 2 combat, charge, knockback and swing fields (zero-GC SoA)
  readonly targetSoldier = new Int32Array(MAX_SOLDIERS);
  readonly chargeTimer = new Float32Array(MAX_SOLDIERS);
  readonly chargeBonus = new Float32Array(MAX_SOLDIERS);
  readonly knockbackVx = new Float32Array(MAX_SOLDIERS);
  readonly knockbackVz = new Float32Array(MAX_SOLDIERS);
  readonly knockbackY = new Float32Array(MAX_SOLDIERS);
  readonly knockbackVy = new Float32Array(MAX_SOLDIERS);
  readonly attackAnim = new Float32Array(MAX_SOLDIERS);

  readonly state = new Uint8Array(MAX_SOLDIERS);
  readonly faction = new Uint8Array(MAX_SOLDIERS);
  readonly unitType = new Uint8Array(MAX_SOLDIERS);
  readonly squadId = new Uint16Array(MAX_SOLDIERS);

  activeCount = 0;

  spawn(
    x: number,
    z: number,
    facing: number,
    hp: number,
    maxSpeed: number,
    radius: number,
    squadId: number,
    faction: Faction,
    unitType: UnitType
  ): number {
    const id = this.activeCount;
    if (id >= MAX_SOLDIERS) {
      throw new Error(`SoldierStore overflow: exceeded MAX_SOLDIERS (${MAX_SOLDIERS})`);
    }
    this.activeCount = id + 1;

    this.x[id] = x;
    this.z[id] = z;
    this.prevX[id] = x;
    this.prevZ[id] = z;
    this.vx[id] = 0;
    this.vz[id] = 0;
    this.facing[id] = facing;
    this.prevFacing[id] = facing;
    this.slotX[id] = x;
    this.slotZ[id] = z;
    this.hp[id] = hp;
    this.attackCooldown[id] = 0;
    // Deterministic phase hash keeps initial stance lively without nondeterministic jitter.
    this.animPhase[id] = ((id * 2654435761) >>> 0) / 4294967296 * Math.PI * 2;
    this.foldAngle[id] = 0;
    this.maxSpeed[id] = maxSpeed;
    this.radius[id] = radius;

    this.targetSoldier[id] = -1;
    this.chargeTimer[id] = 0;
    this.chargeBonus[id] = 0;
    this.knockbackVx[id] = 0;
    this.knockbackVz[id] = 0;
    this.knockbackY[id] = 0;
    this.knockbackVy[id] = 0;
    this.attackAnim[id] = 0;

    this.state[id] = SOLDIER_IDLE;
    this.squadId[id] = squadId;
    this.faction[id] = faction;
    this.unitType[id] = unitType;
    return id;
  }

  reset(): void {
    this.activeCount = 0;
  }
}
