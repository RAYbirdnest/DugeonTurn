// 4페이즈 저주의 안개 (원형 자기장). 전투 중에도 시간은 흐른다.
// 1페이즈는 탐험 시간(탈출구 없음), 2페이즈 초반에 첫 탈출구가 열리고, 페이즈가 진행될수록 원형 안개가 중심으로 좁혀 온다.
// 고정 탈출구를 제외한 랜덤 탈출구는 항상 저주의 안개 안쪽(안전 구역)에서만 생성된다.
// 마지막 페이즈가 끝날 때 남아 있으면 사망.
import {
  COLLAPSE_WARN_TICKS,
  EXIT_COUNT,
  EXIT_HINT_JITTER,
  EXIT_MIN_DISTANCE,
  EXIT_OPEN_PCT,
  EXTRACT_NOISE_RADIUS,
  EXTRACT_TICKS,
  FIXED_EXIT_PHASE,
  FIXED_EXITS,
  FOG_DAMAGE_INTERVAL,
  FOG_DAMAGE_PCT,
  FOG_RADIUS_PCT,
  FOG_SHRINK_START_PCT,
  PARTY_EXTRA_EXITS,
  TICK_MS,
  TILE_FLOOR,
} from './constants';
import { addTrainXp } from './camp';
import { hurtHero } from './combat';
import { createMonster } from './dungeon';
import { toughen } from './floors';
import { plainGround } from './ground';
import { heroAt } from './heroes';
import { anyHero, has } from './pacts';
import { rngNext } from './rng';
import type { CombatFx, EventType, Exit, FogState, GameState, Hero, Phase, Room } from './types';
import { clamp, manhattan, pct } from './util';

// ---- 정수 기하 도우미 (결정론 유지: Math.sqrt/pow 미사용) ------------------------

/** 정수 제곱근 (올림) */
function isqrtCeil(n: number): number {
  if (n <= 0) return 0;
  let lo = 1;
  let hi = n;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (mid * mid >= n) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/** (cx, cy)에서 맵 네 모서리까지 가장 먼 거리 × 10 (여유 2타일 포함) */
function maxRadius10(w: number, h: number, cx: number, cy: number): number {
  const dx = Math.max(cx, w - 1 - cx);
  const dy = Math.max(cy, h - 1 - cy);
  return isqrtCeil((dx * dx + dy * dy) * 100) + 20;
}

/** 초기(로비·결투장용) 안전 구역: 맵 전체를 덮는다 */
export function emptyFog(w: number, h: number): FogState {
  const cx = Math.floor(w / 2);
  const cy = Math.floor(h / 2);
  const r10 = maxRadius10(w, h, cx, cy);
  return { cx, cy, radius10: r10, target10: r10, start10: r10, shrinking: false };
}

// ---- 조회 ------------------------------------------------------------------

/** (x, y)가 현재 저주의 안개 바깥(피해 구역)인지 */
export function isInFog(state: GameState, x: number, y: number): boolean {
  const f = state.fog;
  if (f === undefined || state.rival !== null) return false;
  if (f.radius10 <= 0) return true;
  const dx = x - f.cx;
  const dy = y - f.cy;
  return (dx * dx + dy * dy) * 100 > f.radius10 * f.radius10;
}

/** (x, y)가 이번 페이즈 축소 목표 원 바깥인지 */
export function isInNextFog(state: GameState, x: number, y: number): boolean {
  const f = state.fog;
  if (f === undefined || state.rival !== null) return false;
  if (f.target10 <= 0) return true;
  const dx = x - f.cx;
  const dy = y - f.cy;
  return (dx * dx + dy * dy) * 100 > f.target10 * f.target10;
}

/** 구 붕괴 타일 조회 (지형 붕괴는 삭제되어 0 유지) */
export function isCollapsedAt(state: GameState, x: number, y: number): boolean {
  return state.collapsed[y * state.width + x] === 1;
}

export function openExitAt(state: GameState, x: number, y: number): Exit | undefined {
  return state.exits.find((e) => e.open && e.x === x && e.y === y);
}

export function phaseRemainingTicks(state: GameState): number {
  return Math.max(0, state.phaseEndTick - state.tick);
}

/** 다음 탈출구까지 남은 틱 (v9.7). 0: 아는 탈출구가 열려 있다, -1: 더는 열리지 않는다. 숨은 탈출구는 찾은 뒤에만 센다 */
export function ticksToExit(state: GameState): number {
  const known = state.exits.filter((e) => !e.fixed || state.explored[e.y * state.width + e.x] !== 0);
  if (known.some((e) => e.open)) return 0;
  if (state.collapsedAll) return -1;
  if (state.nextExitTick >= 0) return Math.max(0, state.nextExitTick - state.tick);
  if (known.length > 0 && state.phaseIdx < FIXED_EXIT_PHASE) return phaseRemainingTicks(state);
  let at = state.phaseEndTick;
  for (let i = state.phaseIdx + 1; i < state.phaseLengths.length; i++) {
    const p = EXIT_OPEN_PCT[i] ?? 0;
    if (p >= 0) return Math.max(0, at + Math.floor((state.phaseLengths[i] * p) / 100) - state.tick);
    at += state.phaseLengths[i];
  }
  return -1;
}

export function isLastPhase(state: GameState): boolean {
  return state.phaseIdx >= state.phaseLengths.length - 1;
}

/** 탈출 충전에 걸리는 틱 (옵션 '탈출 충전 시간'·퍽 '탈출 전문가'로 줄어든다, 최대 -60%) */
export function extractTicks(h: Hero): number {
  const base = Math.max(30, Math.floor((EXTRACT_TICKS * (100 - Math.min(60, h.gear.extractPct ?? 0))) / 100));
  // 탐욕(v1.3): 탈출 준비 시간 +
  const greed = h.mods?.greedExtractPct ?? 0;
  return greed > 0 ? Math.floor((base * (100 + greed)) / 100) : base;
}

// ---- 진행 ------------------------------------------------------------------

export function initPhases(state: GameState): void {
  state.phaseIdx = 0;
  // 층을 옮기면 그때부터 다시 센다
  state.phaseEndTick = state.tick + state.phaseLengths[0];
  initFogZone(state);
  scheduleExits(state, state.tick);
  placeFixedExits(state);
}

/** 저주의 안개 중심을 안쪽 방들 중 하나에서 결정적으로 고른다 */
function initFogZone(state: GameState): void {
  const mx = Math.floor(state.width / 2);
  const my = Math.floor(state.height / 2);
  const openRooms = state.rooms.filter((r) => !r.locked);
  const pool = openRooms.length > 0 ? openRooms : state.rooms;
  const sorted = [...pool].sort((a, b) => {
    const da = manhattan(a.x + Math.floor(a.w / 2), a.y + Math.floor(a.h / 2), mx, my);
    const db = manhattan(b.x + Math.floor(b.w / 2), b.y + Math.floor(b.h / 2), mx, my);
    return da - db || a.id - b.id;
  });
  const pickCount = Math.max(1, Math.min(6, Math.ceil(sorted.length / 3)));
  const centerRoom = sorted[randInt(state, 0, pickCount - 1)];
  const cx = centerRoom.x + Math.floor(centerRoom.w / 2);
  const cy = centerRoom.y + Math.floor(centerRoom.h / 2);
  const full10 = maxRadius10(state.width, state.height, cx, cy);
  const target10 = pct(full10, FOG_RADIUS_PCT[0] ?? 66);
  state.fog = { cx, cy, radius10: full10, target10, start10: full10, shrinking: false };
}

/** 고정 탈출구 0~2개: 시작 방에서 멀리, 서로 다른 방에 숨겨 둔다 (아직 닫힘 · 안개 위치와 무관) */
function placeFixedExits(state: GameState): void {
  const count = randInt(state, FIXED_EXITS[0], FIXED_EXITS[1]);
  const h = state.hero;
  let candidates = state.rooms.filter((r) => !r.locked && !(h.x >= r.x && h.x < r.x + r.w && h.y >= r.y && h.y < r.y + r.h));
  const far = candidates.filter((r) => manhattan(r.x + Math.floor(r.w / 2), r.y + Math.floor(r.h / 2), h.x, h.y) >= EXIT_MIN_DISTANCE);
  if (far.length > 0) candidates = far;
  for (let k = 0; k < count && candidates.length > 0; k++) {
    const room = candidates.splice(randInt(state, 0, candidates.length - 1), 1)[0];
    const spot = freeSpot(state, room, false);
    if (spot === null) continue;
    state.exits.push({ id: state.nextExitId++, x: spot.x, y: spot.y, open: false, phaseIdx: -1, fixed: true, hintX: spot.x, hintY: spot.y });
  }
}

/** 방 안의 빈 바닥 (상자·탈출구·몬스터·영웅과 겹치지 않게). insideFog=true면 현재 안개 안쪽 칸만 */
function freeSpot(state: GameState, room: Room, insideFog: boolean): { x: number; y: number } | null {
  const h = state.hero;
  const okTile = (x: number, y: number): boolean => {
    if (state.tiles[y * state.width + x] !== TILE_FLOOR || !plainGround(state, x, y)) return false;
    if (insideFog && isInFog(state, x, y)) return false;
    if (state.containers.some((c) => c.x === x && c.y === y)) return false;
    if (state.exits.some((e) => e.x === x && e.y === y)) return false;
    if (state.monsters.some((m) => m.alive && m.x === x && m.y === y)) return false;
    if ((x === h.x && y === h.y) || heroAt(state, x, y)) return false;
    return true;
  };
  for (let tries = 0; tries < 24; tries++) {
    const x = randInt(state, room.x, room.x + room.w - 1);
    const y = randInt(state, room.y, room.y + room.h - 1);
    if (okTile(x, y)) return { x, y };
  }
  for (let y = room.y; y < room.y + room.h; y++) {
    for (let x = room.x; x < room.x + room.w; x++) if (okTile(x, y)) return { x, y };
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

/** 판 전체: 안개 축소, 경고, 페이즈 넘김, 탈출구 열기. 파티 플레이에서는 한 틱에 한 번 */
export function stepPhasesWorld(state: GameState): void {
  if (state.lesson === true) return;
  // 맹약 「빠른 심장」: 안개의 시계가 30% 빨리 간다 (탈출구도 그만큼 일찍 열린다)
  const rush = state.tick % 10 < 3 && !state.collapsedAll && anyHero(state, (h) => has(h, 'haste'));
  if (rush) {
    state.phaseEndTick--;
    if (state.nextExitTick > 0) state.nextExitTick--;
  }
  const remaining = state.phaseEndTick - state.tick;
  const phaseLen = state.phaseLengths[state.phaseIdx] ?? 1;
  const elapsed = phaseLen - remaining;
  const shrinkStart = pct(phaseLen, FOG_SHRINK_START_PCT);
  const f = state.fog;

  if (f !== undefined && !state.collapsedAll && elapsed >= shrinkStart) {
    if (!f.shrinking) {
      f.shrinking = true;
      log(state, 'collapse', isLastPhase(state) ? '저주의 안개가 마지막으로 조여 온다! 지금 탈출하라' : '저주의 안개가 좁혀 오기 시작했다!');
    }
    // 파티 동기화 부하를 줄이기 위해 5틱(0.5초)마다 반경을 갱신한다
    const shrinkSpan = Math.max(1, phaseLen - shrinkStart);
    const prog = clamp(elapsed - shrinkStart, 0, shrinkSpan);
    if (prog % 5 === 0 || remaining <= 0) {
      f.radius10 = f.start10 - Math.floor(((f.start10 - f.target10) * prog) / shrinkSpan);
    }
  }

  if (remaining === COLLAPSE_WARN_TICKS || (rush && remaining === COLLAPSE_WARN_TICKS - 1)) {
    if (isLastPhase(state)) {
      log(state, 'collapse', '30초 뒤 저주의 안개가 던전을 완전히 삼킨다! 탈출구로 가라');
    } else {
      log(state, 'collapse', '30초 뒤 저주의 안개가 다음 구역까지 좁혀진다');
    }
  }
  if (remaining <= 0 && !state.collapsedAll) advancePhase(state);
  if (state.collapsedAll) {
    // 혼자 하는 판은 바로 사망 처리 (파티는 영웅마다 stepPhasesHero에서)
    if (state.squad === null) stepPhasesHero(state);
    return;
  }
  if (state.nextExitTick >= 0 && state.tick >= state.nextExitTick) {
    state.nextExitTick = -1;
    spawnExits(state);
  }
}

/** 지금 영웅: 닫힌 탈출구의 충전 취소, 저주의 안개 지속 피해, 완전 잠식 시 사망 */
export function stepPhasesHero(state: GameState): void {
  if (phaseOf(state) === 'dead' || phaseOf(state) === 'escaped') return;
  if (state.collapsedAll) {
    state.phase = 'dead';
    state.endReason = '저주의 안개에 완전히 삼켜졌다';
    log(state, 'dead', '저주의 안개가 던전을 완전히 삼켰다… 모든 장비를 잃었다');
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
  if (isInFog(state, h.x, h.y) && state.tick % FOG_DAMAGE_INTERVAL === 0) {
    const basePct = FOG_DAMAGE_PCT[Math.min(FOG_DAMAGE_PCT.length - 1, state.phaseIdx)] ?? 4;
    const dmg = Math.max(1, pct(pct(h.maxHp, basePct), 100 - (h.mods?.collapseResistPct ?? 0)));
    log(state, 'collapse', `저주의 안개: 피해 ${dmg}`, { target: 'hero', kind: 'hit', amount: dmg, label: '저주의 안개' });
    hurtHero(state, dmg, '저주의 안개에 삼켜졌다');
  }
}

function advancePhase(state: GameState): void {
  for (const e of state.exits) if (e.open && e.phaseIdx === state.phaseIdx) e.open = false;
  if (isLastPhase(state)) {
    if (state.fog !== undefined) {
      state.fog.radius10 = 0;
      state.fog.target10 = 0;
      state.fog.shrinking = false;
    }
    state.collapsedAll = true;
    return;
  }
  const phaseStart = state.phaseEndTick;
  state.phaseIdx++;
  state.phaseEndTick += state.phaseLengths[state.phaseIdx];
  const f = state.fog;
  if (f !== undefined) {
    const full10 = maxRadius10(state.width, state.height, f.cx, f.cy);
    f.radius10 = f.target10;
    f.start10 = f.target10;
    f.target10 = pct(full10, FOG_RADIUS_PCT[state.phaseIdx] ?? 0);
    f.shrinking = false;
  }
  const pctAt = EXIT_OPEN_PCT[state.phaseIdx] ?? 0;
  const note = pctAt > 0 ? ` · ${Math.round((state.phaseLengths[state.phaseIdx] * pctAt * TICK_MS) / 100 / 1000)}초 뒤 탈출구가 열린다` : '';
  log(state, 'phase', `안개 ${state.phaseIdx + 1}단계 (모두 ${state.phaseLengths.length}단계)${note}`);
  // 숨은 고정 탈출구가 열린다
  if (state.phaseIdx === FIXED_EXIT_PHASE) {
    for (const e of state.exits) if (e.fixed) e.open = true;
  }
  scheduleExits(state, phaseStart);
}

/** 방 안에 현재 저주의 안개 안쪽(안전 구역) 바닥이 하나라도 있는지 */
function roomHasSafeTile(state: GameState, r: Room, nextOnly: boolean): boolean {
  for (let y = r.y; y < r.y + r.h; y++) {
    for (let x = r.x; x < r.x + r.w; x++) {
      if (state.tiles[y * state.width + x] !== TILE_FLOOR) continue;
      if (isInFog(state, x, y)) continue;
      if (nextOnly && isInNextFog(state, x, y)) continue;
      return true;
    }
  }
  return false;
}

/** 최후의 수단: 방 밖 복도라도 현재 저주의 안개 안쪽의 빈 바닥 칸을 찾는다 */
function fallbackSafeTile(state: GameState): { x: number; y: number } | null {
  const h = state.hero;
  const f = state.fog;
  const list: { x: number; y: number; d: number }[] = [];
  for (let y = 1; y < state.height - 1; y++) {
    for (let x = 1; x < state.width - 1; x++) {
      if (state.tiles[y * state.width + x] !== TILE_FLOOR || !plainGround(state, x, y)) continue;
      if (isInFog(state, x, y)) continue;
      if (state.containers.some((c) => c.x === x && c.y === y)) continue;
      if (state.exits.some((e) => e.x === x && e.y === y)) continue;
      if (x === h.x && y === h.y) continue;
      const d = f !== undefined ? manhattan(x, y, f.cx, f.cy) : 0;
      list.push({ x, y, d });
    }
  }
  if (list.length === 0) return null;
  list.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x);
  const pick = list[randInt(state, 0, Math.min(list.length - 1, 20))];
  return { x: pick.x, y: pick.y };
}

/** 이번 페이즈의 랜덤 탈출구: 고정 탈출구 외에는 반드시 저주의 안개 안쪽에서만 생성된다 */
function spawnExits(state: GameState): void {
  const h = state.hero;
  const [lo, hi] = EXIT_COUNT[state.phaseIdx] ?? [1, 2];
  // 파티 판은 열릴 때마다 1~2개 더
  const count = randInt(state, lo, hi) + (state.squad !== null ? randInt(state, PARTY_EXTRA_EXITS[0], PARTY_EXTRA_EXITS[1]) : 0);
  if (count <= 0) return;
  const openRooms = state.rooms.filter((r) => !r.locked);
  const nextSafe = openRooms.filter((r) => roomHasSafeTile(state, r, true));
  const curSafe = openRooms.filter((r) => roomHasSafeTile(state, r, false));
  const baseSafe = nextSafe.length >= count ? nextSafe : curSafe;
  const farSafe = baseSafe.filter((r) => manhattan(r.x + Math.floor(r.w / 2), r.y + Math.floor(r.h / 2), h.x, h.y) >= EXIT_MIN_DISTANCE);
  const candidates = farSafe.length >= count ? [...farSafe] : [...baseSafe];
  let made = 0;
  // 은신처 지도 탁자 (Lv 1~5): 힌트 오차 축소 · Lv 5는 정확한 자리
  const mt = state.mapTable ?? 0;
  const jitter = mt >= 5 ? 0 : mt >= 3 ? Math.max(1, EXIT_HINT_JITTER - 2) : mt >= 1 ? Math.max(1, EXIT_HINT_JITTER - 1) : EXIT_HINT_JITTER;
  // 지난 페이즈에 닫힌 탈출구 자리는 다시 쓸 수 있다
  state.exits = state.exits.filter((e) => e.open || e.fixed);
  for (let k = 0; k < count; k++) {
    let spot: { x: number; y: number } | null = null;
    while (candidates.length > 0 && spot === null) {
      const room = candidates.splice(randInt(state, 0, candidates.length - 1), 1)[0];
      spot = freeSpot(state, room, true);
    }
    if (spot === null) spot = fallbackSafeTile(state);
    if (spot === null || isInFog(state, spot.x, spot.y)) continue;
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
  if (made > 0) log(state, 'exit', `탈출구 ${made}개가 열렸다 (안개 안쪽 · 지도에 대략 표시)`);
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
    addTrainXp(state, 'survival', 15);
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
    m.mood = undefined;
    woke++;
  }
  log(state, 'extract', `탈출 준비 시작: ${(extractTicks(h) * TICK_MS) / 1000}초 동안 이 자리를 지켜라${woke > 0 ? ` · 소리에 ${woke}마리가 깨어났다` : ''}`);
  if (!state.stalkerSpawned) spawnStalker(state);
}

/** 플레이어에게서 가장 먼 방에서 추격자가 깨어난다 */
function spawnStalker(state: GameState): void {
  const h = state.hero;
  const rooms = state.rooms
    .filter((r) => !r.locked)
    .map((r) => ({ r, cx: r.x + Math.floor(r.w / 2), cy: r.y + Math.floor(r.h / 2) }))
    .sort((a, b) => manhattan(b.cx, b.cy, h.x, h.y) - manhattan(a.cx, a.cy, h.x, h.y) || a.r.id - b.r.id);
  for (const { r, cx, cy } of rooms) {
    if (cx === h.x && cy === h.y) continue;
    if (state.monsters.some((m) => m.alive && m.x === cx && m.y === cy)) continue;
    const m = createMonster(state.monsters.length, 'stalker', cx, cy, r.id, state.difficulty === 'nightmare' ? 'elite' : 'normal');
    m.active = true;
    toughen(state, m);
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

function log(state: GameState, type: EventType, text: string, fx?: CombatFx): void {
  state.events.push(fx !== undefined ? { type, text, fx } : { type, text });
}
