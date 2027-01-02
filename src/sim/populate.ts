// 입장할 때 던전을 채운다: 몬스터(등급·보스·네임드) · 보물상자(미믹·잠긴 방 상자) · 잠긴 방과 문 · 이벤트 자리 · 고블린 상인.
// 방 배치(generateDungeon)와 따로 굴리는 난수를 써서, 로비에서 난이도를 바꿔도 방 모양은 그대로다.
import { DEEP_TIERS, deepRule, HUNT_FLOOR, HUNT_FROM } from './deep';
import { ROOM_KINDS } from './rooms';
import { CHEST_ROOM_PCT, isBlockingTile, LOCKED_ROOMS, MIMIC_PCT, NAMED_PCT, SITE_COUNT, TIER_WEIGHTS, TILE_DOOR, TILE_FLOOR } from './constants';
import { bossPoolFor, CLASSES, monsterPoolFor, MONSTERS, namedPoolFor, type Difficulty, type MonsterKind, type MonsterTier } from './data';
import { createMonster } from './dungeon';
import { grownPct, toughen } from './floors';
import { matesOf } from './heroes';
import { setMood } from './stealth';
import { addChest } from './inventory';
import { baseIdsWhere, isPlayableBase, itemValue, makeItem, rollItemOf, type LootCtx } from './items';
import { createRng, type Rng } from './rng';
import { elitePct, pickSquad, rollTrait, roomFoes, SQUADS } from './squads';
import type { GameState, GoblinOffer, Monster, Room, SiteKind } from './types';
import { manhattan } from './util';

const SITE_POOL: readonly SiteKind[] = [
  'altar',
  'fountain',
  'rubble',
  'strongbox',
  'prisoner',
  'runes',
  'campfire',
  'shrine',
  'fallen',
  'cache',
  'mirror',
  'bloodChalice',
  'alchemyLab',
  'ancientTablet',
  'fieldAnvil',
  'whisperWell',
  'thornAltar',
  'ghostChess',
  'frozenReliquary',
  'smugglerStash',
  'knightGrave',
];

function center(r: Room): { x: number; y: number } {
  return { x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) };
}

function rollTier(rng: Rng, diff: Difficulty, min: MonsterTier = 'normal', march = false): MonsterTier {
  const [n, e] = march ? DEEP_TIERS : TIER_WEIGHTS[diff];
  const r = rng.int(0, 99);
  let t: MonsterTier = r < n ? 'normal' : r < n + e ? 'elite' : 'nightmare';
  if (min === 'elite' && t === 'normal') t = 'elite';
  return t;
}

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

function rollGoblinOffers(state: GameState, rng: Rng): GoblinOffer[] {
  const offers: GoblinOffer[] = [];
  const ctx: LootCtx = {
    lootRng: (rng.int(1, 0x7fffffff) ^ 0x474f424c) >>> 0,
    nextItemId: state.nextItemId,
    phaseIdx: 1,
    difficulty: state.difficulty,
  };
  const cls = state.hero.classId;
  const isEquipSlot = (slot: string): boolean =>
    slot !== 'valuable' && slot !== 'consumable' && slot !== 'material' && slot !== 'pouch' && slot !== 'gold';
  const classEquipIds = baseIdsWhere((b) => isEquipSlot(b.slot) && isPlayableBase(b) && (b.classes === null || b.classes.includes(cls)));
  const allEquipIds = baseIdsWhere((b) => isEquipSlot(b.slot) && isPlayableBase(b));

  // 1. 회복 물약
  offers.push({ id: 1, item: makeItem(ctx, 'potion', 'common', 1), price: 25, sold: false });

  // 2. 녹슨 열쇠 또는 직업 투척 소모품
  const thr = CLASSES[cls].throwable;
  if (thr !== null && rng.int(0, 99) < 45) {
    offers.push({ id: 2, item: makeItem(ctx, thr, 'common', 2), price: 18, sold: false });
  } else {
    offers.push({ id: 2, item: makeItem(ctx, 'key', 'common', 1), price: 65, sold: false });
  }

  // 3~5. 최소 매우 희귀 이상 장비 3종 (일반: 매우 희귀 96% · 전설적 4% / 나이트메어: 유일한 10% · 전설적 20% · 매우 희귀 70% · 유물 미판매)
  const nm = state.difficulty === 'nightmare';
  for (let i = 0; i < 3; i++) {
    const roll = rng.int(0, 99);
    const rarity = nm
      ? roll < 10
        ? 'unique'
        : roll < 30
          ? 'legendary'
          : 'rare'
      : roll < 4
        ? 'legendary'
        : 'rare';
    const pool = i < 2 && classEquipIds.length > 0 ? classEquipIds : allEquipIds;
    const it = rollItemOf(ctx, pool, rarity);
    const price = Math.max(45, itemValue(it) * 2);
    offers.push({ id: 3 + i, item: it, price, sold: false });
  }

  state.nextItemId = ctx.nextItemId;
  return offers;
}

export function populateDungeon(state: GameState): void {
  const floor = state.floor;
  const mut = state.run?.mutator;
  // 깊은 악몽 (deep.ts)
  const march = deepRule(state, 8);
  const hunter = deepRule(state, 5) && (floor ?? 1) >= HUNT_FLOOR;
  const rng = createRng((state.seed ^ 0x5bd1e995 ^ Math.imul((floor ?? 1) - 1, 0x27d4eb2f)) >>> 0);
  const diff = state.difficulty;
  const monPool = monsterPoolFor(state.dungeonTheme);
  const bossPool = bossPoolFor(state.dungeonTheme);
  const namedPool = namedPoolFor(state.dungeonTheme);
  const h = state.hero;
  const startId = state.roomOf[h.y * state.width + h.x];
  const sc = startId >= 0 ? center(state.rooms[startId]) : { x: h.x, y: h.y };
  const others = state.rooms.filter((r) => r.id !== startId);
  const bossRoom = others.find((r) => r.arena === true) ?? [...others].sort((a, b) => manhattan(center(b).x, center(b).y, sc.x, sc.y) - manhattan(center(a).x, center(a).y, sc.x, sc.y) || a.id - b.id)[0];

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
  const addMon = (kind: MonsterKind, r: Room, tier: MonsterTier, at?: { x: number; y: number }, mates = 1): Monster | null => {
    const p = at ?? spot(r, true);
    if (p === null) return null;
    taken.add(p.y * state.width + p.x);
    const m = createMonster(state.monsters.length, kind, p.x, p.y, r.id, tier, true);
    toughen(state, m);
    // 혼자 하는 던전: 처음에는 나를 모른다
    if (floor !== undefined && mut !== 'restless') setMood(m, rng.int(0, 99), diff === 'nightmare', deepRule(state, 3));
    if (floor !== undefined && tier !== 'normal' && MONSTERS[kind].named === undefined && MONSTERS[kind].boss !== true) {
      const t = rollTrait(kind, mates, rng, diff === 'nightmare', deepRule(state, 2));
      if (t !== undefined) m.trait = t;
    }
    state.monsters.push(m);
    return m;
  };
  /** 일반 던전은 깊을수록 정예가 잦다 */
  const tierNow = (min: MonsterTier = 'normal'): MonsterTier => {
    if (floor === undefined || diff === 'nightmare') return rollTier(rng, diff, min, march);
    return min === 'elite' || rng.int(0, 99) < elitePct(floor) ? 'elite' : 'normal';
  };

  const plain = others.filter((r) => r !== bossRoom && !r.locked);
  const hunt = floor === 2 && state.run?.contract === 'named';
  const namedRoom = (rng.int(0, 99) < NAMED_PCT[diff] || hunt || hunter) && plain.length > 0 ? plain[rng.int(0, plain.length - 1)] : null;

  for (const room of others) {
    if (room === bossRoom && floor === 1) {
      // 1층에는 보스가 없다: 가장 먼 방을 정예가 지킨다
      for (let k = 0; k < 2; k++) addMon(rng.pick(monPool), room, tierNow('elite'));
    } else if (room === bossRoom) {
      const c = center(room);
      const i = c.y * state.width + c.x;
      const at = state.tiles[i] === TILE_FLOOR && !taken.has(i) ? c : undefined;
      addMon(floor === undefined ? rng.pick(bossPool) : bossPool[(state.seed + floor) % bossPool.length], room, diff === 'nightmare' ? 'nightmare' : 'normal', at);
      const guards = diff === 'nightmare' ? 2 : 1;
      for (let n = 0; n < guards; n++) addMon(rng.pick(monPool), room, tierNow());
    } else if (room.locked) {
      const n = rng.int(2, 3);
      for (let k = 0; k < n; k++) addMon(rng.pick(monPool), room, tierNow('elite'));
    } else {
      const strong = mut === 'champions';
      const [lo, hi] = floor === undefined ? [diff === 'nightmare' ? 2 : 1, 3] : roomFoes(state.dungeonTheme ?? 'dungeon', floor, diff === 'nightmare');
      const base = Math.max(1, rng.int(lo, hi) - (strong ? 1 : 0));
      // 짜인 무리: 서로 돕는 종류끼리, 함께 자거나 함께 깨어 있다
      const squad = floor === undefined ? null : pickSquad(state.dungeonTheme ?? 'dungeon', floor, base, rng);
      // 파티 (v10.2): 동료 한 명마다 적이 한 마리 더. 레벨이 낮을 때는 가끔만 는다
      let extra = 0;
      for (let k = matesOf(state); k > 0; k--) if (rng.int(0, 99) < grownPct(state)) extra++;
      const n = base + extra + (strong ? 0 : squad?.more ?? 0);
      let lead: Monster | null = null;
      for (let k = 0; k < n; k++) {
        const m = addMon(squad?.kinds[k % squad.kinds.length] ?? rng.pick(monPool), room, tierNow(strong && rng.int(0, 99) < 60 ? 'elite' : 'normal'), undefined, n);
        if (squad === null || m === null) continue;
        m.band = squad.id;
        if (lead === null) lead = m;
        else m.mood = lead.mood === 'sleep' ? 'sleep' : m.mood === 'sleep' ? 'watch' : m.mood;
      }
      if (room === namedRoom) {
        const m = addMon(rng.pick(namedPool), room, diff === 'nightmare' && rng.int(0, 99) < 40 && !hunter ? 'nightmare' : 'elite');
        if (hunter && m !== null) {
          m.mood = 'watch';
          m.roomSpawn = false;
          m.huntAt = (state.turn?.n ?? 0) + HUNT_FROM;
        }
      }
    }
    if (room.locked) {
      const p = spot(room, true);
      if (p !== null) addChest(state, p.x, p.y, { tier: 'vault' });
    } else if (rng.int(0, 99) < (mut === 'rich' ? 100 : CHEST_ROOM_PCT)) {
      const p = spot(room, false);
      if (p !== null) addChest(state, p.x, p.y, { mimic: room !== bossRoom && rng.int(0, 99) < (mut === 'rich' ? 25 : MIMIC_PCT) });
    }
  }

  const siteRooms = plain.filter((r) => r !== namedRoom);
  const pool: SiteKind[] = [...SITE_POOL];
  if (diff === 'nightmare') pool.push('demon');
  const want = SITE_COUNT[diff];
  for (let k = 0; k < want && siteRooms.length > 0; k++) {
    const room = siteRooms.splice(rng.int(0, siteRooms.length - 1), 1)[0];
    const p = spot(room, true);
    if (p === null) continue;
    // 층마다 하나는 판단하는 방 (v7.0)
    const kind = k === 0 && floor !== undefined ? rng.pick(ROOM_KINDS) : pool.length > 0 ? pool.splice(rng.int(0, pool.length - 1), 1)[0] : rng.pick(SITE_POOL);
    state.sites.push({ id: state.sites.length + 1, kind, x: p.x, y: p.y, used: false });
  }

  // 순찰대: 2층부터 한 무리가 방과 방 사이를 돌아다닌다
  if (floor !== undefined && floor >= 2 && mut !== 'restless' && plain.length >= 4) {
    const from = plain[rng.int(0, plain.length - 1)];
    const c = center(from);
    const rooms = [...plain].sort((a, b) => manhattan(center(a).x, center(a).y, c.x, c.y) - manhattan(center(b).x, center(b).y, c.x, c.y) || a.id - b.id).slice(0, 5).map((q) => q.id);
    const kinds = rng.pick(SQUADS[state.dungeonTheme ?? 'dungeon']).kinds;
    for (let k = 0; k < 2; k++) {
      const m = addMon(kinds[k], from, k === 0 || march ? tierNow() : 'normal', undefined, 2);
      if (m === null) continue;
      m.roomSpawn = false;
      m.mood = 'patrol';
      m.tour = { rooms, at: 1 };
    }
  }

  if (floor === 2 && state.run !== undefined && state.run.contract === 'relic' && state.run.carry !== true) {
    const room = siteRooms[rng.int(0, Math.max(0, siteRooms.length - 1))] ?? plain[0];
    const p = room === undefined ? null : spot(room, true);
    if (p !== null) state.run.relic = p;
  }

  // 던전 내 고블린 상인 배치 (일반 방 중 1곳)
  const merchRooms = siteRooms.length > 0 ? siteRooms : plain;
  for (let tries = 0; tries < merchRooms.length; tries++) {
    const room = merchRooms[(rng.int(0, merchRooms.length - 1) + tries) % merchRooms.length];
    const p = spot(room, true);
    if (p === null) continue;
    state.goblinMerchant = {
      x: p.x,
      y: p.y,
      roomId: room.id,
      open: false,
      offers: rollGoblinOffers(state, rng),
    };
    break;
  }
}
