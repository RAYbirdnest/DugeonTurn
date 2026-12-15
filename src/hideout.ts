// 은신처: 골드와 재료(기본 3종 + 몬스터 특색 10종)로 시설을 올리면 던전·로비에서 상시 이점이 붙는다.
//   기본 4종: 침상 · 약초밭 · 지도 탁자 · 훈련장
//   확장 5종(v0.51 QA 7): 대장간 모루(피해+) · 연금술 작업대(물약+) · 보물 감정대(행운+·판매가+) · 대형 금고(창고 160칸) · 전술 서재(직업 경험치+)
import { emptyCamp, TRAIN_KEYS, trainBonus, trainLevel } from './sim/camp';
import type { CampBonus, TrainKey } from './sim/types';

export type FacilityId = 'bed' | 'herb' | 'mapTable' | 'training' | 'anvil' | 'alchemy' | 'appraiser' | 'vault' | 'study';
export const FACILITY_IDS: readonly FacilityId[] = ['bed', 'herb', 'mapTable', 'training', 'anvil', 'alchemy', 'appraiser', 'vault', 'study'];
export const BASIC_FACILITY_IDS: readonly FacilityId[] = ['bed', 'herb', 'mapTable', 'training'];
export const EXTRA_FACILITY_IDS: readonly FacilityId[] = ['anvil', 'alchemy', 'appraiser', 'vault', 'study'];
export const FACILITY_MAX = 3;

export interface HideoutState {
  bed: number;
  herb: number;
  mapTable: number;
  training: number;
  anvil: number;
  alchemy: number;
  appraiser: number;
  vault: number;
  study: number;
  /** 약초밭에서 자란 물약 (반 개 단위) */
  herbHalves: number;
}

export function emptyHideout(): HideoutState {
  return { bed: 0, herb: 0, mapTable: 0, training: 0, anvil: 0, alchemy: 0, appraiser: 0, vault: 0, study: 0, herbHalves: 0 };
}

export interface UpgradeCost {
  gold: number;
  /** 재료 베이스 id → 개수 */
  mats: Partial<Record<string, number>>;
}

export interface FacilityDef {
  name: string;
  desc: string;
  /** 레벨별 효과 한 줄 (0레벨은 '없음') */
  effect: readonly string[];
  /** 레벨 n → n+1 비용 */
  cost: readonly UpgradeCost[];
}

export const FACILITIES: Record<FacilityId, FacilityDef> = {
  bed: {
    name: '침상',
    desc: '푹 쉬고 나가면 몸이 가볍다',
    effect: ['없음', '최대 체력 +3% · 스테미너 회복 +5%', '최대 체력 +6% · 스테미너 회복 +10%', '최대 체력 +9% · 스테미너 회복 +15%'],
    cost: [
      { gold: 250, mats: { toughLeather: 3 } },
      { gold: 700, mats: { toughLeather: 6, ironScrap: 3 } },
      { gold: 1800, mats: { toughLeather: 10, ironScrap: 6, arcaneDust: 3 } },
    ],
  },
  herb: {
    name: '약초밭',
    desc: '판이 끝날 때마다 회복 물약이 자란다 (수확해서 창고로)',
    effect: ['없음', '판마다 물약 0.5개 (최대 4개 보관)', '판마다 물약 1개 (최대 6개 보관)', '판마다 물약 1.5개 (최대 8개 보관)'],
    cost: [
      { gold: 200, mats: { toughLeather: 2, arcaneDust: 1 } },
      { gold: 600, mats: { toughLeather: 4, arcaneDust: 3 } },
      { gold: 1500, mats: { toughLeather: 8, arcaneDust: 6 } },
    ],
  },
  mapTable: {
    name: '지도 탁자',
    desc: '던전 지도를 미리 짜 맞춘다',
    effect: [
      '없음',
      '탈출구 힌트 원이 작고 덜 어긋난다',
      '+ 입장하면 가까운 방 3개가 지도에 보인다',
      '+ 보스방·잠긴 방 위치도 보이고, 탈출구 힌트가 정확한 자리',
    ],
    cost: [
      { gold: 300, mats: { arcaneDust: 2 } },
      { gold: 800, mats: { arcaneDust: 4, ironScrap: 2 } },
      { gold: 2000, mats: { arcaneDust: 8, ironScrap: 5 } },
    ],
  },
  training: {
    name: '훈련장',
    desc: '훈련 스킬(모든 직업 공통)이 더 빨리 오른다',
    effect: ['없음', '훈련 스킬 경험치 +10%', '훈련 스킬 경험치 +20%', '훈련 스킬 경험치 +30%'],
    cost: [
      { gold: 300, mats: { ironScrap: 3 } },
      { gold: 900, mats: { ironScrap: 6, toughLeather: 3 } },
      { gold: 2200, mats: { ironScrap: 10, toughLeather: 6, arcaneDust: 4 } },
    ],
  },
  anvil: {
    name: '대장간 모루',
    desc: '무기를 다듬어 물리·마법 피해를 끌어올린다',
    effect: ['없음', '주는 피해 +3%', '주는 피해 +6%', '주는 피해 +10%'],
    cost: [
      { gold: 350, mats: { ironScrap: 4, goblinGear: 3 } },
      { gold: 950, mats: { ironScrap: 8, orcFang: 4, cursedPlate: 2 } },
      { gold: 2400, mats: { orcFang: 6, cursedPlate: 4, kingCrownShard: 2 } },
    ],
  },
  alchemy: {
    name: '연금술 작업대',
    desc: '약초를 정제해 회복 물약의 효능을 크게 높인다',
    effect: ['없음', '물약 회복량 +10%', '물약 회복량 +20%', '물약 회복량 +35%'],
    cost: [
      { gold: 300, mats: { arcaneDust: 3, venomGland: 3 } },
      { gold: 850, mats: { arcaneDust: 6, venomGland: 5, wraithEssence: 3 } },
      { gold: 2100, mats: { venomGland: 8, wraithEssence: 5, golemCore: 2 } },
    ],
  },
  appraiser: {
    name: '보물 감정대',
    desc: '귀한 전리품을 감별해 행운과 상인 판매가를 높인다',
    effect: ['없음', '행운 +30 · 상인 판매가 +8%', '행운 +70 · 상인 판매가 +16%', '행운 +120 · 상인 판매가 +25%'],
    cost: [
      { gold: 350, mats: { toughLeather: 4, rottenBone: 3 } },
      { gold: 950, mats: { rottenBone: 6, crimsonCrystal: 3, goblinGear: 4 } },
      { gold: 2400, mats: { crimsonCrystal: 6, wraithEssence: 4, vladChaliceShard: 2 } },
    ],
  },
  vault: {
    name: '대형 금고',
    desc: '로비 창고의 최대 보관 칸 수를 늘린다',
    effect: ['없음 (기본 100칸)', '창고 최대 120칸 (+20)', '창고 최대 140칸 (+40)', '창고 최대 160칸 (+60)'],
    cost: [
      { gold: 400, mats: { ironScrap: 5, goblinGear: 3 } },
      { gold: 1100, mats: { ironScrap: 8, cursedPlate: 4, rottenBone: 5 } },
      { gold: 2600, mats: { cursedPlate: 6, orcFang: 5, kingCrownShard: 2 } },
    ],
  },
  study: {
    name: '전술 서재',
    desc: '전투 기록을 정리해 직업 경험치 획득량을 늘린다',
    effect: ['없음', '직업 경험치 +10%', '직업 경험치 +20%', '직업 경험치 +30%'],
    cost: [
      { gold: 300, mats: { arcaneDust: 3, rottenBone: 3 } },
      { gold: 850, mats: { arcaneDust: 6, wraithEssence: 4, crimsonCrystal: 2 } },
      { gold: 2100, mats: { wraithEssence: 6, crimsonCrystal: 4, golemCore: 1, vladChaliceShard: 1 } },
    ],
  },
};

/** 약초밭: 판마다 자라는 양(반 개 단위)과 최대 보관(개) */
const HERB_RATE: readonly number[] = [0, 1, 2, 3];
const HERB_CAP: readonly number[] = [0, 4, 6, 8];

export function herbStored(h: HideoutState): number {
  return Math.floor(h.herbHalves / 2);
}

/** 판이 끝났을 때 약초밭이 자란다 */
export function growHerbs(h: HideoutState): HideoutState {
  if (h.herb <= 0) return h;
  return { ...h, herbHalves: Math.min(HERB_CAP[h.herb] * 2, h.herbHalves + HERB_RATE[h.herb]) };
}

/** 훈련장 레벨 → 훈련 스킬 경험치 +% */
export function trainingPct(h: HideoutState): number {
  return [0, 10, 20, 30][h.training] ?? 0;
}

/** 보물 감정대 레벨 → 상인 판매가 보너스 +% */
export function sellBonusPct(h: HideoutState): number {
  return [0, 8, 16, 25][h.appraiser] ?? 0;
}

/** 대형 금고 레벨 → 로비 창고 최대 칸 수 (100 · 120 · 140 · 160) */
export function stashMaxOf(h: HideoutState): number {
  return 100 + ([0, 20, 40, 60][h.vault] ?? 0);
}

/** 전술 서재 레벨 → 판 종료 시 직업 경험치 +% */
export function studyXpPct(h: HideoutState): number {
  return [0, 10, 20, 30][h.study] ?? 0;
}

/** 은신처 전체 시설 레벨 합계 (최대 9 × 3 = 27) */
export function hideoutTotalLevel(h: HideoutState): number {
  return FACILITY_IDS.reduce((a, id) => a + (h[id] ?? 0), 0);
}

/** 프로필에서 판에 넣을 보너스 (침상 + 훈련장 + 대장간 모루 + 연금술 작업대 + 보물 감정대 + 훈련 스킬 레벨) */
export function campBonusOf(h: HideoutState, trainXp: Partial<Record<TrainKey, number>>): CampBonus {
  const c = emptyCamp();
  c.hpPct += [0, 3, 6, 9][h.bed] ?? 0;
  c.staminaRegenPct += [0, 5, 10, 15][h.bed] ?? 0;
  c.powerPct += [0, 3, 6, 10][h.anvil] ?? 0;
  c.potionPct += [0, 10, 20, 35][h.alchemy] ?? 0;
  c.luck = [0, 30, 70, 120][h.appraiser] ?? 0;
  c.trainXpPct = trainingPct(h);
  const levels: Partial<Record<TrainKey, number>> = {};
  for (const k of TRAIN_KEYS) levels[k] = trainLevel(trainXp[k] ?? 0).level;
  return trainBonus(levels, c);
}

/** 판에서 쌓은 훈련 경험치를 더한다 (훈련장 보너스 포함, 죽어도 모두 받는다) */
export function addTrainXpTo(total: Partial<Record<TrainKey, number>>, run: Partial<Record<TrainKey, number>>, pct: number): Partial<Record<TrainKey, number>> {
  const out = { ...total };
  for (const k of TRAIN_KEYS) {
    const n = Math.floor(((run[k] ?? 0) * (100 + pct)) / 100);
    if (n > 0) out[k] = Math.min(1_000_000, (out[k] ?? 0) + n);
  }
  return out;
}
