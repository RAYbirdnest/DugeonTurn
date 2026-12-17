// 의뢰 빠른 보기 [2026-12-13 QA 6차]: 탐험 중(오른쪽 상단 작은 칩 → 펼치면 목록)과 로비(위 줄 의뢰 버튼 → 가운데 창)에서 같은 목록을 그린다.
// 완료는 로비에서만 한다: 처치 수는 탈출해야 반영되고, 가져오기 의뢰는 창고에 있어야 한다.
import { fontPx, inRect, MIN_TOUCH, UI, type Rect } from './layout';
import { badge, button, fit, font, panel, T, txt } from './theme';

export interface QuestRow {
  merchantId: string;
  merchant: string;
  color: string;
  /** 의뢰 내용 (모든 의뢰를 끝냈으면 '모든 의뢰 완료') */
  text: string;
  /** 반영된 진행 (처치 수 · 창고에 있는 수) */
  have: number;
  need: number;
  /** 이번 판 진행 (탈출하면 반영: 이번 판 처치 · 가방에 든 의뢰 물건) */
  pending: number;
  /** 지금 완료할 수 있다 (로비) */
  ready: boolean;
  /** 이 상인의 의뢰를 모두 끝냈다 */
  finished: boolean;
}

// ---- 탐험 화면: 오른쪽 상단 칩 + 펼친 목록 -----------------------------------------

export interface TrackerLayout {
  chip: Rect;
  box: Rect;
}

export function trackerLayout(w: number, h: number, _top: number, count = 5): TrackerLayout {
  const s = UI.compact ? 1 : Math.max(0.85, Math.min(1.2, w / 1100));
  const pad = UI.touch ? 10 : 12;
  const cw = (UI.compact ? 96 : 108) * s;
  const ch = UI.touch ? MIN_TOUCH - 6 : 28 * s;
  // 오른쪽 영역에 퀘스트 진행도 배치 (PC·모바일 모두 우상단 전체화면 버튼 바로 아래에 정렬)
  const cy = 10 + (UI.touch ? MIN_TOUCH : 38) + 6;
  const chip = { x: w - pad - cw, y: cy, w: cw, h: ch };
  const bw = Math.min(w * 0.46, 310 * s);
  const wantH = ((UI.compact ? 42 : 44) * Math.max(3, count) + 34) * s;
  const box = { x: Math.max(8, w - pad - bw), y: chip.y + chip.h + 4, w: bw, h: Math.min(h - chip.y - chip.h - 12, wantH) };
  return { chip, box };
}

/** 탐험 화면: 접힌 칩 (의뢰 n/3 · 탈출하면 완료 가능한 수) + 펼쳤으면 목록 */
export function drawQuestTracker(ctx: CanvasRenderingContext2D, w: number, h: number, top: number, rows: readonly QuestRow[], open: boolean): void {
  const L = trackerLayout(w, h, top, rows.length);
  const s = UI.compact ? 1 : L.chip.h / 28;
  const live = rows.filter((r) => !r.finished);
  const soon = live.filter((r) => r.have + r.pending >= r.need).length;
  button(ctx, L.chip, `의뢰 ${open ? '▴' : '▾'}${UI.touch ? '' : ' (J)'}`, { s, kind: 'ghost', size: UI.compact ? 12 : 11, active: open });
  if (soon > 0) badge(ctx, L.chip.x + L.chip.w - 6, L.chip.y + 6, soon);
  if (!open) return;
  panel(ctx, L.box, { tone: 'raised' });
  drawRows(ctx, { x: L.box.x + 8, y: L.box.y + 6, w: L.box.w - 16, h: L.box.h - 30 * s }, rows, s, null);
  txt(ctx, fit(ctx, '처치 수·가방 물건은 탈출해야 반영 · 완료는 로비', L.box.w - 16, 10 * s, false, false, 13), L.box.x + 8, L.box.y + L.box.h - fontPx(10 * s, 13) - 6 * s, 10 * s, T.textDim, { maxPx: 13 });
}

export function hitQuestTracker(w: number, h: number, top: number, x: number, y: number): boolean {
  return inRect(trackerLayout(w, h, top).chip, x, y);
}

// ---- 로비: 가운데 창 ----------------------------------------------------------

interface PopupLayout {
  s: number;
  box: Rect;
  list: Rect;
  close: Rect;
  done: Rect[];
}

function popupLayout(w: number, h: number, n: number): PopupLayout {
  const s = UI.compact ? 1 : Math.max(0.85, Math.min(1.25, Math.min(w / 1100, h / 640)));
  const bw = Math.min(w - 24, 530 * s);
  const maxListH = Math.max(120, h - 24 - 96 * s);
  const rowH = Math.min((UI.compact ? 56 : 54) * s, maxListH / Math.max(1, n));
  const bh = Math.min(h - 24, 58 * s + n * rowH + 34 * s);
  const box = { x: (w - bw) / 2, y: (h - bh) / 2, w: bw, h: bh };
  const list = { x: box.x + 14 * s, y: box.y + 44 * s, w: bw - 28 * s, h: n * rowH };
  const close = { x: box.x + bw - (UI.touch ? MIN_TOUCH : 36 * s) - 6, y: box.y + 6, w: UI.touch ? MIN_TOUCH : 36 * s, h: UI.touch ? MIN_TOUCH : 32 * s };
  const dw = (UI.compact ? 76 : 70) * s;
  const done = Array.from({ length: n }, (_, i) => ({ x: list.x + list.w - dw, y: list.y + i * rowH + 8 * s, w: dw, h: Math.max(UI.touch ? 40 : 0, rowH - 20 * s) }));
  return { s, box, list, close, done };
}

export function drawQuestPopup(ctx: CanvasRenderingContext2D, w: number, h: number, rows: readonly QuestRow[]): void {
  const P = popupLayout(w, h, rows.length);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
  panel(ctx, P.box, { tone: 'raised', accent: T.goldHi, glow: true });
  txt(ctx, '의뢰', P.box.x + 14 * P.s, P.box.y + 12 * P.s, 17 * P.s, T.goldHi, { bold: true, title: true, maxPx: 22 });
  button(ctx, P.close, '×', { kind: 'ghost', s: P.s });
  drawRows(ctx, P.list, rows, P.s, P.done);
  txt(ctx, fit(ctx, '처치 의뢰는 탈출해야 숫자가 오른다 · 가져오기 의뢰는 창고에 있어야 한다', P.box.w - 28 * P.s, 10.5 * P.s, false, false, 13), P.box.x + 14 * P.s, P.box.y + P.box.h - fontPx(10.5 * P.s, 13) - 8 * P.s, 10.5 * P.s, T.textDim, { maxPx: 13 });
}

export type QuestPopupHit = { kind: 'close' } | { kind: 'complete'; index: number } | { kind: 'inside' } | null;

/** null: 창 밖 (닫는다) */
export function hitQuestPopup(w: number, h: number, rows: readonly QuestRow[], x: number, y: number): QuestPopupHit {
  const P = popupLayout(w, h, rows.length);
  if (inRect(P.close, x, y)) return { kind: 'close' };
  for (let i = 0; i < rows.length; i++) if (rows[i].ready && inRect(P.done[i], x, y)) return { kind: 'complete', index: i };
  return inRect(P.box, x, y) ? { kind: 'inside' } : null;
}

// ---- 공통: 줄 그리기 (상인 이름 · 의뢰 · 진행 막대) ----------------------------------

function drawRows(ctx: CanvasRenderingContext2D, r: Rect, rows: readonly QuestRow[], s: number, done: Rect[] | null): void {
  const rowH = r.h / Math.max(1, rows.length);
  const mMax = Math.max(9, Math.floor(rowH * 0.24));
  const tMax = Math.max(10, Math.floor(rowH * 0.28));
  const nMax = Math.max(9, Math.floor(rowH * 0.25));
  rows.forEach((q, i) => {
    const y = r.y + i * rowH;
    const right = done !== null ? done[i].w + 8 * s : 0;
    const tw = Math.max(40, r.w - right);
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, y, r.w, rowH);
    ctx.clip();
    const mPx = fontPx(10.5 * s, mMax);
    const tPx = fontPx(12 * s, tMax);
    txt(ctx, fit(ctx, q.merchant, tw * 0.55, 10.5 * s, true, false, mMax), r.x, y + 1 * s, 10.5 * s, q.color, { bold: true, maxPx: mMax });
    if (q.finished) {
      txt(ctx, '모든 의뢰 완료', r.x, y + mPx + 4 * s, 12 * s, T.textDim, { maxPx: tMax });
      ctx.restore();
      return;
    }
    const ty = y + mPx + 3 * s;
    txt(ctx, fit(ctx, q.text, tw, 12 * s, true, false, tMax), r.x, ty, 12 * s, T.text, { bold: true, maxPx: tMax });
    // 진행 막대: 반영된 것(금색) + 이번 판(옅은 초록)
    const num = `${Math.min(q.need, q.have)}${q.pending > 0 ? `+${q.pending}` : ''}/${q.need}`;
    ctx.font = font(11 * s, true, false, nMax);
    const numW = Math.ceil(ctx.measureText(num).width) + 10 * s;
    const bh = 6 * s;
    const by = Math.min(y + rowH - bh - 4 * s, ty + tPx + 4 * s);
    const bw = Math.max(24, tw - numW);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(r.x, by, bw, bh);
    const a = Math.min(1, q.have / q.need);
    const b = Math.min(1 - a, q.pending / q.need);
    ctx.fillStyle = q.ready ? T.ok : T.gold;
    ctx.fillRect(r.x, by, bw * a, bh);
    if (b > 0) {
      ctx.fillStyle = 'rgba(143,208,106,0.55)';
      ctx.fillRect(r.x + bw * a, by, bw * b, bh);
    }
    txt(ctx, num, r.x + bw + 6 * s, by + bh / 2, 11 * s, q.ready ? T.ok : q.have + q.pending >= q.need ? '#bdf0a0' : T.text, { baseline: 'middle', bold: true, maxPx: nMax });
    ctx.restore();
    if (done !== null) {
      if (q.ready) button(ctx, done[i], '완료', { kind: 'primary', s, size: 12 });
      else txt(ctx, '진행 중', done[i].x + done[i].w / 2, done[i].y + done[i].h / 2, 11 * s, T.textDim, { align: 'center', baseline: 'middle', maxPx: nMax });
    }
  });
}
