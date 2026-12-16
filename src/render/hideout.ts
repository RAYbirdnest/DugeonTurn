// 은신처 탭: 왼쪽은 시설 12종([기본 (4) | 전투 (4) | 탐험·창고 (4) | 보유 재료]), 오른쪽은 훈련 스킬 10종(2페이지).
import { effectiveFacilityMax, GUEST_FACILITY_MAX } from '../guestPolicy';
import { BASIC_FACILITY_IDS, COMBAT_FACILITY_IDS, FACILITIES, FACILITY_MAX, herbStored, trainingPct, UTILITY_FACILITY_IDS, type FacilityId, type HideoutState } from '../hideout';
import { TRAIN_INFO, TRAIN_KEYS, trainCurrentText, trainLevel, TRAIN_MAX_LEVEL } from '../sim/camp';
import { ITEM_BASES, MATERIAL_IDS } from '../sim/items';
import type { TrainKey } from '../sim/types';
import { fontPx, inRect, MIN_TOUCH, UI, type Rect } from './layout';
import { lobbyLayout } from './lobby';
import { button, fit, font, meter, panel, T, tabs, txt } from './theme';

export type HideoutTab = 0 | 1 | 2 | 3;

export interface HideoutInfo {
  hideout: HideoutState;
  gold: number;
  /** 창고·가방에 있는 재료 개수 (베이스 id → 개수) */
  mats: Record<string, number>;
  trainXp: Partial<Record<TrainKey, number>>;
  /** Google 로그인 여부 (false면 시설 Lv 1 상한 · 이후 로그인 해금 표시) */
  signedIn?: boolean;
}

const TRAIN_PER_PAGE = 5;
const TRAIN_PAGES = Math.ceil(TRAIN_KEYS.length / TRAIN_PER_PAGE);

interface HL {
  s: number;
  tabBtns: Rect[];
  ids: readonly FacilityId[];
  cards: Rect[];
  ups: Rect[];
  harvest: Rect | null;
  matPanel: Rect | null;
  train: Rect;
  trainPrev: Rect;
  trainNext: Rect;
  trainKeys: readonly TrainKey[];
  rows: Rect[];
}

function idsForTab(tab: HideoutTab): readonly FacilityId[] {
  if (tab === 0) return BASIC_FACILITY_IDS;
  if (tab === 1) return COMBAT_FACILITY_IDS;
  if (tab === 2) return UTILITY_FACILITY_IDS;
  return [];
}

function hideoutLayout(w: number, h: number, tab: HideoutTab, trainPage: number): HL {
  const L = lobbyLayout(w, h);
  const s = UI.compact ? 1 : L.s;
  const pad = UI.compact ? 8 : 16 * s;
  const gap = UI.compact ? 6 : 10 * s;
  const top = L.top + (UI.compact ? 6 : 14 * s);
  const availH = h - top - pad;
  const trainW = UI.compact ? Math.max(226, w * 0.35) : Math.min(420 * s, w * 0.35);
  const leftW = w - pad * 3 - trainW;
  const tabH = UI.compact ? Math.max(32, MIN_TOUCH - 8) : 34 * s;
  const tabGap = UI.compact ? 4 : 6 * s;
  const tabW = (leftW - tabGap * 3) / 4;
  const tabBtns: Rect[] = [0, 1, 2, 3].map((i) => ({ x: pad + i * (tabW + tabGap), y: top, w: tabW, h: tabH }));
  const gridY = top + tabH + (UI.compact ? 6 : 8 * s);
  const gridH = availH - tabH - (UI.compact ? 6 : 8 * s);

  const ids = idsForTab(tab);
  const cols = 2;
  const rowsCnt = 2;
  const cw = (leftW - gap * (cols - 1)) / cols;
  const ch = (gridH - gap * (rowsCnt - 1)) / rowsCnt;
  const cards = ids.map((_, i) => ({ x: pad + (i % cols) * (cw + gap), y: gridY + Math.floor(i / cols) * (ch + gap), w: cw, h: ch }));
  const matPanel = tab === 3 ? { x: pad, y: gridY, w: leftW, h: gridH } : null;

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
  const headH = UI.compact ? 44 : 54 * s;
  const pgW = UI.compact ? 28 : 30 * s;
  const pgH = UI.compact ? 24 : 26 * s;
  const pgY = train.y + inner;
  const trainNext = { x: train.x + train.w - inner - pgW, y: pgY, w: pgW, h: pgH };
  const trainPrev = { x: trainNext.x - (UI.compact ? 38 : 42 * s) - pgW, y: pgY, w: pgW, h: pgH };
  const pIdx = Math.max(0, Math.min(TRAIN_PAGES - 1, trainPage));
  const trainKeys = TRAIN_KEYS.slice(pIdx * TRAIN_PER_PAGE, (pIdx + 1) * TRAIN_PER_PAGE);
  const rg = UI.compact ? 5 : 7 * s;
  const rh = (train.h - headH - inner - rg * (TRAIN_PER_PAGE - 1)) / TRAIN_PER_PAGE;
  const rows = trainKeys.map((_, i) => ({ x: train.x + inner, y: train.y + headH + i * (rh + rg), w: train.w - inner * 2, h: rh }));
  return { s, tabBtns, ids, cards, ups, harvest, matPanel, train, trainPrev, trainNext, trainKeys, rows };
}

/** 다음 레벨 비용을 낼 수 있는지 */
export function canAfford(info: HideoutInfo, id: FacilityId): boolean {
  const lv = info.hideout[id];
  if (lv >= effectiveFacilityMax(info.signedIn !== false)) return false;
  const c = FACILITIES[id].cost[lv];
  if (c === undefined) return false;
  if (info.gold < c.gold) return false;
  for (const [m, n] of Object.entries(c.mats)) if ((info.mats[m] ?? 0) < (n ?? 0)) return false;
  return true;
}

function shortName(id: string): string {
  return ITEM_BASES[id]?.short ?? ITEM_BASES[id]?.name ?? id;
}

function drawMaterialBoard(ctx: CanvasRenderingContext2D, r: Rect, info: HideoutInfo, s: number): void {
  const inner = UI.compact ? 8 : 12 * s;
  panel(ctx, r, { tone: 'raised', accent: 'rgba(201,160,82,0.55)' });
  const ts = (UI.compact ? 14 : 17) * s;
  let y = r.y + inner;
  txt(ctx, '보유 재료 현황 (창고 + 가방)', r.x + inner, y, ts, T.goldHi, { bold: true, title: true });
  const totalKinds = MATERIAL_IDS.filter((id) => (info.mats[id] ?? 0) > 0).length;
  const totalCnt = MATERIAL_IDS.reduce((a, id) => a + (info.mats[id] ?? 0), 0);
  txt(ctx, `${totalKinds}/${MATERIAL_IDS.length}종 · 총 ${totalCnt}개`, r.x + r.w - inner, y + 2 * s, (UI.compact ? 11 : 12) * s, T.textDim, { align: 'right', bold: true });
  y += fontPx(ts) + (UI.compact ? 8 : 12 * s);

  const cols = 3;
  const rowsCnt = Math.ceil(MATERIAL_IDS.length / cols);
  const gap = UI.compact ? 5 : 8 * s;
  const cw = (r.w - inner * 2 - gap * (cols - 1)) / cols;
  const ch = Math.max(30, (r.y + r.h - y - inner - gap * (rowsCnt - 1)) / rowsCnt);
  const fs = (UI.compact ? 11 : 12.5) * s;
  const fMax = Math.max(10, Math.floor(ch * 0.42));
  const sorted = [...MATERIAL_IDS].sort((a, b) => (info.mats[b] ?? 0) - (info.mats[a] ?? 0));
  sorted.forEach((id, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cr = { x: r.x + inner + col * (cw + gap), y: y + row * (ch + gap), w: cw, h: ch };
    const cnt = info.mats[id] ?? 0;
    panel(ctx, cr, { tone: 'inset', accent: cnt > 0 ? 'rgba(201,160,82,0.45)' : undefined });
    const name = ITEM_BASES[id]?.name ?? id;
    txt(ctx, fit(ctx, name, cr.w - 46 * s, fs, cnt > 0, false, fMax), cr.x + 8 * s, cr.y + cr.h / 2, fs, cnt > 0 ? T.text : T.textFaint, { bold: cnt > 0, baseline: 'middle', maxPx: fMax });
    txt(ctx, `${cnt}개`, cr.x + cr.w - 8 * s, cr.y + cr.h / 2, fs, cnt > 0 ? T.goldHi : T.textFaint, { align: 'right', bold: cnt > 0, baseline: 'middle', maxPx: fMax });
  });
}

export function drawHideout(ctx: CanvasRenderingContext2D, w: number, h: number, info: HideoutInfo, tab: HideoutTab = 0, trainPage = 0): void {
  const H = hideoutLayout(w, h, tab, trainPage);
  const s = H.s;
  const inner = UI.compact ? 7 : 10 * s;

  const ready0 = BASIC_FACILITY_IDS.filter((id) => canAfford(info, id)).length + (herbStored(info.hideout) > 0 ? 1 : 0);
  const ready1 = COMBAT_FACILITY_IDS.filter((id) => canAfford(info, id)).length;
  const ready2 = UTILITY_FACILITY_IDS.filter((id) => canAfford(info, id)).length;
  const labels = UI.compact ? ['기본(4)', '전투(4)', '탐험(4)', '재료'] : ['기본 시설 (4)', '전투 시설 (4)', '탐험·창고 (4)', '보유 재료'];
  tabs(ctx, H.tabBtns, labels, tab, 'hideout.tab', { s, size: UI.compact ? 11.5 : 12.5, badges: [ready0, ready1, ready2, 0] });

  H.ids.forEach((id, i) => {
    const r = H.cards[i];
    const def = FACILITIES[id];
    const lv = info.hideout[id] ?? 0;
    const cap = effectiveFacilityMax(info.signedIn !== false);
    const max = lv >= FACILITY_MAX;
    const guestLocked = !max && lv >= cap;
    panel(ctx, r, { tone: 'raised', accent: lv > 0 ? T.gold : undefined });
    const ts = (UI.compact ? 14.5 : 17) * s;
    const tsMax = Math.max(11, Math.floor(r.h * 0.14));
    const fs = (UI.compact ? 10.5 : 11.8) * s;
    const fsMax = Math.max(8.5, Math.floor((H.ups[i].y - r.y - inner * 2 - fontPx(ts, tsMax)) / (UI.compact ? 4.6 : 5.4)));
    const lh = fontPx(fs, fsMax) + (UI.compact ? 2.5 : 4.5) * s;
    let y = r.y + inner;
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x + 2, r.y + 2, r.w - 4, Math.max(0, H.ups[i].y - r.y - 4));
    ctx.clip();
    const d = (UI.compact ? 6.5 : 8) * s;
    const pipGap = 3 * s;
    const pipsW = FACILITY_MAX * (d + pipGap) + 4 * s;
    txt(ctx, fit(ctx, def.name, r.w - inner * 2 - pipsW, ts, true, true, tsMax), r.x + inner, y, ts, T.goldHi, { bold: true, title: true, shadow: true, maxPx: tsMax });
    // 레벨 눈금 (Lv 1~5)
    for (let k = 0; k < FACILITY_MAX; k++) {
      const x = r.x + r.w - inner - (FACILITY_MAX - k) * (d + pipGap);
      ctx.fillStyle = k < lv ? T.goldHi : 'rgba(255,255,255,0.14)';
      ctx.fillRect(x, y + fontPx(ts, tsMax) * 0.28, d, d);
    }
    y += fontPx(ts, tsMax) + (UI.compact ? 3 : 4.5) * s;
    if (!UI.compact && y + lh * 3.8 <= H.ups[i].y) {
      txt(ctx, fit(ctx, def.desc, r.w - inner * 2, fs, false, false, fsMax), r.x + inner, y, fs, T.textDim, { maxPx: fsMax });
      y += lh;
    }
    txt(ctx, fit(ctx, `Lv ${lv}: ${def.effect[lv]}`, r.w - inner * 2, fs, true, false, fsMax), r.x + inner, y, fs, lv > 0 ? T.ok : T.textFaint, { bold: true, maxPx: fsMax });
    y += lh;
    if (guestLocked) {
      txt(ctx, fit(ctx, `🔒 게스트 상한 Lv ${GUEST_FACILITY_MAX} · 로그인 시 Lv ${FACILITY_MAX} 해금`, r.w - inner * 2, fs, true, false, fsMax), r.x + inner, y, fs, '#ffd27a', { bold: true, maxPx: fsMax });
      y += lh;
      txt(ctx, fit(ctx, `다음: ${def.effect[lv + 1]}`, r.w - inner * 2, fs, false, false, fsMax), r.x + inner, y, fs, T.textDim, { maxPx: fsMax });
    } else if (!max) {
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
    } else txt(ctx, `최고 레벨 (Lv ${FACILITY_MAX})`, r.x + inner, y, fs, T.goldHi, { bold: true, maxPx: fsMax });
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
    button(ctx, H.ups[i], max ? '최고 레벨' : guestLocked ? '🔒 로그인 해금' : '업그레이드', { s, disabled: max || (!guestLocked && !canAfford(info, id)), kind: guestLocked ? 'ghost' : 'primary', size: 12.5 });
  });

  if (H.matPanel !== null) drawMaterialBoard(ctx, H.matPanel, info, s);

  // 훈련 스킬 (10종 · 5개씩 2페이지)
  const R = H.train;
  const pIdx = Math.max(0, Math.min(TRAIN_PAGES - 1, trainPage));
  panel(ctx, R, { tone: 'base' });
  const ts = (UI.compact ? 13.5 : 16) * s;
  const hMax = Math.max(12, Math.floor((H.rows[0].y - R.y - inner) * 0.52));
  txt(ctx, `훈련 스킬 (${TRAIN_KEYS.length})`, R.x + inner, R.y + inner, ts, T.goldHi, { bold: true, title: true, maxPx: hMax });
  const tp = trainingPct(info.hideout);
  const subMax = Math.min(11.5, hMax);
  txt(
    ctx,
    fit(ctx, `공통 · Lv${TRAIN_MAX_LEVEL} 추가 +10%${tp > 0 ? ` · 훈련장 +${tp}%` : ''}`, Math.max(40, H.trainPrev.x - R.x - inner - 6 * s), 9.5 * s, false, false, subMax),
    R.x + inner,
    R.y + inner + fontPx(ts, hMax) + 2 * s,
    9.5 * s,
    T.textDim,
    { maxPx: subMax },
  );
  button(ctx, H.trainPrev, '◀', { s, kind: 'ghost', size: 11, disabled: pIdx <= 0 });
  button(ctx, H.trainNext, '▶', { s, kind: 'ghost', size: 11, disabled: pIdx >= TRAIN_PAGES - 1 });
  txt(ctx, `${pIdx + 1}/${TRAIN_PAGES}`, (H.trainPrev.x + H.trainPrev.w + H.trainNext.x) / 2, H.trainPrev.y + H.trainPrev.h / 2, (UI.compact ? 11 : 12) * s, T.goldHi, { align: 'center', baseline: 'middle', bold: true });

  H.trainKeys.forEach((k, i) => {
    const r = H.rows[i];
    const t = TRAIN_INFO[k];
    const lv = trainLevel(info.trainXp[k] ?? 0);
    panel(ctx, r, { tone: 'inset' });
    const fs1 = (UI.compact ? 12 : 13) * s;
    const fs2 = (UI.compact ? 9.5 : 10.5) * s;
    const p = UI.compact ? 5 : 7 * s;
    const m1 = Math.max(10, Math.floor(r.h * 0.27));
    const m2 = Math.max(9, Math.floor(r.h * 0.2));
    const px1 = fontPx(fs1, m1);
    const px2 = fontPx(fs2, m2);
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    ctx.clip();
    txt(ctx, t.name, r.x + p, r.y + p, fs1, T.text, { bold: true, maxPx: m1 });
    txt(ctx, fit(ctx, `Lv ${lv.level}/${TRAIN_MAX_LEVEL} (${trainCurrentText(k, lv.level)})`, r.w * 0.66, fs1, true, false, m1), r.x + r.w - p, r.y + p, fs1, T.goldHi, { bold: true, align: 'right', maxPx: m1 });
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

export type HideoutHit =
  | { kind: 'tab'; tab: HideoutTab }
  | { kind: 'trainPage'; delta: -1 | 1 }
  | { kind: 'upgrade'; id: FacilityId }
  | { kind: 'harvest' }
  | { kind: 'train'; key: TrainKey }
  | null;

export function hitHideout(w: number, h: number, x: number, y: number, tab: HideoutTab = 0, trainPage = 0): HideoutHit {
  const H = hideoutLayout(w, h, tab, trainPage);
  for (let i = 0; i < H.tabBtns.length; i++) {
    if (inRect(H.tabBtns[i], x, y)) return { kind: 'tab', tab: i as HideoutTab };
  }
  if (inRect(H.trainPrev, x, y)) return { kind: 'trainPage', delta: -1 };
  if (inRect(H.trainNext, x, y)) return { kind: 'trainPage', delta: 1 };
  if (H.harvest !== null && inRect(H.harvest, x, y)) return { kind: 'harvest' };
  for (let i = 0; i < H.ups.length; i++) if (inRect(H.ups[i], x, y)) return { kind: 'upgrade', id: H.ids[i] };
  for (let i = 0; i < H.rows.length; i++) if (inRect(H.rows[i], x, y)) return { kind: 'train', key: H.trainKeys[i] };
  return null;
}
