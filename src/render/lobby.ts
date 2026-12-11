// 로비: 위쪽 탭(직업 · 창고·장비 · 상인 · 소셜) + 골드 + 던전 입장. 창고·장비 탭은 인벤토리 화면을 그대로 쓴다.
import {
  affinityLevel,
  buyPrice,
  consumablePrice,
  currentQuest,
  fetchHave,
  levelPerk,
  MERCHANT_IDS,
  MERCHANTS,
  nextLevelAt,
  questDone,
  questText,
  type MerchantId,
  type MerchantsState,
} from '../merchants';
import { CLASSES, CLASS_IDS, SKILLS, type ClassId } from '../sim/data';
import { accessibleContainer } from '../sim/inventory';
import { ITEM_BASES, itemLines, itemTitle, itemValue, RARITY_COLOR } from '../sim/items';
import type { GameState, Item } from '../sim/types';
import { drawButton, drawFx, drawShine, type InvUi } from './inventory';
import { FONT, fontPx, inRect, MIN_TOUCH, UI, type Rect } from './layout';

export type LobbyTab = 'class' | 'gear' | 'merchant' | 'social';
export const LOBBY_TABS: readonly LobbyTab[] = ['class', 'gear', 'merchant', 'social'];
const TAB_LABEL: Record<LobbyTab, string> = { class: '직업', gear: '창고·장비', merchant: '상인', social: '소셜' };

function text(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', bold = false, baseline: CanvasTextBaseline = 'top'): void {
  ctx.font = `${bold ? 'bold ' : ''}${fontPx(size)}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
}

function box(ctx: CanvasRenderingContext2D, r: Rect, fill: string, border: string, lw = 1): void {
  ctx.fillStyle = fill;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = border;
  ctx.lineWidth = lw;
  ctx.strokeRect(r.x + lw / 2, r.y + lw / 2, r.w - lw, r.h - lw);
}

function scaleOf(w: number, h: number): number {
  return Math.max(0.55, Math.min(1.15, Math.min(w / 1180, h / 700)));
}

// ---- 공통 테두리 ---------------------------------------------------------------

export interface LobbyLayout {
  s: number;
  /** 탭 줄 높이 (아래 내용은 이 아래부터) */
  top: number;
  tabs: Record<LobbyTab, Rect>;
  enter: Rect;
}

export function lobbyLayout(w: number, h: number): LobbyLayout {
  if (UI.compact) {
    // 작은 화면: 탭·입장 버튼 모두 44px 이상
    const tabs = {} as Record<LobbyTab, Rect>;
    // 탭 4개 + 오른쪽 골드 글자(약 150px) + 입장 버튼(150px)
    const tw = Math.min(100, (w - 8 * 2 - 150 - 150) / 4);
    LOBBY_TABS.forEach((t, i) => (tabs[t] = { x: 8 + i * (tw + 6), y: 4, w: tw, h: MIN_TOUCH }));
    return { s: 1, top: MIN_TOUCH + 8, tabs, enter: { x: w - 8 - 140, y: 4, w: 140, h: MIN_TOUCH } };
  }
  const s = scaleOf(w, h);
  const pad = 12 * s;
  const tabs = {} as Record<LobbyTab, Rect>;
  LOBBY_TABS.forEach((t, i) => (tabs[t] = { x: pad + i * 128 * s, y: 8 * s, w: 120 * s, h: 38 * s }));
  return { s, top: 54 * s, tabs, enter: { x: w - pad - 170 * s, y: 8 * s, w: 170 * s, h: 38 * s } };
}

export function drawLobbyChrome(ctx: CanvasRenderingContext2D, w: number, h: number, tab: LobbyTab, gold: number, classId: ClassId): void {
  const L = lobbyLayout(w, h);
  const s = L.s;
  ctx.fillStyle = '#0b0a12';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#14121e';
  ctx.fillRect(0, 0, w, L.top);
  for (const t of LOBBY_TABS) {
    const r = L.tabs[t];
    const on = t === tab;
    box(ctx, r, on ? '#2a2440' : 'rgba(20,18,30,0.9)', on ? '#ffd24a' : 'rgba(255,255,255,0.15)', on ? 2 : 1);
    text(ctx, TAB_LABEL[t], r.x + r.w / 2, r.y + r.h / 2, 14 * s, on ? '#ffe9a8' : '#cfcbe0', 'center', true, 'middle');
  }
  drawButton(ctx, L.enter, '던전 입장 ▶', s, 'primary');
  const cls = CLASSES[classId];
  text(ctx, `${cls.name}  ·  ${gold} 골드`, L.enter.x - 16 * s, L.enter.y + L.enter.h / 2, 15 * s, '#ffd24a', 'right', true, 'middle');
}

export function hitLobbyChrome(w: number, h: number, x: number, y: number): { kind: 'tab'; tab: LobbyTab } | { kind: 'enter' } | null {
  const L = lobbyLayout(w, h);
  if (inRect(L.enter, x, y)) return { kind: 'enter' };
  for (const t of LOBBY_TABS) if (inRect(L.tabs[t], x, y)) return { kind: 'tab', tab: t };
  return null;
}

// ---- 직업 탭 ----------------------------------------------------------------

export interface ClassTabInfo {
  /** 스킬체크 입력 지연 보정 (ms) */
  latencyMs: number;
  selected: ClassId;
  savedGear: Partial<Record<ClassId, number>>;
  stash: readonly Item[];
  pocket: readonly Item[];
  runs: number;
  escapes: number;
}

interface ClassLayout {
  cards: Rect[];
  reset: Rect;
  latMinus: Rect;
  latPlus: Rect;
}

function classLayout(w: number, h: number): ClassLayout {
  const L = lobbyLayout(w, h);
  const s = L.s;
  if (UI.compact) {
    const pad = 8;
    const cw = Math.min(380, (w - pad * 3) / 2);
    const y = L.top + 34;
    const ch = h - y - pad * 2 - MIN_TOUCH;
    const x0 = (w - cw * 2 - pad) / 2;
    const by = h - pad - MIN_TOUCH;
    return {
      cards: [
        { x: x0, y, w: cw, h: ch },
        { x: x0 + cw + pad, y, w: cw, h: ch },
      ],
      reset: { x: w - pad - 120, y: by, w: 120, h: MIN_TOUCH },
      latMinus: { x: pad + 132, y: by, w: MIN_TOUCH + 8, h: MIN_TOUCH },
      latPlus: { x: pad + 132 + MIN_TOUCH + 8 + 76, y: by, w: MIN_TOUCH + 8, h: MIN_TOUCH },
    };
  }
  const bh = 34 * s;
  const by = h - 12 * s - bh;
  const cw = Math.min(380 * s, w * 0.43);
  const ch = Math.min(340 * s, h - L.top - 150 * s);
  const gap = 28 * s;
  const x0 = (w - cw * 2 - gap) / 2;
  const y = L.top + 80 * s;
  return {
    cards: [
      { x: x0, y, w: cw, h: ch },
      { x: x0 + cw + gap, y, w: cw, h: ch },
    ],
    reset: { x: w - 12 * s - 130 * s, y: by, w: 130 * s, h: bh },
    latMinus: { x: 12 * s + 150 * s, y: by, w: 44 * s, h: bh },
    latPlus: { x: 12 * s + 150 * s + 44 * s + 80 * s, y: by, w: 44 * s, h: bh },
  };
}

function valueOf(items: readonly Item[]): number {
  return items.reduce((a, it) => a + itemValue(it), 0);
}

export function drawClassTab(ctx: CanvasRenderingContext2D, w: number, h: number, info: ClassTabInfo): void {
  const L = lobbyLayout(w, h);
  const s = L.s;
  const C = classLayout(w, h);
  const summary = `창고 ${info.stash.length}개 (가치 ${valueOf(info.stash)}) · 안전 주머니 ${info.pocket.length}개 · 탈출 ${info.escapes}/${info.runs}판`;
  if (UI.compact) {
    text(ctx, `직업 고르기 · ${summary}`, w / 2, L.top + 8, 13, '#d8c8ff', 'center');
  } else {
    text(ctx, '직업을 고르세요', w / 2, L.top + 18 * s, 20 * s, '#f0e8ff', 'center', true);
    text(ctx, summary, w / 2, L.top + 48 * s, 13 * s, '#d8c8ff', 'center');
  }
  CLASS_IDS.forEach((id, i) => {
    const r = C.cards[i];
    const cls = CLASSES[id];
    const on = id === info.selected;
    box(ctx, r, on ? 'rgba(40,34,58,0.95)' : 'rgba(16,14,24,0.95)', on ? cls.color : 'rgba(255,255,255,0.15)', on ? 3 : 1);
    const x = r.x + 18 * s;
    // 작은 화면은 카드 높이에 맞춰 줄 간격을 줄인다
    const k = UI.compact ? Math.max(0.6, Math.min(1, (r.h - 20) / 200)) : s;
    let y = r.y + 14 * k;
    text(ctx, `${cls.name}${on ? '  ✔ 선택됨' : ''}`, x, y, 22 * s, cls.color, 'left', true);
    y += 36 * k;
    text(ctx, cls.trait, x, y, 13 * s, '#e8e6f2');
    y += 26 * k;
    const st = cls.stats;
    text(ctx, `민첩 ${st.agi} · 탐지력 ${st.det} · 재주 ${st.dex}`, x, y, 13 * s, '#cfcbe0');
    y += 22 * k;
    text(ctx, `힘 ${st.str} · 활력 ${st.vit}`, x, y, 13 * s, '#cfcbe0');
    y += 26 * k;
    text(ctx, `직업 스킬: ${SKILLS[cls.classSkill].name}`, x, y, 13 * s, '#cfcbe0');
    y += 26 * k;
    const saved = info.savedGear[id] ?? 0;
    text(ctx, saved > 0 ? `장비: 저장된 장비 ${saved}개` : '장비: 기본 장비 (커먼)', x, y, 13 * s, saved > 0 ? '#ffd24a' : '#9d99b5', 'left', saved > 0);
    y += 22 * k;
    const weapons = [cls.starter.main, cls.starter.sub]
      .filter((b): b is string => b !== undefined)
      .map((b) => ITEM_BASES[b].name)
      .join(' / ');
    text(ctx, `기본 무기: ${weapons}`, x, y, 12 * s, '#8d89a5');
  });
  if (!UI.compact) text(ctx, '직업을 바꿔도 창고와 안전 주머니는 같이 씁니다. 장비는 직업마다 따로 저장됩니다.', w / 2, C.cards[0].y + C.cards[0].h + 18 * s, 12 * s, '#8d89a5', 'center');
  box(ctx, C.reset, 'rgba(30,14,14,0.9)', 'rgba(255,120,120,0.5)');
  text(ctx, '기록 초기화', C.reset.x + C.reset.w / 2, C.reset.y + C.reset.h / 2, 13 * s, '#ffb0b0', 'center', false, 'middle');
  // 입력 지연 보정: 판정이 늦게 느껴지면 + (터치 화면은 보통 30~80ms)
  const mid = C.latMinus.y + C.latMinus.h / 2;
  text(ctx, '입력 지연 보정', C.latMinus.x - 10, mid, 13 * s, '#cfcbe0', 'right', true, 'middle');
  drawButton(ctx, C.latMinus, '−', s);
  drawButton(ctx, C.latPlus, '+', s);
  text(ctx, `${info.latencyMs}ms`, (C.latMinus.x + C.latMinus.w + C.latPlus.x) / 2, mid, 15 * s, '#ffe9a8', 'center', true, 'middle');
  if (!UI.compact || w > 760) {
    text(ctx, '판정이 늦게 느껴지면 +', C.latPlus.x + C.latPlus.w + 10, mid, 12 * s, '#8d89a5', 'left', false, 'middle');
  }
}

export type ClassHit = { kind: 'class'; id: ClassId } | { kind: 'reset' } | { kind: 'latency'; delta: number } | null;

export function hitClassTab(w: number, h: number, x: number, y: number): ClassHit {
  const C = classLayout(w, h);
  if (inRect(C.reset, x, y)) return { kind: 'reset' };
  if (inRect(C.latMinus, x, y)) return { kind: 'latency', delta: -10 };
  if (inRect(C.latPlus, x, y)) return { kind: 'latency', delta: 10 };
  for (let i = 0; i < CLASS_IDS.length; i++) if (inRect(C.cards[i], x, y)) return { kind: 'class', id: CLASS_IDS[i] };
  return null;
}

// ---- 상인 탭 ----------------------------------------------------------------

export interface MerchUi {
  merchant: MerchantId;
  mode: 'buy' | 'sell';
  page: number;
  /** 고른 줄: 'c:potion'(소모품) 또는 'i:<아이템 id>' */
  sel: string | null;
  message: string;
  messageUntil: number;
}

export function createMerchUi(): MerchUi {
  return { merchant: 'potion', mode: 'buy', page: 0, sel: null, message: '', messageUntil: 0 };
}

/** 상인 탭에 필요한 저장 정보 */
export interface MerchInfo {
  gold: number;
  merchants: MerchantsState;
}

interface MerchLayout {
  s: number;
  cards: Rect[];
  modeBuy: Rect;
  modeSell: Rect;
  list: Rect;
  rowH: number;
  rowsPerPage: number;
  prev: Rect;
  next: Rect;
  detail: Rect;
  action: Rect;
  extra: Rect;
  quest: Rect;
  questBtn: Rect;
}

/** 왼쪽 상인 3명 · 가운데 [사기|팔기] 목록과 상세 · 오른쪽 의뢰와 우호도 */
function merchLayout(w: number, h: number): MerchLayout {
  const L = lobbyLayout(w, h);
  const compact = UI.compact;
  const s = compact ? 1 : L.s;
  const pad = compact ? 8 : 14 * s;
  const top = L.top + (compact ? 4 : 12 * s);
  const availH = h - top - pad;
  const cardsW = compact ? Math.max(130, Math.min(170, w * 0.19)) : 230 * s;
  const questW = compact ? Math.max(200, Math.min(280, w * 0.3)) : 310 * s;
  const gap = compact ? 6 : 10 * s;
  const ch = compact ? (availH - gap * 2) / 3 : Math.min(116 * s, (availH - gap * 2) / 3);
  const cards = [0, 1, 2].map((i) => ({ x: pad, y: top + i * (ch + gap), w: cardsW, h: ch }));
  const mx = pad + cardsW + pad;
  const mw = w - mx - pad - questW - pad;
  const bh = compact ? MIN_TOUCH : 36 * s;
  const tw = compact ? 80 : 100 * s;
  const modeBuy = { x: mx, y: top, w: tw, h: bh };
  const modeSell = { x: mx + tw + 6, y: top, w: tw, h: bh };
  const nav = compact ? 46 : 52 * s;
  const prev = { x: mx + mw - nav * 2 - 6, y: top, w: nav, h: bh };
  const next = { x: mx + mw - nav, y: top, w: nav, h: bh };
  const dh = compact ? 108 : 150 * s;
  const detail = { x: mx, y: h - pad - dh, w: mw, h: dh };
  const abh = compact ? MIN_TOUCH : 38 * s;
  const action = { x: detail.x + detail.w - 8 - (compact ? 132 : 170 * s), y: detail.y + detail.h - 8 - abh, w: compact ? 132 : 170 * s, h: abh };
  const extra = { x: detail.x + 8, y: action.y, w: compact ? 128 : 150 * s, h: abh };
  const list = { x: mx, y: top + bh + 6, w: mw, h: detail.y - 6 - (top + bh + 6) };
  const rowH = compact ? 46 : 40 * s;
  const quest = { x: w - pad - questW, y: top, w: questW, h: availH };
  const questBtn = { x: quest.x + 8, y: quest.y + quest.h - 8 - abh, w: quest.w - 16, h: abh };
  return { s, cards, modeBuy, modeSell, list, rowH, rowsPerPage: Math.max(1, Math.floor(list.h / rowH)), prev, next, detail, action, extra, quest, questBtn };
}

function rowRectM(M: MerchLayout, i: number): Rect {
  return { x: M.list.x, y: M.list.y + i * M.rowH, w: M.list.w, h: M.rowH - 5 };
}

/** 폭에 맞게 자르고 …를 붙인다 */
function fitText(ctx: CanvasRenderingContext2D, str: string, maxW: number, size: number, bold = false): string {
  ctx.font = `${bold ? 'bold ' : ''}${fontPx(size)}px ${FONT}`;
  if (ctx.measureText(str).width <= maxW) return str;
  let out = str;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxW) out = out.slice(0, -1);
  return `${out}…`;
}

/** 폭에 맞게 여러 줄로 나눈다 (글자 단위) */
function wrapText(ctx: CanvasRenderingContext2D, str: string, maxW: number, size: number): string[] {
  ctx.font = `${fontPx(size)}px ${FONT}`;
  const lines: string[] = [];
  let cur = '';
  for (const ch of str) {
    if (ctx.measureText(cur + ch).width > maxW && cur !== '') {
      lines.push(cur);
      cur = ch.trimStart();
    } else cur += ch;
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

interface Row {
  key: string;
  title: string;
  color: string;
  price: number;
  item: Item | null;
  /** 소모품 줄일 때 소모품 id */
  consumable: string | null;
}

function stashItems(state: GameState): Item[] {
  return accessibleContainer(state)?.items ?? [];
}

/** 지금 목록에 보여 줄 줄들 */
function rowsFor(state: GameState, ui: MerchUi, info: MerchInfo): Row[] {
  const id = ui.merchant;
  const st = info.merchants[id];
  if (ui.mode === 'sell') {
    return stashItems(state).map((it) => ({ key: `i:${it.id}`, title: itemTitle(it), color: RARITY_COLOR[it.rarity], price: itemValue(it), item: it, consumable: null }));
  }
  const rows: Row[] = MERCHANTS[id].consumables.map((c) => ({
    key: `c:${c.id}`,
    title: `${ITEM_BASES[c.id].name} (늘 있음)`,
    color: '#e8e6f2',
    price: consumablePrice(id, c.price, st.affinity),
    item: null,
    consumable: c.id,
  }));
  for (const it of st.stock) rows.push({ key: `i:${it.id}`, title: itemTitle(it), color: RARITY_COLOR[it.rarity], price: buyPrice(it), item: it, consumable: null });
  return rows;
}

/** 고른 줄 (없으면 null) */
export function selectedRow(state: GameState, ui: MerchUi, info: MerchInfo): Row | null {
  return rowsFor(state, ui, info).find((r) => r.key === ui.sel) ?? null;
}

export function drawMerchantTab(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, ui: MerchUi, info: MerchInfo, fx: InvUi, now: number): void {
  const M = merchLayout(w, h);
  const s = M.s;
  const L = lobbyLayout(w, h);
  // 상인 카드
  MERCHANT_IDS.forEach((id, i) => {
    const r = M.cards[i];
    const def = MERCHANTS[id];
    const st = info.merchants[id];
    const on = ui.merchant === id;
    box(ctx, r, on ? 'rgba(40,34,58,0.96)' : 'rgba(16,14,24,0.95)', on ? def.color : 'rgba(255,255,255,0.15)', on ? 2.5 : 1);
    const q = currentQuest(id, st);
    const ready = q !== null && questDone(st, q, stashItems(state));
    text(ctx, fitText(ctx, def.name, r.w - 16, 14 * s, true), r.x + 8, r.y + 8, 14 * s, def.color, 'left', true);
    text(ctx, def.title, r.x + 8, r.y + 8 + 20 * s, 12 * s, '#cfcbe0');
    const lv = affinityLevel(st.affinity);
    const nx = nextLevelAt(st.affinity);
    text(ctx, `우호도 Lv${lv}${nx === null ? ' (최고)' : ` · ${st.affinity}/${nx}`}`, r.x + 8, r.y + r.h - 30 * s, 11 * s, '#ffe9a8');
    const ratio = nx === null ? 1 : st.affinity / nx;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(r.x + 8, r.y + r.h - 12 * s, r.w - 16, 5 * s);
    ctx.fillStyle = def.color;
    ctx.fillRect(r.x + 8, r.y + r.h - 12 * s, (r.w - 16) * Math.min(1, ratio), 5 * s);
    if (ready) text(ctx, '! 의뢰 완료', r.x + r.w - 8, r.y + 8, 11 * s, '#6fe08a', 'right', true);
  });

  // 사기 / 팔기
  drawModeTab(ctx, M.modeBuy, '사기', ui.mode === 'buy', s);
  drawModeTab(ctx, M.modeSell, '팔기', ui.mode === 'sell', s);
  const rows = rowsFor(state, ui, info);
  const pages = Math.max(1, Math.ceil(rows.length / M.rowsPerPage));
  const page = Math.min(ui.page, pages - 1);
  if (pages > 1) {
    drawButton(ctx, M.prev, '◀', s);
    drawButton(ctx, M.next, '▶', s);
    text(ctx, `${page + 1}/${pages}`, M.prev.x - 8, M.prev.y + M.prev.h / 2, 12 * s, '#cfcbe0', 'right', false, 'middle');
  }
  box(ctx, M.list, 'rgba(12,11,20,0.9)', 'rgba(255,255,255,0.1)');
  rows.slice(page * M.rowsPerPage, (page + 1) * M.rowsPerPage).forEach((row, i) => {
    const r = rowRectM(M, i);
    const sel = ui.sel === row.key;
    box(ctx, r, sel ? 'rgba(50,44,70,0.98)' : 'rgba(26,24,38,0.95)', sel ? '#ffffff' : row.color, sel ? 2 : 1);
    if (row.item !== null && row.item.rarity === 'unique') drawShine(ctx, r, now);
    const priceText = `${row.price} 골드`;
    text(ctx, fitText(ctx, row.title, r.w - 110, 12 * s, true), r.x + 10, r.y + r.h / 2, 12 * s, row.color, 'left', true, 'middle');
    text(ctx, priceText, r.x + r.w - 10, r.y + r.h / 2, 12 * s, ui.mode === 'buy' && row.price > info.gold ? '#ff8a8a' : '#ffd24a', 'right', false, 'middle');
  });
  if (rows.length === 0) {
    const empty = ui.mode === 'sell' ? '창고가 비어 있다' : '오늘은 들여놓은 물건이 없다';
    text(ctx, empty, M.list.x + M.list.w / 2, M.list.y + 24, 12 * s, '#6f6b88', 'center');
  }

  // 상세 + 사기/팔기 버튼
  box(ctx, M.detail, 'rgba(16,14,24,0.97)', 'rgba(255,255,255,0.15)');
  const row = selectedRow(state, ui, info);
  const dx = M.detail.x + 10;
  const maxW = M.detail.w - 20;
  if (row === null) {
    text(ctx, ui.mode === 'buy' ? '줄을 눌러 고른 뒤 구매 · 산 물건은 창고로 들어간다' : '팔 물건을 고르세요 · 가치만큼 골드를 받는다', dx, M.detail.y + 10, 12 * s, '#8d89a5');
  } else {
    const lines = row.item !== null ? itemLines(row.item) : [ITEM_BASES[row.consumable ?? 'potion'].desc, '3개씩 겹쳐 쌓인다 · 창고로 들어간다'];
    const maxLines = Math.max(1, Math.floor((M.action.y - M.detail.y - 14) / (15 * s)));
    lines.slice(0, maxLines).forEach((ln, i) => text(ctx, fitText(ctx, ln, maxW, 11 * s), dx, M.detail.y + 8 + i * 15 * s, 11 * s, i === 0 ? '#9d99b5' : '#e0dcef'));
  }
  if (ui.mode === 'buy') {
    const can = row !== null && row.price <= info.gold;
    drawButton(ctx, M.action, row === null ? '구매' : `구매 ${row.price}골드`, s, can ? 'primary' : 'normal');
  } else {
    drawButton(ctx, M.action, row === null ? '팔기' : `${row.price}골드에 팔기`, s, row !== null ? 'primary' : 'normal');
    drawButton(ctx, M.extra, '보물 전부 팔기', s);
  }

  drawQuestPanel(ctx, M, state, ui, info);
  if (now < ui.messageUntil) drawToast(ctx, w, L.top, ui.message);
  drawFx(ctx, w, h, fx, now, s);
}

function drawModeTab(ctx: CanvasRenderingContext2D, r: Rect, label: string, on: boolean, s: number): void {
  box(ctx, r, on ? '#2a2440' : 'rgba(20,18,30,0.9)', on ? '#ffd24a' : 'rgba(255,255,255,0.15)', on ? 2 : 1);
  text(ctx, label, r.x + r.w / 2, r.y + r.h / 2, 14 * s, on ? '#ffe9a8' : '#cfcbe0', 'center', true, 'middle');
}

/** 오른쪽: 상인 소개 · 우호도와 혜택 · 지금 의뢰와 진행 · 완료 버튼 */
function drawQuestPanel(ctx: CanvasRenderingContext2D, M: MerchLayout, state: GameState, ui: MerchUi, info: MerchInfo): void {
  const s = M.s;
  const r = M.quest;
  const id = ui.merchant;
  const def = MERCHANTS[id];
  const st = info.merchants[id];
  box(ctx, r, 'rgba(14,12,22,0.95)', def.color, 1.5);
  const x = r.x + 10;
  const maxW = r.w - 20;
  let y = r.y + 10;
  text(ctx, fitText(ctx, `${def.name} · ${def.title}`, maxW, 14 * s, true), x, y, 14 * s, def.color, 'left', true);
  y += 22 * s;
  for (const ln of wrapText(ctx, `“${def.greeting}”`, maxW, 11 * s).slice(0, 3)) {
    text(ctx, ln, x, y, 11 * s, '#a9a6c2');
    y += 15 * s;
  }
  y += 6 * s;
  const lv = affinityLevel(st.affinity);
  const nx = nextLevelAt(st.affinity);
  text(ctx, `우호도 Lv${lv} · ${levelPerk(id, st.affinity)}`, x, y, 12 * s, '#ffe9a8', 'left', true);
  y += 18 * s;
  text(ctx, nx === null ? `우호도 ${st.affinity} (최고 레벨)` : `우호도 ${st.affinity} / ${nx} (다음 레벨)`, x, y, 11 * s, '#cfcbe0');
  y += 22 * s;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + maxW, y);
  ctx.stroke();
  y += 8 * s;
  const q = currentQuest(id, st);
  if (q === null) {
    text(ctx, '모든 의뢰를 마쳤다', x, y, 13 * s, '#6fe08a', 'left', true);
    text(ctx, '새 의뢰와 이야기는 추후 추가된다', x, y + 20 * s, 11 * s, '#8d89a5');
    drawButton(ctx, M.questBtn, '의뢰 없음', s);
    return;
  }
  text(ctx, `의뢰 ${st.questIdx + 1}/${def.quests.length}`, x, y, 11 * s, '#9d99b5');
  y += 16 * s;
  for (const ln of wrapText(ctx, questText(q), maxW, 13 * s).slice(0, 2)) {
    text(ctx, ln, x, y, 13 * s, '#f0e8ff', 'left', true);
    y += 18 * s;
  }
  const have = q.kind === 'fetch' ? fetchHave(stashItems(state), q) : st.progress;
  const done = questDone(st, q, stashItems(state));
  text(ctx, q.kind === 'fetch' ? `창고에 ${Math.min(have, q.count)}/${q.count}개` : `처치 ${have}/${q.count}`, x, y + 2 * s, 12 * s, done ? '#6fe08a' : '#cfcbe0');
  y += 20 * s;
  text(ctx, `보상: 우호도 +${q.affinity} · ${q.gold}골드`, x, y, 11 * s, '#ffd24a');
  y += 16 * s;
  const hint = q.kind === 'kill' ? '처치 수는 탈출에 성공해야 반영된다' : '창고에 있는 물건을 낸다 (등급 무관)';
  if (y + 14 * s < M.questBtn.y - 4) text(ctx, fitText(ctx, hint, maxW, 10 * s), x, y, 10 * s, '#8d89a5');
  drawButton(ctx, M.questBtn, done ? (q.kind === 'fetch' ? '물건 내기 · 의뢰 완료' : '보고 · 의뢰 완료') : '아직 끝나지 않았다', s, done ? 'primary' : 'normal');
}

/** 작은 알림 (탭 줄 바로 아래 가운데) */
function drawToast(ctx: CanvasRenderingContext2D, w: number, top: number, message: string): void {
  const msg = fitText(ctx, message, w - 60, 14, true);
  ctx.font = `bold ${fontPx(14)}px ${FONT}`;
  const tw = ctx.measureText(msg).width + 28;
  const r = { x: (w - tw) / 2, y: top + 4, w: tw, h: 32 };
  box(ctx, r, 'rgba(20,18,30,0.96)', 'rgba(255,210,74,0.6)', 1.5);
  text(ctx, msg, w / 2, r.y + r.h / 2, 14, '#ffe9a8', 'center', true, 'middle');
}

export type MerchHit =
  | { kind: 'merchant'; id: MerchantId }
  | { kind: 'mode'; mode: 'buy' | 'sell' }
  | { kind: 'select'; key: string }
  | { kind: 'page'; delta: number }
  | { kind: 'buy' }
  | { kind: 'sell' }
  | { kind: 'sellValuables' }
  | { kind: 'quest' }
  | null;

export function hitMerchant(state: GameState, ui: MerchUi, info: MerchInfo, w: number, h: number, x: number, y: number): MerchHit {
  const M = merchLayout(w, h);
  for (let i = 0; i < MERCHANT_IDS.length; i++) if (inRect(M.cards[i], x, y)) return { kind: 'merchant', id: MERCHANT_IDS[i] };
  if (inRect(M.modeBuy, x, y)) return { kind: 'mode', mode: 'buy' };
  if (inRect(M.modeSell, x, y)) return { kind: 'mode', mode: 'sell' };
  if (inRect(M.prev, x, y)) return { kind: 'page', delta: -1 };
  if (inRect(M.next, x, y)) return { kind: 'page', delta: 1 };
  if (inRect(M.action, x, y)) return ui.mode === 'buy' ? { kind: 'buy' } : { kind: 'sell' };
  if (ui.mode === 'sell' && inRect(M.extra, x, y)) return { kind: 'sellValuables' };
  if (inRect(M.questBtn, x, y)) return { kind: 'quest' };
  const rows = rowsFor(state, ui, info);
  const start = ui.page * M.rowsPerPage;
  for (let i = 0; i < M.rowsPerPage; i++) {
    const row = rows[start + i];
    if (row !== undefined && inRect(rowRectM(M, i), x, y)) return { kind: 'select', key: row.key };
  }
  return null;
}

/** 구매 연출 위치 (구매 버튼 가운데) */
export function merchFxPoint(w: number, h: number): { x: number; y: number; s: number } {
  const M = merchLayout(w, h);
  return { x: M.action.x + M.action.w / 2, y: M.action.y, s: M.s };
}

// ---- 소셜 탭 (자리만) ------------------------------------------------------------

const SOCIAL_PANELS: readonly { title: string; lines: readonly string[]; button: string }[] = [
  { title: '친구', lines: ['친구 코드로 추가하고 접속 상태를 본다', '친구의 창고·장비 구경 (예정)'], button: '친구 추가' },
  { title: '파티', lines: ['친구와 파티를 꾸려 같은 던전에 들어간다', '파티원끼리 탈출구·지도 공유 (예정)'], button: '파티 만들기' },
  { title: '채팅', lines: ['로비 전체 채팅 · 파티 채팅 · 귓속말', '거래 제안 (예정)'], button: '채팅 열기' },
  { title: '결투장', lines: ['1:1 결투 (비동기 고스트부터)', '체급 리그와 명예 보상 (기획서 8장)'], button: '결투 신청' },
];

export function drawSocialTab(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const L = lobbyLayout(w, h);
  const s = UI.compact ? 1 : L.s;
  const pad = UI.compact ? 8 : 16 * s;
  const top = L.top + (UI.compact ? 30 : 46 * s);
  text(ctx, '소셜 · 서버(Firebase) 연결 후 열립니다', w / 2, L.top + (UI.compact ? 8 : 14 * s), 15 * s, '#f0e8ff', 'center', true);
  const cw = (w - pad * 3) / 2;
  const ch = (h - top - pad * 2) / 2;
  SOCIAL_PANELS.forEach((p, i) => {
    const r = { x: pad + (i % 2) * (cw + pad), y: top + Math.floor(i / 2) * (ch + pad), w: cw, h: ch };
    box(ctx, r, 'rgba(16,14,24,0.95)', 'rgba(255,255,255,0.15)');
    text(ctx, p.title, r.x + 12, r.y + 10, 16 * s, '#f0e8ff', 'left', true);
    text(ctx, '준비 중', r.x + r.w - 12, r.y + 12, 11 * s, '#ff9a4a', 'right', true);
    p.lines.forEach((ln, k) => text(ctx, fitText(ctx, ln, r.w - 24, 12 * s), r.x + 12, r.y + 38 * s + k * 18 * s, 12 * s, '#a9a6c2'));
    const bh = UI.compact ? MIN_TOUCH : 34 * s;
    const b = { x: r.x + 12, y: r.y + r.h - 10 - bh, w: Math.min(160, r.w - 24), h: bh };
    if (b.y > r.y + 38 * s + p.lines.length * 18 * s) {
      ctx.save();
      ctx.globalAlpha = 0.4;
      drawButton(ctx, b, p.button, s);
      ctx.restore();
    }
  });
}
