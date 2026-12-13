// 파티 판 관전: 내 판이 끝났어도 파티원이 남아 있으면 그 파티원 화면을 본다.
// 판이 끝난 화면 아래 [관전하기 | 나가기], 관전 중에는 위쪽 띠 [◀ 이름 ▶ | 나가기].
import { inRect, MIN_TOUCH, UI, type Rect } from './layout';
import { button, fit, meter, panel, T, txt } from './theme';

export interface EndBar {
  watch: Rect;
  leave: Rect;
}

/** 판이 끝난 화면 아래 버튼 두 개 */
export function endBarLayout(w: number, h: number): EndBar {
  const bw = Math.min(200, w * 0.3);
  const bh = UI.compact ? MIN_TOUCH : 48;
  const y = h - bh - (UI.compact ? 10 : 22);
  return { watch: { x: w / 2 - bw - 8, y, w: bw, h: bh }, leave: { x: w / 2 + 8, y, w: bw, h: bh } };
}

export function drawEndBar(ctx: CanvasRenderingContext2D, w: number, h: number, mates: number, host: boolean): void {
  const L = endBarLayout(w, h);
  button(ctx, L.watch, '관전하기', { kind: 'primary', size: 16, title: true, sub: `남은 파티원 ${mates}명` });
  button(ctx, L.leave, host ? '나가기 (미궁 닫힘)' : '로비로', { kind: host ? 'danger' : 'normal', size: 15 });
}

export function hitEndBar(w: number, h: number, x: number, y: number): 'watch' | 'leave' | null {
  const L = endBarLayout(w, h);
  if (inRect(L.watch, x, y)) return 'watch';
  if (inRect(L.leave, x, y)) return 'leave';
  return null;
}

export interface WatchBar {
  bar: Rect;
  prev: Rect | null;
  next: Rect | null;
  leave: Rect;
}

export function watchLayout(w: number, many: boolean): WatchBar {
  const bh = UI.compact ? MIN_TOUCH : 44;
  const bw = Math.min(UI.compact ? 300 : 380, w - 200);
  const bar = { x: (w - bw) / 2, y: UI.compact ? 52 : 50, w: bw, h: bh + 8 };
  const sq = bh;
  const prev = many ? { x: bar.x + 4, y: bar.y + 4, w: sq, h: sq } : null;
  const next = many ? { x: bar.x + bar.w - sq - 4, y: bar.y + 4, w: sq, h: sq } : null;
  const leave = { x: bar.x + bar.w + 8, y: bar.y + 4, w: UI.compact ? 92 : 110, h: bh };
  return { bar, prev, next, leave };
}

export interface WatchInfo {
  name: string;
  hp: number;
  maxHp: number;
  /** 쓰러짐·전투 등 짧은 상태 */
  status: string;
  many: boolean;
  host: boolean;
  now: number;
}

/** 관전 중 위쪽 띠 */
export function drawWatchBar(ctx: CanvasRenderingContext2D, w: number, h: number, info: WatchInfo): void {
  const L = watchLayout(w, info.many);
  // 화면 테두리를 살짝 어둡게: 내 화면이 아님을 알린다
  ctx.save();
  ctx.strokeStyle = `rgba(143,216,255,${0.35 + 0.15 * Math.sin(info.now / 400)})`;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, w - 6, h - 6);
  ctx.restore();
  panel(ctx, L.bar, { tone: 'raised', accent: '#8fd8ff', glow: true });
  if (L.prev !== null) button(ctx, L.prev, '◀', { kind: 'ghost' });
  if (L.next !== null) button(ctx, L.next, '▶', { kind: 'ghost' });
  const cx = L.bar.x + L.bar.w / 2;
  const maxNameW = Math.max(60, L.bar.w - (info.many ? L.bar.h * 2 : 20));
  txt(ctx, fit(ctx, `관전 중 · ${info.name}`, maxNameW, 14, true, true, 16), cx, L.bar.y + 6, 14, '#b9e0ff', { align: 'center', bold: true, title: true, shadow: true, maxPx: 16 });
  const mw = L.bar.w * 0.5;
  meter(ctx, cx - mw / 2, L.bar.y + L.bar.h - 15, mw, 7, info.hp / Math.max(1, info.maxHp), info.hp / Math.max(1, info.maxHp) > 0.3 ? '#5fbf5a' : '#e04a3a', 'watch.hp');
  if (info.status !== '') txt(ctx, fit(ctx, info.status, L.bar.w * 0.22, 11, true, false, 13), cx + mw / 2 + 8, L.bar.y + L.bar.h - 18, 11, '#ffb08a', { bold: true, maxPx: 13 });
  button(ctx, L.leave, info.host ? '나가기' : '로비로', { kind: info.host ? 'danger' : 'normal', size: 14 });
  txt(ctx, UI.touch ? '' : 'Tab: 파티원 바꾸기 · Esc: 나가기', cx, L.bar.y + L.bar.h + 6, 11, T.textDim, { align: 'center', shadow: true });
}

export function hitWatchBar(w: number, many: boolean, x: number, y: number): 'prev' | 'next' | 'leave' | null {
  const L = watchLayout(w, many);
  if (L.prev !== null && inRect(L.prev, x, y)) return 'prev';
  if (L.next !== null && inRect(L.next, x, y)) return 'next';
  if (inRect(L.leave, x, y)) return 'leave';
  return null;
}
