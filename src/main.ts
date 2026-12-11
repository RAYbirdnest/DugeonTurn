import { activeCheck, beatTimesMs, BEAT_EARLY_IGNORE_MS, combineBeats, EARLY_IGNORE_MS, gradeOf, windowsFor } from './judge';
import { emptyProfile, loadProfile, lobbySnapshot, onEnd, onEnter, saveProfile, type Profile } from './profile';
import { drawCombat, GRADE_COLOR, type Popup } from './render/combat';
import {
  actionsFor,
  createInvUi,
  drawInventory,
  invPointerDown,
  invPointerMove,
  invPointerUp,
  takeAllCmds,
  updateReveal,
  type InvUi,
} from './render/inventory';
import { combatLayout, exploreButtons, inRect } from './render/layout';
import {
  createShopUi,
  drawClassTab,
  drawLobbyChrome,
  drawShopTab,
  hitClassTab,
  hitLobbyChrome,
  hitShop,
  lobbyLayout,
  updateShop,
  type LobbyTab,
  type ShopGood,
  type ShopUi,
} from './render/lobby';
import { drawMap } from './render/overlays';
import { drawEndOverlay, drawExplore } from './render/render';
import { TICK_MS } from './sim/constants';
import { CLASS_IDS, type ClassId, type Grade, type ItemId } from './sim/data';
import { accessibleContainer, pushStacked } from './sim/inventory';
import { itemBase, itemTitle, itemValue, makeItem, rollItem } from './sim/items';
import { applyLobbyCmd, createGame, enterDungeon, step } from './sim/sim';
import type { Check, Cmd, Dir, GameEvent, GameState, InputLogEntry, SwipeDir } from './sim/types';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const maybeCtx = canvas.getContext('2d');
if (maybeCtx === null) throw new Error('Canvas 2D를 사용할 수 없습니다');
const ctx: CanvasRenderingContext2D = maybeCtx;

// ?seed=123 같은 던전 · ?class=warrior|ranger 직업 지정 · ?latency=40 입력 지연 보정(ms) · ?fast=1 페이즈 시간 1/4
const params = new URLSearchParams(window.location.search);
const fixedSeed = Number(params.get('seed')) || 0;
const latencyMs = Number(params.get('latency')) || 0;
const timeScalePct = params.get('fast') === '1' ? 25 : 100;

let profile: Profile = loadProfile();
/** 로비에서는 phase === 'lobby'인 상태를 쓴다 (창고·장비 정리용) */
let state: GameState = createLobbyState(profile.lastClass);
let lobbyTab: LobbyTab = profile.runs === 0 ? 'class' : 'gear';
let finalized = false;
let seed = 0;
// 서버 검증에 쓸 입력 로그 (지금은 쌓기만 한다)
let inputLog: InputLogEntry[] = [];
const pending: Exclude<Cmd, null>[] = [];
let logLines: string[] = [];
let popups: Popup[] = [];
/** 탐험 화면 알림 */
let feed: { text: string; until: number }[] = [];
let mapOpen = false;
let invOpen = false;
let inv: InvUi = createInvUi();
let shop: ShopUi = createShopUi();
/** 지금 판정 중인 대응 창 */
let judge: { id: number; beats: Grade[]; sent: boolean } | null = null;

// ---- 로비 ------------------------------------------------------------------

function createLobbyState(classId: ClassId): GameState {
  seed = fixedSeed || Date.now() >>> 0;
  return createGame({
    seed,
    classId,
    timeScalePct,
    lobby: true,
    loadout: profile.loadouts[classId] ?? null,
    pocket: profile.pocket,
    stash: profile.stash,
  });
}

function isLobby(): boolean {
  return state.phase === 'lobby';
}

/** 로비 상태를 새로 만든다 (직업을 바꿀 때, 판이 끝나고 돌아올 때) */
function openLobby(classId: ClassId, tab: LobbyTab): void {
  state = createLobbyState(classId);
  lobbyTab = tab;
  inputLog = [];
  pending.length = 0;
  logLines = [];
  popups = [];
  judge = null;
  held.length = 0;
  pointer = null;
  feed = [];
  mapOpen = false;
  invOpen = false;
  inv = createInvUi();
  shop = createShopUi();
  finalized = false;
  // 창고 물건은 이미 아는 것이라 바로 보인다
  const stash = accessibleContainer(state);
  if (stash !== undefined) for (const it of stash.items) inv.revealed.add(it.id);
  saveLobby();
}

/** 로비에서 바꾼 것은 바로 저장한다 */
function saveLobby(): void {
  if (!isLobby()) return;
  profile = lobbySnapshot(profile, state);
  saveProfile(profile);
}

function switchClass(classId: ClassId): void {
  if (classId === state.hero.classId) return;
  saveLobby();
  openLobby(classId, 'class');
}

function startRun(): void {
  if (!isLobby()) return;
  saveLobby();
  enterDungeon(state);
  profile = onEnter(profile, state);
  saveProfile(profile);
  invOpen = false;
  inv.sel = null;
  for (const ev of state.events) handleEvent(ev);
}

/** 판이 끝나면 한 번만 결과를 저장한다 */
function finalizeRun(): void {
  if (finalized) return;
  finalized = true;
  profile = onEnd(profile, state);
  saveProfile(profile);
  invOpen = false;
  mapOpen = false;
}

function shopMessage(text: string): void {
  shop.message = text;
  shop.messageUntil = performance.now() + 2500;
}

function buy(good: ShopGood): void {
  if (profile.gold < good.price) return shopMessage('골드가 부족하다');
  const stash = accessibleContainer(state);
  if (stash === undefined) return;
  profile.gold -= good.price;
  switch (good.id) {
    case 'potion':
    case 'axe': {
      // 소모품도 창고로 들어간다. 판에는 가방에 챙긴 것만 들고 간다
      const lootCtx = { lootRng: 0, nextItemId: state.nextItemId, phaseIdx: 0 };
      const item = makeItem(lootCtx, good.id);
      state.nextItemId = lootCtx.nextItemId;
      pushStacked(stash.items, item);
      inv.revealed.add(item.id);
      shopMessage(`${good.name}을(를) 샀다 → 창고 (창고·장비 탭에서 가방에 챙기기)`);
      break;
    }
    case 'box':
    case 'bigBox': {
      // 판 밖에서 굴리는 상자 (실제 서비스에서는 서버가 굴린다)
      const lootCtx = { lootRng: (Math.random() * 4294967296) >>> 0, nextItemId: state.nextItemId, phaseIdx: 0 };
      const item = rollItem(lootCtx, good.id === 'box' ? 'uncommon' : 'rare', 'equip');
      state.nextItemId = lootCtx.nextItemId;
      stash.items.push(item);
      inv.revealed.add(item.id);
      shop.opened = { item, born: performance.now(), fxDone: false };
      break;
    }
  }
  saveLobby();
}

function sell(itemId: number): void {
  const stash = accessibleContainer(state);
  if (stash === undefined) return;
  const i = stash.items.findIndex((it) => it.id === itemId);
  if (i < 0) return;
  const [item] = stash.items.splice(i, 1);
  profile.gold += itemValue(item);
  shop.sel = null;
  shopMessage(`${itemTitle(item)}을(를) ${itemValue(item)}골드에 팔았다`);
  saveLobby();
}

function sellValuables(): void {
  const stash = accessibleContainer(state);
  if (stash === undefined) return;
  const sold = stash.items.filter((it) => itemBase(it).slot === 'valuable');
  if (sold.length === 0) return shopMessage('창고에 보물이 없다');
  const total = sold.reduce((a, it) => a + itemValue(it), 0);
  stash.items = stash.items.filter((it) => itemBase(it).slot !== 'valuable');
  profile.gold += total;
  shopMessage(`보물 ${sold.length}개를 ${total}골드에 팔았다`);
  saveLobby();
}

// ---- 시간 ------------------------------------------------------------------
let lastFrame = performance.now();
let acc = 0;

/** sim 기준 현재 시각(ms). 틱 사이도 보간한다 */
function simNowMs(): number {
  return state.tick * TICK_MS + acc + (performance.now() - lastFrame);
}

/** 판정용 입력 시각 (지연 보정 적용) */
function inputMs(): number {
  return simNowMs() - latencyMs;
}

// ---- 스킬체크 판정 -----------------------------------------------------------

function currentCheck(): Check | null {
  if (state.phase !== 'combat') return null;
  return activeCheck(state);
}

function judgeFor(c: Check): { id: number; beats: Grade[]; sent: boolean } {
  if (judge === null || judge.id !== c.id) judge = { id: c.id, beats: [], sent: false };
  return judge;
}

function bonusMs(): number {
  return state.hero.gear.judgeMs;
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
  const win = windowsFor(c, bonusMs());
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
  const win = windowsFor(c, bonusMs());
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
    sendGrade(c, gradeOf(off, windowsFor(c, bonusMs())), off);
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
  sendGrade(c, dir === c.dir ? gradeOf(off, windowsFor(c, bonusMs())) : 'miss', off);
}

function useItem(item: ItemId): void {
  pending.push({ kind: 'item', item });
}

// ---- 인벤토리 ----------------------------------------------------------------

/** 인벤토리 화면 위쪽 여백 (로비에서는 탭 줄) */
function invTop(): number {
  return isLobby() ? lobbyLayout(cssW, cssH).top : 0;
}

/** 로비에서는 바로 적용하고 저장, 던전에서는 다음 틱에 sim으로 보낸다 */
function invCmd(cmd: Exclude<Cmd, null>): void {
  if (cmd.kind === 'drop') inv.revealed.add(cmd.itemId);
  if (isLobby()) {
    applyLobbyCmd(state, cmd);
    for (const ev of state.events) handleEvent(ev);
    saveLobby();
  } else {
    pending.push(cmd);
  }
}

function onInventoryDown(x: number, y: number): void {
  const hit = invPointerDown(state, inv, cssW, cssH, invTop(), x, y);
  switch (hit.kind) {
    case 'close':
      invOpen = false;
      return;
    case 'takeAll':
      for (const cmd of takeAllCmds(state, inv)) invCmd(cmd);
      return;
    case 'page':
      inv.page = Math.max(0, inv.page + hit.delta);
      return;
    case 'select':
      return;
    case 'action': {
      const a = actionsFor(state, inv)[hit.index];
      if (a === undefined) return;
      invCmd(a.cmd);
      if (a.cmd.kind !== 'equip') inv.sel = null;
      return;
    }
    case 'none':
      inv.sel = null;
      return;
  }
}

function onInventoryUp(): void {
  const cmd = invPointerUp(state, inv, cssW, cssH, invTop());
  if (cmd === null) return;
  invCmd(cmd);
  inv.sel = null;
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
  if (isLobby()) {
    if (e.code === 'Enter') startRun();
    if (e.code === 'Digit1') lobbyTab = 'class';
    if (e.code === 'Digit2') lobbyTab = 'gear';
    if (e.code === 'Digit3') lobbyTab = 'shop';
    return;
  }
  if (state.phase === 'dead' || state.phase === 'escaped') {
    if (e.code === 'KeyR' || e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      openLobby(state.hero.classId, 'gear');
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
    invOpen = false;
    return;
  }
  if (e.code === 'KeyB' || e.code === 'KeyI') {
    invOpen = !invOpen;
    mapOpen = false;
    return;
  }
  if (e.code === 'Escape') {
    mapOpen = false;
    invOpen = false;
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

function onLobbyDown(x: number, y: number): void {
  const chrome = hitLobbyChrome(cssW, cssH, x, y);
  if (chrome !== null) {
    if (chrome.kind === 'enter') startRun();
    else lobbyTab = chrome.tab;
    return;
  }
  switch (lobbyTab) {
    case 'class': {
      const hit = hitClassTab(cssW, cssH, x, y);
      if (hit === null) return;
      if (hit.kind === 'class') switchClass(hit.id);
      else if (window.confirm('창고·장비·안전 주머니·골드 기록을 모두 지울까요?')) {
        profile = emptyProfile();
        saveProfile(profile);
        openLobby(profile.lastClass, 'class');
      }
      return;
    }
    case 'gear':
      onInventoryDown(x, y);
      return;
    case 'shop': {
      const hit = hitShop(state, shop, cssW, cssH, x, y);
      if (hit === null) return;
      switch (hit.kind) {
        case 'buy':
          buy(hit.good);
          return;
        case 'selectStash':
          shop.sel = hit.itemId;
          return;
        case 'sell':
          if (shop.sel !== null) sell(shop.sel);
          return;
        case 'sellValuables':
          sellValuables();
          return;
        case 'page':
          shop.page = Math.max(0, shop.page + hit.delta);
          return;
      }
    }
  }
}

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  const x = e.clientX;
  const y = e.clientY;
  if (isLobby()) {
    onLobbyDown(x, y);
    return;
  }
  if (state.phase === 'dead' || state.phase === 'escaped') {
    openLobby(state.hero.classId, 'gear');
    return;
  }
  if (invOpen && state.phase === 'explore') {
    onInventoryDown(x, y);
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
  // 탐험: 지도가 열려 있으면 터치로 닫고, 버튼이면 연다. 나머지는 이동
  if (mapOpen) {
    mapOpen = false;
    return;
  }
  const btn = exploreButtons(cssW);
  if (inRect(btn.map, x, y)) {
    mapOpen = true;
    return;
  }
  if (inRect(btn.bag, x, y)) {
    invOpen = true;
    return;
  }
  pointer = { x, y };
});

canvas.addEventListener('pointermove', (e) => {
  const x = e.clientX;
  const y = e.clientY;
  if ((isLobby() && lobbyTab === 'gear') || (invOpen && state.phase === 'explore')) {
    invPointerMove(state, inv, cssW, cssH, invTop(), x, y);
    return;
  }
  if (swipe !== null && !swipe.used) {
    const dx = x - swipe.x0;
    const dy = y - swipe.y0;
    if (Math.hypot(dx, dy) > 40) {
      swipe.used = true;
      if (Math.abs(dx) > Math.abs(dy)) onSwipe(dx > 0 ? 'right' : 'left');
    }
  }
  if (pointer !== null) pointer = { x, y };
});

const releasePointer = (): void => {
  if ((isLobby() && lobbyTab === 'gear') || (invOpen && state.phase === 'explore')) onInventoryUp();
  else inv.drag = null;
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
  if (state.phase !== 'explore') return null;
  const dir = pointerDir() ?? (held.length > 0 ? held[held.length - 1] : null);
  return dir === null ? null : { kind: 'move', dir };
}

// ---- 이벤트 → 기록·연출 -------------------------------------------------------

function addPopup(text: string, sub: string, color: string, ms: number): void {
  const now = performance.now();
  popups.push({ text, sub, color, born: now, until: now + ms });
}

const FEED_TYPES: readonly string[] = ['room', 'victory', 'retreat', 'item', 'swap', 'loot', 'inventory', 'phase', 'collapse', 'exit', 'extract', 'escaped'];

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
      invOpen = false;
      inv.drag = null;
      logLines = [ev.text];
      break;
    case 'container':
      // 상자·시체 위에 서면 루팅 창이 열린다
      invOpen = true;
      mapOpen = false;
      held.length = 0;
      pointer = null;
      inv.sel = null;
      inv.page = 0;
      break;
    case 'escaped':
    case 'dead':
      finalizeRun();
      break;
    default:
      break;
  }
  if (FEED_TYPES.includes(ev.type)) {
    feed.push({ text: ev.text, until: performance.now() + 5000 });
    if (feed.length > 8) feed.shift();
  }
}

function tickOnce(): void {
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
if ((urlClass === 'warrior' || urlClass === 'ranger') && urlClass !== state.hero.classId) openLobby(urlClass, 'gear');
else openLobby(state.hero.classId, lobbyTab);

function frame(now: number): void {
  const dt = Math.min(now - lastFrame, 250);
  acc += dt;
  lastFrame = now;
  if (!isLobby()) {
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

  if (isLobby()) {
    drawLobbyChrome(ctx, cssW, cssH, lobbyTab, profile.gold, state.hero.classId);
    if (lobbyTab === 'class') {
      const savedGear: Partial<Record<ClassId, number>> = {};
      for (const id of CLASS_IDS) savedGear[id] = Object.keys(profile.loadouts[id] ?? {}).length;
      drawClassTab(ctx, cssW, cssH, { selected: state.hero.classId, savedGear, stash: profile.stash, pocket: profile.pocket, runs: profile.runs, escapes: profile.escapes });
    } else if (lobbyTab === 'gear') {
      updateReveal(state, inv, dt, cssW, cssH, invTop(), now);
      drawInventory(ctx, cssW, cssH, state, inv, now, invTop());
    } else {
      updateShop(shop, inv, cssW, cssH, now);
      drawShopTab(ctx, cssW, cssH, state, shop, profile.gold, inv, now);
    }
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
    else if (invOpen) {
      updateReveal(state, inv, dt, cssW, cssH, 0, now);
      drawInventory(ctx, cssW, cssH, state, inv, now, 0);
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
