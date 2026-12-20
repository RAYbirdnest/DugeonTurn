// 실전 상황형 인터랙티브 튜토리얼(전투 중 해당 상황에 맞춘 스포트라이트·움직이는 예시) + 로비 훈련장(허수아비) 드로잉 및 실시간 딜 미터기 HUD.
import { activeCheck } from '../judge';
import { heroReady } from '../sim/combat';
import { CLASSES, type ClassId } from '../sim/data';
import type { GameState, HeroAction } from '../sim/types';
import { combatLayout, fontPx, inRect, UI, type Rect } from './layout';
import { isMeleePatternDefense, meleeDefenseArena, type MeleeDefenseState } from './meleeDefense';
import { isRangedDefense, rangedArenaRect, rangedSafeZone, type RangedDodgeState } from './rangedDefense';
import { isRangerPatternDefense, rangerInterceptArena, type RangerInterceptState } from './rangerDefense';
import { activeConstellation, spellCircleGeom } from './spellCircle';
import { homeGuideRects, type HomeInfo } from './lobby';
import { button, fit, panel, roundRect, T, txt, wrap } from './theme';

export type TutorialStep = 'attack' | 'skill' | 'defense' | 'groggy';

export const TUTORIAL_STEPS: readonly TutorialStep[] = ['attack', 'skill', 'defense', 'groggy'];

const STEP_SHORT: Record<TutorialStep, string> = {
  attack: '공격',
  skill: '스킬',
  defense: '방어',
  groggy: '그로기',
};

export interface ClassTutorialState {
  classId: ClassId;
  /** 0: 기본 공격 · 1: 스킬 · 2: 방어 패턴 · 3: 그로기 피니시 */
  stepIdx: number;
  /** 훈련장 상시 실습 모드 여부 */
  training: boolean;
  /** 적 패턴 첫 시연 시 일시정지 여부 (직접 조작 시작 시 즉시 해제) */
  defensePaused: boolean;
  /** 이미 시연 일시정지를 띄운 체크 id */
  shownDefenseId: number;
  startedAt: number;
}

export interface TutorialLiveCtx {
  state: GameState;
  simMs: number;
  realMs: number;
  meleeDefense: MeleeDefenseState | null;
  rangerIntercept: RangerInterceptState | null;
  rangedDodge: RangedDodgeState | null;
  spellSelectedAction: HeroAction | null;
}

export interface TutorialBarLayout {
  bar: Rect;
  next: Rect;
  skip: Rect;
  s: number;
}

/** 모바일: 방어 패턴이 떠 있으면 안내 바를 아래쪽(행동 버튼 자리)으로 내린다 (draw가 정하고 hit도 같은 자리를 쓴다) */
let barLow = false;

export function tutorialBarLayout(w: number, h: number): TutorialBarLayout {
  const L = combatLayout(w, h);
  const s = L.s;
  if (UI.compact && barLow) {
    const bw = Math.min(w - 16, 540);
    const bh = 64;
    const bx = (w - bw) / 2;
    const by = h - bh - 6;
    const btnH = 24;
    const skip: Rect = { x: bx + bw - 8 - 50, y: by + 6, w: 50, h: btnH };
    const next: Rect = { x: skip.x - 5 - 62, y: by + 6, w: 62, h: btnH };
    return { bar: { x: bx, y: by, w: bw, h: bh }, next, skip, s };
  }
  // 1행(단계 칩 + 버튼) · 2~3행(전체 폭 자동 줄바꿈 안내 문구)으로 텍스트 잘림을 완전히 방지한다
  const bw = Math.min(w - 16, UI.compact ? Math.min(540, w - 16) : 660 * s);
  const bh = UI.compact ? 72 : Math.max(74, 80 * s);
  const bx = (w - bw) / 2;
  const by = L.topBar.y + L.topBar.h + (UI.compact ? 5 : 8 * s);
  const btnH = UI.compact ? 24 : Math.max(24, 26 * s);
  const skipW = Math.max(50, 58 * s);
  const nextW = Math.max(62, 72 * s);
  const btnY = by + 6 * s;
  const skip: Rect = { x: bx + bw - 8 * s - skipW, y: btnY, w: skipW, h: btnH };
  const next: Rect = { x: skip.x - 5 * s - nextW, y: btnY, w: nextW, h: btnH };
  return { bar: { x: bx, y: by, w: bw, h: bh }, next, skip, s };
}

export type TutorialHit = 'next' | 'skip' | null;

/** 상단 튜토리얼 바의 [다음]/[종료] 버튼만 가로채고, 나머지 전투 화면 입력은 그대로 통과시킨다 */
export function hitClassTutorial(w: number, h: number, _tut: ClassTutorialState, x: number, y: number): TutorialHit {
  const B = tutorialBarLayout(w, h);
  if (inRect(B.skip, x, y)) return 'skip';
  if (inRect(B.next, x, y)) return 'next';
  return null;
}

export function tutorialPageCount(_classId: ClassId): number {
  return TUTORIAL_STEPS.length;
}

interface ClassStepText {
  ready: string;
  wait: string;
  demoLabel: string;
}

/** 스크롤북 안내 (v0.98): Q·E 길게 → 주문 휠, W로 시전 */
const UI_TOUCH_HINT = {
  mageSkill: 'Q 또는 E를 길게 눌러 스크롤북 휠에서 주문을 고르고(모바일은 스크롤북 버튼), W로 별자리를 띄워 드래그 시전!',
};

const STEP_COPY: Record<ClassId, Record<TutorialStep, ClassStepText>> = {
  warrior: {
    attack: {
      wait: '파란 행동 게이지가 100% 찰 때까지 잠시 기다리세요…',
      ready: '적 위 금빛 화살표 방향으로 그어 공격! 맞는 방향이면 125% + 「방패 각인」 (버튼만 누르면 90%)',
      demoLabel: '화살표 방향으로 긋기!',
    },
    skill: {
      wait: '다음 행동 게이지가 차면 아래 스킬 버튼을 써보세요…',
      ready: '스킬 1(W) 또는 무기 스킬(E)로 「방패 각인」을 폭발시켜 보세요!',
      demoLabel: '스킬 (W)',
    },
    defense: {
      wait: '적이 곧 공격 패턴을 시전합니다 — 예시가 뜨면 그대로 막아보세요!',
      ready: '예시처럼 중앙 방패를 황금 가드 박스로 드래그해 즉시 완벽 방어!',
      demoLabel: '방패를 박스로 드래그!',
    },
    groggy: {
      wait: '무력화를 모두 깎아 적을 그로기로 만들면 피니시 시연이 뜹니다!',
      ready: '그로기! 황금 원 안을 꾹 눌러 차징한 뒤 원 밖으로 그어 승리의 일격!',
      demoLabel: '원 안 꾹 누르기 → 원 밖으로!',
    },
  },
  barbarian: {
    attack: {
      wait: '파란 행동 게이지가 100% 찰 때까지 잠시 기다리세요…',
      ready: '적 위 원을 꾹 눌러 힘을 모았다가 황금 구간에서 떼기! 140% + 「분노」 (너무 오래 쥐면 헛스윙)',
      demoLabel: '꾹 눌렀다가 황금 구간에서 떼기!',
    },
    skill: {
      wait: '다음 행동 게이지가 차면 아래 스킬 버튼을 써보세요…',
      ready: '스킬 1(W) 또는 무기 스킬(E)로 출혈·분노 폭주 연계를 써보세요!',
      demoLabel: '스킬 (W)',
    },
    defense: {
      wait: '적이 곧 공격 패턴을 시전합니다 — 예시가 뜨면 그대로 베어 끊으세요!',
      ready: '예시처럼 붉은 공격 궤적선을 드래그로 가로질러 베어 끊으세요!',
      demoLabel: '붉은 선을 가로질러 베기!',
    },
    groggy: {
      wait: '무력화를 모두 깎아 적을 그로기로 만들면 피니시 시연이 뜹니다!',
      ready: '그로기! 적 위에서 아래(↓)로 강하게 내려 그어 두개골 분쇄!',
      demoLabel: '위 → 아래로 내려긋기!',
    },
  },
  rogue: {
    attack: {
      wait: '파란 행동 게이지가 100% 찰 때까지 잠시 기다리세요…',
      ready: '급소 3곳을 1 → 2 → 3 순서로 빠르게 찌르기! 120% + 확정 치명 + 「약점 표식」',
      demoLabel: '1 → 2 → 3 빠르게!',
    },
    skill: {
      wait: '다음 행동 게이지가 차면 아래 스킬 버튼을 써보세요…',
      ready: '스킬 1(W) 또는 무기 스킬(E)로 약점 표식·독 연계를 써보세요!',
      demoLabel: '스킬 (W)',
    },
    defense: {
      wait: '적이 곧 공격 패턴을 시전합니다 — 붉은 공격 범위 바깥 단검 잔영을 노리세요!',
      ready: '적의 붉은 공격 바깥 보라색 단검 잔영을 클릭·터치해 순간이동 회피!',
      demoLabel: '보라 단검 잔영 클릭!',
    },
    groggy: {
      wait: '무력화를 모두 깎아 적을 그로기로 만들면 피니시 시연이 뜹니다!',
      ready: '그로기! 적 몸의 보라 약점 원 정중앙을 클릭해 급소 찌르기!',
      demoLabel: '약점 원 정중앙 클릭!',
    },
  },
  ranger: {
    attack: {
      wait: '파란 행동 게이지가 100% 찰 때까지 잠시 기다리세요…',
      ready: '과녁을 누른 채 아래로 당겨 시위를 당기고, 원이 가장 작아질 때 손을 떼 사격!',
      demoLabel: '누르고 아래로 당겼다가 놓기!',
    },
    skill: {
      wait: '다음 행동 게이지가 차면 아래 스킬 버튼을 써보세요…',
      ready: '스킬 1(W) 또는 무기 스킬(E)을 눌러 원거리 스킬을 써보세요!',
      demoLabel: '스킬 (W)',
    },
    defense: {
      wait: '적이 곧 공격 패턴을 시전합니다 — 예시가 뜨면 표적을 쏴 맞히세요!',
      ready: '예시처럼 약점 표적을 클릭·터치해 시간 안에 모두 요격하세요!',
      demoLabel: '표적을 클릭해 요격!',
    },
    groggy: {
      wait: '무력화를 모두 깎아 적을 그로기로 만들면 피니시 시연이 뜹니다!',
      ready: '그로기! 수축 링이 황금 심장에 겹칠 때 클릭(Space)해 심장 관통!',
      demoLabel: '링이 겹칠 때 클릭(Space)!',
    },
  },
  mage: {
    attack: {
      wait: '파란 행동 게이지가 100% 찰 때까지 잠시 기다리세요…',
      ready: '화면 중앙 별자리 노드를 1번부터 끝까지 드래그로 이어 시전!',
      demoLabel: '1번부터 끝까지 드래그!',
    },
    skill: {
      wait: '다음 행동 게이지가 차면 아래 스킬 버튼을 써보세요…',
      ready: UI_TOUCH_HINT.mageSkill,
      demoLabel: '스크롤북 주문 (W)',
    },
    defense: {
      wait: '적이 곧 공격 패턴을 시전합니다 — 투사체 방향으로 청옥 방벽을 돌릴 준비!',
      ready: '예시처럼 날아오는 붉은 투사체 방향으로 청옥 비전 방벽(◎)을 회전시켜 막으세요!',
      demoLabel: '비전 방벽(◎) 궤도 회전!',
    },
    groggy: {
      wait: '무력화를 모두 깎아 적을 그로기로 만들면 피니시 시연이 뜹니다!',
      ready: '그로기! 오망성 별자리 1→5번을 한 붓으로 이어 비전 붕괴!',
      demoLabel: '1→5 오망성 결속!',
    },
  },
};

/** 대상 사각형 주위를 맥박치는 스포트라이트 테두리로 강조한다 */
function drawSpotlightRect(ctx: CanvasRenderingContext2D, r: Rect, color: string, now: number, label?: string): void {
  const pulse = 0.55 + 0.45 * Math.sin(now / 150);
  const pad = 4 + 3 * pulse;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.72 + 0.28 * pulse;
  roundRect(ctx, r.x - pad, r.y - pad, r.w + pad * 2, r.h + pad * 2, 8);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.45 * pulse;
  roundRect(ctx, r.x - pad - 5, r.y - pad - 5, r.w + (pad + 5) * 2, r.h + (pad + 5) * 2, 11);
  ctx.stroke();

  const bob = Math.sin(now / 140) * 6;
  const ax = r.x + r.w / 2;
  const ay = r.y - 14 - bob;
  ctx.globalAlpha = 0.96;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(ax, ay + 10);
  ctx.lineTo(ax - 9, ay - 3);
  ctx.lineTo(ax + 9, ay - 3);
  ctx.closePath();
  ctx.fill();
  if (label !== undefined) {
    txt(ctx, label, ax, ay - 10, 12, '#fff5cc', { align: 'center', bold: true, baseline: 'bottom', shadow: true, maxPx: 14 });
  }
  ctx.restore();
}

/** 움직이는 고스트 드래그 시연 화살표 (출발 → 도착 반복 슬라이드) */
function drawGhostDrag(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string, now: number, label: string): void {
  const t = (now % 1150) / 1150;
  const ease = t < 0.72 ? 1 - Math.pow(1 - t / 0.72, 2.2) : 1;
  const fade = t < 0.12 ? t / 0.12 : t > 0.82 ? Math.max(0, 1 - (t - 0.82) / 0.18) : 1;
  const px = x1 + (x2 - x1) * ease;
  const py = y1 + (y2 - y1) * ease;
  ctx.save();
  ctx.setLineDash([7, 5]);
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.75 * fade;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.globalAlpha = 0.9 * fade;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1 + (px - x1) * 0.35, y1 + (py - y1) * 0.35);
  ctx.lineTo(px, py);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(px, py, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  txt(ctx, label, (x1 + x2) / 2, Math.min(y1, y2) - 18, 12.5, '#fff5cc', { align: 'center', bold: true, baseline: 'bottom', shadow: true, maxPx: 15 });
  ctx.restore();
}

/** 움직이는 고스트 클릭·터치 시연 (동심원 파동 + 점멸) */
function drawGhostTap(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, now: number, label: string): void {
  const t = (now % 900) / 900;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = (1 - t) * 0.9;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 10 + t * 28, 0, Math.PI * 2);
  ctx.stroke();

  const press = t < 0.25 ? 0.78 : 1;
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 8 * press, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();

  txt(ctx, label, x, y - 24, 12.5, '#fff5cc', { align: 'center', bold: true, baseline: 'bottom', shadow: true, maxPx: 15 });
  ctx.restore();
}

/** 별자리 노드 1→N 순차 이동 고스트 시연 */
function drawGhostPoly(ctx: CanvasRenderingContext2D, pts: readonly { x: number; y: number }[], color: string, now: number, label: string): void {
  if (pts.length < 2) return;
  const segs = pts.length - 1;
  const cycle = segs * 420 + 380;
  const raw = (now % cycle) / 420;
  const idx = Math.min(segs - 1, Math.floor(raw));
  const local = Math.min(1, raw - idx);
  const px = pts[idx].x + (pts[idx + 1].x - pts[idx].x) * local;
  const py = pts[idx].y + (pts[idx + 1].y - pts[idx].y) * local;
  ctx.save();
  ctx.setLineDash([6, 5]);
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px, py, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();
  txt(ctx, label, pts[0].x, pts[0].y - 24, 12.5, '#fff5cc', { align: 'center', bold: true, baseline: 'bottom', shadow: true, maxPx: 15 });
  ctx.restore();
}

function enemyCenterOf(w: number, h: number, state: GameState): { cx: number; cy: number; size: number } {
  const L = combatLayout(w, h);
  const d = state.encounter?.distance ?? 1;
  const f = 1.06 - (d - 1) * 0.26;
  const size = L.enemySize * f;
  const ground = L.enemyGround - (d - 1) * h * 0.068;
  return { cx: L.enemyX, cy: ground - size * 0.48, size };
}

export function drawClassTutorial(ctx: CanvasRenderingContext2D, w: number, h: number, tut: ClassTutorialState, v: TutorialLiveCtx): void {
  const step = TUTORIAL_STEPS[Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, tut.stepIdx))];
  const { state, simMs, realMs } = v;
  const enc = state.encounter;
  if (enc === null) return;
  const cls = CLASSES[tut.classId];
  const copy = STEP_COPY[tut.classId][step];
  const L = combatLayout(w, h);
  const ready = heroReady(state.hero);
  const c = activeCheck(state);
  barLow = c !== null;
  const B = tutorialBarLayout(w, h);
  const s = B.s;
  const leader = state.monsters[enc.leaderId];
  const hasGroggy = leader !== undefined && leader.alive && leader.groggy > 0 && (leader.groggyHitsLeft ?? 0) > 0;

  if (step === 'attack' && ready && c === null) {
    if (tut.classId === 'ranger') {
      const eg = enemyCenterOf(w, h, state);
      drawGhostTap(ctx, eg.cx, eg.cy, '#6fe08a', realMs, copy.demoLabel);
    } else if (tut.classId === 'mage') {
      const spec = activeConstellation(w, h, state, v.spellSelectedAction);
      if (spec !== null && spec.nodes.length >= 2) {
        drawGhostPoly(ctx, spec.nodes, '#72d8ff', realMs, copy.demoLabel);
      } else {
        const g = spellCircleGeom(w, h);
        drawGhostDrag(ctx, g.cx - g.r * 0.6, g.cy, g.cx + g.r * 0.6, g.cy, '#72d8ff', realMs, copy.demoLabel);
      }
    } else {
      drawSpotlightRect(ctx, L.actions[0], '#ffd24a', realMs, copy.demoLabel);
    }
  } else if (step === 'skill' && ready && c === null) {
    drawSpotlightRect(ctx, L.actions[1], cls.color, realMs, copy.demoLabel);
    if (L.actions.length > 2) drawSpotlightRect(ctx, L.actions[2], '#72d8ff', realMs);
  } else if (step === 'defense' && c !== null) {
    if (isMeleePatternDefense(state) && v.meleeDefense !== null) {
      const ar = meleeDefenseArena(w, h);
      const md = v.meleeDefense;
      if (md.classId === 'warrior') {
        const tgt = md.boxes.find((b) => !b.done) ?? md.boxes[0];
        if (tgt !== undefined) {
          const cx = ar.x + ar.w * 0.5;
          const cy = ar.y + ar.h * 0.52;
          const tx = ar.x + tgt.nx * ar.w;
          const ty = ar.y + tgt.ny * ar.h;
          drawGhostDrag(ctx, cx, cy, tx, ty, '#ffd24a', realMs, copy.demoLabel);
        }
      } else if (md.classId === 'barbarian') {
        const ln = md.slashes.find((sl) => !sl.cut) ?? md.slashes[0];
        if (ln !== undefined) {
          const mx = ar.x + ((ln.x1 + ln.x2) * 0.5) * ar.w;
          const my = ar.y + ((ln.y1 + ln.y2) * 0.5) * ar.h;
          const dx = (ln.x2 - ln.x1) * ar.w;
          const dy = (ln.y2 - ln.y1) * ar.h;
          const len = Math.max(1, Math.hypot(dx, dy));
          const nx = (-dy / len) * 52;
          const ny = (dx / len) * 52;
          drawGhostDrag(ctx, mx - nx, my - ny, mx + nx, my + ny, '#ff6a4a', realMs, copy.demoLabel);
        }
      } else {
        const pad = md.pads.find((p) => !p.stepped) ?? md.pads[0];
        if (pad !== undefined) {
          drawGhostTap(ctx, ar.x + pad.nx * ar.w, ar.y + pad.ny * ar.h, '#c084ff', realMs, copy.demoLabel);
        }
      }
    } else if (isRangerPatternDefense(state) && v.rangerIntercept !== null) {
      const ar = rangerInterceptArena(w, h);
      const tgt = v.rangerIntercept.targets.find((t) => !t.hit) ?? v.rangerIntercept.targets[0];
      if (tgt !== undefined) {
        drawGhostTap(ctx, ar.x + 10 + tgt.nx * (ar.w - 20), ar.y + 34 + tgt.ny * (ar.h - 46), '#6fe08a', realMs, copy.demoLabel);
      }
    } else if (isRangedDefense(state)) {
      const ar = rangedArenaRect(w, h);
      const spec = rangedSafeZone(ar, state, c, v.rangedDodge?.stepIdx ?? 0, simMs);
      drawGhostDrag(ctx, spec.cx, spec.cy, spec.sx, spec.sy, '#68e2ff', realMs, copy.demoLabel);
    }
  } else if (step === 'groggy' && hasGroggy) {
    const eg = enemyCenterOf(w, h, state);
    if (tut.classId === 'rogue') {
      drawGhostTap(ctx, eg.cx, eg.cy, '#d8a6ff', realMs, copy.demoLabel);
    } else if (tut.classId === 'warrior') {
      drawGhostDrag(ctx, eg.cx, eg.cy, eg.cx + Math.max(76, eg.size * 0.42), eg.cy, '#ffd24a', realMs, copy.demoLabel);
    } else if (tut.classId === 'barbarian') {
      drawGhostDrag(ctx, eg.cx, eg.cy - eg.size * 0.34, eg.cx, eg.cy + eg.size * 0.34, '#ff6a4a', realMs, copy.demoLabel);
    } else if (tut.classId === 'ranger') {
      drawGhostTap(ctx, eg.cx, eg.cy, '#6fe08a', realMs, copy.demoLabel);
    } else {
      const spec = activeConstellation(w, h, state, null);
      if (spec !== null && spec.nodes.length >= 2) {
        drawGhostPoly(ctx, spec.nodes, '#72d8ff', realMs, copy.demoLabel);
      }
    }
  }

  // 상단 상황 안내 바 (1행: 단계 칩 + 버튼 · 2~3행: 전체 폭 자동 줄바꿈 안내 문구)
  const barCol = tut.defensePaused ? '#ffd24a' : cls.color;
  panel(ctx, B.bar, { tone: 'raised', accent: barCol, glow: tut.defensePaused, s });
  const padX = 10 * s;
  const chipAreaW = Math.max(120, B.next.x - B.bar.x - padX - 8 * s);
  const fullTextW = Math.max(140, B.bar.w - padX * 2);

  let px = B.bar.x + padX;
  const py = B.bar.y + 7 * s;
  const chipH = Math.min(22 * s, B.next.h - 2);
  const chipMax = Math.max(9.5, Math.floor(11.5 * s));
  TUTORIAL_STEPS.forEach((st, idx) => {
    const done = idx < tut.stepIdx;
    const cur = idx === tut.stepIdx;
    const label = `${done ? '●' : idx + 1}.${STEP_SHORT[st]}`;
    const cw = Math.min(72 * s, (chipAreaW - 14 * s) / 4);
    ctx.save();
    ctx.fillStyle = cur ? `${cls.color}38` : done ? 'rgba(95,209,106,0.2)' : 'rgba(255,255,255,0.06)';
    roundRect(ctx, px, py, cw, chipH, 4);
    ctx.fill();
    if (cur) {
      ctx.strokeStyle = cls.color;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    txt(ctx, fit(ctx, label, cw - 4, 10.5 * s, true, false, chipMax), px + cw / 2, py + chipH / 2 + 0.5, 10.5 * s, cur ? '#fff5cc' : done ? '#8fe08a' : T.textDim, { align: 'center', bold: true, baseline: 'middle', maxPx: chipMax });
    ctx.restore();
    px += cw + 4 * s;
  });

  const activeNow = (step === 'attack' && ready) || (step === 'skill' && ready) || (step === 'defense' && c !== null) || (step === 'groggy' && hasGroggy);
  const baseLine = activeNow ? copy.ready : copy.wait;
  const prompt = tut.defensePaused ? `[일시정지] ${baseLine} (조작 시 즉시 진행)` : baseLine;
  const pSize = (UI.compact ? 11 : 12) * s;
  const pMax = UI.compact ? 12.5 : 14;
  const wrapped = wrap(ctx, prompt, fullTextW, pSize, true, pMax);
  const textTop = B.next.y + B.next.h + 5 * s;
  const textAvailH = Math.max(16, B.bar.y + B.bar.h - 5 * s - textTop);
  const showLines = wrapped.slice(0, 2);
  if (wrapped.length > 2) showLines[1] = fit(ctx, `${wrapped[1]} ${wrapped.slice(2).join(' ')}`, fullTextW, pSize, true, false, pMax);
  const lh = Math.min(fontPx(pSize, pMax) + 3 * s, textAvailH / Math.max(1, showLines.length));
  const startY = textTop + (textAvailH - lh * showLines.length) / 2 + lh / 2;
  showLines.forEach((ln, idx) => {
    txt(ctx, ln, B.bar.x + padX, startY + idx * lh, pSize, tut.defensePaused ? '#ffe9a8' : '#f2e8ce', { bold: true, baseline: 'middle', maxPx: pMax });
  });

  button(ctx, B.next, tut.stepIdx + 1 >= TUTORIAL_STEPS.length ? '완료' : '다음 ▸', { s, kind: 'primary', size: 10.5 });
  button(ctx, B.skip, '종료', { s, kind: 'ghost', size: 10.5 });
}

// ---- 허수아비 전용 일러스트 (Canvas 2D) -----------------------------------------

export function drawTrainingDummy(
  ctx: CanvasRenderingContext2D,
  cx: number,
  ground: number,
  size: number,
  casting: boolean,
  flashAlpha = 0,
): void {
  const s = size / 180;
  ctx.save();
  // 바닥 그림자
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(cx, ground, size * 0.3, size * 0.055, 0, 0, Math.PI * 2);
  ctx.fill();

  if (casting) {
    ctx.fillStyle = 'rgba(255,190,74,0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, ground - size * 0.48, size * 0.34, size * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 나무 받침대 + 세로 기둥
  ctx.fillStyle = '#5a3a20';
  ctx.strokeStyle = '#24140a';
  ctx.lineWidth = Math.max(1.5, 2 * s);
  roundRect(ctx, cx - 34 * s, ground - 10 * s, 68 * s, 10 * s, 3 * s);
  ctx.fill();
  ctx.stroke();

  roundRect(ctx, cx - 7 * s, ground - 146 * s, 14 * s, 138 * s, 3 * s);
  ctx.fill();
  ctx.stroke();

  // 가로 팔 막대
  roundRect(ctx, cx - 54 * s, ground - 108 * s, 108 * s, 11 * s, 4 * s);
  ctx.fill();
  ctx.stroke();

  // 짚으로 채운 몸통 (자루 모양)
  ctx.fillStyle = '#c89e52';
  roundRect(ctx, cx - 26 * s, ground - 122 * s, 52 * s, 66 * s, 14 * s);
  ctx.fill();
  ctx.stroke();

  // 몸통 묶은 밧줄 2줄
  ctx.strokeStyle = '#6a441e';
  ctx.lineWidth = Math.max(2, 3 * s);
  ctx.beginPath();
  ctx.moveTo(cx - 25 * s, ground - 98 * s);
  ctx.lineTo(cx + 25 * s, ground - 98 * s);
  ctx.moveTo(cx - 25 * s, ground - 70 * s);
  ctx.lineTo(cx + 25 * s, ground - 70 * s);
  ctx.stroke();

  // 가슴 표적 과녁 (빨강-흰색-황금 불스아이)
  const ty = ground - 84 * s;
  const tr = 17 * s;
  ctx.fillStyle = '#f2e8d0';
  ctx.beginPath();
  ctx.arc(cx, ty, tr, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c83a32';
  ctx.lineWidth = Math.max(2, 3.6 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, ty, tr * 0.52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#e0b75a';
  ctx.beginPath();
  ctx.arc(cx, ty, tr * 0.24, 0, Math.PI * 2);
  ctx.fill();

  // 머리 (자루 머리 + X 눈 + 밀짚 삐침)
  const hy = ground - 144 * s;
  ctx.fillStyle = '#d4ad64';
  ctx.strokeStyle = '#24140a';
  ctx.lineWidth = Math.max(1.5, 2 * s);
  ctx.beginPath();
  ctx.arc(cx, hy, 18 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 뾰족 짚모자
  ctx.fillStyle = '#8a5d2a';
  ctx.beginPath();
  ctx.moveTo(cx - 26 * s, hy - 12 * s);
  ctx.lineTo(cx, hy - 34 * s);
  ctx.lineTo(cx + 26 * s, hy - 12 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 단추/꿰맨 눈
  ctx.strokeStyle = '#2a1a0e';
  ctx.lineWidth = Math.max(1.4, 2 * s);
  for (const dx of [-6 * s, 6 * s]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx - 3 * s, hy - 4 * s);
    ctx.lineTo(cx + dx + 3 * s, hy + 2 * s);
    ctx.moveTo(cx + dx + 3 * s, hy - 4 * s);
    ctx.lineTo(cx + dx - 3 * s, hy + 2 * s);
    ctx.stroke();
  }

  // 피격 직후 흰 번쩍임
  if (flashAlpha > 0.01) {
    ctx.globalAlpha = Math.min(0.65, flashAlpha * 0.7);
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, cx - 28 * s, ground - 166 * s, 56 * s, 118 * s, 16 * s);
    ctx.fill();
  }
  ctx.restore();
}

// ---- 로비 훈련장 HUD (실시간 DPS · 누적 피해 · 방어 숙련 · 연습 버튼 4개) ------

export interface TrainingStats {
  startedAt: number;
  firstHitAt: number;
  lastHitAt: number;
  totalDmg: number;
  hits: number;
  crits: number;
  maxHit: number;
  defTotal: number;
  defPerfect: number;
  passive: boolean;
  /** 하이롤러(나이트메어) 패턴 연습 중 */
  nightmare?: boolean;
}

export function createTrainingStats(now: number): TrainingStats {
  return { startedAt: now, firstHitAt: 0, lastHitAt: 0, totalDmg: 0, hits: 0, crits: 0, maxHit: 0, defTotal: 0, defPerfect: 0, passive: false };
}

export interface TrainingHudLayout {
  badge: Rect;
  panel: Rect;
  togglePassive: Rect;
  groggy: Rect;
  reset: Rect;
  guide: Rect;
  s: number;
}

export function trainingHudLayout(w: number, h: number): TrainingHudLayout {
  const L = combatLayout(w, h);
  const s = L.s;
  const badge = { x: 12 * s, y: L.topBar.y, w: Math.max(130, L.topBar.x - 24 * s), h: 30 * s };
  const px = L.info.x;
  const py = L.info.y;
  const pw = L.info.w;
  const maxBot = (UI.compact ? L.potion.y : L.retreat.y) - 8 * s;
  const ph = Math.max(132 * s, Math.min(204 * s, maxBot - py));
  const box = { x: px, y: py, w: pw, h: ph };
  const pad = 6 * s;
  const gap = 5 * s;
  const bh = Math.max(UI.compact ? 28 : 26 * s, Math.min(34 * s, (ph - 84 * s) / 2));
  const bw = (pw - pad * 2 - gap) / 2;
  const row2Y = box.y + box.h - pad - bh;
  const row1Y = row2Y - gap - bh;
  return {
    badge,
    panel: box,
    togglePassive: { x: box.x + pad, y: row1Y, w: bw, h: bh },
    groggy: { x: box.x + pad + bw + gap, y: row1Y, w: bw, h: bh },
    reset: { x: box.x + pad, y: row2Y, w: bw, h: bh },
    guide: { x: box.x + pad + bw + gap, y: row2Y, w: bw, h: bh },
    s,
  };
}

export type TrainingHudHit = 'togglePassive' | 'groggy' | 'reset' | 'guide' | 'difficulty' | null;

export function hitTrainingHud(w: number, h: number, x: number, y: number): TrainingHudHit {
  const H = trainingHudLayout(w, h);
  if (inRect(H.togglePassive, x, y)) return 'togglePassive';
  if (inRect(H.groggy, x, y)) return 'groggy';
  if (inRect(H.reset, x, y)) return 'reset';
  if (inRect(H.guide, x, y)) return 'guide';
  if (inRect(H.badge, x, y)) return 'difficulty';
  return null;
}

export function drawTrainingHud(ctx: CanvasRenderingContext2D, w: number, h: number, st: TrainingStats, now: number, tutorialActive = false): void {
  const H = trainingHudLayout(w, h);
  const s = H.s;

  // 왼쪽 상단 훈련장 배지
  // 누르면 일반 ⇄ 하이롤러(나이트메어) 패턴 난이도가 바뀐다
  const nm = st.nightmare === true;
  panel(ctx, H.badge, { corners: false, accent: nm ? '#ff6a7a' : '#6fe08a', glow: nm });
  const bMax = Math.max(10, Math.floor(H.badge.h * 0.45));
  txt(ctx, fit(ctx, nm ? '난이도: 하이롤러 패턴 ⇄' : '난이도: 일반 패턴 ⇄', H.badge.w - 10, 11.5 * s, true, false, bMax), H.badge.x + H.badge.w / 2, H.badge.y + H.badge.h / 2 + 0.5, 11.5 * s, nm ? '#ffb0b8' : '#b8ffd0', { align: 'center', bold: true, baseline: 'middle', maxPx: bMax });

  // 오른쪽 상단 실시간 딜 미터기 + 연습 컨트롤
  panel(ctx, H.panel, { tone: 'raised', accent: 'rgba(111,224,138,0.68)', s });
  const pad = 8 * s;
  const ix = H.panel.x + pad;
  const iw = H.panel.w - pad * 2;
  const elapsedSec = st.firstHitAt > 0 ? Math.max(1, (now - st.firstHitAt) / 1000) : 0;
  const dps = elapsedSec > 0 ? st.totalDmg / elapsedSec : 0;

  let y = H.panel.y + 6 * s;
  const dpsMax = Math.max(13, Math.floor(18 * s));
  txt(ctx, 'DPS', ix, y + 3 * s, 10.5 * s, T.textDim, { bold: true, maxPx: 12 });
  txt(ctx, dps > 0 ? `${dps.toFixed(1)}` : '0.0', ix + iw, y, 16 * s, T.goldHi, { align: 'right', bold: true, shadow: true, maxPx: dpsMax });
  y += fontPx(16 * s, dpsMax) + 4 * s;

  const subMax = Math.max(9, Math.floor(11.5 * s));
  const rowH = fontPx(10.5 * s, subMax) + 4 * s;
  if (y + rowH <= H.togglePassive.y - 3 * s) {
    txt(ctx, fit(ctx, `누적 ${st.totalDmg.toLocaleString('ko-KR')} · ${st.hits}타 (치명 ${st.crits})`, iw, 10.5 * s, true, false, subMax), ix, y, 10.5 * s, T.text, { bold: true, maxPx: subMax });
    y += rowH;
  }
  if (y + rowH <= H.togglePassive.y - 3 * s) {
    txt(ctx, fit(ctx, `최고 1타 ${st.maxHit} · 방어 ${st.defPerfect}/${st.defTotal}`, iw, 10.5 * s, true, false, subMax), ix, y, 10.5 * s, '#c8e4ff', { bold: true, maxPx: subMax });
  }

  button(ctx, H.togglePassive, st.passive ? '딜체크 중' : '패턴 ON', { s, kind: st.passive ? 'normal' : 'ok', size: 10.5, active: !st.passive });
  button(ctx, H.groggy, '즉시 그로기', { s, kind: 'primary', size: 10.5 });
  button(ctx, H.reset, '딜 초기화', { s, kind: 'ghost', size: 10.5 });
  button(ctx, H.guide, tutorialActive ? '실습 중' : '튜토리얼', { s, kind: tutorialActive ? 'ok' : 'primary', size: 10.5, active: tutorialActive });
}


// ---- 로비 상세 고스트 튜토리얼 (훈련장 온보딩 완료 직후 로비 흐름 안내) ---------------

export type LobbyTutorialStep = 'supply' | 'gear' | 'class' | 'merchant' | 'difficulty' | 'enter';

export const LOBBY_TUTORIAL_STEPS: readonly LobbyTutorialStep[] = ['supply', 'gear', 'class', 'merchant', 'difficulty', 'enter'];

export interface LobbyTutorialState {
  stepIdx: number;
  startedAt: number;
}

interface LobbyStepCopy {
  short: string;
  title: string;
  body: string;
  demoLabel: string;
}

const LOBBY_STEP_COPY: Record<LobbyTutorialStep, LobbyStepCopy> = {
  supply: {
    short: '보급',
    title: '1/6 · 모험가 만들기 · 무료 기본 보급품',
    body: '먼저 모험가를 만드세요 (이름과 처음 무기). 첫 출정이나 던전 사망 직후에는 여기서 무료 기본 장비·물약을 받을 수 있습니다!',
    demoLabel: '무료 보급품 수령!',
  },
  gear: {
    short: '장비',
    title: '2/6 · 창고 · 장비 · 공허 주머니',
    body: '장비 착용·가방 정리는 [창고·장비]에서 합니다. 은신처 연금술 작업대에서 만든 공허 주머니에 아이템을 봉인하면 던전에서 사망해도 잃지 않습니다!',
    demoLabel: '장비·가방 정비',
  },
  class: {
    short: '캐릭터',
    title: '3/6 · 모험가 · 스탯 분배 · 퍽 · 스킬',
    body: '모험가는 들고 있는 무기 계열(검·도끼·단검·활·마법 무기)로 싸웁니다. 레벨업 포인트는 [스탯 분배]에서 직접 나누고, 퍽·스킬은 던전에서 얻은 서적을 읽어 엽니다.',
    demoLabel: '스탯 분배·퍽·스킬',
  },
  merchant: {
    short: '상인',
    title: '4/6 · 상인 거래·의뢰 · 은신처 시설',
    body: '[상인]에서 물약 구매·전리품 판매·의뢰를 진행하고, 던전에서 얻은 재료로 [은신처] 시설을 올려 영구 버프를 확보하세요.',
    demoLabel: '상인·은신처 활용',
  },
  difficulty: {
    short: '출정',
    title: '5/6 · 출정 선택 (테마 & 난이도)',
    body: '던전 입장을 누르면 출정 창에서 테마(지하미궁·저주받은 성·불타는 심연)와 난이도를 고를 수 있습니다. Google 로그인 시 모든 테마와 나이트메어·창고 100칸이 해금됩니다!',
    demoLabel: '출정 창 열기',
  },
  enter: {
    short: '입장',
    title: '6/6 · 준비 완료 — 던전 입장!',
    body: '던전에 들어가 전리품을 모으고, 2페이즈에 열리는 탈출구에서 10초 버텨 살아 돌아오세요! 연습이 필요하면 옆 [훈련장]을 이용하세요.',
    demoLabel: '던전으로 출발!',
  },
};

interface LobbyTutBarLayout {
  bar: Rect;
  prev: Rect;
  next: Rect;
  skip: Rect;
  s: number;
}

function lobbyTutorialBarLayout(w: number, h: number, topY: number): LobbyTutBarLayout {
  const s = UI.compact ? 1 : Math.max(0.75, Math.min(1.12, Math.min(w / 1180, h / 700)));
  const bw = Math.min(w - 16, UI.compact ? Math.min(540, w - 16) : 640 * s);
  const bh = UI.compact ? 92 : Math.max(94, 102 * s);
  const bx = (w - bw) / 2;
  const by = topY + (UI.compact ? 6 : 10 * s);
  const btnH = UI.compact ? 26 : Math.max(26, 28 * s);
  const skipW = Math.max(58, 66 * s);
  const nextW = Math.max(66, 74 * s);
  const prevW = Math.max(54, 62 * s);
  const btnY = by + 7 * s;
  const skip: Rect = { x: bx + bw - 8 * s - skipW, y: btnY, w: skipW, h: btnH };
  const next: Rect = { x: skip.x - 5 * s - nextW, y: btnY, w: nextW, h: btnH };
  const prev: Rect = { x: next.x - 5 * s - prevW, y: btnY, w: prevW, h: btnH };
  return { bar: { x: bx, y: by, w: bw, h: bh }, prev, next, skip, s };
}

export type LobbyTutorialHit = 'prev' | 'next' | 'skip' | 'bar' | null;

export function hitLobbyTutorial(
  w: number,
  h: number,
  party: HomeInfo['party'],
  canClaimSupply: boolean,
  signedIn: boolean,
  x: number,
  y: number,
): LobbyTutorialHit {
  const G = homeGuideRects(w, h, party, canClaimSupply, signedIn);
  const B = lobbyTutorialBarLayout(w, h, G.top);
  if (inRect(B.skip, x, y)) return 'skip';
  if (inRect(B.next, x, y)) return 'next';
  if (inRect(B.prev, x, y)) return 'prev';
  if (inRect(B.bar, x, y)) return 'bar';
  return null;
}

export function drawLobbyTutorial(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tut: LobbyTutorialState,
  info: Pick<HomeInfo, 'party' | 'canClaimSupply' | 'signedIn'>,
  now: number,
): void {
  const idx = Math.max(0, Math.min(LOBBY_TUTORIAL_STEPS.length - 1, tut.stepIdx));
  const step = LOBBY_TUTORIAL_STEPS[idx];
  const copy = LOBBY_STEP_COPY[step];
  const G = homeGuideRects(w, h, info.party, info.canClaimSupply === true, info.signedIn);
  const B = lobbyTutorialBarLayout(w, h, G.top);
  const s = B.s;

  const targets: Rect[] = [];
  if (step === 'supply') {
    targets.push(G.supply ?? G.gearCard);
  } else if (step === 'gear') {
    targets.push(G.gearCard);
  } else if (step === 'class') {
    targets.push(G.classCard);
  } else if (step === 'merchant') {
    targets.push(G.merchantCard, G.hideoutCard);
  } else if (step === 'difficulty') {
    if (G.themeGroup !== null) targets.push(G.themeGroup);
    if (G.diffGroup !== null) targets.push(G.diffGroup);
    if (targets.length === 0) targets.push(G.enter);
  } else {
    targets.push(G.enter);
  }

  targets.forEach((tr, ti) => {
    drawSpotlightRect(ctx, tr, ti === 0 ? '#ffd24a' : '#72d8ff', now, ti === 0 ? copy.demoLabel : undefined);
  });
  const primary = targets[0];
  if (primary !== undefined) {
    drawGhostTap(ctx, primary.x + primary.w / 2, primary.y + primary.h / 2, '#ffd24a', now, '');
  }

  panel(ctx, B.bar, { tone: 'raised', accent: '#ffd24a', glow: true, s });
  const padX = 10 * s;
  const titleW = Math.max(80, B.prev.x - B.bar.x - padX - 8 * s);
  const titleMax = UI.compact ? 14 : 16;
  txt(ctx, fit(ctx, copy.title, titleW, (UI.compact ? 12.5 : 13.5) * s, true, true, titleMax), B.bar.x + padX, B.prev.y + B.prev.h / 2, (UI.compact ? 12.5 : 13.5) * s, '#ffe48a', { bold: true, title: true, baseline: 'middle', maxPx: titleMax });

  button(ctx, B.prev, '◀ 이전', { s, kind: 'ghost', size: 10, disabled: idx <= 0 });
  button(ctx, B.next, idx + 1 >= LOBBY_TUTORIAL_STEPS.length ? '완료' : '다음 ▸', { s, kind: 'primary', size: 10.5 });
  button(ctx, B.skip, '건너뛰기', { s, kind: 'ghost', size: 10 });

  const chipY = B.prev.y + B.prev.h + 4 * s;
  const chipH = 14 * s;
  const fullW = B.bar.w - padX * 2;
  const cw = (fullW - 5 * 4 * s) / LOBBY_TUTORIAL_STEPS.length;
  LOBBY_TUTORIAL_STEPS.forEach((st, i) => {
    const cx = B.bar.x + padX + i * (cw + 4 * s);
    const done = i < idx;
    const cur = i === idx;
    ctx.save();
    ctx.fillStyle = cur ? 'rgba(255,210,74,0.28)' : done ? 'rgba(95,209,106,0.22)' : 'rgba(255,255,255,0.06)';
    roundRect(ctx, cx, chipY, cw, chipH, 3);
    ctx.fill();
    if (cur) {
      ctx.strokeStyle = '#ffd24a';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
    txt(ctx, `${done ? '●' : i + 1}.${LOBBY_STEP_COPY[st].short}`, cx + cw / 2, chipY + chipH / 2 + 0.5, 9 * s, cur ? '#fff4c8' : done ? '#8fe08a' : T.textDim, { align: 'center', bold: true, baseline: 'middle', maxPx: 11 });
    ctx.restore();
  });

  const bodyTop = chipY + chipH + 4 * s;
  const bodyAvailH = Math.max(24, B.bar.y + B.bar.h - 5 * s - bodyTop);
  const bSize = (UI.compact ? 10.5 : 11.5) * s;
  const bMax = UI.compact ? 12 : 13.5;
  const lines = wrap(ctx, copy.body, fullW, bSize, true, bMax).slice(0, 3);
  const lh = Math.min(fontPx(bSize, bMax) + 2.5 * s, bodyAvailH / Math.max(1, lines.length));
  const sy = bodyTop + (bodyAvailH - lh * lines.length) / 2 + lh / 2;
  lines.forEach((ln, i) => {
    txt(ctx, ln, B.bar.x + padX, sy + i * lh, bSize, '#f4ebd4', { bold: true, baseline: 'middle', maxPx: bMax });
  });
}
