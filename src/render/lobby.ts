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
import { CLASS_SKILL_LEVELS, CLASS_SKILLS, CLASSES, CLASS_IDS, DIFFICULTY_LABEL, PLAYABLE_CLASSES, SKILLS, skillCoefParts, type ClassId, type Difficulty, type SkillId } from '../sim/data';
import { skillDamage } from '../sim/combat';
import { STAT_BASE, STAT_KEYS, STAT_NAMES, statEffects, type StatKey } from '../sim/stats';
import { PERK_SLOT_LEVELS } from '../sim/constants';
import { CLASS_PERKS, perkDef, perkSlots } from '../sim/perks';
import { accessibleContainer } from '../sim/inventory';
import { ITEM_BASES, itemLines, itemTitle, itemValue, RARITY_COLOR } from '../sim/items';
import type { GameState, Hero, Item } from '../sim/types';
import { drawFx, drawShine, type InvUi } from './inventory';
import { FONT_SCALES, inRect, MIN_TOUCH, UI, type Rect } from './layout';
import { drawFullscreenButton } from './overlays';
import { drawFaceFrame, drawHeroFace, drawNpcFace } from './portrait';
import { PARTY_MAX } from '../online/socialTypes';
import { megaphoneIcon } from './news';
import { badge, button, chip, coin, divider, dot, drawBackdrop, drawLineBlock, fit, floatText, font, hot, meter, panel, richText, ripplesIn, roundRect, rowPlate, smooth, T, tabs, txt, wrap, type Seg } from './theme';

export type LobbyTab = 'home' | 'class' | 'gear' | 'hideout' | 'merchant' | 'trade' | 'social' | 'options';
/** 숫자 키로 바로 가는 화면 */
export const LOBBY_TABS: readonly LobbyTab[] = ['class', 'gear', 'hideout', 'merchant', 'trade', 'social'];
const TAB_TITLE: Record<LobbyTab, string> = { home: '로비', class: '직업·퍽·스킬', gear: '창고·장비', hideout: '은신처', merchant: '상인', trade: '거래', social: '소셜', options: '옵션' };

function scaleOf(w: number, h: number): number {
  return Math.max(0.55, Math.min(1.15, Math.min(w / 1180, h / 700)));
}

// ---- 공통 테두리 ---------------------------------------------------------------

export interface LobbyLayout {
  s: number;
  /** 위쪽 띠 높이 (아래 내용은 이 아래부터) */
  top: number;
  /** 하위 화면: 로비로 돌아가기 */
  back: Rect;
  /** 하위 화면 오른쪽 위 작은 입장 버튼 (로비 홈에서는 가운데 큰 버튼) */
  enter: Rect;
  options: Rect;
  fullscreen: Rect;
  /** 확성기: 공지·패치노트 */
  news: Rect;
  /** 의뢰 빠른 보기 (예전 선물 상자 자리) */
  quest: Rect;
}

export function lobbyLayout(w: number, h: number): LobbyLayout {
  if (UI.compact) {
    const enter = { x: w - 8 - 128, y: 5, w: 128, h: MIN_TOUCH };
    const fullscreen = { x: enter.x - 6 - MIN_TOUCH, y: 5, w: MIN_TOUCH, h: MIN_TOUCH };
    const options = { x: fullscreen.x - 6 - MIN_TOUCH, y: 5, w: MIN_TOUCH, h: MIN_TOUCH };
    const news = { x: options.x - 6 - MIN_TOUCH, y: 5, w: MIN_TOUCH, h: MIN_TOUCH };
    const quest = { x: news.x - 6 - MIN_TOUCH, y: 5, w: MIN_TOUCH, h: MIN_TOUCH };
    return { s: 1, top: MIN_TOUCH + 10, back: { x: 8, y: 5, w: 92, h: MIN_TOUCH }, enter, options, fullscreen, news, quest };
  }
  const s = scaleOf(w, h);
  const pad = 12 * s;
  const bh = 40 * s;
  const enter = { x: w - pad - 160 * s, y: 9 * s, w: 160 * s, h: bh };
  const fullscreen = { x: enter.x - 8 * s - bh, y: 9 * s, w: bh, h: bh };
  const options = { x: fullscreen.x - 6 * s - bh, y: 9 * s, w: bh, h: bh };
  const news = { x: options.x - 6 * s - bh, y: 9 * s, w: bh, h: bh };
  const quest = { x: news.x - 6 * s - bh, y: 9 * s, w: bh, h: bh };
  return { s, top: 58 * s, back: { x: pad, y: 9 * s, w: 110 * s, h: bh }, enter, options, fullscreen, news, quest };
}

export interface ChromeInfo {
  tab: LobbyTab;
  gold: number;
  classId: ClassId;
  isFull: boolean;
  account: string;
  /** 안 본 공지·새 패치가 있으면 확성기에 빨간 점 */
  newsBadge: boolean;
  now: number;
  /** 지금 완료할 수 있는 의뢰 수 (의뢰 버튼 숫자) */
  questReady: number;
}


let shownGold = -1;

/** 톱니바퀴 아이콘 */
function gearIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI * 2 * i) / 16;
    const rr = i % 2 === 0 ? r : r * 0.78;
    ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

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
  const home = info.tab === 'home';
  let leftEnd: number;
  if (home) {
    // 로비: 왼쪽 위 게임 이름
    const x = UI.compact ? 12 : 14 * s;
    txt(ctx, 'DUNGEON TURN', x + 1, L.back.y + 1 * s, (UI.compact ? 10 : 11) * s, T.bronze, { bold: true, title: true });
    txt(ctx, '던전턴', x, L.back.y + (UI.compact ? 13 : 14 * s), (UI.compact ? 20 : 22) * s, T.goldHi, { bold: true, title: true, shadow: true });
    leftEnd = x + 140 * s;
  } else {
    button(ctx, L.back, '◀ 로비', { s, kind: 'ghost', title: true });
    txt(ctx, TAB_TITLE[info.tab], L.back.x + L.back.w + 14 * s, L.back.y + L.back.h / 2 + 1, (UI.compact ? 18 : 20) * s, T.goldHi, { bold: true, title: true, shadow: true, baseline: 'middle' });
    ctx.font = font((UI.compact ? 18 : 20) * s, true, true);
    leftEnd = L.back.x + L.back.w + 14 * s + ctx.measureText(TAB_TITLE[info.tab]).width;
  }
  if (!home && info.tab !== 'options') {
    const pulse = 0.5 + 0.5 * Math.sin(info.now / 520);
    ctx.save();
    ctx.globalAlpha = 0.12 + 0.16 * pulse;
    ctx.fillStyle = T.gold;
    ctx.fillRect(L.enter.x - 3, L.enter.y - 3, L.enter.w + 6, L.enter.h + 6);
    ctx.restore();
    button(ctx, L.enter, '던전 입장 ▶', { kind: 'primary', s, size: 14, title: true });
  }
  button(ctx, L.options, '', { s, kind: 'ghost', active: info.tab === 'options' });
  gearIcon(ctx, L.options.x + L.options.w / 2, L.options.y + L.options.h / 2, L.options.w * 0.27, info.tab === 'options' ? T.goldHi : T.textSub);
  drawFullscreenButton(ctx, L.fullscreen, info.isFull);
  button(ctx, L.news, '', { s, kind: 'ghost' });
  megaphoneIcon(ctx, L.news.x + L.news.w / 2, L.news.y + L.news.h / 2, L.news.w * 0.28, info.newsBadge ? T.goldHi : T.textSub);
  if (info.newsBadge) dot(ctx, L.news.x + L.news.w - 8, L.news.y + 8, 3.5, '#ff5a3a');
  // 선물(일일 보상 광고) 아이콘은 위 줄에서 뺐다 [2026-12-13 QA: 거슬린다] → 상인 탭 '일일 보상' 버튼. 그 자리는 의뢰 빠른 보기
  button(ctx, L.quest, '의뢰', { s, kind: 'ghost', size: UI.compact ? 12 : 11 });
  if (info.questReady > 0) badge(ctx, L.quest.x + L.quest.w - 7, L.quest.y + 7, info.questReady);
  // 골드: 바뀌면 숫자가 굴러가고, 늘면 +N이 떠오른다
  const right = L.quest.x - 12 * s;
  if (shownGold >= 0 && info.gold !== shownGold) {
    const d = info.gold - shownGold;
    floatText(right - 40 * s, L.top + 4, `${d > 0 ? '+' : ''}${d}`, d > 0 ? T.goldHi : '#ff9a7a');
  }
  shownGold = info.gold;
  const goldNow = Math.round(smooth('lobby.gold', info.gold, 9));
  const room = right - leftEnd - 20;
  const cy = L.options.y + L.options.h / 2 - (info.account === '' ? 0 : 8 * s);
  const goldStr = `${goldNow.toLocaleString('ko-KR')}`;
  txt(ctx, goldStr, right, cy, 16 * s, T.goldHi, { align: 'right', bold: true, baseline: 'middle', shadow: true });
  ctx.font = font(16 * s, true);
  const gw = ctx.measureText(goldStr).width;
  coin(ctx, right - gw - 12 * s, cy, 7 * s);
  if (info.account !== '' && room > 60) txt(ctx, fit(ctx, info.account, room, 11 * s), right, cy + 17 * s, 11 * s, T.textDim, { align: 'right', baseline: 'middle' });
  void CLASSES;
}

export type ChromeHit = { kind: 'back' } | { kind: 'enter' } | { kind: 'fullscreen' } | { kind: 'options' } | { kind: 'news' } | { kind: 'quest' } | null;

export function hitLobbyChrome(w: number, h: number, tab: LobbyTab, x: number, y: number): ChromeHit {
  const L = lobbyLayout(w, h);
  if (tab !== 'home' && tab !== 'options' && inRect(L.enter, x, y)) return { kind: 'enter' };
  if (inRect(L.fullscreen, x, y)) return { kind: 'fullscreen' };
  if (inRect(L.options, x, y)) return { kind: 'options' };
  if (inRect(L.news, x, y)) return { kind: 'news' };
  if (inRect(L.quest, x, y)) return { kind: 'quest' };
  if (tab !== 'home' && inRect(L.back, x, y)) return { kind: 'back' };
  return null;
}

/** 탭 내용이 그려지는 영역 */
export function contentRect(w: number, h: number): Rect {
  const L = lobbyLayout(w, h);
  return { x: 0, y: L.top, w, h: h - L.top };
}

// ---- 로비 홈 ---------------------------------------------------------------

export interface PartyMemberView {
  name: string;
  leader: boolean;
  ready: boolean;
  /** 방장과 연결됐는지 (방장 자신은 true) */
  linked: boolean;
  me: boolean;
}

export interface HomeInfo {
  now: number;
  classId: ClassId;
  hp: number;
  armorPct: number;
  equipCost: number;
  equipCount: number;
  bagUsed: number;
  bagCap: number;
  stashCount: number;
  runs: number;
  escapes: number;
  duelRating: number;
  signedIn: boolean;
  onlineFriends: number;
  badges: Partial<Record<LobbyTab | 'party', number>>;
  /** 의뢰를 마칠 수 있는 상인 수 */
  questsReady: number;
  /** trouble: 연결이 안 되는 이유 (없으면 '') */
  party: { members: PartyMemberView[]; amLeader: boolean; trouble?: string } | null;
  chat: HomeChat;
  /** 오른쪽 아래 최신 소식 */
  news: { title: string; lines: string[]; badge: boolean };
  /** 직업 레벨 */
  level: ClassLevelView;
  /** 고른 던전 난이도 (혼자·방장만 고른다) */
  difficulty: Difficulty;
  /** 낀 퍽 수 / 칸 수 */
  perkCount: number;
  perkSlots: number;
  /** 다음 판 경험치 +50% 남은 횟수 */
  xpBoost: number;
  /** 은신처 한 줄 (시설 레벨) */
  hideoutLine: string;
}

export interface HomeChatLine {
  name: string;
  text: string;
  mine: boolean;
}

export interface HomeChat {
  signedIn: boolean;
  ch: 'all' | 'party';
  inParty: boolean;
  lines: HomeChatLine[];
  unreadParty: boolean;
}

type HomeCard = { key: LobbyTab | 'party'; title: string; sub: string; icon: string };

interface HomeLayout {
  s: number;
  left: Rect[];
  right: Rect[];
  center: Rect;
  enter: Rect;
  solo: Rect | null;
  /** 던전 난이도 칩 2개 (파티원이면 없음) */
  diff: Rect[];
  /** 왼쪽 아래 채팅 · 오른쪽 아래 소식 */
  chat: Rect;
  news: Rect;
}

function homeLayout(w: number, h: number, party: HomeInfo['party']): HomeLayout {
  const L = lobbyLayout(w, h);
  const s = UI.compact ? 1 : L.s;
  const pad = UI.compact ? 8 : 18 * s;
  const top = L.top + (UI.compact ? 8 : 18 * s);
  const availH = h - pad - top;
  const sideW = UI.compact ? Math.max(150, Math.min(210, w * 0.25)) : Math.min(270 * s, w * 0.24);
  const gap = UI.compact ? 6 : 12 * s;
  // 양쪽 아래는 채팅·소식 상자, 그 위에 메뉴 카드 3장
  const boxH = UI.compact ? Math.max(100, Math.min(140, availH * 0.36)) : Math.min(240 * s, Math.max(150 * s, availH * 0.36));
  const ch = Math.min(UI.compact ? 120 : 132 * s, (availH - boxH - gap * 3) / 3);
  const col = (x: number): Rect[] => [0, 1, 2].map((i) => ({ x, y: top + i * (ch + gap), w: sideW, h: ch }));
  const left = col(pad);
  const right = col(w - pad - sideW);
  const boxY = top + 3 * (ch + gap);
  const chat = { x: pad, y: boxY, w: sideW, h: top + availH - boxY };
  const newsBox = { x: w - pad - sideW, y: boxY, w: sideW, h: top + availH - boxY };
  const cx0 = pad + sideW + pad;
  const center = { x: cx0, y: top, w: w - cx0 * 2, h: availH };
  const ew = Math.min(center.w - 20, UI.compact ? 260 : 320 * s);
  const eh = UI.compact ? 52 : 62 * s;
  const guest = party !== null && !party.amLeader;
  const enter = { x: center.x + (center.w - ew) / 2, y: center.y + center.h - eh, w: ew, h: eh };
  const solo = guest ? { x: enter.x + enter.w * 0.18, y: enter.y - (UI.compact ? 50 : 46 * s), w: enter.w * 0.64, h: UI.compact ? MIN_TOUCH : 36 * s } : null;
  const dh = UI.compact ? 30 : 30 * s;
  const dg = UI.compact ? 6 : 8 * s;
  const dw = (enter.w - dg) / 2;
  const dy = enter.y - dh - (UI.compact ? 6 : 10 * s);
  const diff = guest ? [] : [0, 1].map((i) => ({ x: enter.x + i * (dw + dg), y: dy, w: dw, h: dh }));
  return { s, left, right, center, enter, solo, diff, chat, news: newsBox };
}

/** 채팅 상자 안: 채널 칩 2개 · 크게 보기 · 글 목록 · 입력칸 */
function chatParts(r: Rect): { all: Rect; party: Rect; open: Rect; list: Rect; input: Rect } {
  const hh = UI.compact ? 30 : 28;
  const ih = UI.compact ? 34 : 30;
  const cw = Math.min(60, (r.w - 70) / 2);
  return {
    all: { x: r.x + 6, y: r.y + 5, w: cw, h: hh - 4 },
    party: { x: r.x + 10 + cw, y: r.y + 5, w: cw, h: hh - 4 },
    open: { x: r.x + r.w - 52, y: r.y + 5, w: 46, h: hh - 4 },
    list: { x: r.x + 8, y: r.y + hh + 6, w: r.w - 16, h: r.h - hh - ih - 14 },
    input: { x: r.x + 6, y: r.y + r.h - ih - 5, w: r.w - 12, h: ih },
  };
}

/** 로비 홈 채팅 입력칸 자리 (로그인 안 했으면 null) */
export function homeChatInputRect(w: number, h: number, party: HomeInfo['party']): Rect | null {
  const H = homeLayout(w, h, party);
  if (H.chat.h < 70) return null;
  return chatParts(H.chat).input;
}

function drawHomeChat(ctx: CanvasRenderingContext2D, r: Rect, c: HomeChat): void {
  panel(ctx, r, { tone: 'inset' });
  const P = chatParts(r);
  chip(ctx, P.all, '전체', c.ch === 'all');
  chip(ctx, P.party, '파티', c.ch === 'party', { color: c.inParty ? undefined : T.textFaint });
  if (c.unreadParty && c.ch !== 'party') dot(ctx, P.party.x + P.party.w - 5, P.party.y + 4, 3, '#ff5a3a');
  button(ctx, P.open, '크게', { kind: 'ghost', size: 11 });
  if (!c.signedIn) {
    txt(ctx, 'Google 로그인하면', P.list.x + P.list.w / 2, P.list.y + P.list.h / 2 - 14, 12, T.textDim, { align: 'center' });
    txt(ctx, '로비에서 채팅할 수 있다', P.list.x + P.list.w / 2, P.list.y + P.list.h / 2 + 4, 12, T.textDim, { align: 'center' });
    button(ctx, P.input, '로그인', { kind: 'ghost', size: 12 });
    return;
  }
  // 입력칸 바탕 (진짜 <input>이 위에 겹친다)
  ctx.save();
  ctx.fillStyle = 'rgba(8,6,4,0.85)';
  roundRect(ctx, P.input.x, P.input.y, P.input.w, P.input.h, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(168,131,76,0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
  const size = UI.compact ? 11.5 : 12;
  const lh = size * 1.45;
  const rows = Math.max(1, Math.floor(P.list.h / lh));
  const show = c.lines.slice(-rows);
  if (show.length === 0) {
    txt(ctx, c.ch === 'party' && !c.inParty ? '파티에 들어가면 파티 채팅' : '아직 글이 없다', P.list.x + P.list.w / 2, P.list.y + P.list.h / 2 - 6, 12, T.textFaint, { align: 'center' });
    return;
  }
  let y = P.list.y + P.list.h - show.length * lh;
  for (const l of show) {
    ctx.font = font(size, true);
    const name = `${fit(ctx, l.name, P.list.w * 0.38, size, true)}:`;
    const nw = ctx.measureText(name).width;
    txt(ctx, name, P.list.x, y, size, l.mine ? T.goldHi : '#b9c8e0', { bold: true });
    txt(ctx, fit(ctx, l.text, P.list.w - nw - 6, size), P.list.x + nw + 5, y, size, T.text);
    y += lh;
  }
}

function drawHomeNews(ctx: CanvasRenderingContext2D, r: Rect, n: HomeInfo['news'], s: number): void {
  const hov = hot(r);
  panel(ctx, r, { tone: 'raised', accent: hov ? 'rgba(224,183,90,0.85)' : undefined, glow: hov });
  ripplesIn(ctx, r, 2);
  megaphoneIcon(ctx, r.x + 20, r.y + 18, 9, n.badge ? T.goldHi : T.gold);
  txt(ctx, '공지 · 패치노트', r.x + 36, r.y + 10, 13 * s, T.goldHi, { bold: true, title: true });
  if (n.badge) badge(ctx, r.x + r.w - 16, r.y + 14, 1);
  let y = r.y + 34;
  txt(ctx, fit(ctx, n.title, r.w - 20, 12.5, true), r.x + 10, y, 12.5, T.text, { bold: true });
  y += 20;
  for (const line of n.lines) {
    for (const part of wrap(ctx, line, r.w - 20, 11.5)) {
      if (y + 14 > r.y + r.h - 6) return;
      txt(ctx, part, r.x + 10, y, 11.5, T.textDim);
      y += 16;
    }
  }
}

function homeCards(info: HomeInfo): { left: HomeCard[]; right: HomeCard[] } {
  const cls = CLASSES[info.classId];
  const p = info.party;
  return {
    left: [
      { key: 'class', title: '직업·퍽·스킬', sub: `${cls.name} Lv ${info.level.level} · 퍽 ${info.perkCount}/${info.perkSlots}`, icon: 'helm' },
      { key: 'gear', title: '창고·장비', sub: `창고 ${info.stashCount}개 · 가방 ${info.bagUsed}/${info.bagCap}`, icon: 'chest' },
      { key: 'hideout', title: '은신처', sub: info.hideoutLine, icon: 'camp' },
    ],
    right: [
      { key: 'merchant', title: '상인', sub: info.questsReady > 0 ? `의뢰 완료 ${info.questsReady}건` : '물약·무기·방어구·배낭', icon: 'coin' },
      { key: 'trade', title: '거래', sub: info.signedIn ? '경매장 · 1:1 거래' : '로그인 필요', icon: 'scale' },
      { key: 'social', title: '소셜·파티', sub: p !== null ? `파티 ${p.members.length}/${PARTY_MAX}명 · 준비 ${p.members.filter((m) => m.ready || m.leader).length}` : info.signedIn ? `접속 친구 ${info.onlineFriends}명 · 결투 ${info.duelRating}점` : '로그인 필요', icon: 'bubble' },
    ],
  };
}

/** 메뉴 카드 아이콘 (간단한 그림) */
function cardIcon(ctx: CanvasRenderingContext2D, kind: string, cx: number, cy: number, r: number, color: string): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.5, r * 0.12);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  switch (kind) {
    case 'helm':
      ctx.arc(cx, cy + r * 0.1, r * 0.7, Math.PI, 0);
      ctx.lineTo(cx + r * 0.7, cy + r * 0.7);
      ctx.lineTo(cx - r * 0.7, cy + r * 0.7);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.45, cy + r * 0.2);
      ctx.lineTo(cx + r * 0.45, cy + r * 0.2);
      ctx.moveTo(cx, cy - r * 0.6);
      ctx.lineTo(cx, cy + r * 0.7);
      ctx.stroke();
      break;
    case 'chest':
      ctx.strokeRect(cx - r * 0.8, cy - r * 0.35, r * 1.6, r * 1.0);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.8, cy - r * 0.35);
      ctx.quadraticCurveTo(cx, cy - r * 1.05, cx + r * 0.8, cy - r * 0.35);
      ctx.stroke();
      ctx.fillRect(cx - r * 0.12, cy - r * 0.1, r * 0.24, r * 0.3);
      break;
    case 'party':
      for (const [dx, k] of [
        [-0.55, 0.75],
        [0.55, 0.75],
        [0, 1],
      ] as const) {
        ctx.beginPath();
        ctx.arc(cx + dx * r, cy - r * 0.25 * k, r * 0.26 * k, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx + dx * r, cy + r * 0.55, r * 0.45 * k, Math.PI, 0);
        ctx.fill();
      }
      break;
    case 'camp':
      // 천막 + 모닥불
      ctx.moveTo(cx - r * 0.85, cy + r * 0.7);
      ctx.lineTo(cx, cy - r * 0.75);
      ctx.lineTo(cx + r * 0.85, cy + r * 0.7);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.22, cy + r * 0.7);
      ctx.lineTo(cx, cy + r * 0.05);
      ctx.lineTo(cx + r * 0.22, cy + r * 0.7);
      ctx.fill();
      break;
    case 'coin':
      ctx.arc(cx, cy, r * 0.75, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'scale':
      ctx.moveTo(cx - r * 0.8, cy - r * 0.2);
      ctx.lineTo(cx + r * 0.5, cy - r * 0.2);
      ctx.lineTo(cx + r * 0.25, cy - r * 0.45);
      ctx.moveTo(cx + r * 0.8, cy + r * 0.25);
      ctx.lineTo(cx - r * 0.5, cy + r * 0.25);
      ctx.lineTo(cx - r * 0.25, cy + r * 0.5);
      ctx.stroke();
      break;
    default:
      ctx.moveTo(cx - r * 0.8, cy - r * 0.55);
      ctx.lineTo(cx + r * 0.8, cy - r * 0.55);
      ctx.lineTo(cx + r * 0.8, cy + r * 0.3);
      ctx.lineTo(cx - r * 0.1, cy + r * 0.3);
      ctx.lineTo(cx - r * 0.5, cy + r * 0.75);
      ctx.lineTo(cx - r * 0.45, cy + r * 0.3);
      ctx.lineTo(cx - r * 0.8, cy + r * 0.3);
      ctx.closePath();
      ctx.stroke();
  }
  ctx.restore();
}

function drawCard(ctx: CanvasRenderingContext2D, r: Rect, c: HomeCard, badgeN: number, s: number, alignRight: boolean): void {
  const hov = hot(r);
  panel(ctx, r, { tone: 'raised', accent: hov ? 'rgba(224,183,90,0.85)' : undefined, glow: hov });
  ripplesIn(ctx, r, 2);
  const ir = Math.min(r.h * 0.22, 26 * s);
  const ix = alignRight ? r.x + r.w - 14 * s - ir : r.x + 14 * s + ir;
  const iy = r.y + r.h / 2;
  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = T.gold;
  ctx.beginPath();
  ctx.arc(ix, iy, ir * 1.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  cardIcon(ctx, c.icon, ix, iy, ir, hov ? T.goldHi : T.gold);
  const tx = alignRight ? ix - ir * 1.6 : ix + ir * 1.6;
  const maxW = r.w - ir * 2 - 44 * s;
  const ts = (UI.compact ? 17 : 19) * s;
  txt(ctx, c.title, tx, iy - ts * 0.45, ts, hov ? '#fff3d6' : T.goldHi, { bold: true, title: true, shadow: true, align: alignRight ? 'right' : 'left', baseline: 'middle' });
  txt(ctx, fit(ctx, c.sub, maxW, 11.5 * s), tx, iy + ts * 0.75, 11.5 * s, T.textDim, { align: alignRight ? 'right' : 'left', baseline: 'middle' });
  if (badgeN > 0) badge(ctx, alignRight ? r.x + 16 : r.x + r.w - 16, r.y + 14, badgeN);
}

export function drawHome(ctx: CanvasRenderingContext2D, w: number, h: number, info: HomeInfo): void {
  const H = homeLayout(w, h, info.party);
  const s = H.s;
  const cards = homeCards(info);
  cards.left.forEach((c, i) => drawCard(ctx, H.left[i], c, info.badges[c.key] ?? 0, s, false));
  cards.right.forEach((c, i) => drawCard(ctx, H.right[i], c, info.badges[c.key] ?? 0, s, true));
  if (H.chat.h >= 70) drawHomeChat(ctx, H.chat, info.chat);
  if (H.news.h >= 70) drawHomeNews(ctx, H.news, info.news, s);
  // 가운데: 내 영웅
  const C = H.center;
  const cls = CLASSES[info.classId];
  const nameS = (UI.compact ? 22 : 30) * s;
  const below = UI.compact ? 96 : 150 * s;
  const fs = Math.max(56, Math.min(UI.compact ? 130 : 200 * s, C.w * 0.5, H.enter.y - C.y - below - (H.solo !== null ? 46 : 0) - (H.diff.length > 0 ? H.diff[0].h + 10 : 0)));
  const fx = C.x + (C.w - fs) / 2;
  const fy = C.y + (UI.compact ? 2 : 6 * s);
  // 발밑 빛
  const glow = ctx.createRadialGradient(C.x + C.w / 2, fy + fs * 0.6, fs * 0.1, C.x + C.w / 2, fy + fs * 0.6, fs * 1.1);
  glow.addColorStop(0, 'rgba(224,160,80,0.22)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(C.x, fy - fs * 0.3, C.w, fs * 1.9);
  const fr = { x: fx, y: fy, w: fs, h: fs };
  drawFaceFrame(ctx, fr, 1, 1, info.now);
  drawHeroFace(ctx, fr, { hp: 1, maxHp: 1, hurtAge: 9999, healAge: 9999, now: info.now, classId: info.classId });
  let y = fy + fs + 10 * s;
  const nameStr = `${cls.name} Lv ${info.level.level}`;
  txt(ctx, nameStr, C.x + C.w / 2, y, nameS, cls.color, { align: 'center', bold: true, title: true, shadow: true });
  y += nameS + 4 * s;
  const xw = Math.min(C.w * 0.6, 200 * s);
  meter(ctx, C.x + (C.w - xw) / 2, y, xw, 5 * s, info.level.need > 0 ? info.level.into / info.level.need : 1, T.gold, 'home.xp');
  y += 9 * s;
  txt(ctx, fit(ctx, `체력 ${info.hp} · 받는 피해 -${info.armorPct}% · 장비 코스트 ${info.equipCost}`, C.w - 10, 12.5 * s), C.x + C.w / 2, y, 12.5 * s, T.textSub, { align: 'center' });
  y += 20 * s;
  txt(ctx, fit(ctx, `퍽 ${info.perkCount}/${info.perkSlots} · 탈출 ${info.escapes}/${info.runs}판 · 결투 ${info.duelRating}점`, C.w - 10, 11.5 * s), C.x + C.w / 2, y, 11.5 * s, T.textDim, { align: 'center' });
  if (info.xpBoost > 0) {
    y += 16 * s;
    txt(ctx, `다음 판 경험치 +50% ×${info.xpBoost}`, C.x + C.w / 2, y, 11.5 * s, '#bdf0a0', { align: 'center', bold: true });
  }
  y += 22 * s;
  // 파티 줄
  const p = info.party;
  if (p !== null && y + 30 * s < (H.solo ?? H.diff[0] ?? H.enter).y) {
    const n = p.members.length;
    const pw = Math.min(C.w - 10, n * (UI.compact ? 72 : 96 * s));
    const each = pw / n;
    p.members.forEach((m, i) => {
      const px = C.x + (C.w - pw) / 2 + i * each + each / 2;
      dot(ctx, px - each * 0.32, y + 8 * s, 3.5 * s, m.linked ? '#6fd05a' : '#8a7a5a');
      txt(ctx, fit(ctx, `${m.leader ? '♛' : ''}${m.name}`, each * 0.62, 11 * s, true), px - each * 0.22, y + 2 * s, 11 * s, m.me ? T.goldHi : T.text, { bold: true });
      txt(ctx, m.leader ? '방장' : m.ready ? '준비' : '대기', px - each * 0.22, y + 16 * s, 9.5 * s, m.leader ? T.gold : m.ready ? T.ok : T.textFaint);
    });
  }
  // 입장 버튼
  const pulse = 0.5 + 0.5 * Math.sin(info.now / 520);
  ctx.save();
  ctx.globalAlpha = 0.14 + 0.2 * pulse;
  ctx.fillStyle = T.gold;
  roundRect(ctx, H.enter.x - 5, H.enter.y - 5, H.enter.w + 10, H.enter.h + 10, 8);
  ctx.fill();
  ctx.restore();
  let label = '던전 입장 ▶';
  let sub: string | undefined;
  if (p !== null && p.amLeader) {
    const ready = p.members.filter((m) => !m.leader && m.ready && m.linked).length;
    const linking = p.members.filter((m) => !m.leader && m.ready && !m.linked).length;
    label = ready > 0 ? `파티와 입장 (${ready + 1}명) ▶` : linking > 0 ? '파티원 연결 중…' : '던전 입장 ▶';
    // 준비했는데 연결 전이면 '준비한 파티원이 없다'고 하지 않는다 [2026-12-13 QA]
    sub =
      ready > 0
        ? linking > 0
          ? `연결된 ${ready}명과 들어간다 (${linking}명 연결 중)`
          : '준비하고 연결된 파티원이 함께 들어간다'
        : linking > 0
          ? p.trouble !== undefined && p.trouble !== ''
            ? p.trouble
            : '준비 완료 · 기기끼리 연결하는 중 (몇 초 걸린다)'
          : p.members.length > 1
            ? '파티원이 아직 준비하지 않았다: 누르면 혼자 입장'
            : undefined;
  } else if (p !== null) {
    const me = p.members.find((m) => m.me);
    label = me?.ready === true ? '준비 완료 (취소하려면 누르기)' : '준비';
    sub = me?.linked === true ? '방장이 입장하면 함께 들어간다' : p.trouble !== undefined && p.trouble !== '' ? p.trouble : '방장과 연결 중…';
  }
  button(ctx, H.enter, label, { kind: p !== null && !p.amLeader && p.members.find((m) => m.me)?.ready === true ? 'ok' : 'primary', s, size: UI.compact ? 17 : 20, title: true, sub, active: p !== null && !p.amLeader && p.members.find((m) => m.me)?.ready === true });
  if (H.solo !== null) button(ctx, H.solo, '혼자 입장', { kind: 'ghost', s, size: 12 });
  // 던전 난이도: 일반 · 나이트메어
  const diffs: Difficulty[] = ['normal', 'nightmare'];
  H.diff.forEach((r, i) => {
    const d = diffs[i];
    const on = info.difficulty === d;
    chip(ctx, r, d === 'nightmare' ? `☠ ${DIFFICULTY_LABEL[d]}` : DIFFICULTY_LABEL[d], on, { s, color: d === 'nightmare' ? '#ff5a7a' : T.gold });
  });
}

/** 던전 난이도 한 줄 설명 (홈 아래 알림용) */
export function difficultyNote(d: Difficulty): string {
  return d === 'nightmare' ? '나이트메어: 더 강한 몬스터가 나오고 좋은 장비가 더 잘 나온다 · 입장비 200골드 (길잡이)' : '일반: 처음이라면 여기서';
}

export type HomeHit =
  | { kind: 'card'; key: LobbyTab | 'party' }
  | { kind: 'enter' }
  | { kind: 'solo' }
  | { kind: 'chatCh'; ch: 'all' | 'party' }
  | { kind: 'chatOpen' }
  | { kind: 'login' }
  | { kind: 'news' }
  | { kind: 'difficulty'; d: Difficulty }
  | null;

export function hitHome(w: number, h: number, info: Pick<HomeInfo, 'party'>, x: number, y: number): HomeHit {
  const H = homeLayout(w, h, info.party);
  const keysL: (LobbyTab | 'party')[] = ['class', 'gear', 'hideout'];
  const keysR: LobbyTab[] = ['merchant', 'trade', 'social'];
  for (let i = 0; i < 3; i++) {
    if (inRect(H.left[i], x, y)) return { kind: 'card', key: keysL[i] };
    if (inRect(H.right[i], x, y)) return { kind: 'card', key: keysR[i] };
  }
  if (inRect(H.enter, x, y)) return { kind: 'enter' };
  if (H.solo !== null && inRect(H.solo, x, y)) return { kind: 'solo' };
  for (let i = 0; i < H.diff.length; i++) if (inRect(H.diff[i], x, y)) return { kind: 'difficulty', d: i === 0 ? 'normal' : 'nightmare' };
  if (H.news.h >= 70 && inRect(H.news, x, y)) return { kind: 'news' };
  if (H.chat.h >= 70 && inRect(H.chat, x, y)) {
    const P = chatParts(H.chat);
    if (inRect(P.all, x, y)) return { kind: 'chatCh', ch: 'all' };
    if (inRect(P.party, x, y)) return { kind: 'chatCh', ch: 'party' };
    if (inRect(P.input, x, y)) return { kind: 'login' };
    return { kind: 'chatOpen' };
  }
  return null;
}

// ---- 옵션 ------------------------------------------------------------------

export interface OptionsInfo {
  latencyMs: number;
  vibrate: boolean;
  /** 글자 크기 배율 */
  fontScale: number;
  touch: boolean;
  signedIn: boolean;
  account: string;
  classId: ClassId;
}

export type OptionsHit = 'latMinus' | 'latPlus' | 'fontMinus' | 'fontPlus' | 'vibrate' | 'login' | 'copyId' | 'resetClass' | 'resetAll' | 'withdraw' | null;

interface OL {
  s: number;
  cols: Rect[];
  rows: Record<Exclude<OptionsHit, null>, Rect>;
}

function optionsLayout(w: number, h: number): OL {
  const L = lobbyLayout(w, h);
  const s = UI.compact ? 1 : L.s;
  const pad = UI.compact ? 8 : 18 * s;
  const top = L.top + (UI.compact ? 8 : 18 * s);
  const gap = UI.compact ? 8 : 14 * s;
  const cw = (w - pad * 2 - gap * 2) / 3;
  const ch = Math.min(h - pad - top, UI.compact ? 400 : 440 * s);
  const cols = [0, 1, 2].map((i) => ({ x: pad + i * (cw + gap), y: top, w: cw, h: ch }));
  const bh = UI.compact ? MIN_TOUCH : 40 * s;
  const y0 = (c: Rect, k: number): number => c.y + (UI.compact ? 46 : 54 * s) + k * (bh + (UI.compact ? 30 : 36 * s));
  const full = (c: Rect, k: number): Rect => ({ x: c.x + 14, y: y0(c, k), w: c.w - 28, h: bh });
  const c0 = cols[0];
  const small = UI.compact ? MIN_TOUCH + 4 : 46 * s;
  const latY = y0(c0, 1);
  const fontY = y0(c0, 2);
  return {
    s,
    cols,
    rows: {
      vibrate: full(c0, 0),
      latMinus: { x: c0.x + 14, y: latY, w: small, h: bh },
      latPlus: { x: c0.x + c0.w - 14 - small, y: latY, w: small, h: bh },
      fontMinus: { x: c0.x + 14, y: fontY, w: small, h: bh },
      fontPlus: { x: c0.x + c0.w - 14 - small, y: fontY, w: small, h: bh },
      login: full(cols[1], 0),
      copyId: full(cols[1], 2),
      resetClass: full(cols[2], 0),
      resetAll: full(cols[2], 1),
      withdraw: full(cols[2], 2),
    },
  };
}

export function drawOptions(ctx: CanvasRenderingContext2D, w: number, h: number, info: OptionsInfo): void {
  const O = optionsLayout(w, h);
  const s = O.s;
  const R = O.rows;
  const note = (r: Rect, str: string, color: string = T.textDim): void => txt(ctx, fit(ctx, str, r.w, 11 * s), r.x, r.y + r.h + 7 * s, 11 * s, color);
  panel(ctx, O.cols[0], { title: '조작', s });
  button(ctx, R.vibrate, info.touch ? (info.vibrate ? '진동 켜짐' : '진동 꺼짐') : '진동 (휴대폰 전용)', { s, active: info.vibrate && info.touch, disabled: !info.touch });
  note(R.vibrate, info.touch ? '누를 때·성공·실패에 짧게 (안드로이드)' : 'PC에서는 진동이 없다');
  button(ctx, R.latMinus, '−', { s });
  button(ctx, R.latPlus, '+', { s });
  txt(ctx, `${info.latencyMs}ms`, (R.latMinus.x + R.latMinus.w + R.latPlus.x) / 2, R.latMinus.y + R.latMinus.h / 2 - 7 * s, 16 * s, T.goldHi, { align: 'center', bold: true, baseline: 'middle' });
  txt(ctx, '입력 지연 보정', (R.latMinus.x + R.latMinus.w + R.latPlus.x) / 2, R.latMinus.y + R.latMinus.h / 2 + 11 * s, 10.5 * s, T.textDim, { align: 'center', baseline: 'middle' });
  note(R.latMinus, '판정이 늦게 느껴지면 + (터치는 보통 30~80ms)');
  // 글자 크기 (PC·모바일 공통)
  button(ctx, R.fontMinus, '가−', { s });
  button(ctx, R.fontPlus, '가+', { s });
  const fl = FONT_SCALES.find((f) => f.v === info.fontScale)?.label ?? '보통';
  txt(ctx, fl, (R.fontMinus.x + R.fontMinus.w + R.fontPlus.x) / 2, R.fontMinus.y + R.fontMinus.h / 2 - 7 * s, 16 * s, T.goldHi, { align: 'center', bold: true, baseline: 'middle' });
  txt(ctx, '글자 크기', (R.fontMinus.x + R.fontMinus.w + R.fontPlus.x) / 2, R.fontMinus.y + R.fontMinus.h / 2 + 11 * s, 10.5 * s, T.textDim, { align: 'center', baseline: 'middle' });
  note(R.fontMinus, '모든 화면의 글자 크기 (너무 크면 일부 글이 줄여 보인다)');

  panel(ctx, O.cols[1], { title: '계정', s });
  button(ctx, R.login, info.signedIn ? '로그아웃' : 'Google 로그인', { s, kind: info.signedIn ? 'normal' : 'primary' });
  note(R.login, info.signedIn ? `${info.account} 계정으로 저장 중` : '로그인하면 기록이 계정에 저장된다');
  const c1 = O.cols[1];
  const lines = ['기록이 계정에 저장되어 다른 기기에서도', '이어서 한다 (안 하면 이 브라우저에만)'];
  lines.forEach((ln, i) => txt(ctx, fit(ctx, ln, c1.w - 28, 11 * s), c1.x + 14, R.login.y + R.login.h + 26 * s + i * 16 * s, 11 * s, T.textFaint));
  button(ctx, R.copyId, '내 계정 ID 복사', { s, kind: 'ghost', disabled: !info.signedIn, size: 13 });
  note(R.copyId, '운영자용: 점검 중 들어갈 수 있는 목록(allow)에 넣는 값');

  panel(ctx, O.cols[2], { title: '초기화', s, accent: 'rgba(224,98,74,0.7)' });
  button(ctx, R.resetClass, `${CLASSES[info.classId].name} 초기화`, { s });
  note(R.resetClass, '이 직업 장비를 기본으로 · 끼던 장비는 창고로');
  button(ctx, R.resetAll, '모든 기록 초기화', { s, kind: 'danger' });
  note(R.resetAll, '창고·장비·골드·상인·전적 전부 (되돌릴 수 없음)', '#ff9a8a');
  button(ctx, R.withdraw, '회원 탈퇴', { s, kind: 'danger', disabled: !info.signedIn });
  note(R.withdraw, info.signedIn ? '계정과 서버 기록을 지운다 (되돌릴 수 없음)' : '로그인했을 때만', info.signedIn ? '#ff9a8a' : T.textFaint);
}

export function hitOptions(w: number, h: number, info: Pick<OptionsInfo, 'touch' | 'signedIn'>, x: number, y: number): OptionsHit {
  const O = optionsLayout(w, h);
  for (const [k, r] of Object.entries(O.rows) as [Exclude<OptionsHit, null>, Rect][]) {
    if (!inRect(r, x, y)) continue;
    if (k === 'vibrate' && !info.touch) return null;
    if ((k === 'withdraw' || k === 'copyId') && !info.signedIn) return null;
    return k;
  }
  return null;
}

// ---- 직업 탭 ----------------------------------------------------------------

export interface ClassLevelView {
  level: number;
  /** 이번 레벨에서 쌓인 경험치 · 다음 레벨까지 (최고 레벨이면 0) */
  into: number;
  need: number;
}

export interface ClassTabInfo {
  /** 실제 시각 (얼굴 애니메이션) */
  now: number;
  selected: ClassId;
  savedGear: Partial<Record<ClassId, number>>;
  stash: readonly Item[];
  pocket: readonly Item[];
  runs: number;
  escapes: number;
  levels: Partial<Record<ClassId, ClassLevelView>>;
  /** 고른 직업에 낀 퍽 */
  perks: readonly string[];
  /** 고른 직업이 들고 가는 직업 스킬 (최대 2) */
  skills: readonly SkillId[];
  /** 지금 영웅 (장비·퍽·은신처가 반영된 스탯, 스킬 예상 피해) */
  hero: Hero;
  /** 오른쪽 아래 보기: 퍽 · 스킬 */
  view: 'perk' | 'skill';
  /** 눌러서 설명을 보는 스탯 */
  statSel: StatKey | null;
}

interface ClassLayout {
  s: number;
  list: Rect[];
  detail: Rect;
  head: Rect;
  chips: Rect[];
  tabs: Rect[];
  slots: Rect[];
  rows: Rect[];
  grid: Rect[];
}

function classLayout(w: number, h: number): ClassLayout {
  const L = lobbyLayout(w, h);
  const s = UI.compact ? 1 : L.s;
  const pad = UI.compact ? 8 : 16 * s;
  const top = L.top + (UI.compact ? 6 : 14 * s);
  const availH = h - top - pad;
  const listW = UI.compact ? Math.max(130, Math.min(190, w * 0.23)) : Math.min(250 * s, w * 0.22);
  const gap = UI.compact ? 4 : 8 * s;
  const n = CLASS_IDS.length;
  const ch = (availH - gap * (n - 1)) / n;
  const list = CLASS_IDS.map((_, i) => ({ x: pad, y: top + i * (ch + gap), w: listW, h: ch }));
  const dx = pad + listW + pad;
  const detail = { x: dx, y: top, w: w - dx - pad, h: availH };
  const inner = UI.compact ? 8 : 14 * s;
  const headH = UI.compact ? 84 : 118 * s;
  const head = { x: detail.x + inner, y: detail.y + (UI.compact ? 5 : 8 * s), w: detail.w - inner * 2, h: headH };
  // 스탯 칩 7개 (눌러서 설명)
  const chipH = UI.compact ? 24 : 28 * s;
  const cg = UI.compact ? 4 : 6 * s;
  const cw = (head.w - cg * 6) / 7;
  const chipY = head.y + head.h - chipH;
  const chips = [0, 1, 2, 3, 4, 5, 6].map((i) => ({ x: head.x + i * (cw + cg), y: chipY, w: cw, h: chipH }));
  // [퍽 | 스킬] 탭 + 칸
  const rowY = head.y + head.h + (UI.compact ? 6 : 12 * s);
  const tabH = UI.compact ? 28 : 32 * s;
  const tw = UI.compact ? 64 : 84 * s;
  const tabs = [0, 1].map((i) => ({ x: head.x + i * (tw + 4), y: rowY, w: tw, h: tabH }));
  const slotsX = head.x + tw * 2 + 12;
  const sw = (head.x + head.w - slotsX - gap * 3) / 4;
  const slots = [0, 1, 2, 3].map((i) => ({ x: slotsX + i * (sw + gap), y: rowY, w: sw, h: tabH }));
  const gy = rowY + tabH + (UI.compact ? 6 : 12 * s);
  const bottom = detail.y + detail.h - (UI.compact ? 4 : 8 * s);
  // 퍽: 2열 5줄 · 스킬: 1열 5줄
  const ph = Math.max(UI.compact ? 26 : 34, Math.min(UI.compact ? 44 : 58 * s, (bottom - gy - gap * 4) / 5));
  const pw = (head.w - gap) / 2;
  const grid: Rect[] = [];
  for (let i = 0; i < 10; i++) grid.push({ x: head.x + (i % 2) * (pw + gap), y: gy + Math.floor(i / 2) * (ph + gap), w: pw, h: ph });
  const rows = [0, 1, 2, 3, 4].map((i) => ({ x: head.x, y: gy + i * (ph + gap), w: head.w, h: ph }));
  return { s, list, detail, head, chips, tabs, slots, rows, grid };
}

function valueOf(items: readonly Item[]): number {
  return items.reduce((a, it) => a + itemValue(it), 0);
}

export function drawClassTab(ctx: CanvasRenderingContext2D, w: number, h: number, info: ClassTabInfo): void {
  const C = classLayout(w, h);
  const s = C.s;
  // 왼쪽: 직업 목록 (레벨·경험치)
  CLASS_IDS.forEach((id, i) => {
    const r = C.list[i];
    const cls = CLASSES[id];
    const on = id === info.selected;
    if (!PLAYABLE_CLASSES.includes(id)) {
      panel(ctx, r, { tone: 'inset' });
      txt(ctx, cls.name, r.x + 12 * s, r.y + r.h / 2 - 9 * s, 15 * s, 'rgba(160,145,120,0.45)', { bold: true, title: true, baseline: 'middle' });
      txt(ctx, fit(ctx, '준비 중 (원거리 규칙 정리 후)', r.w - 24 * s, 10.5 * s), r.x + 12 * s, r.y + r.h / 2 + 10 * s, 10.5 * s, '#b08050', { baseline: 'middle' });
      return;
    }
    const hov = hot(r);
    panel(ctx, r, { tone: on ? 'raised' : 'base', accent: on ? cls.color : hov ? 'rgba(201,160,82,0.75)' : undefined, glow: on, corners: false });
    ripplesIn(ctx, r, 2);
    const lv = info.levels[id] ?? { level: 1, into: 0, need: 100 };
    const fs = Math.min(r.h * 0.62, UI.compact ? 40 : 56 * s);
    const fr = { x: r.x + 8 * s, y: r.y + (r.h - fs) / 2, w: fs, h: fs };
    drawFaceFrame(ctx, fr, 1, 1, info.now + i * 900);
    drawHeroFace(ctx, fr, { hp: 1, maxHp: 1, hurtAge: 9999, healAge: 9999, now: info.now + i * 900, classId: id });
    const tx = fr.x + fs + 8 * s;
    const tw = r.x + r.w - tx - 8 * s;
    txt(ctx, cls.name, tx, r.y + r.h / 2 - 12 * s, 15 * s, on ? cls.color : T.text, { bold: true, title: true, baseline: 'middle' });
    txt(ctx, `Lv ${lv.level}`, r.x + r.w - 8 * s, r.y + r.h / 2 - 12 * s, 12 * s, T.goldHi, { align: 'right', bold: true, baseline: 'middle' });
    meter(ctx, tx, r.y + r.h / 2 + 5 * s, tw, 5 * s, lv.need > 0 ? lv.into / lv.need : 1, T.gold);
    if (on) txt(ctx, '선택됨', tx, r.y + r.h / 2 + 15 * s, 9.5 * s, T.goldHi, { bold: true });
  });

  // 오른쪽: 고른 직업 정보
  const id = info.selected;
  const cls = CLASSES[id];
  const lv = info.levels[id] ?? { level: 1, into: 0, need: 100 };
  panel(ctx, C.detail, { tone: 'base', accent: cls.color });
  const H = C.head;
  const ts = (UI.compact ? 18 : 24) * s;
  txt(ctx, cls.name, H.x, H.y, ts, cls.color, { bold: true, title: true, shadow: true });
  ctx.font = font(ts, true, true);
  const nameW = ctx.measureText(cls.name).width;
  txt(ctx, `Lv ${lv.level}`, H.x + nameW + 10 * s, H.y + ts * 0.25, 14 * s, T.goldHi, { bold: true });
  const bw = Math.min(220 * s, H.w * 0.38);
  meter(ctx, H.x + H.w - bw, H.y + ts * 0.3, bw, 8 * s, lv.need > 0 ? lv.into / lv.need : 1, T.gold, `xp.${id}`);
  txt(ctx, lv.need > 0 ? `경험치 ${lv.into} / ${lv.need}` : '최고 레벨', H.x + H.w, H.y + ts * 0.3 + 11 * s, 10 * s, T.textDim, { align: 'right' });
  const saved = info.savedGear[id] ?? 0;
  const ty = H.y + ts + (UI.compact ? 4 : 10 * s);
  txt(ctx, fit(ctx, `${cls.trait} · ${saved > 0 ? `저장된 장비 ${saved}개` : '기본 장비'}`, H.w, 11.5 * s), H.x, ty, 11.5 * s, T.text);
  if (!UI.compact) txt(ctx, '스탯을 누르면 무엇이 오르는지 보여 준다 (장비·퍽·은신처가 반영된 지금 값)', H.x, ty + 18 * s, 10.5 * s, T.textFaint);
  // 스탯 칩
  const st = info.hero.stats;
  STAT_KEYS.forEach((k, i) => {
    const r = C.chips[i];
    // 기준 15보다 낮으면 붉게, 높으면 초록
    chip(ctx, r, `${STAT_NAMES[k].slice(0, UI.compact ? 2 : 3)} ${st[k]}`, info.statSel === k, { s, textColor: st[k] < STAT_BASE ? '#ff8a7a' : st[k] > STAT_BASE ? '#9fe08a' : undefined });
  });

  // [퍽 | 스킬]
  tabs(ctx, C.tabs, ['퍽', '스킬'], info.view === 'perk' ? 0 : 1, 'class.view', { s });
  if (info.view === 'perk') drawPerkView(ctx, C, info, lv.level, cls.color);
  else drawSkillView(ctx, C, info, lv.level, cls.color);

  // 스탯 설명 (칩 아래에 띄운다)
  if (info.statSel !== null) {
    const k = info.statSel;
    const lines = statEffects(k, st[k]);
    const bx = H.x;
    const by = C.chips[0].y + C.chips[0].h + 4;
    const bwd = Math.min(H.w, UI.compact ? 460 : 520 * s);
    const lh = (UI.compact ? 15 : 17) * s;
    const bh = 26 * s + lines.length * lh;
    panel(ctx, { x: bx, y: by, w: bwd, h: bh }, { tone: 'raised', accent: T.goldHi, glow: true });
    txt(ctx, `${STAT_NAMES[k]} ${st[k]} (기본 ${cls.stats[k]})`, bx + 10 * s, by + 6 * s, 12.5 * s, T.goldHi, { bold: true });
    lines.forEach((ln, i) => txt(ctx, fit(ctx, `· ${ln}`, bwd - 20 * s, 11.5 * s), bx + 10 * s, by + 24 * s + i * lh, 11.5 * s, T.text));
  }
  const summary = `창고 ${info.stash.length}개 · 가치 ${valueOf(info.stash)} · 안전 주머니 ${info.pocket.length}개 · 탈출 ${info.escapes}/${info.runs}판`;
  if (!UI.compact) txt(ctx, summary, C.detail.x + C.detail.w - 12 * s, C.detail.y + C.detail.h + 2 * s, 10.5 * s, T.textFaint, { align: 'right' });
}

function drawPerkView(ctx: CanvasRenderingContext2D, C: ClassLayout, info: ClassTabInfo, level: number, color: string): void {
  const s = C.s;
  const slots = perkSlots(level);
  C.slots.forEach((r, i) => {
    const open = i < slots;
    const pid = info.perks[i];
    const def = pid !== undefined ? perkDef(pid) : undefined;
    if (!open) {
      panel(ctx, r, { tone: 'inset' });
      txt(ctx, `🔒 Lv ${PERK_SLOT_LEVELS[i]}`, r.x + r.w / 2, r.y + r.h / 2 + 1, 10.5 * s, T.textFaint, { align: 'center', baseline: 'middle' });
      return;
    }
    rowPlate(ctx, r, { selected: def !== undefined, accent: def !== undefined ? color : undefined });
    txt(ctx, fit(ctx, def?.name ?? '빈 퍽 칸', r.w - 10 * s, 11.5 * s, def !== undefined), r.x + r.w / 2, r.y + r.h / 2 + 1, 11.5 * s, def !== undefined ? T.goldHi : T.textFaint, { align: 'center', bold: def !== undefined, baseline: 'middle' });
  });
  CLASS_PERKS[info.selected].forEach((p, i) => {
    const r = C.grid[i];
    if (r === undefined) return;
    const unlocked = p.level <= level;
    const on = info.perks.includes(p.id);
    rowPlate(ctx, r, { selected: on, accent: on ? color : undefined, dim: !unlocked });
    const fs1 = (UI.compact ? 12 : 13) * s;
    const fs2 = (UI.compact ? 10 : 11) * s;
    const two = r.h >= fs1 + fs2 + 10;
    ctx.save();
    if (!unlocked) ctx.globalAlpha = 0.5;
    txt(ctx, fit(ctx, p.name, r.w - 60 * s, fs1, true), r.x + 10 * s, two ? r.y + 5 * s : r.y + r.h / 2 - fs1 / 2, fs1, on ? T.goldHi : T.text, { bold: true });
    if (two) txt(ctx, fit(ctx, p.desc, r.w - 20 * s, fs2), r.x + 10 * s, r.y + r.h - fs2 - 6 * s, fs2, T.textDim);
    ctx.restore();
    const tag = unlocked ? (on ? '장착' : '') : `Lv ${p.level}`;
    if (tag !== '') txt(ctx, tag, r.x + r.w - 8 * s, r.y + 5 * s, 10 * s, unlocked ? T.ok : '#d0a060', { align: 'right', bold: true });
  });
}

function drawSkillView(ctx: CanvasRenderingContext2D, C: ClassLayout, info: ClassTabInfo, level: number, color: string): void {
  const s = C.s;
  // 칸 2개 (오른쪽 두 칸은 비워 둔다)
  C.slots.slice(0, 2).forEach((r, i) => {
    const sid = info.skills[i];
    const open = level >= (CLASS_SKILL_LEVELS[i] ?? 1);
    if (!open && sid === undefined) {
      panel(ctx, r, { tone: 'inset' });
      txt(ctx, `🔒 Lv ${CLASS_SKILL_LEVELS[1]}`, r.x + r.w / 2, r.y + r.h / 2 + 1, 10.5 * s, T.textFaint, { align: 'center', baseline: 'middle' });
      return;
    }
    rowPlate(ctx, r, { selected: sid !== undefined, accent: sid !== undefined ? color : undefined });
    txt(ctx, fit(ctx, sid !== undefined ? `${i + 1}. ${SKILLS[sid].name}` : '빈 스킬 칸', r.w - 10 * s, 11.5 * s, true), r.x + r.w / 2, r.y + r.h / 2 + 1, 11.5 * s, sid !== undefined ? T.goldHi : T.textFaint, { align: 'center', bold: true, baseline: 'middle' });
  });
  const note = { x: C.slots[2].x, y: C.slots[2].y, w: C.slots[3].x + C.slots[3].w - C.slots[2].x, h: C.slots[2].h };
  txt(ctx, fit(ctx, '전투 버튼: 직업 1 · 직업 2', note.w, 10.5 * s), note.x + note.w / 2, note.y + note.h / 2 + 1, 10.5 * s, T.textDim, { align: 'center', baseline: 'middle' });
  const pool = CLASS_SKILLS[info.selected];
  pool.forEach((sid, i) => {
    const r = C.rows[i];
    if (r === undefined) return;
    const sk = SKILLS[sid];
    const need = CLASS_SKILL_LEVELS[i] ?? 1;
    const unlocked = level >= need;
    const slot = info.skills.indexOf(sid);
    const on = slot >= 0;
    rowPlate(ctx, r, { selected: on, accent: on ? color : undefined, dim: !unlocked });
    const fs1 = (UI.compact ? 12 : 13) * s;
    const fs2 = (UI.compact ? 10 : 11) * s;
    const two = r.h >= fs1 + fs2 + 10;
    const dmg = sk.noHit === true ? '' : `예상 ${skillDamage(info.hero, sid)}${(sk.hits ?? 1) > 1 ? `×${sk.hits}` : ''} · `;
    // 이름 · [물리 240%](붉은색) · 예상 피해 · 쿨 · 거리
    const segs: Seg[] = [{ t: `${sk.name}  `, c: on ? T.goldHi : T.text, bold: true }];
    skillCoefParts(sid).forEach((p, k) => segs.push({ t: `${k > 0 ? ' · ' : ''}${p.text}`, c: p.color, bold: true }));
    segs.push({ t: `  ${dmg}쿨 ${(sk.cd / 10).toFixed(0)}초 · 거리 ${sk.minRange}~${sk.maxRange}`, c: T.textDim });
    ctx.save();
    if (!unlocked) ctx.globalAlpha = 0.5;
    richText(ctx, segs, r.x + 10 * s, two ? r.y + 5 * s : r.y + r.h / 2 - fs1 / 2, fs1, { maxW: r.w - 70 * s });
    if (two) txt(ctx, fit(ctx, sk.desc ?? '', r.w - 20 * s, fs2), r.x + 10 * s, r.y + r.h - fs2 - 6 * s, fs2, T.textDim);
    ctx.restore();
    const tag = !unlocked ? `Lv ${need}` : on ? `직업 ${slot + 1}` : '';
    if (tag !== '') txt(ctx, tag, r.x + r.w - 8 * s, r.y + 5 * s, 10 * s, unlocked ? T.ok : '#d0a060', { align: 'right', bold: true });
  });
}

export type ClassHit =
  | { kind: 'class'; id: ClassId }
  | { kind: 'perk'; id: string }
  | { kind: 'slot'; index: number }
  | { kind: 'skill'; id: SkillId }
  | { kind: 'skillSlot'; index: number }
  | { kind: 'view'; view: 'perk' | 'skill' }
  | { kind: 'stat'; key: StatKey }
  | { kind: 'none' }
  | null;

export function hitClassTab(w: number, h: number, selected: ClassId, view: 'perk' | 'skill', x: number, y: number): ClassHit {
  const C = classLayout(w, h);
  for (let i = 0; i < CLASS_IDS.length; i++) if (inRect(C.list[i], x, y) && PLAYABLE_CLASSES.includes(CLASS_IDS[i])) return { kind: 'class', id: CLASS_IDS[i] };
  for (let i = 0; i < C.chips.length; i++) if (inRect(C.chips[i], x, y)) return { kind: 'stat', key: STAT_KEYS[i] };
  for (let i = 0; i < C.tabs.length; i++) if (inRect(C.tabs[i], x, y)) return { kind: 'view', view: i === 0 ? 'perk' : 'skill' };
  if (view === 'perk') {
    for (let i = 0; i < C.slots.length; i++) if (inRect(C.slots[i], x, y)) return { kind: 'slot', index: i };
    const list = CLASS_PERKS[selected];
    for (let i = 0; i < list.length && i < C.grid.length; i++) if (inRect(C.grid[i], x, y)) return { kind: 'perk', id: list[i].id };
  } else {
    for (let i = 0; i < 2; i++) if (inRect(C.slots[i], x, y)) return { kind: 'skillSlot', index: i };
    const pool = CLASS_SKILLS[selected];
    for (let i = 0; i < pool.length && i < C.rows.length; i++) if (inRect(C.rows[i], x, y)) return { kind: 'skill', id: pool[i] };
  }
  return { kind: 'none' };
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
/** 상인 탭 아래 광고 버튼 칸을 둘로 나눈다: 새로 들여오기 · 일일 보상 */
function splitExtra(r: Rect): [Rect, Rect] {
  const gap = 6;
  const w = (r.w - gap) / 2;
  return [{ x: r.x, y: r.y, w, h: r.h }, { x: r.x + w + gap, y: r.y, w, h: r.h }];
}

export interface MerchInfo {
  gold: number;
  merchants: MerchantsState;
  /** 오늘 남은 '광고 보고 새로 들여오기' 횟수 */
  restockAds: number;
  /** 오늘 남은 일일 보상(광고) 횟수 */
  dailyLeft: number;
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
    drawLineBlock(ctx, lines, { x: dx, y: M.detail.y + 32 * s, w: maxW, h: M.action.y - 4 * s - (M.detail.y + 32 * s) }, 11 * s, { first: T.textDim, rest: T.textSub, star: T.goldHi });
  }
  if (ui.mode === 'buy') {
    const can = row !== null && row.price <= info.gold;
    button(ctx, M.action, row === null ? '구매' : `구매 · ${row.price}골드`, { s, kind: can ? 'primary' : 'normal', disabled: row === null });
    const [ra, da] = splitExtra(M.extra);
    button(ctx, ra, `▶ 새로 들여오기 ${info.restockAds}/3`, { s, kind: 'ok', size: 11, disabled: info.restockAds <= 0 });
    button(ctx, da, `▶ 일일 보상 ${info.dailyLeft}/3`, { s, kind: 'ok', size: 11, disabled: info.dailyLeft <= 0 });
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
  | { kind: 'adRestock' }
  | { kind: 'daily' }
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
  if (ui.mode === 'buy') {
    const [ra, da] = splitExtra(M.extra);
    if (inRect(ra, x, y)) return { kind: 'adRestock' };
    if (inRect(da, x, y)) return { kind: 'daily' };
  }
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
