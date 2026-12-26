// 함께 싸우는 몬스터 (v6.6): 둘러싸기 · 사수 곁 지키기 · 몰아치기 · 도망쳐 알리기. 층 탐험에서만 쓴다.
import { isBlockingTile } from './constants';
import { groundBlocked } from './ground';
import { heroAt } from './heroes';
import { defOf } from './monsters';
import { roleOf } from './roles';
import { wake } from './stealth';
import type { GameState, Monster } from './types';
import { hasLineOfSight } from './vision';
import { distanceField, monsterAt } from './world';

const STEPS: readonly (readonly [number, number])[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
/** 이만큼 다치면 마지막 남은 하나가 달아난다 % · 달아나는 적을 칠 때 피해 % */
const FLEE_HP_PCT = 40;
export const FLEE_HIT_PCT = 150;
/** 방패병이 곁의 사수 · 치유사를 가려 줄 때 들어가는 피해 % */
export const WARD_CUT_PCT = 60;

const cheb = (ax: number, ay: number, bx: number, by: number): number => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

/** 층 탐험 (일반 · 나이트메어) */
export const teamwork = (state: GameState): boolean => state.floor !== undefined && state.training !== true;

const open = (state: GameState, x: number, y: number): boolean => {
  if (x < 0 || y < 0 || x >= state.width || y >= state.height) return false;
  const i = y * state.width + x;
  return !isBlockingTile(state.tiles[i]) && state.collapsed[i] !== 1 && !groundBlocked(state, i) && monsterAt(state, x, y) === undefined && !heroAt(state, x, y);
};

/** 큰 기술을 준비할 확률 %: 깊을수록, 동료가 먼저 준비했을수록 잦다 */
export function heavyChance(state: GameState, base: number): number {
  if (!teamwork(state)) return base;
  const f = state.floor ?? 1;
  return base + (f - 1) * 5 + (f >= 2 && (state.turn?.winds.length ?? 0) > 0 ? 15 : 0);
}

/** 앞이 막히면 줄 서지 않고 옆으로 돌아 빈 칸을 찾는다 */
export function surround(state: GameState, m: Monster): boolean {
  const h = state.hero;
  if (!teamwork(state) || cheb(m.x, m.y, h.x, h.y) > 5) return false;
  if (!state.monsters.some((o) => o !== m && o.alive && o.active && Math.abs(o.x - h.x) + Math.abs(o.y - h.y) === 1)) return false;
  const W = state.width;
  const goals = new Set(STEPS.map(([dx, dy]) => [h.x + dx, h.y + dy] as const).filter(([x, y]) => open(state, x, y)).map(([x, y]) => y * W + x));
  if (goals.size === 0) return false;
  const first = new Map<number, number>([[m.y * W + m.x, -1]]);
  let front = [m.y * W + m.x];
  for (let n = 0; n < 9 && front.length > 0; n++) {
    const next: number[] = [];
    for (const i of front) {
      for (const [dx, dy] of STEPS) {
        const x = (i % W) + dx;
        const y = Math.floor(i / W) + dy;
        const j = y * W + x;
        if (first.has(j) || !open(state, x, y)) continue;
        const f = first.get(i) ?? -1;
        first.set(j, f < 0 ? j : f);
        if (goals.has(j)) {
          const go = first.get(j) ?? j;
          m.x = go % W;
          m.y = Math.floor(go / W);
          return true;
        }
        next.push(j);
      }
    }
    front = next;
  }
  return false;
}

/** 방패병: 쏘고 있는 사수 곁에서 두 칸 넘게 떨어지지 않는다 */
export function holdLine(state: GameState, m: Monster): boolean {
  const h = state.hero;
  if (!teamwork(state) || roleOf(m.kind) !== 'shield' || cheb(m.x, m.y, h.x, h.y) <= 2) return false;
  return state.monsters.some((o) => o.alive && o.active && o.stun === 0 && o.groggy === 0 && roleOf(o.kind) === 'archer' && cheb(o.x, o.y, m.x, m.y) === 2 && cheb(o.x, o.y, h.x, h.y) > cheb(m.x, m.y, h.x, h.y) && hasLineOfSight(state, o.x, o.y, h.x, h.y));
}

/** 이 몬스터를 가려 주는 방패병 (바로 곁에 있고 나와 더 가깝다) */
export function wardOf(state: GameState, m: Monster, up: (o: Monster) => boolean): Monster | undefined {
  const role = roleOf(m.kind);
  if (!teamwork(state) || (role !== 'archer' && role !== 'healer')) return undefined;
  const h = state.hero;
  return state.monsters.find((o) => o !== m && o.alive && o.active && roleOf(o.kind) === 'shield' && cheb(o.x, o.y, m.x, m.y) <= 1 && Math.abs(o.x - h.x) + Math.abs(o.y - h.y) < Math.abs(m.x - h.x) + Math.abs(m.y - h.y) && up(o));
}

/** 혼자 남아 크게 다치면 다른 방의 동료를 깨우러 달아난다 (한 번만) */
export function flee(state: GameState, m: Monster): boolean {
  const t = state.turn;
  if (t === undefined) return false;
  if (m.flee === undefined) {
    if (!teamwork(state) || (state.floor ?? 1) < 2 || m.fled === true || m.mark !== undefined || m.tier === 'nightmare' || (m.tier === 'elite' && state.difficulty !== 'nightmare') || m.trait !== undefined || m.kind === 'mimic' || m.kind === 'stalker' || m.hp * 100 >= m.maxHp * FLEE_HP_PCT) return false;
    const def = defOf(state, m);
    if (def.boss === true || def.named !== undefined || m.bossSummon === true) return false;
    if (state.monsters.some((o) => o !== m && o.alive && o.active && cheb(o.x, o.y, m.x, m.y) <= 7)) return false;
    let to: Monster | undefined;
    let low = 19;
    for (const o of state.monsters) {
      if (!o.alive || o.active || o.mood === undefined || o.roomId === m.roomId || defOf(state, o).boss === true) continue;
      const d = Math.abs(o.x - m.x) + Math.abs(o.y - m.y);
      if (d < low) {
        low = d;
        to = o;
      }
    }
    m.fled = true;
    if (to === undefined) return false;
    m.flee = { x: to.x, y: to.y, left: 16 };
    state.events.push({ type: 'warn', text: `${def.name}이(가) 동료를 부르러 달아난다! 쫓아가 치면 피해 1.5배` });
    return true;
  }
  const f = m.flee;
  f.left--;
  const near = state.monsters.find((o) => o !== m && o.alive && !o.active && o.mood !== undefined && cheb(o.x, o.y, m.x, m.y) <= 2);
  if (near !== undefined) {
    m.flee = undefined;
    wake(state, near, '달려온 동료의 외침에 깨어났다');
    return true;
  }
  if (f.left <= 0) {
    m.flee = undefined;
    return false;
  }
  // 세 턴에 한 번은 숨을 고른다 (쫓아가면 잡을 수 있다)
  if (f.left % 3 === 0) return true;
  const dist = distanceField(state, [f]);
  let best = dist[m.y * state.width + m.x];
  let go: readonly [number, number] | null = null;
  for (const [dx, dy] of STEPS) {
    const x = m.x + dx;
    const y = m.y + dy;
    if (!open(state, x, y) || dist[y * state.width + x] >= best) continue;
    best = dist[y * state.width + x];
    go = [x, y];
  }
  if (go === null) {
    // 길이 막히면 돌아서서 싸운다
    m.flee = undefined;
    return false;
  }
  m.x = go[0];
  m.y = go[1];
  return true;
}
