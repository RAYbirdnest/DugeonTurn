// 모험가 스탯 분배 창 (v0.98)
// 일곱 스탯을 한눈에: 지금 값 · 기본 8 + 배분 + 이번 배분 · 상한 25 막대 · 핵심 효과 전후 비교 · [-][+] 버튼.
// 직업 탭의 「스탯 분배」 버튼이나 스탯 칩을 누르면 열린다. 확정하기 전에는 되돌릴 수 있다.
import { ADV_BASE_STAT, ADV_STAT_MAX } from '../sim/data';
import { STAT_KEYS, STAT_NAMES, STAT_ROLE, statHeadline, type StatKey, type Stats } from '../sim/stats';
import { inRect, MIN_TOUCH, UI, type Rect } from './layout';
import { button, fit, font, panel, roundRect, T, txt } from './theme';

export interface StatAllocView {
  name: string;
  level: number;
  /** 아직 나누지 않은 포인트 (이번 배분을 빼기 전) */
  points: number;
  /** 이번에 나누는 몫 (확정 전) */
  draft: Partial<Stats>;
  /** 확정된 배분 */
  alloc: Stats;
  /** 지금 값 (장비·퍽 반영) */
  cur: Stats;
  /** 강조할 스탯 */
  sel: StatKey | null;
  /** 다음 포인트를 받는 레벨과 받는 수 (없으면 최고 레벨) */
  next: { level: number; gain: number } | null;
}

interface RowRect {
  key: StatKey;
  row: Rect;
  minus: Rect;
  plus: Rect;
}

export interface StatAllocLayout {
  s: number;
  panel: Rect;
  rows: RowRect[];
  ok: Rect;
  reset: Rect;
  close: Rect;
  headH: number;
  hintY: number | null;
}

export function statAllocLayout(w: number, h: number): StatAllocLayout {
  const s = UI.compact ? 1 : Math.max(0.85, Math.min(1.25, Math.min(w / 1280, h / 720)));
  const margin = UI.compact ? 6 : 16 * s;
  const pw = Math.min(w - margin * 2, 900 * s);
  const ph = Math.min(h - margin * 2, UI.compact ? h : 640 * s);
  const P = { x: (w - pw) / 2, y: (h - ph) / 2, w: pw, h: ph };
  const pad = UI.compact ? 8 : 16 * s;
  const headH = UI.compact ? 40 : 60 * s;
  const footH = UI.compact ? 44 : 54 * s;
  const hintH = UI.compact ? 0 : 22 * s;
  const gap = UI.compact ? 5 : 8 * s;
  const top = P.y + pad + headH;
  const area = P.h - pad * 2 - headH - footH - hintH - gap;
  const rowMin = UI.compact ? 52 : 56 * s;
  const cols = area / 7 - gap >= rowMin ? 1 : 2;
  const perCol = cols === 1 ? 7 : 4;
  const rowH = Math.min(UI.compact ? 66 : 70 * s, (area - gap * (perCol - 1)) / perCol);
  const colW = (P.w - pad * 2 - (cols - 1) * gap * 2) / cols;
  const btn = Math.max(UI.compact ? MIN_TOUCH - 4 : 30, Math.min(rowH - (UI.compact ? 10 : 16 * s), UI.compact ? 44 : 40 * s));
  const rows: RowRect[] = STAT_KEYS.map((key, i) => {
    const col = cols === 1 ? 0 : i < perCol ? 0 : 1;
    const idx = cols === 1 ? i : i % perCol;
    const row = { x: P.x + pad + col * (colW + gap * 2), y: top + idx * (rowH + gap), w: colW, h: rowH };
    const by = row.y + (row.h - btn) / 2;
    const plus = { x: row.x + row.w - btn - (UI.compact ? 4 : 8 * s), y: by, w: btn, h: btn };
    const minus = { x: plus.x - btn - (UI.compact ? 6 : 8 * s), y: by, w: btn, h: btn };
    return { key, row, minus, plus };
  });
  const fy = P.y + P.h - pad - footH + (UI.compact ? 4 : 8 * s);
  const fh = footH - (UI.compact ? 4 : 8 * s);
  const bw = Math.min(UI.compact ? 150 : 200 * s, (P.w - pad * 2 - gap * 2) / 3);
  const close = { x: P.x + pad, y: fy, w: Math.min(bw, UI.compact ? 96 : 130 * s), h: fh };
  const ok = { x: P.x + P.w - pad - bw, y: fy, w: bw, h: fh };
  const reset = { x: ok.x - gap - Math.min(bw, UI.compact ? 96 : 130 * s), y: fy, w: Math.min(bw, UI.compact ? 96 : 130 * s), h: fh };
  const hintY = hintH > 0 ? fy - hintH - gap / 2 : null;
  return { s, panel: P, rows, ok, reset, close, headH, hintY };
}

function draftSum(d: Partial<Stats>): number {
  return STAT_KEYS.reduce((n, k) => n + (d[k] ?? 0), 0);
}

/** 이 스탯에 더 넣을 수 있는 수 (기본 8 + 배분 + 이번 몫 ≤ 25) */
function room(v: StatAllocView, k: StatKey): number {
  return ADV_STAT_MAX - ADV_BASE_STAT - v.alloc[k] - (v.draft[k] ?? 0);
}

export function drawStatAlloc(ctx: CanvasRenderingContext2D, w: number, h: number, v: StatAllocView, now: number): void {
  const L = statAllocLayout(w, h);
  const s = L.s;
  const P = L.panel;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.62)';
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
  panel(ctx, P, { tone: 'raised', accent: T.goldHi, glow: true });
  const pad = UI.compact ? 8 : 16 * s;
  const used = draftSum(v.draft);
  const left = v.points - used;

  // 머리: 제목 + 남은 포인트
  const ty = P.y + pad + (UI.compact ? 2 : 4 * s);
  txt(ctx, '스탯 분배', P.x + pad, ty, (UI.compact ? 17 : 24) * s, T.goldHi, { bold: true, title: true, shadow: true });
  const subY = ty + (UI.compact ? 20 : 30 * s);
  const nextStr = v.next !== null ? ` · Lv ${v.next.level}에 +${v.next.gain}` : '';
  fitText(ctx, `${v.name} Lv ${v.level}${nextStr}`, P.x + pad, subY + 5.5 * s, P.w * 0.45, 11 * s, T.textSub, true);
  const pillW = UI.compact ? 150 : 210 * s;
  const pillH = UI.compact ? 30 : 40 * s;
  const px = P.x + P.w - pad - pillW;
  const py = P.y + pad;
  const glow = left > 0 ? 0.55 + 0.45 * Math.sin(now / 260) : 0;
  ctx.save();
  ctx.fillStyle = left > 0 ? `rgba(46,82,30,${0.75 + glow * 0.2})` : 'rgba(30,26,20,0.85)';
  roundRect(ctx, px, py, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.lineWidth = left > 0 ? 2 : 1;
  ctx.strokeStyle = left > 0 ? '#9fe08a' : 'rgba(150,120,80,0.6)';
  ctx.stroke();
  ctx.restore();
  txt(ctx, left > 0 ? `남은 포인트 ${left}` : used > 0 ? '포인트를 다 썼다' : '남은 포인트 없음', px + pillW / 2, py + pillH / 2 + 1, (UI.compact ? 14 : 17) * s, left > 0 ? '#e8ffd9' : T.textSub, { align: 'center', bold: true, baseline: 'middle' });

  // 스탯 줄
  for (const R of L.rows) {
    const k = R.key;
    const d = v.draft[k] ?? 0;
    const gear = v.cur[k] - ADV_BASE_STAT - v.alloc[k];
    const now0 = v.cur[k];
    const after = now0 + d;
    const sel = v.sel === k;
    const r = R.row;
    ctx.save();
    ctx.fillStyle = d > 0 ? 'rgba(40,64,28,0.55)' : sel ? 'rgba(70,56,32,0.55)' : 'rgba(18,15,11,0.6)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 6);
    ctx.fill();
    ctx.lineWidth = d > 0 || sel ? 1.6 : 1;
    ctx.strokeStyle = d > 0 ? '#7fc866' : sel ? T.goldHi : 'rgba(150,120,80,0.35)';
    ctx.stroke();
    ctx.restore();
    const ix = r.x + (UI.compact ? 6 : 10 * s);
    const contentR = R.minus.x - (UI.compact ? 6 : 10 * s);
    const cw = contentR - ix;
    const nameW = Math.max(UI.compact ? 52 : 70 * s, cw * 0.24);
    const valW = Math.max(UI.compact ? 46 : 64 * s, cw * 0.17);
    const effX = ix + nameW + valW;
    const effW = Math.max(20, contentR - effX);
    const line1 = r.y + r.h * 0.33;
    const line2 = r.y + r.h * 0.7;
    // 이름 · 역할
    txt(ctx, STAT_NAMES[k], ix, line1, (UI.compact ? 14 : 16) * s, sel ? T.goldHi : T.text, { bold: true, title: true, baseline: 'middle' });
    fitText(ctx, STAT_ROLE[k], ix, line2, nameW + valW - 6, 9.5 * s, T.textFaint, false);
    // 값
    const vx = ix + nameW;
    txt(ctx, String(after), vx, line1, (UI.compact ? 17 : 21) * s, d > 0 ? '#c8f5b0' : T.goldHi, { bold: true, baseline: 'middle' });
    if (d > 0) {
      ctx.font = font((UI.compact ? 17 : 21) * s, true);
      const nw = ctx.measureText(String(after)).width;
      txt(ctx, `+${d}`, vx + nw + 4, line1, 11 * s, '#9fe08a', { bold: true, baseline: 'middle' });
    }
    // 효과 (전 → 후)
    const effNow = statHeadline(k, now0);
    const effStr = d > 0 ? `${statHeadline(k, after)}` : effNow;
    fitText(ctx, effStr, effX, line1, effW, 11 * s, d > 0 ? '#c8f5b0' : T.text, true);
    if (d > 0 && !UI.compact) fitText(ctx, `지금: ${effNow}`, effX, line1 + 13 * s, effW, 9.5 * s, T.textFaint, false);
    // 막대: 기본 8 · 배분 · 이번 몫 · 남은 칸 (25칸)
    const segs = ADV_STAT_MAX;
    const barY = line2 + (d > 0 && !UI.compact ? 3 * s : 0);
    const barH = UI.compact ? 6 : 7 * s;
    const bx = effX;
    const bwid = effW;
    const sg = 1;
    const cell = (bwid - sg * (segs - 1)) / segs;
    for (let i = 0; i < segs; i++) {
      const base = i < ADV_BASE_STAT;
      const al = !base && i < ADV_BASE_STAT + v.alloc[k];
      const dr = !base && !al && i < ADV_BASE_STAT + v.alloc[k] + d;
      ctx.fillStyle = base ? '#6b6152' : al ? T.gold : dr ? '#8ee06e' : 'rgba(255,255,255,0.08)';
      ctx.fillRect(bx + i * (cell + sg), barY - barH / 2, cell, barH);
    }
    const capLabel = `기본 ${ADV_BASE_STAT} + 배분 ${v.alloc[k] + d}${gear !== 0 ? ` · 장비 ${gear > 0 ? '+' : ''}${gear}` : ''} · 최대 ${ADV_STAT_MAX}`;
    if (r.h >= (UI.compact ? 58 : 62 * s)) fitText(ctx, capLabel, bx, barY + barH / 2 + 2 + 4.5 * s, bwid, 9 * s, T.textFaint, false);
    // 버튼
    const canMinus = d > 0;
    const canPlus = left > 0 && room(v, k) > 0;
    button(ctx, R.minus, '-', { s, size: UI.compact ? 18 : 18, disabled: !canMinus });
    button(ctx, R.plus, '+', { s, size: UI.compact ? 18 : 18, kind: canPlus ? 'ok' : 'normal', disabled: !canPlus });
  }

  if (L.hintY !== null) fitText(ctx, `+로 나누고 확정 · 한 스탯 최대 ${ADV_STAT_MAX} · 확정 전엔 되돌릴 수 있다`, P.x + pad, L.hintY + 5 * s, P.w - pad * 2, 10.5 * s, T.textSub, false);
  button(ctx, L.close, used > 0 ? '취소' : '닫기', { s, size: 13 });
  button(ctx, L.reset, '되돌리기', { s, size: 13, disabled: used === 0 });
  button(ctx, L.ok, used > 0 ? `확정 (${used}포인트)` : '확정', { s, size: 14, kind: 'primary', disabled: used === 0 });
}

export type StatAllocHit =
  | { kind: 'plus'; key: StatKey }
  | { kind: 'minus'; key: StatKey }
  | { kind: 'row'; key: StatKey }
  | { kind: 'ok' }
  | { kind: 'reset' }
  | { kind: 'close' }
  | { kind: 'outside' }
  | { kind: 'inside' };

/** 창 밖은 outside (배분 중이면 무시, 아니면 닫기는 부르는 쪽이 정한다) */
export function hitStatAlloc(w: number, h: number, x: number, y: number): StatAllocHit {
  const L = statAllocLayout(w, h);
  if (!inRect(L.panel, x, y)) return { kind: 'outside' };
  for (const R of L.rows) {
    if (inRect(R.plus, x, y)) return { kind: 'plus', key: R.key };
    if (inRect(R.minus, x, y)) return { kind: 'minus', key: R.key };
    if (inRect(R.row, x, y)) return { kind: 'row', key: R.key };
  }
  if (inRect(L.ok, x, y)) return { kind: 'ok' };
  if (inRect(L.reset, x, y)) return { kind: 'reset' };
  if (inRect(L.close, x, y)) return { kind: 'close' };
  return { kind: 'inside' };
}

/**
 * 글자가 칸보다 길면 자르지 않고 먼저 글자를 줄이고(최소 72%),
 * 그래도 넘치면 「 · 」에서 두 줄로 나눈다. y는 글자 가운데.
 */
function fitText(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, maxW: number, size: number, color: string, bold: boolean): void {
  const w = maxW > 0 ? maxW : 1;
  ctx.font = font(size, bold);
  const full = ctx.measureText(str).width;
  if (full <= w) {
    txt(ctx, str, x, y, size, color, { bold, baseline: 'middle' });
    return;
  }
  const min = size * 0.72;
  const one = size * (w / full);
  if (one >= min) {
    txt(ctx, str, x, y, one, color, { bold, baseline: 'middle' });
    return;
  }
  const parts = str.split(' · ');
  if (parts.length >= 2) {
    const cut = Math.ceil(parts.length / 2);
    const a = parts.slice(0, cut).join(' · ');
    const b = parts.slice(cut).join(' · ');
    ctx.font = font(size, bold);
    const lw = Math.max(ctx.measureText(a).width, ctx.measureText(b).width);
    const sz = Math.max(min * 0.9, Math.min(size, size * (w / lw)));
    txt(ctx, fit(ctx, a, w, sz, bold), x, y - sz * 0.55, sz, color, { bold, baseline: 'middle' });
    txt(ctx, fit(ctx, b, w, sz, bold), x, y + sz * 0.55, sz, color, { bold, baseline: 'middle' });
    return;
  }
  txt(ctx, fit(ctx, str, w, min, bold), x, y, min, color, { bold, baseline: 'middle' });
}
