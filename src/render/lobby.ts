// 로비: 위쪽 탭(직업 · 창고·장비 · 상인 · 거래 · 소셜) + 골드 + 던전 입장. 창고·장비 탭은 인벤토리 화면을 그대로 쓴다.
// 모든 판·버튼·탭은 theme.ts의 다크 판타지 위젯으로 그린다.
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
import { CLASSES, CLASS_IDS, PLAYABLE_CLASSES, SKILLS, type ClassId } from '../sim/data';
import { accessibleContainer } from '../sim/inventory';
import { ITEM_BASES, itemLines, itemTitle, itemValue, RARITY_COLOR } from '../sim/items';
import type { GameState, Item } from '../sim/types';
import { drawFx, drawShine, type InvUi } from './inventory';
import { fullscreenButton, inRect, MIN_TOUCH, UI, type Rect } from './layout';
import { drawFullscreenButton } from './overlays';
import { drawFaceFrame, drawHeroFace, drawNpcFace } from './portrait';
import { button, coin, divider, drawBackdrop, fit, floatText, font, hot, meter, panel, rowPlate, smooth, T, tabs, txt, wrap } from './theme';

export type LobbyTab = 'class' | 'gear' | 'merchant' | 'trade' | 'social';
export const LOBBY_TABS: readonly LobbyTab[] = ['class', 'gear', 'merchant', 'trade', 'social'];
const TAB_LABEL: Record<LobbyTab, string> = { class: '직업', gear: '창고·장비', merchant: '상인', trade: '거래', social: '소셜' };
/** 작은 화면은 탭 이름을 짧게 */
const TAB_SHORT: Record<LobbyTab, string> = { class: '직업', gear: '창고', merchant: '상인', trade: '거래', social: '소셜' };

function scaleOf(w: number, h: number): number {
  return Math.max(0.55, Math.min(1.15, Math.min(w / 1180, h / 700)));
}

// ---- 공통 테두리 ---------------------------------------------------------------

export interface LobbyLayout {
  s: number;
  /** 탭 줄 높이 (아래 내용은 이 아래부터) */
  top: number;
  /** 왼쪽 위 게임 이름 자리 (좁으면 없음) */
  emblem: Rect | null;
  tabs: Record<LobbyTab, Rect>;
  enter: Rect;
}

export function lobbyLayout(w: number, h: number): LobbyLayout {
  if (UI.compact) {
    // 작은 화면: 탭·입장 버튼 모두 44px 이상
    const tabs = {} as Record<LobbyTab, Rect>;
    // 탭 5개 + 골드 글자(약 120px) + 전체화면 버튼(50px) + 입장 버튼(140px)
    const tw = Math.min(88, (w - 8 * 2 - 120 - 50 - 146) / LOBBY_TABS.length);
    LOBBY_TABS.forEach((t, i) => (tabs[t] = { x: 8 + i * (tw + 4), y: 4, w: tw, h: MIN_TOUCH }));
    return { s: 1, top: MIN_TOUCH + 10, emblem: null, tabs, enter: { x: w - 8 - 136, y: 4, w: 136, h: MIN_TOUCH } };
  }
  const s = scaleOf(w, h);
  const pad = 12 * s;
  const emblem = w >= 980 ? { x: pad, y: 6 * s, w: 150 * s, h: 42 * s } : null;
  const x0 = emblem === null ? pad : emblem.x + emblem.w + 8 * s;
  const tabs = {} as Record<LobbyTab, Rect>;
  LOBBY_TABS.forEach((t, i) => (tabs[t] = { x: x0 + i * 110 * s, y: 9 * s, w: 104 * s, h: 38 * s }));
  return { s, top: 58 * s, emblem, tabs, enter: { x: w - pad - 168 * s, y: 8 * s, w: 168 * s, h: 40 * s } };
}

export interface ChromeInfo {
  tab: LobbyTab;
  gold: number;
  classId: ClassId;
  isFull: boolean;
  account: string;
  badges: Partial<Record<LobbyTab, number>>;
  now: number;
}

let shownGold = -1;

export function drawLobbyChrome(ctx: CanvasRenderingContext2D, w: number, h: number, info: ChromeInfo): void {
  const L = lobbyLayout(w, h);
  const s = L.s;
  drawBackdrop(ctx, w, h);
  // 위쪽 띠
  const g = ctx.createLinearGradient(0, 0, 0, L.top);
  g.addColorStop(0, 'rgba(30,24,18,0.96)');
  g.addColorStop(1, 'rgba(14,11,8,0.96)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, L.top);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, L.top, w, 4);
  divider(ctx, 0, L.top - 1, w, 'rgba(168,131,76,0.7)', false);
  if (L.emblem !== null) {
    const e = L.emblem;
    txt(ctx, 'DUNGEON', e.x + 2, e.y + 3 * s, 11 * s, T.bronze, { bold: true, title: true });
    txt(ctx, '던전턴', e.x, e.y + 15 * s, 22 * s, T.goldHi, { bold: true, title: true, shadow: true });
  }
  const labels = LOBBY_TABS.map((t) => (UI.compact ? TAB_SHORT[t] : TAB_LABEL[t]));
  tabs(
    ctx,
    LOBBY_TABS.map((t) => L.tabs[t]),
    labels,
    LOBBY_TABS.indexOf(info.tab),
    'lobby.tabs',
    { s, badges: LOBBY_TABS.map((t) => info.badges[t] ?? 0) },
  );
  // 던전 입장: 은은하게 숨 쉬는 빛
  const pulse = 0.5 + 0.5 * Math.sin(info.now / 520);
  ctx.save();
  ctx.globalAlpha = 0.18 + 0.2 * pulse;
  ctx.fillStyle = T.gold;
  ctx.fillRect(L.enter.x - 3, L.enter.y - 3, L.enter.w + 6, L.enter.h + 6);
  ctx.restore();
  button(ctx, L.enter, '던전 입장  ▶', { kind: 'primary', s, size: UI.compact ? 15 : 15, title: true });
  const fs = fullscreenButton(w, 'lobby', L.enter.x, L.top);
  drawFullscreenButton(ctx, fs, info.isFull);
  // 골드: 바뀌면 숫자가 굴러가고, 늘면 +N이 떠오른다
  if (shownGold >= 0 && info.gold !== shownGold) {
    const d = info.gold - shownGold;
    floatText(fs.x - 50 * s, L.enter.y + L.enter.h, `${d > 0 ? '+' : ''}${d}`, d > 0 ? T.goldHi : '#ff9a7a');
  }
  shownGold = info.gold;
  const goldNow = Math.round(smooth('lobby.gold', info.gold, 9));
  const cls = CLASSES[info.classId];
  const lastTab = L.tabs[LOBBY_TABS[LOBBY_TABS.length - 1]];
  const right = fs.x - 10;
  const room = right - (lastTab.x + lastTab.w) - 30;
  const cy = L.enter.y + L.enter.h / 2 - (info.account === '' ? 0 : 8 * s);
  const goldStr = fit(ctx, `${goldNow.toLocaleString('ko-KR')}`, room - 20, 16 * s, true);
  txt(ctx, goldStr, right, cy, 16 * s, T.goldHi, { align: 'right', bold: true, baseline: 'middle', shadow: true });
  ctx.font = font(16 * s, true);
  const gw = ctx.measureText(goldStr).width;
  coin(ctx, right - gw - 12 * s, cy, 7 * s);
  if (!UI.compact && room > 170 * s) txt(ctx, cls.name, right - gw - 26 * s, cy, 12 * s, T.textDim, { align: 'right', baseline: 'middle' });
  if (info.account !== '') txt(ctx, fit(ctx, info.account, room, 11 * s), right, cy + 17 * s, 11 * s, T.textDim, { align: 'right', baseline: 'middle' });
}

export function hitLobbyChrome(w: number, h: number, x: number, y: number): { kind: 'tab'; tab: LobbyTab } | { kind: 'enter' } | { kind: 'fullscreen' } | null {
  const L = lobbyLayout(w, h);
  if (inRect(L.enter, x, y)) return { kind: 'enter' };
  if (inRect(fullscreenButton(w, 'lobby', L.enter.x, L.top), x, y)) return { kind: 'fullscreen' };
  for (const t of LOBBY_TABS) if (inRect(L.tabs[t], x, y)) return { kind: 'tab', tab: t };
  return null;
}

/** 탭 내용이 그려지는 영역 */
export function contentRect(w: number, h: number): Rect {
  const L = lobbyLayout(w, h);
  return { x: 0, y: L.top, w, h: h - L.top };
}

// ---- 직업 탭 ----------------------------------------------------------------

export interface ClassTabInfo {
  /** 스킬체크 입력 지연 보정 (ms) */
  latencyMs: number;
  /** 휴대폰 진동 */
  vibrate: boolean;
  /** 실제 시각 (얼굴 애니메이션) */
  now: number;
  selected: ClassId;
  savedGear: Partial<Record<ClassId, number>>;
  stash: readonly Item[];
  pocket: readonly Item[];
  runs: number;
  escapes: number;
}

interface ClassLayout {
  cards: Rect[];
  bar: Rect;
  reset: Rect;
  latMinus: Rect;
  latPlus: Rect;
  vibrate: Rect | null;
}

function classLayout(w: number, h: number): ClassLayout {
  const L = lobbyLayout(w, h);
  const s = L.s;
  if (UI.compact) {
    const pad = 8;
    const cw = Math.min(380, (w - pad * 3) / 2);
    const y = L.top + 30;
    const barH = MIN_TOUCH + 10;
    const ch = h - y - pad * 2 - barH;
    const x0 = (w - cw * 2 - pad) / 2;
    const bar = { x: pad, y: h - pad - barH, w: w - pad * 2, h: barH };
    const by = bar.y + 5;
    const lx = bar.x + 110;
    return {
      cards: [
        { x: x0, y, w: cw, h: ch },
        { x: x0 + cw + pad, y, w: cw, h: ch },
      ],
      bar,
      reset: { x: bar.x + bar.w - 6 - 112, y: by, w: 112, h: MIN_TOUCH },
      latMinus: { x: lx, y: by, w: MIN_TOUCH + 4, h: MIN_TOUCH },
      latPlus: { x: lx + MIN_TOUCH + 4 + 70, y: by, w: MIN_TOUCH + 4, h: MIN_TOUCH },
      vibrate: UI.touch ? { x: lx + (MIN_TOUCH + 4) * 2 + 70 + 12, y: by, w: 104, h: MIN_TOUCH } : null,
    };
  }
  const barH = 50 * s;
  const bar = { x: 14 * s, y: h - 12 * s - barH, w: w - 28 * s, h: barH };
  const bh = 34 * s;
  const by = bar.y + (barH - bh) / 2;
  const cw = Math.min(380 * s, w * 0.43);
  const ch = Math.min(350 * s, bar.y - L.top - 110 * s);
  const gap = 28 * s;
  const x0 = (w - cw * 2 - gap) / 2;
  const y = L.top + 76 * s;
  const lx = bar.x + 150 * s;
  return {
    cards: [
      { x: x0, y, w: cw, h: ch },
      { x: x0 + cw + gap, y, w: cw, h: ch },
    ],
    bar,
    reset: { x: bar.x + bar.w - 10 * s - 130 * s, y: by, w: 130 * s, h: bh },
    latMinus: { x: lx, y: by, w: 44 * s, h: bh },
    latPlus: { x: lx + 44 * s + 78 * s, y: by, w: 44 * s, h: bh },
    vibrate: UI.touch ? { x: lx + 44 * s * 2 + 78 * s + 190 * s, y: by, w: 120 * s, h: bh } : null,
  };
}

function valueOf(items: readonly Item[]): number {
  return items.reduce((a, it) => a + itemValue(it), 0);
}

export function drawClassTab(ctx: CanvasRenderingContext2D, w: number, h: number, info: ClassTabInfo): void {
  const L = lobbyLayout(w, h);
  const s = L.s;
  const C = classLayout(w, h);
  const summary = `창고 ${info.stash.length}개 · 가치 ${valueOf(info.stash)} · 안전 주머니 ${info.pocket.length}개 · 탈출 ${info.escapes}/${info.runs}판`;
  if (UI.compact) {
    txt(ctx, fit(ctx, summary, w - 20, 13), w / 2, L.top + 7, 13, T.textSub, { align: 'center' });
  } else {
    txt(ctx, '직업을 고르세요', w / 2, L.top + 16 * s, 22 * s, T.goldHi, { align: 'center', bold: true, title: true, shadow: true });
    divider(ctx, w / 2 - 120 * s, L.top + 48 * s, 240 * s);
    txt(ctx, summary, w / 2, L.top + 54 * s, 12 * s, T.textDim, { align: 'center' });
  }
  CLASS_IDS.forEach((id, i) => {
    const r = C.cards[i];
    const cls = CLASSES[id];
    const on = id === info.selected;
    if (!PLAYABLE_CLASSES.includes(id)) {
      // 임시로 뺀 직업: 흐린 카드에 "준비 중"
      panel(ctx, r, { tone: 'inset' });
      txt(ctx, cls.name, r.x + 18 * s, r.y + 16, 22 * s, 'rgba(160,145,120,0.45)', { bold: true, title: true });
      txt(ctx, '준비 중', r.x + r.w - 14, r.y + 20, 12 * s, '#d08a4a', { align: 'right', bold: true });
      txt(ctx, '원거리 직업은 거리·선공권 규칙이', r.x + 18 * s, r.y + r.h / 2 - 10, 12 * s, T.textFaint);
      txt(ctx, '정리될 때까지 임시로 고를 수 없습니다', r.x + 18 * s, r.y + r.h / 2 + 10, 12 * s, T.textFaint);
      return;
    }
    const hov = hot(r);
    panel(ctx, r, { tone: on ? 'raised' : 'base', accent: on ? cls.color : hov ? 'rgba(201,160,82,0.75)' : undefined, glow: on });
    // 오른쪽 아래 얼굴
    const fs = Math.min(UI.compact ? 64 : 96 * s, r.h * 0.42);
    const fr = { x: r.x + r.w - fs - 12, y: r.y + r.h - fs - 12, w: fs, h: fs };
    drawFaceFrame(ctx, fr, 1, 1, info.now);
    drawHeroFace(ctx, fr, { hp: 1, maxHp: 1, hurtAge: 9999, healAge: 9999, now: info.now });
    const x = r.x + 18 * s;
    const k = UI.compact ? Math.max(0.6, Math.min(1, (r.h - 20) / 200)) : s;
    let y = r.y + 14 * k;
    txt(ctx, cls.name, x, y, 24 * s, cls.color, { bold: true, title: true, shadow: true });
    if (on) txt(ctx, '✔ 선택됨', r.x + r.w - 14, y + 6, 12 * s, T.goldHi, { align: 'right', bold: true });
    y += 36 * k;
    txt(ctx, fit(ctx, cls.trait, r.w - 36 * s, 13 * s), x, y, 13 * s, T.text);
    y += 24 * k;
    divider(ctx, x, y, r.w * 0.55);
    y += 10 * k;
    const st = cls.stats;
    txt(ctx, `민첩 ${st.agi} · 탐지력 ${st.det} · 재주 ${st.dex}`, x, y, 13 * s, T.textSub);
    y += 21 * k;
    txt(ctx, `힘 ${st.str} · 활력 ${st.vit}`, x, y, 13 * s, T.textSub);
    y += 25 * k;
    txt(ctx, `직업 스킬  ${SKILLS[cls.classSkill].name}`, x, y, 13 * s, T.textSub);
    y += 25 * k;
    const saved = info.savedGear[id] ?? 0;
    txt(ctx, saved > 0 ? `저장된 장비 ${saved}개` : '기본 장비 (커먼)', x, y, 13 * s, saved > 0 ? T.goldHi : T.textDim, { bold: saved > 0 });
    y += 21 * k;
    const weapons = [cls.starter.main, cls.starter.sub]
      .filter((b): b is string => b !== undefined)
      .map((b) => ITEM_BASES[b].name)
      .join(' / ');
    txt(ctx, fit(ctx, `기본 무기: ${weapons}`, fr.x - x - 8, 12 * s), x, y, 12 * s, T.textFaint);
  });
  if (!UI.compact) txt(ctx, '직업을 바꿔도 창고와 안전 주머니는 같이 씁니다 · 장비는 직업마다 따로 저장됩니다', w / 2, C.cards[0].y + C.cards[0].h + 16 * s, 12 * s, T.textDim, { align: 'center' });
  // 아래 설정 띠: 입력 지연 보정 · 진동 · 기록 초기화
  panel(ctx, C.bar, { corners: false });
  const mid = C.latMinus.y + C.latMinus.h / 2;
  txt(ctx, UI.compact ? '입력 지연' : '입력 지연 보정', C.latMinus.x - 10, mid, 13 * s, T.textSub, { align: 'right', bold: true, baseline: 'middle' });
  button(ctx, C.latMinus, '−', { s });
  button(ctx, C.latPlus, '+', { s });
  txt(ctx, `${info.latencyMs}ms`, (C.latMinus.x + C.latMinus.w + C.latPlus.x) / 2, mid, 15 * s, T.goldHi, { align: 'center', bold: true, baseline: 'middle' });
  if (!UI.compact) txt(ctx, '판정이 늦게 느껴지면 +', C.latPlus.x + C.latPlus.w + 10, mid, 12 * s, T.textDim, { baseline: 'middle' });
  if (C.vibrate !== null) button(ctx, C.vibrate, info.vibrate ? '진동 켜짐' : '진동 꺼짐', { s, active: info.vibrate });
  button(ctx, C.reset, '기록 초기화', { s, kind: 'danger' });
}

export type ClassHit = { kind: 'class'; id: ClassId } | { kind: 'reset' } | { kind: 'latency'; delta: number } | { kind: 'vibrate' } | null;

export function hitClassTab(w: number, h: number, x: number, y: number): ClassHit {
  const C = classLayout(w, h);
  if (inRect(C.reset, x, y)) return { kind: 'reset' };
  if (inRect(C.latMinus, x, y)) return { kind: 'latency', delta: -10 };
  if (inRect(C.latPlus, x, y)) return { kind: 'latency', delta: 10 };
  if (C.vibrate !== null && inRect(C.vibrate, x, y)) return { kind: 'vibrate' };
  for (let i = 0; i < CLASS_IDS.length; i++) if (inRect(C.cards[i], x, y) && PLAYABLE_CLASSES.includes(CLASS_IDS[i])) return { kind: 'class', id: CLASS_IDS[i] };
  return null;
}

// ---- 상인 탭 ----------------------------------------------------------------

export interface MerchUi {
  merchant: MerchantId;
  mode: 'buy' | 'sell';
  page: number;
  /** 고른 줄: 'c:potion'(소모품) 또는 'i:<아이템 id>' */
  sel: string | null;
}

export function createMerchUi(): MerchUi {
  return { merchant: 'potion', mode: 'buy', page: 0, sel: null };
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
  const top = L.top + (compact ? 6 : 14 * s);
  const availH = h - top - pad;
  const cardsW = compact ? Math.max(130, Math.min(170, w * 0.19)) : 232 * s;
  const questW = compact ? Math.max(200, Math.min(280, w * 0.3)) : 310 * s;
  const gap = compact ? 6 : 10 * s;
  const ch = compact ? (availH - gap * 2) / 3 : Math.min(118 * s, (availH - gap * 2) / 3);
  const cards = [0, 1, 2].map((i) => ({ x: pad, y: top + i * (ch + gap), w: cardsW, h: ch }));
  const mx = pad + cardsW + pad;
  const mw = w - mx - pad - questW - pad;
  const bh = compact ? MIN_TOUCH : 36 * s;
  const tw = compact ? 80 : 100 * s;
  const modeBuy = { x: mx, y: top, w: tw, h: bh };
  const modeSell = { x: mx + tw + 6, y: top, w: tw, h: bh };
  const nav = compact ? 46 : 46 * s;
  const prev = { x: mx + mw - nav * 2 - 6, y: top, w: nav, h: bh };
  const next = { x: mx + mw - nav, y: top, w: nav, h: bh };
  const dh = compact ? 108 : 150 * s;
  const detail = { x: mx, y: h - pad - dh, w: mw, h: dh };
  const abh = compact ? MIN_TOUCH : 38 * s;
  const action = { x: detail.x + detail.w - 10 - (compact ? 132 : 170 * s), y: detail.y + detail.h - 10 - abh, w: compact ? 132 : 170 * s, h: abh };
  const extra = { x: detail.x + 10, y: action.y, w: compact ? 128 : 150 * s, h: abh };
  const list = { x: mx, y: top + bh + 8, w: mw, h: detail.y - 8 - (top + bh + 8) };
  const rowH = compact ? 46 : 40 * s;
  const quest = { x: w - pad - questW, y: top, w: questW, h: availH };
  const questBtn = { x: quest.x + 10, y: quest.y + quest.h - 10 - abh, w: quest.w - 20, h: abh };
  return { s, cards, modeBuy, modeSell, list, rowH, rowsPerPage: Math.max(1, Math.floor((list.h - 8) / rowH)), prev, next, detail, action, extra, quest, questBtn };
}

function rowRectM(M: MerchLayout, i: number): Rect {
  return { x: M.list.x + 5, y: M.list.y + 5 + i * M.rowH, w: M.list.w - 10, h: M.rowH - 5 };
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
    color: T.text,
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
  // 상인 카드
  MERCHANT_IDS.forEach((id, i) => {
    const r = M.cards[i];
    const def = MERCHANTS[id];
    const st = info.merchants[id];
    const on = ui.merchant === id;
    const hov = hot(r);
    panel(ctx, r, { tone: on ? 'raised' : 'base', accent: on ? def.color : hov ? 'rgba(201,160,82,0.75)' : undefined, glow: on, corners: on });
    const q = currentQuest(id, st);
    const ready = q !== null && questDone(st, q, stashItems(state));
    const fs = Math.min(56, Math.max(36, r.h * 0.45));
    drawNpcFace(ctx, { x: r.x + 8, y: r.y + 8, w: fs, h: fs }, id, now);
    const tx = r.x + 8 + fs + 8;
    txt(ctx, fit(ctx, def.name, r.x + r.w - 8 - tx, 14 * s, true, true), tx, r.y + 10, 14 * s, on ? def.color : T.text, { bold: true, title: true });
    txt(ctx, fit(ctx, def.title, r.x + r.w - 8 - tx, 12 * s), tx, r.y + 10 + 20 * s, 12 * s, T.textDim);
    const lv = affinityLevel(st.affinity);
    const nx = nextLevelAt(st.affinity);
    txt(ctx, `우호도 Lv${lv}${nx === null ? ' (최고)' : ` · ${st.affinity}/${nx}`}`, r.x + 10, r.y + r.h - 30 * s, 11 * s, T.goldHi);
    meter(ctx, r.x + 10, r.y + r.h - 13 * s, r.w - 20, 5 * s, nx === null ? 1 : st.affinity / nx, def.color, `merch.aff.${id}`);
    if (ready) txt(ctx, '! 의뢰 완료', r.x + r.w - 10, r.y + r.h - 30 * s, 11 * s, T.ok, { align: 'right', bold: true });
  });

  // 사기 / 팔기
  tabs(ctx, [M.modeBuy, M.modeSell], ['사기', '팔기'], ui.mode === 'buy' ? 0 : 1, 'merch.mode', { s });
  const rows = rowsFor(state, ui, info);
  const pages = Math.max(1, Math.ceil(rows.length / M.rowsPerPage));
  const page = Math.min(ui.page, pages - 1);
  if (pages > 1) {
    button(ctx, M.prev, '◀', { s, disabled: page === 0 });
    button(ctx, M.next, '▶', { s, disabled: page >= pages - 1 });
    txt(ctx, `${page + 1} / ${pages}`, M.prev.x - 10, M.prev.y + M.prev.h / 2, 12 * s, T.textSub, { align: 'right', baseline: 'middle' });
  }
  panel(ctx, M.list, { tone: 'inset' });
  rows.slice(page * M.rowsPerPage, (page + 1) * M.rowsPerPage).forEach((row, i) => {
    const r = rowRectM(M, i);
    const sel = ui.sel === row.key;
    rowPlate(ctx, r, { selected: sel, accent: row.color });
    if (row.item !== null && row.item.rarity === 'unique') drawShine(ctx, r, now);
    txt(ctx, fit(ctx, row.title, r.w - 120, 12 * s, true), r.x + 14, r.y + r.h / 2 + 1, 12 * s, row.color, { bold: true, baseline: 'middle' });
    const short = ui.mode === 'buy' && row.price > info.gold;
    txt(ctx, `${row.price}`, r.x + r.w - 12, r.y + r.h / 2 + 1, 13 * s, short ? '#ff8a7a' : T.goldHi, { align: 'right', bold: true, baseline: 'middle' });
    ctx.font = font(13 * s, true);
    coin(ctx, r.x + r.w - 12 - ctx.measureText(`${row.price}`).width - 10, r.y + r.h / 2, 5 * s);
  });
  if (rows.length === 0) {
    const empty = ui.mode === 'sell' ? '창고가 비어 있다' : '오늘은 들여놓은 물건이 없다';
    txt(ctx, empty, M.list.x + M.list.w / 2, M.list.y + 24, 12 * s, T.textFaint, { align: 'center' });
  }

  // 상세 + 사기/팔기 버튼
  panel(ctx, M.detail, {});
  const row = selectedRow(state, ui, info);
  const dx = M.detail.x + 12;
  const maxW = M.detail.w - 24;
  if (row === null) {
    txt(ctx, ui.mode === 'buy' ? '물건을 골라 구매 · 산 물건은 창고로 들어간다' : '팔 물건을 고르세요 · 가치만큼 골드를 받는다', dx, M.detail.y + 12, 12 * s, T.textDim);
  } else {
    txt(ctx, fit(ctx, row.title, maxW, 14 * s, true), dx, M.detail.y + 10, 14 * s, row.color, { bold: true });
    const lines = row.item !== null ? itemLines(row.item) : [ITEM_BASES[row.consumable ?? 'potion'].desc, '3개씩 겹쳐 쌓인다 · 창고로 들어간다'];
    const maxLines = Math.max(1, Math.floor((M.action.y - M.detail.y - 34 * s) / (15 * s)));
    lines.slice(0, maxLines).forEach((ln, i) => txt(ctx, fit(ctx, ln, maxW, 11 * s), dx, M.detail.y + 32 * s + i * 15 * s, 11 * s, i === 0 ? T.textDim : T.textSub));
  }
  if (ui.mode === 'buy') {
    const can = row !== null && row.price <= info.gold;
    button(ctx, M.action, row === null ? '구매' : `구매 · ${row.price}골드`, { s, kind: can ? 'primary' : 'normal', disabled: row === null });
  } else {
    button(ctx, M.action, row === null ? '팔기' : `${row.price}골드에 팔기`, { s, kind: row !== null ? 'primary' : 'normal', disabled: row === null });
    button(ctx, M.extra, '보물 전부 팔기', { s });
  }

  drawQuestPanel(ctx, M, state, ui, info, now);
  drawFx(ctx, w, h, fx, now, s);
}

/** 오른쪽: 상인 소개 · 우호도와 혜택 · 지금 의뢰와 진행 · 완료 버튼 */
function drawQuestPanel(ctx: CanvasRenderingContext2D, M: MerchLayout, state: GameState, ui: MerchUi, info: MerchInfo, now: number): void {
  const s = M.s;
  const r = M.quest;
  const id = ui.merchant;
  const def = MERCHANTS[id];
  const st = info.merchants[id];
  panel(ctx, r, { accent: def.color });
  const x = r.x + 12;
  const maxW = r.w - 24;
  let y = r.y + 12;
  const fs = UI.compact ? 52 : 64 * s;
  drawNpcFace(ctx, { x, y, w: fs, h: fs }, id, now);
  txt(ctx, fit(ctx, def.name, maxW - fs - 10, 15 * s, true, true), x + fs + 10, y + 4, 15 * s, def.color, { bold: true, title: true });
  txt(ctx, def.title, x + fs + 10, y + 6 + 20 * s, 12 * s, T.textDim);
  y += fs + 8;
  for (const ln of wrap(ctx, `“${def.greeting}”`, maxW, 11 * s).slice(0, 3)) {
    txt(ctx, ln, x, y, 11 * s, T.textSub);
    y += 15 * s;
  }
  y += 6 * s;
  const lv = affinityLevel(st.affinity);
  const nx = nextLevelAt(st.affinity);
  txt(ctx, fit(ctx, `우호도 Lv${lv} · ${levelPerk(id, st.affinity)}`, maxW, 12 * s, true), x, y, 12 * s, T.goldHi, { bold: true });
  y += 18 * s;
  txt(ctx, nx === null ? `우호도 ${st.affinity} (최고 레벨)` : `우호도 ${st.affinity} / ${nx} (다음 레벨)`, x, y, 11 * s, T.textSub);
  y += 20 * s;
  divider(ctx, x, y, maxW, def.color);
  y += 10 * s;
  const q = currentQuest(id, st);
  if (q === null) {
    txt(ctx, '모든 의뢰를 마쳤다', x, y, 13 * s, T.ok, { bold: true });
    txt(ctx, '새 의뢰와 이야기는 추후 추가된다', x, y + 20 * s, 11 * s, T.textDim);
    button(ctx, M.questBtn, '의뢰 없음', { s, disabled: true });
    return;
  }
  txt(ctx, `의뢰 ${st.questIdx + 1}/${def.quests.length}`, x, y, 11 * s, T.textDim);
  y += 16 * s;
  for (const ln of wrap(ctx, questText(q), maxW, 13 * s, true).slice(0, 2)) {
    txt(ctx, ln, x, y, 13 * s, T.text, { bold: true });
    y += 18 * s;
  }
  const have = q.kind === 'fetch' ? fetchHave(stashItems(state), q) : st.progress;
  const done = questDone(st, q, stashItems(state));
  txt(ctx, q.kind === 'fetch' ? `창고에 ${Math.min(have, q.count)}/${q.count}개` : `처치 ${have}/${q.count}`, x, y + 2 * s, 12 * s, done ? T.ok : T.textSub, { bold: done });
  y += 18 * s;
  meter(ctx, x, y, maxW, 5 * s, Math.min(1, have / Math.max(1, q.count)), done ? '#7fc05a' : T.bronze, `quest.${id}`);
  y += 12 * s;
  txt(ctx, `보상: 우호도 +${q.affinity} · ${q.gold}골드`, x, y, 11 * s, T.goldHi);
  y += 16 * s;
  const hint = q.kind === 'kill' ? '처치 수는 탈출에 성공해야 반영된다' : '창고에 있는 물건을 낸다 (등급 무관)';
  if (y + 14 * s < M.questBtn.y - 4) txt(ctx, fit(ctx, hint, maxW, 10 * s), x, y, 10 * s, T.textFaint);
  button(ctx, M.questBtn, done ? (q.kind === 'fetch' ? '물건 내기 · 의뢰 완료' : '보고 · 의뢰 완료') : '아직 끝나지 않았다', { s, kind: done ? 'primary' : 'normal', disabled: !done });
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
