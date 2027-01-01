// 던전 안 메뉴 (v7.9): 로비에 가지 않고 옵션을 바꾸고, 원하면 던전을 포기하고 나간다.
import { FONT_SCALES, fullscreenButton, inRect, MIN_TOUCH, UI, type Rect } from './layout';
import type { OptionsHit, OptionsInfo } from './lobby';
import { button, fit, panel, T, txt } from './theme';

type Ctx = CanvasRenderingContext2D;

/** 메뉴 단추: 전체화면 단추 왼쪽 */
export function menuButton(w: number): Rect {
  const f = fullscreenButton(w, 'explore');
  return { x: f.x - 6 - f.w, y: f.y, w: f.w, h: f.h };
}
export function drawMenuButton(ctx: Ctx, w: number): void {
  const r = menuButton(w);
  button(ctx, r, '', { kind: 'ghost' });
  ctx.fillStyle = T.goldHi;
  for (let k = -1; k <= 1; k++) ctx.fillRect(r.x + r.w * 0.27, r.y + r.h / 2 + k * r.h * 0.17 - 1, r.w * 0.46, 2);
}

export type MenuHit = Exclude<OptionsHit, null> | 'resume' | 'quit' | 'close';
type Row = 'sound' | 'vibrate' | 'soft' | 'fontMinus' | 'fontPlus' | 'view' | 'light' | 'follow' | 'resume' | 'quit';
interface ML {
  box: Rect;
  s: number;
  rows: Record<Row, Rect>;
  font: Rect;
  noteY: number;
}
function layout(w: number, h: number): ML {
  const s = UI.compact ? 1 : Math.max(0.9, Math.min(1.1, h / 760));
  const bw = Math.min(UI.compact ? 540 : 560 * s, w - 16);
  const bh0 = UI.compact ? MIN_TOUCH : 40 * s;
  const gap = UI.compact ? 8 : 12 * s;
  const pad = UI.compact ? 14 : 20 * s;
  const head = UI.compact ? 40 : 50 * s;
  const note = UI.compact ? 24 : 66 * s;
  const tall = head + bh0 * 4 + gap * 3 + note + pad;
  const box = { x: (w - bw) / 2, y: Math.max(4, (h - tall) / 2), w: bw, h: Math.min(tall, h - 8) };
  const iw = bw - pad * 2;
  const third = (iw - gap * 2) / 3;
  const at = (k: number): number => box.y + head + k * (bh0 + gap);
  const cell = (k: number, c: number): Rect => ({ x: box.x + pad + c * (third + gap), y: at(k), w: third, h: bh0 });
  const low = at(3) + note;
  const half = (iw - gap) / 2;
  return {
    box,
    s,
    font: cell(1, 1),
    noteY: at(3) - gap + (UI.compact ? 14 : 16 * s),
    rows: {
      sound: cell(0, 0),
      vibrate: cell(0, 1),
      soft: cell(0, 2),
      fontMinus: cell(1, 0),
      fontPlus: cell(1, 2),
      view: cell(2, 0),
      light: cell(2, 1),
      follow: cell(2, 2),
      resume: { x: box.x + pad, y: low, w: half, h: bh0 },
      quit: { x: box.x + pad + half + gap, y: low, w: half, h: bh0 },
    },
  };
}

export function drawDungeonMenu(ctx: Ctx, w: number, h: number, info: OptionsInfo, quit: string, kept: boolean): void {
  // 밝기와 시야가 바뀌는 것이 뒤로 보이게 옅게만 어둡게 한다
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.fillRect(0, 0, w, h);
  const L = layout(w, h);
  const { s, rows: R } = L;
  panel(ctx, L.box, { title: '메뉴', s });
  button(ctx, R.sound, `소리 ${info.soundLabel}`, { s, active: info.soundLabel !== '꺼짐' });
  button(ctx, R.vibrate, info.touch ? (info.vibrate ? '진동 켜짐' : '진동 꺼짐') : '진동 없음', { s, active: info.vibrate && info.touch, disabled: !info.touch });
  button(ctx, R.soft, info.soft ? '효과 약하게' : '효과 보통', { s, active: !info.soft });
  button(ctx, R.fontMinus, '글자 작게', { s });
  button(ctx, R.fontPlus, '글자 크게', { s });
  const f = L.font;
  txt(ctx, FONT_SCALES.find((x) => x.v === info.fontScale)?.label ?? '보통', f.x + f.w / 2, f.y + f.h / 2, 16 * s, T.goldHi, { align: 'center', bold: true, baseline: 'middle', maxPx: Math.floor(f.h * 0.46) });
  button(ctx, R.view, `시야 ${info.viewLabel}`, { s });
  button(ctx, R.light, `밝기 ${info.lightLabel}`, { s });
  button(ctx, R.follow, info.follow ? '적 따라보기' : '따라보기 끔', { s, active: info.follow });
  const cx = L.box.x + L.box.w / 2;
  const notes = UI.touch ? [kept ? '창을 닫아도 다음에 이어서 할 수 있다 · 효과: 흔들림과 번쩍임' : '효과: 흔들림과 번쩍임 · 따라보기: 가까운 적 쪽으로 돌기'] : ['이동 WASD · 돌기 Q E · 공격 Space · 스킬 3 4 5 · 차기 V · 막기 C', '지도 M · 가방 B · 무기 교체 R · 물약 1 · 던지기 2 · 자동 탐험 G · 줍기 F', ...(kept ? ['한 턴마다 저장된다. 창을 닫아도 다음에 이어서 할 수 있다'] : [])];
  notes.forEach((n, i) => txt(ctx, fit(ctx, n, L.box.w - 28, 12 * s, false, false, 13), cx, L.noteY + i * 20 * s, 12 * s, T.textDim, { align: 'center', maxPx: 13 }));
  button(ctx, R.resume, UI.touch ? '계속하기' : '계속하기 (Esc)', { s, kind: 'primary' });
  button(ctx, R.quit, quit, { s, kind: 'danger' });
}

export function hitDungeonMenu(w: number, h: number, x: number, y: number): MenuHit | null {
  const L = layout(w, h);
  if (!inRect(L.box, x, y)) return 'close';
  for (const [k, r] of Object.entries(L.rows) as [Row, Rect][]) if (inRect(r, x, y)) return k === 'vibrate' && !UI.touch ? null : k;
  return null;
}
