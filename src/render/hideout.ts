// 은신처 탭: 왼쪽은 시설 4개(침상·약초밭·지도 탁자·훈련장), 오른쪽은 훈련 스킬 6개(모든 직업 공통).
import { FACILITIES, FACILITY_IDS, FACILITY_MAX, herbStored, trainingPct, type FacilityId, type HideoutState } from '../hideout';
import { TRAIN_INFO, TRAIN_KEYS, trainLevel, TRAIN_MAX_LEVEL } from '../sim/camp';
import { ITEM_BASES } from '../sim/items';
import type { TrainKey } from '../sim/types';
import { fontPx, inRect, UI, type Rect } from './layout';
import { lobbyLayout } from './lobby';
import { button, fit, font, meter, panel, T, txt } from './theme';

export interface HideoutInfo {
  hideout: HideoutState;
  gold: number;
  /** 창고에 있는 재료 개수 (베이스 id → 개수) */
  mats: Record<string, number>;
  trainXp: Partial<Record<TrainKey, number>>;
}

interface HL {
  s: number;
  cards: Rect[];
  ups: Rect[];
  harvest: Rect;
  train: Rect;
  rows: Rect[];
}

function hideoutLayout(w: number, h: number): HL {
  const L = lobbyLayout(w, h);
  const s = UI.compact ? 1 : L.s;
  const pad = UI.compact ? 8 : 16 * s;
  const gap = UI.compact ? 6 : 10 * s;
  const top = L.top + (UI.compact ? 6 : 14 * s);
  const availH = h - top - pad;
  const trainW = UI.compact ? Math.max(230, w * 0.36) : Math.min(430 * s, w * 0.36);
  const leftW = w - pad * 3 - trainW;
  const cw = (leftW - gap) / 2;
  const ch = (availH - gap) / 2;
  const cards = [0, 1, 2, 3].map((i) => ({ x: pad + (i % 2) * (cw + gap), y: top + Math.floor(i / 2) * (ch + gap), w: cw, h: ch }));
  const bh = UI.compact ? 34 : 36 * s;
  const inner = UI.compact ? 8 : 12 * s;
  const ups = cards.map((c, i) => {
    const half = FACILITY_IDS[i] === 'herb';
    const bw = half ? (c.w - inner * 3) / 2 : c.w - inner * 2;
    return { x: half ? c.x + inner * 2 + bw : c.x + inner, y: c.y + c.h - bh - inner, w: bw, h: bh };
  });
  const hc = cards[FACILITY_IDS.indexOf('herb')];
  const harvest = { x: hc.x + inner, y: hc.y + hc.h - bh - inner, w: (hc.w - inner * 3) / 2, h: bh };
  const train = { x: pad * 2 + leftW, y: top, w: trainW, h: availH };
  const headH = UI.compact ? 40 : 52 * s;
  const rg = UI.compact ? 4 : 6 * s;
  const rh = (train.h - headH - inner - rg * 5) / 6;
  const rows = TRAIN_KEYS.map((_, i) => ({ x: train.x + inner, y: train.y + headH + i * (rh + rg), w: train.w - inner * 2, h: rh }));
  return { s, cards, ups, harvest, train, rows };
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

export function drawHideout(ctx: CanvasRenderingContext2D, w: number, h: number, info: HideoutInfo): void {
  const H = hideoutLayout(w, h);
  const s = H.s;
  const inner = UI.compact ? 8 : 12 * s;
  FACILITY_IDS.forEach((id, i) => {
    const r = H.cards[i];
    const def = FACILITIES[id];
    const lv = info.hideout[id];
    const max = lv >= FACILITY_MAX;
    panel(ctx, r, { tone: 'raised', accent: lv > 0 ? T.gold : undefined });
    const ts = (UI.compact ? 15 : 18) * s;
    const tsMax = Math.max(12, Math.floor(r.h * 0.14));
    const fs = (UI.compact ? 10.5 : 12) * s;
    const fsMax = Math.max(9, Math.floor((H.ups[i].y - r.y - inner * 2 - fontPx(ts, tsMax)) / (UI.compact ? 4.4 : 5.4)));
    const lh = fontPx(fs, fsMax) + (UI.compact ? 3 : 5) * s;
    let y = r.y + inner;
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x + 2, r.y + 2, r.w - 4, Math.max(0, H.ups[i].y - r.y - 4));
    ctx.clip();
    txt(ctx, def.name, r.x + inner, y, ts, T.goldHi, { bold: true, title: true, shadow: true, maxPx: tsMax });
    // 레벨 눈금
    for (let k = 0; k < FACILITY_MAX; k++) {
      const d = 9 * s;
      const x = r.x + r.w - inner - (FACILITY_MAX - k) * (d + 4 * s);
      ctx.fillStyle = k < lv ? T.goldHi : 'rgba(255,255,255,0.14)';
      ctx.fillRect(x, y + fontPx(ts, tsMax) * 0.25, d, d);
    }
    y += fontPx(ts, tsMax) + (UI.compact ? 3 : 5) * s;
    if (!UI.compact && y + lh * 3.5 <= H.ups[i].y) {
      txt(ctx, fit(ctx, def.desc, r.w - inner * 2, fs, false, false, fsMax), r.x + inner, y, fs, T.textDim, { maxPx: fsMax });
      y += lh;
    }
    txt(ctx, fit(ctx, `지금 Lv ${lv}: ${def.effect[lv]}`, r.w - inner * 2, fs, true, false, fsMax), r.x + inner, y, fs, lv > 0 ? T.ok : T.textFaint, { bold: true, maxPx: fsMax });
    y += lh;
    if (!max) {
      txt(ctx, fit(ctx, `다음 Lv ${lv + 1}: ${def.effect[lv + 1]}`, r.w - inner * 2, fs, true, false, fsMax), r.x + inner, y, fs, T.text, { bold: true, maxPx: fsMax });
      y += lh;
      const c = def.cost[lv];
      // 비용: 모자란 것은 빨갛게
      let x = r.x + inner;
      const parts: { t: string; ok: boolean }[] = [{ t: `${c.gold}골드`, ok: info.gold >= c.gold }];
      for (const [m, n] of Object.entries(c.mats)) parts.push({ t: `${shortName(m)} ${info.mats[m] ?? 0}/${n}`, ok: (info.mats[m] ?? 0) >= (n ?? 0) });
      ctx.font = font(fs, true, false, fsMax);
      for (const p of parts) {
        const t = `${p.t}  `;
        const tw = ctx.measureText(t).width;
        if (x + tw > r.x + r.w - inner) break;
        txt(ctx, t, x, y, fs, p.ok ? T.goldHi : '#ff9a9a', { bold: true, maxPx: fsMax });
        ctx.font = font(fs, true, false, fsMax);
        x += tw;
      }
    } else txt(ctx, '최고 레벨', r.x + inner, y, fs, T.goldHi, { bold: true, maxPx: fsMax });
    if (id === 'herb') {
      const n = herbStored(info.hideout);
      const half = info.hideout.herbHalves % 2 === 1 ? ' (+반 개)' : '';
      if (lv > 0 && H.harvest.y - y > lh * 1.4) txt(ctx, `자란 물약 ${n}개${half}`, r.x + inner, H.harvest.y - lh - 2 * s, fs, n > 0 ? T.ok : T.textDim, { bold: true, maxPx: fsMax });
    }
    ctx.restore();
    if (id === 'herb') {
      const n = herbStored(info.hideout);
      button(ctx, H.harvest, n > 0 ? `수확 ${n}개` : '수확', { s, disabled: n <= 0, kind: n > 0 ? 'ok' : 'normal' });
    }
    button(ctx, H.ups[i], max ? '최고 레벨' : '업그레이드', { s, disabled: max || !canAfford(info, id), kind: 'primary' });
  });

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
  txt(ctx, fit(ctx, `모든 직업 공통 · 할수록 오르고 죽어도 유지 · Lv ${TRAIN_MAX_LEVEL}에 닿으면 효과가 한 번 더 커진다${tp > 0 ? ` · 훈련장 경험치 +${tp}%` : ''}`, Math.max(40, R.w - inner * 2 - titleW), 10 * s, false, false, subMax), R.x + R.w - inner, R.y + inner + 3 * s, 10 * s, T.textDim, { align: 'right', maxPx: subMax });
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
    txt(ctx, `Lv ${lv.level}/${TRAIN_MAX_LEVEL}`, r.x + r.w - p, r.y + p, fs1, T.goldHi, { bold: true, align: 'right', maxPx: m1 });
    const my = r.y + p + px1 + 3 * s;
    meter(ctx, r.x + p, my, r.w - p * 2, 5 * s, lv.need > 0 ? lv.into / lv.need : 1, T.gold, `train.${k}`);
    const y1 = my + 8 * s;
    if (y1 + px2 * 2 + 4 * s <= r.y + r.h - 2) {
      txt(ctx, fit(ctx, t.per, r.w - p * 2, fs2, true, false, m2), r.x + p, y1, fs2, T.ok, { bold: true, maxPx: m2 });
      txt(ctx, fit(ctx, `오르는 법: ${t.how}${lv.need > 0 ? ` (${lv.into}/${lv.need})` : ' · 최고 레벨 보너스 적용 중'}`, r.w - p * 2, fs2, false, false, m2), r.x + p, y1 + px2 + 3 * s, fs2, T.textDim, { maxPx: m2 });
    } else if (y1 + px2 <= r.y + r.h - 2) {
      txt(ctx, fit(ctx, `${t.per} · ${t.how}`, r.w - p * 2, fs2, true, false, m2), r.x + p, y1, fs2, T.ok, { bold: true, maxPx: m2 });
    }
    ctx.restore();
  });
}

export type HideoutHit = { kind: 'upgrade'; id: FacilityId } | { kind: 'harvest' } | { kind: 'train'; key: TrainKey } | null;

export function hitHideout(w: number, h: number, x: number, y: number): HideoutHit {
  const H = hideoutLayout(w, h);
  if (inRect(H.harvest, x, y)) return { kind: 'harvest' };
  for (let i = 0; i < H.ups.length; i++) if (inRect(H.ups[i], x, y)) return { kind: 'upgrade', id: FACILITY_IDS[i] };
  for (let i = 0; i < H.rows.length; i++) if (inRect(H.rows[i], x, y)) return { kind: 'train', key: TRAIN_KEYS[i] };
  return null;
}
