// 판이 끝난 화면 (v8.3): 기록이 올라가고, 가져온 것이 낮은 등급부터 하나씩 나타나고, 경험치 막대가 찬다.
// 시간은 끝난 때(at)부터 잰다. 누르면 나머지가 한꺼번에 나타나고, 다 나온 뒤에 누르면 로비로 간다.
import { GUEST_END_BANNER, GUEST_MAX_LEVEL } from '../guestPolicy';
import { CLASSES } from '../sim/data';
import { EQUIP_SLOTS, pouchGold } from '../sim/inventory';
import { itemTitle, itemValue, RARITIES, RARITY_COLOR } from '../sim/items';
import type { GameState, Item } from '../sim/types';
import { hasSealedItem, settleVoidPouchesOnEnd } from '../sim/voidPouch';
import { glowDot } from './fpsMood';
import { fullPact, PACT_KINDS, PACTS, type PactKind } from '../sim/pacts';
import { drawPactIcon, pactOrder } from './pactUi';
import { drawRarityFx } from './inventory';
import { drawItemIcon } from './itemImages';
import { inRect, MIN_TOUCH, type Rect, UI } from './layout';
import { type Sfx, sfx } from './sfx';
import { button, fit, font, gradV, roundRect, T, txt } from './theme';

type Ctx = CanvasRenderingContext2D;
interface Level {
  level: number;
  into: number;
  need: number;
}
/** 판이 끝나고 받은 경험치 */
export interface RunXpView {
  gained: number;
  level: number;
  leveledUp: boolean;
  /** 막대가 찰 때 쓰는 앞뒤 경험치 */
  from: Level;
  to: Level;
  /** 새로 열린 퍽·칸 */
  unlocked: string[];
  /** 일일 보상 경험치 보너스(+50%)를 썼다 */
  boosted: boolean;
  /** 게스트 레벨 상한(Lv 5) 도달 여부 */
  guestCapped?: boolean;
  /** 이번 판에 이룬 업적과 도감 새 기록 (없으면 빈 글) */
  news?: string;
}
export interface RunEndView {
  state: GameState;
  /** 끝난 때와 지금 (ms) */
  at: number;
  now: number;
  xp: RunXpView | null;
  signedIn: boolean;
  /** 아래에 관전 단추가 따로 뜬다 (파티원이 남았다). 그때 보일 한 줄 */
  party?: string;
  soft: boolean;
}

// ---- 무엇이 나오는가 ------------------------------------------------------------------

interface Card {
  item: Item;
  /** 쓰러졌지만 지킨 것 */
  kept: boolean;
  /** 나타나는 때 (ms) */
  t: number;
}
interface Plan {
  at: number;
  state: GameState;
  xp: boolean;
  dead: boolean;
  cards: Card[];
  lost: number;
  kept: number;
  value: number;
  gold: number;
  /** 카드가 다 나온 때 · 막대까지 찬 때 */
  shown: number;
  done: number;
}
const isCoin = (it: Item): boolean => it.baseId === 'goldPouch' || it.baseId === 'dungeonGold';
const rank = (it: Item): number => RARITIES.indexOf(it.rarity);
const sum = (l: readonly Item[]): number => l.reduce((a, it) => a + itemValue(it), 0);
const FIRST = 760;

let plan: Plan | null = null;
/** 눌러서 건너뛴 판 (끝난 때로 가린다) */
let skipped = -1;
let heard = 0;
let heardAt = -1;

function planOf(v: RunEndView): Plan {
  if (plan !== null && plan.at === v.at && plan.state === v.state && plan.xp === (v.xp !== null)) return plan;
  const s = v.state;
  const dead = s.phase === 'dead';
  const all = s.bag.map((e) => e.item);
  const bag = all.filter((it) => !isCoin(it));
  const pocket = s.pocket.map((e) => e.item);
  const worn = EQUIP_SLOTS.filter((k) => k !== 'pouch').map((k) => s.equipment[k]).filter((it): it is Item => it !== null);
  const saved = s.deathKept;
  const keep = dead ? [...pocket, ...settleVoidPouchesOnEnd(bag, false).preserved, ...(saved !== undefined ? [saved] : [])] : [...bag, ...pocket];
  const gone = dead ? [...worn, ...bag.filter((it) => !hasSealedItem(it) && it.id !== saved?.id)] : [];
  const up = (a: Item, b: Item): number => rank(a) - rank(b) || itemValue(a) - itemValue(b);
  const list: Card[] = [...gone.sort(up).map((item) => ({ item, kept: false, t: 0 })), ...keep.sort(up).map((item) => ({ item, kept: dead, t: 0 }))];
  // 많이 가져오면 빨리, 좋은 것 앞에서는 한 박자 쉰다
  const gap = Math.max(46, Math.min(150, 2100 / Math.max(1, list.length)));
  let t = FIRST;
  list.forEach((c, i) => {
    if (i > 0) t += gap;
    if (!dead && rank(c.item) >= RARITIES.indexOf('legendary')) t += 320;
    else if (!dead && c.item.rarity === 'rare') t += 90;
    c.t = t;
  });
  const shown = t + 420;
  const lostN = s.hero.lost !== undefined ? s.hero.lost.gear + s.hero.lost.bag : gone.length;
  plan = {
    at: v.at, state: s, xp: v.xp !== null, dead, cards: list, lost: lostN, kept: keep.length,
    value: dead ? s.hero.lost?.value ?? sum(gone) : sum(keep),
    gold: pouchGold(s),
    shown, done: shown + (v.xp !== null ? 950 : 0),
  };
  return plan;
}

/** 다 나왔나. 아직이면 누르기는 건너뛰기로 쓴다 */
export function runEndDone(at: number, now: number): boolean {
  return skipped === at || plan === null || plan.at !== at || now - at >= plan.done;
}
export function skipRunEnd(at: number): void {
  skipped = at;
}

// ---- 자리 ------------------------------------------------------------------------------

interface Spot {
  small: boolean;
  w: number;
  title: number;
  reason: number;
  stats: number;
  label: number;
  cards: Rect;
  /** 맹약 줄 (없으면 높이 0) */
  pacts: Rect;
  xp: number;
  lobby: Rect;
  login: Rect | null;
}
function spots(w: number, h: number, signedIn: boolean, pacts = 0): Spot {
  const small = h < 480;
  const cw = Math.min(w - (small ? 28 : 64), 980);
  const bh = small ? MIN_TOUCH - 4 : 46;
  const by = h - bh - (small ? 8 : Math.max(16, h * 0.035));
  const xp = by - (small ? 46 : 74) - (signedIn ? 0 : small ? 14 : 20);
  const top = small ? 6 : Math.max(20, h * 0.045);
  const reason = top + (small ? 34 : 62);
  const stats = reason + (small ? 20 : 32);
  const label = stats + (small ? 40 : 66);
  const y = label + (small ? 18 : 28);
  const bw = Math.min(signedIn ? 260 : 230, cw / 2 - 6);
  const ph = pacts === 0 ? 0 : small ? 30 : 40;
  const end = xp - (small ? 6 : 16) - (ph > 0 ? ph + (small ? 4 : 12) : 0);
  return {
    small, w: cw, title: top, reason, stats, label,
    cards: { x: (w - cw) / 2, y, w: cw, h: Math.max(40, end - y) },
    pacts: { x: (w - cw) / 2, y: end + (small ? 4 : 12), w: cw, h: ph },
    xp,
    lobby: { x: signedIn ? w / 2 - bw / 2 : w / 2 + 6, y: by, w: bw, h: bh },
    login: signedIn ? null : { x: w / 2 - bw - 6, y: by, w: bw, h: bh },
  };
}
/** 게스트의 「Google 로그인」 단추를 눌렀나 */
export const hitEndLogin = (w: number, h: number, x: number, y: number): boolean => {
  const r = spots(w, h, false).login;
  return r !== null && inRect(r, x, y);
};

/** 이때 뜨는 알림(보험 정산 · 훈련 스킬 등)은 제목 대신 경험치 막대 자리에 쌓는다 */
export const endToastTop = (w: number, h: number, signedIn: boolean): number => spots(w, h, signedIn).xp - 16;

/** 카드가 모두 들어가는 가장 큰 크기. 너무 많으면 좋은 것부터 보이고 나머지는 수만 적는다 */
function grid(n: number, r: Rect, small: boolean): { cw: number; ch: number; gap: number; cols: number; fits: number } {
  const gap = small ? 6 : 10;
  const min = small ? 50 : 62;
  for (let cw = small ? 76 : 112; cw >= min; cw -= 2) {
    const ch = Math.round(cw * 1.26);
    const cols = Math.max(1, Math.floor((r.w + gap) / (cw + gap)));
    const rows = Math.max(1, Math.floor((r.h + gap) / (ch + gap)));
    if (cols * rows >= n || cw - 2 < min) return { cw, ch, gap, cols, fits: cols * rows };
  }
  return { cw: min, ch: Math.round(min * 1.26), gap, cols: 1, fits: 1 };
}

// ---- 그리기 ----------------------------------------------------------------------------

const cl = (u: number): number => Math.max(0, Math.min(1, u));
const ease = (u: number): number => 1 - (1 - cl(u)) ** 3;
/** 살짝 넘쳤다 돌아오는 움직임 */
const pop = (u: number): number => 1 + 2.3 * (cl(u) - 1) ** 3 + 1.3 * (cl(u) - 1) ** 2;

export function drawRunEnd(ctx: Ctx, w: number, h: number, v: RunEndView): void {
  const P = planOf(v);
  const S = spots(w, h, v.signedIn || v.party !== undefined, (v.state.hero.pacts ?? []).length);
  const t = skipped === v.at ? 1e9 : v.now - v.at;
  const cx = w / 2;
  backdrop(ctx, w, h, P.dead, v, ease(t / 500));
  ctx.save();
  // 제목
  const a = ease(t / 420);
  ctx.globalAlpha = a;
  const size = S.small ? 27 : 46;
  const label = P.dead ? '사망' : '탈출 성공';
  const ty = S.title - (1 - a) * 14;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = a * 0.3;
  ctx.drawImage(glowDot(P.dead ? '#b02818' : '#d8953c', 0.02), cx - size * 7, ty + size * 0.5 - size * 2.4, size * 14, size * 4.8);
  ctx.restore();
  txt(ctx, label, cx, ty, size, P.dead ? '#ff8f7c' : '#ffe7b0', { align: 'center', bold: true, title: true, shadow: true, maxPx: size });
  const half = S.small ? 74 : 142;
  const line = Math.min(S.small ? 110 : 210, cx - half - 20) * a;
  for (const e of [-1, 1]) {
    ctx.fillStyle = P.dead ? '#a84a38' : T.bronze;
    const x = cx + e * half;
    ctx.fillRect(Math.min(x, x + e * line), ty + size * 0.62, line, 1);
    gem(ctx, x, ty + size * 0.62 + 0.5, S.small ? 3 : 4.5);
  }
  txt(ctx, fit(ctx, v.state.endReason, S.w, S.small ? 12 : 14.5), cx, S.reason, S.small ? 12 : 14.5, T.textSub, { align: 'center' });
  ctx.globalAlpha = 1;
  drawStats(ctx, cx, S, P, v, t);
  // 가져온 것
  const ta = ease((t - 520) / 300);
  if (ta > 0) {
    ctx.globalAlpha = ta;
    const head = P.dead
      ? P.cards.length === 0 && P.lost === 0
        ? '잃은 것이 없다'
        : `잃은 것 ${P.lost}개${P.kept > 0 ? ` · 지킨 것 ${P.kept}개` : ''}`
      : P.cards.length === 0
        ? '이번에는 빈손으로 돌아왔다 · 착용 장비는 그대로다'
        : `창고로 보낸 것 ${P.cards.length}개 · 착용 장비는 그대로다`;
    txt(ctx, fit(ctx, head, S.w, S.small ? 12.5 : 15, true), cx, S.label, S.small ? 12.5 : 15, P.dead ? T.dangerHi : T.goldHi, { align: 'center', bold: true });
    ctx.globalAlpha = 1;
  }
  drawCards(ctx, S, P, v, t);
  drawPactRow(ctx, S, v, ease((t - 640) / 360));
  if (v.xp !== null) drawXp(ctx, cx, S, v, v.xp, P, t);
  // 단추 (제목이 자리 잡은 뒤에 스며든다)
  ctx.globalAlpha = cl((t - 260) / 320);
  if (v.party === undefined) {
    if (!v.signedIn) txt(ctx, fit(ctx, GUEST_END_BANNER, S.w, S.small ? 11 : 12.5, true), cx, S.lobby.y - (S.small ? 17 : 23), S.small ? 11 : 12.5, '#ffb8a0', { align: 'center', bold: true });
    if (S.login !== null) button(ctx, S.login, 'Google로 기록 지키기', { kind: 'normal', size: 14 });
    button(ctx, S.lobby, t >= P.done ? (UI.touch ? '로비로' : '로비로 (R)') : '건너뛰기', { kind: 'primary', size: 16, title: true });
  } else txt(ctx, fit(ctx, v.party, S.w, S.small ? 11 : 13), cx, S.lobby.y - (S.small ? 17 : 23), S.small ? 11 : 13, T.textSub, { align: 'center' });
  ctx.restore();
  sounds(v, P, t);
}

/** 이 판에서 맺은 맹약 (v9.6): 그림 한 줄과 완성한 갈래의 이름. 누르면 목록이 열린다 */
let pactBox: Rect | null = null;
export const hitEndPacts = (x: number, y: number): boolean => pactBox !== null && inRect(pactBox, x, y);
function drawPactRow(ctx: Ctx, S: Spot, v: RunEndView, a: number): void {
  pactBox = null;
  const h = v.state.hero;
  const list = pactOrder(h);
  if (list.length === 0 || S.pacts.h === 0 || a <= 0) return;
  const d = S.small ? 24 : 34;
  const gap = S.small ? 5 : 7;
  const size = S.small ? 11.5 : 14;
  const done = (Object.keys(PACT_KINDS) as PactKind[]).filter((k) => fullPact(h, k));
  const head = `맹약 ${list.length}`;
  const tail = done.length > 0 ? `${done.map((k) => PACT_KINDS[k].name).join(' · ')} 완성` : '';
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = font(size, true, false, size);
  const hw = ctx.measureText(head).width + 10;
  const tw = tail === '' ? 0 : ctx.measureText(tail).width + 12;
  // 자리가 모자라면 그림을 줄인다
  const n = Math.max(1, Math.min(list.length, Math.floor((S.pacts.w - hw - tw - 24) / (d + gap))));
  const wide = hw + n * (d + gap) + tw;
  let x = S.pacts.x + (S.pacts.w - wide) / 2;
  const y = S.pacts.y;
  const my = y + d / 2;
  pactBox = { x: x - 10, y: y - 5, w: wide + 20, h: d + 10 };
  ctx.fillStyle = 'rgba(14,11,8,0.62)';
  roundRect(ctx, pactBox.x, pactBox.y, pactBox.w, pactBox.h, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(168,131,76,0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();
  txt(ctx, head, x, my + 0.5, size, T.textSub, { bold: true, baseline: 'middle', maxPx: size });
  x += hw;
  for (const id of list.slice(0, n)) {
    const kind = PACTS[id].kind;
    const full = fullPact(h, kind);
    const r = { x, y, w: d, h: d };
    drawPactIcon(ctx, id, r, d / 2);
    ctx.beginPath();
    ctx.arc(x + d / 2, my, d / 2, 0, Math.PI * 2);
    ctx.strokeStyle = full ? '#ffe9a8' : PACT_KINDS[kind].color;
    ctx.lineWidth = full ? 2.4 : 1.3;
    ctx.stroke();
    x += d + gap;
  }
  if (tail !== '') txt(ctx, tail, x + 5, my + 0.5, size, '#ffe9a8', { bold: true, baseline: 'middle', maxPx: size });
  ctx.restore();
}

/** 끝난 순간의 화면을 한 번 떠서 흐리게 깐다 (단추와 손이 비쳐 어수선하지 않게) */
let blur: { at: number; img: HTMLCanvasElement } | null = null;
function blurred(ctx: Ctx, at: number): HTMLCanvasElement {
  if (blur !== null && blur.at === at) return blur.img;
  const shrink = (src: CanvasImageSource, w: number, h: number): HTMLCanvasElement => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (g !== null) {
      g.imageSmoothingQuality = 'high';
      g.drawImage(src, 0, 0, w, h);
    }
    return c;
  };
  blur = { at, img: shrink(shrink(shrink(ctx.canvas, 192, 108), 64, 36), 24, 14) };
  return blur.img;
}

/** 흐린 던전 위의 어두운 막. 탈출하면 위에서 빛이 내리고, 쓰러지면 아래에서 붉은 기운이 오른다 */
function backdrop(ctx: Ctx, w: number, h: number, dead: boolean, v: RunEndView, a: number): void {
  const img = blurred(ctx, v.at);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  ctx.restore();
  ctx.fillStyle = dead ? `rgba(15,5,4,${0.74 * a})` : `rgba(10,8,8,${0.68 * a})`;
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const R = Math.max(w, h) * 0.9;
  ctx.globalAlpha = (dead ? 0.24 : 0.24) * a;
  ctx.drawImage(glowDot(dead ? '#a01c0c' : '#c8893a', 0.2), w / 2 - R, dead ? h - R * 0.5 : -R * 0.75, R * 2, R * 1.2);
  if (!dead) {
    // 빛줄기: 아주 천천히 돈다
    const turn = v.soft ? 0.3 : v.now / 26000;
    ctx.translate(w / 2, -h * 0.16);
    const beam = ctx.createRadialGradient(0, 0, h * 0.1, 0, 0, h * 1.15);
    beam.addColorStop(0, 'rgba(255,223,158,1)');
    beam.addColorStop(0.5, 'rgba(255,223,158,0.5)');
    beam.addColorStop(1, 'rgba(255,223,158,0)');
    ctx.fillStyle = beam;
    for (let i = 0; i < 11; i++) {
      const g = Math.PI / 2 + Math.sin(turn + i * 2.4) * 0.95;
      const wide = 0.035 + 0.03 * ((i * 37) % 10) / 10;
      const L = h * 1.15;
      ctx.globalAlpha = (0.044 + 0.022 * Math.sin(i * 1.7 + turn * 5)) * a;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(g - wide) * L, Math.sin(g - wide) * L);
      ctx.lineTo(Math.cos(g + wide) * L, Math.sin(g + wide) * L);
      ctx.fill();
    }
  }
  ctx.restore();
}

function gem(ctx: Ctx, x: number, y: number, s: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.lineTo(x + s, y);
  ctx.lineTo(x, y + s);
  ctx.lineTo(x - s, y);
  ctx.fill();
}

/** 이번 판의 기록: 숫자가 올라간다 */
function drawStats(ctx: Ctx, cx: number, S: Spot, P: Plan, v: RunEndView, t: number): void {
  const s = v.state;
  const kills = Object.values(s.kills).reduce((a, n) => a + (n ?? 0), 0);
  const rows: { name: string; n: number; unit: string; color: string }[] = [
    ...(P.gold > 0 ? [{ name: P.dead ? '잃은 금화' : '가져온 금화', n: P.gold, unit: 'G', color: P.dead ? '#e8a090' : '#ffdc7a' }] : []),
    { name: P.dead ? '잃은 가치' : '전리품 가치', n: P.value, unit: '', color: P.dead ? '#e8a090' : '#f2dfae' },
    { name: '처치', n: kills, unit: '마리', color: T.text },
    { name: '도달한 층', n: s.floor ?? 1, unit: '층', color: T.text },
  ];
  if (s.turn !== undefined) rows.push({ name: '걸린 시간', n: s.turn.n, unit: '턴', color: T.text });
  const each = Math.min(S.small ? 124 : 166, S.w / rows.length);
  const x0 = cx - (each * rows.length) / 2;
  const big = S.small ? 18 : 29;
  rows.forEach((r, i) => {
    const u = ease((t - 260 - i * 70) / 560);
    if (u <= 0) return;
    ctx.globalAlpha = cl(u * 1.6);
    const x = x0 + each * (i + 0.5);
    txt(ctx, `${Math.round(r.n * u).toLocaleString('ko-KR')}${r.unit}`, x, S.stats, big, r.color, { align: 'center', bold: true, title: true, maxPx: big });
    txt(ctx, r.name, x, S.stats + big * 1.24, S.small ? 10.5 : 12.5, T.textDim, { align: 'center' });
    if (i > 0) {
      ctx.fillStyle = 'rgba(168,131,76,0.28)';
      ctx.fillRect(x0 + each * i, S.stats + 4, 1, big * 1.7);
    }
  });
  ctx.globalAlpha = 1;
}

function drawCards(ctx: Ctx, S: Spot, P: Plan, v: RunEndView, t: number): void {
  if (P.cards.length === 0) return;
  const G = grid(P.cards.length, S.cards, S.small);
  const over = P.cards.length > G.fits;
  // 자리가 모자라면 흔한 것부터 접는다
  const list = over ? P.cards.slice(P.cards.length - (G.fits - 1)) : P.cards;
  const n = list.length + (over ? 1 : 0);
  const rows = Math.ceil(n / G.cols);
  const top = S.cards.y + Math.max(0, (S.cards.h - (rows * (G.ch + G.gap) - G.gap)) / 2) * 0.5;
  const at = (i: number): Rect => {
    const row = Math.floor(i / G.cols);
    const inRow = Math.min(G.cols, n - row * G.cols);
    const wide = inRow * (G.cw + G.gap) - G.gap;
    return { x: S.cards.x + (S.cards.w - wide) / 2 + (i % G.cols) * (G.cw + G.gap), y: top + row * (G.ch + G.gap), w: G.cw, h: G.ch };
  };
  if (over && t > FIRST) {
    const r = at(0);
    ctx.fillStyle = 'rgba(30,25,19,0.85)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(168,131,76,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    txt(ctx, `외 ${P.cards.length - list.length}개`, r.x + r.w / 2, r.y + r.h / 2, S.small ? 13 : 15, T.textSub, { align: 'center', baseline: 'middle', bold: true });
  }
  list.forEach((c, i) => {
    const q = t - c.t;
    if (q >= 0) drawCard(ctx, at(i + (over ? 1 : 0)), c, q, P.dead, S.small, v);
  });
}

function drawCard(ctx: Ctx, r: Rect, c: Card, q: number, dead: boolean, small: boolean, v: RunEndView): void {
  const gone = dead && !c.kept;
  const color = RARITY_COLOR[c.item.rarity];
  const level = rank(c.item);
  const fine = !gone && level >= RARITIES.indexOf('rare');
  const top = !gone && level >= RARITIES.indexOf('legendary');
  const u = cl(q / (top ? 420 : 260));
  const mx = r.x + r.w / 2;
  const my = r.y + r.h / 2;
  ctx.save();
  ctx.translate(mx, my);
  const k = v.soft ? 1 : 0.55 + 0.45 * pop(u);
  ctx.scale(k, k);
  ctx.translate(-mx, -my);
  ctx.globalAlpha = ease(u * 1.5);
  // 뒤에서 번지는 등급의 빛
  if (fine) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= (top ? 0.42 : 0.26) + (v.soft ? 0 : 0.05 * Math.sin(v.now / 700 + r.x)) + (top ? 0.4 * Math.exp(-q / 380) : 0);
    const s = r.h * (top ? 1.02 : 0.86);
    ctx.drawImage(glowDot(color, 0.25), mx - s, my - s, s * 2, s * 2);
    if (top && !v.soft && q < 1500) {
      // 좋은 것이 나올 때만 도는 빛살
      ctx.translate(mx, my);
      ctx.rotate(q / 1400);
      const far = r.h * 1.5;
      const ray = ctx.createRadialGradient(0, 0, r.h * 0.3, 0, 0, far);
      ray.addColorStop(0, `${color}b0`);
      ray.addColorStop(0.45, `${color}38`);
      ray.addColorStop(1, `${color}00`);
      ctx.fillStyle = ray;
      ctx.globalAlpha = 0.5 * cl(q / 120) * cl((1500 - q) / 800);
      for (let i = 0; i < 14; i++) {
        ctx.rotate((Math.PI * 2) / 14);
        const wide = far * (i % 2 === 0 ? 0.075 : 0.04);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-wide, -far * (i % 2 === 0 ? 1 : 0.78));
        ctx.lineTo(wide, -far * (i % 2 === 0 ? 1 : 0.78));
        ctx.fill();
      }
    }
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, r.x + 1, r.y + 3, r.w, r.h, 5);
  ctx.fill();
  ctx.fillStyle = gradV(ctx, r.y, r.h, '#342b20', '#15110c');
  roundRect(ctx, r.x, r.y, r.w, r.h, 5);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.globalAlpha *= gone ? 0.12 : 0.34;
  ctx.drawImage(glowDot(color, 0.15), r.x - r.w * 0.15, r.y + r.h * 0.02, r.w * 1.3, r.h * 0.86);
  ctx.restore();
  const px = small ? 10 : Math.min(13, r.w * 0.128);
  // 등급은 테두리 빛깔로, 개수는 모서리에 따로 보이니 이름만 적는다. 한 줄에 안 들어가면 띄어쓰기에서 두 줄로 나눈다
  const title = itemTitle(c.item).replace(/^\[[^\]]*\]\s*/, '').replace(/\s*×\d+$/, '');
  const whole = fit(ctx, title, r.w - 3, px, true, false, px + 2);
  const gap = title.lastIndexOf(' ');
  const lines = whole === title || gap < 0 ? [whole] : [title.slice(0, gap), title.slice(gap + 1)].map((l) => fit(ctx, l, r.w - 3, px, true, false, px + 2));
  const step = px + (small ? 2.5 : 3.5);
  const name = (small ? 15 : Math.max(19, r.h * 0.19)) + (lines.length - 1) * step;
  if (gone) ctx.globalAlpha *= 0.5;
  const box = { x: r.x + 4, y: r.y + 4, w: r.w - 8, h: r.h - name - 6 };
  drawItemIcon(ctx, box, c.item.baseId, false, small ? 1 : 3, c.item.artifactId);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(r.x + 1, r.y + r.h - name - 1, r.w - 2, name);
  lines.forEach((l, i) => txt(ctx, l, mx, r.y + r.h - name / 2 - 0.5 + (i - (lines.length - 1) / 2) * step, px, color, { align: 'center', baseline: 'middle', bold: true, maxPx: px + 2 }));
  if ((c.item.count ?? 1) > 1) txt(ctx, `×${c.item.count}`, r.x + r.w - 5, r.y + 4, px + 0.5, T.text, { align: 'right', bold: true, shadow: true, maxPx: px + 3 });
  ctx.strokeStyle = gone ? '#6e3328' : color;
  ctx.lineWidth = fine ? 2 : 1.2;
  roundRect(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 5);
  ctx.stroke();
  if (c.kept) {
    // 쓰러졌지만 지킨 것
    const wide = small ? 26 : 32;
    ctx.fillStyle = '#5a3c9a';
    roundRect(ctx, r.x + 3, r.y + 3, wide, small ? 14 : 18, 3);
    ctx.fill();
    txt(ctx, '지킴', r.x + 3 + wide / 2, r.y + (small ? 10 : 12), small ? 9 : 11, '#efe4ff', { align: 'center', baseline: 'middle', bold: true, maxPx: 11 });
  }
  if (top && u >= 1 && !v.soft) drawRarityFx(ctx, r, c.item.rarity, v.now);
  // 나타나는 순간 그 카드만 잠깐 밝다
  if (!v.soft && !gone && q < 240) {
    ctx.globalAlpha = 0.5 * (1 - q / 240);
    ctx.fillStyle = '#fff4dc';
    roundRect(ctx, r.x, r.y, r.w, r.h, 5);
    ctx.fill();
  }
  ctx.restore();
}

/** 경험치 막대: 레벨이 오르면 한 번 가득 차고 다음 칸부터 다시 찬다 */
function drawXp(ctx: Ctx, cx: number, S: Spot, v: RunEndView, xp: RunXpView, P: Plan, t: number): void {
  const q = t - P.shown;
  const a = ease((t - P.shown + 260) / 300);
  if (a <= 0) return;
  ctx.globalAlpha = a;
  const pos = (l: Level): number => l.level + (l.need > 0 ? l.into / l.need : 0);
  const end = pos(xp.to);
  const cur = pos(xp.from) + (end - pos(xp.from)) * ease(q / 850);
  const lv = Math.min(xp.to.level, Math.floor(cur + 1e-6));
  const full = xp.to.need === 0 && lv === xp.to.level;
  const bw = Math.min(S.w, S.small ? 430 : 520);
  const x = cx - bw / 2;
  const size = S.small ? 12.5 : 15;
  const y = S.xp;
  const up = lv > xp.from.level;
  const who = v.state.hero.adv?.name ?? CLASSES[v.state.hero.classId].name;
  const gain = `+${Math.round(xp.gained * ease(q / 850)).toLocaleString('ko-KR')} 경험치`;
  ctx.font = font(size, true);
  const gw = ctx.measureText(gain).width;
  txt(ctx, fit(ctx, `${who}  Lv ${lv}${up ? '  레벨 업!' : ''}`, bw - gw - 12, size, true), x, y, size, up ? '#ffe27a' : T.text, { bold: true });
  txt(ctx, gain, x + bw, y, size, T.goldHi, { align: 'right', bold: true });
  const by = y + (S.small ? 17 : 24);
  const bh = S.small ? 7 : 10;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, x, by, bw, bh, bh / 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(168,131,76,0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // 레벨이 오르는 순간 막대 둘레가 한 번 환해진다
  if (up) {
    const since = 850 * (1 - Math.cbrt(Math.max(0, 1 - (xp.from.level + 1 - pos(xp.from)) / Math.max(1e-6, end - pos(xp.from)))));
    const g = cl(1 - (q - since) / 900);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a * (0.16 + 0.5 * g);
    ctx.drawImage(glowDot('#ffc24a', 0.1), x - bw * 0.1, by - bh * 4, bw * 1.2, bh * 9);
    ctx.restore();
  }
  const f = full ? 1 : cl(cur - lv);
  if (f > 0.004) {
    ctx.fillStyle = gradV(ctx, by, bh, '#ffe08a', '#b87a24');
    roundRect(ctx, x + 1, by + 1, Math.max(bh - 2, (bw - 2) * f), bh - 2, (bh - 2) / 2);
    ctx.fill();
  }
  // 아래 한 줄: 덧붙는 소식
  const tags = [P.dead ? '사망: 경험치 절반' : '탈출 보너스 +20%'];
  if (xp.boosted) tags.push('일일 보너스 +50%');
  if (xp.guestCapped === true) tags.push(`게스트는 Lv ${GUEST_MAX_LEVEL}까지`);
  else if (xp.unlocked.length > 0) tags.push(`새로 열림: ${xp.unlocked.join(' · ')}`);
  if (xp.news !== undefined && xp.news !== '') tags.push(xp.news);
  const px = S.small ? 11 : 13;
  txt(ctx, fit(ctx, tags.join('  ·  '), S.w, px), cx, by + bh + (S.small ? 3 : 7), px, xp.unlocked.length > 0 || (xp.news ?? '') !== '' ? '#cfe8a8' : T.textDim, { align: 'center' });
  ctx.globalAlpha = 1;
}

/** 카드가 나올 때마다 소리. 좋은 것은 다른 소리가 난다 */
function sounds(v: RunEndView, P: Plan, t: number): void {
  if (heardAt !== v.at) {
    heardAt = v.at;
    heard = 0;
  }
  if (skipped === v.at) {
    heard = P.cards.length + 1;
    return;
  }
  while (heard < P.cards.length && t >= P.cards[heard].t) {
    const c = P.cards[heard++];
    const r = rank(c.item);
    const name: Sfx = P.dead ? (c.kept ? 'ready' : 'tap') : r >= RARITIES.indexOf('legendary') ? 'extra' : r >= RARITIES.indexOf('uncommon') ? 'item' : 'tap';
    sfx(name);
  }
  if (heard === P.cards.length && v.xp !== null && t >= P.shown) {
    heard++;
    sfx('ready');
  }
}
