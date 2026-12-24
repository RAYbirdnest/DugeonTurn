// 던전 벽 횃불 (v4.2): 벽을 따라 일정한 간격으로 걸린다. 빛은 한 번만 계산해 두므로 화면이 깜빡이지 않는다.
import { isBlockingTile } from '../sim/constants';
import { litBraziers, torchesOf, torchOut } from '../sim/torch';
import { propImage, propPending } from './props';
import type { GameState } from '../sim/types';
import { hasLineOfSight } from '../sim/vision';

interface Cache {
  key: string;
  light: Float32Array;
}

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
  if (!out) glow(ctx, x, y, u, s, hell);
  const img = propImage('hands/torch_bracket.webp');
  if (img === null && !propPending('hands/torch_bracket.webp')) bracket(ctx, x, y, s);
  if (!out) flames(ctx, x, y, img === null ? s : s * 1.35, now, seed, hell);
  if (img !== null) {
    // 불꽃은 쇠 바구니 안에서 올라온다: 바구니의 앞 살이 불꽃을 가린다
    const bh = s * 4.6;
    const bw = (bh * img.naturalWidth) / img.naturalHeight;
    ctx.drawImage(img, x - bw / 2, y - bh * 0.27, bw, bh);
  }
}

function flames(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, now: number, seed: number, hell: boolean): void {
  // 불꽃: 천천히 일렁인다
  const sway = Math.sin(now / 340 + seed) * 0.16 + Math.sin(now / 210 + seed * 2.3) * 0.07;
  const tall = 1 + Math.sin(now / 270 + seed * 1.7) * 0.07;
  const flame = (k: number, color: string): void => {
    const h = s * 2.3 * k * tall;
    const w = s * 0.62 * k;
    const tip = x + sway * s * 1.6 * k;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(tip, y - h);
    ctx.bezierCurveTo(x + w * 0.4, y - h * 0.62, x + w * 1.25, y - h * 0.34, x + w * 0.55, y);
    ctx.lineTo(x - w * 0.55, y);
    ctx.bezierCurveTo(x - w * 1.25, y - h * 0.34, x - w * 0.4, y - h * 0.62, tip, y - h);
    ctx.fill();
  };
  flame(1, hell ? '#e8401c' : '#f0761c');
  flame(0.7, hell ? '#ff8a34' : '#ffb03a');
  flame(0.4, '#fff0b8');
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, s: number, hell: boolean): void {
  // 불빛 번짐 (밝기는 늘 같다)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y - s * 0.8, 1, x, y - s * 0.8, u * 0.55);
  g.addColorStop(0, hell ? 'rgba(255,96,40,0.42)' : 'rgba(255,170,80,0.4)');
  g.addColorStop(1, 'rgba(255,120,30,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - u * 0.6, y - u * 0.7, u * 1.2, u * 1.2);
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
