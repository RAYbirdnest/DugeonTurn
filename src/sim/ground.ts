// 바닥에 놓인 지형 (v5.0): 가시 · 구덩이 · 기름 · 폭발통 · 계단. 혼자 하는 던전에만 있다.
import { isBlockingTile } from './constants';
import type { GameState } from './types';

export const G_NONE = 0;
export const G_SPIKE = 1;
export const G_PIT = 2;
export const G_OIL = 3;
export const G_BARREL = 4;
export const G_STAIRS = 5;
/** 화로 (v5.1): 길을 막는다. 불을 피우거나 끄고, 걷어찰 수 있다 */
export const G_BRAZIER = 6;
export const G_BRAZIER_LIT = 7;
/** 뼈 기둥 (v6.3): 망자의 왕이 세운다. 함성을 막아 주고, 걷어차면 쓰러진다 */
export const G_PILLAR = 8;
export const solidGround = (g: number): boolean => g === G_PIT || g === G_BARREL || g === G_BRAZIER || g === G_BRAZIER_LIT || g === G_PILLAR;

/** 가시는 네 턴마다 솟는다 */
export const SPIKE_EVERY = 4;
/** 가장 깊은 층 */
export const LAST_FLOOR = 3;

export function groundAt(state: GameState, x: number, y: number): number {
  if (state.ground === undefined || x < 0 || y < 0 || x >= state.width || y >= state.height) return G_NONE;
  return state.ground[y * state.width + x];
}

export const burning = (state: GameState, i: number): boolean => state.turn?.zones.some((z) => z.fire === true && z.tiles.includes(i)) === true;

/** 몬스터와 자동 걷기가 피하는 칸 */
export function groundBlocked(state: GameState, i: number): boolean {
  const g = state.ground?.[i] ?? G_NONE;
  return solidGround(g) || burning(state, i);
}

/** 아무것도 없는 바닥 (탈출구 · 상자 등을 놓을 때) */
export const plainGround = (state: GameState, x: number, y: number): boolean => groundAt(state, x, y) === G_NONE;

/** 이번 턴이 끝나면 가시가 솟는다 */
export const spikesNext = (state: GameState): boolean => state.turn !== undefined && state.spikesOff !== true && (state.turn.n + 1) % SPIKE_EVERY === 0;
export const spikesUp = (state: GameState): boolean => state.turn !== undefined && state.spikesOff !== true && state.turn.n > 0 && state.turn.n % SPIKE_EVERY === 0;

export const solidAt = (state: GameState, x: number, y: number): boolean => x < 0 || y < 0 || x >= state.width || y >= state.height || isBlockingTile(state.tiles[y * state.width + x]);
