// 마법책 (v8.1.5): 손과 책을 함께 그린 여섯 장을 차례로 넘긴다. 빛은 그림에 없고, 책마다 다른 색으로 여기서 그린다.
// a1 들고 있기 · a2 책장 넘기기 · a3 기운 모으기 · a4 손바닥으로 쏘기 · a5 들어 올리기 · a6 막기
import { beatOf, endOf, setMuzzle } from './fpsArms';
import { cl, ease, layer, mix, type P2, type Shade, type Sheet, type SheetView } from './fpsBow';
import { UI } from './layout';

type Ctx = CanvasRenderingContext2D;
/** 그림에서의 자리: 왼쪽 책장의 마법진 · 기운을 받친 손바닥 위 · 뻗은 손바닥 · 들어 올린 책장 위 */
const RUNE: P2 = [-0.081, 0.2];
const ORB: P2 = [0.262, 0.085];
const PALM: P2 = [0.172, 0.068];
const PAGES: P2 = [0.02, -0.02];

export function drawBookSheet(ctx: Ctx, w: number, h: number, name: string, c: Sheet, o: SheetView & { now: number; glow: string }, shade: Shade): void {
  const lie = layer(ctx, w, h, name, c, o, shade);
  // 휴대폰은 단추 위로 올리되, 몬스터를 가리지 않게 작게 든다
  const small = UI.touch ? 0.8 : 1;
  const home: P2 = UI.touch ? [-0.045, -0.09] : [0, -0.02];
  /** 들어 올린 책이 몬스터의 몸을 덮지 않을 만큼 낮춘다 */
  const aloft = UI.touch ? 0.1 : 0.05;
  /** 그림 한 장과, 그 위의 빛 [자리, 크기, 세기] */
  const show = (key: string, x: number, y: number, rot: number, k = 1, at?: P2, r = 0, a = 0): void => {
    const px = home[0] + x + o.dx;
    const py = home[1] + y + o.dy;
    lie(key, px, py, rot + o.rot, small * k);
    if (at !== undefined && a > 0.01) shine(ctx, w / 2 + (px + at[0] * small * k) * h, (0.5 + py + at[1] * small * k) * h, r * h, o.glow, a * (o.soft ? 0.5 : 1));
  };
  /** 쉬는 동안 마법진이 은은하게 빛난다 */
  const idle = (x: number, y: number, rot: number): void => show('a1', x, y, rot, 1, RUNE, 0.1, 0.2 + 0.07 * Math.sin(o.now / 760));
  if (o.guard > 0.04) {
    const k = ease(o.guard);
    if (o.guard > 0.25) lie('a6', o.gx * 0.9 + o.dx, (UI.touch ? -0.1 : 0) + o.gy + o.dy + 0.36 * (1 - k), 0.1 * (1 - k) + o.rot, UI.touch ? 0.9 : 1);
    else idle(0, 0.5 * (o.guard / 0.25), 0);
    return;
  }
  const b = o.blow !== null && o.blow.mv !== 'bash' ? o.blow : null;
  const at = b === null ? -1 : beatOf(b, b.t);
  const end = b === null ? 0 : endOf(b.mv);
  if (b === null || at >= end) {
    idle(0, 0, 0);
    return;
  }
  const from = b.mv === 'lift' ? PAGES : PALM;
  setMuzzle(0.5 + ((home[0] + from[0] * small) * h) / w, 0.5 + home[1] + (b.mv === 'lift' ? aloft : 0) + from[1] * small);
  const flash = Math.exp(-Math.max(0, at - 150) / 80);
  if (b.mv === 'lift') {
    // 큰 주문: 책을 들어 올리고, 책장이 날리는 동안 빛이 쏟아진다
    if (at < 150) {
      const u = ease(at / 120);
      show('a5', 0, aloft + mix(0.24, 0, u) - 0.02 * cl((at - 110) / 40), 0, 1, PAGES, mix(0.05, 0.14, cl(at / 150)), 0.5 * cl(at / 110));
    } else if (at < 400) {
      const q = at - 150;
      const sway = o.soft ? 0 : 0.003 * Math.sin(q / 17) * Math.exp(-q / 160);
      show('a5', sway, aloft - 0.02 * flash, 0, 1 + 0.03 * flash, PAGES, 0.14 + 0.08 * flash, 0.28 * cl((400 - at) / 150) + 0.34 * flash);
    } else if (at < 500) show('a5', 0, aloft + 0.3 * ease((at - 400) / 100) ** 2, 0);
    else {
      const u = ease((at - 500) / Math.max(1, end - 500));
      idle(0, 0.2 * (1 - u), 0);
    }
    return;
  }
  if (at < 100) {
    // 손바닥 위에 기운을 모은다
    const u = ease(at / 60);
    show('a3', mix(0.03, 0, u), mix(0.06, 0, u) - 0.008 * cl(at / 100), 0, 1, ORB, mix(0.03, 0.095, cl(at / 90)), 0.95 * cl(at / 45));
  } else if (at < 150) {
    // 팔을 뻗는다
    const u = cl((at - 100) / 50) ** 2;
    show('a4', mix(0.05, 0, u), mix(0.05, 0, u), mix(0.05, 0, u), mix(0.94, 1, u), PALM, 0.085, 0.9);
  } else if (at < 330) {
    const kick = Math.exp(-(at - 150) / 70);
    show('a4', 0.012 * kick, 0.016 * kick, 0.012 * kick, 1 + 0.03 * kick, PALM, 0.09 + 0.1 * flash, flash);
  } else if (at < 480) {
    // 다음 주문을 찾아 책장을 넘긴다
    const u = ease((at - 330) / 80);
    show('a2', 0.03 * (1 - u) - 0.012 * cl((at - 400) / 80), 0.05 * (1 - u), 0.02 * (1 - u));
  } else {
    const u = ease((at - 480) / Math.max(1, end - 480));
    idle(0, 0.014 * (1 - u), 0);
  }
}

/** 둥근 빛 덩이: 가운데는 희고 가장자리로 갈수록 책의 빛깔이 된다 */
function shine(ctx: Ctx, x: number, y: number, r: number, color: string, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, '#ffffffb8');
  g.addColorStop(0.22, `${color}c0`);
  g.addColorStop(0.55, `${color}40`);
  g.addColorStop(1, `${color}00`);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = Math.min(1, a);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}
