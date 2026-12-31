// 길 찾기와 자동 탐험 (v6.8): 본 적 있는 칸만 밟는다. 게임 규칙을 바꾸지 않고 갈 곳만 골라 준다.
import { goalMarks } from './sim/goals';
import { josa } from './sim/josa';
import { isBlockingTile, TILE_CRACK, TILE_DOOR, TILE_WALL } from './sim/constants';
import { G_SPIKE, G_STAIRS, groundBlocked } from './sim/ground';
import { isInfernoLavaTile } from './sim/sim';
import { isVisible } from './sim/vision';
import type { GameState } from './sim/types';

interface Reach {
  from: Int32Array;
  /** 가까운 순서 */
  order: number[];
}

const lockedDoor = (state: GameState, i: number): boolean => {
  if (state.tiles[i] !== TILE_DOOR) return false;
  const W = state.width;
  return [i - 1, i + 1, i - W, i + W].some((j) => state.roomOf[j] >= 0 && state.rooms[state.roomOf[j]]?.locked === true);
};

/** 지금 자리에서 걸어갈 수 있는 칸들. goal은 위험해도 목적지로 허락한다. 용암 금은 되도록 돌아간다 */
function reach(state: GameState, goal: number, lava: boolean, spikes = false): Reach {
  const W = state.width;
  const n = W * state.height;
  const h = state.hero;
  const avoid = new Uint8Array(n);
  for (const m of state.monsters) if (m.alive && isVisible(state, m.x, m.y)) avoid[m.y * W + m.x] = 1;
  for (const z of state.turn?.zones ?? []) for (const i of z.tiles) avoid[i] = 1;
  for (const q of state.turn?.winds ?? []) for (const i of q.tiles) avoid[i] = 1;
  const from = new Int32Array(n).fill(-2);
  const start = h.y * W + h.x;
  from[start] = -1;
  const order = [start];
  for (let k = 0; k < order.length; k++) {
    const cur = order[k];
    if (cur === goal) break;
    const cx = cur % W;
    const cy = Math.floor(cur / W);
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const x = cx + dx;
      const y = cy + dy;
      if (x < 0 || y < 0 || x >= W || y >= state.height) continue;
      const i = y * W + x;
      if (from[i] !== -2 || state.tiles[i] === TILE_WALL || state.tiles[i] === TILE_CRACK || state.explored[i] !== 1 || state.collapsed[i] === 1) continue;
      // 구덩이 · 폭발통 · 가시 · 잠긴 문은 목적지가 아니면 피한다
      if (i !== goal && (avoid[i] === 1 || groundBlocked(state, i) || (!spikes && state.ground?.[i] === G_SPIKE) || lockedDoor(state, i) || (!lava && isInfernoLavaTile(state, x, y)))) continue;
      from[i] = cur;
      order.push(i);
    }
  }
  return { from, order };
}

function trace(R: Reach, goal: number): number[] {
  const path: number[] = [];
  for (let i = goal; R.from[i] !== -1; i = R.from[i]) path.unshift(i);
  return path;
}

/** 목적지까지 가는 길 (갈 수 없으면 null, 이미 거기면 []) */
export function walkPath(state: GameState, tx: number, ty: number): number[] | null {
  const goal = ty * state.width + tx;
  for (const lava of [false, true]) {
    const R = reach(state, goal, lava);
    if (R.from[goal] !== -2) return trace(R, goal);
  }
  return null;
}

/** 아직 못 본 곳과 맞닿은 가장 가까운 칸 */
export function nextFrontier(state: GameState, skip: ReadonlySet<number>, spikes = false): number | null {
  const W = state.width;
  for (const lava of [false, true]) {
    for (const i of reach(state, -1, lava, spikes).order) {
      if (skip.has(i)) continue;
      const x = i % W;
      const y = Math.floor(i / W);
      if ((x > 0 && state.explored[i - 1] === 0) || (x < W - 1 && state.explored[i + 1] === 0) || (y > 0 && state.explored[i - W] === 0) || (y < state.height - 1 && state.explored[i + W] === 0)) return i;
    }
  }
  return null;
}

/** 갈 수 있는 칸 가운데 (x, y)에 가장 가까운 곳 */
export function nearestTo(state: GameState, x: number, y: number, within = 999): number | null {
  const W = state.width;
  let best: number | null = null;
  let low = within + 0.5;
  for (const i of reach(state, y * W + x, true).order) {
    const d = Math.hypot((i % W) - x, Math.floor(i / W) - y);
    if (d < low) {
      low = d;
      best = i;
    }
  }
  return best;
}

export type Place = 'stairs' | 'exit' | 'loot' | 'goal';

/** 지도에서 아는 곳: 계단 · 열린 탈출구(정확한 자리를 모르면 그 근처) · 남은 상자. 없으면 null */
export function knownPlace(state: GameState, what: Place): { x: number; y: number; sure: boolean } | null {
  const W = state.width;
  const h = state.hero;
  const near = <T extends { x: number; y: number }>(list: T[]): T | null => list.sort((a, b) => Math.abs(a.x - h.x) + Math.abs(a.y - h.y) - Math.abs(b.x - h.x) - Math.abs(b.y - h.y))[0] ?? null;
  if (what === 'goal') {
    const g = near(goalMarks(state).map((q) => ({ x: q.x, y: q.y })));
    return g === null ? null : { ...g, sure: true };
  }
  if (what === 'stairs') {
    const i = state.ground?.findIndex((g, k) => g === G_STAIRS && state.explored[k] !== 0) ?? -1;
    return i < 0 ? null : { x: i % W, y: Math.floor(i / W), sure: true };
  }
  if (what === 'exit') {
    const open = state.exits.filter((e) => e.open);
    const seen = near(open.filter((e) => state.explored[e.y * W + e.x] === 1));
    if (seen !== null) return { x: seen.x, y: seen.y, sure: true };
    const hint = near(open.filter((e) => !e.fixed).map((e) => ({ x: e.hintX, y: e.hintY })));
    return hint === null ? null : { ...hint, sure: false };
  }
  const box = near(state.containers.filter((c) => c.kind !== 'stash' && state.explored[c.y * W + c.x] !== 0 && ((c.kind === 'chest' && !c.generated) || c.items.length > 0)).map((c) => ({ x: c.x, y: c.y })));
  return box === null ? null : { ...box, sure: true };
}

/** 자동 탐험을 멈출 만한 발견들 (이름표 → 알림 글) */
export function finds(state: GameState): Map<string, string> {
  const W = state.width;
  const out = new Map<string, string>();
  const seen = (x: number, y: number): boolean => state.explored[y * W + x] !== 0;
  for (const c of state.containers) if (c.kind !== 'stash' && seen(c.x, c.y) && ((c.kind === 'chest' && !c.generated) || c.items.length > 0)) out.set(`c${c.x},${c.y}`, c.kind === 'chest' ? '상자를 찾았다' : '떨어진 물건을 찾았다');
  for (const s of state.sites) if (!s.used && seen(s.x, s.y)) out.set(`s${s.x},${s.y}`, '살펴볼 곳을 찾았다');
  for (const d of state.devices ?? []) if (!d.used && seen(d.fx, d.fy)) out.set(`d${d.fx},${d.fy}`, '만져 볼 장치를 찾았다');
  for (const e of state.exits) if (e.open && seen(e.x, e.y)) out.set(`e${e.x},${e.y}`, '탈출구를 찾았다');
  for (const q of goalMarks(state)) if (state.goal?.foe === undefined && seen(q.x, q.y)) out.set(`q${q.x},${q.y}`, `층 목표: ${josa(q.label, '을', '를')} 찾았다`);
  const g = state.goblinMerchant ?? null;
  if (g !== null && seen(g.x, g.y)) out.set('g', '고블린 상인을 찾았다');
  if (knownPlace(state, 'stairs') !== null) out.set('stairs', '아래로 가는 계단을 찾았다');
  return out;
}

/** 이 칸이 걸을 수 있는 바닥인가 (지도에서 누를 때) */
export const walkable = (state: GameState, i: number): boolean => state.explored[i] === 1 && (state.tiles[i] === TILE_DOOR || !isBlockingTile(state.tiles[i]));

/** 가시 바닥 너머에만 못 본 곳이 있다: 가시 바로 앞까지 가는 길 (없으면 null) */
export function spikeGate(state: GameState, skip: ReadonlySet<number>): number[] | null {
  const goal = nextFrontier(state, skip, true);
  if (goal === null) return null;
  const path = trace(reach(state, goal, true, true), goal);
  const k = path.findIndex((i) => state.ground?.[i] === G_SPIKE);
  return k < 0 ? null : path.slice(0, k);
}
