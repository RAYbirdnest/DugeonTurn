// 레인저 전용 순수 패턴 수행 방어 (QA 12: 리듬게임·박자 타이밍 완전 삭제).
// · 레인저는 전투 중 하단 리듬 레인·노트·슬링 패링·저스트 스텝을 일절 사용하지 않는다.
// · 적이 패턴을 시전하면 제한 시간 안에 뜨는 약점 표적(1~4개)을 클릭·터치로 쏴서 요격한다.
// · 모든 표적을 맞히면 즉시 Perfect(피해 0 + 반격)! 시간 내 일부 명중 시 비율에 따라 피해 경감.
// · 스왑 패턴(swap)은 파란 ⇄ 표적을 클릭하거나 R 키(스왑 버튼)로 즉시 완파한다.
import { TICK_MS } from '../sim/constants';
import type { Grade } from '../sim/data';
import type { Check, CheckAffix, GameState } from '../sim/types';
import { AFFIX_LABEL } from './affix';
import { combatDefenseBounds, combatLayout, FONT, fontPx, UI, type Rect } from './layout';
import { fit, roundRect } from './theme';

/** 레인저 전용 순수 패턴 수행 방어 모드 여부 (주/보조 무기와 무관하게 레인저는 리듬게임 제거) */
export function isRangerPatternDefense(state: GameState): boolean {
  return state.hero.classId === 'ranger';
}

export interface RangerInterceptTarget {
  id: number;
  /** 아레나 필드 내 정규화 기본 좌표 (0..1) */
  nx: number;
  ny: number;
  /** 표적 반경 배율 */
  rScale: number;
  /** 순차 요격 번호 (multi만 0..N-1 순차 강제, 나머지는 자유 순서 -1) */
  seq: number;
  hit: boolean;
  hitAt: number;
  /** 고난이도 표적 흔들림 위상 */
  phase: number;
}

export interface RangerInterceptState {
  checkId: number;
  startTick: number;
  targets: RangerInterceptTarget[];
  total: number;
  hits: number;
  preciseHits: number;
  mistakes: number;
  difficulty: number;
  nightmare: boolean;
  judgeBonusMs: number;
  flashes: { x: number; y: number; at: number; ok: boolean; precise?: boolean }[];
  /** v1.6 나이트메어 변형 */
  affixes: CheckAffix[];
  bornMs: number;
  decoys: { nx: number; ny: number; touched: boolean }[];
}

/** 변형: 지금 표적이 보이는지 (기억: 처음 0.7초만 · 깜박임: 0.3초마다) */
export function rangerTargetsVisible(ir: RangerInterceptState | null, nowMs: number): boolean {
  if (ir === null) return true;
  const age = nowMs - ir.bornMs;
  if (ir.affixes.includes('memory') && age > 700) return false;
  if (ir.affixes.includes('blink') && age > 600 && Math.floor(age / 300) % 2 === 1) return false;
  return true;
}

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

function hash01(seed: number): number {
  let h = seed >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 레인저 패턴 수행 요격 아레나 영역 (그리기와 클릭·터치 판정이 동일한 함수를 공유 · windowless=실전 던전 넓은 영역) */
export function rangerInterceptArena(w: number, h: number, windowless = false): Rect {
  if (windowless) return combatDefenseBounds(w, h);
  const L = combatLayout(w, h);
  const s = L.s;
  if (UI.compact) {
    const leftLim = L.retreat.x + L.retreat.w + 8;
    const rightLim = L.potion.x - 8;
    const aw = Math.max(216, Math.min(350, rightLim - leftLim));
    const topBound = L.topBar.y + L.topBar.h + 22 * s;
    const botBound = L.lane.y + L.lane.h;
    const ah = Math.max(114, Math.min(156, botBound - topBound - 4));
    return { x: L.enemyX - aw / 2, y: Math.max(topBound, botBound - ah), w: aw, h: ah };
  }
  const topBound = L.topBar.y + L.topBar.h + 32 * s;
  const botBound = L.distance.y - 24 * s;
  const aw = Math.min(410 * s, Math.max(276 * s, w * 0.38));
  const ah = Math.max(132 * s, Math.min(182 * s, botBound - topBound - 6 * s));
  return { x: L.enemyX - aw / 2, y: Math.max(topBound, botBound - ah), w: aw, h: ah };
}

function fieldOf(arena: Rect): Rect {
  const headH = UI.compact ? 24 : Math.round(Math.max(24, Math.min(30, arena.h * 0.165)));
  return { x: arena.x + 6, y: arena.y + headH, w: arena.w - 12, h: arena.h - headH - 6 };
}

/** 패턴 유형·적 난이도에 따라 요격 표적 세트 생성 (결정적, sim 난수 미사용) */
export function createRangerIntercept(state: GameState, c: Check): RangerInterceptState {
  const hard = c.difficulty >= 38 || state.difficulty === 'nightmare';
  const affixes = c.affixes ?? [];
  const count0 =
    c.type === 'support' || c.type === 'swap'
      ? 1
      : c.type === 'swipe'
        ? hard
          ? 3
          : 2
        : c.type === 'multi'
          ? Math.max(2, Math.min(4, c.beats))
          : hard
            ? 3
            : 2;
  const count = Math.min(5, count0 + (affixes.includes('chain') ? 1 : 0));
  // 기억 변형: 번호 순서대로 쏴야 한다
  const sequential = c.type === 'multi' || (affixes.includes('memory') && count > 1);
  const targets: RangerInterceptTarget[] = [];
  const baseSeed = c.id * 131 + c.startTick * 37 + 19;

  for (let i = 0; i < count; i++) {
    let nx = 0.5;
    let ny = 0.5;
    if (c.type === 'swap') {
      nx = c.id % 2 === 0 ? 0.32 : 0.68;
      ny = 0.5;
    } else if (c.type === 'swipe') {
      const leftSide = c.dir === 'left';
      const baseX = leftSide ? 0.16 : 0.56;
      nx = baseX + (i / Math.max(1, count - 1)) * 0.28;
      ny = count === 2 ? (i === 0 ? 0.34 : 0.68) : i === 0 ? 0.28 : i === 1 ? 0.54 : 0.78;
    } else if (count === 1) {
      nx = 0.24 + hash01(baseSeed + 7) * 0.52;
      ny = 0.3 + hash01(baseSeed + 13) * 0.4;
    } else {
      // 서로 겹치지 않게 가로 구간을 분할해 배치
      const seg = 0.76 / count;
      const jitterX = (hash01(baseSeed + i * 29 + 3) - 0.5) * seg * 0.45;
      nx = Math.max(0.14, Math.min(0.86, 0.12 + seg * (i + 0.5) + jitterX));
      ny = Math.max(0.24, Math.min(0.76, 0.26 + hash01(baseSeed + i * 53 + 11) * 0.48));
    }
    const rScale = c.type === 'support' || c.type === 'swap' ? 1.15 : hard ? 0.88 : 1.0;
    targets.push({
      id: i,
      nx,
      ny,
      rScale,
      seq: sequential ? i : -1,
      hit: false,
      hitAt: 0,
      phase: hash01(baseSeed + i * 71) * Math.PI * 2,
    });
  }

  const decoys: RangerInterceptState['decoys'] = [];
  if (affixes.includes('decoy')) {
    const want = 1 + Math.floor(hash01(baseSeed + 91) * 2);
    for (let k = 0; k < 12 && decoys.length < want; k++) {
      const nx = 0.14 + hash01(baseSeed + k * 17 + 101) * 0.72;
      const ny = 0.22 + hash01(baseSeed + k * 23 + 103) * 0.56;
      if (targets.some((t) => Math.hypot(t.nx - nx, t.ny - ny) < 0.22)) continue;
      if (decoys.some((d) => Math.hypot(d.nx - nx, d.ny - ny) < 0.22)) continue;
      decoys.push({ nx, ny, touched: false });
    }
  }
  return {
    affixes,
    bornMs: performance.now(),
    decoys,
    checkId: c.id,
    startTick: c.startTick,
    targets,
    total: count,
    hits: 0,
    preciseHits: 0,
    mistakes: 0,
    difficulty: c.difficulty,
    nightmare: state.difficulty === 'nightmare',
    judgeBonusMs: (state.hero.gear.judgeMs ?? 0) + ((state.hero.sk?.hawk ?? 0) > 0 ? 40 : 0),
    flashes: [],
  };
}

function targetGeom(
  arena: Rect,
  t: RangerInterceptTarget,
  state: GameState,
  c: Check,
  simMs: number,
): { x: number; y: number; r: number } {
  const f = fieldOf(arena);
  const minDim = Math.min(f.w, f.h);
  const diffTrim = Math.min(0.055, (c.difficulty / 100) * 0.055);
  const bonus = Math.min(0.04, ((state.hero.gear.judgeMs ?? 0) + ((state.hero.sk?.hawk ?? 0) > 0 ? 40 : 0)) / 600);
  const baseR = Math.max(UI.touch ? 22 : 17, Math.min(30, minDim * (0.21 - diffTrim + bonus)));
  const r = baseR * t.rScale;

  let x = f.x + t.nx * f.w;
  let y = f.y + t.ny * f.h;

  // 고난이도(엘리트·보스·나이트메어): 표적이 부드럽게 흔들려 에임 난이도 부여 (박자 타이밍 없음)
  const sway = c.difficulty >= 28 || state.difficulty === 'nightmare';
  if (sway && !t.hit && c.type !== 'swap') {
    const totalMs = Math.max(400, (c.impactTick - c.startTick) * TICK_MS);
    const prog = Math.max(0, Math.min(1, (simMs - c.startTick * TICK_MS) / totalMs));
    // 떠도는 표적 변형: 흔들림이 두 배
    const driftK = c.affixes?.includes('drift') === true ? 2.1 : 1;
    const amp = (state.difficulty === 'nightmare' ? 0.095 : 0.06) * Math.min(f.w, f.h) * driftK;
    x += Math.sin(prog * Math.PI * 2.2 + t.phase) * amp;
    y += Math.cos(prog * Math.PI * 1.8 + t.phase) * amp * 0.72;
  }

  const pad = r + 5;
  x = Math.max(f.x + pad, Math.min(f.x + f.w - pad, x));
  y = Math.max(f.y + pad, Math.min(f.y + f.h - pad, y));
  return { x, y, r };
}

function nextSeqIndex(ir: RangerInterceptState): number {
  for (const t of ir.targets) {
    if (!t.hit && t.seq >= 0) return t.seq;
  }
  return -1;
}

/** 화면 좌표(x, y)로 약점 표적 사격 시도 */
export function shootRangerTarget(
  ir: RangerInterceptState,
  arena: Rect,
  state: GameState,
  c: Check,
  x: number,
  y: number,
  simMs: number,
  realMs: number,
): { hit: boolean; allDone: boolean; tx: number; ty: number } {
  const reqSeq = nextSeqIndex(ir);
  // 가짜 표적을 쏘면 오조작
  {
    const f = fieldOf(arena);
    for (const dc of ir.decoys) {
      if (dc.touched) continue;
      const dx = f.x + dc.nx * f.w;
      const dy = f.y + dc.ny * f.h;
      if (Math.hypot(x - dx, y - dy) <= (UI.touch ? 26 : 21)) {
        dc.touched = true;
        ir.mistakes++;
        ir.flashes.push({ x: dx, y: dy, at: realMs, ok: false });
        if (ir.flashes.length > 8) ir.flashes.shift();
        return { hit: false, allDone: false, tx: dx, ty: dy };
      }
    }
  }
  let best: { t: RangerInterceptTarget; gx: number; gy: number; d: number } | null = null;
  for (const t of ir.targets) {
    if (t.hit) continue;
    if (reqSeq >= 0 && t.seq !== reqSeq) continue;
    const g = targetGeom(arena, t, state, c, simMs);
    const hitR = g.r * (UI.touch ? 1.38 : 1.24);
    const d = Math.hypot(x - g.x, y - g.y);
    if (d <= hitR && (best === null || d < best.d)) {
      best = { t, gx: g.x, gy: g.y, d };
    }
  }
  if (best === null) {
    ir.mistakes++;
    ir.flashes.push({ x, y, at: realMs, ok: false });
    if (ir.flashes.length > 8) ir.flashes.shift();
    return { hit: false, allDone: false, tx: x, ty: y };
  }
  const hitG = targetGeom(arena, best.t, state, c, simMs);
  const precRatio = Math.max(0.54, (UI.touch ? 0.76 : 0.66) - (ir.nightmare ? 0.06 : 0) - Math.min(0.08, ir.difficulty / 900));
  const precise = best.d <= hitG.r * precRatio;
  best.t.hit = true;
  best.t.hitAt = realMs;
  ir.hits++;
  if (precise) ir.preciseHits++;
  ir.flashes.push({ x: best.gx, y: best.gy, at: realMs, ok: true, precise });
  if (ir.flashes.length > 8) ir.flashes.shift();
  return { hit: true, allDone: ir.hits >= ir.total, tx: best.gx, ty: best.gy };
}

/** 강적·나이트메어·장비 판정 여유를 반영한 레인저 Perfect 신속 기준선(남은 시간 비율) */
export function rangerPerfectCutoff(ir: RangerInterceptState): number {
  const diffAdd = Math.min(0.12, (Math.max(0, ir.difficulty) / 100) * 0.15);
  const nmAdd = ir.nightmare ? 0.06 : 0;
  const gearEase = Math.min(0.08, Math.max(0, ir.judgeBonusMs) / 360);
  return Math.max(0.22, Math.min(0.54, 0.34 + diffAdd + nmAdd - gearEase));
}

/** 스왑 패턴(swap)에서 R 키 또는 스왑 버튼으로 즉시 요격 완료 */
export function completeRangerSwap(ir: RangerInterceptState, realMs: number): void {
  for (const t of ir.targets) {
    if (!t.hit) {
      t.hit = true;
      t.hitAt = realMs;
      ir.preciseHits++;
    }
  }
  ir.hits = ir.total;
}

/** 모든 표적 완파 시 최종 등급 (신속 + 불스아이 정밀 + 무오조작 충족 시에만 Perfect) */
export function gradeRangerComplete(ir: RangerInterceptState, c: Check, simMs: number): Grade {
  const totalMs = Math.max(300, (c.impactTick - c.startTick) * TICK_MS);
  const remain = Math.max(0, Math.min(1, (c.impactTick * TICK_MS - simMs) / totalMs));
  const cutoff = rangerPerfectCutoff(ir);
  const needPrecise = Math.max(1, Math.ceil(ir.total * (ir.nightmare ? 0.85 : 0.72)));
  if (ir.mistakes === 0 && remain >= cutoff && ir.preciseHits >= needPrecise) return 'perfect';
  if (ir.mistakes <= 1 && remain >= 0.14) return 'great';
  return 'good';
}

/** 시간 만료 시 명중률에 따른 최종 방어 등급 (미완파 시 Perfect 불가) */
export function evaluateRangerIntercept(ir: RangerInterceptState): Grade {
  if (ir.total <= 0) return 'great';
  if (ir.hits >= ir.total) return ir.mistakes === 0 ? 'great' : 'good';
  if (ir.total >= 2 && ir.hits >= Math.ceil(ir.total * 0.66)) return 'great';
  if (ir.hits >= 1) return 'good';
  return 'miss';
}

/** 실전 던전(노-윈도우) 레인저 상단 플로팅 배지 + 남은 시간 바 */
function drawRangerWindowlessHeader(
  ctx: CanvasRenderingContext2D,
  arena: Rect,
  headH: number,
  s: number,
  titleStr: string,
  remSec: string,
  prog: number,
  done: boolean,
  isSwap: boolean,
  accent: string,
): void {
  const pillW = Math.min(arena.w - 16 * s, 300 * s);
  const pillH = Math.max(20, headH - 2);
  const pillX = arena.x + (arena.w - pillW) / 2;
  const pillY = arena.y;
  const headMax = Math.max(10, Math.floor(headH * 0.56));
  ctx.fillStyle = 'rgba(10,16,13,0.68)';
  roundRect(ctx, pillX, pillY, pillW, pillH, 11 * s);
  ctx.fill();
  ctx.strokeStyle = done ? '#ffd24a' : isSwap ? '#5aa0ff' : accent;
  ctx.lineWidth = 1.4;
  roundRect(ctx, pillX, pillY, pillW, pillH, 11 * s);
  ctx.stroke();
  drawTxt(ctx, fit(ctx, titleStr, pillW - 62 * s, 10.5 * s, true, false, headMax), pillX + 10 * s, pillY + pillH * 0.44, 10.5 * s, done ? '#ffd24a' : '#d8ffe4', 'left', true, 'middle', headMax);
  drawTxt(ctx, `${remSec}초`, pillX + pillW - 10 * s, pillY + pillH * 0.44, 10.5 * s, prog > 0.72 ? '#ff7a5a' : '#ffe49e', 'right', true, 'middle', headMax);
  const barFull = pillW - 20 * s;
  const bx = pillX + 10 * s;
  const by = pillY + pillH - 4 * s;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(bx, by, barFull, 2.5 * s);
  ctx.fillStyle = prog > 0.72 ? '#ff6a4a' : accent;
  ctx.fillRect(bx, by, Math.max(0, barFull * (1 - prog)), 2.5 * s);
  ctx.fillStyle = 'rgba(255,210,74,0.85)';
  ctx.fillRect(bx + barFull * 0.36 - 1, by - 1.5, 2, 2.5 * s + 3);
}

/** 튜토리얼·훈련장 전용 레인저 어두운 프레임 창 + 스코프 격자 바탕 */
function drawRangerFramedBg(
  ctx: CanvasRenderingContext2D,
  arena: Rect,
  f: Rect,
  s: number,
  titleStr: string,
  remSec: string,
  prog: number,
  done: boolean,
  isSwap: boolean,
  accent: string,
  pulse: number,
): void {
  const headH = f.y - arena.y;
  const headMax = Math.max(10, Math.floor(headH * 0.56));
  ctx.fillStyle = 'rgba(10,16,13,0.82)';
  roundRect(ctx, arena.x, arena.y, arena.w, arena.h, 8 * s);
  ctx.fill();
  ctx.strokeStyle = done ? '#ffd24a' : isSwap ? '#5aa0ff' : `rgba(94,232,138,${0.55 + 0.4 * pulse})`;
  ctx.lineWidth = done ? 2.6 : 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(18,28,22,0.92)';
  roundRect(ctx, arena.x + 1, arena.y + 1, arena.w - 2, headH - 2, 6 * s);
  ctx.fill();
  drawTxt(ctx, fit(ctx, titleStr, arena.w - 64 * s, 11 * s, true, false, headMax), arena.x + 8 * s, arena.y + headH / 2, 11 * s, done ? '#ffd24a' : '#d8ffe4', 'left', true, 'middle', headMax);
  drawTxt(ctx, `${remSec}초`, arena.x + arena.w - 8 * s, arena.y + headH / 2, 11 * s, prog > 0.72 ? '#ff7a5a' : '#ffe49e', 'right', true, 'middle', headMax);
  const barFull = arena.w - 12;
  const barW = Math.max(0, barFull * (1 - prog));
  ctx.fillStyle = prog > 0.72 ? '#ff6a4a' : accent;
  ctx.fillRect(arena.x + 6, f.y - 3, barW, 2.5);
  ctx.fillStyle = 'rgba(255,210,74,0.85)';
  ctx.fillRect(arena.x + 6 + barFull * 0.36 - 1, f.y - 4.5, 2, 5.5);
  roundRect(ctx, f.x, f.y, f.w, f.h, 5 * s);
  ctx.clip();
  ctx.fillStyle = 'rgba(12,18,15,0.72)';
  ctx.fillRect(f.x, f.y, f.w, f.h);
  ctx.strokeStyle = 'rgba(94,232,138,0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(f.x + f.w / 2, f.y);
  ctx.lineTo(f.x + f.w / 2, f.y + f.h);
  ctx.moveTo(f.x, f.y + f.h / 2);
  ctx.lineTo(f.x + f.w, f.y + f.h / 2);
  ctx.stroke();
}

/** 레인저 전용 약점 사격 요격 오버레이 (리듬 레인·박자 노트 없음) */
export function drawRangerInterceptOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: GameState,
  c: Check,
  ir: RangerInterceptState | null,
  simMs: number,
  realMs: number,
  windowless = false,
): void {
  const L = combatLayout(w, h);
  const s = L.s;
  const arena = rangerInterceptArena(w, h, windowless);
  const f = fieldOf(arena);
  const totalMs = Math.max(300, (c.impactTick - c.startTick) * TICK_MS);
  const prog = Math.max(0, Math.min(1, (simMs - c.startTick * TICK_MS) / totalMs));
  const remSec = Math.max(0, (c.impactTick * TICK_MS - simMs) / 1000).toFixed(1);
  const isSwap = c.type === 'swap';
  const accent = isSwap ? '#5aa0ff' : '#5ee88a';
  const hits = ir?.hits ?? 0;
  const total = ir?.total ?? 1;
  const done = hits >= total;
  const pulse = 0.68 + 0.32 * Math.sin(realMs / 100);

  const errTag = (ir?.mistakes ?? 0) > 0 ? ' · × 오조작' : '';
  const titleStr = isSwap
    ? `⇄ 스왑 요격 · ${c.name}${errTag}`
    : c.type === 'multi'
      ? `연속 표적 (${hits}/${total}) · ${c.name}${errTag}`
      : `약점 요격 (${hits}/${total}) · ${c.name}${errTag}`;

  ctx.save();
  if (windowless) {
    drawRangerWindowlessHeader(ctx, arena, f.y - arena.y, s, titleStr, remSec, prog, done, isSwap, accent);
    ctx.save();
  } else {
    ctx.save();
    drawRangerFramedBg(ctx, arena, f, s, titleStr, remSec, prog, done, isSwap, accent, pulse);
  }

  // 휩쓸기(swipe) 방향 힌트 음영 (창 없는 던전 화면에서는 초록 사각형으로 남아 보여서 그리지 않는다)
  if (c.type === 'swipe' && !windowless) {
    const leftSide = c.dir === 'left';
    ctx.fillStyle = 'rgba(94,232,138,0.09)';
    ctx.fillRect(leftSide ? f.x : f.x + f.w * 0.5, f.y, f.w * 0.5, f.h);
  }

  // 4. 표적 그리기
  const vis = rangerTargetsVisible(ir, realMs);
  const targets = ir?.targets ?? [];
  // 가짜 표적 (붉은 ×)
  for (const dc of ir?.decoys ?? []) {
    if (!vis && !dc.touched) continue;
    const dx = f.x + dc.nx * f.w;
    const dy = f.y + dc.ny * f.h;
    ctx.save();
    ctx.globalAlpha = dc.touched ? 0.35 : 0.85;
    ctx.strokeStyle = '#ff4a4a';
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.arc(dx, dy, 18 * s, 0, Math.PI * 2);
    ctx.stroke();
    drawTxt(ctx, '×', dx, dy + 1, 18 * s, '#ff6a6a', 'center', true, 'middle', 22);
    ctx.restore();
  }
  if ((ir?.affixes.length ?? 0) > 0) {
    const lbl = `나이트메어 변형 · ${(ir?.affixes ?? []).map((a) => AFFIX_LABEL[a]).join(' · ')}${!vis ? ' (기억해서 대응)' : ''}`;
    drawTxt(ctx, fit(ctx, lbl, f.w - 12 * s, 10.5 * s, true, false, 13), f.x + f.w / 2, f.y + f.h - 9 * s, 10.5 * s, '#ff8a9a', 'center', true, 'middle', 13);
  }
  const reqSeq = ir !== null ? nextSeqIndex(ir) : -1;

  // 연속 표적(multi): 순차 연결 점선
  if (c.type === 'multi' && targets.length > 1 && vis) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,210,74,0.34)';
    ctx.lineWidth = 1.6 * s;
    ctx.setLineDash([4 * s, 4 * s]);
    ctx.beginPath();
    targets.forEach((t, idx) => {
      const g = targetGeom(arena, t, state, c, simMs);
      if (idx === 0) ctx.moveTo(g.x, g.y);
      else ctx.lineTo(g.x, g.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  for (const t of targets) {
    if (!t.hit && !vis) continue;
    const g = targetGeom(arena, t, state, c, simMs);
    if (t.hit) {
      const age = realMs - t.hitAt;
      if (age < 380) {
        const a = 1 - age / 380;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = '#ffd24a';
        ctx.lineWidth = 3 * s;
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.r * (0.9 + (1 - a) * 0.7), 0, Math.PI * 2);
        ctx.stroke();
        drawTxt(ctx, 'OK', g.x, g.y + 1, g.r * 0.9, '#ffd24a', 'center', true, 'middle', 20);
        ctx.restore();
      }
      continue;
    }
    const waiting = reqSeq >= 0 && t.seq > reqSeq;
    const col = isSwap ? '#5aa0ff' : waiting ? 'rgba(180,200,185,0.48)' : '#5ee88a';
    const r = g.r * (waiting ? 0.86 : 0.96 + 0.06 * pulse);
    ctx.save();
    if (waiting) ctx.globalAlpha = 0.52;
    ctx.fillStyle = isSwap ? 'rgba(14,28,52,0.88)' : 'rgba(12,28,18,0.86)';
    ctx.beginPath();
    ctx.arc(g.x, g.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = (waiting ? 1.8 : 2.6) * s;
    ctx.stroke();

    if (!waiting) {
      // 안쪽 골드 불스아이 코어 + 십자 스코프
      ctx.fillStyle = isSwap ? 'rgba(90,160,255,0.28)' : 'rgba(255,210,74,0.26)';
      ctx.beginPath();
      ctx.arc(g.x, g.y, r * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isSwap ? '#bfe0ff' : '#ffd24a';
      ctx.lineWidth = 1.4 * s;
      ctx.stroke();

      const arm0 = r * 0.62;
      const arm1 = r * 1.18;
      ctx.strokeStyle = isSwap ? 'rgba(180,224,255,0.85)' : 'rgba(220,255,230,0.85)';
      ctx.lineWidth = 1.4 * s;
      ctx.beginPath();
      ctx.moveTo(g.x - arm1, g.y);
      ctx.lineTo(g.x - arm0, g.y);
      ctx.moveTo(g.x + arm0, g.y);
      ctx.lineTo(g.x + arm1, g.y);
      ctx.moveTo(g.x, g.y - arm1);
      ctx.lineTo(g.x, g.y - arm0);
      ctx.moveTo(g.x, g.y + arm0);
      ctx.lineTo(g.x, g.y + arm1);
      ctx.stroke();
    }

    const lab = isSwap ? '⇄' : t.seq >= 0 ? `${t.seq + 1}` : '⊕';
    drawTxt(ctx, lab, g.x, g.y + 0.5, Math.max(11, r * 0.72), isSwap ? '#e6f4ff' : waiting ? '#c8d6cc' : '#fff6cc', 'center', true, 'middle', 18);
    ctx.restore();
  }

  // 5. 사격 탄착 플래시
  for (const fl of ir?.flashes ?? []) {
    const age = realMs - fl.at;
    if (age >= 260) continue;
    const a = 1 - age / 260;
    ctx.save();
    ctx.globalAlpha = a * 0.85;
    ctx.strokeStyle = fl.ok ? (fl.precise === true ? '#ffd24a' : '#7ee07a') : '#ff5a5a';
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.arc(fl.x, fl.y, (6 + (1 - a) * 18) * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 하단 안내 한 줄
  const footStr = done
    ? '완벽 요격! 반격!'
    : isSwap
      ? '파란 ⇄ 표적 클릭 또는 R 키로 즉시 요격!'
      : c.type === 'multi'
        ? '번호 순서대로(1→2→…) 표적을 모두 클릭해 요격!'
        : UI.touch
          ? '시간 안에 빛나는 표적을 모두 터치해 요격!'
          : '시간 안에 빛나는 표적을 모두 클릭해 요격!';
  if (!windowless || done) {
    drawTxt(ctx, fit(ctx, footStr, f.w - 10, 10.5 * s, true, false, 13), f.x + f.w / 2, f.y + f.h - 4 * s, 10.5 * s, done ? '#ffd24a' : '#c8ffd8', 'center', true, 'bottom', 13);
  }
  ctx.restore();

  // 6. 표적 진행 점 (창 모드는 하단 바깥 · 노-윈도우는 상단 배지 바로 아래 내부)
  if (total > 1) {
    const gap = 12 * s;
    const x0 = arena.x + arena.w / 2 - ((total - 1) * gap) / 2;
    const py = windowless ? f.y + 6 * s : arena.y + arena.h + 8 * s;
    for (let i = 0; i < total; i++) {
      ctx.beginPath();
      ctx.arc(x0 + i * gap, py, 4 * s, 0, Math.PI * 2);
      ctx.fillStyle = i < hits ? '#ffd24a' : i === hits ? accent : '#444050';
      ctx.fill();
    }
  }
  ctx.restore();
}
