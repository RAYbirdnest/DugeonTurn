import { activeCheck, beatTimesMs, BEAT_EARLY_IGNORE_MS, combineBeats, EARLY_IGNORE_MS, gradeOf, windowsFor } from './judge';
import { drawCombat, GRADE_COLOR, type Popup } from './render/combat';
import { combatLayout, exploreButtons, inRect, selectLayout } from './render/layout';
import { drawBag, drawMap } from './render/overlays';
import { drawEndOverlay, drawExplore, drawSelect } from './render/render';
import { TICK_MS } from './sim/constants';
import { CLASS_IDS, type ClassId, type Grade, type ItemId } from './sim/data';
import { createGame, step } from './sim/sim';
import type { Check, Cmd, Dir, GameEvent, GameState, InputLogEntry, SwipeDir } from './sim/types';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const maybeCtx = canvas.getContext('2d');
if (maybeCtx === null) throw new Error('Canvas 2D를 사용할 수 없습니다');
const ctx: CanvasRenderingContext2D = maybeCtx;

// ?seed=123 같은 던전 · ?class=warrior|ranger 바로 시작 · ?latency=40 입력 지연 보정(ms) · ?fast=1 페이즈 시간 1/4
const params = new URLSearchParams(window.location.search);
const fixedSeed = Number(params.get('seed')) || 0;
const latencyMs = Number(params.get('latency')) || 0;
const timeScalePct = params.get('fast') === '1' ? 25 : 100;

type Mode = 'select' | 'game';
let mode: Mode = 'select';
let state: GameState | null = null;
let seed = 0;
// 서버 검증에 쓸 입력 로그 (지금은 쌓기만 한다)
let inputLog: InputLogEntry[] = [];
const pending: Exclude<Cmd, null>[] = [];
let logLines: string[] = [];
let popups: Popup[] = [];
/** 탐험 화면 알림 */
let feed: { text: string; until: number }[] = [];
let mapOpen = false;
let bagOpen = false;
/** 지금 판정 중인 대응 창 */
let judge: { id: number; beats: Grade[]; sent: boolean } | null = null;

function startGame(classId: ClassId): void {
  seed = fixedSeed || Date.now() >>> 0;
  state = createGame({ seed, classId, timeScalePct });
  mode = 'game';
  inputLog = [];
  pending.length = 0;
  logLines = [];
  popups = [];
  judge = null;
  held.length = 0;
  pointer = null;
  feed = [];
  mapOpen = false;
  bagOpen = false;
}

function backToSelect(): void {
  mode = 'select';
  state = null;
}

// ---- 시간 ------------------------------------------------------------------
let lastFrame = performance.now();
let acc = 0;

/** sim 기준 현재 시각(ms). 틱 사이도 보간한다 */
function simNowMs(): number {
  if (state === null) return 0;
  return state.tick * TICK_MS + acc + (performance.now() - lastFrame);
}

/** 판정용 입력 시각 (지연 보정 적용) */
function inputMs(): number {
  return simNowMs() - latencyMs;
}

// ---- 스킬체크 판정 -----------------------------------------------------------

function currentCheck(): Check | null {
  if (state === null || state.phase !== 'combat') return null;
  return activeCheck(state);
}

function judgeFor(c: Check): { id: number; beats: Grade[]; sent: boolean } {
  if (judge === null || judge.id !== c.id) judge = { id: c.id, beats: [], sent: false };
  return judge;
}

function sendGrade(c: Check, grade: Grade, offsetMs: number): void {
  judgeFor(c).sent = true;
  pending.unshift({ kind: 'check', id: c.id, grade, offsetMs: Math.round(offsetMs) });
}

/** 매 프레임: 연속 터치에서 놓친 박자를 Miss로 채우고, 다 모이면 결과를 보낸다 */
function syncJudge(): void {
  const c = currentCheck();
  if (c === null || c.type !== 'multi') return;
  const j = judgeFor(c);
  if (j.sent) return;
  const beats = beatTimesMs(c);
  const win = windowsFor(c);
  const now = inputMs();
  while (j.beats.length < beats.length && now > beats[j.beats.length] + win.good) j.beats.push('miss');
  if (j.beats.length >= beats.length) sendGrade(c, combineBeats(j.beats), 0);
}

function onTap(): void {
  const c = currentCheck();
  if (c === null) return;
  const j = judgeFor(c);
  if (j.sent) return;
  const now = inputMs();
  const win = windowsFor(c);
  if (c.type === 'multi') {
    const beats = beatTimesMs(c);
    const i = j.beats.length;
    if (i >= beats.length) return;
    const off = now - beats[i];
    if (off < -BEAT_EARLY_IGNORE_MS) return;
    j.beats.push(gradeOf(off, win));
    if (j.beats.length >= beats.length) sendGrade(c, combineBeats(j.beats), off);
    return;
  }
  if (c.type !== 'parry' && c.type !== 'support') return;
  const off = now - c.impactTick * TICK_MS;
  if (off < -EARLY_IGNORE_MS) return;
  sendGrade(c, gradeOf(off, win), off);
}

function onSwap(): void {
  const c = currentCheck();
  if (c !== null && c.type === 'swap') {
    const j = judgeFor(c);
    if (j.sent) return;
    const off = inputMs() - c.impactTick * TICK_MS;
    if (off < -EARLY_IGNORE_MS) return;
    sendGrade(c, gradeOf(off, windowsFor(c)), off);
    return;
  }
  pending.push({ kind: 'swap' });
}

function onSwipe(dir: SwipeDir): void {
  const c = currentCheck();
  if (c === null || c.type !== 'swipe') return;
  const j = judgeFor(c);
  if (j.sent) return;
  const off = inputMs() - c.impactTick * TICK_MS;
  if (off < -EARLY_IGNORE_MS) return;
  sendGrade(c, dir === c.dir ? gradeOf(off, windowsFor(c)) : 'miss', off);
}

function useItem(item: ItemId): void {
  pending.push({ kind: 'item', item });
}

// ---- 입력 ------------------------------------------------------------------
const KEY_DIRS: Record<string, Dir> = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
};
const held: Dir[] = [];
let pointer: { x: number; y: number } | null = null;
let swipe: { x0: number; y0: number; used: boolean } | null = null;

window.addEventListener('keydown', (e) => {
  if (mode === 'select' || state === null) {
    if (e.code === 'Digit1') startGame('warrior');
    if (e.code === 'Digit2') startGame('ranger');
    return;
  }
  if (state.phase === 'dead' || state.phase === 'escaped') {
    if (e.code === 'KeyR' || e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      backToSelect();
    }
    return;
  }
  if (state.phase === 'combat') {
    if (e.repeat) return;
    switch (e.code) {
      case 'Space':
        e.preventDefault();
        onTap();
        break;
      case 'KeyE':
        onSwap();
        break;
      case 'ArrowLeft':
      case 'KeyA':
        e.preventDefault();
        onSwipe('left');
        break;
      case 'ArrowRight':
      case 'KeyD':
        e.preventDefault();
        onSwipe('right');
        break;
      case 'Digit1':
        useItem('potion');
        break;
      case 'Digit2':
        useItem('axe');
        break;
      case 'KeyX':
        pending.push({ kind: 'retreat' });
        break;
    }
    return;
  }
  if (e.code === 'KeyM') {
    mapOpen = !mapOpen;
    bagOpen = false;
    return;
  }
  if (e.code === 'KeyB') {
    bagOpen = !bagOpen;
    mapOpen = false;
    return;
  }
  if (e.code === 'Escape') {
    mapOpen = false;
    bagOpen = false;
    return;
  }
  const dir = KEY_DIRS[e.code];
  if (dir !== undefined) {
    e.preventDefault();
    if (!held.includes(dir)) held.push(dir);
    return;
  }
  if (e.code === 'Digit1') useItem('potion');
  if (e.code === 'KeyE') pending.push({ kind: 'swap' });
});

window.addEventListener('keyup', (e) => {
  const dir = KEY_DIRS[e.code];
  if (dir === undefined) return;
  const i = held.indexOf(dir);
  if (i >= 0) held.splice(i, 1);
});

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  const x = e.clientX;
  const y = e.clientY;
  if (mode === 'select' || state === null) {
    selectLayout(cssW, cssH).forEach((r, i) => {
      if (inRect(r, x, y)) startGame(CLASS_IDS[i]);
    });
    return;
  }
  if (state.phase === 'dead' || state.phase === 'escaped') {
    backToSelect();
    return;
  }
  if (state.phase === 'combat') {
    const L = combatLayout(cssW, cssH);
    if (inRect(L.swap, x, y)) return onSwap();
    if (inRect(L.potion, x, y)) return useItem('potion');
    if (inRect(L.axe, x, y)) return useItem('axe');
    if (inRect(L.retreat, x, y)) {
      pending.push({ kind: 'retreat' });
      return;
    }
    swipe = { x0: x, y0: y, used: false };
    onTap();
    return;
  }
  // 탐험: 지도·가방이 열려 있으면 터치로 닫고, 버튼이면 연다. 나머지는 이동
  if (mapOpen || bagOpen) {
    mapOpen = false;
    bagOpen = false;
    return;
  }
  const btn = exploreButtons(cssW);
  if (inRect(btn.map, x, y)) {
    mapOpen = true;
    return;
  }
  if (inRect(btn.bag, x, y)) {
    bagOpen = true;
    return;
  }
  pointer = { x, y };
});

canvas.addEventListener('pointermove', (e) => {
  if (swipe !== null && !swipe.used) {
    const dx = e.clientX - swipe.x0;
    const dy = e.clientY - swipe.y0;
    if (Math.hypot(dx, dy) > 40) {
      swipe.used = true;
      if (Math.abs(dx) > Math.abs(dy)) onSwipe(dx > 0 ? 'right' : 'left');
    }
  }
  if (pointer !== null) pointer = { x: e.clientX, y: e.clientY };
});

const releasePointer = (): void => {
  pointer = null;
  swipe = null;
};
canvas.addEventListener('pointerup', releasePointer);
canvas.addEventListener('pointercancel', releasePointer);

/** 플레이어는 항상 화면 중앙이므로, 누른 위치의 방향(우세한 축)으로 이동한다 */
function pointerDir(): Dir | null {
  if (pointer === null) return null;
  const dx = pointer.x - cssW / 2;
  const dy = pointer.y - cssH / 2;
  if (Math.abs(dx) < 16 && Math.abs(dy) < 16) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

function nextCmd(): Cmd {
  const queued = pending.shift();
  if (queued !== undefined) return queued;
  if (state === null || state.phase !== 'explore') return null;
  const dir = pointerDir() ?? (held.length > 0 ? held[held.length - 1] : null);
  return dir === null ? null : { kind: 'move', dir };
}

// ---- 이벤트 → 기록·연출 -------------------------------------------------------

function addPopup(text: string, sub: string, color: string, ms: number): void {
  const now = performance.now();
  popups.push({ text, sub, color, born: now, until: now + ms });
}

function handleEvent(ev: GameEvent): void {
  logLines.push(ev.text);
  if (logLines.length > 40) logLines.shift();
  switch (ev.type) {
    case 'checkResolved':
      if (ev.grade !== undefined) {
        addPopup(ev.grade === 'perfect' ? 'PERFECT' : ev.grade === 'good' ? 'GOOD' : 'MISS', ev.text.includes('반격') ? '반격!' : '', GRADE_COLOR[ev.grade], 900);
      }
      break;
    case 'groggy':
      addPopup('그로기!', '치명타 구간', '#ffd24a', 1100);
      break;
    case 'encounter':
      held.length = 0;
      pointer = null;
      mapOpen = false;
      bagOpen = false;
      logLines = [ev.text];
      break;
    default:
      break;
  }
  const FEED_TYPES: readonly string[] = ['room', 'victory', 'retreat', 'item', 'swap', 'loot', 'phase', 'collapse', 'exit', 'extract', 'escaped'];
  if (FEED_TYPES.includes(ev.type)) {
    feed.push({ text: ev.text, until: performance.now() + 5000 });
    if (feed.length > 8) feed.shift();
  }
}

function tickOnce(): void {
  if (state === null) return;
  const cmd = nextCmd();
  if (cmd !== null) inputLog.push({ tick: state.tick + 1, cmd });
  step(state, cmd);
  for (const ev of state.events) handleEvent(ev);
}

// ---- 루프 ------------------------------------------------------------------

let cssW = 0;
let cssH = 0;
function resize(): void {
  const dpr = window.devicePixelRatio || 1;
  cssW = window.innerWidth;
  cssH = window.innerHeight;
  canvas.width = Math.floor(cssW * dpr);
  canvas.height = Math.floor(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const urlClass = params.get('class');
if (urlClass === 'warrior' || urlClass === 'ranger') startGame(urlClass);

function frame(now: number): void {
  acc += Math.min(now - lastFrame, 250);
  lastFrame = now;
  if (mode === 'game' && state !== null) {
    while (acc >= TICK_MS) {
      acc -= TICK_MS;
      tickOnce();
    }
    syncJudge();
  } else {
    acc = 0;
  }
  popups = popups.filter((p) => p.until > now);
  feed = feed.filter((f) => f.until > now);

  if (mode === 'select' || state === null) {
    drawSelect(ctx, cssW, cssH);
  } else if (state.encounter !== null && (state.phase === 'combat' || state.phase === 'dead')) {
    drawCombat(ctx, cssW, cssH, state, {
      simMs: simNowMs(),
      realMs: now,
      popups,
      logLines,
      beatGrades: judge !== null ? judge.beats : [],
    });
    if (state.phase === 'dead') drawEndOverlay(ctx, cssW, cssH, state);
  } else {
    drawExplore(ctx, cssW, cssH, state, { feed: feed.map((f) => f.text), seed, realMs: now });
    if (state.phase === 'dead' || state.phase === 'escaped') drawEndOverlay(ctx, cssW, cssH, state);
    else if (mapOpen) drawMap(ctx, cssW, cssH, state, now);
    else if (bagOpen) drawBag(ctx, cssW, cssH, state);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
