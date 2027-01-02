// 기습과 어둠 (v5.0): 방의 몬스터는 자거나, 서서 지키거나, 돌아다닌다. 소리 · 눈길 · 횃불 빛으로 나를 알아챈다.
import { DEEP_SIGHT, DEEP_SLEEP_PCT, deepRule, HUNT_EVERY } from './deep';
import { MONSTERS } from './data';
import { defOf } from './monsters';
import { G_SPIKE, groundAt, groundBlocked, SPIKE_EVERY } from './ground';
import { asSlot, eachHero, heroAt, standing } from './heroes';
import { isBlockingTile } from './constants';
import { rngPercent } from './rng';
import { isLit } from './torch';
import { announceSquad } from './squads';
import type { Dir, GameState, Monster } from './types';
import { hasLineOfSight } from './vision';
import { distanceField, monsterAt } from './world';

const VEC: Readonly<Record<Dir, readonly [number, number]>> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const DIRS: readonly Dir[] = ['up', 'right', 'down', 'left'];

/** 밝은 곳 · 어두운 곳에서 적이 나를 알아보는 거리 */
export const SIGHT_LIT = 6;
export const SIGHT_DARK = 2;

/** 처음 상태를 정한다 (보스와 네임드는 언제나 깨어 있다) */
export function setMood(m: Monster, roll: number, nightmare: boolean, light = false): void {
  const def = MONSTERS[m.kind];
  if (def.boss === true || def.named !== undefined) return;
  const sleep = light ? DEEP_SLEEP_PCT : nightmare ? 32 : 45;
  m.mood = roll < sleep ? 'sleep' : roll < sleep + 30 ? 'watch' : 'patrol';
  m.look = DIRS[roll % 4];
}

/** 지금 적이 나를 알아보는 거리 */
export function sightNow(state: GameState): number {
  return (isLit(state, state.hero.x, state.hero.y) ? SIGHT_LIT : SIGHT_DARK) + (deepRule(state, 3) ? DEEP_SIGHT : 0);
}

/** 화면용: 이 몬스터가 내 쪽을 보고 있다 */
export const seesMe = (state: GameState, m: Monster): boolean => inFront(m, state.hero.x, state.hero.y);

/** 이 몬스터가 바라보는 쪽에 내가 있다 */
function inFront(m: Monster, x: number, y: number): boolean {
  const [fx, fy] = VEC[m.look ?? 'down'];
  const fwd = (x - m.x) * fx + (y - m.y) * fy;
  const side = Math.abs((x - m.x) * fy) + Math.abs((y - m.y) * fx);
  return fwd > 0 && side <= fwd + 1;
}

export function wake(state: GameState, m: Monster, why: string): void {
  m.active = true;
  m.mood = undefined;
  m.noticed = false;
  m.lost = 0;
  state.events.push({ type: 'warn', text: `${defOf(state, m).name}이(가) ${why}` });
  announceSquad(state, m);
  // 가까운 동료를 부른다 (깊이 잠든 녀석은 안 깰 수도 있다)
  let n = 0;
  for (const o of state.monsters) {
    if (o === m || !o.alive || o.active || o.mood === undefined || Math.max(Math.abs(o.x - m.x), Math.abs(o.y - m.y)) > 5) continue;
    if (!hasLineOfSight(state, m.x, m.y, o.x, o.y) || (o.mood === 'sleep' && rngPercent(state) >= 55)) continue;
    o.active = true;
    o.mood = undefined;
    o.noticed = false;
    n++;
  }
  if (n > 0) state.events.push({ type: 'warn', text: `고함에 ${n}마리가 더 깨어났다` });
}

/** 이 몬스터가 지금 불러온 영웅을 알아챘으면 true */
function sense(state: GameState, m: Monster, sight: () => number): boolean {
  // 맹약 「소리 없는 칼」: 이 턴에는 아무도 알아채지 못한다
  if (state.turn?.hush === true) return false;
  const h = state.hero;
  const noise = Math.max(0, (state.turn?.noise ?? 0) - ((h.mods?.quietStep ?? 0) > 0 ? 1 : 0));
  const d = Math.max(Math.abs(m.x - h.x), Math.abs(m.y - h.y));
  if (d > 9) return false;
  const los = hasLineOfSight(state, m.x, m.y, h.x, h.y);
  if (m.mood === 'sleep') {
    if (noise >= 4 && d <= noise && (los || d <= 3)) wake(state, m, '소리에 잠에서 깼다');
    else if (d <= 1 && noise >= 2 && rngPercent(state) < 20) wake(state, m, '인기척에 잠에서 깼다');
    return m.active;
  }
  if (los && d <= sight() && inFront(m, h.x, h.y)) wake(state, m, '나를 알아챘다!');
  else if (noise >= 4 && d <= noise && (los || d <= 3)) wake(state, m, '소리를 듣고 달려온다');
  else if (d <= 1 && noise >= 2 && rngPercent(state) < 35) wake(state, m, '인기척에 돌아봤다');
  return m.active;
}

/** 세상 한 턴: 아직 나를 모르는 몬스터 */
export function senseTurn(state: GameState): void {
  const t = state.turn;
  if (t === undefined) return;
  if (state.run?.carry === true && t.n % 16 === 0) {
    // 저주받은 유물이 둘레의 적을 부른다
    const h = state.hero;
    const near = state.monsters.find((m) => m.alive && !m.active && m.mood !== undefined && Math.max(Math.abs(m.x - h.x), Math.abs(m.y - h.y)) <= 14);
    if (near !== undefined) wake(state, near, '유물의 속삭임을 듣고 깨어났다');
  }
  const heroes: number[] = [];
  eachHero(state, () => heroes.push(state.me));
  const seen = new Map<number, number>();
  const sight = (): number => {
    let v = seen.get(state.me);
    if (v === undefined) seen.set(state.me, (v = sightNow(state)));
    return v;
  };
  for (const m of state.monsters) {
    if (!m.alive || m.active || m.mood === undefined) continue;
    // 순찰대는 12턴마다 함께 자리를 옮긴다
    if (m.tour !== undefined && m.lure === undefined && m.mood !== 'sleep' && t.n % 12 === 0) nextRound(state, m);
    if (m.huntAt !== undefined && t.n >= m.huntAt && (t.n - m.huntAt) % HUNT_EVERY === 0) hunt(state, m, t.n === m.huntAt);
    if (m.lure !== undefined && m.stun <= 0) follow(state, m);
    const near = heroes.filter((i) => {
      const h = i === state.me || state.squad === null ? state.hero : state.squad[i].hero;
      return Math.max(Math.abs(m.x - h.x), Math.abs(m.y - h.y)) <= 9;
    });
    if (near.length === 0 || m.stun > 0) continue;
    let woke = false;
    for (const i of near) {
      if (state.squad === null || i === state.me) woke = sense(state, m, sight);
      else asSlot(state, i, () => (woke = sense(state, m, sight)));
      if (woke) break;
    }
    if (woke || m.mood === 'sleep' || m.lure !== undefined) continue;
    if (m.mood === 'patrol' && (t.n + m.id) % 2 === 0) patrol(state, m);
    else if (m.mood === 'watch' && (t.n + m.id * 3) % 9 === 0) m.look = DIRS[(DIRS.indexOf(m.look ?? 'down') + 1) % 4];
  }
}

/** 깊은 악몽 「쫓는 자」: 내가 있는 쪽을 다시 짚고 걸어온다 */
function hunt(state: GameState, m: Monster, first: boolean): void {
  const far = (h: { x: number; y: number }): number => Math.max(Math.abs(m.x - h.x), Math.abs(m.y - h.y));
  const to = standing(state).sort((a, b) => far(a) - far(b))[0];
  if (to === undefined) return;
  m.mood = 'patrol';
  m.lure = { x: to.x, y: to.y, left: HUNT_EVERY * 2 };
  // 'warn'은 동료에게도 전해지므로(heroes.ts SHARE) 한 번만 알린다
  let told = false;
  eachHero(state, () => {
    const h = state.hero;
    if (first && told) return;
    told = true;
    if (first) state.events.push({ type: 'warn', text: `쫓는 자: ${defOf(state, m).name}이(가) 냄새를 맡았다. 이제 ${state.squad === null ? '나' : '우리'}를 찾아다닌다` });
    else if (far(h) <= 12 && !hasLineOfSight(state, h.x, h.y, m.x, m.y)) state.events.push({ type: 'info', text: '쫓는 자의 무거운 발소리가 가까워진다' });
  });
}

/** 순찰대: 다음 방으로 걸어간다. 벽 너머 가까이 있으면 발소리가 들린다 */
function nextRound(state: GameState, m: Monster): void {
  const t = m.tour;
  if (t === undefined) return;
  const r = state.rooms[t.rooms[t.at % t.rooms.length]];
  t.at = (t.at + 1) % t.rooms.length;
  if (r === undefined) return;
  m.mood = 'patrol';
  m.lure = { x: r.x + (r.w >> 1), y: r.y + (r.h >> 1), left: 120 };
  const h = state.hero;
  const text = '멀지 않은 곳에서 여럿의 발소리가 들린다';
  if (Math.max(Math.abs(m.x - h.x), Math.abs(m.y - h.y)) <= 12 && !hasLineOfSight(state, h.x, h.y, m.x, m.y) && !state.events.some((e) => 'text' in e && e.text === text)) state.events.push({ type: 'info', text });
}

/** 종소리를 따라간다. 닿거나 지치면 그 자리에서 두리번거린다 */
function follow(state: GameState, m: Monster): void {
  const l = m.lure;
  if (l === undefined) return;
  l.left--;
  if (l.left <= 0 || Math.max(Math.abs(m.x - l.x), Math.abs(m.y - l.y)) <= 1) {
    m.lure = undefined;
    m.mood = 'watch';
    return;
  }
  const dist = distanceField(state, [l]);
  let best = dist[m.y * state.width + m.x];
  let go: Dir | null = null;
  for (const dir of DIRS) {
    const x = m.x + VEC[dir][0];
    const y = m.y + VEC[dir][1];
    const i = y * state.width + x;
    if (dist[i] >= best || groundBlocked(state, i) || monsterAt(state, x, y) !== undefined || heroAt(state, x, y)) continue;
    best = dist[i];
    go = dir;
  }
  if (go === null) return;
  m.look = go;
  // 쫓는 자는 가시가 막 들어간 때를 기다렸다 건넌다
  const spike = (x: number, y: number): boolean => groundAt(state, x, y) === G_SPIKE;
  if (m.huntAt !== undefined && state.spikesOff !== true && !spike(m.x, m.y) && spike(m.x + VEC[go][0], m.y + VEC[go][1]) && (state.turn?.n ?? 1) % SPIKE_EVERY !== 1) return;
  m.x += VEC[go][0];
  m.y += VEC[go][1];
}

/** 순찰: 앞으로 걷다가 막히면 돌아선다 (방 밖으로는 나가지 않는다) */
function patrol(state: GameState, m: Monster): void {
  const at = DIRS.indexOf(m.look ?? 'down');
  for (const k of [0, 1, 3, 2]) {
    const dir = DIRS[(at + k) % 4];
    const x = m.x + VEC[dir][0];
    const y = m.y + VEC[dir][1];
    if (x < 0 || y < 0 || x >= state.width || y >= state.height) continue;
    const i = y * state.width + x;
    if (state.roomOf[i] !== m.roomId || isBlockingTile(state.tiles[i]) || groundBlocked(state, i) || monsterAt(state, x, y) !== undefined || heroAt(state, x, y)) continue;
    m.look = dir;
    if (k === 0 || k === 2) {
      m.x = x;
      m.y = y;
    }
    return;
  }
}

/** 놓쳤다: 한참 못 보면 그 자리에서 다시 경계를 선다 */
export function loseTrack(state: GameState, m: Monster): boolean {
  const h = state.hero;
  const def = defOf(state, m);
  if (def.boss === true || def.named !== undefined || (!m.roomSpawn && m.tour === undefined) || state.run?.carry === true) return false;
  const d = Math.max(Math.abs(m.x - h.x), Math.abs(m.y - h.y));
  if (d <= 4 || hasLineOfSight(state, m.x, m.y, h.x, h.y)) {
    m.lost = 0;
    return false;
  }
  m.lost = (m.lost ?? 0) + 1;
  if (m.lost < 14) return false;
  m.active = false;
  m.mood = 'watch';
  m.look = DIRS[m.id % 4];
  m.lost = 0;
  return true;
}
