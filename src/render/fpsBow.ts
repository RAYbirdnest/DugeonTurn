// 활쏘기 (v8.1.3): 손과 활을 함께 그린 여섯 장을 차례로 넘긴다.
// 그림은 scripts/fp/bowsheet.py가 초록 배경 한 장에서 잘라 만든다. 당긴 그림은 화살이 타격 지점을 가리키도록 놓는다.
import { type Blow, beatOf, endOf, setMuzzle } from './fpsArms';
import type { Clip } from './fpsClips';
import { SPOTS } from './fpsSpots';
import { UI } from './layout';

type Ctx = CanvasRenderingContext2D;
/** 화면 가운데에서 잰 자리 (화면 높이의 몇 배, 아래가 양수) */
type P2 = readonly [number, number];
type Shade = (key: string, img: HTMLCanvasElement, color: string) => HTMLCanvasElement;

const cl = (u: number): number => Math.max(0, Math.min(1, u));
const ease = (u: number): number => 1 - (1 - cl(u)) ** 3;
const soft2 = (u: number): number => cl(u) ** 2 * (3 - 2 * cl(u));
const mix = (a: number, b: number, u: number): number => a + (b - a) * u;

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
  const small = UI.touch ? 0.95 : 1;
  // 쉬는 자리: 휴대폰은 단추 위로 올린다
  const home: P2 = UI.touch ? [0, -0.17] : [0, 0];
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
