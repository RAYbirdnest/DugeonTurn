// 맵 위 몬스터 이동. 탐험 중에도, 전투 중에도(전투에 참여하지 않은 몬스터) 돌아간다.
import { defOf } from './monsters';
import { GAUGE_MAX, TILE_WALL } from './constants';
import type { GameState, Monster } from './types';
import { manhattan } from './util';

const NEIGHBORS: readonly (readonly [number, number])[] = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
];
const INF = 32767;

export function monsterAt(state: GameState, x: number, y: number): Monster | undefined {
  return state.monsters.find((m) => m.alive && m.x === x && m.y === y);
}

/** 플레이어 위치에서 퍼지는 BFS 거리장 (몬스터 이동 경로 계산용) */
export function distanceField(state: GameState): Int16Array {
  const { width, height, tiles } = state;
  const dist = new Int16Array(width * height).fill(INF);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;
  const start = state.hero.y * width + state.hero.x;
  dist[start] = 0;
  queue[tail++] = start;
  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % width;
    const cy = (cur / width) | 0;
    const d = dist[cur];
    for (const [dx, dy] of NEIGHBORS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const ni = ny * width + nx;
      // 무너진 곳은 몬스터도 지나가지 못한다
      if (tiles[ni] === TILE_WALL || state.collapsed[ni] === 1 || dist[ni] !== INF) continue;
      dist[ni] = d + 1;
      queue[tail++] = ni;
    }
  }
  return dist;
}

function moveToward(state: GameState, m: Monster, field: Int16Array): void {
  const cur = field[m.y * state.width + m.x];
  if (cur === INF) return;
  const h = state.hero;
  for (const [dx, dy] of NEIGHBORS) {
    const nx = m.x + dx;
    const ny = m.y + dy;
    if (nx < 0 || ny < 0 || nx >= state.width || ny >= state.height) continue;
    if (field[ny * state.width + nx] >= cur) continue;
    if (nx === h.x && ny === h.y) continue;
    if (monsterAt(state, nx, ny)) continue;
    m.x = nx;
    m.y = ny;
    return;
  }
}

/**
 * 활성 몬스터를 각자의 이동 게이지(이동 속도)대로 한 칸씩 플레이어 쪽으로 움직인다.
 * 남은 게이지는 다음 칸으로 넘어가서 속도가 틱 단위로 뭉개지지 않는다.
 * 재정비 중(후퇴로 떼어 낸 상대)은 제자리에서 숨을 고른다.
 */
export function stepWorldMonsters(state: GameState, exclude: ReadonlySet<number> | null): void {
  const h = state.hero;
  let field: Int16Array | null = null;
  for (const m of state.monsters) {
    if (!m.alive) continue;
    if (m.regroup > 0) {
      m.regroup--;
      m.moveGauge = 0;
      continue;
    }
    if (!m.active) continue;
    if (exclude !== null && exclude.has(m.id)) continue;
    if (m.stun > 0) {
      m.stun--;
      continue;
    }
    m.moveGauge = Math.min(GAUGE_MAX * 2, m.moveGauge + defOf(state, m).moveFill);
    if (m.moveGauge < GAUGE_MAX) continue;
    m.moveGauge -= GAUGE_MAX;
    if (manhattan(m.x, m.y, h.x, h.y) <= 1) continue;
    if (field === null) field = distanceField(state);
    moveToward(state, m, field);
  }
}
