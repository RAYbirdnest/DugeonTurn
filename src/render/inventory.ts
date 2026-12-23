// 인벤토리·루팅 화면. 왼쪽: 컨테이너(상자·시체·더미·창고), 가운데: 가방 6×5 + 안전 주머니 3칸, 오른쪽: 장비 11칸.
// 컨테이너 아이템은 하나씩 차례로 드러나고, 등급이 높을수록 오래 걸리며 연출이 화려하다.
// 아이템은 눌러서(상세·버튼) 다루거나 끌어서 옮긴다. 놓을 자리에 안 맞으면 자동으로 돌려서 맞춘다.
// 작은 터치 화면: [창고·상자 | 가방·장비 전환] 2패널, 상세는 팝업, 더블탭으로 빠른 이동, 끌 때 미리보기를 손가락 위로 띄운다.
import { BAG_COLS, BAG_ROWS, GOLD_POUCH_MAX, LUCK_MAX, PLATE_AGI_PENALTY, PLATE_SPEED_PENALTY_PCT, POCKET_COLS, POCKET_ROWS } from '../sim/constants';
import {
  accessibleContainer,
  bagCapacity,
  bagCount,
  bagDims,
  bagDimsOf,
  SORT_KEYS,
  SORT_LABEL,
  SORT_STATS,
  sortActive,
  sortStatLabel,
  sortSummary,
  stashMaxOfState,
  type ItemCategory,
  type SortSpec,
  EQUIP_SLOT_LABEL,
  EQUIP_SLOTS,
  entryDims,
  autoPlace,
  gridSize,
  pocketAllowed,
  slotsForItem,
  usedCells,
} from '../sim/inventory';
import { canStack, isConsumable, itemBase, itemLines, itemTitle, itemValue, ITEM_BASES, luckDropBonusPct, RARITY_COLOR, stackCount, stackRoom } from '../sim/items';
import { STAT_BASE, STAT_KEYS, STAT_NAMES, statEffects, type StatKey } from '../sim/stats';
import { ARTIFACTS, artifactOf } from '../sim/artifacts';
import { enhanceLevelOf, forgeCraftOfBase, infusionOf } from '../sim/forge';
import { canSealInVoidPouch, hasSealedItem, isVoidPouch, voidPouchOf } from '../sim/voidPouch';
import { JEWEL_SETS } from '../sim/sets';
import { CLASSES } from '../sim/data';
import type { Cmd, EquipSlot, GameState, GridEntry, Item, Rarity } from '../sim/types';
import { drawItemIcon } from './itemImages';
import { fontPx, inRect, MIN_TOUCH, UI, type Rect } from './layout';
import { button, chip, divider, drawLineBlock, fit, font, gradV, hot, meter, panel, roundRect, rowPlate, T, tabs, txt, wrap, type BtnKind } from './theme';

export type InvSel =
  | { where: 'container'; itemId: number }
  | { where: 'bag'; itemId: number }
  | { where: 'pocket'; itemId: number }
  | { where: 'equip'; slot: EquipSlot }
  | null;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  life: number;
  color: string;
  size: number;
}

interface Burst {
  x: number;
  y: number;
  born: number;
  until: number;
  color: string;
  rays: boolean;
}

/** 끌고 있는 아이템 */
interface DragState {
  itemId: number;
  from: 'bag' | 'pocket' | 'container' | 'equip';
  /** 잡은 칸 (아이템 왼쪽 위 기준) */
  grabDx: number;
  grabDy: number;
  w: number;
  h: number;
  rot: boolean;
  /** 놓일 위치(손가락에서 lift만큼 위) */
  px: number;
  py: number;
  /** 터치로 끌 때 미리보기를 손가락 위로 띄우는 거리 */
  lift: number;
}

/** 터치로 끌 때 미리보기를 손가락 위로 띄우는 거리(px) */
export const TOUCH_LIFT = 56;
/** 이 시간 안에 같은 아이템을 두 번 누르면 빠른 이동 */
export const DOUBLE_TAP_MS = 280;

export interface InvUi {
  sel: InvSel;
  page: number;
  /** 이미 드러난 아이템 */
  revealed: Set<number>;
  revealingId: number;
  revealMs: number;
  particles: Particle[];
  bursts: Burst[];
  /** 유니크 등장 시 화면 번쩍임 */
  flashUntil: number;
  press: { x0: number; y0: number; touch: boolean } | null;
  drag: DragState | null;
  /** 작은 화면 오른쪽 패널: 가방(+주머니) 또는 장비 */
  view: 'bag' | 'equip';
  /** 작은 화면: 상세 팝업이 열려 있는지 */
  popup: boolean;
  /** 이 시각이 되면 팝업을 연다 (더블탭을 기다리는 중) */
  popupAt: number;
  /** 창고 정렬 기준 (켠 순서대로). 켜 두면 새 물건이 들어와도 계속 이 기준으로 정렬된다 */
  sort: SortSpec;
  /** 정렬 창이 열려 있는지 */
  sortOpen: boolean;
  /** 창고 종류별 보기 */
  filter: ItemCategory;
  lastTap: { key: string; t: number } | null;
  /** 스탯창 마우스 호버 대상 (PC 툴팁용) */
  hoverStat: StatTipId | null;
  /** 스탯창 클릭·탭 고정 대상 (모바일 툴팁용) */
  pinnedStat: StatTipId | null;
}

export type StatTipId = StatKey | 'luck' | 'hp' | 'armor' | 'power' | 'cost' | 'gearOpts';

export function createInvUi(): InvUi {
  return {
    sel: null,
    page: 0,
    revealed: new Set(),
    revealingId: -1,
    revealMs: 0,
    particles: [],
    bursts: [],
    flashUntil: 0,
    press: null,
    drag: null,
    view: 'bag',
    popup: false,
    popupAt: 0,
    sort: { keys: [], stat: null },
    sortOpen: false,
    filter: 'all',
    lastTap: null,
    hoverStat: null,
    pinnedStat: null,
  };
}

/** 작은 화면에서 상세 팝업이 보이는지 */
function popupOpen(ui: InvUi): boolean {
  return ui.popup && ui.sel !== null;
}

export function closePopup(ui: InvUi): void {
  ui.popup = false;
  ui.popupAt = 0;
}

/** 공동 루팅 등으로 선택·끌기 중이던 아이템이 사라졌으면 즉시 선택과 팝업을 정리한다 */
function pruneMissingSel(state: GameState, ui: InvUi): void {
  if (ui.sel !== null && selectedItem(state, ui.sel) === null) {
    ui.sel = null;
    closePopup(ui);
  }
  if (ui.drag !== null && ui.drag.from === 'container') {
    const dragId = ui.drag.itemId;
    const c = accessibleContainer(state);
    if (c === undefined || !c.items.some((it) => it.id === dragId)) ui.drag = null;
  }
}

/** 등급별로 드러나는 데 걸리는 시간 */
export const REVEAL_MS: Record<Rarity, number> = {
  plain: 260,
  common: 380,
  uncommon: 560,
  rare: 820,
  legendary: 1150,
  unique: 1450,
  named: 1550,
  artifact: 1850,
};

// ---- 배치 ------------------------------------------------------------------

export interface InvLayout {
  s: number;
  /** 작은 화면 2패널 배치 */
  compact: boolean;
  /** 작은 화면: 가방/장비 전환 탭과 상세 팝업 닫기 */
  tabBag: Rect | null;
  tabEquip: Rect | null;
  popupClose: Rect | null;
  /** 작은 화면: 가방 오른쪽 아래 요약 칸 */
  summary: Rect | null;
  close: Rect;
  container: Rect;
  takeAll: Rect;
  /** 창고 정렬 버튼 (로비) */
  sort: Rect;
  /** 창고 종류별 보기 칩 (CATEGORIES 순서) */
  filters: Rect[];
  /** 창고일 때 목록 시작 y와 한 쪽 줄 수 (칩 줄만큼 내려간다) */
  stashRowsTop: number;
  stashRowsPerPage: number;
  /** 가방 정리 버튼 */
  tidy: Rect;
  pagePrev: Rect;
  pageNext: Rect;
  rowsPerPage: number;
  rowH: number;
  rowsTop: number;
  bag: Rect;
  pocket: Rect;
  cell: number;
  equip: Record<EquipSlot, Rect>;
  stats: Rect;
  detail: Rect;
  actions: Rect[];
}

/** 화면 밖 (작은 화면에서 지금 안 보이는 패널) */
const OFF: Rect = { x: -9999, y: -9999, w: 0, h: 0 };

/**
 * 작은 화면: 왼쪽 창고·상자 목록, 오른쪽은 [가방+주머니] 또는 [장비+능력치]를 탭으로 바꿔 본다.
 * 칸은 화면 높이에 맞춰 최대한 키우고(44px 이상 목표), 상세는 가운데 팝업으로 띄운다.
 */
function compactLayout(w: number, h: number, top: number, view: 'bag' | 'equip', dims: readonly [number, number]): InvLayout {
  const [bc, br] = dims;
  const pad = 8;
  const cw = Math.round(Math.max(210, Math.min(320, w * 0.32)));
  const container = { x: pad, y: top + pad, w: cw, h: h - top - pad * 2 };
  const rx = container.x + cw + pad * 1.5;
  const rw = w - pad - rx;
  const tabW = Math.min(120, (rw - MIN_TOUCH - pad * 2) / 2);
  const tabBag = { x: rx, y: top + pad, w: tabW, h: MIN_TOUCH };
  const tabEquip = { x: rx + tabW + 6, y: top + pad, w: tabW, h: MIN_TOUCH };
  const close = { x: w - pad - MIN_TOUCH, y: top + pad, w: MIN_TOUCH, h: MIN_TOUCH };
  const gridY = top + pad + MIN_TOUCH + 8 + 20;
  const availH = h - pad - gridY;
  const gap = 12;
  // 큰 가방은 주머니를 아래로 내리는 편이 칸이 더 크면 아래로
  const sideCell = Math.floor(Math.min((rw - gap) / (bc + POCKET_COLS), availH / br));
  const belowCell = Math.floor(Math.min(rw / bc, (availH - 26) / (br + POCKET_ROWS)));
  const below = belowCell > sideCell;
  const cell = below ? belowCell : sideCell;
  const s = Math.max(1, Math.min(1.25, cell / 46));
  const showBag = view === 'bag';
  const bag = showBag ? { x: rx, y: gridY, w: cell * bc, h: cell * br } : OFF;
  // v1.4: 안전 주머니는 없어졌다 (공허 주머니가 대신한다). 그 자리는 요약 칸이 쓴다
  const pocket = OFF;
  const summary = !showBag
    ? null
    : below
      ? { x: rx, y: gridY + cell * br + 8, w: rw, h: Math.max(cell * POCKET_ROWS, availH - cell * br - 8) }
      : { x: rx + cell * bc + gap, y: gridY, w: cell * POCKET_COLS, h: availH };
  // 장비: 3열 × 4줄 + 오른쪽 능력치
  const equip = {} as Record<EquipSlot, Rect>;
  const statsW = Math.max(150, Math.round(rw * 0.28));
  const slotGap = 6;
  const slotW = (rw - statsW - slotGap * 3) / 3;
  const slotH = Math.max(MIN_TOUCH, Math.min(64, (availH - slotGap * 3) / 4));
  const cols: EquipSlot[][] = [
    ['main', 'sub', 'ring1', 'ring2'],
    ['head', 'chest', 'legs', 'feet'],
    ['hands', 'cloak', 'neck', 'bag'],
  ];
  cols.forEach((col, ci) =>
    col.forEach((slot, ri) => {
      equip[slot] = view === 'equip' ? { x: rx + ci * (slotW + slotGap), y: gridY + ri * (slotH + slotGap), w: slotW, h: slotH } : OFF;
    }),
  );
  const pouchH = Math.min(46, Math.max(MIN_TOUCH, slotH * 0.85));
  equip.pouch = view === 'equip' ? { x: rx + 3 * (slotW + slotGap) + 4, y: gridY, w: statsW - 4, h: pouchH } : OFF;
  const stats = view === 'equip' ? { x: rx + 3 * (slotW + slotGap) + 4, y: gridY + pouchH + 6, w: statsW - 4, h: Math.max(60, availH - pouchH - 6) } : OFF;
  // 상세 팝업 (화면 가운데)
  const pw = Math.min(540, w - 32);
  const ph = Math.min(h - top - 16, 250);
  const detail = { x: (w - pw) / 2, y: Math.max(top + 8, (h - ph) / 2), w: pw, h: ph };
  const bh = MIN_TOUCH + 4;
  const bw = (pw - pad * 5) / 4;
  const actions: Rect[] = [];
  for (let i = 0; i < 4; i++) actions.push({ x: detail.x + pad + i * (bw + pad), y: detail.y + detail.h - pad - bh, w: bw, h: bh });
  const rowH = 52;
  const headH = 54;
  const rowsTop = container.y + headH;
  const rowsPerPage = Math.max(1, Math.floor((container.h - headH - MIN_TOUCH - 12) / rowH));
  // 창고 종류 칩(전체·무기…)은 정렬과 겹쳐서 없앴다 [2026-12-13 QA]
  const filters: Rect[] = [];
  const stashRowsTop = rowsTop;
  const stashRowsPerPage = rowsPerPage;
  const tidyX = tabEquip.x + tabEquip.w + 8;
  const tidy = showBag && close.x - 8 - tidyX >= 76 ? { x: tidyX, y: top + pad, w: Math.min(96, close.x - 8 - tidyX), h: MIN_TOUCH } : OFF;
  return {
    filters,
    stashRowsTop,
    stashRowsPerPage,
    tidy,
    s,
    compact: true,
    tabBag,
    tabEquip,
    popupClose: { x: detail.x + detail.w - MIN_TOUCH - 4, y: detail.y + 4, w: MIN_TOUCH, h: MIN_TOUCH },
    summary,
    close,
    container,
    takeAll: { x: container.x + container.w - 6 - 100, y: container.y + 5, w: 100, h: MIN_TOUCH },
    sort: { x: container.x + container.w - 6 - 100 - 6 - 88, y: container.y + 5, w: 88, h: MIN_TOUCH },
    pagePrev: { x: container.x + 6, y: container.y + container.h - 6 - MIN_TOUCH, w: 64, h: MIN_TOUCH },
    pageNext: { x: container.x + container.w - 6 - 64, y: container.y + container.h - 6 - MIN_TOUCH, w: 64, h: MIN_TOUCH },
    rowsPerPage,
    rowH,
    rowsTop,
    bag,
    pocket,
    cell,
    equip,
    stats,
    detail,
    actions,
  };
}

/** top: 위쪽에 비워 둘 높이 (로비 탭 줄) · view: 작은 화면에서 오른쪽 패널에 보여 줄 것 */
export function invLayout(w: number, h: number, top = 0, view: 'bag' | 'equip' = 'bag', dims: readonly [number, number] = [BAG_COLS, BAG_ROWS]): InvLayout {
  if (UI.compact) return compactLayout(w, h, top, view, dims);
  const [bc, br] = dims;
  const s = Math.max(0.55, Math.min(1.08, Math.min(w / 1180, (h - top) / 700)));
  const stageW = Math.min(w, Math.round(1420 * s));
  const ox = Math.round((w - stageW) / 2);
  const stageR = ox + stageW;
  const pad = 14 * s;
  const headerH = 36 * s;
  const cy = top + pad + headerH;
  const container = { x: ox + pad, y: cy, w: 308 * s, h: h - pad - cy };
  const midX = container.x + container.w + pad * 1.5;
  // 큰 가방은 칸을 줄여서 오른쪽 장비 칸(최소 220)과 아래 상세 칸을 남긴다
  const detailTop = h - pad - 150 * s;
  const cell = Math.min(46 * s, (stageR - pad - midX - pad * 1.5 - 220 * s) / bc, (detailTop - (cy + 22 * s) - 34 * s - 8 * s) / (br + POCKET_ROWS));
  const bag = { x: midX, y: cy + 22 * s, w: cell * bc, h: cell * br };
  const pocket = OFF;
  const rightX = bag.x + bag.w + pad * 1.5;
  const rightW = Math.max(220 * s, stageR - pad - rightX);
  const detail = { x: midX, y: h - pad - 148 * s, w: stageR - pad - midX, h: 148 * s };
  const slotW = (rightW - 8 * s) / 2;
  const y0 = cy + 22 * s;
  const slotGapY = 5 * s;
  const pouchH = Math.max(26 * s, 30 * s);
  const slotH = Math.max(29 * s, Math.min(36 * s, (detail.y - y0 - 132 * s - pouchH - 6 * slotGapY) / 6));
  const colA: EquipSlot[] = ['main', 'sub', 'ring1', 'ring2', 'neck', 'cloak'];
  const colB: EquipSlot[] = ['head', 'chest', 'legs', 'feet', 'hands', 'bag'];
  const equip = {} as Record<EquipSlot, Rect>;
  colA.forEach((slot, i) => (equip[slot] = { x: rightX, y: y0 + i * (slotH + slotGapY), w: slotW, h: slotH }));
  colB.forEach((slot, i) => (equip[slot] = { x: rightX + slotW + 8 * s, y: y0 + i * (slotH + slotGapY), w: slotW, h: slotH }));
  const pouchY = y0 + 6 * (slotH + slotGapY);
  equip.pouch = { x: rightX, y: pouchY, w: rightW, h: pouchH };
  const statsY = pouchY + pouchH + 6 * s;
  const stats = { x: rightX, y: statsY, w: rightW, h: Math.max(118 * s, detail.y - statsY - 8 * s) };
  const bw = 132 * s;
  const bh = 38 * s;
  const actions: Rect[] = [];
  for (let i = 0; i < 4; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    actions.push({ x: detail.x + detail.w - (bw * 2 + 18 * s) + col * (bw + 8 * s), y: detail.y + 14 * s + row * (bh + 10 * s), w: bw, h: bh });
  }
  const rowH = 44 * s;
  const rowsTop = container.y + 44 * s;
  const rowsPerPage = Math.max(1, Math.floor((container.h - 44 * s - 40 * s) / rowH));
  // 창고 종류 칩은 없앴다 [2026-12-13 QA]
  const filters: Rect[] = [];
  const stashRowsTop = rowsTop;
  const stashRowsPerPage = rowsPerPage;
  const tidy = { x: bag.x + bag.w - 74 * s, y: bag.y - 25 * s, w: 74 * s, h: 22 * s };
  return {
    filters,
    stashRowsTop,
    stashRowsPerPage,
    tidy,
    s,
    compact: false,
    tabBag: null,
    tabEquip: null,
    popupClose: null,
    summary: null,
    close: { x: stageR - pad - 46 * s, y: top + pad, w: 46 * s, h: 32 * s },
    container,
    takeAll: { x: container.x + container.w - 118 * s, y: container.y + 6 * s, w: 110 * s, h: 28 * s },
    sort: { x: container.x + container.w - 118 * s - 98 * s, y: container.y + 6 * s, w: 92 * s, h: 28 * s },
    pagePrev: { x: container.x + 8 * s, y: container.y + container.h - 34 * s, w: 70 * s, h: 28 * s },
    pageNext: { x: container.x + container.w - 78 * s, y: container.y + container.h - 34 * s, w: 70 * s, h: 28 * s },
    rowsPerPage,
    rowH,
    rowsTop,
    bag,
    pocket,
    cell,
    equip,
    stats,
    detail,
    actions,
  };
}

function rowRect(L: InvLayout, i: number, stash = false): Rect {
  const inset = L.compact ? 6 : 8 * L.s;
  return { x: L.container.x + inset, y: (stash ? L.stashRowsTop : L.rowsTop) + i * L.rowH, w: L.container.w - inset * 2, h: L.rowH - 6 * L.s };
}

function perPage(L: InvLayout, stash: boolean): number {
  return stash ? L.stashRowsPerPage : L.rowsPerPage;
}

/** 컨테이너 목록에 보이는 것 (창고 종류 칩은 없앴다: 정렬로 모아 본다) */
export function visibleItems(c: { kind: string; items: readonly Item[] }, _ui: InvUi): readonly Item[] {
  return c.items;
}

/** 창고 '모두 넣기'로 옮길 가방 물건 수 (소모품은 다음 판 준비물이라 남긴다) */
export function storableCount(state: GameState): number {
  return state.phase === 'lobby' ? state.bag.filter((e) => !isConsumable(e.item)).length : 0;
}

function entryRect(grid: Rect, cell: number, e: GridEntry): Rect {
  const [w, h] = entryDims(e);
  return { x: grid.x + e.x * cell + 2, y: grid.y + e.y * cell + 2, w: w * cell - 4, h: h * cell - 4 };
}

// ---- 선택과 행동 --------------------------------------------------------------

export function selectedItem(state: GameState, sel: InvSel): Item | null {
  if (sel === null) return null;
  switch (sel.where) {
    case 'container':
      return accessibleContainer(state)?.items.find((it) => it.id === sel.itemId) ?? null;
    case 'bag':
      return state.bag.find((e) => e.item.id === sel.itemId)?.item ?? null;
    case 'pocket':
      return state.pocket.find((e) => e.item.id === sel.itemId)?.item ?? null;
    case 'equip':
      return state.equipment[sel.slot];
  }
}

export interface InvAction {
  label: string;
  cmd: Exclude<Cmd, null>;
  danger?: boolean;
}

function equipActions(state: GameState, item: Item): InvAction[] {
  const out: InvAction[] = [];
  const slots = slotsForItem(state, item);
  if (slots.includes('main')) out.push({ label: '주무기로 장착', cmd: { kind: 'equip', itemId: item.id, slot: 'main' } });
  if (slots.includes('sub')) out.push({ label: '보조무기로 장착', cmd: { kind: 'equip', itemId: item.id, slot: 'sub' } });
  if (slots.includes('ring1')) {
    const slot: EquipSlot = state.equipment.ring1 === null ? 'ring1' : state.equipment.ring2 === null ? 'ring2' : 'ring1';
    out.push({ label: '장착', cmd: { kind: 'equip', itemId: item.id, slot } });
  } else if (slots.length === 1 && slots[0] !== 'sub') {
    out.push({ label: '장착', cmd: { kind: 'equip', itemId: item.id, slot: slots[0] } });
  }
  return out;
}

/** 대상 아이템을 봉인할 수 있는 가방 속 가장 작은 빈 공허 주머니를 찾는다 */
function findBestEmptyVoidPouch(state: GameState, item: Item): Item | null {
  if (state.phase !== 'explore') return null;
  if (isVoidPouch(item) || item.baseId === 'goldPouch' || item.baseId === 'dungeonGold') return null;
  const b = itemBase(item);
  let best: Item | null = null;
  let bestMax = 999;
  for (const e of state.bag) {
    const p = e.item;
    const def = voidPouchOf(p.baseId);
    if (def === null) continue;
    if (canSealInVoidPouch(p, item, b.w, b.h).ok && def.maxCells < bestMax) {
      best = p;
      bestMax = def.maxCells;
    }
  }
  return best;
}

export function actionsFor(state: GameState, ui: InvUi): InvAction[] {
  const sel = ui.sel;
  const item = selectedItem(state, sel);
  if (sel === null || item === null) return [];
  const lobby = state.phase === 'lobby';
  const dropLabel = lobby ? '창고에 넣기' : '버리기';
  const out: InvAction[] = [];
  switch (sel.where) {
    case 'container': {
      const c = accessibleContainer(state);
      if (c === undefined || !ui.revealed.has(item.id)) return out;
      out.push({ label: lobby ? '가방으로 꺼내기' : '가져가기', cmd: { kind: 'take', containerId: c.id, itemId: item.id } });
      if (lobby && hasSealedItem(item)) out.push({ label: '봉인 꺼내기', cmd: { kind: 'unsealVoid', pouchId: item.id } });
      const vpC = findBestEmptyVoidPouch(state, item);
      if (vpC !== null) out.push({ label: '공허 봉인', cmd: { kind: 'sealVoid', itemId: item.id, pouchId: vpC.id } });
      if (isConsumable(item) && stackCount(item) > 1) out.push({ label: '나누기', cmd: { kind: 'split', itemId: item.id, count: Math.floor(stackCount(item) / 2) } });
      out.push(...equipActions(state, item));
      return out.slice(0, 4);
    }
    case 'bag': {
      if (item.baseId === 'goldPouch') return out;
      if (hasSealedItem(item)) out.push({ label: '봉인 꺼내기', cmd: { kind: 'unsealVoid', pouchId: item.id } });
      if (!lobby && item.baseId === 'potion') out.push({ label: '사용', cmd: { kind: 'item', item: 'potion' } });
      out.push(...equipActions(state, item));
      const vpB = findBestEmptyVoidPouch(state, item);
      if (vpB !== null) out.push({ label: '공허 봉인', cmd: { kind: 'sealVoid', itemId: item.id, pouchId: vpB.id } });
      if (isConsumable(item) && item.baseId !== 'dungeonGold' && stackCount(item) > 1) out.push({ label: '나누기', cmd: { kind: 'split', itemId: item.id, count: Math.floor(stackCount(item) / 2) } });
      if (pocketAllowed(item)) out.push({ label: '주머니에 넣기', cmd: { kind: 'pocket', itemId: item.id } });
      out.push({ label: dropLabel, cmd: { kind: 'drop', itemId: item.id }, danger: !lobby });
      return out.slice(0, 4);
    }
    case 'pocket': {
      out.push({ label: '가방으로', cmd: { kind: 'unpocket', itemId: item.id } });
      const vpP = findBestEmptyVoidPouch(state, item);
      if (vpP !== null) out.push({ label: '공허 봉인', cmd: { kind: 'sealVoid', itemId: item.id, pouchId: vpP.id } });
      out.push({ label: dropLabel, cmd: { kind: 'drop', itemId: item.id }, danger: !lobby });
      return out;
    }
    case 'equip':
      if (sel.slot === 'pouch') return out;
      if ((sel.slot === 'main' || sel.slot === 'sub') && state.hero.classId !== 'ranger' && !lobby) return out;
      out.push({ label: '해제', cmd: { kind: 'unequip', slot: sel.slot } });
      out.push({ label: dropLabel, cmd: { kind: 'drop', itemId: item.id }, danger: !lobby });
      return out;
  }
}

/** 발밑 컨테이너에서 이미 드러난 아이템을 모두 가져가는 명령들 */
export function takeAllCmds(state: GameState, ui: InvUi): Exclude<Cmd, null>[] {
  const c = accessibleContainer(state);
  if (c === undefined) return [];
  return visibleItems(c, ui)
    .filter((it) => ui.revealed.has(it.id))
    .map((it) => ({ kind: 'take', containerId: c.id, itemId: it.id }));
}

// ---- 드러내기와 연출 -----------------------------------------------------------

/** 매 프레임: 컨테이너의 다음 아이템을 살펴보고, 다 살펴보면 등급에 맞는 연출을 낸다 */
export function updateReveal(state: GameState, ui: InvUi, dtMs: number, w: number, h: number, top: number, nowMs: number): void {
  for (const e of state.bag) ui.revealed.add(e.item.id);
  for (const e of state.pocket) ui.revealed.add(e.item.id);
  for (const s of EQUIP_SLOTS) {
    const it = state.equipment[s];
    if (it !== null) ui.revealed.add(it.id);
  }
  const c = accessibleContainer(state);
  if (c === undefined) {
    ui.revealingId = -1;
    return;
  }
  const next = c.items.find((it) => !ui.revealed.has(it.id));
  if (next === undefined) {
    ui.revealingId = -1;
    return;
  }
  const L = invLayout(w, h, top, ui.view, bagDims(state));
  const idx = c.items.indexOf(next);
  if (ui.revealingId !== next.id) {
    ui.revealingId = next.id;
    ui.revealMs = 0;
    ui.page = Math.floor(idx / L.rowsPerPage);
  }
  ui.revealMs += dtMs;
  if (ui.revealMs < REVEAL_MS[next.rarity]) return;
  ui.revealed.add(next.id);
  ui.revealingId = -1;
  const r = rowRect(L, idx - ui.page * L.rowsPerPage);
  spawnRevealFx(ui, next.rarity, r.x + 26 * L.s, r.y + r.h / 2, nowMs, L.s);
}

/** 등급별 등장 연출 (8등급: 흔함 초록 · 희귀 파랑 · 매우 희귀 보라 · 전설적 주황 · 유일한 금빛 · 네임드 보라 특수 · 유물 진홍 폭풍) */
export function spawnRevealFx(ui: InvUi, rarity: Rarity, x: number, y: number, now: number, s: number): void {
  const add = (n: number, colors: readonly string[], speed: number, life: number, size: number): void => {
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + Math.random() * 0.4;
      const v = speed * (0.4 + Math.random() * 0.8);
      ui.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.4, born: now, life: life * (0.7 + Math.random() * 0.5), color: colors[i % colors.length], size: size * (0.6 + Math.random() * 0.8) * s });
    }
  };
  switch (rarity) {
    case 'plain':
      return;
    case 'common':
      add(8, ['#5fd16a', '#b6f5bb'], 125 * s, 520, 2.8);
      return;
    case 'uncommon':
      add(16, ['#5aa0ff', '#b8d8ff'], 175 * s, 720, 3.4);
      ui.bursts.push({ x, y, born: now, until: now + 520, color: '#5aa0ff', rays: false });
      return;
    case 'rare':
      add(24, ['#b978ff', '#e4c2ff', '#ffffff'], 220 * s, 900, 4);
      ui.bursts.push({ x, y, born: now, until: now + 760, color: '#b978ff', rays: false });
      return;
    case 'legendary':
      add(34, ['#ff9838', '#ffc46a', '#fff0c4'], 260 * s, 1100, 4.4);
      ui.bursts.push({ x, y, born: now, until: now + 1100, color: '#ff9838', rays: true });
      return;
    case 'unique':
      add(46, ['#ffd24a', '#fff3c4', '#ffb347'], 310 * s, 1350, 5);
      ui.bursts.push({ x, y, born: now, until: now + 1600, color: '#ffd24a', rays: true });
      ui.flashUntil = now + 260;
      return;
    case 'named':
      add(52, ['#d470ff', '#ff8af0', '#ffffff', '#9848ff'], 330 * s, 1500, 5.2);
      ui.bursts.push({ x, y, born: now, until: now + 1850, color: '#d470ff', rays: true });
      ui.flashUntil = now + 320;
      return;
    case 'artifact':
      add(64, ['#ff4a5a', '#ff984a', '#ffd24a', '#ffffff'], 360 * s, 1650, 5.6);
      ui.bursts.push({ x, y, born: now, until: now + 2100, color: '#ff4a5a', rays: true });
      ui.flashUntil = now + 420;
      return;
  }
}

// ---- 그리기 ----------------------------------------------------------------

function text(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', bold = false, baseline: CanvasTextBaseline = 'top', maxPx?: number): void {
  txt(ctx, str, x, y, size, color, { align, bold, baseline, maxPx });
}

export function drawButton(ctx: CanvasRenderingContext2D, r: Rect, label: string, s: number, kind: BtnKind = 'normal', disabled = false): void {
  button(ctx, r, label, { s, kind, disabled });
}

/** 고등급 아이템 위를 지나가는 대각선 광택 */
export function drawShine(ctx: CanvasRenderingContext2D, r: Rect, now: number, rgbaMid = 'rgba(255,230,150,0.35)'): void {
  const t = (now % 1800) / 1800;
  const x = r.x - r.w + t * r.w * 3;
  const g = ctx.createLinearGradient(x - 30, r.y, x + 30, r.y + r.h);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.5, rgbaMid);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();
  ctx.fillStyle = g;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.restore();
}

/** 네임드 등급 전용 보라색 특수 이펙트 (이중 보라 맥박 오라 · 사선 빛결 · 모서리 별빛) */
export function drawNamedAura(ctx: CanvasRenderingContext2D, r: Rect, now: number): void {
  const pulse = 0.55 + 0.45 * Math.sin(now / 260);
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();
  const rg = ctx.createRadialGradient(r.x + r.w * 0.5, r.y + r.h * 0.5, 2, r.x + r.w * 0.5, r.y + r.h * 0.5, Math.max(r.w, r.h) * 0.72);
  rg.addColorStop(0, `rgba(212,112,255,${0.2 + 0.14 * pulse})`);
  rg.addColorStop(1, 'rgba(130,40,210,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  drawShine(ctx, r, now * 1.15, 'rgba(232,164,255,0.42)');
  ctx.strokeStyle = `rgba(232,158,255,${0.45 + 0.4 * pulse})`;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(r.x + 2.5, r.y + 2.5, Math.max(0, r.w - 5), Math.max(0, r.h - 5));
  // 모서리 반짝이는 별빛
  const sp = 0.45 + 0.55 * Math.sin(now / 180 + r.x * 0.05);
  ctx.globalAlpha = sp;
  ctx.fillStyle = '#f8d8ff';
  const sx = r.x + r.w - 8;
  const sy = r.y + 8;
  ctx.fillRect(sx - 3, sy - 0.8, 6, 1.6);
  ctx.fillRect(sx - 0.8, sy - 3, 1.6, 6);
  ctx.restore();
}

/** 등급별 카드/타일 특수 광택 (전설적 · 유일한 · 유물 · 네임드) */
export function drawRarityFx(ctx: CanvasRenderingContext2D, r: Rect, rarity: Rarity, now: number): void {
  if (rarity === 'named') {
    drawNamedAura(ctx, r, now);
  } else if (rarity === 'artifact') {
    drawShine(ctx, r, now * 1.25, 'rgba(255,120,130,0.44)');
    const p = 0.5 + 0.5 * Math.sin(now / 210);
    ctx.save();
    ctx.strokeStyle = `rgba(255,90,104,${0.4 + 0.45 * p})`;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(r.x + 2, r.y + 2, Math.max(0, r.w - 4), Math.max(0, r.h - 4));
    ctx.restore();
  } else if (rarity === 'unique') {
    drawShine(ctx, r, now, 'rgba(255,230,150,0.38)');
  } else if (rarity === 'legendary') {
    drawShine(ctx, r, now * 0.8, 'rgba(255,184,96,0.28)');
  }
}

const tileGlowCache = new Map<string, HTMLCanvasElement>();

function tileGlowTex(fill0: string): HTMLCanvasElement | null {
  const hit = tileGlowCache.get(fill0);
  if (hit !== undefined) return hit;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (g === null) return null;
  const rg = g.createRadialGradient(32, 42, 2, 32, 42, 44);
  rg.addColorStop(0, fill0);
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 64, 64);
  if (tileGlowCache.size >= 32) tileGlowCache.clear();
  tileGlowCache.set(fill0, c);
  return c;
}

/** 가방 칸의 아이템: 등급색 테두리 + 칸 비율 맞춤형 손그림 일러스트, 레어 이상은 안쪽 빛, 소모품은 개수 */
function drawItemTile(ctx: CanvasRenderingContext2D, r: Rect, item: Item, selected: boolean, s: number, now: number, alpha = 1, rot = false): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  const isGoldItem = item.baseId === 'goldPouch' || item.baseId === 'dungeonGold';
  const isVoid = isVoidPouch(item);
  const sealedIt = isVoid && item.sealed !== null && item.sealed !== undefined ? item.sealed : null;
  const color = isGoldItem ? '#f6dc96' : sealedIt !== null ? '#d49eff' : RARITY_COLOR[item.rarity];
  ctx.fillStyle = gradV(ctx, r.y, r.h, isGoldItem ? '#3b2e16' : isVoid ? '#2d1d42' : '#2e261d', isGoldItem ? '#1e160a' : isVoid ? '#160d24' : '#17130e');
  roundRect(ctx, r.x, r.y, r.w, r.h, 3);
  ctx.fill();
  // 등급색 바닥 빛 (64×64 오프스크린 텍스처 캐시)
  const glowCol = isGoldItem ? 'rgba(246,220,150,0.22)' : isVoid ? 'rgba(184,116,255,0.28)' : item.rarity === 'plain' ? 'rgba(200,190,170,0.08)' : `${color}40`;
  const glowTex = tileGlowTex(glowCol);
  if (glowTex !== null) ctx.drawImage(glowTex, r.x, r.y, r.w, r.h);
  drawRarityFx(ctx, r, item.rarity, now);
  ctx.strokeStyle = color;
  ctx.lineWidth = selected ? 2.5 : item.rarity === 'artifact' || item.rarity === 'named' ? 1.8 : 1.3;
  roundRect(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 3);
  ctx.stroke();
  if (item.rarity === 'rare' || item.rarity === 'legendary' || item.rarity === 'unique' || item.rarity === 'named' || item.rarity === 'artifact') {
    // 레어 이상: shadowBlur 대신 얇은 안쪽 선 + 반투명 바깥 선 (칸마다 매 프레임 그려서 흐림은 모바일에서 무겁다)
    ctx.lineWidth = 1;
    ctx.globalAlpha = alpha * 0.6;
    ctx.strokeRect(r.x + 3.5, r.y + 3.5, r.w - 7, r.h - 7);
    ctx.globalAlpha = alpha * 0.3;
    ctx.lineWidth = 4;
    ctx.strokeRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4);
    ctx.globalAlpha = alpha;
  }
  const drewIcon = drawItemIcon(ctx, r, item.baseId, rot, Math.max(2, 3 * s), item.artifactId);
  const name = sealedIt !== null ? (artifactOf(sealedIt)?.short ?? itemBase(sealedIt).short) : (artifactOf(item)?.short ?? itemBase(item).short);
  const nameColor = sealedIt !== null ? RARITY_COLOR[sealedIt.rarity] : color;
  if (drewIcon) {
    const stripH = Math.max(11, Math.min(16 * s, r.h * 0.34));
    ctx.fillStyle = 'rgba(10,8,6,0.68)';
    ctx.fillRect(r.x + 1, r.y + r.h - stripH - 1, r.w - 2, stripH);
    const lblMax = Math.max(8, Math.floor(stripH * 0.8));
    const lblSz = Math.min(10.5 * s, (r.w / Math.max(2, name.length)) * 1.5);
    text(ctx, fit(ctx, name, Math.max(8, r.w - 4), lblSz, true, false, lblMax), r.x + r.w / 2, r.y + r.h - stripH / 2 - 0.5, lblSz, nameColor, 'center', true, 'middle', lblMax);
    if (sealedIt !== null) {
      ctx.fillStyle = 'rgba(34,14,56,0.86)';
      ctx.fillRect(r.x + 1, r.y + 1, Math.min(r.w - 2, 28 * s), Math.max(11, 13 * s));
      text(ctx, '봉인', r.x + 3, r.y + 2, 9 * s, '#e8c4ff', 'left', true, 'top', Math.max(8, Math.floor(r.h * 0.3)));
    } else if (item.baseId === 'goldPouch' || item.baseId === 'dungeonGold') {
      const gLabel = item.baseId === 'goldPouch' ? `${stackCount(item)}/${GOLD_POUCH_MAX}` : `${stackCount(item)}G`;
      ctx.fillStyle = 'rgba(10,8,6,0.72)';
      ctx.fillRect(r.x + 1, r.y + 1, r.w - 2, Math.max(11, 13 * s));
      text(ctx, gLabel, r.x + r.w - 3, r.y + 2, 9 * s, T.goldHi, 'right', true, 'top', Math.max(8, Math.floor(r.h * 0.3)));
    } else if (isConsumable(item)) {
      text(ctx, `×${stackCount(item)}`, r.x + r.w - 3, r.y + 2, 10.5 * s, T.goldHi, 'right', true, 'top', Math.max(8, Math.floor(r.h * 0.32)));
    } else if (enhanceLevelOf(item) > 0) {
      const enh = enhanceLevelOf(item);
      const inf = infusionOf(item);
      const tag = `${inf !== null ? '◈' : ''}+${enh}`;
      ctx.fillStyle = 'rgba(10,8,6,0.78)';
      ctx.fillRect(r.x + 1, r.y + 1, Math.min(r.w - 2, (inf !== null ? 32 : 24) * s), Math.max(11, 13 * s));
      text(ctx, tag, r.x + 3, r.y + 2, 9.5 * s, inf !== null ? inf.color : T.goldHi, 'left', true, 'top', Math.max(8, Math.floor(r.h * 0.3)));
    }
  } else {
    const tileMax = Math.max(8, Math.floor(Math.min(r.h * 0.45, 16)));
    const tileSz = Math.min(12 * s, (r.w / Math.max(2, name.length)) * 1.6);
    text(ctx, fit(ctx, name, Math.max(8, r.w - 4), tileSz, true, false, tileMax), r.x + r.w / 2, r.y + r.h / 2 + 1, tileSz, color, 'center', true, 'middle', tileMax);
    if (item.baseId === 'goldPouch' || item.baseId === 'dungeonGold') {
      const gLabel = item.baseId === 'goldPouch' ? `${stackCount(item)}/${GOLD_POUCH_MAX}` : `${stackCount(item)}G`;
      text(ctx, gLabel, r.x + r.w - 3, r.y + r.h - 2, 9.5 * s, T.goldHi, 'right', true, 'bottom', Math.max(8, Math.floor(r.h * 0.32)));
    } else if (isConsumable(item)) {
      text(ctx, `×${stackCount(item)}`, r.x + r.w - 3, r.y + r.h - 2, 11 * s, T.goldHi, 'right', true, 'bottom', Math.max(8, Math.floor(r.h * 0.35)));
    }
  }
  if (selected) {
    ctx.strokeStyle = T.goldHi;
    ctx.lineWidth = 2;
    roundRect(ctx, r.x - 2.5, r.y - 2.5, r.w + 5, r.h + 5, 4);
    ctx.stroke();
  }
  ctx.restore();
}

/** 칸 격자: 움푹한 바탕에 칸마다 얕은 홈 */
function drawGrid(ctx: CanvasRenderingContext2D, grid: Rect, cols: number, rows: number, cell: number, accent?: string): void {
  panel(ctx, { x: grid.x - 4, y: grid.y - 4, w: grid.w + 8, h: grid.h + 8 }, { tone: 'inset', accent });
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const cx = grid.x + x * cell;
      const cy = grid.y + y * cell;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(cx + 1, cy + 1, cell - 2, cell - 2);
      ctx.fillStyle = 'rgba(255,226,170,0.035)';
      ctx.fillRect(cx + 1, cy + cell - 2, cell - 2, 1);
      ctx.strokeStyle = 'rgba(110,86,58,0.22)';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx + 0.5, cy + 0.5, cell - 1, cell - 1);
    }
  }
}

/** 격자 위 제목 (명조 + 금빛) */
function gridLabel(ctx: CanvasRenderingContext2D, x: number, y: number, title: string, note: string, s: number, color: string = T.goldHi): void {
  txt(ctx, title, x, y, 13 * s, color, { bold: true, title: true });
  if (note !== '') {
    ctx.font = font(13 * s, true, true);
    txt(ctx, note, x + ctx.measureText(title).width + 10 * s, y + 1 * s, 11 * s, T.textDim);
  }
}

export function drawInventory(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, ui: InvUi, now: number, top = 0): void {
  pruneMissingSel(state, ui);
  // 더블탭을 기다리던 팝업을 연다
  if (ui.popupAt > 0 && now >= ui.popupAt) {
    ui.popupAt = 0;
    ui.popup = ui.sel !== null;
  }
  const L = invLayout(w, h, top, ui.view, bagDims(state));
  const s = L.s;
  const lobby = state.phase === 'lobby';
  // 로비는 석벽 바탕이 비치게, 던전은 화면을 어둡게 덮는다
  ctx.fillStyle = lobby ? 'rgba(0,0,0,0.28)' : 'rgba(8,6,4,0.9)';
  ctx.fillRect(0, top, w, h - top);

  if (!L.compact) {
    txt(ctx, lobby ? '창고와 장비' : '인벤토리', 14 * s, top + 12 * s, 17 * s, T.goldHi, { bold: true, title: true, shadow: true });
    txt(ctx, lobby ? '눌러서 보기 · 끌어서 옮기기 · 두 번 눌러 빠른 이동' : '게임은 계속 진행됩니다 · 눌러서 보기 · 끌어서 옮기기 · 두 번 눌러 빠른 이동', 14 * s + (lobby ? 110 : 94) * s, top + 16 * s, 12 * s, T.textDim);
  }
  if (!lobby) button(ctx, L.close, '×', { s, kind: 'ghost' });
  if (L.tabBag !== null && L.tabEquip !== null) {
    const hover = ui.drag === null ? undefined : inRect(L.tabBag, ui.drag.px, ui.drag.py) ? 0 : inRect(L.tabEquip, ui.drag.px, ui.drag.py) ? 1 : undefined;
    tabs(ctx, [L.tabBag, L.tabEquip], [`가방 ${usedCells(state.bag)}/${bagCapacity(state)}`, '장비'], ui.view === 'bag' ? 0 : 1, 'inv.view', { highlight: hover });
  }
  if (state.bag.length > 1 && (!L.compact || ui.view === 'bag')) button(ctx, L.tidy, L.compact ? '가방 정리' : '정리', { s, kind: 'ghost', size: L.compact ? 13 : 11 });

  const dragId = ui.drag?.itemId ?? -1;
  drawContainerPanel(ctx, L, state, ui, now, dragId);

  // 가방
  if (L.compact && ui.view === 'equip') {
    drawEquipPanel(ctx, L, state, ui, now, dragId);
    drawStats(ctx, L, state, ui);
    drawDetail(ctx, L, state, ui, now);
    drawDragGhost(ctx, L, state, ui, now);
    drawStatTooltip(ctx, w, h, L, state, ui);
    drawFx(ctx, w, h, ui, now, s);
    return;
  }
  const [bc, br] = bagDims(state);
  if (!L.compact) gridLabel(ctx, L.bag.x, L.bag.y - 24 * s, '가방', `${usedCells(state.bag)}/${bc * br}칸${state.equipment.bag === null ? ' · 배낭을 끼우면 커진다' : ''}`, s);
  drawGrid(ctx, L.bag, bc, br, L.cell);
  for (const e of state.bag) {
    const sel = ui.sel !== null && ui.sel.where === 'bag' && ui.sel.itemId === e.item.id;
    drawItemTile(ctx, entryRect(L.bag, L.cell, e), e.item, sel, s, now, e.item.id === dragId ? 0.3 : 1, e.rot);
  }
  // 안전 주머니는 v1.4에 없어졌다 (예전 저장본 내용물은 창고로)
  if (L.pocket.w > 0) gridLabel(
    ctx,
    L.pocket.x,
    L.pocket.y - (L.compact ? 20 : 24 * s),
    '안전 주머니',
    L.compact ? `${usedCells(state.pocket)}/${POCKET_COLS * POCKET_ROWS}` : `${usedCells(state.pocket)}/${POCKET_COLS * POCKET_ROWS}칸 · 죽어도 남음 · 보물·반지·목걸이만`,
    L.compact ? 1 : s,
    T.arcane,
  );
  if (L.pocket.w > 0) drawGrid(ctx, L.pocket, POCKET_COLS, POCKET_ROWS, L.cell, 'rgba(185,160,255,0.65)');
  for (const e of state.pocket) {
    const sel = ui.sel !== null && ui.sel.where === 'pocket' && ui.sel.itemId === e.item.id;
    drawItemTile(ctx, entryRect(L.pocket, L.cell, e), e.item, sel, s, now, e.item.id === dragId ? 0.3 : 1, e.rot);
  }

  if (L.summary !== null) drawSummary(ctx, L, L.summary, state);
  if (!L.compact) {
    drawEquipPanel(ctx, L, state, ui, now, dragId);
    drawStats(ctx, L, state, ui);
  }
  drawDetail(ctx, L, state, ui, now);
  drawDragGhost(ctx, L, state, ui, now);
  drawStatTooltip(ctx, w, h, L, state, ui);
  drawFx(ctx, w, h, ui, now, s);
}

/** 물약 · 던지는 것 · 열쇠 개수 한 줄 */
function consumableLine(state: GameState): string {
  const thr = CLASSES[state.hero.classId].throwable;
  const parts = [`물약 ${bagCount(state, 'potion')}`];
  if (thr !== null) parts.push(`${ITEM_BASES[thr].short} ${bagCount(state, thr)}`);
  const keys = bagCount(state, 'key');
  if (keys > 0) parts.push(`열쇠 ${keys}`);
  return parts.join(' · ');
}

/** 작은 화면: 가방 오른쪽 아래 요약 (주머니 규칙·소모품·가치) */
function drawSummary(ctx: CanvasRenderingContext2D, L: InvLayout, r: Rect, state: GameState): void {
  const lines = ['보물·반지·목걸이만', '죽어도 남음', '', consumableLine(state), `가방 가치 ${state.bag.reduce((a, e) => a + itemValue(e.item), 0)}`];
  const maxPx = Math.max(10, Math.floor(15 * Math.min(L.s, 1.1)));
  const lh = fontPx(12, maxPx) + 4;
  lines.forEach((ln, i) => {
    if (i * lh + lh > r.h + 4) return;
    const bold = i >= 3;
    text(ctx, fit(ctx, ln, Math.max(20, r.w - 4), 12, bold, false, maxPx), r.x, r.y + i * lh, 12, i < 2 ? '#a894d8' : T.text, 'left', bold, 'top', maxPx);
  });
}

function drawEquipPanel(ctx: CanvasRenderingContext2D, L: InvLayout, state: GameState, ui: InvUi, now: number, dragId: number): void {
  const s = L.s;
  if (!L.compact) gridLabel(ctx, L.equip.main.x, L.equip.main.y - 24 * s, '장비', `장비 코스트 ${state.hero.gear.equipCost}`, s);
  const dragItem = ui.drag === null ? null : findDragItem(state, ui.drag.itemId);
  for (const slot of EQUIP_SLOTS) {
    const r = L.equip[slot];
    const it = state.equipment[slot];
    const sel = ui.sel !== null && ui.sel.where === 'equip' && ui.sel.slot === slot;
    if (slot === 'pouch') {
      const goldDrop = dragItem !== null && dragItem.baseId === 'dungeonGold' && it !== null && stackRoom(it) > 0;
      rowPlate(ctx, r, { selected: sel, accent: it !== null ? '#ffd24a' : 'rgba(201,160,82,0.45)', dim: it === null });
      if (goldDrop) {
        ctx.save();
        ctx.strokeStyle = T.ok;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.6 + 0.4 * Math.sin(now / 160);
        roundRect(ctx, r.x - 1, r.y - 1, r.w + 2, r.h + 2, 4);
        ctx.stroke();
        ctx.restore();
      }
      const gCur = it !== null ? stackCount(it) : 0;
      const gRatio = Math.min(1, gCur / GOLD_POUCH_MAX);
      if (it !== null && gRatio > 0) {
        ctx.fillStyle = 'rgba(255,210,74,0.16)';
        ctx.fillRect(r.x + 2, r.y + 2, (r.w - 4) * gRatio, r.h - 4);
      }
      const pMax = Math.max(10, Math.floor(r.h * 0.44));
      const leftStr = EQUIP_SLOT_LABEL.pouch;
      const rightStr = it !== null ? `${gCur}/${GOLD_POUCH_MAX}G` : state.phase === 'lobby' ? '입장 시 지급' : '0/500G';
      text(ctx, fit(ctx, leftStr, r.w * 0.52, 11.5 * s, true, false, pMax), r.x + 9 * s, r.y + r.h / 2 + 0.5, 11.5 * s, it !== null ? '#ffe082' : T.textDim, 'left', true, 'middle', pMax);
      text(ctx, fit(ctx, rightStr, r.w * 0.46, 11.5 * s, true, false, pMax), r.x + r.w - 9 * s, r.y + r.h / 2 + 0.5, 11.5 * s, gCur >= GOLD_POUCH_MAX ? '#ff9a8a' : it !== null ? '#ffd24a' : T.textFaint, 'right', true, 'middle', pMax);
      continue;
    }
    const canDrop = dragItem !== null && ui.drag?.from !== 'equip' && slotsForItem(state, dragItem).includes(slot);
    rowPlate(ctx, r, { selected: sel, accent: it === null ? undefined : RARITY_COLOR[it.rarity], dim: it === null });
    if (canDrop) {
      ctx.save();
      ctx.strokeStyle = T.ok;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(now / 160);
      roundRect(ctx, r.x - 1, r.y - 1, r.w + 2, r.h + 2, 4);
      ctx.stroke();
      ctx.restore();
    }
    if (it !== null) drawRarityFx(ctx, r, it.rarity, now);
    const labMax = Math.max(8, Math.floor(r.h * 0.25));
    const nameMax = Math.max(9, Math.floor(r.h * 0.34));
    let txOff = 9 * s;
    if (it !== null && r.h >= 24) {
      const isz = Math.max(18, Math.min(r.h - 6, 30 * s));
      const ic: Rect = { x: r.x + 5 * s, y: r.y + (r.h - isz) / 2, w: isz, h: isz };
      ctx.save();
      if (it.id === dragId) ctx.globalAlpha = 0.3;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      roundRect(ctx, ic.x, ic.y, ic.w, ic.h, 3);
      ctx.fill();
      if (drawItemIcon(ctx, ic, it.baseId, false, 1.5, it.artifactId)) {
        ctx.strokeStyle = RARITY_COLOR[it.rarity];
        ctx.lineWidth = 1;
        roundRect(ctx, ic.x + 0.5, ic.y + 0.5, ic.w - 1, ic.h - 1, 3);
        ctx.stroke();
        txOff = isz + 10 * s;
      }
      ctx.restore();
    }
    text(ctx, EQUIP_SLOT_LABEL[slot], r.x + txOff, r.y + 3 * s, 9 * s, T.textFaint, 'left', false, 'top', labMax);
    ctx.save();
    if (it !== null && it.id === dragId) ctx.globalAlpha = 0.3;
    const ny = r.y + Math.max(fontPx(9 * s, labMax) + 4 * s, L.compact ? r.h * 0.45 : r.h * 0.44);
    const bagNote = slot === 'bag' ? ` ${bagDimsOf(it)[0]}×${bagDimsOf(it)[1]}` : '';
    const enh = it !== null ? enhanceLevelOf(it) : 0;
    const inf = it !== null ? infusionOf(it) : null;
    const enhSuffix = enh > 0 ? ` ${inf !== null ? '◈' : ''}+${enh}` : '';
    const label = it === null ? (slot === 'bag' ? `없음 ·${bagNote}` : '비어 있음') : `${artifactOf(it)?.name ?? itemBase(it).name}${enhSuffix}${bagNote}`;
    text(ctx, fit(ctx, label, Math.max(12, r.w - txOff - 6 * s), 12 * s, it !== null, false, nameMax), r.x + txOff, ny, 12 * s, it === null ? '#4f463a' : RARITY_COLOR[it.rarity], 'left', it !== null, 'top', nameMax);
    ctx.restore();
  }
}

function drawContainerPanel(ctx: CanvasRenderingContext2D, L: InvLayout, state: GameState, ui: InvUi, now: number, dragId: number): void {
  const s = L.s;
  const r = L.container;
  const dropping = ui.drag !== null && ui.drag.from !== 'container';
  const c = accessibleContainer(state);
  const isStash = c !== undefined && c.kind === 'stash';
  panel(ctx, r, { accent: dropping ? '#e08a6a' : undefined, glow: dropping });
  if (dropping) text(ctx, state.phase === 'lobby' ? '여기에 놓으면 창고에 넣기' : '여기에 놓으면 버리기', r.x + r.w / 2, r.y + r.h - 60 * s, 12 * s, T.dangerHi, 'center', true);
  if (c === undefined) {
    text(ctx, '발밑에 뒤질 것이 없다', r.x + r.w / 2, r.y + 22 * s, 13 * s, T.textDim, 'center');
    text(ctx, '상자나 시체 위에 서면 여기에 내용물이 나온다', r.x + r.w / 2, r.y + 44 * s, 11 * s, T.textFaint, 'center');
    return;
  }
  // 작은 화면의 창고는 탭 이름이 이미 '창고'라 제목 대신 버튼을 둔다
  if (!(L.compact && isStash)) {
    txt(ctx, fit(ctx, c.label, r.w * 0.4, 14 * s, true, true), r.x + 12 * s, r.y + 12 * s, 14 * s, T.goldHi, { bold: true, title: true });
  }
  // 창고: '모두 넣기'(가방 → 창고, 소모품은 남긴다) · 발밑: '모두 가져가기' [2026-12-13 QA: 모두 꺼내기는 잘 안 써서 없앴다]
  if (isStash) {
    if (storableCount(state) > 0) button(ctx, L.takeAll, '모두 넣기', { s, size: L.compact ? 13 : 12 });
  } else if (c.items.length > 0) button(ctx, L.takeAll, '모두 가져가기', { s, size: L.compact ? 13 : 12 });
  if (isStash && c.items.length > 1) {
    // 켜 둔 정렬 기준은 버튼 글자에 넣는다 (따로 글을 쓰면 개수 글과 겹쳤다)
    const fsz = (L.compact ? 13 : 12) * s;
    const lab = sortActive(ui.sort) ? fit(ctx, `${sortSummary(ui.sort)} ${ui.sortOpen ? '▴' : '▾'}`, L.sort.w - 10 * s, fsz, true) : `정렬 ${ui.sortOpen ? '▴' : '▾'}`;
    button(ctx, L.sort, lab, { s, size: L.compact ? 13 : 12, active: sortActive(ui.sort) || ui.sortOpen });
  }
  if (isStash) {
    // 창고 개수: 넘치면 빨갛게 (탈출 전리품은 넘쳐도 들어온다)
    const cap = stashMaxOfState(state);
    const n = c.items.length;
    const over = n > cap;
    ctx.font = font(14 * s, true, true);
    const cx = L.compact ? r.x + 8 : r.x + 12 * s + ctx.measureText(c.label).width + 8 * s;
    const cy = L.compact ? L.sort.y + L.sort.h / 2 - 6 : r.y + 15 * s;
    txt(ctx, `${n}/${cap}${over ? ' · 넘침: 정리 필요' : ''}`, cx, cy, (L.compact ? 11 : 11.5) * s, over ? T.dangerHi : n >= cap * 0.9 ? '#ffcf6a' : T.textDim, { bold: over || n >= cap * 0.9 });
  }
  const items = visibleItems(c, ui);
  const rows = perPage(L, isStash);
  if (items.length === 0) {
    text(ctx, c.items.length === 0 ? '비어 있다' : '이 종류는 없다', r.x + r.w / 2, (isStash ? L.stashRowsTop : L.rowsTop) + 18 * s, 13 * s, T.textFaint, 'center');
    return;
  }
  const pages = Math.max(1, Math.ceil(items.length / rows));
  const page = Math.min(ui.page, pages - 1);
  const start = page * rows;
  items.slice(start, start + rows).forEach((it, i) => {
    const rr = rowRect(L, i, isStash);
    const revealed = ui.revealed.has(it.id);
    const selected = ui.sel !== null && ui.sel.where === 'container' && ui.sel.itemId === it.id;
    if (revealed) {
      ctx.save();
      if (it.id === dragId) ctx.globalAlpha = 0.3;
      const color = RARITY_COLOR[it.rarity];
      rowPlate(ctx, rr, { selected, accent: color });
      drawRarityFx(ctx, rr, it.rarity, now);
      const b = itemBase(it);
      // 아이템 손그림 썸네일 (원본 비율 유지 · 미로드 시 칸 크기 도형 폴백)
      const isz = Math.min(rr.h - 6, 26 * s);
      const ic = { x: rr.x + 8 * s, y: rr.y + (rr.h - isz) / 2, w: isz, h: isz };
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.fillRect(ic.x, ic.y, ic.w, ic.h);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.strokeRect(ic.x + 0.5, ic.y + 0.5, ic.w - 1, ic.h - 1);
      if (!drawItemIcon(ctx, ic, it.baseId, false, 2, it.artifactId)) {
        ctx.fillStyle = color;
        const cw = (ic.w - 6) / Math.max(b.w, b.h);
        ctx.globalAlpha *= 0.7;
        ctx.fillRect(ic.x + 3, ic.y + 3, cw * b.w, cw * b.h);
        ctx.globalAlpha = it.id === dragId ? 0.3 : 1;
      }
      const topMax = Math.max(9, Math.floor(rr.h * 0.36));
      const subMax = Math.max(8, Math.floor(rr.h * 0.28));
      const inf = infusionOf(it);
      const sealedBadge = hasSealedItem(it);
      const infW = inf !== null || sealedBadge ? 48 * s : 0;
      text(ctx, fit(ctx, itemTitle(it), Math.max(16, rr.w - 48 * s - infW), 12 * s, true, false, topMax), rr.x + 40 * s, rr.y + 4 * s, 12 * s, color, 'left', true, 'top', topMax);
      if (inf !== null) {
        text(ctx, `◈${inf.short}`, rr.x + rr.w - 8 * s, rr.y + 4 * s, 10 * s, inf.color, 'right', true, 'top', subMax);
      } else if (sealedBadge) {
        text(ctx, '◈봉인', rr.x + rr.w - 8 * s, rr.y + 4 * s, 10 * s, '#d8a8ff', 'right', true, 'top', subMax);
      }
      text(ctx, fit(ctx, `${isConsumable(it) ? `${stackCount(it)}개 · ` : ''}가치 ${itemValue(it)}`, Math.max(16, rr.w - 48 * s), 10 * s, true, false, subMax), rr.x + 40 * s, rr.y + rr.h - fontPx(10 * s, subMax) - 3 * s, 10 * s, T.textSub, 'left', true, 'top', subMax);
      ctx.restore();
      return;
    }
    rowPlate(ctx, rr, { dim: true });
    if (it.id === ui.revealingId) {
      const p = Math.min(1, ui.revealMs / REVEAL_MS[it.rarity]);
      // 오래 걸릴수록 좋은 물건: 레어 이상은 막바지에 색이 비친다
      const tint = p > 0.55 && it.rarity !== 'plain' && it.rarity !== 'common' ? RARITY_COLOR[it.rarity] : T.textDim;
      text(ctx, '살펴보는 중…', rr.x + 40 * s, rr.y + 6 * s, 12 * s, tint, 'left', true);
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(rr.x + 40 * s, rr.y + 24 * s, rr.w - 50 * s, 6 * s);
      ctx.fillStyle = tint;
      ctx.fillRect(rr.x + 40 * s, rr.y + 24 * s, (rr.w - 50 * s) * p, 6 * s);
      const spin = (now / 120) % (Math.PI * 2);
      ctx.strokeStyle = tint;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rr.x + 21 * s, rr.y + rr.h / 2, 8 * s, spin, spin + Math.PI * 1.3);
      ctx.stroke();
    } else {
      text(ctx, '???', rr.x + 40 * s, rr.y + rr.h / 2, 13 * s, '#4f463a', 'left', true, 'middle');
    }
  });
  if (pages > 1) {
    button(ctx, L.pagePrev, '◀', { s, disabled: page === 0 });
    button(ctx, L.pageNext, '▶', { s, disabled: page >= pages - 1 });
    text(ctx, `${page + 1} / ${pages}`, r.x + r.w / 2, L.pagePrev.y + L.pagePrev.h / 2, 12 * s, T.textSub, 'center', false, 'middle');
  }
  if (isStash && ui.sortOpen) drawSortPanel(ctx, L, ui);
}

// ---- 창고 정렬 창 (켜고 끄는 기준 여러 개 + 추가 스탯 하나) ----------------------------

interface SortPanelLayout {
  box: Rect;
  keys: Rect[];
  clear: Rect;
  stats: Rect[];
  statLabelY: number;
}

function sortPanelLayout(L: InvLayout): SortPanelLayout {
  const s = L.compact ? 1 : L.s;
  const r = L.container;
  const pad = L.compact ? 8 : 10 * s;
  const gap = L.compact ? 6 : 6 * s;
  const ch = L.compact ? 36 : 28 * s;
  const w = r.w - (L.compact ? 12 : 16 * s);
  const x = r.x + (r.w - w) / 2;
  const y = L.sort.y + L.sort.h + 4;
  const titleH = L.compact ? 20 : 20 * s;
  const kw = (w - pad * 2 - gap * 3) / 4;
  const ky = y + pad + titleH;
  const keys = [0, 1, 2].map((i) => ({ x: x + pad + i * (kw + gap), y: ky, w: kw, h: ch }));
  const clear = { x: x + pad + 3 * (kw + gap), y: ky, w: kw, h: ch };
  const statLabelY = ky + ch + (L.compact ? 8 : 10 * s);
  const per = Math.max(3, Math.floor((w - pad * 2 + gap) / ((L.compact ? 66 : 70 * s) + gap)));
  const sw = (w - pad * 2 - gap * (per - 1)) / per;
  const sy = statLabelY + titleH;
  const stats = SORT_STATS.map((_, i) => ({ x: x + pad + (i % per) * (sw + gap), y: sy + Math.floor(i / per) * (ch + gap), w: sw, h: ch }));
  const rows = Math.ceil(SORT_STATS.length / per);
  const h = sy + rows * ch + (rows - 1) * gap + pad - y;
  return { box: { x, y, w, h }, keys, clear, stats, statLabelY };
}

function drawSortPanel(ctx: CanvasRenderingContext2D, L: InvLayout, ui: InvUi): void {
  const P = sortPanelLayout(L);
  const s = L.compact ? 1 : L.s;
  const fs = (L.compact ? 12 : 11.5) * s;
  panel(ctx, P.box, { tone: 'raised', accent: T.goldHi, glow: true });
  const pad = L.compact ? 8 : 10 * s;
  txt(ctx, fit(ctx, '정렬 기준: 누른 순서대로 적용 · 다시 누르면 끔', P.box.w - pad * 2, fs, true), P.box.x + pad, P.box.y + pad, fs, T.goldHi, { bold: true });
  SORT_KEYS.forEach((k, i) => {
    const order = ui.sort.keys.indexOf(k);
    chip(ctx, P.keys[i], `${order >= 0 ? `${order + 1}. ` : ''}${SORT_LABEL[k]}`, order >= 0, { s });
  });
  button(ctx, P.clear, '모두 끄기', { s, kind: 'ghost', size: L.compact ? 12 : 11, disabled: !sortActive(ui.sort) });
  const so = ui.sort.keys.indexOf('stat');
  txt(ctx, fit(ctx, `추가 스탯 (하나): 그 옵션이 높은 장비부터${so >= 0 && ui.sort.stat !== null ? ` · ${so + 1}순위 ${sortStatLabel(ui.sort.stat)}` : ''}`, P.box.w - pad * 2, fs), P.box.x + pad, P.statLabelY, fs, T.textSub);
  SORT_STATS.forEach((k, i) => chip(ctx, P.stats[i], sortStatLabel(k), ui.sort.stat === k && so >= 0, { s }));
}

export type SortHit = { kind: 'sortKey'; key: (typeof SORT_KEYS)[number] } | { kind: 'sortStat'; stat: (typeof SORT_STATS)[number] } | { kind: 'sortClear' } | { kind: 'sortInside' } | null;

/** 정렬 창이 열려 있을 때 누른 곳 (창 밖이면 null: 창을 닫는다) */
export function hitSortPanel(state: GameState, ui: InvUi, w: number, h: number, top: number, x: number, y: number): SortHit {
  const L = invLayout(w, h, top, ui.view, bagDims(state));
  const P = sortPanelLayout(L);
  if (!inRect(P.box, x, y)) return null;
  for (let i = 0; i < P.keys.length; i++) if (inRect(P.keys[i], x, y)) return { kind: 'sortKey', key: SORT_KEYS[i] };
  if (inRect(P.clear, x, y)) return { kind: 'sortClear' };
  for (let i = 0; i < P.stats.length; i++) if (inRect(P.stats[i], x, y)) return { kind: 'sortStat', stat: SORT_STATS[i] };
  return { kind: 'sortInside' };
}

interface StatCardHit {
  id: StatTipId;
  rect: Rect;
}

function collectGearOptLines(state: GameState): string[] {
  const g = state.hero.gear;
  const out: string[] = [];
  for (const aid of g.artifacts ?? []) {
    const ad = ARTIFACTS[aid];
    out.push(`◆ [유물] ${ad.name} (${ad.passiveName}): ${ad.passiveDesc}`);
  }
  if (g.activeSet !== null && g.activeSet !== undefined) {
    const sd = JEWEL_SETS[g.activeSet];
    out.push(`◆ ${sd.name} 3세트 (${sd.effectName}): ${sd.effectDesc}`);
  }
  const seenCraft = new Set<string>();
  const infCounts = new Map<string, { name: string; desc: string; count: number }>();
  for (const sl of EQUIP_SLOTS) {
    const it = state.equipment[sl];
    if (it === null) continue;
    const cf = forgeCraftOfBase(it.baseId);
    if (cf !== null && !seenCraft.has(cf.baseId)) {
      seenCraft.add(cf.baseId);
      out.push(`◆ [보스 제작] ${cf.traitName} (${cf.bossName}): ${cf.traitDesc}`);
    }
    const inf = infusionOf(it);
    if (inf !== null) {
      const prev = infCounts.get(inf.id);
      if (prev !== undefined) prev.count++;
      else infCounts.set(inf.id, { name: inf.name, desc: inf.desc, count: 1 });
    }
  }
  for (const entry of infCounts.values()) {
    out.push(`◈ [각인] ${entry.name}${entry.count > 1 ? ` ×${entry.count}` : ''}: ${entry.desc}`);
  }
  if (g.judgeMs > 0) out.push(`막기 효과 +${g.judgeMs}%p`);
  if (g.counterPct > 0) out.push(`반격 피해 +${g.counterPct}%`);
  if (g.retreatPct > 0) out.push(`몸놀림(회피) +${g.retreatPct}%p`);
  if (g.evadePct > 0) out.push(`회피 +${g.evadePct}%p`);
  if (g.atkSpdPct !== 0) out.push(`행동 속도 ${g.atkSpdPct > 0 ? '+' : ''}${g.atkSpdPct}%${g.platePieces > 0 ? ' (판금 포함)' : ''}`);
  if (g.atkMain > 0 || g.atkSub > 0) out.push(`무기 물리 공격력 +${g.atkMain}${g.atkSub !== g.atkMain ? ` / 보조 +${g.atkSub}` : ''}`);
  if (g.poisePct > 0) out.push(`무력화 피해 +${g.poisePct}%`);
  if (g.critPct > 0) out.push(`치명타 피해 +${g.critPct}%`);
  if (g.debuffDurPct > 0) out.push(`거는 디버프 +${g.debuffDurPct}%`);
  if (g.debuffResPct > 0) out.push(`받는 디버프 -${g.debuffResPct}%`);
  if (g.extractPct > 0) out.push(`탈출 충전 -${g.extractPct}%`);
  if (g.potionPct > 0) out.push(`물약 회복 +${g.potionPct}%`);
  if (g.killHealPct > 0) out.push(`처치 회복 ${g.killHealPct}%`);
  if (g.luck > 0) out.push(`행운 +${g.luck} (고등급 드랍 +${luckDropBonusPct(g.luck).toFixed(2)}%)`);
  return out;
}

/** 스탯창 카드 배치 (그리기·호버·탭 판정이 동일한 좌표를 공유) */
function statsCardRects(L: InvLayout, state: GameState): StatCardHit[] {
  const r = L.stats;
  if (r.w <= 0 || r.h <= 0) return [];
  const s = L.s;
  const out: StatCardHit[] = [];
  const coreIds: readonly StatTipId[] = ['hp', 'armor', 'power', 'cost'];
  const statIds: readonly StatTipId[] = [...STAT_KEYS, 'luck'];
  if (L.compact) {
    const pad = 6;
    const gap = 4;
    const iw = r.w - pad * 2;
    let y = r.y + pad + 18;
    const cW = (iw - gap) / 2;
    const cH = 34;
    coreIds.forEach((id, i) => {
      out.push({ id, rect: { x: r.x + pad + (i % 2) * (cW + gap), y: y + Math.floor(i / 2) * (cH + gap), w: cW, h: cH } });
    });
    y += 2 * (cH + gap) + 4;
    const sW = (iw - gap) / 2;
    const sH = Math.max(24, Math.min(30, (r.y + r.h - y - 28 - gap * 3) / 4));
    statIds.forEach((id, i) => {
      out.push({ id, rect: { x: r.x + pad + (i % 2) * (sW + gap), y: y + Math.floor(i / 2) * (sH + gap), w: sW, h: sH } });
    });
    const footY = y + 4 * (sH + gap) + 2;
    if (r.y + r.h - footY >= 20 && collectGearOptLines(state).length > 0) {
      out.push({ id: 'gearOpts', rect: { x: r.x + pad, y: footY, w: iw, h: Math.min(24, r.y + r.h - footY - 4) } });
    }
    return out;
  }
  const pad = 8 * s;
  const gap = 4 * s;
  const iw = r.w - pad * 2;
  const headH = 18 * s;
  const footH = 20 * s;
  const bodyH = Math.max(76 * s, r.h - pad * 2 - headH - footH - gap * 2);
  const coreH = Math.max(26 * s, Math.min(36 * s, bodyH * 0.34));
  const statH = Math.max(22 * s, (bodyH - coreH - gap * 2) / 2);
  const yCore = r.y + pad + headH;
  const cw = (iw - gap * 3) / 4;
  coreIds.forEach((id, i) => {
    out.push({ id, rect: { x: r.x + pad + i * (cw + gap), y: yCore, w: cw, h: coreH } });
  });
  const yStat = yCore + coreH + gap;
  const sw = (iw - gap * 3) / 4;
  statIds.forEach((id, i) => {
    out.push({ id, rect: { x: r.x + pad + (i % 4) * (sw + gap), y: yStat + Math.floor(i / 4) * (statH + gap), w: sw, h: statH } });
  });
  const yFoot = yStat + 2 * statH + gap * 2;
  if (yFoot + 14 * s <= r.y + r.h) {
    out.push({ id: 'gearOpts', rect: { x: r.x + pad, y: yFoot, w: iw, h: Math.max(14 * s, r.y + r.h - yFoot - pad * 0.5) } });
  }
  return out;
}

function hitStatsCard(L: InvLayout, state: GameState, x: number, y: number): StatTipId | null {
  if (!inRect(L.stats, x, y)) return null;
  for (const c of statsCardRects(L, state)) {
    if (inRect(c.rect, x, y)) return c.id;
  }
  return null;
}

function statTooltipContent(state: GameState, id: StatTipId): { title: string; badge: string; accent: string; lines: string[] } {
  const h = state.hero;
  const g = h.gear;
  const st = h.stats;
  const cls = CLASSES[h.classId];
  if (id === 'luck') {
    const bonus = luckDropBonusPct(g.luck);
    return {
      title: '행운',
      badge: `${g.luck} / ${LUCK_MAX}`,
      accent: '#ffd24a',
      lines: [
        `고등급(매우 희귀 이상) 장비 드랍률 +${bonus.toFixed(2)}% (최대 +5.00%)`,
        '모든 캐릭터는 기본 0으로 시작하며 장비·장신구 옵션으로 최대 500까지 상승',
        '상자·보스·몬스터 전리품의 높은 등급(전설적·유일한·유물) 확률을 올려 준다',
      ],
    };
  }
  if (id === 'hp') {
    const campHp = h.camp?.hpPct ?? 0;
    return {
      title: '최대 체력',
      badge: `${h.hp} / ${h.maxHp}`,
      accent: '#6fe08a',
      lines: [
        `활력 ${st.vit} + 착용 장비 체력 옵션${campHp > 0 ? ` + 은신처·훈련 +${campHp}%` : ''} 합산`,
        `전투 중 0이 되면 사망(파티는 90초 쓰러짐 상태) · 회복 물약은 최대 체력의 35% 회복`,
      ],
    };
  }
  if (id === 'armor') {
    return {
      title: '방어도 · 피해 감소',
      badge: `방어도 ${g.armor} (-${g.armorPct}%)`,
      accent: '#8fd8ff',
      lines: [
        `착용 방어구 방어도 합계 ${g.armor} → 받는 피해 -${g.armorPct}% (최대 -75%)`,
        g.platePieces > 0
          ? `판금 ${g.platePieces}부위 착용 중: 민첩 -${g.platePieces * PLATE_AGI_PENALTY} · 행동 속도 -${g.platePieces * PLATE_SPEED_PENALTY_PCT}%`
          : '천(빠름) · 가죽(균형) · 판금(높은 방어, 부위당 민첩 -1·속도 -3%)',
      ],
    };
  }
  if (id === 'power') {
    const isMage = h.classId === 'mage';
    const val = isMage ? h.derived.magicPowerPct : h.derived.powerPct;
    const campP = h.camp?.powerPct ?? 0;
    return {
      title: isMage ? '주문력 (마법 피해)' : '물리 피해 증가',
      badge: `${val >= 0 ? '+' : ''}${val}%`,
      accent: isMage ? '#72d8ff' : '#ff9a72',
      lines: [
        isMage
          ? `지능 ${st.int}(주) · 의지 ${st.wil}(보조) + 장비 옵션으로 마법 무기·주문 피해 증폭`
          : `힘 ${st.str} + 장비 주는 피해 옵션으로 물리 공격·스킬 피해 증폭`,
        campP > 0 ? `은신처·훈련 스킬(근력) 보너스 +${campP}% 추가 적용` : '무기의 물리 공격력(+N) 옵션은 기본 무기 피해에 직접 더해진다',
      ],
    };
  }
  if (id === 'cost') {
    return {
      title: '장비 착용 코스트',
      badge: `코스트 ${g.equipCost}`,
      accent: '#e0c078',
      lines: [
        `상대의 공격 막기 확률 감소: -${h.derived.guardPierce}%p (재주 ${st.dex} + 장비 코스트)`,
        '방어구 재질별 코스트: 천 1 · 가죽 3 · 판금 6',
        '장비 코스트가 높을수록 적이 내 공격을 받아치기 어려워진다',
      ],
    };
  }
  if (id === 'gearOpts') {
    const list = collectGearOptLines(state);
    return {
      title: '착용 장비 특수 옵션 합계',
      badge: `${list.length}개 적용`,
      accent: T.goldHi,
      lines: list.length > 0 ? list : ['장비에 붙은 특수 옵션이 아직 없습니다'],
    };
  }
  const baseVal = cls.stats[id];
  const diff = st[id] - baseVal;
  const diffStr = diff === 0 ? `기본 ${baseVal}` : `기본 ${baseVal} ${diff > 0 ? `+${diff}` : diff}`;
  return {
    title: `${STAT_NAMES[id]}`,
    badge: `${st[id]} (${diffStr})`,
    accent: st[id] > STAT_BASE ? '#9fe08a' : st[id] < STAT_BASE ? '#ff8a7a' : T.goldHi,
    lines: [...statEffects(id, st[id]), `기준치 ${STAT_BASE} 이상이면 보너스, 미만이면 패널티가 적용된다`],
  };
}

function drawStats(ctx: CanvasRenderingContext2D, L: InvLayout, state: GameState, ui: InvUi): void {
  const s = L.s;
  const r = L.stats;
  const h = state.hero;
  const g = h.gear;
  const st = h.stats;
  const cls = CLASSES[h.classId];
  const activeTip = ui.hoverStat ?? ui.pinnedStat;
  const cards = statsCardRects(L, state);
  const uniq = collectGearOptLines(state);

  panel(ctx, r, { tone: 'raised', accent: 'rgba(201,160,82,0.58)' });
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x + 1, r.y + 1, Math.max(0, r.w - 2), Math.max(0, r.h - 2));
  ctx.clip();

  // 상단 헤더 띠 (직업 점 + 능력치 제목 + 호버/탭 안내)
  const pad = L.compact ? 6 : 8 * s;
  const headY = r.y + (L.compact ? 5 : 6 * s);
  const headMax = L.compact ? 11 : Math.max(10, Math.floor(12 * s));
  ctx.fillStyle = cls.color;
  ctx.beginPath();
  ctx.arc(r.x + pad + 4 * s, headY + 6 * s, 3.5 * s, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, h.adv !== undefined ? '모험가 능력치' : `${cls.name} 능력치`, r.x + pad + 11 * s, headY, L.compact ? 11 : 11 * s, T.goldHi, 'left', true, 'top', headMax);
  text(
    ctx,
    fit(ctx, UI.touch || L.compact ? '눌러서 설명' : '마우스 올려 설명', Math.max(40, r.w * 0.5), L.compact ? 9 : 9.5 * s, false, false, 11),
    r.x + r.w - pad,
    headY + 1,
    L.compact ? 9 : 9.5 * s,
    T.textFaint,
    'right',
    false,
    'top',
    11,
  );

  const statShort: Record<StatKey, string> = { agi: '민첩', det: '탐지', dex: '재주', str: '힘', int: '지능', vit: '활력', wil: '의지' };
  const isMage = h.classId === 'mage';
  const powVal = isMage ? h.derived.magicPowerPct : h.derived.powerPct;
  const hpRatio = h.hp / Math.max(1, h.maxHp);
  const hpCol = hpRatio > 0.6 ? '#6fe08a' : hpRatio > 0.3 ? '#ffd24a' : '#ff6a5a';

  for (const c of cards) {
    const id = c.id;
    const cr = c.rect;
    const isHov = hot(cr) || activeTip === id;

    if (id === 'gearOpts') {
      const hasOpts = uniq.length > 0;
      const artCnt = (g.artifacts ?? []).length;
      const setDef = g.activeSet !== null && g.activeSet !== undefined ? JEWEL_SETS[g.activeSet] : null;
      const craftCnt = uniq.filter((ln) => ln.startsWith('◆ [보스 제작]')).length;
      const infCnt = uniq.filter((ln) => ln.startsWith('◈ [각인]')).length;
      const specialCnt = artCnt + (setDef !== null ? 1 : 0) + craftCnt + infCnt;
      const optOnly = uniq.slice(specialCnt);
      const badges: string[] = [];
      if (artCnt > 0) badges.push(`유물 ${artCnt}종`);
      if (setDef !== null) badges.push(`${setDef.name} 3세트`);
      if (craftCnt > 0) badges.push(`보스제작 ${craftCnt}`);
      if (infCnt > 0) badges.push(`각인 ${infCnt}`);
      if (optOnly.length > 0) badges.push(`옵션 ${optOnly.length}개`);
      const summary =
        specialCnt > 0
          ? `◆ ${badges.join(' · ')}`
          : hasOpts
            ? `◆ 옵션 ${uniq.length}개 · ${uniq.slice(0, 2).join(' · ')}`
            : `${g.platePieces > 0 ? `판금 ${g.platePieces}부위 · ` : ''}소모품: ${consumableLine(state)}`;
      ctx.fillStyle = isHov ? 'rgba(201,160,82,0.16)' : 'rgba(12,9,7,0.55)';
      roundRect(ctx, cr.x, cr.y, cr.w, cr.h, 3);
      ctx.fill();
      ctx.strokeStyle = isHov ? T.goldHi : hasOpts ? 'rgba(201,160,82,0.45)' : 'rgba(255,255,255,0.1)';
      ctx.lineWidth = 1;
      ctx.stroke();
      const fMax = Math.max(9, Math.floor(cr.h * 0.65));
      text(ctx, fit(ctx, summary, cr.w - 10 * s, 10 * s, true, false, fMax), cr.x + 5 * s, cr.y + cr.h / 2 + 0.5, 10 * s, hasOpts ? T.goldHi : T.textSub, 'left', true, 'middle', fMax);
      continue;
    }

    // 카드 배경 & 호버 테두리
    const isCore = id === 'hp' || id === 'armor' || id === 'power' || id === 'cost';
    ctx.fillStyle = isHov ? 'rgba(58,44,28,0.92)' : isCore ? 'rgba(24,18,14,0.88)' : 'rgba(16,13,10,0.82)';
    roundRect(ctx, cr.x, cr.y, cr.w, cr.h, 4);
    ctx.fill();
    ctx.strokeStyle = isHov ? T.goldHi : id === 'luck' && g.luck > 0 ? 'rgba(255,210,74,0.55)' : isCore ? 'rgba(168,131,76,0.45)' : 'rgba(168,131,76,0.24)';
    ctx.lineWidth = isHov ? 1.6 : 1;
    ctx.stroke();

    const labMax = Math.max(8, Math.floor(cr.h * 0.34));
    const valMax = Math.max(10, Math.floor(cr.h * 0.48));
    if (id === 'hp' || id === 'armor' || id === 'power' || id === 'cost') {
      const label = id === 'hp' ? '체력' : id === 'armor' ? '방어도' : id === 'power' ? (isMage ? '주문력' : '피해') : '코스트';
      const valStr =
        id === 'hp'
          ? `${h.hp}/${h.maxHp}`
          : id === 'armor'
            ? `${g.armor} (-${g.armorPct}%)`
            : id === 'power'
              ? `${powVal >= 0 ? '+' : ''}${powVal}%`
              : `${g.equipCost}`;
      const valCol = id === 'hp' ? hpCol : id === 'armor' ? '#9ce0ff' : id === 'power' ? (isMage ? '#72d8ff' : '#ffb08a') : T.text;
      text(ctx, fit(ctx, label, cr.w - 6, 9 * s, false, false, labMax), cr.x + cr.w / 2, cr.y + 3 * s, 9 * s, T.textDim, 'center', false, 'top', labMax);
      text(ctx, fit(ctx, valStr, cr.w - 6, 11.5 * s, true, false, valMax), cr.x + cr.w / 2, cr.y + cr.h * 0.56, 11.5 * s, valCol, 'center', true, 'middle', valMax);
      if (id === 'hp') {
        meter(ctx, cr.x + 4 * s, cr.y + cr.h - 4 * s, cr.w - 8 * s, 2.5 * s, hpRatio, hpCol);
      }
    } else if (id === 'luck') {
      const luckVal = g.luck;
      text(ctx, '행운', cr.x + 5 * s, cr.y + cr.h / 2 + 0.5, 9.5 * s, luckVal > 0 ? '#ffe494' : T.textDim, 'left', true, 'middle', labMax);
      text(ctx, String(luckVal), cr.x + cr.w - 5 * s, cr.y + cr.h / 2 + 0.5, 12 * s, luckVal > 0 ? '#ffd24a' : T.textSub, 'right', true, 'middle', valMax);
    } else {
      const v = st[id];
      const vCol = v > STAT_BASE ? '#9fe08a' : v < STAT_BASE ? '#ff8a7a' : T.text;
      text(ctx, statShort[id], cr.x + 5 * s, cr.y + cr.h / 2 + 0.5, 9.5 * s, T.textDim, 'left', false, 'middle', labMax);
      text(ctx, String(v), cr.x + cr.w - 5 * s, cr.y + cr.h / 2 + 0.5, 12.5 * s, vCol, 'right', true, 'middle', valMax);
    }
  }
  ctx.restore();
}

/** 스탯 카드에 마우스를 올리거나(PC) 탭했을 때(모바일) 최상단에 띄우는 상세 설명 툴팁 */
function drawStatTooltip(ctx: CanvasRenderingContext2D, w: number, h: number, L: InvLayout, state: GameState, ui: InvUi): void {
  if (ui.drag !== null) return;
  if (L.compact && popupOpen(ui)) return;
  const tipId = ui.hoverStat ?? ui.pinnedStat;
  if (tipId === null) return;
  const card = statsCardRects(L, state).find((c) => c.id === tipId);
  if (card === undefined) return;

  const s = L.compact ? 1 : L.s;
  const info = statTooltipContent(state, tipId);
  const pad = 10 * s;
  const tw = L.compact ? Math.min(w - 16, 420) : Math.min(w - 16, Math.max(260 * s, Math.min(360 * s, L.stats.w + 48 * s)));
  const titleFs = 13 * s;
  const lineFs = 11 * s;
  const titleMax = 17;
  const lineMax = 14;
  const lh = fontPx(lineFs, lineMax) + 5 * s;
  const headH = fontPx(titleFs, titleMax) + 12 * s;
  // 긴 줄은 자르지 않고 접는다 (모바일에서 잘리던 것)
  const shownLines: string[] = [];
  for (const ln of info.lines.slice(0, 7)) {
    const parts = wrap(ctx, `· ${ln}`, tw - pad * 2, lineFs, true, lineMax);
    for (let i = 0; i < parts.length; i++) shownLines.push(i === 0 ? parts[i] : `  ${parts[i]}`);
  }
  const maxLines = Math.max(3, Math.floor((h - 16 - pad * 2 - headH) / lh));
  if (shownLines.length > maxLines) shownLines.length = maxLines;
  const th = pad * 2 + headH + shownLines.length * lh + 2 * s;

  let tx = card.rect.x + card.rect.w / 2 - tw / 2;
  tx = Math.max(8, Math.min(w - tw - 8, tx));
  let ty = card.rect.y - th - 8;
  if (ty < 8) ty = Math.min(h - th - 8, card.rect.y + card.rect.h + 8);
  const box: Rect = { x: tx, y: ty, w: tw, h: th };

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  roundRect(ctx, box.x + 3, box.y + 4, box.w, box.h, 6);
  ctx.fill();
  panel(ctx, box, { tone: 'raised', accent: info.accent, glow: true });

  txt(ctx, info.title, box.x + pad, box.y + pad, titleFs, info.accent, { bold: true, title: true, maxPx: titleMax });
  txt(ctx, info.badge, box.x + box.w - pad, box.y + pad + 1, 11.5 * s, T.text, { align: 'right', bold: true, maxPx: 15 });
  divider(ctx, box.x + pad, box.y + pad + headH - 4 * s, box.w - pad * 2, info.accent);

  let ly = box.y + pad + headH + 2 * s;
  for (const ln of shownLines) {
    txt(ctx, ln, box.x + pad, ly, lineFs, '#f2e8ce', { bold: true, maxPx: lineMax });
    ly += lh;
  }
  ctx.restore();
}

function drawDetail(ctx: CanvasRenderingContext2D, L: InvLayout, state: GameState, ui: InvUi, now: number): void {
  const s = L.s;
  const r = L.detail;
  if (L.compact) {
    // 작은 화면: 누른 아이템의 상세를 가운데 팝업으로
    if (!popupOpen(ui) || ui.drag !== null) return;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  }
  const item = selectedItem(state, ui.sel);
  const color = item === null ? undefined : RARITY_COLOR[item.rarity];
  panel(ctx, r, { tone: L.compact ? 'raised' : 'base', accent: L.compact ? color : undefined, glow: L.compact });
  if (L.popupClose !== null) button(ctx, L.popupClose, '×', { kind: 'ghost' });
  if (item === null || (ui.sel?.where === 'container' && !ui.revealed.has(item.id))) {
    text(ctx, '아이템을 누르면 자세히 볼 수 있고, 끌어서 가방·주머니·장비 칸·왼쪽 칸으로 옮길 수 있습니다', r.x + 14 * s, r.y + 14 * s, 12 * s, T.textDim);
    text(ctx, '놓을 자리에 그대로 안 들어가면 자동으로 돌려서 넣습니다', r.x + 14 * s, r.y + 34 * s, 12 * s, T.textFaint);
    return;
  }
  const c = RARITY_COLOR[item.rarity];
  const b = itemBase(item);
  const warnY = L.compact ? L.actions[0].y - 24 : r.y + r.h - 22 * s;
  // 상세창 왼쪽 대형 아이템 아이콘 쇼케이스 프레임 (원본 비율 유지 · 등급 오라)
  const boxH = L.compact ? Math.max(64, Math.min(112, warnY - r.y - 16)) : Math.max(72, r.h - 24 * s);
  const boxW = L.compact ? Math.min(92, boxH) : Math.min(104 * s, boxH);
  const iconBox: Rect = { x: r.x + 12 * s, y: r.y + 12 * s, w: boxW, h: boxH };
  ctx.save();
  const bg = ctx.createRadialGradient(iconBox.x + iconBox.w / 2, iconBox.y + iconBox.h * 0.52, 4, iconBox.x + iconBox.w / 2, iconBox.y + iconBox.h * 0.52, Math.max(iconBox.w, iconBox.h) * 0.72);
  bg.addColorStop(0, item.rarity === 'plain' ? 'rgba(62,54,44,0.92)' : `${c}33`);
  bg.addColorStop(1, 'rgba(14,11,8,0.94)');
  ctx.fillStyle = bg;
  roundRect(ctx, iconBox.x, iconBox.y, iconBox.w, iconBox.h, 6);
  ctx.fill();
  drawRarityFx(ctx, iconBox, item.rarity, now);
  drawItemIcon(ctx, iconBox, item.baseId, false, Math.max(4, 6 * s), item.artifactId);
  ctx.strokeStyle = c;
  ctx.lineWidth = item.rarity === 'artifact' || item.rarity === 'named' ? 2.2 : 1.5;
  roundRect(ctx, iconBox.x + 0.5, iconBox.y + 0.5, iconBox.w - 1, iconBox.h - 1, 6);
  ctx.stroke();
  ctx.restore();

  const textX = iconBox.x + iconBox.w + 12 * s;
  const textRight = L.compact ? r.x + r.w - 14 * s : Math.min(r.x + r.w - 14 * s, Math.min(...L.actions.map((a) => a.x)) - 12 * s);
  const titleRight = L.compact ? r.x + r.w - 58 : textRight;
  const titleAvailW = Math.max(40, titleRight - textX);
  const fullTitle = itemTitle(item);
  let titleSize = 15 * s;
  let titleMax = Math.max(12, Math.floor(19 * s));
  ctx.font = font(titleSize, true, true, titleMax);
  if (ctx.measureText(fullTitle).width > titleAvailW) {
    titleSize = 13 * s;
    titleMax = Math.max(11, Math.floor(15 * s));
    ctx.font = font(titleSize, true, true, titleMax);
    if (ctx.measureText(fullTitle).width > titleAvailW) {
      titleSize = 11.5 * s;
      titleMax = Math.max(10, Math.floor(13 * s));
    }
  }
  txt(ctx, fit(ctx, fullTitle, titleAvailW, titleSize, true, true, titleMax), textX, r.y + 10 * s, titleSize, c, { bold: true, title: true, maxPx: titleMax });
  const divY = r.y + 10 * s + fontPx(titleSize, titleMax) + 5 * s;
  divider(ctx, textX, divY, Math.max(40, Math.min(260 * s, textRight - textX)), c);
  // 옵션이 많아도 겹치지 않게: 글 영역은 아이콘 오른쪽~행동 버튼 왼쪽(PC) · 위(작은 화면)까지 자동 배치
  const textTop = divY + 6 * s;
  const textBottom = warnY - 4 * s;
  drawLineBlock(ctx, itemLines(item), { x: textX, y: textTop, w: Math.max(40, textRight - textX), h: textBottom - textTop }, 11.5 * s, { first: T.textSub, rest: '#f0e4c8', star: T.goldHi, boldFirst: true, boldRest: true });
  if (b.slot !== 'valuable' && b.slot !== 'consumable' && b.slot !== 'material' && b.slot !== 'pouch' && b.slot !== 'gold' && slotsForItem(state, item).length === 0) text(ctx, '이 직업은 착용할 수 없다', textX, warnY, 11 * s, '#ff9a8a');
  if (ui.sel?.where === 'equip' && (ui.sel.slot === 'main' || ui.sel.slot === 'sub')) {
    text(ctx, '무기는 가방의 다른 무기를 장착해서 교체합니다', textX, warnY, 11 * s, T.textDim);
  }
  actionsFor(state, ui).forEach((a, i) => button(ctx, L.actions[i], a.label, { s, kind: a.danger === true ? 'danger' : i === 0 ? 'primary' : 'normal' }));
}

// ---- 끌어서 옮기기 -------------------------------------------------------------

function findDragItem(state: GameState, itemId: number): Item | null {
  for (const e of state.bag) if (e.item.id === itemId) return e.item;
  for (const e of state.pocket) if (e.item.id === itemId) return e.item;
  for (const s of EQUIP_SLOTS) if (state.equipment[s]?.id === itemId) return state.equipment[s];
  return accessibleContainer(state)?.items.find((it) => it.id === itemId) ?? null;
}

type Drop =
  | { kind: 'stack'; targetId: number; ok: boolean }
  | { kind: 'sealVoid'; pouchId: number; ok: boolean; reason?: string }
  | { kind: 'grid'; target: 'bag' | 'pocket'; x: number; y: number; rot: boolean; ok: boolean }
  | { kind: 'equip'; slot: EquipSlot; ok: boolean }
  | { kind: 'container'; ok: boolean };

/** 손을 떼면 어디에 놓일지. 가방·주머니는 잡은 칸 기준으로 맞추고, 안 맞으면 자동 회전을 시도한다 */
function dropTarget(state: GameState, L: InvLayout, d: DragState, item: Item): Drop | null {
  // 던전 금화를 골드 주머니 위에 직접 놓으면 합산한다
  if (item.baseId === 'dungeonGold') {
    const under = hitGrid(state.bag, L.bag, L.cell, d.px, d.py);
    if (under !== undefined && under.item.baseId === 'goldPouch') {
      return { kind: 'stack', targetId: under.item.id, ok: stackRoom(under.item) > 0 };
    }
  }
  // 던전 탐험 중 가방의 공허 주머니 위에 끌어다 놓으면 봉인한다
  if (state.phase === 'explore' && d.from !== 'equip' && !isVoidPouch(item) && item.baseId !== 'goldPouch' && item.baseId !== 'dungeonGold') {
    const under = hitGrid(state.bag, L.bag, L.cell, d.px, d.py);
    if (under !== undefined && under.item.id !== item.id && isVoidPouch(under.item)) {
      const b = itemBase(item);
      const chk = canSealInVoidPouch(under.item, item, b.w, b.h);
      return { kind: 'sealVoid', pouchId: under.item.id, ok: chk.ok, reason: chk.reason };
    }
  }
  // 같은 소모품 위에 놓으면 합친다
  if (isConsumable(item)) {
    const under = hitGrid(state.bag, L.bag, L.cell, d.px, d.py);
    if (under !== undefined && under.item.id !== item.id && under.item.baseId === item.baseId) return { kind: 'stack', targetId: under.item.id, ok: canStack(item, under.item) };
  }
  for (const target of ['bag', 'pocket'] as const) {
    const grid = target === 'bag' ? L.bag : L.pocket;
    const margin = L.cell * 0.5;
    if (d.px < grid.x - margin || d.px > grid.x + grid.w + margin || d.py < grid.y - margin || d.py > grid.y + grid.h + margin) continue;
    const fx = Math.floor((d.px - grid.x) / L.cell);
    const fy = Math.floor((d.py - grid.y) / L.cell);
    const entries = target === 'bag' ? state.bag : state.pocket;
    const [cols, rows] = gridSize(state, target);
    const allowed = target === 'bag' || pocketAllowed(item);
    const spot = allowed ? autoPlace(entries, cols, rows, item, fx, fy, d.grabDx, d.grabDy, d.rot, d.from === target ? item.id : -1) : null;
    if (spot !== null) return { kind: 'grid', target, x: spot.x, y: spot.y, rot: spot.rot, ok: true };
    return { kind: 'grid', target, x: fx - d.grabDx, y: fy - d.grabDy, rot: d.rot, ok: false };
  }
  for (const slot of EQUIP_SLOTS) {
    if (inRect(L.equip[slot], d.px, d.py)) {
      if (slot === 'pouch' && item.baseId === 'dungeonGold' && state.equipment.pouch !== null) {
        return { kind: 'stack', targetId: state.equipment.pouch.id, ok: stackRoom(state.equipment.pouch) > 0 };
      }
      return { kind: 'equip', slot, ok: d.from !== 'equip' && slotsForItem(state, item).includes(slot) };
    }
  }
  if (inRect(L.container, d.px, d.py)) return { kind: 'container', ok: d.from !== 'container' && item.baseId !== 'goldPouch' };
  return null;
}

function drawDragGhost(ctx: CanvasRenderingContext2D, L: InvLayout, state: GameState, ui: InvUi, now: number): void {
  const d = ui.drag;
  if (d === null) return;
  const item = findDragItem(state, d.itemId);
  if (item === null) return;
  const drop = dropTarget(state, L, d, item);
  const b = itemBase(item);
  if (drop !== null && drop.kind === 'stack') {
    const pouchIt = state.equipment.pouch;
    if (pouchIt !== null && pouchIt.id === drop.targetId) {
      const r = L.equip.pouch;
      ctx.fillStyle = drop.ok ? 'rgba(80,200,110,0.35)' : 'rgba(230,70,70,0.35)';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      const n = Math.min(stackRoom(pouchIt), stackCount(item));
      text(ctx, drop.ok ? `합산 +${n}G` : '주머니 가득 참', r.x + r.w / 2, r.y - 14 * L.s, 11 * L.s, drop.ok ? '#6fe08a' : '#ff8a8a', 'center', true);
    }
    const e = state.bag.find((x) => x.item.id === drop.targetId);
    if (e !== undefined) {
      const r = entryRect(L.bag, L.cell, e);
      ctx.fillStyle = drop.ok ? 'rgba(80,200,110,0.35)' : 'rgba(230,70,70,0.35)';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = drop.ok ? '#6fe08a' : '#ff6a6a';
      ctx.lineWidth = 2;
      ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
      const n = Math.min(stackRoom(e.item), stackCount(item));
      const stackLabel = e.item.baseId === 'goldPouch' ? (drop.ok ? `합산 +${n}G` : '주머니 가득 참') : drop.ok ? `합치기 +${n}` : '가득 찼다';
      text(ctx, stackLabel, r.x + r.w / 2, r.y - 16 * L.s, 11 * L.s, drop.ok ? '#6fe08a' : '#ff8a8a', 'center', true);
    }
  }
  if (drop !== null && drop.kind === 'sealVoid') {
    const pe = state.bag.find((x) => x.item.id === drop.pouchId);
    if (pe !== undefined) {
      const r = entryRect(L.bag, L.cell, pe);
      ctx.fillStyle = drop.ok ? 'rgba(176,112,255,0.42)' : 'rgba(230,70,70,0.35)';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = drop.ok ? '#e2b8ff' : '#ff6a6a';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
      text(ctx, drop.ok ? '공허 봉인 (사망 시 보존)' : (drop.reason ?? '봉인 불가'), r.x + r.w / 2, r.y - 16 * L.s, 11 * L.s, drop.ok ? '#e6c4ff' : '#ff8a8a', 'center', true);
    }
  }
  if (drop !== null && drop.kind === 'grid') {
    const grid = drop.target === 'bag' ? L.bag : L.pocket;
    const w = drop.rot ? b.h : b.w;
    const h = drop.rot ? b.w : b.h;
    const r = { x: grid.x + drop.x * L.cell, y: grid.y + drop.y * L.cell, w: w * L.cell, h: h * L.cell };
    ctx.fillStyle = drop.ok ? 'rgba(80,200,110,0.35)' : 'rgba(230,70,70,0.35)';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = drop.ok ? '#6fe08a' : '#ff6a6a';
    ctx.lineWidth = 2;
    ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    drawItemTile(ctx, { x: r.x + 3, y: r.y + 3, w: r.w - 6, h: r.h - 6 }, item, false, L.s, now, 0.85, drop.rot);
    if (drop.ok && drop.rot !== d.rot) text(ctx, '↻ 자동 회전', r.x + r.w / 2, r.y - 16 * L.s, 11 * L.s, '#6fe08a', 'center', true);
    return;
  }
  const w = (d.rot ? b.h : b.w) * L.cell;
  const h = (d.rot ? b.w : b.h) * L.cell;
  const r = { x: d.px - (d.grabDx + 0.5) * L.cell, y: d.py - (d.grabDy + 0.5) * L.cell, w, h };
  drawItemTile(ctx, r, item, false, L.s, now, 0.8, d.rot);
  if (drop !== null && drop.kind !== 'stack' && drop.kind !== 'sealVoid') {
    const ok = drop.ok;
    const label = drop.kind === 'equip' ? (ok ? `${EQUIP_SLOT_LABEL[drop.slot]}에 장착` : '여기에는 낄 수 없다') : ok ? (state.phase === 'lobby' ? '창고에 넣기' : '버리기') : item.baseId === 'goldPouch' ? '버릴 수 없다' : '';
    if (label !== '') text(ctx, label, d.px, r.y - 18 * L.s, 12 * L.s, ok ? '#6fe08a' : '#ff8a8a', 'center', true);
  }
}

/** 이펙트(불꽃·고리·빛줄기·번쩍임) 그리기 */
export function drawFx(ctx: CanvasRenderingContext2D, w: number, h: number, ui: InvUi, now: number, s: number): void {
  ui.particles = ui.particles.filter((p) => now - p.born < p.life);
  ui.bursts = ui.bursts.filter((b) => now < b.until);
  for (const b of ui.bursts) {
    const t = (now - b.born) / (b.until - b.born);
    if (b.rays) {
      // 유니크: 회전하는 빛줄기
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(now / 900);
      const len = 140 * s * (0.6 + 0.4 * Math.sin(t * Math.PI));
      ctx.globalAlpha = 0.55 * (1 - t);
      for (let i = 0; i < 12; i++) {
        ctx.rotate((Math.PI * 2) / 12);
        const g = ctx.createLinearGradient(0, 0, len, 0);
        g.addColorStop(0, 'rgba(255,230,150,0.9)');
        g.addColorStop(1, 'rgba(255,180,60,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(len, -10 * s);
        ctx.lineTo(len, 10 * s);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ctx.strokeStyle = b.color;
    const radius = (10 + t * 90) * s;
    // 흐림 대신 넓고 옅은 고리를 한 번 더 그린다
    ctx.lineWidth = 10 * s;
    ctx.globalAlpha = (1 - t) * 0.25;
    ctx.beginPath();
    ctx.arc(b.x, b.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1 - t;
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.arc(b.x, b.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  for (const p of ui.particles) {
    const age = (now - p.born) / 1000;
    const x = p.x + p.vx * age;
    const y = p.y + p.vy * age + 0.5 * 420 * s * age * age;
    ctx.globalAlpha = Math.max(0, 1 - (now - p.born) / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(x, y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (now < ui.flashUntil) {
    ctx.fillStyle = `rgba(255,220,140,${(0.28 * (ui.flashUntil - now)) / 320})`;
    ctx.fillRect(0, 0, w, h);
  }
}

// ---- 입력 ------------------------------------------------------------------

export type InvHit =
  | { kind: 'close' }
  | { kind: 'takeAll' }
  | { kind: 'storeAll' }
  | { kind: 'sort' }
  | { kind: 'filter'; cat: ItemCategory }
  | { kind: 'tidy' }
  | { kind: 'page'; delta: number }
  | { kind: 'select'; sel: InvSel }
  | { kind: 'action'; index: number }
  | { kind: 'none' };

function hitGrid(entries: readonly GridEntry[], grid: Rect, cell: number, x: number, y: number): GridEntry | undefined {
  if (!inRect(grid, x, y)) return undefined;
  const cx = Math.floor((x - grid.x) / cell);
  const cy = Math.floor((y - grid.y) / cell);
  return entries.find((e) => {
    const [w, h] = entryDims(e);
    return cx >= e.x && cx < e.x + w && cy >= e.y && cy < e.y + h;
  });
}

export function hitInventory(state: GameState, ui: InvUi, w: number, h: number, top: number, x: number, y: number): InvHit {
  const L = invLayout(w, h, top, ui.view, bagDims(state));
  if (state.phase !== 'lobby' && inRect(L.close, x, y)) return { kind: 'close' };
  // 작은 화면에서는 팝업이 열려 있을 때만 행동 버튼이 있다
  if (!L.compact || popupOpen(ui)) {
    const acts = actionsFor(state, ui);
    for (let i = 0; i < acts.length; i++) if (inRect(L.actions[i], x, y)) return { kind: 'action', index: i };
  }
  if (state.bag.length > 1 && (!L.compact || ui.view === 'bag') && inRect(L.tidy, x, y)) return { kind: 'tidy' };
  const c = accessibleContainer(state);
  if (c !== undefined && c.kind === 'stash' && storableCount(state) > 0 && inRect(L.takeAll, x, y)) return { kind: 'storeAll' };
  if (c !== undefined && c.items.length > 0) {
    const isStash = c.kind === 'stash';
    if (!isStash && inRect(L.takeAll, x, y)) return { kind: 'takeAll' };
    if (isStash && c.items.length > 1 && inRect(L.sort, x, y)) return { kind: 'sort' };
    const items = visibleItems(c, ui);
    const rows = perPage(L, isStash);
    const pages = Math.max(1, Math.ceil(items.length / rows));
    const page = Math.max(0, Math.min(ui.page, pages - 1));
    if (pages > 1) {
      if (inRect(L.pagePrev, x, y)) return page > 0 ? { kind: 'page', delta: page - 1 - ui.page } : { kind: 'none' };
      if (inRect(L.pageNext, x, y)) return page < pages - 1 ? { kind: 'page', delta: page + 1 - ui.page } : { kind: 'none' };
    }
    const start = page * rows;
    for (let i = 0; i < rows; i++) {
      const it = items[start + i];
      if (it !== undefined && inRect(rowRect(L, i, isStash), x, y)) return { kind: 'select', sel: { where: 'container', itemId: it.id } };
    }
  }
  const be = hitGrid(state.bag, L.bag, L.cell, x, y);
  if (be !== undefined) return { kind: 'select', sel: { where: 'bag', itemId: be.item.id } };
  const pe = hitGrid(state.pocket, L.pocket, L.cell, x, y);
  if (pe !== undefined) return { kind: 'select', sel: { where: 'pocket', itemId: pe.item.id } };
  for (const slot of EQUIP_SLOTS) {
    if (inRect(L.equip[slot], x, y) && state.equipment[slot] !== null) return { kind: 'select', sel: { where: 'equip', slot } };
  }
  return { kind: 'none' };
}

/**
 * 누르는 순간: 아이템이면 선택하고 끌기를 준비한다. 버튼 등은 그대로 돌려준다.
 * 작은 화면: 팝업 밖을 누르면 팝업을 닫고, 가방/장비 탭을 누르면 패널을 바꾼다.
 */
export function invPointerDown(state: GameState, ui: InvUi, w: number, h: number, top: number, x: number, y: number, touch = false): InvHit {
  pruneMissingSel(state, ui);
  const L = invLayout(w, h, top, ui.view, bagDims(state));
  ui.press = null;
  ui.drag = null;
  if (L.compact) {
    if (popupOpen(ui)) {
      if (L.popupClose !== null && inRect(L.popupClose, x, y)) {
        closePopup(ui);
        return { kind: 'none' };
      }
      const hit = hitInventory(state, ui, w, h, top, x, y);
      if (hit.kind === 'action') return hit;
      if (inRect(L.detail, x, y)) return { kind: 'none' };
      closePopup(ui);
      ui.sel = null;
    }
    if (L.tabBag !== null && inRect(L.tabBag, x, y)) {
      ui.view = 'bag';
      return { kind: 'none' };
    }
    if (L.tabEquip !== null && inRect(L.tabEquip, x, y)) {
      ui.view = 'equip';
      return { kind: 'none' };
    }
  }
  const statHit = hitStatsCard(L, state, x, y);
  // 터치는 마우스 올림이 없다: 누른 즉시 고정 설명만 쓴다 (남은 hover 때문에 한 번 더 눌러야 하던 것)
  if (touch) ui.hoverStat = null;
  if (statHit !== null) {
    ui.pinnedStat = ui.pinnedStat === statHit ? null : statHit;
    return { kind: 'none' };
  }
  ui.pinnedStat = null;
  const hit = hitInventory(state, ui, w, h, top, x, y);
  if (hit.kind === 'select') {
    ui.sel = hit.sel;
    ui.press = { x0: x, y0: y, touch };
  }
  return hit;
}

/** 손가락이 8px 이상 움직이면 끌기 시작. 터치는 미리보기를 손가락 위로 띄운다 */
export function invPointerMove(state: GameState, ui: InvUi, w: number, h: number, top: number, x: number, y: number): void {
  const Lnow = invLayout(w, h, top, ui.view, bagDims(state));
  if (ui.drag !== null) {
    ui.hoverStat = null;
    ui.pinnedStat = null;
    ui.drag.px = x;
    ui.drag.py = y - ui.drag.lift;
    // 작은 화면: 끌면서 가방/장비 탭 위에 올리면 그쪽 패널로 바뀐다
    const L = invLayout(w, h, top, ui.view, bagDims(state));
    if (L.tabBag !== null && inRect(L.tabBag, ui.drag.px, ui.drag.py)) ui.view = 'bag';
    if (L.tabEquip !== null && inRect(L.tabEquip, ui.drag.px, ui.drag.py)) ui.view = 'equip';
    return;
  }
  if (ui.press === null) {
    if (!UI.touch) ui.hoverStat = hitStatsCard(Lnow, state, x, y);
    return;
  }
  if (ui.sel === null) return;
  if (Math.hypot(x - ui.press.x0, y - ui.press.y0) < 8) return;
  ui.hoverStat = null;
  ui.pinnedStat = null;
  const L = invLayout(w, h, top, ui.view, bagDims(state));
  const sel = ui.sel;
  const item = selectedItem(state, sel);
  if (item === null) return;
  const b = itemBase(item);
  let grabDx = Math.floor((b.w - 1) / 2);
  let grabDy = Math.floor((b.h - 1) / 2);
  let rot = false;
  switch (sel.where) {
    case 'container':
      if (!ui.revealed.has(item.id)) return; // 아직 살펴보지 않은 것은 못 꺼낸다
      break;
    case 'equip':
      if (sel.slot === 'main' || sel.slot === 'sub') return; // 무기는 교체로만
      break;
    case 'bag':
    case 'pocket': {
      const grid = sel.where === 'bag' ? L.bag : L.pocket;
      const e = (sel.where === 'bag' ? state.bag : state.pocket).find((x2) => x2.item.id === item.id);
      if (e === undefined) return;
      const [ew, eh] = entryDims(e);
      rot = e.rot;
      grabDx = Math.max(0, Math.min(ew - 1, Math.floor((ui.press.x0 - grid.x) / L.cell) - e.x));
      grabDy = Math.max(0, Math.min(eh - 1, Math.floor((ui.press.y0 - grid.y) / L.cell) - e.y));
      break;
    }
  }
  const lift = ui.press.touch ? TOUCH_LIFT : 0;
  closePopup(ui);
  ui.drag = { itemId: item.id, from: sel.where, grabDx, grabDy, w: b.w, h: b.h, rot, px: x, py: y - lift, lift };
}

function selKey(sel: InvSel): string {
  if (sel === null) return '';
  return sel.where === 'equip' ? `equip:${sel.slot}` : `${sel.where}:${sel.itemId}`;
}

/** 두 번 눌렀을 때의 빠른 이동: 상자·창고 → 가방, 가방 → 창고(로비), 주머니 → 가방, 장비 → 가방 */
export function quickMoveCmd(state: GameState, ui: InvUi): Exclude<Cmd, null> | null {
  const sel = ui.sel;
  const item = selectedItem(state, sel);
  if (sel === null || item === null) return null;
  switch (sel.where) {
    case 'container': {
      const c = accessibleContainer(state);
      if (c === undefined || !ui.revealed.has(item.id)) return null;
      return { kind: 'take', containerId: c.id, itemId: item.id };
    }
    case 'bag':
      return state.phase === 'lobby' && item.baseId !== 'goldPouch' ? { kind: 'drop', itemId: item.id } : null;
    case 'pocket':
      return { kind: 'unpocket', itemId: item.id };
    case 'equip':
      return sel.slot === 'main' || sel.slot === 'sub' || sel.slot === 'pouch' ? null : { kind: 'unequip', slot: sel.slot };
  }
}

/**
 * 손을 뗄 때: 끌던 중이면 놓은 자리에 맞는 명령을 돌려준다.
 * 끌지 않고 누르기만 했으면: 두 번째 누름이면 빠른 이동 명령, 첫 누름이면 (작은 화면) 잠시 뒤 상세 팝업.
 */
export function invPointerUp(state: GameState, ui: InvUi, w: number, h: number, top: number, now: number): Exclude<Cmd, null> | null {
  const d = ui.drag;
  const pressed = ui.press !== null;
  ui.press = null;
  ui.drag = null;
  const L = invLayout(w, h, top, ui.view, bagDims(state));
  if (d === null) {
    if (!pressed || ui.sel === null) return null;
    const key = selKey(ui.sel);
    if (ui.lastTap !== null && ui.lastTap.key === key && now - ui.lastTap.t < DOUBLE_TAP_MS) {
      ui.lastTap = null;
      closePopup(ui);
      const cmd = quickMoveCmd(state, ui);
      if (cmd !== null) return cmd;
      if (L.compact) ui.popup = true; // 빠른 이동이 없는 것은 바로 상세를 연다
      return null;
    }
    ui.lastTap = { key, t: now };
    if (L.compact) ui.popupAt = now + DOUBLE_TAP_MS;
    return null;
  }
  const item = findDragItem(state, d.itemId);
  if (item === null) return null;
  const drop = dropTarget(state, L, d, item);
  if (drop === null || !drop.ok) return null;
  switch (drop.kind) {
    case 'stack':
      return { kind: 'stack', itemId: item.id, targetId: drop.targetId };
    case 'sealVoid':
      return { kind: 'sealVoid', itemId: item.id, pouchId: drop.pouchId };
    case 'grid':
      return { kind: 'place', itemId: item.id, target: drop.target, x: drop.x, y: drop.y, rot: drop.rot };
    case 'equip':
      return { kind: 'equip', itemId: item.id, slot: drop.slot };
    case 'container':
      return { kind: 'drop', itemId: item.id };
  }
}
