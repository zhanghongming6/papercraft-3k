export type CampaignEventId =
  | 'baima'
  | 'xuyou'
  | 'wuchao'
  | 'chibi_arrows'
  | 'chibi_wind'
  | 'chibi_fire';

export interface CampaignEventChoice {
  id: string;
  label: string;
  desc: string;
}

export interface CampaignEventModalData {
  id: CampaignEventId;
  title: string;
  subtitle: string;
  body: string;
  choices: CampaignEventChoice[];
  fireEffect?: boolean;
}

export function createBaimaEvent(): CampaignEventModalData {
  return {
    id: 'baima',
    title: '白马解围',
    subtitle: '建安五年 · 建功延津',
    body: '袁绍遣大将颜良围攻白马，前哨危殆！军师建言声东击西，以轻骑奇袭颜良中军；或暂避锋芒、收拢兵力固守官渡。',
    choices: [
      {
        id: 'raid',
        label: '轻骑突袭',
        desc: '消耗 100 粮草，立即触发白马精锐骑兵突袭战；获胜可斩杀颜良（袁军 3 回合士气 -15）。',
      },
      {
        id: 'abandon',
        label: '弃白马守官渡',
        desc: '让出白马并将守军撤回官渡，获 +200 钱币、+150 粮草，官渡城防永久强化（守军士气 +10）。',
      },
    ],
  };
}

export function createXuyouEvent(): CampaignEventModalData {
  return {
    id: 'xuyou',
    title: '许攸来投',
    subtitle: '天赐良机 · 破局关键',
    body: '袁绍谋士许攸深夜投奔曹营，献上绝密军情：「袁军粮草尽囤乌巢，守备空虚，仅两队步卒看守！」宣纸迷雾骤然掀开。',
    choices: [
      {
        id: 'ack',
        label: '厚赏许攸，图谋乌巢',
        desc: '乌巢据点迷雾掀开，显露其守军配置。',
      },
    ],
  };
}

export function createWuchaoBurnedEvent(): CampaignEventModalData {
  return {
    id: 'wuchao',
    title: '火烧乌巢',
    subtitle: '奇袭得手 · 袁军震怖',
    body: '冲天纸火吞没乌巢粮囤，袁绍军粮道尽断、全军哗然！自此袁军永久断粮且战斗士气上限 -30，全面转为防守收缩。',
    fireEffect: true,
    choices: [
      {
        id: 'ack',
        label: '乘胜追击，平定河北',
        desc: '袁绍军粮草产出归零，全军永久断粮并士气大崩。',
      },
    ],
  };
}

export function createChibiArrowsEvent(): CampaignEventModalData {
  return {
    id: 'chibi_arrows',
    title: '草船借箭',
    subtitle: '建安十三年 · 雾锁大江',
    body: '大雾弥江，曹军水师戒备森严！趁夜泛舟江心诱敌发矢，或收拢兵力固守赤壁防线。',
    choices: [
      {
        id: 'raid',
        label: '雾夜借箭',
        desc: '消耗 80 粮草，触发夏口江雾奇袭；获胜可斩蔡瑁并获 +200 钱币。',
      },
      {
        id: 'abandon',
        label: '收拢守赤壁',
        desc: '弃夏口退守赤壁，获 +200 钱币、+150 粮草，赤壁城防强化（守军士气 +10）。',
      },
    ],
  };
}

export function createChibiWindEvent(): CampaignEventModalData {
  return {
    id: 'chibi_wind',
    title: '借东风',
    subtitle: '七星祭风 · 破敌良机',
    body: '东南风骤起，江面雾散！探马回报曹军连环战船尽泊乌林，守备空虚，正是火攻良机。',
    choices: [
      {
        id: 'ack',
        label: '东风大起，图谋乌林',
        desc: '乌林连环水寨迷雾掀开，显露其守军配置。',
      },
    ],
  };
}

export function createChibiFireEvent(): CampaignEventModalData {
  return {
    id: 'chibi_fire',
    title: '火烧连营',
    subtitle: '东南风起 · 赤壁烈焰',
    body: '火船直插乌林连环寨，烈焰映红半壁长江！自此曹军永久断粮、士气大崩，全面收缩江陵。',
    fireEffect: true,
    choices: [
      {
        id: 'ack',
        label: '乘胜追击，直取江陵',
        desc: '曹军粮草产出归零，全军永久断粮并士气大崩。',
      },
    ],
  };
}

export function createScenarioEvent(id: CampaignEventId): CampaignEventModalData {
  switch (id) {
    case 'baima':
      return createBaimaEvent();
    case 'xuyou':
      return createXuyouEvent();
    case 'wuchao':
      return createWuchaoBurnedEvent();
    case 'chibi_arrows':
      return createChibiArrowsEvent();
    case 'chibi_wind':
      return createChibiWindEvent();
    case 'chibi_fire':
      return createChibiFireEvent();
  }
}
