// 4페이즈 던전 붕괴. 전투 중에도 시간은 흐른다.
// 1페이즈는 탐험 시간(탈출구 없음), 2페이즈 중반에 첫 탈출구가 열리고, 페이즈가 넘어갈 때 바깥쪽 방부터 무너진다.
// 마지막 페이즈가 끝날 때 남아 있으면 사망.
import {
  COLLAPSE_DAMAGE_INTERVAL,
  COLLAPSE_DAMAGE_PCT,
  COLLAPSE_ROOMS,
  COLLAPSE_WARN_TICKS,
  EXIT_COUNT,
  EXIT_HINT_JITTER,
  EXIT_MIN_DISTANCE,
  EXIT_OPEN_PCT,
  EXTRACT_NOISE_RADIUS,
  FIXED_EXIT_PHASE,
  FIXED_EXITS,
  PARTY_EXTRA_EXITS,
  EXTRACT_TICKS,
  MIN_STANDING_ROOMS,
  TICK_MS,
  TILE_FLOOR,
} from './constants';
import { hurtHero } from './combat';
import { createMonster } from './dungeon';
import { rngNext } from './rng';
import type { EventType, Exit, GameState, Hero, Phase, Room } from './types';
import { clamp, manhattan, pct } from './util';

// ---- 조회 ------------------------------------------------------------------

export function isCollapsedAt(state: GameState, x: number, y: number): boolean {
  return state.collapsed[y * state.width + x] === 1;
}

export function openExitAt(state: GameState, x: number, y: number): Exit | undefined {
  return state.exits.find((e) => e.open && e.x === x && e.y === y);
}

export function phaseRemainingTicks(state: GameState): number {
  return Math.max(0, state.phaseEndTick - state.tick);
}

export function isLastPhase(state: GameState): boolean {
  return state.phaseIdx >= state.phaseLengths.length - 1;
}

/** 탈출 충전에 걸리는 틱 (옵션 '탈출 충전 시간'·퍽 '탈출 전문가'로 줄어든다, 최대 -60%) */
export function extractTicks(h: Hero): number {
  return Math.max(30, Math.floor((EXTRACT_TICKS * (100 - Math.min(60, h.gear.extractPct ?? 0))) / 100));
}

// ---- 진행 ------------------------------------------------------------------

export function initPhases(state: GameState): void {
  state.phaseIdx = 0;
  state.phaseEndTick = state.phaseLengths[0];
  scheduleExits(state, 0);
  planNextCollapse(state);
  placeFixedExits(state);
}

/** 고정 탈출구 0~2개: 시작 방에서 멀리, 서로 다른 방에 숨겨 둔다 (아직 닫힘) */
function placeFixedExits(state: GameState): void {
  const count = randInt(state, FIXED_EXITS[0], FIXED_EXITS[1]);
  const h = state.hero;
  let candidates = state.rooms.filter((r) => !r.locked && !(h.x >= r.x && h.x < r.x + r.w && h.y >= r.y && h.y < r.y + r.h));
  const far = candidates.filter((r) => manhattan(r.x + Math.floor(r.w / 2), r.y + Math.floor(r.h / 2), h.x, h.y) >= EXIT_MIN_DISTANCE);
  if (far.length > 0) candidates = far;
  for (let k = 0; k < count && candidates.length > 0; k++) {
    const room = candidates.splice(randInt(state, 0, candidates.length - 1), 1)[0];
    const spot = freeSpot(state, room);
    if (spot === null) continue;
    state.exits.push({ id: state.nextExitId++, x: spot.x, y: spot.y, open: false, phaseIdx: -1, fixed: true, hintX: spot.x, hintY: spot.y });
  }
}

/** 방 안의 빈 바닥 (상자·탈출구·몬스터·영웅과 겹치지 않게) */
function freeSpot(state: GameState, room: Room): { x: number; y: number } | null {
  const h = state.hero;
  for (let tries = 0; tries < 20; tries++) {
    const x = randInt(state, room.x, room.x + room.w - 1);
    const y = randInt(state, room.y, room.y + room.h - 1);
    if (state.tiles[y * state.width + x] !== TILE_FLOOR) continue;
    if (state.containers.some((c) => c.x === x && c.y === y)) continue;
    if (state.exits.some((e) => e.x === x && e.y === y)) continue;
    if (state.monsters.some((m) => m.alive && m.x === x && m.y === y)) continue;
    if (x === h.x && y === h.y) continue;
    return { x, y };
  }
  return null;
}

/** 이번 페이즈 탈출구가 열릴 시점을 정한다 (phaseStart: 이번 페이즈가 시작한 틱) */
function scheduleExits(state: GameState, phaseStart: number): void {
  const pctAt = EXIT_OPEN_PCT[state.phaseIdx] ?? 0;
  state.nextExitTick = pctAt < 0 ? -1 : phaseStart + Math.floor((state.phaseLengths[state.phaseIdx] * pctAt) / 100);
}

/** 첫 탈출구가 열리는 틱 (아직 판 시작 전 안내용) */
export function firstExitTick(state: GameState): number {
  let start = 0;
  for (let i = 0; i < state.phaseLengths.length; i++) {
    const p = EXIT_OPEN_PCT[i] ?? 0;
    if (p >= 0) return start + Math.floor((state.phaseLengths[i] * p) / 100);
    start += state.phaseLengths[i];
  }
  return -1;
}

/** 매 틱 (탐험·전투 공통): 판 전체(페이즈·탈출구) + 지금 영웅(붕괴 피해) */
export function stepPhases(state: GameState): void {
  stepPhasesWorld(state);
  if (phaseOf(state) === 'dead') return;
  stepPhasesHero(state);
}

/** 판 전체: 경고, 페이즈 넘김(방 붕괴·탈출구 닫기), 탈출구 열기. 파티 플레이에서는 한 틱에 한 번 */
export function stepPhasesWorld(state: GameState): void {
  const remaining = state.phaseEndTick - state.tick;
  if (remaining === COLLAPSE_WARN_TICKS) {
    if (isLastPhase(state)) {
      log(state, 'collapse', '30초 뒤 던전이 완전히 무너진다! 탈출구로 가라');
    } else {
      const names = state.rooms.filter((r) => r.collapseNext).map((r) => `방 ${r.id + 1}`);
      if (names.length > 0) log(state, 'collapse', `30초 뒤 붕괴: ${names.join(', ')}`);
    }
  }
  if (remaining <= 0 && !state.collapsedAll) advancePhase(state);
  if (state.collapsedAll) {
    // 혼자 하는 판은 바로 사망 처리 (파티는 영웅마다 stepPhasesHero에서)
    if (state.party === null) stepPhasesHero(state);
    return;
  }
  if (state.nextExitTick >= 0 && state.tick >= state.nextExitTick) {
    state.nextExitTick = -1;
    spawnExits(state);
  }
}

/** 지금 영웅: 닫힌 탈출구의 충전 취소, 무너진 곳 피해, 완전 붕괴 시 사망 */
export function stepPhasesHero(state: GameState): void {
  if (phaseOf(state) === 'dead' || phaseOf(state) === 'escaped') return;
  if (state.collapsedAll) {
    state.phase = 'dead';
    state.endReason = '던전이 완전히 무너졌다';
    log(state, 'dead', '던전이 완전히 무너졌다… 모든 장비를 잃었다');
    return;
  }
  if (state.extract !== null) {
    const ex = state.exits.find((e) => e.id === state.extract?.exitId);
    if (ex === undefined || !ex.open) {
      state.extract = null;
      log(state, 'extract', '탈출구가 닫혔다: 탈출 준비 취소');
    }
  }
  if (phaseOf(state) === 'downed') return;
  const h = state.hero;
  if (isCollapsedAt(state, h.x, h.y) && state.tick % COLLAPSE_DAMAGE_INTERVAL === 0) {
    const dmg = Math.max(1, pct(pct(h.maxHp, COLLAPSE_DAMAGE_PCT), 100 - (h.mods?.collapseResistPct ?? 0)));
    log(state, 'collapse', `무너지는 돌에 맞았다: 피해 ${dmg}`);
    hurtHero(state, dmg, '무너진 던전에 깔렸다');
  }
}

function advancePhase(state: GameState): void {
  for (const e of state.exits) if (e.open && e.phaseIdx === state.phaseIdx) e.open = false;
  if (isLastPhase(state)) {
    state.collapsedAll = true;
    return;
  }
  const falling = state.rooms.filter((r) => r.collapseNext);
  for (const r of falling) collapseRoom(state, r);
  if (falling.length > 0) log(state, 'collapse', `붕괴: ${falling.map((r) => `방 ${r.id + 1}`).join(', ')}이 무너졌다`);
  const phaseStart = state.phaseEndTick;
  state.phaseIdx++;
  state.phaseEndTick += state.phaseLengths[state.phaseIdx];
  const pctAt = EXIT_OPEN_PCT[state.phaseIdx] ?? 0;
  const note = pctAt > 0 ? ` · ${Math.round((state.phaseLengths[state.phaseIdx] * pctAt * TICK_MS) / 100 / 1000)}초 뒤 탈출구가 열린다` : '';
  log(state, 'phase', `페이즈 ${state.phaseIdx + 1}/${state.phaseLengths.length} 시작${note}`);
  // 숨은 고정 탈출구가 열린다 (무너진 방에 있던 것은 그대로 막힘)
  if (state.phaseIdx === FIXED_EXIT_PHASE) {
    for (const e of state.exits) if (e.fixed && !isCollapsedAt(state, e.x, e.y)) e.open = true;
  }
  scheduleExits(state, phaseStart);
  planNextCollapse(state);
}

function collapseRoom(state: GameState, r: Room): void {
  r.collapsed = true;
  r.collapseNext = false;
  for (let y = r.y; y < r.y + r.h; y++) {
    for (let x = r.x; x < r.x + r.w; x++) state.collapsed[y * state.width + x] = 1;
  }
  // 무너진 방의 고정 탈출구는 막힌다
  for (const e of state.exits) if (e.fixed && e.x >= r.x && e.x < r.x + r.w && e.y >= r.y && e.y < r.y + r.h) e.open = false;
  // 무너진 방에 있던 몬스터는 깔린다 (지금 싸우는 상대는 제외)
  const enc = state.encounter;
  const fighting = enc === null ? [] : [enc.leaderId, ...enc.followerIds];
  for (const m of state.monsters) {
    if (!m.alive || fighting.includes(m.id)) continue;
    if (m.x >= r.x && m.x < r.x + r.w && m.y >= r.y && m.y < r.y + r.h) m.alive = false;
  }
}

/** 다음 페이즈 전환 때 무너질 방: 서 있는 방 중 지도 중심에서 가장 먼 방부터 */
function planNextCollapse(state: GameState): void {
  for (const r of state.rooms) r.collapseNext = false;
  if (state.phaseIdx >= COLLAPSE_ROOMS.length) return;
  const standing = state.rooms.filter((r) => !r.collapsed);
  const n = Math.min(COLLAPSE_ROOMS[state.phaseIdx], standing.length - MIN_STANDING_ROOMS);
  if (n <= 0) return;
  const cx = Math.floor(state.width / 2);
  const cy = Math.floor(state.height / 2);
  const far = (r: Room): number => manhattan(r.x + Math.floor(r.w / 2), r.y + Math.floor(r.h / 2), cx, cy);
  standing.sort((a, b) => far(b) - far(a) || a.id - b.id);
  for (const r of standing.slice(0, n)) r.collapseNext = true;
}

/** 이번 페이즈의 탈출구: 무너지지 않을 방 중 가급적 멀리 있는 곳에 (페이즈별 개수는 EXIT_COUNT) */
function spawnExits(state: GameState): void {
  const h = state.hero;
  const [lo, hi] = EXIT_COUNT[state.phaseIdx] ?? [1, 2];
  // 파티 판은 열릴 때마다 1~2개 더
  const count = randInt(state, lo, hi) + (state.party !== null ? randInt(state, PARTY_EXTRA_EXITS[0], PARTY_EXTRA_EXITS[1]) : 0);
  if (count <= 0) return;
  let candidates = state.rooms.filter((r) => !r.collapsed && !r.collapseNext && !r.locked);
  const far = candidates.filter((r) => manhattan(r.x + Math.floor(r.w / 2), r.y + Math.floor(r.h / 2), h.x, h.y) >= EXIT_MIN_DISTANCE);
  if (far.length > 0) candidates = far;
  let made = 0;
  // 은신처 지도 탁자: 힌트가 덜 어긋난다
  const jitter = Math.max(0, EXIT_HINT_JITTER - (state.mapTable ?? 0));
  // 지난 페이즈에 닫힌 탈출구 자리는 다시 쓸 수 있다
  state.exits = state.exits.filter((e) => e.open || e.fixed);
  for (let k = 0; k < count && candidates.length > 0; k++) {
    const room = candidates.splice(randInt(state, 0, candidates.length - 1), 1)[0];
    const spot = freeSpot(state, room);
    if (spot === null) continue;
    state.exits.push({
      id: state.nextExitId++,
      x: spot.x,
      y: spot.y,
      open: true,
      phaseIdx: state.phaseIdx,
      fixed: false,
      hintX: clamp(spot.x + randInt(state, -jitter, jitter), 0, state.width - 1),
      hintY: clamp(spot.y + randInt(state, -jitter, jitter), 0, state.height - 1),
    });
    made++;
  }
  if (made > 0) log(state, 'exit', `탈출구 ${made}개가 열렸다 (지도에 대략 표시, 이번 페이즈 동안만)`);
}

// ---- 탈출 ------------------------------------------------------------------

/** 탐험 중 매 틱: 열린 탈출구 위에 서 있으면 충전, 벗어나면 취소. 전투 중에는 멈춰 있다 */
export function updateExtraction(state: GameState): void {
  const h = state.hero;
  const exit = openExitAt(state, h.x, h.y);
  if (state.extract !== null && (exit === undefined || exit.id !== state.extract.exitId)) {
    state.extract = null;
    log(state, 'extract', '탈출 준비 취소 (탈출구를 벗어남)');
  }
  if (exit === undefined) return;
  if (state.extract === null) {
    startExtraction(state, exit);
    return;
  }
  state.extract.progress++;
  if (state.extract.progress >= extractTicks(h)) {
    state.phase = 'escaped';
    state.endReason = '탈출 성공';
    state.extract = null;
    log(state, 'escaped', '탈출 성공!');
  }
}

function startExtraction(state: GameState, exit: Exit): void {
  const h = state.hero;
  state.extract = { exitId: exit.id, progress: 0 };
  // 탈출을 시작하면 소리가 퍼져 주변 몬스터가 깨어난다
  let woke = 0;
  for (const m of state.monsters) {
    if (!m.alive || m.active) continue;
    if (manhattan(m.x, m.y, h.x, h.y) > EXTRACT_NOISE_RADIUS) continue;
    m.active = true;
    woke++;
  }
  log(state, 'extract', `탈출 준비 시작: ${(extractTicks(h) * TICK_MS) / 1000}초 동안 이 자리를 지켜라${woke > 0 ? ` · 소리에 ${woke}마리가 깨어났다` : ''}`);
  if (!state.stalkerSpawned) spawnStalker(state);
}

/** 플레이어에게서 가장 먼, 무너지지 않은 방에서 추격자가 깨어난다 */
function spawnStalker(state: GameState): void {
  const h = state.hero;
  const rooms = state.rooms
    .filter((r) => !r.collapsed && !r.locked)
    .map((r) => ({ r, cx: r.x + Math.floor(r.w / 2), cy: r.y + Math.floor(r.h / 2) }))
    .sort((a, b) => manhattan(b.cx, b.cy, h.x, h.y) - manhattan(a.cx, a.cy, h.x, h.y) || a.r.id - b.r.id);
  for (const { r, cx, cy } of rooms) {
    if (cx === h.x && cy === h.y) continue;
    if (state.monsters.some((m) => m.alive && m.x === cx && m.y === cy)) continue;
    const m = createMonster(state.monsters.length, 'stalker', cx, cy, r.id, state.difficulty === 'nightmare' ? 'elite' : 'normal');
    m.active = true;
    state.monsters.push(m);
    state.stalkerSpawned = true;
    log(state, 'extract', '어딘가에서 추격자가 깨어났다… 빠르게 다가온다');
    return;
  }
}

// ---- 내부 ------------------------------------------------------------------

function phaseOf(state: GameState): Phase {
  return state.phase;
}

function randInt(state: GameState, lo: number, hi: number): number {
  return lo + Math.floor(rngNext(state) * (hi - lo + 1));
}

function log(state: GameState, type: EventType, text: string): void {
  state.events.push({ type, text });
}
