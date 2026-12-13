// 입장할 때 던전을 채운다: 몬스터(등급·보스·네임드) · 보물상자(미믹·잠긴 방 상자) · 잠긴 방과 문 · 이벤트 자리.
// 방 배치(generateDungeon)와 따로 굴리는 난수를 써서, 로비에서 난이도를 바꿔도 방 모양은 그대로다.
import { CHEST_ROOM_PCT, isBlockingTile, LOCKED_ROOMS, MIMIC_PCT, NAMED_PCT, SITE_COUNT, TIER_WEIGHTS, TILE_DOOR, TILE_FLOOR } from './constants';
import { bossPoolFor, monsterPoolFor, namedPoolFor, type Difficulty, type MonsterKind, type MonsterTier } from './data';
import { createMonster } from './dungeon';
import { addChest } from './inventory';
import { createRng, type Rng } from './rng';
import type { GameState, Room, SiteKind } from './types';
import { manhattan } from './util';

const SITE_POOL: readonly SiteKind[] = ['altar', 'fountain', 'rubble', 'strongbox', 'prisoner', 'runes', 'campfire', 'shrine', 'fallen', 'cache', 'mirror'];

function center(r: Room): { x: number; y: number } {
  return { x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) };
}

function rollTier(rng: Rng, diff: Difficulty, min: MonsterTier = 'normal'): MonsterTier {
  const [n, e] = TIER_WEIGHTS[diff];
  const r = rng.int(0, 99);
  let t: MonsterTier = r < n ? 'normal' : r < n + e ? 'elite' : 'nightmare';
  if (min === 'elite' && t === 'normal') t = 'elite';
  return t;
}

/** 방 바로 바깥에서 방으로 들어오는 바닥 칸 (문이 될 자리) */
function entrances(state: GameState, r: Room): number[] {
  const out: number[] = [];
  const W = state.width;
  const inRoom = (x: number, y: number): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  for (let y = r.y - 1; y <= r.y + r.h; y++) {
    for (let x = r.x - 1; x <= r.x + r.w; x++) {
      if (x < 0 || y < 0 || x >= W || y >= state.height || inRoom(x, y)) continue;
      if (state.tiles[y * W + x] !== TILE_FLOOR) continue;
      const touches = inRoom(x + 1, y) || inRoom(x - 1, y) || inRoom(x, y + 1) || inRoom(x, y - 1);
      if (touches) out.push(y * W + x);
    }
  }
  return out;
}

/** 시작 자리에서 막히지 않은 길로 닿는 칸 */
function reachable(state: GameState, sx: number, sy: number): Uint8Array {
  const W = state.width;
  const seen = new Uint8Array(W * state.height);
  const q = new Int32Array(W * state.height);
  let h = 0;
  let t = 0;
  seen[sy * W + sx] = 1;
  q[t++] = sy * W + sx;
  while (h < t) {
    const c = q[h++];
    const cx = c % W;
    const cy = (c / W) | 0;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= state.height) continue;
      const ni = ny * W + nx;
      if (seen[ni] === 1 || isBlockingTile(state.tiles[ni])) continue;
      seen[ni] = 1;
      q[t++] = ni;
    }
  }
  return seen;
}

/** 잠긴 방 문을 달아 본다. 다른 방이 하나라도 끊기면 되돌린다 */
function tryLock(state: GameState, r: Room): boolean {
  const doors = entrances(state, r);
  if (doors.length === 0 || doors.length > 6) return false;
  for (const i of doors) state.tiles[i] = TILE_DOOR;
  const seen = reachable(state, state.hero.x, state.hero.y);
  const ok = state.rooms.every((o) => {
    if (o.id === r.id || o.locked) return true;
    const c = center(o);
    return seen[c.y * state.width + c.x] === 1;
  });
  if (!ok) {
    for (const i of doors) state.tiles[i] = TILE_FLOOR;
    return false;
  }
  r.locked = true;
  return true;
}

export function populateDungeon(state: GameState): void {
  const rng = createRng((state.seed ^ 0x5bd1e995) >>> 0);
  const diff = state.difficulty;
  const monPool = monsterPoolFor(state.dungeonTheme);
  const bossPool = bossPoolFor(state.dungeonTheme);
  const namedPool = namedPoolFor(state.dungeonTheme);
  const h = state.hero;
  const startId = state.roomOf[h.y * state.width + h.x];
  const sc = startId >= 0 ? center(state.rooms[startId]) : { x: h.x, y: h.y };
  const others = state.rooms.filter((r) => r.id !== startId);
  // 보스방: 시작 방에서 가장 먼 방
  const bossRoom = [...others].sort((a, b) => manhattan(center(b).x, center(b).y, sc.x, sc.y) - manhattan(center(a).x, center(a).y, sc.x, sc.y) || a.id - b.id)[0];

  // 잠긴 방 (다른 방으로 가는 길을 끊지 않는 방만)
  const lockCands = others.filter((r) => r !== bossRoom);
  for (let i = lockCands.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [lockCands[i], lockCands[j]] = [lockCands[j], lockCands[i]];
  }
  let locked = 0;
  for (const r of lockCands) {
    if (locked >= LOCKED_ROOMS[diff]) break;
    if (tryLock(state, r)) locked++;
  }

  const taken = new Set<number>();
  taken.add(h.y * state.width + h.x);
  const spot = (r: Room, inner: boolean): { x: number; y: number } | null => {
    for (let tries = 0; tries < 30; tries++) {
      const m = inner && r.w > 2 && r.h > 2 ? 1 : 0;
      const x = rng.int(r.x + m, r.x + r.w - 1 - m);
      const y = rng.int(r.y + m, r.y + r.h - 1 - m);
      const i = y * state.width + x;
      if (state.tiles[i] !== TILE_FLOOR || taken.has(i)) continue;
      taken.add(i);
      return { x, y };
    }
    return null;
  };
  const addMon = (kind: MonsterKind, r: Room, tier: MonsterTier, at?: { x: number; y: number }): void => {
    const p = at ?? spot(r, true);
    if (p === null) return;
    taken.add(p.y * state.width + p.x);
    state.monsters.push(createMonster(state.monsters.length, kind, p.x, p.y, r.id, tier, true));
  };

  // 네임드 (모든 난이도에서 낮은 확률로 1마리, 엘리트 이상)
  const plain = others.filter((r) => r !== bossRoom && !r.locked);
  const namedRoom = rng.int(0, 99) < NAMED_PCT[diff] && plain.length > 0 ? plain[rng.int(0, plain.length - 1)] : null;

  for (const room of others) {
    if (room === bossRoom) {
      const c = center(room);
      const i = c.y * state.width + c.x;
      const at = state.tiles[i] === TILE_FLOOR && !taken.has(i) ? c : undefined;
      // 나이트메어: 보스도 나이트메어 등급, 호위 2~3 (2026-12-13 QA)
      addMon(rng.pick(bossPool), room, diff === 'nightmare' ? 'nightmare' : 'normal', at);
      // 보스 호위: 나이트메어 2 · 일반 1 (2026-12-13 QA 3차: 살짝 너프, 예전 2~3 · 1~2)
      const guards = diff === 'nightmare' ? 2 : 1;
      for (let n = 0; n < guards; n++) addMon(rng.pick(monPool), room, rollTier(rng, diff));
    } else if (room.locked) {
      // 잠긴 방: 엘리트 이상 수비대 + 좋은 상자
      const n = rng.int(2, 3);
      for (let k = 0; k < n; k++) addMon(rng.pick(monPool), room, rollTier(rng, diff, 'elite'));
    } else {
      const n = diff === 'nightmare' ? rng.int(2, 3) : rng.int(1, 3);
      for (let k = 0; k < n; k++) addMon(rng.pick(monPool), room, rollTier(rng, diff));
      if (room === namedRoom) addMon(rng.pick(namedPool), room, diff === 'nightmare' && rng.int(0, 99) < 40 ? 'nightmare' : 'elite');
    }
    // 보물상자 (낮은 확률로 미믹). 잠긴 방에는 좋은 상자가 반드시 있다
    if (room.locked) {
      const p = spot(room, true);
      if (p !== null) addChest(state, p.x, p.y, { tier: 'vault' });
    } else if (rng.int(0, 99) < CHEST_ROOM_PCT) {
      const p = spot(room, false);
      if (p !== null) addChest(state, p.x, p.y, { mimic: room !== bossRoom && rng.int(0, 99) < MIMIC_PCT });
    }
  }

  // 이벤트 자리: 서로 다른 방, 가급적 서로 다른 종류
  const siteRooms = plain.filter((r) => r !== namedRoom);
  const pool: SiteKind[] = [...SITE_POOL];
  if (diff === 'nightmare') pool.push('demon');
  const want = SITE_COUNT[diff];
  for (let k = 0; k < want && siteRooms.length > 0; k++) {
    const room = siteRooms.splice(rng.int(0, siteRooms.length - 1), 1)[0];
    const p = spot(room, true);
    if (p === null) continue;
    const kind = pool.length > 0 ? pool.splice(rng.int(0, pool.length - 1), 1)[0] : rng.pick(SITE_POOL);
    state.sites.push({ id: state.sites.length + 1, kind, x: p.x, y: p.y, used: false });
  }
}
