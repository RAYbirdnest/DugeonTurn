// 층마다 다른 목표 (v6.9): 한 판의 세 층에 서로 다른 목표가 하나씩. 안 해도 되지만, 이루면 보상 넷 중 하나를 고른다.
import { deedAll } from './deeds';
import { isRealBoss } from './boss';
import { isBlockingTile, TILE_FLOOR, TURN_TICKS } from './constants';
import { monsterPoolFor } from './data';
import { createMonster } from './dungeon';
import { toughen } from './floors';
import { G_STAIRS, groundBlocked, plainGround } from './ground';
import { eachHero, heroAt } from './heroes';
import { addChest, addToBag } from './inventory';
import { makeItem } from './items';
import { isInNextFog } from './phases';
import { createRng, type Rng } from './rng';
import { spotBeside } from './sim';
import { wake } from './stealth';
import type { GameState, Monster } from './types';
import { pct } from './util';
import { hasLineOfSight, isVisible } from './vision';
import { monsterAt } from './world';

export type GoalId = 'seals' | 'captive' | 'hunt' | 'altar' | 'beacons';
export interface GoalSpot {
  x: number;
  y: number;
  done: boolean;
}
export interface FloorGoal {
  id: GoalId;
  count: number;
  need: number;
  /** 손대야 하는 자리들 (봉인석 · 갇힌 모험가 · 제단 · 봉화) */
  spots: GoalSpot[];
  /** 간수 또는 표적의 번호 */
  foe?: number;
  /** 마지막으로 알려진 자리 (지도에 표시) */
  trail?: { x: number; y: number };
  /** 간수의 열쇠를 얻었다 */
  key?: boolean;
  /** 봉화: 남은 턴 · 처음 주어지는 턴 */
  left?: number;
  limit?: number;
  /** 제단: 불을 붙였다 · 이미 몰려온 때 */
  on?: boolean;
  waves?: number[];
  done?: boolean;
}

export const GOALS: Readonly<Record<GoalId, { name: string; how: string }>> = {
  seals: { name: '봉인석 깨기', how: '지도에 표시된 봉인석 셋을 깨뜨리세요. 깨지는 소리에 그 방의 적이 깨어납니다' },
  captive: { name: '갇힌 모험가', how: '간수를 쓰러뜨려 열쇠를 얻고, 갇힌 모험가를 풀어 주세요. 둘 다 지도에 표시됩니다' },
  hunt: { name: '표적 사냥', how: '방 사이를 떠도는 강한 표적을 쓰러뜨리세요. 지도의 흔적은 열 턴마다 새로워집니다' },
  altar: { name: '제단 지키기', how: '제단에 불을 붙이고 열두 턴 동안 곁을 지키세요. 적이 몰려오고, 세 칸 넘게 떨어지면 불이 약해집니다' },
  beacons: { name: '봉화 잇기', how: '봉화 셋을 켜세요. 하나를 켜면 시간이 흐르고, 늦으면 모두 꺼집니다' },
};
const IDS = Object.keys(GOALS) as GoalId[];

/** 제단: 버틸 턴 · 지켜야 하는 거리 · 적이 몰려오는 때 */
const ALTAR_TURNS = 12;
const ALTAR_NEAR = 3;
const ALTAR_WAVES: readonly number[] = [1, 5, 9];

export type BoonId = 'loot' | 'power' | 'heal' | 'exit';
export const BOONS: readonly { id: BoonId; name: string; desc: string }[] = [
  { id: 'loot', name: '금고의 상자', desc: '좋은 장비가 든 상자가 곁에 나타난다' },
  { id: 'power', name: '칼날의 축복', desc: '이 판이 끝날 때까지 주는 피해 +10% (겹친다)' },
  { id: 'heal', name: '생명의 샘', desc: '체력을 60% 회복하고 회복 물약 2개를 얻는다' },
  { id: 'exit', name: '지름길', desc: '곁에 탈출구가 열린다. 이번 페이즈가 끝나면 닫힌다' },
];

const cheb = (ax: number, ay: number, bx: number, by: number): number => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
const tell = (state: GameState, text: string): void => {
  eachHero(state, () => void state.events.push({ type: 'warn', text }));
};

/** 시작 자리에서 걸어갈 수 있는 칸까지의 걸음 수 (못 가면 -1) */
function steps(state: GameState, sx: number, sy: number): Int32Array {
  const W = state.width;
  const dist = new Int32Array(W * state.height).fill(-1);
  const list = [sy * W + sx];
  dist[list[0]] = 0;
  for (let k = 0; k < list.length; k++) {
    const x = list[k] % W;
    const y = Math.floor(list[k] / W);
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= state.height) continue;
      const i = ny * W + nx;
      if (dist[i] >= 0 || isBlockingTile(state.tiles[i]) || groundBlocked(state, i)) continue;
      dist[i] = dist[list[k]] + 1;
      list.push(i);
    }
  }
  return dist;
}

/** 층을 다 만든 뒤에 목표를 놓는다 */
export function placeGoal(state: GameState): void {
  state.goal = undefined;
  const floor = state.floor;
  if (floor === undefined || state.training === true) return;
  // 한 판의 층마다 다른 목표
  const order = [...IDS];
  const pick = createRng((state.seed ^ 0x3c6ef372) >>> 0);
  for (let i = order.length - 1; i > 0; i--) {
    const j = pick.int(0, i);
    [order[i], order[j]] = [order[j], order[i]];
  }
  const rng = createRng((state.seed ^ 0x1f83d9ab ^ Math.imul(floor, 0x9e3779b1)) >>> 0);
  for (let k = 0; k < order.length; k++) {
    const g = build(state, order[(floor - 1 + k) % order.length], rng);
    if (g === null) continue;
    state.goal = g;
    return;
  }
}

function build(state: GameState, id: GoalId, rng: Rng): FloorGoal | null {
  const W = state.width;
  const h = state.hero;
  const dist = steps(state, h.x, h.y);
  const start = state.roomOf[h.y * W + h.x];
  const boss = new Set(state.monsters.filter((m) => isRealBoss(m)).map((m) => m.roomId));
  const free = (x: number, y: number): boolean => {
    const i = y * W + x;
    return state.tiles[i] === TILE_FLOOR && dist[i] > 0 && plainGround(state, x, y) && !heroAt(state, x, y) && monsterAt(state, x, y) === undefined && !state.containers.some((c) => c.x === x && c.y === y) && !state.sites.some((s) => s.x === x && s.y === y) && !state.exits.some((e) => e.x === x && e.y === y) && !(state.goblinMerchant?.x === x && state.goblinMerchant.y === y) && !(state.run?.relic?.x === x && state.run.relic.y === y) && !(state.devices ?? []).some((d) => d.fx === x && d.fy === y);
  };
  const spotIn = (r: { x: number; y: number; w: number; h: number }): GoalSpot | null => {
    for (let n = 0; n < 40; n++) {
      const x = rng.int(r.x + (r.w > 2 ? 1 : 0), r.x + r.w - (r.w > 2 ? 2 : 1));
      const y = rng.int(r.y + (r.h > 2 ? 1 : 0), r.y + r.h - (r.h > 2 ? 2 : 1));
      if (free(x, y)) return { x, y, done: false };
    }
    return null;
  };
  // 안개가 곧 삼키지 않을 방을 먼저 쓴다
  const rooms = state.rooms.filter((r) => r.id !== start && !r.locked && !boss.has(r.id));
  const safe = rooms.filter((r) => !isInNextFog(state, r.x + (r.w >> 1), r.y + (r.h >> 1)));
  const pool = safe.length >= 4 ? safe : rooms;
  const draw = (n: number): GoalSpot[] => {
    const left = [...pool];
    const out: GoalSpot[] = [];
    while (out.length < n && left.length > 0) {
      const s = spotIn(left.splice(rng.int(0, left.length - 1), 1)[0]);
      if (s !== null) out.push(s);
    }
    return out;
  };
  const strong = (at: GoalSpot, mark: string, hp: number): Monster => {
    const m = createMonster(state.monsters.length, rng.pick(monsterPoolFor(state.dungeonTheme)), at.x, at.y, state.roomOf[at.y * W + at.x], state.difficulty === 'nightmare' ? 'nightmare' : 'elite', false);
    toughen(state, m);
    m.hp = m.maxHp = pct(m.maxHp, hp);
    m.mark = mark;
    m.mood = 'patrol';
    m.look = 'down';
    state.monsters.push(m);
    return m;
  };
  if (id === 'seals') {
    const spots = draw(3);
    return spots.length < 3 ? null : { id, count: 0, need: 3, spots };
  }
  if (id === 'beacons') {
    const spots = draw(3);
    if (spots.length < 3) return null;
    // 셋을 잇는 길의 1.5배에 여유를 더한다
    let far = 0;
    for (const s of spots) {
      const d = steps(state, s.x, s.y);
      for (const o of spots) far = Math.max(far, d[o.y * W + o.x]);
    }
    return { id, count: 0, need: 3, spots, limit: Math.min(160, Math.max(50, Math.round(far * 2.4) + 20)) };
  }
  if (id === 'altar') {
    const big = [...pool].filter((r) => r.w >= 5 && r.h >= 5).sort((a, b) => b.w * b.h - a.w * a.h || a.id - b.id).slice(0, 4);
    const s = big.length === 0 ? null : spotIn(big[rng.int(0, big.length - 1)]);
    return s === null ? null : { id, count: 0, need: ALTAR_TURNS, spots: [s] };
  }
  const two = draw(2);
  if (two.length < 2) return null;
  if (id === 'captive') {
    const m = strong(two[1], '간수', 100);
    return { id, count: 0, need: 1, spots: [two[0]], foe: m.id, trail: { x: m.x, y: m.y } };
  }
  const m = strong(two[1], '표적', 135);
  m.trait ??= rng.pick(['swift', 'spite', 'blood'] as const);
  const c = [...pool].sort((a, b) => Math.abs(a.x - m.x) + Math.abs(a.y - m.y) - Math.abs(b.x - m.x) - Math.abs(b.y - m.y) || a.id - b.id).slice(0, 5);
  m.tour = { rooms: c.map((r) => r.id), at: 1 };
  return { id, count: 0, need: 1, spots: [], foe: m.id, trail: { x: m.x, y: m.y } };
}

export function announceGoal(state: GameState): void {
  const g = state.goal;
  if (g !== undefined) state.events.push({ type: 'warn', text: `이 층의 목표 「${GOALS[g.id].name}」: ${GOALS[g.id].how}` });
}

/** 화면에 보일 목표 한 줄 */
export function goalText(state: GameState): string {
  const g = state.goal;
  if (g === undefined) return '';
  const name = GOALS[g.id].name;
  if (g.done === true) return `층 목표 달성 · ${name}`;
  if (g.id === 'captive') return `${name} · ${g.key === true ? '열쇠를 얻었다. 풀어 주자' : '간수에게서 열쇠를 빼앗자'}`;
  if (g.id === 'hunt') return `${name} · 지도의 흔적을 쫓자`;
  if (g.id === 'altar') return g.on === true ? `${name} · ${g.need - g.count}턴 더 버티기` : `${name} · 불을 붙이자`;
  return `${name} ${g.count}/${g.need}${g.left !== undefined ? ` · ${g.left}턴 안에` : ''}`;
}

/** 지도에 표시할 자리들 */
export function goalMarks(state: GameState): { x: number; y: number; label: string }[] {
  const g = state.goal;
  if (g === undefined || g.done === true) return [];
  const label = { seals: '봉인석', captive: '갇힌 모험가', altar: '제단', beacons: '봉화', hunt: '' }[g.id];
  const out = g.spots.filter((s) => !s.done).map((s) => ({ x: s.x, y: s.y, label }));
  if (g.trail !== undefined && g.key !== true) out.unshift({ ...g.trail, label: g.id === 'hunt' ? '표적의 흔적' : '간수' });
  return out;
}

const spotHere = (state: GameState): GoalSpot | undefined => (state.goal?.done === true ? undefined : state.goal?.spots.find((s) => !s.done && s.x === state.hero.x && s.y === state.hero.y));

/** 발밑의 목표에서 할 수 있는 일 (없으면 null) */
export function goalHere(state: GameState): string | null {
  const g = state.goal;
  if (g === undefined || spotHere(state) === undefined) return null;
  if (g.id === 'seals') return '봉인석 깨뜨리기';
  if (g.id === 'beacons') return '봉화 켜기';
  if (g.id === 'captive') return g.key === true ? '자물쇠 풀기' : '갇힌 모험가에게 말 걸기';
  return g.on === true ? null : '제단에 불 붙이기';
}

/** 발밑의 목표에 손을 댄다 */
export function useGoal(state: GameState): void {
  const g = state.goal;
  const s = spotHere(state);
  if (g === undefined || s === undefined) return;
  if (g.id === 'captive' && g.key !== true) {
    state.events.push({ type: 'warn', text: '갇힌 모험가: "열쇠는 간수가 가지고 있어요. 지도에 자리를 표시해 드릴게요"' });
    return;
  }
  if (g.id === 'altar') {
    g.on = true;
    tell(state, '제단에 불이 붙었다! 곁을 지키세요. 적이 몰려온다');
    return;
  }
  s.done = true;
  g.count++;
  if (state.turn !== undefined) state.turn.noise = g.id === 'seals' ? 7 : 3;
  if (g.id === 'seals') {
    tell(state, g.count >= g.need ? '마지막 봉인석이 산산이 부서졌다!' : `봉인석이 깨졌다 (${g.count}/${g.need})`);
    const room = state.roomOf[s.y * state.width + s.x];
    const near = state.monsters.find((m) => m.alive && !m.active && m.mood !== undefined && (m.roomId === room || cheb(m.x, m.y, s.x, s.y) <= 7) && hasLineOfSight(state, m.x, m.y, s.x, s.y));
    if (near !== undefined) wake(state, near, '봉인이 깨지는 소리에 깨어났다');
  } else if (g.id === 'beacons') {
    if (g.left === undefined && g.count < g.need) g.left = g.limit;
    tell(state, g.count >= g.need ? '봉화가 모두 타오른다!' : `봉화를 켰다 (${g.count}/${g.need}) · ${g.left}턴 안에 나머지를 켜세요`);
  } else {
    // 풀려난 모험가가 아는 것을 알려 준다: 계단과 상자
    const W = state.width;
    const show = (x: number, y: number): void => {
      for (let yy = Math.max(0, y - 1); yy <= Math.min(state.height - 1, y + 1); yy++) for (let xx = Math.max(0, x - 1); xx <= Math.min(W - 1, x + 1); xx++) state.explored[yy * W + xx] = 1;
    };
    eachHero(state, () => {
      state.ground?.forEach((v, i) => {
        if (v === G_STAIRS) show(i % W, Math.floor(i / W));
      });
      for (const c of state.containers) if (c.kind === 'chest' && !c.generated) show(c.x, c.y);
    });
    tell(state, '모험가를 풀어 주었다! "계단과 상자가 어디 있는지 알려 드릴게요" (지도에 표시됐다)');
  }
  if (g.count >= g.need) finish(state);
}

function finish(state: GameState): void {
  const g = state.goal;
  if (g === undefined || g.done === true) return;
  g.done = true;
  g.left = undefined;
  if (state.run !== undefined) state.run.goals = (state.run.goals ?? 0) + 1;
  deedAll(state, 'goal');
  deedAll(state, `goal_${g.id}`);
  if ((state.run?.goals ?? 0) >= 3) deedAll(state, 'goal3');
  eachHero(state, () => {
    state.hero.boons = (state.hero.boons ?? 0) + 1;
    state.events.push({ type: 'warn', text: `층 목표 「${GOALS[g.id].name}」 달성! 보상을 고르세요` });
  });
}

/** 세상의 한 턴이 지난 뒤 */
export function stepGoal(state: GameState): void {
  const g = state.goal;
  const t = state.turn;
  if (g === undefined || g.done === true || t === undefined) return;
  if (g.foe !== undefined && g.key !== true) {
    const m = state.monsters[g.foe];
    if (m === undefined || !m.alive) {
      if (g.id === 'hunt') {
        g.count = 1;
        finish(state);
      } else {
        g.key = true;
        g.trail = undefined;
        tell(state, '간수가 쇠열쇠를 떨어뜨렸다! 갇힌 모험가에게 가자');
      }
      return;
    }
    let seen = false;
    eachHero(state, () => (seen ||= isVisible(state, m.x, m.y)));
    if (seen || t.n % 10 === 0) g.trail = { x: m.x, y: m.y };
  }
  if (g.id === 'beacons' && g.left !== undefined && --g.left <= 0) {
    g.left = undefined;
    g.count = 0;
    for (const s of g.spots) s.done = false;
    tell(state, '너무 늦었다. 봉화가 모두 꺼졌다. 처음부터 다시 켤 수 있다');
  }
  if (g.id === 'altar' && g.on === true) {
    const s = g.spots[0];
    let by = false;
    eachHero(state, () => (by ||= state.phase !== 'dead' && state.phase !== 'escaped' && state.phase !== 'downed' && cheb(state.hero.x, state.hero.y, s.x, s.y) <= ALTAR_NEAR));
    if (!by) {
      g.count = Math.max(0, g.count - 1);
      if (g.count === 0) {
        g.on = false;
        tell(state, '제단의 불이 꺼졌다. 다시 붙일 수 있다');
      }
      return;
    }
    g.count++;
    if (g.count >= g.need) {
      s.done = true;
      finish(state);
    } else if (ALTAR_WAVES.includes(g.count) && !(g.waves ?? []).includes(g.count)) {
      (g.waves ??= []).push(g.count);
      wave(state, s);
    }
  }
}

/** 제단으로 몰려오는 적: 네댓 칸 떨어진 곳에서 한두 마리 */
function wave(state: GameState, s: GoalSpot): void {
  const W = state.width;
  const dist = steps(state, s.x, s.y);
  const cand: number[] = [];
  dist.forEach((d, i) => {
    const x = i % W;
    const y = Math.floor(i / W);
    if (d >= 4 && d <= 7 && state.tiles[i] === TILE_FLOOR && plainGround(state, x, y) && !heroAt(state, x, y) && monsterAt(state, x, y) === undefined) cand.push(i);
  });
  const rng = createRng((state.seed ^ Math.imul((state.floor ?? 1) * 97 + (state.goal?.count ?? 0), 0x85ebca6b)) >>> 0);
  const n = state.difficulty === 'nightmare' || state.squad !== null ? 2 : (state.floor ?? 1) >= 2 && (state.goal?.count ?? 0) > 1 ? 2 : 1;
  for (let k = 0; k < n && cand.length > 0; k++) {
    const i = cand.splice(rng.int(0, cand.length - 1), 1)[0];
    const m = createMonster(state.monsters.length, rng.pick(monsterPoolFor(state.dungeonTheme)), i % W, Math.floor(i / W), state.roomOf[i], state.difficulty === 'nightmare' ? 'elite' : 'normal', false);
    toughen(state, m);
    m.active = m.noticed = true;
    // 나타난 턴에는 움직이지 않는다
    m.stun = TURN_TICKS;
    state.monsters.push(m);
  }
  tell(state, '불빛을 보고 적이 달려온다!');
}

/** 고른 보상을 받는다 (턴을 쓰지 않는다) */
export function takeBoon(state: GameState, id: BoonId): void {
  const h = state.hero;
  if ((h.boons ?? 0) <= 0) return;
  h.boons = (h.boons ?? 1) - 1;
  if (id === 'power') {
    h.blessPct = (h.blessPct ?? 0) + 10;
    state.events.push({ type: 'item', text: `칼날의 축복: 이 판 동안 주는 피해 +${h.blessPct}%` });
    return;
  }
  if (id === 'heal') {
    const heal = Math.min(h.maxHp - h.hp, pct(h.maxHp, 60));
    h.hp += heal;
    const left = addToBag(state, makeItem(state, 'potion', 'common', 2));
    state.events.push({ type: 'item', text: `생명의 샘: 체력 +${heal}${left === 'all' ? ' · 회복 물약 2개' : ' · 가방이 가득 차 물약은 받지 못했다'}` });
    return;
  }
  const p = spotBeside(state, h.x, h.y);
  if (id === 'loot') {
    addChest(state, p.x, p.y, { tier: 'vault' });
    state.events.push({ type: 'item', text: '곁에 금고의 상자가 나타났다' });
    return;
  }
  state.exits.push({ id: state.nextExitId++, x: p.x, y: p.y, open: true, phaseIdx: state.phaseIdx, fixed: false, hintX: p.x, hintY: p.y });
  state.events.push({ type: 'item', text: '곁에 탈출구가 열렸다. 이번 페이즈가 끝나면 닫힌다' });
}
