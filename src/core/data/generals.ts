import type { Faction } from './units';

export type GeneralId =
  | 'caocao'
  | 'zhangliao'
  | 'guojia'
  | 'xuchu'
  | 'yuanshao'
  | 'yanliang'
  | 'wenchou'
  | 'zhanghe';

export interface GeneralConfig {
  id: GeneralId;
  name: string;
  shortName: string;
  faction: Faction;
  hp: number;
  atk: number;
  armor: number;
  speed: number;
  skillName: string;
  skillDesc: string;
  cooldown: number;
  range: number;
  radius: number;
  duration: number;
}

export const GENERAL_CONFIGS: Record<GeneralId, GeneralConfig> = {
  caocao: {
    id: 'caocao',
    name: '曹操',
    shortName: '曹',
    faction: 0,
    hp: 1200,
    atk: 45,
    armor: 80,
    speed: 8.5,
    skillName: '魏武号令',
    skillDesc: '30m内己方恢复+25士气并解除溃逃',
    cooldown: 45,
    range: 0,
    radius: 30,
    duration: 0,
  },
  zhangliao: {
    id: 'zhangliao',
    name: '张辽',
    shortName: '辽',
    faction: 0,
    hp: 1450,
    atk: 68,
    armor: 85,
    speed: 10.0,
    skillName: '威震逍遥',
    skillDesc: '20m内骑兵10秒移速+30%、冲锋×1.8',
    cooldown: 40,
    range: 0,
    radius: 20,
    duration: 10,
  },
  guojia: {
    id: 'guojia',
    name: '郭嘉',
    shortName: '嘉',
    faction: 0,
    hp: 850,
    atk: 25,
    armor: 40,
    speed: 7.5,
    skillName: '十胜火计',
    skillDesc: '45m内10m火区8秒，15/s无视护甲并-20士气',
    cooldown: 50,
    range: 45,
    radius: 10,
    duration: 8,
  },
  xuchu: {
    id: 'xuchu',
    name: '许褚',
    shortName: '褚',
    faction: 0,
    hp: 1800,
    atk: 75,
    armor: 95,
    speed: 7.8,
    skillName: '虎痴狂袭',
    skillDesc: '10m内敌军造成60范围伤害并强制击飞',
    cooldown: 35,
    range: 0,
    radius: 10,
    duration: 0,
  },
  yuanshao: {
    id: 'yuanshao',
    name: '袁绍',
    shortName: '袁',
    faction: 1,
    hp: 1150,
    atk: 42,
    armor: 75,
    speed: 8.2,
    skillName: '四世三公',
    skillDesc: '35m内己方12秒近战攻击+20%',
    cooldown: 45,
    range: 0,
    radius: 35,
    duration: 12,
  },
  yanliang: {
    id: 'yanliang',
    name: '颜良',
    shortName: '颜',
    faction: 1,
    hp: 1650,
    atk: 78,
    armor: 85,
    speed: 9.5,
    skillName: '勇冠三军',
    skillDesc: '单挑伤害+30%，并击飞周围敌兵',
    cooldown: 35,
    range: 0,
    radius: 8,
    duration: 12,
  },
  wenchou: {
    id: 'wenchou',
    name: '文丑',
    shortName: '文',
    faction: 1,
    hp: 1600,
    atk: 72,
    armor: 80,
    speed: 9.8,
    skillName: '突骑破阵',
    skillDesc: '25m内骑兵10秒冲锋加成+50%',
    cooldown: 40,
    range: 0,
    radius: 25,
    duration: 10,
  },
  zhanghe: {
    id: 'zhanghe',
    name: '张郃',
    shortName: '郃',
    faction: 1,
    hp: 1400,
    atk: 62,
    armor: 90,
    speed: 8.8,
    skillName: '巧变固守',
    skillDesc: '25m内己方步兵12秒护甲+40%',
    cooldown: 40,
    range: 0,
    radius: 25,
    duration: 12,
  },
};

export const CAO_GENERAL_IDS: GeneralId[] = ['caocao', 'zhangliao', 'guojia', 'xuchu'];
export const YUAN_GENERAL_IDS: GeneralId[] = ['yuanshao', 'yanliang', 'wenchou', 'zhanghe'];
