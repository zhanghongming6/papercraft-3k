import type { FormationType, UnitType } from './units';

export interface FormationConfig {
  id: FormationType;
  name: string;
  shortDesc: string;
  allowedUnits: UnitType[];
  speedMult: number;
  armorMult: number;
  chargeMult: number;
  shieldBlockOverride: number | null;
  spacingMult: number;
  immuneFrontKnockback: boolean;
  immuneCavalryKnockback: boolean;
  antiCavalryMult: number;
  arrowRadiusMult: number;
}

export const FORMATION_CONFIGS: Record<FormationType, FormationConfig> = {
  normal: {
    id: 'normal',
    name: '常阵',
    shortDesc: '均衡阵型',
    allowedUnits: [0, 1, 2, 3],
    speedMult: 1.0,
    armorMult: 1.0,
    chargeMult: 1.0,
    shieldBlockOverride: null,
    spacingMult: 1.0,
    immuneFrontKnockback: false,
    immuneCavalryKnockback: false,
    antiCavalryMult: 1.0,
    arrowRadiusMult: 1.0,
  },
  shield_wall: {
    id: 'shield_wall',
    name: '龟甲阵',
    shortDesc: '盾挡85%·防击退',
    allowedUnits: [0],
    speedMult: 0.3,
    armorMult: 1.35,
    chargeMult: 0.2,
    shieldBlockOverride: 0.85,
    spacingMult: 0.8,
    immuneFrontKnockback: true,
    immuneCavalryKnockback: false,
    antiCavalryMult: 1.0,
    arrowRadiusMult: 1.0,
  },
  spear_brace: {
    id: 'spear_brace',
    name: '拒马阵',
    shortDesc: '静止·反骑×3',
    allowedUnits: [1],
    speedMult: 0.0,
    armorMult: 1.25,
    chargeMult: 0.0,
    shieldBlockOverride: null,
    spacingMult: 0.85,
    immuneFrontKnockback: false,
    immuneCavalryKnockback: true,
    antiCavalryMult: 3.0,
    arrowRadiusMult: 1.0,
  },
  wedge: {
    id: 'wedge',
    name: '锋矢阵',
    shortDesc: '冲锋×1.5·破阵',
    allowedUnits: [2],
    speedMult: 1.1,
    armorMult: 0.75,
    chargeMult: 1.5,
    shieldBlockOverride: null,
    spacingMult: 0.9,
    immuneFrontKnockback: false,
    immuneCavalryKnockback: false,
    antiCavalryMult: 1.0,
    arrowRadiusMult: 1.0,
  },
  loose: {
    id: 'loose',
    name: '散阵',
    shortDesc: '避箭-40%',
    allowedUnits: [0, 1, 2, 3],
    speedMult: 1.0,
    armorMult: 0.8,
    chargeMult: 0.7,
    shieldBlockOverride: null,
    spacingMult: 2.0,
    immuneFrontKnockback: false,
    immuneCavalryKnockback: false,
    antiCavalryMult: 1.0,
    arrowRadiusMult: 0.6,
  },
};

export const FORMATION_ORDER: FormationType[] = [
  'normal',
  'shield_wall',
  'spear_brace',
  'wedge',
  'loose',
];

export function isFormationAllowed(formation: FormationType, unitType: UnitType): boolean {
  const allowed = FORMATION_CONFIGS[formation].allowedUnits;
  for (let i = 0; i < allowed.length; i++) {
    if (allowed[i] === unitType) return true;
  }
  return false;
}
