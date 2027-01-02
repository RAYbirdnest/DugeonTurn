// 기세 칸 (v9.0): 전투 단추 곁의 마름모 다섯 개. 쌓이면 톡 튀어 오르고, 가득 차면 붉게 달아오른다.
import { momentumCap, MOMENTUM_MAX, MOMENTUM_WAYS, momentumOf } from '../sim/momentum';
import type { GameState, Hero } from '../sim/types';
import type { Rect } from './layout';
import { roundRect, txt } from './theme';

type Ctx = CanvasRenderingContext2D;

const POP_MS = 320;
const GOLD = '#ffc04a';
const HOT = '#ff8a3c';
/** 지난번에 그린 값과 바뀐 때 */
let shown = { n: -1, from: 0, at: -9999 };

function gem(ctx: Ctx, cx: number, cy: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r * 0.82, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r * 0.82, cy);
  ctx.closePath();
}

/** 기세 판: 글 · 마름모 다섯 */
export function drawMomentum(ctx: Ctx, r: Rect, h: Hero, now: number, soft: boolean): void {
  const n = momentumOf(h);
  if (n !== shown.n) shown = { n, from: shown.n < 0 ? n : shown.n, at: shown.n < 0 ? -9999 : now };
  const k = soft ? 1 : Math.min(1, (now - shown.at) / POP_MS);
  const full = n >= MOMENTUM_MAX;
  const cap = momentumCap(h);
  ctx.save();
  ctx.fillStyle = full ? 'rgba(58,22,8,0.86)' : 'rgba(12,9,6,0.76)';
  roundRect(ctx, r.x, r.y, r.w, r.h, r.h / 2);
  ctx.fill();
  ctx.strokeStyle = full ? HOT : 'rgba(170,132,74,0.7)';
  ctx.lineWidth = full ? 2 : 1.2;
  ctx.stroke();
  const label = full ? '폭발' : '기세';
  txt(ctx, label, r.x + 10, r.y + r.h / 2 + 0.5, 11.5, full ? '#ffd0a0' : '#e6d2a4', { bold: true, baseline: 'middle', maxPx: r.h - 8 });
  const x0 = r.x + 40;
  const step = (r.w - 40 - 7) / cap;
  const size = Math.min(step * 0.56, r.h * 0.36);
  const cy = r.y + r.h / 2;
  for (let i = 0; i < cap; i++) {
    const cx = x0 + step * (i + 0.5);
    gem(ctx, cx, cy, size);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(190,150,86,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
    const gained = i < n && i >= shown.from;
    const lost = i >= n && i < shown.from && k < 1;
    if (i >= n && !lost) continue;
    const pop = gained ? 1 + 0.9 * (1 - k) * (1 - k) : 1;
    ctx.save();
    if (lost) ctx.globalAlpha = (1 - k) * 0.8;
    if (full || gained) {
      // 번지는 빛은 두 겹 마름모로 (흐림 효과는 쓰지 않는다)
      ctx.save();
      ctx.globalAlpha *= full ? 0.26 : 0.34 * (1 - k);
      gem(ctx, cx, cy, size * 1.7 * pop);
      ctx.fillStyle = full ? HOT : GOLD;
      ctx.fill();
      ctx.restore();
    }
    gem(ctx, cx, cy, size * pop);
    const g = ctx.createLinearGradient(cx, cy - size, cx, cy + size);
    g.addColorStop(0, full ? '#ffe0b0' : '#fff0bc');
    g.addColorStop(0.5, full ? HOT : GOLD);
    g.addColorStop(1, full ? '#b83a12' : '#a8641a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** 단추 모서리에 붙는 값: 모자라는 칸은 비어 있다. 오른쪽 위 끝 (x, y) */
export function drawCost(ctx: Ctx, x: number, y: number, cost: number, have: number, size: number, hot: boolean): void {
  if (cost <= 0) return;
  const step = size * 1.5;
  const w = step * cost + 5;
  ctx.save();
  ctx.fillStyle = 'rgba(8,6,4,0.8)';
  roundRect(ctx, x - w, y, w, size * 2 + 4, 4);
  ctx.fill();
  for (let i = 0; i < cost; i++) {
    gem(ctx, x - w + 2.5 + step * (i + 0.5), y + size + 2, size);
    if (i < have) {
      ctx.fillStyle = hot ? HOT : GOLD;
      ctx.fill();
    } else {
      ctx.strokeStyle = '#e0604a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** 기세 판을 눌렀을 때의 설명: 모으는 법 · 쓰는 법 · 지금 무기의 특징 */
export function momentumHelp(state: GameState): string[] {
  const way = MOMENTUM_WAYS[state.hero.classId];
  return [
    '기세: 기본 공격을 맞히거나, 예고 공격을 막거나 피하거나, 적을 걷어차 부딪히게 하면 쌓입니다. 스킬마다 정해진 만큼 씁니다',
    `${way.name} · 빨리 모으기: ${way.fast}`,
    `${way.name} · 다섯 칸이 가득 차면 다음 공격 스킬이 모두 쓰면서 폭발합니다: ${way.full}`,
  ];
}
