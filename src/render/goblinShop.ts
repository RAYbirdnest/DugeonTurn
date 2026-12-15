// 던전 내 암시장 고블린 상인 창: 던전에서 모은 골드 주머니(최대 500G)의 금화로 즉시 거래한다.
// 소모품(물약·열쇠/투척)과 최소 레어 이상 장비(희박한 확률로 유니크)를 판매한다.
import { GOLD_POUCH_MAX } from '../sim/constants';
import { pouchGold } from '../sim/inventory';
import { itemLines, itemTitle, RARITY_COLOR } from '../sim/items';
import type { GameState, GoblinMerchant } from '../sim/types';
import { drawRarityFx } from './inventory';
import { fontPx, inRect, MIN_TOUCH, UI, type Rect } from './layout';
import { drawItemIcon } from './itemImages';
import { drawGoblinMerchantFace } from './portrait';
import { button, coin, fit, font, panel, rowPlate, T, txt } from './theme';

export function openGoblinShop(state: GameState): GoblinMerchant | null {
  if (state.phase !== 'explore') return null;
  if (state.hero.goblinOpen !== true) return null;
  const gm = state.goblinMerchant ?? null;
  if (gm === null) return null;
  if (gm.x !== state.hero.x || gm.y !== state.hero.y) return null;
  return gm;
}

interface ShopLayout {
  box: Rect;
  face: Rect;
  close: Rect;
  rows: Rect[];
  buyBtns: Rect[];
}

function layout(w: number, h: number, n: number): ShopLayout {
  const bw = Math.min(UI.compact ? 560 : 640, w - 28);
  const headH = UI.compact ? 64 : 74;
  const gap = UI.compact ? 5 : 7;
  const footH = UI.compact ? MIN_TOUCH + 12 : 48;
  const maxAvail = Math.max(180, h - (UI.compact ? 36 : 90) - headH - footH - 16);
  const rowH = Math.max(UI.compact ? 44 : 48, Math.min(UI.compact ? 52 : 58, Math.floor(maxAvail / Math.max(1, n) - gap)));
  const bh = headH + n * (rowH + gap) + footH + 14;
  const bx = (w - bw) / 2;
  const by = Math.max(UI.compact ? 18 : 44, Math.min(h * 0.12, h - bh - 16));
  const fsz = headH - 12;
  const face = { x: bx + 12, y: by + 8, w: fsz, h: fsz };
  const closeW = UI.compact ? 96 : 112;
  const closeH = UI.compact ? MIN_TOUCH : 36;
  const close = { x: bx + bw / 2 - closeW / 2, y: by + bh - closeH - 10, w: closeW, h: closeH };
  const rows: Rect[] = [];
  const buyBtns: Rect[] = [];
  const btnW = UI.compact ? 88 : 98;
  const btnH = Math.max(UI.compact ? 36 : 34, rowH - 12);
  for (let i = 0; i < n; i++) {
    const ry = by + headH + 6 + i * (rowH + gap);
    const r = { x: bx + 12, y: ry, w: bw - 24, h: rowH };
    rows.push(r);
    buyBtns.push({ x: r.x + r.w - btnW - 8, y: r.y + (r.h - btnH) / 2, w: btnW, h: btnH });
  }
  return { box: { x: bx, y: by, w: bw, h: bh }, face, close, rows, buyBtns };
}

export function drawGoblinShop(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, now: number): void {
  const gm = openGoblinShop(state);
  if (gm === null) return;
  const gold = pouchGold(state);
  const L = layout(w, h, gm.offers.length);

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.58)';
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  panel(ctx, L.box, { tone: 'raised', accent: T.goldHi, glow: true });
  drawGoblinMerchantFace(ctx, L.face);

  const tx = L.face.x + L.face.w + 12;
  const titleMax = UI.compact ? 18 : 22;
  txt(ctx, '암시장 고블린 그릭', tx, L.box.y + 10, UI.compact ? 16 : 18, T.goldHi, { bold: true, title: true, shadow: true, maxPx: titleMax });
  txt(ctx, fit(ctx, '“크크, 던전에서 긁어모은 금화면 귀한 물건을 내주지!”', L.box.w - L.face.w - 40, 11.5, false, false, 14), tx, L.box.y + 10 + fontPx(UI.compact ? 16 : 18, titleMax) + 4, 11.5, T.textSub, { maxPx: 14 });

  const goldStr = `${gold} / ${GOLD_POUCH_MAX}G`;
  ctx.font = font(13, true, false, 16);
  const gw = ctx.measureText(goldStr).width;
  const gx = L.box.x + L.box.w - 14;
  const gy = L.box.y + 16;
  txt(ctx, goldStr, gx, gy, 13, T.goldHi, { align: 'right', bold: true, maxPx: 16 });
  coin(ctx, gx - gw - 11, gy + 7, 6);

  gm.offers.forEach((off, i) => {
    const r = L.rows[i];
    const b = L.buyBtns[i];
    const col = RARITY_COLOR[off.item.rarity];
    const canBuy = !off.sold && gold >= off.price;
    rowPlate(ctx, r, { accent: off.sold ? '#5a5044' : col, dim: off.sold });
    if (!off.sold) drawRarityFx(ctx, r, off.item.rarity, now);

    const keyTag = UI.touch ? '' : `${i + 1}. `;
    const m1 = Math.max(11, Math.floor(r.h * 0.34));
    const m2 = Math.max(9, Math.floor(r.h * 0.27));
    const lines = itemLines(off.item);
    const summary = lines.slice(0, 3).join(' · ');

    ctx.save();
    if (off.sold) ctx.globalAlpha = 0.5;
    const isz = Math.max(24, Math.min(r.h - 10, 36));
    const ic: Rect = { x: r.x + 8, y: r.y + (r.h - isz) / 2, w: isz, h: isz };
    let textX = r.x + 12;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(ic.x, ic.y, ic.w, ic.h);
    if (drawItemIcon(ctx, ic, off.item.baseId, false, 2, off.item.artifactId)) {
      ctx.strokeStyle = off.sold ? '#5a5044' : col;
      ctx.lineWidth = 1;
      ctx.strokeRect(ic.x + 0.5, ic.y + 0.5, ic.w - 1, ic.h - 1);
      textX = ic.x + ic.w + 10;
    }
    const textW = Math.max(60, b.x - textX - 10);
    txt(ctx, fit(ctx, `${keyTag}${itemTitle(off.item)}`, textW, 13, true, false, m1), textX, r.y + 6, 13, off.sold ? T.textDim : col, { bold: true, maxPx: m1 });
    txt(ctx, fit(ctx, summary, textW, 11, false, false, m2), textX, r.y + r.h - fontPx(11, m2) - 6, 11, T.textSub, { maxPx: m2 });
    ctx.restore();

    button(ctx, b, off.sold ? '품절' : `${off.price}G`, {
      kind: canBuy ? 'primary' : 'normal',
      disabled: !canBuy,
      size: 13,
      title: true,
    });
  });

  button(ctx, L.close, UI.touch ? '닫기' : '닫기 (Esc)', { kind: 'ghost', size: 13 });
}

export type GoblinShopHit = { kind: 'buy'; offerId: number } | { kind: 'close' } | { kind: 'inside' } | null;

export function hitGoblinShop(w: number, h: number, state: GameState, x: number, y: number): GoblinShopHit {
  const gm = openGoblinShop(state);
  if (gm === null) return null;
  const L = layout(w, h, gm.offers.length);
  if (inRect(L.close, x, y)) return { kind: 'close' };
  for (let i = 0; i < L.buyBtns.length; i++) {
    if (inRect(L.buyBtns[i], x, y) || inRect(L.rows[i], x, y)) {
      return { kind: 'buy', offerId: gm.offers[i].id };
    }
  }
  return inRect(L.box, x, y) ? { kind: 'inside' } : null;
}
