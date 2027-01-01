// 전역 오류 보호: 한 프레임에서 오류가 나도 게임 루프가 멈추지 않게 한다.
// - 프레임 오류: 잡아서 기록하고, 화면 위쪽에 짧은 알림 띠를 그린다. 다음 프레임은 그대로 돈다.
// - 오류가 1.5초 넘게 거의 매 프레임 이어지면(스스로 못 고치는 상태): 오류 화면(새로고침 · 다시 시도 · 오류 복사)을 띄우고 게임 진행을 멈춘다.
// - 입력 처리 중 오류(window error)는 기록하고 알림 띠만 띄운다. 비동기 오류(unhandledrejection)는 네트워크 실패처럼 흔한 일이 많아 기록만 한다.
// 저장은 여기서 하지 않는다: 오류가 난 상태를 저장하면 깨진 데이터가 남을 수 있다. 로비 데이터는 평소처럼 이미 저장돼 있고,
// 혼자 하던 판이 여기서 멈추면 다시 켰을 때 들고 간 것을 돌려받고(runSave.ts의 spoilRun), 파티 판은 '중단된 판' 정산이 처리한다.
import { FONT } from './render/layout';

export interface CrashEntry {
  where: string;
  msg: string;
  /** 같은 오류가 반복된 횟수 */
  count: number;
}

const MAX_LOG = 8;
const STUCK_MS = 1500;
const STUCK_FRAMES = 30;
const BANNER_MS = 4000;

const log: CrashEntry[] = [];
let streak = 0;
let streakStart = 0;
let stuck = false;
let bannerUntil = 0;
let bannerText = '';
let copiedUntil = 0;

function describe(e: unknown): string {
  if (e instanceof Error) {
    const at = (e.stack ?? '').split('\n').find((l) => l.includes('.ts') || l.includes('.js')) ?? '';
    return `${e.name}: ${e.message}${at !== '' ? ` @ ${at.trim().slice(0, 160)}` : ''}`;
  }
  try {
    return String(e);
  } catch {
    return '알 수 없는 오류';
  }
}

/** 오류를 기록한다 (같은 오류는 횟수만 올린다) */
export function recordError(where: string, e: unknown, banner: boolean, now: number): void {
  const msg = describe(e);
  const same = log.find((x) => x.where === where && x.msg === msg);
  if (same !== undefined) same.count++;
  else {
    log.push({ where, msg, count: 1 });
    if (log.length > MAX_LOG) log.shift();
    console.error(`[오류 · ${where}]`, e);
  }
  if (banner) {
    bannerUntil = now + BANNER_MS;
    bannerText = msg.split(' @ ')[0].slice(0, 90);
  }
}

/** 프레임 하나가 오류로 끝났다 */
export function frameFailed(e: unknown, now: number): void {
  recordError('프레임', e, true, now);
  if (streak === 0) streakStart = now;
  streak++;
  if (streak >= STUCK_FRAMES && now - streakStart >= STUCK_MS) stuck = true;
}

/** 프레임 하나가 무사히 끝났다 */
export function frameOk(): void {
  streak = 0;
}

/** 오류 화면이 떠서 게임 진행을 멈춘 상태인지 */
export function isCrashStuck(): boolean {
  return stuck;
}

/** 지금까지의 오류 기록 (보고용 글) */
export function crashReport(): string {
  const lines = log.map((x) => `[${x.where}] x${x.count} ${x.msg}`);
  return [`어비스 본 오류 기록 (${new Date().toISOString()})`, navigator.userAgent, ...lines].join('\n');
}

/** 오류로 중간에 끊긴 그리기 상태를 되돌린다 (save가 쌓인 채로 남지 않게) */
export function resetContext(ctx: CanvasRenderingContext2D): void {
  const c = ctx as CanvasRenderingContext2D & { reset?: () => void };
  if (typeof c.reset === 'function') {
    c.reset();
    return;
  }
  for (let i = 0; i < 64; i++) ctx.restore();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.filter = 'none';
}

interface Btn {
  id: 'reload' | 'retry' | 'copy';
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
}

function stuckButtons(w: number, h: number): Btn[] {
  const bw = Math.min(180, (w - 80) / 3);
  const bh = 44;
  const gap = 14;
  const total = bw * 3 + gap * 2;
  const x0 = (w - total) / 2;
  const y = h / 2 + 40;
  return [
    { id: 'reload', x: x0, y, w: bw, h: bh, label: '새로고침' },
    { id: 'retry', x: x0 + bw + gap, y, w: bw, h: bh, label: '다시 시도' },
    { id: 'copy', x: x0 + (bw + gap) * 2, y, w: bw, h: bh, label: '오류 복사' },
  ];
}

/** 오류 알림 띠 또는 오류 화면. 화면 크기(css px) 기준, 캔버스 변환은 여기서 직접 맞춘다 */
export function drawCrash(ctx: CanvasRenderingContext2D, w: number, h: number, now: number): void {
  if (!stuck && now > bannerUntil) return;
  const s = ctx.canvas.width / Math.max(1, w);
  ctx.save();
  ctx.setTransform(s, 0, 0, s, 0, 0);
  ctx.globalAlpha = 1;
  ctx.textBaseline = 'middle';
  if (!stuck) {
    const bh = 30;
    ctx.fillStyle = 'rgba(70, 12, 12, 0.92)';
    ctx.fillRect(0, 0, w, bh);
    ctx.fillStyle = '#f2d6c4';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`오류가 났지만 게임은 계속됩니다 · ${bannerText}`, w / 2, bh / 2, w - 20);
    ctx.restore();
    return;
  }
  ctx.fillStyle = 'rgba(8, 6, 6, 0.94)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8c98a';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('문제가 생겨 게임을 잠시 멈췄습니다', w / 2, h / 2 - 70);
  ctx.fillStyle = '#c9bca4';
  ctx.font = `14px ${FONT}`;
  ctx.fillText('로비에서 바꾼 것은 이미 저장돼 있습니다. 혼자 하던 던전이면 새로고침 후 들고 간 물건을 돌려받습니다.', w / 2, h / 2 - 36, w - 40);
  const last = log[log.length - 1];
  if (last !== undefined) {
    ctx.fillStyle = '#9c8f78';
    ctx.font = `12px ${FONT}`;
    ctx.fillText(last.msg.slice(0, 140), w / 2, h / 2 - 8, w - 40);
  }
  for (const b of stuckButtons(w, h)) {
    ctx.fillStyle = b.id === 'reload' ? '#6b4a1e' : '#2a231c';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = '#b8924a';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
    ctx.fillStyle = '#f0e2c4';
    ctx.font = `bold 15px ${FONT}`;
    const label = b.id === 'copy' && now < copiedUntil ? '복사했습니다' : b.label;
    ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2, b.w - 10);
  }
  ctx.restore();
}

function press(id: Btn['id'], now: number): void {
  if (id === 'reload') location.reload();
  else if (id === 'retry') {
    stuck = false;
    streak = 0;
  } else {
    const text = crashReport();
    void navigator.clipboard?.writeText(text).then(
      () => {
        copiedUntil = now + 2000;
      },
      () => undefined,
    );
  }
}

/**
 * 전역 오류 처리 설치: window 오류 기록, 오류 화면일 때 입력 가로채기.
 * pos: 포인터 이벤트 → 화면(css px) 좌표, size: 지금 화면 크기(css px)
 */
export function installCrashGuard(
  pos: (e: PointerEvent) => { x: number; y: number },
  size: () => { w: number; h: number },
): void {
  window.addEventListener('error', (e) => recordError('입력·이벤트', e.error ?? e.message, true, performance.now()));
  window.addEventListener('unhandledrejection', (e) => recordError('비동기', e.reason, false, performance.now()));
  // 오류 화면일 때는 게임 쪽 입력이 아래로 내려가지 않게 캡처 단계에서 먼저 받는다
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (!stuck) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      const { x, y } = pos(e);
      const { w, h } = size();
      const b = stuckButtons(w, h).find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
      if (b !== undefined) press(b.id, performance.now());
    },
    { capture: true },
  );
  for (const type of ['pointerup', 'pointermove', 'wheel', 'keyup'] as const) {
    window.addEventListener(
      type,
      (e) => {
        if (stuck) e.stopImmediatePropagation();
      },
      { capture: true },
    );
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (!stuck) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      if (e.key === 'Enter') press('reload', performance.now());
    },
    { capture: true },
  );
}
