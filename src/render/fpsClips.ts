// 손과 무기를 한 장에 그린 동작 그림 (v8.1): public/assets/fp/<이름>/<동작>.webp 을 차례로 넘긴다.
// 그림판은 늘 1280×1024이고, 위 끝이 화면 위 끝이다. 화면 높이가 그림판 높이의 1/1.3이라 팔은 화면 아래로 이어진다.
// 무기: idle · guard · 베기 r1~3(오른쪽에서 왼쪽) · l1~3(왼쪽에서 오른쪽) · o1~3(내려치기) · s1~2(찌르기). 2번이 맞는 순간이다.
// 방패: idle · guard · bash. 물건 다루기: chest/1~3. 그림이 없는 무기는 fpsArms.ts가 예전처럼 그린다.
import { assetPaths, assetUrl } from './assetUrl';
import { type Blow, beatOf, endOf, type Move, setMuzzle } from './fpsArms';
import { UI } from './layout';

type Ctx = CanvasRenderingContext2D;
/** 빈 곳을 잘라 낸 그림과 그림판에서의 자리 */
export interface Clip { img: HTMLCanvasElement; x: number; y: number; by?: Turn }
/** 다른 장을 돌리고 옮겨 쓰는 값: 옮김 (화면 높이의 몇 배) · 기울기 (라디안) · 크기. 그림판 아래 끝 가운데가 중심이다 */
interface Turn { dx: number; dy: number; rot: number; grow: number }
type Clips = ReadonlyMap<string, Clip>;

const BW = 1280;
const BH = 1024;
/** 그림판 높이는 화면 높이의 몇 배인가 */
const TALL = 1.3;

// ---- 받아 두기 -----------------------------------------------------------------

const sets = new Map<string, { clips: Map<string, Clip>; left: number; bad: boolean }>();

/** 투명한 둘레를 잘라 낸다 (한 장이 5MB에서 1~2MB로 준다) */
function trim(img: HTMLImageElement): Clip | null {
  const k = 8;
  const small = document.createElement('canvas');
  small.width = Math.ceil(img.naturalWidth / k);
  small.height = Math.ceil(img.naturalHeight / k);
  const g = small.getContext('2d', { willReadFrequently: true });
  if (g === null) return null;
  g.drawImage(img, 0, 0, small.width, small.height);
  const d = g.getImageData(0, 0, small.width, small.height).data;
  let [x0, y0, x1, y1] = [small.width, small.height, -1, -1];
  for (let y = 0; y < small.height; y++)
    for (let x = 0; x < small.width; x++) {
      if (d[(y * small.width + x) * 4 + 3] < 3) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  if (x1 < 0) return null;
  const X = Math.max(0, (x0 - 1) * k);
  const Y = Math.max(0, (y0 - 1) * k);
  const c = document.createElement('canvas');
  c.width = Math.min(img.naturalWidth, (x1 + 2) * k) - X;
  c.height = Math.min(img.naturalHeight, (y1 + 2) * k) - Y;
  c.getContext('2d')?.drawImage(img, -X, -Y);
  // 칼끝이 화면 밖으로 나가는 장은 위와 양옆에 여백을 더 두고 그렸다
  return { img: c, x: X - (img.naturalWidth - BW) / 2, y: Y - (img.naturalHeight - BH) };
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
        const c = trim(img);
        if (c !== null) set.clips.set(path.slice(path.lastIndexOf('/') + 1).replace(/\.\w+$/, ''), c);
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
export const twoHands = (name: string): boolean => clipsOf(name)?.has('b1') === true;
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
  const own = (c.by?.dy ?? 0) * size();
  const dy = Math.max((o.dy ?? 0) + own, 1.01 + lift() - TALL * size()) - own;
  const bx = w / 2 + (o.cx + (o.dx ?? 0)) * h;
  const by = (TALL * size() - lift() + dy) * h;
  ctx.save();
  // 팔꿈치 둘레로 기울인다
  ctx.translate(bx, by);
  if (o.rot !== undefined) ctx.rotate(o.rot);
  if (o.grow !== undefined) ctx.scale(o.grow, o.grow);
  if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
  if (c.by !== undefined) {
    ctx.translate(c.by.dx * size() * h, c.by.dy * size() * h);
    ctx.rotate(c.by.rot);
    ctx.scale(c.by.grow, c.by.grow);
  }
  ctx.drawImage(c.img, (c.x - BW / 2) * s, (c.y - BH) * s, c.img.width * s, c.img.height * s);
  ctx.restore();
}
const ease = (u: number): number => 1 - (1 - u) ** 3;
const cl = (u: number): number => Math.max(0, Math.min(1, u));
const mix = (a: number, b: number, u: number): number => a + (b - a) * u;

// ---- 휘두르기 ------------------------------------------------------------------

/** b: 두 손으로 쏘거나 외운다 (활 · 석궁 · 책) */
type Cut = 'r' | 'l' | 'o' | 's' | 'b';
const CUT: Record<Move, Cut> = {
  slashR: 'r', wideR: 'r', hewR: 'r', cutR: 'r', wave: 'r', spin: 'r',
  slashL: 'l', wideL: 'l', hewL: 'l', cutL: 'l', waveL: 'l', draw: 'l', rise: 'l', gut: 'l',
  over: 'o', slam: 'o', plunge: 'o', stamp: 'o', lift: 'o', toss: 'o', page: 'o',
  stab: 's', stabLow: 's', jut: 's', flick: 's', flickL: 's', shoot: 's', shootFlat: 's', shootHigh: 's', bolt: 's', bash: 's',
};
type P2 = readonly [number, number];
interface Path {
  /** 장마다 움직이는 쪽 [시작 x, 시작 y, 끝 x, 끝 y, 시작 기울기, 끝 기울기] (화면 높이 · 라디안) */
  go: readonly (readonly [number, number, number, number, number, number])[];
  /** 끝난 뒤: 아래로 내렸다가 다시 들기 · 그 자리에서 돌아오기 */
  back: 'dip' | 'ease';
  /** 날 끝과 날 밑동이 지나는 길 (화면 가운데에서, 화면 높이의 몇 배) */
  /** at: 맞는 장이 시작할 때 · 끝날 때 · 끝 장이 시작할 때 날 끝이 길의 어디쯤인가 */
  arc?: { tip: readonly [P2, P2, P2]; base: readonly [P2, P2, P2]; at: readonly [number, number, number] };
}
const PATHS: Record<Cut, Path> = {
  r: { go: [[0, 0, 0.04, -0.03, 0, 0.05], [0.2, -0.05, -0.12, 0.03, 0.16, -0.1], [0.08, -0.08, -0.05, -0.02, 0.05, -0.05]], back: 'dip', arc: { tip: [[0.72, -0.6], [-0.88, -0.52], [-0.6, 0.16]], base: [[0.46, -0.12], [0.05, 0.02], [-0.16, 0.24]], at: [0.5, 0.64, 0.95] } },
  l: { go: [[0.02, 0, -0.03, -0.02, 0, -0.05], [-0.2, 0.02, 0.12, -0.03, -0.16, 0.1], [-0.08, 0.02, 0.05, -0.02, -0.05, 0.04]], back: 'ease', arc: { tip: [[-0.6, -0.5], [0.68, -0.4], [0.86, -0.42]], base: [[-0.24, -0.04], [0.15, 0.16], [0.5, 0.1]], at: [0.6, 0.84, 0.94] } },
  o: { go: [[0, 0.06, 0.02, -0.03, 0, 0.04], [0.03, -0.2, -0.02, 0.1, 0.06, -0.04], [0.02, -0.17, 0, -0.07, 0, -0.03]], back: 'dip', arc: { tip: [[0.15, -0.7], [-0.55, -0.5], [-0.25, 0.12]], base: [[0.3, -0.24], [0.06, -0.02], [0.04, 0.24]], at: [0.3, 0.55, 0.93] } },
  s: { go: [[0, 0, 0.05, 0.06, 0, 0.05], [0.06, 0.08, -0.01, -0.02, 0.04, 0]], back: 'ease' },
  b: { go: [[0, 0.07, 0, 0, 0, 0], [0, 0, 0.012, 0.014, 0, 0.012], [0, -0.03, 0, 0.03, -0.03, 0.02]], back: 'dip' },
};
/** 장이 바뀌는 때 (ms, 맞는 때는 170) */
const CUTS3 = [100, 222, 335];
const CUTS2 = [112, 300];
/** 시위를 놓는(주문이 나가는) 때는 150이다 */
const CUTSB = [56, 150, 330];

/** 따로 그리지 않은 장은 손 모양이 같은 다른 장을 돌리고 옮겨 쓴다 */
const TURNED: Readonly<Record<string, { from: string; by: Turn }>> = {
  l1: { from: 's2', by: { dx: -0.368, dy: -0.077, rot: 0, grow: 1.1 } },
  l2: { from: 'r1', by: { dx: -0.48, dy: 0.022, rot: 0.209, grow: 0.87 } },
  l3: { from: 'r1', by: { dx: 0.108, dy: 0.163, rot: -0.14, grow: 0.93 } },
  o1: { from: 's2', by: { dx: 0.005, dy: -0.226, rot: 0.105, grow: 1.3 } },
  o2: { from: 's2', by: { dx: -0.005, dy: -0.119, rot: -0.07, grow: 1.05 } },
  o3: { from: 'r3', by: { dx: 0.035, dy: 0.096, rot: 0.262, grow: 0.95 } },
};
/** 쥔 곳에서 끝까지의 길이 (미터, 한손검 0.85). 궤적의 크기와 주문이 나가는 자리에 쓴다 */
const REACH: Readonly<Record<string, number>> = { longsword: 0.85, shortsword: 0.64, zweihander: 0.88, rapier: 0.88, greataxe: 0.61, handaxe: 0.53, dagger: 0.47, stiletto: 0.47, staff: 0.51, crystalStaff: 0.51, runicStaff: 0.51, archmageStaff: 0.53, arcaneWand: 0.51, emberWand: 0.46, frostWand: 0.51, recurveBow: 0.06, longbow: 0.06, crossbow: 0.54 };
/** 맞는 순간 쥔 곳과 무기가 뻗은 쪽 (눈에서 본 공간) */
const AIM: Record<Cut, readonly [number, number, number, number, number, number]> = {
  r: [0.14, 0.14, 0.7, -0.85, -0.45, 0.28],
  l: [0.03, 0.13, 0.6, 0.75, -0.55, 0.36],
  o: [0.09, 0.08, 0.62, -0.4, -0.88, 0.25],
  s: [0.11, 0.17, 0.62, -0.22, -0.68, 0.7],
  b: [0.03, 0.09, 1, 0, 0, 0],
};
const turned = new WeakMap<Clip, Map<string, Clip>>();
function frameOf(c: Clips, key: string): Clip | undefined {
  const own = c.get(key);
  if (own !== undefined) return own;
  const t = TURNED[key];
  const src = t === undefined ? undefined : c.get(t.from);
  if (src === undefined) return undefined;
  let m = turned.get(src);
  if (m === undefined) turned.set(src, (m = new Map()));
  let f = m.get(key);
  if (f === undefined) m.set(key, (f = { ...src, by: t.by }));
  return f;
}

/** 이 동작에 쓸 그림들. 없으면 가까운 다른 동작 */
function framesOf(c: Clips, want: Cut): { cut: Cut; list: Clip[] } | null {
  for (const k of [c.has('b1') ? 'b' : want, 'r', 'l', 'o', 's'] as const) {
    const list: Clip[] = [];
    for (let i = 1; i <= PATHS[k].go.length; i++) {
      const f = frameOf(c, `${k}${i}`);
      if (f !== undefined) list.push(f);
    }
    if (list.length === PATHS[k].go.length) return { cut: k, list };
  }
  return null;
}

const bez = (q: readonly [P2, P2, P2], u: number): [number, number] => [(1 - u) ** 2 * q[0][0] + 2 * u * (1 - u) * q[1][0] + u * u * q[2][0], (1 - u) ** 2 * q[0][1] + 2 * u * (1 - u) * q[1][1] + u * u * q[2][1]];
/** 날이 지나간 자리에 남는 빛 */
function drawArc(ctx: Ctx, w: number, h: number, p: Path, at: number, color: string, big: boolean, soft: boolean, reach: number): void {
  if (p.arc === undefined || at < 100 || at > 330 || reach < 0.2) return;
  // 짧은 무기는 끝이 지나는 길도 손 가까이에 있다
  const far = Math.min(1.1, reach / 0.85);
  const { base } = p.arc;
  const tipPath = p.arc.tip.map((q, i) => [mix(base[i][0], q[0], far), mix(base[i][1], q[1], far)]) as unknown as readonly [P2, P2, P2];
  // 맞는 장이 나오는 순간 날이 이미 지나온 만큼 한 번에 그어지고, 꼬리가 뒤따라 사라진다
  const [h0, h1, h2] = p.arc.at;
  const head = at < 222 ? mix(h0, h1, (at - 100) / 122) : mix(h2, 1, ease(cl((at - 222) / 60)));
  const tail = Math.min(head, at < 222 ? mix(0, h1 * 0.7, ((at - 100) / 122) ** 1.5) : mix(h1 * 0.7, 1, cl((at - 222) / 100)));
  const n = 40;
  // 그림판과 같은 자리 · 크기로 옮긴다
  const X = (q: P2): [number, number] => spotOf(w, h, q);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = color;
  // 날 끝 쪽은 밝은 선, 안쪽으로 갈수록 옅어진다 (넓은 띠부터 겹쳐 그린다)
  for (const [wide, power] of [[0.72, 0.1], [0.46, 0.12], [0.24, 0.16], [0.07, 0.4]] as const) {
    for (let i = 0; i < n; i++) {
      const u0 = mix(tail, head, i / n);
      const u1 = mix(tail, head, (i + 1) / n);
      if (u1 - u0 < 0.001) continue;
      // 뒤로 갈수록 가늘고 옅다
      const k0 = i / n;
      const k1 = (i + 1) / n;
      const A = bez(tipPath, u0);
      const B = bez(tipPath, u1);
      const a = bez(p.arc.base, u0);
      const b = bez(p.arc.base, u1);
      const q0 = X(A);
      const q1 = X(B);
      const q2 = X([mix(B[0], b[0], wide * k1), mix(B[1], b[1], wide * k1)]);
      const q3 = X([mix(A[0], a[0], wide * k0), mix(A[1], a[1], wide * k0)]);
      ctx.globalAlpha = k1 ** 2 * power * (soft ? 0.4 : big ? 1.35 : 1) * (1 - tail * 0.6) * cl((at - 92) / 24);
      ctx.beginPath();
      ctx.moveTo(q0[0], q0[1]);
      ctx.lineTo(q1[0], q1[1]);
      ctx.lineTo(q2[0], q2[1]);
      ctx.lineTo(q3[0], q3[1]);
      ctx.fill();
    }
  }
  ctx.restore();
}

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
  const idle = c?.get('idle');
  if (c === null || idle === undefined) return false;
  const cx = armX();
  const rest = (dx: number, dy: number, rot: number, key: string, f: Clip): void => {
    // 휴대폰에서 두 손으로 든 무기는 몬스터를 가리지 않게 낮춰 든다
    const low = UI.touch && key === 'idle' && c.has('b1') ? 0.13 : 0;
    const at: Put = { cx: cx + low * 0.6, dx: o.dx + dx, dy: o.dy + dy + low, rot: o.rot + rot };
    put(ctx, w, h, f, at);
    if (o.tint !== null) put(ctx, w, h, { ...f, img: stretch(shade(`fp:${name}:${key}`, f.img, o.tint.color), f) }, { ...at, alpha: o.tint.alpha });
  };
  // 막기: 무기를 가로로 들어 올린다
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
  const got = framesOf(c, CUT[b.mv]);
  if (got === null) {
    rest(0, 0, 0, 'idle', idle);
    return true;
  }
  const P = PATHS[got.cut];
  const reach = REACH[name] ?? 0.85;
  const m = AIM[got.cut];
  const z = m[2] + m[5] * reach;
  setMuzzle(...spotOf(w, h, [(m[0] + m[3] * reach) / z, (m[1] + m[4] * reach) / z]));
  const cuts = got.cut === 'b' ? CUTSB : got.list.length === 3 ? CUTS3 : CUTS2;
  const last = cuts[cuts.length - 1];
  const i = cuts.findIndex((t) => at < t);
  if (i >= 0) {
    const from = i === 0 ? 0 : cuts[i - 1];
    const u = cl((at - from) / (cuts[i] - from));
    // 준비는 천천히 당기고, 맞는 장은 빠르게 지나가고, 끝 장은 힘이 빠지며 멈춘다
    const k = i === 0 ? ease(u) : i === got.list.length - 1 ? ease(u) : u;
    const [x0, y0, x1, y1, r0, r1] = P.go[i];
    const spot = (q: number): Put => ({ cx, dx: o.dx + mix(x0, x1, q), dy: o.dy + mix(y0, y1, q), rot: o.rot + mix(r0, r1, q) });
    if (i > 0) drawArc(ctx, w, h, P, at, o.glow, b.big, o.soft, reach);
    // 빠르게 지나는 장에는 방금 지나온 모습이 옅게 남는다
    if (i === 1 && got.cut !== 'b' && !o.soft) for (const [ago, alpha] of [[0.3, 0.14], [0.15, 0.26]] as const) if (k - ago > -0.1) put(ctx, w, h, got.list[i], { ...spot(k - ago), alpha });
    put(ctx, w, h, got.list[i], spot(k));
    return true;
  }
  const end = endOf(b.mv);
  const u = cl((at - last) / Math.max(1, end - last));
  drawArc(ctx, w, h, P, at, o.glow, b.big, o.soft, reach);
  if (P.back === 'dip' && u < 0.34) {
    const [, , x1, y1, , r1] = P.go[P.go.length - 1];
    put(ctx, w, h, got.list[got.list.length - 1], { cx, dx: o.dx + x1, dy: o.dy + y1 + 0.75 * (u / 0.34) ** 2, rot: o.rot + r1 });
    return true;
  }
  const v = P.back === 'dip' ? ease((u - 0.34) / 0.66) : ease(u);
  rest(P.back === 'dip' ? 0 : -0.03 * (1 - v), (P.back === 'dip' ? 0.7 : 0.1) * (1 - v), (P.back === 'dip' ? 0.12 : 0.05) * (1 - v), 'idle', idle);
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
