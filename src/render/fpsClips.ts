// 손과 무기를 한 장에 그린 동작 그림 (v8.1): public/assets/fp/<이름>/<동작>.webp 을 차례로 넘긴다.
// 그림판은 늘 1280×1024이고, 위 끝이 화면 위 끝, 화면 높이가 그림판 높이의 1/1.3이다. 빈 곳은 미리 잘라 두었고 그 자리는 fpsSpots.ts에 있다.
// 한 손 무기 (v8.1.1): idle · guard · r1~3 · s1 여섯 장을 "쥔 곳 · 날의 기울기 · 크기"로 놓는다. 맞는 순간 날의 가운데가 타격 지점을 지나도록 손의 자리를 거꾸로 셈한다.
// 활은 조각을 맞춰 그린다 (fpsBow.ts). 석궁과 책 b1~3 · 방패 idle/guard/bash · 물건 chest/1~3 · 맨손 hand/reach. 그림이 없는 무기는 fpsArms.ts가 예전처럼 그린다.
import { assetPaths, assetUrl } from './assetUrl';
import { type Blow, beatOf, cutAngle, endOf, type Move, setMuzzle } from './fpsArms';
import { bowArt, drawBow, drawBowSheet, hasBowSheet } from './fpsBow';
import { SPOTS } from './fpsSpots';
import { UI } from './layout';

type Ctx = CanvasRenderingContext2D;
/** 빈 곳을 잘라 낸 그림과 그림판에서의 자리 */
export interface Clip { img: HTMLCanvasElement; x: number; y: number }
type Clips = ReadonlyMap<string, Clip>;

const BW = 1280;
const BH = 1024;
/** 그림판 높이는 화면 높이의 몇 배인가 */
const TALL = 1.3;

// ---- 받아 두기 -----------------------------------------------------------------

const sets = new Map<string, { clips: Map<string, Clip>; left: number; bad: boolean }>();

/** 받은 그림을 바로 그릴 수 있게 옮겨 둔다 */
function keep(img: HTMLImageElement, name: string): Clip {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  c.getContext('2d')?.drawImage(img, 0, 0);
  const [x, y] = SPOTS[name] ?? [0, 0];
  return { img: c, x, y };
}

/** 그 무기(물건)의 동작 그림. 하나라도 없거나 아직 덜 왔으면 null */
export function clipsOf(name: string): Clips | null {
  const hit = sets.get(name);
  if (hit !== undefined) return hit.left === 0 && hit.clips.size > 0 ? hit.clips : null;
  const paths = assetPaths(`fp/${name}/`);
  const set = { clips: new Map<string, Clip>(), left: paths.length, bad: false };
  sets.set(name, set);
  for (const path of paths) {
    const load = (n: number): void => {
      const img = new Image();
      img.onload = () => {
        const key = path.slice(path.lastIndexOf('/') + 1).replace(/\.\w+$/, '');
        set.clips.set(key, keep(img, `${name}/${key}`));
        set.left--;
      };
      img.onerror = () => {
        if (n < 4) setTimeout(() => load(n + 1), 1500 * n);
        else set.bad = true;
      };
      img.src = assetUrl(path);
    };
    load(1);
  }
  return null;
}
/** 두 손으로 드는 무기인가 (활 · 석궁 · 책) */
export const twoHands = (name: string): boolean => {
  const c = clipsOf(name);
  return c !== null && (c.has('b1') || c.has('bow') || c.has('a1'));
};
/** 그림이 있는데 아직 받는 중이다: 이때는 예전 방식으로 그리지 않는다 (모습이 바뀌어 보이지 않게) */
export function clipsPending(name: string): boolean {
  const set = sets.get(name);
  return set !== undefined && set.left > 0 && !set.bad;
}
/** 지금 쓰지 않는 무기의 그림은 내려놓는다 */
export function keepClips(names: readonly string[]): void {
  if (sets.size <= names.length) return;
  for (const k of sets.keys()) if (!names.includes(k)) sets.delete(k);
}

// ---- 화면에 놓기 ----------------------------------------------------------------

/** 휴대폰은 오른쪽 아래 단추 위로 손을 올리고, 가리는 곳이 적게 조금 작게 그린다 (화면 높이에 견준 값) */
const lift = (): number => (UI.touch ? 0.16 : 0);
const size = (): number => (UI.touch ? 0.9 : 1);
interface Put { cx: number; dx?: number; dy?: number; rot?: number; grow?: number; alpha?: number }
/** cx: 그림판 가운데가 화면 가운데에서 비켜난 정도 (화면 높이의 몇 배) */
function put(ctx: Ctx, w: number, h: number, c: Clip, o: Put): void {
  const s = (h * TALL * size()) / BH;
  // 팔이 잘린 아래 끝이 화면 안으로 올라오지 않게 한다
  const dy = Math.max(o.dy ?? 0, 1.01 + lift() - TALL * size());
  const bx = w / 2 + (o.cx + (o.dx ?? 0)) * h;
  const by = (TALL * size() - lift() + dy) * h;
  ctx.save();
  // 팔꿈치 둘레로 기울인다
  ctx.translate(bx, by);
  if (o.rot !== undefined) ctx.rotate(o.rot);
  if (o.grow !== undefined) ctx.scale(o.grow, o.grow);
  if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
  ctx.drawImage(c.img, (c.x - BW / 2) * s, (c.y - BH) * s, c.img.width * s, c.img.height * s);
  ctx.restore();
}
const ease = (u: number): number => 1 - (1 - u) ** 3;
const cl = (u: number): number => Math.max(0, Math.min(1, u));
const mix = (a: number, b: number, u: number): number => a + (b - a) * u;

// ---- 휘두르기 ------------------------------------------------------------------

/** r: 오른쪽에서 왼쪽 · l: 왼쪽에서 오른쪽 · o: 내려치기 · u: 올려 베기 · s: 찌르기 · m: 기운을 쏘아 보내기 */
type Cut = 'r' | 'l' | 'o' | 'u' | 's' | 'm';
const CUT: Record<Move, Cut> = {
  slashR: 'r', wideR: 'r', hewR: 'r', cutR: 'r', wave: 'r', spin: 'r', flick: 'r',
  slashL: 'l', wideL: 'l', hewL: 'l', cutL: 'l', waveL: 'l', draw: 'l', flickL: 'l',
  over: 'o', slam: 'o', plunge: 'o', toss: 'o',
  rise: 'u', gut: 'u',
  stab: 's', stabLow: 's', bash: 's',
  jut: 'm', stamp: 'm', lift: 'm', page: 'm', shoot: 'm', shootFlat: 'm', shootHigh: 'm', bolt: 'm',
};
type Frame = 'idle' | 'guard' | 'r1' | 'r2' | 'r3' | 's1';
/** 장마다 쥔 곳 [오른쪽 · 아래 (화면 높이의 몇 배), 눈에서 먼 정도 (미터)]과 날이 뻗은 쪽. scripts/fp/poses.json과 같아야 한다 */
const HOLD: Record<Frame, readonly [number, number, number, number, number, number]> = {
  idle: [0.53, 0.26, 0.62, -0.24, 0.95, -0.17],
  guard: [0.5, 0.16, 0.5, -0.88, 0.42, -0.25],
  r1: [0.44, 0.02, 0.52, 0.62, 0.77, -0.1],
  r2: [0.2, 0.2, 0.7, -0.85, 0.45, -0.28],
  r3: [-0.05, 0.3, 0.48, -0.75, -0.08, -0.66],
  s1: [0.5, 0.38, 0.46, -0.3, 0.55, -0.78],
};
/** 쥔 곳에서 끝까지의 길이 (미터) */
const REACH: Readonly<Record<string, number>> = { longsword: 0.76, shortsword: 0.64, zweihander: 0.88, rapier: 0.88, greataxe: 0.61, handaxe: 0.53, dagger: 0.47, stiletto: 0.47, staff: 0.51, crystalStaff: 0.51, runicStaff: 0.51, archmageStaff: 0.53, arcaneWand: 0.51, emberWand: 0.46, frostWand: 0.51 };
/** 날의 가운데(도끼는 머리, 지팡이는 보석) · 날 끝 */
const EDGE = 0.7;
const TIP = 0.97;

/** 그림에서 쥔 곳으로부터 날 위의 한 점까지 [오른쪽, 아래] (화면 높이의 몇 배) */
function along(f: Frame, reach: number, k: number): [number, number] {
  const [x, y, z, a, b, c] = HOLD[f];
  const q = (reach * k) / Math.hypot(a, b, c);
  const far = z - c * q;
  return [(x * z + a * q) / far - x, (y * z - b * q) / far - y];
}
/** 그림에서 날이 기운 정도 (라디안, 0은 위 · 시계 방향) */
const slant = (f: Frame, reach: number): number => {
  const [x, y] = along(f, reach, EDGE);
  return Math.atan2(x, -y);
};

/** 화면에 놓인 모습. x · y: 쥔 곳 (화면 가운데에서, 화면 높이의 몇 배) · a: 날의 기울기 · z: 손이 눈에서 먼 정도 (멀수록 작다) */
interface Stand { f: Frame; x: number; y: number; a: number; z: number }
const sizeOf = (p: Stand): number => HOLD[p.f][2] / p.z;
/** 날 위의 점이 화면 어디에 있나 */
function spot(p: Stand, reach: number, k: number): [number, number] {
  const [x, y] = along(p.f, reach, k);
  const t = p.a - slant(p.f, reach);
  const s = sizeOf(p);
  return [p.x + (x * Math.cos(t) - y * Math.sin(t)) * s, p.y + (x * Math.sin(t) + y * Math.cos(t)) * s];
}
/** 날 위의 점 k가 화면의 (x, y)에 오도록 손을 놓는다 */
function aimed(f: Frame, reach: number, k: number, x: number, y: number, a: number, z: number): Stand {
  const p: Stand = { f, x: 0, y: 0, a, z };
  const [dx, dy] = spot(p, reach, k);
  return { ...p, x: x - dx, y: y - dy };
}
const blend = (p: Stand, q: Stand, u: number): Stand => ({ f: q.f, x: mix(p.x, q.x, u), y: mix(p.y, q.y, u), a: mix(p.a, q.a, u), z: mix(p.z, q.z, u) });
const DEG = Math.PI / 180;

/** 쉬는 자세 · 무기로 막는 자세 */
const restStand = (): Stand => (UI.touch ? { f: 'idle', x: 0.42, y: 0.08, a: -13 * DEG, z: 1.12 } : { f: 'idle', x: 0.59, y: 0.33, a: -14 * DEG, z: 0.95 });
const guardStand = (): Stand => (UI.touch ? { f: 'guard', x: 0.36, y: 0.03, a: -64 * DEG, z: 0.86 } : { f: 'guard', x: 0.42, y: 0.2, a: -64 * DEG, z: 0.7 });

/**
 * 휘두르는 몸짓. wind: 젖히는 장 [그림, 기울기 처음 · 끝, 맞는 장의 첫 자리에서 비켜난 정도 x · y]
 * hit: 맞는 장 [그림, 기울기 들어올 때 · 맞을 때 · 지나갈 때, 타격 지점까지 오는 거리 · 지나가는 거리]. 지나가는 쪽은 몸에 남는 상처의 방향과 같다
 * end: 끝 장 [그림, 기울기 처음 · 끝, 더 나아간 정도 x · y]
 */
interface Swing {
  wind: readonly [Frame, number, number, number, number];
  hit: readonly [Frame, number, number, number, number, number];
  end: readonly [Frame, number, number, number, number];
  back: 'dip' | 'ease';
}
const SWINGS: Record<'r' | 'l' | 'o' | 'u', Swing> = {
  r: { wind: ['r1', 14, 44, 0.02, -0.07], hit: ['r2', -34, -56, -80, 0.28, 0.32], end: ['r3', -84, -98, -0.14, 0.1], back: 'dip' },
  l: { wind: ['r3', -88, -70, -0.22, 0.02], hit: ['s1', -50, -20, 22, 0.3, 0.32], end: ['r1', 36, 50, 0.12, 0.02], back: 'ease' },
  o: { wind: ['r1', 12, 2, 0.1, -0.09], hit: ['s1', 8, -18, -34, 0.27, 0.2], end: ['s1', -34, -40, 0, 0.07], back: 'dip' },
  u: { wind: ['s1', -26, 4, 0.08, 0.1], hit: ['s1', 14, -18, -34, 0.28, 0.26], end: ['r2', -44, -54, 0, -0.01], back: 'dip' },
};
/** 장이 바뀌는 때 (ms). 맞는 때는 170이다 */
const T1 = 100;
const HIT = 170;
const T2 = 222;
const T3 = 335;
/** 휘두를 때 손이 눈에서 먼 정도 */
const swingZ = (): number => (UI.touch ? 1.2 : 0.92);
/** 기운이 떠나는 자리: 몬스터를 가리지 않게 가운데에서 조금 비켜난다 */
const casting = (): P2 => (UI.touch ? [0.15, -0.17] : [0.17, -0.05]);

/** 맞는 장의 모습. t: 100 ~ 222 */
function passing(S: Swing, mv: Move, up: boolean, reach: number, T: P2, k: number, t: number): Stand {
  const [f, a0, a1, a2, before, after] = S.hit;
  // 상처의 각도는 선의 기울기라, 올려 베기는 반대쪽으로 지나간다
  const ang = cutAngle(mv) + (up ? Math.PI : 0);
  // 들어올 때는 점점 빨라지고, 맞은 뒤에는 그대로 뚫고 지나간다
  const v = t < HIT ? -(1 - cl((t - T1) / (HIT - T1)) ** 1.5) : cl((t - HIT) / (T2 - HIT));
  const go = v < 0 ? v * before : v * after;
  const a = v < 0 ? mix(a1, a0, -v) : mix(a1, a2, v);
  return aimed(f, reach, k, T[0] + Math.cos(ang) * go, T[1] + Math.sin(ang) * go, a * DEG, swingZ());
}
/** 휘두르는 동안의 모습. 끝나고 돌아가는 중이면 null */
function swinging(mv: Move, cut: Cut, reach: number, T: P2, k: number, at: number): Stand | null {
  if (at >= T3) return null;
  const rest = restStand();
  const Z = swingZ();
  if (cut === 's' || cut === 'm') {
    // 뒤로 당겼다가 곧게 내지른다: 날 끝이 타격 지점에 박힌다
    const f: Frame = 's1';
    const a = (cut === 's' ? (UI.touch ? -47 : mv === 'stabLow' ? -30 : -40) : UI.touch ? -28 : -20) * DEG;
    const p = TIP;
    // 휴대폰은 조금 높고 멀리 내질러 손이 단추 위에 남게 한다
    const ty = T[1] - (UI.touch && cut === 's' ? 0.04 : 0);
    const hit = aimed(f, reach, p, T[0], ty, a, Z * (UI.touch ? 1.08 : 0.96));
    const back: Stand = { f, x: hit.x + (cut === 's' ? 0.2 : 0.1), y: hit.y + (cut === 's' ? 0.12 : 0.1), a: a + (cut === 's' ? 4 : 18) * DEG, z: Z * 0.72 };
    if (at < 112) return blend({ ...rest, a: back.a }, back, ease(cl(at / 104)));
    if (at < HIT) return blend(back, hit, cl((at - 112) / (HIT - 112)) ** 1.6);
    // 박힌 채로 조금 더 밀고 들어간다
    const deep = aimed(f, reach, p, T[0] - 0.015, ty - 0.012, a, Z * (UI.touch ? 1.12 : 1));
    return blend(hit, deep, ease(cl((at - HIT) / 90)));
  }
  const S = SWINGS[cut];
  if (at >= T1 && at < T2) return passing(S, mv, cut === 'u', reach, T, k, at);
  if (at < T1) {
    const p = passing(S, mv, cut === 'u', reach, T, k, T1);
    const [f, a0, a1, dx, dy] = S.wind;
    const u = ease(cl(at / T1));
    return blend({ f, x: rest.x, y: rest.y, a: a0 * DEG, z: rest.z }, { f, x: p.x + dx, y: p.y + dy, a: a1 * DEG, z: Z * 0.92 }, u);
  }
  const p = passing(S, mv, cut === 'u', reach, T, k, T2);
  const [f, a0, a1, dx, dy] = S.end;
  const u = ease(cl((at - T2) / (T3 - T2)));
  return { f, x: p.x + dx * u, y: p.y + dy * u, a: mix(a0, a1, u) * DEG, z: Z * mix(1, 0.94, u) };
}

/** 그림을 쥔 곳에 맞춰 놓는다 */
function stand(ctx: Ctx, w: number, h: number, c: Clip, p: Stand, reach: number, alpha = 1, img: CanvasImageSource = c.img): void {
  const s = (h * TALL * sizeOf(p)) / BH;
  const [gx, gy] = HOLD[p.f];
  const px = BW / 2 + ((gx - ARM_X) * BH) / TALL;
  const py = ((gy + 0.5) * BH) / TALL;
  ctx.save();
  ctx.translate(w / 2 + p.x * h, (0.5 + p.y) * h);
  ctx.rotate(p.a - slant(p.f, reach));
  if (alpha < 1) ctx.globalAlpha *= alpha;
  ctx.drawImage(img, (c.x - px) * s, (c.y - py) * s, c.img.width * s, c.img.height * s);
  ctx.restore();
}

/** 날이 지나간 자리에 남는 빛. 날과 같은 셈으로 그려서 늘 날 끝에 붙어 있다 */
function drawArc(ctx: Ctx, w: number, h: number, pose: (t: number) => Stand, reach: number, at: number, color: string, big: boolean, soft: boolean): void {
  if (at < T1 || at > T2 + 80) return;
  const head = Math.min(at, T2 - 0.5);
  const tail = at < T2 ? Math.max(T1, at - 78) : mix(T2 - 78, T2, cl((at - T2) / 80));
  if (head - tail < 2) return;
  const n = 26;
  const pts: [number, number, number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const p = pose(mix(tail, head, i / n));
    const [x0, y0] = spot(p, reach, TIP);
    const [x1, y1] = spot(p, reach, 0.4);
    pts.push([w / 2 + x0 * h, (0.5 + y0) * h, w / 2 + x1 * h, (0.5 + y1) * h]);
  }
  const fade = at < T2 ? 1 : 1 - cl((at - T2) / 80);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = color;
  // 날 끝 쪽은 밝은 선, 안쪽으로 갈수록 옅어진다 (넓은 띠부터 겹쳐 그린다)
  for (const [wide, power] of [[0.9, 0.09], [0.55, 0.12], [0.28, 0.16], [0.08, 0.38]] as const) {
    for (let i = 0; i < n; i++) {
      const [a0, b0, c0, d0] = pts[i];
      const [a1, b1, c1, d1] = pts[i + 1];
      // 뒤로 갈수록 가늘고 옅다
      const k0 = (i / n) * wide;
      const k1 = ((i + 1) / n) * wide;
      ctx.globalAlpha = ((i + 1) / n) ** 2 * power * (soft ? 0.4 : big ? 1.35 : 1) * fade;
      ctx.beginPath();
      ctx.moveTo(a0, b0);
      ctx.lineTo(a1, b1);
      ctx.lineTo(mix(a1, c1, k1), mix(b1, d1, k1));
      ctx.lineTo(mix(a0, c0, k0), mix(b0, d0, k0));
      ctx.fill();
    }
  }
  ctx.restore();
}

// ---- 두 손으로 쏘거나 외우기 (활 · 석궁 · 책) ----------------------------------------

type P2 = readonly [number, number];
/** 장마다 움직이는 쪽 [시작 x, 시작 y, 끝 x, 끝 y, 시작 기울기, 끝 기울기] (화면 높이 · 라디안) */
const BOTH_GO = [[0, 0.07, 0, 0, 0, 0], [0, 0, 0.012, 0.014, 0, 0.012], [0, -0.03, 0, 0.03, -0.03, 0.02]] as const;
/** 장이 바뀌는 때. 시위를 놓는(주문이 나가는) 때는 150이다 */
const BOTH_CUTS = [56, 150, 330];

/** 무기 그림판은 가운데보다 조금 오른쪽, 방패 그림판은 왼쪽에 놓는다 */
const ARM_X = 0.1;
const armX = (): number => ARM_X - (UI.touch ? 0.09 : 0);
/** 화면 가운데에서 잰 자리(화면 높이의 몇 배)를 무기 그림판과 같은 자리 · 크기로 옮긴다 */
function spotOf(w: number, h: number, q: P2): [number, number] {
  const s = size();
  return [w / 2 + (armX() + (q[0] - ARM_X) * s) * h, (TALL * s - lift() + (q[1] + 0.5 - TALL) * s) * h];
}
const SHIELD_X = -0.35;

export interface ClipView {
  blow: Blow | null;
  /** 타격 지점: 화면 가운데에서 (화면 높이의 몇 배). 지팡이로 외울 때는 null */
  aim: P2 | null;
  /** 걷기와 숨쉬기의 흔들림 (화면 높이의 몇 배) · 기울기 (라디안) */
  dx: number;
  dy: number;
  rot: number;
  /** 막는 정도 (0~1) · 막은 쪽 */
  guard: number;
  gx: number;
  gy: number;
  glow: string;
  soft: boolean;
  /** 막아 낸 순간 번쩍이거나, 기운이 어린 빛 */
  tint: { color: string; alpha: number } | null;
}
type Shade = (key: string, img: HTMLCanvasElement, color: string) => HTMLCanvasElement;

/** 무기를 든 손. 그렸으면 true */
export function drawClip(ctx: Ctx, w: number, h: number, name: string, o: ClipView, shade: Shade): boolean {
  const c = clipsOf(name);
  if (c !== null && hasBowSheet(c)) {
    drawBowSheet(ctx, w, h, name, c, { ...o, aim: o.aim ?? [0, -0.04] }, shade);
    return true;
  }
  if (c !== null && c.has('bow')) {
    const art = bowArt(name, c, clipsOf('hand'));
    if (art === null) return false;
    const guard = c.get('guard');
    if (o.guard > 0.04 && guard !== undefined) return drawBoth(ctx, w, h, name, c, guard, o, shade);
    drawBow(ctx, w, h, name, art, { ...o, aim: o.aim ?? [0, -0.04] }, shade);
    return true;
  }
  const idle = c?.get('idle');
  if (c === null || idle === undefined) return false;
  return c.has('b1') ? drawBoth(ctx, w, h, name, c, idle, o, shade) : drawOne(ctx, w, h, name, c, o, shade);
}

/** 한 손 무기 */
function drawOne(ctx: Ctx, w: number, h: number, name: string, c: Clips, o: ClipView, shade: Shade): boolean {
  const reach = REACH[name] ?? 0.76;
  const show = (p: Stand, alpha = 1): void => {
    const f = c.get(p.f);
    if (f === undefined) return;
    stand(ctx, w, h, f, p, reach, alpha);
    if (o.tint !== null && alpha === 1) stand(ctx, w, h, f, p, reach, o.tint.alpha, shade(`fp:${name}:${p.f}`, f.img, o.tint.color));
  };
  // 걸을 때의 흔들림
  const swayed = (p: Stand, k = 1): Stand => ({ ...p, x: p.x + o.dx * k, y: p.y + o.dy * k, a: p.a + o.rot * k });
  const rest = restStand();
  if (o.guard > 0.04) {
    // 막기: 무기를 가로로 들어 올린다
    const k = ease(o.guard);
    const g = guardStand();
    if (o.guard > 0.3) show(swayed({ ...g, x: g.x + o.gx * 0.9, y: g.y + o.gy + 0.34 * (1 - k), a: g.a + 0.1 * (1 - k) }));
    else show(swayed({ ...rest, y: rest.y + 0.5 * (o.guard / 0.3) }));
    return true;
  }
  const b = o.blow;
  if (b === null || b.mv === 'bash') {
    show(swayed(b === null ? rest : { ...rest, x: rest.x + 0.05, y: rest.y + 0.1 }));
    return true;
  }
  const at = beatOf(b, b.t);
  const cut = CUT[b.mv];
  const T = o.aim ?? casting();
  // 휴대폰은 더 깊이 베어, 손이 오른쪽 아래 단추 위에 남게 한다
  const k = o.aim === null ? TIP : UI.touch ? EDGE - 0.13 : EDGE;
  const pose = (t: number): Stand => swinging(b.mv, cut, reach, T, k, t) ?? rest;
  const [mx, my] = spot(pose(HIT), reach, TIP);
  setMuzzle(0.5 + (mx * h) / w, 0.5 + my);
  const p = swinging(b.mv, cut, reach, T, k, at);
  if (p !== null) {
    const swing = cut !== 's' && cut !== 'm';
    if (swing) drawArc(ctx, w, h, pose, reach, at, o.glow, b.big, o.soft);
    // 빠르게 지나는 장에는 방금 지나온 모습이 옅게 남는다
    if (swing && !o.soft && at > T1 && at < T2) for (const [ago, alpha] of [[26, 0.12], [13, 0.24]] as const) if (at - ago > T1) show(pose(at - ago), alpha);
    show(p);
    return true;
  }
  const u = cl((at - T3) / Math.max(1, endOf(b.mv) - T3));
  if (swing3(cut) === 'dip') {
    // 휘두른 손은 아래로 빠지고, 다시 들어 올린다
    if (u < 0.34) {
      const q = pose(T3 - 1);
      show({ ...q, y: q.y + 0.8 * (u / 0.34) ** 2 });
    } else {
      const v = ease((u - 0.34) / 0.66);
      show(swayed({ ...rest, y: rest.y + 0.7 * (1 - v), a: rest.a + 0.12 * (1 - v) }, v));
    }
    return true;
  }
  const q = pose(T3 - 1);
  const v = ease(u);
  show(swayed({ ...rest, x: mix(q.x, rest.x, v), y: mix(q.y, rest.y, v), a: rest.a + 0.14 * (1 - v), z: mix(q.z, rest.z, v) }, v));
  return true;
}
const swing3 = (cut: Cut): 'dip' | 'ease' => (cut === 's' || cut === 'm' ? 'ease' : SWINGS[cut].back);

/** 두 손 무기 */
function drawBoth(ctx: Ctx, w: number, h: number, name: string, c: Clips, idle: Clip, o: ClipView, shade: Shade): boolean {
  const cx = armX();
  const rest = (dx: number, dy: number, rot: number, key: string, f: Clip): void => {
    // 휴대폰에서는 몬스터를 가리지 않게 낮춰 든다
    const low = UI.touch && key === 'idle' ? 0.13 : 0;
    const at: Put = { cx: cx + low * 0.6, dx: o.dx + dx, dy: o.dy + dy + low, rot: o.rot + rot };
    put(ctx, w, h, f, at);
    if (o.tint !== null) put(ctx, w, h, { ...f, img: stretch(shade(`fp:${name}:${key}`, f.img, o.tint.color), f) }, { ...at, alpha: o.tint.alpha });
  };
  const guard = c.get('guard');
  if (o.guard > 0.04 && guard !== undefined) {
    const k = ease(o.guard);
    if (o.guard > 0.3) rest(o.gx * 0.9, o.gy + 0.34 * (1 - k), -0.1 * (1 - k), 'guard', guard);
    else rest(0, 0.5 * (o.guard / 0.3), 0, 'idle', idle);
    return true;
  }
  const b = o.blow;
  if (b === null || b.mv === 'bash') {
    rest(b === null ? 0 : 0.05, b === null ? 0 : 0.1, 0, 'idle', idle);
    return true;
  }
  const at = beatOf(b, b.t);
  const [ox, oy] = spotOf(w, h, [0.03, 0.09]);
  setMuzzle(ox / w, oy / h);
  const i = BOTH_CUTS.findIndex((t) => at < t);
  const last = BOTH_CUTS[BOTH_CUTS.length - 1];
  const f = c.get(`b${(i < 0 ? BOTH_CUTS.length : i + 1)}`) ?? idle;
  if (i >= 0) {
    const from = i === 0 ? 0 : BOTH_CUTS[i - 1];
    const u = cl((at - from) / (BOTH_CUTS[i] - from));
    const k = i === 1 ? u : ease(u);
    const [x0, y0, x1, y1, r0, r1] = BOTH_GO[i];
    put(ctx, w, h, f, { cx, dx: o.dx + mix(x0, x1, k), dy: o.dy + mix(y0, y1, k), rot: o.rot + mix(r0, r1, k) });
    return true;
  }
  const u = cl((at - last) / Math.max(1, endOf(b.mv) - last));
  if (u < 0.34) {
    const [, , x1, y1, , r1] = BOTH_GO[2];
    put(ctx, w, h, f, { cx, dx: o.dx + x1, dy: o.dy + y1 + 0.75 * (u / 0.34) ** 2, rot: o.rot + r1 });
    return true;
  }
  const v = ease((u - 0.34) / 0.66);
  rest(0, 0.7 * (1 - v), 0.12 * (1 - v), 'idle', idle);
  return true;
}
/** 물들인 그림은 작게 만들어 두므로 원래 크기로 늘린 자리에 놓는다 */
const stretched = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
function stretch(img: HTMLCanvasElement, f: Clip): HTMLCanvasElement {
  const hit = stretched.get(img);
  if (hit !== undefined) return hit;
  const c = document.createElement('canvas');
  c.width = f.img.width;
  c.height = f.img.height;
  c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
  stretched.set(img, c);
  return c;
}

/** 방패를 든 왼손. jab: 방패로 미는 정도 (-0.4 당김 ~ 1 내지름), 밀지 않으면 0. 그렸으면 true */
export function drawShieldClip(ctx: Ctx, w: number, h: number, name: string, o: { guard: number; gx: number; gy: number; dy: number; jab: number; kick: number }, shade: Shade): boolean {
  const c = clipsOf(name);
  const idle = c?.get('idle');
  if (c === null || idle === undefined) return false;
  const guard = c.get('guard') ?? idle;
  const bash = c.get('bash') ?? guard;
  const cx = SHIELD_X - (UI.touch ? 0.12 : 0);
  if (o.jab > 0.12) {
    put(ctx, w, h, bash, { cx: cx + 0.06 * o.jab, dy: o.dy + 0.12 * (1 - o.jab), grow: 0.94 + 0.12 * o.jab, rot: -0.06 * (1 - o.jab) });
    return true;
  }
  if (o.guard > 0.3) {
    const k = ease(cl((o.guard - 0.3) / 0.7));
    const at: Put = { cx: SHIELD_X - (UI.touch ? 0.12 : 0.07) + o.gx - 0.14 * (1 - k), dy: o.dy + o.gy + (UI.touch ? 0.12 : 0.05) + 0.3 * (1 - k) + o.kick * 0.05, rot: -0.1 * (1 - k) + o.kick * 0.05, grow: (UI.touch ? 0.86 : 1) + o.kick * 0.08 };
    put(ctx, w, h, guard, at);
    if (o.kick > 0) put(ctx, w, h, { ...guard, img: stretch(shade(`fp:${name}:guard`, guard.img, '#c8f4ff'), guard) }, { ...at, alpha: o.kick * 0.55 });
    return true;
  }
  // 당길 때는 몸 쪽으로 붙인다
  // 휴대폰에서는 방향 단추 뒤에 낮게 둔다
  put(ctx, w, h, idle, { cx: cx + 0.1 * Math.min(0, o.jab), dy: o.dy + (UI.touch ? 0.24 : 0.17) + 0.36 * (o.guard / 0.3) ** 2 - 0.06 * Math.min(0, o.jab) });
  return true;
}

// ---- 물건 다루기 ----------------------------------------------------------------

/** 장마다 보이는 때의 끝 (ms) */
export const SCENES = { chest: [300, 520, 980] } as const satisfies Record<string, readonly number[]>;
export type Scene = keyof typeof SCENES;
export const sceneMs = (s: Scene): number => SCENES[s][SCENES[s].length - 1];
/** 맨손을 뻗어 지렛대나 종을 잡아당긴다. p: 0 시작 ~ 1 끝 */
export function drawReach(ctx: Ctx, w: number, h: number, p: number): void {
  const f = clipsOf('hand')?.get('reach');
  if (f === undefined) return;
  const go = ease(cl(p / 0.34));
  const pull = ease(cl((p - 0.4) / 0.28));
  const off = cl((p - 0.72) / 0.28) ** 2;
  put(ctx, w, h, f, { cx: armX() - (UI.touch ? 0.04 : 0.13) * go, dx: 0.16 * (1 - go), dy: 0.7 * (1 - go) - (UI.touch ? 0 : 0.13) * go + 0.13 * pull + 0.7 * off, rot: 0.1 * (1 - go), grow: 0.92 + 0.08 * pull });
}
/** 두 손으로 물건을 다루는 장면. 아래에서 올라왔다가 장을 넘긴다 */
export function drawScene(ctx: Ctx, w: number, h: number, s: Scene, t: number, dy: number): void {
  const c = clipsOf(s);
  if (c === null) return;
  const ends = SCENES[s];
  const i = Math.max(0, ends.findIndex((q) => t < q));
  const f = c.get(`${i + 1}`);
  if (f === undefined) return;
  const from = i === 0 ? 0 : ends[i - 1];
  const u = cl((t - from) / 150);
  // 장이 바뀔 때마다 힘을 준 만큼 살짝 움찔한다
  const pop = i === 0 ? 0.9 * (1 - ease(u)) : 0.03 * (1 - ease(u));
  put(ctx, w, h, f, { cx: 0, dy: dy + pop, grow: i === 0 ? 1 : 1 + 0.015 * (1 - ease(u)) });
}
