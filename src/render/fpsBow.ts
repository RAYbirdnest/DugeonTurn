// 활쏘기 (v8.1.2): 왼손이 쥔 활 · 시위 · 화살 · 시위를 건 오른손을 매 순간 맞춰 그린다.
// 조각 그림은 scripts/fp/archer.py가 만든다. 화살은 시위에서 활의 손 위를 지나 타격 지점을 향하고, 시위는 손가락 사이를 지난다.
import { type Blow, beatOf, endOf, setMuzzle } from './fpsArms';
import type { Clip } from './fpsClips';
import { SPOTS } from './fpsSpots';
import { UI } from './layout';

type Ctx = CanvasRenderingContext2D;
/** 화면 가운데에서 잰 자리 (화면 높이의 몇 배, 아래가 양수) */
type P2 = readonly [number, number];

/** 조각 그림에서 화면 높이에 해당하는 픽셀 · 그림을 그린 거리 (미터) */
const UNIT = 1024 / 1.3;
const DRAWN = 0.68;
const HAND_Z = 0.62;
/** 화살 길이 · 화살 그림의 높이 · 손 위에서 화살이 얹히는 높이 · 활에서 쉬는 시위까지 (미터) */
const LONG = 0.74;
const THICK = 0.0447;
const REST_UP = 0.084;
const BRACE = 0.1;
/** 겨누는 곳까지의 거리 (미터) */
const FAR = 2.6;

export interface BowArt { bow: Clip; hold: Clip; pull: Clip; palm: Clip; arrow: Clip; top: P2; low: P2 }
export function bowArt(name: string, c: ReadonlyMap<string, Clip>, hand: ReadonlyMap<string, Clip> | null): BowArt | null {
  const [bow, hold, pull, palm, arrow] = [c.get('bow'), hand?.get('hold'), hand?.get('pull'), hand?.get('palm'), hand?.get('arrow')];
  const top = SPOTS[`${name}/top`];
  const low = SPOTS[`${name}/low`];
  return bow === undefined || hold === undefined || pull === undefined || palm === undefined || arrow === undefined || top === undefined || low === undefined ? null : { bow, hold, pull, palm, arrow, top, low };
}

const cl = (u: number): number => Math.max(0, Math.min(1, u));
const ease = (u: number): number => 1 - (1 - cl(u)) ** 3;
const soft2 = (u: number): number => cl(u) ** 2 * (3 - 2 * cl(u));
const mix = (a: number, b: number, u: number): number => a + (b - a) * u;
const mix2 = (a: P2, b: P2, u: number): P2 => [mix(a[0], b[0], u), mix(a[1], b[1], u)];
const add = (a: P2, x: number, y: number): P2 => [a[0] + x, a[1] + y];
const turn = (x: number, y: number, a: number): P2 => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

/** 휴대폰은 조금 멀리 들어 작게 그린다 */
const far = (): number => (UI.touch ? 1.3 : 1);
/** 활을 쥔 손까지의 거리: 쏠 때는 팔을 쭉 뻗는다 */
const bowZ = (raise: number): number => mix(0.8, 0.96, raise) * far();

/** 쥔 곳에서 화살이 얹히는 곳까지 · 쉬는 시위에서 화살을 거는 곳까지 */
const toRest = (cant: number, zb: number): P2 => turn(-0.012 / zb, -REST_UP / zb, cant);
const toString = (A: BowArt, cant: number, zb: number): P2 => turn((A.top[0] / UNIT) * (DRAWN / zb), -REST_UP / zb, cant);

/** 겨누는 곳 P를 화살이 가리키도록, 화살을 거는 곳 N에서 활의 자리를 셈한다 */
function gripFor(N: P2, zn: number, P: P2, cant: number, zb: number): P2 {
  const u = (zb - zn) / (FAR - zn);
  const R: P2 = [(N[0] * zn * (1 - u) + P[0] * FAR * u) / zb, (N[1] * zn * (1 - u) + P[1] * FAR * u) / zb];
  const [x, y] = toRest(cant, zb);
  return [R[0] - x, R[1] - y];
}

export interface BowView {
  blow: Blow | null;
  /** 타격 지점 */
  aim: P2;
  dx: number;
  dy: number;
  rot: number;
  soft: boolean;
  tint: { color: string; alpha: number } | null;
}
type Shade = (key: string, img: HTMLCanvasElement, color: string) => HTMLCanvasElement;

export function drawBow(ctx: Ctx, w: number, h: number, name: string, A: BowArt, o: BowView, shade: Shade): void {
  const DEG = Math.PI / 180;
  const b = o.blow !== null && o.blow.mv !== 'bash' ? o.blow : null;
  const at = b === null ? -1 : beatOf(b, b.t);

  // 쉬는 자세: 오른쪽 아래에 낮춰 들고 화살은 앞을 본다
  const cant0 = 15 * DEG;
  const G0: P2 = UI.touch ? [0.33, 0.05] : [0.36, 0.31];
  // 다 당긴 자세: 화살이 타격 지점을 똑바로 겨눈다
  const high = b?.mv === 'shootHigh';
  const T: P2 = high ? [o.aim[0], o.aim[1] - 0.16] : o.aim;
  const cant1 = (b?.mv === 'shootFlat' ? 30 : high ? 5 : 11) * DEG;
  const zf = 0.35 * far();
  const NF: P2 = UI.touch ? [T[0] + 0.33, T[1] + 0.19] : [T[0] + 0.42, T[1] + 0.31];
  const GF = gripFor(NF, zf, T, cant1, bowZ(1));

  /** 활을 든 정도 · 시위를 당긴 정도 · 화살이 있나 */
  let raise = 0;
  let pulled = 0;
  let nocked = true;
  /** 시위를 떠난 손의 자리 (null이면 시위에 걸려 있다) · 시위의 떨림 · 활의 되튐 */
  let loose: P2 | null = null;
  /** 새 화살을 거는 정도 (0 ~ 1) */
  let back = 0;
  let hum = 0;
  let jolt = 0;
  if (b !== null) {
    const end = endOf(b.mv);
    if (at < 150) {
      raise = ease(at / 88);
      pulled = soft2((at - 14) / 104);
    } else if (at < end) {
      const q = at - 150;
      raise = 1 - soft2((at - 320) / (end - 320));
      pulled = Math.max(0, 1 - q / 12);
      hum = pulled > 0 ? 0 : Math.exp(-q / 55) * Math.sin(q / 6) * (o.soft ? 0.3 : 1);
      jolt = Math.exp(-q / 90) * Math.sin(Math.min(Math.PI, q / 45));
      nocked = at > 372;
      // 손은 뒤로 튕겨 나갔다가 새 화살을 집으러 내려가고, 아래에서 올라와 다시 건다
      const away: P2 = add(NF, 0.09, 0.035);
      const down: P2 = add(NF, 0.26, 0.72);
      const u1 = ease(q / 60);
      const u2 = soft2((at - 225) / 140);
      loose = mix2(mix2(NF, away, u1), down, u2);
      back = soft2((at - 372) / (end - 372));
    }
  }
  const zb = bowZ(raise);
  const zr = zb - BRACE * far();
  const cant = mix(cant0, cant1, raise) + o.rot + jolt * 0.07;
  const G = add(mix2(G0, GF, raise), o.dx * (1 - pulled), o.dy * (1 - pulled) - jolt * 0.012);
  const S = toString(A, cant, zb);
  const still: P2 = [G[0] + S[0], G[1] + S[1]];
  // 시위에 건 손: 쉬는 시위에서 다 당긴 자리까지
  let N = mix2(still, add(NF, 0, pulled > 0.98 && at < 150 && !o.soft ? Math.sin(at / 5) * 0.0012 : 0), pulled);
  let zn = mix(zr, zf, pulled);
  let hold = N;
  let zh = zn;
  if (loose !== null) {
    hold = mix2(loose, still, back);
    zh = mix(zf, zr, back);
    // 새 화살은 손에 들려 올라온다
    N = hold;
    zn = zh;
  }
  const px = (p: P2): [number, number] => [w / 2 + p[0] * h, (0.5 + p[1]) * h];

  /** 조각을 쥔 곳에 맞춰 놓는다 */
  const lay = (c: Clip, p: P2, s: number, a: number, key: string, sx = 1, sy = 1, ox = 0, oy = 0): void => {
    const k = (h / UNIT) * s;
    ctx.save();
    ctx.translate(...px(p));
    ctx.rotate(a);
    ctx.scale(sx, sy);
    ctx.drawImage(c.img, (c.x - ox) * k, (c.y - oy) * k, c.img.width * k, c.img.height * k);
    if (o.tint !== null) {
      ctx.globalAlpha *= o.tint.alpha;
      ctx.drawImage(shade(`fp:${key}`, c.img, o.tint.color), (c.x - ox) * k, (c.y - oy) * k, c.img.width * k, c.img.height * k);
    }
    ctx.restore();
  };
  // 당길수록 활채가 몸 쪽으로 휜다
  const bend = 1 + 0.5 * pulled + hum * 0.05;
  const flat = 1 - 0.045 * pulled;
  const sb = DRAWN / zb;
  lay(A.bow, G, sb, cant, `${name}:bow`, bend, flat);
  lay(A.hold, G, sb, cant, 'hand:hold');

  // 시위
  const tip = (q: P2): P2 => {
    const [x, y] = turn((q[0] / UNIT) * sb * bend, (q[1] / UNIT) * sb * flat, cant);
    return [G[0] + x, G[1] + y];
  };
  const onString = loose === null;
  const palm = onString ? N : hold;
  // 손의 크기: 가까이 당길수록 커지지만 화면을 다 가리지는 않게 한다
  const zs = mix(0.6, 0.5, cl((zr - (onString ? zn : zh)) / (zr - zf))) * far();
  const twist = mix(4, 10, pulled) * DEG;
  // 검지와 중지 사이가 화살을 거는 곳이다
  const hand = (c: Clip, key: string): void => lay(c, palm, HAND_Z / zs, twist, key, 1, 1, -31, -36);
  hand(A.palm, 'hand:palm');
  const a = px(tip(A.top));
  const c = px(tip(A.low));
  const m = px(onString ? N : pulled > 0 ? mix2(still, NF, pulled) : add(still, ...turn(hum * 0.03, 0, cant)));
  const cord = (color: string, k: number): void => {
    ctx.strokeStyle = color;
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1, (0.0026 / zb) * h) * k;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    if (onString || pulled > 0) ctx.lineTo(m[0], m[1]);
    else ctx.quadraticCurveTo(2 * m[0] - (a[0] + c[0]) / 2, 2 * m[1] - (a[1] + c[1]) / 2, c[0], c[1]);
    ctx.lineTo(c[0], c[1]);
    ctx.stroke();
  };
  ctx.save();
  cord('rgba(20,13,9,0.85)', 2);
  cord('#e2d3ab', 1);
  ctx.restore();

  if (nocked) {
    const [rx, ry] = toRest(cant, zb);
    drawArrow(ctx, w, h, A.arrow, N, zn, [G[0] + rx, G[1] + ry], zb);
  }
  hand(A.pull, 'hand:pull');

  // 화살이 떠나는 자리: 다 당겼을 때의 촉
  const [tx, ty] = toRest(cant1, bowZ(1));
  const end = along(NF, zf, [GF[0] + tx, GF[1] + ty], bowZ(1), LONG);
  setMuzzle(0.5 + (end[0] * h) / w, 0.5 + end[1]);
}

/** 화살을 거는 곳에서 활 위로 뻗은 선에서 d미터 떨어진 점 [오른쪽, 아래, 거리] */
function along(N: P2, zn: number, R: P2, zr: number, d: number): [number, number, number] {
  const [x, y, z] = [N[0] * zn, N[1] * zn, zn];
  const [a, b, c] = [R[0] * zr - x, R[1] * zr - y, zr - z];
  const q = d / Math.hypot(a, b, c);
  const f = z + c * q;
  return [(x + a * q) / f, (y + b * q) / f, f];
}
/** 화살을 잘게 나눠 원근대로 그린다 (가까운 깃은 크고 먼 촉은 작다) */
function drawArrow(ctx: Ctx, w: number, h: number, c: Clip, N: P2, zn: number, R: P2, zr: number): void {
  const n = 30;
  const p0 = along(N, zn, R, zr, 0);
  const p1 = along(N, zn, R, zr, LONG);
  const X = (p: readonly number[]): number => w / 2 + p[0] * h;
  const Y = (p: readonly number[]): number => (0.5 + p[1]) * h;
  const dx = X(p1) - X(p0);
  const dy = Y(p1) - Y(p0);
  const full = Math.hypot(dx, dy);
  if (full < 2) return;
  ctx.save();
  ctx.translate(X(p0), Y(p0));
  ctx.rotate(Math.atan2(dy, dx));
  // 왼쪽을 겨눠도 밝은 깃이 위로 온다
  if (dx < 0) ctx.scale(1, -1);
  let from = 0;
  for (let i = 0; i < n; i++) {
    const q = along(N, zn, R, zr, (LONG * (i + 1)) / n);
    const to = Math.hypot(X(q) - X(p0), Y(q) - Y(p0));
    const mid = along(N, zn, R, zr, (LONG * (i + 0.5)) / n);
    const th = (THICK / mid[2]) * h;
    ctx.drawImage(c.img, (c.img.width * i) / n, 0, c.img.width / n, c.img.height, from, -th / 2, to - from + 0.6, th);
    from = to;
  }
  ctx.restore();
}

// ---- 통그림 활 (손과 활을 함께 그린 여섯 장) ------------------------------------------
// a1 들고 있기 · a2 화살 걸기 · a3 반쯤 당기기 · a4 끝까지 당기기 · a5 쏜 직후 · a6 막기
// 한 칸은 화면 높이의 1.24배를 담는다. 자리는 겨누는 곳(화면 가운데)에서 잰다.

/** 한 칸이 담는 크기 · 칸의 가운데 (화면 높이의 몇 배). 막기만 가운데가 다르다 */
const SPAN = 1.24;
const MID = (key: string): P2 => (key === 'a6' ? [0.14, 0.06] : [0.3, 0.06]);
/** 밑그림에서 화살이 겨누는 곳 · 다 당겼을 때 촉의 자리 */
const AIMED: P2 = [0, -0.025];
const TIP_AT: P2 = [0.075, 0.03];
export const hasBowSheet = (c: ReadonlyMap<string, Clip>): boolean => c.has('a1') && c.has('a4') && c.has('a5');

export function drawBowSheet(ctx: Ctx, w: number, h: number, name: string, c: ReadonlyMap<string, Clip>, o: BowView & { guard: number; gx: number; gy: number }, shade: Shade): void {
  const lie = (key: string, x: number, y: number, rot: number, k: number): void => {
    const f = c.get(key) ?? c.get('a1');
    if (f === undefined) return;
    // 빈 곳을 잘라 둔 그림은 자리와 배율을 fpsSpots.ts에서 읽는다
    const own = SPOTS[`${name}/${key}`];
    const unit = SPOTS[`${name}/unit`]?.[0] ?? f.img.width / SPAN;
    const [mx, my] = MID(key);
    const ox = own?.[0] ?? (mx - SPAN / 2) * unit;
    const oy = own?.[1] ?? (my - SPAN / 2) * unit;
    const s = (h / unit) * k;
    ctx.save();
    ctx.translate(w / 2 + x * h, (0.5 + y) * h);
    ctx.rotate(rot);
    ctx.drawImage(f.img, ox * s, oy * s, f.img.width * s, f.img.height * s);
    if (o.tint !== null) {
      ctx.globalAlpha *= o.tint.alpha;
      ctx.drawImage(shade(`fp:${name}:${key}`, f.img, o.tint.color), ox * s, oy * s, f.img.width * s, f.img.height * s);
    }
    ctx.restore();
  };
  const small = UI.touch ? 0.84 : 1;
  // 쉬는 자리: 휴대폰은 단추 위로 올린다
  const home: P2 = UI.touch ? [0, -0.13] : [0, 0];
  const rest = (key: string, x: number, y: number, rot: number): void => lie(key, home[0] + x + o.dx, home[1] + y + o.dy, rot + o.rot, small);
  if (o.guard > 0.04) {
    const k = ease(o.guard);
    if (o.guard > 0.25) lie('a6', o.gx * 0.9 + o.dx, (UI.touch ? -0.1 : 0) + o.gy + o.dy + 0.36 * (1 - k), 0.12 * (1 - k) + o.rot, small);
    else rest('a1', 0, 0.5 * (o.guard / 0.25), 0);
    return;
  }
  const b = o.blow !== null && o.blow.mv !== 'bash' ? o.blow : null;
  const at = b === null ? -1 : beatOf(b, b.t);
  const end = b === null ? 0 : endOf(b.mv);
  if (b === null || at >= end) {
    rest('a1', 0, 0, 0);
    return;
  }
  const high = b.mv === 'shootHigh';
  const T: P2 = [o.aim[0], o.aim[1] - (high ? 0.14 : 0)];
  const base: P2 = [T[0] - AIMED[0] * small, T[1] - AIMED[1] * small];
  const lean = b.mv === 'shootFlat' ? 0.16 : high ? -0.1 : 0;
  setMuzzle(0.5 + ((base[0] + TIP_AT[0] * small) * h) / w, 0.5 + base[1] + TIP_AT[1] * small);
  const shoot = (key: string, x: number, y: number, rot: number, k = 1): void => lie(key, base[0] + x, base[1] + y, lean + rot, small * k);
  if (at < 46) {
    // 낮춰 든 활을 세워 올리며 당기기 시작한다
    const u = ease(at / 46);
    shoot('a3', mix(0.07, 0.005, u), mix(0.13, 0.008, u), mix(0.1, 0, u));
  } else if (at < 150) {
    const u = ease((at - 46) / 60);
    const shake = at > 110 && !o.soft ? Math.sin(at / 5) * 0.0011 : 0;
    shoot('a4', mix(-0.03, 0, u), mix(-0.022, 0, u) + shake, mix(-0.02, 0, u), mix(0.97, 1, u));
  } else if (at < 322) {
    // 시위를 놓은 활이 앞으로 튀었다가 내려온다
    const q = at - 150;
    const kick = Math.exp(-q / 60) * Math.sin(Math.min(Math.PI, q / 26));
    const fall = soft2((at - 246) / 76);
    shoot('a5', 0.006 * kick, -0.02 * kick + 0.46 * fall, -0.035 * kick + 0.1 * fall, 1 + 0.02 * kick);
  } else if (at < 460) {
    const u = ease((at - 322) / 104);
    rest('a2', 0.03 * (1 - u), 0.5 * (1 - u), 0.1 * (1 - u));
  } else {
    const u = ease((at - 460) / (end - 460));
    rest('a1', mix(-0.03, 0, u), mix(-0.05, 0, u), mix(-0.06, 0, u));
  }
}
