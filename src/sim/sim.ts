import { ENCOUNTER_RANGE, GAUGE_MAX, PHASE_TICKS, SPRINT_COST, TICK_MS, TILE_WALL } from './constants';
import { CLASSES, SKILL_IDS, type ClassId, type ItemId, type MonsterDef, type SkillId } from './data';
import { startEncounter, stepCombat, tickHeroCooldowns, trySwap, useItem } from './combat';
import { generateDungeon } from './dungeon';
import {
  addChest,
  addStash,
  addToBag,
  EQUIP_SLOTS,
  emptyEquipment,
  handleInventoryCmd,
  openContainerHere,
  placeInBag,
  placeInPocket,
  recomputeHero,
  slotsForItem,
} from './inventory';
import { cloneItem, CONSUMABLE_STACK, makeItem, stackCount } from './items';
import { firstExitTick, initPhases, isCollapsedAt, openExitAt, stepPhases, updateExtraction } from './phases';
import { createRng } from './rng';
import { deriveStats } from './stats';
import type { Cmd, Dir, EquipSlot, GameState, Hero, InputLogEntry, Item, Monster, Phase } from './types';
import { manhattan } from './util';
import { isVisible, revealAround } from './vision';
import { monsterAt, stepWorldMonsters } from './world';

export interface GameOptions {
  seed: number;
  classId: ClassId;
  /** 페이즈 길이 배율 % (테스트용으로 줄일 때 25 등). 기본 100 */
  timeScalePct?: number;
  /** 입장 전 로비에서 시작 (창고·장비 정리) */
  lobby?: boolean;
  /** 저장된 장비. 없거나 무기가 빠지면 기본 장비로 채운다 */
  loadout?: Partial<Record<EquipSlot, Item>> | null;
  /** 안전 주머니에 들어 있던 아이템 */
  pocket?: readonly Item[];
  /** 창고 아이템 (로비에서만 꺼낼 수 있다) */
  stash?: readonly Item[];
}

const DIRS: Record<Dir, readonly [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

/** 직업 기본 스탯의 새 영웅 (장비·체력은 equipLoadout + recomputeHero에서) */
export function newHero(classId: ClassId, x: number, y: number): Hero {
  const cls = CLASSES[classId];
  const skillCds = {} as Record<SkillId, number>;
  for (const id of SKILL_IDS) skillCds[id] = 0;
  return {
    x,
    y,
    classId,
    stats: { ...cls.stats },
    derived: deriveStats(cls.stats, 0),
    hp: 0,
    maxHp: 0,
    moveGauge: GAUGE_MAX,
    combatGauge: 0,
    weapons: ['shortsword', 'shortsword'],
    weaponIdx: 0,
    gear: { armor: 0, armorPct: 0, equipCost: 0, judgeMs: 0, counterPct: 0, retreatPct: 0 },
    skillCds,
    swapCd: 0,
    itemCd: 0,
    retreatCd: 0,
    backstepCd: 0,
    encounterImmune: 0,
    stamina: 0,
    sprint: false,
    winded: false,
    hpCutPct: 0,
  };
}

export function createGame(opts: GameOptions): GameState {
  const rng = createRng(opts.seed);
  const layout = generateDungeon(rng);
  const scale = opts.timeScalePct ?? 100;
  const startRoom = layout.roomOf[layout.start.y * layout.width + layout.start.x];
  const state: GameState = {
    seed: opts.seed,
    rival: null,
    tick: 0,
    width: layout.width,
    height: layout.height,
    tiles: layout.tiles,
    roomOf: layout.roomOf,
    rooms: layout.rooms,
    hero: newHero(opts.classId, layout.start.x, layout.start.y),
    monsters: layout.monsters,
    phase: opts.lobby === true ? 'lobby' : 'explore',
    encounter: null,
    currentRoom: startRoom,
    explored: new Uint8Array(layout.width * layout.height),
    events: [],
    rng: (opts.seed ^ 0x9e3779b9) >>> 0,
    lootRng: (opts.seed ^ 0x85ebca6b) >>> 0,
    phaseIdx: 0,
    phaseEndTick: 0,
    phaseLengths: PHASE_TICKS.map((t) => Math.max(100, Math.floor((t * scale) / 100))),
    collapsed: new Uint8Array(layout.width * layout.height),
    exits: [],
    nextExitId: 1,
    nextExitTick: -1,
    containers: [],
    nextContainerId: 1,
    bag: [],
    pocket: [],
    equipment: emptyEquipment(),
    stashLeft: [],
    nextItemId: 1,
    extract: null,
    stalkerSpawned: false,
    kills: {},
    endReason: '',
    party: null,
    me: 0,
    collapsedAll: false,
    mates: null,
  };
  for (const c of layout.chests) addChest(state, c.x, c.y);
  equipLoadout(state, opts.loadout ?? null);
  const stashItems = [...state.stashLeft, ...(opts.stash ?? []).map((it) => cloneItem(state, it))];
  state.stashLeft = [];
  // 안전 주머니에 안 들어가는 것(규칙이 바뀐 경우 등)은 창고로 돌린다
  for (const it of opts.pocket ?? []) {
    const copy = cloneItem(state, it);
    if (!placeInPocket(state, copy)) stashItems.push(copy);
  }
  if (opts.lobby === true) addStash(state, stashItems);
  else state.stashLeft = stashItems;
  recomputeHero(state);
  state.hero.stamina = state.hero.derived.staminaMax;
  if (startRoom >= 0) state.rooms[startRoom].entered = true;
  initPhases(state);
  revealAround(state);
  updateSeen(state);
  return state;
}

/** 저장된 장비를 끼우고, 빈 무기 칸은 직업 기본 장비로 채운다 (저장된 장비가 없으면 기본 장비 전부) */
export function equipLoadout(state: GameState, loadout: Partial<Record<EquipSlot, Item>> | null): void {
  const starter = CLASSES[state.hero.classId].starter;
  // 가방을 먼저 끼워야 가방 크기가 정해진다 (뒤에서 가방에 넣는 것들이 들어갈 자리)
  for (const slot of ['bag' as const, ...EQUIP_SLOTS.filter((x) => x !== 'bag')]) {
    const saved = loadout?.[slot];
    if (saved !== undefined) {
      const it = cloneItem(state, saved);
      if (slotsForItem(state, it).includes(slot)) {
        state.equipment[slot] = it;
        continue;
      }
      if (!placeInBag(state, it)) state.stashLeft.push(it);
    }
    const base = starter[slot];
    const needsWeapon = slot === 'main' || slot === 'sub';
    if (base !== undefined && (loadout === null || needsWeapon)) state.equipment[slot] = makeItem(state, base);
  }
  if (loadout !== null) return;
  // 기본 장비를 받을 때(처음·사망 후)는 기본 소모품도 가방에 넣어 준다
  const supplies = CLASSES[state.hero.classId].supplies;
  for (const id of Object.keys(supplies) as ItemId[]) {
    let left = supplies[id] ?? 0;
    while (left > 0) {
      const it = makeItem(state, id, 'common', Math.min(CONSUMABLE_STACK, left));
      left -= stackCount(it);
      if (addToBag(state, it) === 'none') state.stashLeft.push(it);
    }
  }
}

/** 로비: 인벤토리 정리 명령 (시간이 흐르지 않고 입력 로그에도 들어가지 않는다) */
/**
 * 결투장: 상대 장비로 만든 고스트와 바로 붙는다 (거리 1, 대치).
 * 내 장비로 싸우고 소모품은 없다. 페이즈·붕괴·탈출구가 없고, 고스트가 쓰러지면 승리(탐험 상태로 돌아옴), 내가 쓰러지면 패배.
 */
export function createDuel(opts: { seed: number; classId: ClassId; loadout: Partial<Record<EquipSlot, Item>> | null; rival: MonsterDef }): GameState {
  const state = createGame({ seed: opts.seed, classId: opts.classId, lobby: true, loadout: opts.loadout });
  state.phase = 'explore';
  state.containers = [];
  state.stashLeft = [];
  state.bag = [];
  state.pocket = [];
  state.exits = [];
  state.nextExitTick = -1;
  state.phaseLengths = [1_000_000_000];
  state.phaseEndTick = 1_000_000_000;
  state.rival = opts.rival;
  const h = state.hero;
  h.hp = h.maxHp;
  let spot: { x: number; y: number } = { x: h.x, y: h.y };
  for (const [dx, dy] of Object.values(DIRS)) {
    const x = h.x + dx;
    const y = h.y + dy;
    if (x >= 0 && y >= 0 && x < state.width && y < state.height && state.tiles[y * state.width + x] !== TILE_WALL) {
      spot = { x, y };
      break;
    }
  }
  const def = opts.rival;
  const m: Monster = {
    id: 0,
    kind: 'rival',
    x: spot.x,
    y: spot.y,
    roomId: state.roomOf[spot.y * state.width + spot.x],
    active: true,
    alive: true,
    seen: true,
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
  state.monsters = [m];
  startEncounter(state, m, 1, false);
  state.events.length = 0;
  return state;
}

export function applyLobbyCmd(state: GameState, cmd: Cmd): void {
  if (phaseOf(state) !== 'lobby') return;
  state.events.length = 0;
  handleInventoryCmd(state, cmd);
}

/** 던전 입장: 창고에 남긴 것은 따로 보관하고 시간이 흐르기 시작한다 */
export function enterDungeon(state: GameState): void {
  if (phaseOf(state) !== 'lobby') return;
  const stash = state.containers.find((c) => c.kind === 'stash');
  state.stashLeft = stash === undefined ? [] : stash.items;
  state.containers = state.containers.filter((c) => c.kind !== 'stash');
  state.phase = 'explore';
  state.events.length = 0;
  const first = firstExitTick(state);
  const at = first < 0 ? '' : ` · 첫 탈출구는 ${Math.floor((first * TICK_MS) / 60000)}분 ${Math.floor(((first * TICK_MS) / 1000) % 60)}초에 열린다`;
  state.events.push({ type: 'phase', text: `던전에 들어섰다. 페이즈 1/${state.phaseLengths.length}${at}` });
}

/** 1틱 진행. 같은 시드와 같은 입력 열이면 항상 같은 결과가 나온다. */
export function step(state: GameState, cmd: Cmd): void {
  if (phaseOf(state) === 'lobby') return;
  state.events.length = 0;
  state.tick++;
  if (isOver(state)) return;
  tickHeroCooldowns(state.hero);
  // 던전 붕괴 시간은 탐험 중이든 전투 중이든 흐른다
  stepPhases(state);
  if (isOver(state)) return;
  if (phaseOf(state) === 'combat') {
    stepCombat(state, cmd);
    return;
  }
  stepExplore(state, cmd);
}

/** 입력 로그를 처음부터 재생한다. 서버 검증과 리플레이에서 같은 함수를 쓴다. */
export function replay(opts: GameOptions, log: readonly InputLogEntry[], endTick: number): GameState {
  const state = createGame({ ...opts, lobby: false });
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
  mix(state.lootRng);
  mix(state.phaseIdx);
  mix(h.x);
  mix(h.y);
  mix(h.hp);
  mix(h.moveGauge);
  mix(h.combatGauge);
  mix(h.weaponIdx);
  for (const e of state.bag) {
    mix(e.item.id);
    mix(e.x);
    mix(e.y);
  }
  for (const e of state.pocket) mix(e.item.id);
  for (const s of EQUIP_SLOTS) mix(state.equipment[s]?.id ?? 0);
  mix(state.containers.length);
  mix(state.exits.length);
  mix(state.extract === null ? -1 : state.extract.progress);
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
  mix(phase === 'explore' ? 0 : phase === 'combat' ? 1 : phase === 'escaped' ? 2 : phase === 'dead' ? 3 : 4);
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

function isOver(state: GameState): boolean {
  const p = phaseOf(state);
  return p === 'escaped' || p === 'dead';
}

export { isOver as isRunOver };

function stepExplore(state: GameState, cmd: Cmd): void {
  exploreCmd(state, cmd);
  stepWorldMonsters(state, null);
  exploreAfter(state);
}

/** 탐험 1틱의 앞부분: 이동 게이지와 입력 (몬스터 이동 전) */
export function exploreCmd(state: GameState, cmd: Cmd): void {
  const h = state.hero;
  if (h.encounterImmune > 0) h.encounterImmune--;
  // 이동 게이지: 탐지력에 따라 차고, 가득 차면 입력을 기다린다
  // 걷는 동안 남은 게이지가 다음 칸으로 넘어가도록 최대치를 한 틱 분량만큼 넉넉히 둔다
  h.moveGauge = Math.min(GAUGE_MAX + h.derived.moveFill - 1, h.moveGauge + h.derived.moveFill);
  if (cmd !== null) {
    if (cmd.kind === 'move' && h.moveGauge >= GAUGE_MAX) moveStep(state, cmd.dir);
    else if (cmd.kind === 'sprint') {
      h.sprint = cmd.on;
      state.events.push({ type: 'sprint', text: cmd.on ? '달리기 켬 (한 번에 2칸)' : '달리기 끔' });
    } else if (cmd.kind === 'item') useItem(state, cmd.item);
    else if (cmd.kind === 'swap') trySwap(state);
    else handleInventoryCmd(state, cmd);
  }
}

/** 탐험 1틱의 뒷부분: 조우 판정 · 시야 · 탈출 충전 (몬스터 이동 후) */
export function exploreAfter(state: GameState): void {
  detectEncounter(state);
  if (state.party === null) updateSeen(state);
  if (phaseOf(state) === 'explore') updateExtraction(state);
}

/**
 * 이동 게이지가 찼을 때의 한 걸음. 달리기를 켜 두었고 스테미너가 있으면 같은 방향으로 한 칸 더 간다.
 * 상자·시체·탈출구 위에 서거나 조우가 일어나면 두 번째 칸은 가지 않는다.
 * 남은 게이지는 다음 걸음으로 넘어간다 (평균 이동 시간이 틱 단위로 뭉개지지 않게).
 */
function moveStep(state: GameState, dir: Dir): void {
  const h = state.hero;
  if (!movePlayer(state, dir)) return;
  h.moveGauge -= GAUGE_MAX;
  if (!h.sprint || h.winded || h.stamina < SPRINT_COST) return;
  if (state.containers.some((c) => c.kind !== 'stash' && c.x === h.x && c.y === h.y) || openExitAt(state, h.x, h.y) !== undefined) return;
  detectEncounter(state);
  if (phaseOf(state) !== 'explore') return;
  if (!movePlayer(state, dir)) return;
  h.stamina -= SPRINT_COST;
  if (h.stamina < SPRINT_COST) {
    h.winded = true;
    state.events.push({ type: 'sprint', text: '숨이 찬다: 스테미너가 조금 찰 때까지 달릴 수 없다' });
  }
}

/** 한 칸 이동. 움직였으면 true */
function movePlayer(state: GameState, dir: Dir): boolean {
  const h = state.hero;
  const [dx, dy] = DIRS[dir];
  const nx = h.x + dx;
  const ny = h.y + dy;
  if (nx < 0 || ny < 0 || nx >= state.width || ny >= state.height) return false;
  if (state.tiles[ny * state.width + nx] === TILE_WALL) return false;
  // 무너진 곳으로는 들어갈 수 없다 (안에 있었다면 빠져나오는 건 가능)
  if (isCollapsedAt(state, nx, ny) && !isCollapsedAt(state, h.x, h.y)) return false;
  if (monsterAt(state, nx, ny)) return false;

  h.x = nx;
  h.y = ny;
  revealAround(state);
  enterRoomIfNeeded(state);
  openContainerHere(state);
  return true;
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
  const text = activated > 0 ? `방 ${r + 1}에 들어섰다: 몬스터 ${activated}마리가 깨어났다` : `방 ${r + 1}에 들어섰다: 비어 있다`;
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
    // 재정비 중인 상대(후퇴로 떼어 냄)와는 다시 싸우지 않는다
    if (!m.alive || !m.active || m.regroup > 0) continue;
    if (m.engaged >= 0 && m.engaged !== state.me) continue; // 다른 파티원과 싸우는 몬스터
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

export function updateSeen(state: GameState): void {
  for (const m of state.monsters) {
    if (m.alive) m.seen = isVisible(state, m.x, m.y);
  }
}
