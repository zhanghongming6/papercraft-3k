import { FORMATION_CONFIGS, isFormationAllowed } from '../data/formations';
import {
  SOLDIER_CHARGE,
  SOLDIER_DEAD,
  SOLDIER_ENGAGE,
  SOLDIER_IDLE,
  SOLDIER_MARCH,
  SOLDIER_ROUT,
  UNIT_ARCHER,
  UNIT_CAVALRY,
  getUnitConfig,
  type Faction,
  type FormationType,
  type UnitType,
} from '../data/units';
import {
  isInForest,
  isInShallowWater,
  pushOutOfWalls,
  type BattleTerrainLayout,
} from './BattleTerrain';
import type { SoldierStore } from './SoldierStore';
import type { SpatialGrid } from './SpatialGrid';

export interface Squad {
  id: number;
  faction: Faction;
  unitType: UnitType;
  formation: FormationType;
  centerX: number;
  centerZ: number;
  targetX: number;
  targetZ: number;
  facing: number;
  width: number;
  depth: number;
  morale: number;
  moraleCap: number;
  baseMoraleMod: number;
  fatigue: number;
  isRouting: boolean;
  aliveCount: number;
  maxCount: number;
  routedCount: number;
  kills: number;
  generalId?: string;
  startIdx: number;
  count: number;
  // Phase 2 combat & morale tracking
  targetSquadId: number | null;
  flankState: 0 | 1 | 2;
  underFireTimer: number;
  engagedCount: number;
  lossBuckets: Float32Array;
  lossBucketIdx: number;
  panicCooldown: number;
  // Phase 3 general aura & active-skill buffs
  hasGeneralAura: boolean;
  buffAtkMult: number;
  buffArmorMult: number;
  buffSpeedMult: number;
  buffChargeMult: number;
  buffTimer: number;
}

export interface MoveOrderOptions {
  minZ?: number;
  snapImmediate?: boolean;
  preferNorthFacing?: boolean;
}

const BATTLE_BOUNDS = 115;
const MIN_DRAG_LINE = 2.5;
const SQUAD_GAP = 3.2;
const MAX_LINE_COLS = 40;

const scratchOrder: number[] = [];
const scratchProj: number[] = [];
const scratchWidths: number[] = [];
const scratchOffsets: number[] = [];
const scratchWallOut: [number, number] = [0, 0];

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function getEffectiveSpacing(
  unitType: UnitType,
  formation: FormationType
): { spacingX: number; spacingZ: number } {
  const cfg = getUnitConfig(unitType);
  const fCfg = FORMATION_CONFIGS[formation];
  const minPad = fCfg.spacingMult < 1 ? 0.08 : 0.35;
  const minDist = cfg.radius * 2 + minPad;
  return {
    spacingX: Math.max(minDist, cfg.spacingX * fCfg.spacingMult),
    spacingZ: Math.max(minDist, cfg.spacingZ * fCfg.spacingMult),
  };
}

function clampCols(count: number, desiredWidth: number, spacingX: number): number {
  const minCols = Math.max(1, Math.min(count, Math.max(4, Math.ceil(count / 12))));
  const maxCols = Math.min(count, MAX_LINE_COLS);
  const rawCols = Math.round(desiredWidth / spacingX);
  return Math.max(minCols, Math.min(maxCols, rawCols));
}

function assignFormationOffsets(
  count: number,
  formation: FormationType,
  desiredWidth: number,
  spacingX: number,
  spacingZ: number,
  targetX: number,
  targetZ: number,
  facing: number,
  outX: Float32Array,
  outZ: Float32Array,
  outOffset: number,
  stride: number
): { width: number; depth: number } {
  const fx = Math.sin(facing);
  const fz = Math.cos(facing);
  // Right vector is perpendicular to facing so facing = PI (North -Z) puts right on +X.
  const rx = -fz;
  const rz = fx;

  if (formation === 'wedge') {
    // Triangular cavalry wedge: row 0 = 1, row 1 = 3, row 2 = 5, ...
    let placed = 0;
    let rows = 0;
    let maxRowWidth = 1;
    let rem = count;
    while (rem > 0) {
      const cap = 1 + rows * 2;
      const take = rem < cap ? rem : cap;
      if (take > maxRowWidth) maxRowWidth = take;
      rem -= take;
      rows++;
    }
    const halfRows = (rows - 1) * 0.5;
    for (let r = 0; r < rows; r++) {
      const cap = 1 + r * 2;
      const rowCount = Math.min(cap, count - placed);
      const oz = (halfRows - r) * spacingZ;
      for (let c = 0; c < rowCount; c++) {
        const ox = (c - (rowCount - 1) * 0.5) * spacingX;
        const idx = outOffset + placed * stride;
        outX[idx] = targetX + rx * ox + fx * oz;
        outZ[idx] = targetZ + rz * ox + fz * oz;
        placed++;
      }
    }
    return { width: maxRowWidth * spacingX, depth: rows * spacingZ };
  }

  const cols = clampCols(count, desiredWidth, spacingX);
  const rows = Math.ceil(count / cols);
  const halfRows = (rows - 1) * 0.5;
  for (let localIdx = 0; localIdx < count; localIdx++) {
    const r = (localIdx / cols) | 0;
    const c = localIdx - r * cols;
    const rowCount = r === rows - 1 ? count - r * cols : cols;
    const ox = (c - (rowCount - 1) * 0.5) * spacingX;
    const oz = (halfRows - r) * spacingZ;
    const idx = outOffset + localIdx * stride;
    outX[idx] = targetX + rx * ox + fx * oz;
    outZ[idx] = targetZ + rz * ox + fz * oz;
  }
  return { width: cols * spacingX, depth: rows * spacingZ };
}

export function computeSquadSlots(squad: Squad, store: SoldierStore): void {
  const { spacingX, spacingZ } = getEffectiveSpacing(squad.unitType, squad.formation);
  const dims = assignFormationOffsets(
    squad.count,
    squad.formation,
    squad.width,
    spacingX,
    spacingZ,
    squad.targetX,
    squad.targetZ,
    squad.facing,
    store.slotX,
    store.slotZ,
    squad.startIdx,
    1
  );
  squad.width = dims.width;
  squad.depth = dims.depth;
}

export function setSquadFormation(
  squad: Squad,
  formation: FormationType,
  store: SoldierStore,
  snapImmediate: boolean
): boolean {
  if (squad.isRouting || squad.aliveCount === 0) return false;
  if (!isFormationAllowed(formation, squad.unitType)) return false;
  squad.formation = formation;
  computeSquadSlots(squad, store);
  if (snapImmediate) {
    const end = squad.startIdx + squad.count;
    for (let i = squad.startIdx; i < end; i++) {
      if (store.state[i] === SOLDIER_DEAD) continue;
      store.x[i] = store.slotX[i];
      store.z[i] = store.slotZ[i];
      store.prevX[i] = store.slotX[i];
      store.prevZ[i] = store.slotZ[i];
      store.facing[i] = squad.facing;
      store.prevFacing[i] = squad.facing;
      store.vx[i] = 0;
      store.vz[i] = 0;
    }
    squad.centerX = squad.targetX;
    squad.centerZ = squad.targetZ;
  }
  return true;
}

interface OrderLineParams {
  isDragLine: boolean;
  midX: number;
  midZ: number;
  rx: number;
  rz: number;
  facing: number;
  lineLength: number;
}

function buildOrderLine(
  selectedIds: number[],
  squads: Squad[],
  startX: number,
  startZ: number,
  endX: number,
  endZ: number,
  preferNorthFacing = false
): OrderLineParams | null {
  const n = selectedIds.length;
  if (n === 0) return null;

  let sumX = 0;
  let sumZ = 0;
  for (let i = 0; i < n; i++) {
    const s = squads[selectedIds[i]];
    sumX += s.centerX;
    sumZ += s.centerZ;
  }
  const cx = sumX / n;
  const cz = sumZ / n;

  const dx = endX - startX;
  const dz = endZ - startZ;
  const dragLen = Math.hypot(dx, dz);

  let rx = 1;
  let rz = 0;
  let fx = 0;
  let fz = -1;
  let facing = Math.PI;
  let midX = endX;
  let midZ = endZ;
  let isDragLine = false;

  if (dragLen >= MIN_DRAG_LINE) {
    isDragLine = true;
    rx = dx / dragLen;
    rz = dz / dragLen;
    fx = rz;
    fz = -rx;
    if (preferNorthFacing && fz > 0.15) {
      rx = -rx;
      rz = -rz;
      fx = -fx;
      fz = -fz;
    }
    facing = Math.atan2(fx, fz);
    midX = (startX + endX) * 0.5;
    midZ = (startZ + endZ) * 0.5;
  } else if (preferNorthFacing) {
    fx = 0;
    fz = -1;
    facing = Math.PI;
    rx = 1;
    rz = 0;
  } else {
    const mdx = endX - cx;
    const mdz = endZ - cz;
    const mlen = Math.hypot(mdx, mdz);
    if (mlen > 0.5) {
      fx = mdx / mlen;
      fz = mdz / mlen;
      facing = Math.atan2(fx, fz);
      rx = -fz;
      rz = fx;
    } else {
      facing = squads[selectedIds[0]].facing;
      fx = Math.sin(facing);
      fz = Math.cos(facing);
      rx = -fz;
      rz = fx;
    }
  }

  scratchOrder.length = n;
  scratchProj.length = n;
  for (let i = 0; i < n; i++) {
    const id = selectedIds[i];
    const s = squads[id];
    scratchOrder[i] = id;
    scratchProj[i] = (s.centerX - cx) * rx + (s.centerZ - cz) * rz;
  }
  for (let i = 1; i < n; i++) {
    const keyId = scratchOrder[i];
    const keyProj = scratchProj[i];
    let j = i - 1;
    while (j >= 0 && scratchProj[j] > keyProj) {
      scratchOrder[j + 1] = scratchOrder[j];
      scratchProj[j + 1] = scratchProj[j];
      j--;
    }
    scratchOrder[j + 1] = keyId;
    scratchProj[j + 1] = keyProj;
  }

  let naturalTotal = 0;
  scratchWidths.length = n;
  for (let i = 0; i < n; i++) {
    const s = squads[scratchOrder[i]];
    scratchWidths[i] = s.width;
    naturalTotal += s.width;
  }
  const totalGap = SQUAD_GAP * Math.max(0, n - 1);

  if (isDragLine) {
    const availWidth = Math.max(n * 4.5, dragLen - totalGap);
    const scale = availWidth / Math.max(1, naturalTotal);
    for (let i = 0; i < n; i++) {
      scratchWidths[i] = Math.max(4.5, scratchWidths[i] * scale);
    }
  }

  let lineLength = totalGap;
  for (let i = 0; i < n; i++) {
    lineLength += scratchWidths[i];
  }

  scratchOffsets.length = n;
  let cursor = -lineLength * 0.5;
  for (let i = 0; i < n; i++) {
    scratchOffsets[i] = cursor + scratchWidths[i] * 0.5;
    cursor += scratchWidths[i] + SQUAD_GAP;
  }

  return { isDragLine, midX, midZ, rx, rz, facing, lineLength };
}

export function issueMoveOrder(
  selectedIds: number[],
  squads: Squad[],
  store: SoldierStore,
  startX: number,
  startZ: number,
  endX: number,
  endZ: number,
  opts?: MoveOrderOptions
): boolean {
  const validIds: number[] = [];
  for (let i = 0; i < selectedIds.length; i++) {
    const s = squads[selectedIds[i]];
    if (s && !s.isRouting && s.aliveCount > 0) validIds.push(s.id);
  }
  if (validIds.length === 0) return false;

  const line = buildOrderLine(
    validIds,
    squads,
    startX,
    startZ,
    endX,
    endZ,
    Boolean(opts?.preferNorthFacing)
  );
  if (!line) return false;

  const minZ = opts?.minZ ?? -BATTLE_BOUNDS;
  const snapImmediate = opts?.snapImmediate ?? false;

  for (let i = 0; i < validIds.length; i++) {
    const squad = squads[scratchOrder[i]];
    const offset = scratchOffsets[i];
    const effMinZ = minZ > -BATTLE_BOUNDS ? minZ + squad.depth * 0.5 : -BATTLE_BOUNDS;
    squad.targetSquadId = null;
    squad.targetX = Math.max(-BATTLE_BOUNDS, Math.min(BATTLE_BOUNDS, line.midX + line.rx * offset));
    squad.targetZ = Math.max(effMinZ, Math.min(BATTLE_BOUNDS, line.midZ + line.rz * offset));
    squad.facing = line.facing;
    squad.width = scratchWidths[i];
    computeSquadSlots(squad, store);

    if (snapImmediate) {
      const end = squad.startIdx + squad.count;
      for (let s = squad.startIdx; s < end; s++) {
        if (store.state[s] === SOLDIER_DEAD) continue;
        store.x[s] = store.slotX[s];
        store.z[s] = store.slotZ[s];
        store.prevX[s] = store.slotX[s];
        store.prevZ[s] = store.slotZ[s];
        store.facing[s] = squad.facing;
        store.prevFacing[s] = squad.facing;
        store.vx[s] = 0;
        store.vz[s] = 0;
      }
      squad.centerX = squad.targetX;
      squad.centerZ = squad.targetZ;
    }
  }
  return line.isDragLine;
}

export function issueAttackOrder(
  selectedIds: number[],
  targetSquadId: number,
  squads: Squad[],
  store: SoldierStore
): void {
  const target = squads[targetSquadId];
  if (!target || target.aliveCount === 0) return;

  for (let i = 0; i < selectedIds.length; i++) {
    const squad = squads[selectedIds[i]];
    if (!squad || squad.isRouting || squad.aliveCount === 0 || squad.faction === target.faction) continue;
    squad.targetSquadId = targetSquadId;

    const dx = target.centerX - squad.centerX;
    const dz = target.centerZ - squad.centerZ;
    const dist = Math.hypot(dx, dz) || 1;
    squad.facing = Math.atan2(dx / dist, dz / dist);

    if (squad.unitType === UNIT_ARCHER) {
      const maxRange = getUnitConfig(UNIT_ARCHER).range * 0.85;
      if (dist > maxRange) {
        squad.targetX = target.centerX - (dx / dist) * maxRange;
        squad.targetZ = target.centerZ - (dz / dist) * maxRange;
      } else {
        squad.targetX = squad.centerX;
        squad.targetZ = squad.centerZ;
      }
    } else {
      squad.targetX = target.centerX;
      squad.targetZ = target.centerZ;
    }
    computeSquadSlots(squad, store);
  }
}

export interface PreviewResult {
  slotCount: number;
  squadCount: number;
}

export function computePreviewSlots(
  selectedIds: number[],
  squads: Squad[],
  startX: number,
  startZ: number,
  endX: number,
  endZ: number,
  outSlotXZ: Float32Array,
  outSquadCentersXZ: Float32Array,
  outSquadFacings: Float32Array,
  minZ?: number,
  preferNorthFacing = false
): PreviewResult {
  const validIds: number[] = [];
  for (let i = 0; i < selectedIds.length; i++) {
    const s = squads[selectedIds[i]];
    if (s && !s.isRouting && s.aliveCount > 0) validIds.push(s.id);
  }
  const line = buildOrderLine(validIds, squads, startX, startZ, endX, endZ, preferNorthFacing);
  if (!line) {
    return { slotCount: 0, squadCount: 0 };
  }

  const clampMinZ = minZ ?? -BATTLE_BOUNDS;
  let slotCursor = 0;
  const maxSlots = outSlotXZ.length >> 1;

  for (let i = 0; i < validIds.length; i++) {
    const squad = squads[scratchOrder[i]];
    const offset = scratchOffsets[i];
    const effMinZ = clampMinZ > -BATTLE_BOUNDS ? clampMinZ + squad.depth * 0.5 : -BATTLE_BOUNDS;
    const targetX = Math.max(-BATTLE_BOUNDS, Math.min(BATTLE_BOUNDS, line.midX + line.rx * offset));
    const targetZ = Math.max(effMinZ, Math.min(BATTLE_BOUNDS, line.midZ + line.rz * offset));

    outSquadCentersXZ[i * 2] = targetX;
    outSquadCentersXZ[i * 2 + 1] = targetZ;
    outSquadFacings[i] = line.facing;

    if (slotCursor + squad.count > maxSlots) continue;
    const { spacingX, spacingZ } = getEffectiveSpacing(squad.unitType, squad.formation);
    assignFormationOffsets(
      squad.count,
      squad.formation,
      scratchWidths[i],
      spacingX,
      spacingZ,
      targetX,
      targetZ,
      line.facing,
      outSlotXZ,
      outSlotXZ.subarray(1),
      slotCursor * 2,
      2
    );
    slotCursor += squad.count;
  }

  return { slotCount: slotCursor, squadCount: validIds.length };
}

export function updateMovement(
  dt: number,
  squads: Squad[],
  store: SoldierStore,
  grid: SpatialGrid,
  isFighting: boolean,
  duelRing?: { active: boolean; x: number; z: number; blueSoldier: number; redSoldier: number },
  terrain?: BattleTerrainLayout
): void {
  const active = store.activeCount;
  const xArr = store.x;
  const zArr = store.z;
  const prevXArr = store.prevX;
  const prevZArr = store.prevZ;
  const vxArr = store.vx;
  const vzArr = store.vz;
  const facingArr = store.facing;
  const prevFacingArr = store.prevFacing;
  const slotXArr = store.slotX;
  const slotZArr = store.slotZ;
  const maxSpeedArr = store.maxSpeed;
  const radiusArr = store.radius;
  const stateArr = store.state;
  const squadIdArr = store.squadId;
  const targetSoldierArr = store.targetSoldier;
  const kbVxArr = store.knockbackVx;
  const kbVzArr = store.knockbackVz;
  const kbYArr = store.knockbackY;
  const kbVyArr = store.knockbackVy;
  const atkAnimArr = store.attackAnim;

  // Refresh attack-target tracking before moving soldiers.
  if (isFighting) {
    for (let sIdx = 0; sIdx < squads.length; sIdx++) {
      const sq = squads[sIdx];
      if (sq.isRouting || sq.aliveCount === 0 || sq.targetSquadId === null) continue;
      const target = squads[sq.targetSquadId];
      if (!target || target.aliveCount === 0) {
        sq.targetSquadId = null;
        continue;
      }
      const dx = target.centerX - sq.centerX;
      const dz = target.centerZ - sq.centerZ;
      const dist = Math.hypot(dx, dz) || 1;
      const nextFacing = Math.atan2(dx / dist, dz / dist);

      if (sq.unitType === UNIT_ARCHER) {
        sq.facing = nextFacing;
        if (dist > 52) {
          sq.targetX = target.centerX - (dx / dist) * 46;
          sq.targetZ = target.centerZ - (dz / dist) * 46;
          computeSquadSlots(sq, store);
        } else {
          sq.targetX = sq.centerX;
          sq.targetZ = sq.centerZ;
        }
      } else {
        const shift = Math.hypot(target.centerX - sq.targetX, target.centerZ - sq.targetZ);
        if (shift > 2.5) {
          sq.targetX = target.centerX;
          sq.targetZ = target.centerZ;
          sq.facing = nextFacing;
          computeSquadSlots(sq, store);
        }
      }
    }
  }

  grid.clear();
  for (let i = 0; i < active; i++) {
    prevXArr[i] = xArr[i];
    prevZArr[i] = zArr[i];
    prevFacingArr[i] = facingArr[i];
    if (atkAnimArr[i] > 0) {
      atkAnimArr[i] = Math.max(0, atkAnimArr[i] - dt * 3.2);
    }
    if (stateArr[i] !== SOLDIER_DEAD) {
      grid.insert(i, xArr[i], zArr[i]);
    }
  }

  const head = grid.cellHead;
  const next = grid.next;
  const cols = grid.cols;
  const minX = grid.minX;
  const minZ = grid.minZ;
  const invCell = grid.invCellSize;

  const velLerp = Math.min(1, dt * 8.0);
  const turnLerp = Math.min(1, dt * 9.0);
  const kbDamp = Math.exp(-6.0 * dt);

  for (let i = 0; i < active; i++) {
    if (stateArr[i] === SOLDIER_DEAD) {
      // Finish any in-flight paper bounce even after death.
      if (kbYArr[i] > 0 || kbVyArr[i] > 0) {
        kbVyArr[i] -= 15.0 * dt;
        kbYArr[i] += kbVyArr[i] * dt;
        if (kbYArr[i] < 0) {
          kbYArr[i] = 0;
          kbVyArr[i] = 0;
        }
      }
      continue;
    }

    const px = xArr[i];
    const pz = zArr[i];
    const ri = radiusArr[i];
    const sq = squads[squadIdArr[i]];
    const formCfg = FORMATION_CONFIGS[sq.formation];
    const speedMult = (sq.isRouting ? 1.1 : formCfg.speedMult) * sq.buffSpeedMult;
    let maxSpd = maxSpeedArr[i] * speedMult;
    if (terrain) {
      if (isInShallowWater(terrain, px, pz)) {
        maxSpd *= 0.62;
      } else if (sq.unitType === UNIT_CAVALRY && isInForest(terrain, px, pz)) {
        maxSpd *= 0.8;
      }
    }

    let desVx = 0;
    let desVz = 0;

    if (sq.isRouting) {
      // Flee toward nearest map border away from battle center.
      const fleeZ = sq.faction === 0 ? 114 : -114;
      const toX = px * 0.15;
      const toZ = fleeZ - pz;
      const d = Math.hypot(toX, toZ) || 1;
      desVx = (toX / d) * maxSpd;
      desVz = (toZ / d) * maxSpd;
    } else if (maxSpd > 0.01) {
      let goalX = slotXArr[i];
      let goalZ = slotZArr[i];
      let stopDist = 0.06;

      // Melee soldiers pull tightly into their locked nearby enemy so frontlines clash cleanly.
      const tgt = targetSoldierArr[i];
      if (isFighting && tgt >= 0 && stateArr[tgt] !== SOLDIER_DEAD && sq.unitType !== UNIT_ARCHER) {
        const edx = xArr[tgt] - px;
        const edz = zArr[tgt] - pz;
        const edist = Math.hypot(edx, edz);
        if (edist < 7.5) {
          goalX = xArr[tgt];
          goalZ = zArr[tgt];
          stopDist = ri + radiusArr[tgt] + 0.18;
        }
      }

      const toX = goalX - px;
      const toZ = goalZ - pz;
      const distSq = toX * toX + toZ * toZ;
      if (distSq > stopDist * stopDist) {
        const dist = Math.sqrt(distSq);
        const speed = Math.min(maxSpd, (dist - stopDist * 0.5) * 4.5);
        desVx = (toX / dist) * Math.max(0, speed);
        desVz = (toZ / dist) * Math.max(0, speed);
      }
    }

    // SpatialGrid 3x3 neighbor separation
    let cx = ((px - minX) * invCell) | 0;
    let cz = ((pz - minZ) * invCell) | 0;
    if (cx < 0) cx = 0;
    else if (cx >= cols) cx = cols - 1;
    if (cz < 0) cz = 0;
    else if (cz >= cols) cz = cols - 1;

    const x0 = cx > 0 ? cx - 1 : 0;
    const x1 = cx < cols - 1 ? cx + 1 : cols - 1;
    const z0 = cz > 0 ? cz - 1 : 0;
    const z1 = cz < cols - 1 ? cz + 1 : cols - 1;

    let sepVx = 0;
    let sepVz = 0;
    let corrX = 0;
    let corrZ = 0;

    for (let gz = z0; gz <= z1; gz++) {
      const rowOffset = gz * cols;
      for (let gx = x0; gx <= x1; gx++) {
        let j = head[rowOffset + gx];
        while (j !== -1) {
          if (j !== i) {
            const dx = px - xArr[j];
            const dz = pz - zArr[j];
            const minDist = ri + radiusArr[j];
            const dSq = dx * dx + dz * dz;
            if (dSq < minDist * minDist) {
              let nx = 0;
              let nz = 0;
              let pen = minDist;
              if (dSq > 1e-6) {
                const d = Math.sqrt(dSq);
                nx = dx / d;
                nz = dz / d;
                pen = minDist - d;
              } else {
                const angle = ((i * 7 + j * 13) & 15) * (Math.PI / 8);
                nx = Math.cos(angle);
                nz = Math.sin(angle);
              }
              const sepScale = maxSpd > 0.01 ? 1.0 : 0.25;
              sepVx += nx * pen * 9.0 * sepScale;
              sepVz += nz * pen * 9.0 * sepScale;
              corrX += nx * pen * 0.25 * sepScale;
              corrZ += nz * pen * 0.25 * sepScale;
            }
          }
          j = next[j];
        }
      }
    }

    let tvx = desVx + sepVx;
    let tvz = desVz + sepVz;
    const spdLimit = Math.max(0.1, maxSpd * 1.15);
    const tSpdSq = tvx * tvx + tvz * tvz;
    if (maxSpd > 0.01 && tSpdSq > spdLimit * spdLimit) {
      const s = spdLimit / Math.sqrt(tSpdSq);
      tvx *= s;
      tvz *= s;
    }

    const nvx = vxArr[i] + (tvx - vxArr[i]) * velLerp;
    const nvz = vzArr[i] + (tvz - vzArr[i]) * velLerp;
    vxArr[i] = nvx;
    vzArr[i] = nvz;

    // Knockback displacement & vertical paper bounce
    const kvx = kbVxArr[i];
    const kvz = kbVzArr[i];
    kbVxArr[i] = kvx * kbDamp;
    kbVzArr[i] = kvz * kbDamp;
    if (kbYArr[i] > 0 || kbVyArr[i] > 0) {
      kbVyArr[i] -= 15.0 * dt;
      kbYArr[i] += kbVyArr[i] * dt;
      if (kbYArr[i] < 0) {
        kbYArr[i] = 0;
        kbVyArr[i] = 0;
      }
    }

    let nxPos = px + (nvx + kvx) * dt + corrX;
    let nzPos = pz + (nvz + kvz) * dt + corrZ;

    // Keep spectator soldiers cleanly outside the 8.5m active duel circle.
    if (
      duelRing &&
      duelRing.active &&
      i !== duelRing.blueSoldier &&
      i !== duelRing.redSoldier
    ) {
      const ddx = nxPos - duelRing.x;
      const ddz = nzPos - duelRing.z;
      const dSq = ddx * ddx + ddz * ddz;
      if (dSq < 72.25) {
        const d = Math.sqrt(dSq) || 0.01;
        nxPos = duelRing.x + (ddx / d) * 8.5;
        nzPos = duelRing.z + (ddz / d) * 8.5;
      }
    }

    if (terrain && pushOutOfWalls(terrain, nxPos, nzPos, ri, scratchWallOut)) {
      nxPos = scratchWallOut[0];
      nzPos = scratchWallOut[1];
    }

    if (nxPos < -BATTLE_BOUNDS) nxPos = -BATTLE_BOUNDS;
    else if (nxPos > BATTLE_BOUNDS) nxPos = BATTLE_BOUNDS;
    if (nzPos < -BATTLE_BOUNDS) nzPos = -BATTLE_BOUNDS;
    else if (nzPos > BATTLE_BOUNDS) nzPos = BATTLE_BOUNDS;
    xArr[i] = nxPos;
    zArr[i] = nzPos;

    const speed = Math.hypot(nvx, nvz);
    let targetFacing = sq.facing;
    if (sq.isRouting && speed > 0.25) {
      targetFacing = Math.atan2(nvx, nvz);
    } else if (isFighting && targetSoldierArr[i] >= 0 && stateArr[targetSoldierArr[i]] !== SOLDIER_DEAD) {
      const t = targetSoldierArr[i];
      targetFacing = Math.atan2(xArr[t] - nxPos, zArr[t] - nzPos);
    } else if (speed > 0.35) {
      targetFacing = Math.atan2(nvx, nvz);
    }
    facingArr[i] = wrapAngle(facingArr[i] + wrapAngle(targetFacing - facingArr[i]) * turnLerp);

    if (sq.isRouting) {
      stateArr[i] = SOLDIER_ROUT;
    } else if (stateArr[i] !== SOLDIER_ENGAGE && stateArr[i] !== SOLDIER_CHARGE) {
      stateArr[i] = speed > 0.25 ? SOLDIER_MARCH : SOLDIER_IDLE;
    }
  }

  // Refresh live squad centroids, alive/routed counts, and fatigue.
  for (let sIdx = 0; sIdx < squads.length; sIdx++) {
    const s = squads[sIdx];
    let sumX = 0;
    let sumZ = 0;
    let alive = 0;
    let moving = 0;
    const endIdx = s.startIdx + s.count;
    for (let i = s.startIdx; i < endIdx; i++) {
      if (stateArr[i] !== SOLDIER_DEAD) {
        sumX += xArr[i];
        sumZ += zArr[i];
        alive++;
        if (vxArr[i] * vxArr[i] + vzArr[i] * vzArr[i] > 0.25) moving++;
      }
    }
    s.aliveCount = alive;
    s.routedCount = s.isRouting ? alive : 0;
    if (alive > 0) {
      s.centerX = sumX / alive;
      s.centerZ = sumZ / alive;
      if (isFighting) {
        if (s.engagedCount > 0 || s.isRouting) {
          s.fatigue = Math.min(100, s.fatigue + 2.8 * dt);
        } else if (moving > alive * 0.25) {
          s.fatigue = Math.min(100, s.fatigue + 1.2 * dt);
        } else {
          s.fatigue = Math.max(0, s.fatigue - 2.0 * dt);
        }
      }
    }
  }
}
