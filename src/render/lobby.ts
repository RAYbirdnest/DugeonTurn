// 로비: 위쪽 탭(직업 · 창고·장비 · 상점) + 골드 + 던전 입장. 창고·장비 탭은 인벤토리 화면을 그대로 쓴다.
import { CLASSES, CLASS_IDS, SKILLS, type ClassId } from '../sim/data';
import { accessibleContainer } from '../sim/inventory';
import { ITEM_BASES, itemBase, itemLines, itemTitle, itemValue, RARITY_COLOR } from '../sim/items';
import type { GameState, Item } from '../sim/types';
import { drawButton, drawFx, drawShine, REVEAL_MS, spawnRevealFx, type InvUi } from './inventory';
import { FONT, inRect, type Rect } from './layout';

export type LobbyTab = 'class' | 'gear' | 'shop';
export const LOBBY_TABS: readonly LobbyTab[] = ['class', 'gear', 'shop'];
const TAB_LABEL: Record<LobbyTab, string> = { class: '직업', gear: '창고·장비', shop: '상점' };

function text(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', bold = false, baseline: CanvasTextBaseline = 'top'): void {
  ctx.font = `${bold ? 'bold ' : ''}${Math.round(size)}px ${FONT}`;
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
  selected: ClassId;
  savedGear: Partial<Record<ClassId, number>>;
  stash: readonly Item[];
  pocket: readonly Item[];
  runs: number;
  escapes: number;
}

function classLayout(w: number, h: number): { cards: Rect[]; reset: Rect } {
  const L = lobbyLayout(w, h);
  const s = L.s;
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
    reset: { x: w - 12 * s - 130 * s, y: h - 12 * s - 34 * s, w: 130 * s, h: 34 * s },
  };
}

function valueOf(items: readonly Item[]): number {
  return items.reduce((a, it) => a + itemValue(it), 0);
}

export function drawClassTab(ctx: CanvasRenderingContext2D, w: number, h: number, info: ClassTabInfo): void {
  const L = lobbyLayout(w, h);
  const s = L.s;
  const C = classLayout(w, h);
  text(ctx, '직업을 고르세요', w / 2, L.top + 18 * s, 20 * s, '#f0e8ff', 'center', true);
  text(
    ctx,
    `창고 ${info.stash.length}개 (가치 ${valueOf(info.stash)}) · 안전 주머니 ${info.pocket.length}개 · 탈출 ${info.escapes}/${info.runs}판`,
    w / 2,
    L.top + 48 * s,
    13 * s,
    '#d8c8ff',
    'center',
  );
  CLASS_IDS.forEach((id, i) => {
    const r = C.cards[i];
    const cls = CLASSES[id];
    const on = id === info.selected;
    box(ctx, r, on ? 'rgba(40,34,58,0.95)' : 'rgba(16,14,24,0.95)', on ? cls.color : 'rgba(255,255,255,0.15)', on ? 3 : 1);
    const x = r.x + 18 * s;
    let y = r.y + 16 * s;
    text(ctx, `${cls.name}${on ? '  ✔ 선택됨' : ''}`, x, y, 22 * s, cls.color, 'left', true);
    y += 40 * s;
    text(ctx, cls.trait, x, y, 13 * s, '#e8e6f2');
    y += 28 * s;
    const st = cls.stats;
    text(ctx, `민첩 ${st.agi} · 탐지력 ${st.det} · 재주 ${st.dex}`, x, y, 13 * s, '#cfcbe0');
    y += 22 * s;
    text(ctx, `힘 ${st.str} · 활력 ${st.vit}`, x, y, 13 * s, '#cfcbe0');
    y += 28 * s;
    text(ctx, `직업 스킬: ${SKILLS[cls.classSkill].name}`, x, y, 13 * s, '#cfcbe0');
    y += 28 * s;
    const saved = info.savedGear[id] ?? 0;
    text(ctx, saved > 0 ? `장비: 저장된 장비 ${saved}개` : '장비: 기본 장비 (커먼)', x, y, 13 * s, saved > 0 ? '#ffd24a' : '#9d99b5', 'left', saved > 0);
    y += 22 * s;
    const weapons = [cls.starter.main, cls.starter.sub]
      .filter((b): b is string => b !== undefined)
      .map((b) => ITEM_BASES[b].name)
      .join(' / ');
    text(ctx, `기본 무기: ${weapons}`, x, y, 12 * s, '#8d89a5');
  });
  text(ctx, '직업을 바꿔도 창고와 안전 주머니는 같이 씁니다. 장비는 직업마다 따로 저장됩니다.', w / 2, C.cards[0].y + C.cards[0].h + 18 * s, 12 * s, '#8d89a5', 'center');
  box(ctx, C.reset, 'rgba(30,14,14,0.9)', 'rgba(255,120,120,0.5)');
  text(ctx, '기록 초기화', C.reset.x + C.reset.w / 2, C.reset.y + C.reset.h / 2, 13 * s, '#ffb0b0', 'center', false, 'middle');
}

export function hitClassTab(w: number, h: number, x: number, y: number): { kind: 'class'; id: ClassId } | { kind: 'reset' } | null {
  const C = classLayout(w, h);
  if (inRect(C.reset, x, y)) return { kind: 'reset' };
  for (let i = 0; i < CLASS_IDS.length; i++) if (inRect(C.cards[i], x, y)) return { kind: 'class', id: CLASS_IDS[i] };
  return null;
}

// ---- 상점 탭 ----------------------------------------------------------------

export type GoodId = 'potion' | 'axe' | 'box' | 'bigBox';

export interface ShopGood {
  id: GoodId;
  name: string;
  desc: string;
  price: number;
  classOnly: ClassId | null;
}

export const SHOP_GOODS: readonly ShopGood[] = [
  { id: 'potion', name: '회복 물약', desc: '창고로 들어간다 · 체력 35% 회복 · 3개씩 겹침', price: 30, classOnly: null },
  { id: 'axe', name: '작은 손도끼', desc: '창고로 들어간다 · 던져서 피해 · 전사만 사용', price: 20, classOnly: null },
  { id: 'box', name: '수상한 장비 상자', desc: '언커먼 이상 무작위 장비 1개 → 창고', price: 150, classOnly: null },
  { id: 'bigBox', name: '고급 장비 상자', desc: '레어 이상 무작위 장비 1개 → 창고', price: 500, classOnly: null },
];

export interface ShopUi {
  page: number;
  /** 판매하려고 고른 창고 아이템 */
  sel: number | null;
  /** 방금 연 장비 상자 */
  opened: { item: Item; born: number; fxDone: boolean } | null;
  message: string;
  messageUntil: number;
}

export function createShopUi(): ShopUi {
  return { page: 0, sel: null, opened: null, message: '', messageUntil: 0 };
}

interface ShopLayout {
  s: number;
  goods: Rect[];
  result: Rect;
  sellPanel: Rect;
  rowsTop: number;
  rowH: number;
  rowsPerPage: number;
  sell: Rect;
  sellValuables: Rect;
  prev: Rect;
  next: Rect;
}

function shopLayout(w: number, h: number): ShopLayout {
  const L = lobbyLayout(w, h);
  const s = L.s;
  const pad = 14 * s;
  const leftW = Math.min(460 * s, w * 0.45);
  const goods: Rect[] = SHOP_GOODS.map((_, i) => ({ x: pad, y: L.top + 48 * s + i * 74 * s, w: leftW, h: 66 * s }));
  const resultY = goods[goods.length - 1].y + 66 * s + 16 * s;
  const result = { x: pad, y: resultY, w: leftW, h: Math.max(90 * s, h - pad - resultY) };
  const sellPanel = { x: pad * 2 + leftW, y: L.top + 14 * s, w: w - pad * 3 - leftW, h: h - L.top - 14 * s - pad };
  const rowH = 40 * s;
  const rowsTop = sellPanel.y + 44 * s;
  const rowsPerPage = Math.max(1, Math.floor((sellPanel.h - 44 * s - 100 * s) / rowH));
  const by = sellPanel.y + sellPanel.h - 46 * s;
  return {
    s,
    goods,
    result,
    sellPanel,
    rowsTop,
    rowH,
    rowsPerPage,
    sell: { x: sellPanel.x + 10 * s, y: by, w: 150 * s, h: 36 * s },
    sellValuables: { x: sellPanel.x + 170 * s, y: by, w: 170 * s, h: 36 * s },
    prev: { x: sellPanel.x + sellPanel.w - 150 * s, y: by, w: 66 * s, h: 36 * s },
    next: { x: sellPanel.x + sellPanel.w - 76 * s, y: by, w: 66 * s, h: 36 * s },
  };
}

function sellRow(S: ShopLayout, i: number): Rect {
  return { x: S.sellPanel.x + 10 * S.s, y: S.rowsTop + i * S.rowH, w: S.sellPanel.w - 20 * S.s, h: S.rowH - 5 * S.s };
}

function stashItems(state: GameState): Item[] {
  return accessibleContainer(state)?.items ?? [];
}

/** 매 프레임: 연 상자가 다 열리면(등급별 시간) 연출을 낸다 */
export function updateShop(shop: ShopUi, fx: InvUi, w: number, h: number, now: number): void {
  const o = shop.opened;
  if (o === null || o.fxDone) return;
  if (now - o.born < REVEAL_MS[o.item.rarity] * 1.5) return;
  o.fxDone = true;
  const S = shopLayout(w, h);
  spawnRevealFx(fx, o.item.rarity, S.result.x + 60 * S.s, S.result.y + S.result.h / 2, now, S.s);
}

export function drawShopTab(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, shop: ShopUi, gold: number, fx: InvUi, now: number): void {
  const L = lobbyLayout(w, h);
  const S = shopLayout(w, h);
  const s = S.s;
  text(ctx, '상인 — 사기', S.goods[0].x, L.top + 16 * s, 16 * s, '#f0e8ff', 'left', true);
  SHOP_GOODS.forEach((g, i) => {
    const r = S.goods[i];
    const locked = g.classOnly !== null && g.classOnly !== state.hero.classId;
    const poor = gold < g.price;
    box(ctx, r, 'rgba(18,16,28,0.95)', 'rgba(255,255,255,0.15)');
    ctx.save();
    if (locked) ctx.globalAlpha = 0.4;
    text(ctx, g.name, r.x + 14 * s, r.y + 10 * s, 15 * s, '#f0e8ff', 'left', true);
    text(ctx, locked ? `${CLASSES[g.classOnly ?? 'warrior'].name} 전용` : g.desc, r.x + 14 * s, r.y + 34 * s, 12 * s, '#a9a6c2');
    ctx.restore();
    const btn = { x: r.x + r.w - 120 * s, y: r.y + 14 * s, w: 106 * s, h: 38 * s };
    drawButton(ctx, btn, `${g.price} 골드`, s, locked || poor ? 'normal' : 'primary');
  });
  // 방금 연 상자
  const res = S.result;
  box(ctx, res, 'rgba(14,12,22,0.95)', 'rgba(255,255,255,0.12)');
  const o = shop.opened;
  if (o === null) {
    text(ctx, '장비 상자를 사면 여기서 열립니다', res.x + res.w / 2, res.y + 20 * s, 12 * s, '#6f6b88', 'center');
  } else if (!o.fxDone) {
    const p = Math.min(1, (now - o.born) / (REVEAL_MS[o.item.rarity] * 1.5));
    const tint = p > 0.6 && (o.item.rarity === 'rare' || o.item.rarity === 'unique') ? RARITY_COLOR[o.item.rarity] : '#8d89a5';
    text(ctx, '상자를 여는 중…', res.x + 20 * s, res.y + 18 * s, 15 * s, tint, 'left', true);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(res.x + 20 * s, res.y + 46 * s, res.w - 40 * s, 8 * s);
    ctx.fillStyle = tint;
    ctx.fillRect(res.x + 20 * s, res.y + 46 * s, (res.w - 40 * s) * p, 8 * s);
  } else {
    const color = RARITY_COLOR[o.item.rarity];
    const card = { x: res.x + 10 * s, y: res.y + 10 * s, w: res.w - 20 * s, h: res.h - 20 * s };
    box(ctx, card, 'rgba(30,27,44,0.98)', color, 2);
    if (o.item.rarity === 'unique') drawShine(ctx, card, now);
    text(ctx, itemTitle(o.item), card.x + 12 * s, card.y + 10 * s, 15 * s, color, 'left', true);
    itemLines(o.item)
      .slice(0, Math.max(1, Math.floor((card.h - 40 * s) / (16 * s))))
      .forEach((ln, i) => text(ctx, ln, card.x + 12 * s, card.y + (34 + i * 16) * s, 11 * s, i === 0 ? '#9d99b5' : '#e0dcef'));
    text(ctx, '→ 창고에 들어갔다', card.x + card.w - 12 * s, card.y + 12 * s, 11 * s, '#9d99b5', 'right');
  }

  // 판매
  const sp = S.sellPanel;
  box(ctx, sp, 'rgba(14,12,22,0.95)', 'rgba(255,255,255,0.12)');
  const items = stashItems(state);
  text(ctx, `창고 물건 팔기 (${items.length}개 · 가치 ${valueOf(items)})`, sp.x + 12 * s, sp.y + 12 * s, 15 * s, '#f0e8ff', 'left', true);
  const pages = Math.max(1, Math.ceil(items.length / S.rowsPerPage));
  const page = Math.min(shop.page, pages - 1);
  items.slice(page * S.rowsPerPage, (page + 1) * S.rowsPerPage).forEach((it, i) => {
    const r = sellRow(S, i);
    const sel = shop.sel === it.id;
    const color = RARITY_COLOR[it.rarity];
    box(ctx, r, sel ? 'rgba(50,44,70,0.98)' : 'rgba(26,24,38,0.95)', sel ? '#ffffff' : color, sel ? 2 : 1);
    if (it.rarity === 'unique') drawShine(ctx, r, now);
    text(ctx, itemTitle(it), r.x + 10 * s, r.y + r.h / 2, 12 * s, color, 'left', true, 'middle');
    text(ctx, `${itemBase(it).slot === 'valuable' ? '보물 · ' : ''}${itemValue(it)} 골드`, r.x + r.w - 10 * s, r.y + r.h / 2, 12 * s, '#ffd24a', 'right', false, 'middle');
  });
  if (items.length === 0) text(ctx, '창고가 비어 있다. 던전에서 가져온 물건이 여기에 쌓인다.', sp.x + sp.w / 2, sp.y + 70 * s, 12 * s, '#6f6b88', 'center');
  const selItem = items.find((it) => it.id === shop.sel);
  drawButton(ctx, S.sell, selItem === undefined ? '고른 것 팔기' : `${itemValue(selItem)}골드에 팔기`, s, selItem === undefined ? 'normal' : 'primary');
  drawButton(ctx, S.sellValuables, '보물 전부 팔기', s);
  if (pages > 1) {
    drawButton(ctx, S.prev, '◀', s);
    drawButton(ctx, S.next, '▶', s);
    text(ctx, `${page + 1}/${pages}`, S.prev.x - 10 * s, S.prev.y + S.prev.h / 2, 12 * s, '#cfcbe0', 'right', false, 'middle');
  }
  if (now < shop.messageUntil) text(ctx, shop.message, sp.x + sp.w / 2, sp.y + sp.h - 70 * s, 14 * s, '#ffe9a8', 'center', true);
  drawFx(ctx, w, h, fx, now, s);
}

export type ShopHit =
  | { kind: 'buy'; good: ShopGood }
  | { kind: 'selectStash'; itemId: number }
  | { kind: 'sell' }
  | { kind: 'sellValuables' }
  | { kind: 'page'; delta: number }
  | null;

export function hitShop(state: GameState, shop: ShopUi, w: number, h: number, x: number, y: number): ShopHit {
  const S = shopLayout(w, h);
  for (let i = 0; i < SHOP_GOODS.length; i++) if (inRect(S.goods[i], x, y)) return { kind: 'buy', good: SHOP_GOODS[i] };
  if (inRect(S.sell, x, y)) return { kind: 'sell' };
  if (inRect(S.sellValuables, x, y)) return { kind: 'sellValuables' };
  if (inRect(S.prev, x, y)) return { kind: 'page', delta: -1 };
  if (inRect(S.next, x, y)) return { kind: 'page', delta: 1 };
  const items = stashItems(state);
  const start = shop.page * S.rowsPerPage;
  for (let i = 0; i < S.rowsPerPage; i++) {
    const it = items[start + i];
    if (it !== undefined && inRect(sellRow(S, i), x, y)) return { kind: 'selectStash', itemId: it.id };
  }
  return null;
}
