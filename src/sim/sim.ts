import { ENCOUNTER_RANGE, GAUGE_MAX, TILE_PORTAL, TILE_WALL } from './constants';
import { CLASSES, SKILL_IDS, type ClassId, type SkillId } from './data';
import { startEncounter, stepCombat, tickHeroCooldowns, trySwap, useItem } from './combat';
import { generateDungeon } from './dungeon';
import { createRng } from './rng';
import { deriveStats } from './stats';
import type { Cmd, Dir, GameState, InputLogEntry, Monster, Phase } from './types';
import { manhattan } from './util';
import { isVisible, revealAround } from './vision';
import { monsterAt, stepWorldMonsters } from './world';

export interface GameOptions {
  seed: number;
  classId: ClassId;
}

const DIRS: Record<Dir, readonly [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

export function createGame(opts: GameOptions): GameState {
  const rng = createRng(opts.seed);
  const layout = generateDungeon(rng);
  const cls = CLASSES[opts.classId];
  const derived = deriveStats(cls.stats, cls.equipCost);
  const skillCds = {} as Record<SkillId, number>;
  for (const id of SKILL_IDS) skillCds[id] = 0;
  const startRoom = layout.roomOf[layout.start.y * layout.width + layout.start.x];
  const state: GameState = {
    seed: opts.seed,
    tick: 0,
    width: layout.width,
    height: layout.height,
    tiles: layout.tiles,
    roomOf: layout.roomOf,
    rooms: layout.rooms,
    hero: {
      x: layout.start.x,
      y: layout.start.y,
      classId: opts.classId,
      stats: { ...cls.stats },
      derived,
      hp: derived.maxHp,
      maxHp: derived.maxHp,
      moveGauge: GAUGE_MAX,
      combatGauge: 0,
      weapons: cls.weapons,
      weaponIdx: 0,
      skillCds,
      swapCd: 0,
      itemCd: 0,
      retreatCd: 0,
      backstepCd: 0,
      items: { ...cls.items },
      encounterImmune: 0,
    },
    monsters: layout.monsters,
    phase: 'explore',
    encounter: null,
    currentRoom: startRoom,
    explored: new Uint8Array(layout.width * layout.height),
    events: [],
    rng: (opts.seed ^ 0x9e3779b9) >>> 0,
  };
  if (startRoom >= 0) state.rooms[startRoom].entered = true;
  revealAround(state);
  updateSeen(state);
  return state;
}

/** 1틱 진행. 같은 시드와 같은 입력 열이면 항상 같은 결과가 나온다. */
export function step(state: GameState, cmd: Cmd): void {
  state.events.length = 0;
  state.tick++;
  const phase = phaseOf(state);
  if (phase === 'escaped' || phase === 'dead') return;
  tickHeroCooldowns(state.hero);
  if (phase === 'combat') {
    stepCombat(state, cmd);
    return;
  }
  stepExplore(state, cmd);
}

/** 입력 로그를 처음부터 재생한다. 서버 검증과 리플레이에서 같은 함수를 쓴다. */
export function replay(opts: GameOptions, log: readonly InputLogEntry[], endTick: number): GameState {
  const state = createGame(opts);
  let p = 0;
  for (let t = 1; t <= endTick; t++) {
    while (p < log.length && log[p].tick < t) p++;
    let cmd: Cmd = null;
    if (p < log.length && log[p].tick === t) {
      cmd = log[p].cmd;
      p++;
    }
    step(state, cmd);
  }
  return state;
}

/** 상태 비교용 간단한 해시 (클라이언트 결과와 서버 재생 결과 비교 등) */
export function stateHash(state: GameState): number {
  let hash = 0x811c9dc5;
  const mix = (v: number): void => {
    hash = Math.imul(hash ^ (v | 0), 0x01000193) >>> 0;
  };
  const h = state.hero;
  mix(state.tick);
  mix(state.rng);
  mix(h.x);
  mix(h.y);
  mix(h.hp);
  mix(h.moveGauge);
  mix(h.combatGauge);
  mix(h.weaponIdx);
  for (const m of state.monsters) {
    mix(m.x);
    mix(m.y);
    mix(m.hp);
    mix(m.poise);
    mix(m.moveGauge);
    mix(m.combatGauge);
    mix((m.active ? 1 : 0) | (m.alive ? 2 : 0));
  }
  const phase = phaseOf(state);
  mix(phase === 'explore' ? 0 : phase === 'combat' ? 1 : phase === 'escaped' ? 2 : 3);
  const enc = state.encounter;
  if (enc !== null) {
    mix(enc.leaderId);
    mix(enc.distance);
    mix(enc.checks.length);
  }
  return hash >>> 0;
}

// ---------------------------------------------------------------------------

/** 타입 좁히기를 피하기 위한 접근자 */
function phaseOf(state: GameState): Phase {
  return state.phase;
}

function stepExplore(state: GameState, cmd: Cmd): void {
  const h = state.hero;
  if (h.encounterImmune > 0) h.encounterImmune--;
  // 이동 게이지: 탐지력에 따라 차고, 가득 차면 입력을 기다린다
  h.moveGauge = Math.min(GAUGE_MAX, h.moveGauge + h.derived.moveFill);
  if (cmd !== null) {
    if (cmd.kind === 'move' && h.moveGauge >= GAUGE_MAX) movePlayer(state, cmd.dir);
    else if (cmd.kind === 'item') useItem(state, cmd.item);
    else if (cmd.kind === 'swap') trySwap(state);
  }
  if (phaseOf(state) !== 'explore') return;
  stepWorldMonsters(state, null);
  detectEncounter(state);
  updateSeen(state);
}

function movePlayer(state: GameState, dir: Dir): void {
  const h = state.hero;
  const [dx, dy] = DIRS[dir];
  const nx = h.x + dx;
  const ny = h.y + dy;
  if (nx < 0 || ny < 0 || nx >= state.width || ny >= state.height) return;
  const tile = state.tiles[ny * state.width + nx];
  if (tile === TILE_WALL) return;
  if (monsterAt(state, nx, ny)) return;

  h.x = nx;
  h.y = ny;
  h.moveGauge = 0;
  revealAround(state);
  enterRoomIfNeeded(state);

  if (tile === TILE_PORTAL) {
    // 임시: 포탈에 닿으면 즉시 탈출. 페이즈별 랜덤 탈출구와 충전 시퀀스는 3단계.
    state.phase = 'escaped';
    state.events.push({ type: 'escaped', text: '포탈로 탈출했다' });
  }
}

/** 방에 처음 도착하면 그 방의 몬스터를 깨운다 */
function enterRoomIfNeeded(state: GameState): void {
  const r = state.roomOf[state.hero.y * state.width + state.hero.x];
  state.currentRoom = r;
  if (r < 0) return;
  const room = state.rooms[r];
  if (room.entered) return;
  room.entered = true;
  let activated = 0;
  for (const m of state.monsters) {
    if (m.alive && !m.active && m.roomId === r) {
      m.active = true;
      m.moveGauge = 0;
      activated++;
    }
  }
  const text = activated > 0 ? `방에 들어섰다: 몬스터 ${activated}마리가 깨어났다` : '방에 들어섰다: 비어 있다';
  state.events.push({ type: 'room', text });
}

/**
 * 보이는 활성 몬스터가 3칸 안에 들어오면 조우한다 (그때의 칸 수가 전투 시작 거리).
 * 직전 틱에 안 보이던 몬스터가 갑자기 바로 옆에 나타나면 기습이다.
 */
function detectEncounter(state: GameState): void {
  const h = state.hero;
  if (h.encounterImmune > 0) return;
  let leader: Monster | null = null;
  let best = 99;
  for (const m of state.monsters) {
    if (!m.alive || !m.active) continue;
    const d = manhattan(m.x, m.y, h.x, h.y);
    if (d > ENCOUNTER_RANGE || !isVisible(state, m.x, m.y)) continue;
    if (d < best || (d === best && leader !== null && m.id < leader.id)) {
      best = d;
      leader = m;
    }
  }
  if (leader === null) return;
  startEncounter(state, leader, best, !leader.seen && best === 1);
}

function updateSeen(state: GameState): void {
  for (const m of state.monsters) {
    if (m.alive) m.seen = isVisible(state, m.x, m.y);
  }
}
