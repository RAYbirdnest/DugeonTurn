// 화면 배치. 렌더러와 입력(버튼 영역)이 같은 값을 쓴다.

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
  /** [직업 스킬, 무기 스킬, 기본 공격] */
  skills: Rect[];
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
  const s = Math.max(0.55, Math.min(1.1, Math.min(w / 1100, h / 640)));
  const pad = 12 * s;
  const btn = 68 * s;
  const bottomY = h - pad - btn;
  const retreat = { x: w - pad - btn * 1.5, y: bottomY, w: btn * 1.5, h: btn };
  const potion = { x: retreat.x - pad - btn, y: bottomY, w: btn, h: btn };
  const axe = { x: potion.x - pad * 0.6 - btn, y: bottomY, w: btn, h: btn };
  const swap = { x: axe.x - pad - btn * 1.9, y: bottomY, w: btn * 1.9, h: btn };
  const portrait = { x: pad, y: h - pad - 128 * s, w: 280 * s, h: 128 * s };
  const skills: Rect[] = [];
  for (let i = 0; i < 3; i++) {
    skills.push({ x: portrait.x + portrait.w + pad + i * (btn + pad * 0.6), y: bottomY, w: btn, h: btn });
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
    skills,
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

/** 탐험 화면 오른쪽 위 버튼 */
export function exploreButtons(w: number): { map: Rect; bag: Rect } {
  return {
    map: { x: w - 12 - 84, y: 12, w: 84, h: 38 },
    bag: { x: w - 12 - 84 * 2 - 8, y: 12, w: 84, h: 38 },
  };
}

/** 틱 → m:ss */
export function formatTicks(ticks: number, tickMs: number): string {
  const total = Math.max(0, Math.ceil((ticks * tickMs) / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

/** 직업 선택 화면의 "기록 초기화" 버튼 */
export function selectResetRect(w: number, h: number): Rect {
  return { x: w - 12 - 130, y: h - 12 - 34, w: 130, h: 34 };
}

export function selectLayout(w: number, h: number): Rect[] {
  const cw = Math.min(360, w * 0.43);
  const ch = Math.min(320, h * 0.66);
  const gap = Math.min(28, w * 0.03);
  const x0 = (w - cw * 2 - gap) / 2;
  const y = (h - ch) / 2 + 24;
  return [
    { x: x0, y, w: cw, h: ch },
    { x: x0 + cw + gap, y, w: cw, h: ch },
  ];
}
