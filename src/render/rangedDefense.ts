// 원거리 무기 전용 방어 기믹 (QA 1 · 1-1 — A안: 위험 구역(탄도) 회피형 · QA 11 마법사 고속 난이도 상향).
// · 원거리 무기(활·석궁·지팡이·마도서·마법봉) 장착 시 하단 리듬 노트·슬링 패링을 완전히 제거한다.
// · 적 공격 시 전투 바닥에 붉은 위험 구역(탄도/충격파)과 안전 지대(Safe Pocket)가 예고되며,
//   클릭·탭(즉시 스텝 대시) · 드래그(연속 기동) · 방향키/A·D로 위험 구역을 벗어나 안전 지대로 회피한다.
// · 난이도가 높을수록(엘리트·보스·나이트메어) 안전 지대가 좁아지고, 마법사는 모든 패턴에서 안전 지대가 빠르게 왕복 이동한다.
// · 안전 지대 정중앙(★) 또는 충돌 직전 저스트 스텝(0.48초 이내 진입) 시 Perfect(피해 0 + 요격/비전 반격)!
import { beatTimesMs } from '../judge';
import { currentWeapon } from '../sim/combat';
import { TICK_MS } from '../sim/constants';
import type { Grade } from '../sim/data';
import type { Check, GameState } from '../sim/types';
import { combatDefenseBounds, combatLayout, FONT, fontPx, UI, type Rect } from './layout';
import { fit, roundRect } from './theme';

/** 현재 영웅이 원거리 무기 방어 모드(위험 구역 회피형)를 쓰는지 */
export function isRangedDefense(state: GameState): boolean {
  return currentWeapon(state.hero).ranged;
}

export interface RangedDodgeState {
  checkId: number;
  startTick: number;
  /** 현재 대응 중인 웨이브 인덱스 (단발은 0, 연속 공격은 0..beats-1) */
  stepIdx: number;
  /** 드래그 중인 포인터 ID (없으면 null) */
  pointerId: number | null;
  /** 현재 영웅 토큰 정규화 좌표 (0..1, 아레나 내부) */
  px: number;
  py: number;
  /** 대시 목표 정규화 좌표 (0..1, 클릭/키 입력 시 즉시 반영) */
  tx: number;
  ty: number;
  /** 현재 스텝에서 안전 지대에 진입한 simMs (-1이면 밖) */
  enteredSafeMs: number;
  /** 이번 스텝에서 플레이어가 이동 조작을 했는지 */
  moved: boolean;
  /** 이번 스텝에서 안전 지대에 진입한 적이 있는지 (이탈/오조작 판별용) */
  wasInSafe: boolean;
  /** 이번 스텝 오조작 횟수 (안전 지대 이탈·위험 구역 오클릭 시 Perfect 상한 차단) */
  mistakes: number;
  /** 직전 웨이브 판정 플래시 연출 */
  lastFlash: { at: number; grade: Grade; nx: number; ny: number } | null;
}

export interface SafeZoneSpec {
  sx: number;
  sy: number;
  safeR: number;
  coreR: number;
  shape: 'circle' | 'side';
  sideDir?: 'left' | 'right';
  drifting: boolean;
}

const GRADE_COL: Record<Grade, string> = {
  perfect: '#ffd24a',
  great: '#7ee07a',
  good: '#5aa0ff',
  bad: '#b08ae0',
  miss: '#ff5a5a',
};

function drawTxt(
  ctx: CanvasRenderingContext2D,
  str: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'left',
  bold = false,
  baseline: CanvasTextBaseline = 'top',
  maxPx?: number,
): void {
  ctx.font = `${bold ? 'bold ' : ''}${fontPx(size, maxPx)}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
}

/** 위험 구역 회피 아레나 영역 (그리기와 클릭·드래그 판정이 동일한 함수를 공유 · windowless=실전 던전 넓은 영역) */
export function rangedArenaRect(w: number, h: number, windowless = false): Rect {
  if (windowless) return combatDefenseBounds(w, h);
  const L = combatLayout(w, h);
  const s = L.s;
  if (UI.compact) {
    const leftLim = L.retreat.x + L.retreat.w + 8;
    const rightLim = L.potion.x - 8;
    const aw = Math.max(204, Math.min(340, rightLim - leftLim));
    const topBound = L.topBar.y + L.topBar.h + 26 * s;
    const botBound = L.lane.y + L.lane.h;
    const ah = Math.max(106, Math.min(144, botBound - topBound - 6));
    return { x: L.enemyX - aw / 2, y: Math.max(topBound, botBound - ah), w: aw, h: ah };
  }
  const topBound = L.topBar.y + L.topBar.h + 34 * s;
  const botBound = L.distance.y - 26 * s;
  const aw = Math.min(392 * s, Math.max(264 * s, w * 0.36));
  const ah = Math.max(122 * s, Math.min(168 * s, botBound - topBound - 6 * s));
  return { x: L.enemyX - aw / 2, y: Math.max(topBound, botBound - ah), w: aw, h: ah };
}

function playFieldRect(arena: Rect): Rect {
  const headH = UI.compact ? 22 : Math.round(Math.max(22, Math.min(28, arena.h * 0.165)));
  return { x: arena.x + 6, y: arena.y + headH, w: arena.w - 12, h: arena.h - headH - 6 };
}

function hash01(seed: number): number {
  let h = seed >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 특정 스텝(웨이브)의 안전 지대 좌표·반경 계산 (시뮬레이션 난수 미사용, 결정적) */
export function rangedSafeZone(arena: Rect, state: GameState, c: Check, stepIdx: number, simMs: number): SafeZoneSpec {
  const field = playFieldRect(arena);
  // 넓은 실전 노-윈도우 영역에서도 안전 지대 원 반경이 과도하게 커지지 않도록 단축 기준 상한 적용
  const minDim = Math.min(Math.min(field.w, field.h), UI.compact ? 148 : 178);
  const isMage = state.hero.classId === 'mage';
  const diffNorm = Math.min(1, Math.max(0, c.difficulty / 72)) + (state.difficulty === 'nightmare' ? 0.16 : 0);
  const bonusFactor = Math.min(0.18, (state.hero.gear.judgeMs ?? 0) / 180);

  // QA 11: 마법사는 안전 지대가 더 좁고 모든 패턴에서 원이 빠르게 왕복 이동한다
  const mageTrim = isMage ? 0.038 : 0;
  const baseScale =
    (c.type === 'support'
      ? 0.34 - diffNorm * 0.05
      : c.type === 'swap'
        ? 0.33 - diffNorm * 0.05
        : c.type === 'multi'
          ? 0.31 - diffNorm * 0.06
          : 0.33 - diffNorm * 0.085) - mageTrim;
  const minR = Math.max(UI.touch ? 20 : 17, minDim * (isMage ? 0.185 : 0.21));
  const maxR = minDim * (isMage ? 0.33 : 0.38);
  const safeR = Math.max(minR, Math.min(maxR, minDim * (baseScale + bonusFactor * 0.09)));
  // v0.69 Perfect 난이도 개편: 강적·나이트메어일수록 황금 ★ 중앙 코어 축소
  const coreScale = Math.max(0.28, (isMage ? 0.36 : 0.4) - diffNorm * 0.06 + Math.min(0.12, bonusFactor * 0.6));
  const coreR = Math.max(UI.touch ? 10 : 8.5, safeR * coreScale);

  const padX = safeR + 8;
  const padY = safeR + 6;
  const spanX = Math.max(12, field.w - padX * 2);
  const spanY = Math.max(8, field.h - padY * 2);
  const totalMs = Math.max(400, (c.impactTick - c.startTick) * TICK_MS);
  const prog = Math.max(0, Math.min(1, (simMs - c.startTick * TICK_MS) / totalMs));

  if (c.type === 'swipe') {
    const sx = c.dir === 'left' ? field.x + padX + spanX * 0.12 : field.x + field.w - padX - spanX * 0.12;
    const baseYOff = (hash01(c.id * 97 + c.startTick * 31) - 0.5) * 0.5;
    let sy = field.y + field.h * 0.5 + baseYOff * spanY;
    if (isMage) {
      const freq = 3.2 + diffNorm * 1.1;
      const dir = c.id % 2 === 0 ? 1 : -1;
      sy = field.y + padY + (0.5 + 0.44 * Math.sin(prog * Math.PI * freq * dir + 0.6)) * spanY;
    }
    return { sx, sy, safeR, coreR, shape: 'side', sideDir: c.dir, drifting: isMage };
  }

  const slots: readonly [number, number][] = [
    [0.14, 0.26],
    [0.86, 0.74],
    [0.14, 0.74],
    [0.86, 0.26],
    [0.5, 0.16],
    [0.5, 0.84],
  ];
  const baseIdx = Math.floor(hash01(c.id * 73 + c.startTick * 19 + 11) * slots.length);
  const pickIdx = (baseIdx + stepIdx * 2 + (stepIdx % 2)) % slots.length;
  const [nx, ny] = slots[pickIdx];
  let sx = field.x + padX + nx * spanX;
  let sy = field.y + padY + ny * spanY;

  // QA 11: 마법사는 전 패턴에서 안전 지대 원이 고속으로 좌우·타원 왕복 / 레인저는 고난이도 강공 시 이동
  const drifting = isMage || (c.type === 'parry' && (c.difficulty >= 34 || state.difficulty === 'nightmare'));
  if (drifting) {
    const dir = (c.id + stepIdx) % 2 === 0 ? 1 : -1;
    if (isMage) {
      const speed = (c.type === 'multi' ? 2.6 : 3.4) + diffNorm * (c.type === 'multi' ? 0.85 : 1.15);
      const phase = hash01(c.id * 41 + stepIdx * 17) * Math.PI * 2;
      const ox = Math.sin(prog * Math.PI * speed * dir + phase);
      const oy = Math.cos(prog * Math.PI * (speed * 0.75) * -dir + phase);
      sx = field.x + padX + (0.5 + ox * 0.44) * spanX;
      sy = field.y + padY + (0.5 + oy * 0.36) * spanY;
    } else {
      const driftX = Math.sin(prog * Math.PI * 1.6) * spanX * 0.24 * dir;
      const driftY = Math.cos(prog * Math.PI * 1.6) * spanY * 0.18 * -dir;
      sx = Math.max(field.x + padX, Math.min(field.x + field.w - padX, sx + driftX));
      sy = Math.max(field.y + padY, Math.min(field.y + field.h - padY, sy + driftY));
    }
  }

  return { sx, sy, safeR, coreR, shape: 'circle', drifting };
}

export function createRangedDodge(c: Check): RangedDodgeState {
  return {
    checkId: c.id,
    startTick: c.startTick,
    stepIdx: 0,
    pointerId: null,
    px: 0.5,
    py: 0.5,
    tx: 0.5,
    ty: 0.5,
    enteredSafeMs: -1,
    moved: false,
    wasInSafe: false,
    mistakes: 0,
    lastFlash: null,
  };
}

function normToScreen(arena: Rect, nx: number, ny: number): { x: number; y: number } {
  const f = playFieldRect(arena);
  return { x: f.x + nx * f.w, y: f.y + ny * f.h };
}

/** 화면 좌표(x, y)로 영웅 토큰 대시·드래그 이동 */
export function moveRangedDodgeTo(d: RangedDodgeState, arena: Rect, x: number, y: number): { x: number; y: number } {
  const f = playFieldRect(arena);
  const nx = Math.max(0.05, Math.min(0.95, (x - f.x) / Math.max(1, f.w)));
  const ny = Math.max(0.08, Math.min(0.92, (y - f.y) / Math.max(1, f.h)));
  d.tx = nx;
  d.ty = ny;
  d.moved = true;
  return normToScreen(arena, nx, ny);
}

/** 키보드 방향키 / A·D로 원거리 회피 스텝 */
export function stepRangedDodgeKey(d: RangedDodgeState, dx: number, dy: number): void {
  d.tx = Math.max(0.06, Math.min(0.94, d.tx + dx));
  d.ty = Math.max(0.1, Math.min(0.9, d.ty + dy));
  d.moved = true;
}

/** 스왑 체크(swap)에서 R 키 또는 스왑 버튼으로 안전 지대 즉시 스왑 회피 */
export function dashToSwapSafe(d: RangedDodgeState, arena: Rect, state: GameState, c: Check, simMs: number): void {
  const zone = rangedSafeZone(arena, state, c, d.stepIdx, simMs);
  const f = playFieldRect(arena);
  d.tx = Math.max(0.05, Math.min(0.95, (zone.sx - f.x) / Math.max(1, f.w)));
  d.ty = Math.max(0.08, Math.min(0.92, (zone.sy - f.y) / Math.max(1, f.h)));
  d.px = d.tx;
  d.py = d.ty;
  d.moved = true;
  d.enteredSafeMs = simMs;
}

/** 매 프레임 토큰 대시 보간 및 안전 지대 진입 시각(저스트 스텝 판정용) 갱신 */
export function stepRangedDodge(d: RangedDodgeState, arena: Rect, state: GameState, c: Check, simMs: number, dtMs: number): void {
  const k = Math.min(1, Math.max(0.12, dtMs / 55));
  d.px += (d.tx - d.px) * k;
  d.py += (d.ty - d.py) * k;
  const zone = rangedSafeZone(arena, state, c, d.stepIdx, simMs);
  const pos = normToScreen(arena, d.px, d.py);
  const inSafe = isPointInSafe(arena, zone, pos.x, pos.y);
  if (inSafe) {
    if (d.enteredSafeMs < 0) d.enteredSafeMs = simMs;
    d.wasInSafe = true;
  } else {
    d.enteredSafeMs = -1;
  }
}

/** 포인터를 뗐을 때 깊은 위험 구역에 잘못 탭한 경우(오조작) 기록해 Perfect 상한을 차단한다 */
export function finishRangedDodgeTap(d: RangedDodgeState, arena: Rect, state: GameState, c: Check, simMs: number): void {
  const zone = rangedSafeZone(arena, state, c, d.stepIdx, simMs);
  const pos = normToScreen(arena, d.tx, d.ty);
  const inSafe = isPointInSafe(arena, zone, pos.x, pos.y);
  if (!inSafe && Math.hypot(pos.x - zone.sx, pos.y - zone.sy) > zone.safeR * 1.25) {
    d.mistakes++;
  }
}

function isPointInSafe(arena: Rect, zone: SafeZoneSpec, x: number, y: number): boolean {
  if (zone.shape === 'side') {
    const f = playFieldRect(arena);
    const inBand = zone.sideDir === 'left' ? x <= f.x + f.w * 0.4 : x >= f.x + f.w * 0.6;
    if (inBand) return true;
  }
  return Math.hypot(x - zone.sx, y - zone.sy) <= zone.safeR;
}

/** 충돌 시점의 공간 위치 + 저스트 스텝(직전 진입)으로 등급(Perfect~Miss) 판정 */
export function evaluateRangedStep(
  d: RangedDodgeState,
  arena: Rect,
  state: GameState,
  c: Check,
  stepIdx: number,
  beatTimeMs: number,
  bonusMs: number,
): Grade {
  const zone = rangedSafeZone(arena, state, c, stepIdx, beatTimeMs);
  const pos = normToScreen(arena, d.tx, d.ty);
  const dist = Math.hypot(pos.x - zone.sx, pos.y - zone.sy);
  const diffNorm = Math.min(1, Math.max(0, c.difficulty / 72)) + (state.difficulty === 'nightmare' ? 0.16 : 0);
  const baseJust = c.type === 'multi' ? 200 : state.hero.classId === 'mage' ? 300 : 380;
  const justWindow = Math.max(120, baseJust - Math.round(diffNorm * 55)) + bonusMs;
  const justStep = d.enteredSafeMs >= 0 && d.enteredSafeMs >= beatTimeMs - justWindow;
  const canPerfect = d.mistakes === 0;

  if (zone.shape === 'side') {
    const f = playFieldRect(arena);
    const inBand = zone.sideDir === 'left' ? pos.x <= f.x + f.w * 0.4 : pos.x >= f.x + f.w * 0.6;
    if (canPerfect && (dist <= zone.coreR || (inBand && justStep && dist <= zone.safeR * 0.92))) return 'perfect';
    if (inBand || dist <= zone.safeR) return 'great';
    const nearEdge = zone.sideDir === 'left' ? pos.x <= f.x + f.w * 0.54 : pos.x >= f.x + f.w * 0.46;
    if (nearEdge && d.moved) return 'good';
    return d.moved ? 'bad' : 'miss';
  }

  if (dist <= zone.safeR) {
    if (canPerfect && (dist <= zone.coreR || (justStep && dist <= zone.safeR * 0.85))) return 'perfect';
    return 'great';
  }
  if (dist <= zone.safeR * 1.48) return 'good';
  return d.moved ? 'bad' : 'miss';
}

/** 실전 던전(노-윈도우) 원거리 회피 상단 플로팅 배지 + 남은 시간 바 */
function drawRangedWindowlessHeader(
  ctx: CanvasRenderingContext2D,
  arena: Rect,
  headH: number,
  s: number,
  titleTag: string,
  remSec: string,
  prog: number,
  inSafe: boolean,
  safeCol: string,
  pulse: number,
): void {
  const pillW = Math.min(arena.w - 16 * s, 300 * s);
  const pillH = Math.max(20, headH - 2);
  const pillX = arena.x + (arena.w - pillW) / 2;
  const pillY = arena.y;
  const headMax = Math.max(10, Math.floor(headH * 0.58));
  ctx.fillStyle = 'rgba(14,10,10,0.68)';
  roundRect(ctx, pillX, pillY, pillW, pillH, 11 * s);
  ctx.fill();
  ctx.strokeStyle = inSafe ? safeCol : `rgba(255,82,64,${0.7 + 0.3 * pulse})`;
  ctx.lineWidth = 1.4;
  roundRect(ctx, pillX, pillY, pillW, pillH, 11 * s);
  ctx.stroke();
  drawTxt(ctx, fit(ctx, titleTag, pillW - 62 * s, 10.5 * s, true, false, headMax), pillX + 10 * s, pillY + pillH * 0.44, 10.5 * s, inSafe ? '#d8ffe8' : '#ffb8a8', 'left', true, 'middle', headMax);
  drawTxt(ctx, `${remSec}초`, pillX + pillW - 10 * s, pillY + pillH * 0.44, 10.5 * s, prog > 0.72 ? '#ff725a' : '#ffe49e', 'right', true, 'middle', headMax);
  const barFull = pillW - 20 * s;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(pillX + 10 * s, pillY + pillH - 4 * s, barFull, 2.5 * s);
  ctx.fillStyle = prog > 0.72 ? '#ff6a4a' : safeCol;
  ctx.fillRect(pillX + 10 * s, pillY + pillH - 4 * s, Math.max(0, barFull * (1 - prog)), 2.5 * s);
}

/** 튜토리얼·훈련장 전용 원거리 어두운 프레임 창 + 격자 바탕 */
function drawRangedFramedBg(
  ctx: CanvasRenderingContext2D,
  arena: Rect,
  field: Rect,
  s: number,
  titleTag: string,
  remSec: string,
  prog: number,
  inSafe: boolean,
  safeCol: string,
  pulse: number,
): void {
  const headH = field.y - arena.y;
  const headMax = Math.max(10, Math.floor(headH * 0.58));
  ctx.fillStyle = 'rgba(13,10,9,0.88)';
  roundRect(ctx, arena.x, arena.y, arena.w, arena.h, 8 * s);
  ctx.fill();
  ctx.strokeStyle = inSafe ? safeCol : `rgba(255,82,64,${0.65 + 0.35 * pulse})`;
  ctx.lineWidth = inSafe ? 2 : 2.4;
  ctx.stroke();
  ctx.fillStyle = 'rgba(26,20,16,0.9)';
  roundRect(ctx, arena.x + 1, arena.y + 1, arena.w - 2, headH - 2, 6 * s);
  ctx.fill();
  drawTxt(ctx, fit(ctx, titleTag, arena.w - 64 * s, 11 * s, true, false, headMax), arena.x + 8 * s, arena.y + headH / 2, 11 * s, inSafe ? '#d8ffe8' : '#ffb8a8', 'left', true, 'middle', headMax);
  drawTxt(ctx, `${remSec}초`, arena.x + arena.w - 8 * s, arena.y + headH / 2, 11 * s, prog > 0.72 ? '#ff725a' : '#ffe49e', 'right', true, 'middle', headMax);
  roundRect(ctx, field.x, field.y, field.w, field.h, 5 * s);
  ctx.clip();
  ctx.fillStyle = 'rgba(18,14,12,0.92)';
  ctx.fillRect(field.x, field.y, field.w, field.h);
  ctx.strokeStyle = 'rgba(201,160,82,0.09)';
  ctx.lineWidth = 1;
  for (let gx = 1; gx <= 5; gx++) {
    const x = field.x + (field.w * gx) / 6;
    ctx.beginPath();
    ctx.moveTo(x, field.y);
    ctx.lineTo(x, field.y + field.h);
    ctx.stroke();
  }
  for (let gy = 1; gy <= 2; gy++) {
    const y = field.y + (field.h * gy) / 3;
    ctx.beginPath();
    ctx.moveTo(field.x, y);
    ctx.lineTo(field.x + field.w, y);
    ctx.stroke();
  }
}

/** 원거리 방어 아레나를 그린다 (리듬 노트·과녁 없이 위험 구역과 안전 지대만 직관적으로 표시) */
export function drawRangedEvadeOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: GameState,
  c: Check,
  dodge: RangedDodgeState | null,
  beatGrades: readonly Grade[],
  simMs: number,
  realMs: number,
  windowless = false,
): void {
  const L = combatLayout(w, h);
  const s = L.s;
  const arena = rangedArenaRect(w, h, windowless);
  const field = playFieldRect(arena);
  const cls = state.hero.classId;
  const stepIdx = c.type === 'multi' ? Math.min(c.beats - 1, beatGrades.length) : 0;
  const beats = c.type === 'multi' ? beatTimesMs(c) : [c.impactTick * TICK_MS];
  const prevT = stepIdx === 0 ? c.startTick * TICK_MS : (beats[stepIdx - 1] ?? c.startTick * TICK_MS);
  const targetT = beats[stepIdx] ?? c.impactTick * TICK_MS;
  const totalMs = Math.max(250, targetT - prevT);
  const prog = Math.max(0, Math.min(1, (simMs - prevT) / totalMs));
  const remSec = Math.max(0, (targetT - simMs) / 1000).toFixed(1);

  const zone = rangedSafeZone(arena, state, c, stepIdx, simMs);
  const safeCol = c.type === 'swap' ? '#5aa0ff' : cls === 'mage' ? '#72d8ff' : '#5ee88a';
  const curPos = dodge !== null ? normToScreen(arena, dodge.px, dodge.py) : { x: field.x + field.w / 2, y: field.y + field.h / 2 };
  const tgtPos = dodge !== null ? normToScreen(arena, dodge.tx, dodge.ty) : curPos;
  const inSafe = isPointInSafe(arena, zone, curPos.x, curPos.y);
  const distToCore = Math.hypot(curPos.x - zone.sx, curPos.y - zone.sy);
  const diffNormNow = Math.min(1, Math.max(0, c.difficulty / 72)) + (state.difficulty === 'nightmare' ? 0.16 : 0);
  const baseJustNow = c.type === 'multi' ? 200 : cls === 'mage' ? 300 : 380;
  const justWindow = Math.max(120, baseJustNow - Math.round(diffNormNow * 55)) + state.hero.gear.judgeMs;
  const isJust = dodge !== null && dodge.enteredSafeMs >= 0 && dodge.enteredSafeMs >= targetT - justWindow;
  const isPerfectNow = inSafe && (dodge?.mistakes ?? 0) === 0 && (distToCore <= zone.coreR || (isJust && distToCore <= zone.safeR * 0.85));
  const pulse = 0.65 + 0.35 * Math.sin(realMs / 105);

  const titleTag =
    c.type === 'multi'
      ? `⚠ 연속 회피 (${stepIdx + 1}/${c.beats}) · ${c.name}`
      : c.type === 'swap'
        ? `⇄ 스왑 안전지대 · ${c.name}`
        : zone.drifting
          ? cls === 'mage'
            ? `⚡ 고속 이동 안전지대 · ${c.name}`
            : `⚠ 이동 탄도 회피 · ${c.name}`
          : `⚠ 위험 구역 회피 · ${c.name}`;

  ctx.save();
  if (windowless) {
    drawRangedWindowlessHeader(ctx, arena, field.y - arena.y, s, titleTag, remSec, prog, inSafe, safeCol, pulse);
    ctx.save();
    roundRect(ctx, field.x, field.y, field.w, field.h, 10 * s);
    ctx.clip();
  } else {
    ctx.save();
    drawRangedFramedBg(ctx, arena, field, s, titleTag, remSec, prog, inSafe, safeCol, pulse);
  }

  const redAlpha = windowless ? 0.12 + 0.22 * prog * prog : 0.22 + 0.34 * prog * prog;
  if (zone.shape === 'side') {
    const splitX = zone.sideDir === 'left' ? field.x + field.w * 0.4 : field.x + field.w * 0.6;
    const dx = zone.sideDir === 'left' ? splitX : field.x;
    const dw = zone.sideDir === 'left' ? field.x + field.w - splitX : splitX - field.x;
    ctx.fillStyle = `rgba(220,44,44,${redAlpha})`;
    ctx.fillRect(dx, field.y, dw, field.h);
    const fillW = dw * prog;
    ctx.fillStyle = `rgba(255,68,52,${0.18 + 0.28 * prog})`;
    ctx.fillRect(zone.sideDir === 'left' ? field.x + field.w - fillW : field.x, field.y, fillW, field.h);
    ctx.fillStyle = 'rgba(94,232,138,0.12)';
    ctx.fillRect(zone.sideDir === 'left' ? field.x : splitX, field.y, field.w * 0.4, field.h);
    ctx.strokeStyle = safeCol;
    ctx.lineWidth = 2;
    ctx.setLineDash([5 * s, 4 * s]);
    ctx.beginPath();
    ctx.moveTo(splitX, field.y);
    ctx.lineTo(splitX, field.y + field.h);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    ctx.fillStyle = `rgba(218,40,44,${redAlpha})`;
    ctx.fillRect(field.x, field.y, field.w, field.h);
    ctx.strokeStyle = `rgba(255,112,84,${0.32 + 0.45 * prog})`;
    ctx.lineWidth = 2.5 * s;
    const waveW = field.w * prog;
    const waveH = field.h * prog;
    ctx.strokeRect(field.x + (field.w - waveW) / 2, field.y + (field.h - waveH) / 2, waveW, waveH);
  }

  if (c.type === 'multi' && stepIdx + 1 < c.beats) {
    const nextZ = rangedSafeZone(arena, state, c, stepIdx + 1, beats[stepIdx + 1] ?? simMs);
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#ffd24a';
    ctx.lineWidth = 1.6 * s;
    ctx.setLineDash([4 * s, 4 * s]);
    ctx.beginPath();
    ctx.arc(nextZ.sx, nextZ.sy, nextZ.safeR * 0.85, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    drawTxt(ctx, `${stepIdx + 2}`, nextZ.sx, nextZ.sy + 1, 12 * s, '#ffe49e', 'center', true, 'middle', 14);
    ctx.restore();
  }

  ctx.save();
  if (windowless) {
    ctx.save();
    ctx.setLineDash([6 * s, 5 * s]);
    ctx.strokeStyle = inSafe ? 'rgba(114,216,255,0.34)' : `rgba(255,96,74,${0.32 + 0.22 * pulse})`;
    ctx.lineWidth = 1.6;
    roundRect(ctx, field.x + 1, field.y + 1, field.w - 2, field.h - 2, 10 * s);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = windowless ? 'rgba(10,22,18,0.62)' : 'rgba(12,24,18,0.88)';
  ctx.beginPath();
  ctx.arc(zone.sx, zone.sy, zone.safeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.type === 'swap' ? 'rgba(90,160,255,0.22)' : cls === 'mage' ? 'rgba(114,216,255,0.2)' : 'rgba(94,232,138,0.2)';
  ctx.beginPath();
  ctx.arc(zone.sx, zone.sy, zone.safeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = safeCol;
  ctx.lineWidth = (inSafe ? 3 : 2.2) * s;
  ctx.stroke();

  if (prog < 0.99) {
    const ringR = zone.safeR * (1 + (1 - prog) * 0.9);
    ctx.strokeStyle = prog > 0.65 ? '#ffd24a' : safeCol;
    ctx.globalAlpha = 0.3 + 0.55 * prog;
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    ctx.arc(zone.sx, zone.sy, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = isPerfectNow ? 'rgba(255,210,74,0.42)' : 'rgba(255,210,74,0.18)';
  ctx.beginPath();
  ctx.arc(zone.sx, zone.sy, zone.coreR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isPerfectNow ? '#ffffff' : '#ffd24a';
  ctx.lineWidth = 1.5 * s;
  ctx.stroke();
  const sym = c.type === 'swap' ? '⇄' : '★';
  drawTxt(ctx, sym, zone.sx, zone.sy + 0.5, Math.max(10, zone.coreR * 0.95), isPerfectNow ? '#ffffff' : '#ffe699', 'center', true, 'middle', 16);
  ctx.restore();

  if (dodge !== null && dodge.lastFlash !== null) {
    const fAge = realMs - dodge.lastFlash.at;
    if (fAge < 320) {
      const fp = normToScreen(arena, dodge.lastFlash.nx, dodge.lastFlash.ny);
      const a = 1 - fAge / 320;
      const fc = GRADE_COL[dodge.lastFlash.grade];
      ctx.save();
      ctx.globalAlpha = a * 0.85;
      ctx.strokeStyle = fc;
      ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.arc(fp.x, fp.y, (12 + (1 - a) * 28) * s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  const dashDist = Math.hypot(tgtPos.x - curPos.x, tgtPos.y - curPos.y);
  if (dashDist > 3) {
    ctx.save();
    ctx.strokeStyle = safeCol;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 3 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(curPos.x, curPos.y);
    ctx.lineTo(tgtPos.x, tgtPos.y);
    ctx.stroke();
    ctx.restore();
  }
  const tokenR = Math.max(UI.touch ? 13 : 11, 12.5 * s);
  const tokenCol = isPerfectNow ? '#ffd24a' : inSafe ? safeCol : '#ff6a5a';
  ctx.save();
  ctx.fillStyle = 'rgba(14,12,10,0.94)';
  ctx.beginPath();
  ctx.arc(curPos.x, curPos.y, tokenR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = tokenCol;
  ctx.lineWidth = 2.6 * s;
  ctx.stroke();
  const icon = cls === 'ranger' ? '⊕' : cls === 'mage' ? '⬡' : '◈';
  drawTxt(ctx, icon, curPos.x, curPos.y + 0.5, tokenR * 1.05, tokenCol, 'center', true, 'middle', 16);
  ctx.restore();

  const statStr = isPerfectNow ? '✦ 완벽 회피 (반격!)' : inSafe ? '✓ 안전 구역 (★ 중앙=반격)' : c.type === 'swap' ? '⚠ 파란 ⇄ 안전지대 클릭 또는 R!' : '⚠ 안전 구역으로 클릭·드래그!';
  const statCol = isPerfectNow ? '#ffd24a' : inSafe ? '#8fe8a8' : '#ffb0a0';
  if (!windowless || isPerfectNow) {
    drawTxt(ctx, fit(ctx, statStr, field.w - 10, 10.5 * s, true, false, 13), field.x + field.w / 2, field.y + field.h - 4 * s, 10.5 * s, statCol, 'center', true, 'bottom', 13);
  }
  ctx.restore();

  if (c.type === 'multi') {
    const dotGap = 12 * s;
    const dotStart = arena.x + arena.w / 2 - ((c.beats - 1) * dotGap) / 2;
    const dotY = windowless ? field.y + 6 * s : arena.y + arena.h + 8 * s;
    for (let k = 0; k < c.beats; k++) {
      const gk = beatGrades[k];
      ctx.beginPath();
      ctx.arc(dotStart + k * dotGap, dotY, 4 * s, 0, Math.PI * 2);
      ctx.fillStyle = gk !== undefined ? GRADE_COL[gk] : k === beatGrades.length ? safeCol : '#444050';
      ctx.fill();
    }
  }
  ctx.restore();
}
