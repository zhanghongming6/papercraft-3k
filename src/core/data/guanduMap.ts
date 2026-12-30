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

export type NodeBuildingId = 'granary' | 'market' | 'watchtower' | 'stable';

export interface BuildingConfig {
  id: NodeBuildingId;
  name: string;
  shortTag: string;
  costGold: number;
  desc: string;
  goldBonus: number;
  grainBonus: number;
  defenseMoraleBonus: number;
  cavalryDiscount: number;
}

export const BUILDING_CONFIGS: Record<NodeBuildingId, BuildingConfig> = {
  granary: {
    id: 'granary',
    name: '屯田粮仓',
    shortTag: '粮',
    costGold: 140,
    desc: '+90 粮/回',
    goldBonus: 0,
    grainBonus: 90,
    defenseMoraleBonus: 0,
    cavalryDiscount: 0,
  },
  market: {
    id: 'market',
    name: '纸艺市集',
    shortTag: '市',
    costGold: 120,
    desc: '+110 钱/回',
    goldBonus: 110,
    grainBonus: 0,
    defenseMoraleBonus: 0,
    cavalryDiscount: 0,
  },
  watchtower: {
    id: 'watchtower',
    name: '木栅箭楼',
    shortTag: '楼',
    costGold: 150,
    desc: '守城士气 +12',
    goldBonus: 0,
    grainBonus: 0,
    defenseMoraleBonus: 12,
    cavalryDiscount: 0,
  },
  stable: {
    id: 'stable',
    name: '战马场',
    shortTag: '马',
    costGold: 160,
    desc: '骑兵征价 -25%',
    goldBonus: 0,
    grainBonus: 0,
    defenseMoraleBonus: 0,
    cavalryDiscount: 0.25,
  },
};

export const BUILDING_ORDER: NodeBuildingId[] = ['granary', 'market', 'watchtower', 'stable'];

export type StratagemId = 'fire_raid' | 'ambush_seal' | 'feint_retreat';

export interface StratagemConfig {
  id: StratagemId;
  name: string;
  costGold: number;
  costGrain: number;
  targetScope: 'enemy_node' | 'enemy_legion' | 'friendly_legion';
  desc: string;
}

export const STRATAGEM_CONFIGS: Record<StratagemId, StratagemConfig> = {
  fire_raid: {
    id: 'fire_raid',
    name: '火计袭粮',
    costGold: 140,
    costGrain: 40,
    targetScope: 'enemy_node',
    desc: '削袁军120粮，目标城2回士气-15并烧损守军15%',
  },
  ambush_seal: {
    id: 'ambush_seal',
    name: '伏兵断道',
    costGold: 100,
    costGrain: 50,
    targetScope: 'enemy_legion',
    desc: '封锁驿道，使目标敌军团1回合无法行动',
  },
  feint_retreat: {
    id: 'feint_retreat',
    name: '鼓噪犒军',
    costGold: 120,
    costGrain: 0,
    targetScope: 'friendly_legion',
    desc: '恢复己方军团+1行动力并全团补员10%',
  },
};

export const STRATAGEM_ORDER: StratagemId[] = ['fire_raid', 'ambush_seal', 'feint_retreat'];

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
    neighbors: [2, 3, 13],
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
    neighbors: [1, 3, 4, 5, 16],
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
    neighbors: [1, 2, 6, 16, 18],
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
    neighbors: [2, 5, 7, 13],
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
    neighbors: [3, 8, 16, 17],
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
    neighbors: [4, 5, 10, 12, 15],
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
    neighbors: [5, 6, 10, 11, 17, 20],
    isFoodSource: true,
    isWuchao: true,
    initiallyHidden: true,
  },
  {
    id: 9,
    name: '濮阳',
    x: 35,
    z: -14,
    initialOwner: 1,
    tag: '东翼支点',
    goldIncome: 150,
    grainIncome: 100,
    neighbors: [11, 17, 18, 19],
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
    neighbors: [7, 8, 15, 20],
    isCapital: true,
    initiallyHidden: true,
  },
  {
    id: 11,
    name: '东阿',
    x: 28,
    z: -30,
    initialOwner: 1,
    tag: '后方农田',
    goldIncome: 140,
    grainIncome: 120,
    neighbors: [8, 9, 19, 20],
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
    neighbors: [7, 14, 15],
  },
  {
    id: 13,
    name: '孟津',
    x: -28,
    z: 14,
    initialOwner: 0,
    tag: '西路关渡',
    goldIncome: 100,
    grainIncome: 80,
    neighbors: [1, 4, 14],
  },
  {
    id: 14,
    name: '轵关',
    x: -42,
    z: 2,
    initialOwner: null,
    tag: '太行险隘',
    goldIncome: 90,
    grainIncome: 60,
    neighbors: [12, 13, 15],
  },
  {
    id: 15,
    name: '壶关',
    x: -36,
    z: -28,
    initialOwner: 1,
    tag: '太行北隘',
    goldIncome: 120,
    grainIncome: 70,
    neighbors: [7, 10, 12, 14],
    initiallyHidden: true,
  },
  {
    id: 16,
    name: '酸枣',
    x: 14,
    z: 10,
    initialOwner: null,
    tag: '古盟军营',
    goldIncome: 110,
    grainIncome: 90,
    neighbors: [2, 3, 6, 18],
  },
  {
    id: 17,
    name: '仓亭',
    x: 20,
    z: -15,
    initialOwner: 1,
    tag: '北岸渡口',
    goldIncome: 130,
    grainIncome: 90,
    neighbors: [6, 8, 9, 18],
    initiallyHidden: true,
  },
  {
    id: 18,
    name: '东郡',
    x: 36,
    z: 6,
    initialOwner: null,
    tag: '东路要冲',
    goldIncome: 150,
    grainIncome: 110,
    neighbors: [3, 9, 16, 17, 19],
  },
  {
    id: 19,
    name: '平原',
    x: 42,
    z: -28,
    initialOwner: 1,
    tag: '青州前哨',
    goldIncome: 160,
    grainIncome: 130,
    neighbors: [9, 11, 18, 20],
    initiallyHidden: true,
  },
  {
    id: 20,
    name: '南皮',
    x: 14,
    z: -38,
    initialOwner: 1,
    tag: '冀北粮镇',
    goldIncome: 180,
    grainIncome: 160,
    neighbors: [8, 10, 11, 19],
    initiallyHidden: true,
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
    id: 'cao_west',
    name: '西路偏师',
    faction: 0,
    nodeId: 13,
    generals: [],
    units: [
      { unitType: 0, count: 100 },
      { unitType: 1, count: 100 },
      { unitType: 2, count: 60 },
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
  {
    id: 'yuan_east',
    name: '东翼偏师',
    faction: 1,
    nodeId: 9,
    generals: [],
    units: [
      { unitType: 0, count: 100 },
      { unitType: 1, count: 100 },
      { unitType: 3, count: 80 },
      { unitType: 2, count: 60 },
    ],
  },
];
