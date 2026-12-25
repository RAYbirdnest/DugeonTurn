// 1인칭 던전의 지형 그림 (v5.0): 폭발통 · 계단 · 솟은 가시 · 불길 · 유물.
// public/assets에 그림이 있으면 그 그림을, 없으면 도형으로 그린다 (제미나이 그림이 들어오면 저절로 바뀐다).
import { assetPaths, assetUrl, hasAsset } from './assetUrl';
import { drawFire } from './fireArt';

const cache = new Map<string, HTMLImageElement | null>();
const tries = new Map<string, number>();
const MAX_TRIES = 4;

function load(path: string): void {
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    // 처음 그릴 때 끊기지 않게 미리 풀어 둔다
    void img.decode?.().catch(() => undefined);
  };
  img.onerror = () => {
    // 받다가 끊겼으면 잠시 뒤 다시 받는다
    const n = (tries.get(path) ?? 0) + 1;
    tries.set(path, n);
    if (n >= MAX_TRIES) cache.set(path, null);
    else setTimeout(() => load(path), 1500 * n);
  };
  img.src = assetUrl(path);
  cache.set(path, img);
}

/** public/assets 아래 그림. 파일이 없거나 아직 안 왔으면 null */
export function propImage(path: string): HTMLImageElement | null {
  const hit = cache.get(path);
  if (hit !== undefined) return hit !== null && hit.complete && hit.naturalWidth > 0 ? hit : null;
  if (!hasAsset(path) || typeof Image === 'undefined') cache.set(path, null);
  else load(path);
  return null;
}
/** 그림은 있는데 아직 받는 중이다: 이때는 도형을 대신 그리지 않는다 */
export function propPending(path: string): boolean {
  return propImage(path) === null && cache.get(path) !== null;
}
/** 던전에 들어가기 전에 손과 물건 그림을 모두 받아 둔다 (새로 들어온 그림도 저절로 포함) */
export function preloadPropImages(): void {
  for (const path of assetPaths('hands/')) propImage(path);
  for (const path of assetPaths('props/')) propImage(path);
  for (const path of assetPaths('fps/')) propImage(path);
  for (const path of assetPaths('allies/')) propImage(path);
}

const shades = new Map<string, HTMLCanvasElement>();
/** 어두운 곳의 그림: 그림 모양대로만 어둡게 한다 (l 0~1 밝기, 여섯 단계로 만들어 두고 다시 쓴다) */
export function shaded(path: string, img: HTMLImageElement, l: number): HTMLImageElement | HTMLCanvasElement {
  const step = Math.round(Math.max(0, Math.min(1, l)) * 6);
  if (step === 6) return img;
  const key = `${path}|${step}`;
  const hit = shades.get(key);
  if (hit !== undefined) return hit;
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext('2d');
  if (g === null) return img;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = `rgba(8,5,3,${0.8 * (1 - step / 6)})`;
  g.fillRect(0, 0, c.width, c.height);
  shades.set(key, c);
  return c;
}

type Ctx = CanvasRenderingContext2D;

/** 폭발통. (x, y)는 바닥 가운데, s는 높이. fuse: 불이 붙었다 */
export function drawBarrel(ctx: Ctx, x: number, y: number, s: number, now: number, fuse: boolean, dim: number): void {
  const img = propImage('props/barrel.webp');
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(x, y, s * 0.4, s * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  if (img !== null) ctx.drawImage(shaded('props/barrel.webp', img, 1 - dim), x - s / 2, y - s, s, s);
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
    drawFire(ctx, x, y - s * 0.36, s * 0.2, 0, 0);
  }
  if (img === null && dim > 0) {
    ctx.fillStyle = `rgba(8,5,3,${dim})`;
    ctx.beginPath();
    ctx.ellipse(x, y - s * 0.47, s * 0.4, s * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (fuse) drawFire(ctx, x, y - s * 0.9, s * 0.36, now, 1);
}

/** 구멍에서 솟은 가시 하나 (up 0~1: 얼마나 나왔는지). (x, y)는 구멍 가운데, u는 그 자리에서 한 칸의 크기 */
export function drawSpike(ctx: Ctx, x: number, y: number, u: number, up: number, dim: number): void {
  const h = u * 0.46;
  const w = u * 0.052;
  const out = h * up;
  const img = propImage('props/spike.webp');
  if (img !== null) {
    // 바닥 선 위로 올라온 만큼만 보인다
    const iw = (h * img.naturalWidth) / img.naturalHeight;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - iw, y - h * 1.1, iw * 2, h * 1.1);
    ctx.clip();
    ctx.drawImage(shaded('props/spike.webp', img, 1 - dim), x - iw / 2, y - out, iw, h);
    ctx.restore();
    return;
  }
  // 네모뿔: 왼쪽 면은 밝고 오른쪽 면은 어둡다
  const k = 0.3 + 0.7 * (1 - dim);
  const c = (v: number): string => `rgb(${Math.round(v * k)},${Math.round(v * 0.98 * k)},${Math.round(v * 1.04 * k)})`;
  const base = w * up;
  ctx.fillStyle = c(24);
  ctx.beginPath();
  ctx.moveTo(x, y - out - u * 0.012);
  ctx.lineTo(x + base + u * 0.008, y + base * 0.2);
  ctx.lineTo(x - base - u * 0.008, y + base * 0.2);
  ctx.fill();
  for (const [side, v] of [[-1, 196], [1, 92]] as const) {
    ctx.fillStyle = c(v);
    ctx.beginPath();
    ctx.moveTo(x, y - out);
    ctx.lineTo(x + side * base, y);
    ctx.lineTo(x + base * 0.12, y + base * 0.22);
    ctx.fill();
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
  if (propPending('hands/kick.webp')) return;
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

// ---- 손으로 다루는 것 (v5.1) --------------------------------------------------

/** 어두운 곳에서는 색을 낮춘다 (l 0~1) */
function lit(c: readonly [number, number, number], l: number): string {
  const k = 0.18 + 0.82 * l;
  return `rgb(${Math.round(c[0] * k)},${Math.round(c[1] * k)},${Math.round(c[2] * k)})`;
}

/** 화로. (x, y)는 바닥 가운데, s는 높이 */
export function drawBrazier(ctx: Ctx, x: number, y: number, s: number, now: number, on: boolean, seed: number, l: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(x, y, s * 0.42, s * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  const top = y - s * 0.62;
  if (on) {
    const g = ctx.createRadialGradient(x, top - s * 0.2, 1, x, top - s * 0.2, s * 1.1);
    g.addColorStop(0, 'rgba(255,170,80,0.36)');
    g.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - s * 1.1, top - s * 1.3, s * 2.2, s * 2.2);
    for (const [dx, k] of [[-0.17, 0.42], [0.18, 0.46], [0, 0.66]]) drawFire(ctx, x + dx * s, top + s * 0.05, s * k * 1.15, now, seed + dx * 9, false);
  }
  const img = propImage('props/brazier.webp');
  if (img !== null) {
    ctx.drawImage(shaded('props/brazier.webp', img, on ? 1 : l), x - s / 2, y - s, s, s);
    return;
  }
  const b = on ? 1 : l;
  // 세 다리
  ctx.strokeStyle = lit([58, 50, 44], b);
  ctx.lineWidth = s * 0.055;
  ctx.lineCap = 'round';
  for (const k of [-0.3, 0, 0.3]) {
    ctx.beginPath();
    ctx.moveTo(x + k * s * 0.55, y - s * 0.42);
    ctx.lineTo(x + k * s, y - (k === 0 ? -s * 0.02 : s * 0.02));
    ctx.stroke();
  }
  // 그릇
  const g = ctx.createLinearGradient(x - s * 0.4, 0, x + s * 0.4, 0);
  g.addColorStop(0, lit([44, 38, 34], b));
  g.addColorStop(0.4, lit([112, 96, 80], b));
  g.addColorStop(1, lit([34, 29, 26], b));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.4, top);
  ctx.quadraticCurveTo(x - s * 0.32, y - s * 0.32, x, y - s * 0.31);
  ctx.quadraticCurveTo(x + s * 0.32, y - s * 0.32, x + s * 0.4, top);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = on ? '#ff9a3a' : lit([30, 25, 22], l);
  ctx.beginPath();
  ctx.ellipse(x, top, s * 0.36, s * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = lit([140, 120, 98], b);
  ctx.lineWidth = s * 0.035;
  ctx.beginPath();
  ctx.ellipse(x, top, s * 0.4, s * 0.065, 0, 0, Math.PI * 2);
  ctx.stroke();
}

/** 벽 지렛대. down 0~1: 내려간 정도 */
export function drawLever(ctx: Ctx, x: number, y: number, u: number, down: number, l: number): void {
  const s = u * 0.15;
  const path = down > 0.5 ? 'props/lever_down.webp' : 'props/lever_up.webp';
  const img = propImage(path);
  if (img !== null) {
    ctx.drawImage(shaded(path, img, l), x - s * 1.8, y - s * 1.8, s * 3.6, s * 3.6);
    return;
  }
  ctx.fillStyle = lit([46, 40, 36], l);
  ctx.fillRect(x - s * 0.62, y - s * 1.15, s * 1.24, s * 2.3);
  ctx.strokeStyle = lit([104, 92, 78], l);
  ctx.lineWidth = Math.max(1, s * 0.1);
  ctx.strokeRect(x - s * 0.62, y - s * 1.15, s * 1.24, s * 2.3);
  ctx.fillStyle = lit([12, 10, 9], l);
  ctx.fillRect(x - s * 0.16, y - s * 0.85, s * 0.32, s * 1.7);
  const ey = y + (down * 2 - 1) * s * 1.05;
  ctx.strokeStyle = lit([150, 136, 116], l);
  ctx.lineWidth = s * 0.24;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, ey);
  ctx.stroke();
  ctx.fillStyle = lit([190, 58, 40], l);
  ctx.beginPath();
  ctx.arc(x, ey, s * 0.34, 0, Math.PI * 2);
  ctx.fill();
}

/** 벽에 걸린 종. sway: 흔들린 각도 */
export function drawBell(ctx: Ctx, x: number, y: number, u: number, sway: number, l: number): void {
  const s = u * 0.17;
  ctx.fillStyle = lit([60, 44, 30], l);
  ctx.fillRect(x - s * 0.95, y - s * 1.25, s * 1.9, s * 0.26);
  ctx.save();
  ctx.translate(x, y - s * 1.02);
  ctx.rotate(sway);
  const img = propImage('props/bell.webp');
  if (img !== null) {
    ctx.drawImage(shaded('props/bell.webp', img, l), -s * 1.7, -s * 0.25, s * 3.4, s * 3.4);
    ctx.restore();
    return;
  }
  const g = ctx.createLinearGradient(-s * 0.8, 0, s * 0.8, 0);
  g.addColorStop(0, lit([96, 66, 28], l));
  g.addColorStop(0.35, lit([226, 178, 92], l));
  g.addColorStop(1, lit([78, 50, 20], l));
  ctx.fillStyle = lit([50, 36, 20], l);
  ctx.beginPath();
  ctx.arc(0, s * 1.72, s * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-s * 0.16, 0);
  ctx.bezierCurveTo(-s * 0.72, s * 0.14, -s * 0.42, s * 1.05, -s * 0.86, s * 1.55);
  ctx.quadraticCurveTo(0, s * 1.78, s * 0.86, s * 1.55);
  ctx.bezierCurveTo(s * 0.42, s * 1.05, s * 0.72, s * 0.14, s * 0.16, 0);
  ctx.fill();
  // 당기는 줄
  ctx.strokeStyle = lit([170, 146, 104], l);
  ctx.lineWidth = Math.max(1, s * 0.09);
  ctx.beginPath();
  ctx.moveTo(0, s * 1.8);
  ctx.lineTo(0, s * 3);
  ctx.stroke();
  ctx.restore();
}

/** 벽에 새긴 지도 */
export function drawTablet(ctx: Ctx, x: number, y: number, u: number, l: number, read: boolean): void {
  const s = u * 0.19;
  const img = propImage('props/tablet.webp');
  if (img !== null) {
    ctx.drawImage(shaded('props/tablet.webp', img, read ? l * 0.7 : Math.max(0.45, l)), x - s * 1.2, y - s * 1.2, s * 2.4, s * 2.4);
    return;
  }
  ctx.fillStyle = lit([92, 82, 70], l);
  ctx.fillRect(x - s, y - s * 1.1, s * 2, s * 2.1);
  ctx.strokeStyle = lit([40, 34, 28], l);
  ctx.lineWidth = Math.max(1, s * 0.09);
  ctx.strokeRect(x - s, y - s * 1.1, s * 2, s * 2.1);
  ctx.strokeStyle = read ? lit([52, 46, 40], l) : lit([150, 214, 255], Math.max(0.55, l));
  ctx.lineWidth = Math.max(1, s * 0.1);
  ctx.strokeRect(x - s * 0.75, y - s * 0.85, s * 0.55, s * 0.5);
  ctx.strokeRect(x + s * 0.2, y - s * 0.6, s * 0.5, s * 0.6);
  ctx.strokeRect(x - s * 0.5, y + s * 0.25, s * 0.75, s * 0.45);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.2, y - s * 0.6);
  ctx.lineTo(x + s * 0.2, y - s * 0.4);
  ctx.moveTo(x + s * 0.42, y);
  ctx.lineTo(x + s * 0.42, y + s * 0.45);
  ctx.lineTo(x + s * 0.25, y + s * 0.45);
  ctx.stroke();
}

/** 불을 붙이는 불쏘시개. k 0~1: 앞으로 내민 정도 */
export function drawTaper(ctx: Ctx, w: number, h: number, k: number, now: number): void {
  const x1 = w * (0.62 - 0.1 * k);
  const y1 = h * (1.02 - 0.5 * k);
  const img = propImage('hands/taper.webp');
  if (img !== null) {
    // 그림에서 불쏘시개 끝은 위에서 14%, 가로 가운데. 손목은 아래 변까지 이어진다
    const s = h * 0.92;
    ctx.save();
    ctx.translate(x1, y1);
    ctx.rotate(-0.1 * k);
    ctx.drawImage(img, -s / 2, -s * 0.14, s, s);
    drawFire(ctx, 0, h * 0.02, h * 0.15, now, 3);
    ctx.restore();
    return;
  }
  if (propPending('hands/taper.webp')) return;
  const x0 = w * 0.68;
  const y0 = h * 1.08;
  ctx.strokeStyle = '#6b4728';
  ctx.lineWidth = h * 0.03;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.strokeStyle = '#2a1a10';
  ctx.lineWidth = h * 0.034;
  ctx.beginPath();
  ctx.moveTo(x1 + (x0 - x1) * 0.12, y1 + (y0 - y1) * 0.12);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  drawFire(ctx, x1, y1 + h * 0.02, h * 0.15, now, 3);
}
