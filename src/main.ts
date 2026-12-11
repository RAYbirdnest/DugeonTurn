import { activeCheck, beatTimesMs, BEAT_EARLY_IGNORE_MS, combineBeats, EARLY_IGNORE_MS, gradeOf, windowsFor } from './judge';
import { emptyProfile, loadProfile, lobbySnapshot, onEnd, onEnter, saveProfile, type Profile } from './profile';
import { ACTION_ORDER, drawCombat, FX_LIFE_MS, GRADE_COLOR, type FxView, type Popup } from './render/combat';
import {
  actionsFor,
  closePopup,
  createInvUi,
  drawInventory,
  invPointerDown,
  invPointerMove,
  invPointerUp,
  spawnRevealFx,
  takeAllCmds,
  updateReveal,
  type InvUi,
} from './render/inventory';
import { combatLayout, dpadDir, exploreLayout, inRect, UI } from './render/layout';
import {
  createMerchUi,
  drawClassTab,
  drawLobbyChrome,
  drawMerchantTab,
  drawSocialTab,
  hitClassTab,
  hitLobbyChrome,
  hitMerchant,
  lobbyLayout,
  merchFxPoint,
  selectedRow,
  type LobbyTab,
  type MerchUi,
} from './render/lobby';
import { affinityLevel, currentQuest, levelPerk, MERCHANT_IDS, MERCHANTS, questDone, rollStock, type MerchantId } from './merchants';
import { drawMap } from './render/overlays';
import { drawEndOverlay, drawExplore } from './render/render';
import { TICK_MS } from './sim/constants';
import { CLASS_IDS, type ClassId, type Grade, type ItemId } from './sim/data';
import { accessibleContainer, pushStacked } from './sim/inventory';
import { cloneItem, ITEM_BASES, itemBase, itemTitle, itemValue, makeItem } from './sim/items';
import { applyLobbyCmd, createGame, enterDungeon, step } from './sim/sim';
import type { Check, Cmd, Dir, GameEvent, GameState, InputLogEntry, Item, SwipeDir } from './sim/types';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const maybeCtx = canvas.getContext('2d');
if (maybeCtx === null) throw new Error('Canvas 2D를 사용할 수 없습니다');
const ctx: CanvasRenderingContext2D = maybeCtx;

// ?seed=123 같은 던전 · ?class=warrior|ranger 직업 지정 · ?latency=40 입력 지연 보정(ms) · ?fast=1 페이즈 시간 1/4
// ?ui=mobile|pc 화면 모드 강제 (기본은 기기에 맞춰 자동)
const params = new URLSearchParams(window.location.search);
const fixedSeed = Number(params.get('seed')) || 0;
const timeScalePct = params.get('fast') === '1' ? 25 : 100;
const forcedUi = params.get('ui');

// ---- 설정 (입력 지연 보정) ---------------------------------------------------------
const SETTINGS_KEY = 'dungeonturn.settings';
const LATENCY_MIN = -100;
const LATENCY_MAX = 250;

function loadLatency(): number {
  const fromUrl = params.get('latency');
  if (fromUrl !== null && Number.isFinite(Number(fromUrl))) return Number(fromUrl);
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    const v = raw === null ? 0 : Number((JSON.parse(raw) as { latencyMs?: unknown }).latencyMs);
    return Number.isFinite(v) ? Math.max(LATENCY_MIN, Math.min(LATENCY_MAX, v)) : 0;
  } catch {
    return 0;
  }
}

function setLatency(v: number): void {
  latencyMs = Math.max(LATENCY_MIN, Math.min(LATENCY_MAX, Math.round(v)));
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify({ latencyMs }));
  } catch {
    // 저장 실패는 무시
  }
}

/** 스킬체크 판정에서 빼 주는 입력 지연 (로비 직업 탭에서 조절) */
let latencyMs = loadLatency();

let profile: Profile = loadProfile();
/** 지금 판의 던전 시드 (createLobbyState가 정한다) */
let seed = 0;
/** 로비에서는 phase === 'lobby'인 상태를 쓴다 (창고·장비 정리용) */
let state: GameState = createLobbyState(profile.lastClass);
let lobbyTab: LobbyTab = profile.runs === 0 ? 'class' : 'gear';
let finalized = false;
// 서버 검증에 쓸 입력 로그 (지금은 쌓기만 한다)
let inputLog: InputLogEntry[] = [];
const pending: Exclude<Cmd, null>[] = [];
let logLines: string[] = [];
let popups: Popup[] = [];
/** 전투 연출 (피해 숫자·번쩍임·기술 이름) */
let combatFx: FxView[] = [];
/** 방금 누른 행동 버튼 */
let pressedAction: { index: number; at: number } | null = null;
/** 탐험 화면 알림 */
let feed: { text: string; until: number }[] = [];
let mapOpen = false;
let invOpen = false;
let inv: InvUi = createInvUi();
let merch: MerchUi = createMerchUi();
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
  combatFx = [];
  pressedAction = null;
  judge = null;
  held.length = 0;
  pointer = null;
  pad = null;
  primaryId = null;
  feed = [];
  mapOpen = false;
  invOpen = false;
  inv = createInvUi();
  merch = { ...createMerchUi(), merchant: merch.merchant };
  restockIfNeeded();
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

// ---- 상인 ------------------------------------------------------------------

function merchMessage(text: string): void {
  merch.message = text;
  merch.messageUntil = performance.now() + 2600;
}

/** 판이 끝났거나 처음이면 상인들이 새로 들여놓는다 (Firebase 연동 후에는 서버가 정한다) */
function restockIfNeeded(): void {
  let changed = false;
  const merchants = { ...profile.merchants };
  for (const id of MERCHANT_IDS) {
    const st = merchants[id];
    if (st.stocked) continue;
    merchants[id] = { ...st, stock: rollStock(id, st.affinity), stocked: true };
    changed = true;
  }
  if (!changed) return;
  profile = { ...profile, merchants };
  saveProfile(profile);
}

/** 아이템을 이번 로비 상태의 새 id로 만들어 창고에 넣는다 */
function addToStash(make: (ctx: { lootRng: number; nextItemId: number; phaseIdx: number }) => Item): Item | null {
  const stash = accessibleContainer(state);
  if (stash === undefined) return null;
  const ctx2 = { lootRng: 0, nextItemId: state.nextItemId, phaseIdx: 0 };
  const item = make(ctx2);
  state.nextItemId = ctx2.nextItemId;
  inv.revealed.add(item.id);
  pushStacked(stash.items, item);
  return item;
}

function merchInfo(): { gold: number; merchants: typeof profile.merchants } {
  return { gold: profile.gold, merchants: profile.merchants };
}

function merchBuy(): void {
  const row = selectedRow(state, merch, merchInfo());
  if (row === null) return merchMessage('살 물건을 먼저 고르세요');
  if (profile.gold < row.price) return merchMessage('골드가 부족하다');
  const id = merch.merchant;
  if (row.consumable !== null) {
    const cid = row.consumable;
    addToStash((c) => makeItem(c, cid));
    profile.gold -= row.price;
    merchMessage(`${ITEM_BASES[cid].name}을(를) 샀다 → 창고 (창고·장비 탭에서 가방에 챙기기)`);
  } else if (row.item !== null) {
    const bought = row.item;
    const item = addToStash((c) => cloneItem(c, bought));
    if (item === null) return;
    profile.gold -= row.price;
    const st = profile.merchants[id];
    profile = { ...profile, merchants: { ...profile.merchants, [id]: { ...st, stock: st.stock.filter((it) => it !== bought) } } };
    merch.sel = null;
    const p = merchFxPoint(cssW, cssH);
    spawnRevealFx(inv, item.rarity, p.x, p.y, performance.now(), p.s);
    merchMessage(`${itemTitle(item)}을(를) 샀다 → 창고`);
  }
  saveLobby();
}

function merchSell(): void {
  const stash = accessibleContainer(state);
  const row = selectedRow(state, merch, merchInfo());
  if (stash === undefined || row === null || row.item === null) return merchMessage('팔 물건을 먼저 고르세요');
  const item = row.item;
  stash.items = stash.items.filter((it) => it !== item);
  profile.gold += itemValue(item);
  merch.sel = null;
  merchMessage(`${itemTitle(item)}을(를) ${itemValue(item)}골드에 팔았다`);
  saveLobby();
}

function sellValuables(): void {
  const stash = accessibleContainer(state);
  if (stash === undefined) return;
  const sold = stash.items.filter((it) => itemBase(it).slot === 'valuable');
  if (sold.length === 0) return merchMessage('창고에 보물이 없다');
  const total = sold.reduce((a, it) => a + itemValue(it), 0);
  stash.items = stash.items.filter((it) => itemBase(it).slot !== 'valuable');
  profile.gold += total;
  merchMessage(`보물 ${sold.length}개를 ${total}골드에 팔았다`);
  saveLobby();
}

/** 의뢰 완료: 물건 의뢰는 창고에서 싼 것부터 내고, 보상(우호도·골드)을 받는다. 레벨이 오르면 바로 새로 들여놓는다 */
function completeQuest(id: MerchantId): void {
  const stash = accessibleContainer(state);
  if (stash === undefined) return;
  const st = profile.merchants[id];
  const q = currentQuest(id, st);
  if (q === null) return;
  if (!questDone(st, q, stash.items)) {
    return merchMessage(q.kind === 'fetch' ? '창고에 의뢰 물건이 모자라다' : '처치 수가 모자라다 (탈출해야 반영된다)');
  }
  if (q.kind === 'fetch') {
    let need = q.count;
    const wanted = stash.items.filter((it) => it.baseId === q.baseId).sort((a, b) => itemValue(a) - itemValue(b));
    for (const it of wanted) {
      if (need <= 0) break;
      const n = it.count ?? 1;
      if (n <= need) {
        stash.items = stash.items.filter((x) => x !== it);
        need -= n;
      } else {
        it.count = n - need;
        need = 0;
      }
    }
  }
  const before = affinityLevel(st.affinity);
  const affinity = st.affinity + q.affinity;
  const leveled = affinityLevel(affinity) > before;
  const next = { ...st, affinity, questIdx: st.questIdx + 1, progress: 0, stock: leveled ? rollStock(id, affinity) : st.stock };
  profile = { ...profile, gold: profile.gold + q.gold, merchants: { ...profile.merchants, [id]: next } };
  merchMessage(
    leveled
      ? `${MERCHANTS[id].name} 우호도 Lv${affinityLevel(affinity)}! ${levelPerk(id, affinity)} · 새 물건을 들여놓았다`
      : `의뢰 완료: 우호도 +${q.affinity} · ${q.gold}골드`,
  );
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

/** 전투 행동 버튼 (0 기본 공격 · 1 직업 스킬 · 2 무기 스킬 · 3 이동). 게이지가 덜 찼으면 sim이 무시한다 (예약 불가) */
function heroAction(index: number): void {
  const action = ACTION_ORDER[index];
  if (action === undefined || state.phase !== 'combat') return;
  pressedAction = { index, at: performance.now() };
  pending.push({ kind: 'act', action });
}

function toggleSprint(): void {
  if (state.phase !== 'explore') return;
  pending.push({ kind: 'sprint', on: !state.hero.sprint });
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

function onInventoryDown(x: number, y: number, touch: boolean): void {
  const hit = invPointerDown(state, inv, cssW, cssH, invTop(), x, y, touch);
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
      closePopup(inv);
      return;
    }
    case 'none':
      inv.sel = null;
      return;
  }
}

function onInventoryUp(): void {
  const cmd = invPointerUp(state, inv, cssW, cssH, invTop(), performance.now());
  if (cmd === null) return;
  invCmd(cmd);
  inv.sel = null;
  closePopup(inv);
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
/** 마우스로 화면을 누르고 있는 이동 (PC) */
let pointer: { id: number; x: number; y: number } | null = null;
/** 가상 방향 패드를 누르고 있는 손가락 (터치) */
let pad: { id: number; dir: Dir | null } | null = null;
let swipe: { id: number; x0: number; y0: number; used: boolean } | null = null;
/** 로비·인벤토리를 다루는 손가락 하나 (다른 손가락은 무시) */
let primaryId: number | null = null;
/** 캔버스의 화면 위치 (안전 영역 여백만큼 밀려 있을 수 있다) */
let canvasLeft = 0;
let canvasTop = 0;

function inventoryActive(): boolean {
  return (isLobby() && lobbyTab === 'gear') || (invOpen && state.phase === 'explore');
}

window.addEventListener('keydown', (e) => {
  if (isLobby()) {
    if (e.code === 'Enter') startRun();
    if (e.code === 'Digit1') lobbyTab = 'class';
    if (e.code === 'Digit2') lobbyTab = 'gear';
    if (e.code === 'Digit3') lobbyTab = 'merchant';
    if (e.code === 'Digit4') lobbyTab = 'social';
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
      case 'KeyQ':
        heroAction(0);
        break;
      case 'KeyW':
        heroAction(1);
        break;
      case 'KeyR':
        heroAction(2);
        break;
      case 'KeyF':
        heroAction(3);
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
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    if (!e.repeat) toggleSprint();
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

function onLobbyDown(x: number, y: number, touch: boolean): void {
  const chrome = hitLobbyChrome(cssW, cssH, x, y);
  if (chrome !== null) {
    if (chrome.kind === 'enter') startRun();
    else {
      lobbyTab = chrome.tab;
      closePopup(inv);
    }
    return;
  }
  switch (lobbyTab) {
    case 'class': {
      const hit = hitClassTab(cssW, cssH, x, y);
      if (hit === null) return;
      if (hit.kind === 'class') switchClass(hit.id);
      else if (hit.kind === 'latency') setLatency(latencyMs + hit.delta);
      else if (window.confirm('창고·장비·안전 주머니·골드 기록을 모두 지울까요?')) {
        profile = emptyProfile();
        saveProfile(profile);
        openLobby(profile.lastClass, 'class');
      }
      return;
    }
    case 'gear':
      onInventoryDown(x, y, touch);
      return;
    case 'merchant': {
      const hit = hitMerchant(state, merch, merchInfo(), cssW, cssH, x, y);
      if (hit === null) return;
      switch (hit.kind) {
        case 'merchant':
          if (merch.merchant !== hit.id) merch = { ...merch, merchant: hit.id, page: 0, sel: null };
          return;
        case 'mode':
          merch = { ...merch, mode: hit.mode, page: 0, sel: null };
          return;
        case 'select':
          merch.sel = hit.key;
          return;
        case 'page':
          merch.page = Math.max(0, merch.page + hit.delta);
          return;
        case 'buy':
          merchBuy();
          return;
        case 'sell':
          merchSell();
          return;
        case 'sellValuables':
          sellValuables();
          return;
        case 'quest':
          completeQuest(merch.merchant);
          return;
      }
      return;
    }
    case 'social':
      return;
  }
}

canvas.addEventListener('pointerdown', (e) => {
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // 일부 브라우저에서 합성 이벤트는 잡을 수 없다
  }
  const x = e.clientX - canvasLeft;
  const y = e.clientY - canvasTop;
  const touch = e.pointerType !== 'mouse';
  if (isLobby()) {
    if (primaryId !== null) return; // 두 번째 손가락은 무시
    primaryId = e.pointerId;
    onLobbyDown(x, y, touch);
    return;
  }
  if (state.phase === 'dead' || state.phase === 'escaped') {
    openLobby(state.hero.classId, 'gear');
    return;
  }
  if (invOpen && state.phase === 'explore') {
    if (primaryId !== null) return;
    primaryId = e.pointerId;
    onInventoryDown(x, y, touch);
    return;
  }
  if (state.phase === 'combat') {
    // 버튼이 아닌 곳은 어디든 탭 (받아치기·다단 히트), 끌면 범위 공격 대응
    const L = combatLayout(cssW, cssH);
    for (let i = 0; i < L.actions.length; i++) if (inRect(L.actions[i], x, y)) return heroAction(i);
    if (inRect(L.swap, x, y)) return onSwap();
    if (inRect(L.potion, x, y)) return useItem('potion');
    if (inRect(L.axe, x, y)) return useItem('axe');
    if (inRect(L.retreat, x, y)) {
      pending.push({ kind: 'retreat' });
      return;
    }
    swipe = { id: e.pointerId, x0: x, y0: y, used: false };
    onTap();
    return;
  }
  // 탐험: 지도가 열려 있으면 터치로 닫고, 버튼이면 누른 것을 한다
  if (mapOpen) {
    mapOpen = false;
    return;
  }
  const L = exploreLayout(cssW, cssH);
  if (inRect(L.map, x, y)) {
    mapOpen = true;
    return;
  }
  if (L.sprint !== null && inRect(L.sprint, x, y)) {
    toggleSprint();
    return;
  }
  if (inRect(L.bag, x, y)) {
    invOpen = true;
    return;
  }
  if (L.potion !== null && inRect(L.potion, x, y)) return useItem('potion');
  if (L.swap !== null && inRect(L.swap, x, y)) {
    pending.push({ kind: 'swap' });
    return;
  }
  if (L.dpad !== null && inRect(L.dpad.area, x, y)) {
    pad = { id: e.pointerId, dir: dpadDir(L.dpad, x, y) };
    return;
  }
  // 마우스(또는 패드가 없는 화면): 누른 방향으로 이동
  if (!touch || L.dpad === null) pointer = { id: e.pointerId, x, y };
});

canvas.addEventListener('pointermove', (e) => {
  const x = e.clientX - canvasLeft;
  const y = e.clientY - canvasTop;
  if (inventoryActive()) {
    if (e.pointerId === primaryId || (primaryId === null && e.pointerType === 'mouse')) invPointerMove(state, inv, cssW, cssH, invTop(), x, y);
    return;
  }
  if (pad !== null && e.pointerId === pad.id) {
    const L = exploreLayout(cssW, cssH);
    if (L.dpad !== null) pad.dir = dpadDir(L.dpad, x, y);
  }
  if (swipe !== null && e.pointerId === swipe.id && !swipe.used) {
    const dx = x - swipe.x0;
    const dy = y - swipe.y0;
    // 터치는 짧게 그어도 인식한다
    if (Math.hypot(dx, dy) > (UI.touch ? 24 : 40)) {
      swipe.used = true;
      if (Math.abs(dx) > Math.abs(dy)) onSwipe(dx > 0 ? 'right' : 'left');
    }
  }
  if (pointer !== null && e.pointerId === pointer.id) pointer = { id: pointer.id, x, y };
});

const releasePointer = (e: PointerEvent): void => {
  if (e.pointerId === primaryId) {
    if (inventoryActive()) onInventoryUp();
    primaryId = null;
  } else if (primaryId === null && e.pointerType === 'mouse' && inventoryActive()) {
    onInventoryUp();
  }
  if (!inventoryActive()) inv.drag = null;
  if (pointer !== null && e.pointerId === pointer.id) pointer = null;
  if (pad !== null && e.pointerId === pad.id) pad = null;
  if (swipe !== null && e.pointerId === swipe.id) swipe = null;
};
canvas.addEventListener('pointerup', releasePointer);
canvas.addEventListener('pointercancel', releasePointer);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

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
  const dir = pointerDir() ?? pad?.dir ?? (held.length > 0 ? held[held.length - 1] : null);
  return dir === null ? null : { kind: 'move', dir };
}

// ---- 이벤트 → 기록·연출 -------------------------------------------------------

function addPopup(text: string, sub: string, color: string, ms: number): void {
  const now = performance.now();
  popups.push({ text, sub, color, born: now, until: now + ms });
}

const FEED_TYPES: readonly string[] = ['room', 'victory', 'retreat', 'item', 'swap', 'loot', 'inventory', 'phase', 'collapse', 'exit', 'extract', 'escaped'];

function handleEvent(ev: GameEvent): void {
  if (ev.fx !== undefined) {
    combatFx.push({ ...ev.fx, born: performance.now() });
    if (combatFx.length > 24) combatFx.shift();
  }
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
      pad = null;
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
      pad = null;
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
/** 휴대폰 세로 화면이면 가로 안내를 띄우고(HTML) 게임을 멈춘다 */
const portraitQuery = window.matchMedia('(orientation: portrait) and (pointer: coarse)');

/** 화면 모드: 손가락 조작인지, 휴대폰처럼 작은 화면인지 (?ui=mobile|pc로 강제 가능) */
function detectUi(): void {
  const coarse = window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !window.matchMedia('(pointer: fine)').matches);
  if (forcedUi === 'mobile' || forcedUi === 'pc') {
    UI.touch = forcedUi === 'mobile';
    UI.compact = forcedUi === 'mobile';
    return;
  }
  UI.touch = coarse;
  UI.compact = coarse && Math.min(cssW, cssH) < 600;
}

function resize(): void {
  // 고해상도 화면은 2배까지만 (3배 화면에서 그리는 양이 너무 늘어난다)
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const rect = canvas.getBoundingClientRect();
  cssW = Math.max(1, Math.round(rect.width));
  cssH = Math.max(1, Math.round(rect.height));
  canvasLeft = rect.left;
  canvasTop = rect.top;
  canvas.width = Math.floor(cssW * dpr);
  canvas.height = Math.floor(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  detectUi();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 150));
window.visualViewport?.addEventListener('resize', resize);
resize();

const urlClass = params.get('class');
if ((urlClass === 'warrior' || urlClass === 'ranger') && urlClass !== state.hero.classId) openLobby(urlClass, 'gear');
else openLobby(state.hero.classId, lobbyTab);

function frame(now: number): void {
  const dt = Math.min(now - lastFrame, 250);
  lastFrame = now;
  if (portraitQuery.matches) {
    // 세로 화면: 시간을 멈추고 누르던 입력을 놓는다 (가로 안내가 화면을 덮는다)
    acc = 0;
    held.length = 0;
    pointer = null;
    pad = null;
    requestAnimationFrame(frame);
    return;
  }
  acc += dt;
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
  combatFx = combatFx.filter((f) => now - f.born < FX_LIFE_MS);
  feed = feed.filter((f) => f.until > now);

  if (isLobby()) {
    drawLobbyChrome(ctx, cssW, cssH, lobbyTab, profile.gold, state.hero.classId);
    if (lobbyTab === 'class') {
      const savedGear: Partial<Record<ClassId, number>> = {};
      for (const id of CLASS_IDS) savedGear[id] = Object.keys(profile.loadouts[id] ?? {}).length;
      drawClassTab(ctx, cssW, cssH, { latencyMs, selected: state.hero.classId, savedGear, stash: profile.stash, pocket: profile.pocket, runs: profile.runs, escapes: profile.escapes });
    } else if (lobbyTab === 'gear') {
      updateReveal(state, inv, dt, cssW, cssH, invTop(), now);
      drawInventory(ctx, cssW, cssH, state, inv, now, invTop());
    } else if (lobbyTab === 'merchant') {
      drawMerchantTab(ctx, cssW, cssH, state, merch, merchInfo(), inv, now);
    } else {
      drawSocialTab(ctx, cssW, cssH);
    }
  } else if (state.encounter !== null && (state.phase === 'combat' || state.phase === 'dead')) {
    drawCombat(ctx, cssW, cssH, state, {
      simMs: simNowMs(),
      realMs: now,
      popups,
      logLines,
      beatGrades: judge !== null ? judge.beats : [],
      fx: combatFx,
      pressed: pressedAction,
    });
    if (state.phase === 'dead') drawEndOverlay(ctx, cssW, cssH, state);
  } else {
    drawExplore(ctx, cssW, cssH, state, { feed: feed.map((f) => f.text), seed, realMs: now, padDir: pad?.dir ?? null });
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
