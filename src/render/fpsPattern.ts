// 1인칭 패턴 (v4.0): 큰 공격을 막을 때와 무력화된 적을 마무리할 때만 나온다. 방향 1~2번이면 끝난다.
// 끌기(스와이프) · 표시 누르기 · 방향키 모두 된다. 놓쳐도 막기는 피해 절반, 마무리는 보통 피해로 들어간다.
import type { PatternGrade } from '../sim/types';
import { sfx } from './sfx';
import { T, txt } from './theme';

/** 0 왼쪽 · 1 위 · 2 오른쪽 · 3 아래 */
export type PatDir = 0 | 1 | 2 | 3;
const VEC: readonly (readonly [number, number])[] = [
  [-1, 0],
  [0, -1],
  [1, 0],
  [0, 1],
];

interface Pattern {
  kind: 'guard' | 'finish';
  seq: PatDir[];
  i: number;
  /** 표시가 나타나는 때 · 끝나는 때 */
  showAt: number;
  endAt: number;
  shown: boolean;
  done: (g: PatternGrade) => void;
}

let cur: Pattern | null = null;
let press: { x: number; y: number; used: boolean } | null = null;
let flash: { ok: boolean; dir: PatDir; at: number } | null = null;
let box = { w: 1, h: 1 };

export const patternActive = (): boolean => cur !== null;
export const patternKind = (): Pattern['kind'] | null => cur?.kind ?? null;

/** 지금 눌러야 하는 방향 (표시가 나온 뒤에만) */
export function patternDir(now: number): PatDir | null {
  return cur !== null && now >= cur.showAt ? cur.seq[cur.i] : null;
}

export function startPattern(kind: Pattern['kind'], count: number, limitMs: number, now: number, done: (g: PatternGrade) => void): void {
  const seq: PatDir[] = [];
  for (let k = 0; k < count; k++) {
    // 막기는 왼쪽 · 위 · 오른쪽 (아래에서 올려치는 공격은 없다)
    let d = Math.floor(Math.random() * (kind === 'guard' ? 3 : 4)) as PatDir;
    if (k > 0 && d === seq[k - 1]) d = ((d + 2) % (kind === 'guard' ? 3 : 4)) as PatDir;
    seq.push(d);
  }
  const showAt = now + (kind === 'guard' ? 260 + Math.random() * 380 : 180);
  cur = { kind, seq, i: 0, showAt, endAt: showAt + limitMs, shown: false, done };
  press = null;
}

export function cancelPattern(): void {
  cur = null;
  press = null;
}

function finish(g: PatternGrade): void {
  const p = cur;
  cur = null;
  press = null;
  p?.done(g);
}

/** 시간이 다 됐는지 본다 (매 프레임) */
export function tickPattern(now: number): void {
  if (cur === null) return;
  if (!cur.shown && now >= cur.showAt) {
    cur.shown = true;
    sfx('warn');
  }
  if (now >= cur.endAt) finish('good');
}

export function patternInput(dir: PatDir, now: number): void {
  if (cur === null || now < cur.showAt) return;
  const ok = cur.seq[cur.i] === dir;
  flash = { ok, dir, at: now };
  if (!ok) {
    sfx('err');
    finish('good');
    return;
  }
  cur.i++;
  if (cur.i >= cur.seq.length) finish('perfect');
  else {
    sfx('swing');
    // 다음 획: 조금 더 시간을 준다
    cur.endAt = Math.max(cur.endAt, now + 800);
  }
}

const mark = (d: PatDir): { x: number; y: number; r: number } => {
  const s = Math.min(box.w, box.h);
  return { x: box.w / 2 + VEC[d][0] * s * 0.32, y: box.h * 0.46 + VEC[d][1] * s * 0.29, r: s * 0.11 };
};

export function patternDown(x: number, y: number, now: number): void {
  press = { x, y, used: false };
  const d = patternDir(now);
  if (d === null) return;
  // 표시를 바로 눌러도 된다
  const m = mark(d);
  if (Math.hypot(x - m.x, y - m.y) <= m.r * 1.25) {
    press.used = true;
    patternInput(d, now);
  }
}

export function patternMove(x: number, y: number, now: number): void {
  if (press === null || press.used || cur === null) return;
  const dx = x - press.x;
  const dy = y - press.y;
  if (Math.hypot(dx, dy) < Math.min(box.w, box.h) * 0.09) return;
  press.used = true;
  patternInput(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 0) : dy > 0 ? 3 : 1, now);
}

export function patternUp(): void {
  press = null;
}

function arrow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, d: PatDir, color: string): void {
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

export function drawPattern(ctx: CanvasRenderingContext2D, w: number, h: number, now: number): void {
  box = { w, h };
  if (flash !== null) {
    const k = (now - flash.at) / 260;
    if (k >= 1) flash = null;
    else {
      const m = mark(flash.dir);
      ctx.save();
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = flash.ok ? '#8fe8ff' : '#ff6a4a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r * (1 + k), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  if (cur === null) return;
  const guard = cur.kind === 'guard';
  const s = Math.min(w, h);
  ctx.save();
  // 둘레를 어둡게: 지금은 이것만 보면 된다
  const g = ctx.createRadialGradient(w / 2, h * 0.46, s * 0.3, w / 2, h * 0.46, Math.max(w, h) * 0.62);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const title = guard ? '공격이 오는 쪽으로 막기' : `마무리 ${cur.i + 1}/${cur.seq.length}`;
  txt(ctx, title, w / 2, h * (w > h * 1.95 ? 0.7 : 0.8), Math.max(16, s * 0.04), guard ? '#8fe8ff' : T.goldHi, { align: 'center', bold: true, shadow: true, baseline: 'middle' });
  if (now < cur.showAt) {
    ctx.restore();
    return;
  }
  const d = cur.seq[cur.i];
  const left = Math.max(0, (cur.endAt - now) / (cur.endAt - cur.showAt));
  const m = mark(d);
  const cx = w / 2;
  const cy = h * 0.46;
  if (guard) {
    // 들어오는 공격: 그쪽 가장자리에서 가운데로 다가오는 붉은 칼바람
    const far = 1 + left * 1.1;
    const bx = cx + VEC[d][0] * s * 0.42 * far;
    const by = cy + VEC[d][1] * s * 0.4 * far;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(bx, by);
    ctx.rotate(Math.atan2(-VEC[d][1], -VEC[d][0]));
    const q = ctx.createLinearGradient(-s * 0.2, 0, s * 0.12, 0);
    q.addColorStop(0, 'rgba(255,40,20,0)');
    q.addColorStop(1, 'rgba(255,110,60,0.95)');
    ctx.fillStyle = q;
    ctx.beginPath();
    ctx.moveTo(-s * 0.26, 0);
    ctx.quadraticCurveTo(0, -s * 0.24, s * 0.1, -s * 0.21);
    ctx.quadraticCurveTo(s * 0.17, 0, s * 0.1, s * 0.21);
    ctx.quadraticCurveTo(0, s * 0.24, -s * 0.26, 0);
    ctx.fill();
    ctx.restore();
  } else {
    // 벨 선: 몬스터를 가로지르는 금빛 궤적
    const L = s * 0.34;
    const x0 = cx - VEC[d][0] * L;
    const y0 = cy - VEC[d][1] * L;
    const x1 = cx + VEC[d][0] * L;
    const y1 = cy + VEC[d][1] * L;
    ctx.save();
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
    ctx.restore();
  }
  ctx.fillStyle = guard ? 'rgba(20,60,80,0.72)' : 'rgba(80,54,12,0.72)';
  ctx.beginPath();
  ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = guard ? '#8fe8ff' : '#ffd66e';
  ctx.lineWidth = Math.max(4, s * 0.011);
  ctx.beginPath();
  ctx.arc(m.x, m.y, m.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
  ctx.stroke();
  arrow(ctx, m.x, m.y, m.r * 0.62, d, '#ffffff');
  ctx.restore();
}
