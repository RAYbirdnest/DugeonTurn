// 1인칭 패턴이 함께 쓰는 자리 계산과 그리기 (막기 fpsGuard.ts · 마무리 fpsPattern.ts)

/** 0 왼쪽 · 1 위 · 2 오른쪽 · 3 아래 */
export type PatDir = 0 | 1 | 2 | 3;
export const VEC: readonly (readonly [number, number])[] = [
  [-1, 0],
  [0, -1],
  [1, 0],
  [0, 1],
];

export let box = { w: 1, h: 1 };
export function setBox(w: number, h: number): void {
  box = { w, h };
}
export const unit = (): number => Math.min(box.w, box.h);
export const mid = (): { x: number; y: number } => ({ x: box.w / 2, y: box.h * 0.46 });
export const rnd = (n: number): number => Math.floor(Math.random() * n);
export const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
/** 두 각도의 차이 (0~π) */
export const angOff = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export function dirs(count: number, pool: readonly PatDir[]): PatDir[] {
  const out: PatDir[] = [];
  while (out.length < count) {
    const d = pool[rnd(pool.length)];
    if (d !== out[out.length - 1] || pool.length === 1) out.push(d);
  }
  return out;
}

export function arrow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, d: PatDir, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(VEC[d][1], VEC[d][0]));
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.lineTo(-r * 0.15, -r * 0.8);
  ctx.lineTo(-r * 0.15, -r * 0.32);
  ctx.lineTo(-r * 0.9, -r * 0.32);
  ctx.lineTo(-r * 0.9, r * 0.32);
  ctx.lineTo(-r * 0.15, r * 0.32);
  ctx.lineTo(-r * 0.15, r * 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function ring(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, width: number, k = 1): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(1, r), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
  ctx.stroke();
}

/** 양 끝이 뾰족한 휜 칼자국: 길이 L, 두께 W, 휘어짐 bend */
export function crescent(ctx: CanvasRenderingContext2D, L: number, W: number, bend: number): void {
  ctx.beginPath();
  ctx.moveTo(-L / 2, 0);
  ctx.quadraticCurveTo(0, -bend - W, L / 2, 0);
  ctx.quadraticCurveTo(0, -bend + W, -L / 2, 0);
  ctx.fill();
}
