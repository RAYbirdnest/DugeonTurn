// 1인칭 던전 화면 (v4.0). 벽과 바닥은 낮은 해상도 버퍼에 광선으로 그리고, 몬스터와 물건은 원본 그림을 세워 그린다.
// 게임 규칙은 모른다: state를 읽어 그리고, 한 턴의 결과(noteFps)를 시간 순서대로 풀어 보여 준다.
import { currentWeapon, shieldUp } from '../sim/combat';
import { isBlockingTile, TILE_DOOR, TILE_WALL, TURN_TICKS } from '../sim/constants';
import { WEAPONS } from '../sim/data';
import { RARITIES, RARITY_COLOR } from '../sim/items';
import { defOf } from '../sim/monsters';
import { isInFog } from '../sim/phases';
import { isInfernoLavaTile } from '../sim/sim';
import { SITE_INFO } from '../sim/sites';
import { DIR_VEC, finishable } from '../sim/turn';
import type { Dir, GameState, Monster } from '../sim/types';
import { hasLineOfSight, isVisible } from '../sim/vision';
import { getCastleImage, type CastleAssetKey } from './castleImages';
import { getDungeonImage, type DungeonAssetKey } from './dungeonImages';
import { patternActive, patternDir, patternKind } from './fpsPattern';
import { getInfernoImage, type InfernoAssetKey } from './infernoImages';
import { lookupItemImage } from './itemImages';
import { type Rect, UI } from './layout';
import { monsterImage } from './monsterImages';
import { roundRect, txt } from './theme';

export const DIR_ORDER: readonly Dir[] = ['up', 'right', 'down', 'left'];
export const dirIndex = (d: Dir): number => DIR_ORDER.indexOf(d);
/** 보는 방향 기준 상대 방향 (0 앞 · 1 오른쪽 · 2 뒤 · 3 왼쪽) → 실제 방향 */
export const relDir = (facing: Dir, rel: number): Dir => DIR_ORDER[(dirIndex(facing) + rel) % 4];

const TEX = 128;
const FOV = 0.72;
const HOR = 0.47;
const BACK = 0.45;

interface Ent {
  x: number;
  y: number;
  hp: number;
  flash: number;
  kb: number;
  lunge: number;
  /** 쓰러지기 시작한 때 (0이면 살아 있음) */
  dead: number;
  /** 이 시각 뒤에 움직이기 시작한다 */
  hold: number;
}
interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  c: string;
  s: number;
}
interface Num {
  id: number;
  text: string;
  color: string;
  size: number;
  t: number;
  lane: number;
}
interface Shot {
  t: number;
  id: number;
  magic: boolean;
}
type Swing = { kind: 'slash' | 'chop' | 'thrust' | 'shot' | 'cast'; t: number; big: boolean };

let owner: GameState | null = null;
let ft = 0;
let last = 0;
let stop = 0;
let view = { x: 0, y: 0, a: 0, idx: 0, target: 0 };
let ents = new Map<number, Ent>();
let queue: { at: number; run: () => void }[] = [];
let sparks: Spark[] = [];
let nums: Num[] = [];
let shots: Shot[] = [];
let swing: Swing | null = null;
let shake = 0;
let hurt = 0;
let kick = 0;
let guardUp = 0;
let guardUntil = 0;
let banner: { text: string; color: string; t: number } | null = null;
let rects: { id: number; r: Rect; z: number }[] = [];
let sw = 1;
let sh = 1;

function own(state: GameState): void {
  if (owner === state) return;
  owner = state;
  const idx = dirIndex(state.turn?.facing ?? 'down');
  view = { x: state.hero.x + 0.5, y: state.hero.y + 0.5, a: (idx * Math.PI) / 2, idx, target: idx };
  ents = new Map();
  queue = [];
  sparks = [];
  nums = [];
  shots = [];
  swing = null;
  shake = hurt = kick = guardUp = guardUntil = stop = 0;
  banner = null;
  rects = [];
}

function entOf(m: Monster): Ent {
  let e = ents.get(m.id);
  if (e === undefined) {
    e = { x: m.x + 0.5, y: m.y + 0.5, hp: m.hp, flash: 0, kb: 0, lunge: 0, dead: 0, hold: 0 };
    ents.set(m.id, e);
  }
  return e;
}

const cl = (x: number): number => Math.max(0, Math.min(1, x));
const ease = (x: number): number => 1 - (1 - x) * (1 - x);

function burst(x: number, y: number, a: string, b: string, n: number): void {
  for (let i = 0; i < n; i++) {
    const q = Math.random() * Math.PI * 2;
    const s = 0.15 + Math.random() * 0.75;
    sparks.push({ x, y, vx: Math.cos(q) * s, vy: Math.sin(q) * s - 0.25, t: 0, c: i % 2 ? a : b, s: 0.004 + Math.random() * 0.009 });
  }
}

const SWING: Record<string, Swing['kind']> = { warrior: 'slash', barbarian: 'chop', rogue: 'thrust', ranger: 'shot', mage: 'cast' };
/** 내 공격이 닿는 때 · 몬스터의 공격이 닿는 때 (ms) */
const MY_HIT = 170;
const FOE_HIT = 330;

/** 한 턴의 결과를 시간 순서로 푼다: 내 공격 → 맞음 → 몬스터 차례 */
export function noteFps(state: GameState): void {
  const t = state.turn;
  if (t === undefined) return;
  own(state);
  const base = t.acted ? MY_HIT : 0;
  const foe = t.acted ? FOE_HIT + 90 : 110;
  const kind = SWING[state.hero.classId] ?? 'slash';
  if (t.acted) swing = { kind, t: 0, big: t.hits.some((x) => x.crit) };
  if (t.guard !== '') guardUntil = ft + 620;
  for (const m of state.monsters) if (ents.has(m.id) || m.active) entOf(m).hold = ft + (t.acted ? 260 : 40);
  let lane = 0;
  const idAt = (x: number, y: number): number => {
    let best = -1;
    for (const m of state.monsters) if (m.x === x && m.y === y && (m.alive || best < 0)) best = m.id;
    return best;
  };
  for (const hit of t.hits) {
    if (hit.hero) {
      const by = hit.by;
      const guard = t.guard !== '';
      if (by !== undefined) queue.push({ at: ft + foe - 110, run: () => (entOf(state.monsters[by]).lunge = 1) });
      queue.push({
        at: ft + foe,
        run: () => {
          if (guard) {
            kick = 0.8;
            shake = 9;
            stop = 60;
            burst(0.45, 0.55, '#fff3b0', '#8fe8ff', 16);
          } else {
            hurt = 1;
            shake = 16;
            stop = 50;
          }
          nums.push({ id: -1, text: `-${hit.amount}`, color: '#ff7a66', size: 1, t: 0, lane: lane++ % 3 });
        },
      });
      continue;
    }
    const id = idAt(hit.x, hit.y);
    const counter = hit.label === '반격' || hit.label === '방패 반사';
    const at = ft + (counter ? foe + 260 : base + (lane % 5) * 60);
    if (counter) queue.push({ at: at - MY_HIT, run: () => (swing = { kind, t: 0, big: true }) });
    const mine = lane++;
    if ((kind === 'shot' || kind === 'cast') && id >= 0) queue.push({ at: at - 120, run: () => shots.push({ t: 0, id, magic: kind === 'cast' }) });
    queue.push({
      at,
      run: () => {
        const m = state.monsters[id];
        if (m !== undefined) {
          const e = entOf(m);
          e.flash = 1;
          e.kb = hit.crit ? 1 : 0.6;
          e.hp = Math.max(0, e.hp - hit.amount);
          const r = rects.find((q) => q.id === id)?.r;
          if (r !== undefined) burst((r.x + r.w / 2) / sw, (r.y + r.h * 0.45) / sh, hit.blocked ? '#cfe4ff' : defOf(state, m).color, '#ffdf9a', hit.crit ? 24 : 13);
        }
        stop = Math.max(stop, hit.crit ? 120 : 60);
        shake = Math.max(shake, hit.crit ? 14 : 8);
        nums.push({ id, text: hit.crit ? `${hit.amount}!` : `${hit.amount}`, color: hit.crit ? '#ffd24a' : hit.blocked ? '#b8c4d4' : '#ffffff', size: hit.crit ? 1.35 : 1, t: 0, lane: mine % 3 });
      },
    });
  }
  const tail = queue.reduce((a, q) => Math.max(a, q.at), ft);
  for (const m of state.monsters) {
    if (m.alive) continue;
    const e = ents.get(m.id);
    if (e !== undefined && e.dead === 0) {
      e.dead = -1;
      queue.push({ at: Math.max(tail, ft + base) + 30, run: () => (e.dead = 1) });
    }
  }
  for (const ev of state.events) {
    if (ev.type === 'checkResolved') {
      const perfect = ev.text.includes('완벽한 막기');
      queue.push({
        at: ft + foe - 20,
        run: () => {
          banner = { text: perfect ? '완벽한 막기!' : '회피!', color: '#8fe8ff', t: 0 };
          if (perfect) {
            kick = 1;
            shake = 14;
            stop = 130;
            burst(0.45, 0.5, '#fff3b0', '#8fe8ff', 30);
          }
        },
      });
    } else if (ev.type === 'warn' && ev.text.includes('터졌다')) {
      queue.push({ at: ft + foe, run: () => { shake = 20; burst(0.5, 0.6, '#ff9a3a', '#ffe08a', 34); } });
    }
  }
  if (t.finish !== undefined) banner = null;
}

/** 마무리 성공을 크게 알린다 */
export function fpsBanner(text: string, color: string): void {
  banner = { text, color, t: 0 };
}

/** 공격 연출이 끝나지 않았다 (다음 공격을 잠깐 늦춘다) */
export const fpsBusy = (): boolean => swing !== null && swing.t < 240;

// ---- 텍스처 -----------------------------------------------------------------

const texData = new Map<string, Uint8ClampedArray>();
function texture(key: string, img: CanvasImageSource | null, flat: readonly [number, number, number]): Uint8ClampedArray {
  const hit = texData.get(key);
  if (hit !== undefined) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = TEX;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (g === null) return new Uint8ClampedArray(TEX * TEX * 4);
  if (img !== null) g.drawImage(img, 0, 0, TEX, TEX);
  else {
    g.fillStyle = `rgb(${flat.join(',')})`;
    g.fillRect(0, 0, TEX, TEX);
  }
  const d = g.getImageData(0, 0, TEX, TEX).data;
  // 그림이 아직 안 왔으면 다음 프레임에 다시 시도한다
  if (img !== null) texData.set(key, d);
  return d;
}

interface Theme {
  floor: Uint8ClampedArray[];
  wall: Uint8ClampedArray;
  door: Uint8ClampedArray;
  top: Uint8ClampedArray;
}
function themeOf(state: GameState): Theme {
  if (state.dungeonTheme === 'castle') {
    const g = (k: CastleAssetKey, f: readonly [number, number, number]): Uint8ClampedArray => texture(k, getCastleImage(k), f);
    return { floor: [g('castle_floor_0', [40, 44, 52]), g('castle_floor_1', [40, 44, 52]), g('castle_floor_2', [40, 44, 52])], wall: g('castle_wall', [70, 76, 88]), door: g('castle_door', [96, 66, 38]), top: g('castle_wall_top', [24, 27, 34]) };
  }
  if (state.dungeonTheme === 'inferno') {
    const g = (k: InfernoAssetKey, f: readonly [number, number, number]): Uint8ClampedArray => texture(k, getInfernoImage(k), f);
    return { floor: [g('inferno_floor_0', [40, 30, 28]), g('inferno_floor_1', [40, 30, 28]), g('inferno_floor_2', [40, 30, 28])], wall: g('inferno_wall', [66, 46, 40]), door: g('inferno_door', [96, 50, 30]), top: g('inferno_wall_top', [30, 20, 18]) };
  }
  const g = (k: DungeonAssetKey, f: readonly [number, number, number]): Uint8ClampedArray => texture(k, getDungeonImage(k), f);
  return { floor: [g('floor_0', [43, 36, 28]), g('floor_1', [43, 36, 28]), g('floor_2', [43, 36, 28])], wall: g('wall', [70, 58, 44]), door: g('door', [96, 66, 38]), top: g('wall_top', [34, 28, 22]) };
}

const tint = new Map<string, HTMLCanvasElement>();
function silhouette(key: string, img: HTMLImageElement, color: string): HTMLCanvasElement {
  const k = `${key}:${color}`;
  const hit = tint.get(k);
  if (hit !== undefined) return hit;
  const c = document.createElement('canvas');
  c.width = Math.min(256, img.naturalWidth);
  c.height = Math.round((c.width * img.naturalHeight) / img.naturalWidth);
  const g = c.getContext('2d');
  if (g !== null) {
    g.drawImage(img, 0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
  }
  tint.set(k, c);
  return c;
}

// ---- 벽 · 바닥 ----------------------------------------------------------------

let buf: HTMLCanvasElement | null = null;
let bctx: CanvasRenderingContext2D | null = null;
let image: ImageData | null = null;
let zbuf = new Float32Array(1);
let flags = new Uint8Array(1);
let marked: number[] = [];

/** 바닥 표시: 1 곧 맞음 · 2 폭발 · 3 거미줄 · 4 용암 · 5 균열 · 6 안개 · 7 한 턴 뒤 · 8 걸어갈 길 */
function markFloor(state: GameState, path: readonly number[]): void {
  const n = state.width * state.height;
  if (flags.length !== n) {
    flags = new Uint8Array(n);
    marked = [];
  }
  for (const i of marked) flags[i] = 0;
  marked = [];
  const put = (i: number, v: number): void => {
    flags[i] = v;
    marked.push(i);
  };
  const h = state.hero;
  for (let y = Math.max(0, h.y - 8); y <= Math.min(state.height - 1, h.y + 8); y++) {
    for (let x = Math.max(0, h.x - 8); x <= Math.min(state.width - 1, h.x + 8); x++) {
      if (isInfernoLavaTile(state, x, y)) put(y * state.width + x, 4);
      else if (isInFog(state, x, y)) put(y * state.width + x, 6);
    }
  }
  for (const i of path) put(i, 8);
  const t = state.turn;
  if (t === undefined) return;
  for (const z of t.zones) for (const i of z.tiles) put(i, z.web === true ? 3 : z.lava ? 4 : 5);
  for (const w of t.winds) if (w.delay === 1) for (const i of w.tiles) put(i, 7);
  for (const b of t.bombs) for (const i of b.tiles) put(i, 2);
  for (const w of t.winds) if (w.delay <= 0) for (const i of w.tiles) put(i, 1);
}

interface Cam {
  ca: number;
  sa: number;
  px: number;
  py: number;
  x: number;
  y: number;
  /** 버퍼 크기 · 지평선 · 벽 높이 배율 */
  rw: number;
  rh: number;
  hor: number;
  ph: number;
}

function drawRays(state: GameState, now: number, w: number, h: number): Cam | null {
  const rw = UI.touch ? 340 : 420;
  const rh = Math.max(120, Math.round((rw * h) / w));
  if (buf === null) {
    buf = document.createElement('canvas');
    bctx = buf.getContext('2d');
  }
  if (bctx === null) return null;
  if (image === null || buf.width !== rw || buf.height !== rh) {
    buf.width = rw;
    buf.height = rh;
    image = bctx.createImageData(rw, rh);
    zbuf = new Float32Array(rw);
  }
  const D = image.data;
  const T = themeOf(state);
  const W = state.width;
  const H = state.height;
  const ca = Math.sin(view.a);
  const sa = -Math.cos(view.a);
  const px = -sa * FOV;
  const py = ca * FOV;
  const cx = view.x - ca * BACK;
  const cy = view.y - sa * BACK;
  const hor = rh * HOR;
  const ph = rw * 0.535;
  const flick = 1 + 0.05 * Math.sin(now / 90) + 0.03 * Math.sin(now / 37);
  const pulse = 0.42 + 0.2 * Math.sin(now / 110);
  for (let y = 0; y < rh; y++) {
    const dy = y - hor;
    const floor = dy > 0;
    const d = (ph * 0.5) / Math.max(0.5, Math.abs(dy));
    const l = Math.min(1.25, 2.4 / (1 + d * d * 0.24)) * flick;
    const k = floor ? l * 1.3 : l * 0.62;
    let wx = cx + (ca - px) * d;
    let wy = cy + (sa - py) * d;
    const sx = (px * 2 * d) / rw;
    const sy = (py * 2 * d) / rw;
    let o = y * rw * 4;
    for (let x = 0; x < rw; x++, wx += sx, wy += sy, o += 4) {
      const ix = Math.floor(wx);
      const iy = Math.floor(wy);
      const fx = wx - ix;
      const fy = wy - iy;
      const mod = (((ix * 73856093) ^ (iy * 19349663)) >>> 0) % 20;
      const t = floor ? T.floor[mod < 12 ? 0 : mod < 17 ? 1 : 2] : T.top;
      const u = (((fy * TEX) | 0) * TEX + ((fx * TEX) | 0)) << 2;
      let r = t[u] * k * 1.12;
      let g = t[u + 1] * k;
      let b = t[u + 2] * k * 0.88;
      if (floor && ix >= 0 && iy >= 0 && ix < W && iy < H) {
        const f = flags[iy * W + ix];
        if (f !== 0) {
          const edge = fx < 0.05 || fx > 0.95 || fy < 0.05 || fy > 0.95;
          let a = 0;
          let cr = 0;
          let cg = 0;
          let cb = 0;
          if (f === 1) {
            a = edge ? 0.92 : pulse;
            cr = 255; cg = 52; cb = 30;
          } else if (f === 2) {
            a = edge ? 0.9 : pulse * 0.85;
            cr = 255; cg = 150; cb = 30;
          } else if (f === 3) {
            const ax = Math.abs(fx - 0.5);
            const ay = Math.abs(fy - 0.5);
            const ring = Math.max(ax, ay);
            a = ax < 0.015 || ay < 0.015 || Math.abs(ax - ay) < 0.015 || Math.abs(ring - 0.22) < 0.012 || Math.abs(ring - 0.4) < 0.012 ? 0.75 : 0.06;
            cr = cg = 220; cb = 230;
          } else if (f === 4) {
            a = 0.34 + 0.16 * Math.sin(now / 240 + ix + iy);
            cr = 255; cg = 96; cb = 24;
          } else if (f === 5) {
            a = edge ? 0.7 : 0.35;
            cr = 170; cg = 110; cb = 60;
          } else if (f === 6) {
            a = 0.42;
            cr = 120; cg = 26; cb = 110;
          } else if (f === 7) {
            a = edge ? 0.75 : 0.12;
            cr = 255; cg = 214; cb = 90;
          } else {
            const q = (fx - 0.5) * (fx - 0.5) + (fy - 0.5) * (fy - 0.5);
            a = q < 0.012 ? 0.85 : 0;
            cr = 255; cg = 226; cb = 150;
          }
          r += (cr - r) * a;
          g += (cg - g) * a;
          b += (cb - b) * a;
        }
      }
      D[o] = r;
      D[o + 1] = g;
      D[o + 2] = b;
      D[o + 3] = 255;
    }
  }
  for (let x = 0; x < rw; x++) {
    const q = (2 * x) / rw - 1;
    const rx = ca + px * q || 1e-6;
    const ry = sa + py * q || 1e-6;
    let mx = Math.floor(cx);
    let my = Math.floor(cy);
    const ax = Math.abs(1 / rx);
    const ay = Math.abs(1 / ry);
    const qx = rx < 0 ? -1 : 1;
    const qy = ry < 0 ? -1 : 1;
    let sx = (rx < 0 ? cx - mx : mx + 1 - cx) * ax;
    let sy = (ry < 0 ? cy - my : my + 1 - cy) * ay;
    let side = 0;
    let tile = TILE_WALL;
    for (let i = 0; i < 40; i++) {
      if (sx < sy) {
        sx += ax;
        mx += qx;
        side = 0;
      } else {
        sy += ay;
        my += qy;
        side = 1;
      }
      tile = mx < 0 || my < 0 || mx >= W || my >= H ? TILE_WALL : state.tiles[my * W + mx];
      if (isBlockingTile(tile)) break;
    }
    const d = Math.max(0.05, side === 1 ? sy - ay : sx - ax);
    zbuf[x] = d;
    let u = side === 1 ? cx + d * rx : cy + d * ry;
    u -= Math.floor(u);
    const hh = ph / d;
    const y0 = hor - hh / 2;
    const l = Math.min(1.3, 2.7 / (1 + d * d * 0.22)) * (side === 1 ? 1 : 0.72) * flick;
    const t = tile === TILE_DOOR ? T.door : T.wall;
    const tu = (u * TEX) | 0;
    for (let y = Math.max(0, Math.ceil(y0)); y < Math.min(rh, y0 + hh); y++) {
      const o = (y * rw + x) * 4;
      const v = (((((y - y0) / hh) * TEX) | 0) * TEX + tu) << 2;
      D[o] = t[v] * l * 1.5;
      D[o + 1] = t[v + 1] * l * 1.4;
      D[o + 2] = t[v + 2] * l * 1.28;
    }
  }
  bctx.putImageData(image, 0, 0);
  return { ca, sa, px, py, x: cx, y: cy, rw, rh, hor, ph };
}

// ---- 세워 그리기 ---------------------------------------------------------------

/** 지도 좌표 → 화면 (z: 앞쪽 거리, x: 가운데 기준 픽셀) */
function project(c: Cam, x: number, y: number): { x: number; z: number; foot: number; unit: number } | null {
  const dx = x - c.x;
  const dy = y - c.y;
  const det = c.px * c.sa - c.ca * c.py;
  const tx = (c.sa * dx - c.ca * dy) / det;
  const z = (-c.py * dx + c.px * dy) / det;
  if (z < 0.22) return null;
  const S = sw / c.rw;
  return { x: (sw / 2) * (1 + tx / z), z, foot: (c.hor + (c.ph / z) * 0.47) * S, unit: (c.ph / z) * S };
}

/** 벽에 가려지지 않은 세로 띠만 그린다 */
function occluded(ctx: CanvasRenderingContext2D, c: Cam, x0: number, x1: number, z: number, draw: () => void): boolean {
  const S = sw / c.rw;
  const a = Math.max(0, Math.floor(x0 / S));
  const b = Math.min(c.rw, Math.ceil(x1 / S));
  let run = -1;
  let any = false;
  for (let i = a; i <= b; i++) {
    const open = i < b && zbuf[i] > z;
    if (open && run < 0) run = i;
    if (!open && run >= 0) {
      any = true;
      ctx.save();
      ctx.beginPath();
      ctx.rect(run * S, -sh, (i - run) * S, sh * 3);
      ctx.clip();
      draw();
      ctx.restore();
      run = -1;
    }
  }
  return any;
}

const lightAt = (z: number): number => cl(1.3 / (1 + z * z * 0.085));

/** 작은 몬스터 · 큰 몬스터 */
const SIZE: Partial<Record<string, number>> = { rat: 0.56, slime: 0.66, spider: 0.66, goblin: 0.78, hellImp: 0.78, mimic: 0.7, skeletonArcher: 0.88, orc: 0.96, magmaGolem: 1.0, stalker: 1.04 };
function sizeOf(state: GameState, m: Monster): number {
  const def = defOf(state, m);
  return SIZE[m.kind] ?? (def.boss === true ? 1.12 : def.named !== undefined ? 1.04 : 0.88);
}

function drawMonster(ctx: CanvasRenderingContext2D, c: Cam, state: GameState, m: Monster, e: Ent, now: number, sel: boolean): void {
  const p = project(c, e.x, e.y);
  if (p === null) return;
  const def = defOf(state, m);
  const img = monsterImage(m.kind);
  const die = e.dead > 0 ? cl(e.dead / 520) : 0;
  const winding = state.turn?.winds.some((w) => w.monsterId === m.id) === true;
  const z = Math.max(0.45, p.z + Math.sin(Math.PI * e.kb) * 0.28 - Math.sin(Math.PI * e.lunge) * 0.42);
  const unit = (p.unit * p.z) / z;
  const hh = unit * sizeOf(state, m);
  const S = sw / c.rw;
  const gy = (c.hor + ((c.ph / z) * 0.47)) * S;
  const X = sw / 2 + ((p.x - sw / 2) * p.z) / z;
  const down = m.groggy > 0 || m.stun > 0;
  const bob = 1 + 0.012 * Math.sin(now / 380 + m.id * 2) + (winding ? 0.03 * Math.sin(now / 50) : 0);
  const tall = hh * bob * (1 - die * 0.8) * (m.groggy > 0 ? 0.93 : 1);
  const tier = def.named !== undefined ? '#ff8ad8' : m.tier === 'nightmare' ? '#ff4a3a' : m.tier === 'elite' ? '#ffd24a' : null;
  const seen = occluded(ctx, c, X - hh * 0.62, X + hh * 0.62, z, () => {
    ctx.globalAlpha = 1 - die * die;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(X, gy, hh * 0.26, hh * 0.055, 0, 0, Math.PI * 2);
    ctx.fill();
    if (tier !== null) {
      ctx.strokeStyle = tier;
      ctx.lineWidth = Math.max(1.5, hh * 0.012);
      ctx.stroke();
    }
    ctx.translate(X, gy);
    ctx.rotate(Math.sin(Math.PI * e.kb) * 0.1 * (m.id % 2 ? 1 : -1) + die * 0.5 + (m.groggy > 0 ? Math.sin(now / 260) * 0.05 : 0));
    if (img === null) {
      ctx.fillStyle = def.color;
      ctx.fillRect(-hh * 0.25, -tall, hh * 0.5, tall);
      return;
    }
    ctx.drawImage(img, -hh / 2, -tall, hh, tall);
    const l = lightAt(z);
    if (l < 0.97) {
      ctx.globalAlpha = (1 - die * die) * (1 - l);
      ctx.drawImage(silhouette(m.kind, img, '#0a0705'), -hh / 2, -tall, hh, tall);
    }
    const glow = e.flash > 0 ? e.flash * 0.9 : winding ? 0.18 + 0.14 * Math.sin(now / 90) : down ? 0.16 : 0;
    if (glow > 0) {
      ctx.globalAlpha = glow;
      ctx.drawImage(silhouette(m.kind, img, e.flash > 0 ? '#ffffff' : winding ? '#ff3018' : '#ffd24a'), -hh / 2, -tall, hh, tall);
    }
  });
  ctx.globalAlpha = 1;
  if (!seen || die > 0) return;
  rects.push({ id: m.id, r: { x: X - hh * 0.32, y: gy - hh, w: hh * 0.64, h: hh }, z });
  if (!m.active && m.hp >= m.maxHp && !sel) return;
  // 이름 · 체력 · 상태 (화면 위로 넘치면 안쪽으로 당긴다)
  const big = def.boss === true;
  const bw = Math.max(46, Math.min(150, hh * 0.44));
  const by = Math.max(UI.touch ? 74 : 104, gy - hh - 16);
  if (!big) {
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.fillRect(X - bw / 2 - 1, by - 1, bw + 2, 9);
    ctx.fillStyle = '#e0503a';
    ctx.fillRect(X - bw / 2, by, (bw * Math.max(0, e.hp)) / m.maxHp, 7);
  }
  if (sel) {
    ctx.strokeStyle = '#ffe296';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(X - bw / 2 - 3, by - 3, bw + 6, 13);
  }
  const wind = state.turn?.winds.find((w) => w.monsterId === m.id);
  const size = Math.max(12, Math.min(19, hh * 0.06));
  let label = '';
  let color = '#ffffff';
  if (wind !== undefined) {
    label = `! ${wind.name}${wind.delay > 0 ? ` (${wind.delay + 1}턴)` : ''}`;
    color = '#ffb090';
  } else if (m.groggy > 0) {
    label = finishable(m) ? '무력화! 공격하면 마무리' : `무력화 ${Math.ceil(m.groggy / TURN_TICKS)}턴`;
    color = '#ffd24a';
  } else if (m.stun > 0) {
    label = '기절';
    color = '#d0d0d0';
  } else if (m.regroup > 0) {
    label = '나를 놓침';
    color = '#7fd8ff';
  } else if (shieldUp(state, m)) {
    label = '방패 (정면 막음)';
    color = '#9fd0ff';
  } else if (z < 2.6) {
    label = def.name;
    color = tier ?? '#e6d8b8';
  }
  if (label !== '') txt(ctx, label, X, by - size * 0.75 - 2, size, color, { align: 'center', bold: true, shadow: true, baseline: 'middle' });
}

/** 물건 · 상자 · 탈출구처럼 바닥에 서 있는 그림 */
function drawThing(ctx: CanvasRenderingContext2D, c: Cam, x: number, y: number, size: number, img: CanvasImageSource | null, o: { alpha?: number; glow?: string; label?: string; labelColor?: string; spin?: number; lift?: number; now: number }): void {
  const p = project(c, x + 0.5, y + 0.5);
  if (p === null) return;
  const s = p.unit * size;
  const gy = p.foot - (o.lift ?? 0) * p.unit;
  const seen = occluded(ctx, c, p.x - s * 0.7, p.x + s * 0.7, p.z, () => {
    if (o.glow !== undefined) {
      const g = ctx.createRadialGradient(p.x, gy - s * 0.4, 1, p.x, gy - s * 0.4, s * 0.8);
      g.addColorStop(0, o.glow);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.45 + 0.2 * Math.sin(o.now / 260);
      ctx.fillStyle = g;
      ctx.fillRect(p.x - s, gy - s * 1.3, s * 2, s * 1.8);
    }
    ctx.globalAlpha = (o.alpha ?? 1) * (0.35 + 0.65 * lightAt(p.z));
    if (img !== null) {
      ctx.translate(p.x, gy - s / 2);
      if (o.spin !== undefined) ctx.rotate(o.spin);
      ctx.drawImage(img, -s / 2, -s / 2, s, s);
    }
  });
  ctx.globalAlpha = 1;
  if (seen && o.label !== undefined && p.z < 4.2) txt(ctx, o.label, p.x, gy - s * 1.08 - 6, Math.max(11, Math.min(15, p.unit * 0.06)), o.labelColor ?? '#ffe9a8', { align: 'center', bold: true, shadow: true, baseline: 'middle' });
}

// ---- 손에 든 무기와 방패 ----------------------------------------------------------

function drawHands(ctx: CanvasRenderingContext2D, state: GameState, now: number, walk: number): void {
  const h = state.hero;
  const w = sw;
  const H = sh;
  const id = h.weapons[h.weaponIdx];
  const shieldId = h.weapons.find((x) => WEAPONS[x].guardPct > 0 && WEAPONS[x].dmgType !== 'magic');
  const sway = Math.sin(now / 520) * H * 0.006 + Math.sin(walk * Math.PI) * H * 0.035;
  const want = ft < guardUntil || patternKind() === 'guard' ? 1 : 0;
  const pd = patternKind() === 'guard' ? patternDir(now) : null;
  const pushX = pd === 0 ? -0.06 : pd === 2 ? 0.06 : 0;
  const pushY = pd === 1 ? -0.06 : 0;
  const img = lookupItemImage(id);
  const holdingShield = id === shieldId;
  if (shieldId !== undefined) {
    const si = lookupItemImage(shieldId);
    if (si !== null) {
      const g = Math.max(guardUp, holdingShield ? 0.35 : 0);
      const s = H * (0.5 + 0.3 * g);
      const sx = w * (0.1 + 0.3 * g + pushX * guardUp);
      const sy = H * (0.95 - 0.33 * g + pushY * guardUp) + sway + kick * H * 0.07;
      const r = si.naturalWidth / si.naturalHeight;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-0.3 + 0.28 * g + kick * 0.08);
      ctx.scale(1 + kick * 0.12, 1 + kick * 0.12);
      ctx.drawImage(si, (-s * r) / 2, -s / 2, s * r, s);
      if (kick > 0) {
        ctx.globalAlpha = kick * 0.7;
        ctx.drawImage(silhouette(shieldId, si, '#c8f4ff'), (-s * r) / 2, -s / 2, s * r, s);
      }
      ctx.restore();
    }
  }
  void want;
  if (img === null || holdingShield) return;
  const ratio = img.naturalWidth / img.naturalHeight;
  const size = H * (ratio > 0.8 ? 0.5 : ratio > 0.42 ? 0.95 : 1.02) * (h.classId === 'rogue' ? 0.72 : 1);
  let r = 0.42;
  let x = 0.76;
  let y = 1.1;
  const t = swing?.t ?? 9999;
  const a = cl(t / 130);
  const b = cl((t - 120) / 110);
  const e = ease(cl((t - 260) / 240));
  if (swing !== null) {
    const go = ease(b) * (1 - e);
    const wind = ease(a) * (1 - b);
    if (swing.kind === 'slash') {
      r += 0.75 * wind - 1.75 * go;
      x += 0.1 * wind - 0.42 * go;
      y -= 0.1 * a * (1 - e) + 0.14 * go;
    } else if (swing.kind === 'chop') {
      r += -0.5 * wind - 0.62 * go;
      x -= 0.14 * wind + 0.24 * go;
      y += -0.32 * wind + 0.12 * go;
    } else if (swing.kind === 'thrust') {
      r += -0.1 * wind - 0.55 * go;
      x += 0.05 * wind - 0.2 * go;
      y += 0.1 * wind - 0.34 * go;
    } else {
      r += 0.12 * wind - 0.3 * go;
      y += 0.06 * wind - 0.12 * go;
      x -= 0.06 * go;
    }
  }
  // 방패가 없으면 무기를 가로로 들어 막는다
  const bar = shieldId === undefined ? guardUp : 0;
  r += (-1.25 - r) * bar;
  x += (0.8 + pushX - x) * bar + (shieldId !== undefined ? guardUp * 0.08 : 0);
  y += (0.8 + pushY + kick * 0.05 - y) * bar + (shieldId !== undefined ? guardUp * 0.12 : 0);
  ctx.save();
  ctx.translate(w * x, H * y + sway);
  ctx.rotate(r);
  ctx.drawImage(img, (-size * ratio) / 2, -size * 0.92, size * ratio, size);
  if (bar > 0 && kick > 0) {
    ctx.globalAlpha = kick * 0.8;
    ctx.drawImage(silhouette(id, img, '#c8f4ff'), (-size * ratio) / 2, -size * 0.92, size * ratio, size);
  }
  if (state.turn?.focus === true) {
    // 힘을 모았다: 날이 푸르게 빛난다
    ctx.globalAlpha = 0.22 + 0.12 * Math.sin(now / 140);
    ctx.drawImage(silhouette(id, img, '#8fe8ff'), (-size * ratio) / 2, -size * 0.92, size * ratio, size);
  }
  ctx.restore();
  if (swing !== null && (swing.kind === 'slash' || swing.kind === 'chop') && t > 130 && t < 370) {
    const k = (t - 130) / 240;
    const p = cl(k * 2.4);
    const g = ctx.createLinearGradient(w * 0.85, H * 0.1, w * 0.2, H * 0.75);
    g.addColorStop(0, 'rgba(255,246,224,0)');
    g.addColorStop(0.6, '#fff6e0');
    g.addColorStop(1, swing.big ? '#ffd24a' : '#ffc46a');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (1 - k) * 0.85;
    ctx.fillStyle = g;
    ctx.beginPath();
    if (swing.kind === 'slash') {
      ctx.moveTo(w * 0.86, H * 0.12);
      ctx.quadraticCurveTo(w * 0.62, H * (0.28 + 0.1 * k), w * (0.8 - 0.6 * p), H * (0.2 + 0.56 * p));
      ctx.quadraticCurveTo(w * 0.6, H * (0.56 + 0.08 * k), w * 0.86, H * 0.12);
    } else {
      ctx.moveTo(w * 0.56, H * 0.02);
      ctx.quadraticCurveTo(w * 0.44, H * 0.3, w * 0.5, H * (0.1 + 0.72 * p));
      ctx.quadraticCurveTo(w * 0.64, H * 0.4, w * 0.56, H * 0.02);
    }
    ctx.fill();
    ctx.restore();
  }
}

// ---- 둘레 레이더 · 경고 -----------------------------------------------------------

export function radarRect(w: number, h: number, low = false): Rect {
  const s = UI.touch ? Math.min(112, h * 0.3) : Math.min(168, h * 0.24);
  return { x: w - s - 10, y: (UI.touch ? 104 : 96) + (low ? 82 : 0), w: s, h: s };
}

/** 보는 방향이 늘 위쪽인 작은 지도. 발밑과 등 뒤의 위험을 여기서 본다 */
export function drawRadar(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState): void {
  // 훈련장에서는 오른쪽 위 버튼 아래로 내린다
  const r = radarRect(w, h, state.training === true);
  const R = 4;
  const u = r.w / (R * 2 + 1);
  const hero = state.hero;
  ctx.save();
  ctx.fillStyle = 'rgba(8,6,4,0.72)';
  roundRect(ctx, r.x, r.y, r.w, r.h, 6);
  ctx.fill();
  ctx.clip();
  ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
  ctx.rotate(-view.a);
  const ox = view.x - hero.x - 0.5;
  const oy = view.y - hero.y - 0.5;
  ctx.translate(-ox * u, -oy * u);
  for (let dy = -R - 2; dy <= R + 2; dy++) {
    for (let dx = -R - 2; dx <= R + 2; dx++) {
      const x = hero.x + dx;
      const y = hero.y + dy;
      if (x < 0 || y < 0 || x >= state.width || y >= state.height) continue;
      const i = y * state.width + x;
      if (state.explored[i] === 0 || state.tiles[i] === TILE_WALL) continue;
      const f = flags[i];
      ctx.fillStyle = state.tiles[i] === TILE_DOOR ? '#a8742a' : f === 1 ? '#ff4a30' : f === 2 ? '#ff9a30' : f === 7 ? '#8a7434' : f === 4 ? '#a84a1c' : f === 5 ? '#7a5530' : f === 6 ? '#5a2450' : f === 3 ? '#8a94a0' : '#4e4335';
      ctx.fillRect(dx * u - u / 2, dy * u - u / 2, u - 1, u - 1);
    }
  }
  const dot = (x: number, y: number, c: string, k = 0.3): void => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc((x - hero.x) * u, (y - hero.y) * u, u * k, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const c of state.containers) if (c.kind !== 'stash' && state.explored[c.y * state.width + c.x] !== 0 && (c.items.length > 0 || (c.kind === 'chest' && !c.generated))) dot(c.x, c.y, '#ffd66e', 0.22);
  for (const s of state.sites) if (!s.used && state.explored[s.y * state.width + s.x] !== 0) dot(s.x, s.y, '#8fe0b0', 0.22);
  for (const e of state.exits) if (e.open && isVisible(state, e.x, e.y)) dot(e.x, e.y, '#b98aff', 0.34);
  for (const m of state.monsters) if (m.alive && isVisible(state, m.x, m.y)) dot(m.x, m.y, m.active ? '#ff5a4a' : '#b8a080', 0.34);
  ctx.restore();
  ctx.save();
  ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
  ctx.fillStyle = '#8fe8ff';
  ctx.beginPath();
  ctx.moveTo(0, -u * 0.55);
  ctx.lineTo(u * 0.4, u * 0.42);
  ctx.lineTo(-u * 0.4, u * 0.42);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(168,131,76,0.6)';
  ctx.lineWidth = 1;
  roundRect(ctx, r.x, r.y, r.w, r.h, 6);
  ctx.stroke();
}

/** 화면 밖(옆 · 뒤)의 적과 발밑의 위험을 알린다 */
function drawAlerts(ctx: CanvasRenderingContext2D, state: GameState, now: number): void {
  const h = state.hero;
  const t = state.turn;
  if (t === undefined) return;
  const [fx, fy] = DIR_VEC[t.facing];
  const near: { left: Monster[]; right: Monster[]; back: Monster[] } = { left: [], right: [], back: [] };
  for (const m of state.monsters) {
    if (!m.alive || !m.active || m.regroup > 0) continue;
    const dx = m.x - h.x;
    const dy = m.y - h.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 5 || !hasLineOfSight(state, h.x, h.y, m.x, m.y)) continue;
    const fwd = dx * fx + dy * fy;
    const side = dx * -fy + dy * fx;
    if (fwd > 0 && Math.abs(side) <= fwd * 0.8 + 0.2) continue;
    if (fwd < 0 && Math.abs(side) <= -fwd) near.back.push(m);
    else if (side > 0) near.right.push(m);
    else near.left.push(m);
  }
  const cue = (list: Monster[], x: number, y: number, rot: number): void => {
    if (list.length === 0) return;
    const danger = list.some((m) => t.winds.some((q) => q.monsterId === m.id));
    const close = list.some((m) => Math.max(Math.abs(m.x - h.x), Math.abs(m.y - h.y)) <= 1);
    const s = Math.min(sw, sh) * (close ? 0.05 : 0.036);
    ctx.save();
    ctx.globalAlpha = danger || close ? 0.75 + 0.25 * Math.sin(now / 100) : 0.6;
    ctx.fillStyle = danger ? '#ff4a30' : close ? '#ff8a4a' : '#d8b070';
    ctx.translate(x, y);
    ctx.save();
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(s, 0);
    ctx.lineTo(-s * 0.7, -s);
    ctx.lineTo(-s * 0.25, 0);
    ctx.lineTo(-s * 0.7, s);
    ctx.fill();
    ctx.restore();
    ctx.restore();
    const name = defOf(state, list[0]).name + (list.length > 1 ? ` 외 ${list.length - 1}` : '');
    txt(ctx, name, x + (rot === 0 ? -s * 1.2 : rot === Math.PI ? s * 1.2 : 0), y + (rot === Math.PI / 2 ? -s * 1.7 : s * 1.8), 12, danger ? '#ffb090' : '#e6d8b8', { align: rot === 0 ? 'right' : rot === Math.PI ? 'left' : 'center', bold: true, shadow: true, baseline: 'middle' });
  };
  const midY = sh * (UI.touch ? 0.4 : 0.44);
  cue(near.left, UI.touch ? sw * 0.3 : 40, midY, Math.PI);
  cue(near.right, UI.touch ? sw * 0.7 : sw - 120, midY, 0);
  cue(near.back, sw / 2, sh * (UI.touch ? 0.86 : 0.79), Math.PI / 2);
  const f = flags[h.y * state.width + h.x];
  if (f === 1 || f === 2) {
    // 지금 선 칸이 맞는 자리다
    const g = ctx.createLinearGradient(0, sh, 0, sh * 0.62);
    g.addColorStop(0, `rgba(255,50,25,${0.3 + 0.12 * Math.sin(now / 110)})`);
    g.addColorStop(1, 'rgba(255,50,25,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, sh * 0.62, sw, sh * 0.38);
    const safe: string[] = [];
    const names = ['앞', '오른쪽', '뒤', '왼쪽'];
    for (let k = 0; k < 4; k++) {
      const v: readonly [number, number] = DIR_VEC[relDir(t.facing, k)];
      const x: number = h.x + v[0];
      const y: number = h.y + v[1];
      const i = y * state.width + x;
      if (x < 0 || y < 0 || x >= state.width || y >= state.height || isBlockingTile(state.tiles[i])) continue;
      if (flags[i] === 1 || flags[i] === 2 || state.monsters.some((m) => m.alive && m.x === x && m.y === y)) continue;
      safe.push(names[k]);
    }
    if (!patternActive()) txt(ctx, safe.length > 0 ? `맞는 자리! 피할 곳: ${safe.join(' · ')}` : '맞는 자리! 막으세요', sw / 2, sh * (UI.touch ? 0.6 : 0.7), UI.touch ? 14 : 18, '#ffd0c0', { align: 'center', bold: true, shadow: true, baseline: 'middle' });
  }
}

// ---- 한 프레임 ----------------------------------------------------------------

export function drawFps(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, now: number, path: readonly number[], selected: number): void {
  own(state);
  sw = w;
  sh = h;
  const raw = Math.min(50, now - (last || now));
  last = now;
  let dt = raw;
  if (stop > 0) {
    stop -= raw;
    dt = 0;
  }
  ft += dt;
  for (const q of queue.filter((x) => x.at <= ft)) q.run();
  queue = queue.filter((x) => x.at > ft);
  // 눈의 자리와 방향
  const idx = dirIndex(state.turn?.facing ?? 'down');
  if (idx !== view.idx) {
    let d = (idx - view.idx + 4) % 4;
    if (d === 3) d = -1;
    view.target += d;
    view.idx = idx;
  }
  const k = 1 - Math.pow(0.0009, raw / 160);
  view.x += (state.hero.x + 0.5 - view.x) * k;
  view.y += (state.hero.y + 0.5 - view.y) * k;
  view.a += ((view.target * Math.PI) / 2 - view.a) * k;
  const walk = Math.min(1, Math.hypot(state.hero.x + 0.5 - view.x, state.hero.y + 0.5 - view.y));
  if (Math.hypot(state.hero.x + 0.5 - view.x, state.hero.y + 0.5 - view.y) > 3) {
    view.x = state.hero.x + 0.5;
    view.y = state.hero.y + 0.5;
  }
  guardUp += ((ft < guardUntil || patternKind() === 'guard' ? 1 : 0) - guardUp) * (1 - Math.pow(0.001, raw / 140));
  kick = Math.max(0, kick - dt / 260);
  if (swing !== null) {
    swing.t += dt;
    if (swing.t > 500) swing = null;
  }
  markFloor(state, path);
  const c = drawRays(state, now, w, h);
  if (c === null || buf === null) return;
  ctx.save();
  if (shake > 0.4) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  shake *= Math.pow(0.86, raw / 16);
  const z = 1.025 + (stop > 0 ? 0.015 : 0);
  ctx.translate(w / 2, h / 2);
  ctx.scale(z, z);
  ctx.translate(-w / 2, -h / 2);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(buf, 0, 0, w, h);
  rects = [];
  // 먼 것부터 그린다
  const items: { z: number; draw: () => void }[] = [];
  const add = (x: number, y: number, draw: () => void): void => {
    const p = project(c, x, y);
    if (p !== null && p.z < 12) items.push({ z: p.z, draw });
  };
  const lit = (x: number, y: number): boolean => Math.abs(x - state.hero.x) <= 7 && Math.abs(y - state.hero.y) <= 7 && state.explored[y * state.width + x] !== 0;
  for (const b of state.containers) {
    if (b.kind === 'stash' || !lit(b.x, b.y)) continue;
    const full = (b.kind === 'chest' && !b.generated) || b.items.length > 0;
    add(b.x + 0.5, b.y + 0.5, () => {
      if (b.kind === 'chest') {
        const key: DungeonAssetKey = !full ? 'chest_empty' : b.tier === 'hidden' ? 'chest_hidden' : b.tier === 'vault' ? 'chest_vault' : 'chest';
        const mimic = b.mimic === true && !b.generated && (state.hero.mods?.mimicSense ?? 0) > 0;
        drawThing(ctx, c, b.x, b.y, 0.5, getDungeonImage(key), { now, ...(full && b.tier === 'hidden' ? { glow: '#ffe27a' } : full && b.tier === 'vault' ? { glow: '#8ac8ff' } : {}), ...(mimic ? { label: '미믹?', labelColor: '#ff7a6a' } : {}) });
      } else {
        let best = -1;
        for (const it of b.items) best = Math.max(best, RARITIES.indexOf(it.rarity));
        drawThing(ctx, c, b.x, b.y, 0.4, getDungeonImage(b.kind === 'corpse' ? 'corpse' : 'pile'), { now, alpha: full ? 1 : 0.4, ...(best >= RARITIES.indexOf('rare') ? { glow: RARITY_COLOR[RARITIES[best]] } : {}) });
      }
    });
  }
  for (const s of state.sites) {
    if (!lit(s.x, s.y)) continue;
    const si = SITE_INFO[s.kind];
    add(s.x + 0.5, s.y + 0.5, () => drawThing(ctx, c, s.x, s.y, 0.62, getDungeonImage('site'), { now, alpha: s.used ? 0.35 : 1, ...(s.used ? {} : { glow: si.color, label: si.name, labelColor: si.color }) }));
  }
  for (const e of state.exits) {
    if ((!e.open && !e.fixed) || !isVisible(state, e.x, e.y)) continue;
    add(e.x + 0.5, e.y + 0.5, () => drawThing(ctx, c, e.x, e.y, 0.95, getDungeonImage('portal'), { now, lift: 0.02, alpha: e.open ? 1 : 0.35, ...(e.open ? { spin: now / 2400, glow: '#9a6aff' } : {}), label: e.open ? '탈출구' : '봉인된 탈출구 · 2페이즈에 열린다', labelColor: e.open ? '#d8c8ff' : '#c8c0d8' }));
  }
  const gm = state.goblinMerchant ?? null;
  if (gm !== null && lit(gm.x, gm.y)) add(gm.x + 0.5, gm.y + 0.5, () => drawThing(ctx, c, gm.x, gm.y, 0.8, monsterImage('namedGoblin'), { now, label: '고블린 상인' }));
  for (const m of state.monsters) {
    const known = ents.get(m.id);
    if (!m.alive && (known === undefined || known.dead > 520)) continue;
    if (m.alive && !isVisible(state, m.x, m.y)) {
      if (known !== undefined) {
        known.x = m.x + 0.5;
        known.y = m.y + 0.5;
        known.hp = m.hp;
      }
      continue;
    }
    const e = entOf(m);
    if (e.dead > 0) e.dead += dt;
    if (ft >= e.hold) {
      e.x += (m.x + 0.5 - e.x) * k;
      e.y += (m.y + 0.5 - e.y) * k;
    }
    e.flash = Math.max(0, e.flash - dt / 150);
    e.kb = Math.max(0, e.kb - dt / 320);
    e.lunge = Math.max(0, e.lunge - dt / 300);
    if (queue.length === 0) e.hp = m.hp;
    add(e.x, e.y, () => drawMonster(ctx, c, state, m, e, now, m.id === selected));
  }
  items.sort((a, b) => b.z - a.z);
  for (const i of items) i.draw();
  // 날아가는 화살과 마법
  shots = shots.filter((s) => s.t < 150);
  for (const s of shots) {
    s.t += dt;
    const m = state.monsters[s.id];
    const e = m === undefined ? undefined : ents.get(m.id);
    const p = e === undefined ? null : project(c, e.x, e.y);
    const q = ease(cl(s.t / 130));
    const x0 = w * 0.66;
    const y0 = h * 0.72;
    const x1 = p?.x ?? w / 2;
    const y1 = p === null ? h * 0.45 : p.foot - p.unit * 0.45;
    const x = x0 + (x1 - x0) * q;
    const y = y0 + (y1 - y0) * q;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (s.magic) {
      const r = h * 0.07 * (1 - q * 0.5);
      const g = ctx.createRadialGradient(x, y, 1, x, y, r * 1.8);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, '#9ad0ff');
      g.addColorStop(1, 'rgba(90,120,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
    } else {
      ctx.strokeStyle = '#ffe9b8';
      ctx.lineWidth = 5 * (1 - q * 0.6);
      ctx.beginPath();
      ctx.moveTo(x0 + (x1 - x0) * Math.max(0, q - 0.35), y0 + (y1 - y0) * Math.max(0, q - 0.35));
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.restore();
  }
  drawHands(ctx, state, now, walk);
  for (const s of sparks) {
    s.t += dt;
    s.x += (s.vx * dt) / 1000;
    s.y += (s.vy * dt) / 1000;
    s.vy += dt / 650;
    ctx.globalAlpha = cl(1 - s.t / 650);
    ctx.fillStyle = s.c;
    ctx.fillRect(s.x * w, s.y * h, s.s * w, s.s * w);
  }
  ctx.globalAlpha = 1;
  sparks = sparks.filter((s) => s.t < 650);
  for (const n of nums) {
    n.t += dt;
    const u = n.t / 850;
    const r = rects.find((q) => q.id === n.id)?.r;
    const size = Math.min(w, h) * 0.075 * n.size * (n.t < 110 ? 1.6 - (0.6 * n.t) / 110 : 1);
    const x = n.id < 0 ? w * 0.5 : r !== undefined ? r.x + r.w / 2 : w * 0.54;
    const y = n.id < 0 ? h * 0.62 : r !== undefined ? Math.max(h * 0.24, r.y + r.h * 0.22) : h * 0.32;
    ctx.globalAlpha = cl((1 - u) * 3);
    txt(ctx, n.text, x + (n.lane - 1) * size * 1.15, y - h * 0.11 * ease(cl(u * 1.6)), size, n.color, { align: 'center', bold: true, shadow: true, baseline: 'middle' });
    ctx.globalAlpha = 1;
  }
  nums = nums.filter((n) => n.t < 850);
  ctx.restore();
  if (hurt > 0) {
    hurt -= raw / 320;
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, w * 0.6);
    g.addColorStop(0, 'rgba(255,0,0,0)');
    g.addColorStop(1, `rgba(215,15,8,${cl(hurt) * 0.7})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  if (isInFog(state, state.hero.x, state.hero.y)) {
    ctx.fillStyle = `rgba(110,20,100,${0.2 + 0.08 * Math.sin(now / 150)})`;
    ctx.fillRect(0, 0, w, h);
  }
  drawAlerts(ctx, state, now);
  if (banner !== null) {
    banner.t += raw;
    const u = banner.t / 900;
    if (u >= 1) banner = null;
    else {
      ctx.globalAlpha = cl((1 - u) * 3);
      const s = Math.min(w, h) * 0.085 * (banner.t < 120 ? 1.5 - banner.t / 240 : 1);
      txt(ctx, banner.text, w / 2, h * 0.27, s, banner.color, { align: 'center', bold: true, shadow: true, baseline: 'middle' });
      ctx.globalAlpha = 1;
    }
  }
}

/** 화면을 누른 곳에 있는 몬스터 (가장 가까운 것) */
export function fpsMonsterAt(x: number, y: number): number | null {
  let best: { id: number; z: number } | null = null;
  for (const q of rects) if (x >= q.r.x && x < q.r.x + q.r.w && y >= q.r.y && y < q.r.y + q.r.h && (best === null || q.z < best.z)) best = q;
  return best?.id ?? null;
}

/** 화면을 누른 곳의 바닥 칸 (하늘이나 벽 뒤면 null) */
export function fpsTileAt(state: GameState, x: number, y: number): { x: number; y: number } | null {
  const rw = UI.touch ? 340 : 420;
  const S = sw / rw;
  const dy = y / S - (sh / S) * HOR;
  if (dy < 4) return null;
  const d = (rw * 0.535 * 0.5) / dy;
  const q = (2 * x) / sw - 1;
  const ca = Math.sin(view.a);
  const sa = -Math.cos(view.a);
  if (zbuf[Math.max(0, Math.min(zbuf.length - 1, Math.floor(x / S)))] < d) return null;
  const tx = Math.floor(view.x - ca * BACK + (ca - sa * FOV * q) * d);
  const ty = Math.floor(view.y - sa * BACK + (sa + ca * FOV * q) * d);
  return tx < 0 || ty < 0 || tx >= state.width || ty >= state.height ? null : { x: tx, y: ty };
}

/** 기본 공격이 마무리가 되는 상대 (앞쪽, 무기가 닿는 거리) */
export function finishTarget(state: GameState): Monster | null {
  const t = state.turn;
  if (t === undefined) return null;
  const h = state.hero;
  const w = currentWeapon(h);
  const far = w.ranged || w.dmgType === 'magic';
  const [fx, fy] = DIR_VEC[t.facing];
  for (const m of state.monsters) {
    if (!finishable(m) || !isVisible(state, m.x, m.y)) continue;
    const dx = m.x - h.x;
    const dy = m.y - h.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > (far ? 5 : 1)) continue;
    if (dx * fx + dy * fy > 0) return m;
  }
  return null;
}
