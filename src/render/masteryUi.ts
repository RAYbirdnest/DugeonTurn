// 마스터리 그물망 창 (v10.0). 왼쪽은 그물망(끌어서 옮기고, 길 이름이나 휠로 크게 본다), 오른쪽은 고른 칸의 설명과 단추.
import { gainText, LINKS, MASTERY_KEYS, type Gain, type MasteryMods, type MasteryNode, type MasterySave, masteryUsed, nodeOf, NODES, rankOf, reachable, WAY_INFO, type WayId, WAYS } from '../sim/mastery';
import { josa } from '../sim/josa';
import { inRect, type Rect, UI } from './layout';
import { button, fit, font, panel, roundRect, T, txt, wrap } from './theme';

type Ctx = CanvasRenderingContext2D;

export interface MasteryView {
  name: string;
  level: number;
  points: number;
  save: MasterySave | undefined;
  /** 지금 무기로 켜진 힘 */
  mods: MasteryMods | undefined;
  /** 지금 든 무기의 길 */
  held: WayId | null;
  /** 창을 연 뒤 바뀐 것이 있다 (무르기) */
  changed: boolean;
  resetCost: number;
  gold: number;
}

interface Layout {
  s: number;
  panel: Rect;
  web: Rect;
  side: Rect;
  one: Rect;
  all: Rect;
  undo: Rect;
  reset: Rect;
  close: Rect;
  whole: Rect;
}

/** 보는 자리: 확대 · 가운데에서 벗어난 만큼 (그물망 반지름이 1) */
const cam = { z: 1, x: 0, y: 0 };
const goal = { z: 1, x: 0, y: 0 };
let sel = '';
let drag: { x: number; y: number; cx: number; cy: number; moved: boolean } | null = null;
const BIG = 2.3;

export function masteryLayout(w: number, h: number): Layout {
  const c = UI.compact;
  const s = c ? 1 : Math.max(0.85, Math.min(1.25, Math.min(w / 1280, h / 720)));
  const m = c ? 4 : 14 * s;
  const P = { x: m, y: m, w: w - m * 2, h: h - m * 2 };
  const pad = c ? 8 : 14 * s;
  const sw = c ? Math.min(286, P.w * 0.37) : Math.min(380 * s, P.w * 0.34);
  const side = { x: P.x + P.w - pad - sw, y: P.y + pad, w: sw, h: P.h - pad * 2 };
  const web = { x: P.x + pad, y: P.y + pad, w: side.x - P.x - pad * 2, h: P.h - pad * 2 };
  const bh = c ? 34 : 38 * s;
  const g = c ? 6 : 8 * s;
  const bw = (sw - g) / 2;
  const by = side.y + side.h - bh;
  const close = { x: side.x + bw + g, y: by, w: bw, h: bh };
  const reset = { x: side.x, y: by, w: bw, h: bh };
  const all = { x: side.x + bw + g, y: by - bh - g, w: bw, h: bh };
  const one = { x: side.x, y: by - bh - g, w: bw, h: bh };
  const undo = { x: web.x + web.w - (c ? 76 : 96 * s), y: web.y, w: c ? 76 : 96 * s, h: c ? 30 : 32 * s };
  const whole = { x: web.x, y: web.y, w: c ? 84 : 104 * s, h: c ? 30 : 32 * s };
  return { s, panel: P, web, side, one, all, undo, reset, close, whole };
}

const angle = (w: number): number => -Math.PI / 2 + (w * Math.PI * 2) / WAYS.length;
const spot = (n: MasteryNode): [number, number] => {
  const a = angle(WAYS.indexOf(n.way)) + n.a;
  return [Math.cos(a) * n.r, Math.sin(a) * n.r];
};
const SPOTS = new Map(NODES.map((n) => [n.id, spot(n)]));
const LABEL = 1.13;

function project(L: Layout): { R: number; at: (x: number, y: number) => [number, number] } {
  const R = (Math.min(L.web.w, L.web.h) / 2 - (UI.compact ? 12 : 18 * L.s)) / 1.16 * cam.z;
  const cx = L.web.x + L.web.w / 2 - cam.x * R;
  const cy = L.web.y + L.web.h / 2 - cam.y * R;
  return { R, at: (x, y) => [cx + x * R, cy + y * R] };
}
const sizeOf = (n: MasteryNode, R: number): number => {
  const k = Math.min(R, UI.compact ? 420 : 760);
  return k * (n.key !== undefined ? 0.052 : n.index === 0 ? 0.042 : 0.032);
};

export function openMastery(way: WayId | null): void {
  sel = way !== null ? `${way}0` : 'lf0';
  cam.z = goal.z = 1;
  cam.x = cam.y = goal.x = goal.y = 0;
  drag = null;
}
function focusWay(w: number): void {
  goal.z = BIG;
  goal.x = Math.cos(angle(w)) * 0.66;
  goal.y = Math.sin(angle(w)) * 0.66;
  sel = nodeOf(sel)?.way === WAYS[w] ? sel : `${WAYS[w]}0`;
}

/** 작은 칸 여러 단계의 힘 */
const powerText = (n: MasteryNode, rank: number): string => (n.gain !== undefined && n.per !== undefined ? gainText(n.gain, n.per * rank) : (n.desc ?? ''));

function diamond(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r, y);
  ctx.closePath();
}

function drawWeb(ctx: Ctx, L: Layout, v: MasteryView, now: number, soft: boolean): void {
  const { R, at } = project(L);
  const left = v.points - masteryUsed(v.save);
  ctx.save();
  ctx.beginPath();
  ctx.rect(L.web.x, L.web.y, L.web.w, L.web.h);
  ctx.clip();
  const [ox, oy] = at(0, 0);
  // 뒤에 깔린 고리
  ctx.strokeStyle = 'rgba(190,150,86,0.1)';
  ctx.lineWidth = 1;
  for (const r of [0.3, 0.64, 0.98]) {
    ctx.beginPath();
    ctx.arc(ox, oy, r * R, 0, Math.PI * 2);
    ctx.stroke();
  }
  const has = (id: string): boolean => id === 'c' || rankOf(v.save, id) > 0;
  for (const [a, b] of LINKS) {
    const [ax, ay] = at(...(a === 'c' ? ([0, 0] as [number, number]) : (SPOTS.get(a) ?? [0, 0])));
    const [bx, by] = at(...(SPOTS.get(b) ?? [0, 0]));
    const on = has(a) && has(b);
    const half = has(a) || has(b);
    ctx.strokeStyle = on ? '#f0c060' : half ? 'rgba(220,180,110,0.5)' : 'rgba(150,130,104,0.24)';
    ctx.lineWidth = on ? Math.max(2, R * 0.009) : 1.2;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
  // 가운데
  const cr = R * 0.05;
  ctx.fillStyle = '#2a2117';
  ctx.beginPath();
  ctx.arc(ox, oy, cr, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f0c060';
  ctx.lineWidth = 2;
  ctx.stroke();
  txt(ctx, String(left), ox, oy + 1, UI.compact ? 11 : 13 * L.s, left > 0 ? '#c8f5b0' : '#d8c8a4', { bold: true, align: 'center', baseline: 'middle', maxPx: cr * 1.5 });
  const named = cam.z > 1.7;
  for (const n of NODES) {
    const [x, y] = at(...(SPOTS.get(n.id) ?? [0, 0]));
    const r = sizeOf(n, R);
    if (x < L.web.x - 60 || x > L.web.x + L.web.w + 60 || y < L.web.y - 60 || y > L.web.y + L.web.h + 60) continue;
    const info = WAY_INFO[n.way];
    const rank = rankOf(v.save, n.id);
    const open = rank > 0 || reachable(v.save, n.id);
    const can = open && rank < n.max && left >= n.cost;
    const live = info.family === null || n.way === v.held;
    const on = n.key !== undefined && v.save?.k.includes(n.key) === true;
    if (n.key !== undefined) diamond(ctx, x, y, r);
    else {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
    }
    ctx.fillStyle = rank > 0 ? '#3a2c18' : '#17120d';
    ctx.fill();
    // 찍은 만큼 차오른다
    if (rank > 0) {
      ctx.save();
      ctx.clip();
      ctx.globalAlpha = live ? 1 : 0.5;
      ctx.fillStyle = info.color;
      const k = rank / n.max;
      ctx.fillRect(x - r, y + r - 2 * r * k, r * 2, 2 * r * k);
      ctx.restore();
      if (n.key !== undefined) diamond(ctx, x, y, r);
      else {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
    }
    ctx.strokeStyle = on ? '#fff2c8' : rank > 0 ? '#f0c060' : can ? '#9fe08a' : open ? '#c8a468' : 'rgba(150,130,104,0.5)';
    ctx.lineWidth = on ? 3 : rank > 0 || can ? 2 : 1.2;
    ctx.stroke();
    if (sel === n.id) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r + 5 + (soft ? 0 : Math.sin(now / 260) * 1.2), 0, Math.PI * 2);
      ctx.stroke();
    }
    if (named) {
      const size = UI.compact ? 10 : 11.5 * L.s;
      if (n.key === undefined) txt(ctx, `${rank}/${n.max}`, x, y + 0.5, size, rank > 0 ? '#1a130a' : '#cbb994', { bold: true, align: 'center', baseline: 'middle', maxPx: r * 0.95 });
      ctx.font = font(size, true);
      const nw = ctx.measureText(n.name).width + 8;
      ctx.fillStyle = 'rgba(10,8,6,0.78)';
      roundRect(ctx, x - nw / 2, y + r + 1, nw, size + 6, 3);
      ctx.fill();
      txt(ctx, n.name, x, y + r + 3, size, rank > 0 ? '#fff0cc' : open ? '#d8c8a4' : '#8d8068', { bold: true, align: 'center', shadow: true });
    }
  }
  // 길 이름
  WAYS.forEach((id, w) => {
    const [x, y] = at(Math.cos(angle(w)) * LABEL, Math.sin(angle(w)) * LABEL);
    const live = WAY_INFO[id].family === null || id === v.held;
    txt(ctx, WAY_INFO[id].name, x, y, UI.compact ? 13 : 16 * L.s, live ? WAY_INFO[id].color : '#8a7f6c', { bold: true, title: true, align: 'center', baseline: 'middle', shadow: true });
  });
  ctx.restore();
}

const ORDER: readonly Gain[] = ['dmg', 'skill', 'sore', 'full', 'low', 'sneak', 'boss', 'burst', 'crit', 'counter', 'poise', 'judge', 'block', 'evade', 'hp', 'cut', 'kill', 'potion', 'resist', 'rest', 'trap', 'xp', 'gold', 'loot', 'luck', 'book'];

function drawSide(ctx: Ctx, L: Layout, v: MasteryView): void {
  const c = UI.compact;
  const s = L.s;
  const S = L.side;
  const used = masteryUsed(v.save);
  const left = v.points - used;
  const big = c ? 15 : 19 * s;
  const mid = c ? 12 : 13.5 * s;
  const small = c ? 11 : 12 * s;
  let y = S.y;
  txt(ctx, '마스터리', S.x, y, big, T.goldHi, { bold: true, title: true, shadow: true });
  txt(ctx, `${v.name} Lv ${v.level}`, S.x + S.w, y + (c ? 2 : 5 * s), small, T.textSub, { bold: true, align: 'right' });
  y += c ? 21 : 29 * s;
  txt(ctx, v.points === 0 ? '레벨 31부터 한 레벨마다 1점을 받는다' : `남은 점수 ${left} · 쓴 점수 ${used}`, S.x, y, mid, left > 0 ? '#9fe08a' : T.text, { bold: true });
  y += c ? 18 : 24 * s;
  const n = nodeOf(sel);
  const boxH = c ? 112 : 176 * s;
  if (n !== undefined) {
    const info = WAY_INFO[n.way];
    const rank = rankOf(v.save, n.id);
    panel(ctx, { x: S.x, y, w: S.w, h: boxH }, { tone: 'raised', accent: info.color });
    const px = S.x + (c ? 8 : 12 * s);
    const pw = S.w - (c ? 16 : 24 * s);
    let ty = y + (c ? 7 : 11 * s);
    const tag = n.key !== undefined ? `핵심 칸 · ${n.cost}점` : `${rank}/${n.max}단계`;
    txt(ctx, tag, px + pw, ty + (c ? 1 : 2 * s), small, T.textSub, { bold: true, align: 'right' });
    ctx.font = font(small, true);
    txt(ctx, fit(ctx, n.name, pw - ctx.measureText(tag).width - 10, c ? 14 : 16.5 * s, true, true), px, ty, c ? 14 : 16.5 * s, info.color, { bold: true, title: true });
    ty += c ? 20 : 27 * s;
    const line = (t: string, color: string, max = 3): void => {
      for (const q of wrap(ctx, t, pw, mid).slice(0, max)) {
        txt(ctx, q, px, ty, mid, color);
        ty += c ? 15 : 19 * s;
      }
    };
    if (n.key !== undefined) {
      const on = v.save?.k.includes(n.key) === true;
      line(n.desc ?? '', T.text, c ? 3 : 4);
      if (rank > 0) line(on ? `켜져 있다 (${v.save?.k.length ?? 0}/${MASTERY_KEYS})` : `꺼져 있다. 핵심 칸은 ${MASTERY_KEYS}개까지 켠다`, on ? '#9fe08a' : '#ffb870', 1);
    } else {
      line(rank > 0 ? `지금: ${powerText(n, rank)}` : `한 단계: ${powerText(n, 1)}`, T.text, 2);
      if (rank < n.max) line(`${rank > 0 ? `다음: ${powerText(n, rank + 1)} · ` : ''}끝까지: ${powerText(n, n.max)}`, T.textSub, 2);
    }
    if (rank === 0 && !reachable(v.save, n.id)) line('이어진 칸을 먼저 찍어야 한다', '#ff9a86', 1);
    else if (info.family !== null && n.way !== v.held) line(info.desc, '#ffb870', 1);
    const can = (rank > 0 || reachable(v.save, n.id)) && rank < n.max && left >= n.cost;
    if (n.key !== undefined && rank > 0) {
      const on = v.save?.k.includes(n.key) === true;
      button(ctx, { ...L.one, w: S.w }, on ? '끄기' : '켜기', { s, size: 13, kind: on ? 'normal' : 'ok', disabled: !on && (v.save?.k.length ?? 0) >= MASTERY_KEYS });
    } else {
      button(ctx, L.one, n.key !== undefined ? `찍기 (${n.cost}점)` : '1점 찍기', { s, size: 13, kind: can ? 'ok' : 'normal', disabled: !can });
      button(ctx, L.all, n.key !== undefined ? '핵심 칸' : `끝까지 (${Math.max(0, Math.min(n.max - rank, left))}점)`, { s, size: 13, disabled: !can || n.key !== undefined });
    }
  }
  y += boxH + (c ? 7 : 12 * s);
  // 지금 켜진 힘
  const bottom = L.one.y - (c ? 4 : 8 * s);
  txt(ctx, v.held !== null ? `지금 켜진 힘 (${josa(WAY_INFO[v.held].name, '을', '를')} 들었을 때)` : '지금 켜진 힘', S.x, y, small, T.gold, { bold: true });
  y += c ? 16 : 20 * s;
  const list = [...(v.mods?.k ?? []).map((k) => NODES.find((q) => q.key === k)?.name ?? ''), ...ORDER.filter((g) => (v.mods?.g[g] ?? 0) > 0).map((g) => gainText(g, v.mods?.g[g] ?? 0))].filter((t) => t !== '');
  const lh = c ? 14 : 17 * s;
  if (list.length === 0) txt(ctx, '아직 찍은 칸이 없다', S.x, y, small, T.textDim);
  else {
    const room = Math.max(1, Math.floor((bottom - y) / lh));
    // 자리가 넉넉하면 한 줄에 하나씩, 모자라면 이어 적는다
    const lines = list.length <= room ? list : wrap(ctx, list.join(' · '), S.w, small);
    lines.slice(0, room).forEach((t, i) => txt(ctx, i === room - 1 && lines.length > room ? fit(ctx, `${t} …`, S.w, small) : t, S.x, y + i * lh, small, T.text));
  }
  button(ctx, L.reset, v.resetCost > 0 ? `모두 되돌리기 (${v.resetCost}G)` : '모두 되돌리기 (무료)', { s, size: 11.5, kind: 'danger', disabled: used === 0 });
  button(ctx, L.close, '닫기', { s, size: 13, kind: 'primary' });
}

export function drawMastery(ctx: Ctx, w: number, h: number, v: MasteryView, now: number, soft: boolean): void {
  const L = masteryLayout(w, h);
  // 보는 자리를 부드럽게 옮긴다
  if (drag === null) for (const k of ['z', 'x', 'y'] as const) cam[k] = soft || Math.abs(goal[k] - cam[k]) < 0.002 ? goal[k] : cam[k] + (goal[k] - cam[k]) * 0.2;
  ctx.fillStyle = 'rgba(0,0,0,0.78)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, L.panel, { tone: 'raised', accent: T.goldHi });
  ctx.fillStyle = 'rgba(8,6,5,0.72)';
  roundRect(ctx, L.web.x, L.web.y, L.web.w, L.web.h, 8);
  ctx.fill();
  drawWeb(ctx, L, v, now, soft);
  drawSide(ctx, L, v);
  button(ctx, L.whole, goal.z > 1.2 ? '전체 보기' : '크게 보기', { s: L.s, size: 11.5 });
  if (v.changed) button(ctx, L.undo, '무르기', { s: L.s, size: 11.5 });
  if (goal.z <= 1.2) txt(ctx, UI.touch ? '길 이름을 누르면 크게 보인다 · 끌어서 옮기기' : '칸을 눌러 고르고, 한 번 더 누르면 찍는다 · 휠로 크게 · 끌어서 옮기기', L.web.x + 8, L.web.y + L.web.h - (UI.compact ? 16 : 22 * L.s), UI.compact ? 10.5 : 11.5 * L.s, T.textDim);
}

export type MasteryHit = { kind: 'one' | 'all' | 'key' | 'undo' | 'reset' | 'close' | 'none' } | { kind: 'again'; id: string };
export const masterySel = (): string => sel;

/** 눌렀다: 단추면 바로, 그물망이면 끌기를 기다린다 */
export function masteryDown(w: number, h: number, x: number, y: number, v: MasteryView): MasteryHit {
  const L = masteryLayout(w, h);
  const n = nodeOf(sel);
  const owned = n?.key !== undefined && rankOf(v.save, n.id) > 0;
  if (inRect(L.close, x, y)) return { kind: 'close' };
  if (inRect(L.reset, x, y)) return { kind: 'reset' };
  if (owned && inRect({ ...L.one, w: L.side.w }, x, y)) return { kind: 'key' };
  if (inRect(L.one, x, y)) return { kind: 'one' };
  if (inRect(L.all, x, y)) return { kind: 'all' };
  if (v.changed && inRect(L.undo, x, y)) return { kind: 'undo' };
  if (inRect(L.whole, x, y)) {
    if (goal.z > 1.2) goal.z = 1, goal.x = goal.y = 0;
    else focusWay(Math.max(0, WAYS.indexOf(n?.way ?? 'sw')));
    return { kind: 'none' };
  }
  if (inRect(L.web, x, y)) drag = { x, y, cx: cam.x, cy: cam.y, moved: false };
  return { kind: 'none' };
}
export function masteryMove(w: number, h: number, x: number, y: number): void {
  if (drag === null) return;
  if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) < 8) return;
  drag.moved = true;
  const { R } = project(masteryLayout(w, h));
  const cl = (n: number): number => Math.max(-1.1, Math.min(1.1, n));
  cam.x = goal.x = cl(drag.cx - (x - drag.x) / R);
  cam.y = goal.y = cl(drag.cy - (y - drag.y) / R);
}
/** 손을 뗐다: 끌지 않았으면 가장 가까운 칸을 고른다. 이미 고른 칸이면 again */
export function masteryUp(w: number, h: number, x: number, y: number): MasteryHit {
  const was = drag;
  drag = null;
  if (was === null || was.moved) return { kind: 'none' };
  const L = masteryLayout(w, h);
  const { R, at } = project(L);
  let best = '';
  let low = UI.touch ? 24 : 18;
  for (const n of NODES) {
    const [nx, ny] = at(...(SPOTS.get(n.id) ?? [0, 0]));
    const d = Math.hypot(nx - x, ny - y) - sizeOf(n, R);
    if (d < low) {
      low = d;
      best = n.id;
    }
  }
  const label = WAYS.findIndex((_, i) => {
    const [lx, ly] = at(Math.cos(angle(i)) * LABEL, Math.sin(angle(i)) * LABEL);
    return Math.hypot(lx - x, ly - y) < 28;
  });
  if (label >= 0 && low > 4) {
    focusWay(label);
    return { kind: 'none' };
  }
  if (best === '') return { kind: 'none' };
  if (best === sel) return { kind: 'again', id: best };
  sel = best;
  return { kind: 'none' };
}
export function masteryWheel(dy: number): void {
  goal.z = Math.max(1, Math.min(3, goal.z * (dy < 0 ? 1.18 : 1 / 1.18)));
  if (goal.z === 1) goal.x = goal.y = 0;
}
