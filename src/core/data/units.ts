export type Faction = 0 | 1;
export const FACTION_CAO: Faction = 0;
export const FACTION_YUAN: Faction = 1;

export type UnitType = 0 | 1 | 2 | 3 | 4;
export const UNIT_SHIELD: UnitType = 0;
export const UNIT_SPEAR: UnitType = 1;
export const UNIT_CAVALRY: UnitType = 2;
export const UNIT_ARCHER: UnitType = 3;
export const UNIT_GENERAL: UnitType = 4;

export const SOLDIER_IDLE = 0;
export const SOLDIER_MARCH = 1;
export const SOLDIER_CHARGE = 2;
export const SOLDIER_ENGAGE = 3;
export const SOLDIER_ROUT = 4;
export const SOLDIER_DEAD = 5;

export type FormationType = 'normal' | 'shield_wall' | 'spear_brace' | 'wedge' | 'loose';

export interface UnitConfig {
  id: UnitType;
  name: string;
  count: number;
  hp: number;
  armor: number;
  atk: number;
  rangedAtk: number;
  cd: number;
  charge: number;
  speed: number;
  range: number;
  shieldBlock: number;
  radius: number;
  spacingX: number;
  spacingZ: number;
  defaultCols: number;
}

export const UNIT_CONFIGS: Record<0 | 1 | 2 | 3, UnitConfig> = {
  0: {
    id: 0,
    name: '盾步兵',
    count: 100,
    hp: 120,
    armor: 65,
    atk: 14,
    rangedAtk: 0,
    cd: 1.4,
    charge: 8,
    speed: 4.2,
    range: 0,
    shieldBlock: 0.5,
    radius: 0.42,
    spacingX: 1.25,
    spacingZ: 1.25,
    defaultCols: 20,
  },
  1: {
    id: 1,
    name: '长枪兵',
    count: 100,
    hp: 105,
    armor: 40,
    atk: 13,
    rangedAtk: 0,
    cd: 1.3,
    charge: 6,
    speed: 4.5,
    range: 0,
    shieldBlock: 0.2,
    radius: 0.42,
    spacingX: 1.25,
    spacingZ: 1.3,
    defaultCols: 20,
  },
  2: {
    id: 2,
    name: '骑兵',
    count: 60,
    hp: 150,
    armor: 50,
    atk: 18,
    rangedAtk: 0,
    cd: 1.5,
    charge: 45,
    speed: 9.5,
    range: 0,
    shieldBlock: 0.25,
    radius: 0.65,
    spacingX: 1.9,
    spacingZ: 2.3,
    defaultCols: 12,
  },
  3: {
    id: 3,
    name: '弓箭手',
    count: 80,
    hp: 75,
    armor: 15,
    atk: 6,
    rangedAtk: 14,
    cd: 2.8,
    charge: 2,
    speed: 4.6,
    range: 55,
    shieldBlock: 0,
    radius: 0.4,
    spacingX: 1.3,
    spacingZ: 1.3,
    defaultCols: 20,
  },
};

export function getUnitConfig(unitType: UnitType): UnitConfig {
  if (unitType === 4) {
    return UNIT_CONFIGS[2];
  }
  return UNIT_CONFIGS[unitType];
}
