// 1인칭 스킬 연출 (v6.1): 스킬의 모양(sim/shapes.ts)대로 던전 바닥과 허공에 그린다.
// 한 번 나타났다가 부드럽게 사라진다. 빠르게 깜빡이는 것은 쓰지 않는다.
import { drawFxAt } from './fxSprites';
import { muzzleAt } from './fpsArms';
import { type BlowId, isWeaponBlow, shapeOf } from '../sim/shapes';
import type { PactHue } from '../sim/pacts';
import type { TurnCast, TurnSet, TurnState } from '../sim/types';
import { drawFire } from './fireArt';
import { spray } from './impact';

type Ctx = CanvasRenderingContext2D;
export interface Spot {
  x: number;
  z: number;
  foot: number;
  unit: number;
}
/** 던전 자리(칸 단위)를 화면으로 옮기는 것 · 벽 뒤를 가리고 그리는 것 */
export interface CastView {
  w: number;
  h: number;
  at: (x: number, y: number) => Spot | null;
  clip: (ctx: Ctx, x0: number, x1: number, z: number, draw: () => void) => boolean;
  /** 내 눈의 자리 */
  eye: { x: number; y: number };
  width: number;
}

type Tone = readonly [string, string, string];
const TONE = {
  fire: ['#fff3c0', '#ffae3c', '#ff5518'],
  ice: ['#ffffff', '#a8eaff', '#4aa6e6'],
  bolt: ['#ffffff', '#c4dcff', '#7c90ff'],
  arcane: ['#ffffff', '#c0b0ff', '#7a5cff'],
  shadow: ['#ecdcff', '#a878e8', '#4c2c7c'],
  poison: ['#f2ffd4', '#a4e460', '#418c2c'],
  holy: ['#fffbe2', '#ffe28c', '#e2a434'],
  steel: ['#ffffff', '#e2eaf4', '#9db2c8'],
  earth: ['#f2dfbc', '#bc986c', '#6c4e32'],
  blood: ['#ffd6c8', '#ff604c', '#9c2016'],
  arrow: ['#ffffff', '#ece0b6', '#b49e64'],
  vine: ['#eaffd6', '#94cc64', '#4c7c36'],
} satisfies Record<string, Tone>;
/** 맹약이 터지는 빛깔 */
const HUE: Readonly<Record<PactHue, Tone>> = { fire: TONE.fire, venom: TONE.poison, ghost: TONE.shadow, force: TONE.holy };
type Sprung = NonNullable<TurnState['sprung']>[number];
const LOOK: Partial<Record<BlowId, keyof typeof TONE>> = {
  // 기본 공격 (무기)
  shortbow: 'arrow', recurveBow: 'arrow', longbow: 'arrow', crossbow: 'arrow', bossVladBow: 'blood',
  crystalStaff: 'arcane', runicStaff: 'arcane', archmageStaff: 'bolt', arcaneWand: 'arcane', grimoire: 'arcane', ancientTome: 'arcane', bossVladTome: 'fire', bossMalokStaff: 'fire', bossMalokBlade: 'fire',
  fireball: 'fire', meteor: 'fire', emberBolt: 'fire', mgDetonate: 'fire',
  frostNova: 'ice', frostLance: 'ice',
  chainLightning: 'bolt', thunderbolt: 'bolt',
  arcaneBlast: 'arcane', manaPulse: 'arcane', arcaneBarrage: 'arcane', mgGravity: 'shadow', mgMine: 'arcane', manaDrain: 'shadow', mgBrand: 'arcane', mgCurseShift: 'shadow',
  shadowStab: 'shadow', dgThroat: 'shadow', vanish: 'shadow', deathDance: 'steel', poisonDart: 'poison', dgVenomBurst: 'poison',
  judgment: 'holy', rally: 'holy', swOathMark: 'holy', swIssen: 'steel', swKingReturn: 'holy',
  axQuake: 'earth', leapSmash: 'earth', shieldCharge: 'earth', crushingBlow: 'earth', overhead: 'steel',
  axRend: 'blood', bloodRoar: 'blood', whirlwind: 'steel', axWhirl: 'steel',
  snareArrow: 'vine', bwTrap: 'steel', bwScatter: 'arrow', bwSkyArrow: 'arrow', piercingShot: 'arrow', piercingSnipe: 'arrow', curvedShot: 'arrow', rapidFire: 'arrow',
};
const toneOf = (id: BlowId): Tone => TONE[LOOK[id] ?? 'steel'];
const cl = (x: number): number => Math.max(0, Math.min(1, x));
const ease = (x: number): number => 1 - (1 - x) * (1 - x);
const rnd = (n: number): number => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** 맞는 순간 (쓴 뒤 ms). k는 몇 번째로 맞는지 */
export function castHitAt(c: TurnCast, k: number, width: number): number {
  const S = shapeOf(c.id);
  switch (S.kind) {
    case 'blast':
      return c.id === 'meteor' ? 620 : c.id === 'curvedShot' ? 420 : 290;
    case 'leap':
      return 330;
    case 'dash':
      return 240;
    case 'pass':
      return 440; // 지나쳐서 돌아본 순간 베인다
    case 'behind':
      return 260;
    case 'chain':
      return 170 + k * 95;
    case 'spread':
      return 160 + k * 95;
    case 'strip':
    case 'line':
    case 'cone': {
      const i = c.hits[k] ?? c.center;
      const d = Math.max(Math.abs((i % width) - (c.from % width)), Math.abs(Math.floor(i / width) - Math.floor(c.from / width)));
      return 170 + d * (S.kind === 'strip' && !isWeaponBlow(c.id) ? 70 : 34);
    }
    case 'around':
      return (S.a ?? 1) > 1 ? 250 : 190;
    default:
      return 170;
  }
}
/** 연출이 모두 닿은 때: 적의 차례는 이 뒤에 */
export const castDone = (c: TurnCast, width: number): number => Math.max(castHitAt(c, Math.max(0, c.hits.length - 1), width), c.id === 'meteor' ? 640 : 0);

interface Fx {
  c: TurnCast;
  t: number;
  mine: boolean;
  hit: boolean;
  /** 손을 떠난 자리 (화면 비율) */
  o?: { x: number; y: number };
}
interface Burst extends Sprung {
  t: number;
  hit: boolean;
}
let casts: Fx[] = [];
let bursts: Burst[] = [];

export function addCast(c: TurnCast, mine: boolean): void {
  casts.push({ c, t: 0, mine, hit: false });
  if (casts.length > 6) casts.shift();
}
export function addSprung(s: Sprung): void {
  bursts.push({ ...s, t: 0, hit: false });
}
export function clearCasts(): void {
  casts = [];
  bursts = [];
}
const LIFE = 1050;
export function stepCasts(dt: number): void {
  for (const f of casts) f.t += dt;
  for (const b of bursts) b.t += dt;
  casts = casts.filter((f) => f.t < LIFE);
  bursts = bursts.filter((b) => b.t < 900);
}
/** 내가 도약하거나 달리는 중: 눈높이가 뜨는 정도 · 앞으로 쏠리는 정도 (0~1) */
export function castCam(): { lift: number; rush: number; veil: number } {
  let lift = 0;
  let rush = 0;
  let veil = 0;
  for (const f of casts) {
    if (!f.mine || f.c.land === f.c.from) continue;
    const k = shapeOf(f.c.id).kind;
    if (k === 'leap') lift = Math.max(lift, Math.sin(Math.PI * cl(f.t / 320)));
    if (k === 'dash' || k === 'pass') rush = Math.max(rush, Math.sin(Math.PI * cl(f.t / 280)));
    if (k === 'behind') veil = Math.max(veil, 1 - cl(f.t / 340));
  }
  return { lift, rush, veil };
}
/** 나를 옮기는 연출이 도는 중 (눈이 멀리까지 미끄러진다) */
export const castMoving = (): boolean => casts.some((f) => f.mine && f.t < 420 && f.c.land !== f.c.from && shapeOf(f.c.id).kind !== 'behind');

/** 지나가며 베는 동안은 앞을 보고, 다 지나간 뒤에 돌아본다 */
export const castHoldsView = (): boolean => casts.some((f) => f.mine && shapeOf(f.c.id).kind === 'pass' && f.c.land !== f.c.from && f.t < 210);

const xy = (i: number, W: number): [number, number] => [(i % W) + 0.5, Math.floor(i / W) + 0.5];
const lift = (p: Spot, k: number): number => p.foot - p.unit * 0.94 * k;

/** 바닥 한 칸을 비스듬히 칠한다 */
function tile(ctx: Ctx, v: CastView, i: number, fill: string, grow = 0.47): void {
  const [x, y] = xy(i, v.width);
  const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => v.at(x + a * grow, y + b * grow));
  if (q.some((p) => p === null)) return;
  ctx.fillStyle = fill;
  ctx.beginPath();
  q.forEach((p, k) => (k === 0 ? ctx.moveTo((p as Spot).x, (p as Spot).foot) : ctx.lineTo((p as Spot).x, (p as Spot).foot)));
  ctx.closePath();
  ctx.fill();
}
/** 바닥에 퍼지는 고리 (뒤쪽은 보이지 않으므로 이어진 곳만) */
function ringOn(ctx: Ctx, v: CastView, cx: number, cy: number, r: number, color: string, width: number, height = 0): void {
  // 조각을 한 번에 칠해야 이음매가 겹쳐 보이지 않는다
  ctx.fillStyle = color;
  ctx.beginPath();
  const N = 44;
  let a0: Spot | null = null;
  let b0: Spot | null = null;
  for (let k = 0; k <= N; k++) {
    const a = (k / N) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const p = v.at(cx + c * (r + width), cy + s * (r + width));
    const q = v.at(cx + c * Math.max(0, r - width), cy + s * Math.max(0, r - width));
    if (p !== null && q !== null && a0 !== null && b0 !== null && p.z < 12) {
      ctx.moveTo(a0.x, lift(a0, height));
      ctx.lineTo(p.x, lift(p, height));
      ctx.lineTo(q.x, lift(q, height));
      ctx.lineTo(b0.x, lift(b0, height));
      ctx.closePath();
    }
    a0 = p;
    b0 = q;
  }
  ctx.fill();
}
/** 빛 덩어리 */
function glow(ctx: Ctx, x: number, y: number, r: number, tone: Tone, a: number): void {
  if (r < 1 || a <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, tone[0]);
  g.addColorStop(0.3, tone[1]);
  g.addColorStop(0.68, `${tone[2]}88`);
  g.addColorStop(1, `${tone[2]}00`);
  ctx.globalAlpha = a;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}
/** 연기 (어두운 덩어리) */
function smoke(ctx: Ctx, x: number, y: number, r: number, color: string, a: number): void {
  if (r < 1 || a <= 0) return;
  const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, `${color}00`);
  ctx.globalAlpha = a;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}
/** 터지는 모습: 빛 → 불덩이 여럿 → 연기 */
function blow(ctx: Ctx, p: Spot, u: number, a: number, tone: Tone, seed: number, fire: boolean): void {
  const y = lift(p, 0.36);
  const R = p.unit * (0.5 + a * 0.42);
  const art = (fire || tone === TONE.arcane) && u < 0.8 && drawFxAt(ctx, fire ? 'fx_explode' : 'fx_hit_magic', 0.16 + u, p.x, y - R * 0.15, R * 2.7, 0.95);
  ctx.globalCompositeOperation = 'source-over';
  for (let k = 0; k < 5; k++) {
    const b = (k / 5) * Math.PI * 2 + rnd(seed + k) * 2;
    const s = cl((u - 0.12) / 0.88);
    smoke(ctx, p.x + Math.cos(b) * R * 0.75 * ease(s), y - R * 0.55 * s + Math.sin(b) * R * 0.3, R * (0.5 + 0.55 * s), fire ? '#2c211c' : tone[2], (1 - s) * (fire ? 0.55 : 0.28));
  }
  ctx.globalCompositeOperation = 'lighter';
  const s = ease(cl(u / 0.55));
  for (let k = 0; k < 7; k++) {
    const b = (k / 7) * Math.PI * 2 + rnd(seed + 20 + k);
    const q = 0.35 + 0.65 * rnd(seed + 40 + k);
    glow(ctx, p.x + Math.cos(b) * R * 0.8 * s * q, y + Math.sin(b) * R * 0.42 * s * q - R * 0.25 * s, R * (0.55 - 0.22 * u) * (0.6 + 0.5 * q), tone, (art ? 0.26 : 0.6) * (1 - cl((u - 0.15) / 0.6)));
  }
  glow(ctx, p.x, y, R * (0.4 + 0.5 * s), tone, (art ? 0.22 : 0.6) * (1 - cl(u / 0.4)));
  ctx.globalCompositeOperation = 'source-over';
}
/** 솟는 조각 그림: 한 번 그려 두고 키워 쓴다 */
const SHARD_W = 120;
const SHARD_H = 200;
const shards = new Map<string, HTMLCanvasElement>();
function shardArt(kind: 'rock' | 'ice' | 'vine', v: number): HTMLCanvasElement {
  const key = `${kind}${v}`;
  const hit = shards.get(key);
  if (hit !== undefined) return hit;
  const c = document.createElement('canvas');
  c.width = SHARD_W;
  c.height = SHARD_H;
  shards.set(key, c);
  const g = c.getContext('2d');
  if (g === null) return c;
  const R0 = (n: number): number => rnd(v * 31 + n);
  g.lineJoin = 'round';
  if (kind === 'vine') {
    // 감아 오르는 덩굴
    for (let k = 0; k < 4; k++) {
      const x0 = 30 + k * 20;
      const top = 20 + R0(k) * 60;
      const bend = (R0(k + 9) - 0.5) * 70;
      for (const [col, w] of [['#1c2c14', 11], ['#4c7c36', 7], ['#94cc64', 2.4]] as const) {
        g.strokeStyle = col;
        g.lineWidth = w;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(x0, SHARD_H);
        g.bezierCurveTo(x0 - bend, SHARD_H * 0.66, x0 + bend, SHARD_H * 0.4, x0 + bend * 0.4, top);
        g.stroke();
      }
      for (let q = 0; q < 4; q++) {
        const y = top + 20 + q * 36;
        const s0 = q % 2 ? 1 : -1;
        g.fillStyle = q % 2 ? '#7ab450' : '#5a9440';
        g.beginPath();
        g.ellipse(x0 + bend * 0.3 + s0 * 11, y, 10, 5, s0 * 0.6, 0, Math.PI * 2);
        g.fill();
      }
    }
    return c;
  }
  const ice = kind === 'ice';
  const n = ice ? 5 : 3;
  // 뒤의 것부터 여러 자루가 한 다발로 솟는다
  for (let k = 0; k < n; k++) {
    const mid = SHARD_W / 2 + (k - (n - 1) / 2) * (ice ? 15 : 24) * (k % 2 ? 1.25 : 0.85);
    const tall = SHARD_H * (k === (n >> 1) ? 0.93 : 0.4 + 0.36 * R0(k));
    const w = ice ? 8 + 7 * R0(k + 5) : 16 + 12 * R0(k + 5);
    const lean = (mid - SHARD_W / 2) * (ice ? 0.55 : 0.3) + (R0(k + 7) - 0.5) * 12;
    const L: [number, number][] = [];
    const Rr: [number, number][] = [];
    const m = ice ? 3 : 5;
    for (let q = 0; q <= m; q++) {
      const u = q / m;
      const taper = ice ? (u < 0.78 ? 1 - 0.18 * u : (1 - u) * 3.9) : 1 - u * 0.82;
      const j = ice ? 0 : (R0(k * 9 + q) - 0.5) * 9;
      const x = mid + lean * u + j;
      L.push([x - w * taper, SHARD_H - tall * u]);
      Rr.push([x + w * taper * 0.9, SHARD_H - tall * (u + (ice ? 0 : (R0(k * 5 + q) - 0.5) * 0.05))]);
    }
    const ridge = (q: number): [number, number] => [(L[q][0] * 0.62 + Rr[q][0] * 0.38) + (ice ? 0 : (R0(k * 7 + q + 40) - 0.5) * 7), (L[q][1] + Rr[q][1]) / 2];
    const face = (side: [number, number][], a: string, b: string): void => {
      const gr = g.createLinearGradient(0, SHARD_H - tall, 0, SHARD_H);
      gr.addColorStop(0, a);
      gr.addColorStop(1, b);
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(side[0][0], side[0][1]);
      for (let q = 1; q <= m; q++) g.lineTo(side[q][0], side[q][1]);
      for (let q = m; q >= 0; q--) g.lineTo(...ridge(q));
      g.closePath();
      g.fill();
    };
    g.globalAlpha = ice ? 0.86 : 1;
    face(L, ice ? '#f2fcff' : '#b49a78', ice ? '#5fb4e4' : '#4a3828');
    face(Rr, ice ? '#a4dcf6' : '#7c6248', ice ? '#2c78b4' : '#2a1e14');
    g.globalAlpha = 1;
    g.strokeStyle = ice ? 'rgba(20,60,96,0.55)' : 'rgba(18,12,8,0.85)';
    g.lineWidth = ice ? 1.6 : 2.6;
    g.beginPath();
    L.forEach(([x, y], q) => (q === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
    [...Rr].reverse().forEach(([x, y]) => g.lineTo(x, y));
    g.stroke();
    g.strokeStyle = ice ? 'rgba(255,255,255,0.85)' : 'rgba(240,220,186,0.35)';
    g.lineWidth = ice ? 1.8 : 1.4;
    g.beginPath();
    for (let q = 0; q <= m; q++) (q === 0 ? g.moveTo(...ridge(0)) : g.lineTo(...ridge(q)));
    g.stroke();
    if (!ice) {
      // 돌결
      g.strokeStyle = 'rgba(20,13,8,0.5)';
      g.lineWidth = 1.4;
      for (let q = 0; q < 5; q++) {
        const y = SHARD_H - tall * (0.12 + 0.15 * q);
        g.beginPath();
        g.moveTo(mid + lean * 0.3 - w * 0.6 * R0(q + k), y);
        g.lineTo(mid + lean * 0.3 + w * 0.3 * R0(q + 3), y - 9 + 14 * R0(q + 6));
        g.stroke();
      }
    }
  }
  // 밑동은 바닥에 묻힌 것처럼 흐린다
  g.globalCompositeOperation = 'destination-out';
  const f = g.createLinearGradient(0, SHARD_H - 22, 0, SHARD_H);
  f.addColorStop(0, 'rgba(0,0,0,0)');
  f.addColorStop(1, 'rgba(0,0,0,0.85)');
  g.fillStyle = f;
  g.fillRect(0, SHARD_H - 22, SHARD_W, 22);
  g.globalCompositeOperation = 'source-over';
  return c;
}
/** 솟는 조각: 돌 · 얼음 · 덩굴 (k 솟은 정도 0~1) */
function shard(ctx: Ctx, p: Spot, k: number, tall: number, kind: 'rock' | 'ice' | 'vine', v: number, a: number): void {
  if (k <= 0 || a <= 0) return;
  const hh = p.unit * tall;
  const ww = (hh * SHARD_W) / SHARD_H;
  const img = shardArt(kind, Math.floor(v * 4) % 4);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.foot, ww * 0.42, ww * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  // 바닥에서 밀려 올라온다
  const src = Math.max(1, SHARD_H * k);
  ctx.drawImage(img, 0, 0, SHARD_W, src, p.x - ww / 2, p.foot - hh * k, ww, hh * k);
  ctx.restore();
}
/** 달아오른 바윗덩이 (운석) */
let boulderArt: HTMLCanvasElement | null = null;
function boulder(): HTMLCanvasElement {
  if (boulderArt !== null) return boulderArt;
  const c = document.createElement('canvas');
  c.width = c.height = 160;
  boulderArt = c;
  const g = c.getContext('2d');
  if (g === null) return c;
  const pts = Array.from({ length: 13 }, (_, k): [number, number] => {
    const a = (k / 13) * Math.PI * 2;
    const r = 60 * (0.82 + 0.3 * rnd(k + 70));
    return [80 + Math.cos(a) * r, 80 + Math.sin(a) * r];
  });
  g.beginPath();
  pts.forEach(([x, y], k) => (k === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
  g.closePath();
  g.save();
  g.clip();
  const b = g.createRadialGradient(56, 104, 6, 80, 80, 84);
  b.addColorStop(0, '#ffb04a');
  b.addColorStop(0.28, '#b8481c');
  b.addColorStop(0.62, '#4c281c');
  b.addColorStop(1, '#1c120e');
  g.fillStyle = b;
  g.fillRect(0, 0, 160, 160);
  // 울퉁불퉁한 면
  for (let k = 0; k < 26; k++) {
    const x = 24 + rnd(k + 5) * 112;
    const y = 24 + rnd(k + 55) * 112;
    const r = 6 + rnd(k + 15) * 15;
    g.fillStyle = k % 2 ? 'rgba(12,7,5,0.34)' : 'rgba(255,190,120,0.1)';
    g.beginPath();
    for (let q = 0; q < 6; q++) g.lineTo(x + Math.cos(q * 1.047) * r * (0.7 + 0.5 * rnd(k * 6 + q)), y + Math.sin(q * 1.047) * r * (0.6 + 0.4 * rnd(k * 7 + q)));
    g.fill();
  }
  // 달아오른 금
  g.lineCap = 'round';
  for (const [col, w] of [['rgba(255,96,20,0.55)', 7], ['#ff9a3a', 3], ['#ffe9a8', 1.2]] as const) {
    g.strokeStyle = col;
    g.lineWidth = w;
    for (let k = 0; k < 5; k++) {
      let x = 80;
      let y = 84;
      const a = k * 1.26 + 0.4;
      g.beginPath();
      g.moveTo(x, y);
      for (let q = 1; q < 6; q++) {
        x += Math.cos(a + (rnd(k * 9 + q) - 0.5) * 1.5) * 13;
        y += Math.sin(a + (rnd(k * 9 + q) - 0.5) * 1.5) * 13;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  }
  g.restore();
  g.strokeStyle = 'rgba(14,8,6,0.9)';
  g.lineWidth = 3;
  g.beginPath();
  pts.forEach(([x, y], k) => (k === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
  g.closePath();
  g.stroke();
  return c;
}
/** 화살 한 대: 촉이 오른쪽 (256 × 32) */
let arrowArt: HTMLCanvasElement | null = null;
function arrowPic(): HTMLCanvasElement {
  if (arrowArt !== null) return arrowArt;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 32;
  arrowArt = c;
  const g = c.getContext('2d');
  if (g === null) return c;
  const w = g.createLinearGradient(0, 13, 0, 19);
  w.addColorStop(0, '#d8b27a');
  w.addColorStop(0.5, '#8e6236');
  w.addColorStop(1, '#3c2614');
  g.fillStyle = w;
  g.fillRect(14, 13.5, 214, 5);
  // 깃
  for (const s of [-1, 1]) {
    const f = g.createLinearGradient(0, 16, 0, 16 + s * 12);
    f.addColorStop(0, '#8f8776');
    f.addColorStop(1, '#f0e8d4');
    g.fillStyle = f;
    g.beginPath();
    g.moveTo(62, 16 + s * 2);
    g.lineTo(48, 16 + s * 11);
    g.lineTo(8, 16 + s * 13);
    g.lineTo(18, 16 + s * 2);
    g.fill();
    g.strokeStyle = 'rgba(60,50,36,0.55)';
    g.lineWidth = 1;
    for (let k = 0; k < 6; k++) {
      g.beginPath();
      g.moveTo(22 + k * 6, 16 + s * 3);
      g.lineTo(15 + k * 6, 16 + s * 12);
      g.stroke();
    }
  }
  g.fillStyle = '#5a2e22';
  g.fillRect(62, 13, 7, 6);
  g.fillRect(220, 12.5, 9, 7);
  // 쇠촉
  for (const [s, col] of [[-1, '#e4ecf4'], [1, '#6c7886']] as const) {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(254, 16);
    g.lineTo(224, 16 + s * 9);
    g.lineTo(230, 16);
    g.fill();
  }
  g.strokeStyle = 'rgba(16,18,24,0.7)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(254, 16);
  g.lineTo(224, 7);
  g.lineTo(230, 16);
  g.lineTo(224, 25);
  g.closePath();
  g.stroke();
  return c;
}
/** (x, y)가 화살촉 끝 */
function arrow(ctx: Ctx, x: number, y: number, ang: number, len: number, a: number): void {
  if (a <= 0 || len < 4) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.drawImage(arrowPic(), -len, -len / 14, len, len / 7);
  ctx.restore();
}
/** 부드러운 빛기둥 */
function beam(ctx: Ctx, p: Spot, wide: number, tall: number, tone: Tone, a: number): void {
  if (a <= 0) return;
  const top = lift(p, tall);
  const N = 9;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < N; k++) {
    // 겹쳐 쌓아 가장자리로 갈수록 옅어진다
    const q = 1 - k / N;
    const w0 = wide * q;
    const g = ctx.createLinearGradient(0, top, 0, p.foot);
    g.addColorStop(0, `${tone[2]}00`);
    g.addColorStop(0.55, k < N - 3 ? tone[2] : tone[1]);
    g.addColorStop(1, k < N - 2 ? tone[1] : tone[0]);
    ctx.globalAlpha = a * 0.17;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(p.x - w0 * 0.32, top);
    ctx.lineTo(p.x + w0 * 0.32, top);
    ctx.lineTo(p.x + w0 / 2, p.foot);
    ctx.quadraticCurveTo(p.x, p.foot + w0 * 0.16, p.x - w0 / 2, p.foot);
    ctx.fill();
  }
  ctx.restore();
}
/** 번개 줄기: 모양은 처음 정한 대로 두고 흐려지기만 한다 */
function boltLine(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, w: number, tone: Tone, a: number, seed: number): void {
  if (a <= 0) return;
  const n = 9;
  const L = Math.hypot(x1 - x0, y1 - y0);
  const nx = -(y1 - y0) / Math.max(1, L);
  const ny = (x1 - x0) / Math.max(1, L);
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const k = i / n;
    const o = i === 0 || i === n ? 0 : (rnd(seed + i * 3.7) - 0.5) * L * 0.16;
    return [x0 + (x1 - x0) * k + nx * o, y0 + (y1 - y0) * k + ny * o] as const;
  });
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const [c, m, q] of [[tone[2], 5, 0.35], [tone[1], 2.4, 0.7], [tone[0], 1, 1]] as const) {
    ctx.globalAlpha = a * q;
    ctx.strokeStyle = c;
    ctx.lineWidth = w * m;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
/** 도는 무기 */
function spinner(ctx: Ctx, x: number, y: number, r: number, a: number, axe: boolean): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.42);
  ctx.rotate(a);
  ctx.strokeStyle = 'rgba(226,234,244,0.35)';
  ctx.lineWidth = r * 0.16;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.9, -2.2, 0);
  ctx.stroke();
  ctx.fillStyle = '#6a4628';
  ctx.fillRect(-r * 0.9, -r * 0.06, r * 1.4, r * 0.12);
  const g = ctx.createLinearGradient(0, -r * 0.4, 0, r * 0.4);
  g.addColorStop(0, '#f4f8fc');
  g.addColorStop(1, '#8a98a8');
  ctx.fillStyle = g;
  ctx.beginPath();
  if (axe) {
    ctx.moveTo(r * 0.3, 0);
    ctx.quadraticCurveTo(r * 0.45, -r * 0.55, r * 1.05, -r * 0.5);
    ctx.quadraticCurveTo(r * 0.85, 0, r * 1.05, r * 0.5);
    ctx.quadraticCurveTo(r * 0.45, r * 0.55, r * 0.3, 0);
  } else {
    ctx.moveTo(-r * 0.3, -r * 0.1);
    ctx.lineTo(r * 1.2, 0);
    ctx.lineTo(-r * 0.3, r * 0.1);
  }
  ctx.fill();
  ctx.restore();
}

/** 화면 아래 내 손에서 나가는 자리 (동료면 그 몸에서) */
function hand(v: CastView, f: Fx): { x: number; y: number } {
  if (f.mine) {
    f.o ??= muzzleAt();
    return { x: v.w * f.o.x, y: v.h * f.o.y };
  }
  const [x, y] = xy(f.c.from, v.width);
  const p = v.at(x, y);
  return p === null ? { x: v.w * 0.5, y: v.h * 0.9 } : { x: p.x, y: lift(p, 0.5) };
}

/** 바닥에 붙는 연출과 설치물 (서 있는 것들보다 먼저) */
export function drawCastFloor(ctx: Ctx, v: CastView, sets: readonly TurnSet[], now: number): void {
  for (const s of sets) drawSet(ctx, v, s, now);
  for (const f of casts) {
    const S = shapeOf(f.c.id);
    const tone = toneOf(f.c.id);
    const [cx, cy] = xy(f.c.center, v.width);
    const [sx, sy] = xy(f.c.land, v.width);
    const [fx, fy] = xy(f.c.from, v.width);
    if (S.kind === 'strip' || S.kind === 'cone' || S.kind === 'line' || S.kind === 'arc' || S.kind === 'half') {
      for (const i of f.c.tiles) {
        const [x, y] = xy(i, v.width);
        const d = Math.max(Math.abs(x - fx), Math.abs(y - fy));
        const u = (f.t - 110 - d * (S.kind === 'strip' ? 70 : 34)) / 420;
        if (u < 0 || u > 1) continue;
        const quake = S.kind === 'strip' && !isWeaponBlow(f.c.id);
        ctx.globalAlpha = (1 - u) * (quake ? 0.5 : 0.34);
        tile(ctx, v, i, quake ? '#241a12' : tone[1], 0.47 * (0.7 + 0.3 * ease(u)));
        ctx.globalAlpha = 1;
      }
      if (S.kind === 'cone') {
        // 앞으로 밀려 나가는 물결
        const u = (f.t - 90) / 430;
        if (u > 0 && u < 1)
          for (let k = 0; k < 3; k++) {
            const q = u - k * 0.13;
            if (q <= 0) continue;
            ctx.globalAlpha = (1 - u) * (0.85 - k * 0.24);
            ringOn(ctx, v, fx, fy, 0.5 + (S.r + 0.2) * ease(q), tone[k === 0 ? 0 : 1], 0.05 + 0.03 * k, 0.1 + 0.22 * k);
          }
        ctx.globalAlpha = 1;
      }
    } else if (S.kind === 'around') {
      const at = castHitAt(f.c, 0, v.width) - 110;
      const u = (f.t - at) / 460;
      if (u > 0 && u < 1) {
        const r = ((S.a ?? 1) + 0.55) * ease(u);
        ctx.globalAlpha = (1 - u) * (isWeaponBlow(f.c.id) ? 0.4 : 1);
        ringOn(ctx, v, sx, sy, Math.max(0.4, r), tone[1], 0.05);
        ringOn(ctx, v, sx, sy, Math.max(0.35, r * 0.8), tone[2], 0.09);
        ctx.globalAlpha = 1;
      }
    } else if (S.kind === 'blast' || S.kind === 'leap') {
      const at = castHitAt(f.c, 0, v.width);
      const u = (f.t - at) / 520;
      if (f.c.id === 'mgGravity') {
        // 가운데로 모이는 고리
        const g = cl(f.t / at);
        for (let k = 0; k < 3; k++) {
          const r = 2.4 * (1 - ((g * 1.4 + k / 3) % 1));
          if (f.t < at + 120) {
            ctx.globalAlpha = 0.5 * (1 - cl((f.t - at) / 120));
            ringOn(ctx, v, cx, cy, r, tone[1], 0.03);
          }
        }
        ctx.globalAlpha = 1;
      }
      if (u > 0 && u < 1) {
        const a = S.a ?? 1;
        ctx.globalAlpha = (1 - u) * 0.9;
        ringOn(ctx, v, cx, cy, (a + 0.55) * ease(u), tone[1], 0.05);
        ctx.globalAlpha = (1 - u) * 0.4;
        for (const i of f.c.tiles) tile(ctx, v, i, S.kind === 'leap' ? '#241a12' : tone[2]);
        ctx.globalAlpha = 1;
      } else if (u <= 0 && f.c.id === 'meteor') {
        ctx.globalAlpha = 0.25 + 0.4 * cl(f.t / at);
        for (const i of f.c.tiles) tile(ctx, v, i, '#ff5518');
        ctx.globalAlpha = 1;
      }
    } else if (S.kind === 'place') {
      const u = cl(f.t / 520);
      ctx.globalAlpha = 1 - u;
      ringOn(ctx, v, cx, cy, 0.3 + 0.7 * ease(u), tone[1], 0.03);
      ctx.globalAlpha = 1;
    }
  }
}

/** 놓인 덫 · 지뢰 · 화살비 자리 */
function drawSet(ctx: Ctx, v: CastView, s: TurnSet, now: number): void {
  const [x, y] = xy(s.at, v.width);
  const p = v.at(x, y);
  if (p === null || p.z > 9) return;
  v.clip(ctx, p.x - p.unit * 1.6, p.x + p.unit * 1.6, p.z, () => {
    if (s.kind === 'trap') {
      // 벌어진 쇠이빨
      const rx = p.unit * 0.27;
      const ry = rx * 0.34;
      const by = p.foot - p.unit * 0.02;
      ctx.lineWidth = Math.max(2, p.unit * 0.022);
      ctx.strokeStyle = '#1c1a18';
      ctx.beginPath();
      ctx.ellipse(p.x, by + 2, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#8a929c';
      ctx.beginPath();
      ctx.ellipse(p.x, by, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#c4ccd6';
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2 + 0.13;
        const tx = p.x + Math.cos(a) * rx;
        const ty = by + Math.sin(a) * ry;
        ctx.beginPath();
        ctx.moveTo(tx - p.unit * 0.018, ty);
        ctx.lineTo(tx - Math.cos(a) * p.unit * 0.03, ty - p.unit * 0.07);
        ctx.lineTo(tx + p.unit * 0.018, ty);
        ctx.fill();
      }
      ctx.fillStyle = '#4a4f56';
      ctx.beginPath();
      ctx.ellipse(p.x, by, rx * 0.3, ry * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.kind === 'mine') {
      const beat = 0.62 + 0.18 * Math.sin(now / 520);
      ctx.globalAlpha = beat;
      ringOn(ctx, v, x, y, 0.34, '#c0b0ff', 0.018);
      ringOn(ctx, v, x, y, 0.2, '#7a5cff', 0.024);
      for (let k = 0; k < 3; k++) {
        const a = now / 1600 + (k * Math.PI * 2) / 3;
        const q = v.at(x + Math.cos(a) * 0.27, y + Math.sin(a) * 0.27);
        if (q !== null) glow(ctx, q.x, lift(q, 0.05), q.unit * 0.05, TONE.arcane, beat);
      }
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, p.x, lift(p, 0.06), p.unit * 0.16, TONE.arcane, beat * 0.7);
      ctx.globalCompositeOperation = 'source-over';
    } else if (s.kind === 'sky') {
      ctx.globalAlpha = 0.75;
      ringOn(ctx, v, x, y, 1.35, '#ece0b6', 0.02);
      ringOn(ctx, v, x, y, 0.5, '#ece0b6', 0.016);
      ctx.globalAlpha = 0.16;
      for (const i of s.tiles) tile(ctx, v, i, '#ece0b6');
      ctx.globalAlpha = 1;
    }
  });
}

/** 서 있는 것들 사이에 깊이 순서로 끼워 그리는 연출 */
export function castItems(v: CastView, now: number): { z: number; draw: (ctx: Ctx) => void }[] {
  const out: { z: number; draw: (ctx: Ctx) => void }[] = [];
  const add = (x: number, y: number, wide: number, draw: (ctx: Ctx, p: Spot) => void, near = 0): void => {
    const p = v.at(x, y);
    if (p === null || p.z > 11) return;
    out.push({ z: p.z - near, draw: (ctx) => void v.clip(ctx, p.x - p.unit * wide, p.x + p.unit * wide, p.z, () => draw(ctx, p)) });
  };
  for (const f of casts) {
    const S = shapeOf(f.c.id);
    const tone = toneOf(f.c.id);
    const id = f.c.id;
    const [cx, cy] = xy(f.c.center, v.width);
    const [fx, fy] = xy(f.c.from, v.width);
    if (S.kind === 'blast') {
      const at = castHitAt(f.c, 0, v.width);
      const u = (f.t - at) / 560;
      if (u >= 0 && u < 1 && id !== 'mgGravity' && id !== 'snareArrow') add(cx, cy, 2.4, (ctx, p) => blow(ctx, p, u, isWeaponBlow(id) ? 0.1 : (S.a ?? 1), tone, f.c.center, tone === TONE.fire), 0.4);
      if (id === 'snareArrow' && u >= 0 && u < 1) for (const i of f.c.tiles) for (let k = 0; k < 2; k++) {
        const [x, y] = xy(i, v.width);
        add(x + (rnd(i + k) - 0.5) * 0.7, y + (rnd(i * 3 + k) - 0.5) * 0.7, 0.5, (ctx, p) => shard(ctx, p, Math.sin(Math.PI * Math.min(1, u * 1.15)), 0.42 + 0.2 * rnd(i + k * 7), 'vine', rnd(i * 5 + k), 1 - cl((u - 0.6) / 0.4)));
      }
      if (id === 'mgGravity' && f.t < at + 260) add(cx, cy, 1.2, (ctx, p) => {
        const g = cl(f.t / at) * (1 - cl((f.t - at) / 260));
        smoke(ctx, p.x, lift(p, 0.42), p.unit * 0.42 * g, '#0c0618', 0.95 * g);
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = tone[1];
        ctx.globalAlpha = 0.7 * g;
        ctx.lineWidth = p.unit * 0.02;
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.ellipse(p.x, lift(p, 0.42), p.unit * (0.36 + k * 0.1) * g, p.unit * 0.1 * g, 0.5 + k * 0.4 + f.t / 260, 0, 4.4);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }, 0.3);
      if (id === 'meteor' && f.t < at) add(cx, cy, 3, (ctx, p) => {
        const k = cl((f.t - 120) / (at - 120)) ** 1.7;
        const x = p.x + (1 - k) * p.unit * 1.5;
        const y = lift(p, 0.2 + (1 - k) * 2.6);
        ctx.globalCompositeOperation = 'lighter';
        for (let q = 6; q >= 0; q--) glow(ctx, x + q * p.unit * 0.16, y - q * p.unit * 0.27, p.unit * (0.42 - q * 0.035), TONE.fire, 0.55 - q * 0.06);
        ctx.globalCompositeOperation = 'source-over';
        const rr = p.unit * 0.3;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-f.t / 900);
        ctx.drawImage(boulder(), -rr, -rr, rr * 2, rr * 2);
        ctx.restore();
      }, 9);
    } else if (S.kind === 'strip' && !isWeaponBlow(id)) {
      for (const i of f.c.tiles) {
        const [x, y] = xy(i, v.width);
        const d = Math.max(Math.abs(x - fx), Math.abs(y - fy));
        const u = (f.t - 120 - d * 70) / 560;
        if (u <= 0 || u >= 1) continue;
        add(x, y, 0.8, (ctx, p) => void drawFxAt(ctx, 'fx_collapse_dust', 0.375 + u * 0.62, p.x, p.foot, p.unit * 0.95, 0.75, true), 0.1);
        for (let k = 0; k < 2; k++) add(x + (rnd(i * 3 + k) - 0.5) * 0.7, y + (rnd(i * 7 + k) - 0.5) * 0.7, 0.5, (ctx, p) => shard(ctx, p, Math.sin(Math.PI * Math.min(1, u * 1.2)), 0.34 + 0.26 * rnd(i + k * 5), 'rock', rnd(i + k), 1 - cl((u - 0.65) / 0.35)));
      }
    } else if (S.kind === 'leap') {
      const u = (f.t - castHitAt(f.c, 0, v.width) + 40) / 620;
      if (u > 0 && u < 1) for (const i of f.c.tiles) {
        const [x, y] = xy(i, v.width);
        if (i !== f.c.land) add(x, y, 0.8, (ctx, p) => void drawFxAt(ctx, 'fx_collapse_dust', 0.375 + u * 0.62, p.x, p.foot, p.unit * 0.62, 0.5, true));
      }
    } else if (id === 'frostNova' || id === 'frostLance') {
      for (const i of f.c.hits) {
        const [x, y] = xy(i, v.width);
        const u = (f.t - castHitAt(f.c, 0, v.width) + 60) / 620;
        if (u > 0 && u < 1) add(x, y, 1, (ctx, p) => void drawFxAt(ctx, 'fx_ice', u, p.x, p.foot, p.unit * 0.95, 0.85, true), 0.3);
      }
      for (const i of f.c.tiles) {
        const [x, y] = xy(i, v.width);
        const d = Math.max(Math.abs(x - fx), Math.abs(y - fy));
        const u = (f.t - (id === 'frostNova' ? 130 + d * 60 : 160 + d * 34)) / 760;
        if (u <= 0 || u >= 1) continue;
        for (let k = 0; k < 2; k++) add(x + (rnd(i * 3 + k) - 0.5) * 0.75, y + (rnd(i * 7 + k) - 0.5) * 0.75, 0.5, (ctx, p) => shard(ctx, p, ease(cl(u * 5)), 0.26 + 0.3 * rnd(i + k * 5), 'ice', rnd(i + k), 0.95 * (1 - cl((u - 0.45) / 0.55))));
      }
    } else if (S.kind === 'cross') {
      const u = (f.t - 150) / 520;
      if (u > 0 && u < 1) for (const i of f.c.tiles) {
        const [x, y] = xy(i, v.width);
        const main = i === f.c.center;
        add(x, y, 0.5, (ctx, p) => {
          if (id !== 'judgment') {
            blow(ctx, p, u, -0.3, tone, i, false);
            return;
          }
          const art = drawFxAt(ctx, 'fx_levelup', 0.375 + u * 0.62, p.x, p.foot, p.unit * (main ? 1.5 : 0.85), main ? 0.85 : 0.6, true);
          beam(ctx, p, p.unit * (main ? 0.5 : 0.3) * (1 - 0.45 * u), main ? 1.6 : 0.9, tone, (1 - u) * (art ? 0.26 : 0.6));
        }, 0.2);
      }
    }
    if ((id === 'swSwordThrow' || id === 'axBoomerang') && f.t < 520) {
      const [ex, ey] = xy(f.c.center, v.width);
      const k = cl(f.t / 460);
      add(fx + (ex - fx) * k, fy + (ey - fy) * k, 0.6, (ctx, p) => spinner(ctx, p.x, lift(p, 0.45), p.unit * 0.24, f.t / 42, id === 'axBoomerang'));
    }
  }
  for (const b of bursts) {
    const [x, y] = xy(b.at, v.width);
    const u = b.t / 620;
    if (b.kind === 'toss') {
      // 걷어 낸 몸이 포물선을 그리며 날아간다
      const k = cl(b.t / 380);
      if (b.t > 470 || b.from === undefined) continue;
      const [sx, sy] = xy(b.from, v.width);
      add(sx + (x - sx) * k, sy + (y - sy) * k, 0.6, (ctx, p) => {
        const r = p.unit * (0.17 + 0.05 * Math.sin(b.t / 30));
        const cy = lift(p, 0.3 + 0.75 * Math.sin(Math.PI * k));
        const g = ctx.createRadialGradient(p.x - r * 0.3, cy - r * 0.35, r * 0.1, p.x, cy, r);
        g.addColorStop(0, '#fff0b0');
        g.addColorStop(0.45, '#f0a030');
        g.addColorStop(1, '#6a3a10');
        ctx.globalAlpha = 1 - cl((b.t - 380) / 90);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(p.x, cy, r * 1.08, r * 0.92, b.t / 90, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }, 0.3);
    } else if (b.kind === 'pact' && u < 1) add(x, y, 1.5, (ctx, p) => blow(ctx, p, u, b.hue === 'force' ? 0.1 : 0.45, HUE[b.hue ?? 'force'], b.at, b.hue === 'fire'), 0.4);
    else if (b.kind === 'mine' && u < 1) add(x, y, 2.2, (ctx, p) => blow(ctx, p, u, 1, TONE.arcane, b.at, false), 0.4);
    else if (b.kind === 'trap' && b.t < 700) add(x, y, 0.7, (ctx, p) => {
      // 이빨이 다물린다
      const k = ease(cl(b.t / 110));
      ctx.globalAlpha = 1 - cl((b.t - 420) / 280);
      ctx.strokeStyle = '#aeb8c4';
      ctx.lineWidth = p.unit * 0.03;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(p.x + s * p.unit * 0.24 * (1 - k), p.foot - p.unit * 0.05, p.unit * 0.24, p.unit * (0.08 + 0.22 * k), 0, s < 0 ? Math.PI * 0.6 : -Math.PI * 0.4, s < 0 ? Math.PI * 1.4 : Math.PI * 0.4);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }, 0.2);
    else if (b.kind === 'sky' && b.t < 760) b.tiles.forEach((i, q) => {
      const [tx, ty] = xy(i, v.width);
      for (let k = 0; k < 2; k++) {
        const at = q * 22 + k * 90;
        const fall = cl((b.t - at) / 150);
        if (b.t < at) continue;
        add(tx + (rnd(i + k) - 0.5) * 0.7, ty + (rnd(i * 5 + k) - 0.5) * 0.7, 0.4, (ctx, p) => {
          if (p.unit > v.h * 1.05) return; // 코앞에 꽂히는 것은 화면을 가려서 그리지 않는다
          const yy = lift(p, 0.14 + (1 - fall) * 2.4);
          arrow(ctx, p.x, yy, Math.PI / 2 + 0.16, p.unit * 0.62, 1 - cl((b.t - at - 380) / 260));
        });
      }
    });
    else if (b.kind === 'axe' && b.t < 460) {
      const far = b.tiles[b.tiles.length - 1] ?? b.at;
      const near = b.tiles[0] ?? b.at;
      const [ax, ay] = xy(far, v.width);
      const [nx, ny] = xy(near, v.width);
      const k = cl(b.t / 420);
      add(ax + (nx - ax) * k, ay + (ny - ay) * k, 0.6, (ctx, p) => spinner(ctx, p.x, lift(p, 0.45), p.unit * 0.24, -b.t / 42, true));
    }
  }
  void now;
  return out;
}

/** 모든 것 위에: 날아가는 것 · 번개 · 휩쓰는 호 · 달리는 느낌 */
export function drawCastFront(ctx: Ctx, v: CastView, soft: boolean, now: number): void {
  for (const f of casts) {
    const S = shapeOf(f.c.id);
    const id = f.c.id;
    const tone = toneOf(id);
    const from = hand(v, f);
    const [cx, cy] = xy(f.c.center, v.width);
    const mid = (i: number, k = 0.45): { x: number; y: number; unit: number } | null => {
      const [x, y] = xy(i, v.width);
      const p = v.at(x, y);
      return p === null ? null : { x: p.x, y: lift(p, k), unit: p.unit };
    };
    if (S.kind === 'blast' && id !== 'meteor' && id !== 'mgGravity') {
      const at = castHitAt(f.c, 0, v.width);
      const p = v.at(cx, cy);
      if (p !== null && f.t < at) {
        const k = cl(f.t / at);
        const arc = id === 'curvedShot' || id === 'snareArrow' ? Math.sin(Math.PI * k) * v.h * 0.26 : 0;
        const x = from.x + (p.x - from.x) * ease(k);
        const y = from.y + (lift(p, 0.36) - from.y) * ease(k) - arc;
        if (tone === TONE.fire) drawFire(ctx, x, y + v.h * 0.05 * (1.5 - k), v.h * 0.16 * (1.3 - k * 0.75), now, 3);
        const shot = id === 'curvedShot' || id === 'snareArrow';
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, x, y, v.h * 0.12 * (1.25 - k * 0.8), tone, shot ? 0.35 : 0.95);
        ctx.globalCompositeOperation = 'source-over';
        if (shot) {
          const k1 = Math.min(1, k + 0.04);
          const y1 = from.y + (lift(p, 0.36) - from.y) * ease(k1) - Math.sin(Math.PI * k1) * v.h * 0.26;
          arrow(ctx, x, y, Math.atan2(y1 - y, (p.x - from.x) * (ease(k1) - ease(k)) || 0.01), v.h * 0.4 * (1 - k * 0.72), 1);
        }
      }
    } else if (S.kind === 'chain') {
      let last = from as { x: number; y: number } | null;
      f.c.hits.forEach((i, k) => {
        const p = mid(i, 0.5);
        if (tone === TONE.arrow) {
          // 맞고 튕겨 나가는 화살
          const q = (f.t - 40 - k * 95) / 130;
          if (p !== null && last !== null && q >= 0 && q <= 1) {
            const x = last.x + (p.x - last.x) * ease(q);
            const y = last.y + (p.y - last.y) * ease(q);
            streak(ctx, last.x + (x - last.x) * 0.6, last.y + (y - last.y) * 0.6, x, y, v.h * 0.003, tone, 0.5);
            arrow(ctx, x, y, Math.atan2(p.y - last.y, p.x - last.x), v.h * (k === 0 ? 0.4 * (1 - q * 0.68) : 0.14), 1);
          }
          last = p;
          return;
        }
        const a = 1 - cl((f.t - 120 - k * 95) / 420);
        if (p !== null && last !== null && f.t > 110 + k * 95) boltLine(ctx, last.x, last.y, p.x, p.y, v.h * 0.004, tone, a, i + k * 13);
        last = p;
      });
    } else if (id === 'thunderbolt') {
      const p = mid(f.c.center, 0);
      const a = 1 - cl((f.t - 140) / 480);
      if (p !== null && f.t > 130) {
        boltLine(ctx, p.x + p.unit * 0.3, -v.h * 0.05, p.x, p.y, v.h * 0.008, tone, a, f.c.center);
        boltLine(ctx, p.x - p.unit * 0.12, -v.h * 0.05, p.x, p.y - p.unit * 0.3, v.h * 0.004, tone, a * 0.7, f.c.center + 31);
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, p.x, p.y - p.unit * 0.1, p.unit * 0.6, tone, a * 0.45);
        ctx.globalCompositeOperation = 'source-over';
        drawFxAt(ctx, 'fx_bolt', (f.t - 130) / 420, p.x, p.y, p.unit * 1.1, 0.9, true);
      }
    } else if (S.kind === 'spread' && S.r > 1) {
      const n = S.n ?? 3;
      for (let k = 0; k < n; k++) {
        const p = mid(f.c.hits[k % Math.max(1, f.c.hits.length)] ?? f.c.center);
        const u = (f.t - 40 - k * 95) / 130;
        if (p === null || u < 0 || u > 1) continue;
        const q = ease(u);
        const bow = (k % 2 ? 1 : -1) * (0.4 + 0.3 * k) * Math.sin(Math.PI * q) * v.h * 0.08;
        const x = from.x + (p.x - from.x) * q + bow;
        const y = from.y + (p.y - from.y) * q - Math.abs(bow) * 0.5;
        if (tone === TONE.arcane) {
          ctx.globalCompositeOperation = 'lighter';
          glow(ctx, x, y, v.h * 0.07 * (1.2 - q * 0.6), tone, 1);
          ctx.globalCompositeOperation = 'source-over';
        } else {
          streak(ctx, from.x + (x - from.x) * 0.72, from.y + (y - from.y) * 0.72, x, y, v.h * 0.004 * (1.3 - q), tone, 0.6);
          arrow(ctx, x, y, Math.atan2(p.y - from.y, p.x - from.x), v.h * 0.36 * (1 - q * 0.68), 1);
        }
      }
    } else if (S.kind === 'line' && S.r > 2 && id !== 'swSwordThrow' && id !== 'axBoomerang') {
      // 끝까지 꿰뚫는 화살 · 얼음 창: 길을 따라 빛줄기가 남는다
      const p = mid(f.c.center, 0.42);
      const a = 1 - cl((f.t - 170) / 420);
      if (p !== null && f.t > 60) {
        const q = ease(cl((f.t - 60) / 150));
        const x = from.x + (p.x - from.x) * q;
        const y = from.y + (p.y - from.y) * q;
        // 빛줄기는 손에서 멀어질수록 가늘어진다
        streak(ctx, from.x + (x - from.x) * 0.45 * q, from.y + (y - from.y) * 0.45 * q, x, y, v.h * (id === 'piercingSnipe' ? 0.006 : 0.004), tone, a * 0.7);
        if (tone === TONE.arrow && q < 1) arrow(ctx, x, y, Math.atan2(p.y - from.y, p.x - from.x), v.h * 0.42 * (1 - q * 0.7), 1);
      }
    }
    if (!f.mine) continue;
    if (S.kind === 'pass') {
      // 지나치며 화면을 가로지르는 한 줄기 (다른 베기는 무기가 지나간 자리로 보인다)
      const u = (f.t - 90) / 330;
      if (u > 0 && u < 1) {
        const y = v.h * 0.47;
        const sweep = ease(cl(u * 1.5));
        const wide = v.w * 0.56;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const [c, th, q] of [[tone[2], 0.05, 0.4], [tone[1], 0.026, 0.7], [tone[0], 0.01, 0.9]] as const) {
          ctx.globalAlpha = (1 - u) * q * (soft ? 0.6 : 1);
          ctx.fillStyle = c;
          ctx.beginPath();
          const x0 = v.w / 2 - wide;
          const x1 = v.w / 2 - wide + wide * 2 * sweep;
          const dip = 0.01;
          ctx.moveTo(x0, y);
          ctx.quadraticCurveTo((x0 + x1) / 2, y + v.h * (dip + th * 1.6), x1, y - v.h * 0.02);
          ctx.quadraticCurveTo((x0 + x1) / 2, y + v.h * (dip - th), x0, y);
          ctx.fill();
        }
        ctx.restore();
      }
    }
    if ((S.kind === 'dash' || S.kind === 'pass' || S.kind === 'leap') && f.c.land !== f.c.from && f.t < 320) {
      // 스쳐 지나가는 바람
      const a = Math.sin(Math.PI * cl(f.t / 320)) * (soft ? 0.25 : 0.5);
      ctx.save();
      ctx.strokeStyle = '#e8eef6';
      ctx.lineCap = 'round';
      for (let k = 0; k < 26; k++) {
        const ang = (k / 26) * Math.PI * 2 + rnd(k) * 0.2;
        const r0 = v.h * (0.42 + 0.2 * rnd(k + 9)) + f.t * 0.5;
        ctx.globalAlpha = a * (0.4 + 0.6 * rnd(k + 3));
        ctx.lineWidth = 1 + 2.4 * rnd(k + 5);
        ctx.beginPath();
        ctx.moveTo(v.w / 2 + Math.cos(ang) * r0 * 1.5, v.h * 0.46 + Math.sin(ang) * r0);
        ctx.lineTo(v.w / 2 + Math.cos(ang) * (r0 + v.h * 0.2) * 1.5, v.h * 0.46 + Math.sin(ang) * (r0 + v.h * 0.2));
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  const veil = castCam().veil;
  if (veil > 0) {
    // 그림자로 스며들었다가 나온다
    const g = ctx.createRadialGradient(v.w / 2, v.h * 0.46, v.h * 0.08, v.w / 2, v.h * 0.46, v.w * 0.62);
    g.addColorStop(0, `rgba(28,12,48,${0.62 * veil})`);
    g.addColorStop(1, `rgba(10,4,20,${0.96 * veil})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, v.w, v.h);
  }
}
function streak(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, w: number, tone: Tone, a = 1): void {
  if (a <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const [c, m, q] of [[tone[2], 4.5, 0.3], [tone[1], 2, 0.65], [tone[0], 0.8, 1]] as const) {
    ctx.globalAlpha = a * q;
    ctx.strokeStyle = c;
    ctx.lineWidth = Math.max(1, w * m);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  ctx.restore();
}

/** 닿는 순간 한 번: 불똥을 뿌리고 화면을 얼마나 흔들지 알려 준다 */
export function castImpacts(v: CastView): number {
  let shake = 0;
  for (const f of casts) {
    const S = shapeOf(f.c.id);
    if (f.hit || f.t < castHitAt(f.c, 0, v.width)) continue;
    f.hit = true;
    const tone = toneOf(f.c.id);
    const [x, y] = xy(f.c.center, v.width);
    const p = v.at(x, y);
    if (p !== null && (S.kind === 'blast' || S.kind === 'leap' || S.kind === 'cross')) spray(p.x / v.w, lift(p, 0.3) / v.h, -Math.PI / 2, 1.7, S.a === 2 ? 34 : 20, tone[1], tone[2], 1.05);
    const big = f.c.id === 'meteor' ? 11 : isWeaponBlow(f.c.id) ? (S.kind === 'strip' || S.kind === 'blast' ? 2 : 0) : S.kind === 'strip' || S.kind === 'leap' ? 7 : S.kind === 'blast' || S.kind === 'dash' ? 4 : 0;
    shake = Math.max(shake, f.mine ? big : big * 0.5);
  }
  for (const b of bursts) {
    if (b.hit) continue;
    b.hit = true;
    const [x, y] = xy(b.at, v.width);
    const p = v.at(x, y);
    if (p === null || b.kind === 'axe' || b.kind === 'toss') continue;
    const tone = b.kind === 'pact' ? HUE[b.hue ?? 'force'] : b.kind === 'mine' ? TONE.arcane : b.kind === 'sky' ? TONE.arrow : TONE.steel;
    spray(p.x / v.w, lift(p, 0.2) / v.h, -Math.PI / 2, 1.5, b.kind === 'trap' ? 10 : 22, tone[1], tone[2], 0.95);
    shake = Math.max(shake, b.kind === 'mine' ? 5 : b.kind === 'pact' ? 3 : 2);
  }
  return shake;
}
