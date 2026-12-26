// 던전 이벤트 선택지 창: 이벤트 자리를 밟으면 화면 가운데에 뜬다 (게임은 멈추지 않는다).
// 선택지마다 스탯 조건(문턱·확률)과 결과 미리보기. 마지막은 '그냥 지나간다'.
import { SITE_INFO, siteDesc, siteOptions } from '../sim/sites';
import type { GameState, Site } from '../sim/types';
import { fontPx, inRect, UI, type Rect } from './layout';
import { fit, hot, panel, pressFx, ripplesIn, rowPlate, T, txt, wrap } from './theme';

export function openSite(state: GameState): Site | null {
  const h = state.hero;
  if (state.phase !== 'explore' || (h.siteId ?? -1) < 0) return null;
  const s = state.sites.find((x) => x.id === h.siteId && !x.used);
  return s === undefined || s.x !== h.x || s.y !== h.y ? null : s;
}

interface PromptLayout {
  box: Rect;
  rows: Rect[];
  descY: number;
}

function layout(w: number, h: number, n: number, descLines: number): PromptLayout {
  const bw = Math.min(UI.compact ? 470 : 540, w - 40);
  const gap = UI.compact ? 5 : 7;
  const head = UI.compact ? 32 : 40;
  const descLh = fontPx(UI.compact ? 12 : 13, 16) + 4;
  const desc = descLines * descLh + 8;
  const maxAvail = Math.max(120, h - (UI.compact ? 64 : 160) - head - desc - 12);
  const rowH = Math.max(UI.compact ? 40 : 44, Math.min(UI.compact ? 46 : 52, Math.floor(maxAvail / Math.max(1, n) - gap)));
  const bh = head + desc + n * (rowH + gap) + 12;
  const bx = (w - bw) / 2;
  const by = Math.max(UI.compact ? 48 : 70, Math.min(h * 0.18, h - bh - (UI.compact ? 10 : 90)));
  const rows: Rect[] = [];
  for (let i = 0; i < n; i++) rows.push({ x: bx + 12, y: by + head + desc + i * (rowH + gap), w: bw - 24, h: rowH });
  return { box: { x: bx, y: by, w: bw, h: bh }, rows, descY: by + head };
}

export function drawSitePrompt(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, now: number): void {
  const site = openSite(state);
  if (site === null) return;
  const info = SITE_INFO[site.kind];
  const opts = siteOptions(state, site);
  const bwGuess = Math.min(UI.compact ? 470 : 540, w - 40);
  const descMax = 16;
  const descLh = fontPx(UI.compact ? 12 : 13, descMax) + 4;
  const descLines = wrap(ctx, siteDesc(state, site), bwGuess - 28, UI.compact ? 12 : 13, false, descMax).slice(0, 2);
  const L = layout(w, h, opts.length, descLines.length);
  panel(ctx, L.box, { tone: 'raised', accent: info.color, glow: true });
  const titleMax = UI.compact ? 19 : 23;
  txt(ctx, fit(ctx, info.name, L.box.w * 0.56, UI.compact ? 16 : 19, true, true, titleMax), L.box.x + 14, L.box.y + (UI.compact ? 7 : 10), UI.compact ? 16 : 19, info.color, { bold: true, title: true, shadow: true, maxPx: titleMax });
  txt(ctx, '이벤트 · 게임은 계속 흐른다', L.box.x + L.box.w - 14, L.box.y + (UI.compact ? 10 : 14), 10, T.textFaint, { align: 'right', maxPx: 13 });
  descLines.forEach((line, i) => txt(ctx, line, L.box.x + 14, L.descY + i * descLh, UI.compact ? 12 : 13, T.textSub, { maxPx: descMax }));
  opts.forEach((o, i) => {
    const r = L.rows[i];
    const last = i === opts.length - 1;
    rowPlate(ctx, r, { accent: last ? undefined : o.ok ? info.color : '#5a4a3a', dim: !o.ok });
    ripplesIn(ctx, r, 3);
    pressFx(ctx, r, 3);
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    ctx.clip();
    if (!o.ok) ctx.globalAlpha = 0.5;
    const key = UI.touch ? '' : `${i + 1}. `;
    const fs = UI.compact ? 13 : 14;
    const m1 = Math.max(11, Math.floor(r.h * 0.34));
    const m2 = Math.max(9, Math.floor(r.h * 0.27));
    txt(ctx, fit(ctx, `${key}${o.label}`, r.w * (o.cond !== '' ? 0.55 : 0.9), fs, true, false, m1), r.x + 12, r.y + 5, fs, last ? T.textDim : T.text, { bold: true, maxPx: m1 });
    if (o.cond !== '') txt(ctx, fit(ctx, o.cond, r.w * 0.4, 11, true, false, m2), r.x + r.w - 10, r.y + 6, 11, o.ok ? T.goldHi : '#ff9a7a', { align: 'right', bold: true, maxPx: m2 });
    txt(ctx, fit(ctx, o.hint, r.w - 24, 11, true, false, m2), r.x + 12, r.y + r.h - fontPx(11, m2) - 5, 11, T.textSub, { bold: true, maxPx: m2 });
    ctx.restore();
    if (hot(r) && o.ok) {
      ctx.save();
      ctx.globalAlpha = 0.08 + 0.04 * Math.sin(now / 200);
      ctx.fillStyle = info.color;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.restore();
    }
  });
}

/** 누른 선택지 번호 (마지막은 '그냥 지나간다' → -1), 창 밖이면 null */
export function hitSitePrompt(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, x: number, y: number): number | null {
  const site = openSite(state);
  if (site === null) return null;
  const opts = siteOptions(state, site);
  const bwGuess = Math.min(UI.compact ? 470 : 540, w - 40);
  const descLines = wrap(ctx, siteDesc(state, site), bwGuess - 28, UI.compact ? 12 : 13, false, 16).slice(0, 2);
  const L = layout(w, h, opts.length, descLines.length);
  for (let i = 0; i < L.rows.length; i++) if (inRect(L.rows[i], x, y)) return i === opts.length - 1 ? -1 : i;
  return inRect(L.box, x, y) ? -2 : null;
}
