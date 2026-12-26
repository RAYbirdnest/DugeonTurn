// 타격 연출 재료 (v5.2): 재질별 파편과 소리, 몸에 남는 칼자국, 화면을 스치는 상처, 무기 무게.
// 화면이 번쩍이지 않게 한다: 모두 한 번 나타났다가 부드럽게 사라진다.
import type { MonsterKind } from '../sim/data';
import { crescent } from './patternDraw';
import type { Sfx } from './sfx';

export type Material = 'flesh' | 'bone' | 'metal' | 'stone' | 'slime' | 'spirit';
const MATERIAL: Partial<Record<MonsterKind, Material>> = {
  skeletonArcher: 'bone', skeletonWarrior: 'bone', boneKing: 'bone', graveHound: 'bone', boneCaller: 'bone',
  cursedKnight: 'metal', lordValerian: 'metal', boltGuard: 'metal', chainWarden: 'metal', warlordAskar: 'metal', hollowArmor: 'metal', ashExecutioner: 'metal', rival: 'metal',
  gargoyle: 'stone', magmaGolem: 'stone', mimic: 'stone', ashHusk: 'stone',
  slime: 'slime',
  wraith: 'spirit', namedWraith: 'spirit', banshee: 'spirit', emberWisp: 'spirit', stalker: 'spirit',
};
export const materialOf = (k: MonsterKind): Material => MATERIAL[k] ?? 'flesh';
const CHIP: Record<Material, readonly [string, string]> = {
  flesh: ['#a8281c', '#e0603a'],
  bone: ['#efe6cc', '#b8a888'],
  metal: ['#fff0b0', '#c4d2e0'],
  stone: ['#b8a890', '#ff9a4a'],
  slime: ['#7fe07a', '#c8ffb0'],
  spirit: ['#a8b8ff', '#e4d8ff'],
};
export const HIT_SOUND: Record<Material, Sfx> = { flesh: 'hit', bone: 'hitBone', metal: 'hitMetal', stone: 'hitStone', slime: 'hitSlime', spirit: 'hitSpirit' };

/** 몬스터가 무엇으로 때리는가 (막기 패턴과 화면의 상처 모양) */
export type FoeArm = 'blade' | 'claw' | 'magic' | 'arrow' | 'chain';
const ARM: Partial<Record<MonsterKind, FoeArm>> = {
  rat: 'claw', spider: 'claw', ghoul: 'claw', namedGhoul: 'claw', slime: 'claw', mimic: 'claw', gargoyle: 'claw', hellhound: 'claw', graveHound: 'claw', stalker: 'claw', fleshGolem: 'claw', magmaGolem: 'claw', vampireNoble: 'claw', tunnelWorm: 'claw', bloodBat: 'claw', ashHusk: 'claw', abyssDemon: 'claw',
  cultist: 'magic', boneCaller: 'magic', doomRinger: 'magic', banshee: 'magic', wraith: 'magic', namedWraith: 'magic', hellImp: 'magic', candleMaid: 'magic', ashShaman: 'magic', emberWisp: 'magic', countVlad: 'magic', lordMalok: 'magic', duchessIsolde: 'magic',
  skeletonArcher: 'arrow', boltGuard: 'arrow',
  chainWarden: 'chain',
};
/** 가까이에서는 활잡이도 손에 든 것으로 친다 */
export const armOf = (k: MonsterKind, far: boolean): FoeArm => {
  const a = ARM[k] ?? 'blade';
  return !far && (a === 'arrow' || a === 'chain') ? 'blade' : far && (a === 'blade' || a === 'claw') ? 'magic' : a;
};

export type SwingKind = 'slash' | 'chop' | 'thrust' | 'shot' | 'cast';
/** 무기의 무게: 멈칫하는 시간(ms) · 화면이 밀리는 세기 · 적이 밀리는 세기 */
export const WEIGHT: Record<SwingKind, { stop: number; push: number; kb: number; sound: Sfx }> = {
  thrust: { stop: 36, push: 0.4, kb: 0.5, sound: 'swingLight' },
  slash: { stop: 64, push: 0.65, kb: 0.75, sound: 'swing' },
  chop: { stop: 112, push: 1, kb: 1, sound: 'swingHeavy' },
  shot: { stop: 38, push: 0.35, kb: 0.65, sound: 'shot' },
  cast: { stop: 58, push: 0.55, kb: 0.75, sound: 'magic' },
};

// ---- 파편 ---------------------------------------------------------------------

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
  c: string;
  s: number;
  /** 불꽃 줄기 (빠르게 지나가며 선으로 보인다) */
  streak: boolean;
  g: number;
}
let sparks: Spark[] = [];

/** 사방으로 (화면 비율 0~1 자리) */
export function burst(x: number, y: number, a: string, b: string, n: number): void {
  for (let i = 0; i < n; i++) spray(x, y, Math.random() * Math.PI * 2, 0.2, 1, a, b, 0.6);
}
/** ang 방향으로 퍼지는 파편 */
export function spray(x: number, y: number, ang: number, spread: number, n: number, a: string, b: string, speed = 1): void {
  for (let i = 0; i < n; i++) {
    const q = ang + (Math.random() - 0.5) * 2 * spread;
    const s = (0.25 + Math.random() * 0.95) * speed;
    const streak = Math.random() < 0.45;
    sparks.push({ x, y, vx: Math.cos(q) * s, vy: Math.sin(q) * s * 1.35 - 0.14, t: 0, life: streak ? 190 + Math.random() * 130 : 380 + Math.random() * 330, c: i % 2 ? a : b, s: 0.003 + Math.random() * 0.008, streak, g: streak ? 0.4 : 1.7 });
  }
}
export function chips(mat: Material, x: number, y: number, ang: number, n: number): void {
  const [a, b] = CHIP[mat];
  spray(x, y, ang, mat === 'slime' ? 1 : 0.62, n, a, b, mat === 'spirit' ? 0.6 : 1);
}
export function drawSparks(ctx: CanvasRenderingContext2D, w: number, h: number, dt: number): void {
  for (const s of sparks) {
    s.t += dt;
    s.x += (s.vx * dt) / 1000;
    s.y += (s.vy * dt) / 1000;
    s.vy += (s.g * dt) / 1000;
    ctx.globalAlpha = Math.max(0, 1 - s.t / s.life) ** 0.7;
    if (s.streak) {
      ctx.strokeStyle = s.c;
      ctx.lineWidth = Math.max(1, s.s * w * 0.45);
      ctx.beginPath();
      ctx.moveTo(s.x * w, s.y * h);
      ctx.lineTo((s.x - s.vx * 0.045) * w, (s.y - s.vy * 0.045) * h);
      ctx.stroke();
    } else {
      const q = s.s * w * (1 - 0.4 * (s.t / s.life));
      ctx.save();
      ctx.translate(s.x * w, s.y * h);
      ctx.rotate(s.t / 90 + s.s * 900);
      ctx.fillStyle = s.c;
      ctx.fillRect(-q / 2, -q / 2, q, q * 0.7);
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
  sparks = sparks.filter((s) => s.t < s.life);
}

// ---- 몸에 남는 자국 -------------------------------------------------------------

interface Mark {
  id: number;
  kind: SwingKind;
  ang: number;
  t: number;
  big: boolean;
  u: number;
  v: number;
  color: string;
}
let marks: Mark[] = [];
const MARK_MS = 1700;

export function addMark(id: number, kind: SwingKind, ang: number, big: boolean, color: string): void {
  marks.push({ id, kind, ang: ang + (Math.random() - 0.5) * 0.25, t: 0, big, u: (Math.random() - 0.5) * 0.12, v: (Math.random() - 0.5) * 0.12, color });
  if (marks.length > 24) marks.shift();
}
export function stepMarks(dt: number): void {
  for (const m of marks) m.t += dt;
  marks = marks.filter((m) => m.t < MARK_MS);
}
/** 몬스터 몸통 가운데가 원점, hh는 그림 키 */
export function drawMarks(ctx: CanvasRenderingContext2D, id: number, hh: number, alpha: number): void {
  for (const m of marks) {
    if (m.id !== id) continue;
    const cut = m.kind === 'slash' || m.kind === 'chop';
    const L = hh * (m.big ? 0.62 : 0.46);
    ctx.save();
    ctx.translate(m.u * hh, m.v * hh);
    ctx.rotate(m.ang);
    // 상처: 천천히 옅어진다
    const scar = Math.max(0, 1 - m.t / MARK_MS);
    ctx.globalAlpha = alpha * scar * 0.75;
    ctx.fillStyle = '#1c0604';
    if (cut) crescent(ctx, L * 0.62, hh * (m.kind === 'chop' ? 0.018 : 0.011), hh * 0.03);
    else {
      ctx.beginPath();
      ctx.arc(0, 0, hh * (m.kind === 'cast' ? 0.045 : 0.018), 0, Math.PI * 2);
      ctx.fill();
    }
    // 베이는 순간의 빛
    const F = m.big ? 300 : 230;
    if (m.t < F) {
      const k = m.t / F;
      const grow = Math.min(1, m.t / 60);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha * (1 - k) ** 1.4;
      if (cut) {
        ctx.fillStyle = m.color;
        crescent(ctx, L * 1.5 * grow, hh * (m.kind === 'chop' ? 0.07 : 0.042) * (1 - k * 0.6), hh * 0.05);
        ctx.fillStyle = '#ffffff';
        crescent(ctx, L * 1.35 * grow, hh * (m.kind === 'chop' ? 0.03 : 0.018) * (1 - k * 0.6), hh * 0.05);
      } else {
        const R = hh * (m.kind === 'cast' ? 0.24 : 0.15) * (m.big ? 1.35 : 1) * (0.55 + 0.45 * grow);
        const n = m.kind === 'cast' ? 6 : 4;
        for (let i = 0; i < n; i++) {
          ctx.save();
          ctx.rotate((Math.PI * i) / n);
          ctx.fillStyle = i % 2 === 0 ? '#ffffff' : m.color;
          crescent(ctx, R * (i % 2 === 0 ? 2.1 : 1.4), hh * 0.014 * (1 - k * 0.5), 0);
          ctx.restore();
        }
        ctx.strokeStyle = m.color;
        ctx.lineWidth = hh * 0.014 * (1 - k);
        ctx.beginPath();
        ctx.arc(0, 0, R * (0.4 + 0.9 * k), 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

// ---- 내가 맞았을 때 화면을 스치는 상처 ----------------------------------------------

let cuts: { arm: FoeArm; side: number; t: number; soft: boolean }[] = [];
const CUT_MS = 520;
/** side: -1 왼쪽에서 · 0 앞에서 · 1 오른쪽에서 */
export function addCut(arm: FoeArm, side: number, soft: boolean): void {
  cuts.push({ arm, side, t: 0, soft });
  if (cuts.length > 3) cuts.shift();
}
export function drawCuts(ctx: CanvasRenderingContext2D, w: number, h: number, dt: number): void {
  for (const c of cuts) {
    c.t += dt;
    const k = c.t / CUT_MS;
    if (k >= 1) continue;
    const grow = Math.min(1, c.t / 70);
    const flip = c.side < 0 ? -1 : 1;
    ctx.save();
    ctx.globalAlpha = (1 - k) * (c.soft ? 0.35 : 0.62);
    ctx.translate(w * (0.5 + c.side * 0.16), h * 0.48);
    ctx.scale(flip, 1);
    if (c.arm === 'claw') {
      ctx.rotate(2.25);
      for (let i = -1; i <= 1; i++) {
        ctx.save();
        ctx.translate(i * h * 0.03, i * h * 0.12);
        ctx.fillStyle = '#6a0a06';
        crescent(ctx, h * 0.78 * grow, h * 0.022, h * 0.05);
        ctx.fillStyle = '#ff6a4a';
        crescent(ctx, h * 0.7 * grow, h * 0.006, h * 0.05);
        ctx.restore();
      }
    } else if (c.arm === 'blade' || c.arm === 'chain') {
      ctx.rotate(2.55);
      ctx.fillStyle = '#6a0a06';
      crescent(ctx, h * 1.15 * grow, h * 0.034, h * 0.07);
      ctx.fillStyle = '#ffb090';
      crescent(ctx, h * 1.05 * grow, h * 0.008, h * 0.07);
    } else {
      // 마법 · 화살: 부딪힌 자리에서 갈라진다
      ctx.fillStyle = c.arm === 'magic' ? '#b070ff' : '#ffb090';
      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate(i * 1.05 + 0.4);
        ctx.translate(h * (0.1 + 0.1 * grow), 0);
        crescent(ctx, h * 0.2 * grow, h * 0.009, h * 0.01);
        ctx.restore();
      }
    }
    ctx.restore();
  }
  cuts = cuts.filter((c) => c.t < CUT_MS);
}

export function clearImpact(): void {
  sparks = [];
  marks = [];
  cuts = [];
}
