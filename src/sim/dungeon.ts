import { CHEST_ROOM_PCT, EXTRA_LINKS, MAP_H, MAP_W, ROOM_TARGET, TILE_FLOOR, TILE_WALL } from './constants';
import { MONSTERS, MONSTER_KIND_LIST, type MonsterKind } from './data';
import type { Rng } from './rng';
import type { Monster, Room } from './types';

export interface ChestSpot {
  x: number;
  y: number;
  roomId: number;
}

export interface DungeonLayout {
  width: number;
  height: number;
  tiles: Uint8Array;
  roomOf: Int16Array;
  rooms: Room[];
  start: { x: number; y: number };
  monsters: Monster[];
  chests: ChestSpot[];
}

export function createMonster(id: number, kind: MonsterKind, x: number, y: number, roomId: number): Monster {
  const def = MONSTERS[kind];
  return {
    id,
    kind,
    x,
    y,
    roomId,
    active: false,
    alive: true,
    seen: false,
    hp: def.hp,
    maxHp: def.hp,
    poise: def.poise,
    maxPoise: def.poise,
    groggy: 0,
    moveGauge: 0,
    combatGauge: 0,
    stun: 0,
    regroup: 0,
    skillCds: def.skills.map(() => 0),
    castingCheckId: -1,
    backstepCd: 0,
    engaged: -1,
  };
}

/** 시드 기반 절차 생성: 겹치지 않는 방 + 복도 + 시작 방 + 방별 몬스터와 상자. 탈출구는 페이즈마다 따로 열린다 */
export function generateDungeon(rng: Rng): DungeonLayout {
  const width = MAP_W;
  const height = MAP_H;
  const tiles = new Uint8Array(width * height);
  const roomOf = new Int16Array(width * height).fill(-1);
  const rooms: Room[] = [];

  for (let attempt = 0; attempt < 3000 && rooms.length < ROOM_TARGET; attempt++) {
    const w = rng.int(5, 11);
    const h = rng.int(4, 8);
    const x = rng.int(1, width - w - 2);
    const y = rng.int(1, height - h - 2);
    const overlaps = rooms.some((r) => x < r.x + r.w + 2 && x + w + 2 > r.x && y < r.y + r.h + 2 && y + h + 2 > r.y);
    if (overlaps) continue;
    rooms.push({ id: rooms.length, x, y, w, h, entered: false, collapsed: false, collapseNext: false });
  }
  if (rooms.length < 2) throw new Error('던전 생성 실패: 방이 부족합니다');

  for (const r of rooms) {
    for (let yy = r.y; yy < r.y + r.h; yy++) {
      for (let xx = r.x; xx < r.x + r.w; xx++) {
        tiles[yy * width + xx] = TILE_FLOOR;
        roomOf[yy * width + xx] = r.id;
      }
    }
  }

  const carve = (x: number, y: number): void => {
    const i = y * width + x;
    if (tiles[i] === TILE_WALL) tiles[i] = TILE_FLOOR;
  };
  const center = (r: Room): { x: number; y: number } => ({ x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) });
  const carveH = (x0: number, x1: number, y: number): void => {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) carve(x, y);
  };
  const carveV = (y0: number, y1: number, x: number): void => {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) carve(x, y);
  };
  const connect = (a: Room, b: Room): void => {
    const ca = center(a);
    const cb = center(b);
    if (rng.next() < 0.5) {
      carveH(ca.x, cb.x, ca.y);
      carveV(ca.y, cb.y, cb.x);
    } else {
      carveV(ca.y, cb.y, ca.x);
      carveH(ca.x, cb.x, cb.y);
    }
  };

  // 가까운 방끼리 잇는다 (최소 신장 트리): 넓은 맵에서도 복도가 맵을 가로지르며 엉키지 않는다
  const dist = (a: Room, b: Room): number => Math.abs(center(a).x - center(b).x) + Math.abs(center(a).y - center(b).y);
  const linked = [rooms[0]];
  const rest = rooms.slice(1);
  while (rest.length > 0) {
    let bi = 0;
    let bj = 0;
    let bd = Infinity;
    for (let i = 0; i < linked.length; i++) {
      for (let j = 0; j < rest.length; j++) {
        const d = dist(linked[i], rest[j]);
        if (d < bd) {
          bd = d;
          bi = i;
          bj = j;
        }
      }
    }
    connect(linked[bi], rest[bj]);
    linked.push(rest.splice(bj, 1)[0]);
  }
  // 순환 경로를 위해 임의의 방 쌍을 추가로 연결
  // 너무 먼 방을 이으면 맵을 가로지르는 복도가 생기므로 가까운 방 2~4번째 중에서 고른다
  for (let k = 0; k < EXTRA_LINKS; k++) {
    const a = rooms[rng.int(0, rooms.length - 1)];
    const near = rooms.filter((r) => r !== a).sort((x, y) => dist(a, x) - dist(a, y) || x.id - y.id);
    if (near.length < 2) continue;
    connect(a, near[rng.int(1, Math.min(3, near.length - 1))]);
  }

  const startRoom = rooms[0];
  const sc = center(startRoom);

  const monsters: Monster[] = [];
  const chests: ChestSpot[] = [];
  for (const room of rooms) {
    if (room.id === startRoom.id) continue;
    const count = rng.int(1, 3);
    for (let n = 0; n < count; n++) {
      for (let tries = 0; tries < 20; tries++) {
        // 방 가장자리 한 칸은 비워 둔다
        const x = rng.int(room.x + 1, room.x + room.w - 2);
        const y = rng.int(room.y + 1, room.y + room.h - 2);
        if (tiles[y * width + x] !== TILE_FLOOR) continue;
        if (monsters.some((m) => m.x === x && m.y === y)) continue;
        monsters.push(createMonster(monsters.length, rng.pick(MONSTER_KIND_LIST), x, y, room.id));
        break;
      }
    }
    if (rng.int(0, 99) < CHEST_ROOM_PCT) {
      for (let tries = 0; tries < 20; tries++) {
        const x = rng.int(room.x, room.x + room.w - 1);
        const y = rng.int(room.y, room.y + room.h - 1);
        if (monsters.some((m) => m.x === x && m.y === y)) continue;
        chests.push({ x, y, roomId: room.id });
        break;
      }
    }
  }

  return { width, height, tiles, roomOf, rooms, start: sc, monsters, chests };
}
