// 화면 배치. 렌더러와 입력(버튼 영역)이 같은 값을 쓴다.
import type { Dir } from '../sim/types';

/**
 * 화면 모드. main이 창 크기가 바뀔 때마다 정한다.
 * touch: 손가락 조작 (가상 방향 패드·엄지 버튼·끌기 미리보기 띄우기)
 * compact: 휴대폰 가로 화면처럼 작은 화면 (모바일 전용 배치, 터치 영역 44px 이상)
 */
/** fontScale: 옵션 '글자 크기' · mapZoom: 옵션 '던전 확대' (기본 1.5배) */
export const UI = { cards: false, touch: false, compact: false, fontScale: 1, mapZoom: 1.5 };

/** 옵션 '글자 크기' 단계 [2026-12-13 QA] */
export const FONT_SCALES: readonly { v: number; label: string }[] = [
  { v: 0.9, label: '작게' },
  { v: 1, label: '보통' },
  { v: 1.15, label: '크게' },
  { v: 1.3, label: '아주 크게' },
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
  /** 화면 중앙 판정 과녁 버튼 (PC·모바일 공통: 받아치기·연속·지원 탭, 스왑 판정 때는 스왑 버튼 겸용) */
  tap: Rect;
  axe: Rect;
  potion: Rect;
  retreat: Rect;
  /** 전 직업 공통 거리 조절 버튼: 다가가기(거리 -1) · 물러나기(거리 +1) */
  approach: Rect;
  retreatStep: Rect;
  distance: Rect;
  /** 판정 레인: 양쪽 끝(또는 방향별 한쪽)에서 노트가 흘러와 정중앙 과녁에 겹칠 때 입력한다 */
  lane: Rect;
  enemyX: number;
  /** 거리 1일 때 상대가 서는 바닥 높이 */
  enemyGround: number;
  /** 거리 1일 때 상대 그림 크기 */
  enemySize: number;
}

/** 블랙서바이벌식 대치 화면: 중앙 상대, 위 체력, 오른쪽 상대 정보, 왼쪽 아래 내 초상화, 아래 스킬·버튼 (가로 화면 기준) */
export function combatLayout(w: number, h: number): CombatLayout {
  const L = UI.compact ? combatLayoutCompact(w, h) : combatLayoutPc(w, h);
  return UI.cards ? cardLayout(L, w, h) : L;
}

/** 카드 전투 시험: 손패가 놓이는 띠 */
export function cardRowRect(w: number, h: number): Rect {
  if (UI.compact) {
    const s = Math.max(0.78, Math.min(1, Math.min(w / 900, h / 420)));
    const x = 10 + 216 * s + 8;
    const ch = Math.round(104 * s);
    return { x, y: h - 8 - ch, w: w - 10 - x, h: ch };
  }
  const s = Math.max(0.55, Math.min(1.1, Math.min(w / 1100, h / 640)));
  const side = 12 * s + 280 * s + 12;
  const ch = 124 * s;
  return { x: side, y: h - 12 * s - ch, w: w - side * 2, h: ch };
}

/** 카드 전투 시험 배치: 행동·스왑·소모품·이동 버튼을 화면 밖으로 치우고 그 자리에 손패를 놓는다 (y는 남겨 방어 영역 계산에 쓴다) */
function cardLayout(L: CombatLayout, w: number, h: number): CombatLayout {
  const row = cardRowRect(w, h);
  const off = (r: Rect, y: number): Rect => ({ x: -9999, y, w: r.w, h: r.h });
  L.actions = L.actions.map((r) => off(r, r.y));
  L.swap = off(L.swap, L.swap.y);
  L.axe = off(L.axe, L.axe.y);
  if (!UI.compact) {
    L.potion = off(L.potion, L.potion.y);
    L.approach = off(L.approach, L.approach.y);
    L.retreatStep = off(L.retreatStep, L.retreatStep.y);
    L.distance = off(L.distance, L.distance.y);
    return L;
  }
  const top = row.y - 26 * L.s;
  L.portrait = { x: 10, y: h - 10 - 84 * L.s, w: 216 * L.s, h: 84 * L.s };
  L.retreat = { x: 10, y: L.portrait.y - 30 * L.s - MIN_TOUCH, w: 130 * L.s, h: MIN_TOUCH };
  // 물약 자리는 방어 영역의 오른쪽 끝 기준으로만 쓴다
  L.potion = { x: w + 2, y: top, w: L.potion.w, h: L.potion.h };
  L.approach = off(L.approach, top);
  L.retreatStep = off(L.retreatStep, top);
  L.distance = off(L.distance, top);
  const mid = L.lane.y + L.lane.h;
  const dy = top - 6 - mid;
  L.lane = { ...L.lane, y: L.lane.y + dy };
  L.tap = { ...L.tap, y: L.tap.y + dy };
  L.enemyGround += dy;
  return L;
}

function combatLayoutPc(w: number, h: number): CombatLayout {
  const s = Math.max(0.55, Math.min(1.1, Math.min(w / 1100, h / 640)));
  const pad = 12 * s;
  const btn = 68 * s;
  const bottomY = h - pad - btn;
  // 오른쪽 아래: 스왑(가장 크게) 위로 물약·투척, 그 위에 후퇴
  const swap = { x: w - pad - btn * 1.9, y: bottomY, w: btn * 1.9, h: btn };
  const half = (swap.w - pad * 0.6) / 2;
  const potion = { x: swap.x, y: bottomY - pad * 0.6 - btn, w: half, h: btn };
  const axe = { x: swap.x + half + pad * 0.6, y: potion.y, w: half, h: btn };
  const retreat = { x: swap.x, y: potion.y - pad * 0.6 - btn * 0.8, w: swap.w, h: btn * 0.8 };
  const portrait = { x: pad, y: h - pad - 128 * s, w: 280 * s, h: 128 * s };
  // 행동 버튼 4개는 화면 아래 가운데 (판정 레인 바로 밑: 눈을 덜 옮기게)
  const actions: Rect[] = [];
  const aw = btn * 1.15;
  const ag = pad * 0.6;
  const ax = w / 2 - (aw * 4 + ag * 3) / 2;
  for (let i = 0; i < 4; i++) actions.push({ x: ax + i * (aw + ag), y: bottomY, w: aw, h: btn });
  const laneW = Math.max(aw * 4 + ag * 3, 500 * s);
  const laneH = 58 * s;
  const lane = { x: w / 2 - laneW / 2, y: bottomY - pad * 0.8 - laneH, w: laneW, h: laneH };
  // 화면 정중앙 판정 과녁 (PC·모바일 공통: 공격 받아치기 기믹을 화면 중앙에 모은다)
  const tapSz = Math.max(64, Math.round(laneH * 1.24));
  const tap = { x: w / 2 - tapSz / 2, y: lane.y + lane.h / 2 - tapSz / 2, w: tapSz, h: tapSz };
  const topBar = { x: w * 0.22, y: pad, w: w * 0.56, h: 62 * s };
  const info = { x: w - pad - 220 * s, y: topBar.y + topBar.h + pad, w: 220 * s, h: 200 * s };
  const log = { x: pad, y: topBar.y + topBar.h + pad, w: 320 * s, h: 150 * s };
  // 전술 거리 트랙 + 양옆 공통 다가가기/물러나기 버튼 (판정 레인 위 중앙)
  const distH = 38 * s;
  const distY = lane.y - pad - 24 * s - distH;
  const distW = 248 * s;
  const moveW = 96 * s;
  const moveGap = 8 * s;
  const distance = { x: w / 2 - distW / 2, y: distY, w: distW, h: distH };
  const approach = { x: distance.x - moveGap - moveW, y: distY, w: moveW, h: distH };
  const retreatStep = { x: distance.x + distW + moveGap, y: distY, w: moveW, h: distH };
  return {
    s,
    topBar,
    info,
    log,
    portrait,
    actions,
    swap,
    tap,
    axe,
    potion,
    retreat,
    approach,
    retreatStep,
    distance,
    lane,
    enemyX: w / 2,
    enemyGround: distance.y - pad * 2.4,
    enemySize: Math.min(h * 0.48, w * 0.33),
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
  // 오른쪽 여백은 물약(힐)·추후 특수능력용으로 비워 둔다
  const info = { x: w - pad - 200 * s, y: topBar.y + topBar.h + pad, w: 200 * s, h: Math.max(60, potion.y - pad - (topBar.y + topBar.h + pad)) };
  const log = { x: pad, y: topBar.y + topBar.h + pad, w: 250 * s, h: Math.max(40, retreat.y - pad - (topBar.y + topBar.h + pad)) };
  const dx = portrait.x + portrait.w + pad;
  const dw = Math.max(120, swap.x - pad - dx);
  const distH = Math.round(34 * s);
  const distance = { x: dx, y: h - pad - distH, w: dw, h: distH };
  // 모바일: 초상화 오른쪽 빈 공간(거리 트랙 바로 위)에 공통 다가가기/물러나기 버튼 배치
  const moveH = Math.max(36, distance.y - portrait.y - 4);
  const moveY = distance.y - 4 - moveH;
  const moveGap = 6;
  const moveW = (dw - moveGap) / 2;
  const approach = { x: dx, y: moveY, w: moveW, h: moveH };
  const retreatStep = { x: dx + moveW + moveGap, y: moveY, w: moveW, h: moveH };
  // 판정 레인과 중앙 과녁: 화면 정중앙 대칭 (왼손 행동 버튼과 오른손 물약·교체 사이)
  const laneH = Math.max(46, Math.round(50 * s));
  const halfAvail = Math.max(92, Math.min(w / 2 - px, potion.x - pad - w / 2));
  const lane = { x: w / 2 - halfAvail, y: Math.min(moveY, portrait.y) - 8 - laneH, w: halfAvail * 2, h: laneH };
  const tapSz = Math.max(68, Math.round(laneH * 1.38));
  const tap = { x: w / 2 - tapSz / 2, y: lane.y + lane.h / 2 - tapSz / 2, w: tapSz, h: tapSz };
  return {
    s,
    topBar,
    info,
    log,
    portrait,
    actions,
    swap,
    tap,
    axe,
    potion,
    retreat,
    approach,
    retreatStep,
    distance,
    lane,
    enemyX: w / 2,
    enemyGround: lane.y - pad - 14 * s,
    enemySize: Math.min(h * 0.44, w * 0.29),
  };
}

/**
 * 실전 던전 노-윈도우(배경 창 없음) 방어 패턴 전개 영역.
 * 상단 보스/상태 바 아래부터 하단 거리·행동·초상화 버튼 위까지 넓게 펼치며,
 * PC·모바일 모든 전투 버튼 및 HUD와 겹치지 않는 안전 영역을 반환한다.
 */
export function combatDefenseBounds(w: number, h: number): Rect {
  const L = combatLayout(w, h);
  const s = L.s;
  if (UI.compact) {
    const left = L.retreat.x + L.retreat.w + 8;
    const right = L.potion.x - 8;
    const top = L.topBar.y + L.topBar.h + 24 * s;
    const bot = Math.min(L.approach.y, L.portrait.y) - 8;
    const aw = Math.max(210, right - left);
    const ah = Math.max(116, bot - top);
    const x = left + Math.max(0, (right - left - aw) / 2);
    return { x, y: top, w: aw, h: ah };
  }
  const top = L.topBar.y + L.topBar.h + 32 * s;
  const bot = L.distance.y - 24 * s;
  const rightLim = Math.min(L.info.x, L.retreat.x) - 10 * s;
  const leftLim = Math.max(24 * s, w - rightLim);
  const halfW = Math.min(L.enemyX - leftLim, rightLim - L.enemyX, 370 * s);
  const aw = Math.max(320 * s, halfW * 2);
  const availH = Math.max(160 * s, bot - top);
  const ah = Math.min(availH, 420 * s);
  const y = top + (availH - ah) * 0.5;
  return { x: L.enemyX - aw / 2, y, w: aw, h: ah };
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
  /** 발밑 상자·시체·이벤트 상호작용 버튼 (대상이 있을 때만 표시) */
  interact: Rect;
  dpad: DPad | null;
  /** PC: 화면 아래 가운데 단축 막대 (무기 2칸 · 물약 · 투척 · 열쇠 · 지도 · 가방) */
  hotbar: Hotbar | null;
  /** 턴제 던전: 공격 · 스킬 · 기다리기 */
  turn: TurnButtons;
}

export interface TurnButtons {
  basic: Rect;
  skill1: Rect;
  skill2: Rect;
  weapon: Rect;
  wait: Rect;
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
  const s = Math.max(0.7, Math.min(1.0, (w - 40) / 860));
  const bh = Math.round(58 * s);
  const gap = Math.round(6 * s);
  const swapGap = Math.round(20 * s);
  const secGap = Math.round(14 * s);
  const ww = Math.round(148 * s);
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
    // 오른쪽 끝에 세로로: 아래부터 공격 · 스킬 1 · 스킬 2 · 무기 스킬 · 대기
    const ab = Math.round(Math.max(48, Math.min(66, h * 0.092)));
    const ax = w - 16 - ab;
    const ay = (ax - 10 > hb.box.x + hb.box.w ? h - 16 : hb.box.y - 10) - ab;
    const at = (i: number): Rect => ({ x: ax, y: ay - i * (ab + 10), w: ab, h: ab });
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
      turn: { basic: at(0), skill1: at(1), skill2: at(2), weapon: at(3), wait: at(4) },
    };
  }
  const pad = 12;
  // 아래 줄(엄지): 공격 · 스킬 1 · 스킬 2 · 무기 스킬 / 윗줄: 대기 · 교체 · 물약 · 가방 · 지도
  const gap = 8;
  const b = Math.max(54, Math.min(76, Math.round(h * 0.18)));
  const u = Math.max(46, Math.min(58, Math.round(h * 0.135)));
  const big = (i: number): Rect => ({ x: w - pad - b - i * (b + gap), y: h - pad - b, w: b, h: b });
  const small = (i: number): Rect => ({ x: w - pad - u - i * (u + gap), y: h - pad - b - 10 - u, w: u, h: u });
  const turn: TurnButtons = { basic: big(0), skill1: big(1), skill2: big(2), weapon: big(3), wait: small(0) };
  const swap = small(1);
  const potion = small(2);
  const bag = small(3);
  const map = small(4);
  const interact = { x: w - pad - (b * 2 + gap), y: swap.y - gap - MIN_TOUCH - 4, w: b * 2 + gap, h: MIN_TOUCH + 4 };
  const key = Math.max(52, Math.min(64, Math.round(h * 0.15)));
  const size = key * 3;
  const area = { x: pad, y: h - pad - size, w: size, h: size };
  return { map, bag, potion, swap, sprint: null, interact, turn, dpad: { area, cx: area.x + size / 2, cy: area.y + size / 2, key }, hotbar: null };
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
