export type CampaignEventId = 'baima' | 'xuyou' | 'wuchao';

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
