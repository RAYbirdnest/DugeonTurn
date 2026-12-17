// 은신처: 골드와 재료(기본 3종 + 몬스터 특색 10종)로 시설 12종을 Lv 5까지 올리면 던전·로비에서 상시 이점이 붙는다.
//   기본 시설 4종: 침상 · 약초밭 · 지도 탁자 · 훈련장
//   전투 시설 4종: 대장간 모루 · 연금술 작업대 · 방구 수리대 · 정화의 화로
//   탐험·창고 4종: 보물 감정대 · 대형 금고 · 전술 서재 · 정찰 망루
import { emptyCamp, TRAIN_KEYS, trainBonus, trainLevel } from './sim/camp';
import type { CampBonus, TrainKey } from './sim/types';

export type FacilityId =
  | 'bed'
  | 'herb'
  | 'mapTable'
  | 'training'
  | 'anvil'
  | 'alchemy'
  | 'workbench'
  | 'brazier'
  | 'appraiser'
  | 'vault'
  | 'study'
  | 'watchtower';

export const BASIC_FACILITY_IDS: readonly FacilityId[] = ['bed', 'herb', 'mapTable', 'training'];
export const COMBAT_FACILITY_IDS: readonly FacilityId[] = ['anvil', 'alchemy', 'workbench', 'brazier'];
export const UTILITY_FACILITY_IDS: readonly FacilityId[] = ['appraiser', 'vault', 'study', 'watchtower'];
export const EXTRA_FACILITY_IDS: readonly FacilityId[] = [...COMBAT_FACILITY_IDS, ...UTILITY_FACILITY_IDS];
export const FACILITY_IDS: readonly FacilityId[] = [...BASIC_FACILITY_IDS, ...COMBAT_FACILITY_IDS, ...UTILITY_FACILITY_IDS];
export const FACILITY_MAX = 5;

export interface HideoutState {
  bed: number;
  herb: number;
  mapTable: number;
  training: number;
  anvil: number;
  alchemy: number;
  workbench: number;
  brazier: number;
  appraiser: number;
  vault: number;
  study: number;
  watchtower: number;
  /** 약초밭에서 자란 물약 (반 개 단위) */
  herbHalves: number;
}

export function emptyHideout(): HideoutState {
  return {
    bed: 0,
    herb: 0,
    mapTable: 0,
    training: 0,
    anvil: 0,
    alchemy: 0,
    workbench: 0,
    brazier: 0,
    appraiser: 0,
    vault: 0,
    study: 0,
    watchtower: 0,
    herbHalves: 0,
  };
}

export interface UpgradeCost {
  gold: number;
  /** 재료 베이스 id → 개수 */
  mats: Partial<Record<string, number>>;
}

export interface FacilityDef {
  name: string;
  desc: string;
  /** 레벨별 효과 한 줄 (0레벨은 '없음', Lv 0~5 총 6개) */
  effect: readonly string[];
  /** 레벨 n → n+1 비용 (Lv 0→1 ~ Lv 4→5 총 5개) */
  cost: readonly UpgradeCost[];
}

export const FACILITIES: Record<FacilityId, FacilityDef> = {
  bed: {
    name: '침상',
    desc: '푹 쉬고 나가면 몸이 가볍다',
    effect: [
      '없음',
      '최대 체력 +1% · 스테미너 회복 +2%',
      '최대 체력 +2% · 스테미너 회복 +4%',
      '최대 체력 +3% · 스테미너 회복 +6%',
      '최대 체력 +4% · 스테미너 회복 +8%',
      '최대 체력 +5% · 스테미너 회복 +10%',
    ],
    cost: [
      { gold: 200, mats: { toughLeather: 2 } },
      { gold: 450, mats: { toughLeather: 4, ironScrap: 2 } },
      { gold: 900, mats: { toughLeather: 6, ironScrap: 4, rottenBone: 3 } },
      { gold: 1600, mats: { toughLeather: 9, ironScrap: 6, orcFang: 4 } },
      { gold: 2800, mats: { toughLeather: 12, arcaneDust: 6, golemCore: 1 } },
    ],
  },
  herb: {
    name: '약초밭',
    desc: '판이 끝날 때마다 회복 물약이 자란다 (수확해서 창고로)',
    effect: [
      '없음',
      '판마다 물약 0.5개 (최대 2개 보관)',
      '판마다 물약 0.5개 (최대 3개 보관)',
      '판마다 물약 1개 (최대 4개 보관)',
      '판마다 물약 1개 (최대 5개 보관)',
      '판마다 물약 1.5개 (최대 6개 보관)',
    ],
    cost: [
      { gold: 180, mats: { toughLeather: 2, arcaneDust: 1 } },
      { gold: 420, mats: { toughLeather: 3, arcaneDust: 2, venomGland: 2 } },
      { gold: 850, mats: { toughLeather: 5, arcaneDust: 4, venomGland: 4 } },
      { gold: 1500, mats: { arcaneDust: 6, venomGland: 6, wraithEssence: 3 } },
      { gold: 2500, mats: { arcaneDust: 8, venomGland: 8, golemCore: 1 } },
    ],
  },
  mapTable: {
    name: '지도 탁자',
    desc: '던전 지도를 미리 짜 맞춘다',
    effect: [
      '없음',
      '탈출구 힌트 원이 작고 덜 어긋난다',
      '+ 입장하면 가까운 방 1개가 지도에 보인다',
      '+ 가까운 방 3개 표시 · 힌트 오차 추가 축소',
      '+ 잠긴 방 위치도 지도에 보인다',
      '+ 보스방 위치 및 탈출구 정확한 자리 표시',
    ],
    cost: [
      { gold: 240, mats: { arcaneDust: 2 } },
      { gold: 520, mats: { arcaneDust: 3, ironScrap: 2 } },
      { gold: 1000, mats: { arcaneDust: 5, goblinGear: 4 } },
      { gold: 1800, mats: { arcaneDust: 7, wraithEssence: 4, cursedPlate: 2 } },
      { gold: 3000, mats: { wraithEssence: 6, crimsonCrystal: 4, kingCrownShard: 1 } },
    ],
  },
  training: {
    name: '훈련장',
    desc: '훈련 스킬(모든 직업 공통)이 더 빨리 오른다',
    effect: [
      '없음',
      '훈련 스킬 경험치 +4%',
      '훈련 스킬 경험치 +8%',
      '훈련 스킬 경험치 +12%',
      '훈련 스킬 경험치 +16%',
      '훈련 스킬 경험치 +20%',
    ],
    cost: [
      { gold: 240, mats: { ironScrap: 3 } },
      { gold: 550, mats: { ironScrap: 5, toughLeather: 2 } },
      { gold: 1100, mats: { ironScrap: 7, toughLeather: 4, goblinGear: 3 } },
      { gold: 1900, mats: { ironScrap: 10, orcFang: 5, rottenBone: 4 } },
      { gold: 3200, mats: { orcFang: 8, cursedPlate: 4, kingCrownShard: 1 } },
    ],
  },
  anvil: {
    name: '대장간 모루',
    desc: '대장간 정련(+3)·각인 및 보스 테마 제작을 해금한다',
    effect: [
      '없음 (+3 정련 성공률 55%)',
      '피해 +1% · +3 62% · 각인 · 해골 왕 제작 해금',
      '피해 +2% · +3 69% · 살덩이 골렘 제작 해금',
      '피해 +3% · +3 76% · 백작 블라드 제작 해금',
      '피해 +4% · +3 83% · 모든 대장간 제작 해금',
      '피해 +5% · +3 90% · 모든 대장간 제작 해금',
    ],
    cost: [
      { gold: 280, mats: { ironScrap: 3, goblinGear: 2 } },
      { gold: 620, mats: { ironScrap: 6, goblinGear: 4 } },
      { gold: 1200, mats: { ironScrap: 8, orcFang: 4, cursedPlate: 2 } },
      { gold: 2100, mats: { orcFang: 6, cursedPlate: 4, kingCrownShard: 1 } },
      { gold: 3500, mats: { orcFang: 8, cursedPlate: 6, kingCrownShard: 2 } },
    ],
  },
  alchemy: {
    name: '연금술 작업대',
    desc: '물약 효능을 높이고 연금술 탭에서 공허 주머니(소/중/대)를 제작한다',
    effect: [
      '없음',
      '물약 회복 +3% · 소형 공허 주머니 해금',
      '물약 회복 +6% · 중형 공허 주머니 해금',
      '물약 회복 +9% · 대형 공허 주머니 해금',
      '물약 회복 +12% · 모든 공허 주머니 해금',
      '물약 회복 +15% · 모든 공허 주머니 해금',
    ],
    cost: [
      { gold: 250, mats: { arcaneDust: 3, venomGland: 2 } },
      { gold: 580, mats: { arcaneDust: 5, venomGland: 4 } },
      { gold: 1100, mats: { arcaneDust: 6, venomGland: 6, wraithEssence: 3 } },
      { gold: 1950, mats: { venomGland: 8, wraithEssence: 5, golemCore: 1 } },
      { gold: 3200, mats: { venomGland: 10, wraithEssence: 7, golemCore: 2 } },
    ],
  },
  workbench: {
    name: '방구 수리대',
    desc: '방어구 이음새를 보강해 받는 피해를 줄인다',
    effect: [
      '없음',
      '받는 피해 추가 감소 +1%',
      '받는 피해 추가 감소 +2%',
      '받는 피해 추가 감소 +3%',
      '받는 피해 추가 감소 +4%',
      '받는 피해 추가 감소 +5%',
    ],
    cost: [
      { gold: 280, mats: { ironScrap: 3, toughLeather: 3 } },
      { gold: 620, mats: { ironScrap: 5, toughLeather: 5, rottenBone: 3 } },
      { gold: 1200, mats: { ironScrap: 7, cursedPlate: 3, orcFang: 3 } },
      { gold: 2100, mats: { cursedPlate: 5, orcFang: 5, kingCrownShard: 1 } },
      { gold: 3500, mats: { cursedPlate: 8, golemCore: 1, kingCrownShard: 1 } },
    ],
  },
  brazier: {
    name: '정화의 화로',
    desc: '성스러운 불씨로 출혈·독·화상·저주 지속을 줄인다',
    effect: [
      '없음',
      '받는 상태이상 지속 -3%',
      '받는 상태이상 지속 -6%',
      '받는 상태이상 지속 -9%',
      '받는 상태이상 지속 -12%',
      '받는 상태이상 지속 -15%',
    ],
    cost: [
      { gold: 250, mats: { arcaneDust: 2, rottenBone: 3 } },
      { gold: 580, mats: { arcaneDust: 4, venomGland: 3, rottenBone: 4 } },
      { gold: 1100, mats: { venomGland: 5, wraithEssence: 4, crimsonCrystal: 2 } },
      { gold: 1950, mats: { wraithEssence: 6, crimsonCrystal: 4, vladChaliceShard: 1 } },
      { gold: 3200, mats: { wraithEssence: 8, crimsonCrystal: 6, vladChaliceShard: 2 } },
    ],
  },
  appraiser: {
    name: '보물 감정대',
    desc: '귀한 전리품을 감별해 행운과 상인 판매가를 높인다',
    effect: [
      '없음',
      '행운 +10 · 상인 판매가 +3%',
      '행운 +20 · 상인 판매가 +6%',
      '행운 +30 · 상인 판매가 +9%',
      '행운 +40 · 상인 판매가 +12%',
      '행운 +50 · 상인 판매가 +15%',
    ],
    cost: [
      { gold: 280, mats: { toughLeather: 3, rottenBone: 2 } },
      { gold: 650, mats: { rottenBone: 5, goblinGear: 4 } },
      { gold: 1250, mats: { rottenBone: 6, crimsonCrystal: 3, goblinGear: 5 } },
      { gold: 2200, mats: { crimsonCrystal: 5, wraithEssence: 4, vladChaliceShard: 1 } },
      { gold: 3600, mats: { crimsonCrystal: 8, wraithEssence: 6, vladChaliceShard: 2 } },
    ],
  },
  vault: {
    name: '대형 금고',
    desc: '로비 창고의 최대 보관 칸 수를 늘린다',
    effect: [
      '없음 (기본 100칸)',
      '창고 최대 110칸 (+10)',
      '창고 최대 120칸 (+20)',
      '창고 최대 130칸 (+30)',
      '창고 최대 140칸 (+40)',
      '창고 최대 150칸 (+50)',
    ],
    cost: [
      { gold: 300, mats: { ironScrap: 4, goblinGear: 2 } },
      { gold: 700, mats: { ironScrap: 6, goblinGear: 4, rottenBone: 3 } },
      { gold: 1350, mats: { ironScrap: 9, cursedPlate: 3, rottenBone: 5 } },
      { gold: 2300, mats: { cursedPlate: 5, orcFang: 5, kingCrownShard: 1 } },
      { gold: 3800, mats: { cursedPlate: 7, orcFang: 7, kingCrownShard: 2 } },
    ],
  },
  study: {
    name: '전술 서재',
    desc: '전투 기록을 정리해 직업 경험치 획득량을 늘린다',
    effect: [
      '없음',
      '직업 경험치 +3%',
      '직업 경험치 +6%',
      '직업 경험치 +9%',
      '직업 경험치 +12%',
      '직업 경험치 +15%',
    ],
    cost: [
      { gold: 250, mats: { arcaneDust: 3, rottenBone: 2 } },
      { gold: 580, mats: { arcaneDust: 5, rottenBone: 4, wraithEssence: 2 } },
      { gold: 1100, mats: { arcaneDust: 6, wraithEssence: 4, crimsonCrystal: 2 } },
      { gold: 1950, mats: { wraithEssence: 6, crimsonCrystal: 4, golemCore: 1 } },
      { gold: 3200, mats: { wraithEssence: 8, crimsonCrystal: 6, golemCore: 1, vladChaliceShard: 1 } },
    ],
  },
  watchtower: {
    name: '정찰 망루',
    desc: '퇴로와 탈출 신호를 미리 파악해 탈출과 후퇴를 돕는다',
    effect: [
      '없음',
      '탈출 충전 -2% · 후퇴 +1%p',
      '탈출 충전 -4% · 후퇴 +2%p',
      '탈출 충전 -6% · 후퇴 +3%p',
      '탈출 충전 -8% · 후퇴 +4%p',
      '탈출 충전 -10% · 후퇴 +5%p',
    ],
    cost: [
      { gold: 240, mats: { toughLeather: 3, goblinGear: 2 } },
      { gold: 560, mats: { toughLeather: 5, goblinGear: 4 } },
      { gold: 1100, mats: { goblinGear: 6, orcFang: 4, wraithEssence: 2 } },
      { gold: 1950, mats: { orcFang: 6, wraithEssence: 5, crimsonCrystal: 3 } },
      { gold: 3200, mats: { orcFang: 8, crimsonCrystal: 5, golemCore: 1, vladChaliceShard: 1 } },
    ],
  },
};

/** 약초밭: 판마다 자라는 양(반 개 단위)과 최대 보관(개) */
const HERB_RATE: readonly number[] = [0, 1, 1, 2, 2, 3];
const HERB_CAP: readonly number[] = [0, 2, 3, 4, 5, 6];

export function herbStored(h: HideoutState): number {
  return Math.floor(h.herbHalves / 2);
}

/** 판이 끝났을 때 약초밭이 자란다 */
export function growHerbs(h: HideoutState): HideoutState {
  if (h.herb <= 0) return h;
  const lv = Math.min(FACILITY_MAX, h.herb);
  return { ...h, herbHalves: Math.min(HERB_CAP[lv] * 2, h.herbHalves + HERB_RATE[lv]) };
}

/** 훈련장 레벨 → 훈련 스킬 경험치 +% (Lv 1~5: 4~20%) */
export function trainingPct(h: HideoutState): number {
  return [0, 4, 8, 12, 16, 20][h.training] ?? 0;
}

/** 보물 감정대 레벨 → 상인 판매가 보너스 +% (Lv 1~5: 3~15%) */
export function sellBonusPct(h: HideoutState): number {
  return [0, 3, 6, 9, 12, 15][h.appraiser] ?? 0;
}

/** 대형 금고 레벨 → 로비 창고 최대 칸 수 (100 · 110 · 120 · 130 · 140 · 150) */
export function stashMaxOf(h: HideoutState): number {
  return 100 + ([0, 10, 20, 30, 40, 50][h.vault] ?? 0);
}

/** 전술 서재 레벨 → 판 종료 시 직업 경험치 +% (Lv 1~5: 3~15%) */
export function studyXpPct(h: HideoutState): number {
  return [0, 3, 6, 9, 12, 15][h.study] ?? 0;
}

/** 은신처 전체 시설 레벨 합계 (최대 12 × 5 = 60) */
export function hideoutTotalLevel(h: HideoutState): number {
  return FACILITY_IDS.reduce((a, id) => a + (h[id] ?? 0), 0);
}

/** 프로필에서 판에 넣을 보너스 (시설 12종 + 훈련 스킬 10종) */
export function campBonusOf(h: HideoutState, trainXp: Partial<Record<TrainKey, number>>): CampBonus {
  const c = emptyCamp();
  c.hpPct += [0, 1, 2, 3, 4, 5][h.bed] ?? 0;
  c.staminaRegenPct += [0, 2, 4, 6, 8, 10][h.bed] ?? 0;
  c.powerPct += [0, 1, 2, 3, 4, 5][h.anvil] ?? 0;
  c.potionPct += [0, 3, 6, 9, 12, 15][h.alchemy] ?? 0;
  c.armorPct = [0, 1, 2, 3, 4, 5][h.workbench] ?? 0;
  c.debuffResPct = [0, 3, 6, 9, 12, 15][h.brazier] ?? 0;
  c.luck = [0, 10, 20, 30, 40, 50][h.appraiser] ?? 0;
  c.extractPct = [0, 2, 4, 6, 8, 10][h.watchtower] ?? 0;
  c.retreatPct = [0, 1, 2, 3, 4, 5][h.watchtower] ?? 0;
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
