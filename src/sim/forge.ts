// 순수 시뮬레이션: 대장간 장비 정련 강화(+1~+3 · 파괴 없음) 및 +3 몬스터 재료 특성 각인(8종).
// 브라우저 DOM이나 비결정적 난수/시각에 의존하지 않는 순수 함수 모듈.
import type { Item, Rarity } from './types';

export const ENHANCE_MAX = 3;

export type ForgeCategory = 'weapon' | 'armor' | 'accessory';

export type InfusionId =
  | 'goblinGear'
  | 'rottenBone'
  | 'venomGland'
  | 'wraithEssence'
  | 'orcFang'
  | 'cursedPlate'
  | 'crimsonCrystal'
  | 'infernoEmber';

export const INFUSION_IDS: readonly InfusionId[] = [
  'goblinGear',
  'rottenBone',
  'venomGland',
  'wraithEssence',
  'orcFang',
  'cursedPlate',
  'crimsonCrystal',
  'infernoEmber',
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
  infernoEmber: {
    id: 'infernoEmber',
    name: '업화 각인',
    short: '업화',
    materialName: '심연의 불씨',
    color: '#ff7038',
    desc: '주는 피해 +5% · 치명타 피해 +10%',
    gold: 650,
    matCount: 3,
    powerPct: 5,
    critPct: 10,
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

// ---- 보스·몬스터 테마 전용 대장간 제작 11종 (해골 왕·살덩이 골렘·백작 블라드·지옥군주 말로크) --------

export interface ForgeCraftRecipe {
  baseId: string;
  bossName: string;
  category: 'weapon' | 'armor';
  classLabel: string;
  rarity: Rarity;
  /** 해금에 필요한 은신처 대장간 모루 레벨 (1~4) */
  anvilReq: 1 | 2 | 3 | 4;
  gold: number;
  mats: Partial<Record<string, number>>;
  color: string;
  traitName: string;
  traitDesc: string;
  poisePct?: number;
  armorPct?: number;
  critPct?: number;
  killHealPct?: number;
  powerPct?: number;
  cdrPct?: number;
  debuffDurPct?: number;
  debuffResPct?: number;
  hp?: number;
  potionPct?: number;
  evadePct?: number;
}

export const FORGE_CRAFT_RECIPES: readonly ForgeCraftRecipe[] = [
  // 해골 왕 테마 (모루 Lv 1 해금 · 매우 희귀 → 일반 던전 입장 규칙 통과)
  {
    baseId: 'bossKingSword',
    bossName: '해골 왕',
    category: 'weapon',
    classLabel: '전사',
    rarity: 'rare',
    anvilReq: 1,
    gold: 650,
    mats: { kingCrownShard: 1, rottenBone: 4, ironScrap: 6 },
    color: '#e0b75a',
    traitName: '망자의 위압',
    traitDesc: '무력화 피해 +12% · 받는 피해 -2% · 적중 30% 약화',
    poisePct: 12,
    armorPct: 2,
  },
  {
    baseId: 'bossKingPlate',
    bossName: '해골 왕',
    category: 'armor',
    classLabel: '전사·바바리안',
    rarity: 'rare',
    anvilReq: 1,
    gold: 700,
    mats: { kingCrownShard: 1, cursedPlate: 4, ironScrap: 6 },
    color: '#6ec4ff',
    traitName: '군주의 갑주',
    traitDesc: '받는 피해 -3% · 최대 체력 +18',
    armorPct: 3,
    hp: 18,
  },
  // 살덩이 골렘 테마 (모루 Lv 2 해금 · 전설적)
  {
    baseId: 'bossGolemAxe',
    bossName: '살덩이 골렘',
    category: 'weapon',
    classLabel: '바바리안',
    rarity: 'legendary',
    anvilReq: 2,
    gold: 950,
    mats: { golemCore: 2, orcFang: 5, ironScrap: 8 },
    color: '#ff9838',
    traitName: '대지 파쇄',
    traitDesc: '무력화 피해 +15% · 그로기 치명타 +12% · 적중 35% 둔화',
    poisePct: 15,
    critPct: 12,
  },
  {
    baseId: 'bossGolemCoat',
    bossName: '살덩이 골렘',
    category: 'armor',
    classLabel: '전직업 (가죽)',
    rarity: 'legendary',
    anvilReq: 2,
    gold: 950,
    mats: { golemCore: 2, venomGland: 5, toughLeather: 8 },
    color: '#6fe08a',
    traitName: '생체 재생',
    traitDesc: '물약 회복량 +15% · 받는 상태이상 지속 -15%',
    potionPct: 15,
    debuffResPct: 15,
  },
  // 백작 블라드 테마 (모루 Lv 3 해금 · 전설적)
  {
    baseId: 'bossVladDagger',
    bossName: '백작 블라드',
    category: 'weapon',
    classLabel: '도적',
    rarity: 'legendary',
    anvilReq: 3,
    gold: 1050,
    mats: { vladChaliceShard: 2, crimsonCrystal: 5, toughLeather: 6 },
    color: '#ff6a82',
    traitName: '선혈의 칼날',
    traitDesc: '치명타 피해 +12% · 처치 시 체력 +2% 회복 · 적중 55% 출혈',
    critPct: 12,
    killHealPct: 2,
  },
  {
    baseId: 'bossVladBow',
    bossName: '백작 블라드',
    category: 'weapon',
    classLabel: '레인저',
    rarity: 'legendary',
    anvilReq: 3,
    gold: 1050,
    mats: { vladChaliceShard: 2, wraithEssence: 5, toughLeather: 6 },
    color: '#ff7a64',
    traitName: '적월 사냥',
    traitDesc: '주는 피해 +6% · 치명타 피해 +10% · 적중 40% 출혈',
    powerPct: 6,
    critPct: 10,
  },
  {
    baseId: 'bossVladTome',
    bossName: '백작 블라드',
    category: 'weapon',
    classLabel: '마법사',
    rarity: 'legendary',
    anvilReq: 3,
    gold: 1050,
    mats: { vladChaliceShard: 2, crimsonCrystal: 4, arcaneDust: 8 },
    color: '#c87cff',
    traitName: '진홍 비술',
    traitDesc: '쿨타임 감소 +6% · 거는 디버프 지속 +15% · 적중 40% 화상',
    cdrPct: 6,
    debuffDurPct: 15,
  },
  {
    baseId: 'bossVladRobe',
    bossName: '백작 블라드',
    category: 'armor',
    classLabel: '전직업 (천)',
    rarity: 'legendary',
    anvilReq: 3,
    gold: 1000,
    mats: { vladChaliceShard: 2, wraithEssence: 5, arcaneDust: 8 },
    color: '#9c8cff',
    traitName: '적월의 장막',
    traitDesc: '주는 피해 +5% · 쿨타임 감소 +5% · 회피 +3%p',
    powerPct: 5,
    cdrPct: 5,
    evadePct: 3,
  },
  // 지옥군주 말로크 테마 (모루 Lv 4 해금 · 전설적)
  {
    baseId: 'bossMalokBlade',
    bossName: '지옥군주 말로크',
    category: 'weapon',
    classLabel: '전사·바바리안',
    rarity: 'legendary',
    anvilReq: 4,
    gold: 1250,
    mats: { malokHeart: 2, infernoEmber: 5, ironScrap: 8 },
    color: '#ff6c34',
    traitName: '업화의 심판',
    traitDesc: '주는 피해 +8% · 무력화 피해 +12% · 적중 50% 화상',
    powerPct: 8,
    poisePct: 12,
  },
  {
    baseId: 'bossMalokStaff',
    bossName: '지옥군주 말로크',
    category: 'weapon',
    classLabel: '마법사',
    rarity: 'legendary',
    anvilReq: 4,
    gold: 1250,
    mats: { malokHeart: 2, infernoEmber: 5, arcaneDust: 8 },
    color: '#ff8a40',
    traitName: '지옥불 각성',
    traitDesc: '주는 피해 +7% · 거는 디버프 지속 +18% · 적중 55% 화상',
    powerPct: 7,
    debuffDurPct: 18,
  },
  {
    baseId: 'bossMalokPlate',
    bossName: '지옥군주 말로크',
    category: 'armor',
    classLabel: '전사·바바리안',
    rarity: 'legendary',
    anvilReq: 4,
    gold: 1200,
    mats: { malokHeart: 2, infernoEmber: 5, cursedPlate: 4 },
    color: '#ff5238',
    traitName: '흑요석 갑각',
    traitDesc: '받는 피해 -4% · 최대 체력 +22 · 받는 상태이상 지속 -15%',
    armorPct: 4,
    hp: 22,
    debuffResPct: 15,
  },
];

export const FORGE_CRAFT_BY_BASE: Readonly<Partial<Record<string, ForgeCraftRecipe>>> = (() => {
  const map: Partial<Record<string, ForgeCraftRecipe>> = {};
  for (const r of FORGE_CRAFT_RECIPES) map[r.baseId] = r;
  return map;
})();

export function forgeCraftOfBase(baseId: string): ForgeCraftRecipe | null {
  return FORGE_CRAFT_BY_BASE[baseId] ?? null;
}

export function isForgeCraftBase(baseId: string): boolean {
  return baseId in FORGE_CRAFT_BY_BASE;
}

export function canCraftForgeRecipe(
  recipe: ForgeCraftRecipe,
  gold: number,
  mats: Record<string, number>,
  anvilLevel: number,
): boolean {
  if (anvilLevel < recipe.anvilReq) return false;
  if (gold < recipe.gold) return false;
  for (const [m, need] of Object.entries(recipe.mats)) {
    if ((mats[m] ?? 0) < (need ?? 0)) return false;
  }
  return true;
}
