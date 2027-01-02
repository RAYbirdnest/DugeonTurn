// 지형과 함정 (v5.0): 던전을 만들 때 방마다 기둥 · 구덩이 · 가시 · 기름 · 폭발통을 놓고, 턴마다 작동시킨다.
import { SHOVERS } from './roles';
import { deed, deedAll, type DeedId } from './deeds';
import { hurtHero, turnBlast, turnFall } from './combat';
import { isBlockingTile, TILE_CRACK, TILE_FLOOR, TILE_WALL, TURN_TICKS } from './constants';
import { isRealBoss } from './boss';
import { askarBlasted } from './boss2';
import { kickBrazier, placeDevices } from './devices';
import { stageFloor, topple } from './bossStage';
import { burning, G_BARREL, G_BRAZIER, G_BRAZIER_LIT, G_NONE, G_OIL, G_PILLAR, G_PIT, G_SPIKE, G_STAIRS, groundAt, LAST_FLOOR, solidGround, spikesUp } from './ground';
import { allOver, eachHero, heroAt } from './heroes';
import { addChest } from './inventory';
import { mastTrap } from './mastery';
import { gainMomentum, MOMENTUM_MAX } from './momentum';
import { fullPact, has, pactBlast } from './pacts';
import { defOf } from './monsters';
import { createRng, type Rng } from './rng';
import { contractStep } from './run';
import type { MonsterKind } from './data';
import type { GameState, Monster, Room, Hero } from './types';
import { josa } from './josa';
import { manhattan, pct } from './util';
import { revealAround } from './vision';
import { monsterAt } from './world';

// ---- 만들기 ------------------------------------------------------------------

interface Change {
  i: number;
  tile?: number;
  ground?: number;
}

/** 보스마다 방에 놓이는 것 (이졸데는 빛을 싫어해 꺼진 화로를 둔다) */
const BOSS_PROPS: Readonly<Partial<Record<MonsterKind, readonly number[]>>> = {
  boneKing: [G_BRAZIER_LIT],
  fleshGolem: [G_PIT, G_BRAZIER_LIT],
  countVlad: [G_BRAZIER_LIT],
  duchessIsolde: [G_BRAZIER],
  lordMalok: [G_BRAZIER_LIT],
  warlordAskar: [G_BRAZIER_LIT, G_PIT],
};

/** 층을 채운 뒤에 부른다: 이미 놓인 것(몬스터 · 상자 · 탈출구)은 건드리지 않고, 길이 끊기면 되돌린다 */
export function placeTerrain(state: GameState): void {
  const W = state.width;
  const H = state.height;
  const floor = state.floor ?? 1;
  const rng = createRng((state.seed ^ 0x2545f491 ^ Math.imul(floor, 0x1b873593)) >>> 0);
  const ground = new Uint8Array(W * H);
  state.ground = ground;
  const used = new Set<number>([state.hero.y * W + state.hero.x]);
  for (const m of state.monsters) used.add(m.y * W + m.x);
  for (const c of state.containers) used.add(c.y * W + c.x);
  for (const s of state.sites) used.add(s.y * W + s.x);
  for (const e of state.exits) used.add(e.y * W + e.x);
  if (state.run?.relic !== undefined) used.add(state.run.relic.y * W + state.run.relic.x);
  if (state.goblinMerchant) used.add(state.goblinMerchant.y * W + state.goblinMerchant.x);

  const reach = (): number => {
    const seen = new Uint8Array(W * H);
    const q = [state.hero.y * W + state.hero.x];
    seen[q[0]] = 1;
    for (let k = 0; k < q.length; k++) {
      for (const d of [1, -1, W, -W]) {
        const n = q[k] + d;
        if (n < 0 || n >= seen.length || seen[n] === 1 || isBlockingTile(state.tiles[n]) || solidGround(ground[n])) continue;
        seen[n] = 1;
        q.push(n);
      }
    }
    return q.length;
  };
  let open = reach();
  const apply = (list: Change[]): boolean => {
    const todo = list.filter((c) => !used.has(c.i) && state.tiles[c.i] === TILE_FLOOR && ground[c.i] === G_NONE);
    if (todo.length === 0) return false;
    for (const c of todo) {
      if (c.tile !== undefined) state.tiles[c.i] = c.tile;
      if (c.ground !== undefined) ground[c.i] = c.ground;
    }
    const shut = todo.filter((c) => c.tile !== undefined || solidGround(c.ground ?? G_NONE)).length;
    const now = reach();
    if (now !== open - shut) {
      for (const c of todo) {
        state.tiles[c.i] = TILE_FLOOR;
        ground[c.i] = G_NONE;
      }
      return false;
    }
    open = now;
    return true;
  };
  const at = (x: number, y: number): number => y * W + x;
  const inside = (r: Room): { x: number; y: number } => ({ x: rng.int(r.x + 1, r.x + r.w - 2), y: rng.int(r.y + 1, r.y + r.h - 2) });
  const startId = state.roomOf[at(state.hero.x, state.hero.y)];
  const bossId = state.monsters.find((m) => isRealBoss(m))?.roomId ?? -1;
  const powder = state.run?.mutator === 'powder';

  // 계단 먼저: 시작 방에서 먼 쪽
  if (floor < LAST_FLOOR) {
    const sc = state.hero;
    const far = state.rooms.filter((r) => r.id !== startId && r.id !== bossId && !r.locked).sort((a, b) => manhattan(b.x, b.y, sc.x, sc.y) - manhattan(a.x, a.y, sc.x, sc.y) || a.id - b.id);
    const pool = far.slice(0, Math.max(1, Math.ceil(far.length / 2)));
    for (let k = 0; k < 40; k++) {
      const p = inside(pool[rng.int(0, pool.length - 1)]);
      if (used.has(at(p.x, p.y)) || state.tiles[at(p.x, p.y)] !== TILE_FLOOR) continue;
      ground[at(p.x, p.y)] = G_STAIRS;
      used.add(at(p.x, p.y));
      break;
    }
  }

  const barrels = (r: Room, n: number): void => {
    for (let k = 0; k < n; k++) {
      const p = inside(r);
      apply([{ i: at(p.x, p.y), ground: G_BARREL }]);
    }
  };
  const oil = (r: Room): void => {
    const c = inside(r);
    const list: Change[] = [];
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (Math.abs(x - c.x) + Math.abs(y - c.y) <= 2 || (Math.abs(x - c.x) + Math.abs(y - c.y) === 3 && rng.int(0, 1) === 0)) list.push({ i: at(x, y), ground: G_OIL });
    apply(list);
  };
  for (const r of state.rooms) {
    if (r.id === startId) continue;
    if (r.id === bossId) {
      // 보스 방: 네 귀퉁이 기둥과 폭발통
      if (r.w >= 7 && r.h >= 6) apply([at(r.x + 1, r.y + 1), at(r.x + r.w - 2, r.y + 1), at(r.x + 1, r.y + r.h - 2), at(r.x + r.w - 2, r.y + r.h - 2)].map((i) => ({ i, tile: TILE_WALL })));
      barrels(r, 2);
      continue;
    }
    const big = r.w >= 7 && r.h >= 5;
    const roll = rng.int(0, 99);
    if (powder && roll < 75) {
      oil(r);
      barrels(r, rng.int(2, 4));
    } else if (roll < 20 && big) {
      // 기둥 방
      const xs = r.w >= 10 ? [r.x + 2, r.x + (r.w >> 1), r.x + r.w - 3] : [r.x + 2, r.x + r.w - 3];
      for (const x of xs) for (const y of [r.y + 1, r.y + r.h - 2]) apply([{ i: at(x, y), tile: TILE_WALL }]);
    } else if (roll < 40 && r.w >= 6 && r.h >= 5) {
      // 가운데 구덩이
      const pw = rng.int(2, Math.max(2, r.w - 5));
      const ph = r.h >= 7 ? 2 : 1;
      const list: Change[] = [];
      for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) list.push({ i: at(r.x + ((r.w - pw) >> 1) + x, r.y + (r.h >> 1) - (ph >> 1) + y), ground: G_PIT });
      apply(list);
    } else if (roll < 56) {
      // 가시 띠
      const list: Change[] = [];
      if (r.w >= r.h) for (let y = r.y; y < r.y + r.h; y++) list.push({ i: at(r.x + (r.w >> 1), y), ground: G_SPIKE }, ...(r.w >= 8 ? [{ i: at(r.x + (r.w >> 1) + 1, y), ground: G_SPIKE }] : []));
      else for (let x = r.x; x < r.x + r.w; x++) list.push({ i: at(x, r.y + (r.h >> 1)), ground: G_SPIKE });
      apply(list);
    } else if (roll < 72) {
      oil(r);
      barrels(r, 1);
    } else if (roll < 88) barrels(r, rng.int(2, 3));
  }
  // 보스 방: 휘청이는 보스를 밀어 넣을 것 (v8.0). 벽에서 떨어진 안쪽에, 보스와도 서로와도 떨어뜨려 놓는다
  const lair = state.rooms.find((r) => r.id === bossId);
  const boss = state.monsters.find((m) => isRealBoss(m));
  if (lair !== undefined && boss !== undefined) {
    const rng3 = createRng((state.seed ^ 0x6c8e9cf5 ^ Math.imul(floor, 0x1b873593)) >>> 0);
    const props = BOSS_PROPS[boss.kind] ?? [G_BRAZIER_LIT, G_PIT];
    const spots: number[] = [];
    // 말로크의 방은 가장자리부터 가라앉으니 바깥쪽에 두어 발 디딜 곳을 남긴다
    const edge = boss.kind === 'lordMalok' ? 1 : 2;
    for (let y = lair.y + edge; y < lair.y + lair.h - edge; y++) for (let x = lair.x + edge; x < lair.x + lair.w - edge; x++) if (Math.max(Math.abs(x - boss.x), Math.abs(y - boss.y)) >= 2 && (edge > 1 || Math.min(x - lair.x, lair.x + lair.w - 1 - x, y - lair.y, lair.y + lair.h - 1 - y) === 1)) spots.push(at(x, y));
    let k = 0;
    while (spots.length > 0 && k < (lair.w * lair.h >= 63 && edge > 1 ? 3 : 2)) {
      const i = spots.splice(rng3.int(0, spots.length - 1), 1)[0];
      let near = false;
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (solidGround(ground[i + b * W + a]) || (edge > 1 && Math.abs(a) <= 1 && Math.abs(b) <= 1 && isBlockingTile(state.tiles[i + b * W + a]))) near = true;
      if (!near && apply([{ i, ground: props[k % props.length] }])) k++;
    }
  }
  // 밀쳐 내는 몬스터가 있는 방: 서로 밀어 넣을 구덩이나 불붙은 화로를 둔다 (v7.8)
  const rng2 = createRng((state.seed ^ 0x51ed270b ^ Math.imul(floor, 0x27d4eb2f)) >>> 0);
  for (const r of state.rooms) {
    if (r.id === startId || r.id === bossId || r.w < 5 || r.h < 4 || !state.monsters.some((m) => m.roomId === r.id && SHOVERS.has(m.kind))) continue;
    let have = 0;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (ground[at(x, y)] === G_PIT) have++;
    const want = r.w * r.h >= 48 ? 3 : 2;
    for (let k = 0; k < 24 && have < want; k++) {
      const x = rng2.int(r.x + 1, r.x + r.w - 2);
      const y = rng2.int(r.y + 1, r.y + r.h - 2);
      // 문 앞을 막지 않게 방 안쪽에만, 서로 떨어뜨려 놓는다
      let near = false;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (solidGround(ground[at(x + a, y + b)])) near = true;
      if (!near && apply([{ i: at(x, y), ground: rng2.int(0, 99) < 60 ? G_PIT : G_BRAZIER_LIT }])) have++;
    }
  }
  // 복도의 가시
  let left = 4;
  for (let k = 0; k < 400 && left > 0; k++) {
    const i = rng.int(0, W * H - 1);
    if (state.tiles[i] !== TILE_FLOOR || state.roomOf[i] >= 0 || used.has(i) || ground[i] !== G_NONE) continue;
    ground[i] = G_SPIKE;
    left--;
  }
  hideRooms(state, rng, state.run?.mutator === 'thin' ? 5 : rng.int(1, 2));
  // 화로와 벽 장치 (v5.1)
  for (let k = 0, n = 0; k < 30 && n < 4; k++) {
    const r = state.rooms[rng.int(0, state.rooms.length - 1)];
    if (r.w < 5 || r.h < 5 || r.id === bossId) continue;
    const p = inside(r);
    if (apply([{ i: at(p.x, p.y), ground: G_BRAZIER }])) n++;
  }
  placeDevices(state, rng);
}

/** 금 간 벽 뒤 숨은 방 */
function hideRooms(state: GameState, rng: Rng, want: number): void {
  const W = state.width;
  let made = 0;
  for (let k = 0; k < 160 && made < want; k++) {
    const r = state.rooms[rng.int(0, state.rooms.length - 1)];
    if (r.locked) continue;
    const [dx, dy] = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const)[rng.int(0, 3)];
    const cx = dx > 0 ? r.x + r.w : dx < 0 ? r.x - 1 : rng.int(r.x, r.x + r.w - 1);
    const cy = dy > 0 ? r.y + r.h : dy < 0 ? r.y - 1 : rng.int(r.y, r.y + r.h - 1);
    const mx = cx + dx * 2;
    const my = cy + dy * 2;
    // 3×3 방과 둘레 한 겹이 모두 벽이어야 한다 (금 간 벽이 닿는 쪽은 방의 벽)
    let ok = mx >= 3 && my >= 3 && mx < W - 3 && my < state.height - 3 && state.tiles[cy * W + cx] === TILE_WALL && state.tiles[(cy - dy) * W + cx - dx] === TILE_FLOOR && groundAt(state, cx - dx, cy - dy) !== G_PIT;
    for (let y = -2; ok && y <= 2; y++) for (let x = -2; x <= 2; x++) if (state.tiles[(my + y) * W + mx + x] !== TILE_WALL) ok = false;
    if (!ok) continue;
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) state.tiles[(my + y) * W + mx + x] = TILE_FLOOR;
    state.tiles[cy * W + cx] = TILE_CRACK;
    addChest(state, mx + dx, my + dy, rng.int(0, 99) < 30 + (state.floor ?? 1) * 10 ? { tier: 'vault' } : {});
    made++;
  }
}

// ---- 폭발 · 불 ----------------------------------------------------------------

/** 가운데 둘레 3×3 (벽 제외) */
function around(state: GameState, i: number): number[] {
  const W = state.width;
  const cx = i % W;
  const cy = Math.floor(i / W);
  const out: number[] = [];
  for (let y = cy - 1; y <= cy + 1; y++) {
    for (let x = cx - 1; x <= cx + 1; x++) {
      if (x < 0 || y < 0 || x >= W || y >= state.height || isBlockingTile(state.tiles[y * W + x])) continue;
      out.push(y * W + x);
    }
  }
  return out;
}

/** 폭발통에 불을 붙인다 (left 1: 한 턴 뒤, 0: 바로 이번 턴) */
export function lightBarrel(state: GameState, i: number, left: number): void {
  const t = state.turn;
  if (t === undefined || state.ground?.[i] !== G_BARREL) return;
  const lit = t.bombs.find((b) => b.at === i);
  if (lit !== undefined) {
    lit.left = Math.min(lit.left, left);
    return;
  }
  t.bombs.push({ tiles: around(state, i), left, name: '폭발통', at: i });
  if (left > 0) state.events.push({ type: 'warn', text: '폭발통에 불이 붙었다! 한 턴 뒤 터진다' });
}

/** 이어진 기름에 불이 번진다 */
export function ignite(state: GameState, i: number): void {
  const g = state.ground;
  const t = state.turn;
  if (g === undefined || t === undefined || g[i] !== G_OIL) return;
  const tiles = [i];
  g[i] = G_NONE;
  for (let k = 0; k < tiles.length; k++) {
    for (const d of [1, -1, state.width, -state.width]) {
      const n = tiles[k] + d;
      if (g[n] !== G_OIL) continue;
      g[n] = G_NONE;
      tiles.push(n);
    }
  }
  t.zones.push({ tiles, left: 6, lava: true, fire: true });
  state.events.push({ type: 'warn', text: '기름에 불이 붙었다!' });
}

/** 금 간 벽을 부순다 */
export function breakWall(state: GameState, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= state.width || y >= state.height || state.tiles[y * state.width + x] !== TILE_CRACK) return false;
  state.tiles[y * state.width + x] = TILE_FLOOR;
  revealAround(state);
  deedAll(state, 'crack');
  state.events.push({ type: 'warn', text: '금 간 벽이 무너졌다! 숨은 방이다' });
  return true;
}

/** 함정에 다쳤다. 이것으로 쓰러지면 임무 「덫꾼의 솜씨」가 오른다 */
/** 맹약 「발길질」 완성: 함정과 지형으로 쓰러뜨리면 기세가 가득 찬다 */
function terrainKill(state: GameState): void {
  for (const h of state.squad === null ? [state.hero] : state.squad.map((p) => p.hero)) if (h.hp > 0 && fullPact(h, 'boot')) h.momentum = MOMENTUM_MAX;
}

function trapHurt(state: GameState, m: Monster, normal: number, boss: number, label: string): void {
  if (!m.alive) return;
  m.active = true;
  turnBlast(state, m, normal, boss, label);
  if (m.alive) return;
  terrainKill(state);
  contractStep(state, 'trap');
  const by = TRAP_DEED[label];
  if (by !== undefined) deedAll(state, by);
}
const TRAP_DEED: Readonly<Record<string, DeedId>> = { 폭발: 'blast', 가시: 'spike', 불길: 'fire', '화로 불': 'fire', 충돌: 'bump', '벽 충돌': 'bump', '화로 충돌': 'bump', 구덩이: 'pit', '무너진 기둥': 'bump' };

/** 다 타들어 간 폭발을 차례로 터뜨린다 (폭발통끼리 이어 터진다) */
export function stepBombs(state: GameState): void {
  const first = state.turn;
  if (first === undefined) return;
  const queue = first.bombs.filter((b) => b.left <= 0);
  first.bombs = first.bombs.filter((b) => b.left > 0);
  for (const b of first.bombs) b.left--;
  const W = state.width;
  let fell = 0;
  while (queue.length > 0) {
    const b = queue.shift();
    if (b === undefined) break;
    const keg = b.at !== undefined;
    if (keg && state.ground !== undefined) state.ground[b.at ?? 0] = G_NONE;
    eachHero(state, () => {
      const t = state.turn;
      if (t === undefined) return;
      t.struck.push(...b.tiles);
      t.noise = Math.max(t.noise ?? 0, 9);
    });
    state.events.push({ type: 'warn', text: keg ? '폭발통이 터졌다!' : `${b.name}의 잔해가 터졌다!` });
    eachHero(state, () => {
      const h = state.hero;
      if (!b.tiles.includes(h.y * W + h.x) || has(h, 'ash')) return;
      const dmg = mastTrap(h, Math.max(3, pct(pct(h.maxHp, keg ? 18 : 14), (state.turn?.guard ?? '') !== '' ? 50 : 100)));
      state.events.push({ type: 'monsterHit', text: `폭발에 휘말렸다 · 피해 ${dmg}` });
      hurtHero(state, dmg, `${b.name}의 폭발에 휘말려 쓰러졌다`);
    });
    // 영웅이 쓰러지면 불러온 칸이 바뀔 수 있어 턴 상태를 다시 잡는다
    const t = state.turn;
    if (allOver(state) || t === undefined) return;
    for (const m of [...state.monsters]) {
      if (m.alive && b.tiles.includes(m.y * W + m.x)) {
        trapHurt(state, m, keg ? 50 : 35, keg ? 9 : 8, '폭발');
        if (keg && !m.alive && ++fell === 3) deedAll(state, 'chain');
        if (keg) askarBlasted(state, m);
      }
      if (allOver(state)) return;
    }
    for (const i of b.tiles) {
      if (state.ground?.[i] === G_BARREL) {
        const lit = t.bombs.find((x) => x.at === i);
        if (lit !== undefined) t.bombs = t.bombs.filter((x) => x !== lit);
        state.ground[i] = G_NONE;
        queue.push({ tiles: around(state, i), left: 0, name: '폭발통', at: i });
      }
      ignite(state, i);
      const x = i % W;
      const y = Math.floor(i / W);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) breakWall(state, x + dx, y + dy);
    }
  }
}

/** 턴 끝: 솟는 가시와 타는 바닥이 그 위에 선 모두를 다치게 한다 */
export function stepHazards(state: GameState): void {
  const t = state.turn;
  if (t === undefined || state.ground === undefined) return;
  const W = state.width;
  if (spikesUp(state)) {
    eachHero(state, () => {
      const h = state.hero;
      if (groundAt(state, h.x, h.y) !== G_SPIKE) return;
      const dmg = mastTrap(h, Math.max(2, pct(h.maxHp, 6)));
      state.events.push({ type: 'monsterHit', text: `가시가 솟았다 · 피해 ${dmg}` });
      hurtHero(state, dmg, '솟아오른 가시에 쓰러졌다');
    });
    if (allOver(state)) return;
    for (const m of [...state.monsters]) if (m.alive && groundAt(state, m.x, m.y) === G_SPIKE) trapHurt(state, m, 22, 4, '가시');
  }
  for (const m of [...state.monsters]) if (m.alive && burning(state, m.y * W + m.x)) trapHurt(state, m, 14, 3, '불길');
}

// ---- 밀기 --------------------------------------------------------------------

/** 몬스터가 구덩이로 떨어졌다 */
export function fallIn(state: GameState, m: Monster): void {
  state.events.push({ type: 'warn', text: `${defOf(state, m).name}이(가) 구덩이로 떨어졌다! 짐은 가장자리에 걸렸다` });
  turnFall(state, m);
  if (m.alive) return;
  terrainKill(state);
  contractStep(state, 'trap');
  deedAll(state, 'pit');
}

/** 걷어차면 밀려나는 칸 수: 휘청이는 보스는 내가 함께 달려들어 부딪힐 때까지 밀어붙인다 */
export const kickFar = (m: Monster, h: Hero): number => (isRealBoss(m) ? 5 : 2) + (has(h, 'boots') ? 1 : 0);
/** 걷어찬 뒤 다시 쓸 때까지의 턴 */
export const kickWait = (h: Hero): number => (has(h, 'boots') ? 2 : 4);
/** 밀 수 있는 상대: 보스는 무력화되거나, 기절하거나, 큰 기술을 헛쳐 빈틈이 난 동안에만 밀린다 (v8.0) */
export const pushable = (m: Monster): boolean => !isRealBoss(m) || m.groggy > 0 || m.stun > 0 || (m.boss?.vulnTicks ?? 0) > 0;

/** 휘청이는 보스를 한 칸 민다. 부딪히면 크게 다치고 한 턴 더 휘청인다. 부딪힌 화로와 기둥은 부서진다 */
function pushBoss(state: GameState, m: Monster, dx: number, dy: number): 'moved' | 'stopped' {
  const x = m.x + dx;
  const y = m.y + dy;
  const at = y * state.width + x;
  const name = defOf(state, m).name;
  const slam = (what: string, hurt: number, label: string): 'stopped' => {
    if (m.groggy > 0) {
      m.groggy += TURN_TICKS;
      m.groggyTotal = Math.max(m.groggyTotal ?? 0, m.groggy);
    } else m.stun += TURN_TICKS;
    state.events.push({ type: 'groggy', text: `${josa(name, '이', '가')} ${what}! 한 턴 더 휘청인다` });
    deedAll(state, 'slam');
    const want = m.hp - pct(m.maxHp, hurt);
    trapHurt(state, m, 0, hurt, label);
    // 단계의 문턱에 막힌 만큼은 다음 단계로 이어진다: 언제 밀어붙여도 헛되지 않다
    if (m.alive && m.boss !== undefined && m.hp > want && m.hp <= stageFloor(m)) m.boss.carry = m.hp - want;
    return 'stopped';
  };
  const crush = (): void => {
    if (state.ground !== undefined) state.ground[at] = G_NONE;
  };
  if (x < 0 || y < 0 || x >= state.width || y >= state.height || isBlockingTile(state.tiles[at])) return slam('벽에 처박혔다', 8, '벽 충돌');
  switch (groundAt(state, x, y)) {
    case G_PIT:
      return slam('구덩이에 한 발이 빠졌다', 16, '구덩이');
    case G_BARREL:
      lightBarrel(state, at, 0);
      return 'stopped';
    case G_BRAZIER_LIT:
      crush();
      return slam('불붙은 화로를 들이받아 불길에 휩싸였다', 16, '화로 불');
    case G_BRAZIER:
      crush();
      return slam('화로를 들이받았다', 12, '화로 충돌');
    case G_PILLAR:
      crush();
      return slam('뼈 기둥을 들이받아 무너뜨렸다', 16, '무너진 기둥');
    default:
  }
  const other = monsterAt(state, x, y);
  if (other !== undefined) {
    if (!isRealBoss(other)) other.stun = Math.max(other.stun, TURN_TICKS);
    trapHurt(state, other, 30, 0, '충돌');
    return slam(`${defOf(state, other).name}을(를) 깔아뭉갰다`, 6, '충돌');
  }
  if (heroAt(state, x, y)) return 'stopped';
  m.x = x;
  m.y = y;
  return 'moved';
}

/** 몬스터를 한 칸 민다. 구덩이에 빠지고, 폭발통이나 벽에 부딪힌다 */
export function pushMonster(state: GameState, m: Monster, dx: number, dy: number): 'moved' | 'stopped' {
  if (isRealBoss(m)) return pushable(m) ? pushBoss(state, m, dx, dy) : 'stopped';
  const x = m.x + dx;
  const y = m.y + dy;
  const W = state.width;
  if (x < 0 || y < 0 || x >= W || y >= state.height) return 'stopped';
  if (isBlockingTile(state.tiles[y * W + x])) {
    m.stun = Math.max(m.stun, TURN_TICKS);
    state.events.push({ type: 'groggy', text: `${defOf(state, m).name}이(가) 벽에 부딪혀 비틀거린다` });
    trapHurt(state, m, 8, 0, '충돌');
    return 'stopped';
  }
  const g = groundAt(state, x, y);
  if (g === G_PIT) {
    fallIn(state, m);
    return 'stopped';
  }
  if (g === G_BARREL) {
    lightBarrel(state, y * W + x, 0);
    return 'stopped';
  }
  if (g === G_BRAZIER || g === G_BRAZIER_LIT) {
    m.stun = Math.max(m.stun, TURN_TICKS);
    state.events.push({ type: 'groggy', text: `${defOf(state, m).name}이(가) 화로에 부딪혀 비틀거린다` });
    trapHurt(state, m, g === G_BRAZIER_LIT ? 24 : 8, 0, g === G_BRAZIER_LIT ? '화로 불' : '충돌');
    return 'stopped';
  }
  const other = monsterAt(state, x, y);
  if (other !== undefined) {
    m.stun = Math.max(m.stun, TURN_TICKS);
    if (!isRealBoss(other)) other.stun = Math.max(other.stun, TURN_TICKS);
    trapHurt(state, m, 8, 0, '충돌');
    trapHurt(state, other, 8, 3, '충돌');
    return 'stopped';
  }
  if (g === G_PILLAR) {
    m.stun = Math.max(m.stun, TURN_TICKS);
    if (state.ground !== undefined) state.ground[y * W + x] = G_NONE;
    state.events.push({ type: 'groggy', text: `${defOf(state, m).name}이(가) 뼈 기둥을 들이받고 비틀거린다` });
    trapHurt(state, m, 24, 0, '충돌');
    return 'stopped';
  }
  if (heroAt(state, x, y)) return 'stopped';
  m.x = x;
  m.y = y;
  return 'moved';
}

/** 폭발통을 한 칸 옮긴다. 막히면 false */
export function moveBarrel(state: GameState, from: number, dx: number, dy: number): boolean {
  const W = state.width;
  const g = state.ground;
  if (g === undefined) return false;
  const x = (from % W) + dx;
  const y = Math.floor(from / W) + dy;
  const to = y * W + x;
  if (x < 0 || y < 0 || x >= W || y >= state.height || isBlockingTile(state.tiles[to]) || monsterAt(state, x, y) !== undefined || heroAt(state, x, y)) return false;
  if (g[to] === G_BARREL || g[to] >= G_STAIRS || state.containers.some((c) => c.x === x && c.y === y) || state.sites.some((s) => s.x === x && s.y === y) || state.exits.some((e) => e.x === x && e.y === y)) return false;
  const lit = state.turn?.bombs.find((b) => b.at === from);
  g[from] = G_NONE;
  if (g[to] === G_PIT) {
    if (state.turn !== undefined) state.turn.bombs = state.turn.bombs.filter((b) => b !== lit);
    state.events.push({ type: 'info', text: '폭발통이 구덩이로 떨어졌다' });
    return true;
  }
  // 기름 · 가시 위로 굴리면 그 바닥은 덮인다
  g[to] = G_BARREL;
  if (lit !== undefined) {
    lit.at = to;
    lit.tiles = around(state, to);
  }
  return true;
}

/** 걷어차기: 적은 두 칸 (휘청이는 보스는 다섯 칸) 밀리고, 폭발통은 부딪힐 때까지 굴러간다. 턴을 썼으면 true */
export function kick(state: GameState, dx: number, dy: number): boolean {
  const t = state.turn;
  const h = state.hero;
  if (t === undefined) return false;
  if ((t.kickCd ?? 0) > 0) {
    state.events.push({ type: 'info', text: `걷어차기: ${t.kickCd}턴 뒤에 다시 쓸 수 있다` });
    return false;
  }
  const x = h.x + dx;
  const y = h.y + dy;
  const m = monsterAt(state, x, y);
  if (m !== undefined) {
    if (!pushable(m)) {
      state.events.push({ type: 'info', text: `${josa(defOf(state, m).name, '은', '는')} 꿈쩍도 하지 않는다. 무력화되어 휘청일 때 걷어차자` });
      return false;
    }
    m.active = true;
    m.regroup = 0;
    // 준비하던 공격이 끊긴다
    m.castingCheckId = -1;
    if (has(h, 'target')) m.soft = t.n + 3;
    const rush = isRealBoss(m);
    state.events.push({ type: 'heroAct', text: rush ? `${josa(defOf(state, m).name, '을', '를')} 걷어차 밀어붙인다!` : `${defOf(state, m).name}을(를) 걷어찼다!` });
    if (rush) t.rush = { id: m.id, n: 0, at: -1 };
    let follow = true;
    const hot = (i: number): boolean => burning(state, i) || t.zones.some((z) => z.lava === true && (z.soon ?? 0) <= 1 && z.tiles.includes(i));
    for (let k = 0, n = kickFar(m, h); k < n && m.alive; k++) {
      if (pushMonster(state, m, dx, dy) === 'stopped') {
        if (t.rush !== undefined) t.rush.at = (m.y + dy) * state.width + m.x + dx;
        gainMomentum(state, 1);
        if (has(h, 'fuse')) pactBlast(state, m.x, m.y, 90, '뇌관', 'fire');
        break;
      }
      if (!rush) continue;
      if (t.rush !== undefined) t.rush.n++;
      // 비운 자리로 따라 들어간다: 끝나도 보스는 코앞에 있다. 불길과 용암 앞에서는 멈춘다
      if (follow && hot((h.y + dy) * state.width + h.x + dx)) follow = false;
      if (!follow) continue;
      h.x += dx;
      h.y += dy;
      revealAround(state);
    }
  } else if (groundAt(state, x, y) === G_BARREL) {
    let i = y * state.width + x;
    const step = dy * state.width + dx;
    state.events.push({ type: 'heroAct', text: '폭발통을 걷어찼다!' });
    for (let k = 0; k < 6; k++) {
      const nx = (i % state.width) + dx;
      const ny = Math.floor(i / state.width) + dy;
      if (monsterAt(state, nx, ny) !== undefined) {
        lightBarrel(state, i, 0);
        break;
      }
      if (!moveBarrel(state, i, dx, dy)) break;
      i += step;
      if (state.ground?.[i] !== G_BARREL) break;
    }
  } else if (groundAt(state, x, y) === G_PILLAR) topple(state, x, y, dx, dy, (q) => {
      if (q.kind === 'boneKing') deed(state, 'pillar');
      trapHurt(state, q, 40, 7, '무너진 기둥');
    });
  else if (groundAt(state, x, y) >= G_BRAZIER) kickBrazier(state, x, y, dx, dy);
  else if (!breakWall(state, x, y)) {
    state.events.push({ type: 'info', text: '앞에 걷어찰 것이 없다' });
    return false;
  }
  t.kickCd = kickWait(h);
  t.noise = Math.max(t.noise ?? 0, 4);
  return true;
}
