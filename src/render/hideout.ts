// 은신처 탭: 왼쪽은 시설 9종([기본 시설 4 | 확장 시설 5 + 보유 재료 현황]), 오른쪽은 훈련 스킬 6종(모든 직업 공통).
import { BASIC_FACILITY_IDS, EXTRA_FACILITY_IDS, FACILITIES, FACILITY_MAX, herbStored, trainingPct, type FacilityId, type HideoutState } from '../hideout';
import { TRAIN_INFO, TRAIN_KEYS, trainCurrentText, trainLevel, TRAIN_MAX_LEVEL } from '../sim/camp';
import { ITEM_BASES, MATERIAL_IDS } from '../sim/items';
import type { TrainKey } from '../sim/types';
import { fontPx, inRect, MIN_TOUCH, UI, type Rect } from './layout';
import { lobbyLayout } from './lobby';
import { button, fit, font, meter, panel, T, tabs, txt } from './theme';

export interface HideoutInfo {
  hideout: HideoutState;
  gold: number;
  /** 창고에 있는 재료 개수 (베이스 id → 개수) */
  mats: Record<string, number>;
  trainXp: Partial<Record<TrainKey, number>>;
}

interface HL {
  s: number;
  tabBtns: Rect[];
  ids: readonly FacilityId[];
  cards: Rect[];
  ups: Rect[];
  harvest: Rect | null;
  matCard: Rect | null;
  train: Rect;
  rows: Rect[];
}

function hideoutLayout(w: number, h: number, tab: 0 | 1): HL {
  const L = lobbyLayout(w, h);
  const s = UI.compact ? 1 : L.s;
  const pad = UI.compact ? 8 : 16 * s;
  const gap = UI.compact ? 6 : 10 * s;
  const top = L.top + (UI.compact ? 6 : 14 * s);
  const availH = h - top - pad;
  const trainW = UI.compact ? Math.max(220, w * 0.34) : Math.min(410 * s, w * 0.34);
  const leftW = w - pad * 3 - trainW;
  const tabH = UI.compact ? Math.max(32, MIN_TOUCH - 8) : 34 * s;
  const tabW = (leftW - gap) / 2;
  const tabBtns: Rect[] = [
    { x: pad, y: top, w: tabW, h: tabH },
    { x: pad + tabW + gap, y: top, w: tabW, h: tabH },
  ];
  const gridY = top + tabH + (UI.compact ? 6 : 8 * s);
  const gridH = availH - tabH - (UI.compact ? 6 : 8 * s);

  const ids = tab === 0 ? BASIC_FACILITY_IDS : EXTRA_FACILITY_IDS;
  const cols = tab === 0 ? 2 : 3;
  const rowsCnt = 2;
  const cw = (leftW - gap * (cols - 1)) / cols;
  const ch = (gridH - gap * (rowsCnt - 1)) / rowsCnt;
  const cards = ids.map((_, i) => ({ x: pad + (i % cols) * (cw + gap), y: gridY + Math.floor(i / cols) * (ch + gap), w: cw, h: ch }));
  const matCard = tab === 1 ? { x: pad + 2 * (cw + gap), y: gridY + (ch + gap), w: cw, h: ch } : null;

  const bh = UI.compact ? 30 : 32 * s;
  const inner = UI.compact ? 7 : 10 * s;
  const ups = cards.map((c, i) => {
    const half = ids[i] === 'herb';
    const bw = half ? (c.w - inner * 3) / 2 : c.w - inner * 2;
    return { x: half ? c.x + inner * 2 + bw : c.x + inner, y: c.y + c.h - bh - inner, w: bw, h: bh };
  });
  const herbIdx = ids.indexOf('herb');
  const harvest = herbIdx >= 0 ? { x: cards[herbIdx].x + inner, y: cards[herbIdx].y + cards[herbIdx].h - bh - inner, w: (cards[herbIdx].w - inner * 3) / 2, h: bh } : null;

  const train = { x: pad * 2 + leftW, y: top, w: trainW, h: availH };
  const headH = UI.compact ? 40 : 52 * s;
  const rg = UI.compact ? 4 : 6 * s;
  const rh = (train.h - headH - inner - rg * 5) / 6;
  const rows = TRAIN_KEYS.map((_, i) => ({ x: train.x + inner, y: train.y + headH + i * (rh + rg), w: train.w - inner * 2, h: rh }));
  return { s, tabBtns, ids, cards, ups, harvest, matCard, train, rows };
}

/** 다음 레벨 비용을 낼 수 있는지 */
export function canAfford(info: HideoutInfo, id: FacilityId): boolean {
  const lv = info.hideout[id];
  const c = FACILITIES[id].cost[lv];
  if (c === undefined) return false;
  if (info.gold < c.gold) return false;
  for (const [m, n] of Object.entries(c.mats)) if ((info.mats[m] ?? 0) < (n ?? 0)) return false;
  return true;
}

function shortName(id: string): string {
  return ITEM_BASES[id]?.short ?? ITEM_BASES[id]?.name ?? id;
}

function drawMaterialSummary(ctx: CanvasRenderingContext2D, r: Rect, info: HideoutInfo, s: number): void {
  const inner = UI.compact ? 7 : 10 * s;
  panel(ctx, r, { tone: 'inset', accent: 'rgba(201,160,82,0.45)' });
  const ts = (UI.compact ? 12.5 : 14) * s;
  const tsMax = Math.max(11, Math.floor(r.h * 0.12));
  let y = r.y + inner;
  txt(ctx, '보유 재료 (창고)', r.x + inner, y, ts, T.goldHi, { bold: true, title: true, maxPx: tsMax });
  y += fontPx(ts, tsMax) + 5 * s;

  const fs = (UI.compact ? 9.5 : 10.5) * s;
  const fMax = Math.max(8, Math.floor((r.y + r.h - y - inner) / 7.6));
  const lh = fontPx(fs, fMax) + 3 * s;
  const colW = (r.w - inner * 2 - 6 * s) / 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x + 2, y - 1, r.w - 4, Math.max(0, r.y + r.h - y - 4));
  ctx.clip();
  const sorted = [...MATERIAL_IDS].sort((a, b) => (info.mats[b] ?? 0) - (info.mats[a] ?? 0));
  sorted.forEach((id, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const ry = y + row * lh;
    if (ry + lh > r.y + r.h - 2) return;
    const rx = r.x + inner + col * (colW + 6 * s);
    const cnt = info.mats[id] ?? 0;
    txt(ctx, fit(ctx, `${shortName(id)}`, colW - 24 * s, fs, cnt > 0, false, fMax), rx, ry, fs, cnt > 0 ? T.text : T.textFaint, { bold: cnt > 0, maxPx: fMax });
    txt(ctx, `${cnt}`, rx + colW, ry, fs, cnt > 0 ? T.goldHi : T.textFaint, { align: 'right', bold: cnt > 0, maxPx: fMax });
  });
  ctx.restore();
}

export function drawHideout(ctx: CanvasRenderingContext2D, w: number, h: number, info: HideoutInfo, tab: 0 | 1 = 0): void {
  const H = hideoutLayout(w, h, tab);
  const s = H.s;
  const inner = UI.compact ? 7 : 10 * s;

  const ready0 = BASIC_FACILITY_IDS.filter((id) => canAfford(info, id)).length + (herbStored(info.hideout) > 0 ? 1 : 0);
  const ready1 = EXTRA_FACILITY_IDS.filter((id) => canAfford(info, id)).length;
  tabs(ctx, H.tabBtns, ['기본 시설 (4)', '확장 시설 (5)'], tab, 'hideout.tab', { s, size: UI.compact ? 12.5 : 13.5, badges: [ready0, ready1] });

  H.ids.forEach((id, i) => {
    const r = H.cards[i];
    const def = FACILITIES[id];
    const lv = info.hideout[id];
    const max = lv >= FACILITY_MAX;
    panel(ctx, r, { tone: 'raised', accent: lv > 0 ? T.gold : undefined });
    const dense = tab === 1;
    const ts = (UI.compact ? (dense ? 13 : 15) : dense ? 15.5 : 17.5) * s;
    const tsMax = Math.max(11, Math.floor(r.h * 0.14));
    const fs = (UI.compact ? (dense ? 9.5 : 10.5) : dense ? 10.8 : 11.8) * s;
    const fsMax = Math.max(8.5, Math.floor((H.ups[i].y - r.y - inner * 2 - fontPx(ts, tsMax)) / (UI.compact ? 4.6 : 5.4)));
    const lh = fontPx(fs, fsMax) + (UI.compact ? 2.5 : 4.5) * s;
    let y = r.y + inner;
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x + 2, r.y + 2, r.w - 4, Math.max(0, H.ups[i].y - r.y - 4));
    ctx.clip();
    const d = (dense ? 7.5 : 9) * s;
    const pipsW = FACILITY_MAX * (d + 3.5 * s) + 4 * s;
    txt(ctx, fit(ctx, def.name, r.w - inner * 2 - pipsW, ts, true, true, tsMax), r.x + inner, y, ts, T.goldHi, { bold: true, title: true, shadow: true, maxPx: tsMax });
    // 레벨 눈금
    for (let k = 0; k < FACILITY_MAX; k++) {
      const x = r.x + r.w - inner - (FACILITY_MAX - k) * (d + 3.5 * s);
      ctx.fillStyle = k < lv ? T.goldHi : 'rgba(255,255,255,0.14)';
      ctx.fillRect(x, y + fontPx(ts, tsMax) * 0.25, d, d);
    }
    y += fontPx(ts, tsMax) + (UI.compact ? 3 : 4.5) * s;
    if (!UI.compact && y + lh * 3.8 <= H.ups[i].y) {
      txt(ctx, fit(ctx, def.desc, r.w - inner * 2, fs, false, false, fsMax), r.x + inner, y, fs, T.textDim, { maxPx: fsMax });
      y += lh;
    }
    txt(ctx, fit(ctx, `Lv ${lv}: ${def.effect[lv]}`, r.w - inner * 2, fs, true, false, fsMax), r.x + inner, y, fs, lv > 0 ? T.ok : T.textFaint, { bold: true, maxPx: fsMax });
    y += lh;
    if (!max) {
      txt(ctx, fit(ctx, `다음: ${def.effect[lv + 1]}`, r.w - inner * 2, fs, true, false, fsMax), r.x + inner, y, fs, T.text, { bold: true, maxPx: fsMax });
      y += lh;
      const c = def.cost[lv];
      // 비용: 모자란 것은 빨갛게 (2줄 자동 줄바꿈)
      const parts: { t: string; ok: boolean }[] = [{ t: `${c.gold}G`, ok: info.gold >= c.gold }];
      for (const [m, n] of Object.entries(c.mats)) parts.push({ t: `${shortName(m)} ${info.mats[m] ?? 0}/${n}`, ok: (info.mats[m] ?? 0) >= (n ?? 0) });
      let x = r.x + inner;
      let cy = y;
      ctx.font = font(fs, true, false, fsMax);
      for (const p of parts) {
        const t = `${p.t}  `;
        const tw = ctx.measureText(t).width;
        if (x > r.x + inner && x + tw > r.x + r.w - inner) {
          x = r.x + inner;
          cy += lh;
        }
        if (cy + fontPx(fs, fsMax) > H.ups[i].y - 2) break;
        txt(ctx, t, x, cy, fs, p.ok ? T.goldHi : '#ff9a9a', { bold: true, maxPx: fsMax });
        ctx.font = font(fs, true, false, fsMax);
        x += tw;
      }
    } else txt(ctx, '최고 레벨', r.x + inner, y, fs, T.goldHi, { bold: true, maxPx: fsMax });
    if (id === 'herb' && H.harvest !== null) {
      const n = herbStored(info.hideout);
      const half = info.hideout.herbHalves % 2 === 1 ? ' (+반 개)' : '';
      if (lv > 0 && H.harvest.y - y > lh * 1.4) txt(ctx, `자란 물약 ${n}개${half}`, r.x + inner, H.harvest.y - lh - 2 * s, fs, n > 0 ? T.ok : T.textDim, { bold: true, maxPx: fsMax });
    }
    ctx.restore();
    if (id === 'herb' && H.harvest !== null) {
      const n = herbStored(info.hideout);
      button(ctx, H.harvest, n > 0 ? `수확 ${n}개` : '수확', { s, disabled: n <= 0, kind: n > 0 ? 'ok' : 'normal' });
    }
    button(ctx, H.ups[i], max ? '최고 레벨' : '업그레이드', { s, disabled: max || !canAfford(info, id), kind: 'primary', size: dense ? 11.5 : 12.5 });
  });

  if (H.matCard !== null) drawMaterialSummary(ctx, H.matCard, info, s);

  // 훈련 스킬
  const R = H.train;
  panel(ctx, R, { tone: 'base' });
  const ts = (UI.compact ? 14 : 17) * s;
  const hMax = Math.max(12, Math.floor((H.rows[0].y - R.y - inner) * 0.65));
  txt(ctx, '훈련 스킬', R.x + inner, R.y + inner, ts, T.goldHi, { bold: true, title: true, maxPx: hMax });
  ctx.font = font(ts, true, true, hMax);
  const titleW = ctx.measureText('훈련 스킬').width + 10 * s;
  const tp = trainingPct(info.hideout);
  const subMax = Math.min(13, hMax);
  txt(ctx, fit(ctx, `모든 직업 공통 · Lv ${TRAIN_MAX_LEVEL} 추가 보너스${tp > 0 ? ` · 훈련장 +${tp}%` : ''}`, Math.max(40, R.w - inner * 2 - titleW), 10 * s, false, false, subMax), R.x + R.w - inner, R.y + inner + 3 * s, 10 * s, T.textDim, { align: 'right', maxPx: subMax });
  TRAIN_KEYS.forEach((k, i) => {
    const r = H.rows[i];
    const t = TRAIN_INFO[k];
    const lv = trainLevel(info.trainXp[k] ?? 0);
    panel(ctx, r, { tone: 'inset' });
    const fs1 = (UI.compact ? 12 : 13) * s;
    const fs2 = (UI.compact ? 9.5 : 10.5) * s;
    const p = UI.compact ? 5 : 7 * s;
    const m1 = Math.max(10, Math.floor(r.h * 0.28));
    const m2 = Math.max(9, Math.floor(r.h * 0.21));
    const px1 = fontPx(fs1, m1);
    const px2 = fontPx(fs2, m2);
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    ctx.clip();
    txt(ctx, t.name, r.x + p, r.y + p, fs1, T.text, { bold: true, maxPx: m1 });
    txt(ctx, `Lv ${lv.level}/${TRAIN_MAX_LEVEL} (${trainCurrentText(k, lv.level)})`, r.x + r.w - p, r.y + p, fs1, T.goldHi, { bold: true, align: 'right', maxPx: m1 });
    const my = r.y + p + px1 + 3 * s;
    meter(ctx, r.x + p, my, r.w - p * 2, 5 * s, lv.need > 0 ? lv.into / lv.need : 1, T.gold, `train.${k}`);
    const y1 = my + 8 * s;
    if (y1 + px2 * 2 + 4 * s <= r.y + r.h - 2) {
      txt(ctx, fit(ctx, t.per, r.w - p * 2, fs2, true, false, m2), r.x + p, y1, fs2, T.ok, { bold: true, maxPx: m2 });
      txt(ctx, fit(ctx, `오르는 법: ${t.how}${lv.need > 0 ? ` (${lv.into}/${lv.need})` : ' · 최고 레벨'}`, r.w - p * 2, fs2, false, false, m2), r.x + p, y1 + px2 + 3 * s, fs2, T.textDim, { maxPx: m2 });
    } else if (y1 + px2 <= r.y + r.h - 2) {
      txt(ctx, fit(ctx, `${t.per} · ${t.how}`, r.w - p * 2, fs2, true, false, m2), r.x + p, y1, fs2, T.ok, { bold: true, maxPx: m2 });
    }
    ctx.restore();
  });
}

export type HideoutHit = { kind: 'tab'; tab: 0 | 1 } | { kind: 'upgrade'; id: FacilityId } | { kind: 'harvest' } | { kind: 'train'; key: TrainKey } | null;

export function hitHideout(w: number, h: number, x: number, y: number, tab: 0 | 1 = 0): HideoutHit {
  const H = hideoutLayout(w, h, tab);
  if (inRect(H.tabBtns[0], x, y)) return { kind: 'tab', tab: 0 };
  if (inRect(H.tabBtns[1], x, y)) return { kind: 'tab', tab: 1 };
  if (H.harvest !== null && inRect(H.harvest, x, y)) return { kind: 'harvest' };
  for (let i = 0; i < H.ups.length; i++) if (inRect(H.ups[i], x, y)) return { kind: 'upgrade', id: H.ids[i] };
  for (let i = 0; i < H.rows.length; i++) if (inRect(H.rows[i], x, y)) return { kind: 'train', key: TRAIN_KEYS[i] };
  return null;
}
