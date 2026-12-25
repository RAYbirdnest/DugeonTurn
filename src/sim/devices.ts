// 손으로 다루는 것들 (v5.1): 벽 횃불 · 화로 · 기름에 불 붙이기 · 지렛대 · 종 · 벽에 새긴 지도.
// 바로 앞에 두고 바라보면 상호작용할 수 있다. 자리는 층을 만들 때 정해진다.
import { deed } from './deeds';
import { isBlockingTile, TILE_CRACK, TILE_FLOOR, TILE_WALL } from './constants';
import { G_BARREL, G_BRAZIER, G_BRAZIER_LIT, G_NONE, G_OIL, G_PIT, G_SPIKE, G_STAIRS, groundAt } from './ground';
import { rngPercent, type Rng } from './rng';
import { breakWall, ignite } from './terrain';
import { torchAhead, torchesOf, torchOut } from './torch';
import type { Dir, GameState } from './types';
import { pct } from './util';

export type DeviceKind = 'spikes' | 'gate' | 'bell' | 'tablet';
export interface Device {
  kind: DeviceKind;
  /** 앞 칸 */
  fx: number;
  fy: number;
  /** 앞 칸에서 볼 때 벽이 있는 쪽 */
  side: Dir;
  used: boolean;
  /** 종: 다시 울릴 수 있는 턴 */
  ready?: number;
}

const VEC: Readonly<Record<Dir, readonly [number, number]>> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const SIDES: readonly Dir[] = ['up', 'right', 'down', 'left'];
/** 종소리가 닿는 거리 · 다시 울리기까지 */
const BELL_REACH = 14;
const BELL_EVERY = 20;

export type FrontKind = 'torch' | 'brazier' | 'oil' | 'device';
export interface Front {
  kind: FrontKind;
  label: string;
  /** 이번 행동의 모습 (화면 · 소리) */
  used: 'light' | 'douse' | 'lever' | 'bell' | 'read';
}

export const deviceAhead = (state: GameState): number => {
  const h = state.hero;
  return state.devices?.findIndex((d) => d.fx === h.x && d.fy === h.y && d.side === state.turn?.facing) ?? -1;
};

/** 바라보는 바로 앞에서 할 수 있는 일 */
export function frontTarget(state: GameState): Front | null {
  const t = state.turn;
  const h = state.hero;
  if (t === undefined || state.ground === undefined || state.training === true) return null;
  const d = state.devices?.[deviceAhead(state)];
  if (d !== undefined) {
    if (d.kind === 'spikes') return { kind: 'device', label: state.spikesOff === true ? '지렛대: 가시 다시 켜기' : '지렛대: 가시 멈추기', used: 'lever' };
    if (d.kind === 'gate' && !d.used) return { kind: 'device', label: '지렛대 당기기', used: 'lever' };
    if (d.kind === 'bell' && (d.ready ?? 0) <= t.n) return { kind: 'device', label: '종 울려 적 꾀기', used: 'bell' };
    if (d.kind === 'tablet' && !d.used) return { kind: 'device', label: '벽에 새긴 지도 읽기', used: 'read' };
    return null;
  }
  const k = torchAhead(state);
  if (k >= 0) return torchOut(state, k) ? { kind: 'torch', label: '횃불 켜기', used: 'light' } : { kind: 'torch', label: '횃불 끄기', used: 'douse' };
  const [dx, dy] = VEC[t.facing];
  const g = groundAt(state, h.x + dx, h.y + dy);
  if (g === G_BRAZIER) return { kind: 'brazier', label: '화로에 불 피우기', used: 'light' };
  if (g === G_BRAZIER_LIT) return { kind: 'brazier', label: '화로 불 끄기', used: 'douse' };
  // 내가 기름 위에 있으면 같이 타므로 붙이지 않는다
  if (g === G_OIL && groundAt(state, h.x, h.y) !== G_OIL) return { kind: 'oil', label: '기름에 불 붙이기', used: 'light' };
  return null;
}

export function useFront(state: GameState, what: Front): void {
  const t = state.turn;
  const h = state.hero;
  const g = state.ground;
  if (t === undefined || g === undefined) return;
  t.used = what.used;
  if (what.kind === 'torch' || what.kind === 'brazier') deed(state, what.used === 'light' ? 'light' : 'dark');
  const say = (text: string, type: 'item' | 'warn' = 'item'): void => void state.events.push({ type, text });
  const [dx, dy] = VEC[t.facing];
  const i = (h.y + dy) * state.width + h.x + dx;
  if (what.kind === 'torch') {
    const k = torchAhead(state);
    if (what.used === 'light') {
      state.doused = (state.doused ?? []).filter((x) => x !== k);
      say('횃불을 켰다. 둘레가 환해졌다');
    } else {
      (state.doused ??= []).push(k);
      say('횃불을 껐다. 어두운 곳에서는 적이 나를 잘 못 본다');
    }
    return;
  }
  if (what.kind === 'oil') {
    ignite(state, i);
    return;
  }
  if (what.kind === 'brazier') {
    if (what.used === 'douse') {
      g[i] = G_BRAZIER;
      say('화로의 불을 껐다');
      return;
    }
    g[i] = G_BRAZIER_LIT;
    const warmed = state.warmed?.includes(i) === true;
    (state.warmed ??= []).push(i);
    const heal = warmed ? 0 : Math.min(h.maxHp - h.hp, pct(h.maxHp, 8));
    h.hp += heal;
    say(heal > 0 ? `화로에 불을 피워 몸을 녹였다: 체력 +${heal}` : '화로에 불을 피웠다. 걷어차면 앞으로 불이 쏟아진다');
    return;
  }
  const d = state.devices?.[deviceAhead(state)];
  if (d === undefined) return;
  d.used = true;
  deed(state, d.kind === 'bell' ? 'bell' : d.kind === 'spikes' || d.kind === 'gate' ? 'lever' : 'tablet');
  if (d.kind === 'spikes') {
    state.spikesOff = state.spikesOff !== true;
    say(state.spikesOff ? '철컥! 이 층의 가시가 모두 멈췄다' : '철컥! 가시가 다시 움직인다', 'warn');
  } else if (d.kind === 'gate') openGate(state, say);
  else if (d.kind === 'bell') ringBell(state, d, say);
  else readTablet(state, say);
}

/** 가장 가까운 금 간 벽이 열린다 */
function openGate(state: GameState, say: (text: string, type?: 'item' | 'warn') => void): void {
  const h = state.hero;
  const W = state.width;
  let best = -1;
  let far = 9999;
  for (let i = 0; i < state.tiles.length; i++) {
    if (state.tiles[i] !== TILE_CRACK) continue;
    const d = Math.abs((i % W) - h.x) + Math.abs(Math.floor(i / W) - h.y);
    if (d < far) {
      far = d;
      best = i;
    }
  }
  if (best < 0) {
    say('철컥! 아무 일도 일어나지 않았다');
    return;
  }
  const x = best % W;
  const y = Math.floor(best / W);
  breakWall(state, x, y);
  for (let yy = y - 4; yy <= y + 4; yy++) for (let xx = x - 4; xx <= x + 4; xx++) if (xx >= 0 && yy >= 0 && xx < W && yy < state.height) state.explored[yy * W + xx] = 1;
  say('철컥! 멀리서 돌이 갈리는 소리가 났다. 열린 곳이 지도에 표시됐다', 'warn');
}

/** 종소리: 나를 모르는 적이 종 앞으로 모인다 */
function ringBell(state: GameState, d: Device, say: (text: string, type?: 'item' | 'warn') => void): void {
  const t = state.turn;
  if (t === undefined) return;
  d.ready = t.n + BELL_EVERY;
  let n = 0;
  for (const m of state.monsters) {
    if (!m.alive || m.active || m.mood === undefined || Math.max(Math.abs(m.x - d.fx), Math.abs(m.y - d.fy)) > BELL_REACH) continue;
    if (m.mood === 'sleep' && rngPercent(state) >= 70) continue;
    m.mood = 'patrol';
    m.lure = { x: d.fx, y: d.fy, left: 24 };
    n++;
  }
  say(n > 0 ? `종소리에 ${n}마리가 이쪽으로 몰려온다. 숨어서 맞이하세요` : '종소리가 텅 빈 복도로 퍼져 나갔다', 'warn');
}

function readTablet(state: GameState, say: (text: string, type?: 'item' | 'warn') => void): void {
  const h = state.hero;
  const W = state.width;
  let stairs = false;
  const show = (cx: number, cy: number, r: number): void => {
    for (let y = Math.max(0, cy - r); y <= Math.min(state.height - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(W - 1, cx + r); x++) state.explored[y * W + x] = 1;
  };
  show(h.x, h.y, 14);
  state.ground?.forEach((g, i) => {
    if (g !== G_STAIRS) return;
    stairs = true;
    show(i % W, Math.floor(i / W), 3);
  });
  say(stairs ? '벽에 새긴 지도를 읽었다. 둘레와 계단이 지도에 표시됐다' : '벽에 새긴 지도를 읽었다. 둘레가 지도에 표시됐다');
}

/** 걷어찬 화로: 켜져 있으면 앞으로 세 칸 불이 쏟아진다 */
export function kickBrazier(state: GameState, x: number, y: number, dx: number, dy: number): void {
  const t = state.turn;
  const g = state.ground;
  const W = state.width;
  if (t === undefined || g === undefined) return;
  const lit = g[y * W + x] === G_BRAZIER_LIT;
  g[y * W + x] = G_NONE;
  state.events.push({ type: 'heroAct', text: '화로를 걷어찼다!' });
  if (!lit) return;
  const tiles: number[] = [];
  for (let k = 0; k <= 3; k++) {
    const xx = x + dx * k;
    const yy = y + dy * k;
    if (xx < 0 || yy < 0 || xx >= W || yy >= state.height || isBlockingTile(state.tiles[yy * W + xx])) break;
    const gv = g[yy * W + xx];
    if (gv === G_PIT) break;
    tiles.push(yy * W + xx);
    if (gv === G_BARREL) break;
  }
  t.zones.push({ tiles, left: 5, lava: true, fire: true });
  for (const i of tiles) ignite(state, i);
  state.events.push({ type: 'warn', text: '타는 숯이 앞으로 쏟아졌다!' });
}

/** 층을 만들 때 벽 장치를 단다 (횃불 · 물건이 없는 방의 벽) */
export function placeDevices(state: GameState, rng: Rng): void {
  const W = state.width;
  const list: Device[] = [];
  state.devices = list;
  const torch = new Set(torchesOf(state).map((t) => `${t.fx},${t.fy},${t.side}`));
  const put = (kind: DeviceKind): void => {
    for (let k = 0; k < 120; k++) {
      const r = state.rooms[rng.int(0, state.rooms.length - 1)];
      const side = SIDES[rng.int(0, 3)];
      const x = side === 'left' ? r.x : side === 'right' ? r.x + r.w - 1 : rng.int(r.x + 1, r.x + r.w - 2);
      const y = side === 'up' ? r.y : side === 'down' ? r.y + r.h - 1 : rng.int(r.y + 1, r.y + r.h - 2);
      const [dx, dy] = VEC[side];
      if (r.locked || state.tiles[y * W + x] !== TILE_FLOOR || state.tiles[(y + dy) * W + x + dx] !== TILE_WALL || state.ground?.[y * W + x] !== G_NONE) continue;
      if (torch.has(`${x},${y},${side}`) || list.some((d) => d.fx === x && d.fy === y) || state.containers.some((c) => c.x === x && c.y === y) || state.sites.some((s) => s.x === x && s.y === y) || state.exits.some((e) => e.x === x && e.y === y)) continue;
      list.push({ kind, fx: x, fy: y, side, used: false });
      return;
    }
  };
  if (state.ground?.includes(G_SPIKE) === true) put('spikes');
  if (state.tiles.includes(TILE_CRACK)) put('gate');
  put('bell');
  put('bell');
  put('tablet');
}
