// 기본 공격의 예상 피해 (v6.8): 판을 베껴 휘둘러 본다. 진짜 판과 난수는 건드리지 않고, 진짜 난수의 결과도 보여 주지 않는다.
import { aimBasic } from './shapes';
import { heroTurnAct } from './turn';
import type { GameState } from './types';

/** 몬스터 번호 → 예상 피해 [적게는, 많게는] (적이 막으면 줄어든다). 닿지 않으면 빈 것 */
export type Forecast = ReadonlyMap<number, readonly [number, number]>;
export function forecastBasic(state: GameState, target?: number): Forecast {
  const out = new Map<number, readonly [number, number]>();
  if (state.turn === undefined || state.turn.empty === true || !aimBasic(state, { target }).ok) return out;
  for (const seed of [7919, 104729, 1299709, 15485863]) {
    const copy = structuredClone(state);
    copy.rng = seed;
    copy.events = [];
    if (copy.turn !== undefined) copy.turn.hits = [];
    heroTurnAct(copy, 'basic', target);
    const sum = new Map<number, number>();
    for (const q of copy.turn?.hits ?? []) if (!q.hero && q.id !== undefined) sum.set(q.id, (sum.get(q.id) ?? 0) + q.amount);
    for (const [id, n] of sum) {
      const old = out.get(id) ?? [n, n];
      out.set(id, [Math.min(old[0], n), Math.max(old[1], n)]);
    }
  }
  return out;
}
