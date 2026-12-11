// 로비: 위쪽 탭(직업 · 창고·장비 · 상점) + 골드 + 던전 입장. 창고·장비 탭은 인벤토리 화면을 그대로 쓴다.
import { CLASSES, CLASS_IDS, SKILLS, type ClassId } from '../sim/data';
import { accessibleContainer } from '../sim/inventory';
import { ITEM_BASES, itemBase, itemLines, itemTitle, itemValue, RARITY_COLOR } from '../sim/items';
import type { GameState, Item } from '../sim/types';
import { drawButton, drawFx, drawShine, REVEAL_MS, spawnRevealFx, type InvUi } from './inventory';
import { FONT, fontPx, inRect, MIN_TOUCH, UI, type Rect } from './layout';

export type LobbyTab = 'class' | 'gear' | 'shop';
export const LOBBY_TABS: readonly LobbyTab[] = ['class', 'gear', 'shop'];
const TAB_LABEL: Record<LobbyTab, string> = { class: '직업', gear: '창고·장비', shop: '상점' };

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
    const tw = Math.min(100, (w - 8 * 2 - 150) / 4);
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

/**
 * 작은 화면 상점: 왼쪽 상품 4줄(구매 버튼만 누르면 산다), 오른쪽 판매 목록.
 * 연 장비 상자는 가운데 팝업으로 보여 주고 누르면 닫힌다.
 */
function shopLayoutCompact(w: number, h: number): ShopLayout {
  const L = lobbyLayout(w, h);
  const pad = 8;
  const leftW = Math.min(420, w * 0.46);
  const y0 = L.top + 30;
  const gh = Math.max(56, Math.min(72, (h - y0 - pad - 3 * 6) / 4));
  const goods: Rect[] = SHOP_GOODS.map((_, i) => ({ x: pad, y: y0 + i * (gh + 6), w: leftW, h: gh }));
  const pw = Math.min(480, w - 40);
  const ph = Math.min(230, h - L.top - 16);
  const result = { x: (w - pw) / 2, y: Math.max(L.top + 8, (h - ph) / 2), w: pw, h: ph };
  const sellPanel = { x: pad * 2 + leftW, y: L.top + 4, w: w - pad * 3 - leftW, h: h - L.top - 4 - pad };
  const rowH = 48;
  const rowsTop = sellPanel.y + 36;
  const rowsPerPage = Math.max(1, Math.floor((sellPanel.h - 36 - MIN_TOUCH - 14) / rowH));
  const by = sellPanel.y + sellPanel.h - 6 - MIN_TOUCH;
  const nav = 46;
  return {
    s: 1,
    goods,
    result,
    sellPanel,
    rowsTop,
    rowH,
    rowsPerPage,
    sell: { x: sellPanel.x + 6, y: by, w: 100, h: MIN_TOUCH },
    sellValuables: { x: sellPanel.x + 112, y: by, w: 116, h: MIN_TOUCH },
    prev: { x: sellPanel.x + sellPanel.w - 6 - nav * 2 - 6, y: by, w: nav, h: MIN_TOUCH },
    next: { x: sellPanel.x + sellPanel.w - 6 - nav, y: by, w: nav, h: MIN_TOUCH },
  };
}

/** 작은 화면: 상품 줄 오른쪽의 구매 버튼 */
function goodButton(S: ShopLayout, i: number): Rect {
  const r = S.goods[i];
  return UI.compact ? { x: r.x + r.w - 96 - 6, y: r.y + (r.h - MIN_TOUCH) / 2, w: 96, h: MIN_TOUCH } : { x: r.x + r.w - 120 * S.s, y: r.y + 14 * S.s, w: 106 * S.s, h: 38 * S.s };
}

/** 폭에 맞게 자르고 …를 붙인다 */
function fitText(ctx: CanvasRenderingContext2D, str: string, maxW: number, size: number): string {
  ctx.font = `${fontPx(size)}px ${FONT}`;
  if (ctx.measureText(str).width <= maxW) return str;
  let out = str;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxW) out = out.slice(0, -1);
  return `${out}…`;
}

function shopLayout(w: number, h: number): ShopLayout {
  if (UI.compact) return shopLayoutCompact(w, h);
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
  text(ctx, '상인 — 사기', S.goods[0].x, UI.compact ? L.top + 8 : L.top + 16 * s, 16 * s, '#f0e8ff', 'left', true);
  SHOP_GOODS.forEach((g, i) => {
    const r = S.goods[i];
    const locked = g.classOnly !== null && g.classOnly !== state.hero.classId;
    const poor = gold < g.price;
    const btn = goodButton(S, i);
    box(ctx, r, 'rgba(18,16,28,0.95)', 'rgba(255,255,255,0.15)');
    ctx.save();
    if (locked) ctx.globalAlpha = 0.4;
    const ty = UI.compact ? r.y + r.h / 2 - 20 : r.y + 10 * s;
    text(ctx, g.name, r.x + 12 * s, ty, 15 * s, '#f0e8ff', 'left', true);
    const desc = locked ? `${CLASSES[g.classOnly ?? 'warrior'].name} 전용` : g.desc;
    text(ctx, UI.compact ? fitText(ctx, desc, btn.x - r.x - 20, 12) : desc, r.x + 12 * s, UI.compact ? ty + 24 : r.y + 34 * s, 12 * s, '#a9a6c2');
    ctx.restore();
    drawButton(ctx, btn, `${g.price} 골드`, s, locked || poor ? 'normal' : 'primary');
  });
  // 방금 연 상자 (작은 화면은 팝업으로, 열렸을 때만)
  const res = S.result;
  const o = shop.opened;
  if (UI.compact && o !== null) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, w, h);
  }
  if (!UI.compact || o !== null) box(ctx, res, 'rgba(14,12,22,0.97)', UI.compact ? 'rgba(255,210,74,0.5)' : 'rgba(255,255,255,0.12)', UI.compact ? 2 : 1);
  if (o === null) {
    if (!UI.compact)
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
    text(ctx, UI.compact ? '→ 창고 · 눌러서 닫기' : '→ 창고에 들어갔다', card.x + card.w - 12 * s, card.y + 12 * s, 11 * s, '#9d99b5', 'right');
  }
  if (UI.compact && o !== null) {
    // 팝업이 판매 목록 위에 뜨므로 연출과 알림만 그린다
    drawToast(ctx, w, L.top, shop, now);
    drawFx(ctx, w, h, fx, now, s);
    return;
  }

  // 판매
  const sp = S.sellPanel;
  box(ctx, sp, 'rgba(14,12,22,0.95)', 'rgba(255,255,255,0.12)');
  const items = stashItems(state);
  text(ctx, `창고 물건 팔기 (${items.length}개 · 가치 ${valueOf(items)})`, sp.x + 12 * s, sp.y + 12 * s, 15 * s, '#f0e8ff', 'left', true);
  const pages = Math.max(1, Math.ceil(items.length / S.rowsPerPage));
  const page = Math.min(shop.page, pages - 1);
  if (UI.compact && pages > 1) text(ctx, `${page + 1}/${pages}`, sp.x + sp.w - 10, sp.y + 12, 12, '#cfcbe0', 'right');
  items.slice(page * S.rowsPerPage, (page + 1) * S.rowsPerPage).forEach((it, i) => {
    const r = sellRow(S, i);
    const sel = shop.sel === it.id;
    const color = RARITY_COLOR[it.rarity];
    box(ctx, r, sel ? 'rgba(50,44,70,0.98)' : 'rgba(26,24,38,0.95)', sel ? '#ffffff' : color, sel ? 2 : 1);
    if (it.rarity === 'unique') drawShine(ctx, r, now);
    text(ctx, UI.compact ? fitText(ctx, itemTitle(it), r.w - 110, 12) : itemTitle(it), r.x + 10 * s, r.y + r.h / 2, 12 * s, color, 'left', true, 'middle');
    text(ctx, `${itemBase(it).slot === 'valuable' ? '보물 · ' : ''}${itemValue(it)} 골드`, r.x + r.w - 10 * s, r.y + r.h / 2, 12 * s, '#ffd24a', 'right', false, 'middle');
  });
  if (items.length === 0) text(ctx, '창고가 비어 있다. 던전에서 가져온 물건이 여기에 쌓인다.', sp.x + sp.w / 2, sp.y + 70 * s, 12 * s, '#6f6b88', 'center');
  const selItem = items.find((it) => it.id === shop.sel);
  const sellLabel = selItem === undefined ? (UI.compact ? '팔기' : '고른 것 팔기') : `${itemValue(selItem)}골드에 팔기`;
  drawButton(ctx, S.sell, UI.compact ? fitText(ctx, sellLabel, S.sell.w - 8, 13) : sellLabel, s, selItem === undefined ? 'normal' : 'primary');
  drawButton(ctx, S.sellValuables, '보물 전부 팔기', s);
  if (pages > 1) {
    drawButton(ctx, S.prev, '◀', s);
    drawButton(ctx, S.next, '▶', s);
    if (!UI.compact) text(ctx, `${page + 1}/${pages}`, S.prev.x - 10 * s, S.prev.y + S.prev.h / 2, 12 * s, '#cfcbe0', 'right', false, 'middle');
  }
  if (UI.compact) drawToast(ctx, w, L.top, shop, now);
  else if (now < shop.messageUntil) text(ctx, shop.message, sp.x + sp.w / 2, sp.y + sp.h - 70 * s, 14 * s, '#ffe9a8', 'center', true);
  drawFx(ctx, w, h, fx, now, s);
}

/** 작은 화면: 알림을 탭 줄 바로 아래 가운데에 띄운다 */
function drawToast(ctx: CanvasRenderingContext2D, w: number, top: number, shop: ShopUi, now: number): void {
  if (now >= shop.messageUntil) return;
  const msg = fitText(ctx, shop.message, w - 60, 14);
  ctx.font = `bold ${fontPx(14)}px ${FONT}`;
  const tw = ctx.measureText(msg).width + 28;
  const r = { x: (w - tw) / 2, y: top + 4, w: tw, h: 32 };
  box(ctx, r, 'rgba(20,18,30,0.96)', 'rgba(255,210,74,0.6)', 1.5);
  text(ctx, msg, w / 2, r.y + r.h / 2, 14, '#ffe9a8', 'center', true, 'middle');
}

export type ShopHit =
  | { kind: 'buy'; good: ShopGood }
  | { kind: 'selectStash'; itemId: number }
  | { kind: 'sell' }
  | { kind: 'sellValuables' }
  | { kind: 'page'; delta: number }
  | { kind: 'closeResult' }
  | null;

export function hitShop(state: GameState, shop: ShopUi, w: number, h: number, x: number, y: number): ShopHit {
  const S = shopLayout(w, h);
  if (UI.compact && shop.opened !== null) return shop.opened.fxDone ? { kind: 'closeResult' } : null;
  // 작은 화면은 구매 버튼만, PC는 상품 줄 전체
  for (let i = 0; i < SHOP_GOODS.length; i++) if (inRect(UI.compact ? goodButton(S, i) : S.goods[i], x, y)) return { kind: 'buy', good: SHOP_GOODS[i] };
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
