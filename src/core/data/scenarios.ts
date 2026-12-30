import type { BattleThemeId } from '../battle/BattleTerrain';
import type { CampaignEventId } from '../campaign/EventSystem';
import type { GeneralId } from './generals';
import {
  GUANDU_NODES,
  INITIAL_LEGIONS,
  INITIAL_RESOURCES,
  type InitialLegionConfig,
  type MapNodeConfig,
} from './guanduMap';
import type { Faction } from './units';

export type ScenarioId = 'guandu' | 'chibi' | 'yiling';

export const SCENARIO_ORDER: ScenarioId[] = ['guandu', 'chibi', 'yiling'];

export function isScenarioId(val: unknown): val is ScenarioId {
  return val === 'guandu' || val === 'chibi' || val === 'yiling';
}

export interface RaidUnitSpec {
  unitType: 0 | 1 | 2 | 3;
  count: number;
  maxCount: number;
}

export interface ScenarioConfig {
  id: ScenarioId;
  name: string;
  shortName: string;
  sealText: string;
  playerFactionName: string;
  enemyFactionName: string;
  enemyArmyShort: string;
  initialResources: Record<Faction, { gold: number; grain: number }>;
  nodes: MapNodeConfig[];
  initialLegions: InitialLegionConfig[];
  playerCapitalId: number;
  enemyCapitalId: number;
  frontlineNodeId: number;
  vanguardNodeId: number;
  keyDepotNodeId: number;
  fallbackNodeIds: number[];
  defaultSelectedNodeId: number;
  defaultSelectedLegionId: string;
  vanguardPlayerLegionId: string;
  vanguardEnemyLegionId: string;
  keyGarrisonLegionId: string;
  vanguardRaid: {
    title: string;
    grainCost: number;
    goldOnWin: number;
    playerGenerals: GeneralId[];
    enemyGenerals: GeneralId[];
    slainOnWin: GeneralId;
    playerUnits: RaidUnitSpec[];
    enemyUnits: RaidUnitSpec[];
    startLog: string;
    winLog: string;
    abandonLog: string;
    debuffBadge: string;
  };
  events: {
    vanguard: CampaignEventId;
    reveal: CampaignEventId;
    burn: CampaignEventId;
    vanguardTurn: number;
    revealTurn: number;
    revealLowGrain: number;
    revealLog: string;
    burnLog: string;
    burnedTag: string;
  };
  badges: {
    burned: string;
    fortified: string;
  };
  initialLog: string;
  victoryTitle: string;
  defeatTitle: string;
  victoryDesc: (turn: number) => string;
  defeatDesc: (turn: number) => string;
  nodeThemes: Record<number, BattleThemeId>;
  fortNodeIds: number[];
  pierNodeIds: number[];
}

export const CHIBI_NODES: MapNodeConfig[] = [
  {
    id: 1,
    name: '柴桑',
    x: 26,
    z: 30,
    initialOwner: 0,
    tag: '主城/粮源',
    goldIncome: 300,
    grainIncome: 180,
    neighbors: [3, 13, 16],
    isFoodSource: true,
    isCapital: true,
  },
  {
    id: 2,
    name: '赤壁',
    x: -4,
    z: 12,
    initialOwner: 0,
    tag: '南岸前哨',
    goldIncome: 120,
    grainIncome: 80,
    neighbors: [3, 5, 6, 13],
  },
  {
    id: 3,
    name: '樊口',
    x: 14,
    z: 16,
    initialOwner: 0,
    tag: '水师屯港',
    goldIncome: 160,
    grainIncome: 130,
    neighbors: [1, 2, 6, 16],
  },
  {
    id: 4,
    name: '新野',
    x: 40,
    z: -34,
    initialOwner: 1,
    tag: '北岸屯田',
    goldIncome: 150,
    grainIncome: 130,
    neighbors: [9, 11],
    initiallyHidden: true,
  },
  {
    id: 5,
    name: '汉津',
    x: -12,
    z: -12,
    initialOwner: 1,
    tag: '北岸渡口',
    goldIncome: 120,
    grainIncome: 70,
    neighbors: [2, 7, 8],
  },
  {
    id: 6,
    name: '夏口',
    x: 14,
    z: 5,
    initialOwner: 0,
    tag: '刘备水寨',
    goldIncome: 120,
    grainIncome: 90,
    neighbors: [2, 3, 8, 9],
  },
  {
    id: 7,
    name: '华容道',
    x: -24,
    z: -18,
    initialOwner: 1,
    tag: '泥沼险道',
    goldIncome: 150,
    grainIncome: 90,
    neighbors: [5, 10, 12, 15],
  },
  {
    id: 8,
    name: '乌林',
    x: 6,
    z: -20,
    initialOwner: 1,
    tag: '连环水寨',
    goldIncome: 100,
    grainIncome: 360,
    neighbors: [5, 6, 9, 10, 11],
    isFoodSource: true,
    isWuchao: true,
    initiallyHidden: true,
  },
  {
    id: 9,
    name: '江夏北',
    x: 28,
    z: -20,
    initialOwner: 1,
    tag: '江北支点',
    goldIncome: 150,
    grainIncome: 110,
    neighbors: [4, 6, 8, 11, 16],
    initiallyHidden: true,
  },
  {
    id: 10,
    name: '江陵',
    x: -10,
    z: -36,
    initialOwner: 1,
    tag: '曹军主城',
    goldIncome: 340,
    grainIncome: 180,
    neighbors: [7, 8, 11, 12],
    isCapital: true,
    initiallyHidden: true,
  },
  {
    id: 11,
    name: '襄阳',
    x: 14,
    z: -36,
    initialOwner: 1,
    tag: '荆北重镇',
    goldIncome: 200,
    grainIncome: 150,
    neighbors: [4, 8, 9, 10],
    initiallyHidden: true,
  },
  {
    id: 12,
    name: '当阳',
    x: -36,
    z: -30,
    initialOwner: 1,
    tag: '长坂险关',
    goldIncome: 140,
    grainIncome: 90,
    neighbors: [7, 10, 15],
    initiallyHidden: true,
  },
  {
    id: 13,
    name: '陆口',
    x: -22,
    z: 24,
    initialOwner: 0,
    tag: '西翼水寨',
    goldIncome: 120,
    grainIncome: 100,
    neighbors: [1, 2, 14],
  },
  {
    id: 14,
    name: '巴丘',
    x: -36,
    z: 12,
    initialOwner: null,
    tag: '洞庭渡口',
    goldIncome: 100,
    grainIncome: 80,
    neighbors: [13, 15],
  },
  {
    id: 15,
    name: '麦城',
    x: -40,
    z: -14,
    initialOwner: null,
    tag: '荆西孤城',
    goldIncome: 100,
    grainIncome: 70,
    neighbors: [7, 12, 14],
  },
  {
    id: 16,
    name: '武昌',
    x: 34,
    z: 8,
    initialOwner: null,
    tag: '江东船坞',
    goldIncome: 150,
    grainIncome: 110,
    neighbors: [1, 3, 9],
  },
];

export const CHIBI_INITIAL_LEGIONS: InitialLegionConfig[] = [
  {
    id: 'sun_main',
    name: '周瑜水师',
    faction: 0,
    nodeId: 2,
    generals: ['zhouyu', 'huanggai'],
    units: [
      { unitType: 0, count: 100 },
      { unitType: 0, count: 100 },
      { unitType: 1, count: 100 },
      { unitType: 3, count: 80 },
      { unitType: 3, count: 80 },
      { unitType: 2, count: 60 },
    ],
  },
  {
    id: 'liu_xiakou',
    name: '刘备前军',
    faction: 0,
    nodeId: 6,
    generals: ['zhugeliang', 'zhaoyun'],
    units: [
      { unitType: 0, count: 100 },
      { unitType: 1, count: 100 },
      { unitType: 2, count: 60 },
      { unitType: 3, count: 80 },
    ],
  },
  {
    id: 'sun_west',
    name: '程普左翼',
    faction: 0,
    nodeId: 13,
    generals: [],
    units: [
      { unitType: 0, count: 100 },
      { unitType: 1, count: 100 },
      { unitType: 3, count: 80 },
    ],
  },
  {
    id: 'cao_hanjin',
    name: '汉津水师',
    faction: 1,
    nodeId: 5,
    generals: ['caimao', 'xuhuang'],
    units: [
      { unitType: 0, count: 100 },
      { unitType: 1, count: 100 },
      { unitType: 2, count: 60 },
      { unitType: 3, count: 80 },
      { unitType: 3, count: 80 },
    ],
  },
  {
    id: 'cao_huarong',
    name: '华容主力',
    faction: 1,
    nodeId: 7,
    generals: ['caoren', 'xiahoudun'],
    units: [
      { unitType: 0, count: 100 },
      { unitType: 0, count: 100 },
      { unitType: 1, count: 100 },
      { unitType: 1, count: 100 },
      { unitType: 2, count: 60 },
      { unitType: 3, count: 80 },
    ],
  },
  {
    id: 'cao_wulin',
    name: '乌林水寨',
    faction: 1,
    nodeId: 8,
    generals: [],
    units: [
      { unitType: 0, count: 100 },
      { unitType: 0, count: 100 },
    ],
  },
  {
    id: 'cao_east',
    name: '江北偏师',
    faction: 1,
    nodeId: 11,
    generals: [],
    units: [
      { unitType: 0, count: 100 },
      { unitType: 1, count: 100 },
      { unitType: 2, count: 60 },
      { unitType: 3, count: 80 },
    ],
  },
];

export const YILING_NODES: MapNodeConfig[] = [
  {
    id: 1,
    name: '白帝城',
    x: -34,
    z: 28,
    initialOwner: 0,
    tag: '主城/粮源',
    goldIncome: 300,
    grainIncome: 180,
    neighbors: [3, 13],
    isFoodSource: true,
    isCapital: true,
  },
  {
    id: 2,
    name: '猇亭',
    x: 0,
    z: 14,
    initialOwner: 0,
    tag: '连营前哨',
    goldIncome: 120,
    grainIncome: 80,
    neighbors: [3, 5, 6, 14],
  },
  {
    id: 3,
    name: '秭归',
    x: -16,
    z: 22,
    initialOwner: 0,
    tag: '蜀汉屯粮',
    goldIncome: 160,
    grainIncome: 130,
    neighbors: [1, 2, 14],
  },
  {
    id: 4,
    name: '孱陵',
    x: 36,
    z: 8,
    initialOwner: null,
    tag: '东翼渡口',
    goldIncome: 130,
    grainIncome: 100,
    neighbors: [6, 9],
  },
  {
    id: 5,
    name: '夷陵',
    x: -6,
    z: -16,
    initialOwner: 1,
    tag: '吴军防线',
    goldIncome: 150,
    grainIncome: 90,
    neighbors: [2, 7, 8, 10, 14],
  },
  {
    id: 6,
    name: '夷道',
    x: 20,
    z: 10,
    initialOwner: 0,
    tag: '南岸先锋',
    goldIncome: 120,
    grainIncome: 90,
    neighbors: [2, 4, 8],
  },
  {
    id: 7,
    name: '石门',
    x: -28,
    z: -18,
    initialOwner: 1,
    tag: '西林要冲',
    goldIncome: 130,
    grainIncome: 80,
    neighbors: [5, 10, 12, 13],
  },
  {
    id: 8,
    name: '猇亭北营',
    x: 14,
    z: -22,
    initialOwner: 1,
    tag: '核心粮囤',
    goldIncome: 100,
    grainIncome: 350,
    neighbors: [5, 6, 9, 10, 11],
    isFoodSource: true,
    isWuchao: true,
    initiallyHidden: true,
  },
  {
    id: 9,
    name: '公安',
    x: 34,
    z: -24,
    initialOwner: 1,
    tag: '江陵侧翼',
    goldIncome: 160,
    grainIncome: 120,
    neighbors: [4, 8, 11],
    initiallyHidden: true,
  },
  {
    id: 10,
    name: '江陵',
    x: -8,
    z: -36,
    initialOwner: 1,
    tag: '吴军主城',
    goldIncome: 340,
    grainIncome: 180,
    neighbors: [5, 7, 8, 11, 12],
    isCapital: true,
    initiallyHidden: true,
  },
  {
    id: 11,
    name: '枝江',
    x: 16,
    z: -36,
    initialOwner: 1,
    tag: '东路农镇',
    goldIncome: 180,
    grainIncome: 140,
    neighbors: [8, 9, 10],
    initiallyHidden: true,
  },
  {
    id: 12,
    name: '当阳',
    x: -34,
    z: -32,
    initialOwner: 1,
    tag: '北隘重镇',
    goldIncome: 140,
    grainIncome: 100,
    neighbors: [7, 10],
    initiallyHidden: true,
  },
  {
    id: 13,
    name: '巫峡',
    x: -38,
    z: 12,
    initialOwner: 0,
    tag: '峡谷险隘',
    goldIncome: 110,
    grainIncome: 90,
    neighbors: [1, 7, 14],
  },
  {
    id: 14,
    name: '马鞍山',
    x: -18,
    z: 8,
    initialOwner: null,
    tag: '密林高地',
    goldIncome: 110,
    grainIncome: 80,
    neighbors: [2, 3, 5, 13],
  },
];

export const YILING_INITIAL_LEGIONS: InitialLegionConfig[] = [
  {
    id: 'shu_main',
    name: '刘备中军',
    faction: 0,
    nodeId: 2,
    generals: ['liubei', 'zhangfei'],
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
    id: 'shu_vanguard',
    name: '夷道先锋',
    faction: 0,
    nodeId: 6,
    generals: ['zhaoyun'],
    units: [
      { unitType: 0, count: 100 },
      { unitType: 2, count: 60 },
      { unitType: 2, count: 60 },
      { unitType: 3, count: 80 },
    ],
  },
  {
    id: 'shu_west',
    name: '巫峡偏师',
    faction: 0,
    nodeId: 13,
    generals: [],
    units: [
      { unitType: 0, count: 100 },
      { unitType: 1, count: 100 },
      { unitType: 3, count: 80 },
    ],
  },
  {
    id: 'wu_yiling',
    name: '夷陵大营',
    faction: 1,
    nodeId: 5,
    generals: ['luxun'],
    units: [
      { unitType: 0, count: 100 },
      { unitType: 1, count: 100 },
      { unitType: 3, count: 80 },
      { unitType: 3, count: 80 },
      { unitType: 2, count: 60 },
    ],
  },
  {
    id: 'wu_shimen',
    name: '石门守军',
    faction: 1,
    nodeId: 7,
    generals: ['lvmeng'],
    units: [
      { unitType: 0, count: 100 },
      { unitType: 0, count: 100 },
      { unitType: 1, count: 100 },
      { unitType: 2, count: 60 },
    ],
  },
  {
    id: 'wu_depot',
    name: '北营粮卫',
    faction: 1,
    nodeId: 8,
    generals: [],
    units: [
      { unitType: 0, count: 100 },
      { unitType: 0, count: 100 },
    ],
  },
  {
    id: 'wu_east',
    name: '枝江偏师',
    faction: 1,
    nodeId: 11,
    generals: [],
    units: [
      { unitType: 0, count: 100 },
      { unitType: 1, count: 100 },
      { unitType: 2, count: 60 },
      { unitType: 3, count: 80 },
    ],
  },
];

export const SCENARIOS: Record<ScenarioId, ScenarioConfig> = {
  guandu: {
    id: 'guandu',
    name: '官渡之战',
    shortName: '官渡',
    sealText: '官渡',
    playerFactionName: '曹操',
    enemyFactionName: '袁绍',
    enemyArmyShort: '袁军',
    initialResources: INITIAL_RESOURCES,
    nodes: GUANDU_NODES,
    initialLegions: INITIAL_LEGIONS,
    playerCapitalId: 1,
    enemyCapitalId: 10,
    frontlineNodeId: 2,
    vanguardNodeId: 6,
    keyDepotNodeId: 8,
    fallbackNodeIds: [2, 1, 3, 6],
    defaultSelectedNodeId: 2,
    defaultSelectedLegionId: 'cao_main',
    vanguardPlayerLegionId: 'cao_baima',
    vanguardEnemyLegionId: 'yuan_yanjin',
    keyGarrisonLegionId: 'yuan_wuchao',
    vanguardRaid: {
      title: '白马解围突袭战',
      grainCost: 100,
      goldOnWin: 0,
      playerGenerals: ['zhangliao', 'caocao'],
      enemyGenerals: ['yanliang'],
      slainOnWin: 'yanliang',
      playerUnits: [
        { unitType: 2, count: 60, maxCount: 60 },
        { unitType: 2, count: 60, maxCount: 60 },
        { unitType: 0, count: 100, maxCount: 100 },
        { unitType: 3, count: 80, maxCount: 80 },
      ],
      enemyUnits: [
        { unitType: 0, count: 100, maxCount: 100 },
        { unitType: 1, count: 100, maxCount: 100 },
        { unitType: 2, count: 60, maxCount: 60 },
      ],
      startLog: '白马轻骑突袭展开！获胜可斩杀颜良！',
      winLog: '白马突袭大胜！斩杀颜良，袁军 3 回合士气 -15！',
      abandonLog: '弃白马退守官渡：获 +200 钱、+150 粮，官渡城防强化！',
      debuffBadge: '袁军丧将',
    },
    events: {
      vanguard: 'baima',
      reveal: 'xuyou',
      burn: 'wuchao',
      vanguardTurn: 3,
      revealTurn: 7,
      revealLowGrain: 150,
      revealLog: '许攸献策：乌巢迷雾掀开，仅两队步卒守备！',
      burnLog: '火烧乌巢大获成功，袁军永久断粮！',
      burnedTag: '焦土废墟',
    },
    badges: {
      burned: '乌巢已焚',
      fortified: '官渡固守',
    },
    initialLog: '建安五年，曹袁两军对峙官渡。请点选蓝方军团行军或攻伐。',
    victoryTitle: '官渡大捷',
    defeatTitle: '败退许昌',
    victoryDesc: (turn) => `历经 ${turn} 回合运筹帷幄，曹军终破袁绍，平定河北指日可待！`,
    defeatDesc: (turn) => `第 ${turn} 回合大势已去，整顿兵马后再图官渡。`,
    nodeThemes: {
      1: 'fortress',
      2: 'fortress',
      4: 'river_ford',
      5: 'river_ford',
      6: 'river_ford',
      8: 'wuchao_night',
      10: 'fortress',
      13: 'river_ford',
      14: 'fortress',
      15: 'fortress',
      17: 'river_ford',
    },
    fortNodeIds: [2, 7, 14, 15],
    pierNodeIds: [4, 5, 6, 13, 17],
  },
  chibi: {
    id: 'chibi',
    name: '赤壁前哨',
    shortName: '赤壁',
    sealText: '赤壁',
    playerFactionName: '孙刘',
    enemyFactionName: '曹操',
    enemyArmyShort: '曹军',
    initialResources: {
      0: { gold: 640, grain: 420 },
      1: { gold: 1200, grain: 900 },
    },
    nodes: CHIBI_NODES,
    initialLegions: CHIBI_INITIAL_LEGIONS,
    playerCapitalId: 1,
    enemyCapitalId: 10,
    frontlineNodeId: 2,
    vanguardNodeId: 6,
    keyDepotNodeId: 8,
    fallbackNodeIds: [2, 1, 3, 13],
    defaultSelectedNodeId: 2,
    defaultSelectedLegionId: 'sun_main',
    vanguardPlayerLegionId: 'liu_xiakou',
    vanguardEnemyLegionId: 'cao_hanjin',
    keyGarrisonLegionId: 'cao_wulin',
    vanguardRaid: {
      title: '草船借箭江雾战',
      grainCost: 80,
      goldOnWin: 200,
      playerGenerals: ['zhouyu', 'zhugeliang'],
      enemyGenerals: ['caimao'],
      slainOnWin: 'caimao',
      playerUnits: [
        { unitType: 3, count: 80, maxCount: 80 },
        { unitType: 3, count: 80, maxCount: 80 },
        { unitType: 0, count: 100, maxCount: 100 },
        { unitType: 2, count: 60, maxCount: 60 },
      ],
      enemyUnits: [
        { unitType: 0, count: 100, maxCount: 100 },
        { unitType: 1, count: 100, maxCount: 100 },
        { unitType: 3, count: 80, maxCount: 80 },
      ],
      startLog: '雾夜借箭展开！获胜可斩蔡瑁并获 +200 钱币！',
      winLog: '借箭大胜！斩杀蔡瑁，获 +200 钱，曹军 3 回合士气 -15！',
      abandonLog: '弃夏口退守赤壁：获 +200 钱、+150 粮，赤壁城防强化！',
      debuffBadge: '曹军丧将',
    },
    events: {
      vanguard: 'chibi_arrows',
      reveal: 'chibi_wind',
      burn: 'chibi_fire',
      vanguardTurn: 3,
      revealTurn: 6,
      revealLowGrain: 150,
      revealLog: '东南风起：乌林连环水寨迷雾掀开，仅两队守军！',
      burnLog: '火烧连营大获成功，曹军永久断粮！',
      burnedTag: '焚毁水寨',
    },
    badges: {
      burned: '乌林已焚',
      fortified: '赤壁固守',
    },
    initialLog: '建安十三年，孙刘联军隔江对峙曹军。请点选蓝方水师出击。',
    victoryTitle: '赤壁大捷',
    defeatTitle: '败退柴桑',
    victoryDesc: (turn) => `历经 ${turn} 回合鏖战，孙刘联军火破连营，三分天下局势已定！`,
    defeatDesc: (turn) => `第 ${turn} 回合江防失守，重整水师再战赤壁。`,
    nodeThemes: {
      1: 'fortress',
      2: 'river_ford',
      3: 'river_ford',
      4: 'plains',
      5: 'river_ford',
      6: 'river_ford',
      7: 'plains',
      8: 'wuchao_night',
      9: 'plains',
      10: 'fortress',
      11: 'fortress',
      12: 'fortress',
      13: 'river_ford',
      14: 'river_ford',
      15: 'fortress',
      16: 'river_ford',
    },
    fortNodeIds: [2, 12, 15],
    pierNodeIds: [3, 5, 6, 13, 14, 16],
  },
  yiling: {
    id: 'yiling',
    name: '夷陵之战',
    shortName: '夷陵',
    sealText: '夷陵',
    playerFactionName: '蜀汉',
    enemyFactionName: '东吴',
    enemyArmyShort: '吴军',
    initialResources: {
      0: { gold: 620, grain: 420 },
      1: { gold: 1150, grain: 880 },
    },
    nodes: YILING_NODES,
    initialLegions: YILING_INITIAL_LEGIONS,
    playerCapitalId: 1,
    enemyCapitalId: 10,
    frontlineNodeId: 2,
    vanguardNodeId: 6,
    keyDepotNodeId: 8,
    fallbackNodeIds: [2, 3, 1, 13],
    defaultSelectedNodeId: 2,
    defaultSelectedLegionId: 'shu_main',
    vanguardPlayerLegionId: 'shu_vanguard',
    vanguardEnemyLegionId: 'wu_yiling',
    keyGarrisonLegionId: 'wu_depot',
    vanguardRaid: {
      title: '夷道林间奇袭战',
      grainCost: 90,
      goldOnWin: 200,
      playerGenerals: ['zhaoyun', 'zhangfei'],
      enemyGenerals: ['luxun'],
      slainOnWin: 'luxun',
      playerUnits: [
        { unitType: 2, count: 60, maxCount: 60 },
        { unitType: 2, count: 60, maxCount: 60 },
        { unitType: 0, count: 100, maxCount: 100 },
        { unitType: 3, count: 80, maxCount: 80 },
      ],
      enemyUnits: [
        { unitType: 0, count: 100, maxCount: 100 },
        { unitType: 1, count: 100, maxCount: 100 },
        { unitType: 3, count: 80, maxCount: 80 },
      ],
      startLog: '夷道奇袭展开！获胜可重创陆逊并获 +200 钱币！',
      winLog: '奇袭大胜！重创陆逊，获 +200 钱，吴军 3 回合士气 -15！',
      abandonLog: '弃夷道退守猇亭：获 +200 钱、+150 粮，猇亭壁垒强化！',
      debuffBadge: '吴军受挫',
    },
    events: {
      vanguard: 'yiling_camp',
      reveal: 'yiling_heat',
      burn: 'yiling_fire',
      vanguardTurn: 3,
      revealTurn: 6,
      revealLowGrain: 150,
      revealLog: '盛夏移林：猇亭北营迷雾掀开，仅两队步卒守备！',
      burnLog: '火烧连营大获成功，吴军永久断粮！',
      burnedTag: '焦土北营',
    },
    badges: {
      burned: '北营已焚',
      fortified: '猇亭固守',
    },
    initialLog: '章武二年，蜀汉挥师出峡。请点选蓝方军团向夷陵进发。',
    victoryTitle: '夷陵大捷',
    defeatTitle: '退保白帝',
    victoryDesc: (turn) => `历经 ${turn} 回合苦战，蜀汉大破东吴，荆州重归掌中！`,
    defeatDesc: (turn) => `第 ${turn} 回合军势受挫，整顿士卒再出巫峡。`,
    nodeThemes: {
      1: 'fortress',
      2: 'plains',
      3: 'plains',
      4: 'river_ford',
      5: 'plains',
      6: 'river_ford',
      7: 'plains',
      8: 'wuchao_night',
      9: 'plains',
      10: 'fortress',
      11: 'plains',
      12: 'fortress',
      13: 'fortress',
      14: 'plains',
    },
    fortNodeIds: [2, 12, 13],
    pierNodeIds: [4, 6, 9],
  },
};

export function getScenarioConfig(id: ScenarioId): ScenarioConfig {
  return SCENARIOS[id] ?? SCENARIOS.guandu;
}
