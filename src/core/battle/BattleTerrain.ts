export type BattleThemeId = 'plains' | 'wuchao_night' | 'river_ford' | 'fortress';

export interface ForestZone {
  x: number;
  z: number;
  radius: number;
}

export interface BridgeSpan {
  x: number;
  halfW: number;
}

export interface WaterBand {
  zMin: number;
  zMax: number;
  bridges: BridgeSpan[];
}

export interface WallSegment {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
}

export interface BrazierSpot {
  x: number;
  z: number;
}

export interface BattleTerrainLayout {
  theme: BattleThemeId;
  forests: ForestZone[];
  water: WaterBand | null;
  walls: WallSegment[];
  braziers: BrazierSpot[];
}

const TERRAIN_LAYOUTS: Record<BattleThemeId, BattleTerrainLayout> = {
  plains: {
    theme: 'plains',
    forests: [
      { x: -38, z: 2, radius: 13 },
      { x: 38, z: -2, radius: 13 },
    ],
    water: null,
    walls: [],
    braziers: [],
  },
  river_ford: {
    theme: 'river_ford',
    forests: [
      { x: -48, z: 18, radius: 10 },
      { x: 48, z: -18, radius: 10 },
    ],
    water: {
      zMin: -6,
      zMax: 6,
      bridges: [
        { x: -26, halfW: 9 },
        { x: 26, halfW: 9 },
      ],
    },
    walls: [],
    braziers: [],
  },
  fortress: {
    theme: 'fortress',
    forests: [],
    water: null,
    walls: [
      { xMin: -64, xMax: -34, zMin: -11.5, zMax: -8.5 },
      { xMin: -14, xMax: 14, zMin: -11.5, zMax: -8.5 },
      { xMin: 34, xMax: 64, zMin: -11.5, zMax: -8.5 },
    ],
    braziers: [],
  },
  wuchao_night: {
    theme: 'wuchao_night',
    forests: [
      { x: -42, z: -4, radius: 12 },
      { x: 42, z: -4, radius: 12 },
    ],
    water: null,
    walls: [],
    braziers: [
      { x: -24, z: -56 },
      { x: 24, z: -56 },
      { x: -12, z: -20 },
      { x: 14, z: -18 },
    ],
  },
};

export function getBattleTerrain(theme: BattleThemeId): BattleTerrainLayout {
  return TERRAIN_LAYOUTS[theme];
}

export function isInForest(terrain: BattleTerrainLayout, x: number, z: number): boolean {
  const forests = terrain.forests;
  for (let i = 0; i < forests.length; i++) {
    const f = forests[i];
    const dx = x - f.x;
    const dz = z - f.z;
    if (dx * dx + dz * dz <= f.radius * f.radius) return true;
  }
  return false;
}

export function isOnBridge(terrain: BattleTerrainLayout, x: number, z: number): boolean {
  const w = terrain.water;
  if (!w || z < w.zMin || z > w.zMax) return false;
  const bridges = w.bridges;
  for (let i = 0; i < bridges.length; i++) {
    if (Math.abs(x - bridges[i].x) <= bridges[i].halfW) return true;
  }
  return false;
}

export function isInShallowWater(terrain: BattleTerrainLayout, x: number, z: number): boolean {
  const w = terrain.water;
  if (!w || z < w.zMin || z > w.zMax) return false;
  const bridges = w.bridges;
  for (let i = 0; i < bridges.length; i++) {
    if (Math.abs(x - bridges[i].x) <= bridges[i].halfW) return false;
  }
  return true;
}

export function pushOutOfWalls(
  terrain: BattleTerrainLayout,
  x: number,
  z: number,
  radius: number,
  out: [number, number]
): boolean {
  const walls = terrain.walls;
  if (walls.length === 0) return false;

  let nx = x;
  let nz = z;
  let hit = false;
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    const minX = w.xMin - radius;
    const maxX = w.xMax + radius;
    const minZ = w.zMin - radius;
    const maxZ = w.zMax + radius;
    if (nx > minX && nx < maxX && nz > minZ && nz < maxZ) {
      hit = true;
      const dLeft = nx - minX;
      const dRight = maxX - nx;
      const dFront = nz - minZ;
      const dBack = maxZ - nz;
      const minD = Math.min(dLeft, dRight, dFront, dBack);
      if (minD === dFront) nz = minZ;
      else if (minD === dBack) nz = maxZ;
      else if (minD === dLeft) nx = minX;
      else nx = maxX;
    }
  }
  if (!hit) return false;
  out[0] = nx;
  out[1] = nz;
  return true;
}
