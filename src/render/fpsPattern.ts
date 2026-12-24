// 1인칭 패턴 (v4.1): 큰 공격을 막을 때와 무력화된 적을 마무리할 때만 나온다. 무기 계열마다 방식이 다르다.
// 막기는 fpsGuard.ts에 있고, 여기는 마무리와 두 패턴이 함께 쓰는 입력 창구다.
//  검 선을 따라 두 번 베기 · 도끼 누르고 있다가 금빛에서 떼기 · 단검 급소 세 곳 찌르기 · 활 조준점이 약점에 겹칠 때 쏘기 · 마법 별을 차례로 잇기
// 누르기 · 끌기 · 키보드(방향키, WASD, Space) 모두 된다. 절반 넘게 해내면 '잘함', 놓쳐도 보통 마무리로 들어간다.
import type { ClassId } from '../sim/data';
import type { PatternGrade } from '../sim/types';
import { cancelGuard, drawGuard, GUARD_TITLE, guardActive, guardDown, guardHeld, guardInput, guardMove, guardPress, guardUp, tickGuard } from './fpsGuard';
import { UI } from './layout';
import { arrow, dirs, mid, type PatDir, ring, rnd, setBox, unit, VEC } from './patternDraw';
import { sfx } from './sfx';
import { T, txt } from './theme';

export type { PatDir } from './patternDraw';
export { type GuardForm, type GuardRes, startGuard } from './fpsGuard';
export type PatKind = 'guard' | 'finish';

export interface FinishOpts {
  family: ClassId;
  /** 보스 마무리: 한 번 더 이어진다 */
  big?: boolean;
  /** 하나를 해낼 때마다 (몬스터가 움찔한다). ang는 베는 방향 */
  beat?: (ang: number, at: { x: number; y: number } | null) => void;
}

type Mode = 'dir' | 'hold' | 'points' | 'aim' | 'stars';
const MODES: Record<ClassId, Mode> = { warrior: 'dir', barbarian: 'hold', rogue: 'points', ranger: 'aim', mage: 'stars' };

interface Pattern {
  mode: Mode;
  o: FinishOpts;
  /** 방향으로 푸는 패턴의 차례 · 지금 몇 번째 */
  seq: PatDir[];
  i: number;
  /** 마법 마무리: 별 자리 (칸 단위) */
  stars: [number, number][];
  holdAt: number;
  showAt: number;
  endAt: number;
  shown: boolean;
  done: (g: PatternGrade) => void;
}

let cur: Pattern | null = null;
let press: { x: number; y: number; used: boolean } | null = null;
let flash: { ok: boolean; x: number; y: number; r: number; at: number } | null = null;

export const patternActive = (): boolean => cur !== null || guardActive();
export const patternKind = (): PatKind | null => (guardActive() ? 'guard' : cur !== null ? 'finish' : null);

/** 막는 방향 (손에 든 방패가 따라 움직인다) */
export const patternDir = (now: number): PatDir | null => guardHeld(now);

/** 이웃한 칸으로만 이어지는 별 (되돌아가지 않는다) */
function starPath(count: number): [number, number][] {
  for (let tries = 0; tries < 60; tries++) {
    const out: [number, number][] = [[rnd(3) - 1, rnd(3) - 1]];
    while (out.length < count) {
      const [x, y] = out[out.length - 1];
      const next = VEC.map(([dx, dy]): [number, number] => [x + dx, y + dy]).filter(([a, b]) => Math.abs(a) <= 1.5 && Math.abs(b) <= 1 && !out.some(([p, q]) => p === a && q === b));
      if (next.length === 0) break;
      out.push(next[rnd(next.length)]);
    }
    if (out.length === count) return out;
  }
  return [
    [-1, 0],
    [0, 0],
    [1, 0],
  ];
}

export function startFinish(o: FinishOpts, now: number, done: (g: PatternGrade) => void): void {
  const mode = MODES[o.family];
  const seq: PatDir[] = mode === 'dir' ? dirs(o.big ? 3 : 2, [0, 1, 2, 3]) : mode === 'points' ? dirs(o.big ? 4 : 3, [0, 1, 2, 3]) : [0];
  const showAt = now + 180;
  const limit = mode === 'hold' ? 4200 : mode === 'aim' ? 3200 : mode === 'stars' ? 2600 + (o.big ? 700 : 0) : mode === 'points' ? 2000 + (o.big ? 500 : 0) : 1500 + (o.big ? 700 : 0);
  cur = { mode, o, seq, i: 0, stars: mode === 'stars' ? starPath(o.big ? 5 : 4) : [], holdAt: 0, showAt, endAt: showAt + limit, shown: false, done };
  press = null;
}

export function cancelPattern(): void {
  cancelGuard();
  cur = null;
  press = null;
}

function finish(g: PatternGrade): void {
  const p = cur;
  cur = null;
  press = null;
  if (g === 'good') sfx('err');
  p?.done(g);
}
/** 도중에 놓쳤다: 절반 넘게 해냈으면 '잘함' */
function miss(): void {
  const p = cur;
  if (p === null) return;
  const total = p.mode === 'stars' ? p.stars.length - 1 : p.seq.length;
  finish(total > 1 && p.i * 2 >= total ? 'great' : 'good');
}

function mark(ok: boolean, x: number, y: number, r: number, now: number): void {
  flash = { ok, x, y, r, at: now };
}

/** 도끼 마무리: 다 차는 데 걸리는 시간 · 금빛 구간 (가운데는 완벽, 바로 앞뒤는 잘함) */
const HOLD_MS = 950;
const GOLD = [0.62, 0.88] as const;

/** 시간이 다 됐는지 본다 (매 프레임) */
export function tickPattern(now: number): void {
  tickGuard(now);
  const p = cur;
  if (p === null) return;
  if (!p.shown && now >= p.showAt) {
    p.shown = true;
    sfx('warn');
  }
  if (p.mode === 'hold' && p.holdAt > 0 && now - p.holdAt > HOLD_MS) return finish('good');
  if (now >= p.endAt) miss();
}

/** 방향 입력 (방향키 · 끌기) */
export function patternInput(dir: PatDir, now: number): void {
  if (guardActive()) return guardInput(dir, now);
  const p = cur;
  if (p === null || now < p.showAt) return;
  if (p.mode === 'dir' || p.mode === 'points') {
    const at = spot(dir);
    const ok = p.seq[p.i] === dir;
    mark(ok, at.x, at.y, at.r, now);
    if (!ok) return miss();
    p.i++;
    p.o.beat?.(Math.atan2(VEC[dir][1], VEC[dir][0]), p.mode === 'points' ? { x: at.x, y: at.y } : null);
    if (p.i >= p.seq.length) return finish('perfect');
    sfx(p.mode === 'points' ? 'swingLight' : 'swing');
    p.endAt = Math.max(p.endAt, now + (p.mode === 'points' ? 650 : 800));
  } else if (p.mode === 'stars') {
    const a = p.stars[p.i];
    const b = p.stars[p.i + 1];
    if (b !== undefined && Math.sign(b[0] - a[0]) === VEC[dir][0] && Math.sign(b[1] - a[1]) === VEC[dir][1]) nextStar(now);
  } else patternPress(now);
}

function nextStar(now: number): void {
  const p = cur;
  if (p === null) return;
  p.i++;
  const s = starAt(p.stars[p.i]);
  mark(true, s.x, s.y, s.r, now);
  sfx(p.i >= p.stars.length - 1 ? 'magic' : 'tap');
  if (p.i >= p.stars.length - 1) finish('perfect');
}

/** 때를 맞춰 누르기 (Space · 화면 누르기) */
export function patternPress(now: number): void {
  if (guardActive()) return guardPress(now);
  const p = cur;
  if (p === null || now < p.showAt) return;
  const c = mid();
  if (p.mode === 'hold') {
    if (p.holdAt === 0) {
      p.holdAt = now;
      sfx('swingHeavy');
    }
  } else if (p.mode === 'aim') {
    const a = aimAt(p, now);
    const off = Math.hypot(a.x, a.y);
    mark(off < 0.3, c.x + a.x * unit() * 0.24, c.y + a.y * unit() * 0.24, unit() * 0.08, now);
    finish(off < 0.3 ? 'perfect' : off < 0.5 ? 'great' : 'good');
  }
}

/** 손을 뗐다: 도끼 마무리 */
export function patternRelease(now: number): void {
  const p = cur;
  if (p === null || p.mode !== 'hold' || p.holdAt === 0) return;
  const k = (now - p.holdAt) / HOLD_MS;
  finish(k >= GOLD[0] && k <= GOLD[1] ? 'perfect' : k >= GOLD[0] - 0.12 && k <= GOLD[1] + 0.09 ? 'great' : 'good');
}

/** 방향 표시가 놓이는 자리 */
function spot(d: PatDir): { x: number; y: number; r: number } {
  const c = mid();
  const s = unit();
  const pt = cur?.mode === 'points';
  return { x: c.x + VEC[d][0] * s * (pt ? 0.2 : 0.32), y: c.y + VEC[d][1] * s * (pt ? 0.18 : 0.29), r: s * (pt ? 0.08 : 0.11) };
}
function starAt(q: readonly [number, number]): { x: number; y: number; r: number } {
  const c = mid();
  const s = unit();
  return { x: c.x + q[0] * s * 0.25, y: c.y + q[1] * s * 0.22, r: s * 0.055 };
}
/** 활 마무리: 조준점의 흔들림 (-1~1) */
function aimAt(p: Pattern, now: number): { x: number; y: number } {
  const t = (now - p.showAt) / 1000;
  return { x: Math.cos(t * 2.7 + 0.4), y: Math.sin(t * 5.4) * 0.45 };
}

export function patternDown(x: number, y: number, now: number): void {
  if (guardActive()) return guardDown(x, y, now);
  press = { x, y, used: false };
  const p = cur;
  if (p === null || now < p.showAt) return;
  if (p.mode === 'hold' || p.mode === 'aim') {
    press.used = true;
    return patternPress(now);
  }
  if (p.mode === 'stars') return touchStar(x, y, now);
  // 표시를 바로 눌러도 된다
  const m = spot(p.seq[p.i]);
  if (Math.hypot(x - m.x, y - m.y) <= m.r * 1.35) {
    press.used = true;
    patternInput(p.seq[p.i], now);
  }
}

function touchStar(x: number, y: number, now: number): void {
  const p = cur;
  if (p === null) return;
  const q = p.stars[p.i + 1];
  if (q === undefined) return;
  const s = starAt(q);
  if (Math.hypot(x - s.x, y - s.y) <= Math.max(30, s.r * 1.5)) nextStar(now);
}

export function patternMove(x: number, y: number, now: number): void {
  if (guardActive()) return guardMove(x, y, now);
  const p = cur;
  if (p === null || now < p.showAt || press === null) return;
  if (p.mode === 'stars') return touchStar(x, y, now);
  if (press.used) return;
  const dx = x - press.x;
  const dy = y - press.y;
  if (Math.hypot(dx, dy) < unit() * 0.09) return;
  press.used = true;
  patternInput(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 0) : dy > 0 ? 3 : 1, now);
}

export function patternUp(now: number): void {
  guardUp();
  press = null;
  patternRelease(now);
}

// ---- 그리기 ------------------------------------------------------------------

const TITLE: Record<Mode, string> = {
  dir: '선을 따라 베기',
  hold: '누르고 있다가 금빛에서 떼기',
  points: '급소 찌르기',
  aim: '약점에 겹칠 때 쏘기',
  stars: '별을 차례로 잇기',
};

export function drawPattern(ctx: CanvasRenderingContext2D, w: number, h: number, now: number): void {
  setBox(w, h);
  drawGuard(ctx, w, h, now);
  if (flash !== null) {
    const k = (now - flash.at) / 260;
    if (k >= 1) flash = null;
    else {
      ctx.save();
      ctx.globalAlpha = 1 - k;
      ring(ctx, flash.x, flash.y, flash.r * (1 + k), flash.ok ? '#8fe8ff' : '#ff6a4a', 6);
      ctx.restore();
    }
  }
  const p = cur;
  if (p === null) return;
  const s = unit();
  const c = mid();
  ctx.save();
  // 둘레를 어둡게: 지금은 이것만 보면 된다
  const g = ctx.createRadialGradient(c.x, c.y, s * 0.3, c.x, c.y, Math.max(w, h) * 0.62);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const total = p.mode === 'stars' ? p.stars.length - 1 : p.seq.length;
  const step = total > 1 ? ` ${Math.min(p.i + 1, total)}/${total}` : '';
  // 휴대폰은 방향 패드와 버튼 사이에 쓴다
  const wide = w > h * 1.95 || UI.touch;
  txt(ctx, `${TITLE[p.mode]}${step}`, wide ? w * 0.43 : w / 2, h * (wide ? 0.93 : 0.81), Math.max(15, s * 0.04), T.goldHi, { align: 'center', bold: true, shadow: true, baseline: 'middle' });
  if (now < p.showAt) {
    ctx.restore();
    return;
  }
  const left = Math.max(0, Math.min(1, (p.endAt - now) / (p.endAt - p.showAt)));
  const line = Math.max(4, s * 0.011);
  switch (p.mode) {
    case 'dir': {
      const d = p.seq[p.i];
      const m = spot(d);
      const L = s * 0.34;
      const x0 = c.x - VEC[d][0] * L;
      const y0 = c.y - VEC[d][1] * L;
      const x1 = c.x + VEC[d][0] * L;
      const y1 = c.y + VEC[d][1] * L;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(255,214,110,0.28)';
      ctx.lineWidth = s * 0.05;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      const k = (now % 620) / 620;
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = s * 0.018;
      ctx.beginPath();
      ctx.moveTo(x0 + (x1 - x0) * Math.max(0, k - 0.35), y0 + (y1 - y0) * Math.max(0, k - 0.35));
      ctx.lineTo(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k);
      ctx.stroke();
      ctx.fillStyle = 'rgba(80,54,12,0.72)';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ring(ctx, m.x, m.y, m.r, '#ffd66e', line, left);
      arrow(ctx, m.x, m.y, m.r * 0.62, d, '#ffffff');
      break;
    }
    case 'hold': {
      const k = p.holdAt > 0 ? Math.min(1, (now - p.holdAt) / HOLD_MS) : 0;
      const gold = k >= GOLD[0] && k <= GOLD[1];
      const bw = s * 0.11;
      const bh = s * 0.56;
      const x = c.x + s * 0.3;
      const y = c.y + bh / 2;
      ctx.fillStyle = 'rgba(8,6,4,0.78)';
      ctx.fillRect(x, y - bh, bw, bh);
      ctx.fillStyle = 'rgba(255,210,74,0.5)';
      ctx.fillRect(x, y - bh * GOLD[1], bw, bh * (GOLD[1] - GOLD[0]));
      ctx.fillStyle = gold ? '#ffd24a' : '#e0703a';
      ctx.fillRect(x + bw * 0.2, y - bh * k, bw * 0.6, bh * k);
      ctx.strokeStyle = gold ? '#ffffff' : '#ffd66e';
      ctx.lineWidth = line * 0.7;
      ctx.strokeRect(x, y - bh, bw, bh);
      txt(ctx, p.holdAt === 0 ? '꾹 누르기' : gold ? '지금 떼기!' : '계속…', c.x - s * 0.02, c.y, s * (gold ? 0.085 : 0.06), gold ? '#ffe27a' : '#ffffff', { align: 'center', bold: true, shadow: true, baseline: 'middle' });
      break;
    }
    case 'points': {
      const d = p.seq[p.i];
      const m = spot(d);
      const pulse = 1 + 0.06 * Math.sin(now / 160);
      const q = ctx.createRadialGradient(m.x, m.y, 1, m.x, m.y, m.r * 1.6);
      q.addColorStop(0, 'rgba(255,80,60,0.85)');
      q.addColorStop(1, 'rgba(255,60,40,0)');
      ctx.fillStyle = q;
      ctx.fillRect(m.x - m.r * 2, m.y - m.r * 2, m.r * 4, m.r * 4);
      ring(ctx, m.x, m.y, m.r * pulse, '#ffd66e', line, left);
      arrow(ctx, m.x, m.y, m.r * 0.5, d, '#ffffff');
      for (let k = p.i + 1; k < p.seq.length; k++) {
        const n = spot(p.seq[k]);
        ring(ctx, n.x, n.y, n.r * 0.55, 'rgba(255,214,110,0.35)', line * 0.6);
      }
      break;
    }
    case 'aim': {
      const a = aimAt(p, now);
      const on = Math.hypot(a.x, a.y) < 0.3;
      const R = s * 0.075;
      const q = ctx.createRadialGradient(c.x, c.y, 1, c.x, c.y, R * 1.6);
      q.addColorStop(0, 'rgba(255,80,60,0.9)');
      q.addColorStop(1, 'rgba(255,60,40,0)');
      ctx.fillStyle = q;
      ctx.fillRect(c.x - R * 2, c.y - R * 2, R * 4, R * 4);
      ring(ctx, c.x, c.y, R, on ? '#ffffff' : '#ff8a6a', line);
      const x = c.x + a.x * s * 0.24;
      const y = c.y + a.y * s * 0.24;
      const r = s * 0.09;
      ring(ctx, x, y, r, on ? '#ffe27a' : '#e6d8b8', line * 0.9, left);
      ctx.strokeStyle = on ? '#ffe27a' : '#e6d8b8';
      ctx.lineWidth = line * 0.6;
      ctx.beginPath();
      for (const [dx, dy] of VEC) {
        ctx.moveTo(x + dx * r * 0.45, y + dy * r * 0.45);
        ctx.lineTo(x + dx * r * 1.35, y + dy * r * 1.35);
      }
      ctx.stroke();
      break;
    }
    case 'stars': {
      ctx.lineCap = 'round';
      const at = p.stars.map(starAt);
      ctx.strokeStyle = 'rgba(160,190,255,0.28)';
      ctx.lineWidth = line;
      ctx.beginPath();
      at.forEach((q, i) => (i === 0 ? ctx.moveTo(q.x, q.y) : ctx.lineTo(q.x, q.y)));
      ctx.stroke();
      ctx.strokeStyle = '#d8e6ff';
      ctx.lineWidth = line * 1.5;
      ctx.beginPath();
      at.slice(0, p.i + 1).forEach((q, i) => (i === 0 ? ctx.moveTo(q.x, q.y) : ctx.lineTo(q.x, q.y)));
      ctx.stroke();
      at.forEach((q, i) => {
        const lit = i <= p.i;
        const next = i === p.i + 1;
        const f = ctx.createRadialGradient(q.x, q.y, 1, q.x, q.y, q.r * 1.7);
        f.addColorStop(0, lit ? '#ffffff' : next ? '#ffe9a8' : 'rgba(140,160,220,0.7)');
        f.addColorStop(1, 'rgba(90,120,255,0)');
        ctx.fillStyle = f;
        ctx.fillRect(q.x - q.r * 2, q.y - q.r * 2, q.r * 4, q.r * 4);
        if (next) ring(ctx, q.x, q.y, q.r * (1.17 + 0.06 * Math.sin(now / 180)), '#ffd66e', line * 0.8, left);
      });
      break;
    }
  }
  ctx.restore();
}

/** 훈련장 설명: 지금 무기의 막기와 마무리 */
export function patternHelp(family: ClassId): { guard: string; finish: string } {
  return { guard: `${GUARD_TITLE[family]} (금빛일 때 맞추면 완벽)`, finish: TITLE[MODES[family]] };
}
