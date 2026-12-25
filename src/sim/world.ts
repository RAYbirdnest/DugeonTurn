// 맵 위 몬스터 이동. 탐험 중에도, 전투 중에도(전투에 참여하지 않은 몬스터) 돌아간다.
import { defOf } from './monsters';
import { GAUGE_MAX, isBlockingTile } from './constants';
import { groundBlocked } from './ground';
import { standing } from './heroes';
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

/** 몬스터가 쫓는 영웅들 (혼자면 나, 파티면 쓰러지지 않고 판에 남아 있는 모두) */
export function chaseTargets(state: GameState): { x: number; y: number }[] {
  if (state.party === null) return [state.hero];
  return state.party.filter((p) => p.phase === 'explore' || p.phase === 'combat').map((p) => p.hero);
}

/** 영웅 위치(여럿이면 가장 가까운 쪽)에서 퍼지는 BFS 거리장 (몬스터 이동 경로 계산용) */
export function distanceField(state: GameState, sources: readonly { x: number; y: number }[] = [state.hero]): Int16Array {
  const { width, height, tiles } = state;
  const dist = new Int16Array(width * height).fill(INF);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;
  for (const src of sources) {
    const start = src.y * width + src.x;
    if (dist[start] === 0) continue;
    dist[start] = 0;
    queue[tail++] = start;
  }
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
      if (isBlockingTile(tiles[ni]) || state.collapsed[ni] === 1 || dist[ni] !== INF || groundBlocked(state, ni)) continue;
      dist[ni] = d + 1;
      queue[tail++] = ni;
    }
  }
  return dist;
}

/** 턴제: 영웅 쪽으로 한 칸 */
export function stepToward(state: GameState, m: Monster, field: Int16Array): void {
  moveToward(state, m, field, standing(state));
}

function moveToward(state: GameState, m: Monster, field: Int16Array, targets: readonly { x: number; y: number }[]): void {
  const cur = field[m.y * state.width + m.x];
  if (cur === INF) return;
  for (const [dx, dy] of NEIGHBORS) {
    const nx = m.x + dx;
    const ny = m.y + dy;
    if (nx < 0 || ny < 0 || nx >= state.width || ny >= state.height) continue;
    if (field[ny * state.width + nx] >= cur) continue;
    if (targets.some((t) => t.x === nx && t.y === ny)) continue;
    if (monsterAt(state, nx, ny) || groundBlocked(state, ny * state.width + nx)) continue;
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
  const targets = chaseTargets(state);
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
    if (m.engaged >= 0) continue; // 누군가와 싸우는 중
    if (m.stun > 0) {
      m.stun--;
      continue;
    }
    m.moveGauge = Math.min(GAUGE_MAX * 2, m.moveGauge + defOf(state, m).moveFill);
    if (m.moveGauge < GAUGE_MAX) continue;
    m.moveGauge -= GAUGE_MAX;
    if (targets.length === 0 || targets.some((t) => manhattan(m.x, m.y, t.x, t.y) <= 1)) continue;
    if (field === null) field = distanceField(state, targets);
    moveToward(state, m, field, targets);
  }
}
