// 로비 거래 탭: [경매장 | 1:1 거래]. 서버(Firebase)와 Google 로그인이 필요하다.
// 경매장: 사기(올라온 매물) · 팔기(창고 물건을 즉시 구매가로 등록) · 내 물건(내리기·대금 받기).
// 1:1 거래: 코드로 신청 → 수락 → 양쪽이 창고 물건·골드를 제안 → 확정(창고에서 빠져 거래에 맡겨짐) → 둘 다 확정하면 서로 받는다.
import { AUCTION_FEE_PCT } from '../online/config';
import type { Account, Listing, Trade } from '../online/online';
import { itemBase, itemLines, itemTitle, itemValue, RARITY_COLOR } from '../sim/items';
import type { Item } from '../sim/types';
import { drawButton } from './inventory';
import { FONT, fontPx, inRect, MIN_TOUCH, UI, type Rect } from './layout';
import { lobbyLayout } from './lobby';

export type TradeFilter = 'all' | 'weapon' | 'armor' | 'jewel' | 'valuable' | 'consumable';
const FILTERS: readonly TradeFilter[] = ['all', 'weapon', 'armor', 'jewel', 'valuable', 'consumable'];
const FILTER_LABEL: Record<TradeFilter, string> = { all: '전체', weapon: '무기', armor: '방어구', jewel: '장신구', valuable: '보물', consumable: '소모품' };

export interface TradeUi {
  view: 'market' | 'direct';
  mode: 'buy' | 'sell' | 'mine';
  filter: TradeFilter;
  page: number;
  /** 고른 줄: 매물 id 또는 'i:<창고 아이템 id>' */
  sel: string | null;
  /** 팔기 가격 */
  price: number;
  /** 서버와 주고받는 중 */
  busy: boolean;
  message: string;
  messageUntil: number;
}

export function createTradeUi(): TradeUi {
  return { view: 'market', mode: 'buy', filter: 'all', page: 0, sel: null, price: 0, busy: false, message: '', messageUntil: 0 };
}

export type OnlineStatus = 'loading' | 'signedOut' | 'signedIn' | 'offline';

export interface TradeInfo {
  status: OnlineStatus;
  account: Account | null;
  listings: readonly Listing[];
  myListings: readonly Listing[];
  trades: readonly Trade[];
  stash: readonly Item[];
  gold: number;
}

// ---- 기본 그리기 -------------------------------------------------------------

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

function fit(ctx: CanvasRenderingContext2D, str: string, maxW: number, size: number, bold = false): string {
  ctx.font = `${bold ? 'bold ' : ''}${fontPx(size)}px ${FONT}`;
  if (ctx.measureText(str).width <= maxW) return str;
  let out = str;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxW) out = out.slice(0, -1);
  return `${out}…`;
}

function tab(ctx: CanvasRenderingContext2D, r: Rect, label: string, on: boolean, s: number): void {
  box(ctx, r, on ? '#2a2440' : 'rgba(20,18,30,0.9)', on ? '#ffd24a' : 'rgba(255,255,255,0.15)', on ? 2 : 1);
  text(ctx, label, r.x + r.w / 2, r.y + r.h / 2, 13 * s, on ? '#ffe9a8' : '#cfcbe0', 'center', true, 'middle');
}

// ---- 배치 ------------------------------------------------------------------

interface TL {
  s: number;
  bh: number;
  viewMarket: Rect;
  viewDirect: Rect;
  account: Rect;
  login: Rect;
  modes: Rect[];
  filters: Rect[];
  refresh: Rect;
  list: Rect;
  rowH: number;
  rowsPerPage: number;
  prev: Rect;
  next: Rect;
  detail: Rect;
  /** 상세 아래 버튼 줄 (최대 5개) */
  buttons: Rect[];
  /** 1:1 거래: 내 창고 · 내 제안 · 상대 제안 */
  colStash: Rect;
  colMine: Rect;
  colTheirs: Rect;
}

function layout(w: number, h: number): TL {
  const L = lobbyLayout(w, h);
  const compact = UI.compact;
  const s = compact ? 1 : L.s;
  const pad = compact ? 8 : 14 * s;
  const bh = compact ? MIN_TOUCH : 34 * s;
  const top = L.top + (compact ? 4 : 10 * s);
  const tw = compact ? 84 : 110 * s;
  const viewMarket = { x: pad, y: top, w: tw, h: bh };
  const viewDirect = { x: pad + tw + 6, y: top, w: tw, h: bh };
  const loginW = compact ? 120 : 150 * s;
  const login = { x: w - pad - loginW, y: top, w: loginW, h: bh };
  const account = { x: viewDirect.x + viewDirect.w + 10, y: top, w: login.x - 10 - (viewDirect.x + viewDirect.w + 10), h: bh };
  const row2 = top + bh + 6;
  const mw = compact ? 70 : 90 * s;
  const modes = [0, 1, 2].map((i) => ({ x: pad + i * (mw + 6), y: row2, w: mw, h: bh }));
  const fx0 = modes[2].x + mw + 14;
  const refreshW = compact ? 70 : 90 * s;
  const refresh = { x: w - pad - refreshW, y: row2, w: refreshW, h: bh };
  const fw = Math.max(40, Math.min(compact ? 62 : 74 * s, (refresh.x - 8 - fx0) / FILTERS.length - 4));
  const filters = FILTERS.map((_, i) => ({ x: fx0 + i * (fw + 4), y: row2, w: fw, h: bh }));
  const bodyY = row2 + bh + 6;
  const bodyH = h - pad - bodyY;
  const detailW = compact ? Math.max(250, Math.min(340, w * 0.4)) : 380 * s;
  const list = { x: pad, y: bodyY, w: w - pad * 3 - detailW, h: bodyH - bh - 6 };
  const rowH = compact ? 44 : 38 * s;
  const nav = compact ? 52 : 60 * s;
  const prev = { x: list.x, y: list.y + list.h + 6, w: nav, h: bh };
  const next = { x: list.x + list.w - nav, y: list.y + list.h + 6, w: nav, h: bh };
  const detail = { x: w - pad - detailW, y: bodyY, w: detailW, h: bodyH };
  // 상세 아래 버튼: 마지막 줄은 큰 버튼 하나, 그 위 줄은 작은 버튼 4개(가격 조절 등)
  const big = { x: detail.x + 8, y: detail.y + detail.h - 8 - bh, w: detail.w - 16, h: bh };
  const sw = (detail.w - 16 - 6 * 4) / 5;
  const small = [0, 1, 2, 3, 4].map((i) => ({ x: detail.x + 8 + i * (sw + 6), y: big.y - 6 - bh, w: sw, h: bh }));
  // 1:1 거래 세 칸
  const cw = (w - pad * 4) / 3;
  const colStash = { x: pad, y: bodyY, w: cw, h: bodyH };
  const colMine = { x: pad * 2 + cw, y: bodyY, w: cw, h: bodyH };
  const colTheirs = { x: pad * 3 + cw * 2, y: bodyY, w: cw, h: bodyH };
  return {
    s,
    bh,
    viewMarket,
    viewDirect,
    account,
    login,
    modes,
    filters,
    refresh,
    list,
    rowH,
    rowsPerPage: Math.max(1, Math.floor(list.h / rowH)),
    prev,
    next,
    detail,
    buttons: [...small, big],
    colStash,
    colMine,
    colTheirs,
  };
}

function rowRect(T: TL, i: number): Rect {
  return { x: T.list.x + 4, y: T.list.y + 4 + i * T.rowH, w: T.list.w - 8, h: T.rowH - 5 };
}

function colRow(c: Rect, T: TL, i: number, topOffset: number): Rect {
  return { x: c.x + 6, y: c.y + topOffset + i * T.rowH, w: c.w - 12, h: T.rowH - 5 };
}

// ---- 데이터 ----------------------------------------------------------------

function kindOf(it: Item): TradeFilter {
  const slot = itemBase(it).slot;
  if (slot === 'weapon') return 'weapon';
  if (slot === 'ring' || slot === 'neck') return 'jewel';
  if (slot === 'valuable') return 'valuable';
  if (slot === 'consumable') return 'consumable';
  return 'armor';
}

interface Row {
  key: string;
  title: string;
  color: string;
  right: string;
  item: Item;
}

function rowsFor(ui: TradeUi, info: TradeInfo): Row[] {
  if (ui.mode === 'buy') {
    return info.listings
      .filter((l) => l.status === 'open' && (ui.filter === 'all' || kindOf(l.item) === ui.filter))
      .map((l) => ({ key: l.id, title: itemTitle(l.item), color: RARITY_COLOR[l.item.rarity], right: `${l.price}골드 · ${l.sellerName}`, item: l.item }));
  }
  if (ui.mode === 'sell') {
    return info.stash.map((it) => ({ key: `i:${it.id}`, title: itemTitle(it), color: RARITY_COLOR[it.rarity], right: `가치 ${itemValue(it)}`, item: it }));
  }
  return info.myListings
    .filter((l) => l.status === 'open' || (l.status === 'sold' && !l.collected))
    .map((l) => ({
      key: l.id,
      title: itemTitle(l.item),
      color: RARITY_COLOR[l.item.rarity],
      right: l.status === 'open' ? `판매 중 ${l.price}골드` : `팔림 → ${l.buyerName}`,
      item: l.item,
    }));
}

/** 수수료를 떼고 받는 돈 */
export function netOf(price: number): number {
  return price - Math.floor((price * AUCTION_FEE_PCT) / 100);
}

/** 지금 화면에서 진행 중인 1:1 거래 (대기·진행·확정). 없으면 null */
export function activeTrade(info: TradeInfo): Trade | null {
  return info.trades.find((t) => t.status === 'open' || t.status === 'locked' || (t.status === 'pending' && info.account !== null && t.a === info.account.uid)) ?? null;
}

function incoming(info: TradeInfo): Trade[] {
  return info.trades.filter((t) => t.status === 'pending' && info.account !== null && t.b === info.account.uid);
}

// ---- 그리기 ----------------------------------------------------------------

export function drawTradeTab(ctx: CanvasRenderingContext2D, w: number, h: number, ui: TradeUi, info: TradeInfo, now: number): void {
  const T = layout(w, h);
  const s = T.s;
  tab(ctx, T.viewMarket, '경매장', ui.view === 'market', s);
  tab(ctx, T.viewDirect, `1:1 거래${incoming(info).length > 0 ? ' !' : ''}`, ui.view === 'direct', s);
  const acc = info.account;
  if (info.status === 'signedIn' && acc !== null) {
    text(ctx, fit(ctx, `${acc.name} · 내 코드 ${acc.code}`, T.account.w, 13 * s, true), T.account.x + T.account.w, T.account.y + T.account.h / 2, 13 * s, '#ffe9a8', 'right', true, 'middle');
    drawButton(ctx, T.login, '로그아웃', s);
  } else {
    drawButton(ctx, T.login, info.status === 'loading' ? '연결 중…' : 'Google 로그인', s, info.status === 'signedOut' ? 'primary' : 'normal');
  }
  if (info.status !== 'signedIn') {
    const r = { x: w * 0.2, y: T.list.y + 10, w: w * 0.6, h: Math.min(200, T.detail.h - 20) };
    box(ctx, r, 'rgba(16,14,24,0.95)', 'rgba(255,210,74,0.5)', 1.5);
    const lines =
      info.status === 'offline'
        ? ['서버에 연결하지 못했다', '인터넷 연결을 확인하고 새로고침해 주세요']
        : ['경매장과 1:1 거래는 Google 로그인이 필요합니다', '로그인하면 창고·골드·상인 정보가 계정에 저장되어', '다른 기기에서도 이어서 할 수 있어요', '(처음 로그인하면 이 기기의 기록이 계정으로 올라갑니다)'];
    lines.forEach((ln, i) => text(ctx, fit(ctx, ln, r.w - 24, 14 * s, i === 0), r.x + r.w / 2, r.y + 20 + i * 26 * s, 14 * s, i === 0 ? '#f0e8ff' : '#a9a6c2', 'center', i === 0));
    drawToast(ctx, w, T, ui, now);
    return;
  }
  if (ui.view === 'market') drawMarket(ctx, T, ui, info, now);
  else drawDirect(ctx, T, ui, info);
  if (ui.busy) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, T.viewMarket.y + T.bh, w, h);
    text(ctx, '서버와 주고받는 중…', w / 2, h / 2, 16, '#ffe9a8', 'center', true, 'middle');
  }
  drawToast(ctx, w, T, ui, now);
}

function drawToast(ctx: CanvasRenderingContext2D, w: number, T: TL, ui: TradeUi, now: number): void {
  if (now >= ui.messageUntil) return;
  const msg = fit(ctx, ui.message, w - 60, 14, true);
  ctx.font = `bold ${fontPx(14)}px ${FONT}`;
  const tw = ctx.measureText(msg).width + 28;
  const r = { x: (w - tw) / 2, y: T.list.y + 6, w: tw, h: 32 };
  box(ctx, r, 'rgba(20,18,30,0.97)', 'rgba(255,210,74,0.7)', 1.5);
  text(ctx, msg, w / 2, r.y + r.h / 2, 14, '#ffe9a8', 'center', true, 'middle');
}

function drawList(ctx: CanvasRenderingContext2D, T: TL, rows: readonly Row[], ui: TradeUi, empty: string): void {
  const s = T.s;
  box(ctx, T.list, 'rgba(12,11,20,0.9)', 'rgba(255,255,255,0.1)');
  const pages = Math.max(1, Math.ceil(rows.length / T.rowsPerPage));
  const page = Math.min(ui.page, pages - 1);
  rows.slice(page * T.rowsPerPage, (page + 1) * T.rowsPerPage).forEach((row, i) => {
    const r = rowRect(T, i);
    const sel = ui.sel === row.key;
    box(ctx, r, sel ? 'rgba(50,44,70,0.98)' : 'rgba(26,24,38,0.95)', sel ? '#ffffff' : row.color, sel ? 2 : 1);
    const rightW = Math.min(r.w * 0.45, 190 * s);
    text(ctx, fit(ctx, row.title, r.w - rightW - 20, 12 * s, true), r.x + 8, r.y + r.h / 2, 12 * s, row.color, 'left', true, 'middle');
    text(ctx, fit(ctx, row.right, rightW, 11 * s), r.x + r.w - 8, r.y + r.h / 2, 11 * s, '#ffd24a', 'right', false, 'middle');
  });
  if (rows.length === 0) text(ctx, empty, T.list.x + T.list.w / 2, T.list.y + 30, 13 * s, '#6f6b88', 'center');
  if (pages > 1) {
    drawButton(ctx, T.prev, '◀', s);
    drawButton(ctx, T.next, '▶', s);
    text(ctx, `${page + 1} / ${pages}`, T.list.x + T.list.w / 2, T.prev.y + T.prev.h / 2, 12 * s, '#cfcbe0', 'center', false, 'middle');
  }
}

function drawItemDetail(ctx: CanvasRenderingContext2D, T: TL, item: Item | null, extra: readonly string[]): void {
  const s = T.s;
  const r = T.detail;
  box(ctx, r, 'rgba(16,14,24,0.97)', 'rgba(255,255,255,0.15)');
  if (item === null) {
    extra.forEach((ln, i) => text(ctx, fit(ctx, ln, r.w - 20, 12 * s), r.x + 10, r.y + 10 + i * 18 * s, 12 * s, '#8d89a5'));
    return;
  }
  text(ctx, fit(ctx, itemTitle(item), r.w - 20, 15 * s, true), r.x + 10, r.y + 10, 15 * s, RARITY_COLOR[item.rarity], 'left', true);
  const lines = [...itemLines(item), ...extra];
  const maxY = T.buttons[0].y - 6;
  lines.forEach((ln, i) => {
    const y = r.y + 34 * s + i * 16 * s;
    if (y + 14 * s > maxY) return;
    text(ctx, fit(ctx, ln, r.w - 20, 11.5 * s), r.x + 10, y, 11.5 * s, i === 0 ? '#9d99b5' : i >= lines.length - extra.length ? '#ffe9a8' : '#e0dcef');
  });
}

function drawMarket(ctx: CanvasRenderingContext2D, T: TL, ui: TradeUi, info: TradeInfo, now: number): void {
  void now;
  const s = T.s;
  const sold = info.myListings.filter((l) => l.status === 'sold' && !l.collected).length;
  ['사기', '팔기', sold > 0 ? `내 물건 !` : '내 물건'].forEach((label, i) => tab(ctx, T.modes[i], label, ui.mode === (['buy', 'sell', 'mine'] as const)[i], s));
  if (ui.mode === 'buy') FILTERS.forEach((f, i) => tab(ctx, T.filters[i], FILTER_LABEL[f], ui.filter === f, s));
  drawButton(ctx, T.refresh, '새로고침', s);
  const rows = rowsFor(ui, info);
  const selRow = rows.find((r) => r.key === ui.sel) ?? null;
  if (ui.mode === 'buy') {
    drawList(ctx, T, rows, ui, '올라온 매물이 없다 (새로고침)');
    const l = info.listings.find((x) => x.id === ui.sel) ?? null;
    drawItemDetail(ctx, T, selRow?.item ?? null, l === null ? ['매물을 고르세요', '산 물건은 창고로 들어간다'] : [`판매자 ${l.sellerName}`, `가격 ${l.price}골드 · 내 골드 ${info.gold}`]);
    const mine = l !== null && info.account !== null && l.sellerUid === info.account.uid;
    const big = T.buttons[5];
    drawButton(ctx, big, l === null ? '구매' : mine ? '내 매물 (내 물건에서 내리기)' : `구매 ${l.price}골드`, s, l !== null && !mine && l.price <= info.gold ? 'primary' : 'normal');
    return;
  }
  if (ui.mode === 'sell') {
    drawList(ctx, T, rows, ui, '창고가 비어 있다');
    const net = netOf(ui.price);
    drawItemDetail(ctx, T, selRow?.item ?? null, selRow === null ? ['올릴 물건을 고르세요', `팔리면 수수료 ${AUCTION_FEE_PCT}%를 떼고 받는다`] : [`등록 가격 ${ui.price}골드 → 팔리면 ${net}골드`]);
    if (selRow !== null) {
      ['-100', '-10', `${ui.price}`, '+10', '+100'].forEach((label, i) => drawButton(ctx, T.buttons[i], label, s, i === 2 ? 'primary' : 'normal'));
    }
    drawButton(ctx, T.buttons[5], selRow === null ? '등록' : `${ui.price}골드에 등록`, s, selRow !== null ? 'primary' : 'normal');
    return;
  }
  drawList(ctx, T, rows, ui, '올려 둔 물건이 없다');
  const l = info.myListings.find((x) => x.id === ui.sel) ?? null;
  drawItemDetail(ctx, T, selRow?.item ?? null, l === null ? [sold > 0 ? `팔린 물건 ${sold}개: 대금을 받으세요` : '내 매물을 고르세요'] : l.status === 'open' ? [`판매 중 · ${l.price}골드`] : [`${l.buyerName}에게 팔림 · 받을 돈 ${netOf(l.price)}골드`]);
  drawButton(ctx, T.buttons[3], '대금 받기', s, sold > 0 ? 'primary' : 'normal');
  drawButton(ctx, T.buttons[4], '내리기', s, l !== null && l.status === 'open' ? 'danger' : 'normal');
}

function sideOfLocal(t: Trade, uid: string): 'a' | 'b' {
  return t.a === uid ? 'a' : 'b';
}

function drawDirect(ctx: CanvasRenderingContext2D, T: TL, ui: TradeUi, info: TradeInfo): void {
  const s = T.s;
  const acc = info.account;
  if (acc === null) return;
  const t = activeTrade(info);
  const inc = incoming(info);
  drawButton(ctx, T.modes[0], '코드로 신청', s, t === null ? 'primary' : 'normal');
  if (t === null) {
    // 받은 신청 목록
    const r = { x: T.colStash.x, y: T.colStash.y, w: T.colTheirs.x + T.colTheirs.w - T.colStash.x, h: T.colStash.h };
    box(ctx, r, 'rgba(14,12,22,0.95)', 'rgba(255,255,255,0.12)');
    text(ctx, `상대에게 내 코드 ${acc.code}를 알려 주거나, 상대 코드로 신청하세요`, r.x + 12, r.y + 10, 13 * s, '#cfcbe0');
    if (inc.length === 0) text(ctx, '받은 거래 신청이 없다', r.x + r.w / 2, r.y + 60, 13 * s, '#6f6b88', 'center');
    inc.slice(0, 5).forEach((x, i) => {
      const row = { x: r.x + 10, y: r.y + 40 + i * (T.rowH + 6), w: r.w - 20, h: T.rowH };
      box(ctx, row, 'rgba(26,24,38,0.95)', '#ffd24a');
      text(ctx, `${x.aName}님의 거래 신청`, row.x + 10, row.y + row.h / 2, 13 * s, '#ffe9a8', 'left', true, 'middle');
      drawButton(ctx, incomingButtons(T, i)[0], '수락', s, 'primary');
      drawButton(ctx, incomingButtons(T, i)[1], '거절', s, 'danger');
    });
    return;
  }
  const me = sideOfLocal(t, acc.uid);
  const them = me === 'a' ? 'b' : 'a';
  const theirName = me === 'a' ? t.bName : t.aName;
  if (t.status === 'pending') {
    const r = { x: T.colStash.x, y: T.colStash.y, w: T.colTheirs.x + T.colTheirs.w - T.colStash.x, h: 120 };
    box(ctx, r, 'rgba(14,12,22,0.95)', 'rgba(255,210,74,0.5)');
    text(ctx, `${theirName}님에게 거래를 신청했다. 수락을 기다리는 중…`, r.x + 12, r.y + 14, 14 * s, '#ffe9a8', 'left', true);
    drawButton(ctx, directButtons(T).cancel, '신청 취소', s, 'danger');
    return;
  }
  const escrowed = t[`${me}Escrowed`];
  const locked = t[`${me}Locked`];
  const theirLocked = t[`${them}Locked`];
  const myItems = t[`${me}Items`];
  // 왼쪽: 내 창고 (눌러서 제안에 넣기/빼기)
  const offeredIds = new Set(myItems.map((it) => it.id));
  box(ctx, T.colStash, 'rgba(12,11,20,0.9)', 'rgba(255,255,255,0.1)');
  text(ctx, escrowed ? '내 창고 (제안을 맡겨서 못 바꿈)' : '내 창고 · 눌러서 제안에 넣기', T.colStash.x + 8, T.colStash.y + 8, 12 * s, '#cfcbe0', 'left', true);
  const stashRows = Math.max(1, Math.floor((T.colStash.h - 30 - T.bh - 8) / T.rowH));
  const pages = Math.max(1, Math.ceil(info.stash.length / stashRows));
  const page = Math.min(ui.page, pages - 1);
  info.stash.slice(page * stashRows, (page + 1) * stashRows).forEach((it, i) => {
    const r = colRow(T.colStash, T, i, 30);
    const on = offeredIds.has(it.id);
    box(ctx, r, on ? 'rgba(50,70,50,0.95)' : 'rgba(26,24,38,0.95)', on ? '#6fe08a' : RARITY_COLOR[it.rarity], on ? 2 : 1);
    text(ctx, fit(ctx, `${on ? '✔ ' : ''}${itemTitle(it)}`, r.w - 14, 12 * s, true), r.x + 7, r.y + r.h / 2, 12 * s, RARITY_COLOR[it.rarity], 'left', true, 'middle');
  });
  const db = directButtons(T);
  if (pages > 1) {
    drawButton(ctx, db.stashPrev, '◀', s);
    drawButton(ctx, db.stashNext, '▶', s);
  }
  // 가운데: 내 제안
  drawOffer(ctx, T, T.colMine, `내 제안${locked ? ' · 확정함' : escrowed ? ' · 맡김' : ''}`, myItems, t[`${me}Gold`], locked ? '#6fe08a' : '#ffd24a');
  if (!escrowed) {
    drawButton(ctx, db.goldMinus, '골드 -', s);
    drawButton(ctx, db.goldPlus, '골드 +', s);
  }
  drawButton(ctx, db.lock, t.status === 'locked' ? '교환 중…' : locked ? '확정 풀기' : '이 조건으로 확정', s, locked ? 'normal' : 'primary');
  // 오른쪽: 상대 제안
  drawOffer(ctx, T, T.colTheirs, `${theirName}${theirLocked ? ' · 확정함' : ' · 고르는 중'}`, t[`${them}Items`], t[`${them}Gold`], theirLocked ? '#6fe08a' : '#a9a6c2');
  if (t.status === 'open') drawButton(ctx, db.cancel, escrowed ? '내리기 (돌려받기)' : '거래 취소', s, 'danger');
  if (escrowed && t.status === 'open') drawButton(ctx, db.cancelAll, '거래 취소', s, 'danger');
}

function drawOffer(ctx: CanvasRenderingContext2D, T: TL, c: Rect, title: string, items: readonly Item[], gold: number, color: string): void {
  const s = T.s;
  box(ctx, c, 'rgba(14,12,22,0.95)', color, 1.5);
  text(ctx, fit(ctx, title, c.w - 16, 13 * s, true), c.x + 8, c.y + 8, 13 * s, color, 'left', true);
  text(ctx, `골드 ${gold}`, c.x + 8, c.y + 30 * s, 13 * s, '#ffd24a', 'left', true);
  const maxRows = Math.max(1, Math.floor((c.h - 56 * s - T.bh * 2 - 16) / T.rowH));
  items.slice(0, maxRows).forEach((it, i) => {
    const r = colRow(c, T, i, 54 * s);
    box(ctx, r, 'rgba(26,24,38,0.95)', RARITY_COLOR[it.rarity]);
    text(ctx, fit(ctx, itemTitle(it), r.w - 14, 12 * s, true), r.x + 7, r.y + r.h / 2, 12 * s, RARITY_COLOR[it.rarity], 'left', true, 'middle');
  });
  if (items.length > maxRows) text(ctx, `외 ${items.length - maxRows}개`, c.x + 8, c.y + 54 * s + maxRows * T.rowH, 11 * s, '#9d99b5');
  if (items.length === 0 && gold === 0) text(ctx, '아직 없음', c.x + c.w / 2, c.y + 60 * s, 12 * s, '#6f6b88', 'center');
}

function directButtons(T: TL): { goldMinus: Rect; goldPlus: Rect; lock: Rect; cancel: Rect; cancelAll: Rect; stashPrev: Rect; stashNext: Rect } {
  const c = T.colMine;
  const bh = T.bh;
  const half = (c.w - 18) / 2;
  const lock = { x: c.x + 6, y: c.y + c.h - 6 - bh, w: c.w - 12, h: bh };
  const goldMinus = { x: c.x + 6, y: lock.y - 6 - bh, w: half, h: bh };
  const goldPlus = { x: c.x + 12 + half, y: lock.y - 6 - bh, w: half, h: bh };
  const t = T.colTheirs;
  const cancel = { x: t.x + 6, y: t.y + t.h - 6 - bh, w: t.w - 12, h: bh };
  const cancelAll = { x: t.x + 6, y: cancel.y - 6 - bh, w: t.w - 12, h: bh };
  const st = T.colStash;
  const nav = (st.w - 18) / 2;
  const stashPrev = { x: st.x + 6, y: st.y + st.h - 6 - bh, w: nav, h: bh };
  const stashNext = { x: st.x + 12 + nav, y: st.y + st.h - 6 - bh, w: nav, h: bh };
  return { goldMinus, goldPlus, lock, cancel, cancelAll, stashPrev, stashNext };
}

function incomingButtons(T: TL, i: number): [Rect, Rect] {
  const x1 = T.colTheirs.x + T.colTheirs.w - 10;
  const y = T.colStash.y + 40 + i * (T.rowH + 6);
  const bw = UI.compact ? 80 : 90 * T.s;
  return [
    { x: x1 - bw * 2 - 6, y, w: bw, h: T.rowH },
    { x: x1 - bw, y, w: bw, h: T.rowH },
  ];
}

// ---- 입력 ------------------------------------------------------------------

export type TradeHit =
  | { kind: 'view'; view: TradeUi['view'] }
  | { kind: 'login' }
  | { kind: 'mode'; mode: TradeUi['mode'] }
  | { kind: 'filter'; filter: TradeFilter }
  | { kind: 'refresh' }
  | { kind: 'select'; key: string }
  | { kind: 'page'; delta: number }
  | { kind: 'buy' }
  | { kind: 'price'; delta: number }
  | { kind: 'priceInput' }
  | { kind: 'list' }
  | { kind: 'collect' }
  | { kind: 'cancelListing' }
  | { kind: 'requestTrade' }
  | { kind: 'respond'; id: string; accept: boolean }
  | { kind: 'toggleOffer'; itemId: number }
  | { kind: 'gold'; delta: number }
  | { kind: 'lock' }
  | { kind: 'cancelTrade'; refundOnly: boolean }
  | null;

export function hitTrade(ui: TradeUi, info: TradeInfo, w: number, h: number, x: number, y: number): TradeHit {
  const T = layout(w, h);
  if (inRect(T.viewMarket, x, y)) return { kind: 'view', view: 'market' };
  if (inRect(T.viewDirect, x, y)) return { kind: 'view', view: 'direct' };
  if (inRect(T.login, x, y)) return { kind: 'login' };
  if (info.status !== 'signedIn' || ui.busy) return null;
  if (ui.view === 'market') {
    const modes = ['buy', 'sell', 'mine'] as const;
    for (let i = 0; i < 3; i++) if (inRect(T.modes[i], x, y)) return { kind: 'mode', mode: modes[i] };
    if (ui.mode === 'buy') for (let i = 0; i < FILTERS.length; i++) if (inRect(T.filters[i], x, y)) return { kind: 'filter', filter: FILTERS[i] };
    if (inRect(T.refresh, x, y)) return { kind: 'refresh' };
    if (inRect(T.prev, x, y)) return { kind: 'page', delta: -1 };
    if (inRect(T.next, x, y)) return { kind: 'page', delta: 1 };
    if (ui.mode === 'buy' && inRect(T.buttons[5], x, y)) return { kind: 'buy' };
    if (ui.mode === 'sell' && ui.sel !== null) {
      const deltas = [-100, -10, 0, 10, 100];
      for (let i = 0; i < 5; i++) if (inRect(T.buttons[i], x, y)) return i === 2 ? { kind: 'priceInput' } : { kind: 'price', delta: deltas[i] };
    }
    if (ui.mode === 'sell' && inRect(T.buttons[5], x, y)) return { kind: 'list' };
    if (ui.mode === 'mine' && inRect(T.buttons[3], x, y)) return { kind: 'collect' };
    if (ui.mode === 'mine' && inRect(T.buttons[4], x, y)) return { kind: 'cancelListing' };
    const rows = rowsFor(ui, info);
    const start = ui.page * T.rowsPerPage;
    for (let i = 0; i < T.rowsPerPage; i++) {
      const row = rows[start + i];
      if (row !== undefined && inRect(rowRect(T, i), x, y)) return { kind: 'select', key: row.key };
    }
    return null;
  }
  // 1:1 거래
  if (inRect(T.modes[0], x, y)) return { kind: 'requestTrade' };
  const acc = info.account;
  if (acc === null) return null;
  const t = activeTrade(info);
  if (t === null) {
    const inc = incoming(info);
    for (let i = 0; i < Math.min(5, inc.length); i++) {
      const [a, b] = incomingButtons(T, i);
      if (inRect(a, x, y)) return { kind: 'respond', id: inc[i].id, accept: true };
      if (inRect(b, x, y)) return { kind: 'respond', id: inc[i].id, accept: false };
    }
    return null;
  }
  const db = directButtons(T);
  const me = sideOfLocal(t, acc.uid);
  if (t.status === 'pending') return inRect(db.cancel, x, y) ? { kind: 'cancelTrade', refundOnly: false } : null;
  const escrowed = t[`${me}Escrowed`];
  if (inRect(db.lock, x, y)) return { kind: 'lock' };
  if (t.status === 'open' && inRect(db.cancel, x, y)) return { kind: 'cancelTrade', refundOnly: escrowed };
  if (t.status === 'open' && escrowed && inRect(db.cancelAll, x, y)) return { kind: 'cancelTrade', refundOnly: false };
  if (!escrowed && inRect(db.goldMinus, x, y)) return { kind: 'gold', delta: -10 };
  if (!escrowed && inRect(db.goldPlus, x, y)) return { kind: 'gold', delta: 10 };
  const stashRows = Math.max(1, Math.floor((T.colStash.h - 30 - T.bh - 8) / T.rowH));
  if (inRect(db.stashPrev, x, y)) return { kind: 'page', delta: -1 };
  if (inRect(db.stashNext, x, y)) return { kind: 'page', delta: 1 };
  if (!escrowed) {
    const start = ui.page * stashRows;
    for (let i = 0; i < stashRows; i++) {
      const it = info.stash[start + i];
      if (it !== undefined && inRect(colRow(T.colStash, T, i, 30), x, y)) return { kind: 'toggleOffer', itemId: it.id };
    }
  }
  return null;
}
