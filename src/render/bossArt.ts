// 보스 단계 전투의 화면 (v6.3): 단계가 바뀔 때의 장면, 발밑의 기운, 뼈 기둥.
import { BOSS_STAGES, stageOf } from '../sim/bossStage';
import type { MonsterKind } from '../sim/data';
import { defOf } from '../sim/monsters';
import type { GameState, Monster } from '../sim/types';
import { propImage, shaded } from './props';
import { UI } from './layout';
import { fit, txt, wrap } from './theme';

type Ctx = CanvasRenderingContext2D;
/** 보스마다의 빛깔: 밝은 쪽 · 짙은 쪽 */
export const BOSS_TONE: Readonly<Partial<Record<MonsterKind, readonly [string, string]>>> = {
  boneKing: ['#e8dcb8', '#7a6a3a'],
  fleshGolem: ['#ff9a8a', '#8a2a24'],
  countVlad: ['#ff6a78', '#8a0c20'],
  duchessIsolde: ['#d8b0ff', '#5a2a8a'],
  lordMalok: ['#ffb45a', '#a8300c'],
  warlordAskar: ['#ff9a4a', '#a83a10'],
};

// ---- 단계가 바뀌는 장면 -----------------------------------------------------------

interface Card {
  name: string;
  stage: number;
  title: string;
  tip: string;
  kind: MonsterKind;
  t: number;
}
let card: Card | null = null;
const seen = new Map<number, number>();
let seenOf = '';
const CARD_MS = 2700;

/** 턴이 지난 뒤: 새로 나타났거나 단계가 바뀐 보스가 있으면 장면을 준비한다. 바뀐 단계를 돌려준다 */
export function noteBoss(state: GameState): number {
  // 판이나 층이 바뀌면 처음부터 (파티원은 목록이 매번 새로 오므로 배열로 견주지 않는다)
  const run = `${state.seed}:${state.floor ?? 0}`;
  if (seenOf !== run) {
    seen.clear();
    seenOf = run;
    card = null;
  }
  for (const m of state.monsters) {
    if (!m.alive || m.boss === undefined || BOSS_STAGES[m.kind] === undefined || state.lesson === true) continue;
    const s = stageOf(m);
    if (seen.get(m.id) === s) continue;
    const first = !seen.has(m.id);
    seen.set(m.id, s);
    const info = BOSS_STAGES[m.kind]?.[s - 1];
    if (info === undefined || (first && s > 1)) continue;
    card = { name: defOf(state, m).name, stage: s, title: info.title, tip: info.tip, kind: m.kind, t: -420 };
    return s;
  }
  return 0;
}
export const clearBossCard = (): void => {
  card = null;
};
const cl = (v: number): number => Math.max(0, Math.min(1, v));

/** 위아래 검은 띠와 단계 이름. 조작은 막지 않는다 */
export function drawBossCard(ctx: Ctx, w: number, h: number, dt: number): void {
  if (card === null) return;
  card.t += dt;
  if (card.t < 0) return;
  const u = card.t / CARD_MS;
  if (u >= 1) {
    card = null;
    return;
  }
  const a = cl(card.t / 260) * cl((CARD_MS - card.t) / 420);
  const tone = BOSS_TONE[card.kind] ?? ['#ffe2a0', '#6a4a1a'];
  const mid = h * (UI.touch ? 0.37 : 0.36);
  const size = Math.min(w * 0.06, h * (UI.touch ? 0.1 : 0.085));
  ctx.save();
  // 글자 뒤만 어둡게: 옆으로 갈수록 옅어진다
  const bh = size * 3.5;
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, 'rgba(6,4,6,0)');
  g.addColorStop(0.25, 'rgba(6,4,6,0.82)');
  g.addColorStop(0.75, 'rgba(6,4,6,0.82)');
  g.addColorStop(1, 'rgba(6,4,6,0)');
  ctx.globalAlpha = a;
  ctx.fillStyle = g;
  ctx.fillRect(0, mid - bh * 0.44, w, bh);
  // 가로줄이 가운데에서 벌어진다
  const open = cl(card.t / 420);
  const lw = w * 0.32 * (1 - (1 - open) * (1 - open));
  for (const y of [mid - bh * 0.44, mid + bh * 0.56]) {
    const q = ctx.createLinearGradient(w / 2 - lw, 0, w / 2 + lw, 0);
    q.addColorStop(0, `${tone[1]}00`);
    q.addColorStop(0.5, tone[0]);
    q.addColorStop(1, `${tone[1]}00`);
    ctx.fillStyle = q;
    ctx.fillRect(w / 2 - lw, y - 1, lw * 2, 2);
  }
  txt(ctx, `${card.name}   ${['I', 'II', 'III'][card.stage - 1]}`, w / 2, mid - size * 0.92, size * 0.42, tone[0], { align: 'center', bold: true, baseline: 'middle' });
  txt(ctx, fit(ctx, card.title, w * 0.7, size, true, true), w / 2, mid, size * (1.12 - 0.12 * open), '#fff6e4', { align: 'center', bold: true, baseline: 'middle', title: true, shadow: true });
  const px = Math.max(12, Math.min(17, size * 0.36));
  wrap(ctx, card.tip, w * (UI.touch ? 0.36 : 0.56), px, true).slice(0, 2).forEach((l, i) => txt(ctx, l, w / 2, mid + size * 0.95 + i * px * 1.4, px, '#e8dcc4', { align: 'center', bold: true, baseline: 'middle' }));
  ctx.restore();
}

/** 보스 발밑에서 피어오르는 기운 (2단계부터, 3단계는 더 짙다) */
export function drawBossAura(ctx: Ctx, m: Monster, x: number, foot: number, size: number, now: number, soft: boolean): void {
  const s = stageOf(m);
  if (s === 1 || m.boss === undefined) return;
  const tone = BOSS_TONE[m.kind] ?? ['#ffffff', '#666666'];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const r = size * (s === 3 ? 0.52 : 0.42);
  const g = ctx.createRadialGradient(x, foot - size * 0.2, 0, x, foot - size * 0.2, r);
  g.addColorStop(0, `${tone[1]}aa`);
  g.addColorStop(1, `${tone[1]}00`);
  ctx.globalAlpha = (s === 3 ? 0.62 : 0.42) + (soft ? 0 : 0.06 * Math.sin(now / 620));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, foot - size * 0.2 - r, r * 2, r * 2);
  // 떠오르는 불티
  ctx.fillStyle = tone[0];
  const n = s === 3 ? 16 : 8;
  for (let k = 0; k < n; k++) {
    const u = (now / (2300 + (k % 5) * 260) + k * 0.618) % 1;
    const a = k * 2.4 + m.id;
    ctx.globalAlpha = Math.sin(Math.PI * u) * 0.75;
    const q = size * (0.006 + 0.007 * ((k * 7) % 3));
    ctx.beginPath();
    ctx.arc(x + Math.cos(a + u * 1.4) * size * (0.16 + 0.17 * ((k * 5) % 4) * 0.4), foot - size * (0.02 + 0.85 * u), q, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---- 뼈 기둥 -------------------------------------------------------------------

const PW = 150;
const PH = 300;
let pillar: HTMLCanvasElement | null = null;
let dark: HTMLCanvasElement | null = null;
function pillarArt(): HTMLCanvasElement {
  if (pillar !== null) return pillar;
  const c = document.createElement('canvas');
  c.width = PW;
  c.height = PH;
  pillar = c;
  const g = c.getContext('2d');
  if (g === null) return c;
  const bone = (x0: number, x1: number): CanvasGradient => {
    const q = g.createLinearGradient(x0, 0, x1, 0);
    q.addColorStop(0, '#6a5c42');
    q.addColorStop(0.3, '#e6dabb');
    q.addColorStop(0.62, '#b7a67e');
    q.addColorStop(1, '#463a28');
    return q;
  };
  const ink = (w = 2.6): void => {
    g.strokeStyle = '#1b140d';
    g.lineWidth = w;
    g.stroke();
  };
  g.lineJoin = g.lineCap = 'round';
  // 갈비뼈가 감싼 등뼈
  for (let k = 0; k < 9; k++) {
    const y = PH - 34 - k * 24;
    const w = 27 - k * 0.9;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(75 + s * 12, y - 8);
      g.quadraticCurveTo(75 + s * (w + 32), y - 20, 75 + s * (w + 21), y + 17);
      g.quadraticCurveTo(75 + s * (w + 15), y + 2, 75 + s * 12, y + 5);
      g.closePath();
      g.fillStyle = bone(75 - w - 30, 75 + w + 30);
      g.fill();
      ink(2);
    }
    g.beginPath();
    g.moveTo(75 - 15, y - 11);
    g.quadraticCurveTo(75, y - 16, 75 + 15, y - 11);
    g.quadraticCurveTo(75 + 11, y, 75 + 16, y + 10);
    g.quadraticCurveTo(75, y + 16, 75 - 16, y + 10);
    g.quadraticCurveTo(75 - 11, y, 75 - 15, y - 11);
    g.fillStyle = bone(57, 93);
    g.fill();
    ink();
  }
  // 밑동의 뼈 무더기
  for (let k = 0; k < 9; k++) {
    const x = 18 + k * 14;
    const y = PH - 14 + ((k * 7) % 5) * 1.6;
    g.beginPath();
    g.ellipse(x, y - 4, 16, 8, (k % 3) - 1, 0, Math.PI * 2);
    g.fillStyle = k % 2 ? '#9a8a66' : '#c2b48e';
    g.fill();
    ink(2);
  }
  // 꼭대기의 머리뼈
  g.beginPath();
  g.moveTo(47, 44);
  g.bezierCurveTo(44, 8, 106, 8, 103, 44);
  g.quadraticCurveTo(102, 58, 93, 61);
  g.lineTo(91, 76);
  g.lineTo(59, 76);
  g.lineTo(57, 61);
  g.quadraticCurveTo(48, 58, 47, 44);
  g.closePath();
  g.fillStyle = bone(44, 108);
  g.fill();
  ink(3);
  g.fillStyle = '#140d08';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(75 + s * 13, 45, 8.5, 9.5, s * 0.25, 0, Math.PI * 2);
    g.fill();
  }
  g.beginPath();
  g.moveTo(75, 53);
  g.lineTo(70, 63);
  g.lineTo(80, 63);
  g.fill();
  g.strokeStyle = '#1b140d';
  g.lineWidth = 1.8;
  for (let k = 0; k < 5; k++) {
    g.beginPath();
    g.moveTo(63 + k * 6, 67);
    g.lineTo(63 + k * 6, 76);
    g.stroke();
  }
  return c;
}
/** (x, foot)이 바닥에 닿는 곳, size는 키. dim은 어두운 정도 */
export function drawPillar(ctx: Ctx, x: number, foot: number, size: number, dim: number): void {
  const own = propImage('props/bone_pillar.webp');
  const src = own !== null ? shaded('props/bone_pillar.webp', own, 1 - dim) : pillarArt();
  const r = own !== null ? own.naturalWidth / own.naturalHeight : PW / PH;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(x, foot, size * r * 0.55, size * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.drawImage(src, x - (size * r) / 2, foot - size * 0.98, size * r, size);
  if (dim > 0.02) {
    if (dark === null) {
      dark = document.createElement('canvas');
      dark.width = PW;
      dark.height = PH;
      const q = dark.getContext('2d');
      if (q !== null) {
        q.drawImage(pillarArt(), 0, 0);
        q.globalCompositeOperation = 'source-in';
        q.fillStyle = '#0a0705';
        q.fillRect(0, 0, PW, PH);
      }
    }
    if (own === null) {
      ctx.globalAlpha = dim;
      ctx.drawImage(dark, x - (size * r) / 2, foot - size * 0.98, size * r, size);
    }
  }
  ctx.restore();
}
