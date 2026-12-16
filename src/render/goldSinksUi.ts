// 골드 공방 모달 UI (v0.64 완전체: ① 옵션 재감정 · ② 출정 장비 보험 · ③ 출정 1판 축복 · ④ 암시장 보급 상자).
// 그리기(drawGoldWorkshop)와 클릭 판정(hitGoldWorkshop)이 같은 배치 함수(workshopLayout)를 공유한다.
import { guestAllowsCrateTier } from '../guestPolicy';
import {
  BLESSING_COOLDOWN_RUNS,
  BLESSING_IDS,
  BLESSINGS,
  canRerollItem,
  CRATE_MAX_STOCK,
  CRATE_TIERS,
  CRATES,
  crateStockAt,
  formatCrateTimer,
  INSURANCE_RECOVERY_PCT,
  insuranceCostOf,
  isInsurableSlot,
  isSlotInsured,
  nextRerollCost,
  REROLL_COSTS,
  REROLL_MAX,
  rerollCountOf,
  type BlessingId,
  type CrateTier,
  type GoldSinksState,
} from '../goldSinks';
import { CLASSES, type ClassId } from '../sim/data';
import { EQUIP_SLOTS } from '../sim/inventory';
import { itemLines, itemTitle, RARITY_COLOR, RARITY_LABEL, SLOT_LABEL } from '../sim/items';
import type { EquipSlot, Item, Rarity } from '../sim/types';
import { drawItemIcon } from './itemImages';
import { fontPx, inRect, MIN_TOUCH, UI, type Rect } from './layout';
import { button, coin, divider, drawLineBlock, fit, panel, roundRect, rowPlate, T, tabs, txt } from './theme';

export type WorkshopTab = 'reroll' | 'insurance' | 'blessing' | 'crate';

export const WORKSHOP_TABS: readonly WorkshopTab[] = ['reroll', 'insurance', 'blessing', 'crate'];
const WORKSHOP_TAB_LABELS: readonly string[] = ['🎲 재감정', '🛡 장비 보험', '✨ 출정 축복', '🎁 암시장 상자'];

export interface RerollEntry {
  source: 'equip' | 'stash';
  slot?: EquipSlot;
  stashIndex?: number;
  item: Item;
}

/** 단계별 빛줄기 개봉 연출 상태 */
export interface CrateRevealAnim {
  tier: CrateTier;
  item: Item;
  /** 흔함 → 최종 등급까지 단계별로 격상되는 등급 목록 */
  stages: readonly Rarity[];
  startedAt: number;
  skipped: boolean;
}

export interface WorkshopUi {
  open: boolean;
  tab: WorkshopTab;
  /** 선택 중인 장비 ID (창고 자동 정렬 후에도 같은 장비를 유지) */
  selId: number | null;
  page: number;
  reveal: CrateRevealAnim | null;
}

export function createWorkshopUi(): WorkshopUi {
  return { open: false, tab: 'reroll', selId: null, page: 0, reveal: null };
}

export interface WorkshopInfo {
  gold: number;
  classId: ClassId;
  equipment: Record<EquipSlot, Item | null>;
  stash: readonly Item[];
  stashFree: number;
  sinks: GoldSinksState;
  now: number;
  epochMs: number;
  /** Google 로그인 여부 (false면 일반 보급 상자만 체험 가능, 나머지는 로그인 전용) */
  signedIn?: boolean;
}

/** 장착 장비 + 창고 장비 중 재감정 가능한 항목 목록 */
export function rerollCandidates(equipment: Record<EquipSlot, Item | null>, stash: readonly Item[]): RerollEntry[] {
  const out: RerollEntry[] = [];
  for (const sl of EQUIP_SLOTS) {
    const it = equipment[sl];
    if (it !== null && canRerollItem(it)) out.push({ source: 'equip', slot: sl, item: it });
  }
  stash.forEach((it, idx) => {
    if (canRerollItem(it)) out.push({ source: 'stash', stashIndex: idx, item: it });
  });
  return out;
}

function resolveSelectedRerollIndex(list: readonly RerollEntry[], selId: number | null): number {
  if (list.length === 0) return -1;
  if (selId !== null) {
    const found = list.findIndex((e) => e.item.id === selId);
    if (found >= 0) return found;
  }
  return 0;
}

const RARITY_LADDER: readonly Rarity[] = ['common', 'uncommon', 'rare', 'legendary', 'unique', 'artifact'];
const STAGE_MS = 430;

/** 상자 개봉 시 흔함 → 최종 등급까지 단계별로 고조되는 등급 시퀀스를 만든다 */
export function buildRevealStages(finalRarity: Rarity): readonly Rarity[] {
  const target: Rarity = finalRarity === 'plain' ? 'common' : finalRarity === 'named' ? 'legendary' : finalRarity;
  const idx = RARITY_LADDER.indexOf(target);
  if (idx <= 0) return ['common'];
  return RARITY_LADDER.slice(0, idx + 1);
}

/** 현재 개봉 연출이 최종 공개(폭발 완료) 상태인지 여부 */
export function isRevealDone(anim: CrateRevealAnim, now: number): boolean {
  if (anim.skipped) return true;
  return now - anim.startedAt >= anim.stages.length * STAGE_MS;
}

interface WorkshopLayout {
  s: number;
  box: Rect;
  close: Rect;
  tabRects: Rect[];
  body: Rect;
  listRect: Rect;
  rows: Rect[];
  prevBtn: Rect;
  nextBtn: Rect;
  detailRect: Rect;
  rerollAct: Rect;
  insRows: Rect[];
  insAllBtn: Rect;
  blessCards: Rect[];
  blessBtns: Rect[];
  crateCards: Rect[];
  crateBtns: Rect[];
}

function workshopLayout(w: number, h: number): WorkshopLayout {
  const s = UI.compact ? 1 : Math.max(0.85, Math.min(1.22, Math.min(w / 1180, h / 680)));
  const bw = Math.min(w - (UI.compact ? 16 : 48), UI.compact ? w - 16 : Math.round(920 * s));
  const bh = Math.min(h - (UI.compact ? 16 : 42), UI.compact ? h - 16 : Math.round(570 * s));
  const box: Rect = { x: Math.round((w - bw) / 2), y: Math.round((h - bh) / 2), w: bw, h: bh };
  const pad = UI.compact ? 10 : Math.round(16 * s);
  const headH = UI.compact ? 34 : Math.round(42 * s);
  const closeSz = UI.compact ? Math.max(30, MIN_TOUCH - 10) : Math.round(32 * s);
  const close: Rect = { x: box.x + box.w - pad - closeSz, y: box.y + Math.round((headH - closeSz) / 2) + 4, w: closeSz, h: closeSz };

  const tabH = UI.compact ? 32 : Math.round(36 * s);
  const tabY = box.y + headH + 8;
  const tabGap = 6;
  const tabW = (box.w - pad * 2 - tabGap * 3) / 4;
  const tabRects: Rect[] = WORKSHOP_TABS.map((_, i) => ({ x: box.x + pad + i * (tabW + tabGap), y: tabY, w: tabW, h: tabH }));

  const bodyY = tabY + tabH + (UI.compact ? 8 : 12 * s);
  const body: Rect = { x: box.x + pad, y: bodyY, w: box.w - pad * 2, h: box.y + box.h - pad - bodyY };

  // ① 옵션 재감정 레이아웃 (좌 목록 · 우 상세)
  const listW = Math.round(body.w * (UI.compact ? 0.45 : 0.44));
  const listRect: Rect = { x: body.x, y: body.y, w: listW, h: body.h };
  const detailRect: Rect = { x: body.x + listW + 10, y: body.y, w: body.w - listW - 10, h: body.h };
  const pgH = UI.compact ? 28 : Math.round(30 * s);
  const pgY = listRect.y + listRect.h - pgH - 6;
  const pgW = Math.round(72 * s);
  const prevBtn: Rect = { x: listRect.x + 8, y: pgY, w: pgW, h: pgH };
  const nextBtn: Rect = { x: listRect.x + listRect.w - 8 - pgW, y: pgY, w: pgW, h: pgH };
  const rowTop = listRect.y + 8;
  const rowAvail = Math.max(80, pgY - 6 - rowTop);
  const perPage = UI.compact ? 5 : 7;
  const rowGap = 4;
  const rowH = Math.floor((rowAvail - rowGap * (perPage - 1)) / perPage);
  const rows: Rect[] = Array.from({ length: perPage }, (_, i) => ({
    x: listRect.x + 8,
    y: rowTop + i * (rowH + rowGap),
    w: listRect.w - 16,
    h: rowH,
  }));
  const actH = UI.compact ? Math.max(36, MIN_TOUCH - 4) : Math.round(44 * s);
  const rerollAct: Rect = { x: detailRect.x + 12, y: detailRect.y + detailRect.h - actH - 10, w: detailRect.w - 24, h: actH };

  // 보험 레이아웃 (2열 6행 = 11개 장착 부위 전부 수용)
  const insTop = body.y + (UI.compact ? 38 : Math.round(48 * s));
  const insBotH = UI.compact ? 36 : Math.round(42 * s);
  const insAllW = Math.min(Math.round(280 * s), Math.round(body.w * 0.52));
  const insAllBtn: Rect = { x: body.x + body.w - insAllW, y: body.y + body.h - insBotH, w: insAllW, h: insBotH };
  const insAvailH = Math.max(90, insAllBtn.y - 8 - insTop);
  const insGapX = 8;
  const insGapY = 4;
  const insW = (body.w - insGapX) / 2;
  const insH = Math.floor((insAvailH - insGapY * 5) / 6);
  const insRows: Rect[] = [];
  for (let i = 0; i < 12; i++) {
    insRows.push({ x: body.x + (i % 2) * (insW + insGapX), y: insTop + Math.floor(i / 2) * (insH + insGapY), w: insW, h: insH });
  }

  // 암시장 상자 레이아웃 (3카드 가로)
  const cHeadH = UI.compact ? 38 : Math.round(46 * s);
  const cGap = UI.compact ? 8 : Math.round(12 * s);
  const cCardW = (body.w - cGap * 2) / 3;
  const cCardY = body.y + cHeadH;
  const cCardH = body.h - cHeadH;
  const cBtnH = UI.compact ? Math.max(34, MIN_TOUCH - 6) : Math.round(42 * s);
  const crateCards: Rect[] = [0, 1, 2].map((i) => ({ x: body.x + i * (cCardW + cGap), y: cCardY, w: cCardW, h: cCardH }));
  const crateBtns: Rect[] = crateCards.map((c) => ({ x: c.x + 10, y: c.y + c.h - cBtnH - 10, w: c.w - 20, h: cBtnH }));

  // ③ 출정 1판 축복 레이아웃 (3카드 가로)
  const bHeadH = UI.compact ? 42 : Math.round(52 * s);
  const bCardY = body.y + bHeadH;
  const bCardH = body.h - bHeadH;
  const blessCards: Rect[] = [0, 1, 2].map((i) => ({ x: body.x + i * (cCardW + cGap), y: bCardY, w: cCardW, h: bCardH }));
  const blessBtns: Rect[] = blessCards.map((c) => ({ x: c.x + 10, y: c.y + c.h - cBtnH - 10, w: c.w - 20, h: cBtnH }));

  return { s, box, close, tabRects, body, listRect, rows, prevBtn, nextBtn, detailRect, rerollAct, insRows, insAllBtn, blessCards, blessBtns, crateCards, crateBtns };
}

export type WorkshopHit =
  | { kind: 'close' }
  | { kind: 'tab'; tab: WorkshopTab }
  | { kind: 'rerollSel'; itemId: number }
  | { kind: 'rerollPage'; page: number }
  | { kind: 'rerollDo'; entry: RerollEntry }
  | { kind: 'insureSlot'; slot: EquipSlot }
  | { kind: 'insureAll' }
  | { kind: 'bless'; id: BlessingId }
  | { kind: 'crate'; tier: CrateTier }
  | { kind: 'login' }
  | { kind: 'revealClick' }
  | { kind: 'noop' };

function guestLockButtonRect(body: Rect, s: number): Rect {
  const bw = Math.min(body.w - 32, UI.compact ? 250 : 280 * s);
  const bh = UI.compact ? MIN_TOUCH : Math.round(44 * s);
  return { x: body.x + (body.w - bw) / 2, y: body.y + body.h * 0.68, w: bw, h: bh };
}

function drawGuestWorkshopLock(ctx: CanvasRenderingContext2D, L: WorkshopLayout, tab: WorkshopTab): void {
  const s = L.s;
  const B = L.body;
  panel(ctx, B, { tone: 'inset', accent: 'rgba(224,183,90,0.65)', s });
  const cx = B.x + B.w / 2;
  const title =
    tab === 'reroll'
      ? '🔒 장비 옵션 재감정은 Google 로그인 전용입니다'
      : tab === 'insurance'
        ? '🔒 출정 장비 보험은 Google 로그인 전용입니다'
        : '🔒 출정 1판 축복·연마는 Google 로그인 전용입니다';
  const desc =
    tab === 'reroll'
      ? '로그인하면 장착·창고 장비의 랜덤 옵션을 최대 3회까지 새로 감정할 수 있습니다.'
      : tab === 'insurance'
        ? '로그인하면 사망 시 가입 장비를 50% 확률로 창고로 회수하는 출정 보험을 이용할 수 있습니다.'
        : '로그인하면 무기 연마 · 성수의 가호 · 황금의 축복 중 1종을 골라 던전에 적용할 수 있습니다.';
  txt(ctx, fit(ctx, title, B.w - 24, (UI.compact ? 14 : 17) * s, true, true, 20), cx, B.y + B.h * 0.24, (UI.compact ? 14 : 17) * s, T.goldHi, { align: 'center', bold: true, title: true, maxPx: 20 });
  txt(ctx, fit(ctx, desc, B.w - 32, (UI.compact ? 11.5 : 13) * s, false, false, 15), cx, B.y + B.h * 0.4, (UI.compact ? 11.5 : 13) * s, T.text, { align: 'center', maxPx: 15 });
  txt(ctx, fit(ctx, '지금 Google 로그인하면 현재 장비·골드가 그대로 영구 백업되고 모든 기능이 즉시 열립니다 (일반 보급 상자는 게스트 체험 가능)', B.w - 32, (UI.compact ? 10.5 : 11.5) * s, true, false, 14), cx, B.y + B.h * 0.52, (UI.compact ? 10.5 : 11.5) * s, '#a8f0b8', { align: 'center', bold: true, maxPx: 14 });
  button(ctx, guestLockButtonRect(B, s), 'G Google 로그인으로 즉시 해금', { s, kind: 'primary', size: 13, title: true });
}

export function hitGoldWorkshop(w: number, h: number, ui: WorkshopUi, info: WorkshopInfo, x: number, y: number): WorkshopHit {
  if (ui.reveal !== null) return { kind: 'revealClick' };
  const L = workshopLayout(w, h);
  if (!inRect(L.box, x, y)) return { kind: 'close' };
  if (inRect(L.close, x, y)) return { kind: 'close' };
  for (let i = 0; i < L.tabRects.length; i++) {
    if (inRect(L.tabRects[i], x, y)) return { kind: 'tab', tab: WORKSHOP_TABS[i] };
  }
  if (info.signedIn === false && ui.tab !== 'crate') {
    return inRect(guestLockButtonRect(L.body, L.s), x, y) ? { kind: 'login' } : { kind: 'noop' };
  }
  if (ui.tab === 'reroll') {
    const list = rerollCandidates(info.equipment, info.stash);
    const per = L.rows.length;
    const maxPage = Math.max(0, Math.ceil(list.length / per) - 1);
    const page = Math.max(0, Math.min(maxPage, ui.page));
    if (inRect(L.prevBtn, x, y)) return page > 0 ? { kind: 'rerollPage', page: page - 1 } : { kind: 'noop' };
    if (inRect(L.nextBtn, x, y)) return page < maxPage ? { kind: 'rerollPage', page: page + 1 } : { kind: 'noop' };
    for (let i = 0; i < per; i++) {
      const idx = page * per + i;
      if (idx < list.length && inRect(L.rows[i], x, y)) return { kind: 'rerollSel', itemId: list[idx].item.id };
    }
    const selIdx = resolveSelectedRerollIndex(list, ui.selId);
    const sel = selIdx >= 0 ? list[selIdx] : undefined;
    if (sel !== undefined && inRect(L.rerollAct, x, y)) return { kind: 'rerollDo', entry: sel };
    return { kind: 'noop' };
  }
  if (ui.tab === 'insurance') {
    const slots = EQUIP_SLOTS.filter((sl) => sl !== 'bag' && sl !== 'pouch');
    for (let i = 0; i < slots.length && i < L.insRows.length; i++) {
      if (inRect(L.insRows[i], x, y)) return { kind: 'insureSlot', slot: slots[i] };
    }
    if (inRect(L.insAllBtn, x, y)) return { kind: 'insureAll' };
    return { kind: 'noop' };
  }
  if (ui.tab === 'blessing') {
    for (let i = 0; i < BLESSING_IDS.length; i++) {
      if (inRect(L.blessBtns[i], x, y)) return { kind: 'bless', id: BLESSING_IDS[i] };
    }
    return { kind: 'noop' };
  }
  for (let i = 0; i < CRATE_TIERS.length; i++) {
    if (inRect(L.crateBtns[i], x, y)) return { kind: 'crate', tier: CRATE_TIERS[i] };
  }
  return { kind: 'noop' };
}

export function drawGoldWorkshop(ctx: CanvasRenderingContext2D, w: number, h: number, ui: WorkshopUi, info: WorkshopInfo): void {
  const L = workshopLayout(w, h);
  const s = L.s;

  ctx.save();
  ctx.fillStyle = 'rgba(5,4,3,0.74)';
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  panel(ctx, L.box, { tone: 'raised', accent: T.gold, glow: true, s });

  const pad = UI.compact ? 10 : Math.round(16 * s);
  const hy = L.box.y + (UI.compact ? 20 : Math.round(25 * s));
  txt(ctx, '💰 골드 공방', L.box.x + pad, hy, (UI.compact ? 16 : 19) * s, T.goldHi, { bold: true, title: true, baseline: 'middle', shadow: true, maxPx: 22 });
  const gx = L.close.x - 16 * s;
  coin(ctx, gx - 78 * s, hy, 7 * s);
  txt(ctx, `${info.gold.toLocaleString('ko-KR')} G`, gx, hy, (UI.compact ? 13 : 15) * s, T.goldHi, { align: 'right', bold: true, baseline: 'middle', maxPx: 18 });
  button(ctx, L.close, '✕', { s, kind: 'ghost', size: 13 });

  const tabLabels =
    info.signedIn === false ? ['🔒 재감정', '🔒 장비 보험', '🔒 출정 축복', '암시장 상자'] : WORKSHOP_TAB_LABELS;
  tabs(ctx, L.tabRects, tabLabels, WORKSHOP_TABS.indexOf(ui.tab), 'goldWorkshop.tabs', { s });

  if (info.signedIn === false && ui.tab !== 'crate') drawGuestWorkshopLock(ctx, L, ui.tab);
  else if (ui.tab === 'reroll') drawRerollTab(ctx, L, ui, info);
  else if (ui.tab === 'insurance') drawInsuranceTab(ctx, L, info);
  else if (ui.tab === 'blessing') drawBlessingTab(ctx, L, info);
  else drawCrateTab(ctx, L, info);

  if (ui.reveal !== null) {
    drawCrateRevealOverlay(ctx, w, h, ui.reveal, info.now);
  }
}

function drawRerollTab(ctx: CanvasRenderingContext2D, L: WorkshopLayout, ui: WorkshopUi, info: WorkshopInfo): void {
  const s = L.s;
  const list = rerollCandidates(info.equipment, info.stash);
  const per = L.rows.length;
  const maxPage = Math.max(0, Math.ceil(list.length / per) - 1);
  const page = Math.max(0, Math.min(maxPage, ui.page));
  const selIdx = resolveSelectedRerollIndex(list, ui.selId);

  panel(ctx, L.listRect, { tone: 'inset', corners: false, s });
  if (list.length === 0) {
    txt(ctx, '재감정 가능한 장비가 없습니다', L.listRect.x + L.listRect.w / 2, L.listRect.y + L.listRect.h * 0.42, 13 * s, T.textDim, { align: 'center', bold: true });
    txt(ctx, '(흔함 이상 랜덤 옵션 장비 필요)', L.listRect.x + L.listRect.w / 2, L.listRect.y + L.listRect.h * 0.54, 11 * s, T.textFaint, { align: 'center' });
  } else {
    for (let i = 0; i < per; i++) {
      const idx = page * per + i;
      const ent = list[idx];
      if (ent === undefined) break;
      const r = L.rows[i];
      const col = RARITY_COLOR[ent.item.rarity];
      rowPlate(ctx, r, { selected: idx === selIdx, accent: col });
      const isz = Math.max(20, Math.min(r.h - 6, 28 * s));
      const ic: Rect = { x: r.x + 6, y: r.y + (r.h - isz) / 2, w: isz, h: isz };
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      roundRect(ctx, ic.x, ic.y, ic.w, ic.h, 3);
      ctx.fill();
      drawItemIcon(ctx, ic, ent.item.baseId, false, 1.5, ent.item.artifactId);
      const rc = rerollCountOf(ent.item);
      const badgeStr = rc >= REROLL_MAX ? '완료 3/3' : `${rc}/${REROLL_MAX}`;
      const srcTag = ent.source === 'equip' ? '[착용] ' : '';
      const tx = ic.x + ic.w + 8;
      const maxW = Math.max(40, r.x + r.w - 66 * s - tx);
      txt(ctx, fit(ctx, `${srcTag}${itemTitle(ent.item)}`, maxW, 11.5 * s, true, false, 14), tx, r.y + r.h / 2 + 0.5, 11.5 * s, col, { bold: true, baseline: 'middle', maxPx: 14 });
      txt(ctx, badgeStr, r.x + r.w - 8, r.y + r.h / 2 + 0.5, 10.5 * s, rc >= REROLL_MAX ? '#ff8a7a' : T.goldHi, { align: 'right', bold: true, baseline: 'middle', maxPx: 13 });
    }
  }
  button(ctx, L.prevBtn, '◀ 이전', { s, kind: 'ghost', size: 10.5, disabled: page <= 0 });
  button(ctx, L.nextBtn, '다음 ▶', { s, kind: 'ghost', size: 10.5, disabled: page >= maxPage });
  txt(ctx, `${page + 1} / ${maxPage + 1}`, L.listRect.x + L.listRect.w / 2, L.prevBtn.y + L.prevBtn.h / 2, 11 * s, T.textDim, { align: 'center', bold: true, baseline: 'middle', maxPx: 13 });

  panel(ctx, L.detailRect, { tone: 'inset', corners: false, s });
  const sel = selIdx >= 0 ? list[selIdx] : undefined;
  if (sel === undefined) {
    txt(ctx, '왼쪽에서 재감정할 장비를 고르세요', L.detailRect.x + L.detailRect.w / 2, L.detailRect.y + L.detailRect.h * 0.45, 13 * s, T.textDim, { align: 'center', bold: true });
    return;
  }
  const it = sel.item;
  const col = RARITY_COLOR[it.rarity];
  const rc = rerollCountOf(it);
  const cost = nextRerollCost(it);
  const isz = Math.max(48, Math.min(76 * s, L.detailRect.w * 0.2));
  const ic: Rect = { x: L.detailRect.x + 12, y: L.detailRect.y + 12, w: isz, h: isz };
  ctx.save();
  ctx.fillStyle = 'rgba(18,14,10,0.92)';
  roundRect(ctx, ic.x, ic.y, ic.w, ic.h, 6);
  ctx.fill();
  drawItemIcon(ctx, ic, it.baseId, false, 4, it.artifactId);
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.6;
  roundRect(ctx, ic.x + 0.5, ic.y + 0.5, ic.w - 1, ic.h - 1, 6);
  ctx.stroke();
  ctx.restore();

  const tx = ic.x + ic.w + 12;
  const tw = Math.max(80, L.detailRect.x + L.detailRect.w - 12 - tx);
  txt(ctx, fit(ctx, `[${RARITY_LABEL[it.rarity]}] ${itemTitle(it)}`, tw, 14.5 * s, true, false, 18), tx, ic.y + 2, 14.5 * s, col, { bold: true, maxPx: 18 });
  txt(
    ctx,
    fit(ctx, `재감정 횟수: ${rc} / ${REROLL_MAX}회 · 비용 ${REROLL_COSTS.map((c) => `${c}G`).join(' → ')}`, tw, 11 * s, true, false, 13),
    tx,
    ic.y + fontPx(14.5 * s, 18) + 8,
    11 * s,
    rc >= REROLL_MAX ? '#ff8a7a' : T.goldHi,
    { bold: true, maxPx: 13 },
  );
  txt(
    ctx,
    fit(ctx, '고유 스탯 · 유물 패시브 · 세트 효과는 유지되고 랜덤 옵션만 새로 굴립니다', tw, 10.5 * s, false, false, 12.5),
    tx,
    ic.y + fontPx(14.5 * s, 18) + fontPx(11 * s, 13) + 14,
    10.5 * s,
    T.textDim,
    { maxPx: 12.5 },
  );

  const infoTop = Math.max(ic.y + ic.h + 10, ic.y + 72 * s);
  divider(ctx, L.detailRect.x + 12, infoTop - 4, L.detailRect.w - 24, T.bronze, false);
  const avail = Math.max(24, L.rerollAct.y - 10 - infoTop);
  drawLineBlock(ctx, itemLines(it), { x: L.detailRect.x + 14, y: infoTop + 4, w: L.detailRect.w - 28, h: avail }, 11.5 * s, {
    first: T.textSub,
    rest: T.text,
    star: T.goldHi,
    boldFirst: true,
    boldRest: true,
  });

  const canAfford = cost !== null && info.gold >= cost;
  const btnLab = cost === null ? '재감정 한도 도달 (3/3회)' : `🎲 옵션 재감정 (${rc + 1}/${REROLL_MAX}회 · ${cost.toLocaleString('ko-KR')} G)`;
  button(ctx, L.rerollAct, btnLab, { s, kind: canAfford ? 'primary' : 'normal', disabled: !canAfford, size: 12.5 });
}

function drawBlessingTab(ctx: CanvasRenderingContext2D, L: WorkshopLayout, info: WorkshopInfo): void {
  const s = L.s;
  const active = info.sinks.activeBlessing;
  const cd = info.sinks.blessingCooldown;
  const statusLine =
    active !== null
      ? `✨ 적용 대기 중: ${BLESSINGS[active].name} (${BLESSINGS[active].summary})`
      : cd > 0
        ? `⏳ 축복 재충전 대기: 일반 던전 ${cd}판 더 완료하면 다시 축복을 받을 수 있습니다 (10판 중 2판 가능)`
        : `✨ 축복 가능! 3종 중 1종을 고르면 다음 던전 1판에 적용됩니다 (사용 후 ${BLESSING_COOLDOWN_RUNS}판 재충전 · 10판 중 2판)`;
  const stCol = active !== null ? '#72f0a8' : cd > 0 ? '#ffb08a' : T.goldHi;
  txt(ctx, fit(ctx, statusLine, L.body.w, 12.5 * s, true, false, 15), L.body.x, L.body.y + 4, 12.5 * s, stCol, { bold: true, maxPx: 15 });
  txt(
    ctx,
    fit(ctx, '※ 솔로·파티 던전 1판에만 적용되며 훈련장·결투장에서는 소모되지 않습니다', L.body.w, 10.5 * s, false, false, 13),
    L.body.x,
    L.body.y + fontPx(12.5 * s, 15) + 8,
    10.5 * s,
    T.textDim,
    { maxPx: 13 },
  );

  BLESSING_IDS.forEach((id, i) => {
    const def = BLESSINGS[id];
    const c = L.blessCards[i];
    const isChosen = active === id;
    panel(ctx, c, { tone: 'inset', accent: isChosen ? def.color : 'rgba(168,131,76,0.45)', glow: isChosen, s });
    const cx = c.x + c.w / 2;
    let y = c.y + (UI.compact ? 14 : Math.round(22 * s));
    txt(ctx, def.icon, cx, y, (UI.compact ? 26 : 34) * s, def.color, { align: 'center', bold: true, maxPx: 38 });
    y += UI.compact ? 30 : Math.round(42 * s);
    txt(ctx, def.name, cx, y, (UI.compact ? 14 : 16) * s, def.color, { align: 'center', bold: true, title: true, maxPx: 19 });
    y += fontPx((UI.compact ? 14 : 16) * s, 19) + 10;
    divider(ctx, c.x + 14, y, c.w - 28, T.bronze, false);
    y += 10;
    const avail = Math.max(36, L.blessBtns[i].y - 10 - y);
    drawLineBlock(ctx, [def.summary, def.detail], { x: c.x + 12, y, w: c.w - 24, h: avail }, 11 * s, {
      first: T.text,
      rest: T.textSub,
      boldFirst: true,
      boldRest: false,
    });

    const disabled = active !== null || cd > 0 || info.gold < def.cost;
    const lab = isChosen ? '✓ 적용 대기 중' : active !== null ? '다른 축복 적용 중' : cd > 0 ? `대기 중 (${cd}판 남음)` : `${def.cost} G · 축복 받기`;
    button(ctx, L.blessBtns[i], lab, { s, kind: isChosen ? 'ok' : disabled ? 'normal' : 'primary', disabled: disabled && !isChosen, size: 11.5 });
  });
}

function equipSlotLabel(sl: EquipSlot): string {
  if (sl === 'main') return '주무기';
  if (sl === 'sub') return '보조무기';
  if (sl === 'ring1') return '반지 1';
  if (sl === 'ring2') return '반지 2';
  return SLOT_LABEL[sl];
}

function drawInsuranceTab(ctx: CanvasRenderingContext2D, L: WorkshopLayout, info: WorkshopInfo): void {
  const s = L.s;
  const clsName = CLASSES[info.classId].name;
  txt(
    ctx,
    fit(ctx, `🛡 ${clsName} 출정 장비 보험 · 던전 사망 시 가입 부위별 ${INSURANCE_RECOVERY_PCT}% 확률로 창고 귀환 (1판 유효)`, L.body.w, 12.5 * s, true, false, 15),
    L.body.x,
    L.body.y + 4,
    12.5 * s,
    T.goldHi,
    { bold: true, maxPx: 15 },
  );
  txt(
    ctx,
    fit(ctx, '부위를 클릭해 개별 가입하거나 아래 일괄 가입을 누르세요 (탈출 시 소멸 · 출정 전 교체 시 무효 · 배낭/골드 주머니 제외)', L.body.w, 10.5 * s, false, false, 13),
    L.body.x,
    L.body.y + fontPx(12.5 * s, 15) + 7,
    10.5 * s,
    T.textDim,
    { maxPx: 13 },
  );

  const slots = EQUIP_SLOTS.filter((sl) => sl !== 'bag' && sl !== 'pouch');
  let uninsuredCount = 0;
  let uninsuredTotal = 0;
  let insuredCount = 0;

  for (let i = 0; i < slots.length && i < L.insRows.length; i++) {
    const sl = slots[i];
    const it = info.equipment[sl];
    const r = L.insRows[i];
    const insurable = isInsurableSlot(sl, it);
    const insured = isSlotInsured(info.sinks, info.classId, sl, it);
    if (insured) insuredCount++;
    else if (insurable && it !== null) {
      uninsuredCount++;
      uninsuredTotal += insuranceCostOf(it);
    }

    const accent = insured ? '#5ee88a' : it !== null ? RARITY_COLOR[it.rarity] : 'rgba(168,131,76,0.25)';
    rowPlate(ctx, r, { selected: insured, accent, dim: !insurable });
    const isz = Math.max(20, Math.min(r.h - 6, 30 * s));
    const ic: Rect = { x: r.x + 8, y: r.y + (r.h - isz) / 2, w: isz, h: isz };
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, ic.x, ic.y, ic.w, ic.h, 4);
    ctx.fill();
    if (it !== null) drawItemIcon(ctx, ic, it.baseId, false, 2, it.artifactId);

    const tx = ic.x + ic.w + 8;
    const rightW = Math.round(98 * s);
    const nameW = Math.max(40, r.x + r.w - rightW - tx - 4);
    const slotPrefix = equipSlotLabel(sl);
    const twoLines = r.h >= 34;
    const mainMax = Math.max(9.5, Math.min(13.5, Math.floor(r.h * (twoLines ? 0.36 : 0.52))));
    const subMax = Math.max(8.5, Math.min(11.5, Math.floor(r.h * 0.28)));
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x + 2, r.y + 1, r.w - 4, r.h - 2);
    ctx.clip();
    if (it === null) {
      txt(ctx, fit(ctx, `${slotPrefix} · 비어 있음`, nameW, 11 * s, false, false, mainMax), tx, r.y + r.h / 2 + 0.5, 11 * s, T.textFaint, { baseline: 'middle', maxPx: mainMax });
    } else {
      txt(
        ctx,
        fit(ctx, `${slotPrefix} · ${itemTitle(it)}`, nameW, 11 * s, true, false, mainMax),
        tx,
        twoLines ? r.y + r.h * 0.34 : r.y + r.h / 2 + 0.5,
        11 * s,
        RARITY_COLOR[it.rarity],
        { bold: true, baseline: 'middle', maxPx: mainMax },
      );
      if (twoLines) {
        txt(ctx, RARITY_LABEL[it.rarity], tx, r.y + r.h * 0.72, 9.5 * s, T.textDim, { baseline: 'middle', maxPx: subMax });
      }
      const cost = insuranceCostOf(it);
      if (insured) {
        txt(ctx, '✓ 가입됨 (50%)', r.x + r.w - 10, r.y + r.h / 2 + 0.5, 10.5 * s, '#6fe08a', { align: 'right', bold: true, baseline: 'middle', maxPx: mainMax });
      } else {
        const ok = info.gold >= cost;
        txt(ctx, `가입 ${cost}G`, r.x + r.w - 10, r.y + r.h / 2 + 0.5, 11 * s, ok ? T.goldHi : '#ff7a6a', { align: 'right', bold: true, baseline: 'middle', maxPx: mainMax });
      }
    }
    ctx.restore();
  }

  txt(
    ctx,
    `현재 가입: ${insuredCount}부위 · 사망 시 각 ${INSURANCE_RECOVERY_PCT}% 확률 회수`,
    L.body.x,
    L.insAllBtn.y + L.insAllBtn.h / 2,
    12 * s,
    insuredCount > 0 ? '#8fe08a' : T.textSub,
    { bold: true, baseline: 'middle', maxPx: 14 },
  );
  const allOk = uninsuredCount > 0 && info.gold >= uninsuredTotal;
  const allLab = uninsuredCount === 0 ? '가입할 장비 없음' : `미가입 ${uninsuredCount}부위 일괄 가입 (${uninsuredTotal.toLocaleString('ko-KR')} G)`;
  button(ctx, L.insAllBtn, allLab, { s, kind: allOk ? 'primary' : 'normal', disabled: !allOk, size: 11.5 });
}

function drawCrateTab(ctx: CanvasRenderingContext2D, L: WorkshopLayout, info: WorkshopInfo): void {
  const s = L.s;
  txt(
    ctx,
    fit(ctx, `🎁 암시장 미확인 보급 상자 · 등급별 최대 ${CRATE_MAX_STOCK}개 보유, 10분마다 1개 자동 입고 · 빈 창고 ${info.stashFree}칸`, L.body.w, 12.5 * s, true, false, 15),
    L.body.x,
    L.body.y + 4,
    12.5 * s,
    T.goldHi,
    { bold: true, maxPx: 15 },
  );
  txt(
    ctx,
    fit(ctx, '상자를 열면 흔함 → 최종 등급까지 빛줄기가 단계별로 격상되며 장비가 즉시 창고로 지급됩니다', L.body.w, 10.5 * s, false, false, 13),
    L.body.x,
    L.body.y + fontPx(12.5 * s, 15) + 8,
    10.5 * s,
    T.textDim,
    { maxPx: 13 },
  );

  CRATE_TIERS.forEach((tier, i) => {
    const def = CRATES[tier];
    const c = L.crateCards[i];
    const st = crateStockAt(info.sinks.crates[tier], info.epochMs);
    panel(ctx, c, { tone: 'inset', accent: st.count > 0 ? def.color : 'rgba(168,131,76,0.28)', s });
    const cx = c.x + c.w / 2;
    let y = c.y + (UI.compact ? 12 : Math.round(18 * s));

    const cw = (UI.compact ? 38 : 48) * s;
    const ch = (UI.compact ? 28 : 34) * s;
    drawChestGlyph(ctx, cx, y + ch / 2, cw, ch, def.color, info.now);
    y += ch + (UI.compact ? 8 : 12 * s);

    txt(ctx, def.name, cx, y, (UI.compact ? 13.5 : 15.5) * s, def.color, { align: 'center', bold: true, title: true, maxPx: 18 });
    y += fontPx((UI.compact ? 13.5 : 15.5) * s, 18) + 6;

    const stockStr = st.count >= CRATE_MAX_STOCK ? `재고 ${st.count}/${CRATE_MAX_STOCK} (가득)` : `재고 ${st.count}/${CRATE_MAX_STOCK} · 다음 입고 ${formatCrateTimer(st.nextInMs)}`;
    txt(ctx, fit(ctx, stockStr, c.w - 16, 10.5 * s, true, false, 13), cx, y, 10.5 * s, st.count > 0 ? '#a8f0b8' : '#ff9a8a', { align: 'center', bold: true, maxPx: 13 });
    y += fontPx(10.5 * s, 13) + 8;
    divider(ctx, c.x + 12, y, c.w - 24, T.bronze, false);
    y += 8;

    const avail = Math.max(36, L.crateBtns[i].y - 10 - y);
    drawLineBlock(ctx, [def.desc, def.oddsText], { x: c.x + 12, y, w: c.w - 24, h: avail }, 10.5 * s, {
      first: T.text,
      rest: T.textSub,
      boldFirst: true,
      boldRest: false,
    });

    const guestBlocked = info.signedIn === false && !guestAllowsCrateTier(tier);
    const ok = !guestBlocked && st.count > 0 && info.gold >= def.cost && info.stashFree > 0;
    const lab = guestBlocked
      ? '🔒 Google 로그인 전용'
      : st.count <= 0
        ? `입고 대기 (${formatCrateTimer(st.nextInMs)})`
        : info.stashFree <= 0
          ? '창고 가득 참'
          : `${def.cost.toLocaleString('ko-KR')} G · 개봉하기`;
    button(ctx, L.crateBtns[i], lab, { s, kind: guestBlocked ? 'ghost' : ok ? 'primary' : 'normal', disabled: !guestBlocked && !ok, size: 11.5 });
  });
}

function drawChestGlyph(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, accent: string, now: number): void {
  const glow = 0.25 + 0.15 * Math.sin(now / 260);
  ctx.save();
  ctx.fillStyle = accent;
  ctx.globalAlpha = glow;
  ctx.beginPath();
  ctx.ellipse(cx, cy, w * 0.72, h * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#3a2618';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  roundRect(ctx, cx - w / 2, cy - h / 2, w, h, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#523420';
  ctx.fillRect(cx - w / 2 + 2, cy - h * 0.1, w - 4, 4);
  ctx.fillStyle = T.goldHi;
  roundRect(ctx, cx - 5, cy - 5, 10, 10, 2);
  ctx.fill();
  ctx.restore();
}

/** 단계별 빛줄기 승급 개봉 이펙트 오버레이 (흔함 → 최종 등급까지 빛줄기·진동 고조 후 폭발 공개) */
function drawCrateRevealOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, anim: CrateRevealAnim, now: number): void {
  const s = UI.compact ? 1 : Math.max(0.9, Math.min(1.25, Math.min(w / 1180, h / 680)));
  const totalBuild = anim.stages.length * STAGE_MS;
  const elapsed = anim.skipped ? totalBuild + 180 : Math.max(0, now - anim.startedAt);
  const revealed = elapsed >= totalBuild;
  const cx = w / 2;
  const cy = h * 0.44;

  ctx.save();
  ctx.fillStyle = 'rgba(4,3,3,0.88)';
  ctx.fillRect(0, 0, w, h);

  if (!revealed) {
    const stageIdx = Math.min(anim.stages.length - 1, Math.floor(elapsed / STAGE_MS));
    const localT = (elapsed - stageIdx * STAGE_MS) / STAGE_MS;
    const rar = anim.stages[stageIdx];
    const col = RARITY_COLOR[rar];
    const power = stageIdx + 1;

    const beamCount = 4 + power * 4;
    const beamLen = Math.max(w, h) * (0.36 + power * 0.09);
    const rot = (elapsed / 1000) * (0.35 + power * 0.22);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < beamCount; i++) {
      const ang = rot + (Math.PI * 2 * i) / beamCount;
      const spread = (0.045 + power * 0.012) * (0.8 + 0.2 * Math.sin(elapsed / 90 + i));
      const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, beamLen);
      grad.addColorStop(0, col);
      grad.addColorStop(0.55, `${col}66`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.globalAlpha = 0.26 + power * 0.09 + localT * 0.14;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang - spread) * beamLen, cy + Math.sin(ang - spread) * beamLen);
      ctx.lineTo(cx + Math.cos(ang + spread) * beamLen, cy + Math.sin(ang + spread) * beamLen);
      ctx.closePath();
      ctx.fill();
    }
    if (localT < 0.65) {
      const rt = localT / 0.65;
      ctx.strokeStyle = col;
      ctx.globalAlpha = (1 - rt) * 0.9;
      ctx.lineWidth = (4 + power * 1.4) * (1 - rt * 0.5);
      ctx.beginPath();
      ctx.arc(cx, cy, (34 + rt * (110 + power * 28)) * s, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    const shakeAmp = (2.5 + power * 2.4) * (0.7 + localT * 0.6);
    const sx = cx + Math.sin(elapsed * 0.095) * shakeAmp;
    const sy = cy + Math.cos(elapsed * 0.13) * shakeAmp * 0.7;
    const scale = 1 + power * 0.05 + localT * 0.08;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(scale, scale);
    drawChestGlyph(ctx, 0, 0, 96 * s, 68 * s, col, now);
    ctx.restore();

    txt(ctx, `${CRATES[anim.tier].name} 개봉 중…`, cx, cy - 84 * s, 14 * s, T.textSub, { align: 'center', bold: true, maxPx: 18 });
    txt(ctx, `✦ ${RARITY_LABEL[rar]} 등급 기운! ✦`, cx, cy + 78 * s, (18 + power * 1.6) * s, col, { align: 'center', bold: true, title: true, shadow: true, maxPx: 28 });
    txt(ctx, '클릭 또는 Space로 즉시 공개', cx, h - 32 * s, 11.5 * s, T.textDim, { align: 'center', maxPx: 14 });
    ctx.restore();
    return;
  }

  const postMs = elapsed - totalBuild;
  const it = anim.item;
  const col = RARITY_COLOR[it.rarity];
  const power = Math.max(1, anim.stages.length);

  const beamCount = 8 + power * 4;
  const beamLen = Math.max(w, h) * 0.62;
  const rot = (now / 1000) * 0.25;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < beamCount; i++) {
    const ang = rot + (Math.PI * 2 * i) / beamCount;
    const spread = 0.055;
    const grad = ctx.createRadialGradient(cx, cy - 20 * s, 10, cx, cy - 20 * s, beamLen);
    grad.addColorStop(0, col);
    grad.addColorStop(0.45, `${col}44`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.globalAlpha = 0.26 + Math.min(0.28, power * 0.045);
    ctx.beginPath();
    ctx.moveTo(cx, cy - 20 * s);
    ctx.lineTo(cx + Math.cos(ang - spread) * beamLen, cy - 20 * s + Math.sin(ang - spread) * beamLen);
    ctx.lineTo(cx + Math.cos(ang + spread) * beamLen, cy - 20 * s + Math.sin(ang + spread) * beamLen);
    ctx.closePath();
    ctx.fill();
  }
  if (postMs < 360) {
    const ft = 1 - postMs / 360;
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = ft * 0.62;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();

  const cardW = Math.min(w - 32, UI.compact ? 420 : Math.round(520 * s));
  const cardH = Math.min(h - 48, UI.compact ? 300 : Math.round(370 * s));
  const card: Rect = { x: Math.round((w - cardW) / 2), y: Math.round((h - cardH) / 2), w: cardW, h: cardH };
  const pop = postMs < 180 ? 0.72 + 0.34 * (postMs / 180) : postMs < 280 ? 1.06 - 0.06 * ((postMs - 180) / 100) : 1;
  ctx.save();
  ctx.translate(cx, h / 2);
  ctx.scale(pop, pop);
  ctx.translate(-cx, -h / 2);

  panel(ctx, card, { tone: 'raised', accent: col, glow: true, s });
  const isz = UI.compact ? 84 : Math.round(112 * s);
  const ic: Rect = { x: Math.round(cx - isz / 2), y: card.y + (UI.compact ? 14 : Math.round(20 * s)), w: isz, h: isz };
  ctx.fillStyle = 'rgba(16,12,9,0.94)';
  roundRect(ctx, ic.x, ic.y, ic.w, ic.h, 8);
  ctx.fill();
  drawItemIcon(ctx, ic, it.baseId, false, 6, it.artifactId);
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.4;
  roundRect(ctx, ic.x + 1, ic.y + 1, ic.w - 2, ic.h - 2, 8);
  ctx.stroke();

  let y = ic.y + ic.h + 10 * s;
  txt(ctx, `[${RARITY_LABEL[it.rarity]}] ${itemTitle(it)}`, cx, y, (UI.compact ? 15 : 18) * s, col, { align: 'center', bold: true, title: true, shadow: true, maxPx: 22 });
  y += fontPx((UI.compact ? 15 : 18) * s, 22) + 8;
  divider(ctx, card.x + 18, y, card.w - 36, col, true);
  y += 10;

  const avail = Math.max(30, card.y + card.h - 40 * s - y);
  drawLineBlock(ctx, itemLines(it), { x: card.x + 18, y, w: card.w - 36, h: avail }, 11.5 * s, {
    first: T.textSub,
    rest: T.text,
    star: T.goldHi,
    boldFirst: true,
    boldRest: true,
  });
  txt(ctx, '창고에 보관됨 · 클릭하거나 Space를 눌러 닫기', cx, card.y + card.h - 18 * s, 11 * s, T.goldHi, { align: 'center', bold: true, baseline: 'middle', maxPx: 14 });
  ctx.restore();
  ctx.restore();
}
