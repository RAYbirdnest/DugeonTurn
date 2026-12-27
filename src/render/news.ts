// 확성기 창: 공지(Firebase 콘솔에서 씀)와 패치노트(처음부터 지금까지)를 한 창에서 본다. 점검 화면도 여기.
import type { Notice, ServerStatus } from '../online/socialTypes';
import type { PatchNote } from '../patchNotes';
import { fontPx, inRect, MIN_TOUCH, UI, type Rect } from './layout';
import { button, dot, drawBackdrop, font, panel, T, tabs, txt, wrap } from './theme';

export type NewsTab = 'notice' | 'patch';

export interface NewsUi {
  open: boolean;
  tab: NewsTab;
  scroll: number;
  /** 손가락·마우스로 끌어 넘기는 중 */
  drag: { y0: number; s0: number } | null;
  /** 마지막으로 그릴 때 넘길 수 있는 최대 */
  maxScroll: number;
}

export function createNewsUi(): NewsUi {
  return { open: false, tab: 'patch', scroll: 0, drag: null, maxScroll: 0 };
}

export interface NewsInfo {
  notices: Notice[];
  patches: readonly PatchNote[];
  /** 아직 안 본 공지·패치가 있으면 탭에 점 */
  unseenNotice: boolean;
  unseenPatch: boolean;
  /** 새 버전이 올라와 새로고침하면 적용된다 */
  updateReady: boolean;
  version: string;
  now: number;
}

/** 확성기 아이콘 */
export function megaphoneIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.4, r * 0.13);
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.85, cy - r * 0.28);
  ctx.lineTo(cx - r * 0.45, cy - r * 0.28);
  ctx.lineTo(cx + r * 0.5, cy - r * 0.8);
  ctx.lineTo(cx + r * 0.5, cy + r * 0.8);
  ctx.lineTo(cx - r * 0.45, cy + r * 0.28);
  ctx.lineTo(cx - r * 0.85, cy + r * 0.28);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.55, cy + r * 0.28);
  ctx.lineTo(cx - r * 0.35, cy + r * 0.82);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + r * 0.62, cy, r * 0.42, -Math.PI / 3, Math.PI / 3);
  ctx.stroke();
  ctx.restore();
}

interface NewsLayout {
  panel: Rect;
  tabs: Rect;
  close: Rect;
  body: Rect;
  up: Rect;
  down: Rect;
  reload: Rect | null;
}

export function newsLayout(w: number, h: number, updateReady: boolean): NewsLayout {
  const pw = Math.min(w - 16, UI.compact ? 620 : 720);
  const ph = Math.min(h - 16, UI.compact ? h - 16 : 560);
  const panelR = { x: (w - pw) / 2, y: (h - ph) / 2, w: pw, h: ph };
  const bh = UI.compact ? MIN_TOUCH : 40;
  const close = { x: panelR.x + pw - bh - 8, y: panelR.y + 8, w: bh, h: bh };
  const tabsR = { x: panelR.x + 12, y: panelR.y + 8, w: Math.min(300, pw - bh - 40), h: bh };
  const reload = updateReady ? { x: tabsR.x + tabsR.w + 8, y: panelR.y + 8, w: Math.max(80, close.x - tabsR.x - tabsR.w - 16), h: bh } : null;
  const top = panelR.y + 8 + bh + 10;
  const sw = UI.compact ? MIN_TOUCH : 36;
  const body = { x: panelR.x + 14, y: top, w: pw - 28 - sw - 8, h: panelR.y + ph - top - 12 };
  const up = { x: body.x + body.w + 8, y: body.y, w: sw, h: sw };
  const down = { x: body.x + body.w + 8, y: body.y + body.h - sw, w: sw, h: sw };
  return { panel: panelR, tabs: tabsR, close, body, up, down, reload };
}

interface Line {
  text: string;
  size: number;
  color: string;
  bold?: boolean;
  title?: boolean;
  /** 이 줄 앞 여백 */
  gap: number;
  indent?: number;
}

function fmtDate(ms: number): string {
  if (ms <= 0) return '';
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// 줄 나누기 결과 캐시 (탭·폭·글자 크기·내용이 같으면 재사용).
// 패치노트 전문은 수천 줄이라 한 번에 나누면 느린 휴대폰이 몇 초 멈춘다: 지금 보는 곳까지만 한 버전씩 이어서 나눈다 (v7.5)
let linesKey = '';
let linesCache: Line[] = [];
/** 나눈 줄들의 높이 · 나눈 버전 수 · 아직 안 나눈 버전들의 어림 높이 (스크롤 막대 길이용) */
let linesTotal = 0;
let linesDone = 0;
let linesRest = 0;

const lineH = (l: Line): number => Math.round(fontPx(l.size) * 1.38);

/** need: 여기까지(px)는 줄이 채워져 있어야 한다 */
function linesFor(ctx: CanvasRenderingContext2D, ui: NewsUi, info: NewsInfo, width: number, need: number): Line[] {
  const key = `${ui.tab}|${Math.round(width)}|${UI.compact}|${UI.fontScale}|${info.patches.length}|${info.patches[0]?.version ?? ''}|${info.notices.length}|${info.notices.reduce((a, n) => a + n.at, 0)}`;
  if (key !== linesKey) {
    linesKey = key;
    linesCache = [];
    linesTotal = linesDone = linesRest = 0;
    if (ui.tab === 'notice') addLines(noticeLines(ctx, info, width));
    else measureRest(info, width);
  }
  while (ui.tab === 'patch' && linesDone < info.patches.length && linesTotal < need) {
    addLines(patchLines(ctx, info.patches[linesDone], linesDone, width));
    linesDone++;
    measureRest(info, width);
  }
  return linesCache;
}

function addLines(list: readonly Line[]): void {
  for (const l of list) {
    linesCache.push(l);
    linesTotal += l.gap + lineH(l);
  }
}

/** 글자 수로 어림한다 (글자 폭을 재지 않으므로 가볍다) */
function measureRest(info: NewsInfo, width: number): void {
  const px = fontPx(13.5 * (UI.compact ? 0.95 : 1));
  const per = Math.max(8, width / (px * 0.78));
  let n = 0;
  for (let i = linesDone; i < info.patches.length; i++) {
    n += 3;
    for (const it of info.patches[i].items) n += Math.ceil((it.length + 2) / per);
  }
  linesRest = n * (px * 1.38 + 3);
}

type Push = (text: string, size: number, color: string, gap: number, opts?: Partial<Line>) => void;

function writer(ctx: CanvasRenderingContext2D, width: number, out: Line[]): Push {
  return (text, size, color, gap, opts = {}) => {
    const indent = opts.indent ?? 0;
    for (const [i, t] of wrap(ctx, text, width - indent, size, opts.bold === true).entries()) out.push({ text: t, size, color, gap: i === 0 ? gap : 2, ...opts, indent });
  };
}

function noticeLines(ctx: CanvasRenderingContext2D, info: NewsInfo, width: number): Line[] {
  const out: Line[] = [];
  const s = UI.compact ? 0.95 : 1;
  const push = writer(ctx, width, out);
  if (info.notices.length === 0) push('지금은 공지가 없다.', 14 * s, T.textDim, 6);
  for (const n of info.notices) {
    push(`${n.pinned ? '[고정] ' : ''}${n.title}`, 17 * s, T.goldHi, out.length === 0 ? 4 : 18, { bold: true, title: true });
    const date = fmtDate(n.at);
    if (date !== '') push(date, 11 * s, T.textFaint, 2);
    for (const para of n.body.split('\n')) push(para === '' ? ' ' : para, 13.5 * s, T.text, 6);
  }
  return out;
}

function patchLines(ctx: CanvasRenderingContext2D, p: PatchNote, i: number, width: number): Line[] {
  const out: Line[] = [];
  const s = UI.compact ? 0.95 : 1;
  const push = writer(ctx, width, out);
  push(`v${p.version}${i === 0 ? '  (지금 버전)' : ''} · ${p.title}`, 17 * s, i === 0 ? T.goldHi : T.gold, i === 0 ? 4 : 20, { bold: true, title: true });
  push(p.date, 11 * s, T.textFaint, 2);
  for (const it of p.items) push(`• ${it}`, 13.5 * s, i === 0 ? T.text : T.textSub, 5, { indent: 6 });
  return out;
}

export function drawNews(ctx: CanvasRenderingContext2D, w: number, h: number, ui: NewsUi, info: NewsInfo): void {
  const L = newsLayout(w, h, info.updateReady);
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, L.panel, { tone: 'raised', glow: true });
  const half = L.tabs.w / 2;
  const tr = [
    { x: L.tabs.x, y: L.tabs.y, w: half - 3, h: L.tabs.h },
    { x: L.tabs.x + half + 3, y: L.tabs.y, w: half - 3, h: L.tabs.h },
  ];
  tabs(ctx, tr, [`공지${info.notices.length > 0 ? ` ${info.notices.length}` : ''}`, '패치노트'], ui.tab === 'notice' ? 0 : 1, 'news.tab', {});
  // 안 본 것 빨간 점
  if (info.unseenNotice) dot(ctx, L.tabs.x + half - 12, L.tabs.y + 10, 4, '#ff5a3a');
  if (info.unseenPatch) dot(ctx, L.tabs.x + L.tabs.w - 12, L.tabs.y + 10, 4, '#ff5a3a');
  if (L.reload !== null) button(ctx, L.reload, '새 버전 · 새로고침', { kind: 'ok', size: 13 });
  button(ctx, L.close, '×', { kind: 'ghost', size: 16 });
  // 보는 곳 아래로 한 화면 넉넉히 채워 둔다
  const lines = linesFor(ctx, ui, info, L.body.w - 8, ui.scroll + L.body.h * 2);
  ui.maxScroll = Math.max(0, linesTotal - L.body.h + 10);
  ui.scroll = Math.max(0, Math.min(ui.maxScroll, ui.scroll));
  ctx.save();
  ctx.beginPath();
  ctx.rect(L.body.x, L.body.y, L.body.w, L.body.h);
  ctx.clip();
  let y = L.body.y - ui.scroll;
  for (const l of lines) {
    const lh = lineH(l);
    y += l.gap;
    if (y + lh > L.body.y - 30 && y < L.body.y + L.body.h + 30) {
      txt(ctx, l.text, L.body.x + 4 + (l.indent ?? 0), y, l.size, l.color, { bold: l.bold, title: l.title });
    }
    y += lh;
  }
  ctx.restore();
  if (ui.maxScroll > 0) {
    button(ctx, L.up, '▲', { kind: 'ghost', disabled: ui.scroll <= 0 });
    button(ctx, L.down, '▼', { kind: 'ghost', disabled: ui.scroll >= ui.maxScroll });
    // 스크롤 위치
    const trackY = L.up.y + L.up.h + 6;
    const trackH = L.down.y - 6 - trackY;
    const whole = ui.maxScroll + linesRest;
    const th = Math.max(20, (trackH * L.body.h) / (L.body.h + whole));
    const ty = trackY + ((trackH - th) * ui.scroll) / whole;
    ctx.fillStyle = 'rgba(201,160,82,0.45)';
    ctx.fillRect(L.up.x + L.up.w / 2 - 2, ty, 4, th);
  }
  ctx.font = font(11, false);
  txt(ctx, `지금 버전 v${info.version}`, L.panel.x + L.panel.w - 12, L.panel.y + L.panel.h - 4, 10, T.textFaint, { align: 'right', baseline: 'bottom' });
}

export type NewsHit = 'close' | 'notice' | 'patch' | 'up' | 'down' | 'reload' | 'body' | 'outside' | null;

export function hitNews(w: number, h: number, updateReady: boolean, x: number, y: number): NewsHit {
  const L = newsLayout(w, h, updateReady);
  if (!inRect(L.panel, x, y)) return 'outside';
  if (inRect(L.close, x, y)) return 'close';
  if (L.reload !== null && inRect(L.reload, x, y)) return 'reload';
  if (inRect(L.tabs, x, y)) return x < L.tabs.x + L.tabs.w / 2 ? 'notice' : 'patch';
  if (inRect(L.up, x, y)) return 'up';
  if (inRect(L.down, x, y)) return 'down';
  if (inRect(L.body, x, y)) return 'body';
  return null;
}

// ---- 점검 화면 ----------------------------------------------------------------

export interface MaintLayout {
  news: Rect;
  login: Rect;
  fullscreen: Rect;
}

export function maintLayout(w: number, h: number): MaintLayout {
  const bh = UI.compact ? MIN_TOUCH : 44;
  const bw = Math.min(220, w * 0.34);
  const y = h - bh - (UI.compact ? 14 : 40);
  return {
    news: { x: w / 2 - bw - 8, y, w: bw, h: bh },
    login: { x: w / 2 + 8, y, w: bw, h: bh },
    fullscreen: { x: w - 8 - bh, y: 8, w: bh, h: bh },
  };
}

export interface MaintInfo {
  status: ServerStatus;
  signedIn: boolean;
  account: string;
  newsBadge: boolean;
  now: number;
}

export function drawMaintenance(ctx: CanvasRenderingContext2D, w: number, h: number, info: MaintInfo): void {
  drawBackdrop(ctx, w, h);
  const L = maintLayout(w, h);
  const st = info.status;
  const cx = w / 2;
  // 모루와 망치 대신 간단한 톱니 고리
  const r = UI.compact ? 26 : 38;
  const cy = h * (UI.compact ? 0.2 : 0.24);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(info.now / 1600);
  ctx.strokeStyle = T.gold;
  ctx.lineWidth = 5;
  ctx.setLineDash([9, 7]);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  megaphoneIcon(ctx, cx, cy, r * 0.55, T.goldHi);
  let y = cy + r + (UI.compact ? 12 : 22);
  const tMax = UI.compact ? 28 : 36;
  txt(ctx, st.title !== '' ? st.title : '점검 중', cx, y, UI.compact ? 24 : 32, T.goldHi, { align: 'center', bold: true, title: true, shadow: true, maxPx: tMax });
  y += fontPx(UI.compact ? 24 : 32, tMax) + 12;
  if (st.until !== '') {
    txt(ctx, `예정: ${st.until}`, cx, y, 15, '#ffd08a', { align: 'center', bold: true, maxPx: 20 });
    y += fontPx(15, 20) + 10;
  }
  const maxW = Math.min(w - 40, 620);
  const msg = st.message !== '' ? st.message : '더 나은 던전을 위해 점검하고 있다. 잠시 뒤 다시 들어와 주세요.';
  const mLh = fontPx(14, 18) + 7;
  for (const para of msg.split('\n')) {
    for (const line of wrap(ctx, para, maxW, 14, false, 18)) {
      if (y + mLh > L.news.y - 28) break;
      txt(ctx, line, cx, y, 14, T.text, { align: 'center', maxPx: 18 });
      y += mLh;
    }
  }
  txt(ctx, '하던 판은 끝까지 할 수 있고, 판이 끝나면 이 화면이 뜬다', cx, L.news.y - fontPx(11.5, 14) - 8, 11.5, T.textDim, { align: 'center', maxPx: 14 });
  button(ctx, L.news, '공지·패치노트', { kind: 'normal', size: 14 });
  megaphoneIcon(ctx, L.news.x + 22, L.news.y + L.news.h / 2, 9, T.gold);
  if (info.newsBadge) dot(ctx, L.news.x + L.news.w - 10, L.news.y + 10, 4, '#ff5a3a');
  button(ctx, L.login, info.signedIn ? `${info.account} · 로그아웃` : '운영자 로그인', { kind: 'ghost', size: 13 });
}

export function hitMaintenance(w: number, h: number, x: number, y: number): 'news' | 'login' | 'fullscreen' | null {
  const L = maintLayout(w, h);
  if (inRect(L.news, x, y)) return 'news';
  if (inRect(L.login, x, y)) return 'login';
  if (inRect(L.fullscreen, x, y)) return 'fullscreen';
  return null;
}
