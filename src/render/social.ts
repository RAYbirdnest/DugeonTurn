// 로비 소셜 탭: [친구 | 채팅 | 결투장 | 파티]. Google 로그인이 필요하다.
// 친구: 코드로 요청 · 수락 · 접속 표시 · 귓속말·거래·결투·파티 초대 바로 가기
// 채팅: 전체 · 파티 · 귓속말. 이름을 누르면 귓속말·친구 추가·차단·신고. 글은 아래 입력칸(HTML)에 쓴다
// 결투장: 상대 장비로 만든 고스트와 싸운다 (아이템 손실 없음, 점수만)
// 파티: 최대 PARTY_MAX명 · 초대 · 준비. 방장이 입장하면 준비한 파티원이 함께 들어간다
import type { CardStats, DuelCard } from '../duel';
import type { Account } from '../online/online';
import { ONLINE_MS, PARTY_MAX, type ChatChannel, type ChatMsg, type Friend, type Party, type SocialState } from '../online/socialTypes';
import type { DuelRecord } from '../profile';
import { CLASSES, type ClassId } from '../sim/data';
import { fontPx, inRect, MIN_TOUCH, UI, type Rect } from './layout';
import { lobbyLayout } from './lobby';
import { drawFaceFrame, drawHeroFace } from './portrait';
import { badge, button, chip, divider, dot, fit, font, hot, panel, rowPlate, T, tabs, txt, wrap } from './theme';
import { drawBusy, drawSignInCard, type OnlineStatus } from './trade';

export type SocialView = 'friends' | 'chat' | 'duel' | 'party';
export const SOCIAL_VIEWS: readonly SocialView[] = ['friends', 'chat', 'duel', 'party'];
const VIEW_LABEL: Record<SocialView, string> = { friends: '친구', chat: '채팅', duel: '결투장', party: '파티' };

export type DuelFilter = 'near' | 'friends' | 'all';
const DUEL_FILTERS: readonly DuelFilter[] = ['near', 'friends', 'all'];
const DUEL_FILTER_LABEL: Record<DuelFilter, string> = { near: '비슷한 점수', friends: '친구', all: '전체' };

export interface SocialUi {
  view: SocialView;
  /** 친구 탭: 고른 친구 문서 id · 결투장: 고른 상대 uid */
  sel: string | null;
  page: number;
  chatCh: ChatChannel;
  dmTo: { uid: string; name: string } | null;
  /** 채팅을 위로 올려 본 줄 수 (0이면 맨 아래) */
  scroll: number;
  /** 채팅에서 누른 글 (이름 메뉴) */
  msgSel: string | null;
  duelists: DuelCard[];
  duelFilter: DuelFilter;
  duelLoadedAt: number;
  /** 파티: 친구 초대 고르는 중 */
  invitePick: boolean;
  busy: boolean;
  /** 그린 채팅 글의 자리 (누른 글 찾기) */
  msgRects: { id: string; r: Rect }[];
}

export function createSocialUi(): SocialUi {
  return { view: 'friends', sel: null, page: 0, chatCh: 'all', dmTo: null, scroll: 0, msgSel: null, duelists: [], duelFilter: 'near', duelLoadedAt: 0, invitePick: false, busy: false, msgRects: [] };
}

export interface SocialInfo {
  status: OnlineStatus;
  account: Account | null;
  social: SocialState;
  blocked: ReadonlySet<string>;
  /** 귓속말을 마지막으로 읽은 시각 */
  dmSeen: number;
  duel: DuelRecord;
  myClass: ClassId;
  myStats: CardStats;
  /** 결투 카드를 올린 적이 있는지 (이번 접속에서) */
  published: boolean;
  now: number;
}

// ---- 알림 숫자 ----------------------------------------------------------------

export function unreadDms(info: Pick<SocialInfo, 'social' | 'dmSeen' | 'blocked'>): number {
  return info.social.dms.filter((m) => !m.out && m.at > info.dmSeen && !info.blocked.has(m.uid)).length;
}

export function socialBadges(info: Pick<SocialInfo, 'social' | 'dmSeen' | 'blocked'>): Record<SocialView, number> {
  return {
    friends: info.social.friends.filter((f) => f.status === 'pending' && f.incoming).length,
    chat: unreadDms(info),
    duel: 0,
    party: info.social.invites.length,
  };
}

// ---- 배치 ------------------------------------------------------------------

interface SL {
  s: number;
  pad: number;
  bh: number;
  nav: Rect[];
  /** 왼쪽 아래 내 정보 (작은 화면은 없음) */
  me: Rect | null;
  /** 내용 영역 */
  body: Rect;
}

function layout(w: number, h: number): SL {
  const L = lobbyLayout(w, h);
  const compact = UI.compact;
  const s = compact ? 1 : L.s;
  const pad = compact ? 8 : 14 * s;
  const top = L.top + (compact ? 6 : 14 * s);
  const bh = compact ? MIN_TOUCH : 36 * s;
  if (compact) {
    const codeReserve = Math.max(152, Math.min(200, Math.round(w * 0.28)));
    const nw = Math.min(96, (w - pad * 2 - codeReserve) / 4);
    const nav = SOCIAL_VIEWS.map((_, i) => ({ x: pad + i * (nw + 4), y: top, w: nw, h: MIN_TOUCH }));
    const by = top + MIN_TOUCH + 6;
    return { s, pad, bh, nav, me: null, body: { x: pad, y: by, w: w - pad * 2, h: h - pad - by } };
  }
  const stageW = Math.min(w, Math.round(1360 * s));
  const ox = Math.round((w - stageW) / 2);
  const navW = 196 * s;
  const nh = 46 * s;
  const nav = SOCIAL_VIEWS.map((_, i) => ({ x: ox + pad, y: top + i * (nh + 6 * s), w: navW, h: nh }));
  const meY = top + 4 * (nh + 6 * s) + 8 * s;
  const me = { x: ox + pad, y: meY, w: navW, h: Math.max(120 * s, Math.min(196 * s, h - pad - meY)) };
  const bx = ox + pad + navW + pad;
  return { s, pad, bh, nav, me, body: { x: bx, y: top, w: ox + stageW - pad - bx, h: h - pad - top } };
}

// ---- 공통 ------------------------------------------------------------------

function timeOf(ms: number): string {
  if (ms <= 0) return '';
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function agoOf(ms: number, now: number): string {
  if (ms <= 0) return '오프라인';
  const min = Math.floor((now - ms) / 60000);
  if (min < 60) return `${Math.max(1, min)}분 전`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}시간 전`;
  return `${Math.floor(hr / 24)}일 전`;
}

export function drawSocialTab(ctx: CanvasRenderingContext2D, w: number, h: number, ui: SocialUi, info: SocialInfo): void {
  const S = layout(w, h);
  const s = S.s;
  const b = socialBadges(info);
  tabs(
    ctx,
    S.nav,
    SOCIAL_VIEWS.map((v) => VIEW_LABEL[v]),
    SOCIAL_VIEWS.indexOf(ui.view),
    'social.nav',
    { s, size: UI.compact ? 14 : 15, badges: SOCIAL_VIEWS.map((v) => b[v]) },
  );
  const acc = info.account;
  if (S.me !== null) drawMe(ctx, S.me, info, s);
  else if (acc !== null) {
    const last = S.nav[S.nav.length - 1];
    txt(ctx, fit(ctx, `${acc.name} · 내 코드 ${acc.code}`, w - S.pad - (last.x + last.w) - 12, 13, true), w - S.pad, last.y + last.h / 2 + 1, 13, T.goldHi, { align: 'right', bold: true, baseline: 'middle' });
  }
  if (info.status !== 'signedIn' || acc === null) {
    drawSignInCard(ctx, w, S.body.y + 10, Math.min(220, S.body.h - 20), info.status === 'offline', s);
    return;
  }
  ui.msgRects = [];
  if (ui.view === 'friends') drawFriends(ctx, S, ui, info);
  else if (ui.view === 'chat') drawChat(ctx, S, ui, info);
  else if (ui.view === 'duel') drawDuel(ctx, S, ui, info);
  else drawParty(ctx, S, ui, info);
  if (ui.busy) drawBusy(ctx, S.body, info.now);
}

function drawMe(ctx: CanvasRenderingContext2D, r: Rect, info: SocialInfo, s: number): void {
  const acc = info.account;
  const cy = panel(ctx, r, { title: '내 정보', s });
  const padX = 10 * s;
  const maxW = Math.max(40, r.w - padX * 2);
  const maxBot = r.y + r.h - 6 * s;
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x + 2, cy, Math.max(0, r.w - 4), Math.max(0, r.y + r.h - cy - 2));
  ctx.clip();
  if (acc === null) {
    txt(ctx, fit(ctx, '로그인하지 않음', maxW, 12 * s, false, false, 14), r.x + padX, cy + 6 * s, 12 * s, T.textDim, { maxPx: 14 });
    ctx.restore();
    return;
  }
  let y = cy + 6 * s;
  const nameMax = Math.max(12, Math.floor(16 * s));
  dot(ctx, r.x + padX + 5 * s, y + 7 * s, 3.8 * s, '#6fd05a');
  txt(ctx, fit(ctx, acc.name, Math.max(30, maxW - 16 * s), 13.5 * s, true, false, nameMax), r.x + padX + 14 * s, y, 13.5 * s, T.text, { bold: true, maxPx: nameMax });
  y += fontPx(13.5 * s, nameMax) + 7 * s;

  const subMax = Math.max(10, Math.floor(12 * s));
  if (y + 14 * s <= maxBot) {
    txt(ctx, fit(ctx, '내 코드', maxW, 10.5 * s, false, false, subMax), r.x + padX, y, 10.5 * s, T.textDim, { maxPx: subMax });
    y += fontPx(10.5 * s, subMax) + 3 * s;
  }
  const codeMax = Math.max(15, Math.floor(22 * s));
  if (y + 18 * s <= maxBot) {
    txt(ctx, fit(ctx, acc.code, maxW, 18.5 * s, true, true, codeMax), r.x + padX, y, 18.5 * s, T.goldHi, { bold: true, title: true, shadow: true, maxPx: codeMax });
    y += fontPx(18.5 * s, codeMax) + 5 * s;
  }
  const hintMax = Math.max(9, Math.floor(11 * s));
  if (y + fontPx(9.5 * s, hintMax) <= maxBot) {
    txt(ctx, fit(ctx, '친구·거래에 이 코드를 공유하세요', maxW, 9.5 * s, false, false, hintMax), r.x + padX, y, 9.5 * s, T.textFaint, { maxPx: hintMax });
    y += fontPx(9.5 * s, hintMax) + 6 * s;
  }
  const online = info.social.friends.filter((f) => f.status === 'accepted' && f.online).length;
  const statLine = `접속 친구 ${online}명 · 결투 ${info.duel.rating}점`;
  if (y + fontPx(10.5 * s, subMax) <= maxBot) {
    txt(ctx, fit(ctx, statLine, maxW, 10.5 * s, true, false, subMax), r.x + padX, y, 10.5 * s, T.textSub, { bold: true, maxPx: subMax });
    y += fontPx(10.5 * s, subMax) + 4 * s;
  }
  if (info.social.onlineCount !== null && y + fontPx(10.5 * s, subMax) <= maxBot) {
    txt(ctx, fit(ctx, `전체 접속 ${info.social.onlineCount.toLocaleString('ko-KR')}명`, maxW, 10.5 * s, true, false, subMax), r.x + padX, y, 10.5 * s, '#bfe8b4', { bold: true, maxPx: subMax });
  }
  ctx.restore();
}

// ---- 친구 ------------------------------------------------------------------

interface FL {
  head: Rect;
  add: Rect;
  list: Rect;
  rowH: number;
  rows: number;
  prev: Rect;
  next: Rect;
  actions: Rect[];
}

function friendLayout(S: SL): FL {
  const s = S.s;
  const b = S.body;
  const headH = UI.compact ? 30 : 40 * s;
  const head = { x: b.x, y: b.y, w: b.w, h: headH };
  const addW = UI.compact ? 150 : 180 * s;
  const add = { x: b.x + b.w - addW, y: b.y, w: addW, h: S.bh };
  const barH = S.bh + 12;
  const list = { x: b.x, y: b.y + S.bh + 8, w: b.w, h: b.h - S.bh - 8 - barH - 6 };
  const rowH = UI.compact ? 50 : 46 * s;
  const rows = Math.max(1, Math.floor((list.h - 10) / rowH));
  const nav = UI.compact ? 48 : 46 * s;
  const prev = { x: add.x - 10 - nav * 2 - 6, y: b.y, w: nav, h: S.bh };
  const next = { x: add.x - 10 - nav, y: b.y, w: nav, h: S.bh };
  const n = 5;
  const aw = Math.min(UI.compact ? 120 : 140 * s, (b.w - 12 - 6 * (n - 1)) / n);
  const ay = b.y + b.h - barH + 6;
  const actions = [0, 1, 2, 3, 4].map((i) => ({ x: b.x + 6 + i * (aw + 6), y: ay, w: aw, h: S.bh }));
  return { head, add, list, rowH, rows, prev, next, actions };
}

function friendRow(F: FL, i: number): Rect {
  return { x: F.list.x + 6, y: F.list.y + 6 + i * F.rowH, w: F.list.w - 12, h: F.rowH - 5 };
}

/** 받은 요청 → 친구(접속 순) → 보낸 요청 */
function friendOrder(list: readonly Friend[]): Friend[] {
  const rank = (f: Friend): number => (f.status === 'pending' ? (f.incoming ? 0 : 2) : 1);
  return [...list].sort((a, b) => rank(a) - rank(b));
}

function friendActions(f: Friend | null): { label: string; kind: 'primary' | 'normal' | 'danger' | 'ok'; act: FriendAct }[] {
  if (f === null) return [];
  if (f.status === 'pending') {
    if (f.incoming)
      return [
        { label: '수락', kind: 'ok', act: 'accept' },
        { label: '거절', kind: 'danger', act: 'decline' },
      ];
    return [{ label: '요청 취소', kind: 'danger', act: 'remove' }];
  }
  return [
    { label: '귓속말', kind: 'primary', act: 'whisper' },
    { label: '거래 신청', kind: 'normal', act: 'trade' },
    { label: '결투', kind: 'normal', act: 'duel' },
    { label: '파티 초대', kind: 'normal', act: 'invite' },
    { label: '친구 끊기', kind: 'danger', act: 'remove' },
  ];
}

export type FriendAct = 'accept' | 'decline' | 'remove' | 'whisper' | 'trade' | 'duel' | 'invite';

function drawFriends(ctx: CanvasRenderingContext2D, S: SL, ui: SocialUi, info: SocialInfo): void {
  const s = S.s;
  const F = friendLayout(S);
  const all = friendOrder(info.social.friends);
  const accepted = all.filter((f) => f.status === 'accepted');
  const online = accepted.filter((f) => f.online).length;
  txt(ctx, `친구 ${accepted.length}명`, F.head.x + 2, F.head.y + 6 * s, 17 * s, T.goldHi, { bold: true, title: true, shadow: true });
  txt(ctx, `접속 중 ${online}명`, F.head.x + 100 * s, F.head.y + 10 * s, 12 * s, T.ok);
  button(ctx, F.add, '+ 코드로 친구 추가', { s, kind: 'primary' });
  panel(ctx, F.list, { tone: 'inset' });
  const pages = Math.max(1, Math.ceil(all.length / F.rows));
  const page = Math.min(ui.page, pages - 1);
  if (pages > 1) {
    button(ctx, F.prev, '◀', { s, disabled: page === 0 });
    button(ctx, F.next, '▶', { s, disabled: page >= pages - 1 });
  }
  if (all.length === 0) {
    txt(ctx, '아직 친구가 없다', F.list.x + F.list.w / 2, F.list.y + 30 * s, 14 * s, T.textDim, { align: 'center', bold: true });
    txt(ctx, '상대의 6자리 코드로 친구 요청을 보내 보세요 · 상대가 수락하면 친구가 됩니다', F.list.x + F.list.w / 2, F.list.y + 56 * s, 12 * s, T.textFaint, { align: 'center' });
  }
  all.slice(page * F.rows, (page + 1) * F.rows).forEach((f, i) => {
    const r = friendRow(F, i);
    const sel = ui.sel === f.id;
    const accent = f.status === 'pending' ? T.gold : f.online ? '#6fd05a' : undefined;
    rowPlate(ctx, r, { selected: sel, accent, dim: f.status === 'accepted' && !f.online });
    const cy = r.y + r.h / 2;
    if (f.status === 'accepted') dot(ctx, r.x + 18, cy, 4.5, f.online ? '#6fd05a' : '#5a5246');
    else txt(ctx, f.incoming ? '!' : '…', r.x + 18, cy + 1, 15, T.goldHi, { align: 'center', bold: true, baseline: 'middle' });
    txt(ctx, fit(ctx, f.name, r.w * 0.4, 14 * s, true), r.x + 34, cy + 1, 14 * s, f.status === 'accepted' && !f.online ? T.textSub : T.text, { bold: true, baseline: 'middle' });
    const right =
      f.status === 'pending'
        ? f.incoming
          ? '친구 요청을 보냈다'
          : '요청 보냄 · 수락을 기다리는 중'
        : f.online
          ? '접속 중'
          : `마지막 접속 ${agoOf(f.seenAt, info.now)}`;
    txt(ctx, right, r.x + r.w - 12, cy + 1, 12 * s, f.status === 'pending' ? T.goldHi : f.online ? T.ok : T.textFaint, { align: 'right', baseline: 'middle' });
    if (f.code !== '' && !UI.compact) txt(ctx, f.code, r.x + r.w * 0.45, cy + 1, 11 * s, T.textFaint, { baseline: 'middle' });
  });
  // 아래 행동 줄
  const sel = all.find((f) => f.id === ui.sel) ?? null;
  const acts = friendActions(sel);
  if (acts.length === 0) {
    txt(ctx, '친구를 누르면 귓속말·거래·결투·파티 초대를 할 수 있다', F.actions[0].x + 4, F.actions[0].y + F.actions[0].h / 2, 12 * s, T.textDim, { baseline: 'middle' });
  }
  acts.forEach((a, i) => {
    const disabled = (a.act === 'invite' && (info.social.party === null ? false : info.social.party.leader !== info.account?.uid)) || (a.act === 'trade' && sel !== null && sel.code === '');
    button(ctx, F.actions[i], a.label, { s, kind: a.kind, disabled });
  });
}

export type SocialHit =
  | { kind: 'view'; view: SocialView }
  | { kind: 'addFriend' }
  | { kind: 'selFriend'; id: string }
  | { kind: 'page'; delta: number }
  | { kind: 'friendAct'; act: FriendAct; friend: Friend }
  | { kind: 'channel'; ch: ChatChannel }
  | { kind: 'scroll'; delta: number }
  | { kind: 'msg'; id: string }
  | { kind: 'msgAct'; act: 'whisper' | 'friend' | 'block' | 'report' | 'close'; msg: ChatMsg }
  | { kind: 'clearDm' }
  | { kind: 'send' }
  | { kind: 'publish' }
  | { kind: 'duelFilter'; f: DuelFilter }
  | { kind: 'duelRefresh' }
  | { kind: 'selDuelist'; uid: string }
  | { kind: 'challenge'; card: DuelCard }
  | { kind: 'createParty' }
  | { kind: 'partyInvite'; id: string; accept: boolean }
  | { kind: 'ready' }
  | { kind: 'invitePick' }
  | { kind: 'inviteFriend'; uid: string }
  | { kind: 'leave' }
  | { kind: 'kick'; uid: string }
  | { kind: 'partyGo' }
  | null;

function hitFriends(S: SL, ui: SocialUi, info: SocialInfo, x: number, y: number): SocialHit {
  const F = friendLayout(S);
  if (inRect(F.add, x, y)) return { kind: 'addFriend' };
  const all = friendOrder(info.social.friends);
  const pages = Math.max(1, Math.ceil(all.length / F.rows));
  const page = Math.max(0, Math.min(ui.page, pages - 1));
  if (pages > 1) {
    if (inRect(F.prev, x, y)) return page > 0 ? { kind: 'page', delta: page - 1 - ui.page } : null;
    if (inRect(F.next, x, y)) return page < pages - 1 ? { kind: 'page', delta: page + 1 - ui.page } : null;
  }
  const sel = all.find((f) => f.id === ui.sel) ?? null;
  const acts = friendActions(sel);
  for (let i = 0; i < acts.length; i++) if (sel !== null && inRect(F.actions[i], x, y)) return { kind: 'friendAct', act: acts[i].act, friend: sel };
  const start = page * F.rows;
  for (let i = 0; i < F.rows; i++) {
    const f = all[start + i];
    if (f !== undefined && inRect(friendRow(F, i), x, y)) return { kind: 'selFriend', id: f.id };
  }
  return null;
}

// ---- 채팅 ------------------------------------------------------------------

interface CL {
  chans: Rect[];
  box: Rect;
  up: Rect;
  down: Rect;
  input: Rect;
  send: Rect;
  target: Rect;
}

function chatLayout(S: SL): CL {
  const s = S.s;
  const b = S.body;
  const cw = UI.compact ? 96 : 110 * s;
  const chans = [0, 1, 2].map((i) => ({ x: b.x + i * (cw + 6), y: b.y, w: cw, h: S.bh }));
  const ih = UI.compact ? MIN_TOUCH : 40 * s;
  const sendW = UI.compact ? 90 : 110 * s;
  const iy = b.y + b.h - ih;
  const send = { x: b.x + b.w - sendW, y: iy, w: sendW, h: ih };
  const targetW = UI.compact ? 130 : 170 * s;
  const target = { x: b.x, y: iy, w: targetW, h: ih };
  const box = { x: b.x, y: b.y + S.bh + 8, w: b.w, h: iy - 8 - (b.y + S.bh + 8) };
  const nav = UI.compact ? MIN_TOUCH : 34 * s;
  const up = { x: box.x + box.w - nav - 6, y: box.y + 6, w: nav, h: nav };
  const down = { x: up.x, y: box.y + box.h - nav - 6, w: nav, h: nav };
  return { chans, box, up, down, input: { x: b.x, y: iy, w: send.x - 8 - b.x, h: ih }, send, target };
}

/** 지금 채널에서 입력칸이 차지할 자리 (귓속말이면 상대 칩 오른쪽) */
export function chatInputRect(w: number, h: number, ui: SocialUi): Rect | null {
  if (ui.view !== 'chat') return null;
  const S = layout(w, h);
  const C = chatLayout(S);
  if (ui.chatCh === 'dm') return { x: C.target.x + C.target.w + 6, y: C.input.y, w: C.input.w - C.target.w - 6, h: C.input.h };
  return C.input;
}

function messagesOf(ui: SocialUi, info: SocialInfo): ChatMsg[] {
  const list = ui.chatCh === 'all' ? info.social.all : ui.chatCh === 'party' ? info.social.partyChat : info.social.dms;
  return list.filter((m) => !info.blocked.has(m.uid) || m.uid === info.account?.uid);
}

function drawChat(ctx: CanvasRenderingContext2D, S: SL, ui: SocialUi, info: SocialInfo): void {
  const s = S.s;
  const C = chatLayout(S);
  const unread = unreadDms(info);
  tabs(ctx, C.chans, ['전체', info.social.party === null ? '파티 (없음)' : '파티', '귓속말'], ['all', 'party', 'dm'].indexOf(ui.chatCh), 'social.chat', { s, badges: [0, 0, unread] });
  panel(ctx, C.box, { tone: 'inset' });
  const msgs = messagesOf(ui, info);
  const pad = 12 * s;
  const size = UI.compact ? 13 : 13 * s;
  const lh = size + 7;
  const maxW = C.box.w - pad * 2 - C.up.w - 8;
  // 아래에서부터 쌓는다. scroll만큼 위로 올려 본다
  type Line = { msg: ChatMsg; first: boolean; text: string };
  const lines: Line[] = [];
  const myUid = info.account?.uid ?? '';
  for (const m of msgs) {
    const head = ui.chatCh === 'dm' ? (m.out ? `→ ${m.peerName ?? '?'}` : `${m.name} →`) : m.name;
    const body = wrap(ctx, `${head}: ${m.text}`, maxW - 44 * s, size);
    body.forEach((t, k) => lines.push({ msg: m, first: k === 0, text: t }));
  }
  const capacity = Math.max(1, Math.floor((C.box.h - pad * 2) / lh));
  const maxScroll = Math.max(0, lines.length - capacity);
  if (ui.scroll > maxScroll) ui.scroll = maxScroll;
  const end = lines.length - ui.scroll;
  const shown = lines.slice(Math.max(0, end - capacity), end);
  const y0 = C.box.y + C.box.h - pad - shown.length * lh;
  const groups = new Map<string, Rect>();
  shown.forEach((ln, i) => {
    const y = y0 + i * lh;
    const m = ln.msg;
    const mine = m.uid === myUid;
    const sel = ui.msgSel === m.id;
    if (sel) {
      ctx.fillStyle = 'rgba(224,183,90,0.12)';
      ctx.fillRect(C.box.x + 4, y - 2, C.box.w - 8 - C.up.w - 8, lh);
    }
    if (ln.first) txt(ctx, timeOf(m.at), C.box.x + pad, y + 1, 10 * s, T.textFaint);
    const nameColor = ui.chatCh === 'dm' ? T.arcane : mine ? T.goldHi : T.text;
    const x = C.box.x + pad + 44 * s;
    if (ln.first) {
      const colon = ln.text.indexOf(': ');
      const head = colon >= 0 ? ln.text.slice(0, colon + 1) : ln.text;
      txt(ctx, head, x, y, size, nameColor, { bold: true });
      ctx.font = font(size, true);
      const hw = measure(ctx, head, size, true);
      txt(ctx, colon >= 0 ? ln.text.slice(colon + 1) : '', x + hw, y, size, ui.chatCh === 'dm' ? '#e6dcff' : T.textSub);
    } else txt(ctx, ln.text, x, y, size, ui.chatCh === 'dm' ? '#e6dcff' : T.textSub);
    const g = groups.get(m.id);
    const r = { x: C.box.x + 4, y: y - 2, w: C.box.w - 8 - C.up.w - 8, h: lh };
    groups.set(m.id, g === undefined ? r : { x: g.x, y: g.y, w: g.w, h: r.y + r.h - g.y });
  });
  for (const [id, r] of groups) ui.msgRects.push({ id, r });
  if (msgs.length === 0) {
    const empty = ui.chatCh === 'party' ? (info.social.party === null ? '파티에 들어가면 파티원끼리 이야기할 수 있다' : '파티 채팅이 비어 있다') : ui.chatCh === 'dm' ? '받은 귓속말이 없다 · 친구 목록이나 채팅에서 이름을 눌러 보내기' : '아직 아무도 말하지 않았다';
    txt(ctx, empty, C.box.x + C.box.w / 2, C.box.y + C.box.h / 2, 13 * s, T.textFaint, { align: 'center', baseline: 'middle' });
  }
  button(ctx, C.up, '▲', { s, kind: 'ghost', disabled: ui.scroll >= maxScroll });
  button(ctx, C.down, '▼', { s, kind: 'ghost', disabled: ui.scroll <= 0 });
  // 이름 메뉴
  const sm = msgs.find((m) => m.id === ui.msgSel) ?? null;
  if (sm !== null) drawMsgMenu(ctx, C, sm, info, s);
  // 입력 줄 (글자칸은 HTML이 위에 겹친다)
  if (ui.chatCh === 'dm') {
    if (ui.dmTo === null) chip(ctx, C.target, '받는 사람 없음', false, { s });
    else chip(ctx, C.target, `→ ${ui.dmTo.name} ×`, true, { s, color: T.arcane });
  }
  const ir = chatInputRectFrom(C, ui);
  panel(ctx, ir, { tone: 'inset', accent: 'rgba(168,131,76,0.6)' });
  const disabled = ui.chatCh === 'party' && info.social.party === null;
  button(ctx, C.send, '보내기', { s, kind: 'primary', disabled });
}

function chatInputRectFrom(C: CL, ui: SocialUi): Rect {
  if (ui.chatCh === 'dm') return { x: C.target.x + C.target.w + 6, y: C.input.y, w: C.input.w - C.target.w - 6, h: C.input.h };
  return C.input;
}

function measure(ctx: CanvasRenderingContext2D, str: string, size: number, bold: boolean): number {
  ctx.font = font(size, bold);
  return ctx.measureText(str).width;
}

function msgMenuRects(C: CL, s: number): Rect[] {
  const bw = UI.compact ? 84 : 92 * s;
  const bh = UI.compact ? MIN_TOUCH : 32 * s;
  const y = C.box.y + 8;
  const x0 = C.box.x + C.box.w - C.up.w - 14 - (bw + 6) * 5;
  return [0, 1, 2, 3, 4].map((i) => ({ x: x0 + i * (bw + 6), y, w: i === 4 ? bh : bw, h: bh }));
}

const MSG_ACTS = ['whisper', 'friend', 'block', 'report', 'close'] as const;

function drawMsgMenu(ctx: CanvasRenderingContext2D, C: CL, m: ChatMsg, info: SocialInfo, s: number): void {
  const rs = msgMenuRects(C, s);
  const mine = m.uid === info.account?.uid;
  const who = m.ch === 'dm' ? m.peerName ?? m.name : m.name;
  const bar = { x: rs[0].x - 150 * s, y: rs[0].y - 4, w: rs[4].x + rs[4].w - rs[0].x + 150 * s + 4, h: rs[0].h + 8 };
  panel(ctx, bar, { tone: 'raised', corners: false, accent: T.gold });
  txt(ctx, fit(ctx, who, 140 * s, 13 * s, true), bar.x + 10, bar.y + bar.h / 2 + 1, 13 * s, T.goldHi, { bold: true, baseline: 'middle' });
  const isFriend = info.social.friends.some((f) => f.uid === (m.ch === 'dm' ? m.peerUid : m.uid));
  const blocked = info.blocked.has(m.uid);
  const labels = ['귓속말', isFriend ? '친구임' : '친구 추가', blocked ? '차단 풀기' : '차단', '신고', '×'];
  labels.forEach((l, i) => {
    const off = mine && i < 4 && !(m.ch === 'dm' && i === 0);
    button(ctx, rs[i], l, { s, kind: i === 3 ? 'danger' : i === 4 ? 'ghost' : 'normal', disabled: off || (i === 1 && isFriend) });
  });
}

function hitChat(S: SL, ui: SocialUi, info: SocialInfo, x: number, y: number): SocialHit {
  const C = chatLayout(S);
  const chs: ChatChannel[] = ['all', 'party', 'dm'];
  for (let i = 0; i < 3; i++) if (inRect(C.chans[i], x, y)) return { kind: 'channel', ch: chs[i] };
  const msgs = messagesOf(ui, info);
  const sm = msgs.find((m) => m.id === ui.msgSel) ?? null;
  if (sm !== null) {
    const rs = msgMenuRects(C, S.s);
    for (let i = 0; i < rs.length; i++) if (inRect(rs[i], x, y)) return { kind: 'msgAct', act: MSG_ACTS[i], msg: sm };
  }
  if (inRect(C.up, x, y)) return { kind: 'scroll', delta: 3 };
  if (inRect(C.down, x, y)) return { kind: 'scroll', delta: -3 };
  if (inRect(C.send, x, y)) return { kind: 'send' };
  if (ui.chatCh === 'dm' && ui.dmTo !== null && inRect(C.target, x, y)) return { kind: 'clearDm' };
  for (const { id, r } of ui.msgRects) if (inRect(r, x, y)) return { kind: 'msg', id };
  return null;
}

// ---- 결투장 -----------------------------------------------------------------

interface DL {
  card: Rect;
  publish: Rect;
  list: Rect;
  filters: Rect[];
  refresh: Rect;
  rowH: number;
  rows: number;
  challenge: Rect;
}

function duelLayout(S: SL): DL {
  const s = S.s;
  const b = S.body;
  const cw = UI.compact ? Math.max(220, Math.min(280, b.w * 0.36)) : 300 * s;
  const card = { x: b.x, y: b.y, w: cw, h: b.h };
  const publish = { x: card.x + 10, y: card.y + card.h - 10 - S.bh, w: card.w - 20, h: S.bh };
  const lx = b.x + cw + S.pad;
  const lw = b.w - cw - S.pad;
  const fw = UI.compact ? 92 : 104 * s;
  const filters = [0, 1, 2].map((i) => ({ x: lx + i * (fw + 6), y: b.y, w: fw, h: S.bh }));
  const rw = UI.compact ? 84 : 100 * s;
  const refresh = { x: lx + lw - rw, y: b.y, w: rw, h: S.bh };
  const chH = S.bh + 12;
  const list = { x: lx, y: b.y + S.bh + 8, w: lw, h: b.h - S.bh - 8 - chH - 6 };
  const rowH = UI.compact ? 50 : 48 * s;
  const rows = Math.max(1, Math.floor((list.h - 10) / rowH));
  const challenge = { x: lx + lw - (UI.compact ? 200 : 240 * s), y: b.y + b.h - chH + 6, w: UI.compact ? 200 : 240 * s, h: S.bh };
  return { card, publish, list, filters, refresh, rowH, rows, challenge };
}

function duelRow(D: DL, i: number): Rect {
  return { x: D.list.x + 6, y: D.list.y + 6 + i * D.rowH, w: D.list.w - 12, h: D.rowH - 5 };
}

export function filteredDuelists(ui: SocialUi, info: Pick<SocialInfo, 'social' | 'duel'>): DuelCard[] {
  const friends = new Set(info.social.friends.filter((f) => f.status === 'accepted').map((f) => f.uid));
  const list = ui.duelists.filter((c) => (ui.duelFilter === 'friends' ? friends.has(c.uid) : true));
  if (ui.duelFilter === 'near') return [...list].sort((a, b) => Math.abs(a.rating - info.duel.rating) - Math.abs(b.rating - info.duel.rating));
  return [...list].sort((a, b) => b.rating - a.rating);
}

function drawDuel(ctx: CanvasRenderingContext2D, S: SL, ui: SocialUi, info: SocialInfo): void {
  const s = S.s;
  const D = duelLayout(S);
  // 내 카드
  const cls = CLASSES[info.myClass];
  const cy = panel(ctx, D.card, { title: '내 결투 카드', s, accent: cls.color });
  const fs = UI.compact ? 52 : 70 * s;
  const face = { x: D.card.x + 12, y: cy + 6, w: fs, h: fs };
  drawFaceFrame(ctx, face, 1, 1, info.now);
  drawHeroFace(ctx, face, { hp: 1, maxHp: 1, hurtAge: 9999, healAge: 9999, now: info.now, classId: info.myClass });
  const tx = face.x + fs + 12;
  txt(ctx, cls.name, tx, face.y + 2, 16 * s, cls.color, { bold: true, title: true });
  txt(ctx, `${info.duel.rating}`, tx, face.y + 24 * s, 24 * s, T.goldHi, { bold: true, title: true, shadow: true });
  txt(ctx, '점', tx + measure(ctx, `${info.duel.rating}`, 24 * s, true) + 4, face.y + 33 * s, 12 * s, T.textDim);
  let y = face.y + fs + 12;
  txt(ctx, `전적 ${info.duel.wins}승 ${info.duel.losses}패`, D.card.x + 14, y, 13 * s, T.text, { bold: true });
  y += 22 * s;
  divider(ctx, D.card.x + 12, y, D.card.w - 24);
  y += 10 * s;
  const st = info.myStats;
  for (const ln of [`체력 ${st.hp}`, `받는 피해 -${st.armorPct}%`, `장비 코스트 ${st.equipCost}`, `무기 ${st.weapon}`]) {
    if (y + 16 * s > D.publish.y - 30 * s) break;
    txt(ctx, ln, D.card.x + 14, y, 12 * s, T.textSub);
    y += 18 * s;
  }
  txt(ctx, fit(ctx, '지금 모험가의 장비로 카드를 올린다', D.card.w - 24, 11 * s), D.card.x + 14, D.publish.y - 22 * s, 11 * s, T.textFaint);
  button(ctx, D.publish, info.published ? '카드 다시 올리기' : '결투 카드 올리기', { s, kind: info.published ? 'normal' : 'primary' });
  // 상대 목록
  DUEL_FILTERS.forEach((f, i) => chip(ctx, D.filters[i], DUEL_FILTER_LABEL[f], ui.duelFilter === f, { s }));
  button(ctx, D.refresh, '새로고침', { s, kind: 'ghost' });
  panel(ctx, D.list, { tone: 'inset' });
  const list = filteredDuelists(ui, info);
  if (list.length === 0) {
    const empty = ui.duelLoadedAt === 0 ? '새로고침을 눌러 상대를 불러오세요' : ui.duelFilter === 'friends' ? '결투 카드를 올린 친구가 없다' : '아직 결투 카드를 올린 사람이 없다';
    txt(ctx, empty, D.list.x + D.list.w / 2, D.list.y + 30 * s, 13 * s, T.textFaint, { align: 'center' });
  }
  list.slice(0, D.rows).forEach((c, i) => {
    const r = duelRow(D, i);
    const sel = ui.sel === c.uid;
    const ccls = CLASSES[c.classId];
    rowPlate(ctx, r, { selected: sel, accent: ccls.color });
    txt(ctx, fit(ctx, c.name, r.w * 0.32, 14 * s, true), r.x + 14, r.y + 7 * s, 14 * s, T.text, { bold: true });
    txt(ctx, `${ccls.name} · ${c.wins}승 ${c.losses}패`, r.x + 14, r.y + 26 * s, 11 * s, T.textDim);
    const diff = c.rating - info.duel.rating;
    txt(ctx, `${c.rating}점`, r.x + r.w - 14, r.y + 7 * s, 15 * s, T.goldHi, { align: 'right', bold: true });
    txt(ctx, diff === 0 ? '같은 점수' : `나보다 ${Math.abs(diff)}점 ${diff > 0 ? '높음' : '낮음'}`, r.x + r.w - 14, r.y + 27 * s, 11 * s, diff > 0 ? '#e0a070' : T.textDim, { align: 'right' });
  });
  const sel = list.find((c) => c.uid === ui.sel) ?? null;
  txt(ctx, fit(ctx, sel === null ? '상대를 고르세요 · 고스트와 싸운다 · 소모품 없음 · 아이템을 잃지 않는다' : `${sel.name}의 고스트에게 도전 · 이기면 점수가 오른다`, D.challenge.x - D.list.x - 12, 12 * s), D.list.x + 4, D.challenge.y + D.challenge.h / 2, 12 * s, T.textDim, { baseline: 'middle' });
  button(ctx, D.challenge, sel === null ? '도전' : `${sel.name}에게 도전`, { s, kind: 'primary', disabled: sel === null, title: true });
}

function hitDuel(S: SL, ui: SocialUi, info: SocialInfo, x: number, y: number): SocialHit {
  const D = duelLayout(S);
  if (inRect(D.publish, x, y)) return { kind: 'publish' };
  for (let i = 0; i < DUEL_FILTERS.length; i++) if (inRect(D.filters[i], x, y)) return { kind: 'duelFilter', f: DUEL_FILTERS[i] };
  if (inRect(D.refresh, x, y)) return { kind: 'duelRefresh' };
  const list = filteredDuelists(ui, info);
  const sel = list.find((c) => c.uid === ui.sel) ?? null;
  if (sel !== null && inRect(D.challenge, x, y)) return { kind: 'challenge', card: sel };
  for (let i = 0; i < Math.min(D.rows, list.length); i++) if (inRect(duelRow(D, i), x, y)) return { kind: 'selDuelist', uid: list[i].uid };
  return null;
}

// ---- 파티 ------------------------------------------------------------------

interface PL {
  slots: Rect[];
  kicks: Rect[];
  ready: Rect;
  invite: Rect;
  leave: Rect;
  together: Rect;
  create: Rect;
  invites: Rect;
  pick: Rect;
}

function partyLayout(S: SL, leader = false): PL {
  const s = S.s;
  const b = S.body;
  const gap = UI.compact ? 6 : 12 * s;
  const barH = S.bh + 12;
  const slotH = Math.min(UI.compact ? 150 : 230 * s, b.h - barH - 50 * s);
  const sw = (b.w - gap * (PARTY_MAX - 1)) / PARTY_MAX;
  const slots = Array.from({ length: PARTY_MAX }, (_, i) => ({ x: b.x + i * (sw + gap), y: b.y + 34 * s, w: sw, h: slotH }));
  const kb = UI.compact ? MIN_TOUCH : 30 * s;
  const kicks = slots.map((r) => ({ x: r.x + r.w - kb - 6, y: r.y + 6, w: kb, h: kb }));
  const by = b.y + b.h - barH + 6;
  const bg = 8;
  const tw = Math.min(UI.compact ? 176 : 220 * s, Math.floor(b.w * 0.36));
  const bw = Math.min(UI.compact ? 124 : 150 * s, Math.floor((b.w - tw - bg * 3) / 2));
  const first = { x: b.x, y: by, w: bw, h: S.bh };
  const second = { x: b.x + bw + bg, y: by, w: bw, h: S.bh };
  const ready = leader ? { x: -9999, y: -9999, w: 0, h: 0 } : first;
  const invite = leader ? first : { x: -9999, y: -9999, w: 0, h: 0 };
  const leave = second;
  const together = { x: b.x + b.w - tw, y: by, w: tw, h: S.bh };
  const create = { x: b.x + b.w / 2 - 110 * s, y: b.y + 120 * s, w: 220 * s, h: S.bh + 6 };
  const invites = { x: b.x, y: create.y + create.h + 24 * s, w: b.w, h: b.y + b.h - (create.y + create.h + 24 * s) };
  const pick = { x: b.x + b.w * 0.2, y: b.y + 20 * s, w: b.w * 0.6, h: b.h - 40 * s };
  return { slots, kicks, ready, invite, leave, together, create, invites, pick };
}

function inviteRow(P: PL, i: number, rowH: number): Rect {
  return { x: P.invites.x + 8, y: P.invites.y + 40 + i * rowH, w: P.invites.w - 16, h: rowH - 6 };
}

function inviteButtons(r: Rect, s: number): [Rect, Rect] {
  const bw = UI.compact ? 80 : 90 * s;
  const bh = Math.min(r.h - 6, UI.compact ? MIN_TOUCH : 32 * s);
  const y = r.y + (r.h - bh) / 2;
  return [
    { x: r.x + r.w - bw * 2 - 14, y, w: bw, h: bh },
    { x: r.x + r.w - bw - 6, y, w: bw, h: bh },
  ];
}

function pickRow(P: PL, i: number, rowH: number): Rect {
  return { x: P.pick.x + 10, y: P.pick.y + 44 + i * rowH, w: P.pick.w - 20, h: rowH - 6 };
}

function pickable(info: SocialInfo): Friend[] {
  const p = info.social.party;
  return info.social.friends.filter((f) => f.status === 'accepted' && (p === null || (!p.members.includes(f.uid) && !p.invites.includes(f.uid))));
}

function drawParty(ctx: CanvasRenderingContext2D, S: SL, ui: SocialUi, info: SocialInfo): void {
  const s = S.s;
  const p = info.social.party;
  const myUid = info.account?.uid ?? '';
  const leader = p !== null && p.leader === myUid;
  const P = partyLayout(S, leader);
  const rowH = UI.compact ? 52 : 46 * s;
  if (p === null) {
    txt(ctx, '파티', S.body.x + S.body.w / 2, S.body.y + 20 * s, 22 * s, T.goldHi, { align: 'center', bold: true, title: true, shadow: true });
    txt(ctx, `친구와 최대 ${PARTY_MAX}명까지 파티를 꾸려 함께 던전에 들어갑니다`, S.body.x + S.body.w / 2, S.body.y + 58 * s, 13 * s, T.textSub, { align: 'center' });
    txt(ctx, '파티원이 로비 홈에서 준비하면 방장이 함께 던전에 들어갈 수 있습니다', S.body.x + S.body.w / 2, S.body.y + 80 * s, 12 * s, T.textFaint, { align: 'center' });
    button(ctx, P.create, '파티 만들기', { s, kind: 'primary', title: true, size: 15 });
    const cy = panel(ctx, P.invites, { title: '받은 파티 초대', s, tone: 'base' });
    void cy;
    if (info.social.invites.length === 0) txt(ctx, '받은 초대가 없다', P.invites.x + P.invites.w / 2, P.invites.y + 56 * s, 12 * s, T.textFaint, { align: 'center' });
    info.social.invites.slice(0, 4).forEach((x, i) => {
      const r = inviteRow(P, i, rowH);
      if (r.y + r.h > P.invites.y + P.invites.h) return;
      rowPlate(ctx, r, { accent: T.gold });
      const leaderName = x.names[x.leader] ?? '?';
      txt(ctx, fit(ctx, `${leaderName}님의 파티 · ${x.members.length}/${PARTY_MAX}명`, r.w * 0.55, 13 * s, true), r.x + 14, r.y + r.h / 2 + 1, 13 * s, T.goldHi, { bold: true, baseline: 'middle' });
      const [a, d] = inviteButtons(r, s);
      button(ctx, a, '수락', { s, kind: 'ok' });
      button(ctx, d, '거절', { s, kind: 'danger' });
    });
    return;
  }
  txt(ctx, `${p.names[p.leader] ?? '?'}님의 파티 · ${p.members.length}/${PARTY_MAX}명`, S.body.x + 2, S.body.y + 4 * s, 16 * s, T.goldHi, { bold: true, title: true, shadow: true });
  if (p.invites.length > 0) txt(ctx, `초대 중 ${p.invites.length}명`, S.body.x + S.body.w, S.body.y + 8 * s, 12 * s, T.textDim, { align: 'right' });
  const onlineOf = (uid: string): boolean => {
    if (uid === myUid) return true;
    const f = info.social.friends.find((x) => x.uid === uid);
    return f === undefined ? true : f.online;
  };
  P.slots.forEach((r, i) => {
    const uid = p.members[i];
    if (uid === undefined) {
      panel(ctx, r, { tone: 'inset' });
      txt(ctx, '빈 자리', r.x + r.w / 2, r.y + r.h / 2 - 8, 14 * s, T.textFaint, { align: 'center', bold: true, title: true });
      if (leader) txt(ctx, '친구 초대로 채우기', r.x + r.w / 2, r.y + r.h / 2 + 14 * s, 11 * s, T.textFaint, { align: 'center' });
      return;
    }
    const ready = p.ready[uid] === true;
    panel(ctx, r, { tone: 'raised', accent: ready ? '#6fd05a' : uid === p.leader ? T.gold : undefined, glow: ready });
    const fs = Math.min(r.w - 30, r.h * 0.45, UI.compact ? 56 : 96 * s);
    const face = { x: r.x + (r.w - fs) / 2, y: r.y + 14 * s, w: fs, h: fs };
    drawFaceFrame(ctx, face, 1, 1, info.now);
    drawHeroFace(ctx, face, { hp: 1, maxHp: 1, hurtAge: 9999, healAge: 9999, now: info.now + i * 900, classId: uid === myUid ? info.myClass : undefined });
    let y = face.y + fs + 10 * s;
    txt(ctx, fit(ctx, `${uid === p.leader ? '[방장] ' : ''}${p.names[uid] ?? '?'}`, r.w - 16, 14 * s, true), r.x + r.w / 2, y, 14 * s, uid === myUid ? T.goldHi : T.text, { align: 'center', bold: true });
    y += 22 * s;
    if (y + 14 < r.y + r.h) {
      const isHost = uid === p.leader;
      dot(ctx, r.x + r.w / 2 - 34 * s, y + 7 * s, 3.5 * s, onlineOf(uid) ? '#6fd05a' : '#5a5246');
      txt(ctx, isHost ? '방장' : ready ? '준비 완료' : '대기 중', r.x + r.w / 2 - 26 * s, y, 12 * s, isHost ? T.gold : ready ? T.ok : T.textDim, { bold: isHost || ready });
    }
    if (leader && uid !== myUid) button(ctx, P.kicks[i], '×', { s, kind: 'ghost' });
  });
  const meReady = p.ready[myUid] === true;
  if (leader) {
    button(ctx, P.invite, '친구 초대', { s, disabled: p.members.length + p.invites.length >= PARTY_MAX });
  } else {
    button(ctx, P.ready, meReady ? '준비 취소' : '준비', { s, kind: meReady ? 'normal' : 'ok', active: meReady });
  }
  button(ctx, P.leave, leader ? '파티 해산' : '나가기', { s, kind: 'danger' });
  const readyCount = p.members.filter((u) => u !== p.leader && p.ready[u] === true).length;
  button(
    ctx,
    P.together,
    leader ? (readyCount > 0 ? `파티와 입장 (${readyCount + 1}명) ▶` : '로비 홈으로') : '로비 홈으로',
    { s, kind: leader && readyCount > 0 ? 'primary' : 'normal', title: true },
  );
  if (ui.invitePick) drawInvitePick(ctx, P, info, s);
}

function drawInvitePick(ctx: CanvasRenderingContext2D, P: PL, info: SocialInfo, s: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(P.pick.x - 400, P.pick.y - 400, P.pick.w + 800, P.pick.h + 800);
  panel(ctx, P.pick, { title: '초대할 친구 고르기', note: '바깥을 누르면 닫기', s, tone: 'raised', accent: T.gold });
  const list = pickable(info);
  const rowH = UI.compact ? 52 : 46 * s;
  if (list.length === 0) txt(ctx, '초대할 수 있는 친구가 없다', P.pick.x + P.pick.w / 2, P.pick.y + 70 * s, 13 * s, T.textFaint, { align: 'center' });
  list.forEach((f, i) => {
    const r = pickRow(P, i, rowH);
    if (r.y + r.h > P.pick.y + P.pick.h - 6) return;
    rowPlate(ctx, r, { accent: f.online ? '#6fd05a' : undefined, dim: !f.online });
    dot(ctx, r.x + 16, r.y + r.h / 2, 4, f.online ? '#6fd05a' : '#5a5246');
    txt(ctx, fit(ctx, f.name, r.w * 0.5, 14 * s, true), r.x + 30, r.y + r.h / 2 + 1, 14 * s, T.text, { bold: true, baseline: 'middle' });
    txt(ctx, f.online ? '초대' : '오프라인 · 초대', r.x + r.w - 12, r.y + r.h / 2 + 1, 12 * s, f.online ? T.goldHi : T.textFaint, { align: 'right', bold: f.online, baseline: 'middle' });
    hot(r);
  });
}

function hitParty(S: SL, ui: SocialUi, info: SocialInfo, x: number, y: number): SocialHit {
  const s = S.s;
  const p = info.social.party;
  const myUid = info.account?.uid ?? '';
  const leader = p !== null && p.leader === myUid;
  const P = partyLayout(S, leader);
  const rowH = UI.compact ? 52 : 46 * s;
  if (p === null) {
    if (inRect(P.create, x, y)) return { kind: 'createParty' };
    for (let i = 0; i < Math.min(4, info.social.invites.length); i++) {
      const [a, d] = inviteButtons(inviteRow(P, i, rowH), s);
      if (inRect(a, x, y)) return { kind: 'partyInvite', id: info.social.invites[i].id, accept: true };
      if (inRect(d, x, y)) return { kind: 'partyInvite', id: info.social.invites[i].id, accept: false };
    }
    return null;
  }
  if (ui.invitePick) {
    const list = pickable(info);
    for (let i = 0; i < list.length; i++) {
      const r = pickRow(P, i, rowH);
      if (r.y + r.h > P.pick.y + P.pick.h - 6) break;
      if (inRect(r, x, y)) return { kind: 'inviteFriend', uid: list[i].uid };
    }
    return { kind: 'invitePick' };
  }
  if (!leader && inRect(P.ready, x, y)) return { kind: 'ready' };
  if (leader && inRect(P.invite, x, y)) return { kind: 'invitePick' };
  if (inRect(P.leave, x, y)) return { kind: 'leave' };
  if (inRect(P.together, x, y)) return { kind: 'partyGo' };
  if (leader) {
    for (let i = 0; i < p.members.length && i < P.kicks.length; i++) if (p.members[i] !== myUid && inRect(P.kicks[i], x, y)) return { kind: 'kick', uid: p.members[i] };
  }
  return null;
}

// ---- 입력 ------------------------------------------------------------------

export function hitSocial(ui: SocialUi, info: SocialInfo, w: number, h: number, x: number, y: number): SocialHit {
  const S = layout(w, h);
  for (let i = 0; i < SOCIAL_VIEWS.length; i++) if (inRect(S.nav[i], x, y)) return { kind: 'view', view: SOCIAL_VIEWS[i] };
  if (info.status !== 'signedIn' || ui.busy) return null;
  if (ui.view === 'friends') return hitFriends(S, ui, info, x, y);
  if (ui.view === 'chat') return hitChat(S, ui, info, x, y);
  if (ui.view === 'duel') return hitDuel(S, ui, info, x, y);
  return hitParty(S, ui, info, x, y);
}

/** 오래된 접속 신호 기준 (친구 목록 정렬용) */
export const ONLINE_WINDOW_MS = ONLINE_MS;
export type { Party };
void badge;
