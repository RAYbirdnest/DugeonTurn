// 층 (v5.0): 깊을수록 적이 강하고 전리품이 좋다. 탈출구는 층마다 새로 열린다.
import { isRealBoss } from './boss';
import { squadHpPct } from './heroes';
import { pct } from './util';
import type { GameState, Monster } from './types';

/** 층마다 [가로, 세로, 방 수] · 페이즈 길이 % */
export const FLOOR_SIZE: readonly (readonly [number, number, number])[] = [
  [80, 56, 16],
  [76, 52, 14],
  [70, 48, 12],
];
export const FLOOR_TIME_PCT: readonly number[] = [75, 68, 62];
/** 일반 적의 체력 · 피해 % (보스는 3층에서만 조금) */
// 맹약이 쌓이는 만큼 2층과 3층을 올렸다 (v9.1)
const FLOOR_HP: readonly number[] = [100, 140, 185];
const FLOOR_DMG: readonly number[] = [100, 119, 137];
const BOSS_HP: readonly number[] = [100, 108, 145];
const BOSS_DMG: readonly number[] = [100, 103, 119];

const at = (list: readonly number[], floor: number): number => list[Math.max(0, Math.min(list.length - 1, floor - 1))];

export function floorDmgPct(state: GameState, m: Monster): number {
  if (state.floor === undefined) return 100;
  return at(isRealBoss(m) ? BOSS_DMG : FLOOR_DMG, state.floor);
}

/** 층에 맞춰 체력과 무력화 수치를 올린다 (몬스터를 놓을 때 한 번) */
export function toughen(state: GameState, m: Monster): void {
  if (state.floor === undefined) return;
  const p = at(isRealBoss(m) ? BOSS_HP : FLOOR_HP, state.floor);
  m.hp = m.maxHp = pct(pct(m.maxHp, p), squadHpPct(state));
}
