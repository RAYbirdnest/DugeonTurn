// 근거리 3직업 전용 공격 손맛 기믹 (A안 · 내 차례 황금/공격 톤):
// · 전사: 검기 수축 링 타이밍 클릭 (외곽 황금 링이 목표 원과 겹칠 때 탭 -> 120% + 방패 각인 +1)
// · 바바리안: 차지 스위트스팟 떼기 (누른 채 게이지를 모아 황금 구간에서 떼기 -> 120% + 분노 +15)
// · 도적: 급소 마크 2곳 빠른 탭 (황금 표적 2개를 연속 탭 -> 120% + 약점 표식 +1)
// · 공통: 행동 버튼 1클릭=기믹 대상 전환, 재클릭 또는 단축키(Q/W/E/F)=90% 빠른 즉시 공격
import { activeCheck } from '../judge';
import { currentWeapon, heroActionInfo, heroReady } from '../sim/combat';
import { CLASSES, SKILLS } from '../sim/data';
import type { GameState, HeroAction } from '../sim/types';
import { combatLayout, FONT, fontPx, UI, type CombatLayout } from './layout';
import { fit, roundRect } from './theme';

export type MeleeAttackAction = 'basic' | 'classSkill' | 'weaponSkill' | 'classSkill2';

export interface MeleeAttackGeom {
  cx: number;
  cy: number;
  r: number;
}

export interface RogueSpot {
  x: number;
  y: number;
  r: number;
  hit: boolean;
}

export interface MeleeAttackState {
  classId: 'warrior' | 'barbarian' | 'rogue';
  action: MeleeAttackAction;
  /** 생성/전환 기준 시각(ms) */
  startedAt: number;
  /** 바바리안: 현재 누르고 있는 포인터 ID (미차징이면 null) */
  chargePointerId: number | null;
  /** 바바리안: 차징 시작 시각(ms) */
  chargeStartAt: number;
  /** 도적: 2개 급소 표적 (정규화 오프셋 -> 화면 좌표 계산에 사용) */
  spots: { nx: number; ny: number; hit: boolean }[];
  /** 도적: 첫 표적 적중 시각(ms) */
  firstTapAt: number;
  /** 도적 표적 시드 키 (틱·적 변화 감지) */
  seedKey: string;
  /** v2.0 전사: 빈틈 방향 (0~7, 0=오른쪽에서 시계 방향 45도씩) · 긋기 시작점 · 지금 손가락 */
  dirIdx: number;
  swipeX0: number;
  swipeY0: number;
  swipeX: number;
  swipeY: number;
}

export interface MeleeAttackResult {
  handled: boolean;
  completed?: boolean;
  action?: MeleeAttackAction;
  score?: number;
  haptic?: 'tap' | 'ok';
}

const BARBARIAN_CHARGE_MS = 900;
const BARBARIAN_SWEET_LO = 0.66;
const BARBARIAN_SWEET_HI = 0.88;
/** 도끼: 가득 찬 뒤 이만큼 더 쥐고 있으면 헛스윙 */
const BARBARIAN_OVERHOLD_MS = 380;
/** 단검: 첫 급소부터 세 번째 급소까지 이 안에 찌르면 완벽 */
const ROGUE_FAST_MS = 1150;

export function isMeleeAttackClass(classId: string): classId is 'warrior' | 'barbarian' | 'rogue' {
  return classId === 'warrior' || classId === 'barbarian' || classId === 'rogue';
}

/** 해당 행동이 근거리 공격 기믹 대상인지 판별 (이동·버프 전용 스킬은 즉시 발동 유지) */
export function isMeleeAttackAction(state: GameState, action: HeroAction): action is MeleeAttackAction {
  const enc = state.encounter;
  if (state.phase !== 'combat' || enc === null) return false;
  const h = state.hero;
  if (!isMeleeAttackClass(h.classId)) return false;
  const w = currentWeapon(h);
  if (w.ranged) return false;
  const info = heroActionInfo(state, enc)[action];
  if (!info.ok) return false;
  if (action === 'basic') return enc.distance <= w.maxRange;
  if (action === 'classSkill' || action === 'classSkill2' || action === 'weaponSkill') {
    const cs = h.classSkills ?? [CLASSES[h.classId].classSkill];
    const id = action === 'weaponSkill' ? w.skill : action === 'classSkill' ? (cs[0] ?? CLASSES[h.classId].classSkill) : cs[1];
    return id !== undefined && SKILLS[id].powerPct > 0;
  }
  return false;
}

/** 현재 내 차례 근거리 공격 기믹을 띄울 수 있는지 확인 */
export function isMeleeAttackReady(state: GameState): boolean {
  const enc = state.encounter;
  if (state.phase !== 'combat' || enc === null) return false;
  const h = state.hero;
  if (!isMeleeAttackClass(h.classId)) return false;
  if (currentWeapon(h).ranged) return false;
  const leader = state.monsters[enc.leaderId];
  if (leader === undefined || !leader.alive) return false;
  if (activeCheck(state) !== null) return false;
  if (leader.groggy > 0 && (leader.groggyHitsLeft ?? 0) > 0) return false;
  return heroReady(h);
}

/** 현재 기믹 대상 행동 결정 (사용자 선택 우선, 사용 불가 시 기본 공격 -> 가용 공격 스킬 순) */
export function resolveMeleeAttackAction(state: GameState, preferred: HeroAction | null): MeleeAttackAction | null {
  if (state.cards !== undefined || !isMeleeAttackReady(state)) return null; // 카드 시험에서는 카드로만 공격
  if (preferred !== null && isMeleeAttackAction(state, preferred)) return preferred;
  const order: readonly MeleeAttackAction[] = ['basic', 'classSkill', 'weaponSkill', 'classSkill2'];
  for (const act of order) {
    if (isMeleeAttackAction(state, act)) return act;
  }
  return null;
}

/** 그리기와 입력 판정이 공유하는 근거리 공격 기믹 중심·반지름 */
export function meleeAttackGeom(w: number, h: number): MeleeAttackGeom {
  const L = combatLayout(w, h);
  const maxR = Math.min(w * 0.2, (L.lane.y - L.topBar.y - 46 * L.s) * 0.42);
  const r = Math.max(UI.touch ? 64 : 58, Math.min(108 * L.s, maxR));
  const cy = Math.max(L.topBar.y + r + 34 * L.s, Math.min(L.lane.y - r - 28 * L.s, h * 0.43));
  return { cx: L.enemyX, cy, r };
}

function makeRogueSpots(seedNum: number): { nx: number; ny: number; hit: boolean }[] {
  // v2.0: 원 둘레에 서로 떨어진 급소 3곳 (번호 순서대로 찌른다)
  const h1 = Math.abs((seedNum * 1103515245 + 12345) >>> 16);
  const base = ((h1 % 360) * Math.PI) / 180;
  const dir = h1 % 2 === 0 ? 1 : -1;
  return [0, 1, 2].map((i) => {
    const a = base + dir * i * ((Math.PI * 2) / 3) + ((((h1 >> (i * 3)) % 5) - 2) * Math.PI) / 30;
    return { nx: Math.cos(a) * 0.62, ny: Math.sin(a) * 0.62, hit: false };
  });
}

/** 전사 빈틈 방향 각도 (라디안, 화면 좌표: 0=오른쪽, π/2=아래) */
function warriorDirAngle(idx: number): number {
  return (idx * Math.PI) / 4;
}

export function syncMeleeAttackState(
  prev: MeleeAttackState | null,
  state: GameState,
  action: MeleeAttackAction,
  now: number,
): MeleeAttackState {
  const cls = state.hero.classId as 'warrior' | 'barbarian' | 'rogue';
  const enc = state.encounter;
  const leaderId = enc?.leaderId ?? 0;
  const seedKey = `${cls}:${action}:${leaderId}:${state.hero.hp}:${state.monsters[leaderId]?.hp ?? 0}`;
  if (prev !== null && prev.classId === cls && prev.action === action && (cls !== 'rogue' || prev.seedKey === seedKey)) {
    return prev;
  }
  const seedNum = leaderId * 97 + state.tick * 13 + (state.monsters[leaderId]?.hp ?? 0) * 7 + action.length * 31;
  return {
    dirIdx: Math.abs((seedNum * 2654435761) >>> 7) % 8,
    swipeX0: 0,
    swipeY0: 0,
    swipeX: 0,
    swipeY: 0,
    classId: cls,
    action,
    startedAt: now,
    chargePointerId: null,
    chargeStartAt: 0,
    spots: cls === 'rogue' ? makeRogueSpots(seedNum) : [],
    firstTapAt: 0,
    seedKey,
  };
}

function barbarianChargeProgress(st: MeleeAttackState, now: number): number {
  if (st.chargePointerId === null) return 0;
  const elapsed = Math.max(0, now - st.chargeStartAt);
  return Math.min(1, elapsed / BARBARIAN_CHARGE_MS);
}

/** 도끼: 가득 찬 뒤 너무 오래 쥐었는지 */
function barbarianOverheld(st: MeleeAttackState, now: number): boolean {
  return st.chargePointerId !== null && now - st.chargeStartAt > BARBARIAN_CHARGE_MS + BARBARIAN_OVERHOLD_MS;
}

function rogueScreenSpots(g: MeleeAttackGeom, st: MeleeAttackState): RogueSpot[] {
  const sr = Math.max(UI.touch ? 28 : 24, g.r * 0.3);
  return st.spots.map((sp) => ({
    x: g.cx + sp.nx * g.r * 0.82,
    y: g.cy + sp.ny * g.r * 0.78,
    r: sr,
    hit: sp.hit,
  }));
}

export function meleeAttackDown(
  st: MeleeAttackState,
  w: number,
  h: number,
  x: number,
  y: number,
  pointerId: number,
  now: number,
): MeleeAttackResult {
  const g = meleeAttackGeom(w, h);
  if (st.classId === 'warrior') {
    // v2.0: 빈틈 방향으로 긋기 (누른 곳에서 시작해 손을 뗄 때 판정)
    if (Math.hypot(x - g.cx, y - g.cy) > g.r * 1.6) return { handled: false };
    st.chargePointerId = pointerId;
    st.chargeStartAt = now;
    st.swipeX0 = x;
    st.swipeY0 = y;
    st.swipeX = x;
    st.swipeY = y;
    return { handled: true, completed: false, haptic: 'tap' };
  }
  if (st.classId === 'barbarian') {
    if (Math.hypot(x - g.cx, y - g.cy) > g.r * 1.45) return { handled: false };
    st.chargePointerId = pointerId;
    st.chargeStartAt = now;
    return { handled: true, completed: false, haptic: 'tap' };
  }
  // 도적: 급소 3곳을 번호 순서대로 빠르게
  const spots = rogueScreenSpots(g, st);
  const nextIdx = st.spots.findIndex((sp) => !sp.hit);
  for (let i = 0; i < spots.length; i++) {
    const sp = spots[i];
    if (sp.hit || i !== nextIdx) continue;
    if (Math.hypot(x - sp.x, y - sp.y) <= sp.r * 1.45) {
      st.spots[i].hit = true;
      const doneCount = st.spots.filter((item) => item.hit).length;
      if (doneCount === 1) st.firstTapAt = now;
      if (doneCount < st.spots.length) return { handled: true, completed: false, haptic: 'tap' };
      if (doneCount >= st.spots.length) {
        const dt = st.firstTapAt > 0 ? now - st.firstTapAt : 0;
        const score = dt <= ROGUE_FAST_MS ? 100 : 68;
        return { handled: true, completed: true, action: st.action, score, haptic: score >= 80 ? 'ok' : 'tap' };
      }
    }
  }
  return { handled: false };
}

/** 전사 긋기 중 손가락 위치 (그리기용) */
export function meleeAttackMove(st: MeleeAttackState, pointerId: number, x: number, y: number): void {
  if (st.classId === 'warrior' && st.chargePointerId === pointerId) {
    st.swipeX = x;
    st.swipeY = y;
  }
}

export function meleeAttackUp(
  st: MeleeAttackState,
  pointerId: number,
  now: number,
  w = 0,
  h = 0,
  x = 0,
  y = 0,
): MeleeAttackResult {
  if (st.chargePointerId !== pointerId) return { handled: false };
  if (st.classId === 'warrior') {
    st.chargePointerId = null;
    const g = meleeAttackGeom(w, h);
    const dx = x - st.swipeX0;
    const dy = y - st.swipeY0;
    const len = Math.hypot(dx, dy);
    // 너무 짧으면 그냥 휘두른 것
    if (len < g.r * 0.4) return { handled: true, completed: true, action: st.action, score: 50, haptic: 'tap' };
    const want = warriorDirAngle(st.dirIdx);
    let diff = Math.abs(Math.atan2(dy, dx) - want) % (Math.PI * 2);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    const deg = (diff * 180) / Math.PI;
    const score = deg <= 28 ? 100 : deg <= 55 ? 70 : 50;
    return { handled: true, completed: true, action: st.action, score, haptic: score >= 80 ? 'ok' : 'tap' };
  }
  if (st.classId !== 'barbarian') return { handled: false };
  const over = barbarianOverheld(st, now);
  const p = barbarianChargeProgress(st, now);
  st.chargePointerId = null;
  const inSweet = !over && p >= BARBARIAN_SWEET_LO && p <= BARBARIAN_SWEET_HI;
  // 헛스윙(너무 오래 쥠) 20 · 황금 구간 100 · 그 밖 58
  const score = over ? 20 : inSweet ? 100 : 58;
  return { handled: true, completed: true, action: st.action, score, haptic: inSweet ? 'ok' : 'tap' };
}

function actionDisplayName(state: GameState, action: MeleeAttackAction): string {
  const enc = state.encounter;
  if (enc === null) return '공격';
  return heroActionInfo(state, enc)[action].label;
}

/** 전투 화면 몬스터 위 황금/공격 톤 기믹 오버레이 */
export function drawMeleeAttackOverlay(
  ctx: CanvasRenderingContext2D,
  L: CombatLayout,
  w: number,
  h: number,
  state: GameState,
  st: MeleeAttackState | null,
  now: number,
): void {
  if (st === null || !isMeleeAttackReady(state)) return;
  const g = meleeAttackGeom(w, h);
  const s = L.s;
  const actName = actionDisplayName(state, st.action);

  ctx.save();
  if (st.classId === 'warrior') {
    // v2.0: 빈틈 방향 화살표대로 긋기
    const ang = warriorDirAngle(st.dirIdx);
    const pulse = 0.6 + 0.4 * Math.sin(now / 160);
    const swiping = st.chargePointerId !== null;
    ctx.beginPath();
    ctx.arc(g.cx, g.cy, g.r * 0.95, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(12,8,6,0.32)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,96,0.45)';
    ctx.lineWidth = Math.max(1.5, 2 * s);
    ctx.stroke();
    // 화살표: 원을 가로지르는 굵은 금빛 화살
    const ux = Math.cos(ang);
    const uy = Math.sin(ang);
    const L0 = g.r * 0.78;
    const x0 = g.cx - ux * L0;
    const y0 = g.cy - uy * L0;
    const x1 = g.cx + ux * L0;
    const y1 = g.cy + uy * L0;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(8,5,4,0.85)';
    ctx.lineWidth = Math.max(10, 13 * s);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,${200 + Math.round(40 * pulse)},${90 + Math.round(60 * pulse)},0.95)`;
    ctx.lineWidth = Math.max(5, 6.5 * s);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    const hl = g.r * 0.3;
    ctx.fillStyle = '#fff1b0';
    ctx.beginPath();
    ctx.moveTo(x1 + ux * hl * 0.35, y1 + uy * hl * 0.35);
    ctx.lineTo(x1 - ux * hl + -uy * hl * 0.6, y1 - uy * hl + ux * hl * 0.6);
    ctx.lineTo(x1 - ux * hl - -uy * hl * 0.6, y1 - uy * hl - ux * hl * 0.6);
    ctx.closePath();
    ctx.fill();
    // 긋는 중인 선
    if (swiping) {
      ctx.strokeStyle = 'rgba(220,240,255,0.95)';
      ctx.lineWidth = Math.max(3, 4 * s);
      ctx.beginPath();
      ctx.moveTo(st.swipeX0, st.swipeY0);
      ctx.lineTo(st.swipeX, st.swipeY);
      ctx.stroke();
    }
    drawAttackBadge(ctx, g.cx, g.cy - g.r - 16 * s, s, `${actName} · 빈틈 방향으로 긋기`, swiping ? '화살표 방향으로 끝까지 긋고 떼기' : '화살표 방향으로 그으면 125% + 무력화', swiping);
  } else if (st.classId === 'barbarian') {
    const charging = st.chargePointerId !== null;
    const p = barbarianChargeProgress(st, now);
    const over = barbarianOverheld(st, now);
    const inSweet = charging && !over && p >= BARBARIAN_SWEET_LO && p <= BARBARIAN_SWEET_HI;
    const pulse = 0.65 + 0.35 * Math.sin(now / 150);

    // 원형 차지 트랙 (암색 Halo + 스위트스팟 황금 아크)
    const ar = g.r * 0.72;
    const startA = -Math.PI * 0.5;
    ctx.beginPath();
    ctx.arc(g.cx, g.cy, ar, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(10,6,4,0.84)';
    ctx.lineWidth = Math.max(12, 14 * s);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(g.cx, g.cy, ar, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(180,96,42,0.34)';
    ctx.lineWidth = Math.max(7, 8.5 * s);
    ctx.stroke();

    // 황금 스위트스팟 아크 (0.66 ~ 0.88)
    ctx.beginPath();
    ctx.arc(g.cx, g.cy, ar, startA + BARBARIAN_SWEET_LO * Math.PI * 2, startA + BARBARIAN_SWEET_HI * Math.PI * 2);
    ctx.strokeStyle = inSweet ? '#fff5b8' : 'rgba(255,212,72,0.88)';
    ctx.lineWidth = Math.max(8, 10 * s);
    ctx.stroke();

    // 현재 차지 진행 아크
    if (charging && p > 0.01) {
      ctx.beginPath();
      ctx.arc(g.cx, g.cy, ar, startA, startA + p * Math.PI * 2);
      ctx.strokeStyle = inSweet ? '#fff9d8' : '#ff9436';
      ctx.lineWidth = Math.max(4.5, 5.5 * s);
      ctx.stroke();
    }

    // 중앙 홀드 원
    const coreR = g.r * (charging ? 0.34 + p * 0.1 : 0.34 + pulse * 0.04);
    ctx.beginPath();
    ctx.arc(g.cx, g.cy, coreR, 0, Math.PI * 2);
    ctx.fillStyle = inSweet ? 'rgba(255,222,96,0.38)' : charging ? 'rgba(255,146,52,0.28)' : 'rgba(22,14,10,0.72)';
    ctx.fill();
    ctx.strokeStyle = inSweet ? '#fff7c4' : '#ffb84a';
    ctx.lineWidth = Math.max(2, 2.5 * s);
    ctx.stroke();

    ctx.font = `bold ${fontPx(12 * s, 16)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = inSweet ? '#fff8d4' : '#ffe4a8';
    ctx.fillStyle = over ? '#ff7a6a' : inSweet ? '#fff8d4' : '#ffe4a8';
    ctx.fillText(over ? '헛스윙!' : inSweet ? '떼기!' : charging ? `${Math.round(p * 100)}%` : 'HOLD', g.cx, g.cy + 1);

    // 하단 가로 게이지 바 (직관적 스위트스팟 확인)
    const bw = g.r * 1.75;
    const bh = Math.max(10, 12 * s);
    const bx = g.cx - bw / 2;
    const by = g.cy + g.r * 0.88;
    ctx.fillStyle = 'rgba(10,6,4,0.88)';
    roundRect(ctx, bx - 2, by - 2, bw + 4, bh + 4, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,212,72,0.42)';
    ctx.fillRect(bx + bw * BARBARIAN_SWEET_LO, by, bw * (BARBARIAN_SWEET_HI - BARBARIAN_SWEET_LO), bh);
    if (charging) {
      ctx.fillStyle = inSweet ? '#fff6be' : '#ff9a3c';
      ctx.fillRect(bx, by, bw * Math.min(1, p), bh);
    }
    ctx.strokeStyle = inSweet ? '#fff4b8' : 'rgba(240,188,82,0.85)';
    ctx.lineWidth = 1.4;
    roundRect(ctx, bx, by, bw, bh, 4);
    ctx.stroke();

    drawAttackBadge(
      ctx,
      g.cx,
      g.cy - g.r - 16 * s,
      s,
      `${actName} · 차지 스위트스팟`,
      over ? '너무 오래 쥐었다 · 헛스윙 (65%)' : inSweet ? '지금 손을 떼세요! (140% + 분노)' : charging ? '황금 구간에서 떼기 (너무 오래 쥐면 헛스윙)' : '눌러서 힘을 모았다가 황금 구간에서 떼기',
      inSweet,
    );
  } else {
    // 도적: 급소 마크 2곳 빠른 탭
    const spots = rogueScreenSpots(g, st);
    const done = spots.filter((sp) => sp.hit).length;
    const fastRemain = st.firstTapAt > 0 ? Math.max(0, 1 - (now - st.firstTapAt) / ROGUE_FAST_MS) : 1;
    const pulse = 0.65 + 0.35 * Math.sin(now / 120);

    spots.forEach((sp, idx) => {
      ctx.save();
      if (sp.hit) {
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r * 0.72, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,214,82,0.28)';
        ctx.fill();
        ctx.strokeStyle = '#ffe99a';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(sp.x - sp.r * 0.48, sp.y - sp.r * 0.48);
        ctx.lineTo(sp.x + sp.r * 0.48, sp.y + sp.r * 0.48);
        ctx.moveTo(sp.x + sp.r * 0.48, sp.y - sp.r * 0.48);
        ctx.lineTo(sp.x - sp.r * 0.48, sp.y + sp.r * 0.48);
        ctx.stroke();
      } else {
        const ringR = sp.r * (0.94 + pulse * 0.14);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, ringR, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(12,8,6,0.78)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(8,5,4,0.92)';
        ctx.lineWidth = 6;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(sp.x, sp.y, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = done > 0 && fastRemain > 0 ? '#fff2aa' : '#ffca44';
        ctx.lineWidth = 2.8;
        ctx.stroke();

        // 마름모 급소 코어
        const d = sp.r * 0.44;
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y - d);
        ctx.lineTo(sp.x + d, sp.y);
        ctx.lineTo(sp.x, sp.y + d);
        ctx.lineTo(sp.x - d, sp.y);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,210,74,0.35)';
        ctx.fill();
        ctx.strokeStyle = '#fff3c4';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // 첫 탭 후 남은 보너스 타이머 아크
        if (done > 0 && fastRemain > 0) {
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, ringR + 5, -Math.PI / 2, -Math.PI / 2 + fastRemain * Math.PI * 2);
          ctx.strokeStyle = '#fff5bd';
          ctx.lineWidth = 3;
          ctx.stroke();
        }

        ctx.font = `bold ${fontPx(11.5 * s, 15)}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fff5d0';
        ctx.fillText(`${idx + 1}`, sp.x, sp.y + 0.5);
      }
      ctx.restore();
    });

    drawAttackBadge(
      ctx,
      g.cx,
      g.cy - g.r - 16 * s,
      s,
      `${actName} · 급소 ${spots.length}곳 순서대로 (${done}/${spots.length})`,
      done === 0 ? '1 → 2 → 3 순서로 빠르게 찌르면 120% + 확정 치명' : fastRemain > 0 ? `${done + 1}번 급소를 빠르게!` : `${done + 1}번 급소를 찌르기`,
      done > 0 && fastRemain > 0,
    );
  }
  ctx.restore();
}

function drawAttackBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  title: string,
  sub: string,
  hotGlow: boolean,
): void {
  const bw = Math.max(210, Math.min(310, Math.round(256 * s)));
  const bh = Math.max(36, Math.round(40 * s));
  const x = cx - bw / 2;
  const y = Math.max(54, cy - bh / 2);
  ctx.save();
  ctx.fillStyle = 'rgba(14,10,6,0.86)';
  roundRect(ctx, x, y, bw, bh, 7);
  ctx.fill();
  ctx.strokeStyle = hotGlow ? '#fff2aa' : 'rgba(240,188,82,0.82)';
  ctx.lineWidth = hotGlow ? 2 : 1.3;
  ctx.stroke();

  const tMax = Math.max(10, Math.floor(bh * 0.34));
  const sMax = Math.max(9, Math.floor(bh * 0.27));
  ctx.font = `bold ${fontPx(11.5 * s, tMax)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = hotGlow ? '#fff7cc' : '#ffd872';
  ctx.fillText(fit(ctx, title, bw - 14, 11.5 * s, true, false, tMax), cx, y + bh * 0.34);

  ctx.font = `bold ${fontPx(9.5 * s, sMax)}px ${FONT}`;
  ctx.fillStyle = hotGlow ? '#ffeaa0' : '#dfd2b8';
  ctx.fillText(fit(ctx, sub, bw - 14, 9.5 * s, true, false, sMax), cx, y + bh * 0.72);
  ctx.restore();
}
