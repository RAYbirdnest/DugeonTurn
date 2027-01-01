// 실전 상황형 인터랙티브 튜토리얼(전투 중 해당 상황에 맞춘 스포트라이트·움직이는 예시) + 로비 훈련장(허수아비) 드로잉 및 실시간 딜 미터기 HUD.
import { type ClassId } from '../sim/data';
import { fontPx, inRect, UI, type Rect } from './layout';
import { homeGuideRects, type HomeInfo } from './lobby';
import { button, fit, panel, roundRect, txt, wrap } from './theme';

export type TutorialStep = 'attack' | 'skill' | 'defense' | 'groggy';

export const TUTORIAL_STEPS: readonly TutorialStep[] = ['attack', 'skill', 'defense', 'groggy'];

export function tutorialPageCount(_classId: ClassId): number {
  return TUTORIAL_STEPS.length;
}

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

// ---- 로비 상세 고스트 튜토리얼 (훈련장 온보딩 완료 직후 로비 흐름 안내) ---------------

export type LobbyTutorialStep = 'make' | 'supply' | 'look' | 'enter';

/** v9.7: 글만 넘기던 여섯 쪽을, 실제로 해야 넘어가는 네 단계로 줄였다 */
export const LOBBY_TUTORIAL_STEPS: readonly LobbyTutorialStep[] = ['make', 'supply', 'look', 'enter'];

export interface LobbyTutorialState {
  stepIdx: number;
  startedAt: number;
}

interface LobbyStepCopy {
  title: string;
  body: string;
  touch?: string;
  /** 앞으로 가는 단추: 그 단계에서 할 일을 바로 한다 */
  next: string;
}

const LOBBY_STEP_COPY: Record<LobbyTutorialStep, LobbyStepCopy> = {
  make: {
    title: '모험가 만들기',
    body: '이름과 모습, 처음 들 무기를 고릅니다. 무기는 던전에서 얻은 것으로 언제든 바꿀 수 있습니다.',
    next: '모험가 만들기',
  },
  supply: {
    title: '회복 물약 받기',
    body: '첫 출정 전에, 그리고 던전에서 쓰러진 뒤에 한 번씩 무료로 받습니다. 던전에서 1번 키로 마십니다.',
    touch: '첫 출정 전에, 그리고 쓰러진 뒤에 한 번씩 무료로 받습니다. 던전에서 「물약」 단추로 마십니다.',
    next: '물약 받기',
  },
  look: {
    title: '로비 둘러보기',
    body: '왼쪽은 모험가의 능력치와 스킬, 창고와 장비, 은신처입니다. 오른쪽 위의 상인에게 전리품을 팔고 물약을 삽니다. 지금은 그냥 지나가도 됩니다.',
    next: '다음',
  },
  enter: {
    title: '첫 출정',
    body: '전리품을 모으다가 화면 위쪽의 「탈출구까지」 시간이 다 되면, 지도에 표시된 탈출구 위에서 10턴을 버티세요. 쓰러지면 들고 간 것을 잃습니다.',
    next: '던전 입장',
  },
};

/** 지금 보여 줄 단계: 이미 한 일은 건너뛴다 */
export function lobbyGuideStep(tut: LobbyTutorialState, hasAdv: boolean, canClaimSupply: boolean): number {
  if (!hasAdv) return 0;
  if (tut.stepIdx <= 1 && canClaimSupply) return 1;
  return Math.max(2, Math.min(LOBBY_TUTORIAL_STEPS.length - 1, tut.stepIdx));
}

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
  const bh = UI.compact ? 76 : Math.max(78, 86 * s);
  const bx = (w - bw) / 2;
  const by = topY + (UI.compact ? 4 : 10 * s);
  const btnH = UI.compact ? 30 : Math.max(28, 30 * s);
  const skipW = Math.max(60, 66 * s);
  const nextW = Math.max(104, 116 * s);
  const prevW = Math.max(54, 62 * s);
  const btnY = by + 7 * s;
  const skip: Rect = { x: bx + bw - 8 * s - skipW, y: btnY, w: skipW, h: btnH };
  const next: Rect = { x: skip.x - 5 * s - nextW, y: btnY, w: nextW, h: btnH };
  const prev: Rect = { x: next.x - 5 * s - prevW, y: btnY, w: prevW, h: btnH };
  return { bar: { x: bx, y: by, w: bw, h: bh }, prev, next, skip, s };
}

/** 가이드 판 아래쪽 (알림이 글을 가리지 않게 이 아래에 뜬다) */
export function lobbyGuideBottom(w: number, h: number, topY: number): number {
  const { bar } = lobbyTutorialBarLayout(w, h, topY);
  return bar.y + bar.h;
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
  idx: number,
  info: Pick<HomeInfo, 'party' | 'canClaimSupply' | 'signedIn'>,
  now: number,
): void {
  const step = LOBBY_TUTORIAL_STEPS[idx];
  const copy = LOBBY_STEP_COPY[step];
  const G = homeGuideRects(w, h, info.party, info.canClaimSupply === true, info.signedIn);
  const B = lobbyTutorialBarLayout(w, h, G.top);
  const s = B.s;

  const targets: Rect[] =
    step === 'make' ? [G.classCard] : step === 'supply' ? [G.supply ?? G.enter] : step === 'look' ? [G.classCard, G.gearCard, G.hideoutCard, G.merchantCard] : [G.enter];
  for (const tr of targets) drawSpotlightRect(ctx, tr, '#ffd24a', now);
  // 누르는 시늉은 글자를 가리지 않게 단추 오른쪽 끝에
  if (step !== 'look') {
    const tr = targets[0];
    drawGhostTap(ctx, tr.x + tr.w - Math.min(26 * s, tr.w * 0.1), tr.y + tr.h / 2, '#ffd24a', now, '');
  }

  panel(ctx, B.bar, { tone: 'raised', accent: '#ffd24a', glow: true, s });
  const padX = 12 * s;
  const back = idx === LOBBY_TUTORIAL_STEPS.length - 1;
  const titleW = Math.max(80, (back ? B.prev.x : B.next.x) - B.bar.x - padX - 8 * s);
  const titleMax = UI.compact ? 15 : 18;
  const tSize = (UI.compact ? 13.5 : 14.5) * s;
  txt(ctx, fit(ctx, `${idx + 1}/${LOBBY_TUTORIAL_STEPS.length} · ${copy.title}`, titleW, tSize, true, true, titleMax), B.bar.x + padX, B.prev.y + B.prev.h / 2, tSize, '#ffe48a', { bold: true, title: true, baseline: 'middle', maxPx: titleMax });
  if (back) button(ctx, B.prev, '이전', { s, kind: 'ghost', size: 10 });
  button(ctx, B.next, copy.next, { s, kind: 'primary', size: 11.5 });
  button(ctx, B.skip, '건너뛰기', { s, kind: 'ghost', size: 10 });

  const bodyTop = B.next.y + B.next.h + 3 * s;
  const bodyAvailH = Math.max(24, B.bar.y + B.bar.h - 5 * s - bodyTop);
  const bSize = (UI.compact ? 11 : 12) * s;
  const bMax = UI.compact ? 12.5 : 14;
  const lines = wrap(ctx, UI.touch ? (copy.touch ?? copy.body) : copy.body, B.bar.w - padX * 2, bSize, true, bMax).slice(0, 2);
  const lh = Math.min(fontPx(bSize, bMax) + 3.5 * s, bodyAvailH / Math.max(1, lines.length));
  const sy = bodyTop + (bodyAvailH - lh * lines.length) / 2 + lh / 2;
  lines.forEach((ln, i) => {
    txt(ctx, ln, B.bar.x + padX, sy + i * lh, bSize, '#f4ebd4', { bold: true, baseline: 'middle', maxPx: bMax });
  });
}
