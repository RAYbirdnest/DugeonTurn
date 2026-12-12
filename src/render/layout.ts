// 화면 배치. 렌더러와 입력(버튼 영역)이 같은 값을 쓴다.
import type { Dir } from '../sim/types';

/**
 * 화면 모드. main이 창 크기가 바뀔 때마다 정한다.
 * touch: 손가락 조작 (가상 방향 패드·엄지 버튼·끌기 미리보기 띄우기)
 * compact: 휴대폰 가로 화면처럼 작은 화면 (모바일 전용 배치, 터치 영역 44px 이상)
 */
export const UI = { touch: false, compact: false };

/** 손가락으로 누르기 편한 최소 크기 (px) */
export const MIN_TOUCH = 44;

/** 글자 크기: 작은 화면에서는 읽을 수 있게 하한을 둔다 */
export function fontPx(size: number): number {
  return Math.round(UI.compact ? Math.max(12, size) : size);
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

export interface CombatLayout {
  /** UI 배율 */
  s: number;
  topBar: Rect;
  info: Rect;
  log: Rect;
  portrait: Rect;
  /** 직접 고르는 행동 [기본 공격, 직업 스킬, 무기 스킬, 이동] */
  actions: Rect[];
  swap: Rect;
  axe: Rect;
  potion: Rect;
  retreat: Rect;
  distance: Rect;
  enemyX: number;
  /** 거리 1일 때 상대가 서는 바닥 높이 */
  enemyGround: number;
  /** 거리 1일 때 상대 그림 크기 */
  enemySize: number;
}

/** 블랙서바이벌식 대치 화면: 중앙 상대, 위 체력, 오른쪽 상대 정보, 왼쪽 아래 내 초상화, 아래 스킬·버튼 (가로 화면 기준) */
export function combatLayout(w: number, h: number): CombatLayout {
  if (UI.compact) return combatLayoutCompact(w, h);
  const s = Math.max(0.55, Math.min(1.1, Math.min(w / 1100, h / 640)));
  const pad = 12 * s;
  const btn = 68 * s;
  const bottomY = h - pad - btn;
  const retreat = { x: w - pad - btn * 1.5, y: bottomY, w: btn * 1.5, h: btn };
  const potion = { x: retreat.x - pad - btn, y: bottomY, w: btn, h: btn };
  const axe = { x: potion.x - pad * 0.6 - btn, y: bottomY, w: btn, h: btn };
  const swap = { x: axe.x - pad - btn * 1.9, y: bottomY, w: btn * 1.9, h: btn };
  const portrait = { x: pad, y: h - pad - 128 * s, w: 280 * s, h: 128 * s };
  const actions: Rect[] = [];
  const aw = btn * 1.15;
  for (let i = 0; i < 4; i++) {
    actions.push({ x: portrait.x + portrait.w + pad + i * (aw + pad * 0.6), y: bottomY, w: aw, h: btn });
  }
  const topBar = { x: w * 0.22, y: pad, w: w * 0.56, h: 62 * s };
  const info = { x: w - pad - 220 * s, y: topBar.y + topBar.h + pad, w: 220 * s, h: 200 * s };
  const log = { x: pad, y: topBar.y + topBar.h + pad, w: 320 * s, h: 150 * s };
  const distance = { x: w / 2 - 130 * s, y: bottomY - pad - 34 * s, w: 260 * s, h: 34 * s };
  return {
    s,
    topBar,
    info,
    log,
    portrait,
    actions,
    swap,
    axe,
    potion,
    retreat,
    distance,
    enemyX: w / 2,
    enemyGround: distance.y - pad * 2.5,
    enemySize: Math.min(h * 0.5, w * 0.34),
  };
}

/**
 * 휴대폰 가로 화면용 전투 배치: 글자는 키우고, 버튼은 엄지가 닿는 곳에 크게.
 * 왼손 엄지: 행동 2×2 (기본 공격·직업 스킬·무기 스킬·이동), 그 위에 후퇴.
 * 오른손 엄지: 스왑(가장 크게, 맨 오른쪽 아래) 위로 물약·손도끼. 내 초상화는 가운데 아래.
 */
function combatLayoutCompact(w: number, h: number): CombatLayout {
  const s = Math.max(0.78, Math.min(1, Math.min(w / 900, h / 420)));
  const pad = 10;
  const big = Math.max(64, Math.round(72 * s));
  const mid = Math.max(MIN_TOUCH + 12, Math.round(60 * s));
  const swap = { x: w - pad - big * 1.75, y: h - pad - big, w: big * 1.75, h: big };
  const potion = { x: swap.x, y: swap.y - pad - mid, w: (swap.w - pad) / 2, h: mid };
  const axe = { x: potion.x + potion.w + pad, y: potion.y, w: potion.w, h: mid };
  const ab = Math.max(58, Math.round(66 * s));
  const gap = 6;
  const gridY = h - pad - ab * 2 - gap;
  // [이동][무기 스킬] / [기본 공격][직업 스킬] — 가장 자주 누르는 기본 공격이 엄지 바로 아래
  const actions: Rect[] = [
    { x: pad, y: h - pad - ab, w: ab, h: ab },
    { x: pad + ab + gap, y: h - pad - ab, w: ab, h: ab },
    { x: pad + ab + gap, y: gridY, w: ab, h: ab },
    { x: pad, y: gridY, w: ab, h: ab },
  ];
  const retreat = { x: pad, y: gridY - pad - MIN_TOUCH, w: ab * 2 + gap, h: MIN_TOUCH };
  const px = pad + ab * 2 + gap + pad;
  const portrait = { x: px, y: h - pad - 84 * s, w: Math.min(230 * s, swap.x - px - pad - 120), h: 84 * s };
  const topBar = { x: w * 0.24, y: pad, w: w * 0.52, h: 54 * s };
  const info = { x: w - pad - 200 * s, y: topBar.y + topBar.h + pad, w: 200 * s, h: Math.max(60, potion.y - pad - (topBar.y + topBar.h + pad)) };
  const log = { x: pad, y: topBar.y + topBar.h + pad, w: 250 * s, h: Math.max(40, retreat.y - pad - (topBar.y + topBar.h + pad)) };
  const dx = portrait.x + portrait.w + pad;
  const distance = { x: dx, y: h - pad - 30 * s, w: Math.max(110, swap.x - pad - dx), h: 30 * s };
  return {
    s,
    topBar,
    info,
    log,
    portrait,
    actions,
    swap,
    axe,
    potion,
    retreat,
    distance,
    enemyX: w / 2,
    enemyGround: Math.min(distance.y, portrait.y) - pad * 2,
    enemySize: Math.min(h * 0.46, w * 0.3),
  };
}

export interface DPad {
  /** 패드 전체 (이 안에서 누르면 방향 입력) */
  area: Rect;
  cx: number;
  cy: number;
  /** 버튼 한 칸 크기 */
  key: number;
}

export interface ExploreLayout {
  map: Rect;
  bag: Rect;
  /** 터치 화면에서만: 물약·무기 교체 버튼과 방향 패드 */
  potion: Rect | null;
  swap: Rect | null;
  /** 터치: 달리기 켜기/끄기 (방향 패드 위) */
  sprint: Rect | null;
  dpad: DPad | null;
}

/** 탐험 화면 버튼. PC: 오른쪽 위 지도·가방. 터치: 왼쪽 아래 방향 패드 + 오른쪽 아래 엄지 버튼 4개 */
export function exploreLayout(w: number, h: number): ExploreLayout {
  if (!UI.touch) {
    return {
      map: { x: w - 12 - 84, y: 12, w: 84, h: 38 },
      bag: { x: w - 12 - 84 * 2 - 8, y: 12, w: 84, h: 38 },
      potion: null,
      swap: null,
      // PC: 얼굴 판 아래 상태 줄의 첫 칸 (눌러서 켜고 끈다)
      sprint: { x: 4, y: statusRowY(), w: 128, h: 30 },
      dpad: null,
    };
  }
  const pad = 12;
  const b = Math.max(60, Math.min(76, Math.round(h * 0.17)));
  const gap = 10;
  const swap = { x: w - pad - b, y: h - pad - b, w: b, h: b };
  const potion = { x: swap.x - gap - b, y: swap.y, w: b, h: b };
  const bag = { x: swap.x, y: swap.y - gap - b, w: b, h: b };
  const map = { x: potion.x, y: bag.y, w: b, h: b };
  const key = Math.max(52, Math.min(64, Math.round(h * 0.15)));
  const size = key * 3;
  const area = { x: pad, y: h - pad - size, w: size, h: size };
  const sprint = { x: pad, y: area.y - 10 - MIN_TOUCH, w: size, h: MIN_TOUCH };
  return { map, bag, potion, swap, sprint, dpad: { area, cx: area.x + size / 2, cy: area.y + size / 2, key } };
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
  if (where === 'explore' && !UI.touch) return { x: w - 12 - 84 * 2 - 8 - 8 - size, y: 12, w: size, h: size };
  return { x: w - 10 - size, y: 10, w: size, h: size };
}
