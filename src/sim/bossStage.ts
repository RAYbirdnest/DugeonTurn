// 보스 단계 전투 (v6.3). 보스마다 세 단계가 있고, 단계가 바뀔 때 방의 바닥과 공격이 달라진다.
// 체력은 단계의 문턱에서 한 번 멈춘다: 한 번에 몰아쳐도 다음 단계를 건너뛰지 않는다.
import { deed, deedAll } from './deeds';
import { isRealBoss } from './boss';
import { isBlockingTile, TURN_TICKS } from './constants';
import type { MonsterKind } from './data';
import { createMonster } from './dungeon';
import { toughen } from './floors';
import { G_BARREL, G_BRAZIER, G_BRAZIER_LIT, G_NONE, G_OIL, G_PILLAR, G_PIT, groundAt, groundBlocked, solidGround } from './ground';
import { eachHero, heroAt } from './heroes';
import { defOf } from './monsters';
import { bossMove } from './moves';
import { rngNext } from './rng';
import { lightBarrel } from './terrain';
import { isLit, torchesOf, torchOut } from './torch';
import { bossPattern } from './turn';
import type { GameState, Monster, TurnWind } from './types';
import { pct } from './util';
import { hasLineOfSight } from './vision';
import { monsterAt } from './world';

export interface StageInfo {
  title: string;
  tip: string;
}
/** 단계의 문턱 (체력 %) */
export const STAGE_AT = [70, 40] as const;

export const BOSS_STAGES: Readonly<Partial<Record<MonsterKind, readonly [StageInfo, StageInfo, StageInfo]>>> = {
  boneKing: [
    { title: '왕의 대방패', tip: '무력화로 방패를 부수면 크게 휘청인다' },
    { title: '근위대 소집', tip: '근위병이 살아 있는 동안 왕이 받는 피해가 줄어든다. 먼저 쓰러뜨리세요' },
    { title: '망자의 함성', tip: '함성이 울리기 전에 뼈 기둥 뒤로 숨으세요. 기둥을 걷어차면 왕 쪽으로 쓰러집니다' },
  ],
  fleshGolem: [
    { title: '느린 주먹', tip: '빨간 칸만 벗어나면 맞지 않는다' },
    { title: '심장 재생', tip: '재생하는 동안 몰아쳐서 심장을 터뜨리세요' },
    { title: '폭주 돌진', tip: '돌진 줄에서 비켜서면 벽이나 구덩이 앞에서 크게 휘청인다' },
  ],
  countVlad: [
    { title: '백작의 결투', tip: '출혈에 걸리면 백작의 선혈이 찬다' },
    { title: '핏빛 웅덩이', tip: '백작이 웅덩이를 마시면 회복한다. 먼저 밟아 흩뜨리세요 (조금 다친다)' },
    { title: '박쥐 걸음', tip: '백작이 웅덩이에서 웅덩이로 옮겨 다닌다. 웅덩이를 모두 없애면 굶주려 약해진다' },
  ],
  duchessIsolde: [
    { title: '촛불의 무도회', tip: '어둠 속에서는 피해가 줄고, 빛 속에서는 늘어난다' },
    { title: '꺼지는 촛불', tip: '횃불을 다시 켜서 이졸데를 빛 속으로 끌어내세요' },
    { title: '장송곡', tip: '노래가 끝날 때 어둠 속에 있으면 크게 다친다. 화로에 불을 피우고 빛 안에 서세요' },
  ],
  lordMalok: [
    { title: '흑요석 갑각', tip: '무력화로 갑각을 부수면 과열되어 약해진다' },
    { title: '용암 맥', tip: '노랗게 달아오른 줄은 곧 용암이 된다' },
    { title: '무너지는 심연', tip: '방 가장자리부터 용암에 잠긴다. 빨리 끝내세요' },
  ],
  warlordAskar: [
    { title: '화약통 투척', tip: '굴러온 화약통을 걷어차 되돌려 주세요' },
    { title: '기름 진군', tip: '바닥의 기름은 불이 닿으면 번진다. 기름 위에 서 있지 마세요' },
    { title: '총공격', tip: '돌진하는 길에 화약통을 두면 아스카르가 제 화약에 당한다' },
  ],
};

export const stageOf = (m: Monster): 1 | 2 | 3 => m.boss?.stage ?? 1;
export const stageInfo = (m: Monster): StageInfo | undefined => BOSS_STAGES[m.kind]?.[stageOf(m) - 1];
/** 이 단계에서는 체력이 이 아래로 내려가지 않는다 */
export function stageFloor(m: Monster): number {
  const s = stageOf(m);
  if (s === 3 || !isRealBoss(m)) return 0;
  return Math.max(1, Math.ceil((m.maxHp * STAGE_AT[s - 1]) / 100));
}

const cheb = (ax: number, ay: number, bx: number, by: number): number => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
const say = (state: GameState, text: string): void => void state.events.push({ type: 'warn', text });
const roll = (state: GameState, n: number): number => Math.floor(rngNext(state) * n);
function shuffle(state: GameState, list: number[]): number[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = roll(state, i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
/** 싸우는 자리: 보스의 방. 방 밖으로 나왔으면 둘레 네 칸 */
function boxOf(state: GameState, m: Monster): Box {
  const r = state.rooms[m.roomId];
  if (r !== undefined && m.x >= r.x && m.y >= r.y && m.x < r.x + r.w && m.y < r.y + r.h) return { x0: r.x, y0: r.y, x1: r.x + r.w - 1, y1: r.y + r.h - 1 };
  return { x0: Math.max(1, m.x - 4), y0: Math.max(1, m.y - 4), x1: Math.min(state.width - 2, m.x + 4), y1: Math.min(state.height - 2, m.y + 4) };
}
function arenaOf(state: GameState, m: Monster): number[] {
  const b = boxOf(state, m);
  const inRoom = state.rooms[m.roomId]?.x === b.x0 && state.rooms[m.roomId]?.y === b.y0;
  const out: number[] = [];
  for (let y = b.y0; y <= b.y1; y++)
    for (let x = b.x0; x <= b.x1; x++) {
      const i = y * state.width + x;
      if (!isBlockingTile(state.tiles[i]) && (inRoom || hasLineOfSight(state, m.x, m.y, x, y))) out.push(i);
    }
  return out;
}
/** 방 전체를 치는 기술: 싸우는 자리와, 보스가 보는 여덟 칸 */
function wholeRoom(state: GameState, m: Monster): number[] {
  const set = new Set(arenaOf(state, m));
  for (let y = Math.max(0, m.y - 8); y <= Math.min(state.height - 1, m.y + 8); y++)
    for (let x = Math.max(0, m.x - 8); x <= Math.min(state.width - 1, m.x + 8); x++) if (!isBlockingTile(state.tiles[y * state.width + x]) && hasLineOfSight(state, m.x, m.y, x, y)) set.add(y * state.width + x);
  set.delete(m.y * state.width + m.x);
  return [...set];
}

/** 무엇이든 놓아도 되는 빈칸 */
function bare(state: GameState, i: number, gap: number): boolean {
  const x = i % state.width;
  const y = Math.floor(i / state.width);
  if (isBlockingTile(state.tiles[i]) || state.collapsed[i] === 1 || groundAt(state, x, y) !== G_NONE || groundBlocked(state, i) || monsterAt(state, x, y) !== undefined || heroAt(state, x, y)) return false;
  if (state.containers.some((c) => c.x === x && c.y === y) || state.sites.some((s) => s.x === x && s.y === y) || state.exits.some((e) => e.x === x && e.y === y)) return false;
  let ok = true;
  eachHero(state, () => {
    if (cheb(state.hero.x, state.hero.y, x, y) < gap) ok = false;
  });
  return ok;
}
/** 길이 막히지 않게 지형을 놓는다. 놓은 칸들을 돌려준다 */
function put(state: GameState, m: Monster, list: readonly number[], g: number, n: number, gap = 2, apart = 2): number[] {
  const ground = state.ground;
  if (ground === undefined) return [];
  const W = state.width;
  const b = boxOf(state, m);
  const solid = solidGround(g);
  const open = (i: number): boolean => !isBlockingTile(state.tiles[i]) && !solidGround(ground[i]);
  // 방과 그 둘레 한 칸(문 앞)까지 서로 이어져 있어야 한다
  const reach = (): number => {
    let start = -1;
    let total = 0;
    const inside = (x: number, y: number): boolean => x >= b.x0 - 1 && y >= b.y0 - 1 && x <= b.x1 + 1 && y <= b.y1 + 1 && x >= 0 && y >= 0 && x < W && y < state.height;
    for (let y = b.y0 - 1; y <= b.y1 + 1; y++) for (let x = b.x0 - 1; x <= b.x1 + 1; x++) if (inside(x, y) && open(y * W + x)) {
      total++;
      if (start < 0 && x >= b.x0 && y >= b.y0 && x <= b.x1 && y <= b.y1) start = y * W + x;
    }
    if (start < 0) return total;
    const seen = new Set([start]);
    const todo = [start];
    for (let k = 0; k < todo.length; k++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = (todo[k] % W) + dx;
      const y = Math.floor(todo[k] / W) + dy;
      const i = y * W + x;
      if (!inside(x, y) || seen.has(i) || !open(i)) continue;
      seen.add(i);
      todo.push(i);
    }
    return total - seen.size;
  };
  const cut = solid ? reach() : 0;
  const out: number[] = [];
  for (const i of list) {
    if (out.length >= n) break;
    if (!bare(state, i, gap) || out.some((o) => cheb(o % W, Math.floor(o / W), i % W, Math.floor(i / W)) < apart)) continue;
    ground[i] = g;
    if (solid && reach() > cut) {
      ground[i] = G_NONE;
      continue;
    }
    out.push(i);
  }
  return out;
}

/** 보스와 그 칸 사이에 뼈 기둥이 서 있다 */
function shaded(state: GameState, m: Monster, i: number): boolean {
  const x = i % state.width;
  const y = Math.floor(i / state.width);
  const n = cheb(m.x, m.y, x, y);
  for (let k = 1; k < n; k++) if (groundAt(state, m.x + Math.round(((x - m.x) * k) / n), m.y + Math.round(((y - m.y) * k) / n)) === G_PILLAR) return true;
  return false;
}
/** 영웅이 걸어서 list의 칸에 닿기까지 가장 적은 걸음 */
function stepsTo(state: GameState, list: ReadonlySet<number>): number {
  const W = state.width;
  const s = state.hero.y * W + state.hero.x;
  if (list.has(s)) return 0;
  const seen = new Map([[s, 0]]);
  const todo = [s];
  for (let k = 0; k < todo.length; k++) {
    const d = seen.get(todo[k]) ?? 0;
    if (d >= 8) break;
    for (const step of [1, -1, W, -W]) {
      const i = todo[k] + step;
      if (i < 0 || i >= state.tiles.length || seen.has(i) || isBlockingTile(state.tiles[i]) || groundBlocked(state, i) || monsterAt(state, i % W, Math.floor(i / W)) !== undefined) continue;
      if (list.has(i)) return d + 1;
      seen.set(i, d + 1);
      todo.push(i);
    }
  }
  return 99;
}
/** 모든 영웅이 이 걸음 안에 피할 수 있나 */
function allReach(state: GameState, safe: ReadonlySet<number>, steps: number): boolean {
  let ok = true;
  eachHero(state, () => {
    if (stepsTo(state, safe) > steps) ok = false;
  });
  return ok;
}

/** 방 전체를 치는 큰 기술을 예고한다 */
function castUlt(state: GameState, m: Monster, name: string, tiles: number[], safe: number[], delay: number, power: number, dark = false): void {
  const t = state.turn;
  if (t === undefined) return;
  t.worst = 0;
  for (const p of state.squad ?? []) p.turn.worst = 0;
  t.winds.push({ monsterId: m.id, tiles, safe, name, damage: pct(defOf(state, m).atk, power), check: 'parry', delay, aimed: true, ult: true, ...(dark ? { dark: true } : {}) });
  m.castingCheckId = 1;
}

/** 망자의 함성: 뼈 기둥 뒤만 안전하다 */
function boneScream(state: GameState, m: Monster): boolean {
  // 붙어 있으면 먼저 물러난다
  if (cheb(m.x, m.y, state.hero.x, state.hero.y) < 3) jump(state, m, 3, 4);
  const all = wholeRoom(state, m);
  const safeNow = (): Set<number> => new Set(all.filter((i) => shaded(state, m, i) && !groundBlocked(state, i)));
  const W = state.width;
  const near = shuffle(state, arenaOf(state, m).filter((i) => {
    const d = cheb(i % W, Math.floor(i / W), m.x, m.y);
    return d >= 2 && d <= 5;
  }));
  for (let k = 0; k < 14 && !allReach(state, safeNow(), 2); k++) {
    const i = near[k];
    if (i === undefined) break;
    if (put(state, m, [i], G_PILLAR, 1, 1).length === 0) continue;
    if (k > 9) continue;
    // 도움이 안 되는 기둥은 너무 많아지지 않게 넷까지만 둔다
    if (all.filter((q) => groundAt(state, q % W, Math.floor(q / W)) === G_PILLAR).length > 4 && !allReach(state, safeNow(), 2) && state.ground !== undefined) state.ground[i] = G_NONE;
  }
  const safe = safeNow();
  if (!allReach(state, safe, 3)) return false;
  castUlt(state, m, '망자의 함성', all.filter((i) => !safe.has(i) && !solidGround(groundAt(state, i % W, Math.floor(i / W)))), [...safe], 2, 380);
  say(state, '해골 왕이 숨을 들이켠다! 세 걸음 안에 뼈 기둥 뒤로 숨으세요');
  return true;
}

/** 장송곡: 빛이 닿는 칸만 안전하다 (불을 켤 때마다 다시 센다) */
function dirge(state: GameState, m: Monster): boolean {
  const W = state.width;
  const all = wholeRoom(state, m);
  // 가까운 화로가 모자라면 새로 놓는다: 가장 먼 영웅도 걸어가 켤 수 있는 거리에
  const lamps = arenaOf(state, m).filter((i) => groundAt(state, i % W, Math.floor(i / W)) === G_BRAZIER && far(state, i) <= 4);
  if (lamps.length < 2) {
    const spots = shuffle(state, arenaOf(state, m)).sort((a, b) => far(state, a) - far(state, b));
    put(state, m, spots, G_BRAZIER, 3 - lamps.length, 2, 3);
  }
  const safe = all.filter((i) => isLit(state, i % W, Math.floor(i / W)));
  castUlt(state, m, '장송곡', all.filter((i) => !safe.includes(i)), safe, 5, 400, true);
  say(state, '이졸데가 장송곡을 부른다! 여섯 턴 안에 화로에 불을 피우고 빛 안에 서세요');
  return true;
}
/** 가장 먼 영웅까지의 거리 */
function far(state: GameState, i: number): number {
  let d = 0;
  eachHero(state, () => (d = Math.max(d, cheb(i % state.width, Math.floor(i / state.width), state.hero.x, state.hero.y))));
  return d;
}

/** 붙어 있거나 줄이 어긋나 있으면, 영웅과 한 줄이 되는 먼 칸으로 크게 뛰어 물러난다 */
function backOff(state: GameState, m: Monster): boolean {
  const h = state.hero;
  const W = state.width;
  const list: number[] = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
    for (let k = 1; k <= 6; k++) {
      const x = h.x + dx * k;
      const y = h.y + dy * k;
      const i = y * W + x;
      if (x < 0 || y < 0 || x >= W || y >= state.height || isBlockingTile(state.tiles[i]) || groundBlocked(state, i) || heroAt(state, x, y)) break;
      const other = monsterAt(state, x, y);
      if (other !== undefined && other !== m) break;
      if (k >= 3) list.push(i);
    }
  const to = shuffle(state, list)[0];
  if (to === undefined) return false;
  m.x = to % W;
  m.y = Math.floor(to / W);
  return true;
}
/** 줄을 따라 달려드는 돌진 (골렘 · 아스카르). 두 턴 전에 알린다 */
function lineCharge(state: GameState, m: Monster, name: string, power: number): boolean {
  const h = state.hero;
  const t = state.turn;
  if (((m.x !== h.x && m.y !== h.y) || cheb(m.x, m.y, h.x, h.y) < 3) && !backOff(state, m)) return false;
  if (t === undefined || (m.x !== h.x && m.y !== h.y) || cheb(m.x, m.y, h.x, h.y) < 2 || !hasLineOfSight(state, m.x, m.y, h.x, h.y)) return false;
  const fx = Math.sign(h.x - m.x);
  const fy = Math.sign(h.y - m.y);
  const tiles: number[] = [];
  for (let k = 1; k <= 9; k++) {
    const x = m.x + fx * k;
    const y = m.y + fy * k;
    const i = y * state.width + x;
    if (x < 0 || y < 0 || x >= state.width || y >= state.height || isBlockingTile(state.tiles[i])) break;
    tiles.push(i);
    if (solidGround(groundAt(state, x, y))) break;
  }
  t.winds.push({ monsterId: m.id, tiles, name, damage: pct(defOf(state, m).atk, power), check: 'parry', delay: 1, aimed: true, charge: true, ...(state.squad !== null ? { who: state.me } : {}) });
  m.castingCheckId = 1;
  say(state, `${defOf(state, m).name}이(가) 물러나 몸을 낮춘다! 줄에서 비켜서세요`);
  return true;
}
/** 돌진이 끝났다: 벽 · 구덩이 · 화약통에 부딪히면 크게 휘청인다. crash는 피해를 준다 */
export function bossCharge(state: GameState, m: Monster, w: TurnWind, crash: (pctOfMax: number) => void): void {
  const W = state.width;
  const [dx, dy] = [Math.sign((w.tiles[0] % W) - m.x), Math.sign(Math.floor(w.tiles[0] / W) - m.y)];
  for (let k = 0; k < 10; k++) {
    const x = m.x + dx;
    const y = m.y + dy;
    const i = y * W + x;
    if (heroAt(state, x, y)) return;
    const other = monsterAt(state, x, y);
    if (other !== undefined) return;
    const g = groundAt(state, x, y);
    const wall = x < 0 || y < 0 || x >= W || y >= state.height || isBlockingTile(state.tiles[i]);
    if (!wall && !solidGround(g)) {
      m.x = x;
      m.y = y;
      continue;
    }
    if (!wall && g === G_BARREL) {
      lightBarrel(state, i, 0);
      return;
    }
    if (!wall && g === G_PILLAR && state.ground !== undefined) state.ground[i] = G_NONE;
    m.stun = TURN_TICKS * 2;
    if (m.boss !== undefined) m.boss.vulnTicks = 40;
    deedAll(state, 'whiff');
    state.events.push({ type: 'groggy', text: `${defOf(state, m).name}이(가) ${wall ? '벽에 부딪혀' : g === G_PIT ? '구덩이 앞에서 발을 헛디뎌' : '들이받고'} 휘청인다! 4턴 동안 피해가 늘어난다` });
    crash(6);
    return;
  }
}

/** 뼈 기둥을 걷어찼다: 그쪽 두 칸으로 쓰러진다 */
export function topple(state: GameState, x: number, y: number, dx: number, dy: number, hurt: (m: Monster) => void): void {
  if (state.ground === undefined) return;
  state.ground[y * state.width + x] = G_NONE;
  state.events.push({ type: 'warn', text: '뼈 기둥이 와르르 무너졌다!' });
  for (let k = 1; k <= 2; k++) {
    const m = monsterAt(state, x + dx * k, y + dy * k);
    state.turn?.struck.push((y + dy * k) * state.width + x + dx * k);
    if (m === undefined) continue;
    m.stun = Math.max(m.stun, TURN_TICKS);
    hurt(m);
  }
}

// ---- 단계 바뀜 ----------------------------------------------------------------

/** 순간이동할 빈칸 */
function jump(state: GameState, m: Monster, lo: number, hi: number): void {
  const list = shuffle(state, arenaOf(state, m).filter((i) => bare(state, i, 1)));
  const p = list.find((i) => {
    const d = cheb(i % state.width, Math.floor(i / state.width), state.hero.x, state.hero.y);
    return d >= lo && d <= hi;
  });
  if (p === undefined) return;
  m.x = p % state.width;
  m.y = Math.floor(p / state.width);
}
function douse(state: GameState, m: Monster, n: number): number {
  const near = torchesOf(state)
    .map((q, k) => ({ k, d: cheb(q.fx, q.fy, m.x, m.y) }))
    .filter((q) => q.d <= 9 && !torchOut(state, q.k))
    .sort((a, b) => a.d - b.d)
    .slice(0, n);
  for (const q of near) (state.doused ??= []).push(q.k);
  return near.length;
}
function pools(state: GameState, m: Monster): number[] {
  return state.turn?.zones.filter((z) => z.blood === true && z.by === m.id).flatMap((z) => z.tiles) ?? [];
}
/** 핏빛 웅덩이를 만든다 (여덟 개까지) */
export function addPool(state: GameState, m: Monster, i: number): void {
  const t = state.turn;
  if (t === undefined || isBlockingTile(state.tiles[i]) || solidGround(groundAt(state, i % state.width, Math.floor(i / state.width)))) return;
  const z = t.zones.find((q) => q.blood === true && q.by === m.id);
  if (z === undefined) t.zones.push({ tiles: [i], left: 9999, lava: false, blood: true, by: m.id });
  else if (!z.tiles.includes(i) && z.tiles.length < 8) z.tiles.push(i);
}
function spill(state: GameState, m: Monster, n: number): void {
  const list = shuffle(state, arenaOf(state, m).filter((i) => bare(state, i, 1)));
  const out: number[] = [];
  for (const i of list) {
    if (out.length >= n) break;
    if (out.some((o) => cheb(o % state.width, Math.floor(o / state.width), i % state.width, Math.floor(i / state.width)) < 2)) continue;
    out.push(i);
    addPool(state, m, i);
  }
}

/** 단계가 바뀔 때가 되었으면 바꾼다. 부하를 부르는 일은 summon이 한다 */
export function stepStage(state: GameState, m: Monster, summon: () => void): void {
  const t = state.turn;
  const b = m.boss;
  const s = stageOf(m);
  if (t === undefined || b === undefined || s === 3 || m.hp > stageFloor(m) || BOSS_STAGES[m.kind] === undefined) return;
  const next = s === 1 ? 2 : 3;
  b.stage = next;
  b.stageTurn = t.n;
  b.phase = 2;
  b.step = 0;
  b.rest = 1;
  b.next = 0;
  b.regenTicks = 0;
  m.groggy = 0;
  m.stun = 0;
  m.regroup = 0;
  m.poise = Math.max(m.poise, m.maxPoise);
  m.castingCheckId = -1;
  t.winds = t.winds.filter((w) => w.monsterId !== m.id);
  if ((b.carry ?? 0) > 0) {
    m.hp = Math.max(stageFloor(m) + 1, m.hp - (b.carry ?? 0));
    b.carry = undefined;
  }
  const info = BOSS_STAGES[m.kind]?.[next - 1];
  say(state, `${defOf(state, m).name} ${next}단계: ${info?.title ?? ''}`);
  if (info !== undefined) state.events.push({ type: 'info', text: info.tip });
  const room = shuffle(state, arenaOf(state, m));
  switch (m.kind) {
    case 'boneKing':
      if (next === 2) {
        summon();
        put(state, m, room, G_PILLAR, 2, 2, 3);
      } else put(state, m, room, G_PILLAR, 2, 2, 3);
      break;
    case 'fleshGolem':
      if (next === 2) {
        b.regenTicks = 50;
        b.regenBreak = 0;
        b.regenBreakNeed = state.squad !== null ? 65 : 40;
        b.regenHitSlots = [];
      } else {
        const made = put(state, m, room, G_PIT, 4, 2, 2);
        if (made.length > 0) say(state, '바닥이 무너져 구덩이가 생겼다!');
      }
      break;
    case 'countVlad':
      spill(state, m, 4);
      if (next === 2) {
        b.rest = 0;
        b.step = 8;
      }
      break;
    case 'duchessIsolde':
      if (next === 2) {
        const n = douse(state, m, 2);
        jump(state, m, 3, 5);
        say(state, `이졸데가 촛불을 끄고 사라졌다 다시 나타났다!${n > 0 ? ` 횃불 ${n}개가 꺼졌다` : ''}`);
        const p = room.find((i) => bare(state, i, 2));
        if (p !== undefined) {
          const g = createMonster(state.monsters.length, 'candleMaid', p % state.width, Math.floor(p / state.width), m.roomId, 'normal');
          g.active = g.noticed = g.bossSummon = true;
          toughen(state, g);
          state.monsters.push(g);
          say(state, '촛불 시녀가 주인을 부축하러 나타났다');
        }
      } else {
        douse(state, m, 99);
        jump(state, m, 3, 5);
        say(state, '방 안의 모든 횃불이 꺼졌다');
        b.step = 7;
      }
      break;
    case 'lordMalok':
      if (next === 2) b.step = 8;
      break;
    case 'warlordAskar':
      if (next === 2) put(state, m, room, G_OIL, 9, 2, 1);
      else put(state, m, room, G_BARREL, 3, 2, 3);
      break;
    default:
  }
}

// ---- 보스 차례 -----------------------------------------------------------------

/** 보스 차례. 특별한 행동을 했으면 true */
export function stageTurn(state: GameState, m: Monster): boolean {
  const t = state.turn;
  const b = m.boss;
  if (t === undefined || b === undefined || BOSS_STAGES[m.kind] === undefined) return false;
  if ((b.rest ?? 0) > 0) {
    b.rest = (b.rest ?? 1) - 1;
    return true;
  }
  if (cheb(m.x, m.y, state.hero.x, state.hero.y) > 8) return false;
  const s = stageOf(m);
  const atk = defOf(state, m).atk;
  const step = (b.step = (b.step ?? 0) + 1);
  const W = state.width;
  if (bossMove(state, m, s, step)) return true;
  switch (m.kind) {
    case 'boneKing':
      if (s === 3 && step >= (b.next ?? 0) && boneScream(state, m)) {
        b.next = step + 8;
        return true;
      }
      return false;
    case 'fleshGolem':
      if (s === 3 && step >= (b.next ?? 0) && lineCharge(state, m, '폭주 돌진', 330)) {
        b.next = step + 4;
        return true;
      }
      return false;
    case 'countVlad': {
      if (s === 1) return false;
      if (step % 10 === 9) {
        bossPattern(state, m, '적월의 핏빛 파도', 'bloodWave', pct(atk, 210));
        say(state, '블라드: 핏빛 파도! 물결 사이의 빈 고리로 움직이세요');
        if (s === 3) spill(state, m, 2);
        return true;
      }
      if (s === 3 && step % 4 === 1) {
        // 웅덩이를 타고 영웅 곁으로 옮겨 온다
        const h = state.hero;
        const to = pools(state, m)
          .filter((i) => i !== m.y * W + m.x && monsterAt(state, i % W, Math.floor(i / W)) === undefined && !heroAt(state, i % W, Math.floor(i / W)))
          .sort((p, q) => cheb(p % W, Math.floor(p / W), h.x, h.y) - cheb(q % W, Math.floor(q / W), h.x, h.y))[0];
        if (to === undefined) return false;
        m.x = to % W;
        m.y = Math.floor(to / W);
        say(state, '블라드가 박쥐 떼로 흩어져 웅덩이에서 솟아올랐다!');
        return true;
      }
      return false;
    }
    case 'duchessIsolde':
      if (s === 3 && step % 10 === 8) return dirge(state, m);
      if (s >= 2 && step % 9 === 5) {
        bossPattern(state, m, '통곡의 물결', 'bloodWave', pct(atk, 205));
        say(state, '이졸데: 통곡의 물결! 물결 사이의 빈 고리로 움직이세요');
        return true;
      }
      return false;
    case 'lordMalok':
      if (s === 1) return false;
      if (step % 11 === 9) {
        bossPattern(state, m, '심연 업화 대폭발', 'hellEruption', pct(atk, 220));
        say(state, '말로크: 업화 대폭발! 바닥이 번갈아 터진다. 매 턴 한 칸씩 움직이세요');
        return true;
      }
      if (step % 6 === 2) {
        lavaVein(state, m);
        return false;
      }
      return false;
    case 'warlordAskar':
      if (s >= 2 && step % 11 === 9) {
        bossPattern(state, m, '화염 진군', 'hellEruption', pct(atk, 210));
        say(state, '아스카르: 화염 진군! 바닥이 번갈아 터진다. 매 턴 한 칸씩 움직이세요');
        return true;
      }
      if (s === 3 && step >= (b.next ?? 0) && lineCharge(state, m, '총공격', 320)) {
        b.next = step + 5;
        return true;
      }
      if (step % 5 === 2) {
        const p = shuffle(state, arenaOf(state, m)).find((i) => {
          const d = cheb(i % W, Math.floor(i / W), state.hero.x, state.hero.y);
          return d >= 1 && d <= 2 && bare(state, i, 1) && hasLineOfSight(state, state.hero.x, state.hero.y, i % W, Math.floor(i / W));
        });
        if (p === undefined || state.ground === undefined) return false;
        state.ground[p] = G_BARREL;
        lightBarrel(state, p, 1);
        say(state, '아스카르가 불붙은 화약통을 던졌다! 걷어차서 되돌려 주세요');
        return true;
      }
      return false;
    default:
      return false;
  }
}

/** 용암 맥: 영웅이 선 줄과 어긋난 줄 하나가 달아오른다 */
function lavaVein(state: GameState, m: Monster): void {
  const t = state.turn;
  if (t === undefined) return;
  const W = state.width;
  const h = state.hero;
  const across = roll(state, 2) === 0;
  const off = roll(state, 2) === 0 ? 2 : -2;
  const tiles = arenaOf(state, m).filter((i) => {
    const v = across ? Math.floor(i / W) : i % W;
    const me = across ? h.y : h.x;
    return (v === me || v === me + off) && !solidGround(groundAt(state, i % W, Math.floor(i / W)));
  });
  if (tiles.length === 0) return;
  t.zones.push({ tiles, left: 7, lava: true, by: m.id, soon: 2 });
  say(state, '용암 맥이 달아오른다! 노란 줄에서 벗어나세요');
}

/** 매 턴: 달아오르는 바닥 · 웅덩이의 회복 · 장송곡의 빛 · 가라앉는 방 */
export function stageUpkeep(state: GameState): void {
  const t = state.turn;
  if (t === undefined) return;
  t.zones = t.zones.filter((z) => z.by === undefined || state.monsters[z.by]?.alive === true);
  for (const z of t.zones) if ((z.soon ?? 0) > 0) z.soon = (z.soon ?? 1) - 1;
  const W = state.width;
  // 쓰러진 보스의 큰 기술은 사라지고, 빛은 켤 때마다 다시 센다
  for (const w of t.winds) if (w.dark === true) relight(state, w);
  const m = state.monsters.find((x) => x.alive && x.active && x.boss?.stage !== undefined && BOSS_STAGES[x.kind] !== undefined);
  if (m === undefined || m.boss === undefined) return;
  const b = m.boss;
  const s = stageOf(m);
  if (m.kind === 'countVlad' && s >= 2) {
    const list = pools(state, m);
    if (list.includes(m.y * W + m.x) && m.groggy === 0 && m.hp < m.maxHp) {
      const heal = Math.min(m.maxHp - m.hp, Math.max(1, pct(m.maxHp, 4)));
      m.hp += heal;
      for (const z of t.zones) if (z.blood === true && z.by === m.id) z.tiles = z.tiles.filter((i) => i !== m.y * W + m.x);
      say(state, `블라드가 핏빛 웅덩이를 빨아들였다 (체력 +${heal})`);
    }
    if (s === 3 && list.length === 0) {
      if ((b.vulnTicks ?? 0) <= 0) {
        deedAll(state, 'starve');
        say(state, '웅덩이가 모두 말랐다! 굶주린 블라드가 약해졌다');
      }
      b.vulnTicks = Math.max(b.vulnTicks ?? 0, 15);
    }
  }
  if (m.kind === 'lordMalok' && s === 3 && t.n - (b.stageTurn ?? t.n) === (b.ring ?? 0) * 7 + 3) {
    const q = boxOf(state, m);
    const r = b.ring ?? 0;
    if (q.x1 - q.x0 + 1 - 2 * (r + 1) >= 5 && q.y1 - q.y0 + 1 - 2 * (r + 1) >= 3) {
      const tiles = arenaOf(state, m).filter((i) => {
        const x = i % W;
        const y = Math.floor(i / W);
        return Math.min(x - q.x0, q.x1 - x, y - q.y0, q.y1 - y) === r;
      });
      t.zones.push({ tiles, left: 9999, lava: true, by: m.id, soon: 2 });
      say(state, '방 가장자리가 용암에 잠기기 시작한다! 안쪽으로 들어가세요');
      b.ring = r + 1;
    }
  }
}
function relight(state: GameState, w: TurnWind): void {
  const m = state.monsters[w.monsterId];
  if (m === undefined || !m.alive) return;
  const all = wholeRoom(state, m);
  const lit = (i: number): boolean => isLit(state, i % state.width, Math.floor(i / state.width));
  w.safe = all.filter(lit);
  w.tiles = all.filter((i) => !lit(i));
}

/** 큰 기술이 끝났다: 함성을 막아 낸 기둥은 무너지고, 이졸데는 화로를 끈다 */
export function ultDone(state: GameState, m: Monster, w: TurnWind): void {
  const g = state.ground;
  if (g === undefined) return;
  const arena = arenaOf(state, m);
  eachHero(state, () => {
    const i = state.hero.y * state.width + state.hero.x;
    if (arena.includes(i) && !w.tiles.includes(i)) deed(state, w.dark === true ? 'dirge' : 'scream');
  });
  for (const i of arena) {
    if (w.dark === true && g[i] === G_BRAZIER_LIT) g[i] = G_BRAZIER;
    else if (w.dark !== true && g[i] === G_PILLAR) g[i] = G_NONE;
  }
  if (w.dark === true) {
    // 노래가 끝나면 잠시 숨을 고른다
    if (m.boss !== undefined) {
      m.boss.rest = 2;
      m.boss.vulnTicks = 45;
    }
    say(state, '노래가 끝났다! 이졸데가 숨을 고르는 4턴 동안 피해가 늘어난다. 화로의 불은 꺼졌다');
  } else say(state, '함성에 뼈 기둥이 모두 무너졌다');
}
