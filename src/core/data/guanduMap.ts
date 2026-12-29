import type { GeneralId } from './generals';
import type { Faction } from './units';

export interface MapNodeConfig {
  id: number;
  name: string;
  x: number;
  z: number;
  initialOwner: Faction | null;
  tag: string;
  goldIncome: number;
  grainIncome: number;
  neighbors: number[];
  isFoodSource?: boolean;
  isCapital?: boolean;
  isWuchao?: boolean;
  initiallyHidden?: boolean;
}

export interface UnitEconomy {
  recruitGold: number;
  recruitGrain: number;
  upkeepGold: number;
  upkeepGrain: number;
}

export const UNIT_ECONOMY: Record<0 | 1 | 2 | 3, UnitEconomy> = {
  0: { recruitGold: 120, recruitGrain: 40, upkeepGold: 25, upkeepGrain: 15 },
  1: { recruitGold: 100, recruitGrain: 40, upkeepGold: 20, upkeepGrain: 15 },
  2: { recruitGold: 220, recruitGrain: 80, upkeepGold: 45, upkeepGrain: 30 },
  3: { recruitGold: 140, recruitGrain: 40, upkeepGold: 25, upkeepGrain: 15 },
};

export const INITIAL_RESOURCES: Record<Faction, { gold: number; grain: number }> = {
  0: { gold: 600, grain: 400 },
  1: { gold: 1200, grain: 900 },
};

export const GUANDU_NODES: MapNodeConfig[] = [
  {
    id: 1,
    name: '许昌',
    x: 0,
    z: 35,
    initialOwner: 0,
    tag: '主城/粮源',
    goldIncome: 300,
    grainIncome: 150,
    neighbors: [2, 3],
    isFoodSource: true,
    isCapital: true,
  },
  {
    id: 2,
    name: '官渡',
    x: 0,
    z: 12,
    initialOwner: 0,
    tag: '要塞前线',
    goldIncome: 100,
    grainIncome: 60,
    neighbors: [1, 3, 4, 5, 6],
  },
  {
    id: 3,
    name: '陈留',
    x: 22,
    z: 22,
    initialOwner: 0,
    tag: '农田重镇',
    goldIncome: 160,
    grainIncome: 140,
    neighbors: [1, 2, 6],
  },
  {
    id: 4,
    name: '阳武',
    x: -16,
    z: 4,
    initialOwner: null,
    tag: '渡口要道',
    goldIncome: 90,
    grainIncome: 70,
    neighbors: [2, 5, 7],
  },
  {
    id: 5,
    name: '延津',
    x: -8,
    z: -8,
    initialOwner: 1,
    tag: '黄河渡口',
    goldIncome: 110,
    grainIncome: 60,
    neighbors: [2, 4, 7, 8],
  },
  {
    id: 6,
    name: '白马',
    x: 18,
    z: -4,
    initialOwner: 0,
    tag: '前哨孤城',
    goldIncome: 100,
    grainIncome: 50,
    neighbors: [2, 3, 8, 9],
  },
  {
    id: 7,
    name: '黎阳',
    x: -22,
    z: -20,
    initialOwner: 1,
    tag: '屯兵重镇',
    goldIncome: 180,
    grainIncome: 100,
    neighbors: [4, 5, 10, 12],
  },
  {
    id: 8,
    name: '乌巢',
    x: 8,
    z: -22,
    initialOwner: 1,
    tag: '核心粮仓',
    goldIncome: 80,
    grainIncome: 350,
    neighbors: [5, 6, 9, 10, 11],
    isFoodSource: true,
    isWuchao: true,
    initiallyHidden: true,
  },
  {
    id: 9,
    name: '濮阳',
    x: 32,
    z: -16,
    initialOwner: 1,
    tag: '东翼支点',
    goldIncome: 150,
    grainIncome: 100,
    neighbors: [6, 8, 11],
    initiallyHidden: true,
  },
  {
    id: 10,
    name: '邺城',
    x: -6,
    z: -36,
    initialOwner: 1,
    tag: '敌方主城',
    goldIncome: 350,
    grainIncome: 180,
    neighbors: [7, 8, 12],
    isCapital: true,
    initiallyHidden: true,
  },
  {
    id: 11,
    name: '东阿',
    x: 26,
    z: -30,
    initialOwner: 1,
    tag: '后方农田',
    goldIncome: 140,
    grainIncome: 120,
    neighbors: [8, 9],
    initiallyHidden: true,
  },
  {
    id: 12,
    name: '河内',
    x: -34,
    z: -10,
    initialOwner: null,
    tag: '游击据点',
    goldIncome: 120,
    grainIncome: 90,
    neighbors: [7, 10],
  },
];

export interface InitialLegionConfig {
  id: string;
  name: string;
  faction: Faction;
  nodeId: number;
  generals: GeneralId[];
  units: { unitType: 0 | 1 | 2 | 3; count: number }[];
}

export const INITIAL_LEGIONS: InitialLegionConfig[] = [
  {
    id: 'cao_main',
    name: '曹操主力',
    faction: 0,
    nodeId: 2,
    generals: ['caocao', 'guojia', 'xuchu'],
    units: [
      { unitType: 0, count: 100 },
      { unitType: 0, count: 100 },
      { unitType: 1, count: 100 },
      { unitType: 1, count: 100 },
      { unitType: 3, count: 80 },
      { unitType: 2, count: 60 },
    ],
  },
  {
    id: 'cao_baima',
    name: '白马先锋',
    faction: 0,
    nodeId: 6,
    generals: ['zhangliao'],
    units: [
      { unitType: 0, count: 100 },
      { unitType: 2, count: 60 },
      { unitType: 2, count: 60 },
      { unitType: 3, count: 80 },
    ],
  },
  {
    id: 'yuan_yanjin',
    name: '延津前军',
    faction: 1,
    nodeId: 5,
    generals: ['yanliang', 'wenchou'],
    units: [
      { unitType: 0, count: 100 },
      { unitType: 1, count: 100 },
      { unitType: 2, count: 60 },
      { unitType: 2, count: 60 },
      { unitType: 3, count: 80 },
    ],
  },
  {
    id: 'yuan_liyang',
    name: '黎阳主力',
    faction: 1,
    nodeId: 7,
    generals: ['yuanshao', 'zhanghe'],
    units: [
      { unitType: 0, count: 100 },
      { unitType: 0, count: 100 },
      { unitType: 1, count: 100 },
      { unitType: 1, count: 100 },
      { unitType: 3, count: 80 },
      { unitType: 2, count: 60 },
    ],
  },
  {
    id: 'yuan_wuchao',
    name: '乌巢守军',
    faction: 1,
    nodeId: 8,
    generals: [],
    // SPEC §7.3: Wuchao is lightly guarded by exactly 2 infantry squads.
    units: [
      { unitType: 0, count: 100 },
      { unitType: 0, count: 100 },
    ],
  },
];
