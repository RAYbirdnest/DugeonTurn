// 근거리 3직업 전용 수행형 방어 시스템 (방향 2: 리듬 타이밍 대기 완전 제거).
// - 전사 (warrior): 「방패 각도 막기」 — 중앙 방패 코어를 목표 가드 박스로 끌어다 넣으면 즉시 완벽 방어 (다단은 1→2→3 연속 통과)
// - 바바리안 (barbarian): 「정면 가로베기」 — 화면에 그어지는 적의 붉은 공격 궤적선(1~3개)을 드래그로 가로질러 베어 끊어내면 즉시 완벽 쳐내기
// - 도적 (rogue): 「그림자 스텝」 — 적 공격 궤적 바깥의 보라색 사각지대 발판(1~3개)을 클릭·터치하거나 스쳐 밟으면 즉시 완벽 흘려내기
// 모든 근거리 방어는 제한 시간 안에 목표를 완수하는 즉시 Perfect 반격이 발동하며, 일부만 수행해도 비율만큼 피해가 줄어든다.
import { TICK_MS } from '../sim/constants';
import { currentWeapon } from '../sim/combat';
import type { Grade } from '../sim/data';
import type { Check, GameState } from '../sim/types';
import { combatDefenseBounds, combatLayout, FONT, fontPx, UI, type Rect } from './layout';
import { isRangedDefense } from './rangedDefense';
import { isRangerPatternDefense } from './rangerDefense';
import { fit, roundRect } from './theme';

export type MeleeDefenseClass = 'warrior' | 'barbarian' | 'rogue';

export interface ShieldBoxTarget {
  id: number;
  /** 정규화 좌표 (0..1) */
  nx: number;
  ny: number;
  /** 박스 반지름(정규화 단축 비율) */
  r: number;
  done: boolean;
  hitAt: number;
  swap?: boolean;
}

export interface SlashLineTarget {
  id: number;
  /** 정규화 끝점 좌표 (0..1) */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cut: boolean;
  cutAt: number;
  swap?: boolean;
}

export interface ShadowPadTarget {
  id: number;
  nx: number;
  ny: number;
  r: number;
  stepped: boolean;
  hitAt: number;
  swap?: boolean;
}

export interface MeleeDefenseState {
  checkId: number;
  startTick: number;
  classId: MeleeDefenseClass;
  pointerId: number | null;
  resolved: boolean;
  // 전사 방패 각도 막기
  coreX: number;
  coreY: number;
  dragging: boolean;
  boxes: ShieldBoxTarget[];
  // 바바리안 정면 가로베기
  slashes: SlashLineTarget[];
  slashTrail: { x: number; y: number }[];
  lastDragPt: { x: number; y: number } | null;
  // 도적 그림자 스텝
  pads: ShadowPadTarget[];
  rogueX: number;
  rogueY: number;
  afterimages: { x: number; y: number; at: number }[];
}

export interface MeleeActionResult {
  hit: boolean;
  allDone: boolean;
  fx?: { x1: number; y1: number; x2: number; y2: number };
}

/** 근거리 3직업(전사·바바리안·도적)이 근접 무기를 들고 싸울 때 전용 수행형 방어를 사용한다 */
export function isMeleePatternDefense(state: GameState): boolean {
  if (state.phase !== 'combat' || state.encounter === null) return false;
  if (isRangerPatternDefense(state) || isRangedDefense(state)) return false;
  const cls = state.hero.classId;
  if (cls !== 'warrior' && cls !== 'barbarian' && cls !== 'rogue') return false;
  return !currentWeapon(state.hero).ranged;
}

/** 근거리 수행형 방어 아레나 영역 (그리기와 입력 판정이 동일한 좌표를 공유 · windowless=실전 던전 넓은 영역) */
export function meleeDefenseArena(w: number, h: number, windowless = false): Rect {
  if (windowless) return combatDefenseBounds(w, h);
  const L = combatLayout(w, h);
  const s = L.s;
  const aw = Math.min(w - (UI.compact ? 24 : 56), Math.max(UI.compact ? 284 : 330, 420 * s));
  const maxH = Math.max(124, L.lane.y - L.topBar.y - 44 * s);
  const ah = Math.min(maxH, Math.max(UI.compact ? 142 : 164, 210 * s));
  const x = Math.max(12, Math.min(w - aw - 12, L.enemyX - aw / 2));
  const y = Math.max(L.topBar.y + 34 * s, Math.min(L.lane.y - ah - 10 * s, h * 0.43 - ah * 0.45));
  return { x, y, w: aw, h: ah };
}

function arenaInner(arena: Rect): { ix: number; iy: number; iw: number; ih: number } {
  const padX = 16;
  const padTop = 28;
  const padBot = 14;
  return {
    ix: arena.x + padX,
    iy: arena.y + padTop,
    iw: Math.max(40, arena.w - padX * 2),
    ih: Math.max(40, arena.h - padTop - padBot),
  };
}

/** 넓은 실전 영역에서도 박스·발판 크기가 과도하게 커지지 않도록 그리기와 판정이 공유하는 유효 단축 기준 */
function effMinDim(arena: Rect): number {
  const inner = arenaInner(arena);
  return Math.min(Math.min(inner.iw, inner.ih), UI.compact ? 190 : 240);
}

function toScreen(arena: Rect, nx: number, ny: number): { x: number; y: number } {
  const { ix, iy, iw, ih } = arenaInner(arena);
  return { x: ix + nx * iw, y: iy + ny * ih };
}

function toNorm(arena: Rect, x: number, y: number): { nx: number; ny: number } {
  const { ix, iy, iw, ih } = arenaInner(arena);
  return {
    nx: Math.max(0.04, Math.min(0.96, (x - ix) / iw)),
    ny: Math.max(0.06, Math.min(0.94, (y - iy) / ih)),
  };
}

function hash01(seed: number): number {
  let x = (seed ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function targetCountFor(state: GameState, c: Check): number {
  if (c.type === 'swap' || c.type === 'support') return 1;
  if (c.bossTag === 'tripleSlash') return 3;
  if (c.type === 'multi') return Math.max(2, Math.min(3, c.beats >= 4 ? 3 : c.beats));
  if (c.type === 'parry') {
    const nm = state.difficulty === 'nightmare';
    return nm && c.difficulty >= 3 ? 2 : 1;
  }
  return 1;
}

function radiusScale(state: GameState, c: Check): number {
  const nm = state.difficulty === 'nightmare' ? 0.9 : 1;
  const diff = c.difficulty >= 4 ? 0.92 : 1;
  return (UI.touch ? 1.14 : 1) * nm * diff;
}

/** 체크 시작 시 근거리 직업별 전용 방어 상태 생성 */
export function createMeleeDefense(state: GameState, c: Check): MeleeDefenseState {
  const cls: MeleeDefenseClass = state.hero.classId === 'barbarian' ? 'barbarian' : state.hero.classId === 'rogue' ? 'rogue' : 'warrior';
  const count = targetCountFor(state, c);
  const rs = radiusScale(state, c);
  const seed0 = c.id * 97 + c.startTick * 31 + c.monsterId * 13;

  const boxes: ShieldBoxTarget[] = [];
  const slashes: SlashLineTarget[] = [];
  const pads: ShadowPadTarget[] = [];

  if (cls === 'warrior') {
    const r = Math.max(0.11, Math.min(0.18, 0.145 * rs));
    if (c.type === 'swap') {
      boxes.push({ id: 1, nx: c.id % 2 === 0 ? 0.84 : 0.16, ny: 0.5, r: r * 1.12, done: false, hitAt: 0, swap: true });
    } else if (count === 1) {
      let nx = 0.82;
      let ny = 0.5;
      if (c.type === 'swipe') {
        nx = c.dir === 'left' ? 0.16 : 0.84;
        ny = 0.5;
      } else if (c.type === 'support') {
        nx = c.dir === 'left' ? 0.2 : 0.8;
        ny = 0.28;
      } else {
        const spots: readonly [number, number][] = [
          [0.16, 0.5],
          [0.84, 0.5],
          [0.22, 0.24],
          [0.78, 0.24],
          [0.22, 0.76],
          [0.78, 0.76],
        ];
        const pick = spots[Math.floor(hash01(seed0) * spots.length)];
        nx = pick[0];
        ny = pick[1];
      }
      boxes.push({ id: 1, nx, ny, r, done: false, hitAt: 0 });
    } else {
      const seq2: readonly (readonly [number, number])[] = hash01(seed0) < 0.5 ? [[0.18, 0.34], [0.82, 0.66]] : [[0.82, 0.34], [0.18, 0.66]];
      const seq3: readonly (readonly [number, number])[] =
        hash01(seed0) < 0.5
          ? [[0.18, 0.32], [0.5, 0.22], [0.82, 0.68]]
          : [[0.82, 0.32], [0.5, 0.22], [0.18, 0.68]];
      const seq = count >= 3 ? seq3 : seq2;
      seq.forEach(([nx, ny], i) => {
        boxes.push({ id: i + 1, nx, ny, r: r * 0.94, done: false, hitAt: 0 });
      });
    }
  } else if (cls === 'barbarian') {
    if (c.type === 'swap') {
      slashes.push({ id: 1, x1: 0.22, y1: 0.22, x2: 0.78, y2: 0.78, cut: false, cutAt: 0, swap: true });
    } else if (count === 1) {
      if (c.type === 'swipe') {
        const left = c.dir === 'left';
        slashes.push({ id: 1, x1: left ? 0.22 : 0.78, y1: 0.16, x2: left ? 0.28 : 0.72, y2: 0.86, cut: false, cutAt: 0 });
      } else {
        const patterns: readonly [number, number, number, number][] = [
          [0.22, 0.18, 0.78, 0.82],
          [0.78, 0.18, 0.22, 0.82],
          [0.5, 0.14, 0.5, 0.86],
          [0.18, 0.52, 0.82, 0.48],
        ];
        const p = patterns[Math.floor(hash01(seed0) * patterns.length)];
        slashes.push({ id: 1, x1: p[0], y1: p[1], x2: p[2], y2: p[3], cut: false, cutAt: 0 });
      }
    } else if (count === 2) {
      const flip = hash01(seed0) < 0.5;
      slashes.push(
        { id: 1, x1: flip ? 0.18 : 0.34, y1: 0.18, x2: flip ? 0.38 : 0.18, y2: 0.84, cut: false, cutAt: 0 },
        { id: 2, x1: flip ? 0.64 : 0.82, y1: 0.18, x2: flip ? 0.82 : 0.62, y2: 0.84, cut: false, cutAt: 0 },
      );
    } else {
      slashes.push(
        { id: 1, x1: 0.18, y1: 0.2, x2: 0.26, y2: 0.82, cut: false, cutAt: 0 },
        { id: 2, x1: 0.44, y1: 0.16, x2: 0.56, y2: 0.84, cut: false, cutAt: 0 },
        { id: 3, x1: 0.82, y1: 0.2, x2: 0.74, y2: 0.82, cut: false, cutAt: 0 },
      );
    }
  } else {
    // rogue: 그림자 스텝 (사각지대 발판 1~3개)
    const r = Math.max(0.11, Math.min(0.18, 0.145 * rs));
    if (c.type === 'swap') {
      pads.push({ id: 1, nx: c.id % 2 === 0 ? 0.8 : 0.2, ny: 0.42, r: r * 1.12, stepped: false, hitAt: 0, swap: true });
    } else if (count === 1) {
      const spots: readonly [number, number][] =
        c.type === 'swipe'
          ? c.dir === 'left'
            ? [[0.18, 0.45]]
            : [[0.82, 0.45]]
          : [
              [0.18, 0.36],
              [0.82, 0.36],
              [0.2, 0.66],
              [0.8, 0.66],
            ];
      const p = spots[Math.floor(hash01(seed0) * spots.length)];
      pads.push({ id: 1, nx: p[0], ny: p[1], r, stepped: false, hitAt: 0 });
    } else if (count === 2) {
      const flip = hash01(seed0) < 0.5;
      pads.push(
        { id: 1, nx: flip ? 0.18 : 0.82, ny: 0.36, r: r * 0.96, stepped: false, hitAt: 0 },
        { id: 2, nx: flip ? 0.82 : 0.18, ny: 0.58, r: r * 0.96, stepped: false, hitAt: 0 },
      );
    } else {
      const flip = hash01(seed0) < 0.5;
      pads.push(
        { id: 1, nx: flip ? 0.18 : 0.82, ny: 0.32, r: r * 0.92, stepped: false, hitAt: 0 },
        { id: 2, nx: 0.5, ny: 0.24, r: r * 0.92, stepped: false, hitAt: 0 },
        { id: 3, nx: flip ? 0.82 : 0.18, ny: 0.66, r: r * 0.92, stepped: false, hitAt: 0 },
      );
    }
  }

  return {
    checkId: c.id,
    startTick: c.startTick,
    classId: cls,
    pointerId: null,
    resolved: false,
    coreX: 0.5,
    coreY: 0.5,
    dragging: false,
    boxes,
    slashes,
    slashTrail: [],
    lastDragPt: null,
    pads,
    rogueX: 0.5,
    rogueY: 0.78,
    afterimages: [],
  };
}

/** 2D 선분 교차 판정 (바바리안 정면 가로베기) */
function segmentsCross(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number): boolean {
  const ccw = (px: number, py: number, qx: number, qy: number, rx: number, ry: number): number => (qy - py) * (rx - qx) - (qx - px) * (ry - qy);
  const d1 = ccw(ax, ay, bx, by, cx, cy);
  const d2 = ccw(ax, ay, bx, by, dx, dy);
  const d3 = ccw(cx, cy, dx, dy, ax, ay);
  const d4 = ccw(cx, cy, dx, dy, bx, by);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
  return false;
}

function pointSegDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 <= 0.0001) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function checkWarriorBoxHit(st: MeleeDefenseState, arena: Rect, nowMs: number): MeleeActionResult {
  const nextBox = st.boxes.find((b) => !b.done);
  if (nextBox === undefined) return { hit: false, allDone: true };
  const minDim = effMinDim(arena);
  const cPt = toScreen(arena, st.coreX, st.coreY);
  const bPt = toScreen(arena, nextBox.nx, nextBox.ny);
  const hitR = nextBox.r * minDim * 1.18;
  if (Math.hypot(cPt.x - bPt.x, cPt.y - bPt.y) <= hitR) {
    nextBox.done = true;
    nextBox.hitAt = nowMs;
    const allDone = st.boxes.every((b) => b.done);
    if (allDone) {
      st.resolved = true;
      st.dragging = false;
      st.pointerId = null;
    }
    const center = toScreen(arena, 0.5, 0.5);
    return { hit: true, allDone, fx: { x1: center.x, y1: center.y, x2: bPt.x, y2: bPt.y } };
  }
  return { hit: false, allDone: false };
}

function checkRoguePadHit(st: MeleeDefenseState, arena: Rect, x: number, y: number, nowMs: number): MeleeActionResult {
  const nextPad = st.pads.find((p) => !p.stepped);
  if (nextPad === undefined) return { hit: false, allDone: true };
  const minDim = effMinDim(arena);
  const prev = toScreen(arena, st.rogueX, st.rogueY);
  // 남은 발판 중 밟힌 곳을 즉시 처리(순서 부담 없이 직관적인 빈틈 밟기)
  for (const p of st.pads) {
    if (p.stepped) continue;
    const pt = toScreen(arena, p.nx, p.ny);
    const hitR = p.r * minDim * (UI.touch ? 1.38 : 1.24);
    if (Math.hypot(x - pt.x, y - pt.y) <= hitR) {
      st.afterimages.push({ x: prev.x, y: prev.y, at: nowMs });
      if (st.afterimages.length > 5) st.afterimages.shift();
      p.stepped = true;
      p.hitAt = nowMs;
      st.rogueX = p.nx;
      st.rogueY = p.ny;
      const allDone = st.pads.every((q) => q.stepped);
      if (allDone) {
        st.resolved = true;
        st.pointerId = null;
      }
      return { hit: true, allDone, fx: { x1: prev.x, y1: prev.y, x2: pt.x, y2: pt.y } };
    }
  }
  return { hit: false, allDone: false };
}

function checkBarbarianCut(st: MeleeDefenseState, arena: Rect, x0: number, y0: number, x1: number, y1: number, nowMs: number): MeleeActionResult {
  const moved = Math.hypot(x1 - x0, y1 - y0);
  if (moved < 6) return { hit: false, allDone: false };
  for (const sl of st.slashes) {
    if (sl.cut) continue;
    const p1 = toScreen(arena, sl.x1, sl.y1);
    const p2 = toScreen(arena, sl.x2, sl.y2);
    const midX = (p1.x + p2.x) / 2;
    const midY = (p1.y + p2.y) / 2;
    const crossed = segmentsCross(x0, y0, x1, y1, p1.x, p1.y, p2.x, p2.y);
    const nearMid = moved >= 16 && pointSegDist(midX, midY, x0, y0, x1, y1) <= (UI.touch ? 34 : 26);
    if (crossed || nearMid) {
      sl.cut = true;
      sl.cutAt = nowMs;
      const allDone = st.slashes.every((s) => s.cut);
      if (allDone) {
        st.resolved = true;
        st.pointerId = null;
      }
      return { hit: true, allDone, fx: { x1: x0, y1: y0, x2: x1, y2: y1 } };
    }
  }
  return { hit: false, allDone: false };
}

export function meleeDefenseDown(
  st: MeleeDefenseState,
  arena: Rect,
  x: number,
  y: number,
  pointerId: number,
  nowMs: number,
): MeleeActionResult {
  if (st.resolved) return { hit: false, allDone: true };
  if (st.classId === 'warrior') {
    const nextBox = st.boxes.find((b) => !b.done);
    // 스왑 방패 박스는 직접 눌러도 즉시 발동
    if (nextBox !== undefined && nextBox.swap === true) {
      const bPt = toScreen(arena, nextBox.nx, nextBox.ny);
      if (Math.hypot(x - bPt.x, y - bPt.y) <= nextBox.r * effMinDim(arena) * 1.45) {
        st.coreX = nextBox.nx;
        st.coreY = nextBox.ny;
        return checkWarriorBoxHit(st, arena, nowMs);
      }
    }
    const cPt = toScreen(arena, st.coreX, st.coreY);
    const pad = UI.touch ? 34 : 26;
    const inArena = x >= arena.x - pad && x <= arena.x + arena.w + pad && y >= arena.y - pad && y <= arena.y + arena.h + pad;
    if (inArena || Math.hypot(x - cPt.x, y - cPt.y) <= 68) {
      st.pointerId = pointerId;
      st.dragging = true;
      if (Math.hypot(x - cPt.x, y - cPt.y) <= 58) {
        const n = toNorm(arena, x, y);
        st.coreX = n.nx;
        st.coreY = n.ny;
      }
      return checkWarriorBoxHit(st, arena, nowMs);
    }
    return { hit: false, allDone: false };
  }
  if (st.classId === 'barbarian') {
    st.pointerId = pointerId;
    st.lastDragPt = { x, y };
    st.slashTrail = [{ x, y }];
    return { hit: false, allDone: false };
  }
  // rogue: 클릭/터치로 바로 빈틈 밟기 + 드래그 연속 밟기 지원
  st.pointerId = pointerId;
  return checkRoguePadHit(st, arena, x, y, nowMs);
}

export function meleeDefenseMove(
  st: MeleeDefenseState,
  arena: Rect,
  x: number,
  y: number,
  pointerId: number,
  nowMs: number,
): MeleeActionResult {
  if (st.resolved || st.pointerId !== pointerId) return { hit: false, allDone: false };
  if (st.classId === 'warrior') {
    if (!st.dragging) return { hit: false, allDone: false };
    const n = toNorm(arena, x, y);
    st.coreX = n.nx;
    st.coreY = n.ny;
    return checkWarriorBoxHit(st, arena, nowMs);
  }
  if (st.classId === 'barbarian') {
    const prev = st.lastDragPt ?? { x, y };
    st.lastDragPt = { x, y };
    st.slashTrail.push({ x, y });
    if (st.slashTrail.length > 14) st.slashTrail.shift();
    return checkBarbarianCut(st, arena, prev.x, prev.y, x, y, nowMs);
  }
  return checkRoguePadHit(st, arena, x, y, nowMs);
}

export function meleeDefenseUp(st: MeleeDefenseState, pointerId: number): void {
  if (st.pointerId !== pointerId) return;
  st.pointerId = null;
  st.dragging = false;
  st.lastDragPt = null;
}

/** 키보드 보조 입력 (Space · 방향키 · WASD)으로 근거리 수행형 방어를 깔끔하게 수행한다 */
export function meleeDefenseKey(
  st: MeleeDefenseState,
  arena: Rect,
  dir: 'left' | 'right' | 'up' | 'down' | 'space',
  nowMs: number,
): MeleeActionResult {
  if (st.resolved) return { hit: false, allDone: true };
  if (st.classId === 'warrior') {
    const nextBox = st.boxes.find((b) => !b.done);
    if (nextBox === undefined) return { hit: false, allDone: true };
    const matchDir =
      dir === 'space' ||
      (dir === 'left' && nextBox.nx < 0.45) ||
      (dir === 'right' && nextBox.nx > 0.55) ||
      (dir === 'up' && nextBox.ny < 0.45) ||
      (dir === 'down' && nextBox.ny > 0.55);
    if (!matchDir) return { hit: false, allDone: false };
    st.coreX = nextBox.nx;
    st.coreY = nextBox.ny;
    return checkWarriorBoxHit(st, arena, nowMs);
  }
  if (st.classId === 'barbarian') {
    const sl = st.slashes.find((s) => !s.cut);
    if (sl === undefined) return { hit: false, allDone: true };
    const p1 = toScreen(arena, sl.x1, sl.y1);
    const p2 = toScreen(arena, sl.x2, sl.y2);
    const mx = (p1.x + p2.x) / 2;
    const my = (p1.y + p2.y) / 2;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = (-dy / len) * 44;
    const ny = (dx / len) * 44;
    sl.cut = true;
    sl.cutAt = nowMs;
    const allDone = st.slashes.every((q) => q.cut);
    if (allDone) st.resolved = true;
    return { hit: true, allDone, fx: { x1: mx - nx, y1: my - ny, x2: mx + nx, y2: my + ny } };
  }
  const pad = st.pads.find((p) => !p.stepped);
  if (pad === undefined) return { hit: false, allDone: true };
  const prev = toScreen(arena, st.rogueX, st.rogueY);
  const pt = toScreen(arena, pad.nx, pad.ny);
  st.afterimages.push({ x: prev.x, y: prev.y, at: nowMs });
  pad.stepped = true;
  pad.hitAt = nowMs;
  st.rogueX = pad.nx;
  st.rogueY = pad.ny;
  const allDone = st.pads.every((q) => q.stepped);
  if (allDone) st.resolved = true;
  return { hit: true, allDone, fx: { x1: prev.x, y1: prev.y, x2: pt.x, y2: pt.y } };
}

/** 스왑 패턴(R 키 또는 스왑 버튼) 즉시 완파 처리 */
export function completeMeleeSwap(st: MeleeDefenseState, nowMs: number): void {
  st.resolved = true;
  st.pointerId = null;
  st.dragging = false;
  for (const b of st.boxes) {
    b.done = true;
    b.hitAt = nowMs;
  }
  for (const sl of st.slashes) {
    sl.cut = true;
    sl.cutAt = nowMs;
  }
  for (const p of st.pads) {
    p.stepped = true;
    p.hitAt = nowMs;
  }
}

/** 제한 시간 만료 시점 판정 (전부 완수 = Perfect · 일부 완수 또는 전사 외곽 안전존 = Great/Good/Bad · 미수행 = Miss) */
export function evaluateMeleeDefense(st: MeleeDefenseState): Grade {
  if (st.classId === 'warrior') {
    const total = Math.max(1, st.boxes.length);
    const done = st.boxes.filter((b) => b.done).length;
    if (done >= total) return 'perfect';
    if (done > 0) return done / total >= 0.66 ? 'great' : 'good';
    // 방향 3 보완: 전사 외곽 안전 가드 존(1.85× 반지름)에 코어가 걸쳐 있으면 Great, 절반 이상 접근했으면 Good
    const first = st.boxes[0];
    if (first !== undefined) {
      const d = Math.hypot(st.coreX - first.nx, st.coreY - first.ny);
      if (d <= first.r * 1.85) return 'great';
      const orig = Math.hypot(0.5 - first.nx, 0.5 - first.ny);
      if (orig > 0.05 && d < orig * 0.65) return 'good';
    }
    return 'miss';
  }
  if (st.classId === 'barbarian') {
    const total = Math.max(1, st.slashes.length);
    const done = st.slashes.filter((s) => s.cut).length;
    if (done >= total) return 'perfect';
    if (done === 0) return 'miss';
    const ratio = done / total;
    return ratio >= 0.66 ? 'great' : ratio >= 0.34 ? 'good' : 'bad';
  }
  const total = Math.max(1, st.pads.length);
  const done = st.pads.filter((p) => p.stepped).length;
  if (done >= total) return 'perfect';
  if (done === 0) return 'miss';
  const ratio = done / total;
  return ratio >= 0.66 ? 'great' : ratio >= 0.34 ? 'good' : 'bad';
}

function drawText(
  ctx: CanvasRenderingContext2D,
  str: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'center',
  bold = true,
  baseline: CanvasTextBaseline = 'middle',
  maxPx?: number,
): void {
  ctx.font = `${bold ? 'bold ' : ''}${fontPx(size, maxPx)}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
}

/** 실전 던전(노-윈도우) 상단 콤팩트 플로팅 배지 + 남은 시간 바 */
function drawMeleeWindowlessHeader(
  ctx: CanvasRenderingContext2D,
  arena: Rect,
  s: number,
  title: string,
  accent: string,
  remain: number,
  urgent: boolean,
  pulse: number,
): void {
  const pillW = Math.min(arena.w - 16 * s, 320 * s);
  const pillH = 22 * s;
  const pillX = arena.x + (arena.w - pillW) / 2;
  const pillY = arena.y;
  ctx.fillStyle = 'rgba(12,10,8,0.68)';
  roundRect(ctx, pillX, pillY, pillW, pillH, 11 * s);
  ctx.fill();
  ctx.strokeStyle = urgent ? `rgba(255,90,90,${0.7 + 0.3 * pulse})` : accent;
  ctx.lineWidth = 1.4;
  roundRect(ctx, pillX, pillY, pillW, pillH, 11 * s);
  ctx.stroke();
  drawText(ctx, fit(ctx, title, pillW - 18 * s, 11 * s, true, false, 13), pillX + pillW / 2, pillY + pillH * 0.44, 11 * s, accent, 'center', true, 'middle', 13);
  const barW = pillW - 22 * s;
  const barX = pillX + 11 * s;
  const barY = pillY + pillH - 4 * s;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(barX, barY, barW, 2.6 * s);
  ctx.fillStyle = urgent ? '#ff5a5a' : accent;
  ctx.fillRect(barX, barY, barW * remain, 2.6 * s);
}

/** 근거리 3직업 전용 수행형 방어 오버레이 렌더링 (전사 방패 박스 · 바바리안 정면 가로베기 · 도적 그림자 스텝) */
export function drawMeleeDefenseOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: GameState,
  c: Check,
  st: MeleeDefenseState | null,
  simMs: number,
  realMs: number,
  windowless = false,
): void {
  const arena = meleeDefenseArena(w, h, windowless);
  const L = combatLayout(w, h);
  const s = L.s;
  const cur = st ?? createMeleeDefense(state, c);
  const totalMs = Math.max(250, (c.impactTick - c.startTick) * TICK_MS);
  const leftMs = Math.max(0, c.impactTick * TICK_MS - simMs);
  const remain = Math.max(0, Math.min(1, leftMs / totalMs));
  const urgent = remain < 0.28;
  const accent = cur.classId === 'warrior' ? '#ffd24a' : cur.classId === 'barbarian' ? '#ff6a4a' : '#c084ff';
  const pulse = 0.55 + 0.45 * Math.sin(realMs / 130);

  // 아레나 패널 바탕 (실전 던전 노-윈도우 모드에서는 어두운 창 생략)
  ctx.save();
  if (!windowless) {
    ctx.fillStyle = cur.classId === 'warrior' ? 'rgba(20,16,10,0.88)' : cur.classId === 'barbarian' ? 'rgba(26,11,10,0.88)' : 'rgba(16,10,24,0.88)';
    roundRect(ctx, arena.x, arena.y, arena.w, arena.h, 10 * s);
    ctx.fill();
    ctx.strokeStyle = urgent ? `rgba(255,90,90,${0.65 + 0.35 * pulse})` : accent;
    ctx.lineWidth = urgent ? 2.4 : 1.8;
    roundRect(ctx, arena.x, arena.y, arena.w, arena.h, 10 * s);
    ctx.stroke();
  }

  // 상단 안내 + 남은 시간 바
  const title =
    cur.classId === 'warrior'
      ? c.type === 'swap'
        ? '🛡 방패 스왑 막기 · 파란 박스로 이동 또는 R'
        : cur.boxes.length > 1
          ? `🛡 연속 방패 막기 · 1→${cur.boxes.length} 박스 통과`
          : '🛡 방패 각도 막기 · 방패를 황금 박스로 드래그'
      : cur.classId === 'barbarian'
        ? c.type === 'swap'
          ? '⚔ 스왑 가로베기 · 화살표 방향으로 파란 선 베기 또는 R'
          : `⚔ 정면 가로베기 · 화살표 방향으로 붉은 선 ${cur.slashes.length}줄 베기`
        : c.type === 'swap'
          ? '🗡 그림자 스왑 · 파란 발판 밟기 또는 R'
          : `🗡 그림자 스텝 · 보라 사각지대 ${cur.pads.length}곳 밟기`;
  if (windowless) {
    drawMeleeWindowlessHeader(ctx, arena, s, title, accent, remain, urgent, pulse);
  } else {
    drawText(ctx, fit(ctx, title, arena.w - 22 * s, 11.5 * s, true, false, 14), arena.x + arena.w / 2, arena.y + 12 * s, 11.5 * s, accent, 'center', true, 'middle', 14);
    const barX = arena.x + 12 * s;
    const barY = arena.y + 22 * s;
    const barW = arena.w - 24 * s;
    const barH = 4 * s;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = urgent ? '#ff5a5a' : accent;
    ctx.fillRect(barX, barY, barW * remain, barH);
  }

  const minDim = effMinDim(arena);

  if (cur.classId === 'warrior') {
    const corePt = toScreen(arena, cur.coreX, cur.coreY);
    const nextBox = cur.boxes.find((b) => !b.done);
    // 일반 던전 은은한 유도선 (나이트메어 생략)
    if (nextBox !== undefined && state.difficulty !== 'nightmare') {
      const bPt = toScreen(arena, nextBox.nx, nextBox.ny);
      ctx.save();
      ctx.setLineDash([6 * s, 5 * s]);
      ctx.strokeStyle = nextBox.swap === true ? 'rgba(90,160,255,0.55)' : 'rgba(255,210,74,0.5)';
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.moveTo(corePt.x, corePt.y);
      ctx.lineTo(bPt.x, bPt.y);
      ctx.stroke();
      ctx.restore();
    }
    // 목표 가드 박스들
    for (const b of cur.boxes) {
      const pt = toScreen(arena, b.nx, b.ny);
      const rad = b.r * minDim;
      const isNext = nextBox?.id === b.id;
      const col = b.done ? '#7ee07a' : b.swap === true ? '#5aa0ff' : '#ffd24a';
      // 외곽 안전 가드 존 (방향 3 보완: 은은한 점선 박스)
      if (!b.done && isNext) {
        ctx.save();
        ctx.setLineDash([4 * s, 4 * s]);
        ctx.strokeStyle = b.swap === true ? 'rgba(90,160,255,0.35)' : 'rgba(255,210,74,0.32)';
        ctx.lineWidth = 1.4;
        const or = rad * 1.55;
        roundRect(ctx, pt.x - or, pt.y - or, or * 2, or * 2, 10 * s);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = b.done
        ? 'rgba(20,56,24,0.62)'
        : isNext
          ? windowless
            ? `rgba(28,22,10,${0.66 + 0.14 * pulse})`
            : `rgba(255,210,74,${0.14 + 0.12 * pulse})`
          : windowless
            ? 'rgba(18,14,10,0.5)'
            : 'rgba(255,210,74,0.08)';
      roundRect(ctx, pt.x - rad, pt.y - rad, rad * 2, rad * 2, 8 * s);
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = isNext ? 2.6 : 1.5;
      roundRect(ctx, pt.x - rad, pt.y - rad, rad * 2, rad * 2, 8 * s);
      ctx.stroke();
      const label = b.done ? '✓' : b.swap === true ? '⇄' : cur.boxes.length > 1 ? String(b.id) : '🛡';
      drawText(ctx, label, pt.x, pt.y + 1, 16 * s, col, 'center', true, 'middle', 20);
    }
    // 중앙 방패 코어
    const coreR = Math.max(UI.touch ? 22 : 18, minDim * 0.13);
    ctx.fillStyle = cur.dragging ? 'rgba(255,220,120,0.32)' : 'rgba(40,30,18,0.92)';
    ctx.beginPath();
    ctx.arc(corePt.x, corePt.y, coreR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffe28a';
    ctx.lineWidth = cur.dragging ? 3 : 2;
    ctx.stroke();
    drawText(ctx, '🛡', corePt.x, corePt.y + 1, 15 * s, '#fff3c4', 'center', true, 'middle', 19);
  } else if (cur.classId === 'barbarian') {
    // 적의 붉은 공격 궤적선
    for (const sl of cur.slashes) {
      const p1 = toScreen(arena, sl.x1, sl.y1);
      const p2 = toScreen(arena, sl.x2, sl.y2);
      const mx = (p1.x + p2.x) / 2;
      const my = (p1.y + p2.y) / 2;
      if (sl.cut) {
        ctx.save();
        ctx.strokeStyle = 'rgba(126,224,122,0.55)';
        ctx.lineWidth = 3 * s;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(mx - 10 * s, my - 6 * s);
        ctx.moveTo(mx + 10 * s, my + 6 * s);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        drawText(ctx, '✓ 격파', mx, my, 12 * s, '#7ee07a', 'center', true, 'middle', 14);
        ctx.restore();
      } else {
        const col = sl.swap === true ? '#5aa0ff' : '#ff4d4d';
        ctx.save();
        if (windowless) {
          ctx.strokeStyle = 'rgba(10,4,4,0.52)';
          ctx.lineWidth = 10 * s;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
        ctx.strokeStyle = sl.swap === true ? 'rgba(90,160,255,0.28)' : `rgba(255,70,70,${0.22 + 0.16 * pulse})`;
        ctx.lineWidth = 14 * s;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        ctx.strokeStyle = col;
        ctx.lineWidth = 4 * s;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        // 가로베기 파훼 방향 화살표 가이드 (궤적에 수직으로 가로지르는 명확한 시작→끝 화살표)
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        let ux = -dy / len;
        let uy = dx / len;
        // 직관적인 긋기 방향 통일: 수평 성분 우세 시 좌→우, 수직 성분 우세 시 위→아래
        if (Math.abs(ux) >= Math.abs(uy)) {
          if (ux < 0) {
            ux = -ux;
            uy = -uy;
          }
        } else if (uy < 0) {
          ux = -ux;
          uy = -uy;
        }
        const halfSpan = Math.max(28 * s, Math.min(42 * s, minDim * 0.32));
        const sx = mx - ux * halfSpan;
        const sy = my - uy * halfSpan;
        const ex = mx + ux * halfSpan;
        const ey = my + uy * halfSpan;
        const ang = Math.atan2(uy, ux);
        const guideCol = sl.swap === true ? '#9ad2ff' : '#ffd86b';

        // 점선 절단 가이드 선
        ctx.setLineDash([5 * s, 4 * s]);
        ctx.strokeStyle = guideCol;
        ctx.lineWidth = 2.4 * s;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.setLineDash([]);

        // 시작점 원
        ctx.fillStyle = guideCol;
        ctx.beginPath();
        ctx.arc(sx, sy, 3.6 * s, 0, Math.PI * 2);
        ctx.fill();

        // 끝점 선명한 채움 화살촉(▶)
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(ang);
        ctx.fillStyle = '#fff5cc';
        ctx.strokeStyle = guideCol;
        ctx.lineWidth = 1.6 * s;
        ctx.beginPath();
        ctx.moveTo(8 * s, 0);
        ctx.lineTo(-6 * s, -6.5 * s);
        ctx.lineTo(-3 * s, 0);
        ctx.lineTo(-6 * s, 6.5 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // 시작→끝으로 반복 이동하는 긋기 셰브론 애니메이션
        const prog = ((realMs + sl.id * 180) % 720) / 720;
        const ax = sx + (ex - sx) * prog;
        const ay = sy + (ey - sy) * prog;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(ang);
        ctx.globalAlpha = Math.sin(prog * Math.PI) * 0.95;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.6 * s;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-4 * s, -6 * s);
        ctx.lineTo(4 * s, 0);
        ctx.lineTo(-4 * s, 6 * s);
        ctx.stroke();
        ctx.restore();
        ctx.restore();
        drawText(ctx, sl.swap === true ? '⇄' : '✂', sx - ux * 9 * s, sy - uy * 9 * s, 11 * s, '#fff0c4', 'center', true, 'middle', 14);
      }
    }
    if (cur.slashTrail.length >= 2) {
      ctx.save();
      ctx.strokeStyle = '#ffb84a';
      ctx.lineWidth = 4 * s;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cur.slashTrail[0].x, cur.slashTrail[0].y);
      for (let i = 1; i < cur.slashTrail.length; i++) ctx.lineTo(cur.slashTrail[i].x, cur.slashTrail[i].y);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // 도적 그림자 스텝: 중앙 붉은 적 공격 위험 띠 + 외곽 보라색 사각지대 발판
    ctx.save();
    ctx.fillStyle = `rgba(220,45,65,${0.14 + 0.08 * pulse})`;
    ctx.beginPath();
    ctx.ellipse(arena.x + arena.w * 0.5, arena.y + arena.h * 0.56, arena.w * 0.24, arena.h * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,90,90,0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    drawText(ctx, '위험', arena.x + arena.w * 0.5, arena.y + arena.h * 0.56, 10.5 * s, 'rgba(255,140,140,0.75)', 'center', true, 'middle', 12);
    ctx.restore();

    for (const img of cur.afterimages) {
      const age = realMs - img.at;
      if (age > 450) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 0.55 * (1 - age / 450));
      ctx.fillStyle = '#b978ff';
      ctx.beginPath();
      ctx.arc(img.x, img.y, 11 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const p of cur.pads) {
      const pt = toScreen(arena, p.nx, p.ny);
      const rad = p.r * minDim;
      const col = p.stepped ? '#7ee07a' : p.swap === true ? '#5aa0ff' : '#c98aff';
      ctx.fillStyle = p.stepped
        ? 'rgba(24,58,28,0.62)'
        : p.swap === true
          ? windowless
            ? 'rgba(14,28,54,0.72)'
            : 'rgba(90,160,255,0.2)'
          : windowless
            ? `rgba(28,12,46,${0.66 + 0.12 * pulse})`
            : `rgba(185,120,255,${0.16 + 0.12 * pulse})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = p.stepped ? 1.8 : 2.6;
      ctx.stroke();
      const label = p.stepped ? '✓' : p.swap === true ? '⇄' : cur.pads.length > 1 ? String(p.id) : '스텝';
      drawText(ctx, label, pt.x, pt.y + 1, 13 * s, col, 'center', true, 'middle', 16);
    }

    const rPt = toScreen(arena, cur.rogueX, cur.rogueY);
    ctx.fillStyle = '#e8c4ff';
    ctx.beginPath();
    ctx.moveTo(rPt.x, rPt.y - 10 * s);
    ctx.lineTo(rPt.x + 8 * s, rPt.y);
    ctx.lineTo(rPt.x, rPt.y + 10 * s);
    ctx.lineTo(rPt.x - 8 * s, rPt.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.restore();
}
