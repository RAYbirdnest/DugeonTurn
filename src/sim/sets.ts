// 특수 제작 장신구 4대 세트(12종) 및 보석 세공사 오린 제작 레시피 (QA 6).
// 순수 데이터·규칙 모듈: DOM·Math.random·Date 미사용.
import type { EquipSlot, Item, Rarity } from './types';

export type JewelSetId = 'guardian' | 'immortal' | 'vampiric' | 'fortune';

export const JEWEL_SET_IDS: readonly JewelSetId[] = ['guardian', 'immortal', 'vampiric', 'fortune'];

export interface JewelSetDef {
  id: JewelSetId;
  name: string;
  /** 탭에 표시할 짧은 이름 */
  short: string;
  color: string;
  /** 고유 3부위 베이스 id [반지 A, 반지 B, 목걸이] */
  pieces: readonly [string, string, string];
  effectName: string;
  effectDesc: string;
  /** 주 재료 획득처 안내 */
  sourceHint: string;
}

export const JEWEL_SETS: Record<JewelSetId, JewelSetDef> = {
  guardian: {
    id: 'guardian',
    name: '왕의 수호',
    short: '왕의 수호',
    color: '#6ec4ff',
    pieces: ['kingBastionRing', 'knightVowRing', 'sovereignAegisNeck'],
    effectName: '절대 수호',
    effectDesc: '매 전투 시작 후 첫 피격 1회의 피해를 완전히 무효화한다 (피해 0)',
    sourceHint: '해골 왕 · 저주받은 기사 · 고블린/오크 재료',
  },
  immortal: {
    id: 'immortal',
    name: '불멸의 핵',
    short: '불멸의 핵',
    color: '#6fe08a',
    pieces: ['golemHeartRing', 'toxinPurgeRing', 'immortalCoreNeck'],
    effectName: '불멸의 재생',
    effectDesc: '전투 중 체력이 35% 이하가 되면(1회) 최대 체력 18% 즉시 회복 + 출혈·독·화상 해제',
    sourceHint: '살덩이 골렘 · 거미/쥐/점액 · 망령 재료',
  },
  vampiric: {
    id: 'vampiric',
    name: '진홍의 송곳니',
    short: '진홍 송곳니',
    color: '#ff6a82',
    pieces: ['crimsonFangRing', 'bloodMoonRing', 'vladChaliceNeck'],
    effectName: '선혈 갈증',
    effectDesc: '치명타 또는 완벽 반격 시 피해량의 25%만큼 체력을 즉시 흡혈 (타당 최대 체력 12% 한도)',
    sourceHint: '백작 블라드 · 흡혈귀 귀족 · 망령/오크 재료',
  },
  fortune: {
    id: 'fortune',
    name: '황금의 손',
    short: '황금의 손',
    color: '#ffd24a',
    pieces: ['goblinLuckyRing', 'greedSeekerRing', 'gildedRelicNeck'],
    effectName: '황금의 손',
    effectDesc: '행운 +120 및 보물상자 개봉 시 추가 아이템 등장 확률 +40%p (일반 던전 착용 가능)',
    sourceHint: '고블린 · 오크 · 해골 · 흡혈귀 재료 (보스 재료 불필요)',
  },
};

export const ITEM_SET_BY_BASE: Readonly<Partial<Record<string, JewelSetId>>> = (() => {
  const map: Partial<Record<string, JewelSetId>> = {};
  for (const sid of JEWEL_SET_IDS) {
    for (const baseId of JEWEL_SETS[sid].pieces) map[baseId] = sid;
  }
  return map;
})();

export interface JewelRecipe {
  baseId: string;
  setId: JewelSetId;
  /** 제작 결과 등급 (매우 희귀 = 3옵션 · 전설적 = 4옵션) */
  rarity: Rarity;
  gold: number;
  mats: Partial<Record<string, number>>;
  slotLabel: '반지' | '목걸이';
}

export const JEWEL_RECIPES: readonly JewelRecipe[] = [
  // 왕의 수호 세트
  { baseId: 'kingBastionRing', setId: 'guardian', rarity: 'rare', gold: 450, mats: { cursedPlate: 3, ironScrap: 5, goblinGear: 3 }, slotLabel: '반지' },
  { baseId: 'knightVowRing', setId: 'guardian', rarity: 'rare', gold: 450, mats: { cursedPlate: 3, rottenBone: 4, orcFang: 3 }, slotLabel: '반지' },
  { baseId: 'sovereignAegisNeck', setId: 'guardian', rarity: 'legendary', gold: 900, mats: { kingCrownShard: 2, cursedPlate: 4, ironScrap: 6 }, slotLabel: '목걸이' },
  // 불멸의 핵 세트
  { baseId: 'golemHeartRing', setId: 'immortal', rarity: 'rare', gold: 450, mats: { venomGland: 4, toughLeather: 5, rottenBone: 3 }, slotLabel: '반지' },
  { baseId: 'toxinPurgeRing', setId: 'immortal', rarity: 'rare', gold: 450, mats: { venomGland: 4, arcaneDust: 5, wraithEssence: 3 }, slotLabel: '반지' },
  { baseId: 'immortalCoreNeck', setId: 'immortal', rarity: 'legendary', gold: 900, mats: { golemCore: 2, venomGland: 5, toughLeather: 6 }, slotLabel: '목걸이' },
  // 진홍의 송곳니 세트
  { baseId: 'crimsonFangRing', setId: 'vampiric', rarity: 'rare', gold: 500, mats: { crimsonCrystal: 3, orcFang: 4, ironScrap: 4 }, slotLabel: '반지' },
  { baseId: 'bloodMoonRing', setId: 'vampiric', rarity: 'rare', gold: 500, mats: { crimsonCrystal: 3, wraithEssence: 4, arcaneDust: 4 }, slotLabel: '반지' },
  { baseId: 'vladChaliceNeck', setId: 'vampiric', rarity: 'legendary', gold: 950, mats: { vladChaliceShard: 2, crimsonCrystal: 4, wraithEssence: 4 }, slotLabel: '목걸이' },
  // 황금의 손 세트 (3부위 모두 매우 희귀 → 일반 던전 입장 제한 통과!)
  { baseId: 'goblinLuckyRing', setId: 'fortune', rarity: 'rare', gold: 400, mats: { goblinGear: 5, toughLeather: 4, rottenBone: 3 }, slotLabel: '반지' },
  { baseId: 'greedSeekerRing', setId: 'fortune', rarity: 'rare', gold: 400, mats: { orcFang: 4, goblinGear: 4, arcaneDust: 4 }, slotLabel: '반지' },
  { baseId: 'gildedRelicNeck', setId: 'fortune', rarity: 'rare', gold: 750, mats: { goblinGear: 5, crimsonCrystal: 3, cursedPlate: 3 }, slotLabel: '목걸이' },
];

export function jewelRecipesForSet(setId: JewelSetId): readonly JewelRecipe[] {
  return JEWEL_RECIPES.filter((r) => r.setId === setId);
}

export function jewelSetOfBase(baseId: string): JewelSetDef | null {
  const sid = ITEM_SET_BY_BASE[baseId];
  return sid === undefined ? null : JEWEL_SETS[sid];
}

/** 해당 세트의 고유 부위(반지1·반지2·목걸이)를 몇 개 착용 중인지 계산 (0~3) */
export function equippedSetCount(equipment: Partial<Record<EquipSlot, Item | null>>, setId: JewelSetId): number {
  const worn = new Set<string>();
  for (const slot of ['ring1', 'ring2', 'neck'] as const) {
    const it = equipment[slot];
    if (it !== null && it !== undefined) worn.add(it.baseId);
  }
  let n = 0;
  for (const baseId of JEWEL_SETS[setId].pieces) if (worn.has(baseId)) n++;
  return n;
}

/** 고유 3부위를 모두 착용해 활성화된 장신구 세트 id (없으면 null) */
export function activeJewelSet(equipment: Partial<Record<EquipSlot, Item | null>>): JewelSetId | null {
  for (const sid of JEWEL_SET_IDS) {
    if (equippedSetCount(equipment, sid) >= 3) return sid;
  }
  return null;
}

/** 현재 골드와 창고 재료로 제작 가능한지 확인 */
export function canCraftRecipe(recipe: JewelRecipe, gold: number, mats: Record<string, number>): boolean {
  if (gold < recipe.gold) return false;
  for (const [m, need] of Object.entries(recipe.mats)) {
    if ((mats[m] ?? 0) < (need ?? 0)) return false;
  }
  return true;
}
