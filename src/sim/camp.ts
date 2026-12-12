// 은신처 보너스와 훈련 스킬 (모든 직업 공통, 타르코프식: 해당 행동을 할수록 경험치가 쌓여 레벨이 오른다).
// 판 밖(프로필)에서 레벨을 계산해 CampBonus로 넣고, 판 안에서는 행동마다 trainXp를 쌓는다.
import type { CampBonus, GameState, TrainKey } from './types';

export function emptyCamp(): CampBonus {
  return { hpPct: 0, staminaMaxPct: 0, staminaRegenPct: 0, powerPct: 0, judgeMs: 0, lootPct: 0, potionPct: 0, trainXpPct: 0 };
}

export const TRAIN_KEYS: readonly TrainKey[] = ['endurance', 'strength', 'vitality', 'reflex', 'search', 'firstAid'];

export interface TrainDef {
  name: string;
  /** 어떻게 오르는지 */
  how: string;
  /** 레벨당 효과 */
  per: string;
}

export const TRAIN_INFO: Record<TrainKey, TrainDef> = {
  endurance: { name: '지구력', how: '달리기(2칸 이동)할 때마다', per: '레벨마다 최대 스테미너 +2% · 회복 +3%' },
  strength: { name: '근력', how: '상대에게 피해를 줄 때마다', per: '레벨마다 주는 피해 +1%' },
  vitality: { name: '활력 단련', how: '피해를 받을 때마다', per: '레벨마다 최대 체력 +1%' },
  reflex: { name: '반사 신경', how: '스킬체크를 Perfect·Good으로 막을 때마다', per: '레벨마다 판정 창 +2ms' },
  search: { name: '수색', how: '상자를 열고 물건을 챙길 때마다', per: '레벨마다 상자에서 1개 더 나올 확률 +3%' },
  firstAid: { name: '응급 처치', how: '회복 물약을 마실 때마다', per: '레벨마다 물약 회복량 +4%' },
};

export const TRAIN_MAX_LEVEL = 10;

/** 레벨 lv → lv+1에 필요한 경험치 */
export function trainToNext(lv: number): number {
  return 60 + 40 * lv;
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
  into.staminaMaxPct += lv('endurance') * 2;
  into.staminaRegenPct += lv('endurance') * 3;
  into.powerPct += lv('strength');
  into.hpPct += lv('vitality');
  into.judgeMs += lv('reflex') * 2;
  into.lootPct += lv('search') * 3;
  into.potionPct += lv('firstAid') * 4;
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
  n('hpPct', 19);
  n('staminaMaxPct', 20);
  n('staminaRegenPct', 45);
  n('powerPct', 10);
  n('judgeMs', 20);
  n('lootPct', 30);
  n('potionPct', 40);
  n('trainXpPct', 30);
  return c;
}
