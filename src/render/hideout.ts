// 은신처 탭: 왼쪽은 시설 12종([기본 (4) | 전투 (4) | 탐험·창고 (4) | 보유 재료 | 대장간]), 오른쪽은 훈련 스킬 10종(2페이지).
import { effectiveFacilityMax, GUEST_ENHANCE_MAX, GUEST_FACILITY_MAX } from '../guestPolicy';
import { BASIC_FACILITY_IDS, COMBAT_FACILITY_IDS, FACILITIES, FACILITY_MAX, herbStored, trainingPct, UTILITY_FACILITY_IDS, type FacilityId, type HideoutState } from '../hideout';
import { TRAIN_INFO, TRAIN_KEYS, trainCurrentText, trainLevel, TRAIN_MAX_LEVEL } from '../sim/camp';
import { canCraftForgeRecipe, ENHANCE_MAX, enhanceEffectText, enhanceLevelOf, enhanceStepCost, FORGE_CRAFT_RECIPES, forgeCategoryOfSlot, INFUSION_IDS, INFUSIONS, infusionOf, type ForgeCraftRecipe, type InfusionId } from '../sim/forge';
import { canCraftVoidPouch, VOID_POUCH_RECIPES, voidPouchOf, type VoidPouchId, type VoidPouchRecipe } from '../sim/voidPouch';
import { EQUIP_SLOTS } from '../sim/inventory';
import { isWeaponId, WEAPONS } from '../sim/data';
import { ITEM_BASES, itemBase, itemInnateStat, itemLines, itemTitle, MATERIAL_IDS, RARITY_COLOR, RARITY_LABEL } from '../sim/items';
import { STAT_NAMES } from '../sim/stats';
import type { EquipSlot, Item, TrainKey } from '../sim/types';
import { drawItemIcon } from './itemImages';
import { fontPx, inRect, MIN_TOUCH, UI, type Rect } from './layout';
import { lobbyLayout } from './lobby';
import { facilityBack, facilityMood } from './facilityArt';
import { propImage } from './props';
import { button, chip, drawLineBlock, fit, font, hot, meter, panel, roundRect, rowPlate, T, tabs, txt } from './theme';

export type HideoutTab = 0 | 1 | 2 | 3 | 4 | 5;

export interface ForgeEntry {
  source: 'equip' | 'stash';
  slot?: EquipSlot;
  item: Item;
}

export type ForgeMode = 'enhance' | 'craft';

export interface ForgeUiState {
  mode: ForgeMode;
  selId: number | null;
  page: number;
  infusionSel: InfusionId;
  craftBaseId: string;
  craftPage: number;
}

export interface HideoutInfo {
  hideout: HideoutState;
  gold: number;
  /** 창고·가방에 있는 재료 개수 (베이스 id → 개수) */
  mats: Record<string, number>;
  trainXp: Partial<Record<TrainKey, number>>;
  /** Google 로그인 여부 (false면 시설 Lv 1 상한 · 이후 로그인 해금 표시) */
  signedIn?: boolean;
  /** 대장간 탭용 장착·창고 장비 목록 및 UI 상태 */
  equipment?: Record<EquipSlot, Item | null>;
  stash?: readonly Item[];
  forgeUi?: ForgeUiState;
  /** 연금술(공허 주머니 제작) 탭 선택 항목 */
  alchemySel?: VoidPouchId;
}

export function forgeCandidates(equipment?: Record<EquipSlot, Item | null>, stash?: readonly Item[]): ForgeEntry[] {
  const out: ForgeEntry[] = [];
  if (equipment !== undefined) {
    for (const sl of EQUIP_SLOTS) {
      if (sl === 'bag' || sl === 'pouch') continue;
      const it = equipment[sl];
      if (it !== null && forgeCategoryOfSlot(itemBase(it).slot) !== null) {
        out.push({ source: 'equip', slot: sl, item: it });
      }
    }
  }
  if (stash !== undefined) {
    for (const it of stash) {
      if (forgeCategoryOfSlot(itemBase(it).slot) !== null) {
        out.push({ source: 'stash', item: it });
      }
    }
  }
  return out;
}

function resolveSelectedForgeIndex(list: readonly ForgeEntry[], selId: number | null): number {
  if (list.length === 0) return -1;
  if (selId !== null) {
    const idx = list.findIndex((e) => e.item.id === selId);
    if (idx >= 0) return idx;
  }
  return 0;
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
  forgeArea: Rect | null;
  alchemyArea: Rect | null;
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
  const stageW = UI.compact ? w : Math.min(w, Math.round(1400 * s));
  const ox = UI.compact ? 0 : Math.round((w - stageW) / 2);
  const pad = UI.compact ? 8 : 16 * s;
  const gap = UI.compact ? 6 : 10 * s;
  const top = L.top + (UI.compact ? 6 : 14 * s);
  const availH = h - top - pad;
  const trainW = UI.compact ? Math.max(226, stageW * 0.35) : Math.min(410 * s, stageW * 0.34);
  const leftW = stageW - pad * 3 - trainW;
  const tabH = UI.compact ? Math.max(32, MIN_TOUCH - 8) : 34 * s;
  const tabGap = UI.compact ? 3 : 5 * s;
  const tabW = (leftW - tabGap * 5) / 6;
  const tabBtns: Rect[] = [0, 1, 2, 3, 4, 5].map((i) => ({ x: ox + pad + i * (tabW + tabGap), y: top, w: tabW, h: tabH }));
  const gridY = top + tabH + (UI.compact ? 6 : 8 * s);
  const gridH = availH - tabH - (UI.compact ? 6 : 8 * s);

  const ids = idsForTab(tab);
  const cols = 2;
  const rowsCnt = 2;
  const cw = (leftW - gap * (cols - 1)) / cols;
  const ch = (gridH - gap * (rowsCnt - 1)) / rowsCnt;
  const cards = ids.map((_, i) => ({ x: ox + pad + (i % cols) * (cw + gap), y: gridY + Math.floor(i / cols) * (ch + gap), w: cw, h: ch }));
  const matPanel = tab === 3 ? { x: ox + pad, y: gridY, w: leftW, h: gridH } : null;
  const forgeArea = tab === 4 ? { x: ox + pad, y: gridY, w: stageW - pad * 2, h: gridH } : null;
  const alchemyArea = tab === 5 ? { x: ox + pad, y: gridY, w: stageW - pad * 2, h: gridH } : null;

  const bh = UI.compact ? 30 : 32 * s;
  const inner = UI.compact ? 7 : 10 * s;
  const ups = cards.map((c, i) => {
    const half = ids[i] === 'herb';
    const bw = half ? (c.w - inner * 3) / 2 : c.w - inner * 2;
    return { x: half ? c.x + inner * 2 + bw : c.x + inner, y: c.y + c.h - bh - inner, w: bw, h: bh };
  });
  const herbIdx = ids.indexOf('herb');
  const harvest = herbIdx >= 0 ? { x: cards[herbIdx].x + inner, y: cards[herbIdx].y + cards[herbIdx].h - bh - inner, w: (cards[herbIdx].w - inner * 3) / 2, h: bh } : null;

  const train = { x: ox + pad * 2 + leftW, y: top, w: trainW, h: availH };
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
  return { s, tabBtns, ids, cards, ups, harvest, matPanel, forgeArea, alchemyArea, train, trainPrev, trainNext, trainKeys, rows };
}

interface ForgeSubLayout {
  subTabs: [Rect, Rect];
  body: Rect;
}

function forgeSubLayout(area: Rect, s: number): ForgeSubLayout {
  const subH = UI.compact ? 28 : 30 * s;
  const gap = UI.compact ? 6 : 8 * s;
  const subW = Math.min(UI.compact ? 170 : 210 * s, (area.w - gap) / 2);
  const subTabs: [Rect, Rect] = [
    { x: area.x, y: area.y, w: subW, h: subH },
    { x: area.x + subW + gap, y: area.y, w: subW, h: subH },
  ];
  const body: Rect = { x: area.x, y: area.y + subH + gap, w: area.w, h: Math.max(120, area.h - subH - gap) };
  return { subTabs, body };
}

interface ForgeLayout {
  listRect: Rect;
  rows: Rect[];
  prevBtn: Rect;
  nextBtn: Rect;
  detailRect: Rect;
  refineBox: Rect;
  refineBtn: Rect;
  infuseBox: Rect;
  infuseChips: Rect[];
  infuseBtn: Rect;
}

function forgeLayout(area: Rect, s: number): ForgeLayout {
  const pad = UI.compact ? 6 : 10 * s;
  const listW = Math.round(area.w * (UI.compact ? 0.39 : 0.4));
  const listRect: Rect = { x: area.x, y: area.y, w: listW, h: area.h };
  const detailRect: Rect = { x: area.x + listW + pad, y: area.y, w: area.w - listW - pad, h: area.h };

  const pgH = UI.compact ? 26 : 30 * s;
  const pgY = listRect.y + listRect.h - pgH - 6;
  const pgW = Math.round(64 * s);
  const prevBtn: Rect = { x: listRect.x + 8, y: pgY, w: pgW, h: pgH };
  const nextBtn: Rect = { x: listRect.x + listRect.w - 8 - pgW, y: pgY, w: pgW, h: pgH };
  const rowTop = listRect.y + 8;
  const rowAvail = Math.max(72, pgY - 6 - rowTop);
  const perPage = UI.compact ? 5 : 7;
  const rowGap = 4;
  const rowH = Math.floor((rowAvail - rowGap * (perPage - 1)) / perPage);
  const rows: Rect[] = Array.from({ length: perPage }, (_, i) => ({
    x: listRect.x + 8,
    y: rowTop + i * (rowH + rowGap),
    w: listRect.w - 16,
    h: rowH,
  }));

  const dPad = UI.compact ? 8 : 12 * s;
  const headH = UI.compact ? 66 : 84 * s;
  const bodyTop = detailRect.y + dPad + headH + 6;
  const bodyH = Math.max(120, detailRect.y + detailRect.h - dPad - bodyTop);
  const boxGap = UI.compact ? 6 : 10 * s;
  const refineH = Math.floor((bodyH - boxGap) * 0.47);
  const infuseH = bodyH - boxGap - refineH;
  const refineBox: Rect = { x: detailRect.x + dPad, y: bodyTop, w: detailRect.w - dPad * 2, h: refineH };
  const infuseBox: Rect = { x: detailRect.x + dPad, y: refineBox.y + refineH + boxGap, w: detailRect.w - dPad * 2, h: infuseH };

  const btnW = UI.compact ? 146 : Math.round(188 * s);
  const rBtnH = Math.min(refineBox.h - 14, UI.compact ? Math.max(34, MIN_TOUCH - 6) : Math.round(42 * s));
  const refineBtn: Rect = { x: refineBox.x + refineBox.w - 10 - btnW, y: refineBox.y + refineBox.h - rBtnH - 8, w: btnW, h: rBtnH };

  const chipY = infuseBox.y + (UI.compact ? 22 : 26 * s);
  const chipH = UI.compact ? 22 : 25 * s;
  const cGap = UI.compact ? 3 : 5 * s;
  const chipW = (infuseBox.w - 16 - cGap * (INFUSION_IDS.length - 1)) / INFUSION_IDS.length;
  const infuseChips: Rect[] = INFUSION_IDS.map((_, i) => ({
    x: infuseBox.x + 8 + i * (chipW + cGap),
    y: chipY,
    w: chipW,
    h: chipH,
  }));
  const iBtnH = Math.min(infuseBox.h - chipH - 28, UI.compact ? Math.max(32, MIN_TOUCH - 8) : Math.round(38 * s));
  const infuseBtn: Rect = { x: infuseBox.x + infuseBox.w - 10 - btnW, y: infuseBox.y + infuseBox.h - Math.max(28, iBtnH) - 7, w: btnW, h: Math.max(28, iBtnH) };

  return { listRect, rows, prevBtn, nextBtn, detailRect, refineBox, refineBtn, infuseBox, infuseChips, infuseBtn };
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
    const isz = Math.max(18, Math.min(cr.h - 6, (UI.compact ? 26 : 50) * s));
    const ic: Rect = { x: cr.x + 6 * s, y: cr.y + (cr.h - isz) / 2, w: isz, h: isz };
    ctx.save();
    ctx.globalAlpha = cnt > 0 ? 1 : 0.36;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, ic.x, ic.y, ic.w, ic.h, 3);
    ctx.fill();
    drawItemIcon(ctx, ic, id, false, 1.5);
    ctx.restore();
    const tx = ic.x + ic.w + 6 * s;
    const name = ITEM_BASES[id]?.name ?? id;
    txt(ctx, fit(ctx, name, Math.max(24, cr.x + cr.w - 42 * s - tx), fs, cnt > 0, false, fMax), tx, cr.y + cr.h / 2, fs, cnt > 0 ? T.text : T.textFaint, { bold: cnt > 0, baseline: 'middle', maxPx: fMax });
    txt(ctx, `${cnt}개`, cr.x + cr.w - 8 * s, cr.y + cr.h / 2, fs, cnt > 0 ? T.goldHi : T.textFaint, { align: 'right', bold: cnt > 0, baseline: 'middle', maxPx: fMax });
  });
}

interface ForgeCraftLayout {
  listRect: Rect;
  rows: Rect[];
  prevBtn: Rect;
  nextBtn: Rect;
  detailRect: Rect;
  traitBox: Rect;
  costBox: Rect;
  craftBtn: Rect;
}

/** 제목 줄 오른쪽의 그림 자리 (휴대폰에서는 글을 덜 덮게 좁게) */
const moodStrip = (d: Rect, h: number): Rect => {
  const k = UI.compact ? 0.64 : 0.42;
  return { x: d.x + d.w * k, y: d.y + 3, w: d.w * (1 - k) - 3, h };
};

function forgeCraftLayout(area: Rect, s: number): ForgeCraftLayout {
  const pad = UI.compact ? 6 : 10 * s;
  const listW = Math.round(area.w * (UI.compact ? 0.41 : 0.42));
  const listRect: Rect = { x: area.x, y: area.y, w: listW, h: area.h };
  const detailRect: Rect = { x: area.x + listW + pad, y: area.y, w: area.w - listW - pad, h: area.h };

  const perPage = UI.compact ? 4 : 8;
  const showPager = FORGE_CRAFT_RECIPES.length > perPage;
  const pgH = showPager ? (UI.compact ? 26 : 30 * s) : 0;
  const pgY = listRect.y + listRect.h - pgH - 6;
  const pgW = Math.round(64 * s);
  const prevBtn: Rect = { x: listRect.x + 8, y: pgY, w: pgW, h: pgH };
  const nextBtn: Rect = { x: listRect.x + listRect.w - 8 - pgW, y: pgY, w: pgW, h: pgH };
  const rowTop = listRect.y + 8;
  const rowAvail = Math.max(72, (showPager ? pgY - 6 : listRect.y + listRect.h - 8) - rowTop);
  const rowGap = 4;
  const rowH = Math.floor((rowAvail - rowGap * (perPage - 1)) / perPage);
  const rows: Rect[] = Array.from({ length: perPage }, (_, i) => ({
    x: listRect.x + 8,
    y: rowTop + i * (rowH + rowGap),
    w: listRect.w - 16,
    h: rowH,
  }));

  const dPad = UI.compact ? 8 : 12 * s;
  const headH = UI.compact ? 66 : 84 * s;
  const bodyTop = detailRect.y + dPad + headH + 6;
  const btnH = UI.compact ? Math.max(36, MIN_TOUCH - 4) : Math.round(42 * s);
  const craftBtn: Rect = { x: detailRect.x + dPad, y: detailRect.y + detailRect.h - dPad - btnH, w: detailRect.w - dPad * 2, h: btnH };
  const bodyH = Math.max(90, craftBtn.y - 8 - bodyTop);
  const boxGap = UI.compact ? 6 : 10 * s;
  // 휴대폰: 특성 상자에 세 줄(특성 · 효과 · 해금 조건)이 다 들어가게
  const traitH = Math.floor((bodyH - boxGap) * (UI.compact ? 0.56 : 0.48));
  const costH = bodyH - boxGap - traitH;
  const traitBox: Rect = { x: detailRect.x + dPad, y: bodyTop, w: detailRect.w - dPad * 2, h: traitH };
  const costBox: Rect = { x: detailRect.x + dPad, y: traitBox.y + traitH + boxGap, w: detailRect.w - dPad * 2, h: costH };
  return { listRect, rows, prevBtn, nextBtn, detailRect, traitBox, costBox, craftBtn };
}

function selectedCraftRecipe(baseId: string): ForgeCraftRecipe {
  return FORGE_CRAFT_RECIPES.find((r) => r.baseId === baseId) ?? FORGE_CRAFT_RECIPES[0];
}

function drawForgeCraftPanel(ctx: CanvasRenderingContext2D, area: Rect, info: HideoutInfo, ui: ForgeUiState, s: number): void {
  const C = forgeCraftLayout(area, s);
  const anvilLv = info.hideout.anvil ?? 0;
  const signedIn = info.signedIn !== false;
  const per = C.rows.length;
  const maxPage = Math.max(0, Math.ceil(FORGE_CRAFT_RECIPES.length / per) - 1);
  const page = Math.max(0, Math.min(maxPage, ui.craftPage));
  const sel = selectedCraftRecipe(ui.craftBaseId);

  // 왼쪽: 보스·몬스터 테마 전용 제작 목록
  panel(ctx, C.listRect, { tone: 'raised', accent: 'rgba(224,183,90,0.55)', s });
  for (let i = 0; i < per; i++) {
    const idx = page * per + i;
    const rec = FORGE_CRAFT_RECIPES[idx];
    if (rec === undefined) break;
    const r = C.rows[i];
    const base = ITEM_BASES[rec.baseId];
    const rCol = RARITY_COLOR[rec.rarity];
    const unlocked = anvilLv >= rec.anvilReq;
    const craftable = canCraftForgeRecipe(rec, info.gold, info.mats, anvilLv);
    rowPlate(ctx, r, { selected: rec.baseId === sel.baseId, accent: rec.color, dim: !unlocked });
    const isz = Math.max(20, Math.min(r.h - 8, 46 * s));
    const ic: Rect = { x: r.x + 6, y: r.y + (r.h - isz) / 2, w: isz, h: isz };
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, ic.x, ic.y, ic.w, ic.h, 3);
    ctx.fill();
    drawItemIcon(ctx, ic, rec.baseId, false, 1.5);
    const tx = ic.x + ic.w + 8;
    const tagW = 74 * s;
    const maxW = Math.max(36, r.x + r.w - tagW - tx);
    const titleStr = `${base.name} (${rec.classLabel})`;
    txt(ctx, fit(ctx, titleStr, maxW, 11.2 * s, true, false, 13.5), tx, r.y + r.h * 0.34, 11.2 * s, rCol, { bold: true, baseline: 'middle', maxPx: 13.5 });
    const subStr = `${rec.bossName} · ${rec.traitName}`;
    txt(ctx, fit(ctx, subStr, maxW, 9.5 * s, false, false, 11.5), tx, r.y + r.h * 0.72, 9.5 * s, rec.color, { baseline: 'middle', maxPx: 11.5 });
    const statusTxt = !unlocked ? `[잠금] 모루 Lv${rec.anvilReq}` : craftable ? '제작 가능' : `${rec.gold}G`;
    const statusCol = !unlocked ? '#ffb88a' : craftable ? '#72f0a8' : T.textDim;
    txt(ctx, statusTxt, r.x + r.w - 7, r.y + r.h / 2 + 0.5, 10 * s, statusCol, { align: 'right', bold: true, baseline: 'middle', maxPx: 12.5 });
  }
  if (maxPage > 0) {
    button(ctx, C.prevBtn, '◀ 이전', { s, kind: 'ghost', size: 10.5, disabled: page <= 0 });
    button(ctx, C.nextBtn, '다음 ▶', { s, kind: 'ghost', size: 10.5, disabled: page >= maxPage });
    txt(ctx, `${page + 1} / ${maxPage + 1}`, C.listRect.x + C.listRect.w / 2, C.prevBtn.y + C.prevBtn.h / 2, 11 * s, T.textDim, { align: 'center', bold: true, baseline: 'middle', maxPx: 13 });
  }

  // 오른쪽: 선택 레시피 상세 & 제작 버튼
  panel(ctx, C.detailRect, { tone: 'raised', accent: sel.color, s });
  const base = ITEM_BASES[sel.baseId];
  const rCol = RARITY_COLOR[sel.rarity];
  const dPad = UI.compact ? 8 : 12 * s;
  const isz = UI.compact ? 56 : Math.round(72 * s);
  const ic: Rect = { x: C.detailRect.x + dPad, y: C.detailRect.y + dPad, w: isz, h: isz };
  facilityMood(ctx, moodStrip(C.detailRect, isz + dPad * 1.5), 'anvil', 'right', anvilLv > 0 ? 0.55 : 0.26);
  ctx.save();
  ctx.fillStyle = 'rgba(16,12,9,0.94)';
  roundRect(ctx, ic.x, ic.y, ic.w, ic.h, 6);
  ctx.fill();
  drawItemIcon(ctx, ic, sel.baseId, false, 4);
  ctx.strokeStyle = rCol;
  ctx.lineWidth = 1.8;
  roundRect(ctx, ic.x + 0.5, ic.y + 0.5, ic.w - 1, ic.h - 1, 6);
  ctx.stroke();
  ctx.restore();

  const tx = ic.x + ic.w + 10 * s;
  const tw = Math.max(80, C.detailRect.x + C.detailRect.w - dPad - tx);
  txt(ctx, fit(ctx, `[${RARITY_LABEL[sel.rarity]}] ${base.name}`, tw, (UI.compact ? 13.5 : 16) * s, true, true, 19), tx, ic.y + 1, (UI.compact ? 13.5 : 16) * s, rCol, { bold: true, title: true, maxPx: 19 });
  const subY = ic.y + fontPx((UI.compact ? 13.5 : 16) * s, 19) + 4 * s;
  const previewItem: Item = { id: 0, baseId: sel.baseId, rarity: sel.rarity, options: [], unique: null };
  const innate = itemInnateStat(previewItem);
  const statParts: string[] = [`${sel.bossName} 테마 · ${sel.classLabel}`];
  if (base.damage > 0) {
    const wdef = isWeaponId(sel.baseId) ? WEAPONS[sel.baseId] : undefined;
    statParts.push(`${wdef?.dmgType === 'magic' ? '마법' : '물리'} 피해 ${base.damage}`);
  }
  if (base.armor > 0) statParts.push(`방어도 ${base.armor}`);
  if (innate !== null) statParts.push(`${STAT_NAMES[innate.key]} +${innate.value}`);
  const optCount = sel.rarity === 'legendary' ? 4 : 3;
  const headLines = [
    statParts.join(' · '),
    `랜덤 옵션 ${optCount}개 부여 · 정련(+1~+3) 및 특성 각인 가능${sel.rarity === 'rare' ? ' · 일반 던전 착용 가능' : ' · 나이트메어 추천'}`,
  ];
  drawLineBlock(ctx, headLines, { x: tx, y: subY, w: tw, h: Math.max(24, ic.y + ic.h - subY) }, (UI.compact ? 10 : 11) * s, {
    first: T.text,
    rest: T.textDim,
    boldFirst: true,
  });

  // ① 보스 테마 전용 특성 카드
  panel(ctx, C.traitBox, { tone: 'inset', accent: sel.color, corners: false, s });
  const tPad = 9 * s;
  const tGap = UI.compact ? 2 : 4 * s;
  let ty = C.traitBox.y + (UI.compact ? 5 : 7 * s);
  txt(ctx, fit(ctx, `◆ 보스 제작 전용 특성 — ${sel.traitName}`, C.traitBox.w - tPad * 2, (UI.compact ? 11.5 : 13) * s, true, false, 15), C.traitBox.x + tPad, ty, (UI.compact ? 11.5 : 13) * s, sel.color, { bold: true, maxPx: 15 });
  ty += fontPx((UI.compact ? 11.5 : 13) * s, 15) + tGap;
  txt(ctx, fit(ctx, sel.traitDesc, C.traitBox.w - tPad * 2, (UI.compact ? 10.5 : 12) * s, true, false, 14), C.traitBox.x + tPad, ty, (UI.compact ? 10.5 : 12) * s, T.text, { bold: true, maxPx: 14 });
  ty += fontPx((UI.compact ? 10.5 : 12) * s, 14) + tGap;
  const reqMet = anvilLv >= sel.anvilReq;
  txt(
    ctx,
    fit(ctx, `해금 조건: 은신처 「대장간 모루」 Lv ${sel.anvilReq} 이상 (현재 Lv ${anvilLv})`, C.traitBox.w - tPad * 2, (UI.compact ? 10 : 11) * s, true, false, 13),
    C.traitBox.x + tPad,
    ty,
    (UI.compact ? 10 : 11) * s,
    reqMet ? '#72f0a8' : '#ffb88a',
    { bold: true, maxPx: 13 },
  );

  // ② 제작 비용 & 재료 카드
  panel(ctx, C.costBox, { tone: 'inset', accent: 'rgba(201,160,82,0.5)', corners: false, s });
  let cy = C.costBox.y + 7 * s;
  txt(ctx, '제작 비용 및 필요 재료 (창고 + 가방 합산)', C.costBox.x + tPad, cy, (UI.compact ? 11 : 12.5) * s, T.goldHi, { bold: true, maxPx: 14.5 });
  cy += fontPx((UI.compact ? 11 : 12.5) * s, 14.5) + 5 * s;
  const costParts: { t: string; ok: boolean }[] = [{ t: `${sel.gold.toLocaleString('ko-KR')}G`, ok: info.gold >= sel.gold }];
  for (const [m, need] of Object.entries(sel.mats)) {
    const have = info.mats[m] ?? 0;
    costParts.push({ t: `${ITEM_BASES[m]?.name ?? m} ${have}/${need}`, ok: have >= (need ?? 0) });
  }
  let cx = C.costBox.x + tPad;
  const cFs = (UI.compact ? 10.5 : 12) * s;
  const cLh = fontPx(cFs, 14) + 5 * s;
  ctx.font = font(cFs, true, false, 14);
  for (const p of costParts) {
    const str = `${p.t}   `;
    const pw = ctx.measureText(str).width;
    if (cx > C.costBox.x + tPad && cx + pw > C.costBox.x + C.costBox.w - tPad) {
      cx = C.costBox.x + tPad;
      cy += cLh;
    }
    if (cy + fontPx(cFs, 14) > C.costBox.y + C.costBox.h - 4) break;
    txt(ctx, str, cx, cy, cFs, p.ok ? T.goldHi : '#ff9a9a', { bold: true, maxPx: 14 });
    ctx.font = font(cFs, true, false, 14);
    cx += pw;
  }

  const guestLocked = !signedIn && sel.anvilReq > GUEST_FACILITY_MAX;
  const craftable = canCraftForgeRecipe(sel, info.gold, info.mats, anvilLv);
  const btnLab = guestLocked
    ? `[잠금] Google 로그인 해금 (모루 Lv ${sel.anvilReq})`
    : !reqMet
      ? `[잠금] 대장간 모루 Lv ${sel.anvilReq} 필요 (현재 Lv ${anvilLv})`
      : craftable
        ? `${base.name} 제작 (${sel.gold.toLocaleString('ko-KR')}G)`
        : `재료·골드 부족 (${sel.gold.toLocaleString('ko-KR')}G)`;
  button(ctx, C.craftBtn, btnLab, { s, kind: guestLocked ? 'ghost' : craftable ? 'primary' : 'normal', disabled: !guestLocked && !craftable, size: 12.5 });
}

function drawForgePanel(ctx: CanvasRenderingContext2D, area: Rect, info: HideoutInfo, s: number): void {
  const ui: ForgeUiState = info.forgeUi ?? { mode: 'enhance', selId: null, page: 0, infusionSel: 'goblinGear', craftBaseId: FORGE_CRAFT_RECIPES[0].baseId, craftPage: 0 };
  const sub = forgeSubLayout(area, s);
  const anvilLv = info.hideout.anvil ?? 0;
  const craftReady = FORGE_CRAFT_RECIPES.filter((r) => canCraftForgeRecipe(r, info.gold, info.mats, anvilLv)).length;
  tabs(
    ctx,
    sub.subTabs,
    UI.compact ? ['정련·각인', `보스 제작(${FORGE_CRAFT_RECIPES.length})`] : ['장비 정련 · 각인', `보스 테마 제작 (${FORGE_CRAFT_RECIPES.length})`],
    ui.mode === 'craft' ? 1 : 0,
    'hideout.forge.sub',
    { s, size: UI.compact ? 11 : 12, badges: [0, craftReady] },
  );
  if (ui.mode === 'craft') {
    drawForgeCraftPanel(ctx, sub.body, info, ui, s);
    return;
  }
  const F = forgeLayout(sub.body, s);
  const list = forgeCandidates(info.equipment, info.stash);
  const per = F.rows.length;
  const maxPage = Math.max(0, Math.ceil(list.length / per) - 1);
  const page = Math.max(0, Math.min(maxPage, ui.page));
  const selIdx = resolveSelectedForgeIndex(list, ui.selId);

  // 왼쪽: 정련·각인 대상 장비 목록
  panel(ctx, F.listRect, { tone: 'raised', accent: 'rgba(224,183,90,0.55)', s });
  if (list.length === 0) {
    txt(ctx, '강화할 무기·방어구·장신구가 없습니다', F.listRect.x + F.listRect.w / 2, F.listRect.y + F.listRect.h * 0.44, 12.5 * s, T.textDim, { align: 'center', bold: true });
    txt(ctx, '(장착 장비 또는 창고 장비 필요)', F.listRect.x + F.listRect.w / 2, F.listRect.y + F.listRect.h * 0.56, 11 * s, T.textFaint, { align: 'center' });
  } else {
    for (let i = 0; i < per; i++) {
      const idx = page * per + i;
      const ent = list[idx];
      if (ent === undefined) break;
      const r = F.rows[i];
      const col = RARITY_COLOR[ent.item.rarity];
      rowPlate(ctx, r, { selected: idx === selIdx, accent: col });
      const isz = Math.max(20, Math.min(r.h - 8, 46 * s));
      const ic: Rect = { x: r.x + 6, y: r.y + (r.h - isz) / 2, w: isz, h: isz };
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      roundRect(ctx, ic.x, ic.y, ic.w, ic.h, 3);
      ctx.fill();
      drawItemIcon(ctx, ic, ent.item.baseId, false, 1.5, ent.item.artifactId);
      const enh = enhanceLevelOf(ent.item);
      const inf = infusionOf(ent.item);
      const rightTag = inf !== null ? `◈+${enh} ${inf.short}` : enh > 0 ? `+${enh}/${ENHANCE_MAX}` : `0/${ENHANCE_MAX}`;
      const srcTag = ent.source === 'equip' ? '[착용] ' : '';
      const tx = ic.x + ic.w + 8;
      const maxW = Math.max(36, r.x + r.w - 72 * s - tx);
      txt(ctx, fit(ctx, `${srcTag}${itemTitle(ent.item)}`, maxW, 11.5 * s, true, false, 14), tx, r.y + r.h / 2 + 0.5, 11.5 * s, col, { bold: true, baseline: 'middle', maxPx: 14 });
      txt(ctx, rightTag, r.x + r.w - 8, r.y + r.h / 2 + 0.5, 10.5 * s, inf !== null ? inf.color : enh >= ENHANCE_MAX ? '#72f0a8' : T.goldHi, { align: 'right', bold: true, baseline: 'middle', maxPx: 13 });
    }
  }
  const shownRows = Math.min(per, list.length - page * per);
  if (shownRows > 0 && shownRows < per) {
    const y0 = F.rows[shownRows - 1].y + F.rows[shownRows - 1].h + 10 * s;
    facilityMood(ctx, { x: F.listRect.x + 3, y: y0, w: F.listRect.w - 6, h: F.listRect.y + F.listRect.h - 3 - y0 }, 'anvil', 'bottom', anvilLv > 0 ? 0.62 : 0.28);
  }
  button(ctx, F.prevBtn, '◀ 이전', { s, kind: 'ghost', size: 10.5, disabled: page <= 0 });
  button(ctx, F.nextBtn, '다음 ▶', { s, kind: 'ghost', size: 10.5, disabled: page >= maxPage });
  txt(ctx, `${page + 1} / ${maxPage + 1}`, F.listRect.x + F.listRect.w / 2, F.prevBtn.y + F.prevBtn.h / 2, 11 * s, T.textDim, { align: 'center', bold: true, baseline: 'middle', maxPx: 13 });

  // 오른쪽: 선택 장비 정련(+1~+3) + 몬스터 재료 특성 각인(8종)
  panel(ctx, F.detailRect, { tone: 'raised', accent: 'rgba(224,183,90,0.65)', s });
  const sel = selIdx >= 0 ? list[selIdx] : undefined;
  if (sel === undefined) {
    txt(ctx, '왼쪽에서 정련·각인할 장비를 고르세요', F.detailRect.x + F.detailRect.w / 2, F.detailRect.y + F.detailRect.h * 0.45, 13 * s, T.textDim, { align: 'center', bold: true });
    return;
  }

  const it = sel.item;
  const base = itemBase(it);
  const fcat = forgeCategoryOfSlot(base.slot) ?? 'weapon';
  const curEnh = enhanceLevelOf(it);
  const curInf = infusionOf(it);
  const col = RARITY_COLOR[it.rarity];
  const dPad = UI.compact ? 8 : 12 * s;
  const isz = UI.compact ? 56 : Math.round(72 * s);
  const ic: Rect = { x: F.detailRect.x + dPad, y: F.detailRect.y + dPad, w: isz, h: isz };
  facilityMood(ctx, moodStrip(F.detailRect, isz + dPad * 1.5), 'anvil', 'right', anvilLv > 0 ? 0.55 : 0.26);
  ctx.save();
  ctx.fillStyle = 'rgba(16,12,9,0.94)';
  roundRect(ctx, ic.x, ic.y, ic.w, ic.h, 6);
  ctx.fill();
  drawItemIcon(ctx, ic, it.baseId, false, 4, it.artifactId);
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.8;
  roundRect(ctx, ic.x + 0.5, ic.y + 0.5, ic.w - 1, ic.h - 1, 6);
  ctx.stroke();
  ctx.restore();

  const tx = ic.x + ic.w + 10 * s;
  const tw = Math.max(80, F.detailRect.x + F.detailRect.w - dPad - tx);
  txt(ctx, fit(ctx, itemTitle(it), tw, (UI.compact ? 13.5 : 16) * s, true, true, 19), tx, ic.y + 1, (UI.compact ? 13.5 : 16) * s, col, { bold: true, title: true, maxPx: 19 });
  const subY = ic.y + fontPx((UI.compact ? 13.5 : 16) * s, 19) + 4 * s;
  const infoArr = itemLines(it).slice(0, 2);
  drawLineBlock(ctx, infoArr, { x: tx, y: subY, w: tw, h: Math.max(24, ic.y + ic.h - subY) }, (UI.compact ? 10 : 11) * s, {
    first: T.textSub,
    rest: curInf !== null ? curInf.color : T.text,
    star: T.goldHi,
    boldFirst: true,
    boldRest: true,
  });

  // ① 상단 카드: 장비 정련 (+1 ~ +3)
  panel(ctx, F.refineBox, { tone: 'inset', accent: curEnh >= ENHANCE_MAX ? '#72f0a8' : T.gold, corners: false, s });
  const rPad = 9 * s;
  const rMaxW = Math.max(60, F.refineBtn.x - F.refineBox.x - rPad * 2);
  let ry = F.refineBox.y + 7 * s;
  const step = enhanceStepCost(base.slot, base.material, curEnh);
  const signedIn = info.signedIn !== false;
  const guestEnhLock = !signedIn && step !== null && step.nextLevel > GUEST_ENHANCE_MAX;

  txt(
    ctx,
    fit(ctx, `① 장비 정련 (+${curEnh} / +${ENHANCE_MAX}) · 대장간 모루 Lv ${anvilLv}`, rMaxW, (UI.compact ? 11.5 : 13) * s, true, false, 15),
    F.refineBox.x + rPad,
    ry,
    (UI.compact ? 11.5 : 13) * s,
    T.goldHi,
    { bold: true, maxPx: 15 },
  );
  ry += fontPx((UI.compact ? 11.5 : 13) * s, 15) + 4 * s;

  if (step === null) {
    txt(ctx, fit(ctx, `최고 정련 달성! 현재 효과: ${enhanceEffectText(fcat, curEnh)}`, rMaxW, 11.5 * s, true, false, 14), F.refineBox.x + rPad, ry, 11.5 * s, '#72f0a8', { bold: true, maxPx: 14 });
    button(ctx, F.refineBtn, '정련 완료 (+3)', { s, kind: 'ok', disabled: true, size: 11.5 });
  } else {
    const effLine = `${enhanceEffectText(fcat, curEnh)} → ${enhanceEffectText(fcat, step.nextLevel)}`;
    txt(ctx, fit(ctx, effLine, rMaxW, (UI.compact ? 10.5 : 11.5) * s, true, false, 13.5), F.refineBox.x + rPad, ry, (UI.compact ? 10.5 : 11.5) * s, T.text, { bold: true, maxPx: 13.5 });
    ry += fontPx((UI.compact ? 10.5 : 11.5) * s, 13.5) + 4 * s;

    const costParts: { t: string; ok: boolean }[] = [{ t: `${step.gold}G`, ok: info.gold >= step.gold }];
    let matsOk = true;
    for (const [m, need] of Object.entries(step.mats)) {
      const have = info.mats[m] ?? 0;
      const ok = have >= (need ?? 0);
      if (!ok) matsOk = false;
      costParts.push({ t: `${shortName(m)} ${have}/${need}`, ok });
    }
    let cx = F.refineBox.x + rPad;
    const cFs = (UI.compact ? 10.5 : 11.5) * s;
    ctx.font = font(cFs, true, false, 13);
    for (const p of costParts) {
      const str = `${p.t}  `;
      const pw = ctx.measureText(str).width;
      if (cx + pw > F.refineBtn.x - 6) break;
      txt(ctx, str, cx, ry, cFs, p.ok ? T.goldHi : '#ff9a9a', { bold: true, maxPx: 13 });
      ctx.font = font(cFs, true, false, 13);
      cx += pw;
    }

    const canDo = !guestEnhLock && info.gold >= step.gold && matsOk;
    const btnLab = guestEnhLock ? '[잠금] +3 로그인 전용' : `+${step.nextLevel} 정련 (${step.gold}G)`;
    button(ctx, F.refineBtn, btnLab, { s, kind: guestEnhLock ? 'ghost' : canDo ? 'primary' : 'normal', disabled: !guestEnhLock && !canDo, size: 11.5 });
  }

  // ② 하단 카드: +3 몬스터 재료 특성 각인 (8종)
  const infLocked = !signedIn || curEnh < ENHANCE_MAX || anvilLv < 1;
  panel(ctx, F.infuseBox, { tone: 'inset', accent: curInf !== null ? curInf.color : !infLocked ? '#b89cff' : 'rgba(168,131,76,0.35)', corners: false, s });
  txt(
    ctx,
    fit(
      ctx,
      !signedIn
        ? '[잠금] ② 몬스터 재료 특성 각인 (Google 로그인 전용)'
        : curEnh < ENHANCE_MAX
          ? `② 몬스터 재료 특성 각인 (+3 정련 달성 시 해금 · 현재 +${curEnh})`
          : anvilLv < 1
            ? '② 몬스터 재료 특성 각인 (은신처 「대장간 모루」 Lv 1 필요)'
            : `② 몬스터 재료 특성 각인 (100% 성공 · 교체 가능${curInf !== null ? ` · 현재: ${curInf.name}` : ''})`,
      F.infuseBox.w - 16,
      (UI.compact ? 11 : 12.5) * s,
      true,
      false,
      14.5,
    ),
    F.infuseBox.x + 8,
    F.infuseBox.y + 6 * s,
    (UI.compact ? 11 : 12.5) * s,
    !infLocked ? '#e2c8ff' : T.textDim,
    { bold: true, maxPx: 14.5 },
  );

  INFUSION_IDS.forEach((infId, idx) => {
    const def = INFUSIONS[infId];
    const have = info.mats[infId] ?? 0;
    const active = ui.infusionSel === infId;
    chip(ctx, F.infuseChips[idx], `${def.short} ${have}`, active, {
      s,
      color: def.color,
      textColor: have >= def.matCount ? def.color : T.textDim,
      bold: active || have >= def.matCount,
    });
  });

  const selInf = INFUSIONS[ui.infusionSel];
  const haveMat = info.mats[selInf.id] ?? 0;
  const alreadySame = curInf?.id === selInf.id;
  const iMaxW = Math.max(60, F.infuseBtn.x - F.infuseBox.x - 16);
  const iy0 = F.infuseChips[0].y + F.infuseChips[0].h + 5 * s;
  txt(
    ctx,
    fit(ctx, `${selInf.name}: ${selInf.desc}`, iMaxW, (UI.compact ? 10.5 : 11.5) * s, true, false, 13.5),
    F.infuseBox.x + 8,
    iy0,
    (UI.compact ? 10.5 : 11.5) * s,
    selInf.color,
    { bold: true, maxPx: 13.5 },
  );
  const iy1 = iy0 + fontPx((UI.compact ? 10.5 : 11.5) * s, 13.5) + 3 * s;
  const costTxt = `비용: ${selInf.materialName} ${haveMat}/${selInf.matCount} · ${selInf.gold}G`;
  txt(
    ctx,
    fit(ctx, costTxt, iMaxW, (UI.compact ? 10 : 11) * s, true, false, 13),
    F.infuseBox.x + 8,
    iy1,
    (UI.compact ? 10 : 11) * s,
    haveMat >= selInf.matCount && info.gold >= selInf.gold ? T.goldHi : '#ff9a9a',
    { bold: true, maxPx: 13 },
  );

  const canInfuse = !infLocked && !alreadySame && haveMat >= selInf.matCount && info.gold >= selInf.gold;
  const iBtnLab = !signedIn
    ? '로그인 해금'
    : curEnh < ENHANCE_MAX
      ? '+3 정련 필요'
      : anvilLv < 1
        ? '모루 Lv 1 필요'
        : alreadySame
          ? '적용 중'
          : `${curInf !== null ? '교체' : '각인'} (${selInf.gold}G)`;
  button(ctx, F.infuseBtn, iBtnLab, { s, kind: !signedIn ? 'ghost' : canInfuse ? 'primary' : 'normal', disabled: signedIn && !canInfuse, size: 11 });
}

interface AlchemyLayout {
  listRect: Rect;
  rows: Rect[];
  detailRect: Rect;
  ruleBox: Rect;
  costBox: Rect;
  craftBtn: Rect;
}

function alchemyLayout(area: Rect, s: number): AlchemyLayout {
  const pad = UI.compact ? 6 : 10 * s;
  const listW = Math.round(area.w * (UI.compact ? 0.42 : 0.41));
  const listRect: Rect = { x: area.x, y: area.y, w: listW, h: area.h };
  const detailRect: Rect = { x: area.x + listW + pad, y: area.y, w: area.w - listW - pad, h: area.h };
  const rowGap = UI.compact ? 6 : 10 * s;
  const headH = UI.compact ? 28 : 34 * s;
  const availH = Math.max(96, listRect.h - headH - 12);
  const rowH = Math.floor((availH - rowGap * (VOID_POUCH_RECIPES.length - 1)) / VOID_POUCH_RECIPES.length);
  const rows: Rect[] = VOID_POUCH_RECIPES.map((_, i) => ({
    x: listRect.x + 8,
    y: listRect.y + headH + i * (rowH + rowGap),
    w: listRect.w - 16,
    h: rowH,
  }));
  const dPad = UI.compact ? 8 : 12 * s;
  const iconHeadH = UI.compact ? 68 : 88 * s;
  const bodyTop = detailRect.y + dPad + iconHeadH + 6;
  const btnH = UI.compact ? Math.max(36, MIN_TOUCH - 4) : Math.round(42 * s);
  const craftBtn: Rect = { x: detailRect.x + dPad, y: detailRect.y + detailRect.h - dPad - btnH, w: detailRect.w - dPad * 2, h: btnH };
  const bodyH = Math.max(90, craftBtn.y - 8 - bodyTop);
  const boxGap = UI.compact ? 6 : 10 * s;
  const ruleH = Math.floor((bodyH - boxGap) * 0.52);
  const costH = bodyH - boxGap - ruleH;
  const ruleBox: Rect = { x: detailRect.x + dPad, y: bodyTop, w: detailRect.w - dPad * 2, h: ruleH };
  const costBox: Rect = { x: detailRect.x + dPad, y: ruleBox.y + ruleH + boxGap, w: detailRect.w - dPad * 2, h: costH };
  return { listRect, rows, detailRect, ruleBox, costBox, craftBtn };
}

function selectedVoidPouch(selId?: VoidPouchId): VoidPouchRecipe {
  return (selId !== undefined ? voidPouchOf(selId) : null) ?? VOID_POUCH_RECIPES[0];
}

function drawAlchemyPanel(ctx: CanvasRenderingContext2D, area: Rect, info: HideoutInfo, s: number): void {
  const A = alchemyLayout(area, s);
  const alchLv = info.hideout.alchemy ?? 0;
  const signedIn = info.signedIn !== false;
  const sel = selectedVoidPouch(info.alchemySel);

  // 왼쪽: 공허 주머니 3종 목록
  panel(ctx, A.listRect, { tone: 'raised', accent: 'rgba(184,132,255,0.6)', s });
  txt(
    ctx,
    fit(ctx, `공허 주머니 제작 · 연금술 작업대 Lv ${alchLv}`, A.listRect.w - 16, (UI.compact ? 11.5 : 13.5) * s, true, true, 16),
    A.listRect.x + 10,
    A.listRect.y + (UI.compact ? 7 : 9 * s),
    (UI.compact ? 11.5 : 13.5) * s,
    '#d8b4ff',
    { bold: true, title: true, maxPx: 16 },
  );
  VOID_POUCH_RECIPES.forEach((rec, i) => {
    const r = A.rows[i];
    const unlocked = alchLv >= rec.alchemyReq;
    const craftable = canCraftVoidPouch(rec, info.gold, info.mats, alchLv);
    rowPlate(ctx, r, { selected: rec.id === sel.id, accent: rec.color, dim: !unlocked });
    const isz = Math.max(28, Math.min(r.h - 10, (UI.compact ? 42 : 52) * s));
    const ic: Rect = { x: r.x + 8, y: r.y + (r.h - isz) / 2, w: isz, h: isz };
    ctx.save();
    ctx.fillStyle = 'rgba(20,12,30,0.85)';
    roundRect(ctx, ic.x, ic.y, ic.w, ic.h, 5);
    ctx.fill();
    drawItemIcon(ctx, ic, rec.id, false, 3);
    ctx.strokeStyle = rec.color;
    ctx.lineWidth = 1.2;
    roundRect(ctx, ic.x + 0.5, ic.y + 0.5, ic.w - 1, ic.h - 1, 5);
    ctx.stroke();
    ctx.restore();
    const tx = ic.x + ic.w + 10;
    const tagW = 84 * s;
    const maxW = Math.max(40, r.x + r.w - tagW - tx);
    txt(
      ctx,
      fit(ctx, `${rec.name} (${rec.w}×${rec.h})`, maxW, (UI.compact ? 12 : 13.5) * s, true, false, 16),
      tx,
      r.y + r.h * 0.34,
      (UI.compact ? 12 : 13.5) * s,
      rec.color,
      { bold: true, baseline: 'middle', maxPx: 16 },
    );
    txt(
      ctx,
      fit(ctx, rec.capLabel, maxW, (UI.compact ? 9.5 : 11) * s, false, false, 13),
      tx,
      r.y + r.h * 0.7,
      (UI.compact ? 9.5 : 11) * s,
      T.textSub,
      { baseline: 'middle', maxPx: 13 },
    );
    const statusTxt = !unlocked ? `[잠금] 연금 Lv${rec.alchemyReq}` : craftable ? '제작 가능' : `${rec.gold}G`;
    const statusCol = !unlocked ? '#ffb88a' : craftable ? '#72f0a8' : T.textDim;
    txt(ctx, statusTxt, r.x + r.w - 8, r.y + r.h / 2 + 0.5, (UI.compact ? 10 : 11) * s, statusCol, {
      align: 'right',
      bold: true,
      baseline: 'middle',
      maxPx: 13,
    });
  });

  // 오른쪽: 선택 공허 주머니 상세 & 제작 버튼
  panel(ctx, A.detailRect, { tone: 'raised', accent: sel.color, s });
  const dPad = UI.compact ? 8 : 12 * s;
  const isz = UI.compact ? 58 : Math.round(76 * s);
  const ic: Rect = { x: A.detailRect.x + dPad, y: A.detailRect.y + dPad, w: isz, h: isz };
  facilityMood(ctx, moodStrip(A.detailRect, isz + dPad * 1.5), 'alchemy', 'right', alchLv > 0 ? 0.55 : 0.26);
  ctx.save();
  ctx.fillStyle = 'rgba(20,12,30,0.92)';
  roundRect(ctx, ic.x, ic.y, ic.w, ic.h, 6);
  ctx.fill();
  drawItemIcon(ctx, ic, sel.id, false, 4);
  ctx.strokeStyle = sel.color;
  ctx.lineWidth = 1.8;
  roundRect(ctx, ic.x + 0.5, ic.y + 0.5, ic.w - 1, ic.h - 1, 6);
  ctx.stroke();
  ctx.restore();

  const tx = ic.x + ic.w + 10 * s;
  const tw = Math.max(80, A.detailRect.x + A.detailRect.w - dPad - tx);
  txt(
    ctx,
    fit(ctx, `[${RARITY_LABEL[sel.rarity]}] ${sel.name}`, tw, (UI.compact ? 13.5 : 16.5) * s, true, true, 19),
    tx,
    ic.y + 1,
    (UI.compact ? 13.5 : 16.5) * s,
    sel.color,
    { bold: true, title: true, maxPx: 19 },
  );
  const subY = ic.y + fontPx((UI.compact ? 13.5 : 16.5) * s, 19) + 4 * s;
  drawLineBlock(
    ctx,
    [`가방 크기 ${sel.w}×${sel.h}칸 · ${sel.capLabel}`, sel.desc],
    { x: tx, y: subY, w: tw, h: Math.max(24, ic.y + ic.h - subY) },
    (UI.compact ? 10 : 11.2) * s,
    { first: T.text, rest: T.textSub, boldFirst: true },
  );

  // ① 공허 보존 규칙 카드
  panel(ctx, A.ruleBox, { tone: 'inset', accent: sel.color, corners: false, s });
  const tPad = 9 * s;
  const reqMet = alchLv >= sel.alchemyReq;
  drawLineBlock(
    ctx,
    [
      '◆ 공허 주머니 작동 규칙',
      '· 던전 탐험 중 가방·상자 아이템을 주머니 위로 끌어다 놓거나 상세창 [공허 봉인]으로 1개 봉인',
      '· 사망 시: 주머니는 소멸하지만 봉인된 아이템은 창고로 자동 보존된다 (빈 주머니는 소실)',
      '· 탈출 시: 봉인 아이템은 창고로 자동 보관되고 공허 주머니는 빈 상태로 유지되어 재사용 가능',
      `해금 조건: 은신처 「연금술 작업대」 Lv ${sel.alchemyReq} 이상 (현재 Lv ${alchLv})`,
    ],
    { x: A.ruleBox.x + tPad, y: A.ruleBox.y + 6 * s, w: A.ruleBox.w - tPad * 2, h: A.ruleBox.h - 10 * s },
    (UI.compact ? 10 : 11.2) * s,
    {
      first: sel.color,
      rest: T.text,
      star: sel.color,
      tail: 1,
      tailColor: reqMet ? '#72f0a8' : '#ffb88a',
      boldFirst: true,
    },
  );

  // ② 제작 비용 & 보유 재료 카드
  panel(ctx, A.costBox, { tone: 'inset', accent: 'rgba(201,160,82,0.5)', corners: false, s });
  let cy = A.costBox.y + 7 * s;
  txt(ctx, '제작 비용 및 필요 재료 (창고 + 가방 합산)', A.costBox.x + tPad, cy, (UI.compact ? 11 : 12.5) * s, T.goldHi, { bold: true, maxPx: 14.5 });
  cy += fontPx((UI.compact ? 11 : 12.5) * s, 14.5) + 5 * s;
  const costParts: { t: string; ok: boolean }[] = [{ t: `${sel.gold.toLocaleString('ko-KR')}G`, ok: info.gold >= sel.gold }];
  for (const [m, need] of Object.entries(sel.mats)) {
    const have = info.mats[m] ?? 0;
    costParts.push({ t: `${ITEM_BASES[m]?.name ?? m} ${have}/${need}`, ok: have >= (need ?? 0) });
  }
  let cx = A.costBox.x + tPad;
  const cFs = (UI.compact ? 10.5 : 12) * s;
  const cLh = fontPx(cFs, 14) + 5 * s;
  ctx.font = font(cFs, true, false, 14);
  for (const p of costParts) {
    const str = `${p.t}  `;
    const pw = ctx.measureText(str).width;
    if (cx > A.costBox.x + tPad && cx + pw > A.costBox.x + A.costBox.w - tPad) {
      cx = A.costBox.x + tPad;
      cy += cLh;
    }
    if (cy + fontPx(cFs, 14) > A.costBox.y + A.costBox.h - 4) break;
    txt(ctx, str, cx, cy, cFs, p.ok ? T.goldHi : '#ff9a9a', { bold: true, maxPx: 14 });
    ctx.font = font(cFs, true, false, 14);
    cx += pw;
  }

  const guestLocked = !signedIn && sel.alchemyReq > GUEST_FACILITY_MAX;
  const craftable = canCraftVoidPouch(sel, info.gold, info.mats, alchLv);
  const btnLab = guestLocked
    ? `[잠금] Google 로그인 해금 (연금술 Lv ${sel.alchemyReq})`
    : !reqMet
      ? `[잠금] 연금술 작업대 Lv ${sel.alchemyReq} 필요 (현재 Lv ${alchLv})`
      : craftable
        ? `${sel.name} 제작 (${sel.gold.toLocaleString('ko-KR')}G)`
        : `재료·골드 부족 (${sel.gold.toLocaleString('ko-KR')}G)`;
  button(ctx, A.craftBtn, btnLab, { s, kind: guestLocked ? 'ghost' : craftable ? 'primary' : 'normal', disabled: !guestLocked && !craftable, size: 12.5 });
}

/** 훈련 스킬마다의 그림 (스킬 · 퍽 그림을 함께 쓴다) */
const TRAIN_ART: Readonly<Record<TrainKey, string>> = {
  endurance: 'perks/rg_swift_retreat.webp',
  strength: 'skills/rally.webp',
  vitality: 'perks/b_bloodlust.webp',
  reflex: 'skills/actGuard.webp',
  search: 'perks/ap_corpse_loot.webp',
  firstAid: 'skills/advFirstAid.webp',
  fortitude: 'perks/w2_steadfast.webp',
  precision: 'skills/dgWeakSpot.webp',
  agilityTrain: 'perks/ap_hand_swap.webp',
  survival: 'perks/ap_last_escape.webp',
};

export function drawHideout(ctx: CanvasRenderingContext2D, w: number, h: number, info: HideoutInfo, tab: HideoutTab = 0, trainPage = 0): void {
  const H = hideoutLayout(w, h, tab, trainPage);
  const s = H.s;
  const inner = UI.compact ? 7 : 10 * s;

  const ready0 = BASIC_FACILITY_IDS.filter((id) => canAfford(info, id)).length + (herbStored(info.hideout) > 0 ? 1 : 0);
  const ready1 = COMBAT_FACILITY_IDS.filter((id) => canAfford(info, id)).length;
  const ready2 = UTILITY_FACILITY_IDS.filter((id) => canAfford(info, id)).length;
  const readyCraft = FORGE_CRAFT_RECIPES.filter((r) => canCraftForgeRecipe(r, info.gold, info.mats, info.hideout.anvil ?? 0)).length;
  const readyAlchemy = VOID_POUCH_RECIPES.filter((r) => canCraftVoidPouch(r, info.gold, info.mats, info.hideout.alchemy ?? 0)).length;
  const labels = UI.compact ? ['기본', '전투', '탐험', '재료', '대장간', '연금술'] : ['기본 (4)', '전투 (4)', '탐험 (4)', '재료', '대장간', '연금술'];
  tabs(ctx, H.tabBtns, labels, tab, 'hideout.tab', { s, size: UI.compact ? 10.5 : 11.5, badges: [ready0, ready1, ready2, 0, readyCraft, readyAlchemy] });

  if (H.forgeArea !== null) {
    drawForgePanel(ctx, H.forgeArea, info, s);
    return;
  }
  if (H.alchemyArea !== null) {
    drawAlchemyPanel(ctx, H.alchemyArea, info, s);
    return;
  }

  H.ids.forEach((id, i) => {
    const r = H.cards[i];
    const def = FACILITIES[id];
    const lv = info.hideout[id] ?? 0;
    const cap = effectiveFacilityMax(info.signedIn !== false);
    const max = lv >= FACILITY_MAX;
    const guestLocked = !max && lv >= cap;
    const ts = (UI.compact ? 14.5 : 18) * s;
    const tsMax = Math.max(11, Math.floor(r.h * 0.14));
    const fs = (UI.compact ? 10.5 : 11.8) * s;
    const fsMax = Math.max(8.5, Math.floor((H.ups[i].y - r.y - inner * 2 - fontPx(ts, tsMax)) / (UI.compact ? 4.6 : 5.4)));
    const lh = fontPx(fs, fsMax) + (UI.compact ? 2.5 : 4.5) * s;
    const room = r.w - inner * 2;

    // 아래에 모을 글: 지금 · 다음 · 비용 (단추 바로 위)
    type Line = { t: string; color: string }[];
    const lines: Line[] = [];
    const herbs = id === 'herb' && lv > 0 ? ` · 자란 물약 ${herbStored(info.hideout)}개${info.hideout.herbHalves % 2 === 1 ? ' (+반 개)' : ''}` : '';
    // 자란 물약은 들어갈 때만 적는다 (좁으면 수확 단추의 개수로 안다)
    const nowText = `지금: ${def.effect[lv]}`;
    const withHerbs = fit(ctx, nowText + herbs, room, fs, true, false, fsMax) === nowText + herbs ? nowText + herbs : nowText;
    lines.push([{ t: lv > 0 ? withHerbs : '아직 짓지 않았다', color: lv > 0 ? T.ok : T.textDim }]);
    if (guestLocked) {
      lines.push([{ t: `[잠금] 게스트 상한 Lv ${GUEST_FACILITY_MAX} · 로그인 시 Lv ${FACILITY_MAX} 해금`, color: '#ffd27a' }]);
      lines.push([{ t: `다음: ${def.effect[lv + 1]}`, color: T.textDim }]);
    } else if (!max) {
      lines.push([{ t: `${lv > 0 ? '다음' : '지으면'}: ${def.effect[lv + 1]}`, color: '#fff4dc' }]);
      const c = def.cost[lv];
      // 비용: 모자란 것은 빨갛게, 넘치면 두 줄로
      const parts = [{ t: `${c.gold}G`, color: info.gold >= c.gold ? T.goldHi : '#ff9a9a' }];
      for (const [m, n] of Object.entries(c.mats)) parts.push({ t: `${shortName(m)} ${info.mats[m] ?? 0}/${n}`, color: (info.mats[m] ?? 0) >= (n ?? 0) ? T.goldHi : '#ff9a9a' });
      ctx.font = font(fs, true, false, fsMax);
      let row: Line = [];
      let used = 0;
      for (const p of parts) {
        const tw = ctx.measureText(`${p.t}   `).width;
        if (row.length > 0 && used + tw > room) {
          lines.push(row);
          row = [];
          used = 0;
        }
        row.push(p);
        used += tw;
      }
      lines.push(row);
    } else lines.push([{ t: `최고 레벨 (Lv ${FACILITY_MAX})`, color: T.goldHi }]);
    const gapUp = (UI.compact ? 4 : 7) * s;
    const textTop = H.ups[i].y - gapUp - lines.length * lh;
    if (!facilityBack(ctx, r, id, lv, textTop - r.y, hot(r))) panel(ctx, r, { tone: 'raised', accent: lv > 0 ? T.gold : undefined });

    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x + 2, r.y + 2, r.w - 4, Math.max(0, H.ups[i].y - r.y - 2));
    ctx.clip();
    const d = (UI.compact ? 6.5 : 9) * s;
    const pipGap = 3 * s;
    const pipsW = FACILITY_MAX * (d + pipGap) + 4 * s;
    let y = r.y + inner;
    txt(ctx, fit(ctx, def.name, room - pipsW, ts, true, true, tsMax), r.x + inner, y, ts, T.goldHi, { bold: true, title: true, shadow: true, maxPx: tsMax });
    // 레벨 눈금 (Lv 1~5)
    for (let k = 0; k < FACILITY_MAX; k++) {
      const x = r.x + r.w - inner - (FACILITY_MAX - k) * (d + pipGap) + pipGap;
      const yy = y + (fontPx(ts, tsMax) - d) / 2;
      ctx.fillStyle = 'rgba(8,6,4,0.7)';
      ctx.fillRect(x - 1, yy - 1, d + 2, d + 2);
      ctx.fillStyle = k < lv ? T.goldHi : 'rgba(255,240,210,0.2)';
      ctx.fillRect(x, yy, d, d);
    }
    y += fontPx(ts, tsMax) + (UI.compact ? 3 : 4.5) * s;
    if (!UI.compact && y + lh * 1.6 <= textTop) txt(ctx, fit(ctx, def.desc, room, fs, false, false, fsMax), r.x + inner, y, fs, '#d8c9a8', { shadow: true, maxPx: fsMax });
    lines.forEach((line, n) => {
      const ly = textTop + n * lh;
      if (ly < y - 2) return;
      let x = r.x + inner;
      for (const p of line) {
        txt(ctx, line.length > 1 ? p.t : fit(ctx, p.t, room, fs, true, false, fsMax), x, ly, fs, p.color, { bold: true, shadow: true, maxPx: fsMax });
        ctx.font = font(fs, true, false, fsMax);
        x += ctx.measureText(`${p.t}   `).width;
      }
    });
    ctx.restore();
    if (id === 'herb' && H.harvest !== null) {
      const n = herbStored(info.hideout);
      button(ctx, H.harvest, n > 0 ? `수확 ${n}개` : '수확', { s, disabled: n <= 0, kind: n > 0 ? 'ok' : 'normal' });
    }
    button(ctx, H.ups[i], max ? '최고 레벨' : guestLocked ? '로그인 해금' : lv === 0 ? '짓기' : '업그레이드', { s, disabled: max || (!guestLocked && !canAfford(info, id)), kind: guestLocked ? 'ghost' : 'primary', size: 12.5 });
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
    // 왼쪽에 그림
    const iz = Math.min(r.h - p * 2, UI.compact ? 44 : 64 * s);
    const pic = propImage(TRAIN_ART[k]);
    const X = r.x + p + iz + (UI.compact ? 7 : 10 * s);
    const W = r.x + r.w - p - X;
    ctx.save();
    roundRect(ctx, r.x + p, r.y + (r.h - iz) / 2, iz, iz, 5);
    ctx.fillStyle = 'rgba(12,9,6,0.8)';
    ctx.fill();
    ctx.save();
    ctx.clip();
    if (pic !== null) {
      ctx.globalAlpha = lv.level > 0 ? 1 : 0.55;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(pic, r.x + p, r.y + (r.h - iz) / 2, iz, iz);
    }
    ctx.restore();
    ctx.strokeStyle = lv.level > 0 ? 'rgba(212,170,92,0.85)' : 'rgba(122,100,68,0.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
    txt(ctx, t.name, X, r.y + p, fs1, T.text, { bold: true, maxPx: m1 });
    txt(ctx, `Lv ${lv.level}/${TRAIN_MAX_LEVEL}`, r.x + r.w - p, r.y + p, fs1, T.goldHi, { bold: true, align: 'right', maxPx: m1 });
    const my = r.y + p + px1 + 3 * s;
    meter(ctx, X, my, W, 5 * s, lv.need > 0 ? lv.into / lv.need : 1, T.gold, `train.${k}`);
    const y1 = my + 8 * s;
    // 오르는 스탯은 한 번만: 지금 효과 (Lv30 최대치)
    const most = /[-+][\d.]+%p?/.exec(trainCurrentText(k, TRAIN_MAX_LEVEL))?.[0];
    const eff = `지금 ${trainCurrentText(k, lv.level)}${lv.level < TRAIN_MAX_LEVEL && most !== undefined ? ` · Lv${TRAIN_MAX_LEVEL} ${most}` : ''}`;
    const how = `오르는 법: ${t.how}${lv.need > 0 ? ` (${lv.into}/${lv.need})` : ' · 최고 레벨'}`;
    if (y1 + px2 * 2 + 4 * s <= r.y + r.h - 2) {
      shrinkTxt(ctx, eff, X, y1, W, fs2, m2, T.ok, true);
      shrinkTxt(ctx, how, X, y1 + px2 + 3 * s, W, fs2, m2, T.textDim, false);
    } else if (y1 + px2 <= r.y + r.h - 2) {
      shrinkTxt(ctx, eff, X, y1, W, fs2, m2, T.ok, true);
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
  | { kind: 'forgeSel'; itemId: number }
  | { kind: 'forgePage'; page: number }
  | { kind: 'forgeEnhance'; itemId: number }
  | { kind: 'forgeInfusePick'; id: InfusionId }
  | { kind: 'forgeInfuseDo'; itemId: number; id: InfusionId }
  | { kind: 'forgeMode'; mode: ForgeMode }
  | { kind: 'forgeCraftSel'; baseId: string }
  | { kind: 'forgeCraftPage'; page: number }
  | { kind: 'forgeCraftDo'; baseId: string }
  | { kind: 'alchemySel'; id: VoidPouchId }
  | { kind: 'alchemyCraftDo'; id: VoidPouchId }
  | null;

export function hitHideout(
  w: number,
  h: number,
  x: number,
  y: number,
  tab: HideoutTab = 0,
  trainPage = 0,
  info?: Pick<HideoutInfo, 'equipment' | 'stash' | 'forgeUi' | 'alchemySel'>,
): HideoutHit {
  const H = hideoutLayout(w, h, tab, trainPage);
  for (let i = 0; i < H.tabBtns.length; i++) {
    if (inRect(H.tabBtns[i], x, y)) return { kind: 'tab', tab: i as HideoutTab };
  }
  if (H.alchemyArea !== null) {
    const A = alchemyLayout(H.alchemyArea, H.s);
    for (let i = 0; i < VOID_POUCH_RECIPES.length; i++) {
      if (inRect(A.rows[i], x, y)) return { kind: 'alchemySel', id: VOID_POUCH_RECIPES[i].id };
    }
    const sel = selectedVoidPouch(info?.alchemySel);
    if (inRect(A.craftBtn, x, y)) return { kind: 'alchemyCraftDo', id: sel.id };
    return null;
  }
  if (H.forgeArea !== null) {
    const sub = forgeSubLayout(H.forgeArea, H.s);
    if (inRect(sub.subTabs[0], x, y)) return { kind: 'forgeMode', mode: 'enhance' };
    if (inRect(sub.subTabs[1], x, y)) return { kind: 'forgeMode', mode: 'craft' };
    const ui: ForgeUiState = info?.forgeUi ?? { mode: 'enhance', selId: null, page: 0, infusionSel: 'goblinGear', craftBaseId: FORGE_CRAFT_RECIPES[0].baseId, craftPage: 0 };
    if (ui.mode === 'craft') {
      const C = forgeCraftLayout(sub.body, H.s);
      const per = C.rows.length;
      const maxPage = Math.max(0, Math.ceil(FORGE_CRAFT_RECIPES.length / per) - 1);
      const page = Math.max(0, Math.min(maxPage, ui.craftPage));
      if (maxPage > 0) {
        if (inRect(C.prevBtn, x, y)) return page > 0 ? { kind: 'forgeCraftPage', page: page - 1 } : null;
        if (inRect(C.nextBtn, x, y)) return page < maxPage ? { kind: 'forgeCraftPage', page: page + 1 } : null;
      }
      for (let i = 0; i < per; i++) {
        const idx = page * per + i;
        const rec = FORGE_CRAFT_RECIPES[idx];
        if (rec !== undefined && inRect(C.rows[i], x, y)) return { kind: 'forgeCraftSel', baseId: rec.baseId };
      }
      const sel = selectedCraftRecipe(ui.craftBaseId);
      if (inRect(C.craftBtn, x, y)) return { kind: 'forgeCraftDo', baseId: sel.baseId };
      return null;
    }
    const F = forgeLayout(sub.body, H.s);
    const list = forgeCandidates(info?.equipment, info?.stash);
    const per = F.rows.length;
    const maxPage = Math.max(0, Math.ceil(list.length / per) - 1);
    const page = Math.max(0, Math.min(maxPage, ui.page));
    if (inRect(F.prevBtn, x, y)) return page > 0 ? { kind: 'forgePage', page: page - 1 } : null;
    if (inRect(F.nextBtn, x, y)) return page < maxPage ? { kind: 'forgePage', page: page + 1 } : null;
    for (let i = 0; i < per; i++) {
      const idx = page * per + i;
      if (idx < list.length && inRect(F.rows[i], x, y)) return { kind: 'forgeSel', itemId: list[idx].item.id };
    }
    const selIdx = resolveSelectedForgeIndex(list, ui.selId);
    const sel = selIdx >= 0 ? list[selIdx] : undefined;
    if (sel !== undefined) {
      if (inRect(F.refineBtn, x, y)) return { kind: 'forgeEnhance', itemId: sel.item.id };
      for (let i = 0; i < INFUSION_IDS.length; i++) {
        if (inRect(F.infuseChips[i], x, y)) return { kind: 'forgeInfusePick', id: INFUSION_IDS[i] };
      }
      if (inRect(F.infuseBtn, x, y)) return { kind: 'forgeInfuseDo', itemId: sel.item.id, id: ui.infusionSel };
    }
    return null;
  }
  if (inRect(H.trainPrev, x, y)) return { kind: 'trainPage', delta: -1 };
  if (inRect(H.trainNext, x, y)) return { kind: 'trainPage', delta: 1 };
  if (H.harvest !== null && inRect(H.harvest, x, y)) return { kind: 'harvest' };
  for (let i = 0; i < H.ups.length; i++) if (inRect(H.ups[i], x, y)) return { kind: 'upgrade', id: H.ids[i] };
  for (let i = 0; i < H.rows.length; i++) if (inRect(H.rows[i], x, y)) return { kind: 'train', key: H.trainKeys[i] };
  return null;
}

/** 칸보다 길면 글자를 72%까지 줄이고, 그래도 넘치면 그때 자른다 */
function shrinkTxt(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, maxW: number, size: number, maxPx: number, color: string, bold: boolean): void {
  ctx.font = font(size, bold, false, maxPx);
  const w = ctx.measureText(str).width;
  let sz = size;
  let mp = maxPx;
  if (w > maxW && w > 0) {
    const k = Math.max(0.72, maxW / w);
    sz = size * k;
    mp = maxPx * k;
  }
  txt(ctx, fit(ctx, str, maxW, sz, bold, false, mp), x, y, sz, color, { bold, maxPx: mp });
}
