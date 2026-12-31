// 다크 판타지 UI 테마와 공통 위젯. 모든 화면이 같은 패널·버튼·탭·칩을 써서 한 결로 보이게 한다.
// 그을린 석재 바탕 + 청동 테두리 + 금빛 강조. 제목은 명조 계열(Gowun Batang), 본문은 고딕.
//
// 피드백 (그리기 함수가 스스로 처리한다)
//   · 마우스를 올리면 테두리가 밝아지고 빛이 돈다 (PC), 손가락 커서로 바뀐다
//   · 누르는 동안 버튼이 눌려 들어가고, 누른 자리에서 물결이 퍼진다
//   · 실패하면 마지막으로 누른 버튼이 흔들리고, 결과 알림(토스트)이 위에 잠깐 뜬다
//   · 휴대폰(안드로이드)은 버튼을 누를 때·성공·실패에 짧게 진동한다
import { fixJosa } from '../sim/josa';
import { FONT, fontPx, inRect, UI, type Rect } from './layout';

export const T = {
  bg: '#0b0907',
  ink: '#080605',
  rim: '#4d3c29',
  bronze: '#a8834c',
  gold: '#e0b75a',
  goldHi: '#f6dc96',
  text: '#ece0c2',
  textSub: '#c9bb98',
  // 2026-12-13 QA: 회색 글씨가 잘 안 읽힌다 → 조금 밝게 (예전 #978a6f · #665c4b)
  textDim: '#b0a283',
  textFaint: '#8a7f68',
  ok: '#8fd06a',
  danger: '#e0624a',
  dangerHi: '#ffb6a2',
  info: '#8fb8e6',
  arcane: '#b9a0ff',
  blood: '#8a1c12',
} as const;

/** 제목·탭·큰 버튼용 명조 글꼴 (안 불러와졌으면 바탕체·기본 명조로) */
export const TITLE_FONT = '"Gowun Batang", "Nanum Myeongjo", "Batang", "AppleMyungjo", serif';

export function font(size: number, bold = false, title = false, maxPx?: number): string {
  return `${bold ? 'bold ' : ''}${fontPx(size, maxPx)}px ${title ? TITLE_FONT : FONT}`;
}

export interface TextOpts {
  align?: CanvasTextAlign;
  bold?: boolean;
  baseline?: CanvasTextBaseline;
  /** 명조 글꼴 */
  title?: boolean;
  /** 글자 밑 그림자 (밝은 바탕 위에서 읽히게) */
  shadow?: boolean;
  /** 글자 크기 옵션이 커도 넘지 않을 최대 픽셀 (고정 칸 안 넘침 방지) */
  maxPx?: number;
}

export function txt(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, size: number, color: string, o: TextOpts = {}): void {
  ctx.font = font(size, o.bold === true, o.title === true, o.maxPx);
  ctx.textAlign = o.align ?? 'left';
  ctx.textBaseline = o.baseline ?? 'top';
  if (o.shadow === true) {
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillText(str, x + 1, y + 1.5);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

/** 색이 다른 조각을 한 줄로 이어 쓴다 (넘치면 뒤를 …로 자른다). 쓴 폭을 돌려준다 */
export interface Seg {
  t: string;
  c: string;
  bold?: boolean;
}
export function richText(ctx: CanvasRenderingContext2D, segs: readonly Seg[], x: number, y: number, size: number, o: { align?: 'left' | 'center' | 'right'; maxW?: number; baseline?: CanvasTextBaseline; shadow?: boolean; maxPx?: number } = {}): number {
  const widths = segs.map((g) => {
    ctx.font = font(size, g.bold === true, false, o.maxPx);
    return ctx.measureText(g.t).width;
  });
  const total = widths.reduce((a, b) => a + b, 0);
  const maxW = o.maxW ?? Infinity;
  const shown = Math.min(total, maxW);
  let cx = o.align === 'center' ? x - shown / 2 : o.align === 'right' ? x - shown : x;
  let used = 0;
  for (let i = 0; i < segs.length; i++) {
    const g = segs[i];
    const left = maxW - used;
    if (left <= 4) break;
    const str = widths[i] <= left ? g.t : fit(ctx, g.t, left, size, g.bold === true, false, o.maxPx);
    txt(ctx, str, cx, y, size, g.c, { bold: g.bold, baseline: o.baseline, shadow: o.shadow, maxPx: o.maxPx });
    ctx.font = font(size, g.bold === true, false, o.maxPx);
    const w = ctx.measureText(str).width;
    cx += w;
    used += w;
    if (str !== g.t) break;
  }
  return used;
}

/**
 * 아이템 정보처럼 줄 수가 들쭉날쭉한 글 묶음을 칸 안에 겹치지 않게 그린다.
 * 실제 픽셀 크기(fontPx) 기준으로 1~3열·축소(최소 9px)를 고르고, 영역 안으로 잘라 넘침을 막는다.
 */
export function drawLineBlock(
  ctx: CanvasRenderingContext2D,
  lines: readonly string[],
  box: { x: number; y: number; w: number; h: number },
  size: number,
  colors: { first: string; rest: string; star?: string; tail?: number; tailColor?: string; boldFirst?: boolean; boldRest?: boolean },
): void {
  if (lines.length === 0 || box.h <= 0 || box.w <= 0) return;
  const [first, ...rest] = lines;
  const startPx = fontPx(size);
  const minPx = Math.min(startPx, 8);
  const boldFirst = colors.boldFirst === true;
  const boldRest = colors.boldRest === true;
  const tail = colors.tail ?? 0;
  const gap = 10;
  const halfW = (box.w - gap) / 2;

  type PlacedLine = { text: string; x: number; y: number; w: number; color: string; bold: boolean };
  const buildPlan = (px: number, allowTwoCol: boolean): { items: PlacedLine[]; totalH: number } => {
    const lh = px + 3;
    const items: PlacedLine[] = [];
    let curY = 0;
    const firstWrapped = wrap(ctx, first, box.w, size, boldFirst, px);
    for (const fl of firstWrapped) {
      items.push({ text: fl, x: 0, y: curY, w: box.w, color: colors.first, bold: boldFirst });
      curY += lh;
    }
    const entries = rest.map((ln, i) => {
      const isTail = i >= rest.length - tail;
      const isSpecial = ln.startsWith('◆') || ln.startsWith('◈') || ln.startsWith('※');
      const color = isTail ? (colors.tailColor ?? colors.rest) : isSpecial ? (colors.star ?? colors.rest) : colors.rest;
      const bold = boldRest || isSpecial;
      return { ln, isSpecial, color, bold };
    });
    let idx = 0;
    while (idx < entries.length) {
      if (allowTwoCol && halfW >= 80) {
        // 연속된 짧은 일반 옵션 줄만 2열로 묶어 … 잘림 없이 공간을 절약한다
        const runStart = idx;
        while (idx < entries.length) {
          const e = entries[idx];
          if (e.isSpecial) break;
          ctx.font = font(size, e.bold, false, px);
          if (ctx.measureText(e.ln).width > halfW) break;
          idx++;
        }
        const runLen = idx - runStart;
        if (runLen >= 2) {
          const rows = Math.ceil(runLen / 2);
          for (let r = 0; r < rows; r++) {
            const leftE = entries[runStart + r];
            items.push({ text: leftE.ln, x: 0, y: curY, w: halfW, color: leftE.color, bold: leftE.bold });
            const rightIdx = runStart + rows + r;
            if (rightIdx < runStart + runLen) {
              const rightE = entries[rightIdx];
              items.push({ text: rightE.ln, x: halfW + gap, y: curY, w: halfW, color: rightE.color, bold: rightE.bold });
            }
            curY += lh;
          }
          continue;
        }
        idx = runStart;
      }
      const e = entries[idx++];
      const wrapped = wrap(ctx, e.ln, box.w, size, e.bold, px);
      for (const wl of wrapped) {
        items.push({ text: wl, x: 0, y: curY, w: box.w, color: e.color, bold: e.bold });
        curY += lh;
      }
    }
    return { items, totalH: curY };
  };

  let chosenPx = minPx;
  let chosen = buildPlan(minPx, true);
  let found = false;
  // 1열 전폭 자동 줄바꿈을 먼저 시도하고, 부족하면 2열(짧은 줄 한정) + 글자 축소로 … 잘림 없이 전부 표시한다
  for (let px = startPx; px >= minPx; px -= 1) {
    const p1 = buildPlan(px, false);
    if (p1.totalH <= box.h + 1) {
      chosenPx = px;
      chosen = p1;
      found = true;
      break;
    }
    const p2 = buildPlan(px, true);
    if (p2.totalH <= box.h + 1) {
      chosenPx = px;
      chosen = p2;
      found = true;
      break;
    }
  }
  if (!found) {
    chosenPx = minPx;
    chosen = buildPlan(minPx, true);
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  const lh = chosenPx + 3;
  for (const it of chosen.items) {
    if (it.y + lh > box.h + 2) break;
    txt(ctx, fit(ctx, it.text, it.w, size, it.bold, false, chosenPx), box.x + it.x, box.y + it.y, size, it.color, { bold: it.bold, maxPx: chosenPx });
  }
  ctx.restore();
}

const fitCache = new Map<string, string>();
const wrapCache = new Map<string, readonly string[]>();

/** 폭에 맞게 자르고 …를 붙인다 (이진 탐색 + 경량 캐시로 프레임당 measureText 비용 절감) */
export function fit(ctx: CanvasRenderingContext2D, str: string, maxW: number, size: number, bold = false, title = false, maxPx?: number): string {
  const f = font(size, bold, title, maxPx);
  const mw = Math.floor(maxW);
  const key = `${f}\u0001${mw}\u0001${str}`;
  const cached = fitCache.get(key);
  if (cached !== undefined) return cached;
  ctx.font = f;
  let res: string;
  if (ctx.measureText(str).width <= maxW || str.length <= 1) {
    res = str;
  } else {
    let lo = 1;
    let hi = str.length - 1;
    let best = 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (ctx.measureText(`${str.slice(0, mid)}…`).width <= maxW) {
        best = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    res = `${str.slice(0, best)}…`;
  }
  if (fitCache.size >= 512) fitCache.clear();
  fitCache.set(key, res);
  return res;
}

/** 폭에 맞게 여러 줄로 (글자 단위 · 경량 캐시로 매 프레임 재분할 방지) */
export function wrap(ctx: CanvasRenderingContext2D, str: string, maxW: number, size: number, bold = false, maxPx?: number): string[] {
  const f = font(size, bold, false, maxPx);
  const mw = Math.floor(maxW);
  const key = `${f}\u0001${mw}\u0001${str}`;
  const cached = wrapCache.get(key);
  if (cached !== undefined) return cached.slice();
  ctx.font = f;
  const lines: string[] = [];
  let cur = '';
  for (const ch of str) {
    if (ctx.measureText(cur + ch).width > maxW && cur !== '') {
      lines.push(cur);
      cur = ch.trimStart();
    } else cur += ch;
  }
  if (cur !== '') lines.push(cur);
  if (wrapCache.size >= 512) wrapCache.clear();
  wrapCache.set(key, lines);
  return lines.slice();
}

// ---- 입력·피드백 상태 -------------------------------------------------------------

const ptr = { x: -9999, y: -9999, down: false, mouse: false };
let now = 0;
let dt = 16;
let hoverAny = false;
/** 지난 프레임·이번 프레임에 그린 누를 수 있는 것들 (진동·커서 판정용) */
let prevHot: Rect[] = [];
let curHot: Rect[] = [];

interface Ripple {
  x: number;
  y: number;
  t: number;
  /** 버튼 위에서 눌렀는지 (아니면 작은 고리만) */
  onHot: boolean;
}
let ripples: Ripple[] = [];
let shake: { x: number; y: number; t: number } | null = null;
let lastDown: { x: number; y: number; t: number } | null = null;

interface Floater {
  x: number;
  y: number;
  t: number;
  text: string;
  color: string;
}
let floaters: Floater[] = [];
const smoothVals = new Map<string, number>();

/** 진동을 쓸지 (설정) */
/** 진동 종류: hit 때림 · crit 크게 때림 · guard 막음 · parry 완벽한 막기 */
export type HapticKind = 'tap' | 'ok' | 'err' | 'heavy' | 'hit' | 'crit' | 'guard' | 'parry';
export const feedback: { vibrate: boolean; onHaptic: ((kind: HapticKind) => void) | null } = { vibrate: true, onHaptic: null };

const RIPPLE_MS = 420;
const SHAKE_MS = 380;

/** 프레임 시작: 시간·호버 초기화 */
export function beginUiFrame(t: number): void {
  dt = Math.max(0, Math.min(100, t - now));
  now = t;
  hoverAny = false;
  prevHot = curHot;
  curHot = [];
  ripples = ripples.filter((r) => t - r.t < RIPPLE_MS);
  floaters = floaters.filter((f) => t - f.t < 1100);
}

/** 프레임 끝: 버튼 밖 물결·떠오르는 글자를 맨 위에 그리고, 손가락 커서를 쓸지 돌려준다 */
export function endUiFrame(ctx: CanvasRenderingContext2D): boolean {
  for (const r of ripples) {
    if (r.onHot) continue;
    const p = (now - r.t) / RIPPLE_MS;
    ctx.save();
    ctx.globalAlpha = 0.45 * (1 - p);
    ctx.strokeStyle = T.goldHi;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(r.x, r.y, 6 + p * 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  for (const f of floaters) {
    const p = (now - f.t) / 1100;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1 - p) * 1.6);
    txt(ctx, f.text, f.x, f.y - p * 34, 15, f.color, { align: 'center', bold: true, baseline: 'middle', shadow: true });
    ctx.restore();
  }
  return hoverAny;
}

export function setPointer(x: number, y: number, mouse: boolean): void {
  ptr.x = x;
  ptr.y = y;
  ptr.mouse = mouse;
}

/** 누르는 순간: 물결, 버튼 위면 짧은 진동 */
export function pointerDown(x: number, y: number, mouse: boolean): void {
  ptr.x = x;
  ptr.y = y;
  ptr.mouse = mouse;
  ptr.down = true;
  const t = performance.now();
  const onHot = prevHot.some((r) => inRect(r, x, y));
  ripples.push({ x, y, t, onHot });
  if (ripples.length > 8) ripples.shift();
  lastDown = { x, y, t };
  if (onHot) haptic('tap');
}

/** 손을 뗄 때. 터치는 호버가 남지 않게 위치를 치운다 */
export function pointerUp(mouse: boolean): void {
  ptr.down = false;
  if (!mouse) {
    ptr.x = -9999;
    ptr.y = -9999;
  }
}

/** 지금 이 자리에 누를 수 있는 것이 있는지 (지난 프레임 기준) */
export function isHot(x: number, y: number): boolean {
  return prevHot.some((r) => inRect(r, x, y));
}

/** 누를 수 있는 영역으로 등록 (호버 커서·진동) */
export function hot(r: Rect): boolean {
  curHot.push(r);
  const over = inRect(r, ptr.x, ptr.y);
  if (over && ptr.mouse && !ptr.down) hoverAny = true;
  return over;
}

export function haptic(kind: HapticKind): void {
  feedback.onHaptic?.(kind);
  if (!feedback.vibrate || !UI.touch) return;
  const nav = navigator as Navigator & { vibrate?: (p: number | number[]) => boolean };
  if (typeof nav.vibrate !== 'function') return;
  const pattern: number | number[] = kind === 'tap' ? 7 : kind === 'ok' ? 18 : kind === 'err' ? [28, 45, 28] : kind === 'hit' ? 14 : kind === 'crit' ? [34, 26, 20] : kind === 'guard' ? 26 : kind === 'parry' ? [16, 22, 52] : 45;
  try {
    nav.vibrate(pattern);
  } catch {
    // 진동을 막아 둔 브라우저
  }
}

/** 실패 연출: 마지막으로 누른 버튼을 흔든다 */
export function shakeLast(): void {
  if (lastDown !== null && performance.now() - lastDown.t < 1500) shake = { x: lastDown.x, y: lastDown.y, t: performance.now() };
}

/** 떠오르며 사라지는 글자 (+120 골드 등) */
export function floatText(x: number, y: number, text: string, color: string): void {
  floaters.push({ x, y, t: performance.now(), text, color });
}

/** 목표값으로 부드럽게 따라가는 값 (탭 표시줄·골드 숫자·체력 막대) */
export function smooth(key: string, target: number, rate = 16): number {
  const v = smoothVals.get(key);
  if (v === undefined || !Number.isFinite(v)) {
    if (smoothVals.size >= 256) smoothVals.clear();
    smoothVals.set(key, target);
    return target;
  }
  const k = 1 - Math.exp((-rate * dt) / 1000);
  const nv = Math.abs(target - v) < 0.02 ? target : v + (target - v) * k;
  smoothVals.set(key, nv);
  return nv;
}

/** 0→1로 차오르는 시간 비율 */
export function since(t: number, ms: number): number {
  return Math.max(0, Math.min(1, (now - t) / ms));
}

export function easeOut(p: number): number {
  return 1 - (1 - p) * (1 - p) * (1 - p);
}

// ---- 결과 알림 ----------------------------------------------------------------

export type ToastKind = 'ok' | 'err' | 'info' | 'gold';
interface Toast {
  text: string;
  kind: ToastKind;
  t: number;
  /** 처음 만난 것을 알려 주는 글: 던전에서만 보이고, 다른 알림이 끝나면 이어서 보인다 */
  tip: boolean;
  /** 던전 안내 칸에 보인 시간 */
  shown: number;
}
let toasts: Toast[] = [];
const TOAST_MS = 2800;

/** 결과 알림. 실패는 흔들림·진동을 같이 낸다 */
export function toast(raw: string, kind: ToastKind = 'info'): void {
  const text = fixJosa(raw);
  const t = performance.now();
  const last = toasts.find((x) => x.text === text && t - x.t < (kind === 'err' ? TOAST_MS : 600));
  if (last !== undefined) {
    // 같은 글은 새로 쌓지 않고 보이는 시간만 늘린다 (다시 나타나는 움직임은 건너뛴다)
    last.t = Math.max(last.t, t - 220);
    last.shown = Math.min(last.shown, 220);
    if (kind !== 'err') return;
  } else {
    toasts.push({ text, kind, t, tip: false, shown: 0 });
    if (toasts.filter((x) => !x.tip).length > 3) toasts.splice(toasts.findIndex((x) => !x.tip), 1);
  }
  if (kind === 'err') {
    shakeLast();
    haptic('err');
  } else if (kind === 'ok' || kind === 'gold') haptic('ok');
}

/** 처음 만난 것 알림: 한 번만 나오는 글이라 다 읽을 때까지 기다린다 */
export function tipToast(text: string): void {
  if (toasts.some((x) => x.text === text)) return;
  toasts.push({ text, kind: 'info', t: performance.now(), tip: true, shown: 0 });
}

/** 로비로 나오면 남은 안내는 버린다 */
export function dropTips(): void {
  if (toasts.some((x) => x.tip)) toasts = toasts.filter((x) => !x.tip);
}

const TOAST_STYLE: Record<ToastKind, { bar: string; icon: string; color: string }> = {
  ok: { bar: '#6fae4a', icon: '●', color: '#dff5cf' },
  err: { bar: '#c8503a', icon: '×', color: '#ffd2c6' },
  info: { bar: '#a8834c', icon: '◆', color: '#f3e6c6' },
  gold: { bar: '#e0b75a', icon: '●', color: '#ffe9a8' },
};

export function drawToasts(ctx: CanvasRenderingContext2D, w: number, top: number): void {
  toasts = toasts.filter((x) => x.tip || now - x.t < TOAST_MS);
  const size = 14;
  const h = Math.max(UI.compact ? 38 : 36, fontPx(size) + 18);
  toasts.filter((x) => !x.tip).forEach((x, i) => {
    const age = now - x.t;
    x.shown = Math.max(x.shown, age);
    const a = Math.max(0, Math.min(1, age / 140, (TOAST_MS - age) / 360));
    const slide = (1 - easeOut(Math.min(1, age / 220))) * -14;
    const st = TOAST_STYLE[x.kind];
    const msg = fit(ctx, x.text, w - 90, size, true);
    ctx.font = font(size, true);
    const tw = Math.min(w - 24, ctx.measureText(msg).width + 58);
    const r = { x: (w - tw) / 2, y: top + 8 + i * (h + 6) + slide, w: tw, h };
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    roundRect(ctx, r.x + 1, r.y + 3, r.w, r.h, 6);
    ctx.fill();
    ctx.fillStyle = gradV(ctx, r.y, r.h, '#2a2219', '#17120d');
    roundRect(ctx, r.x, r.y, r.w, r.h, 6);
    ctx.fill();
    ctx.strokeStyle = st.bar;
    ctx.lineWidth = 1.2;
    roundRect(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 6);
    ctx.stroke();
    ctx.fillStyle = st.bar;
    ctx.fillRect(r.x + 1, r.y + 6, 3, r.h - 12);
    txt(ctx, st.icon, r.x + 20, r.y + r.h / 2, 13, st.bar, { align: 'center', bold: true, baseline: 'middle' });
    txt(ctx, msg, r.x + 34, r.y + r.h / 2 + 1, size, st.color, { bold: true, baseline: 'middle' });
    ctx.restore();
  });
}

// 던전 안내 칸: 맨 위 층 · 안개 표시 자리에 한 장씩, 두 줄까지. 적 이름과 체력, 보스 막대를 가리지 않는다
const NOTICE_H = 40;
let noticeNow: Toast | null = null;
let noticePage = 0;
let noticeText = 0;
let noticeA = 0;
let noticeR: Rect | null = null;
/** 넘길 때 바뀐 폭으로 부드럽게 */
let noticeW = 0;

/** 안내 칸이 층 · 안개 표시를 덮은 정도 (0~1) */
export function noticeCover(): number {
  return noticeA;
}

/** 글 길이에 맞춘 보이는 시간 */
function noticeLife(x: Toast): number {
  if (x.tip) return Math.max(2800, Math.min(7500, 1500 + x.text.length * 80));
  // 뒤에 기다리는 결과가 있으면 짧게 넘긴다
  if (toasts.some((o) => o !== x && !o.tip)) return 1500;
  return Math.max(2200, Math.min(5000, 1200 + x.text.length * 65));
}

/** 낱말 사이에서 줄을 나눈다 */
function wrapWords(ctx: CanvasRenderingContext2D, s: string, w: number, size: number, maxPx: number): string[] {
  ctx.font = font(size, true, false, maxPx);
  const lines: string[] = [];
  let cur = '';
  for (const q of s.split(' ')) {
    const next = cur === '' ? q : `${cur} ${q}`;
    if (cur !== '' && ctx.measureText(next).width > w) {
      lines.push(cur);
      cur = q;
    } else cur = next;
  }
  lines.push(cur);
  return lines.map((l) => fit(ctx, l, w, size, true, false, maxPx));
}

/** hold: 막기 판정이나 묻는 창이 떠 있어 잠시 감춘다 (시간도 멈춘다) */
export function drawNotice(ctx: CanvasRenderingContext2D, area: { cx: number; y: number; w: number }, hold: boolean): void {
  noticeR = null;
  if (hold) {
    noticeA = 0;
    return;
  }
  // 누른 것의 결과가 먼저, 처음 만난 것 알림은 그 뒤에
  const next = toasts.find((x) => x.kind === 'err') ?? toasts.find((x) => !x.tip) ?? toasts[0] ?? null;
  if (next !== null) {
    if (next !== noticeNow) {
      noticeNow = next;
      noticePage = -1;
    }
    next.shown += dt;
    if (next.shown >= noticeLife(next)) toasts.splice(toasts.indexOf(next), 1);
  }
  noticeA = Math.max(0, Math.min(1, noticeA + (next !== null ? dt : -dt) / 160));
  const x = noticeNow;
  if (x === null || noticeA <= 0) {
    noticeNow = null;
    return;
  }
  const st = TOAST_STYLE[x.kind];
  // 한 줄에 들어가면 크게, 아니면 두 줄씩 나눠 넘긴다
  let size = UI.compact ? 13 : 14;
  let maxPx = 16;
  ctx.font = font(size, true, false, maxPx);
  let pages: string[][] = [[x.text]];
  if (ctx.measureText(x.text).width > area.w - 46) {
    size = UI.compact ? 12 : 13;
    maxPx = 14;
    const lines = wrapWords(ctx, x.text, area.w - 46, size, maxPx);
    pages = [];
    for (let i = 0; i < lines.length; i += 2) pages.push(lines.slice(i, i + 2));
  }
  let page = 0;
  if (pages.length > 1) {
    const total = pages.reduce((n, p) => n + p.join('').length, 0);
    let end = 0;
    while (page < pages.length - 1 && x.shown > (end += (noticeLife(x) * pages[page].join('').length) / total)) page++;
  }
  if (page !== noticePage) {
    noticePage = page;
    noticeText = 0;
  }
  noticeText += dt;
  const lines = pages[page];
  ctx.font = font(size, true, false, maxPx);
  const want = Math.min(area.w, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 46);
  noticeW = noticeA < 0.3 ? want : noticeW + (want - noticeW) * (1 - Math.exp(-dt / 50));
  const r = { x: area.cx - noticeW / 2, y: area.y, w: noticeW, h: NOTICE_H };
  noticeR = r;
  ctx.save();
  ctx.globalAlpha = noticeA;
  ctx.fillStyle = gradV(ctx, r.y, r.h, '#2a2219', '#17120d');
  roundRect(ctx, r.x, r.y, r.w, r.h, 6);
  ctx.fill();
  ctx.strokeStyle = st.bar;
  ctx.lineWidth = 1.2;
  roundRect(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 6);
  ctx.stroke();
  ctx.fillStyle = st.bar;
  ctx.fillRect(r.x + 1, r.y + 6, 3, r.h - 12);
  roundRect(ctx, r.x, r.y, r.w, r.h, 6);
  ctx.clip();
  txt(ctx, st.icon, r.x + 18, r.y + r.h / 2, 13, st.bar, { align: 'center', bold: true, baseline: 'middle', maxPx: 16 });
  ctx.globalAlpha = noticeA * Math.min(1, noticeText / 140);
  const lh = fontPx(size, maxPx) + 3;
  lines.forEach((l, i) => txt(ctx, l, r.x + 32, r.y + r.h / 2 + 1 + (i - (lines.length - 1) / 2) * lh, size, st.color, { bold: true, baseline: 'middle', maxPx }));
  if (pages.length > 1) for (let i = 0; i < pages.length; i++) {
    ctx.globalAlpha = noticeA * (i === page ? 1 : 0.35);
    ctx.fillStyle = st.bar;
    ctx.fillRect(r.x + r.w - 9, r.y + r.h / 2 - pages.length * 4 + i * 8 + 1, 4, 6);
  }
  ctx.restore();
}

/** 안내 칸을 누르면 다음 장으로 넘기거나 닫는다 */
export function tapNotice(x: number, y: number): boolean {
  if (noticeR === null || noticeA < 0.5 || noticeNow === null || !toasts.includes(noticeNow)) return false;
  if (x < noticeR.x || x > noticeR.x + noticeR.w || y < noticeR.y || y > noticeR.y + noticeR.h) return false;
  toasts.splice(toasts.indexOf(noticeNow), 1);
  return true;
}

// ---- 도형 ------------------------------------------------------------------

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x + rad, y + h);
  ctx.arcTo(x, y + h, x, y + h - rad, rad);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
  ctx.closePath();
}

let noisePattern: CanvasPattern | null | undefined;

/** 바랜 석재 질감 (작은 잡티 무늬를 한 번 만들어 반복) */
function noise(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (noisePattern !== undefined) return noisePattern;
  noisePattern = null;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const g = c.getContext('2d');
  if (g === null) return null;
  let seed = 1234567;
  const rnd = (): number => {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 900; i++) {
    const light = rnd() < 0.45;
    g.fillStyle = light ? `rgba(255,225,180,${0.02 + rnd() * 0.035})` : `rgba(0,0,0,${0.05 + rnd() * 0.08})`;
    const s = rnd() < 0.85 ? 1 : 2;
    g.fillRect(Math.floor(rnd() * 96), Math.floor(rnd() * 96), s, s);
  }
  noisePattern = ctx.createPattern(c, 'repeat');
  return noisePattern;
}

function texture(ctx: CanvasRenderingContext2D, r: Rect): void {
  const p = noise(ctx);
  if (p === null) return;
  ctx.fillStyle = p;
  ctx.fillRect(r.x, r.y, r.w, r.h);
}

/** 네 모서리 청동 꺾쇠 */
function corners(ctx: CanvasRenderingContext2D, r: Rect, color: string): void {
  const l = Math.min(11, r.w / 5, r.h / 4);
  if (l < 4) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  const pts: [number, number, number, number][] = [
    [r.x + 3, r.y + 3, 1, 1],
    [r.x + r.w - 3, r.y + 3, -1, 1],
    [r.x + 3, r.y + r.h - 3, 1, -1],
    [r.x + r.w - 3, r.y + r.h - 3, -1, -1],
  ];
  ctx.beginPath();
  for (const [x, y, sx, sy] of pts) {
    ctx.moveTo(x, y + l * sy);
    ctx.lineTo(x, y);
    ctx.lineTo(x + l * sx, y);
  }
  ctx.stroke();
}

/** 금빛 구분선. 왼쪽에 작은 마름모 */
export function divider(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, color: string = T.bronze, diamond = true): void {
  ctx.fillStyle = gradH3(ctx, x, w, color, 0.6, 'rgba(168,131,76,0.25)', 'rgba(168,131,76,0)');
  ctx.fillRect(x + (diamond ? 8 : 0), Math.round(y), w - (diamond ? 8 : 0), 1);
  if (!diamond) return;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + 0.5);
  ctx.lineTo(x + 3.5, y - 3);
  ctx.lineTo(x + 7, y + 0.5);
  ctx.lineTo(x + 3.5, y + 4);
  ctx.closePath();
  ctx.fill();
}

export interface PanelOpts {
  title?: string;
  /** 제목 오른쪽 작은 글자 */
  note?: string;
  s?: number;
  /** 테두리·꺾쇠 색 (선택됨·직업색 등) */
  accent?: string;
  /** base: 보통 · raised: 도드라짐 · inset: 움푹(목록·격자 바탕) */
  tone?: 'base' | 'raised' | 'inset';
  corners?: boolean;
  /** 선택·끌어다 놓기 강조 (테두리 두껍게 + 은은한 빛) */
  glow?: boolean;
}

/** 패널을 그리고 내용이 시작하는 y를 돌려준다 (제목이 있으면 그 아래) */
export function panel(ctx: CanvasRenderingContext2D, r: Rect, o: PanelOpts = {}): number {
  const s = o.s ?? 1;
  const tone = o.tone ?? 'base';
  ctx.save();
  if (tone !== 'inset') {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(r.x + 2, r.y + 3, r.w, r.h);
  }
  const [pc0, pc1] =
    tone === 'inset'
      ? ['rgba(9,7,5,0.94)', 'rgba(17,14,11,0.94)']
      : tone === 'raised'
        ? ['#2e261c', '#1b1611']
        : ['rgba(36,29,22,0.97)', 'rgba(21,17,13,0.97)'];
  ctx.fillStyle = gradV(ctx, r.y, r.h, pc0, pc1);
  ctx.fillRect(r.x, r.y, r.w, r.h);
  texture(ctx, r);
  if (tone === 'inset') {
    ctx.fillStyle = gradV(ctx, r.y, 12, 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0)');
    ctx.fillRect(r.x, r.y, r.w, Math.min(12, r.h));
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeRect(r.x - 0.5, r.y - 0.5, r.w + 1, r.h + 1);
  ctx.strokeStyle = o.accent ?? (tone === 'inset' ? 'rgba(77,60,41,0.7)' : T.rim);
  ctx.lineWidth = o.glow === true ? 2 : 1;
  ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
  if (o.glow === true) {
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 5;
    ctx.strokeRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4);
    ctx.globalAlpha = 1;
  }
  if (tone !== 'inset') {
    ctx.fillStyle = 'rgba(255,226,170,0.07)';
    ctx.fillRect(r.x + 2, r.y + 1, r.w - 4, 1);
  }
  if (o.corners !== false && tone !== 'inset') corners(ctx, r, o.accent ?? T.bronze);
  let cy = r.y;
  if (o.title !== undefined) {
    const fs = (UI.compact ? 14 : 15) * s;
    const titleMaxPx = Math.max(10, Math.floor(r.h * 0.35));
    const noteMaxPx = Math.min(titleMaxPx, 15);
    const tx = r.x + 12 * s;
    const ty = r.y + 9 * s;
    txt(ctx, fit(ctx, o.title, r.w - 24 * s - (o.note !== undefined ? 90 * s : 0), fs, true, true, titleMaxPx), tx, ty, fs, T.goldHi, { bold: true, title: true, maxPx: titleMaxPx });
    if (o.note !== undefined) txt(ctx, fit(ctx, o.note, 120 * s, 11 * s, false, false, noteMaxPx), r.x + r.w - 12 * s, ty + 2 * s, 11 * s, T.textDim, { align: 'right', maxPx: noteMaxPx });
    const ly = ty + fontPx(fs, titleMaxPx) + 7 * s;
    divider(ctx, r.x + 10 * s, ly, r.w - 20 * s, o.accent ?? T.bronze);
    cy = ly + 6 * s;
  }
  ctx.restore();
  return cy;
}

// ---- 버튼 ------------------------------------------------------------------

export type BtnKind = 'normal' | 'primary' | 'danger' | 'ok' | 'ghost';

interface BtnPalette {
  top: string;
  bot: string;
  hoverTop: string;
  border: string;
  hi: string;
  text: string;
}

const BTN: Record<BtnKind, BtnPalette> = {
  normal: { top: '#3b3125', bot: '#221b14', hoverTop: '#4b3e2e', border: '#6b5337', hi: '#d2a862', text: '#ecdfbe' },
  primary: { top: '#7d5c22', bot: '#3e2c0f', hoverTop: '#94702b', border: '#c9a052', hi: '#f6d88e', text: '#fff1c8' },
  danger: { top: '#6c2618', bot: '#33100a', hoverTop: '#86311f', border: '#a8462f', hi: '#ff8e6e', text: '#ffd8ca' },
  ok: { top: '#365f26', bot: '#182e10', hoverTop: '#437530', border: '#5f9a45', hi: '#aee488', text: '#e8ffd9' },
  ghost: { top: 'rgba(44,36,27,0.55)', bot: 'rgba(20,16,12,0.55)', hoverTop: 'rgba(66,54,40,0.7)', border: 'rgba(150,120,80,0.38)', hi: '#c9a462', text: '#cdbf9e' },
};

export interface BtnOpts {
  kind?: BtnKind;
  s?: number;
  disabled?: boolean;
  /** 글자 크기 (기본 13·작은 화면 14) */
  size?: number;
  /** 아래 작은 줄 */
  sub?: string;
  /** 켜진 상태 (토글·선택된 탭) */
  active?: boolean;
  /** 오른쪽 위 빨간 숫자 */
  badge?: number;
  /** 명조 글꼴 */
  title?: boolean;
}

/** 물결: 이 버튼 안에서 누른 것만, 버튼 모양 안에 퍼진다 (직접 그린 카드에도 쓸 수 있다) */
export function ripplesIn(ctx: CanvasRenderingContext2D, r: Rect, rad: number): void {
  for (const rp of ripples) {
    if (!inRect(r, rp.x, rp.y)) continue;
    // 누른 순간이 화면 시각보다 앞설 수 있다 (음수면 반지름이 깨진다)
    const p = Math.max(0, Math.min(1, (now - rp.t) / RIPPLE_MS));
    ctx.save();
    roundRect(ctx, r.x, r.y, r.w, r.h, rad);
    ctx.clip();
    ctx.globalAlpha = 0.32 * (1 - p);
    ctx.fillStyle = '#fff2cc';
    ctx.beginPath();
    ctx.arc(rp.x, rp.y, Math.max(r.w, r.h) * (0.15 + easeOut(p) * 1.1), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function shakeOffset(r: Rect): number {
  if (shake === null) return 0;
  const p = (now - shake.t) / SHAKE_MS;
  if (p >= 1 || !inRect(r, shake.x, shake.y)) return 0;
  return Math.sin(p * Math.PI * 7) * 5 * (1 - p);
}

export function button(ctx: CanvasRenderingContext2D, r: Rect, label: string, o: BtnOpts = {}): void {
  const kind = o.kind ?? 'normal';
  const disabled = o.disabled === true;
  const over = disabled ? false : hot(r);
  const hover = over && ptr.mouse && !ptr.down;
  const pressed = over && ptr.down;
  const pal = BTN[kind];
  const ox = shakeOffset(r);
  const R = { x: r.x + ox, y: r.y + (pressed ? 1.5 : 0), w: r.w, h: r.h };
  const rad = Math.min(5, r.h / 5);
  ctx.save();
  if (disabled) ctx.globalAlpha *= 0.42;
  if (!pressed) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, R.x + 1, R.y + 2, R.w, R.h, rad);
    ctx.fill();
  }
  const down = pressed || o.active === true;
  ctx.fillStyle = gradV(ctx, R.y, R.h, down ? pal.bot : hover ? pal.hoverTop : pal.top, down ? pal.top : pal.bot);
  roundRect(ctx, R.x, R.y, R.w, R.h, rad);
  ctx.fill();
  if (!pressed && o.active !== true) {
    ctx.fillStyle = 'rgba(255,236,196,0.14)';
    ctx.fillRect(R.x + rad, R.y + 1, R.w - rad * 2, 1);
  }
  const lit = hover || o.active === true;
  if (lit) {
    ctx.globalAlpha *= 0.35;
    ctx.strokeStyle = pal.hi;
    ctx.lineWidth = 4;
    roundRect(ctx, R.x - 1, R.y - 1, R.w + 2, R.h + 2, rad + 1);
    ctx.stroke();
    ctx.globalAlpha /= 0.35;
  }
  ctx.strokeStyle = lit ? pal.hi : pal.border;
  ctx.lineWidth = 1.2;
  roundRect(ctx, R.x + 0.5, R.y + 0.5, R.w - 1, R.h - 1, rad);
  ctx.stroke();
  if (ox !== 0) {
    ctx.strokeStyle = 'rgba(255,90,60,0.8)';
    ctx.stroke();
  }
  ripplesIn(ctx, R, rad);
  const s = o.s ?? 1;
  const reqSize = (o.size ?? (UI.compact ? 14 : 13)) * s;
  const labelMaxPx = o.sub !== undefined ? Math.max(9, Math.floor(R.h * 0.44)) : Math.max(9, Math.floor(R.h - 8));
  let px = fontPx(reqSize, labelMaxPx);
  ctx.font = font(reqSize, true, o.title === true, px);
  while (px > 9 && ctx.measureText(label).width > R.w - 10) {
    px -= 1;
    ctx.font = font(reqSize, true, o.title === true, px);
  }
  const shownLabel = fit(ctx, label, Math.max(8, R.w - 8), reqSize, true, o.title === true, px);
  const color = disabled ? T.textDim : hover && kind === 'normal' ? '#fff3d6' : pal.text;
  ctx.save();
  roundRect(ctx, R.x + 1, R.y + 1, Math.max(0, R.w - 2), Math.max(0, R.h - 2), rad);
  ctx.clip();
  if (o.sub !== undefined) {
    const subMaxPx = Math.max(8, Math.floor(R.h * 0.28));
    txt(ctx, shownLabel, R.x + R.w / 2, R.y + R.h * 0.36, reqSize, color, { align: 'center', bold: true, baseline: 'middle', title: o.title, maxPx: px });
    txt(ctx, fit(ctx, o.sub, Math.max(8, R.w - 8), 10 * s, false, false, subMaxPx), R.x + R.w / 2, R.y + R.h * 0.76, 10 * s, T.textDim, { align: 'center', baseline: 'middle', maxPx: subMaxPx });
  } else {
    txt(ctx, shownLabel, R.x + R.w / 2, R.y + R.h / 2 + 1, reqSize, color, { align: 'center', bold: true, baseline: 'middle', title: o.title, maxPx: px });
  }
  ctx.restore();
  ctx.restore();
  if (o.badge !== undefined && o.badge > 0) badge(ctx, R.x + R.w - 4, R.y + 4, o.badge);
}

/** 빨간 알림 숫자 */
export function badge(ctx: CanvasRenderingContext2D, x: number, y: number, n: number): void {
  const label = n > 99 ? '99+' : String(n);
  ctx.font = font(10, true);
  const w = Math.max(16, ctx.measureText(label).width + 8);
  ctx.save();
  ctx.fillStyle = '#b8301f';
  roundRect(ctx, x - w / 2, y - 8, w, 16, 8);
  ctx.fill();
  ctx.strokeStyle = '#ffcfb8';
  ctx.lineWidth = 1;
  ctx.stroke();
  txt(ctx, label, x, y + 0.5, 10, '#fff', { align: 'center', bold: true, baseline: 'middle' });
  ctx.restore();
}

/** 직접 그린 버튼(전투 버튼 등)에 호버·누름·물결 효과만 더한다 */
export function pressFx(ctx: CanvasRenderingContext2D, r: Rect, rad = 4): void {
  const over = hot(r);
  ctx.save();
  if (over && ptr.down) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    roundRect(ctx, r.x, r.y, r.w, r.h, rad);
    ctx.fill();
  } else if (over && ptr.mouse) {
    ctx.strokeStyle = 'rgba(246,220,150,0.6)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, r.x - 1, r.y - 1, r.w + 2, r.h + 2, rad + 1);
    ctx.stroke();
  }
  ctx.restore();
  ripplesIn(ctx, r, rad);
}

// ---- 탭·칩 -----------------------------------------------------------------

export interface TabOpts {
  s?: number;
  size?: number;
  badges?: readonly number[];
  /** 끌어다 놓기 등으로 강조할 탭 */
  highlight?: number;
}

/**
 * 탭 줄: 고른 탭은 도드라진 판에 금빛 글자, 아래 금빛 표시줄이 부드럽게 미끄러진다.
 * key: 표시줄 애니메이션을 이어 갈 이름 (화면마다 다르게)
 */
export function tabs(ctx: CanvasRenderingContext2D, rects: readonly Rect[], labels: readonly string[], active: number, key: string, o: TabOpts = {}): void {
  const s = o.s ?? 1;
  const size = (o.size ?? (UI.compact ? 14 : 14)) * s;
  rects.forEach((r, i) => {
    const on = i === active;
    const over = hot(r);
    const hover = over && ptr.mouse && !ptr.down;
    const pressed = over && ptr.down;
    ctx.save();
    ctx.fillStyle = gradV(ctx, r.y, r.h, on ? '#3a2f22' : hover ? 'rgba(58,47,35,0.9)' : 'rgba(34,28,21,0.75)', on ? '#201912' : 'rgba(18,14,11,0.75)');
    roundRect(ctx, r.x, r.y + (pressed ? 1 : 0), r.w, r.h, 4);
    ctx.fill();
    ctx.strokeStyle = on ? 'rgba(201,160,82,0.85)' : o.highlight === i ? T.ok : hover ? 'rgba(201,160,82,0.5)' : 'rgba(110,86,58,0.45)';
    ctx.lineWidth = o.highlight === i ? 2 : 1;
    roundRect(ctx, r.x + 0.5, r.y + 0.5 + (pressed ? 1 : 0), r.w - 1, r.h - 1, 4);
    ctx.stroke();
    ripplesIn(ctx, r, 4);
    const maxPx = Math.max(9, Math.floor(r.h - 10));
    const label = fit(ctx, labels[i] ?? '', r.w - 10, size, true, true, maxPx);
    txt(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1 + (pressed ? 1 : 0), size, on ? T.goldHi : hover ? T.text : T.textSub, { align: 'center', bold: true, baseline: 'middle', title: true, shadow: on, maxPx });
    ctx.restore();
    const b = o.badges?.[i] ?? 0;
    if (b > 0) badge(ctx, r.x + r.w - 6, r.y + 5, b);
  });
  const a = rects[active];
  if (a === undefined) return;
  const x = smooth(`${key}.x`, a.x + 8, 20);
  const w = smooth(`${key}.w`, a.w - 16, 20);
  const y = a.y + a.h - 3;
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = T.gold;
  ctx.fillRect(x - 2, y - 2, w + 4, 5);
  ctx.globalAlpha = 1;
  ctx.fillStyle = gradH3(ctx, x, w, 'rgba(246,220,150,0.2)', 0.5, T.goldHi, 'rgba(246,220,150,0.2)');
  ctx.fillRect(x, y, w, 2);
  ctx.restore();
}

/** 알약 모양 칩 (필터 등) */
export function chip(ctx: CanvasRenderingContext2D, r: Rect, label: string, on: boolean, o: { s?: number; count?: number; color?: string; textColor?: string; bold?: boolean } = {}): void {
  const over = hot(r);
  const hover = over && ptr.mouse && !ptr.down;
  const pressed = over && ptr.down;
  const s = o.s ?? 1;
  const rad = r.h / 2;
  ctx.save();
  ctx.fillStyle = on ? 'rgba(110,80,30,0.55)' : hover ? 'rgba(60,48,34,0.7)' : 'rgba(26,21,16,0.7)';
  roundRect(ctx, r.x, r.y + (pressed ? 1 : 0), r.w, r.h, rad);
  ctx.fill();
  ctx.strokeStyle = on ? (o.color ?? T.gold) : hover ? 'rgba(201,160,82,0.6)' : 'rgba(120,95,62,0.5)';
  ctx.lineWidth = on ? 1.5 : 1;
  roundRect(ctx, r.x + 0.5, r.y + 0.5 + (pressed ? 1 : 0), r.w - 1, r.h - 1, rad);
  ctx.stroke();
  ripplesIn(ctx, r, rad);
  const size = (UI.compact ? 13 : 12) * s;
  const maxPx = Math.max(9, Math.floor(r.h - 6));
  const bold = o.bold === true || on || o.textColor !== undefined;
  const str = o.count !== undefined ? `${label} ${o.count}` : label;
  txt(ctx, fit(ctx, str, Math.max(8, r.w - 8), size, bold, false, maxPx), r.x + r.w / 2, r.y + r.h / 2 + 1 + (pressed ? 1 : 0), size, on ? T.goldHi : (o.textColor ?? T.textSub), { align: 'center', bold, baseline: 'middle', maxPx });
  ctx.restore();
}

/** 고를 수 있는 줄(목록 한 칸): 마우스를 올리면 밝아지고, 고르면 금빛 테두리 */
export function rowPlate(ctx: CanvasRenderingContext2D, r: Rect, o: { selected?: boolean; accent?: string; dim?: boolean } = {}): void {
  const over = hot(r);
  const hover = over && ptr.mouse && !ptr.down;
  ctx.save();
  const [rc0, rc1] =
    o.selected === true
      ? ['#3d3122', '#271f16']
      : hover
        ? ['#2f271d', '#211a13']
        : o.dim === true
          ? ['rgba(22,18,14,0.9)', 'rgba(16,13,10,0.9)']
          : ['#241d16', '#19140f'];
  ctx.fillStyle = gradV(ctx, r.y, r.h, rc0, rc1);
  roundRect(ctx, r.x, r.y, r.w, r.h, 3);
  ctx.fill();
  if (o.accent !== undefined) {
    ctx.fillStyle = o.accent;
    ctx.fillRect(r.x + 1, r.y + 3, 3, r.h - 6);
  }
  ctx.strokeStyle = o.selected === true ? T.goldHi : hover ? 'rgba(201,160,82,0.55)' : 'rgba(90,70,48,0.55)';
  ctx.lineWidth = o.selected === true ? 1.6 : 1;
  roundRect(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 3);
  ctx.stroke();
  ripplesIn(ctx, r, 3);
  ctx.restore();
}

// ---- 막대 ------------------------------------------------------------------

/**
 * 막대: 움푹한 홈 + 위가 밝은 채움. key를 주면 값이 부드럽게 따라가고,
 * 줄어들 때는 하얀 잔상이 늦게 따라온다 (맞은 양이 보이게).
 */
export function meter(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, ratio: number, color: string, key?: string): void {
  const target = Math.max(0, Math.min(1, ratio));
  const shown = key === undefined ? target : smooth(`${key}.v`, target, 22);
  const lag = key === undefined ? target : smooth(`${key}.lag`, target, 3.5);
  ctx.save();
  ctx.fillStyle = 'rgba(5,4,3,0.85)';
  ctx.fillRect(x, y, w, h);
  if (lag > shown) {
    ctx.fillStyle = 'rgba(255,240,220,0.55)';
    ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * lag), h - 2);
  }
  ctx.fillStyle = gradV(ctx, y, h, color, shade(color));
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * shown), h - 2);
  if (h >= 5) {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * shown), 1);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
  ctx.strokeStyle = 'rgba(120,95,62,0.45)';
  ctx.strokeRect(x - 1.5, y - 1.5, w + 3, h + 3);
  ctx.restore();
}

let gradCtx: CanvasRenderingContext2D | null = null;
const gradVCache = new Map<string, CanvasGradient>();
const gradHCache = new Map<string, CanvasGradient>();

function ensureGradCtx(ctx: CanvasRenderingContext2D): void {
  if (gradCtx !== ctx) {
    gradCtx = ctx;
    gradVCache.clear();
    gradHCache.clear();
  }
}

/** 수직 2스톱 선형 그라디언트 캐시 (정수 픽셀 양자화 · 매 프레임 GC 할당 제거) */
export function gradV(ctx: CanvasRenderingContext2D, y: number, h: number, c0: string, c1: string): CanvasGradient {
  ensureGradCtx(ctx);
  const iy = Math.round(y);
  const ih = Math.max(1, Math.round(h));
  const key = `${iy}:${ih}:${c0}:${c1}`;
  let g = gradVCache.get(key);
  if (g === undefined) {
    g = ctx.createLinearGradient(0, iy, 0, iy + ih);
    g.addColorStop(0, c0);
    g.addColorStop(1, c1);
    if (gradVCache.size >= 256) gradVCache.clear();
    gradVCache.set(key, g);
  }
  return g;
}

/** 수평 3스톱 선형 그라디언트 캐시 (구분선·탭 하이라이트용) */
function gradH3(ctx: CanvasRenderingContext2D, x: number, w: number, c0: string, p1: number, c1: string, c2: string): CanvasGradient {
  ensureGradCtx(ctx);
  const ix = Math.round(x);
  const iw = Math.max(1, Math.round(w));
  const key = `${ix}:${iw}:${c0}:${p1}:${c1}:${c2}`;
  let g = gradHCache.get(key);
  if (g === undefined) {
    g = ctx.createLinearGradient(ix, 0, ix + iw, 0);
    g.addColorStop(0, c0);
    g.addColorStop(p1, c1);
    g.addColorStop(1, c2);
    if (gradHCache.size >= 128) gradHCache.clear();
    gradHCache.set(key, g);
  }
  return g;
}

const shadeCache = new Map<string, string>();

/** #rrggbb를 어둡게 (막대 아래쪽 · 경량 캐시) */
function shade(hex: string): string {
  const hit = shadeCache.get(hex);
  if (hit !== undefined) return hit;
  let out = hex;
  if (/^#[0-9a-f]{6}$/i.test(hex)) {
    const n = parseInt(hex.slice(1), 16);
    const f = (v: number): number => Math.round(v * 0.55);
    out = `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
  }
  if (shadeCache.size >= 128) shadeCache.clear();
  shadeCache.set(hex, out);
  return out;
}

let coinSprite: HTMLCanvasElement | null | undefined;

function getCoinSprite(): HTMLCanvasElement | null {
  if (coinSprite !== undefined) return coinSprite;
  coinSprite = null;
  if (typeof document === 'undefined') return null;
  const sz = 48;
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const g2 = c.getContext('2d');
  if (g2 === null) return null;
  const half = sz / 2;
  const r = half - 3;
  const g = g2.createRadialGradient(half - r * 0.35, half - r * 0.35, r * 0.1, half, half, r);
  g.addColorStop(0, '#fff0b0');
  g.addColorStop(0.55, '#e0b040');
  g.addColorStop(1, '#8a6418');
  g2.fillStyle = g;
  g2.beginPath();
  g2.arc(half, half, r, 0, Math.PI * 2);
  g2.fill();
  g2.strokeStyle = '#5a3f0c';
  g2.lineWidth = 2.6;
  g2.stroke();
  g2.strokeStyle = 'rgba(90,63,12,0.7)';
  g2.lineWidth = 2;
  g2.beginPath();
  g2.arc(half, half, r * 0.6, 0, Math.PI * 2);
  g2.stroke();
  coinSprite = c;
  return c;
}

/** 금화 아이콘 (오프스크린 스프라이트 캐시로 매 프레임 그라디언트 생성 제거) */
export function coin(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  const sp = getCoinSprite();
  if (sp !== null) {
    const padR = r * (24 / 21);
    ctx.drawImage(sp, cx - padR, cy - padR, padR * 2, padR * 2);
    return;
  }
  ctx.save();
  ctx.fillStyle = '#e0b040';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** 접속 표시 점 */
export function dot(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  ctx.save();
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---- 배경 ------------------------------------------------------------------

let backdrop: { w: number; h: number; k: number; c: HTMLCanvasElement } | null = null;

function buildBackdrop(w: number, h: number, k: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.floor(w * k));
  c.height = Math.max(1, Math.floor(h * k));
  const g = c.getContext('2d');
  if (g === null) return null;
  g.scale(k, k);
  g.fillStyle = '#0b0907';
  g.fillRect(0, 0, w, h);
  // 위쪽 횃불빛
  const glow = g.createRadialGradient(w * 0.5, h * 0.05, 10, w * 0.5, h * 0.05, Math.max(w, h) * 0.85);
  glow.addColorStop(0, 'rgba(96,60,28,0.45)');
  glow.addColorStop(0.5, 'rgba(48,30,16,0.18)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  // 석재 블록 이음매
  let seed = 99;
  const rnd = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const bh = 54;
  for (let row = 0; row * bh < h + bh; row++) {
    const y = row * bh;
    let x = row % 2 === 0 ? 0 : -60;
    while (x < w) {
      const bw = 90 + Math.floor(rnd() * 70);
      g.fillStyle = `rgba(${rnd() < 0.5 ? '255,225,180' : '0,0,0'},${0.012 + rnd() * 0.025})`;
      g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      g.strokeStyle = 'rgba(0,0,0,0.35)';
      g.lineWidth = 2;
      g.strokeRect(x, y, bw, bh);
      g.fillStyle = 'rgba(255,220,170,0.025)';
      g.fillRect(x + 2, y + 2, bw - 4, 1);
      x += bw;
    }
  }
  const p = noise(g);
  if (p !== null) {
    g.fillStyle = p;
    g.fillRect(0, 0, w, h);
  }
  const vig = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.7)');
  g.fillStyle = vig;
  g.fillRect(0, 0, w, h);
  return c;
}

/** 로비 바탕: 그을린 석벽 + 위쪽 횃불빛 + 천천히 떠오르는 불씨 */
export function drawBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, embers = true): void {
  const k = Math.min(2, Math.max(1, ctx.getTransform().a || 1));
  if (backdrop === null || backdrop.w !== w || backdrop.h !== h || backdrop.k !== k) {
    const c = buildBackdrop(w, h, k);
    backdrop = c === null ? null : { w, h, k, c };
  }
  if (backdrop !== null) ctx.drawImage(backdrop.c, 0, 0, w, h);
  else {
    ctx.fillStyle = T.bg;
    ctx.fillRect(0, 0, w, h);
  }
  if (!embers) return;
  ctx.save();
  for (let i = 0; i < 22; i++) {
    const speed = 14 + ((i * 7) % 11) * 3;
    const span = h + 60;
    const y = h + 20 - ((now / 1000) * speed + i * 97) % span;
    const x = ((i * 0.618 * 977) % 1) * w + Math.sin(now / 1400 + i) * 14;
    const life = 1 - (h + 20 - y) / span;
    ctx.globalAlpha = Math.max(0, 0.55 * life);
    ctx.fillStyle = i % 3 === 0 ? '#ffb060' : '#ff7a30';
    const sz = 1 + (i % 3) * 0.6;
    ctx.fillRect(x, y, sz, sz);
  }
  ctx.restore();
}

/** 탭을 바꾼 직후 내용이 어둠에서 떠오르게 (내용을 그린 뒤 위에 덮는다) */
export function fadeIn(ctx: CanvasRenderingContext2D, r: Rect, startedAt: number, ms = 200): void {
  const p = since(startedAt, ms);
  if (p >= 1) return;
  ctx.save();
  ctx.globalAlpha = 1 - easeOut(p);
  ctx.fillStyle = T.bg;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.restore();
}
