// 순수 시뮬레이션: 대장간 장비 정련 강화(+1~+3 · 파괴 없음) 및 +3 몬스터 재료 특성 각인(7종).
// 브라우저 DOM이나 비결정적 난수/시각에 의존하지 않는 순수 함수 모듈.
import type { Item } from './types';

export const ENHANCE_MAX = 3;

export type ForgeCategory = 'weapon' | 'armor' | 'accessory';

export type InfusionId =
  | 'goblinGear'
  | 'rottenBone'
  | 'venomGland'
  | 'wraithEssence'
  | 'orcFang'
  | 'cursedPlate'
  | 'crimsonCrystal';

export const INFUSION_IDS: readonly InfusionId[] = [
  'goblinGear',
  'rottenBone',
  'venomGland',
  'wraithEssence',
  'orcFang',
  'cursedPlate',
  'crimsonCrystal',
];

export function isInfusionId(v: unknown): v is InfusionId {
  return typeof v === 'string' && (INFUSION_IDS as readonly string[]).includes(v);
}

export interface InfusionDef {
  id: InfusionId;
  name: string;
  short: string;
  materialName: string;
  color: string;
  desc: string;
  gold: number;
  matCount: number;
  atkSpdPct?: number;
  judgeMs?: number;
  poisePct?: number;
  critPct?: number;
  debuffDurPct?: number;
  debuffResPct?: number;
  evadePct?: number;
  cdrPct?: number;
  powerPct?: number;
  counterPct?: number;
  armorPct?: number;
  hp?: number;
  killHealPct?: number;
  luck?: number;
}

export const INFUSIONS: Record<InfusionId, InfusionDef> = {
  goblinGear: {
    id: 'goblinGear',
    name: '톱니 각인',
    short: '톱니',
    materialName: '고블린 톱니',
    color: '#d8b464',
    desc: '행동 속도 +4% · 판정 여유 +8ms',
    gold: 450,
    matCount: 3,
    atkSpdPct: 4,
    judgeMs: 8,
  },
  rottenBone: {
    id: 'rottenBone',
    name: '백골 각인',
    short: '백골',
    materialName: '부패한 뼈',
    color: '#d8d0bc',
    desc: '무력화 피해 +8% · 그로기 치명타 +8%',
    gold: 450,
    matCount: 3,
    poisePct: 8,
    critPct: 8,
  },
  venomGland: {
    id: 'venomGland',
    name: '맹독 각인',
    short: '맹독',
    materialName: '독샘',
    color: '#7ee07a',
    desc: '주는 상태이상 지속 +12% · 받는 상태이상 지속 -8%',
    gold: 450,
    matCount: 3,
    debuffDurPct: 12,
    debuffResPct: 8,
  },
  wraithEssence: {
    id: 'wraithEssence',
    name: '망령 각인',
    short: '망령',
    materialName: '망령의 정수',
    color: '#88d8ff',
    desc: '회피 +3%p · 쿨타임 감소 +4%',
    gold: 500,
    matCount: 3,
    evadePct: 3,
    cdrPct: 4,
  },
  orcFang: {
    id: 'orcFang',
    name: '송곳니 각인',
    short: '송곳니',
    materialName: '오크 송곳니',
    color: '#ff9a5a',
    desc: '주는 피해 +4% · 반격 피해 +10%',
    gold: 500,
    matCount: 3,
    powerPct: 4,
    counterPct: 10,
  },
  cursedPlate: {
    id: 'cursedPlate',
    name: '저주철 각인',
    short: '저주철',
    materialName: '저주받은 철편',
    color: '#b89cff',
    desc: '받는 피해 감소 +2% · 최대 체력 +12',
    gold: 550,
    matCount: 3,
    armorPct: 2,
    hp: 12,
  },
  crimsonCrystal: {
    id: 'crimsonCrystal',
    name: '선혈 각인',
    short: '선혈',
    materialName: '핏빛 결정',
    color: '#ff6a82',
    desc: '처치 시 최대 체력 +2% 회복 · 행운 +25',
    gold: 600,
    matCount: 3,
    killHealPct: 2,
    luck: 25,
  },
};

export function enhanceLevelOf(item: Pick<Item, 'enhance'>): number {
  const n = item.enhance ?? 0;
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(ENHANCE_MAX, Math.floor(n));
}

export function infusionOf(item: Pick<Item, 'enhance' | 'infusion'>): InfusionDef | null {
  if (enhanceLevelOf(item) < ENHANCE_MAX) return null;
  if (item.infusion === undefined || !isInfusionId(item.infusion)) return null;
  return INFUSIONS[item.infusion];
}

export function forgeCategoryOfSlot(slot: string): ForgeCategory | null {
  if (slot === 'weapon') return 'weapon';
  if (slot === 'head' || slot === 'chest' || slot === 'legs' || slot === 'feet' || slot === 'hands' || slot === 'cloak') {
    return 'armor';
  }
  if (slot === 'ring' || slot === 'neck') return 'accessory';
  return null;
}

export function enhanceEffectText(cat: ForgeCategory, level: number): string {
  if (level <= 0) return '없음';
  if (cat === 'weapon') return `기본 피해 +${level}`;
  if (cat === 'armor') return `받는 피해 감소 +${level}%`;
  return `고유 스탯 +${level}`;
}

export interface EnhanceStepCost {
  nextLevel: 1 | 2 | 3;
  gold: number;
  mats: Partial<Record<string, number>>;
  baseChancePct: number;
}

export function enhanceSuccessChance(nextLevel: number, anvilLevel: number): number {
  if (nextLevel <= 2) return 100;
  const lv = Math.max(0, Math.min(5, Math.floor(anvilLevel)));
  return Math.min(95, 55 + lv * 7);
}

export function enhanceStepCost(slot: string, material: string | null, currentLevel: number): EnhanceStepCost | null {
  const cat = forgeCategoryOfSlot(slot);
  if (cat === null || currentLevel < 0 || currentLevel >= ENHANCE_MAX) return null;
  const baseMat =
    cat === 'weapon'
      ? 'ironScrap'
      : cat === 'accessory'
        ? 'arcaneDust'
        : material === 'plate'
          ? 'ironScrap'
          : material === 'leather'
            ? 'toughLeather'
            : 'arcaneDust';
  const monMat =
    cat === 'weapon'
      ? 'goblinGear'
      : cat === 'accessory'
        ? 'crimsonCrystal'
        : material === 'plate'
          ? 'cursedPlate'
          : material === 'leather'
            ? 'orcFang'
            : 'wraithEssence';
  if (currentLevel === 0) {
    return { nextLevel: 1, gold: 150, mats: { [baseMat]: 2 }, baseChancePct: 100 };
  }
  if (currentLevel === 1) {
    return { nextLevel: 2, gold: 350, mats: { [baseMat]: 4, [monMat]: 1 }, baseChancePct: 100 };
  }
  return { nextLevel: 3, gold: 700, mats: { [baseMat]: 6, [monMat]: 2 }, baseChancePct: 55 };
}
