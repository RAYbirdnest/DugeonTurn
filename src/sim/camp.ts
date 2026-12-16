// 은신처 보너스와 훈련 스킬 (모든 직업 공통, 타르코프식: 해당 행동을 할수록 경험치가 쌓여 레벨이 오른다).
// 판 밖(프로필)에서 레벨을 계산해 CampBonus로 넣고, 판 안에서는 행동마다 trainXp를 쌓는다.
import type { CampBonus, GameState, TrainKey } from './types';

export function emptyCamp(): CampBonus {
  return {
    hpPct: 0,
    staminaMaxPct: 0,
    staminaRegenPct: 0,
    powerPct: 0,
    judgeMs: 0,
    lootPct: 0,
    potionPct: 0,
    trainXpPct: 0,
    luck: 0,
    armorPct: 0,
    critPct: 0,
    evadePct: 0,
    retreatPct: 0,
    extractPct: 0,
    debuffResPct: 0,
  };
}

export const TRAIN_KEYS: readonly TrainKey[] = [
  'endurance',
  'strength',
  'vitality',
  'reflex',
  'search',
  'firstAid',
  'fortitude',
  'precision',
  'agilityTrain',
  'survival',
];

export interface TrainDef {
  name: string;
  /** 어떻게 오르는지 */
  how: string;
  /** 레벨당 효과 및 Lv30 최대 버프 */
  per: string;
}

export const TRAIN_INFO: Record<TrainKey, TrainDef> = {
  endurance: { name: '지구력', how: '달리기(2칸 이동)할 때마다', per: '레벨업당 최대 스테미너 +0.67% · 회복 +1.0% (Lv30: +22% / +33%)' },
  strength: { name: '근력', how: '상대에게 피해를 줄 때마다', per: '레벨업당 주는 피해 +0.33% (Lv30: +11%)' },
  vitality: { name: '활력 단련', how: '피해를 받을 때마다', per: '레벨업당 최대 체력 +0.33% (Lv30: +11%)' },
  reflex: { name: '반사 신경', how: '판정을 Good 이상으로 막을 때마다', per: '레벨업당 판정 여유 +0.67ms (Lv30: +22ms)' },
  search: { name: '수색', how: '상자를 열고 물건을 챙길 때마다', per: '레벨업당 상자 추가 드랍 +0.33% (Lv30: +11%)' },
  firstAid: { name: '응급 처치', how: '회복 물약을 마실 때마다', per: '레벨업당 물약 회복량 +1.33% (Lv30: +44%)' },
  fortitude: { name: '인내', how: '출혈·독·화상·둔화·약화 상태이상을 견딜 때마다', per: '레벨업당 받는 상태이상 지속 -0.40% (Lv30: -13%)' },
  precision: { name: '약점 간파', how: '치명타·그로기 피니시를 적중시킬 때마다', per: '레벨업당 치명타 피해 +0.33% (Lv30: +11%)' },
  agilityTrain: { name: '기민함', how: '전투 중 물러나기·후퇴·무기 교체를 할 때마다', per: '레벨업당 후퇴 +0.27%p · 회피 +0.10%p (Lv30: +8%p / +3%p)' },
  survival: { name: '생존 본능', how: '던전 이벤트를 해결하거나 탈출에 성공할 때마다', per: '레벨업당 탈출 충전 시간 -0.33% (Lv30: -11%)' },
};

export const TRAIN_MAX_LEVEL = 30;

/** 레벨 lv → lv+1에 필요한 경험치 (30레벨까지 합계 9900) */
export function trainToNext(lv: number): number {
  return 40 + 20 * lv;
}

/**
 * 훈련 스킬 효과: 29레벨까지는 최대치(base)의 lv/30만큼 늘고,
 * 30레벨(최고)에 닿으면 base의 110%(+10% 추가 버프, 기존 +20%에서 절반 너프)가 된다.
 * base: 스테미너 20% · 스테미너 회복 30% · 피해 10% · 체력 10% · 판정 20ms · 수색 10%(너프) · 물약 40%
 *       인내 12% · 약점 간파 10% · 기민함 후퇴 8%p / 회피 3%p · 생존 본능 10%
 */
function trainValue(base: number, lv: number): number {
  if (lv >= TRAIN_MAX_LEVEL) return Math.floor((base * 11) / 10);
  return Math.floor((base * lv) / TRAIN_MAX_LEVEL);
}

/** 현재 훈련 스킬 레벨에 적용 중인 실제 버프 요약 문자열 */
export function trainCurrentText(key: TrainKey, level: number): string {
  const lv = Math.max(0, Math.min(TRAIN_MAX_LEVEL, Math.floor(level)));
  switch (key) {
    case 'endurance':
      return `최대 스테미너 +${trainValue(20, lv)}% · 회복 +${trainValue(30, lv)}%`;
    case 'strength':
      return `주는 피해 +${trainValue(10, lv)}%`;
    case 'vitality':
      return `최대 체력 +${trainValue(10, lv)}%`;
    case 'reflex':
      return `판정 여유 +${trainValue(20, lv)}ms`;
    case 'search':
      return `상자 추가 드랍 +${trainValue(10, lv)}%`;
    case 'firstAid':
      return `물약 회복량 +${trainValue(40, lv)}%`;
    case 'fortitude':
      return `상태이상 지속 -${trainValue(12, lv)}%`;
    case 'precision':
      return `치명타 피해 +${trainValue(10, lv)}%`;
    case 'agilityTrain':
      return `후퇴 +${trainValue(8, lv)}%p · 회피 +${trainValue(3, lv)}%p`;
    case 'survival':
      return `탈출 충전 -${trainValue(10, lv)}%`;
  }
}

/** 누적 경험치 → 레벨 · 이번 레벨 진행 · 필요량 */
export function trainLevel(xp: number): { level: number; into: number; need: number } {
  let lv = 0;
  let left = Math.max(0, Math.floor(xp));
  while (lv < TRAIN_MAX_LEVEL && left >= trainToNext(lv)) {
    left -= trainToNext(lv);
    lv++;
  }
  return { level: lv, into: lv >= TRAIN_MAX_LEVEL ? 0 : left, need: lv >= TRAIN_MAX_LEVEL ? 0 : trainToNext(lv) };
}

/** 훈련 스킬 레벨들을 보너스로 바꾼다 */
export function trainBonus(levels: Partial<Record<TrainKey, number>>, into: CampBonus): CampBonus {
  const lv = (k: TrainKey): number => Math.min(TRAIN_MAX_LEVEL, levels[k] ?? 0);
  into.staminaMaxPct += trainValue(20, lv('endurance'));
  into.staminaRegenPct += trainValue(30, lv('endurance'));
  into.powerPct += trainValue(10, lv('strength'));
  into.hpPct += trainValue(10, lv('vitality'));
  into.judgeMs += trainValue(20, lv('reflex'));
  into.lootPct += trainValue(10, lv('search'));
  into.potionPct += trainValue(40, lv('firstAid'));
  into.debuffResPct = (into.debuffResPct ?? 0) + trainValue(12, lv('fortitude'));
  into.critPct = (into.critPct ?? 0) + trainValue(10, lv('precision'));
  into.retreatPct = (into.retreatPct ?? 0) + trainValue(8, lv('agilityTrain'));
  into.evadePct = (into.evadePct ?? 0) + trainValue(3, lv('agilityTrain'));
  into.extractPct = (into.extractPct ?? 0) + trainValue(10, lv('survival'));
  return into;
}

/** 판 안: 훈련 스킬 경험치를 쌓는다 (결투장은 제외) */
export function addTrainXp(state: GameState, key: TrainKey, n: number): void {
  if (state.rival !== null || n <= 0 || state.phase === 'lobby') return;
  const h = state.hero;
  h.trainXp ??= {};
  h.trainXp[key] = (h.trainXp[key] ?? 0) + n;
}

/** 파티원이 보낸 보너스는 가능한 최대치 안으로 자른다 */
export function cleanCamp(raw: unknown): CampBonus {
  const c = emptyCamp();
  if (typeof raw !== 'object' || raw === null) return c;
  const r = raw as Record<string, unknown>;
  const n = (k: keyof CampBonus, max: number): void => {
    const v = r[k];
    if (typeof v === 'number' && Number.isFinite(v)) c[k] = Math.max(0, Math.min(max, Math.floor(v)));
  };
  n('hpPct', 28);
  n('staminaMaxPct', 22);
  n('staminaRegenPct', 43);
  n('powerPct', 28);
  n('judgeMs', 32);
  n('lootPct', 26);
  n('potionPct', 59);
  n('trainXpPct', 20);
  n('luck', 150);
  n('armorPct', 11);
  n('critPct', 23);
  n('evadePct', 3);
  n('retreatPct', 13);
  n('extractPct', 31);
  n('debuffResPct', 43);
  return c;
}
