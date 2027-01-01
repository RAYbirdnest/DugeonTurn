// 던전 소품 (v8.4): 방의 구석과 벽가에 놓인 것, 벽과 천장에 걸린 것. 보이기만 하고 길을 막거나 규칙을 바꾸지 않는다.
// 같은 던전에서는 늘 같은 자리에 같은 것이 있다 (칸 자리로만 정한다). 그림은 scripts/decor/cut.py가 만든다.
import { isBlockingTile, TILE_WALL } from '../sim/constants';
import { torchesOf } from '../sim/torch';
import type { GameState } from '../sim/types';
import { glowDot, type MoodTheme, softShadow } from './fpsMood';
import { propImage } from './props';

type Ctx = CanvasRenderingContext2D;

/** 스스로 빛나는 곳: 빛깔 · 그림 안의 자리(0~1) · 번지는 크기(그림 높이에 견준 값) */
interface Glow {
  color: string;
  u: number;
  v: number;
  r: number;
}
interface Spec {
  /** 벽 높이를 1로 본 그림 높이 */
  h: number;
  /** 벽에 거는 것: 아래 끝의 높이 */
  base?: number;
  glow?: Glow;
}
/** 1~8 바닥에 놓는 것 · 9~12 벽에 거는 것 */
const SPECS: Readonly<Record<MoodTheme, readonly Spec[]>> = {
  dungeon: [
    { h: 0.34 }, { h: 0.42 }, { h: 0.42 }, { h: 0.5 }, { h: 0.62 }, { h: 0.38 }, { h: 0.32, glow: { color: '#ffb45a', u: 0.5, v: 0.14, r: 0.9 } }, { h: 0.54 },
    { h: 0.56, base: 0.33 }, { h: 0.76, base: 0.26 }, { h: 0.64, base: 0.36 }, { h: 0.64, base: 0.26 },
  ],
  castle: [
    { h: 0.86 }, { h: 0.78, glow: { color: '#ffc46a', u: 0.5, v: 0.14, r: 0.5 } }, { h: 0.42 }, { h: 0.37 }, { h: 0.52 }, { h: 0.74 }, { h: 0.8 }, { h: 0.42 },
    { h: 0.74, base: 0.2 }, { h: 0.58, base: 0.27 }, { h: 0.58, base: 0.27 }, { h: 0.8, base: 0.16, glow: { color: '#5a8ad8', u: 0.5, v: 0.5, r: 0.62 } },
  ],
  inferno: [
    { h: 0.38 }, { h: 0.62 }, { h: 0.6 }, { h: 0.44 }, { h: 0.27 }, { h: 0.42, glow: { color: '#d8481a', u: 0.5, v: 0.6, r: 0.55 } }, { h: 0.46 }, { h: 0.56 },
    { h: 0.6, base: 0.3 }, { h: 0.58, base: 0.28 }, { h: 0.72, base: 0.22 }, { h: 0.66, base: 0.34 },
  ],
};
/** 창문은 건너편이 빈 방인 벽에는 내지 않는다 */
const WINDOW = 12;
/** 벽 높이는 타일 몇 칸인가 (fps.ts의 tall()과 시야 폭에서 나온다: 2 × 0.3852) */
const WALL_TILES = 0.7704;

export interface Decor {
  path: string;
  spec: Spec;
  flip: boolean;
  /** 서 있거나 마주 보는 칸 */
  tx: number;
  ty: number;
  /** 벽이 있는 쪽 (구석이면 두 쪽 다) */
  dx: number;
  dy: number;
  /** 벽을 따라 비켜난 만큼 */
  along: number;
  wall: boolean;
}

function roll(a: number, b: number, c: number): number {
  let h = Math.imul(a + 11, 73856093) ^ Math.imul(b + 29, 19349663) ^ Math.imul(c + 7, 83492791);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const made = new WeakMap<Uint8Array, readonly Decor[]>();
const SIDES = [[0, -1, 'up'], [0, 1, 'down'], [-1, 0, 'left'], [1, 0, 'right']] as const;

/** 이 던전의 소품들. 처음 부를 때 한 번 정한다 */
export function decorOf(state: GameState): readonly Decor[] {
  const hit = made.get(state.tiles);
  if (hit !== undefined) return hit;
  const list: Decor[] = [];
  made.set(state.tiles, list);
  if (state.duel !== undefined || state.training === true) return list;
  const theme: MoodTheme = state.dungeonTheme ?? 'dungeon';
  const W = state.width;
  const H = state.height;
  const specs = SPECS[theme];
  const path = (n: number): string => `decor/${theme}_${n}.webp`;
  for (let n = 1; n <= specs.length; n++) propImage(path(n));
  const tile = (x: number, y: number): number => (x < 0 || y < 0 || x >= W || y >= H ? TILE_WALL : state.tiles[y * W + x]);
  const open = (x: number, y: number): boolean => !isBlockingTile(tile(x, y));
  const at = (x: number, y: number): number => y * W + x;
  const seed = W * 131 + H * 17 + state.tiles.reduce((a, t, i) => (t === TILE_WALL ? a : (a + i) % 9973), 0);

  // 쓸모 있는 것이 놓인 칸에는 두지 않는다 (상자 · 탈출구 · 제단 · 함정과 기름 · 지렛대 앞)
  const busy = new Set<number>();
  for (const b of state.containers) busy.add(at(b.x, b.y));
  for (const s of state.sites) busy.add(at(s.x, s.y));
  for (const e of state.exits) busy.add(at(e.x, e.y));
  for (const s of state.goal?.spots ?? []) busy.add(at(s.x, s.y));
  for (const d of state.devices ?? []) busy.add(at(d.fx, d.fy));
  state.ground?.forEach((g, i) => {
    if (g !== 0) busy.add(i);
  });
  const inRoom = new Int16Array(W * H).fill(-1);
  state.rooms.forEach((r, k) => {
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (x >= 0 && y >= 0 && x < W && y < H) inRoom[at(x, y)] = k;
  });

  const flames = new Set(torchesOf(state).map((t) => at(t.fx, t.fy)));

  // ---- 바닥: 구석에는 자주, 벽가에는 가끔. 문 앞은 비운다 ----
  state.rooms.forEach((r, k) => {
    const spots: { x: number; y: number; dx: number; dy: number; rank: number }[] = [];
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (!open(x, y) || busy.has(at(x, y))) continue;
        let dx = 0;
        let dy = 0;
        let door = false;
        for (const [ax, ay] of SIDES) {
          if (tile(x + ax, y + ay) === TILE_WALL) {
            dx += ax;
            dy += ay;
          } else if (!open(x + ax, y + ay) || inRoom[at(x + ax, y + ay)] !== k) door = true;
        }
        if (door || (dx === 0 && dy === 0)) continue;
        const corner = dx !== 0 && dy !== 0;
        const p = roll(x, y, seed);
        const often = corner ? 0.9 : 0.26;
        if (p < often) spots.push({ x, y, dx, dy, rank: p / often + (corner ? 0 : 0.35) });
      }
    }
    const most = Math.max(2, Math.min(7, Math.round((r.w + r.h) / 2.6)));
    const order = [0, 1, 2, 3, 4, 5, 6, 7].sort((a, b) => roll(a, k, seed + 5) - roll(b, k, seed + 5));
    const used: { x: number; y: number }[] = [];
    for (const s of spots.sort((a, b) => a.rank - b.rank)) {
      if (used.length >= most) break;
      if (used.some((u) => Math.abs(u.x - s.x) + Math.abs(u.y - s.y) < 3)) continue;
      // 횃불 바로 앞에는 불꽃을 가리지 않는 낮은 것만
      const low = flames.has(at(s.x, s.y));
      const pick = order.findIndex((n) => !low || specs[n].h < 0.45);
      const n = order.splice(pick, 1)[0];
      order.push(n);
      used.push(s);
      const edge = s.dx === 0 || s.dy === 0;
      list.push({ path: path(n + 1), spec: specs[n], flip: roll(s.x, s.y, seed + 1) < 0.5, tx: s.x, ty: s.y, dx: s.dx, dy: s.dy, along: edge ? (roll(s.x, s.y, seed + 2) - 0.5) * 0.4 : 0, wall: false });
    }
  });

  // ---- 벽: 횃불과 지렛대가 없는 면에. 나란히 붙지 않게 ----
  const taken = new Set<string>();
  const face = (x: number, y: number, side: string): string => `${x},${y},${side}`;
  for (const t of torchesOf(state)) taken.add(face(t.fx, t.fy, t.side));
  for (const d of state.devices ?? []) taken.add(face(d.fx, d.fy, d.side));
  const hung = new Set<string>();
  let last = -1;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!open(x, y)) continue;
      SIDES.forEach(([dx, dy, side], i) => {
        if (tile(x + dx, y + dy) !== TILE_WALL || taken.has(face(x, y, side))) return;
        if (roll(x * 4 + i, y, seed + 3) > (inRoom[at(x, y)] >= 0 ? 0.38 : 0.22)) return;
        if (hung.has(face(x - Math.abs(dy), y - Math.abs(dx), side))) return;
        let n = 9 + Math.floor(roll(x, y * 4 + i, seed + 4) * 4);
        if (n === last) n = n === 12 ? 9 : n + 1;
        if (theme === 'castle' && n === WINDOW && open(x + dx * 2, y + dy * 2)) n = 9 + Math.floor(roll(x, y, seed + 6) * 3);
        last = n;
        hung.add(face(x, y, side));
        list.push({ path: path(n), spec: specs[n - 1], flip: false, tx: x, ty: y, dx, dy, along: (roll(x + i, y, seed + 8) - 0.5) * 0.24, wall: true });
      });
    }
  }
  return list;
}

// ---- 그리기 -----------------------------------------------------------------------

const shades = new Map<string, HTMLCanvasElement>();
let shadeOf = '';
/** 어두운 곳의 모습: 그림 모양대로만 어둠을 덮는다 (여덟 단계). 멀어서 작게 그릴 때는 반으로 줄인 것을 쓴다 (자글거리지 않게) */
function dimmed(path: string, img: HTMLImageElement, lit: number, shade: string, tall: number): { src: CanvasImageSource; w: number; h: number } {
  const step = Math.round(Math.max(0, Math.min(1, lit)) * 8);
  const cut = tall * (globalThis.devicePixelRatio ?? 1) < img.naturalHeight * 0.45 ? 2 : 1;
  const w = Math.round(img.naturalWidth / cut);
  const h = Math.round(img.naturalHeight / cut);
  if (step === 8 && cut === 1) return { src: img, w, h };
  if (shadeOf !== shade) {
    shades.clear();
    shadeOf = shade;
  }
  const key = `${path}|${step}|${cut}`;
  const hit = shades.get(key);
  if (hit !== undefined) return { src: hit, w, h };
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (g === null) return { src: img, w: img.naturalWidth, h: img.naturalHeight };
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, w, h);
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = 1 - step / 8;
  g.fillStyle = shade;
  g.fillRect(0, 0, w, h);
  shades.set(key, c);
  return { src: c, w, h };
}

/** 카메라로 본 한 점: 화면 가로 자리 · 거리 · 바닥 높이 · 벽 높이(픽셀) */
export interface Seen {
  x: number;
  z: number;
  foot: number;
  unit: number;
}
export interface DecorView {
  /** near보다 가까우면 null */
  project(x: number, y: number, near?: number): Seen | null;
  /** 세로줄마다 벽까지의 거리와, 세로줄 하나의 화면 폭 */
  z: Float32Array;
  step: number;
  /** 그 자리의 밝기 0~1 */
  lit(x: number, y: number, z: number): number;
  shade: string;
  now: number;
  soft: boolean;
}
const FAR = 9.5;
const fade = (z: number): number => Math.max(0, Math.min(1, (FAR - z) / 1.5));

function shine(ctx: Ctx, g: Glow, x: number, y: number, h: number, a: number, v: DecorView, seed: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = a * (0.34 + (v.soft ? 0 : 0.03 * Math.sin(v.now / 430 + seed)));
  const r = h * g.r;
  ctx.drawImage(glowDot(g.color, 0.06), x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

/** 화면에 나오면 거리와 그리는 일을 돌려준다 (먼 것부터 섞어 그린다) */
export function decorItem(ctx: Ctx, d: Decor, v: DecorView, w: number): { z: number; draw: () => void } | null {
  const img = propImage(d.path);
  if (img === null) return null;
  return d.wall ? hangItem(ctx, d, v, w, img) : floorItem(ctx, d, v, w, img);
}

function floorItem(ctx: Ctx, d: Decor, v: DecorView, w: number, img: HTMLImageElement): { z: number; draw: () => void } | null {
  const aspect = img.naturalWidth / img.naturalHeight;
  // 벽에 파묻히지 않는 만큼만 벽 쪽으로 붙인다
  const off = Math.max(0.06, Math.min(0.34, 0.47 - (d.spec.h * WALL_TILES * aspect) / 2));
  const x = d.tx + 0.5 + (d.dx === 0 ? d.along : d.dx * off);
  const y = d.ty + 0.5 + (d.dy === 0 ? d.along : d.dy * off);
  const p = v.project(x, y, 0.42);
  if (p === null || p.z > FAR) return null;
  const h = p.unit * d.spec.h;
  const ww = h * aspect;
  if (p.x + ww / 2 < 0 || p.x - ww / 2 > w) return null;
  return {
    z: p.z,
    draw: () => {
      const a = Math.max(0, Math.min(1, (p.z - 0.42) / 0.2)) * fade(p.z);
      const lit = v.lit(x, y, p.z);
      ctx.save();
      if (!clipOpen(ctx, v, p.x - ww * 0.7, p.x + ww * 0.7, () => p.z)) {
        ctx.restore();
        return;
      }
      ctx.globalAlpha = a;
      softShadow(ctx, p.x, p.foot - h * 0.03, ww * 0.5, Math.min(ww * 0.13, p.unit * 0.05), 0.62);
      ctx.globalAlpha = a;
      ctx.translate(p.x, p.foot + p.unit * 0.012);
      if (d.flip) ctx.scale(-1, 1);
      ctx.drawImage(dimmed(d.path, img, lit, v.shade, h).src, -ww / 2, -h, ww, h);
      ctx.restore();
      if (d.spec.glow !== undefined) {
        ctx.save();
        clipOpen(ctx, v, p.x - h, p.x + h, () => p.z);
        shine(ctx, d.spec.glow, p.x + (d.spec.glow.u - 0.5) * ww * (d.flip ? -1 : 1), p.foot - h * (1 - d.spec.glow.v), h, a, v, d.tx * 3 + d.ty);
        ctx.restore();
      }
    },
  };
}

/** 벽에 거는 것: 벽면과 함께 기울어 보이도록 세로로 나눠 그린다 */
function hangItem(ctx: Ctx, d: Decor, v: DecorView, w: number, img: HTMLImageElement): { z: number; draw: () => void } | null {
  const half = (d.spec.h * WALL_TILES * img.naturalWidth) / img.naturalHeight / 2;
  const mx = d.tx + 0.5 + d.dx * 0.5 + (d.dx === 0 ? d.along : 0);
  const my = d.ty + 0.5 + d.dy * 0.5 + (d.dy === 0 ? d.along : 0);
  const ex = Math.abs(d.dy) * half;
  const ey = Math.abs(d.dx) * half;
  const A = v.project(mx - ex, my - ey, -99);
  const B = v.project(mx + ex, my + ey, -99);
  if (A === null || B === null || Math.min(A.z, B.z) > FAR) return null;
  // 너무 가까운 쪽은 잘라 낸다 (거리는 벽을 따라 고르게 변한다)
  const NEAR = 0.26;
  if (A.z < NEAR && B.z < NEAR) return null;
  let ta = 0;
  let tb = 1;
  if (A.z < NEAR) ta = (NEAR - A.z) / (B.z - A.z);
  if (B.z < NEAR) tb = (NEAR - A.z) / (B.z - A.z);
  const on = (t: number): Seen | null => v.project(mx - ex + 2 * ex * t, my - ey + 2 * ey * t, NEAR * 0.9);
  let L = on(ta);
  let R = on(tb);
  if (L === null || R === null) return null;
  let u0 = ta;
  let u1 = tb;
  if (L.x > R.x) {
    [L, R] = [R, L];
    u0 = 1 - tb;
    u1 = 1 - ta;
  }
  const l = L;
  const r = R;
  if (r.x < 0 || l.x > w || r.x - l.x < 1.5) return null;
  const mid = v.project(mx, my, -99);
  const zm = mid === null ? (l.z + r.z) / 2 : Math.max(0.3, mid.z);
  return {
    // 벽에 붙은 것은 같은 거리의 다른 것보다 먼저 그린다
    z: Math.max(l.z, r.z) + 0.4,
    draw: () => {
      const span = r.x - l.x;
      const izL = 1 / l.z;
      const izR = 1 / r.z;
      const iz = (x: number): number => izL + ((izR - izL) * (x - l.x)) / span;
      ctx.save();
      if (!clipOpen(ctx, v, l.x, r.x, (x) => 1 / iz(x) - 0.05 - 0.1 / Math.max(0.4, iz(x)) * 0.2)) {
        ctx.restore();
        return;
      }
      const a = fade(zm);
      const top = (q: Seen): number => q.foot - q.unit * ((d.spec.base ?? 0) + d.spec.h);
      const tall = (q: Seen): number => q.unit * d.spec.h;
      const { src, w: iw, h: ih } = dimmed(d.path, img, v.lit(mx - d.dx * 0.12, my - d.dy * 0.12, zm), v.shade, Math.max(tall(l), tall(r)));
      // 위아래 끝이 계단지지 않게: 한 띠 안에서 키가 1픽셀 남짓만 변하도록 나눈다
      const n = Math.max(1, Math.min(90, Math.ceil(Math.abs(tall(l) - tall(r)) / 1.3), Math.ceil(span)));
      ctx.globalAlpha = a;
      // 벽을 따라 잰 자리는 화면 자리에 거리를 나눠 얻는다
      const uAt = (k: number): number => u0 + ((u1 - u0) * (k * izR)) / (izL + (izR - izL) * k);
      for (let i = 0; i < n; i++) {
        const k0 = i / n;
        const k1 = (i + 1) / n;
        const s0 = uAt(k0) * iw;
        const s1 = uAt(k1) * iw;
        const x0 = l.x + span * k0;
        const x1 = l.x + span * k1;
        const t0 = top(l) + (top(r) - top(l)) * k0;
        const t1 = top(l) + (top(r) - top(l)) * k1;
        const h0 = tall(l) + (tall(r) - tall(l)) * k0;
        const h1 = tall(l) + (tall(r) - tall(l)) * k1;
        const hh = (h0 + h1) / 2;
        // 가운데 줄의 기울기에 맞춰 비스듬히
        const slope = (t1 + h1 / 2 - t0 - h0 / 2) / (x1 - x0);
        const over = i < n - 1 ? 0.7 : 0;
        ctx.save();
        ctx.transform(1, slope, 0, 1, x0, (t0 + h0 / 2) - hh / 2);
        ctx.drawImage(src, s0, 0, Math.max(0.5, Math.min(iw - s0, s1 - s0 + (over * (s1 - s0)) / (x1 - x0))), ih, 0, 0, x1 - x0 + over, hh);
        ctx.restore();
      }
      ctx.restore();
      const g = d.spec.glow;
      if (g !== undefined) {
        ctx.save();
        clipOpen(ctx, v, l.x - tall(l) * 0.5, r.x + tall(r) * 0.5, () => zm - 0.45);
        const q = mid ?? l;
        if (q.z > 0.4) shine(ctx, g, q.x, q.foot - q.unit * ((d.spec.base ?? 0) + d.spec.h * (1 - g.v)), q.unit * d.spec.h, a * 0.8, v, d.tx * 5 + d.ty);
        ctx.restore();
      }
    },
  };
}

/** 벽에 가려지지 않은 세로 띠만 남긴다. 하나도 없으면 거짓 */
function clipOpen(ctx: Ctx, v: DecorView, x0: number, x1: number, z: (x: number) => number): boolean {
  const a = Math.max(0, Math.floor(x0 / v.step));
  const b = Math.min(v.z.length, Math.ceil(x1 / v.step));
  let run = -1;
  let any = false;
  ctx.beginPath();
  for (let i = a; i <= b; i++) {
    const open = i < b && v.z[i] > z((i + 0.5) * v.step);
    if (open && run < 0) run = i;
    if (!open && run >= 0) {
      any = true;
      ctx.rect(run * v.step, -4000, (i - run) * v.step, 12000);
      run = -1;
    }
  }
  if (any) ctx.clip();
  return any;
}
