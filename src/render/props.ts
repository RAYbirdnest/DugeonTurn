// 1인칭 던전의 지형 그림 (v5.0): 폭발통 · 계단 · 솟은 가시 · 불길 · 유물.
// public/assets에 그림이 있으면 그 그림을, 없으면 도형으로 그린다 (제미나이 그림이 들어오면 저절로 바뀐다).
import { assetUrl, hasAsset } from './assetUrl';

const cache = new Map<string, HTMLImageElement | null>();

/** public/assets 아래 그림. 파일이 없거나 아직 안 왔으면 null */
export function propImage(path: string): HTMLImageElement | null {
  const hit = cache.get(path);
  if (hit !== undefined) return hit !== null && hit.complete && hit.naturalWidth > 0 ? hit : null;
  if (!hasAsset(path) || typeof Image === 'undefined') {
    cache.set(path, null);
    return null;
  }
  const img = new Image();
  img.decoding = 'async';
  img.src = assetUrl(path);
  cache.set(path, img);
  return null;
}

type Ctx = CanvasRenderingContext2D;

/** 폭발통. (x, y)는 바닥 가운데, s는 높이. fuse: 불이 붙었다 */
export function drawBarrel(ctx: Ctx, x: number, y: number, s: number, now: number, fuse: boolean, dim: number): void {
  const img = propImage('props/barrel.webp');
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(x, y, s * 0.4, s * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  if (img !== null) ctx.drawImage(img, x - s / 2, y - s, s, s);
  else {
    const w = s * 0.34;
    const g = ctx.createLinearGradient(x - w, 0, x + w, 0);
    g.addColorStop(0, '#3a2212');
    g.addColorStop(0.35, '#8a5630');
    g.addColorStop(0.6, '#6e4224');
    g.addColorStop(1, '#28170c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.8, y - s * 0.94);
    ctx.quadraticCurveTo(x - w * 1.22, y - s * 0.47, x - w * 0.8, y);
    ctx.quadraticCurveTo(x, y + s * 0.07, x + w * 0.8, y);
    ctx.quadraticCurveTo(x + w * 1.22, y - s * 0.47, x + w * 0.8, y - s * 0.94);
    ctx.fill();
    // 널빤지 결
    ctx.strokeStyle = 'rgba(20,10,4,0.55)';
    ctx.lineWidth = Math.max(1, s * 0.01);
    for (const k of [-0.5, -0.17, 0.17, 0.5]) {
      ctx.beginPath();
      ctx.moveTo(x + w * 1.5 * k * 0.95, y - s * 0.93);
      ctx.quadraticCurveTo(x + w * 2.1 * k, y - s * 0.47, x + w * 1.5 * k * 0.95, y);
      ctx.stroke();
    }
    // 쇠테
    ctx.strokeStyle = '#2a2622';
    ctx.lineWidth = s * 0.055;
    for (const [k, b] of [[0.8, 0.92], [0.22, 0.95]] as const) {
      ctx.beginPath();
      ctx.moveTo(x - w * b, y - s * k);
      ctx.quadraticCurveTo(x, y - s * k + s * 0.08, x + w * b, y - s * k);
      ctx.stroke();
    }
    // 윗면
    ctx.fillStyle = '#4e3018';
    ctx.beginPath();
    ctx.ellipse(x, y - s * 0.94, w * 0.8, s * 0.075, 0, 0, Math.PI * 2);
    ctx.fill();
    // 붉은 경고 띠와 불꽃 무늬
    ctx.fillStyle = '#a8281c';
    ctx.beginPath();
    ctx.moveTo(x - w * 1.0, y - s * 0.64);
    ctx.quadraticCurveTo(x, y - s * 0.55, x + w * 1.0, y - s * 0.64);
    ctx.lineTo(x + w * 1.02, y - s * 0.38);
    ctx.quadraticCurveTo(x, y - s * 0.29, x - w * 1.02, y - s * 0.38);
    ctx.fill();
    drawFlame(ctx, x, y - s * 0.36, s * 0.2, 0, 0, '#ffcf6a', '#ffe9b0');
  }
  if (dim > 0) {
    ctx.fillStyle = `rgba(8,5,3,${dim})`;
    ctx.beginPath();
    ctx.ellipse(x, y - s * 0.47, s * 0.4, s * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (fuse) drawFlame(ctx, x, y - s * 0.96, s * 0.32, now, 1, '#ff8a2a', '#fff0b8');
}

/** 불꽃 하나. (x, y)는 밑동, s는 높이 */
export function drawFlame(ctx: Ctx, x: number, y: number, s: number, now: number, seed: number, outer = '#f0761c', inner = '#ffd66e'): void {
  const sway = Math.sin(now / 320 + seed * 2.1) * 0.12;
  const tall = 1 + Math.sin(now / 260 + seed * 1.3) * 0.08;
  for (const [k, c] of [[1, outer], [0.55, inner]] as const) {
    const h = s * k * tall;
    const w = s * 0.3 * k;
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(x + sway * s * k, y - h);
    ctx.bezierCurveTo(x + w * 0.4, y - h * 0.6, x + w * 1.4, y - h * 0.35, x + w * 0.5, y);
    ctx.lineTo(x - w * 0.5, y);
    ctx.bezierCurveTo(x - w * 1.4, y - h * 0.35, x - w * 0.4, y - h * 0.6, x + sway * s * k, y - h);
    ctx.fill();
  }
}

/** 솟아오른 가시 한 칸 (up 0~1: 얼마나 나왔는지). (x, y)는 칸 가운데 바닥, u는 한 칸 크기 */
export function drawSpikes(ctx: Ctx, x: number, y: number, u: number, up: number, dim: number): void {
  for (const [dx, dy] of [[-0.28, -0.05], [0.28, -0.05], [0, -0.05], [-0.14, 0.05], [0.14, 0.05], [-0.36, 0.05], [0.36, 0.05]]) {
    const bx = x + dx * u;
    const by = y + dy * u;
    const h = u * 0.3 * up;
    const w = u * 0.035;
    const g = ctx.createLinearGradient(bx - w, 0, bx + w, 0);
    g.addColorStop(0, '#c8c8cc');
    g.addColorStop(0.5, '#8a8a92');
    g.addColorStop(1, '#3a3a42');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(bx, by - h);
    ctx.lineTo(bx + w, by);
    ctx.lineTo(bx - w, by);
    ctx.fill();
  }
  if (dim > 0) {
    ctx.fillStyle = `rgba(8,5,3,${dim * 0.7})`;
    ctx.fillRect(x - u * 0.42, y - u * 0.3 * up, u * 0.84, u * 0.34);
  }
}

/** 아래로 내려가는 계단 입구. (x, y)는 바닥 가운데, s는 너비 */
export function drawStairs(ctx: Ctx, x: number, y: number, s: number): void {
  const img = propImage('props/stairs.webp');
  if (img !== null) {
    ctx.drawImage(img, x - s / 2, y - s * 0.9, s, s);
    return;
  }
  // 돌 난간과 어둠 속으로 이어지는 계단
  const w = s * 0.42;
  const h = s * 0.62;
  ctx.fillStyle = '#4c453c';
  ctx.beginPath();
  ctx.moveTo(x - w * 1.18, y);
  ctx.lineTo(x - w * 1.18, y - h * 0.72);
  ctx.quadraticCurveTo(x, y - h * 1.42, x + w * 1.18, y - h * 0.72);
  ctx.lineTo(x + w * 1.18, y);
  ctx.fill();
  ctx.fillStyle = '#0a0705';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.92, y);
  ctx.lineTo(x - w * 0.92, y - h * 0.66);
  ctx.quadraticCurveTo(x, y - h * 1.18, x + w * 0.92, y - h * 0.66);
  ctx.lineTo(x + w * 0.92, y);
  ctx.fill();
  for (let k = 0; k < 5; k++) {
    const v = 1 - k / 5;
    const c = Math.round(92 * v * v + 10);
    ctx.fillStyle = `rgb(${c},${Math.round(c * 0.9)},${Math.round(c * 0.78)})`;
    const ww = w * 0.92 * (1 - k * 0.1);
    ctx.fillRect(x - ww, y - h * 0.1 * (k + 1), ww * 2, h * 0.075);
  }
  // 아래를 가리키는 화살표
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.moveTo(x, y - h * 0.56);
  ctx.lineTo(x - w * 0.24, y - h * 0.78);
  ctx.lineTo(x + w * 0.24, y - h * 0.78);
  ctx.fill();
}

/** 걷어차는 장화. k 0~1: 다리를 뻗은 정도 */
export function drawBoot(ctx: Ctx, w: number, h: number, k: number): void {
  const img = propImage('hands/kick.webp');
  const x = w * (0.62 - 0.1 * k);
  const y = h * (1.35 - 0.62 * k);
  if (img !== null) {
    const s = h * 0.8;
    ctx.drawImage(img, x - s / 2, y - s * 0.3, s, s);
    return;
  }
  const u = h * 0.16;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.22);
  // 바지와 정강이
  ctx.fillStyle = '#33261c';
  ctx.beginPath();
  ctx.moveTo(-u * 0.62, u * 0.7);
  ctx.lineTo(u * 0.62, u * 0.7);
  ctx.lineTo(u * 1.1, u * 5);
  ctx.lineTo(-u * 0.9, u * 5);
  ctx.fill();
  // 장화 바닥 (이쪽을 밀어 차는 발바닥)
  const g = ctx.createLinearGradient(0, -u * 1.2, 0, u * 1.2);
  g.addColorStop(0, '#6a4a30');
  g.addColorStop(1, '#3a2618');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, -u * 0.35, u * 0.66, u * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, u * 0.75, u * 0.52, u * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e130b';
  ctx.lineWidth = u * 0.09;
  for (let i = -3; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(-u * 0.42, u * (i * 0.26 - 0.1));
    ctx.lineTo(u * 0.42, u * (i * 0.26 - 0.1));
    ctx.stroke();
  }
  ctx.restore();
}
