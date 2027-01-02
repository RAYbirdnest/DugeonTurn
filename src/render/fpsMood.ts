// 던전의 분위기 (v8.2): 던전마다 다른 빛깔과 안개, 떠다니는 먼지와 재, 부드러운 그림자, 화면 가장자리의 어둠.
// 화면 전체의 밝기는 흔들지 않는다 (깜빡여 보인다).
import { UI } from './layout';

type Ctx = CanvasRenderingContext2D;
export type MoodTheme = 'dungeon' | 'castle' | 'inferno';

export interface Mood {
  /** 내 둘레의 빛 (벽 · 바닥에 곱하는 빛깔) */
  amb: readonly [number, number, number];
  /** 횃불의 빛깔 */
  fire: readonly [number, number, number];
  /** 멀리 갈수록 섞이는 안개 (0~255) · 짙기 */
  fog: readonly [number, number, number];
  thick: number;
  /** 어두운 곳에 선 몬스터에 덮는 빛깔 */
  shade: string;
  /** 떠다니는 것 */
  mote: string;
}

export const MOODS: Readonly<Record<MoodTheme, Mood>> = {
  // 어둠 (v9.8): 내 등불은 두세 칸만 비추고, 그 밖은 횃불 곁이 아니면 거의 보이지 않는다
  // 눅눅한 지하: 따뜻한 횃불, 새까만 어둠
  dungeon: { amb: [1.05, 0.96, 0.84], fire: [1.5, 0.92, 0.46], fog: [4, 3.5, 3.5], thick: 0.088, shade: '#0d0a08', mote: '#ffdfae' },
  // 차가운 성: 달빛 같은 푸른 기운과 노란 촛불
  castle: { amb: [0.86, 0.98, 1.2], fire: [1.4, 0.96, 0.54], fog: [4, 5, 9], thick: 0.088, shade: '#0c0f17', mote: '#cfdcff' },
  // 불타는 심연: 붉은 열기
  inferno: { amb: [1.1, 0.86, 0.78], fire: [1.62, 0.74, 0.32], fog: [13, 4, 2.5], thick: 0.09, shade: '#170a07', mote: '#ff8a3a' },
};
/** 내 등불이 거리 d를 비추는 정도: 바닥 · 벽 · 서 있는 것 (fpsGl.ts의 바닥도 같은 식) */
let dim = 1;
/** 마스터리 「밝은 등불」: 어두워지는 정도를 줄여 한 칸쯤 더 멀리 비춘다 */
export const setLamp = (bright: boolean): void => void (dim = bright ? 0.3 : 1);
export const lampDim = (): number => dim;
/** 밝은 등불은 안개도 걷는다 */
export const fogThin = (): number => (dim < 1 ? 0.58 : 1);
export const lampFloor = (d: number): number => Math.min(1.08, 1.3 / (1 + d * d * 0.52 * dim));
export const lampWall = (d: number): number => Math.min(1.12, 1.45 / (1 + d * d * 0.5 * dim));
export const lampBody = (d: number): number => Math.min(1, 1.35 / (1 + d * d * 0.36 * dim));

/** 거리 d의 것이 안개를 뚫고 보이는 정도 (fpsGl.ts의 clear와 같은 식) */
export const clearAt = (m: Mood, d: number): number => Math.exp(-((d * m.thick * fogThin()) ** 1.5));

// ---- 부드러운 점 하나 (먼지 · 재 · 그림자에 같이 쓴다) ---------------------------------

const dots = new Map<string, HTMLCanvasElement>();
export function glowDot(color: string, hard: number): HTMLCanvasElement {
  const key = `${color}:${hard}`;
  const hit = dots.get(key);
  if (hit !== undefined) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (g !== null) {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, color);
    r.addColorStop(hard, `${color}b0`);
    r.addColorStop(1, `${color}00`);
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  }
  dots.set(key, c);
  return c;
}

/** 발밑 그림자: 발이 닿는 곳은 짙고 가장자리는 흐리다 */
export function softShadow(ctx: Ctx, x: number, y: number, rx: number, ry: number, a: number): void {
  const d = glowDot('#000000', 0.45);
  const was = ctx.globalAlpha;
  ctx.globalAlpha = was * a;
  ctx.drawImage(d, x - rx * 1.35, y - ry * 1.5, rx * 2.7, ry * 3);
  ctx.globalAlpha = was * a * 0.8;
  ctx.drawImage(d, x - rx * 0.7, y - ry * 0.8, rx * 1.4, ry * 1.6);
  ctx.globalAlpha = was;
}

// ---- 떠다니는 먼지와 재 ------------------------------------------------------------

/** 내 둘레 이만큼의 상자 안을 돈다 (칸) */
const BOX = 9;
const rnd = (n: number): number => {
  const s = Math.sin(n * 91.7 + 47.3) * 43758.5453;
  return s - Math.floor(s);
};
const wrap = (v: number): number => ((v % BOX) + BOX) % BOX;

export interface MoteView {
  theme: MoodTheme;
  x: number;
  y: number;
  now: number;
  soft: boolean;
  w: number;
  h: number;
  /** 지도 위 한 점 → 화면. 벽 뒤나 화면 밖이면 null */
  at: (x: number, y: number) => { x: number; z: number; foot: number; unit: number } | null;
  /** 그 자리의 횃불 빛 (0~1.3) */
  light: (x: number, y: number) => number;
}

/** 자리는 던전에 붙어 있어서, 걸으면 옆으로 흘러간다. 빛이 닿는 곳에서만 보인다 */
export function drawMotes(ctx: Ctx, v: MoteView): void {
  const hell = v.theme === 'inferno';
  const n = (UI.touch ? 26 : 46) * (v.soft ? 0.5 : 1);
  const img = glowDot(MOODS[v.theme].mote, 0.25);
  const t = v.now / 1000;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const a = rnd(i);
    const b = rnd(i + 100);
    const c = rnd(i + 200);
    const drift = v.soft ? 0.4 : 1;
    const px = a * BOX + t * (0.05 + 0.06 * c) * drift + 0.16 * Math.sin(t * 0.5 + i);
    const py = b * BOX + 0.16 * Math.cos(t * 0.43 + i * 2.1);
    const wx = v.x + wrap(px - v.x) - BOX / 2;
    const wy = v.y + wrap(py - v.y) - BOX / 2;
    const p = v.at(wx, wy);
    if (p === null || p.z < 0.7 || p.z > 6.5) continue;
    // 재는 피어오르고 먼지는 천천히 가라앉는다
    const life = (c + t * (hell ? 0.13 : 0.035) * drift) % 1;
    const up = hell ? life : 1 - life;
    const y = p.foot - p.unit * (0.06 + 0.86 * up);
    if (p.x < -8 || p.x > v.w + 8 || y < 0 || y > v.h) continue;
    const edge = Math.min(1, life * 6, (1 - life) * 6);
    const lit = hell ? 0.55 + 0.45 * Math.min(1, v.light(wx, wy)) : Math.min(1, 0.1 + v.light(wx, wy) * 1.1);
    const s = Math.max(1.6, p.unit * (hell ? 0.012 : 0.0085) * (0.6 + 0.8 * a));
    ctx.globalAlpha = Math.min(1, edge * lit * (hell ? 0.85 : 0.5) * Math.min(1, (6.5 - p.z) / 2.5) * Math.min(1, (p.z - 0.7) * 1.6));
    ctx.drawImage(img, p.x - s, y - s, s * 2, s * 2);
  }
  ctx.restore();
}

// ---- 화면 가장자리 ------------------------------------------------------------------

let rim: HTMLCanvasElement | null = null;
/** 가장자리를 살짝 어둡게 눌러 눈이 가운데로 모이게 한다. 휴대폰은 단추가 있어 더 옅다 */
export function drawRim(ctx: Ctx, w: number, h: number): void {
  if (rim === null) {
    rim = document.createElement('canvas');
    rim.width = 160;
    rim.height = 90;
    const g = rim.getContext('2d');
    if (g === null) return;
    g.scale(160 / 90, 1);
    const r = g.createRadialGradient(45, 43, 24, 45, 43, 66);
    r.addColorStop(0, 'rgba(4,3,5,0)');
    r.addColorStop(0.55, 'rgba(4,3,5,0.22)');
    r.addColorStop(1, 'rgba(4,3,5,0.85)');
    g.fillStyle = r;
    g.fillRect(0, 0, 90, 90);
  }
  const was = ctx.globalAlpha;
  ctx.globalAlpha = UI.touch ? 0.72 : 0.95;
  ctx.drawImage(rim, 0, 0, w, h);
  ctx.globalAlpha = was;
}
