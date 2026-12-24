// 1인칭 막기 패턴 (v5.2): 무기 계열마다 막는 방법이, 적의 공격마다 들어오는 모양이 다르다.
//  검   오는 쪽으로 방패 밀기 · 도끼 겹칠 때 쳐내기 · 단검 빈 쪽으로 빠지기 · 활 날아오는 것 떨어뜨리기 · 마법 방벽 돌리기
//  내려찍기 크고 느린 한 번 · 휩쓸기 옆에서 넓게 · 연속 공격 세 번 · 날아오는 공격 빠른 한 번
// 모든 공격에는 닿는 때(at)가 있다. 고리가 금빛일 때 맞추면 완벽, 미리 하면 막음, 틀리거나 늦으면 놓침.
import type { ClassId } from '../sim/data';
import type { PatternGrade } from '../sim/types';
import type { FoeArm } from './impact';
import { UI } from './layout';
import { angOff, arrow, box, clamp01, crescent, dirs, mid, type PatDir, ring, rnd, unit, VEC } from './patternDraw';
import { sfx } from './sfx';
import { txt } from './theme';

export type GuardForm = 'heavy' | 'sweep' | 'flurry' | 'shot';
/** 보스 기술의 변형: double 두 번 막기 · feint 도중에 한 번 바뀜 */
export type PatMod = 'double' | 'feint';
/** 0 놓침 · 1 막음 · 2 완벽 */
export type GuardRes = 0 | 1 | 2;

export interface GuardOpts {
  family: ClassId;
  form: GuardForm;
  arm: FoeArm;
  /** 첫 공격이 보이고 나서 닿기까지 */
  limitMs: number;
  mod?: PatMod;
  /** 이어지는 공격의 순서 표시 (예: 2/3) */
  chain?: string;
  /** 때리는 몬스터 (화면에서 함께 움직인다) */
  foe: number;
  /** 공격 이름 */
  label: string;
  /** 공격 하나가 닿을 때마다 (화면 · 소리) */
  beat?: (res: GuardRes, dir: PatDir | null, at: { x: number; y: number }) => void;
}

type Mode = 'dir' | 'ring' | 'gap' | 'shoot' | 'ward';
const MODES: Record<ClassId, Mode> = { warrior: 'dir', barbarian: 'ring', rogue: 'gap', ranger: 'shoot', mage: 'ward' };
export const GUARD_TITLE: Record<ClassId, string> = {
  warrior: '공격이 오는 쪽으로 막기',
  barbarian: '고리가 겹칠 때 눌러 쳐내기',
  rogue: '비어 있는 쪽으로 빠지기',
  ranger: '날아오는 것을 눌러 떨어뜨리기',
  mage: '방벽을 공격 쪽으로 돌리기',
};

interface Beat {
  /** 공격이 오는 쪽 (단검은 비어 있는 쪽) */
  d: PatDir;
  /** 마법: 공격이 오는 각도 · 휩쓸기는 돌면서 온다 */
  ang: number;
  spin: number;
  at: number;
  lead: number;
  /** -1 아직 */
  res: -1 | GuardRes;
  why: string;
  landed: boolean;
}
interface Guard {
  o: GuardOpts;
  mode: Mode;
  beats: Beat[];
  showAt: number;
  feintAt: number;
  shown: boolean;
  pinged: number;
  ward: number;
  wardTo: number;
  held: PatDir | null;
  heldAt: number;
  done: (g: PatternGrade) => void;
}

let cur: Guard | null = null;
let press: { x: number; y: number; used: boolean } | null = null;
let marks: { x: number; y: number; r: number; res: GuardRes; text: string; at: number }[] = [];
let after: { foe: number; at: number; res: GuardRes; side: number } | null = null;

/** 완벽: 닿기 직전부터 닿은 바로 뒤까지 (ms). 도끼는 때만 맞추므로 더 좁다 */
const EARLY = 250;
const LATE = 110;
const RING = 100;
const RING_OK = 210;

export const guardActive = (): boolean => cur !== null;

/** 지금 막고 있는 방향 (손에 든 방패가 따라간다) */
export function guardHeld(now: number): PatDir | null {
  return cur !== null && cur.held !== null && now - cur.heldAt < 420 ? cur.held : null;
}

/** 때리는 몬스터의 몸짓: wind 뒤로 젖힘 0~1 · strike 앞으로 덮침 0~1 · side 휘두르는 쪽 */
export function guardPose(now: number): { foe: number; form: GuardForm; wind: number; strike: number; side: number; res: GuardRes | -1 } | null {
  if (cur !== null && now >= cur.showAt - 120) {
    const b = cur.beats.find((x) => !x.landed);
    if (b !== undefined) {
      const k = clamp01(1 - (b.at - now) / b.lead);
      const strike = k < 0.74 ? 0 : ((k - 0.74) / 0.26) ** 2;
      return { foe: cur.o.foe, form: cur.o.form, wind: Math.sin(Math.min(1, k / 0.6) * (Math.PI / 2)) * (1 - strike), strike, side: sideOf(cur, b), res: -1 };
    }
  }
  if (after !== null) {
    const k = (now - after.at) / 320;
    if (k < 1) return { foe: after.foe, form: 'heavy', wind: 0, strike: (1 - k) ** 2, side: after.side, res: after.res };
    after = null;
  }
  return null;
}
const sideOf = (g: Guard, b: Beat): number => (g.mode === 'ward' ? Math.sign(Math.round(Math.cos(b.ang) * 10)) : b.d === 0 ? -1 : b.d === 2 ? 1 : 0) * (g.mode === 'gap' ? -1 : 1);

export function startGuard(o: GuardOpts, now: number, done: (g: PatternGrade) => void): void {
  const mode = MODES[o.family];
  const showAt = now + (o.chain !== undefined ? 90 : 160 + Math.random() * 240);
  const form = o.form;
  const n = mode === 'shoot' ? (form === 'flurry' || form === 'sweep' ? 3 : 2) : (form === 'flurry' ? 3 : 1) + (o.mod === 'double' && form !== 'flurry' ? 1 : 0);
  const lead0 = o.limitMs * (form === 'heavy' ? 1.12 : form === 'shot' ? 0.86 : form === 'flurry' ? 0.92 : 1) + (mode === 'ward' ? 260 : mode === 'shoot' ? 200 : 0);
  const gap = mode === 'shoot' ? 300 : mode === 'ward' ? 700 : mode === 'ring' ? 520 : 600;
  // 공격 모양에 따라 들어오는 쪽이 다르다
  const pool: readonly PatDir[] = mode === 'gap' ? (form === 'heavy' ? [0, 2] : form === 'sweep' ? [3] : [0, 2, 3]) : form === 'sweep' ? [0, 2] : form === 'heavy' && mode === 'dir' ? [1, 1, 0, 2] : [0, 1, 2];
  let seq = dirs(n, pool);
  if (mode === 'shoot') seq = form === 'sweep' ? (Math.random() < 0.5 ? [0, 1, 2] : [2, 1, 0]) : n === 2 ? dirs(2, [0, 1, 2]) : ([0, 1, 2] as PatDir[]).sort(() => Math.random() - 0.5);
  // 키보드는 네 방향으로만 돌릴 수 있어 비스듬한 공격은 휴대폰에서만 나온다
  let ang = form === 'sweep' ? rnd(2) * Math.PI : UI.touch ? (rnd(8) * Math.PI) / 4 : (rnd(4) * Math.PI) / 2;
  const beats: Beat[] = seq.map((d, i) => {
    if (i > 0) ang += (Math.random() < 0.5 ? 1 : -1) * (Math.PI / 2);
    const lead = i === 0 ? lead0 : mode === 'shoot' ? lead0 : gap + 120;
    return { d, ang, spin: form === 'sweep' ? (Math.random() < 0.5 ? 1 : -1) * (Math.PI / 2) : 0, at: showAt + lead0 + i * gap, lead, res: -1, why: '', landed: false };
  });
  cur = { o, mode, beats, showAt, feintAt: o.mod === 'feint' ? showAt + lead0 * 0.42 : 0, shown: false, pinged: -1, ward: beats[0].ang + Math.PI, wardTo: beats[0].ang + Math.PI, held: null, heldAt: 0, done };
  press = null;
  after = null;
}

export function cancelGuard(): void {
  cur = null;
  press = null;
}

/** 지금 막아야 하는 공격 */
const next = (g: Guard): Beat | undefined => g.beats.find((b) => b.res === -1);
const angNow = (b: Beat, now: number): number => b.ang + b.spin * (1 - clamp01(1 - (b.at - now) / b.lead) ** 0.8);

/** 공격과 부딪히는 자리 */
function contact(g: Guard, b: Beat): { x: number; y: number; r: number } {
  const c = mid();
  const s = unit();
  if (g.mode === 'ring') return { x: c.x + (g.o.form === 'sweep' || g.o.form === 'flurry' ? VEC[b.d][0] * s * 0.16 : 0), y: c.y, r: s * 0.12 };
  if (g.mode === 'ward') return { x: c.x + Math.cos(b.ang) * s * 0.26, y: c.y + Math.sin(b.ang) * s * 0.26, r: s * 0.1 };
  return spot(b.d);
}
function spot(d: PatDir): { x: number; y: number; r: number } {
  const c = mid();
  const s = unit();
  return { x: c.x + VEC[d][0] * s * 0.32, y: c.y + VEC[d][1] * s * 0.27, r: s * 0.1 };
}

function judge(g: Guard, b: Beat, res: GuardRes, why: string, now: number): void {
  if (b.res !== -1) return;
  b.res = res;
  b.why = why;
  // 완벽하게 맞추면 그 자리에서 부딪힌다. 미리 막았으면 공격이 닿을 때까지 버틴다
  if (res === 2) land(g, b, now);
}

function land(g: Guard, b: Beat, now: number): void {
  if (b.landed) return;
  b.landed = true;
  const res = b.res === -1 ? 0 : b.res;
  const p = contact(g, b);
  const lastOne = g.beats.every((x) => x.landed);
  marks.push({ ...p, res, text: res === 2 ? (lastOne ? '' : '완벽!') : b.why, at: now });
  after = { foe: g.o.foe, at: now, res, side: sideOf(g, b) };
  g.o.beat?.(res, g.mode === 'ring' || g.mode === 'ward' ? null : b.d, { x: p.x / box.w, y: p.y / box.h });
  if (!lastOne) return;
  const sum = g.beats.reduce((a, x) => a + Math.max(0, x.res), 0) / g.beats.length;
  cur = null;
  press = null;
  g.done(sum >= 1.5 && g.beats.every((x) => x.res > 0) ? 'perfect' : sum >= 0.6 ? 'great' : 'good');
}

export function tickGuard(now: number): void {
  const g = cur;
  if (g === null) return;
  if (!g.shown && now >= g.showAt) {
    g.shown = true;
    sfx('warn');
  }
  if (g.feintAt > 0 && now >= g.feintAt) {
    // 속임수: 공격이 도중에 방향을 바꾼다 (남은 시간은 조금 늘려 준다)
    g.feintAt = 0;
    const b = next(g);
    if (b !== undefined) {
      sfx('swing');
      const pool: PatDir[] = g.mode === 'gap' ? [0, 2, 3] : [0, 1, 2];
      b.d = dirs(1, pool.filter((d) => d !== b.d))[0];
      b.ang += Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2;
      for (const x of g.beats) if (x.res === -1) x.at += 340;
      b.lead += 340;
    }
  }
  if (g.mode === 'ward') g.ward += Math.atan2(Math.sin(g.wardTo - g.ward), Math.cos(g.wardTo - g.ward)) * 0.35;
  for (const b of [...g.beats]) {
    if (cur !== g) return;
    if (b.landed) continue;
    if (b.res !== -1) {
      if (now >= b.at) land(g, b, now);
      continue;
    }
    if (g.mode === 'ward') {
      if (now >= b.at) {
        const off = angOff(g.ward, b.ang);
        judge(g, b, off < 0.42 ? 2 : off < 0.95 ? 1 : 0, off < 0.95 ? '빗겨 막았다' : '방벽이 빗나갔다', now);
        if (!b.landed) land(g, b, now);
      }
      continue;
    }
    // 완벽하게 막을 수 있는 때가 열리는 소리
    const i = g.beats.indexOf(b);
    if (g.mode !== 'shoot' && g.pinged < i && now >= b.at - (g.mode === 'ring' ? RING : EARLY)) {
      g.pinged = i;
      sfx('ready');
    }
    if (now > b.at + (g.mode === 'ring' ? RING_OK : g.mode === 'shoot' ? 40 : LATE)) {
      judge(g, b, 0, '늦었다', now);
      land(g, b, now);
    }
  }
}

/** 방향 입력 (방향키 · 끌기 · 표시 누르기) */
export function guardInput(dir: PatDir, now: number): void {
  const g = cur;
  if (g === null || now < g.showAt) return;
  if (g.mode === 'ring') return guardPress(now);
  if (g.mode === 'ward') {
    g.wardTo = Math.atan2(VEC[dir][1], VEC[dir][0]);
    return;
  }
  if (g.mode === 'shoot') {
    const b = g.beats.find((x) => x.res === -1 && x.d === dir && now >= x.at - x.lead);
    if (b === undefined) return;
    sfx('shot');
    judge(g, b, 2, '', now);
    return;
  }
  const b = next(g);
  // 앞 공격에서 거듭 누른 것은 넘긴다
  if (b === undefined || (b !== g.beats[0] && now < b.at - 470)) return;
  g.held = dir;
  g.heldAt = now;
  if (b.d !== dir) judge(g, b, 0, g.mode === 'gap' ? '공격 속으로 들어갔다' : '방향이 달랐다', now);
  else if (now >= b.at - EARLY) judge(g, b, 2, '', now);
  else judge(g, b, 1, '조금 빨랐다', now);
  if (b.res !== 2) sfx(b.res === 0 ? 'err' : 'swingLight');
}

/** 때를 맞춰 누르기 (Space · 화면 누르기) */
export function guardPress(now: number): void {
  const g = cur;
  if (g === null || g.mode !== 'ring' || now < g.showAt) return;
  const b = next(g);
  if (b === undefined || (b !== g.beats[0] && now < b.at - 380)) return;
  const off = Math.abs(now - b.at);
  g.held = b.d;
  g.heldAt = now;
  judge(g, b, off <= RING ? 2 : off <= RING_OK ? 1 : 0, now < b.at ? '조금 빨랐다' : '조금 늦었다', now);
  if (b.res !== 2) sfx(b.res === 0 ? 'err' : 'swingHeavy');
}

/** 활 막기: 표적이 다가온 정도에 따른 자리 */
function shotAt(b: Beat, now: number): { x: number; y: number; r: number } {
  const c = mid();
  const s = unit();
  const k = clamp01(1 - (b.at - now) / b.lead) ** 1.35;
  const far = 1.3 - 0.85 * k;
  return { x: c.x + VEC[b.d][0] * s * 0.42 * far, y: c.y + VEC[b.d][1] * s * 0.34 * far - (b.d === 1 ? 0 : s * 0.12 * (1 - k)), r: s * (0.04 + 0.085 * k) };
}

function aimWard(x: number, y: number): void {
  const c = mid();
  if (cur !== null && Math.hypot(x - c.x, y - c.y) > unit() * 0.05) cur.wardTo = Math.atan2(y - c.y, x - c.x);
}

export function guardDown(x: number, y: number, now: number): void {
  press = { x, y, used: false };
  const g = cur;
  if (g === null || now < g.showAt) return;
  if (g.mode === 'ring') {
    press.used = true;
    return guardPress(now);
  }
  if (g.mode === 'ward') return aimWard(x, y);
  if (g.mode === 'shoot') {
    for (const b of g.beats) {
      if (b.res !== -1 || now < b.at - b.lead) continue;
      const q = shotAt(b, now);
      if (Math.hypot(x - q.x, y - q.y) <= Math.max(36, q.r * 1.7)) {
        press.used = true;
        return guardInput(b.d, now);
      }
    }
    return;
  }
  const b = next(g);
  if (b === undefined) return;
  // 표시를 바로 눌러도 된다
  for (const d of g.mode === 'gap' ? ([0, 2, 3] as PatDir[]) : [b.d]) {
    const m = spot(d);
    if (Math.hypot(x - m.x, y - m.y) <= m.r * 1.4) {
      press.used = true;
      return guardInput(d, now);
    }
  }
}
export function guardMove(x: number, y: number, now: number): void {
  const g = cur;
  if (g === null || press === null || now < g.showAt) return;
  if (g.mode === 'ward') return aimWard(x, y);
  if (press.used || g.mode === 'ring') return;
  const dx = x - press.x;
  const dy = y - press.y;
  if (Math.hypot(dx, dy) < unit() * 0.09) return;
  press.used = true;
  guardInput(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 0) : dy > 0 ? 3 : 1, now);
}
export function guardUp(): void {
  press = null;
}

// ---- 그리기 ------------------------------------------------------------------

/** 들어오는 공격: 뜸을 들이다가 끝에서 빠르게 덮친다 */
function strike(ctx: CanvasRenderingContext2D, arm: FoeArm, form: GuardForm, tx: number, ty: number, ang: number, k: number, s: number): void {
  const go = k < 0.66 ? 0.12 * (k / 0.66) : 0.12 + 0.88 * ((k - 0.66) / 0.34) ** 1.6;
  const far = s * (form === 'sweep' ? 0.5 : 0.42) * (1 - go);
  const x = tx + Math.cos(ang) * far;
  const y = ty + Math.sin(ang) * far;
  const size = s * (form === 'heavy' ? 1.25 : form === 'sweep' ? 1.45 : form === 'flurry' ? 0.8 : 1) * (0.72 + 0.28 * go);
  const hot = clamp01((k - 0.5) * 2);
  // 지나갈 길
  ctx.save();
  ctx.globalAlpha = 0.16 + 0.14 * hot;
  ctx.strokeStyle = '#ff5a3a';
  ctx.lineWidth = s * 0.012;
  ctx.setLineDash([s * 0.03, s * 0.025]);
  ctx.beginPath();
  ctx.moveTo(tx + Math.cos(ang) * s * 0.44, ty + Math.sin(ang) * s * 0.44);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang + Math.PI);
  ctx.globalAlpha = 0.5 + 0.5 * hot;
  if (arm === 'arrow') {
    const L = size * (0.12 + 0.16 * go);
    ctx.strokeStyle = '#9a7040';
    ctx.lineWidth = Math.max(3, size * 0.014);
    ctx.beginPath();
    ctx.moveTo(-L, 0);
    ctx.lineTo(0, 0);
    ctx.stroke();
    ctx.fillStyle = '#eef2f4';
    ctx.beginPath();
    ctx.moveTo(L * 0.34, 0);
    ctx.lineTo(-L * 0.02, -L * 0.16);
    ctx.lineTo(-L * 0.02, L * 0.16);
    ctx.fill();
  } else if (arm === 'magic') {
    const r = size * (0.06 + 0.07 * go);
    ctx.globalCompositeOperation = 'lighter';
    const q = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 1.7);
    q.addColorStop(0, '#fff0ff');
    q.addColorStop(0.35, '#c06aff');
    q.addColorStop(1, 'rgba(120,20,200,0)');
    ctx.fillStyle = q;
    ctx.fillRect(-r * 1.8, -r * 1.8, r * 3.6, r * 3.6);
    ctx.fillStyle = 'rgba(190,110,255,0.5)';
    ctx.beginPath();
    ctx.moveTo(-r * 4.2, 0);
    ctx.quadraticCurveTo(-r, -r * 0.9, 0, -r * 0.55);
    ctx.lineTo(0, r * 0.55);
    ctx.quadraticCurveTo(-r, r * 0.9, -r * 4.2, 0);
    ctx.fill();
  } else if (arm === 'chain') {
    ctx.strokeStyle = '#a8b0b8';
    ctx.lineWidth = Math.max(2, size * 0.01);
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.ellipse(-size * 0.045 * (i + 1), Math.sin(i * 0.9 + k * 9) * size * 0.012, size * 0.026, size * (i % 2 ? 0.006 : 0.015), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.lineWidth = size * 0.022;
    ctx.strokeStyle = '#e0e6ea';
    ctx.beginPath();
    ctx.arc(size * 0.02, 0, size * 0.045, -2.4, 1.5);
    ctx.stroke();
  } else {
    // 칼날 · 발톱: 나아가는 쪽이 하얗게 달아오른다
    ctx.rotate(Math.PI / 2);
    ctx.globalCompositeOperation = 'lighter';
    const n = arm === 'claw' ? 3 : 1;
    const L = size * (arm === 'claw' ? 0.32 : 0.46);
    for (let i = 0; i < n; i++) {
      ctx.save();
      ctx.translate(n > 1 ? (i - 1) * size * 0.045 : 0, n > 1 ? Math.abs(i - 1) * size * 0.028 : 0);
      ctx.fillStyle = 'rgba(200,24,10,0.55)';
      crescent(ctx, L * 1.08, size * (n > 1 ? 0.03 : 0.072), size * 0.11);
      ctx.fillStyle = `rgba(255,${120 + 90 * hot},${60 + 120 * hot},0.95)`;
      crescent(ctx, L, size * (n > 1 ? 0.013 : 0.026), size * 0.13);
      ctx.fillStyle = `rgba(255,255,255,${0.25 + 0.6 * hot})`;
      crescent(ctx, L * 0.86, size * (n > 1 ? 0.005 : 0.009), size * 0.145);
      ctx.restore();
    }
  }
  ctx.restore();
}

/** 줄어드는 고리: 안쪽 고리에 닿을 때가 공격이 닿는 때. 금빛이면 완벽 */
function cue(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, b: Beat, now: number, early: number, line: number): boolean {
  const gold = now >= b.at - early;
  const k = Math.max(-0.12, (b.at - now) / 700);
  ctx.fillStyle = gold ? 'rgba(150,104,14,0.72)' : 'rgba(18,54,74,0.72)';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ring(ctx, x, y, r, gold ? '#ffe27a' : '#8fe8ff', line * (gold ? 1.7 : 1));
  if (k < 1.3) ring(ctx, x, y, r * (1 + Math.max(0, k) * 1.9), gold ? '#fff3b0' : '#ff8a5a', line * 1.1);
  return gold;
}

export function drawGuard(ctx: CanvasRenderingContext2D, w: number, h: number, now: number): void {
  drawMarks(ctx, now);
  const g = cur;
  if (g === null) return;
  const s = unit();
  const c = mid();
  ctx.save();
  // 둘레를 어둡게: 지금은 이것만 보면 된다
  const v = ctx.createRadialGradient(c.x, c.y, s * 0.34, c.x, c.y, Math.max(w, h) * 0.62);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.58)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
  // 휴대폰은 방향 패드와 버튼 사이에 쓴다
  const wide = w > h * 1.95 || UI.touch;
  const tx = wide ? w * 0.43 : w / 2;
  const ty = h * (wide ? 0.93 : g.mode === 'gap' ? 0.15 : 0.83);
  const size = Math.max(15, s * 0.04);
  const n = g.beats.length;
  const step = n > 1 && g.mode !== 'shoot' ? ` ${Math.min(n, g.beats.filter((b) => b.landed).length + 1)}/${n}` : '';
  const title = `${GUARD_TITLE[g.o.family]}${step}`;
  ctx.fillStyle = 'rgba(8,6,4,0.72)';
  ctx.font = `bold ${size}px sans-serif`;
  const tw = ctx.measureText(title).width * 1.12 + size;
  ctx.fillRect(tx - tw / 2, ty - size * 2.1, tw, size * 2.85);
  txt(ctx, title, tx, ty, size, '#8fe8ff', { align: 'center', bold: true, shadow: true, baseline: 'middle' });
  txt(ctx, `${g.o.label}${g.o.chain !== undefined ? ` ${g.o.chain}` : ''}`, tx, ty - size * 1.35, size, '#ffb090', { align: 'center', bold: true, shadow: true, baseline: 'middle' });
  if (now < g.showAt) {
    ctx.restore();
    return;
  }
  const line = Math.max(4, s * 0.011);
  const { form, arm } = g.o;
  if (g.mode === 'ward') {
    const b = g.beats.find((x) => !x.landed) ?? g.beats[0];
    const R = s * 0.27;
    const a = angNow(b, now);
    const k = clamp01(1 - (b.at - now) / b.lead);
    ring(ctx, c.x, c.y, R, 'rgba(143,200,255,0.25)', line);
    strike(ctx, arm, form, c.x + Math.cos(a) * R, c.y + Math.sin(a) * R, a, k, s);
    if (b.spin !== 0) {
      // 돌면서 온다: 멈출 자리를 옅게 보여 준다
      ctx.globalAlpha = 0.4;
      ring(ctx, c.x + Math.cos(b.ang) * R, c.y + Math.sin(b.ang) * R, s * 0.045, '#ff8a5a', line * 0.8);
      ctx.globalAlpha = 1;
    }
    const ok = angOff(g.ward, b.ang) < 0.42;
    ctx.lineCap = 'round';
    ctx.strokeStyle = ok ? '#ffe27a' : '#6aa8ff';
    ctx.lineWidth = s * 0.035;
    ctx.beginPath();
    ctx.arc(c.x, c.y, R, g.ward - 0.55, g.ward + 0.55);
    ctx.stroke();
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = s * 0.09;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ring(ctx, c.x, c.y, s * 0.045, ok ? '#ffe27a' : '#6aa8ff', line, clamp01((b.at - now) / b.lead));
  } else if (g.mode === 'shoot') {
    for (const b of g.beats) {
      if (b.res !== -1 || now < b.at - b.lead) continue;
      const q = shotAt(b, now);
      const k = clamp01(1 - (b.at - now) / b.lead);
      strike(ctx, arm === 'blade' || arm === 'claw' ? 'magic' : arm, 'shot', q.x, q.y, Math.atan2(q.y - c.y, q.x - c.x), 1, q.r * 7);
      ring(ctx, q.x, q.y, q.r * 1.3, k > 0.7 ? '#ffe27a' : '#8fe8ff', line * 0.9, 1 - k);
      if (!UI.touch) arrow(ctx, q.x, q.y, q.r * 0.6, b.d, 'rgba(255,255,255,0.9)');
    }
  } else {
    const wait = g.beats.filter((x) => !x.landed);
    wait.slice(0, 2).reverse().forEach((b) => {
      const now1 = b === wait[0];
      const k = clamp01(1 - (b.at - now) / b.lead);
      if (k <= 0) return;
      ctx.globalAlpha = now1 ? 1 : 0.45;
      if (g.mode === 'gap') {
        // 세 곳 가운데 비어 있는 곳이 답
        if (form === 'sweep') strike(ctx, arm, form, c.x, c.y - s * 0.06, b.spin > 0 ? 0 : Math.PI, k, s);
        for (const d of [0, 2, 3] as PatDir[]) {
          const m = spot(d);
          if (d === b.d) continue;
          if (form !== 'sweep') strike(ctx, arm, form === 'heavy' ? 'flurry' : form, m.x, m.y, Math.atan2(VEC[d][1], VEC[d][0]), k, s * 0.95);
          if (now1) ring(ctx, m.x, m.y, m.r * 0.8, 'rgba(255,90,60,0.8)', line);
        }
        if (now1) {
          const m = spot(b.d);
          const gold = b.res === -1 && cue(ctx, m.x, m.y, m.r * 0.92, b, now, EARLY, line);
          arrow(ctx, m.x, m.y, m.r * 0.56, b.d, gold ? '#ffffff' : '#d8f6ff');
        }
        return;
      }
      const m = contact(g, b);
      const from = g.mode === 'ring' ? (form === 'heavy' ? -Math.PI / 2 : b.d === 0 ? Math.PI : b.d === 2 ? 0 : -Math.PI / 2) : Math.atan2(VEC[b.d][1], VEC[b.d][0]);
      strike(ctx, arm, form, m.x, m.y, from, k, s);
      if (now1) {
        if (b.res === -1) {
          const gold = cue(ctx, m.x, m.y, m.r, b, now, g.mode === 'ring' ? RING : EARLY, line);
          if (g.mode === 'dir') arrow(ctx, m.x, m.y, m.r * 0.62, b.d, '#ffffff');
          else txt(ctx, gold ? '지금!' : '쳐내기', m.x, m.y, s * 0.042, '#ffffff', { align: 'center', bold: true, shadow: true, baseline: 'middle' });
        } else ring(ctx, m.x, m.y, m.r, b.res === 0 ? '#ff6a4a' : '#8fe8ff', line * 1.6);
      } else if (g.mode === 'dir') arrow(ctx, m.x, m.y, m.r * 0.4, b.d, 'rgba(255,255,255,0.6)');
    });
  }
  ctx.restore();
}

/** 부딪힌 자리에 퍼지는 고리와 결과 글자 */
function drawMarks(ctx: CanvasRenderingContext2D, now: number): void {
  if (marks.length === 0) return;
  const s = unit();
  ctx.save();
  for (const m of marks) {
    const k = (now - m.at) / 620;
    if (k >= 1 || k < 0) continue;
    const e = 1 - (1 - Math.min(1, k * 1.7)) ** 2;
    const col = m.res === 2 ? '#ffe27a' : m.res === 1 ? '#8fe8ff' : '#ff6a4a';
    ctx.globalAlpha = (1 - Math.min(1, k * 1.7)) * 0.9;
    ring(ctx, m.x, m.y, m.r * (1 + e * (m.res === 2 ? 1.7 : 0.8)), col, Math.max(3, s * 0.02 * (1 - e)));
    if (m.res === 2) {
      // 쇠가 부딪힌 자리의 날카로운 빛
      ctx.fillStyle = '#fff8dc';
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate((Math.PI * i) / 4 + 0.3);
        crescent(ctx, m.r * (i % 2 ? 2.6 : 4.4) * (0.5 + 0.5 * e), m.r * 0.12 * (1 - e), 0);
        ctx.restore();
      }
    }
    if (m.text !== '') {
      ctx.globalAlpha = Math.min(1, (1 - k) * 2.5);
      txt(ctx, m.text, m.x, m.y - m.r * (1.35 + 0.5 * e), Math.max(15, s * 0.045), col, { align: 'center', bold: true, shadow: true, baseline: 'middle' });
    }
  }
  ctx.restore();
  marks = marks.filter((m) => now - m.at < 620);
}
