// 화면 배치. 렌더러와 입력(버튼 영역)이 같은 값을 쓴다.
import type { Dir } from '../sim/types';

/**
 * 화면 모드. main이 창 크기가 바뀔 때마다 정한다.
 * touch: 손가락 조작 (가상 방향 패드·엄지 버튼·끌기 미리보기 띄우기)
 * compact: 휴대폰 가로 화면처럼 작은 화면 (모바일 전용 배치, 터치 영역 44px 이상)
 */
/** fontScale: 옵션 '글자 크기' · mapZoom: 옵션 '던전 확대' (기본 1.5배) */
export const UI = { touch: false, compact: false, fontScale: 1, mapZoom: 1.5 };

/** 옵션 '글자 크기' 단계 [2026-12-13 QA] */
export const FONT_SCALES: readonly { v: number; label: string }[] = [
  { v: 0.9, label: '작게' },
  { v: 1, label: '보통' },
  { v: 1.15, label: '크게' },
  { v: 1.3, label: '아주 크게' },
];

/** 옵션 '시야' · '밝기' 단계 (1인칭 화면, v6.8) */
export const VIEW_WIDTHS: readonly { v: number; label: string }[] = [
  { v: 0.72, label: '좁게' },
  { v: 0.9, label: '보통' },
  { v: 1.12, label: '넓게' },
];
export const VIEW_LIGHTS: readonly { v: number; label: string }[] = [
  { v: 1, label: '보통' },
  { v: 1.35, label: '밝게' },
  { v: 1.75, label: '아주 밝게' },
];

/** 옵션 '던전 확대' 단계 (탐험 카메라 줌 배율, 기본 1.5×) */
export const MAP_ZOOMS: readonly { v: number; label: string }[] = [
  { v: 1, label: '1.0×' },
  { v: 1.25, label: '1.25×' },
  { v: 1.5, label: '1.5×' },
  { v: 1.75, label: '1.75×' },
  { v: 2, label: '2.0×' },
];

/** 손가락으로 누르기 편한 최소 크기 (px) */
export const MIN_TOUCH = 44;

/**
 * 글자 크기: 작은 화면은 12px, PC는 11px보다 작아지지 않게 하고(2026-12-13 QA: PC 작은 글씨),
 * PC의 작은 글씨(14px 아래)는 조금 키운다. 옵션 '글자 크기' 배율을 곱한다.
 */
export function fontPx(size: number, maxPx?: number): number {
  const base = UI.compact ? Math.max(12, size) : size < 14 ? Math.max(11, size * 1.08) : size;
  const px = Math.round(base * UI.fontScale);
  return maxPx !== undefined ? Math.max(8, Math.min(px, Math.floor(maxPx))) : px;
}

export const FONT = '"Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function inRect(r: Rect, x: number, y: number): boolean {
  return x >= r.x && y >= r.y && x <= r.x + r.w && y <= r.y + r.h;
}

export interface DPad {
  /** 패드 전체 (이 안에서 누르면 방향 입력) */
  area: Rect;
  cx: number;
  cy: number;
  /** 버튼 한 칸 크기 */
  key: number;
  /** 1인칭 돌기 버튼 (패드 왼쪽 · 오른쪽) */
  turnL: Rect;
  turnR: Rect;
}

export interface ExploreLayout {
  map: Rect;
  bag: Rect;
  /** 터치 화면에서만: 물약·무기 교체 버튼과 방향 패드 */
  potion: Rect | null;
  swap: Rect | null;
  /** 터치: 달리기 켜기/끄기 (방향 패드 위) */
  sprint: Rect | null;
  /** 발밑 상자·시체·이벤트 상호작용 버튼 (대상이 있을 때만 표시) */
  interact: Rect;
  dpad: DPad | null;
  /** PC: 화면 아래 가운데 단축 막대 (무기 2칸 · 물약 · 투척 · 열쇠 · 지도 · 가방) */
  hotbar: Hotbar | null;
  /** 턴제 던전: 공격 · 스킬 · 기다리기 */
  turn: TurnButtons;
  /** 기세 칸 (v9.0) */
  momentum: Rect;
}

export interface TurnButtons {
  /** 스킬 네 칸 (v9.8) */
  skills: readonly Rect[];
  basic: Rect;
  weapon: Rect;
  wait: Rect;
  /** 걷어차기 (v5.0) */
  kick: Rect;
}

export interface Hotbar {
  s: number;
  box: Rect;
  main: Rect;
  sub: Rect;
  potion: Rect;
  throwable: Rect;
  key: Rect;
  map: Rect;
  bag: Rect;
}

/** PC 탐험 단축 막대: 늘 보는 정보(지금 무기·물약 수)를 화면 아래 가운데에 모은다 */
function hotbarLayout(w: number, h: number): Hotbar {
  const s = Math.max(0.7, Math.min(1.0, (w - 40) / 920));
  const bh = Math.round(58 * s);
  const gap = Math.round(6 * s);
  const swapGap = Math.round(20 * s);
  const secGap = Math.round(14 * s);
  const ww = Math.round(178 * s);
  const sw = Math.round(74 * s);
  const total = ww * 2 + swapGap + secGap + sw * 3 + gap * 2 + secGap + sw * 2 + gap;
  let x = Math.round((w - total) / 2);
  const y = h - 14 - bh;
  const padX = Math.round(8 * s);
  const padY = Math.round(7 * s);
  const box = { x: x - padX, y: y - padY, w: total + padX * 2, h: bh + padY * 2 };
  const main = { x, y, w: ww, h: bh };
  x += ww + swapGap;
  const sub = { x, y, w: ww, h: bh };
  x += ww + secGap;
  const potion = { x, y, w: sw, h: bh };
  x += sw + gap;
  const throwable = { x, y, w: sw, h: bh };
  x += sw + gap;
  const key = { x, y, w: sw, h: bh };
  x += sw + secGap;
  const map = { x, y, w: sw, h: bh };
  x += sw + gap;
  const bag = { x, y, w: sw, h: bh };
  return { s, box, main, sub, potion, throwable, key, map, bag };
}

/** 탐험 화면 버튼. PC: 오른쪽 위 지도·가방. 터치: 왼쪽 아래 방향 패드 + 오른쪽 아래 엄지 버튼 4개 */
export function exploreLayout(w: number, h: number): ExploreLayout {
  if (!UI.touch) {
    const hb = hotbarLayout(w, h);
    const iw = Math.min(260, Math.round(230 * hb.s));
    const ih = Math.max(34, Math.round(38 * hb.s));
    // 오른쪽 끝에 세로 두 줄
    const ab = Math.round(Math.max(48, Math.min(66, h * 0.092)));
    const ax = w - 16 - ab;
    const al = ax - ab - 10;
    const ay = (al - 10 > hb.box.x + hb.box.w ? h - 16 : hb.box.y - 10) - ab;
    const at = (i: number, col = 0): Rect => ({ x: ax - col * (ab + 10), y: ay - i * (ab + 10), w: ab, h: ab });
    return {
      map: hb.map,
      bag: hb.bag,
      potion: hb.potion,
      // 무기 두 칸 어디를 눌러도 교체
      swap: { x: hb.main.x, y: hb.main.y, w: hb.sub.x + hb.sub.w - hb.main.x, h: hb.main.h },
      // PC: 얼굴 판 아래 상태 줄의 첫 칸 (눌러서 켜고 끈다)
      sprint: null,
      interact: { x: Math.round(w / 2 - iw / 2), y: hb.box.y - ih - 28, w: iw, h: ih },
      dpad: null,
      hotbar: hb,
      // 오른쪽 줄: 공격 · 무기 스킬 · 막기 · 차기 / 그 왼쪽 줄: 스킬 네 칸 (v9.8)
      turn: { basic: at(0), weapon: at(1), wait: at(2), kick: at(3), skills: [0, 1, 2, 3].map((i) => at(i, 1)) },
      // 공격 단추의 왼쪽 곁. 자리가 없으면 아래 막대 위로
      momentum: al - 10 - (hb.box.x + hb.box.w) >= 146 ? { x: al - 10 - 134, y: ay + ab - 30, w: 134, h: 26 } : { x: al - 10 - 134, y: hb.box.y - 34, w: 134, h: 26 },
    };
  }
  const pad = 12;
  // 아래 줄(엄지): 공격 · 스킬 1 · 스킬 2 · 무기 스킬 / 윗줄: 대기 · 교체 · 물약 · 가방 · 지도
  const gap = 8;
  // 돌기 버튼은 패드 양옆에 따로 둔다 (패드·기록 글에 가리지 않게)
  const key = Math.max(48, Math.min(64, Math.round(h * 0.15)));
  const size = key * 3;
  const tw = Math.max(48, Math.min(66, Math.round(key * 1.02)));
  // 윗줄 여섯 칸이 오른쪽 돌기 버튼에 닿지 않을 만큼만 (좁은 휴대폰)
  const room = Math.floor((w - pad * 2 - (tw + 8) * 2 - size - 6 - gap * 5) / 6);
  const u = Math.max(w >= 620 ? 44 : 46, Math.min(58, Math.round(h * 0.135), w >= 620 ? room : 58));
  // 아랫줄 여섯 칸: 공격 · 스킬 넷 · 무기 스킬 (v9.8)
  const b = Math.max(46, Math.min(66, Math.round(h * 0.168), Math.floor((w - pad * 2 - (tw + 8) * 2 - size - 6 - gap * 5) / 6)));
  const big = (i: number): Rect => ({ x: w - pad - b - i * (b + gap), y: h - pad - b, w: b, h: b });
  const small = (i: number): Rect => ({ x: w - pad - u - i * (u + gap), y: h - pad - b - 10 - u, w: u, h: u });
  const turn: TurnButtons = { basic: big(0), skills: [1, 2, 3, 4].map(big), weapon: big(5), wait: small(0), kick: w >= 620 ? small(5) : { x: w - pad - u, y: small(0).y - gap - u, w: u, h: u } };
  const swap = small(1);
  const potion = small(2);
  const bag = small(3);
  const map = small(4);
  // 상호작용: 오른쪽 위 작은 지도의 왼쪽 옆 (지도를 덮지 않게)
  const interact = { x: w - 130 - (b * 2 + gap), y: swap.y - gap - MIN_TOUCH - 4, w: b * 2 + gap, h: MIN_TOUCH + 4 };
  // 기세: 윗줄 바로 위 오른쪽 끝 (작은 지도 아래)
  const mr = w >= 620 ? w - pad : turn.kick.x - gap;
  const momentum = { x: mr - 118, y: small(0).y - 27, w: 118, h: 22 };
  const th = Math.round(key * 1.7);
  const area = { x: pad + tw + 8, y: h - pad - size, w: size, h: size };
  const ty = area.y + (size - th) / 2;
  const turnL = { x: pad, y: ty, w: tw, h: th };
  const turnR = { x: area.x + size + 8, y: ty, w: tw, h: th };
  return { map, bag, potion, swap, sprint: null, interact, turn, dpad: { area, cx: area.x + size / 2, cy: area.y + size / 2, key, turnL, turnR }, hotbar: null, momentum };
}

/** 탐험 화면 왼쪽 위 얼굴 판 아래 상태 줄의 y */
export function statusRowY(): number {
  return (UI.compact ? 64 : 84) + 22;
}

/** 방향 패드에서 누른 위치의 방향 (가운데 작은 원 안은 멈춤) */
export function dpadDir(p: DPad, x: number, y: number): Dir | null {
  const dx = x - p.cx;
  const dy = y - p.cy;
  if (Math.hypot(dx, dy) < p.key * 0.35) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

/** 틱 → m:ss */
export function formatTicks(ticks: number, tickMs: number): string {
  const total = Math.max(0, Math.ceil((ticks * tickMs) / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

/** 전체화면 버튼 자리. 로비는 입장 버튼 왼쪽, 탐험·전투는 오른쪽 위 구석 (PC 탐험은 지도·가방 버튼 왼쪽) */
export function fullscreenButton(w: number, where: 'lobby' | 'explore' | 'combat', lobbyEnterX = 0, lobbyTop = 0): Rect {
  const size = UI.touch ? MIN_TOUCH : 38;
  if (where === 'lobby') return { x: lobbyEnterX - 6 - size, y: Math.max(4, (lobbyTop - size) / 2), w: size, h: size };
  return { x: w - 10 - size, y: 10, w: size, h: size };
}
