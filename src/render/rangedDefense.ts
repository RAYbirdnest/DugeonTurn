// 마법사(및 비-활 원거리 무기) 전용 방어 기믹 (v0.78 A안: 「비전 방벽 궤도 회전」).
// · 기존 '이동형 안전 지대'를 폐기하고 전사(박스 드래그)·바바리안(선 베기)·도적(도약 탭)·레인저(표적 사격)와
//   완전히 다른 360° 궤도 회전형 방어 조작으로 개편했다.
// · 화면 중앙 마법사 코어 둘레 원형 궤도에 청옥 비전 방벽(Arc)을 펼쳐두고,
//   마우스/터치 클릭·드래그(또는 좌/우/상/하 방향키)로 360° 회전시켜 사방에서 날아오는 적 투사체를 받아낸다.
// · 방벽 정중앙 황금 코어(◎)로 정면 포착하거나 충돌 직전 저스트 턴(0.38초 이내)으로 막으면 Perfect(피해 0 + 비전 반격)!
import { beatTimesMs } from '../judge';
import { currentWeapon } from '../sim/combat';
import { TICK_MS } from '../sim/constants';
import type { Grade } from '../sim/data';
import type { Check, GameState } from '../sim/types';
import { combatDefenseBounds, combatLayout, FONT, fontPx, UI, type Rect } from './layout';
import { AFFIX_LABEL } from './affix';
import { fit, roundRect } from './theme';

const TWO_PI = Math.PI * 2;

function normAngle(a: number): number {
  let x = a % TWO_PI;
  if (x > Math.PI) x -= TWO_PI;
  if (x < -Math.PI) x += TWO_PI;
  return x;
}

/** 현재 영웅이 원거리 궤도 회전 방어 모드(마법사·석궁 등 비-활 원거리 무기)를 쓰는지 */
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
  /** 현재 방벽 끝점의 정규화 좌표 (0..1, 플래시·잔상 호환용) */
  px: number;
  py: number;
  tx: number;
  ty: number;
  /** 현재 표시 중인 비전 방벽 각도 (rad, -PI..PI) */
  angle: number;
  /** 목표 비전 방벽 각도 (rad, -PI..PI) */
  targetAngle: number;
  /** 현재 스텝에서 투사체 각도를 방벽 호 안에 포착한 simMs (-1이면 미정렬) */
  enteredSafeMs: number;
  /** 이번 스텝에서 플레이어가 방벽을 조작했는지 */
  moved: boolean;
  /** 이번 스텝에서 방벽을 맞춘 적이 있는지 */
  wasInSafe: boolean;
  /** 이번 스텝 오조작 횟수 (반대편 115° 이상 오클릭 시 Perfect 상한 차단) */
  mistakes: number;
  /** 직전 웨이브 판정 플래시 연출 */
  lastFlash: { at: number; grade: Grade; nx: number; ny: number } | null;
}

export interface SafeZoneSpec {
  /** 궤도 위 방어 목표 지점 X (튜토리얼 고스트 드래그 및 판정 공유) */
  sx: number;
  /** 궤도 위 방어 목표 지점 Y */
  sy: number;
  /** 궤도 호 폭에 대응하는 반경 */
  safeR: number;
  /** 정중앙 황금 코어 반경 */
  coreR: number;
  shape: 'circle' | 'side';
  sideDir?: 'left' | 'right';
  /** 투사체가 휘어 들어오는 커브 탄도 여부 */
  drifting: boolean;
  /** 궤도 중심 및 반경 */
  cx: number;
  cy: number;
  orbitR: number;
  /** 적 투사체가 궤도에 닿는 진입 각도 (rad) */
  angle: number;
  /** 비전 방벽 허용 반각 (rad) */
  arcHalf: number;
  /** 정중앙 황금 ◎ 코어 반각 (rad) */
  coreHalf: number;
}

/** 궤도 회전 아레나 영역 (그리기와 클릭·드래그 판정이 동일한 함수를 공유 · windowless=실전 던전 넓은 영역) */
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
    const ah = Math.max(114, Math.min(156, botBound - topBound - 6));
    return { x: L.enemyX - aw / 2, y: Math.max(topBound, botBound - ah), w: aw, h: ah };
  }
  const topBound = L.topBar.y + L.topBar.h + 32 * s;
  const botBound = L.distance.y - 24 * s;
  const aw = Math.min(392 * s, Math.max(264 * s, w * 0.36));
  const ah = Math.max(132 * s, Math.min(188 * s, botBound - topBound - 6 * s));
  return { x: L.enemyX - aw / 2, y: Math.max(topBound, botBound - ah), w: aw, h: ah };
}

function playFieldRect(arena: Rect): Rect {
  const headH = UI.compact ? 22 : Math.round(Math.max(22, Math.min(28, arena.h * 0.155)));
  return { x: arena.x + 6, y: arena.y + headH, w: arena.w - 12, h: arena.h - headH - 6 };
}

function orbitGeom(arena: Rect): { cx: number; cy: number; orbitR: number; f: Rect } {
  const f = playFieldRect(arena);
  const cx = f.x + f.w * 0.5;
  const cy = f.y + f.h * 0.52;
  // v0.98: PC 큰 화면에서 궤도가 너무 작아(지름 150px 남짓) 눈에 안 들어와 넓은 영역에서는 크게 키운다
  const maxR = UI.compact ? Math.min(f.w * 0.38, f.h * 0.4) : Math.min(f.w * 0.3, f.h * 0.32);
  const capR = UI.compact ? 72 : 132;
  const orbitR = Math.max(UI.compact ? 40 : 46, Math.min(capR, maxR));
  return { cx, cy, orbitR, f };
}

/** 궤도 크기에 맞춘 그리기 배율 (예전 기준 궤도 반지름 대비, 1~1.7) */
function orbitScale(orbitR: number): number {
  return Math.max(1, Math.min(1.7, orbitR / (UI.compact ? 58 : 74)));
}

function hash01(seed: number): number {
  let h = seed >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 특정 스텝(웨이브)의 적 투사체 진입 각도·방벽 폭 계산 (시뮬레이션 난수 미사용, 결정적) */
export function rangedSafeZone(arena: Rect, state: GameState, c: Check, stepIdx: number, simMs: number): SafeZoneSpec {
  const { cx, cy, orbitR } = orbitGeom(arena);
  const isMage = state.hero.classId === 'mage';
  const diffNorm = Math.min(1, Math.max(0, c.difficulty / 72)) + (state.difficulty === 'nightmare' ? 0.16 : 0);
  const bonusRad = Math.min(0.18, ((state.hero.gear.judgeMs ?? 0) / 160) * 0.16);

  // 방벽 허용 반각 (약 32°~44° · 난이도가 높을수록 좁아짐)
  const baseDeg =
    c.type === 'support'
      ? 43 - diffNorm * 6
      : c.type === 'swap'
        ? 42 - diffNorm * 5
        : c.type === 'multi'
          ? 38 - diffNorm * 6
          : 40 - diffNorm * 8;
  const arcHalf = Math.max(0.46, Math.min(0.84, ((baseDeg - (isMage ? 2 : 0)) * Math.PI) / 180 + bonusRad));
  // 정중앙 황금 ◎ 코어 반각 (방벽 폭의 32%~40%)
  const coreScale = Math.max(0.3, (isMage ? 0.36 : 0.4) - diffNorm * 0.05 + bonusRad * 0.35);
  const coreHalf = Math.max(0.18, arcHalf * coreScale);

  const totalMs = Math.max(400, (c.impactTick - c.startTick) * TICK_MS);
  const prog = Math.max(0, Math.min(1, (simMs - c.startTick * TICK_MS) / totalMs));

  let angle: number;
  let drifting = false;

  if (c.type === 'swipe') {
    // 휩쓸기: dir가 left면 오른쪽에서, right면 왼쪽에서 넓은 파동이 쇄도 (위/아래 약간의 편향)
    const baseSide = c.dir === 'left' ? 0 : Math.PI;
    const tilt = (hash01(c.id * 97 + c.startTick * 31) - 0.5) * 0.72;
    angle = normAngle(baseSide + tilt);
    if (isMage) {
      drifting = true;
      const swing = Math.sin(prog * Math.PI * (1.8 + diffNorm * 0.5)) * 0.32 * (c.id % 2 === 0 ? 1 : -1);
      angle = normAngle(angle + swing);
    }
  } else {
    // 8방위 슬롯에서 결정적으로 선택 (연속 공격은 매 웨이브 최소 105° 이상 회전하도록 배치)
    const dirs = [-Math.PI * 0.75, -Math.PI * 0.5, -Math.PI * 0.25, 0, Math.PI * 0.25, Math.PI * 0.5, Math.PI * 0.75, Math.PI];
    const startIdx = Math.floor(hash01(c.id * 73 + c.startTick * 19 + 11) * dirs.length);
    const stepJump = stepIdx === 0 ? 0 : 3 + (Math.floor(hash01(c.id * 37 + stepIdx * 53) * 3) % 3);
    const pickIdx = (startIdx + stepIdx * stepJump) % dirs.length;
    angle = dirs[pickIdx];

    // 고난이도 강공 또는 마법사 실전 단발 패턴: 투사체가 곡선으로 휘어 들어와 방벽을 따라 돌려야 함
    drifting = c.type === 'parry' && (isMage || c.difficulty >= 34 || state.difficulty === 'nightmare');
    if (drifting) {
      const dir = (c.id + stepIdx) % 2 === 0 ? 1 : -1;
      const curveRad = (0.48 + diffNorm * 0.24) * dir;
      angle = normAngle(angle + Math.sin(prog * Math.PI * 1.15) * curveRad);
    }
  }

  // 역회전 변형(v1.6): 도중에 방향을 바꾸고 빨라졌다 느려졌다 한다
  if (c.affixes?.includes('reverse') === true && c.type !== 'swap') {
    drifting = true;
    const sp = prog + 0.18 * Math.sin(prog * Math.PI * 4.2);
    angle = normAngle(angle + Math.sin(sp * Math.PI * 2.4) * 0.95 * (c.id % 2 === 0 ? 1 : -1));
  }
  const sx = cx + Math.cos(angle) * orbitR;
  const sy = cy + Math.sin(angle) * orbitR;
  const safeR = Math.max(16, orbitR * arcHalf * 0.85);
  const coreR = Math.max(9, orbitR * coreHalf * 0.9);
  return {
    sx,
    sy,
    safeR,
    coreR,
    shape: c.type === 'swipe' ? 'side' : 'circle',
    sideDir: c.dir,
    drifting,
    cx,
    cy,
    orbitR,
    angle,
    arcHalf,
    coreHalf,
  };
}

function syncNormFromAngle(d: RangedDodgeState, arena: Rect): { x: number; y: number } {
  const { cx, cy, orbitR, f } = orbitGeom(arena);
  const x = cx + Math.cos(d.angle) * orbitR;
  const y = cy + Math.sin(d.angle) * orbitR;
  const tx = cx + Math.cos(d.targetAngle) * orbitR;
  const ty = cy + Math.sin(d.targetAngle) * orbitR;
  d.px = Math.max(0.05, Math.min(0.95, (x - f.x) / Math.max(1, f.w)));
  d.py = Math.max(0.08, Math.min(0.92, (y - f.y) / Math.max(1, f.h)));
  d.tx = Math.max(0.05, Math.min(0.95, (tx - f.x) / Math.max(1, f.w)));
  d.ty = Math.max(0.08, Math.min(0.92, (ty - f.y) / Math.max(1, f.h)));
  return { x: tx, y: ty };
}

export function createRangedDodge(c: Check): RangedDodgeState {
  // 기본 방벽은 위쪽(-90°)에서 시작
  const initAngle = -Math.PI * 0.5;
  return {
    checkId: c.id,
    startTick: c.startTick,
    stepIdx: 0,
    pointerId: null,
    px: 0.5,
    py: 0.2,
    tx: 0.5,
    ty: 0.2,
    angle: initAngle,
    targetAngle: initAngle,
    enteredSafeMs: -1,
    moved: false,
    wasInSafe: false,
    mistakes: 0,
    lastFlash: null,
  };
}

/** 화면 좌표(x, y) 방향으로 비전 방벽 궤도 회전 */
export function moveRangedDodgeTo(d: RangedDodgeState, arena: Rect, x: number, y: number): { x: number; y: number } {
  const { cx, cy } = orbitGeom(arena);
  const dx = x - cx;
  const dy = y - cy;
  if (Math.hypot(dx, dy) >= 6) {
    d.targetAngle = Math.atan2(dy, dx);
    d.moved = true;
  }
  return syncNormFromAngle(d, arena);
}

/** 키보드 방향키 / A·D(회전) · W·S(상·하)로 비전 방벽 회전 */
export function stepRangedDodgeKey(d: RangedDodgeState, dx: number, dy: number): void {
  if (dx !== 0) {
    d.targetAngle = normAngle(d.targetAngle + (dx > 0 ? 0.68 : -0.68));
  } else if (dy !== 0) {
    d.targetAngle = dy < 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
  }
  d.moved = true;
}

/** 스왑 체크(swap)에서 R 키 또는 스왑 버튼으로 들어오는 투사체 각도에 즉시 방벽 정렬 */
export function dashToSwapSafe(d: RangedDodgeState, arena: Rect, state: GameState, c: Check, simMs: number): void {
  const zone = rangedSafeZone(arena, state, c, d.stepIdx, simMs);
  d.targetAngle = zone.angle;
  d.angle = zone.angle;
  d.moved = true;
  d.enteredSafeMs = simMs;
  d.wasInSafe = true;
  syncNormFromAngle(d, arena);
}

/** 매 프레임 비전 방벽 최단 각도 회전 보간 및 정렬 시각(저스트 턴 판정용) 갱신 */
export function stepRangedDodge(d: RangedDodgeState, arena: Rect, state: GameState, c: Check, simMs: number, dtMs: number): void {
  const k = Math.min(1, Math.max(0.18, dtMs / 38));
  const diff = normAngle(d.targetAngle - d.angle);
  d.angle = Math.abs(diff) < 0.01 ? d.targetAngle : normAngle(d.angle + diff * k);
  syncNormFromAngle(d, arena);

  const zone = rangedSafeZone(arena, state, c, d.stepIdx, simMs);
  const angDiff = Math.abs(normAngle(d.angle - zone.angle));
  if (angDiff <= zone.arcHalf) {
    if (d.enteredSafeMs < 0) d.enteredSafeMs = simMs;
    d.wasInSafe = true;
  } else {
    d.enteredSafeMs = -1;
  }
}

/** 포인터를 뗐을 때 정반대(115° 이상 빗나간 각도)로 오조작한 경우 기록해 Perfect 상한을 차단한다 */
export function finishRangedDodgeTap(d: RangedDodgeState, arena: Rect, state: GameState, c: Check, simMs: number): void {
  const zone = rangedSafeZone(arena, state, c, d.stepIdx, simMs);
  const angDiff = Math.abs(normAngle(d.targetAngle - zone.angle));
  if (angDiff > Math.PI * 0.64) {
    d.mistakes++;
  }
}

/** 충돌 시점의 방벽 정렬 각도 + 저스트 턴(직전 회전 정렬)으로 등급(Perfect~Miss) 판정 */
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
  const angDiff = Math.abs(normAngle(d.targetAngle - zone.angle));

  if (angDiff <= zone.arcHalf) {
    const clean = d.mistakes === 0;
    const inCore = angDiff <= zone.coreHalf;
    const justWin = 340 + Math.min(120, bonusMs);
    const justTurn = d.moved && d.enteredSafeMs >= 0 && beatTimeMs - d.enteredSafeMs <= justWin;
    if (clean && (inCore || justTurn)) return 'perfect';
    return 'great';
  }
  if (c.type === 'swap' && angDiff <= zone.arcHalf * 1.25) return 'great';
  if (angDiff <= zone.arcHalf * 1.48) return 'good';
  if (angDiff <= zone.arcHalf * 1.95) return 'bad';
  return 'miss';
}

function gradeBadge(g: Grade): { label: string; color: string } {
  switch (g) {
    case 'perfect':
      return { label: 'PERFECT 반사!', color: '#72f0ff' };
    case 'great':
      return { label: 'GREAT 방벽', color: '#7ee088' };
    case 'good':
      return { label: 'GOOD 스침', color: '#ffd24a' };
    case 'bad':
      return { label: 'BAD 빗나감', color: '#ff9a52' };
    case 'miss':
      return { label: 'MISS 관통', color: '#ff5252' };
  }
}

/** 8방위 궤도 눈금 & 방향 회전 유도 셰브론 그리기 */
function drawOrbitTicksAndGuide(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  orbitR: number,
  shieldAngle: number,
  threatAngle: number,
  aligned: boolean,
  s: number,
  realMs: number,
): void {
  // 8방위 눈금 (나침반 링)
  ctx.strokeStyle = 'rgba(136, 224, 255, 0.26)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const r0 = orbitR - (i % 2 === 0 ? 5.5 : 3.5) * s;
    const r1 = orbitR + (i % 2 === 0 ? 5.5 : 3.5) * s;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  // 아직 방벽이 투사체 방향을 향하지 않았으면 최단 회전 방향 셰브론 안내
  if (!aligned) {
    const delta = normAngle(threatAngle - shieldAngle);
    const dir = delta >= 0 ? 1 : -1;
    const midA = normAngle(shieldAngle + delta * 0.5);
    const guideR = orbitR - 12 * s;
    const phase = ((realMs / 280) % 1) * 0.22 * dir;
    for (let k = -1; k <= 1; k++) {
      const a = normAngle(midA + (k * 0.18 + phase) * dir);
      const gx = cx + Math.cos(a) * guideR;
      const gy = cy + Math.sin(a) * guideR;
      const tang = a + (dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      const sz = 4.2 * s;
      ctx.strokeStyle = `rgba(142, 244, 255, ${0.42 + (k === 0 ? 0.35 : 0)})`;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(tang - 2.35) * sz, gy + Math.sin(tang - 2.35) * sz);
      ctx.lineTo(gx + Math.cos(tang) * sz * 0.65, gy + Math.sin(tang) * sz * 0.65);
      ctx.lineTo(gx + Math.cos(tang + 2.35) * sz, gy + Math.sin(tang + 2.35) * sz);
      ctx.stroke();
    }
  }
}

/** 중앙 마법사 비전 코어(회전 육각 룬 + 남은 시간 링) 그리기 */
function drawCenterArcaneCore(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  orbitR: number,
  progress: number,
  inCore: boolean,
  aligned: boolean,
  arcCol: string,
  isMage: boolean,
  s: number,
  realMs: number,
): void {
  const innerR = orbitR * 0.44;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(realMs / 1800);
  ctx.strokeStyle = inCore ? 'rgba(255, 214, 88, 0.42)' : 'rgba(104, 226, 255, 0.24)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const rx = Math.cos(a) * innerR;
    const ry = Math.sin(a) * innerR;
    if (i === 0) ctx.moveTo(rx, ry);
    else ctx.lineTo(rx, ry);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  const coreDrawR = Math.max(11, orbitR * 0.22);
  ctx.fillStyle = inCore ? 'rgba(255,210,74,0.34)' : aligned ? 'rgba(104,226,255,0.28)' : 'rgba(32,48,70,0.52)';
  ctx.beginPath();
  ctx.arc(cx, cy, coreDrawR, 0, TWO_PI);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const remFrac = Math.max(0, Math.min(1, 1 - progress));
  ctx.strokeStyle = inCore ? '#ffd24a' : aligned ? arcCol : '#ff7a68';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cy, coreDrawR + 2.5, -Math.PI * 0.5, -Math.PI * 0.5 + TWO_PI * remFrac);
  ctx.stroke();

  ctx.font = `bold ${fontPx(10.5 * s, 12.5)}px ${FONT}`;
  ctx.fillStyle = '#e8faff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isMage ? '◈' : '◎', cx, cy + 0.5);
}

/** 마법사(및 비-활 원거리 무기) 전용 「비전 방벽 궤도 회전」 오버레이 렌더링 (가벼운 반투명 호 기반) */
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
  const arena = rangedArenaRect(w, h, windowless);
  const { cx, cy, orbitR } = orbitGeom(arena);
  // 궤도·방벽·투사체는 궤도 크기에 맞춰 키우고, 안내 글자는 원래 크기(s0)를 쓴다
  const s0 = L.s;
  const s = L.s * orbitScale(orbitR);
  const isMage = state.hero.classId === 'mage';
  const stepIdx = c.type === 'multi' ? Math.min(c.beats - 1, beatGrades.length) : 0;
  const beats = c.type === 'multi' ? beatTimesMs(c) : [c.impactTick * TICK_MS];
  const stepEnd = beats[stepIdx] ?? c.impactTick * TICK_MS;
  const stepStart = stepIdx === 0 ? c.startTick * TICK_MS : (beats[stepIdx - 1] ?? c.startTick * TICK_MS);
  const stepDur = Math.max(260, stepEnd - stepStart);
  const progress = Math.max(0, Math.min(1, (simMs - stepStart) / stepDur));
  const remainSec = Math.max(0, (stepEnd - simMs) / 1000);
  const zone = rangedSafeZone(arena, state, c, stepIdx, simMs);
  const shieldAngle = dodge?.angle ?? -Math.PI * 0.5;
  const angDiff = Math.abs(normAngle(shieldAngle - zone.angle));
  const aligned = angDiff <= zone.arcHalf;
  const inCore = angDiff <= zone.coreHalf;

  const arcCol = c.type === 'swap' ? '#72c8ff' : isMage ? '#68e2ff' : '#72f0a8';
  const pulse = 0.55 + 0.45 * Math.sin(realMs / 110);

  ctx.save();

  // 1. 배경 프레임 (windowless 실전 던전에서는 어두운 창·테두리 생략)
  if (!windowless) {
    ctx.fillStyle = 'rgba(8,10,16,0.78)';
    roundRect(ctx, arena.x, arena.y, arena.w, arena.h, 8);
    ctx.fill();
    ctx.strokeStyle = inCore ? '#ffd24a' : aligned ? arcCol : 'rgba(104,226,255,0.42)';
    ctx.lineWidth = inCore ? 2.2 : 1.4;
    roundRect(ctx, arena.x + 0.5, arena.y + 0.5, arena.w - 1, arena.h - 1, 8);
    ctx.stroke();
  }

  // 2. 상단 안내 바 (훈련장/실전 공통 — 실전은 슬림 플로팅 배지)
  const typeLabel =
    c.type === 'swap'
      ? '⇄ 관통창 · 방벽 회전 또는 R'
      : c.type === 'multi'
        ? `연속 마력탄 ${stepIdx + 1}/${c.beats} · 방벽 회전`
        : c.type === 'swipe'
          ? '광역 파동 · 방벽 정면 회전'
          : zone.drifting
            ? '곡선 마력탄 · 끝까지 방벽 추적!'
            : '비전 방벽 회전 · 투사체 정면(◎) 막기';
  const headStr = `${typeLabel} · ${remainSec.toFixed(1)}s`;
  const hFs = (UI.compact ? 10.5 : 11.5) * s0;
  if (windowless) {
    ctx.font = `bold ${fontPx(hFs, 13)}px ${FONT}`;
    const bw = Math.min(arena.w - 12, ctx.measureText(headStr).width + 20);
    const bh = UI.compact ? 20 : 22;
    const bx = cx - bw / 2;
    const by = arena.y + 2;
    ctx.fillStyle = 'rgba(10,12,20,0.72)';
    roundRect(ctx, bx, by, bw, bh, 10);
    ctx.fill();
    ctx.strokeStyle = inCore ? '#ffd24a' : aligned ? arcCol : 'rgba(255,108,108,0.65)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = inCore ? '#ffe89a' : aligned ? '#c6f8ff' : '#ffd2c8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(fit(ctx, headStr, bw - 12, hFs, true, false, 13), cx, by + bh / 2 + 0.5);
  } else {
    ctx.font = `bold ${fontPx(hFs, 13)}px ${FONT}`;
    ctx.fillStyle = inCore ? '#ffd24a' : aligned ? '#c6f8ff' : '#ffd2c8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(fit(ctx, headStr, arena.w - 16, hFs, true, false, 13), cx, arena.y + 12);
  }

  // 창 모드(훈련장·튜토리얼)에서는 투사체와 붉은 예고 섹터가 프레임 밖으로 삐져나오지 않게 클리핑
  if (!windowless) {
    const f = playFieldRect(arena);
    ctx.beginPath();
    ctx.rect(f.x - 4, f.y - 2, f.w + 8, f.h + 6);
    ctx.clip();
  }

  // 3. 궤도 외곽 마법진 고리 + 8방위 눈금 + 회전 안내 셰브론 + 중앙 코어
  ctx.beginPath();
  ctx.arc(cx, cy, orbitR, 0, TWO_PI);
  ctx.fillStyle = 'rgba(10, 18, 30, 0.34)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(104, 226, 255, 0.3)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 5]);
  ctx.stroke();
  ctx.setLineDash([]);

  drawOrbitTicksAndGuide(ctx, cx, cy, orbitR, shieldAngle, zone.angle, aligned, s, realMs);
  drawCenterArcaneCore(ctx, cx, cy, orbitR, progress, inCore, aligned, arcCol, isMage, s, realMs);

  // 4. 다음 연속 웨이브(multi) 예고 각도 마커
  if (c.type === 'multi' && stepIdx + 1 < c.beats) {
    const nextZ = rangedSafeZone(arena, state, c, stepIdx + 1, beats[stepIdx + 1] ?? simMs);
    const nx = cx + Math.cos(nextZ.angle) * (orbitR + 18 * s);
    const ny = cy + Math.sin(nextZ.angle) * (orbitR + 18 * s);
    ctx.strokeStyle = 'rgba(255, 198, 110, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(nx, ny, 9 * s, 0, TWO_PI);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = `bold ${fontPx(9.5 * s, 11)}px ${FONT}`;
    ctx.fillStyle = '#ffd27a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${stepIdx + 2}`, nx, ny + 0.5);
  }

  // 5. 들어오는 적 공격 궤적 부채꼴(예고) + 수렴 투사체
  const threatSpan = c.type === 'swipe' ? 0.34 : 0.16;
  const outerDist = windowless ? orbitR * (UI.compact ? 1.72 : 1.85) : orbitR * 1.62;
  const projDist = outerDist - (outerDist - orbitR) * progress;
  const px = cx + Math.cos(zone.angle) * projDist;
  const py = cy + Math.sin(zone.angle) * projDist;
  const hitX = cx + Math.cos(zone.angle) * orbitR;
  const hitY = cy + Math.sin(zone.angle) * orbitR;

  // 위험 예고 섹터
  ctx.fillStyle = `rgba(255, 64, 58, ${0.12 + 0.16 * progress})`;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, outerDist * 0.92, zone.angle - threatSpan, zone.angle + threatSpan);
  ctx.closePath();
  ctx.fill();

  // 투사체 경로 점선 + 궤도 충돌 지점 타겟 링
  ctx.strokeStyle = 'rgba(255, 110, 96, 0.68)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(hitX, hitY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = `rgba(255, 108, 92, ${0.5 + 0.4 * pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(hitX, hitY, 7 * s, 0, TWO_PI);
  ctx.stroke();

  // 날아오는 붉은 마력 구체 (또는 스왑 청색 관통창)
  const projR = (c.type === 'parry' || c.type === 'swipe' ? 9.5 : 7.5) * s;
  const tailDist = Math.min(outerDist, projDist + 24 * s);
  ctx.strokeStyle = c.type === 'swap' ? 'rgba(92, 184, 255, 0.45)' : 'rgba(255, 92, 72, 0.45)';
  ctx.lineWidth = projR * 1.25;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(zone.angle) * tailDist, cy + Math.sin(zone.angle) * tailDist);
  ctx.lineTo(px, py);
  ctx.stroke();

  ctx.fillStyle = c.type === 'swap' ? '#68b8ff' : '#ff4c44';
  ctx.beginPath();
  ctx.arc(px, py, projR, 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = '#fff2d6';
  ctx.beginPath();
  ctx.arc(px, py, projR * 0.45, 0, TWO_PI);
  ctx.fill();

  // 6. 플레이어가 회전시키는 청옥 비전 방벽 호(Arc)
  const a0 = shieldAngle - zone.arcHalf;
  const a1 = shieldAngle + zone.arcHalf;
  ctx.strokeStyle = inCore ? `rgba(255,214,88,${0.32 + 0.16 * pulse})` : aligned ? 'rgba(104,226,255,0.34)' : 'rgba(104,226,255,0.18)';
  ctx.lineWidth = 13 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, orbitR, a0, a1);
  ctx.stroke();

  ctx.strokeStyle = inCore ? '#ffd24a' : aligned ? '#8ef4ff' : arcCol;
  ctx.lineWidth = 6 * s;
  ctx.beginPath();
  ctx.arc(cx, cy, orbitR, a0, a1);
  ctx.stroke();

  ctx.strokeStyle = inCore ? '#fff8cc' : 'rgba(255,220,108,0.85)';
  ctx.lineWidth = 3.2 * s;
  ctx.beginPath();
  ctx.arc(cx, cy, orbitR, shieldAngle - zone.coreHalf, shieldAngle + zone.coreHalf);
  ctx.stroke();

  for (const endA of [a0, a1]) {
    ctx.fillStyle = '#dffbff';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(endA) * orbitR, cy + Math.sin(endA) * orbitR, 3.6 * s, 0, TWO_PI);
    ctx.fill();
  }
  const starX = cx + Math.cos(shieldAngle) * orbitR;
  const starY = cy + Math.sin(shieldAngle) * orbitR;
  ctx.fillStyle = inCore ? '#ffd24a' : '#102436';
  ctx.beginPath();
  ctx.arc(starX, starY, 8 * s, 0, TWO_PI);
  ctx.fill();
  ctx.strokeStyle = inCore ? '#fff6c4' : '#8ef4ff';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.font = `bold ${fontPx(9.5 * s, 11)}px ${FONT}`;
  ctx.fillStyle = inCore ? '#1a1208' : '#ffd24a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('◎', starX, starY + 0.5);

  // 7. 연속 공격 박자 결과 점 (하단 중앙)
  if (c.type === 'multi' && c.beats > 1) {
    const dotGap = 14 * s;
    const dotY = Math.min(arena.y + arena.h - 10, cy + orbitR + 18 * s);
    const startX = cx - ((c.beats - 1) * dotGap) / 2;
    for (let i = 0; i < c.beats; i++) {
      const g = beatGrades[i];
      ctx.fillStyle =
        g === undefined
          ? i === stepIdx
            ? '#ffffff'
            : 'rgba(255,255,255,0.22)'
          : g === 'perfect'
            ? '#72f0ff'
            : g === 'great'
              ? '#7ee088'
              : g === 'good'
                ? '#ffd24a'
                : '#ff5a5a';
      ctx.beginPath();
      ctx.arc(startX + i * dotGap, dotY, (i === stepIdx ? 4.4 : 3.2) * s, 0, TWO_PI);
      ctx.fill();
    }
  }

  // 8. 직전 방벽 반사 플래시 연출
  if (dodge?.lastFlash !== null && dodge?.lastFlash !== undefined) {
    const age = realMs - dodge.lastFlash.at;
    if (age >= 0 && age < 650) {
      const t = 1 - age / 650;
      const b = gradeBadge(dodge.lastFlash.grade);
      ctx.globalAlpha = t;
      ctx.font = `bold ${fontPx(12 * s, 14)}px ${FONT}`;
      ctx.fillStyle = b.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, cx, cy - orbitR * 0.45 - (1 - t) * 14 * s);
    }
  }

  // 나이트메어 변형 이름 (v1.6)
  if ((c.affixes?.length ?? 0) > 0) {
    ctx.globalAlpha = 1;
    ctx.font = `bold ${fontPx(10.5 * s0, 13)}px ${FONT}`;
    ctx.fillStyle = '#ff8a9a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lbl = `나이트메어 변형 · ${(c.affixes ?? []).map((a) => AFFIX_LABEL[a]).join(' · ')}`;
    ctx.fillText(fit(ctx, lbl, arena.w - 16, 10.5 * s0, true, false, 13), cx, cy + orbitR + 22 * s0);
  }

  ctx.restore();
}
