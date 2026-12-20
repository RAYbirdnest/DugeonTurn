// 근거리 3직업 전용 수행형 방어 시스템 (방향 2: 리듬 타이밍 대기 완전 제거).
// - 전사 (warrior): 「방패 각도 막기」 — 중앙 방패 코어를 목표 가드 박스로 끌어다 넣으면 즉시 완벽 방어 (다단은 1→2→3 연속 통과)
// - 바바리안 (barbarian): 「정면 가로베기」 — 화면에 그어지는 적의 붉은 공격 궤적선(1~3개)을 드래그로 가로질러 베어 끊어내면 즉시 완벽 쳐내기
// - 도적 (rogue): 「그림자 스텝」 — 적 공격 궤적 바깥의 보라색 사각지대 발판(1~3개)을 클릭·터치하거나 스쳐 밟으면 즉시 완벽 흘려내기
// 모든 근거리 방어는 제한 시간 안에 목표를 완수하는 즉시 Perfect 반격이 발동하며, 일부만 수행해도 비율만큼 피해가 줄어든다.
import { TICK_MS } from '../sim/constants';
import { currentWeapon } from '../sim/combat';
import type { Grade } from '../sim/data';
import type { Check, CheckAffix, GameState } from '../sim/types';
import { combatDefenseBounds, combatLayout, FONT, fontPx, UI, type Rect } from './layout';
import { isRangedDefense } from './rangedDefense';
import { isRangerPatternDefense } from './rangerDefense';
import { AFFIX_LABEL } from './affix';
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

/** 도적 A안: 적의 붉은 공격선·위험 범위 예고 (바깥 안전 지점에 보라 단검 잔영 배치) */
export interface RogueAttackBand {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** 공격선 폭 비율(단축 대비) */
  width: number;
}

export interface MeleeDefenseState {
  checkId: number;
  startTick: number;
  classId: MeleeDefenseClass;
  pointerId: number | null;
  resolved: boolean;
  // 전직업 Perfect 난이도(신속·정밀·무오조작·강적 스케일링) 추적
  difficulty: number;
  nightmare: boolean;
  judgeBonusMs: number;
  mistakes: number;
  preciseHits: number;
  totalHits: number;
  keyAssisted: boolean;
  dragHitThisStroke: boolean;
  dragDistThisStroke: number;
  missFlashes: { x: number; y: number; at: number }[];
  // 전사 방패 각도 막기
  coreX: number;
  coreY: number;
  dragging: boolean;
  boxes: ShieldBoxTarget[];
  // 바바리안 정면 가로베기
  slashes: SlashLineTarget[];
  slashTrail: { x: number; y: number }[];
  lastDragPt: { x: number; y: number } | null;
  // 도적 그림자 도약 (A안)
  pads: ShadowPadTarget[];
  rogueBands: RogueAttackBand[];
  rogueX: number;
  rogueY: number;
  afterimages: { x: number; y: number; at: number }[];
  /** v1.6 나이트메어 패턴 변형 */
  affixes: CheckAffix[];
  bornMs: number;
  /** 가짜 표적 (누르거나 지나가면 오조작) */
  decoys: { nx: number; ny: number; r: number; touched: boolean }[];
  /** 떠도는 표적의 원래 자리 */
  base: { nx: number; ny: number; x1?: number; x2?: number }[];
}

/** 변형: 지금 표적이 보이는지 (기억: 처음 0.7초만 · 깜박임: 0.3초마다) */
export function meleeTargetsVisible(st: MeleeDefenseState, nowMs: number): boolean {
  const age = nowMs - st.bornMs;
  if (st.affixes.includes('memory') && age > 700) return false;
  if (st.affixes.includes('blink') && age > 600 && Math.floor(age / 300) % 2 === 1) return false;
  return true;
}

/** 변형: 떠도는 표적 위치 갱신 (그리기·판정 전에 부른다) */
export function meleeAffixTick(st: MeleeDefenseState, nowMs: number): void {
  if (!st.affixes.includes('drift')) return;
  const t = (nowMs - st.bornMs) / 1000;
  st.boxes.forEach((b, i) => {
    const o = st.base[i];
    if (o === undefined || b.done) return;
    b.nx = Math.max(0.1, Math.min(0.9, o.nx + Math.sin(t * 1.7 + i * 2.1) * 0.09));
    b.ny = Math.max(0.12, Math.min(0.88, o.ny + Math.cos(t * 1.3 + i) * 0.07));
  });
  st.slashes.forEach((sl, i) => {
    const o = st.base[i];
    if (o === undefined || sl.cut || o.x1 === undefined || o.x2 === undefined) return;
    const dx = Math.sin(t * 1.5 + i * 1.7) * 0.08;
    sl.x1 = Math.max(0.06, Math.min(0.94, o.x1 + dx));
    sl.x2 = Math.max(0.06, Math.min(0.94, o.x2 + dx));
  });
}


export interface SlashCutFx {
  lx1: number;
  ly1: number;
  lx2: number;
  ly2: number;
  sx1: number;
  sy1: number;
  sx2: number;
  sy2: number;
  ix: number;
  iy: number;
  precise: boolean;
}

export interface MeleeActionResult {
  hit: boolean;
  allDone: boolean;
  fx?: { x1: number; y1: number; x2: number; y2: number };
  cutFx?: SlashCutFx;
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

/** v1.8 이펙트: 방금 막은 상자(전사)·도약한 자리(도적)·벤 선 가운데(바바리안)의 화면 좌표와 크기 */
export function meleeLastHitPoint(st: MeleeDefenseState, arena: Rect): { x: number; y: number; size: number } | null {
  const md = effMinDim(arena);
  if (st.classId === 'warrior') {
    const b = [...st.boxes].reverse().find((t) => t.done);
    if (b === undefined) return null;
    const p = toScreen(arena, b.nx, b.ny);
    return { ...p, size: Math.max(70, b.r * md * 2.6) };
  }
  if (st.classId === 'barbarian') {
    const sl = [...st.slashes].reverse().find((t) => t.cut);
    if (sl === undefined) return null;
    const p = toScreen(arena, (sl.x1 + sl.x2) / 2, (sl.y1 + sl.y2) / 2);
    return { ...p, size: md * 0.6 };
  }
  const p = toScreen(arena, st.rogueX, st.rogueY);
  return { ...p, size: md * 0.55 };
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
  const chain = c.affixes?.includes('chain') === true ? 1 : 0;
  return Math.min(3, baseTargetCount(state, c) + chain);
}

function baseTargetCount(state: GameState, c: Check): number {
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
  const rogueBands: RogueAttackBand[] = [];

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
    // rogue A안: 적 붉은 공격선/위험 범위 예고 → 바깥 안전 지점에 보라 단검 잔영 1~3개 배치
    const r = Math.max(0.11, Math.min(0.18, 0.142 * rs));
    if (c.type === 'swap') {
      const goRight = c.id % 2 === 0;
      rogueBands.push({ x1: goRight ? 0.38 : 0.62, y1: 0.08, x2: goRight ? 0.32 : 0.68, y2: 0.92, width: 0.36 });
      pads.push({ id: 1, nx: goRight ? 0.82 : 0.18, ny: 0.44, r: r * 1.08, stepped: false, hitAt: 0, swap: true });
    } else if (count === 1) {
      if (c.type === 'swipe') {
        const goLeft = c.dir === 'left';
        rogueBands.push({ x1: goLeft ? 0.68 : 0.32, y1: 0.08, x2: goLeft ? 0.64 : 0.36, y2: 0.92, width: 0.44 });
        pads.push({ id: 1, nx: goLeft ? 0.17 : 0.83, ny: 0.46, r, stepped: false, hitAt: 0 });
      } else {
        const spots: readonly [number, number][] = [
          [0.17, 0.36],
          [0.83, 0.36],
          [0.18, 0.66],
          [0.82, 0.66],
        ];
        const p = spots[Math.floor(hash01(seed0) * spots.length)];
        const diag = p[0] < 0.5 ? 0.08 : -0.08;
        rogueBands.push({ x1: 0.5 + diag, y1: 0.08, x2: 0.5 - diag * 0.5, y2: 0.92, width: 0.34 });
        pads.push({ id: 1, nx: p[0], ny: p[1], r, stepped: false, hitAt: 0 });
      }
    } else if (count === 2) {
      const flip = hash01(seed0) < 0.5;
      rogueBands.push(
        { x1: 0.5, y1: 0.08, x2: 0.5, y2: 0.92, width: 0.28 },
        { x1: 0.22, y1: flip ? 0.74 : 0.26, x2: 0.78, y2: flip ? 0.26 : 0.74, width: 0.22 },
      );
      pads.push(
        { id: 1, nx: flip ? 0.17 : 0.83, ny: 0.34, r: r * 0.95, stepped: false, hitAt: 0 },
        { id: 2, nx: flip ? 0.83 : 0.17, ny: 0.64, r: r * 0.95, stepped: false, hitAt: 0 },
      );
    } else {
      const flip = hash01(seed0) < 0.5;
      rogueBands.push(
        { x1: 0.5, y1: 0.42, x2: 0.5, y2: 0.94, width: 0.26 },
        { x1: 0.18, y1: 0.52, x2: 0.82, y2: 0.52, width: 0.2 },
      );
      pads.push(
        { id: 1, nx: flip ? 0.16 : 0.84, ny: 0.3, r: r * 0.9, stepped: false, hitAt: 0 },
        { id: 2, nx: 0.5, ny: 0.2, r: r * 0.9, stepped: false, hitAt: 0 },
        { id: 3, nx: flip ? 0.84 : 0.16, ny: 0.76, r: r * 0.9, stepped: false, hitAt: 0 },
      );
    }
  }

  // 가짜 표적: 진짜 표적과 겹치지 않는 자리에 붉은 표적 1~2개 (전사·도적)
  const affixes = c.affixes ?? [];
  const decoys: MeleeDefenseState['decoys'] = [];
  if (affixes.includes('decoy') && cls !== 'barbarian') {
    const real = cls === 'warrior' ? boxes : pads;
    const spots: readonly [number, number][] = [[0.5, 0.22], [0.5, 0.8], [0.2, 0.5], [0.8, 0.5], [0.3, 0.3], [0.7, 0.72], [0.7, 0.3], [0.3, 0.72]];
    const want = 1 + Math.floor(hash01(seed0 + 5) * 2);
    for (let i = 0; i < spots.length && decoys.length < want; i++) {
      const sp = spots[(i + Math.floor(hash01(seed0 + 9) * spots.length)) % spots.length];
      if (real.some((t) => Math.hypot(t.nx - sp[0], t.ny - sp[1]) < 0.26)) continue;
      if (Math.hypot(0.5 - sp[0], 0.5 - sp[1]) < 0.12 && cls === 'warrior') continue;
      decoys.push({ nx: sp[0], ny: sp[1], r: (real[0]?.r ?? 0.14) * 0.9, touched: false });
    }
  }
  const base = cls === 'barbarian' ? slashes.map((sl) => ({ nx: 0, ny: 0, x1: sl.x1, x2: sl.x2 })) : (cls === 'warrior' ? boxes : pads).map((t) => ({ nx: t.nx, ny: t.ny }));

  return {
    affixes,
    bornMs: performance.now(),
    decoys,
    base,
    checkId: c.id,
    startTick: c.startTick,
    classId: cls,
    pointerId: null,
    resolved: false,
    difficulty: c.difficulty,
    nightmare: state.difficulty === 'nightmare',
    judgeBonusMs: state.hero.gear.judgeMs ?? 0,
    mistakes: 0,
    preciseHits: 0,
    totalHits: 0,
    keyAssisted: false,
    dragHitThisStroke: false,
    dragDistThisStroke: 0,
    missFlashes: [],
    coreX: 0.5,
    coreY: 0.5,
    dragging: false,
    boxes,
    slashes,
    slashTrail: [],
    lastDragPt: null,
    pads,
    rogueBands,
    rogueX: 0.5,
    rogueY: 0.8,
    afterimages: [],
  };
}

/** 2D 선분 교차점 계산 (교차하지 않으면 null) */
function segmentIntersection(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
): { x: number; y: number } | null {
  const rX = bx - ax;
  const rY = by - ay;
  const sX = dx - cx;
  const sY = dy - cy;
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-6) return null;
  const t = ((cx - ax) * sY - (cy - ay) * sX) / denom;
  const u = ((cx - ax) * rY - (cy - ay) * rX) / denom;
  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    return { x: ax + t * rX, y: ay + t * rY };
  }
  return null;
}

function pointSegDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 <= 0.0001) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function pushMeleeMistake(st: MeleeDefenseState, x: number, y: number, nowMs: number): void {
  st.mistakes++;
  st.missFlashes.push({ x, y, at: nowMs });
  if (st.missFlashes.length > 6) st.missFlashes.shift();
}

/** 강적·나이트메어·장비 판정 여유를 반영한 Perfect 신속 기준선 (남은 시간 비율 0..1 이상이어야 Perfect 자격) */
export function meleePerfectCutoff(st: MeleeDefenseState): number {
  const diffAdd = Math.min(0.12, (Math.max(0, st.difficulty) / 100) * 0.15);
  const nmAdd = st.nightmare ? 0.06 : 0;
  const gearEase = Math.min(0.08, Math.max(0, st.judgeBonusMs) / 360);
  return Math.max(0.24, Math.min(0.56, 0.36 + diffAdd + nmAdd - gearEase));
}

function checkWarriorBoxHit(st: MeleeDefenseState, arena: Rect, nowMs: number): MeleeActionResult {
  const nextBox = st.boxes.find((b) => !b.done);
  if (nextBox === undefined) return { hit: false, allDone: true };
  const minDim = effMinDim(arena);
  const cPt = toScreen(arena, st.coreX, st.coreY);
  for (const dc of st.decoys) {
    if (dc.touched) continue;
    const dp = toScreen(arena, dc.nx, dc.ny);
    if (Math.hypot(cPt.x - dp.x, cPt.y - dp.y) <= dc.r * minDim) {
      dc.touched = true;
      pushMeleeMistake(st, dp.x, dp.y, nowMs);
    }
  }
  const bPt = toScreen(arena, nextBox.nx, nextBox.ny);
  const boxRad = nextBox.r * minDim;
  const hitR = boxRad * 1.12;
  const d = Math.hypot(cPt.x - bPt.x, cPt.y - bPt.y);
  if (d <= hitR) {
    nextBox.done = true;
    nextBox.hitAt = nowMs;
    st.totalHits++;
    st.dragHitThisStroke = true;
    const precScale = Math.max(0.62, 0.78 - (st.nightmare ? 0.06 : 0) - Math.min(0.08, st.difficulty / 900));
    if (d <= boxRad * precScale) st.preciseHits++;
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

function checkRoguePadHit(st: MeleeDefenseState, arena: Rect, x: number, y: number, nowMs: number, countMistake = false): MeleeActionResult {
  const nextPad = st.pads.find((p) => !p.stepped);
  if (nextPad === undefined) return { hit: false, allDone: true };
  const minDim = effMinDim(arena);
  const prev = toScreen(arena, st.rogueX, st.rogueY);
  for (const dc of st.decoys) {
    if (dc.touched) continue;
    const dp = toScreen(arena, dc.nx, dc.ny);
    if (Math.hypot(x - dp.x, y - dp.y) <= dc.r * minDim * 1.1) {
      dc.touched = true;
      pushMeleeMistake(st, dp.x, dp.y, nowMs);
      return { hit: false, allDone: false };
    }
  }
  // 기억 변형: 번호 순서대로만
  const ordered = st.affixes.includes('memory') && st.pads.length > 1;
  // 남은 안전 지점 중 클릭·터치된 단검 잔영으로 즉시 순간이동 회피
  for (const p of st.pads) {
    if (p.stepped) continue;
    if (ordered && p.id !== nextPad.id) continue;
    const pt = toScreen(arena, p.nx, p.ny);
    const rad = p.r * minDim;
    const hitR = rad * (UI.touch ? 1.32 : 1.18);
    const d = Math.hypot(x - pt.x, y - pt.y);
    if (d <= hitR) {
      st.afterimages.push({ x: prev.x, y: prev.y, at: nowMs });
      if (st.afterimages.length > 5) st.afterimages.shift();
      p.stepped = true;
      p.hitAt = nowMs;
      st.totalHits++;
      const precScale = Math.max(0.58, (UI.touch ? 0.78 : 0.7) - (st.nightmare ? 0.06 : 0) - Math.min(0.08, st.difficulty / 900));
      if (d <= rad * precScale) st.preciseHits++;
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
  if (countMistake) pushMeleeMistake(st, x, y, nowMs);
  return { hit: false, allDone: false };
}

function checkBarbarianCut(st: MeleeDefenseState, arena: Rect, x0: number, y0: number, x1: number, y1: number, nowMs: number): MeleeActionResult {
  const moved = Math.hypot(x1 - x0, y1 - y0);
  if (moved < 6) return { hit: false, allDone: false };
  st.dragDistThisStroke += moved;
  // 선에 닿기만 한 조기 판정을 없애고 실제 선을 가로질러 통과할 때 절단한다
  const trailStart = st.slashTrail.length >= 3 ? st.slashTrail[Math.max(0, st.slashTrail.length - 4)] : { x: x0, y: y0 };
  for (const sl of st.slashes) {
    if (sl.cut) continue;
    const p1 = toScreen(arena, sl.x1, sl.y1);
    const p2 = toScreen(arena, sl.x2, sl.y2);
    const midX = (p1.x + p2.x) / 2;
    const midY = (p1.y + p2.y) / 2;
    const segLen = Math.max(20, Math.hypot(p2.x - p1.x, p2.y - p1.y));
    const hitPt = segmentIntersection(x0, y0, x1, y1, p1.x, p1.y, p2.x, p2.y);
    const midDist = pointSegDist(midX, midY, x0, y0, x1, y1);
    const touchPass = UI.touch && st.dragDistThisStroke >= 24 && moved >= 14 && midDist <= 12;
    if (hitPt !== null || touchPass) {
      const ix = hitPt !== null ? hitPt.x : midX;
      const iy = hitPt !== null ? hitPt.y : midY;
      sl.cut = true;
      sl.cutAt = nowMs;
      st.totalHits++;
      st.dragHitThisStroke = true;
      const precLimit = Math.max(18, segLen * (st.nightmare ? 0.28 : 0.34));
      const precise = Math.hypot(ix - midX, iy - midY) <= precLimit;
      if (precise) st.preciseHits++;
      const allDone = st.slashes.every((s) => s.cut);
      if (allDone) {
        st.resolved = true;
        st.pointerId = null;
      }
      return {
        hit: true,
        allDone,
        fx: { x1: trailStart.x, y1: trailStart.y, x2: x1, y2: y1 },
        cutFx: { lx1: p1.x, ly1: p1.y, lx2: p2.x, ly2: p2.y, sx1: trailStart.x, sy1: trailStart.y, sx2: x1, sy2: y1, ix, iy, precise },
      };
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
      st.dragHitThisStroke = false;
      st.dragDistThisStroke = 0;
      if (Math.hypot(x - cPt.x, y - cPt.y) <= 58) {
        const n = toNorm(arena, x, y);
        st.coreX = n.nx;
        st.coreY = n.ny;
      }
      return checkWarriorBoxHit(st, arena, nowMs);
    }
    pushMeleeMistake(st, x, y, nowMs);
    return { hit: false, allDone: false };
  }
  if (st.classId === 'barbarian') {
    st.pointerId = pointerId;
    st.lastDragPt = { x, y };
    st.slashTrail = [{ x, y }];
    st.dragHitThisStroke = false;
    st.dragDistThisStroke = 0;
    return { hit: false, allDone: false };
  }
  // rogue A안: 보라 단검 잔영 안전 지점을 클릭·터치해 순간이동 회피 (위험 구역·빈 곳 오클릭 시 오조작 기록)
  st.pointerId = pointerId;
  return checkRoguePadHit(st, arena, x, y, nowMs, true);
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
    const prevPt = toScreen(arena, st.coreX, st.coreY);
    st.dragDistThisStroke += Math.hypot(x - prevPt.x, y - prevPt.y);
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

export function meleeDefenseUp(st: MeleeDefenseState, pointerId: number, nowMs = performance.now()): void {
  if (st.pointerId !== pointerId) return;
  if (!st.resolved && !st.dragHitThisStroke && st.dragDistThisStroke >= 28) {
    if (st.classId === 'barbarian' && st.lastDragPt !== null) {
      pushMeleeMistake(st, st.lastDragPt.x, st.lastDragPt.y, nowMs);
    } else if (st.classId === 'warrior') {
      st.mistakes++;
    }
  }
  st.pointerId = null;
  st.dragging = false;
  st.lastDragPt = null;
  st.dragHitThisStroke = false;
  st.dragDistThisStroke = 0;
}

/** 키보드 보조 입력 (Space · 방향키 · WASD)으로 근거리 수행형 방어를 깔끔하게 수행한다 */
export function meleeDefenseKey(
  st: MeleeDefenseState,
  arena: Rect,
  dir: 'left' | 'right' | 'up' | 'down' | 'space',
  nowMs: number,
): MeleeActionResult {
  if (st.resolved) return { hit: false, allDone: true };
  // 키보드 보조 입력은 안정적인 Great 완수용 (Perfect는 직접 마우스·터치 정밀 수행 필요)
  st.keyAssisted = true;
  if (st.classId === 'warrior') {
    const nextBox = st.boxes.find((b) => !b.done);
    if (nextBox === undefined) return { hit: false, allDone: true };
    const matchDir =
      dir === 'space' ||
      (dir === 'left' && nextBox.nx < 0.45) ||
      (dir === 'right' && nextBox.nx > 0.55) ||
      (dir === 'up' && nextBox.ny < 0.45) ||
      (dir === 'down' && nextBox.ny > 0.55);
    if (!matchDir) {
      st.mistakes++;
      return { hit: false, allDone: false };
    }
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
    st.totalHits++;
    const allDone = st.slashes.every((q) => q.cut);
    if (allDone) st.resolved = true;
    return {
      hit: true,
      allDone,
      fx: { x1: mx - nx, y1: my - ny, x2: mx + nx, y2: my + ny },
      cutFx: { lx1: p1.x, ly1: p1.y, lx2: p2.x, ly2: p2.y, sx1: mx - nx, sy1: my - ny, sx2: mx + nx, sy2: my + ny, ix: mx, iy: my, precise: false },
    };
  }
  const pad = st.pads.find((p) => !p.stepped);
  if (pad === undefined) return { hit: false, allDone: true };
  const prev = toScreen(arena, st.rogueX, st.rogueY);
  const pt = toScreen(arena, pad.nx, pad.ny);
  st.afterimages.push({ x: prev.x, y: prev.y, at: nowMs });
  pad.stepped = true;
  pad.hitAt = nowMs;
  st.totalHits++;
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
    if (!b.done) {
      b.done = true;
      b.hitAt = nowMs;
      st.totalHits++;
      st.preciseHits++;
    }
  }
  for (const sl of st.slashes) {
    if (!sl.cut) {
      sl.cut = true;
      sl.cutAt = nowMs;
      st.totalHits++;
      st.preciseHits++;
    }
  }
  for (const p of st.pads) {
    if (!p.stepped) {
      p.stepped = true;
      p.hitAt = nowMs;
      st.totalHits++;
      st.preciseHits++;
    }
  }
}

/**
 * 모든 목표 완수 시점의 최종 등급 산정 (v0.69 Perfect 난이도 개편):
 * - 무오조작 + 신속(황금 P 구간 이내) + 정밀 충족(직접 마우스·터치) 시에만 Perfect(피해 0 + 반격)
 * - 시간 내 일반 완수 또는 오조작 발생 시 Great / Good으로 제한
 */
export function gradeMeleeComplete(st: MeleeDefenseState, c: Check, simMs: number): Grade {
  const totalMs = Math.max(250, (c.impactTick - c.startTick) * TICK_MS);
  const remain = Math.max(0, Math.min(1, (c.impactTick * TICK_MS - simMs) / totalMs));
  const cutoff = meleePerfectCutoff(st);
  const targetCnt =
    st.classId === 'warrior' ? st.boxes.length : st.classId === 'barbarian' ? st.slashes.length : st.pads.length;
  const needPrecise = Math.max(1, Math.ceil(targetCnt * (st.nightmare ? 0.9 : 0.75)));
  if (st.mistakes === 0 && !st.keyAssisted && remain >= cutoff && st.preciseHits >= needPrecise) {
    return 'perfect';
  }
  if (st.mistakes === 0 && (remain >= 0.14 || st.preciseHits >= Math.ceil(targetCnt * 0.5))) {
    return 'great';
  }
  if (st.mistakes <= 1 && remain >= 0.16) return 'great';
  return 'good';
}

/** 제한 시간 만료 시점 판정 (미완수 상태이므로 Perfect 불가 · 일부 완수 또는 전사 외곽 안전존 = Great/Good/Bad · 미수행 = Miss) */
export function evaluateMeleeDefense(st: MeleeDefenseState): Grade {
  if (st.classId === 'warrior') {
    const total = Math.max(1, st.boxes.length);
    const done = st.boxes.filter((b) => b.done).length;
    if (done >= total) return st.mistakes === 0 ? 'great' : 'good';
    if (done > 0) return done / total >= 0.66 ? 'great' : 'good';
    const first = st.boxes[0];
    if (first !== undefined) {
      const d = Math.hypot(st.coreX - first.nx, st.coreY - first.ny);
      if (d <= first.r * 1.85) return 'good';
      const orig = Math.hypot(0.5 - first.nx, 0.5 - first.ny);
      if (orig > 0.05 && d < orig * 0.65) return 'bad';
    }
    return 'miss';
  }
  if (st.classId === 'barbarian') {
    const total = Math.max(1, st.slashes.length);
    const done = st.slashes.filter((s) => s.cut).length;
    if (done >= total) return st.mistakes === 0 ? 'great' : 'good';
    if (done === 0) return 'miss';
    const ratio = done / total;
    return ratio >= 0.66 ? 'great' : ratio >= 0.34 ? 'good' : 'bad';
  }
  const total = Math.max(1, st.pads.length);
  const done = st.pads.filter((p) => p.stepped).length;
  if (done >= total) return st.mistakes === 0 ? 'great' : 'good';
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

/** 남은 시간 바 + 황금 Perfect 컷오프 눈금 표시 */
function drawPerfectTimerBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  remain: number,
  cutoff: number,
  perfectAlive: boolean,
  urgent: boolean,
  accent: string,
): void {
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x, y, w, h);
  const inPerfect = perfectAlive && remain >= cutoff;
  ctx.fillStyle = urgent ? '#ff5a5a' : inPerfect ? '#ffd24a' : accent;
  ctx.fillRect(x, y, w * remain, h);
  const mx = x + w * cutoff;
  ctx.fillStyle = inPerfect ? '#ffffff' : 'rgba(255,210,74,0.55)';
  ctx.fillRect(mx - 1, y - 2, 2, h + 4);
}

/** 도적 A안: 보라색 단검 잔영 아이콘(Canvas 2D) */
function drawDaggerGlyph(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-Math.PI / 4);
  ctx.fillStyle = '#f2dcff';
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.2, r * 0.08);
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.62);
  ctx.lineTo(r * 0.2, r * 0.06);
  ctx.lineTo(0, r * 0.16);
  ctx.lineTo(-r * 0.2, r * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#ffd27a';
  ctx.lineWidth = Math.max(1.8, r * 0.13);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.28, r * 0.14);
  ctx.lineTo(r * 0.28, r * 0.14);
  ctx.moveTo(0, r * 0.16);
  ctx.lineTo(0, r * 0.5);
  ctx.stroke();
  ctx.restore();
}

/** 도적 A안 전용 렌더러: 붉은 적 공격선/범위 예고 → 바깥 보라 단검 잔영 + 도약 화살표 */
function drawRogueShadowLeap(
  ctx: CanvasRenderingContext2D,
  arena: Rect,
  cur: MeleeDefenseState,
  minDim: number,
  s: number,
  pulse: number,
  realMs: number,
  windowless: boolean,
  vis = true,
): void {
  for (const band of cur.rogueBands) {
    const p1 = toScreen(arena, band.x1, band.y1);
    const p2 = toScreen(arena, band.x2, band.y2);
    const halfW = Math.max(16 * s, band.width * minDim * 0.5);
    const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    const len = Math.max(20, Math.hypot(p2.x - p1.x, p2.y - p1.y));
    ctx.save();
    ctx.translate(p1.x, p1.y);
    ctx.rotate(ang);
    ctx.fillStyle = windowless ? `rgba(218,36,54,${0.18 + 0.1 * pulse})` : `rgba(220,42,60,${0.22 + 0.12 * pulse})`;
    roundRect(ctx, 0, -halfW, len, halfW * 2, halfW * 0.35);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,88,88,${0.55 + 0.3 * pulse})`;
    ctx.lineWidth = 1.8 * s;
    roundRect(ctx, 0, -halfW, len, halfW * 2, halfW * 0.35);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,120,104,0.85)';
    ctx.lineWidth = 2.6 * s;
    ctx.setLineDash([8 * s, 5 * s]);
    ctx.beginPath();
    ctx.moveTo(8 * s, 0);
    ctx.lineTo(len - 8 * s, 0);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    drawText(ctx, '적 공격', (p1.x + p2.x) / 2, (p1.y + p2.y) / 2, 10 * s, 'rgba(255,180,170,0.9)', 'center', true, 'middle', 12);
  }

  for (const img of cur.afterimages) {
    const age = realMs - img.at;
    if (age > 450) continue;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 0.6 * (1 - age / 450));
    drawDaggerGlyph(ctx, img.x, img.y, 13 * s, '#b978ff');
    ctx.restore();
  }

  const rPt = toScreen(arena, cur.rogueX, cur.rogueY);
  const nextPad = cur.pads.find((p) => !p.stepped);
  if (nextPad !== undefined) {
    const tgt = toScreen(arena, nextPad.nx, nextPad.ny);
    const dx = tgt.x - rPt.x;
    const dy = tgt.y - rPt.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / dist;
    const uy = dy / dist;
    const ang = Math.atan2(uy, ux);
    const padR = nextPad.r * minDim;
    const sx = rPt.x + ux * 14 * s;
    const sy = rPt.y + uy * 14 * s;
    const ex = tgt.x - ux * (padR + 6 * s);
    const ey = tgt.y - uy * (padR + 6 * s);
    const arrowCol = nextPad.swap === true ? '#7cc0ff' : '#d69eff';
    if (Math.hypot(ex - sx, ey - sy) > 10 * s) {
      ctx.save();
      ctx.setLineDash([6 * s, 4 * s]);
      ctx.strokeStyle = arrowCol;
      ctx.lineWidth = 2.4 * s;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(ang);
      ctx.fillStyle = '#f8e6ff';
      ctx.strokeStyle = arrowCol;
      ctx.lineWidth = 1.4 * s;
      ctx.beginPath();
      ctx.moveTo(7 * s, 0);
      ctx.lineTo(-5 * s, -5.5 * s);
      ctx.lineTo(-2.5 * s, 0);
      ctx.lineTo(-5 * s, 5.5 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      const prog = (realMs % 640) / 640;
      const ax = sx + (ex - sx) * prog;
      const ay = sy + (ey - sy) * prog;
      ctx.translate(ax, ay);
      ctx.rotate(ang);
      ctx.globalAlpha = Math.sin(prog * Math.PI) * 0.95;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4 * s, -5.5 * s);
      ctx.lineTo(4 * s, 0);
      ctx.lineTo(-4 * s, 5.5 * s);
      ctx.stroke();
      ctx.restore();
    }
  }

  for (const p of cur.pads) {
    if (!p.stepped && !vis) continue;
    const pt = toScreen(arena, p.nx, p.ny);
    const rad = p.r * minDim;
    const isNext = nextPad?.id === p.id;
    const col = p.stepped ? '#7ee07a' : p.swap === true ? '#5aa0ff' : '#d294ff';
    ctx.fillStyle = p.stepped
      ? 'rgba(24,58,28,0.62)'
      : p.swap === true
        ? windowless
          ? 'rgba(14,28,54,0.78)'
          : 'rgba(90,160,255,0.24)'
        : windowless
          ? `rgba(28,10,48,${0.72 + 0.14 * pulse})`
          : `rgba(185,120,255,${0.2 + 0.14 * pulse})`;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = p.stepped ? 1.8 : isNext ? 3 : 2;
    ctx.stroke();
    if (!p.stepped) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,216,104,0.75)';
      ctx.lineWidth = 1.4 * s;
      ctx.setLineDash([3 * s, 3 * s]);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, rad * 0.56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      drawDaggerGlyph(ctx, pt.x, pt.y - 2 * s, rad * 0.62, col);
      ctx.restore();
      const sub = p.swap === true ? '⇄' : cur.pads.length > 1 ? String(p.id) : '도약';
      drawText(ctx, sub, pt.x, pt.y + rad * 0.68, 10.5 * s, '#f6e4ff', 'center', true, 'middle', 13);
    } else {
      drawText(ctx, 'OK', pt.x, pt.y + 1, 14 * s, '#7ee07a', 'center', true, 'middle', 17);
    }
  }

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

/** 실전 던전(노-윈도우) 상단 콤팩트 플로팅 배지 + 남은 시간 바 */
function drawMeleeWindowlessHeader(
  ctx: CanvasRenderingContext2D,
  arena: Rect,
  s: number,
  title: string,
  accent: string,
  remain: number,
  cutoff: number,
  perfectAlive: boolean,
  urgent: boolean,
  pulse: number,
): void {
  const pillW = Math.min(arena.w - 16 * s, 336 * s);
  const pillH = 22 * s;
  const pillX = arena.x + (arena.w - pillW) / 2;
  const pillY = arena.y;
  ctx.fillStyle = 'rgba(12,10,8,0.68)';
  roundRect(ctx, pillX, pillY, pillW, pillH, 11 * s);
  ctx.fill();
  ctx.strokeStyle = urgent ? `rgba(255,90,90,${0.7 + 0.3 * pulse})` : perfectAlive && remain >= cutoff ? '#ffd24a' : accent;
  ctx.lineWidth = 1.4;
  roundRect(ctx, pillX, pillY, pillW, pillH, 11 * s);
  ctx.stroke();
  drawText(ctx, fit(ctx, title, pillW - 18 * s, 11 * s, true, false, 13), pillX + pillW / 2, pillY + pillH * 0.44, 11 * s, accent, 'center', true, 'middle', 13);
  const barW = pillW - 22 * s;
  const barX = pillX + 11 * s;
  const barY = pillY + pillH - 4 * s;
  drawPerfectTimerBar(ctx, barX, barY, barW, 2.6 * s, remain, cutoff, perfectAlive, urgent, accent);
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
  meleeAffixTick(cur, realMs);
  const vis = meleeTargetsVisible(cur, realMs);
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

  const cutoff = meleePerfectCutoff(cur);
  const perfectAlive = cur.mistakes === 0 && !cur.keyAssisted;
  const errSuffix = cur.mistakes > 0 ? ' · × 오조작' : '';
  // 상단 안내 + 남은 시간 바 (황금 눈금 안 정밀 완수 = Perfect)
  const title =
    cur.classId === 'warrior'
      ? c.type === 'swap'
        ? `방패 스왑 막기 · 파란 박스 중앙 또는 R${errSuffix}`
        : cur.boxes.length > 1
          ? `연속 방패 막기 · 1→${cur.boxes.length} 중앙 통과${errSuffix}`
          : `방패 각도 막기 · 황금 박스 중앙으로 드래그${errSuffix}`
      : cur.classId === 'barbarian'
        ? c.type === 'swap'
          ? `스왑 가로베기 · 화살표 중앙 베기 또는 R${errSuffix}`
          : `정면 가로베기 · 화살표 중앙 ${cur.slashes.length}줄 베기${errSuffix}`
        : c.type === 'swap'
          ? `그림자 도약 · 안전 단검 ⇄ 클릭 또는 R${errSuffix}`
          : `그림자 도약 · 공격 바깥 보라 단검 ${cur.pads.length}곳 클릭${errSuffix}`;
  if (windowless) {
    drawMeleeWindowlessHeader(ctx, arena, s, title, accent, remain, cutoff, perfectAlive, urgent, pulse);
  } else {
    drawText(ctx, fit(ctx, title, arena.w - 22 * s, 11.5 * s, true, false, 14), arena.x + arena.w / 2, arena.y + 12 * s, 11.5 * s, accent, 'center', true, 'middle', 14);
    const barX = arena.x + 12 * s;
    const barY = arena.y + 22 * s;
    const barW = arena.w - 24 * s;
    const barH = 4 * s;
    drawPerfectTimerBar(ctx, barX, barY, barW, barH, remain, cutoff, perfectAlive, urgent, accent);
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
      if (!b.done && !vis) continue;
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
      if (!b.done && isNext) {
        const cr = rad * 0.56;
        ctx.save();
        ctx.strokeStyle = 'rgba(255,236,156,0.75)';
        ctx.lineWidth = 1.4 * s;
        ctx.setLineDash([3 * s, 3 * s]);
        roundRect(ctx, pt.x - cr, pt.y - cr, cr * 2, cr * 2, 5 * s);
        ctx.stroke();
        ctx.restore();
      }
      const label = b.done ? 'OK' : b.swap === true ? '⇄' : cur.boxes.length > 1 ? String(b.id) : '◈';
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
    drawText(ctx, '◆', corePt.x, corePt.y + 1, 15 * s, '#fff3c4', 'center', true, 'middle', 19);
  } else if (cur.classId === 'barbarian') {
    // 적의 붉은 공격 궤적선
    for (const sl of cur.slashes) {
      if (!sl.cut && !vis) continue;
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
        drawText(ctx, '격파', mx, my, 12 * s, '#7ee07a', 'center', true, 'middle', 14);
        ctx.restore();
      } else {
        const col = sl.swap === true ? '#5aa0ff' : '#ff4d4d';
        ctx.save();
        ctx.lineCap = 'round';
        // 어떤 색 몬스터 위에서도 적 궤적이 뚜렷하게 분리되도록 두꺼운 암색 외곽 Halo + 백색 코어 적용
        ctx.strokeStyle = 'rgba(6,4,10,0.92)';
        ctx.lineWidth = 17 * s;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        ctx.strokeStyle = sl.swap === true ? 'rgba(90,160,255,0.45)' : `rgba(255,70,70,${0.36 + 0.2 * pulse})`;
        ctx.lineWidth = 12 * s;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        ctx.strokeStyle = col;
        ctx.lineWidth = 5.5 * s;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        ctx.strokeStyle = sl.swap === true ? '#e8f6ff' : '#ffe6e6';
        ctx.lineWidth = 2 * s;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        // 가로베기 파훼 방향 화살표 가이드 (궤적에 수직으로 가로지르는 고대비 절단 통로)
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
        const halfSpan = Math.max(32 * s, Math.min(48 * s, minDim * 0.36));
        const sx = mx - ux * halfSpan;
        const sy = my - uy * halfSpan;
        const ex = mx + ux * halfSpan;
        const ey = my + uy * halfSpan;
        const ang = Math.atan2(uy, ux);
        const guideCol = sl.swap === true ? '#ffd86b' : '#4cf4ff';

        // 절단 통로 암색 배경 띠 (붉은/주황 몬스터 위에서도 그을 구간이 한눈에 구분됨)
        ctx.strokeStyle = 'rgba(6,4,10,0.88)';
        ctx.lineWidth = 12 * s;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        // 교차 타격 중심 링
        ctx.fillStyle = 'rgba(6,4,10,0.82)';
        ctx.strokeStyle = guideCol;
        ctx.lineWidth = 2.2 * s;
        ctx.beginPath();
        ctx.arc(mx, my, (8.5 + 1.5 * pulse) * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 고대비 점선 절단 가이드 선
        ctx.setLineDash([6 * s, 4.5 * s]);
        ctx.strokeStyle = guideCol;
        ctx.lineWidth = 3.4 * s;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.setLineDash([]);

        // 시작점 고대비 원
        ctx.fillStyle = 'rgba(6,4,10,0.92)';
        ctx.strokeStyle = guideCol;
        ctx.lineWidth = 2.4 * s;
        ctx.beginPath();
        ctx.arc(sx, sy, 6.2 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx, sy, 2.4 * s, 0, Math.PI * 2);
        ctx.fill();

        // 끝점 선명한 채움 화살촉(▶) + 암색 외곽
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(ang);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = 'rgba(6,4,10,0.95)';
        ctx.lineWidth = 3.4 * s;
        ctx.beginPath();
        ctx.moveTo(11 * s, 0);
        ctx.lineTo(-7 * s, -8.5 * s);
        ctx.lineTo(-3.5 * s, 0);
        ctx.lineTo(-7 * s, 8.5 * s);
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
        ctx.strokeStyle = guideCol;
        ctx.lineWidth = 1.6 * s;
        ctx.stroke();
        ctx.restore();

        // 시작→끝으로 반복 이동하는 이중 긋기 셰브론 애니메이션 (암색 외곽 + 순백 코어)
        for (let k = 0; k < 2; k++) {
          const prog = ((realMs + sl.id * 180 + k * 360) % 720) / 720;
          const ax = sx + (ex - sx) * prog;
          const ay = sy + (ey - sy) * prog;
          ctx.save();
          ctx.translate(ax, ay);
          ctx.rotate(ang);
          ctx.globalAlpha = Math.sin(prog * Math.PI) * 0.98;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.strokeStyle = 'rgba(6,4,10,0.92)';
          ctx.lineWidth = 6 * s;
          ctx.beginPath();
          ctx.moveTo(-5 * s, -7.5 * s);
          ctx.lineTo(5 * s, 0);
          ctx.lineTo(-5 * s, 7.5 * s);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.8 * s;
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
        drawText(ctx, sl.swap === true ? '⇄' : '▸', sx - ux * 12 * s, sy - uy * 12 * s, 12 * s, '#fff4cc', 'center', true, 'middle', 15);
      }
    }
    if (cur.slashTrail.length >= 2) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cur.slashTrail[0].x, cur.slashTrail[0].y);
      for (let i = 1; i < cur.slashTrail.length; i++) ctx.lineTo(cur.slashTrail[i].x, cur.slashTrail[i].y);
      ctx.strokeStyle = 'rgba(6,4,10,0.8)';
      ctx.lineWidth = 8.5 * s;
      ctx.stroke();
      ctx.strokeStyle = '#5ef6ff';
      ctx.lineWidth = 4.6 * s;
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2 * s;
      ctx.stroke();
      ctx.restore();
    }
  } else {
    drawRogueShadowLeap(ctx, arena, cur, minDim, s, pulse, realMs, windowless, vis);
  }

  // 가짜 표적 (붉은 ×)
  for (const dc of cur.decoys) {
    if (!vis && !dc.touched) continue;
    const dp = toScreen(arena, dc.nx, dc.ny);
    const rr = dc.r * minDim;
    ctx.save();
    ctx.globalAlpha = dc.touched ? 0.35 : 0.85;
    ctx.strokeStyle = '#ff4a4a';
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.arc(dp.x, dp.y, rr, 0, Math.PI * 2);
    ctx.stroke();
    drawText(ctx, '×', dp.x, dp.y + 1, 18 * s, '#ff6a6a', 'center', true, 'middle', 22);
    ctx.restore();
  }
  // 변형 이름
  if (cur.affixes.length > 0) {
    const lbl = `나이트메어 변형 · ${cur.affixes.map((a) => AFFIX_LABEL[a]).join(' · ')}${!vis ? ' (기억해서 대응)' : ''}`;
    drawText(ctx, fit(ctx, lbl, arena.w - 16 * s, 10.5 * s, true, false, 13), arena.x + arena.w / 2, arena.y + arena.h - 10 * s, 10.5 * s, '#ff8a9a', 'center', true, 'middle', 13);
  }

  // 오조작 붉은 × 플래시
  for (const mf of cur.missFlashes) {
    const age = realMs - mf.at;
    if (age >= 360) continue;
    const a = 1 - age / 360;
    ctx.save();
    ctx.globalAlpha = a * 0.9;
    drawText(ctx, '×', mf.x, mf.y, 16 * s, '#ff5a5a', 'center', true, 'middle', 20);
    ctx.restore();
  }

  ctx.restore();
}
