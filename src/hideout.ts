// 은신처: 골드와 재료로 시설을 올리면 던전에서 작은 이점이 늘 붙는다 (타르코프식).
//   침상: 최대 체력 · 스테미너 회복 / 약초밭: 판이 끝날 때마다 회복 물약이 자란다(수확) /
//   지도 탁자: 탈출구 힌트가 정확해지고 입장할 때 지도 일부가 보인다 / 훈련장: 훈련 스킬 경험치 +%
// 훈련 스킬(지구력·근력·활력 단련·반사 신경·수색·응급 처치)은 모든 직업이 함께 쓰고, 해당 행동을 할수록 오른다.
import { emptyCamp, TRAIN_KEYS, trainBonus, trainLevel } from './sim/camp';
import type { CampBonus, TrainKey } from './sim/types';

export type FacilityId = 'bed' | 'herb' | 'mapTable' | 'training';
export const FACILITY_IDS: readonly FacilityId[] = ['bed', 'herb', 'mapTable', 'training'];
export const FACILITY_MAX = 3;

export interface HideoutState {
  bed: number;
  herb: number;
  mapTable: number;
  training: number;
  /** 약초밭에서 자란 물약 (반 개 단위) */
  herbHalves: number;
}

export function emptyHideout(): HideoutState {
  return { bed: 0, herb: 0, mapTable: 0, training: 0, herbHalves: 0 };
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

/** 프로필에서 판에 넣을 보너스 (침상 + 훈련장 + 훈련 스킬 레벨) */
export function campBonusOf(h: HideoutState, trainXp: Partial<Record<TrainKey, number>>): CampBonus {
  const c = emptyCamp();
  c.hpPct += [0, 3, 6, 9][h.bed] ?? 0;
  c.staminaRegenPct += [0, 5, 10, 15][h.bed] ?? 0;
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
