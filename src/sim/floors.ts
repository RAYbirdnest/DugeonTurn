// 층 (v5.0): 깊을수록 적이 강하고 전리품이 좋다. 탈출구는 층마다 새로 열린다.
import { deepHpPct, deepHurt } from './deep';
import { isRealBoss } from './boss';
import { matesOf, squadHpPct } from './heroes';
import type { DungeonTheme } from './data';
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

/** 던전마다 적이 얼마나 센가 (피해 % · 체력 %, v9.8). 깊은 던전일수록 장비와 레벨이 좋아지는 만큼 크게 올린다 */
const THEME_FOE: Readonly<Record<DungeonTheme, { dmg: number; hp: number; bossDmg: number; bossHp: number }>> = {
  dungeon: { dmg: 280, hp: 115, bossDmg: 140, bossHp: 105 },
  castle: { dmg: 325, hp: 122, bossDmg: 165, bossHp: 110 },
  inferno: { dmg: 350, hp: 130, bossDmg: 190, bossHp: 115 },
};
/** 이 레벨이 되면 적이 제 힘을 다 쓴다. 그 전에는 레벨 1의 100%에서 조금씩 오른다 */
const GROWN_LEVEL = 12;
/** 얼마나 자랐나 (0 ~ 100). 처음 두 번의 출정(RunInfo.ease)은 0 */
export function grownPct(state: GameState): number {
  if (state.run?.ease === true) return 0;
  const lv = state.hero.adv?.level ?? GROWN_LEVEL;
  return Math.max(0, Math.min(100, Math.floor(((lv - 1) * 100) / (GROWN_LEVEL - 1))));
}
/** 나이트메어에서 더 붙는 피해 % (몬스터 등급의 몫과 따로) */
const NIGHTMARE_DMG_PCT = 102;
/** 처음 두 번의 출정에서 적이 주는 피해 % */
const EASE_DMG_PCT = 72;
/** 100%에서 full%까지 자란 만큼 */
export const byGrowth = (state: GameState, full: number): number => 100 + Math.trunc(((full - 100) * grownPct(state)) / 100);

const at = (list: readonly number[], floor: number): number => list[Math.max(0, Math.min(list.length - 1, floor - 1))];

/** 둘이 함께 싸울 때 보스의 피해 % (v10.3: 둘이면 보스가 싱거웠다) */
const SQUAD_BOSS_DMG = 130;

export function floorDmgPct(state: GameState, m: Monster): number {
  if (state.floor === undefined) return 100;
  const f = THEME_FOE[state.dungeonTheme ?? 'dungeon'];
  const p = isRealBoss(m) ? pct(pct(at(BOSS_DMG, state.floor), byGrowth(state, f.bossDmg)), matesOf(state) > 0 ? byGrowth(state, SQUAD_BOSS_DMG) : 100) : pct(at(FLOOR_DMG, state.floor), byGrowth(state, f.dmg));
  return state.run?.ease === true ? pct(p, EASE_DMG_PCT) : state.difficulty === 'nightmare' ? deepHurt(state, pct(p, NIGHTMARE_DMG_PCT)) : p;
}

/** 층에 맞춰 체력과 무력화 수치를 올린다 (몬스터를 놓을 때 한 번) */
export function toughen(state: GameState, m: Monster): void {
  if (state.floor === undefined) return;
  const f = THEME_FOE[state.dungeonTheme ?? 'dungeon'];
  const p = isRealBoss(m) ? pct(at(BOSS_HP, state.floor), byGrowth(state, f.bossHp)) : pct(at(FLOOR_HP, state.floor), byGrowth(state, f.hp));
  m.hp = m.maxHp = pct(pct(pct(m.maxHp, p), squadHpPct(state, isRealBoss(m))), deepHpPct(state));
}
