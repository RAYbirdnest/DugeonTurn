// 던전 벽 횃불의 자리와 밝은 곳 (v5.0에서 render에서 옮김). 불을 끄면 그 둘레가 어두워져 적이 나를 잘 못 본다.
import { isBlockingTile, TILE_WALL } from './constants';
import { MONSTERS } from './data';
import { G_BRAZIER_LIT } from './ground';
import type { Dir, GameState } from './types';
import { hasLineOfSight } from './vision';

export interface Torch {
  /** 불꽃 자리 (지도 좌표) */
  x: number;
  y: number;
  /** 비추는 앞 칸 */
  fx: number;
  fy: number;
  /** 앞 칸에서 볼 때 횃불이 있는 쪽 */
  side: Dir;
}

const spots = new WeakMap<Uint8Array, Torch[]>();
const FACES: readonly (readonly [number, number, Dir])[] = [
  [0, 1, 'up'],
  [0, -1, 'down'],
  [1, 0, 'left'],
  [-1, 0, 'right'],
];
/** 횃불이 밝히는 거리 */
const LIT = 3;

export function torchesOf(state: GameState): readonly Torch[] {
  const hit = spots.get(state.tiles);
  if (hit !== undefined) return hit;
  const W = state.width;
  const H = state.height;
  const list: Torch[] = [];
  const open = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H && !isBlockingTile(state.tiles[y * W + x]);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (state.tiles[y * W + x] !== TILE_WALL) continue;
      for (const [dx, dy, side] of FACES) {
        if (!open(x + dx, y + dy)) continue;
        // 벽을 따라 네 칸마다 하나 (면마다 어긋나게)
        const along = dx === 0 ? x : y;
        const row = dx === 0 ? y : x;
        if ((along + row * 3 + (dx + dy > 0 ? 0 : 2)) % 4 !== 0) continue;
        list.push({ x: x + 0.5 + dx * 0.57, y: y + 0.5 + dy * 0.57, fx: x + dx, fy: y + dy, side });
      }
    }
  }
  spots.set(state.tiles, list);
  return list;
}

export const torchOut = (state: GameState, k: number): boolean => state.doused?.includes(k) === true;

/** 층에 들어설 때 걸린 횃불의 이만큼은 꺼져 있다 (v9.8, %). 앞에 서서 켤 수 있다 */
const DEAD_TORCH_PCT = 62;
/** 보스 방의 횃불은 모두 켜 둔다 (이졸데의 방은 빛이 규칙이다) */
export function dimTorches(state: GameState): void {
  const bossRooms = new Set(state.monsters.filter((m) => MONSTERS[m.kind].boss === true).map((m) => m.roomId));
  const out: number[] = [];
  torchesOf(state).forEach((t, k) => {
    const room = state.roomOf[t.fy * state.width + t.fx];
    if (bossRooms.has(room)) return;
    const h = (Math.imul(t.fx * 73 + t.fy * 179 + (state.floor ?? 1) * 31, 2654435761) ^ Math.imul(state.seed | 0, 40503)) >>> 0;
    if (h % 100 < DEAD_TORCH_PCT) out.push(k);
  });
  state.doused = out;
}

/** 불 켜진 화로의 칸들 */
export function litBraziers(state: GameState): number[] {
  const out: number[] = [];
  state.ground?.forEach((g, i) => {
    if (g === G_BRAZIER_LIT) out.push(i);
  });
  return out;
}

/** 횃불이나 화로의 빛이 닿는 칸 */
export function isLit(state: GameState, x: number, y: number): boolean {
  const W = state.width;
  if (litBraziers(state).some((i) => Math.max(Math.abs((i % W) - x), Math.abs(Math.floor(i / W) - y)) <= LIT + 1 && hasLineOfSight(state, i % W, Math.floor(i / W), x, y))) return true;
  return torchesOf(state).some((t, k) => Math.max(Math.abs(t.fx - x), Math.abs(t.fy - y)) <= LIT && !torchOut(state, k) && hasLineOfSight(state, t.fx, t.fy, x, y));
}

/** 내가 선 자리를 밝히는 횃불을 모두 끈다 (맹약 「밤눈」). 끈 수 */
export function snuff(state: GameState): number {
  const h = state.hero;
  let n = 0;
  torchesOf(state).forEach((t, k) => {
    if (torchOut(state, k) || Math.max(Math.abs(t.fx - h.x), Math.abs(t.fy - h.y)) > LIT + 1) return;
    (state.doused ??= []).push(k);
    n++;
  });
  return n;
}

/** 내가 바라보는 벽에 걸린 횃불 번호 (없으면 -1) */
export function torchAhead(state: GameState): number {
  const h = state.hero;
  const f = state.turn?.facing;
  if (f === undefined) return -1;
  return torchesOf(state).findIndex((t) => t.fx === h.x && t.fy === h.y && t.side === f);
}
