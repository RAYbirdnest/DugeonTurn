// 1인칭 패턴 (v4.1): 큰 공격을 막을 때와 무력화된 적을 마무리할 때만 나온다. 무기 계열마다 방식이 다르다.
//  검   막기: 공격이 오는 쪽으로 방패 밀기      마무리: 선을 따라 두 번 베기
//  도끼 막기: 고리가 겹치는 순간 쳐내기        마무리: 누르고 있다가 금빛에서 떼기
//  단검 막기: 비어 있는 쪽으로 빠지기          마무리: 급소 세 곳 찌르기
//  활   막기: 날아오는 것 두 개 떨어뜨리기      마무리: 조준점이 약점에 겹칠 때 쏘기
//  마법 막기: 방벽을 공격 쪽으로 돌리기        마무리: 별을 차례로 잇기
// 누르기 · 끌기 · 키보드(방향키, WASD, Space) 모두 된다. 놓쳐도 막기는 피해 절반, 마무리는 보통 피해로 들어간다.
import type { ClassId } from '../sim/data';
import type { PatternGrade } from '../sim/types';
import { UI } from './layout';
import { sfx } from './sfx';
import { T, txt } from './theme';

/** 0 왼쪽 · 1 위 · 2 오른쪽 · 3 아래 */
export type PatDir = 0 | 1 | 2 | 3;
export type PatKind = 'guard' | 'finish';
/** 보스 기술의 변형: double 두 번 막기 · feint 도중에 한 번 바뀜 */
export type PatMod = 'double' | 'feint';

export interface PatternOpts {
  family: ClassId;
  limitMs: number;
  /** 보스 마무리: 한 번 더 이어진다 */
  big?: boolean;
  mod?: PatMod;
  /** 이어지는 공격의 순서 표시 (예: 2/3) */
  chain?: string;
}

const VEC: readonly (readonly [number, number])[] = [
  [-1, 0],
  [0, -1],
  [1, 0],
  [0, 1],
];

type Mode = 'dir' | 'ring' | 'hold' | 'gap' | 'points' | 'shoot' | 'aim' | 'ward' | 'stars';
const MODES: Record<ClassId, readonly [Mode, Mode]> = {
  warrior: ['dir', 'dir'],
  barbarian: ['ring', 'hold'],
  rogue: ['gap', 'points'],
  ranger: ['shoot', 'aim'],
  mage: ['ward', 'stars'],
};

interface Pattern {
  kind: PatKind;
  mode: Mode;
  o: PatternOpts;
  /** 방향으로 푸는 패턴의 차례 · 지금 몇 번째 */
  seq: PatDir[];
  i: number;
  /** 활 막기: 남은 표적 */
  left: PatDir[];
  /** 마법 마무리: 별 자리 (칸 단위) */
  stars: [number, number][];
  /** 마법 막기: 공격이 오는 각도와 방벽 각도 (라디안) */
  from: number;
  ward: number;
  wardTo: number;
  holdAt: number;
  showAt: number;
  endAt: number;
  feintAt: number;
  shown: boolean;
  done: (g: PatternGrade) => void;
}

let cur: Pattern | null = null;
let press: { x: number; y: number; used: boolean } | null = null;
let flash: { ok: boolean; x: number; y: number; r: number; at: number } | null = null;
let box = { w: 1, h: 1 };

const rnd = (n: number): number => Math.floor(Math.random() * n);
const unit = (): number => Math.min(box.w, box.h);
const mid = (): { x: number; y: number } => ({ x: box.w / 2, y: box.h * 0.46 });

export const patternActive = (): boolean => cur !== null;
export const patternKind = (): PatKind | null => cur?.kind ?? null;

/** 방향으로 푸는 패턴에서 지금 눌러야 하는 방향 (손에 든 방패가 따라 움직인다) */
export function patternDir(now: number): PatDir | null {
  if (cur === null || now < cur.showAt || (cur.mode !== 'dir' && cur.mode !== 'gap' && cur.mode !== 'points')) return null;
  return cur.seq[cur.i];
}

function dirs(count: number, pool: readonly PatDir[]): PatDir[] {
  const out: PatDir[] = [];
  while (out.length < count) {
    const d = pool[rnd(pool.length)];
    if (d !== out[out.length - 1]) out.push(d);
  }
  return out;
}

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

export function startPattern(kind: PatKind, o: PatternOpts, now: number, done: (g: PatternGrade) => void): void {
  const mode = MODES[o.family][kind === 'guard' ? 0 : 1];
  const guard = kind === 'guard';
  const twice = o.mod === 'double' ? 2 : 1;
  const seq: PatDir[] = mode === 'dir' ? (guard ? dirs(twice, [0, 1, 2]) : dirs(o.big ? 3 : 2, [0, 1, 2, 3])) : mode === 'gap' ? dirs(twice, [0, 2, 3]) : mode === 'points' ? dirs(o.big ? 4 : 3, [0, 1, 2, 3]) : [0];
  // 표시가 나오기까지의 뜸: 막기는 언제 올지 모르게 조금씩 다르다
  const showAt = now + (guard ? (o.chain !== undefined ? 120 + Math.random() * 200 : 260 + Math.random() * 380) : 180);
  const extra = mode === 'ward' ? 350 : mode === 'shoot' ? 300 : mode === 'gap' ? 100 : 0;
  const limit = guard ? o.limitMs + extra + (twice - 1) * 500 : mode === 'hold' ? 4200 : mode === 'aim' ? 3200 : mode === 'stars' ? 2600 + (o.big ? 700 : 0) : mode === 'points' ? 2000 + (o.big ? 500 : 0) : 1500 + (o.big ? 700 : 0);
  // 키보드는 네 방향으로만 돌릴 수 있어 비스듬한 공격은 휴대폰에서만 나온다
  const from = UI.touch ? (rnd(8) * Math.PI) / 4 : (rnd(4) * Math.PI) / 2;
  cur = {
    kind,
    mode,
    o,
    seq,
    i: 0,
    left: mode === 'shoot' ? (o.mod === 'double' ? [0, 1, 2] : dirs(2, [0, 1, 2])) : [],
    stars: mode === 'stars' ? starPath(o.big ? 5 : 4) : [],
    from,
    ward: from + Math.PI,
    wardTo: from + Math.PI,
    holdAt: 0,
    showAt,
    endAt: showAt + limit,
    feintAt: guard && o.mod === 'feint' ? showAt + limit * 0.4 : 0,
    shown: false,
    done,
  };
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
  if (g === 'good') sfx('err');
  p?.done(g);
}

function mark(ok: boolean, x: number, y: number, r: number, now: number): void {
  flash = { ok, x, y, r, at: now };
}

/** 도끼 막기의 고리가 겹치는 때 */
const ringAt = (p: Pattern): number => p.showAt + (p.endAt - p.showAt - 160) * ((p.i + 1) / p.seq.length);
const RING_MS = 130;
/** 도끼 마무리: 다 차는 데 걸리는 시간 · 금빛 구간 */
const HOLD_MS = 950;
const GOLD = [0.62, 0.88] as const;

/** 시간이 다 됐는지 본다 (매 프레임) */
export function tickPattern(now: number): void {
  const p = cur;
  if (p === null) return;
  if (!p.shown && now >= p.showAt) {
    p.shown = true;
    sfx('warn');
  }
  if (p.feintAt > 0 && now >= p.feintAt) {
    // 속임수: 공격이 도중에 방향을 바꾼다 (남은 시간은 조금 늘려 준다)
    p.feintAt = 0;
    sfx('swing');
    if (p.mode === 'dir') p.seq[p.i] = dirs(1, ([0, 1, 2] as PatDir[]).filter((d) => d !== p.seq[p.i]))[0];
    else if (p.mode === 'gap') p.seq[p.i] = dirs(1, ([0, 2, 3] as PatDir[]).filter((d) => d !== p.seq[p.i]))[0];
    else if (p.mode === 'shoot') p.left = ([0, 1, 2] as PatDir[]).filter((d) => !p.left.includes(d) || Math.random() < 0.5).slice(0, 2);
    else if (p.mode === 'ward') p.from += Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2;
    p.endAt += 350;
  }
  if (p.mode === 'ward') {
    const d = Math.atan2(Math.sin(p.wardTo - p.ward), Math.cos(p.wardTo - p.ward));
    p.ward += d * 0.35;
    if (now >= p.endAt) {
      const off = Math.abs(Math.atan2(Math.sin(p.ward - p.from), Math.cos(p.ward - p.from)));
      finish(off < 0.5 ? 'perfect' : 'good');
    }
    return;
  }
  if (p.mode === 'ring' && now > ringAt(p) + RING_MS + 30) return finish('good');
  if (p.mode === 'hold' && p.holdAt > 0 && now - p.holdAt > HOLD_MS) return finish('good');
  if (now >= p.endAt) finish('good');
}

/** 방향 입력 (방향키 · 끌기) */
export function patternInput(dir: PatDir, now: number): void {
  const p = cur;
  if (p === null || now < p.showAt) return;
  const at = spot(dir);
  if (p.mode === 'dir' || p.mode === 'gap' || p.mode === 'points') {
    const ok = p.seq[p.i] === dir;
    mark(ok, at.x, at.y, at.r, now);
    if (!ok) return finish('good');
    p.i++;
    if (p.i >= p.seq.length) return finish('perfect');
    sfx('swing');
    p.endAt = Math.max(p.endAt, now + (p.mode === 'points' ? 650 : 800));
  } else if (p.mode === 'shoot') {
    if (!p.left.includes(dir)) return;
    p.left = p.left.filter((d) => d !== dir);
    mark(true, at.x, at.y, at.r, now);
    sfx('shot');
    if (p.left.length === 0) finish('perfect');
  } else if (p.mode === 'ward') {
    // 방향키는 그 방향으로 방벽을 돌린다
    p.wardTo = Math.atan2(VEC[dir][1], VEC[dir][0]);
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
  const p = cur;
  if (p === null || now < p.showAt) return;
  const c = mid();
  if (p.mode === 'ring') {
    const ok = Math.abs(now - ringAt(p)) <= RING_MS;
    mark(ok, c.x, c.y, unit() * 0.14, now);
    if (!ok) return finish('good');
    p.i++;
    if (p.i >= p.seq.length) return finish('perfect');
    sfx('block');
  } else if (p.mode === 'hold') {
    if (p.holdAt === 0) {
      p.holdAt = now;
      sfx('swing');
    }
  } else if (p.mode === 'aim') {
    const a = aimAt(p, now);
    const ok = Math.hypot(a.x, a.y) < 0.3;
    mark(ok, c.x + a.x * unit() * 0.24, c.y + a.y * unit() * 0.24, unit() * 0.08, now);
    finish(ok ? 'perfect' : 'good');
  }
}

/** 손을 뗐다: 도끼 마무리 */
export function patternRelease(now: number): void {
  const p = cur;
  if (p === null || p.mode !== 'hold' || p.holdAt === 0) return;
  const k = (now - p.holdAt) / HOLD_MS;
  finish(k >= GOLD[0] && k <= GOLD[1] ? 'perfect' : 'good');
}

/** 방향 표시가 놓이는 자리 */
function spot(d: PatDir): { x: number; y: number; r: number } {
  const c = mid();
  const s = unit();
  const k = cur?.mode === 'points' ? 0.62 : 1;
  return { x: c.x + VEC[d][0] * s * 0.32 * k, y: c.y + VEC[d][1] * s * 0.29 * k, r: s * (cur?.mode === 'points' ? 0.08 : 0.11) };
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
/** 활 막기: 표적이 다가온 정도에 따른 자리 */
function shotAt(p: Pattern, d: PatDir, now: number): { x: number; y: number; r: number } {
  const c = mid();
  const s = unit();
  const k = Math.max(0, Math.min(1, (now - p.showAt) / (p.endAt - p.showAt)));
  const far = 1.25 - 0.75 * k;
  return { x: c.x + VEC[d][0] * s * 0.42 * far, y: c.y + VEC[d][1] * s * 0.32 * far - (d === 1 ? 0 : s * 0.1 * (1 - k)), r: s * (0.045 + 0.075 * k) };
}

export function patternDown(x: number, y: number, now: number): void {
  press = { x, y, used: false };
  const p = cur;
  if (p === null || now < p.showAt) return;
  if (p.mode === 'ring' || p.mode === 'hold' || p.mode === 'aim') {
    press.used = true;
    return patternPress(now);
  }
  if (p.mode === 'ward') return aimWard(x, y);
  if (p.mode === 'stars') return touchStar(x, y, now);
  if (p.mode === 'shoot') {
    for (const d of p.left) {
      const q = shotAt(p, d, now);
      if (Math.hypot(x - q.x, y - q.y) <= Math.max(34, q.r * 1.6)) {
        press.used = true;
        return patternInput(d, now);
      }
    }
    return;
  }
  // 표시를 바로 눌러도 된다
  for (const d of p.mode === 'gap' ? ([0, 2, 3] as PatDir[]) : [p.seq[p.i]]) {
    const m = spot(d);
    if (Math.hypot(x - m.x, y - m.y) <= m.r * 1.35) {
      press.used = true;
      return patternInput(d, now);
    }
  }
}

function aimWard(x: number, y: number): void {
  if (cur === null) return;
  const c = mid();
  if (Math.hypot(x - c.x, y - c.y) > unit() * 0.05) cur.wardTo = Math.atan2(y - c.y, x - c.x);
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
  const p = cur;
  if (p === null || now < p.showAt) return;
  if (p.mode === 'ward') {
    if (press !== null) aimWard(x, y);
    return;
  }
  if (p.mode === 'stars') {
    if (press !== null) touchStar(x, y, now);
    return;
  }
  if (press === null || press.used) return;
  const dx = x - press.x;
  const dy = y - press.y;
  if (Math.hypot(dx, dy) < unit() * 0.09) return;
  press.used = true;
  patternInput(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 0) : dy > 0 ? 3 : 1, now);
}

export function patternUp(now: number): void {
  press = null;
  patternRelease(now);
}

// ---- 그리기 ------------------------------------------------------------------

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

function ring(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, width: number, k = 1): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(1, r), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
  ctx.stroke();
}

/** 붉은 칼바람: (x, y)에서 a 방향으로 */
function gust(ctx: CanvasRenderingContext2D, x: number, y: number, a: number, s: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, y);
  ctx.rotate(a);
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
}

const TITLE: Record<Mode, readonly [string, string]> = {
  dir: ['공격이 오는 쪽으로 막기', '선을 따라 베기'],
  ring: ['고리가 겹칠 때 눌러 쳐내기', ''],
  hold: ['', '누르고 있다가 금빛에서 떼기'],
  gap: ['비어 있는 쪽으로 빠지기', ''],
  points: ['', '급소 찌르기'],
  shoot: ['날아오는 것을 눌러 떨어뜨리기', ''],
  aim: ['', '약점에 겹칠 때 쏘기'],
  ward: ['방벽을 공격 쪽으로 돌리기', ''],
  stars: ['', '별을 차례로 잇기'],
};

export function drawPattern(ctx: CanvasRenderingContext2D, w: number, h: number, now: number): void {
  box = { w, h };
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
  const guard = p.kind === 'guard';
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
  const title = `${TITLE[p.mode][guard ? 0 : 1]}${step}`;
  // 휴대폰은 방향 패드와 버튼 사이에 쓴다
  const wide = w > h * 1.95 || UI.touch;
  const tx = wide ? w * 0.43 : w / 2;
  const ty = h * (wide ? 0.93 : p.mode === 'gap' ? 0.18 : 0.81);
  const size = Math.max(15, s * 0.04);
  txt(ctx, title, tx, ty, size, guard ? '#8fe8ff' : T.goldHi, { align: 'center', bold: true, shadow: true, baseline: 'middle' });
  if (p.o.chain !== undefined) txt(ctx, `연속 공격 ${p.o.chain}`, tx, ty - size * 1.35, size, '#ffb090', { align: 'center', bold: true, shadow: true, baseline: 'middle' });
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
      if (guard) {
        const far = 1 + left * 1.1;
        gust(ctx, c.x + VEC[d][0] * s * 0.42 * far, c.y + VEC[d][1] * s * 0.4 * far, Math.atan2(-VEC[d][1], -VEC[d][0]), s);
      } else {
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
      }
      ctx.fillStyle = guard ? 'rgba(20,60,80,0.72)' : 'rgba(80,54,12,0.72)';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ring(ctx, m.x, m.y, m.r, guard ? '#8fe8ff' : '#ffd66e', line, left);
      arrow(ctx, m.x, m.y, m.r * 0.62, d, '#ffffff');
      break;
    }
    case 'ring': {
      // 날아오는 공격의 붉은 고리가 줄어들어 푸른 고리와 겹치는 순간
      const R = s * 0.13;
      const k = (ringAt(p) - now) / 700;
      const near = Math.abs(now - ringAt(p)) <= RING_MS;
      ctx.fillStyle = near ? 'rgba(143,232,255,0.35)' : 'rgba(20,60,80,0.45)';
      ctx.beginPath();
      ctx.arc(c.x, c.y, R, 0, Math.PI * 2);
      ctx.fill();
      ring(ctx, c.x, c.y, R, near ? '#ffffff' : '#8fe8ff', line * 1.4);
      ring(ctx, c.x, c.y, R * (1 + Math.max(-0.3, k) * 2.6), '#ff7a4a', line * 1.6);
      txt(ctx, '쳐내기', c.x, c.y, s * 0.045, '#ffffff', { align: 'center', bold: true, shadow: true, baseline: 'middle' });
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
    case 'gap': {
      // 세 곳 가운데 두 곳에 공격이 온다: 비어 있는 곳이 답
      const safe = p.seq[p.i];
      for (const d of [0, 2, 3] as PatDir[]) {
        const m = spot(d);
        if (d !== safe) {
          const far = 1 + left * 0.7;
          gust(ctx, c.x + VEC[d][0] * s * 0.44 * far, c.y + VEC[d][1] * s * 0.36 * far, Math.atan2(-VEC[d][1], -VEC[d][0]), s * 0.85);
          ring(ctx, m.x, m.y, m.r * 0.8, 'rgba(255,90,60,0.8)', line);
        } else {
          ctx.globalAlpha = 0.55;
          arrow(ctx, m.x, m.y, m.r * 0.6, d, '#d8f6ff');
          ctx.globalAlpha = 1;
        }
      }
      ring(ctx, c.x, c.y, s * 0.05, '#8fe8ff', line, left);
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
    case 'shoot': {
      for (const d of p.left) {
        const q = shotAt(p, d, now);
        const f = ctx.createRadialGradient(q.x, q.y, 1, q.x, q.y, q.r * 1.5);
        f.addColorStop(0, '#fff0c0');
        f.addColorStop(0.4, '#ff8a3a');
        f.addColorStop(1, 'rgba(255,50,20,0)');
        ctx.fillStyle = f;
        ctx.fillRect(q.x - q.r * 2, q.y - q.r * 2, q.r * 4, q.r * 4);
        ring(ctx, q.x, q.y, q.r * 1.25, '#8fe8ff', line * 0.8, left);
        arrow(ctx, q.x, q.y, q.r * 0.55, d, 'rgba(255,255,255,0.85)');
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
    case 'ward': {
      const R = s * 0.27;
      const far = R * (1 + left * 0.75);
      gust(ctx, c.x + Math.cos(p.from) * far, c.y + Math.sin(p.from) * far, p.from + Math.PI, s * 0.7);
      ring(ctx, c.x, c.y, R, 'rgba(143,200,255,0.25)', line);
      const off = Math.abs(Math.atan2(Math.sin(p.ward - p.from), Math.cos(p.ward - p.from)));
      const ok = off < 0.5;
      ctx.lineCap = 'round';
      ctx.strokeStyle = ok ? '#bff4ff' : '#6aa8ff';
      ctx.lineWidth = s * 0.035;
      ctx.beginPath();
      ctx.arc(c.x, c.y, R, p.ward - 0.55, p.ward + 0.55);
      ctx.stroke();
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = s * 0.09;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ring(ctx, c.x, c.y, s * 0.045, ok ? '#bff4ff' : '#6aa8ff', line, left);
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
  const [g, f] = MODES[family];
  return { guard: TITLE[g][0], finish: TITLE[f][1] };
}
