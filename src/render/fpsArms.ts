// 손에 든 무기의 몸짓 (v7.9): 무기를 납작한 그림으로 돌리지 않고, 눈앞의 공간에서 휘두른다.
// 손 자리와 날이 향하는 곳을 시간표(몸짓)로 정하고, 날을 잘게 나눠 원근대로 그린다. 맞는 때는 HIT.
import type { SkillId, WeaponId } from '../sim/data';
import type { SwingKind } from './impact';
import { UI } from './layout';
import { propImage } from './props';

type Ctx = CanvasRenderingContext2D;

/** x · y: 손 자리 (화면 비율) · z: 눈에서 먼 정도 (1이 보통) · a: 날이 향하는 쪽 (도, 0은 위 · 시계 방향) · d: 앞으로 기운 정도 (0은 화면과 나란히, 90은 똑바로 앞) · f: 날을 비튼 정도 */
export interface Pose { x: number; y: number; z: number; a: number; d: number; f: number }
type Key = readonly [t: number, x: number, y: number, z: number, a: number, d: number, f: number, cut?: true];

/** 몸짓의 시간표에서 닿는 때 (ms) */
const HIT = 170;

interface MoveDef {
  keys: readonly Key[];
  /** 다시 제자리로 돌아오는 때 */
  end: number;
  /** 휘두른 뒤 아래로 내렸다가 다시 든다 */
  dip?: true;
  /** 몸에 남는 자국의 각도 (라디안) · 적이 밀리는 쪽 */
  ang: number;
  push: number;
  /** 궤적을 남기는 때 */
  trail?: readonly [number, number];
  /** 손을 떠났다가 돌아온다 */
  gone?: readonly [number, number];
}

const MOVES = {
  // ---- 베기
  slashR: { keys: [[96, 0.9, 0.6, 0.86, 58, -6, 24], [HIT, 0.62, 0.77, 1, -14, 38, 30], [226, 0.32, 0.94, 0.93, -98, 22, 20], [300, 0.27, 1.06, 0.9, -118, 6, 10]], end: 600, dip: true, ang: 2.45, push: -1, trail: [96, 250] },
  slashL: { keys: [[100, 0.3, 0.86, 0.86, -84, 0, 20], [HIT, 0.54, 0.78, 1, -6, 40, 20], [228, 0.9, 0.7, 0.95, 78, 24, 16], [310, 0.99, 0.72, 0.9, 98, 4, 10]], end: 590, ang: 0.2, push: 1, trail: [100, 250] },
  rise: { keys: [[100, 0.84, 1.08, 0.9, 118, 10, 30], [HIT, 0.62, 0.84, 1, 22, 40, 30], [232, 0.44, 0.56, 0.98, -44, 22, 20], [315, 0.4, 0.5, 0.94, -62, 0, 10]], end: 620, dip: true, ang: 0.72, push: -1, trail: [104, 255] },
  over: { keys: [[104, 0.7, 0.4, 0.8, 30, -40, 14], [HIT, 0.58, 0.62, 0.98, 4, 50, 20], [222, 0.5, 0.86, 1.04, -24, 112, 16], [320, 0.48, 0.96, 1.02, -30, 122, 10]], end: 640, dip: true, ang: 1.62, push: 0, trail: [110, 240] },
  wideR: { keys: [[108, 1.0, 0.7, 0.86, 88, -8, 6], [HIT, 0.64, 0.79, 0.98, 0, 52, 10], [236, 0.28, 0.76, 0.9, -92, 14, 4], [330, 0.14, 0.86, 0.86, -116, -6, 4]], end: 660, dip: true, ang: 3.02, push: -1, trail: [104, 275] },
  wideL: { keys: [[108, 0.16, 0.78, 0.86, -94, -4, 6], [HIT, 0.5, 0.79, 0.98, -2, 52, 10], [236, 0.94, 0.72, 0.9, 90, 14, 4], [330, 1.06, 0.82, 0.86, 110, -6, 4]], end: 630, ang: 0.1, push: 1, trail: [104, 275] },
  stab: { keys: [[104, 0.84, 0.96, 0.7, -8, 50, 40], [HIT, 0.6, 0.72, 1.3, -40, 70, 40], [245, 0.585, 0.71, 1.36, -40, 71, 40], [330, 0.68, 0.84, 1.08, -18, 56, 34]], end: 540, ang: -0.5, push: 1 },
  stabLow: { keys: [[104, 0.7, 1.1, 0.72, -8, 56, 60], [HIT, 0.53, 0.86, 1.28, -6, 62, 60], [240, 0.52, 0.84, 1.34, -6, 63, 60], [330, 0.66, 0.92, 1.08, -4, 52, 40]], end: 540, ang: -1.2, push: -1 },
  // ---- 찍기
  hewR: { keys: [[108, 0.88, 0.5, 0.82, 40, -40, 20], [HIT, 0.66, 0.68, 1, -10, 50, 20], [226, 0.42, 0.9, 1, -46, 104, 16], [330, 0.36, 1.02, 0.96, -54, 116, 10]], end: 680, dip: true, ang: 2.15, push: -1, trail: [112, 250] },
  hewL: { keys: [[112, 0.36, 0.52, 0.82, -46, -38, 20], [HIT, 0.52, 0.68, 1, 2, 52, 20], [230, 0.76, 0.92, 1, 44, 106, 16], [330, 0.82, 1.02, 0.96, 52, 116, 10]], end: 640, ang: 1.0, push: 1, trail: [114, 254] },
  slam: { keys: [[112, 0.62, 0.3, 0.76, 18, -58, 10], [HIT, 0.56, 0.6, 0.98, 2, 54, 14], [214, 0.52, 0.9, 1.08, -12, 122, 12], [420, 0.51, 0.95, 1.06, -14, 126, 10]], end: 760, dip: true, ang: 1.57, push: 0, trail: [116, 232] },
  /** 한 바퀴: 왼쪽으로 나갔다가 오른쪽에서 다시 들어온다 */
  spin: { keys: [[100, 1.0, 0.74, 0.86, 92, -10, 6], [HIT, 0.6, 0.78, 0.98, 0, 54, 8], [222, 0.04, 0.76, 0.86, -104, 0, 4], [236, 1.1, 0.72, 0.86, 104, 0, 4, true], [296, 0.58, 0.8, 0.98, -4, 54, 8], [356, 0.12, 0.86, 0.88, -104, 0, 4]], end: 720, dip: true, ang: 3.05, push: -1, trail: [96, 380] },
  // ---- 단검
  cutR: { keys: [[84, 0.84, 0.66, 0.9, 52, 6, 30], [HIT, 0.61, 0.73, 1.1, -20, 36, 30], [212, 0.44, 0.84, 1.06, -86, 26, 20], [280, 0.4, 0.92, 1, -100, 10, 16]], end: 500, dip: true, ang: 2.5, push: -1, trail: [90, 232] },
  cutL: { keys: [[84, 0.42, 0.8, 0.9, -76, 8, 24], [HIT, 0.57, 0.73, 1.1, -8, 36, 24], [212, 0.8, 0.64, 1.06, 62, 26, 20], [280, 0.86, 0.66, 1, 78, 10, 16]], end: 480, ang: 0.35, push: 1, trail: [90, 232] },
  /** 거꾸로 쥐고 위에서 내리꽂는다 */
  plunge: { keys: [[100, 0.7, 0.3, 0.8, 188, 0, 20], [HIT, 0.56, 0.44, 1, 196, 26, 20], [240, 0.54, 0.52, 1.04, 198, 30, 20], [320, 0.6, 0.8, 1, 180, 20, 20]], end: 600, dip: true, ang: 1.5, push: 0, trail: [104, 200] },
  gut: { keys: [[96, 0.7, 1.08, 0.86, 10, 66, 60], [HIT, 0.55, 0.82, 1.26, -14, 60, 60], [226, 0.52, 0.58, 1.12, -30, 20, 40], [300, 0.52, 0.56, 1.06, -36, 8, 40]], end: 560, dip: true, ang: 1.2, push: 1, trail: [110, 240] },
  /** 허리에서 뽑아 한 번에 긋는다 */
  draw: { keys: [[60, 0.3, 0.98, 0.8, -112, -4, 20], [128, 0.27, 0.98, 0.8, -114, -4, 20], [HIT, 0.52, 0.82, 0.98, -8, 46, 14], [206, 0.98, 0.6, 0.9, 88, 10, 8], [400, 1.02, 0.6, 0.88, 96, 2, 8]], end: 720, ang: 0.28, push: 1, trail: [128, 250] },
  toss: { keys: [[100, 0.82, 0.44, 0.84, 34, -44, 20], [HIT, 0.58, 0.62, 1.2, -6, 66, 20], [240, 0.52, 0.86, 1.1, -10, 96, 20]], end: 860, dip: true, ang: 1.6, push: 0, gone: [150, 620] },
  // ---- 활 · 석궁
  shoot: { keys: [[90, 0.6, 0.66, 1, 7, 0, -58], [150, 0.6, 0.66, 1, 7, 0, -58], [186, 0.605, 0.685, 0.94, 12, 14, -58], [300, 0.61, 0.69, 0.97, 10, 6, -58]], end: 560, ang: -0.5, push: 1 },
  shootFlat: { keys: [[90, 0.58, 0.76, 1, 66, 4, -58], [150, 0.58, 0.76, 1, 66, 4, -58], [186, 0.59, 0.8, 0.94, 72, 14, -58], [300, 0.6, 0.8, 0.97, 70, 6, -58]], end: 580, ang: -0.5, push: 1 },
  shootHigh: { keys: [[90, 0.6, 0.6, 1, -10, -26, -58], [150, 0.6, 0.58, 1, -10, -30, -58], [186, 0.605, 0.62, 0.94, -6, -14, -58], [300, 0.61, 0.62, 0.97, -6, -18, -58]], end: 600, ang: 1.57, push: 0 },
  bolt: { keys: [[90, 0.56, 0.86, 1, -7, 74, 0], [150, 0.56, 0.86, 1, -7, 74, 0], [186, 0.575, 0.84, 0.78, -5, 58, 0], [300, 0.57, 0.88, 0.9, -6, 68, 0]], end: 560, ang: -0.5, push: 1 },
  // ---- 지팡이 · 마법봉 · 책
  jut: { keys: [[96, 0.82, 0.92, 0.84, 18, -16, 0], [HIT, 0.64, 0.84, 1.24, -14, 56, 0], [270, 0.64, 0.84, 1.24, -14, 56, 0]], end: 560, ang: -0.5, push: 1 },
  wave: { keys: [[96, 0.9, 0.86, 0.94, 56, 6, 0], [HIT, 0.66, 0.84, 1.06, -8, 40, 0], [240, 0.46, 0.92, 1, -52, 24, 0], [310, 0.46, 0.96, 1, -54, 20, 0]], end: 580, ang: 2.6, push: -1, trail: [100, 262] },
  waveL: { keys: [[96, 0.46, 0.94, 0.94, -52, 6, 0], [HIT, 0.62, 0.84, 1.06, -6, 40, 0], [240, 0.86, 0.88, 1, 42, 24, 0], [310, 0.88, 0.9, 1, 46, 20, 0]], end: 560, ang: 0.4, push: 1, trail: [100, 262] },
  /** 높이 들었다가 바닥을 찍는다 */
  stamp: { keys: [[110, 0.66, 0.56, 1, 6, -14, 0], [HIT, 0.66, 0.84, 1, 0, 6, 0], [330, 0.66, 0.85, 1, 0, 6, 0]], end: 660, ang: 1.57, push: 0 },
  lift: { keys: [[110, 0.68, 0.7, 1, -6, -12, 0], [HIT, 0.67, 0.62, 1.02, -8, -8, 0], [360, 0.67, 0.64, 1.02, -8, -8, 0]], end: 660, ang: -0.5, push: 1 },
  flick: { keys: [[90, 0.86, 0.7, 0.9, 46, -12, 0], [HIT, 0.64, 0.76, 1.2, -18, 60, 0], [230, 0.62, 0.8, 1.2, -26, 66, 0]], end: 500, ang: -0.5, push: 1, trail: [96, 220] },
  flickL: { keys: [[90, 0.5, 0.78, 0.9, -56, -6, 0], [HIT, 0.6, 0.74, 1.2, -4, 60, 0], [230, 0.7, 0.78, 1.2, 14, 62, 0]], end: 500, ang: -0.5, push: 1, trail: [96, 220] },
  page: { keys: [[100, 0.72, 0.86, 0.96, 8, -10, 0], [HIT, 0.6, 0.72, 0.92, -6, 24, 0], [290, 0.6, 0.72, 0.92, -6, 24, 0]], end: 580, ang: -0.5, push: 1 },
  /** 방패로 민다: 무기는 몸 쪽으로 당긴다 */
  bash: { keys: [[100, 0.86, 1.04, 0.96, 20, 20, 24], [HIT, 0.9, 1.12, 0.96, 26, 20, 24], [280, 0.9, 1.12, 0.96, 26, 20, 24]], end: 540, ang: 0, push: 1 },
} as const satisfies Record<string, MoveDef>;
export type Move = keyof typeof MOVES;
const def = (m: Move): MoveDef => MOVES[m];
export const cutAngle = (m: Move): number => def(m).ang;
export const cutPush = (m: Move): number => def(m).push;
/** 몸에 남는 자국: 찌른 것은 찌른 자국, 벤 것은 벤 자국 */
export const cutKind = (m: Move, base: SwingKind): SwingKind =>
  base === 'shot' || base === 'cast' ? base : m === 'stab' || m === 'stabLow' || m === 'plunge' || m === 'bash' || m === 'toss' ? 'thrust' : base === 'thrust' ? 'slash' : base;
/** 마무리 패턴에서 그은 방향에 맞는 몸짓 (라디안, 0은 오른쪽) */
export const moveAlong = (ang: number): Move => (Math.sin(ang) > 0.82 ? 'over' : Math.sin(ang) < -0.6 ? 'rise' : Math.cos(ang) < 0 ? 'slashR' : 'slashL');

// ---- 무기마다 쥐는 법 -------------------------------------------------------------

type Grip = 'one' | 'two' | 'bow' | 'bolt' | 'book';
interface Hold {
  /** 화면 높이에 견준 길이 · 아래 끝에서 손까지 · 뒷손까지 (두 손 무기) */
  len: number;
  at: number;
  back?: number;
  grip: Grip;
  rest: Pose;
  /** 이어서 휘두를 때의 차례 */
  combo: readonly Move[];
  /** 궤적이 남는 날의 범위와 빛깔 */
  edge: readonly [number, number];
  /** 그림에서 손잡이가 가운데에서 비켜난 정도 (폭에 견준 값) */
  ox?: number;
  glow: string;
  /** 끝에 마력이 맺힌다 */
  tip?: string;
}
const P = (x: number, y: number, z: number, a: number, d: number, f: number): Pose => ({ x, y, z, a, d, f });
const SWORD = P(0.76, 0.93, 1, 8, 34, 26);
const GREAT = P(0.7, 0.89, 1, 15, 26, 22);
const KNIFE = P(0.74, 0.88, 1, -8, 46, 30);
const STAFF = P(0.76, 0.93, 1, 3, 18, 0);
const WAND = P(0.76, 0.9, 1, 2, 36, 0);
const BOW = P(0.75, 0.86, 1.02, 7, 6, -24);
const BOOK = P(0.71, 0.95, 1.06, 8, 6, 0);
const ONE: Pick<Hold, 'at' | 'grip' | 'edge' | 'glow'> = { at: 0.21, grip: 'one', edge: [0.42, 0.98], glow: '#ffe9c4' };
const HOLDS: Partial<Record<WeaponId, Hold>> = {
  longsword: { ...ONE, len: 0.92, rest: SWORD, combo: ['slashR', 'slashL', 'over', 'rise'] },
  shortsword: { ...ONE, len: 0.72, rest: SWORD, combo: ['cutR', 'cutL', 'rise', 'stab'] },
  broadsword: { ...ONE, len: 0.92, rest: SWORD, combo: ['wideR', 'wideL', 'slashR', 'wideL'] },
  falchion: { ...ONE, len: 0.84, rest: SWORD, combo: ['hewR', 'slashL', 'slashR', 'rise'] },
  zweihander: { ...ONE, at: 0.26, back: 0.14, len: 1.14, grip: 'two', rest: GREAT, combo: ['over', 'wideL', 'hewR', 'rise'] },
  rapier: { ...ONE, at: 0.16, len: 0.96, rest: P(0.75, 0.92, 1, -4, 48, 40), combo: ['stab', 'stabLow', 'cutL', 'stab'] },
  bossKingSword: { ...ONE, len: 1, rest: SWORD, combo: ['wideR', 'wideL', 'over', 'rise'], glow: '#ffe08a' },
  bossMalokBlade: { ...ONE, len: 1.02, rest: SWORD, combo: ['hewR', 'wideL', 'over', 'rise'], glow: '#ff9a4a' },
  greataxe: { len: 1.04, at: 0.36, back: 0.14, grip: 'two', rest: GREAT, combo: ['spin', 'wideL', 'hewR', 'spin'], edge: [0.74, 1], glow: '#ffdcae' },
  bossGolemAxe: { len: 1.08, at: 0.36, back: 0.14, grip: 'two', rest: GREAT, combo: ['spin', 'hewL', 'wideR', 'spin'], edge: [0.74, 1], glow: '#ffc27a' },
  handaxe: { len: 0.8, at: 0.2, ox: -0.18, grip: 'one', rest: SWORD, combo: ['hewR', 'hewL', 'over', 'rise'], edge: [0.72, 1], glow: '#ffdcae' },
  dagger: { ...ONE, at: 0.24, len: 0.56, rest: KNIFE, combo: ['stab', 'cutL', 'cutR', 'gut'], glow: '#d8f0ff' },
  stiletto: { ...ONE, at: 0.24, len: 0.56, rest: KNIFE, combo: ['stab', 'plunge', 'stabLow', 'gut'], glow: '#d8f0ff' },
  bossVladDagger: { ...ONE, at: 0.24, len: 0.6, rest: KNIFE, combo: ['cutR', 'cutL', 'stab', 'gut', 'plunge'], glow: '#ff8a8a' },
  shortbow: { len: 0.86, at: 0.5, ox: -0.1, grip: 'bow', rest: BOW, combo: ['shoot'], edge: [0, 0], glow: '#ffe9b8' },
  recurveBow: { len: 0.9, at: 0.5, ox: -0.1, grip: 'bow', rest: BOW, combo: ['shoot'], edge: [0, 0], glow: '#ffe9b8' },
  longbow: { len: 1.1, at: 0.5, ox: -0.1, grip: 'bow', rest: BOW, combo: ['shoot'], edge: [0, 0], glow: '#ffe9b8' },
  bossVladBow: { len: 1.02, at: 0.5, ox: -0.1, grip: 'bow', rest: BOW, combo: ['shoot'], edge: [0, 0], glow: '#ff9a9a' },
  crossbow: { len: 0.86, at: 0.26, grip: 'bolt', rest: P(0.71, 0.98, 1, -4, 58, 0), combo: ['bolt'], edge: [0, 0], glow: '#ffe9b8' },
  staff: { len: 1.24, at: 0.44, grip: 'one', rest: STAFF, combo: ['jut', 'wave', 'waveL'], edge: [0.86, 1], glow: '#ffd890', tip: '#ffd070' },
  crystalStaff: { len: 1.24, at: 0.44, grip: 'one', rest: STAFF, combo: ['jut', 'waveL', 'jut'], edge: [0.86, 1], glow: '#a8d8ff', tip: '#8fc8ff' },
  runicStaff: { len: 1.24, at: 0.44, grip: 'one', rest: STAFF, combo: ['wave', 'stamp', 'waveL'], edge: [0.86, 1], glow: '#b8e8e0', tip: '#a8f0e0' },
  archmageStaff: { len: 1.28, at: 0.44, grip: 'one', rest: STAFF, combo: ['lift', 'wave', 'waveL'], edge: [0.86, 1], glow: '#d8b8ff', tip: '#c89aff' },
  bossMalokStaff: { len: 1.28, at: 0.44, grip: 'one', rest: STAFF, combo: ['stamp', 'wave', 'jut'], edge: [0.86, 1], glow: '#ffb070', tip: '#ff8a3a' },
  arcaneWand: { len: 0.72, at: 0.2, grip: 'one', rest: WAND, combo: ['flick', 'flickL'], edge: [0.8, 1], glow: '#a8d0ff', tip: '#8fc0ff' },
  emberWand: { len: 0.62, at: 0.2, grip: 'one', rest: WAND, combo: ['flick', 'flickL', 'jut'], edge: [0.8, 1], glow: '#ffb070', tip: '#ff8a3a' },
  frostWand: { len: 0.72, at: 0.2, grip: 'one', rest: WAND, combo: ['flickL', 'flick', 'jut'], edge: [0.8, 1], glow: '#c8f0ff', tip: '#9ae4ff' },
  grimoire: { len: 0.56, at: 0.4, grip: 'book', rest: BOOK, combo: ['page'], edge: [0, 0], glow: '#9ad0ff', tip: '#9ad0ff' },
  ancientTome: { len: 0.56, at: 0.4, grip: 'book', rest: BOOK, combo: ['page'], edge: [0, 0], glow: '#ffd890', tip: '#ffd890' },
  bossVladTome: { len: 0.56, at: 0.4, grip: 'book', rest: BOOK, combo: ['page'], edge: [0, 0], glow: '#ff8a7a', tip: '#ff8a7a' },
};
const holdOf = (id: WeaponId): Hold => HOLDS[id] ?? (HOLDS.longsword as Hold);
const lenOf = (g: Hold): number => g.len * SIZE * stance().size;

/**
 * 화면마다 손을 두는 자리 (v7.9.1): 손과 손목이 단추와 아래 막대에 가리지 않아야 한다.
 * 휴대폰은 오른쪽 아래 단추 두 줄의 위로 들고, PC는 아래 막대의 오른쪽 틈으로 팔이 내려가게 한다.
 * x · y: 쉬는 자리를 옮기는 정도 · d: 앞으로 더 기울이기 · size: 무기와 손의 크기 · my: 휘두르는 높이 · bar: 가로로 막는 자리
 */
interface Stance { x: number; y: number; d: number; size: number; my: number; barX: number; barY: number }
const ON_PHONE: Stance = { x: -0.05, y: -0.39, d: 16, size: 0.84, my: -0.15, barX: 0.7, barY: 0.53 };
const ON_PC: Stance = { x: 0.045, y: -0.14, d: 4, size: 1, my: -0.05, barX: 0.72, barY: 0.7 };
const stance = (): Stance => (UI.touch ? ON_PHONE : ON_PC);
const restOf = (H: Hold): Pose => {
  const k = stance();
  return { ...H.rest, x: H.rest.x + k.x, y: H.rest.y + k.y, d: H.rest.d + (H.grip === 'bow' ? 0 : H.rest.d > 40 ? k.d * 0.2 : k.d) };
};

/** 제 몸짓이 있는 스킬 (여러 번 맞으면 차례로). 없으면 무기의 몸짓을 쓴다 */
const SKILL_MOVES: Partial<Record<SkillId, readonly Move[]>> = {
  advStrike: ['over'], advPebble: ['toss'],
  swOathMark: ['stab'], swSwordThrow: ['toss'], swBlockEcho: ['bash', 'slashR'], swIssen: ['draw'], swVerdict: ['slam'], swKingReturn: ['wideL', 'wideR'],
  crushingBlow: ['slam'], cleave: ['wideR'], shieldBash: ['bash'], doubleSlash: ['slashR', 'slashL'], overhead: ['over'], lunge: ['stab'], shieldCharge: ['bash'], rally: ['spin'], sweep: ['wideL'], judgment: ['slam'],
  axWhirl: ['spin'], axRend: ['spin'], axBoomerang: ['toss'], axStomp: ['slam'], axLastStand: ['slam'], axQuake: ['slam'],
  savageStrike: ['hewR'], whirlwind: ['spin'], skullCrack: ['over'], leapSmash: ['slam'], frenzyBlows: ['hewR', 'hewL', 'hewR', 'over'], decapitate: ['wideR'],
  dgVenomBurst: ['plunge'], dgPickStrike: ['cutL'], dgThroat: ['draw'], dgDanse: ['cutR', 'cutL', 'gut', 'stab'], shadowStab: ['plunge'], flurry: ['stab', 'stabLow'], venomStab: ['stabLow'], poisonDart: ['toss'], throatCut: ['draw'],
  deathDance: ['cutR', 'cutL', 'gut', 'cutL', 'plunge'],
  bwScatter: ['shootFlat'], curvedShot: ['shootHigh'], snareArrow: ['shootHigh'], backstepShot: ['shootFlat'],
  mgBrand: ['flick'], mgGravity: ['lift'], mgDetonate: ['stamp'], arcaneBlast: ['jut'], manaPulse: ['stamp'], chainLightning: ['lift'], emberBolt: ['flick', 'flickL'], frostLance: ['jut'], fireball: ['wave'],
  frostNova: ['stamp'], thunderbolt: ['lift'], arcaneBarrage: ['flick', 'flickL'], manaDrain: ['waveL'], meteor: ['lift'],
};
const BOWS: ReadonlySet<Move> = new Set(['shoot', 'shootFlat', 'shootHigh']);

/** n번째로 이어 치는 몸짓. skill이 있으면 그 스킬의 몸짓, k는 한 번에 여러 대 때릴 때의 차례 */
export function moveOf(id: WeaponId, skill: SkillId | undefined, n: number, k: number): Move {
  const h = holdOf(id);
  const own = skill === undefined ? undefined : SKILL_MOVES[skill];
  const list = own ?? h.combo;
  let m = list[(own !== undefined ? k : n + k) % list.length];
  // 활과 석궁과 책은 베거나 찌르지 않는다
  if (h.grip === 'bow') m = BOWS.has(m) ? m : 'shoot';
  else if (h.grip === 'bolt') m = 'bolt';
  else if (h.grip === 'book' && m !== 'lift') m = 'page';
  else if (BOWS.has(m) || m === 'bolt') m = h.combo[0];
  return m;
}

// ---- 시간표 풀기 -------------------------------------------------------------------

export interface Blow {
  mv: Move;
  /** 휘두르기 시작한 뒤 (ms) · 닿는 때 */
  t: number;
  hit: number;
  big: boolean;
  /** 앞 동작이 끝나기 전이면 그 자리에서 이어 간다 */
  from: Pose | null;
}
/** 닿는 때를 맞춘 시간표의 시각 */
export const beatOf = (b: Blow, t: number): number => (t <= b.hit ? (t * HIT) / b.hit : t - b.hit + HIT);
/** 제자리로 돌아오는 때 */
export const endOf = (m: Move): number => def(m).end;
export const glowOf = (id: WeaponId): string => holdOf(id).glow;
export const blowDone = (b: Blow): boolean => beatOf(b, b.t) >= def(b.mv).end;

const CH = ['x', 'y', 'z', 'a', 'd', 'f'] as const;
function sample(keys: readonly Key[], t: number): Pose {
  let i = 0;
  while (i < keys.length - 2 && t >= keys[i + 1][0]) i++;
  const A = keys[i];
  const B = keys[i + 1];
  const span = Math.max(1, B[0] - A[0]);
  const u = Math.max(0, Math.min(1, (t - A[0]) / span));
  if (B[7] === true) return pick(u < 1 ? A : B);
  const p: Pose = { x: 0, y: 0, z: 0, a: 0, d: 0, f: 0 };
  const slope = (j: number, c: number): number => {
    if (j <= 0 || j >= keys.length - 1 || keys[j][7] === true || keys[j + 1][7] === true) return 0;
    const l = (keys[j][c] as number) - (keys[j - 1][c] as number);
    const r = (keys[j + 1][c] as number) - (keys[j][c] as number);
    if (l * r <= 0) return 0;
    const ls = l / (keys[j][0] - keys[j - 1][0]);
    const rs = r / (keys[j + 1][0] - keys[j][0]);
    return Math.sign(l) * Math.min(3 * Math.min(Math.abs(ls), Math.abs(rs)), (Math.abs(ls) + Math.abs(rs)) / 2);
  };
  const u2 = u * u;
  const u3 = u2 * u;
  for (let c = 0; c < 6; c++) {
    const a = A[c + 1] as number;
    const b = B[c + 1] as number;
    p[CH[c]] = (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * span * slope(i, c + 1) + (3 * u2 - 2 * u3) * b + (u3 - u2) * span * slope(i + 1, c + 1);
  }
  return p;
}
const pick = (k: Key): Pose => ({ x: k[1], y: k[2], z: k[3], a: k[4], d: k[5], f: k[6] });
const key = (t: number, p: Pose, y = 0, cut?: true): Key => [t, p.x, p.y + y, p.z, p.a, p.d, p.f, cut];

/** 지금 손과 날의 자세 */
export function poseOf(id: WeaponId, b: Blow | null, t = b?.t ?? 0): Pose {
  const rest = restOf(holdOf(id));
  if (b === null) return rest;
  const lift = stance().my;
  const m = def(b.mv);
  const at = beatOf(b, t);
  const last = m.keys[m.keys.length - 1];
  const keys: Key[] = [key(0, b.from ?? rest), ...m.keys.map((q) => key(q[0], pick(q), lift, q[7]))];
  if (m.dip === true) {
    // 아래로 내렸다가 제자리에서 다시 든다
    const mid = last[0] + (m.end - last[0]) * 0.3;
    const low = pick(last);
    keys.push(key(mid, { ...low, y: 1.62 }), key(mid + 1, rest, 1.5 - rest.y, true));
  }
  keys.push(key(m.end, rest));
  return sample(keys, at);
}

// ---- 공간에 놓고 그리기 ---------------------------------------------------------------

type V3 = readonly [number, number, number];
const RAD = Math.PI / 180;
interface Set3 {
  w: number;
  h: number;
  /** 손 자리 · 날이 향하는 쪽 · 날의 폭 방향 */
  o: V3;
  dir: V3;
  side: V3;
}
function place(p: Pose, w: number, h: number): Set3 {
  const a = p.a * RAD;
  const d = p.d * RAD;
  const f = p.f * RAD;
  const dir: V3 = [Math.cos(d) * Math.sin(a), -Math.cos(d) * Math.cos(a), Math.sin(d)];
  const u: V3 = [Math.cos(a), Math.sin(a), 0];
  // dir과 u에 모두 직각인 쪽
  const v: V3 = [dir[1] * u[2] - dir[2] * u[1], dir[2] * u[0] - dir[0] * u[2], dir[0] * u[1] - dir[1] * u[0]];
  const c = Math.cos(f);
  const s = Math.sin(f);
  return { w, h, o: [((p.x - 0.5) * w * p.z) / h, (p.y - 0.5) * p.z, p.z], dir, side: [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s] };
}
/** 손에서 날을 따라 k, 옆으로 q 떨어진 곳이 화면의 어디인가 */
function spot(S: Set3, k: number, q: number): [number, number, number] {
  const x = S.o[0] + S.dir[0] * k + S.side[0] * q;
  const y = S.o[1] + S.dir[1] * k + S.side[1] * q;
  const z = Math.max(0.22, S.o[2] + S.dir[2] * k + S.side[2] * q);
  return [S.w / 2 + (x / z) * S.h, S.h / 2 + (y / z) * S.h, z];
}

/** 무기 그림을 잘게 나눠 원근대로 놓는다 */
function drawSlices(ctx: Ctx, img: HTMLImageElement | HTMLCanvasElement, S: Set3, len: number, at: number, ox: number, n: number): void {
  const iw = 'naturalWidth' in img ? img.naturalWidth : img.width;
  const ih = 'naturalWidth' in img ? img.naturalHeight : img.height;
  const wide = (len * iw) / ih;
  // 가운데 둘레의 기울기로 편다 (옆으로 깊게 비튼 활도 어긋나지 않는다)
  const C0 = 0.16;
  const q0 = (-C0 - ox) * wide;
  const q1 = (C0 - ox) * wide;
  for (let i = 0; i < n; i++) {
    // 먼 쪽부터 그린다
    const j = S.dir[2] >= 0 ? n - 1 - i : i;
    const k0 = (j / n - at) * len;
    const k1 = ((j + 1) / n - at) * len;
    const A = spot(S, k1, q0);
    const B = spot(S, k1, q1);
    const C = spot(S, k0, q0);
    const D = spot(S, k0, q1);
    // 위아래 변의 평균 폭 (칸이 잘아서 어긋남이 보이지 않는다)
    const ux = (B[0] - A[0] + D[0] - C[0]) / 4 / C0;
    const uy = (B[1] - A[1] + D[1] - C[1]) / 4 / C0;
    const mx = (A[0] + B[0]) / 2;
    const my = (A[1] + B[1]) / 2;
    const vx = (C[0] + D[0]) / 2 - mx;
    const vy = (C[1] + D[1]) / 2 - my;
    const long = Math.hypot(vx, vy);
    if (long < 0.05) continue;
    const grow = 1 + 0.7 / long;
    ctx.save();
    ctx.transform(ux, uy, vx * grow, vy * grow, mx - ux / 2, my - uy / 2);
    ctx.drawImage(img, 0, ((n - 1 - j) * ih) / n, iw, ih / n, 0, 0, 1, 1);
    ctx.restore();
  }
}

/** 무기와 손을 함께 키우는 배율 */
const SIZE = 1.14;

/** 팔: 주먹이 손잡이를 감싸고, 소매는 화면 밖으로 이어진다 */
const ARM = { path: 'hands/arm_bandaged.webp', fx: 640, fy: 168, fist: 232, sleeve: 150 };
function drawArm(ctx: Ctx, w: number, h: number, x: number, y: number, z: number, left: boolean): void {
  const img = propImage(ARM.path);
  if (img === null) return;
  const s = (h * 0.165 * SIZE * stance().size) / ARM.fist / Math.max(0.6, z);
  const ex = left ? x + (w * 0.2 - x) * 0.5 - h * 0.1 : x + (w * 1.02 - x) * 0.45 + h * 0.06;
  const ey = h * 1.5 + (y - h * 0.9) * 0.3;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(y - ey, x - ex));
  ctx.scale(s, left ? s : -s);
  // 소매를 접어 이어 붙여 화면 밖까지 닿게 한다
  for (let k = 0; k < 4; k++) {
    ctx.save();
    ctx.translate(-ARM.fx - k * ARM.sleeve, 0);
    if (k % 2 === 0) ctx.scale(-1, 1);
    else ctx.translate(-ARM.sleeve, 0);
    ctx.drawImage(img, 0, 0, ARM.sleeve, img.naturalHeight, -1, -ARM.fy, ARM.sleeve + 2, img.naturalHeight);
    ctx.restore();
  }
  ctx.drawImage(img, -ARM.fx, -ARM.fy);
  ctx.restore();
}

/** 날이 지나간 자리: 가까운 때일수록 밝은 띠를 겹친다 */
function drawTrail(ctx: Ctx, w: number, h: number, id: WeaponId, b: Blow, soft: boolean): void {
  const span = def(b.mv).trail;
  if (span === undefined) return;
  const H = holdOf(id);
  const now = beatOf(b, b.t);
  const tail = b.big ? 118 : 92;
  if (now < span[0] || now > span[1] + tail) return;
  const back = (t: number): number => (t <= HIT ? (t * b.hit) / HIT : t - HIT + b.hit);
  const lo = (H.edge[0] - H.at) * lenOf(H);
  const hi = (H.edge[1] - H.at) * lenOf(H);
  const t0 = Math.max(span[0], now - tail);
  const t1 = Math.min(span[1], now);
  if (t1 - t0 < 4) return;
  const n = Math.max(6, Math.ceil((t1 - t0) / 6));
  // 한 바퀴 돌 때 화면 밖에서 자리를 옮기는 순간은 끊는다
  const runs: Set3[][] = [[]];
  let px = NaN;
  for (let i = 0; i <= n; i++) {
    const p = poseOf(id, b, back(t0 + ((t1 - t0) * i) / n));
    if (Math.abs(p.x - px) > 0.6) runs.push([]);
    px = p.x;
    runs[runs.length - 1].push(place(p, w, h));
  }
  const fade = (now > span[1] ? 1 - (now - span[1]) / tail : 1) * (soft ? 0.45 : 1);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const run of runs) {
    if (run.length < 2) continue;
    const old = spot(run[0], hi, 0);
    const fresh = spot(run[run.length - 1], hi, 0);
    // 안쪽은 옅고 날 끝은 밝다. 지나간 쪽으로 갈수록 스러진다
    for (const [from, alpha, color] of [[0, 0.06, H.glow], [0.2, 0.07, H.glow], [0.38, 0.08, H.glow], [0.54, 0.09, H.glow], [0.68, 0.11, b.big ? '#ffd24a' : H.glow], [0.8, 0.14, b.big ? '#ffd24a' : H.glow], [0.9, 0.26, '#fff4dc'], [0.97, 0.6, '#ffffff']] as const) {
      const g = ctx.createLinearGradient(old[0], old[1], fresh[0], fresh[1]);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, color);
      ctx.fillStyle = g;
      ctx.globalAlpha = alpha * fade * (b.big ? 1.25 : 1);
      ctx.beginPath();
      run.forEach((S, i) => {
        const q = spot(S, hi, 0);
        if (i === 0) ctx.moveTo(q[0], q[1]);
        else ctx.lineTo(q[0], q[1]);
      });
      for (let i = run.length - 1; i >= 0; i--) {
        const u = i / (run.length - 1);
        const q = spot(run[i], hi - (hi - lo) * (1 - from) * Math.sqrt(u), 0);
        ctx.lineTo(q[0], q[1]);
      }
      ctx.fill();
    }
  }
  ctx.restore();
}

/** 찌르기: 날 끝에서 앞으로 뻗는 가는 빛 */
function drawPierce(ctx: Ctx, S: Set3, H: Hold, now: number, big: boolean, soft: boolean): void {
  if (now < 128 || now > 300) return;
  const k = now < HIT ? (now - 128) / (HIT - 128) : 1 - (now - HIT) / 130;
  const A = spot(S, 0.15 * lenOf(H), 0);
  const B = spot(S, (1 - H.at) * lenOf(H) * (1.25 + 0.5 * Math.min(1, (now - 128) / 60)), 0);
  const long = Math.hypot(B[0] - A[0], B[1] - A[1]);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(A[0], A[1]);
  ctx.rotate(Math.atan2(B[1] - A[1], B[0] - A[0]));
  for (const [thick, alpha, color] of [[0.05, 0.22, big ? '#ffd24a' : H.glow], [0.026, 0.4, H.glow], [0.01, 0.9, '#ffffff']] as const) {
    ctx.globalAlpha = Math.max(0, k) * alpha * (soft ? 0.5 : 1);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(long * 0.62, -S.h * thick, long, 0);
    ctx.quadraticCurveTo(long * 0.62, S.h * thick, 0, 0);
    ctx.fill();
  }
  ctx.restore();
}

export interface HandView {
  id: WeaponId;
  img: HTMLImageElement;
  blow: Blow | null;
  /** 덧붙는 움직임 (화면 비율) · 기울기 (도) */
  dx: number;
  dy: number;
  da: number;
  /** 가로로 들어 막는 정도 (0~1) */
  bar: number;
  barX: number;
  barY: number;
  soft: boolean;
  /** 위에 겹쳐 물들이는 그림과 세기 */
  tint: { img: HTMLImageElement | HTMLCanvasElement; alpha: number } | null;
}
/** 무기 끝 (활과 석궁은 손)이 화면의 어디인가 (비율): 쏘는 것이 여기서 나간다 */
let muzzle = { x: 0.66, y: 0.72 };
/** 동작 그림을 쓸 때 화살이나 주문이 나가는 자리 */
export function setMuzzle(x: number, y: number): void {
  muzzle.x = x;
  muzzle.y = y;
}
export const muzzleAt = (): { x: number; y: number } => ({ ...muzzle });

export function drawHeld(ctx: Ctx, w: number, h: number, o: HandView): void {
  const H = holdOf(o.id);
  const m = o.blow === null ? null : def(o.blow.mv);
  const now = o.blow === null ? 0 : beatOf(o.blow, o.blow.t);
  const pose = (t?: number): Pose => {
    const p = { ...poseOf(o.id, o.blow, t) };
    p.x += o.dx;
    p.y += o.dy;
    p.a += o.da;
    if (o.bar > 0) {
      const k = o.bar;
      p.x += (stance().barX + o.barX - p.x) * k;
      p.y += (stance().barY + o.barY - p.y) * k;
      p.z += (1 - p.z) * k;
      p.a += (-74 - p.a) * k;
      p.d += (8 - p.d) * k;
    }
    return p;
  };
  const p = pose();
  const S = place(p, w, h);
  const away = m?.gone !== undefined && now > m.gone[0] && now < m.gone[1];
  if (o.blow !== null && o.bar < 0.3) drawTrail(ctx, w, h, o.id, o.blow, o.soft);
  if (o.blow !== null && o.bar < 0.3 && (o.blow.mv === 'stab' || o.blow.mv === 'stabLow')) drawPierce(ctx, S, H, now, o.blow.big, o.soft);
  const hand = spot(S, 0, 0);
  const end = H.tip !== undefined ? spot(S, (H.grip === 'book' ? 0.35 : 0.93 - H.at) * lenOf(H), 0) : hand;
  muzzle = { x: end[0] / w, y: end[1] / h };
  if (H.grip === 'two' && H.back !== undefined && !away) {
    const q = spot(S, (H.back - H.at) * lenOf(H), 0);
    drawArm(ctx, w, h, q[0], q[1], q[2], true);
  }
  if (!away) {
    // 빠르게 움직이는 동안에는 방금 지나온 모습이 옅게 남는다
    if (o.blow !== null && m?.trail !== undefined && now > m.trail[0] + 12 && now < m.trail[1] && !o.soft)
      for (const [ago, alpha] of [[20, 0.16], [10, 0.3]] as const) {
        const g = pose(Math.max(0, o.blow.t - ago));
        if (Math.abs(g.x - p.x) > 0.5) continue;
        ctx.globalAlpha = alpha;
        drawSlices(ctx, o.img, place(g, w, h), lenOf(H), H.at, H.ox ?? 0, 8);
      }
    ctx.globalAlpha = 1;
    drawSlices(ctx, o.img, S, lenOf(H), H.at, H.ox ?? 0, 22);
    if (o.tint !== null) {
      ctx.globalAlpha = o.tint.alpha;
      drawSlices(ctx, o.tint.img, S, lenOf(H), H.at, H.ox ?? 0, 12);
      ctx.globalAlpha = 1;
    }
  }
  if (H.tip !== undefined && o.blow !== null) {
    // 끝에 맺혔다가 터져 나가는 마력
    const k = now < HIT ? (now / HIT) ** 1.5 : Math.max(0, 1 - (now - HIT) / 240);
    if (k > 0.02) {
      const q = end;
      const r = (h * (o.blow.big ? 0.2 : 0.14) * (0.5 + 0.5 * k)) / Math.max(0.7, q[2]);
      const g = ctx.createRadialGradient(q[0], q[1], 1, q[0], q[1], r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.25, H.tip);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = k * (o.soft ? 0.4 : 0.8);
      ctx.fillStyle = g;
      ctx.fillRect(q[0] - r, q[1] - r, r * 2, r * 2);
      ctx.restore();
    }
  }
  if (H.grip === 'book') return;
  if (H.grip === 'bow') drawBowHands(ctx, w, h, S, H, o, now);
  else drawArm(ctx, w, h, hand[0], hand[1], hand[2], false);
}

/** 활: 왼손이 줌통을 쥐고, 오른손이 시위를 당긴다 */
function drawBowHands(ctx: Ctx, w: number, h: number, S: Set3, H: Hold, o: HandView, now: number): void {
  const grip = spot(S, 0, 0);
  // 당기는 정도: 쏘기 직전까지 차올랐다가 단번에 놓는다
  const pull = o.blow === null ? 0 : now < 60 ? 0 : now < 150 ? Math.sin(((now - 60) / 90) * (Math.PI / 2)) : 0;
  const half = lenOf(H) * 0.46;
  const str = lenOf(H) * (o.img.naturalWidth / o.img.naturalHeight) * 0.21;
  if (o.blow !== null && now > 40 && now < 150) {
    const N = spot({ ...S, o: [S.o[0] + 0.012, S.o[1], S.o[2] - 0.34 * pull] }, 0, str);
    const top = spot(S, half, str);
    const bot = spot(S, -half, str);
    const far = spot({ ...S, o: [S.o[0] * 0.5, S.o[1] * 0.5, S.o[2] + 0.7] }, 0, 0);
    ctx.save();
    ctx.strokeStyle = 'rgba(236,226,200,0.85)';
    ctx.lineWidth = Math.max(1, h * 0.0022);
    ctx.beginPath();
    ctx.moveTo(top[0], top[1]);
    ctx.lineTo(N[0], N[1]);
    ctx.lineTo(bot[0], bot[1]);
    ctx.stroke();
    // 메긴 화살
    ctx.strokeStyle = '#8a6238';
    ctx.lineWidth = Math.max(2, h * 0.007);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(N[0], N[1]);
    ctx.lineTo(far[0], far[1]);
    ctx.stroke();
    ctx.restore();
    drawArm(ctx, w, h, N[0], N[1], N[2], false);
  }
  drawArm(ctx, w, h, grip[0], grip[1], grip[2] * 1.06, o.blow !== null);
}
