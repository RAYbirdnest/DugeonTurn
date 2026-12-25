// 층 목표의 모습 (v6.9): 봉인석 · 갇힌 모험가 · 제단 · 봉화. 전용 그림(assets/props)이 오면 그것을 쓴다.
import type { FloorGoal } from '../sim/goals';
import { allyImage, ALLY_H, ALLY_W } from './allyArt';
import { getDungeonImage } from './dungeonImages';
import { drawBrazier, propImage } from './props';

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a: number): void {
  const g = ctx.createRadialGradient(x, y, 1, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = a;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}

/** (x, y): 발이 닿는 화면 자리 · u: 한 칸의 화면 크기 */
export function drawGoal(ctx: CanvasRenderingContext2D, g: FloorGoal, done: boolean, x: number, y: number, u: number, now: number, lit: number, seed: number): void {
  const slow = 0.5 + 0.5 * Math.sin(now / 900 + seed);
  if (g.id === 'seals') {
    const img = propImage(done ? 'props/seal_broken.webp' : 'props/seal_stone.webp');
    if (!done) glow(ctx, x, y - u * 0.35, u * 0.6, '#7a4aff', 0.34 + 0.1 * slow);
    if (img !== null) {
      ctx.globalAlpha = lit;
      ctx.drawImage(img, x - u * 0.35, y - u * 0.7, u * 0.7, u * 0.7);
      ctx.globalAlpha = 1;
      return;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(u, u);
    const tone = (a: number, b: number, c: number): string => `rgb(${Math.round(a * lit)},${Math.round(b * lit)},${Math.round(c * lit)})`;
    // 받침
    ctx.fillStyle = tone(58, 54, 62);
    ctx.beginPath();
    ctx.ellipse(0, -0.03, 0.25, 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createLinearGradient(-0.18, 0, 0.18, 0);
    body.addColorStop(0, tone(120, 114, 130));
    body.addColorStop(0.45, tone(92, 86, 102));
    body.addColorStop(1, tone(42, 38, 50));
    ctx.fillStyle = body;
    ctx.beginPath();
    if (done) {
      ctx.moveTo(-0.18, -0.03);
      ctx.lineTo(-0.16, -0.2);
      ctx.lineTo(-0.07, -0.13);
      ctx.lineTo(0, -0.24);
      ctx.lineTo(0.06, -0.12);
      ctx.lineTo(0.15, -0.17);
      ctx.lineTo(0.18, -0.03);
    } else {
      ctx.moveTo(-0.18, -0.03);
      ctx.lineTo(-0.14, -0.56);
      ctx.lineTo(0, -0.7);
      ctx.lineTo(0.14, -0.56);
      ctx.lineTo(0.18, -0.03);
    }
    ctx.closePath();
    ctx.fill();
    if (!done) {
      // 새겨진 눈 모양 문양
      ctx.strokeStyle = `rgba(190,150,255,${0.7 + 0.25 * slow})`;
      ctx.lineWidth = 0.018;
      ctx.beginPath();
      ctx.moveTo(-0.09, -0.4);
      ctx.quadraticCurveTo(0, -0.49, 0.09, -0.4);
      ctx.quadraticCurveTo(0, -0.31, -0.09, -0.4);
      ctx.moveTo(0, -0.29);
      ctx.lineTo(0, -0.12);
      ctx.moveTo(-0.07, -0.27);
      ctx.lineTo(-0.07, -0.18);
      ctx.moveTo(0.07, -0.27);
      ctx.lineTo(0.07, -0.18);
      ctx.stroke();
      ctx.fillStyle = '#e8d8ff';
      ctx.beginPath();
      ctx.arc(0, -0.4, 0.022, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }
  if (g.id === 'captive') {
    const img = allyImage('ranger', 'front');
    ctx.globalAlpha = lit;
    if (img !== null) {
      const h = u * 0.56;
      ctx.drawImage(img, x - (h * ALLY_W) / ALLY_H / 2, y - h - u * 0.02, (h * ALLY_W) / ALLY_H, h);
    }
    const cage = propImage('props/cage.webp');
    if (cage !== null) ctx.drawImage(cage, x - u * 0.4, y - u * 0.8, u * 0.8, u * 0.8);
    else {
      ctx.strokeStyle = '#4a4650';
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(2, u * 0.022);
      ctx.beginPath();
      for (let k = -3; k <= 3; k++) {
        ctx.moveTo(x + k * u * 0.085, y);
        ctx.lineTo(x + k * u * 0.085, y - u * 0.68);
      }
      ctx.stroke();
      ctx.lineWidth = Math.max(3, u * 0.036);
      ctx.strokeStyle = '#5e5866';
      ctx.beginPath();
      for (const k of [0.01, 0.36, 0.68]) {
        ctx.moveTo(x - u * 0.28, y - u * k);
        ctx.lineTo(x + u * 0.28, y - u * k);
      }
      ctx.stroke();
      ctx.fillStyle = '#b8902e';
      ctx.fillRect(x - u * 0.035, y - u * 0.4, u * 0.07, u * 0.08);
    }
    ctx.globalAlpha = 1;
    return;
  }
  if (g.id === 'altar') {
    const img = propImage('props/goal_altar.webp') ?? getDungeonImage('site');
    if (g.on === true) glow(ctx, x, y - u * 0.4, u * 0.9, '#5ac8ff', 0.45 + 0.1 * slow);
    ctx.globalAlpha = lit;
    if (img !== null) ctx.drawImage(img, x - u * 0.35, y - u * 0.7, u * 0.7, u * 0.7);
    ctx.globalAlpha = 1;
    return;
  }
  // 봉화: 화로를 크게
  if (done) glow(ctx, x, y - u * 0.5, u * 0.9, '#ff9a3a', 0.5 + 0.08 * slow);
  drawBrazier(ctx, x, y, u * 0.62, now, done, seed, lit);
}
