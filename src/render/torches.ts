// 던전 벽 횃불 (v4.2): 벽을 따라 일정한 간격으로 걸린다. 빛은 한 번만 계산해 두므로 화면이 깜빡이지 않는다.
import { isBlockingTile } from '../sim/constants';
import { litBraziers, torchesOf, torchOut } from '../sim/torch';
import { drawFire } from './fireArt';
import { propImage, propPending } from './props';
import type { GameState } from '../sim/types';
import { hasLineOfSight } from '../sim/vision';

interface Cache {
  key: string;
  light: Float32Array;
}

/** 촘촘한 빛 지도: 한 칸을 FINE×FINE으로 나눈다. 값은 0~255 (255 = FINE_TOP) */
export interface FineLight {
  key: string;
  data: Uint8Array;
  w: number;
  h: number;
}
export const FINE = 3;
export const FINE_TOP = 1.5;
const fines = new WeakMap<Uint8Array, FineLight>();

const cache = new WeakMap<Uint8Array, Cache>();
const REACH = 5;

function build(state: GameState): Cache {
  const W = state.width;
  const H = state.height;
  const light = new Float32Array(W * H);
  const open = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H && !isBlockingTile(state.tiles[y * W + x]);
  // 꺼진 횃불은 비추지 않는다
  const list = [...torchesOf(state).filter((_, k) => !torchOut(state, k)), ...litBraziers(state).map((i) => ({ x: (i % W) + 0.5, y: Math.floor(i / W) + 0.5, fx: i % W, fy: Math.floor(i / W) }))];
  for (const t of list) {
    for (let y = Math.max(0, t.fy - REACH); y <= Math.min(H - 1, t.fy + REACH); y++) {
      for (let x = Math.max(0, t.fx - REACH); x <= Math.min(W - 1, t.fx + REACH); x++) {
        if (!open(x, y) || !hasLineOfSight(state, t.fx, t.fy, x, y)) continue;
        const d = (x + 0.5 - t.x) * (x + 0.5 - t.x) + (y + 0.5 - t.y) * (y + 0.5 - t.y);
        light[y * W + x] += Math.max(0, 1 / (1 + d * 0.55) - 0.05);
      }
    }
  }
  // 벽 칸은 맞닿은 바닥의 빛을 받는다
  const out = light.slice();
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (open(x, y)) {
        out[y * W + x] = Math.min(1.15, light[y * W + x]);
        continue;
      }
      let best = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (open(x + dx, y + dy)) best = Math.max(best, light[(y + dy) * W + x + dx]);
      out[y * W + x] = Math.min(1.15, best);
    }
  }
  return { key: keyOf(state), light: out };
}

/** 횃불에서 나와 벽에 막히는 빛. 불꽃의 폭만큼 두 점에서 쏘아 그림자 끝이 부드럽다 */
function buildFine(state: GameState): FineLight {
  const W = state.width;
  const H = state.height;
  const w = W * FINE;
  const h = H * FINE;
  const shut = (x: number, y: number): boolean => x < 0 || y < 0 || x >= W || y >= H || isBlockingTile(state.tiles[y * W + x]);
  const clear = (x0: number, y0: number, x1: number, y1: number): boolean => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.24);
    for (let i = 1; i < n; i++) if (shut(Math.floor(x0 + ((x1 - x0) * i) / n), Math.floor(y0 + ((y1 - y0) * i) / n))) return false;
    return true;
  };
  const sum = new Float32Array(w * h);
  const R = 6;
  const list = [
    ...torchesOf(state).filter((_, k) => !torchOut(state, k)).map((t) => ({ x: t.x, y: t.y, fx: t.fx, fy: t.fy, wall: true })),
    ...litBraziers(state).map((i) => ({ x: (i % W) + 0.5, y: Math.floor(i / W) + 0.5, fx: i % W, fy: Math.floor(i / W), wall: false })),
  ];
  for (const t of list) {
    // 벽에 걸린 불은 벽에서 조금 띄우고, 벽을 따라 두 점에서 비춘다
    const nx = t.fx + 0.5 - t.x;
    const ny = t.fy + 0.5 - t.y;
    const nl = Math.hypot(nx, ny) || 1;
    const lx = t.wall ? t.x + (nx / nl) * 0.16 : t.x;
    const ly = t.wall ? t.y + (ny / nl) * 0.16 : t.y;
    const ox = t.wall ? (-ny / nl) * 0.2 : 0.2;
    const oy = t.wall ? (nx / nl) * 0.2 : 0;
    for (let y = Math.max(0, (t.fy - R) * FINE); y < Math.min(h, (t.fy + R + 1) * FINE); y++) {
      for (let x = Math.max(0, (t.fx - R) * FINE); x < Math.min(w, (t.fx + R + 1) * FINE); x++) {
        const px = (x + 0.5) / FINE;
        const py = (y + 0.5) / FINE;
        const d = (px - lx) * (px - lx) + (py - ly) * (py - ly);
        if (d > R * R || shut(Math.floor(px), Math.floor(py))) continue;
        const seen = (clear(lx + ox, ly + oy, px, py) ? 0.5 : 0) + (clear(lx - ox, ly - oy, px, py) ? 0.5 : 0);
        if (seen === 0) continue;
        const end = 1 - d / (R * R);
        sum[y * w + x] += seen * end * (1.12 / (1 + d * 0.95) + 0.3 / (1 + d * 0.16));
      }
    }
  }
  // 벽 속은 맞닿은 바닥의 빛으로 채운다 (벽 가까이가 어둡게 번지지 않게)
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = sum[y * w + x];
      if (shut(Math.floor(x / FINE), Math.floor(y / FINE))) {
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const X = x + dx;
            const Y = y + dy;
            if (X >= 0 && Y >= 0 && X < w && Y < h) v = Math.max(v, sum[Y * w + X] * (Math.max(Math.abs(dx), Math.abs(dy)) === 2 ? 0.9 : 1));
          }
        }
      }
      // 여러 불빛이 겹쳐도 하얗게 타지 않게 누른다
      out[y * w + x] = Math.round((255 / FINE_TOP) * 1.4 * (1 - Math.exp(-v / 1.4)));
    }
  }
  return { key: keyOf(state), data: out, w, h };
}
export function torchLightFine(state: GameState): FineLight {
  let c = fines.get(state.tiles);
  if (c === undefined || c.key !== keyOf(state)) {
    c = buildFine(state);
    fines.set(state.tiles, c);
  }
  return c;
}
/** 촘촘한 빛 지도의 한 점 */
export function fineAt(f: FineLight, x: number, y: number): number {
  const gx = Math.max(0, Math.min(f.w - 1.001, x * FINE - 0.5));
  const gy = Math.max(0, Math.min(f.h - 1.001, y * FINE - 0.5));
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const u = gx - x0;
  const v = gy - y0;
  const i = y0 * f.w + x0;
  const d = f.data;
  return (((d[i] * (1 - u) + d[i + 1] * u) * (1 - v) + (d[i + f.w] * (1 - u) + d[i + f.w + 1] * u) * v) * FINE_TOP) / 255;
}

const keyOf = (state: GameState): string => `${(state.doused ?? []).join(',')}:${litBraziers(state).join(',')}`;

export function torchLight(state: GameState): Float32Array {
  let c = cache.get(state.tiles);
  if (c === undefined || c.key !== keyOf(state)) {
    c = build(state);
    cache.set(state.tiles, c);
  }
  return c.light;
}

/** 지도 위 한 점의 횃불 빛 (칸 사이를 부드럽게 잇는다) */
export function lightAtPos(light: Float32Array, W: number, H: number, x: number, y: number): number {
  const gx = x - 0.5;
  const gy = y - 0.5;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  if (x0 < 0 || y0 < 0 || x0 >= W - 1 || y0 >= H - 1) return 0;
  const fx = gx - x0;
  const fy = gy - y0;
  const i = y0 * W + x0;
  return (light[i] * (1 - fx) + light[i + 1] * fx) * (1 - fy) + (light[i + W] * (1 - fx) + light[i + W + 1] * fx) * fy;
}

/** 벽 받침과 불꽃. (x, y)는 불꽃 밑동, u는 한 칸의 화면 크기 */
export function drawTorch(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, now: number, seed: number, hell: boolean, out = false): void {
  const s = u * 0.12;
  const img = propImage('hands/torch_bracket.webp');
  if (img === null && !propPending('hands/torch_bracket.webp')) bracket(ctx, x, y, s);
  if (!out) drawFire(ctx, x, y, (img === null ? s : s * 1.35) * 2.5, now, seed, hell);
  if (img !== null) {
    // 불꽃은 쇠 바구니 안에서 올라온다: 바구니의 앞 살이 불꽃을 가린다
    const bh = s * 4.6;
    const bw = (bh * img.naturalWidth) / img.naturalHeight;
    ctx.drawImage(img, x - bw / 2, y - bh * 0.27, bw, bh);
  }
}

/** 불꽃 둘레의 번짐. 옆벽에 걸려도 반으로 잘리지 않게 횃불과 따로 그린다 */
export function torchGlow(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, hell: boolean): void {
  const s = u * 0.12;
  // 불빛 번짐 (밝기는 늘 같다)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const cy = y - s * 0.8;
  const r = u * 0.95;
  const g = ctx.createRadialGradient(x, cy, 1, x, cy, r);
  g.addColorStop(0, hell ? 'rgba(255,110,46,0.5)' : 'rgba(255,186,96,0.46)');
  g.addColorStop(0.18, hell ? 'rgba(255,84,30,0.24)' : 'rgba(255,150,62,0.22)');
  g.addColorStop(0.5, hell ? 'rgba(255,70,20,0.07)' : 'rgba(255,128,44,0.065)');
  g.addColorStop(1, 'rgba(255,110,30,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, cy - r, r * 2, r * 2);
  ctx.restore();
}

function bracket(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  // 벽에 박은 쇠판과 나무 자루
  ctx.fillStyle = '#17120e';
  ctx.fillRect(x - s * 0.34, y + s * 0.95, s * 0.68, s * 0.8);
  ctx.fillStyle = '#3b2718';
  ctx.fillRect(x - s * 0.17, y, s * 0.34, s * 2.1);
  ctx.fillStyle = '#5a3d24';
  ctx.fillRect(x - s * 0.17, y, s * 0.11, s * 2.1);
  ctx.fillStyle = '#6b6258';
  ctx.fillRect(x - s * 0.24, y + s * 1.15, s * 0.48, s * 0.16);
  ctx.fillStyle = '#4a3826';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.55, y - s * 0.05);
  ctx.lineTo(x + s * 0.55, y - s * 0.05);
  ctx.lineTo(x + s * 0.3, y + s * 0.6);
  ctx.lineTo(x - s * 0.3, y + s * 0.6);
  ctx.fill();
  ctx.fillStyle = '#8a6a3c';
  ctx.fillRect(x - s * 0.6, y - s * 0.12, s * 1.2, s * 0.16);
}
