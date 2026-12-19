// 스킬체크 판정 (클라이언트 전용). 로컬 시계로 오차를 재고 등급만 sim에 보낸다.
import { MULTI_BEAT_GAP_TICKS, TICK_MS } from './sim/constants';
import type { Grade } from './sim/data';
import type { Check, GameState } from './sim/types';

/** 등급별 판정 창(±ms). 이 안이면 그 등급, bad 밖이면 Miss */
export interface Windows {
  perfect: number;
  great: number;
  good: number;
  bad: number;
}

/** 이보다 이른 입력은 무시한다 (연타 방지를 위해 이 안의 첫 입력이 판정된다) */
export const EARLY_IGNORE_MS = 450;
export const BEAT_EARLY_IGNORE_MS = 240;

/**
 * 판정 창(±ms) [2026-12-13 QA 6차: 전체적으로 더 타이트하게 조정].
 * 대응 난이도가 높을수록 좁아지지만 하한은 보장한다.
 * bonusMs: 장비의 유니크 옵션 "판정 여유 +ms" (Perfect에는 절반만)
 */
export function windowsFor(c: Check, bonusMs = 0, perfectX2 = false): Windows {
  const w: Windows =
    c.type === 'support'
      ? { perfect: 45 + (bonusMs >> 1), great: 90 + bonusMs, good: 140 + bonusMs, bad: 195 + bonusMs }
      : {
          perfect: Math.max(30, 44 - Math.floor((c.difficulty * 14) / 100)) + (bonusMs >> 1),
          great: Math.max(66, 90 - Math.floor((c.difficulty * 24) / 100)) + bonusMs,
          good: Math.max(104, 138 - Math.floor((c.difficulty * 34) / 100)) + bonusMs,
          bad: Math.max(145, 188 - Math.floor((c.difficulty * 43) / 100)) + bonusMs,
        };
  // 빈틈 바꿔치기(v1.3): Perfect 범위 2배 (Great 범위까지만)
  if (perfectX2) w.perfect = Math.min(w.great, w.perfect * 2);
  return w;
}

export function gradeOf(offsetMs: number, w: Windows): Grade {
  const a = Math.abs(offsetMs);
  if (a <= w.perfect) return 'perfect';
  if (a <= w.great) return 'great';
  if (a <= w.good) return 'good';
  if (a <= w.bad) return 'bad';
  return 'miss';
}

/** 연속 터치의 박자 시각(ms). 마지막 박자가 충돌 시점이다 */
export function beatTimesMs(c: Check): number[] {
  const out: number[] = [];
  for (let i = 0; i < c.beats; i++) out.push((c.impactTick - (c.beats - 1 - i) * MULTI_BEAT_GAP_TICKS) * TICK_MS);
  return out;
}

const GRADE_SCORE: Record<Grade, number> = { perfect: 4, great: 3, good: 2, bad: 1, miss: 0 };

/** 박자별 결과를 하나의 등급으로: Miss 없이 3분의 2 이상 Perfect면 Perfect, 아니면 평균 점수(내림) 등급. Miss가 절반 이상이면 Miss */
export function combineBeats(grades: readonly Grade[]): Grade {
  if (grades.length === 0) return 'miss';
  let p = 0;
  let m = 0;
  let sum = 0;
  for (const x of grades) {
    if (x === 'perfect') p++;
    if (x === 'miss') m++;
    sum += GRADE_SCORE[x];
  }
  if (m === 0 && p >= Math.ceil((grades.length * 2) / 3)) return 'perfect';
  if (m * 2 >= grades.length) return 'miss';
  const avg = Math.floor(sum / grades.length);
  return avg >= 3 ? 'great' : avg === 2 ? 'good' : avg === 1 ? 'bad' : 'miss';
}

/** 지금 판정 대상인 대응 창: 결과가 없는 것 중 충돌 시점이 가장 빠른 것 */
export function activeCheck(state: GameState): Check | null {
  const enc = state.encounter;
  if (enc === null) return null;
  let best: Check | null = null;
  for (const c of enc.checks) {
    if (c.grade !== null) continue;
    if (best === null || c.impactTick < best.impactTick || (c.impactTick === best.impactTick && c.id < best.id)) best = c;
  }
  return best;
}
