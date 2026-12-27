// 실전 상황형 인터랙티브 튜토리얼(전투 중 해당 상황에 맞춘 스포트라이트·움직이는 예시) + 로비 훈련장(허수아비) 드로잉 및 실시간 딜 미터기 HUD.
import { type ClassId } from '../sim/data';
import { fontPx, inRect, UI, type Rect } from './layout';
import { homeGuideRects, type HomeInfo } from './lobby';
import { button, fit, panel, roundRect, T, txt, wrap } from './theme';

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
