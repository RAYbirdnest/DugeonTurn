import { ENCOUNTER_RANGE, GAUGE_MAX, isBlockingTile, PHASE_TICKS, RANGED_ENCOUNTER_RANGE, SPRINT_COST, TICK_MS, TILE_DOOR, TILE_FLOOR, TILE_WALL } from './constants';
import { CLASS_SKILLS, CLASSES, DIFFICULTY_LABEL, SKILL_IDS, THEME_LABEL, type ClassId, type Difficulty, type DungeonTheme, type ItemId, type MonsterDef, type SkillId } from './data';
import { currentWeapon, slowedFill, startEncounter, stepCombat, tickHeroCooldowns, tickHeroDebuffs, trySwap, useItem } from './combat';
import { createMonster, generateDungeon } from './dungeon';
import {
  accessibleContainer,
  addChest,
  addStash,
  addToBag,
  bagCount,
  consumeFromBag,
  EQUIP_SLOTS,
  emptyEquipment,
  emptyGear,
  handleInventoryCmd,
  openContainerHere,
  placeInBag,
  placeInPocket,
  pushStacked,
  recomputeHero,
  slotsForItem,
} from './inventory';
import { cloneItem, CONSUMABLE_STACK, makeItem, stackCount } from './items';
import { emptyFog, firstExitTick, initPhases, isInFog, openExitAt, stepPhases, updateExtraction } from './phases';
import { emptyMods } from './perks';
import { addTrainXp, emptyCamp } from './camp';
import { populateDungeon } from './populate';
import { createRng } from './rng';
import { chooseSite, openSiteHere, SITE_INFO, siteAt } from './sites';
import { deriveStats } from './stats';
import type { CampBonus, Cmd, Dir, EquipSlot, GameState, Hero, InputLogEntry, Item, Monster, Phase, Room } from './types';
import { manhattan } from './util';
import { isVisible, revealAround } from './vision';
import { monsterAt, stepWorldMonsters } from './world';
import { defOf } from './monsters';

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
  /** 던전 난이도 (로비에서 시작하면 입장할 때 정한다) */
  difficulty?: Difficulty;
  /** 던전 테마 (지하미궁 · 저주받은 성) */
  dungeonTheme?: DungeonTheme;
  /** 낀 퍽 (레벨·칸 수는 부르는 쪽에서 맞춰서 넘긴다) */
  perks?: readonly string[];
  /** 들고 가는 직업 스킬 (최대 2개) */
  classSkills?: readonly SkillId[];
  /** 은신처·훈련 스킬 보너스 */
  camp?: CampBonus;
  /** 은신처 지도 탁자 레벨 (탈출구 힌트·입장 시 지도) */
  mapTable?: number;
}

/** 이 직업이 들고 갈 수 있는 스킬만, 최대 2개 (없으면 첫 직업 스킬) */
export function cleanClassSkills(classId: ClassId, ids: readonly unknown[] | undefined): SkillId[] {
  const pool = CLASS_SKILLS[classId];
  const out: SkillId[] = [];
  for (const id of ids ?? []) if (typeof id === 'string' && pool.includes(id as SkillId) && !out.includes(id as SkillId) && out.length < 2) out.push(id as SkillId);
  if (out.length === 0) out.push(CLASSES[classId].classSkill);
  return out;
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
    gear: emptyGear(),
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
    perks: [],
    mods: emptyMods(),
    runXp: 0,
    buffPower: 0,
    siteId: -1,
    openerReady: false,
    lockpickUsed: false,
    cheatDeathUsed: false,
    debuffs: [],
    once: [],
    nextCrit: false,
    classSkills: [cls.classSkill],
    camp: emptyCamp(),
    trainXp: {},
  };
}

export function createGame(opts: GameOptions): GameState {
  const rng = createRng(opts.seed);
  const layout = generateDungeon(rng);
  const scale = opts.timeScalePct ?? 100;
  const startRoom = layout.roomOf[layout.start.y * layout.width + layout.start.x];
  const state: GameState = {
    seed: opts.seed,
    difficulty: opts.difficulty ?? 'normal',
    dungeonTheme: opts.dungeonTheme ?? 'dungeon',
    mapTable: opts.mapTable ?? 0,
    rival: null,
    tick: 0,
    width: layout.width,
    height: layout.height,
    tiles: layout.tiles,
    roomOf: layout.roomOf,
    rooms: layout.rooms,
    hero: newHero(opts.classId, layout.start.x, layout.start.y),
    monsters: [],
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
    fog: emptyFog(layout.width, layout.height),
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
    sites: [],
    hiddenSpawned: false,
    doorMsgTick: -999,
    endReason: '',
    party: null,
    me: 0,
    collapsedAll: false,
    mates: null,
  };
  state.hero.perks = [...(opts.perks ?? [])];
  state.hero.classSkills = cleanClassSkills(opts.classId, opts.classSkills);
  state.hero.camp = { ...(opts.camp ?? emptyCamp()) };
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
  // 몬스터·상자·이벤트·잠긴 방과 페이즈는 던전에 들어설 때 정한다 (로비에서 시작하면 enterDungeon에서)
  if (opts.lobby !== true) {
    populateDungeon(state);
    initPhases(state);
    revealByMapTable(state);
  }
  revealAround(state);
  updateSeen(state);
  return state;
}

/** 저장된 장비만 그대로 끼운다 (QA 7차: 기본 장비·소모품 자동 지급 제거 — 사망 시 알몸, 보급품은 로비에서 수동 수령) */
export function equipLoadout(state: GameState, loadout: Partial<Record<EquipSlot, Item>> | null): void {
  if (loadout === null) return;
  // 가방을 먼저 끼워야 가방 크기가 정해진다 (뒤에서 가방에 넣는 것들이 들어갈 자리)
  for (const slot of ['bag' as const, ...EQUIP_SLOTS.filter((x) => x !== 'bag')]) {
    const saved = loadout[slot];
    if (saved === undefined) continue;
    const it = cloneItem(state, saved);
    if (slotsForItem(state, it).includes(slot)) {
      state.equipment[slot] = it;
      continue;
    }
    if (!placeInBag(state, it)) state.stashLeft.push(it);
  }
}

/** 로비 보급품 수동 수령: 현재 직업의 기본 장비(빈 칸 우선 장착, 남은 것은 가방·창고)와 기본 소모품을 지급한다 */
export function grantStarterSupplies(state: GameState): { equipped: number; toBag: number; toStash: number } {
  const cls = CLASSES[state.hero.classId];
  const stash = state.containers.find((c) => c.kind === 'stash');
  let equipped = 0;
  let toBag = 0;
  let toStash = 0;
  const storeOverflow = (it: Item): void => {
    if (stash !== undefined) pushStacked(stash.items, it);
    else state.stashLeft.push(it);
    toStash++;
  };
  for (const slot of ['bag' as const, ...EQUIP_SLOTS.filter((x) => x !== 'bag')]) {
    const base = cls.starter[slot];
    if (base === undefined) continue;
    const it = makeItem(state, base);
    if (state.equipment[slot] === null && slotsForItem(state, it).includes(slot)) {
      state.equipment[slot] = it;
      equipped++;
    } else if (placeInBag(state, it)) {
      toBag++;
    } else {
      storeOverflow(it);
    }
  }
  for (const id of Object.keys(cls.supplies) as ItemId[]) {
    let left = cls.supplies[id] ?? 0;
    while (left > 0) {
      const it = makeItem(state, id, 'common', Math.min(CONSUMABLE_STACK, left));
      left -= stackCount(it);
      const res = addToBag(state, it);
      if (res === 'all') toBag++;
      else storeOverflow(it);
    }
  }
  recomputeHero(state);
  if (phaseOf(state) === 'lobby') state.hero.hp = state.hero.maxHp;
  return { equipped, toBag, toStash };
}

export interface InteractTarget {
  kind: 'site' | 'container';
  label: string;
}

/** 탐험 중 지금 발밑에서 상호작용할 수 있는 대상 (이벤트 우선, 다음 상자·시체·더미). 버튼 표시와 실행이 같은 규칙을 쓴다 */
export function interactTarget(state: GameState): InteractTarget | null {
  if (phaseOf(state) !== 'explore') return null;
  const h = state.hero;
  const s = siteAt(state, h.x, h.y);
  if (s !== undefined) return { kind: 'site', label: SITE_INFO[s.kind].name };
  const c = accessibleContainer(state);
  if (c !== undefined && (c.kind === 'chest' || c.items.length > 0)) return { kind: 'container', label: c.label };
  return null;
}

/** 발밑 상자·시체·이벤트·미믹과 상호작용한다 (QA 7차: 밟을 때 자동 열림/기습을 없애고 직접 상호작용으로 통일) */
function interactHere(state: GameState): void {
  const h = state.hero;
  if (siteAt(state, h.x, h.y) !== undefined) {
    openSiteHere(state);
    return;
  }
  const c = accessibleContainer(state);
  if (c === undefined) return;
  if (c.kind === 'chest' && c.mimic === true && !c.generated) {
    wakeMimic(state, c.id, c.x, c.y);
    return;
  }
  if (c.kind === 'chest' || c.items.length > 0) openContainerHere(state);
}

/**
 * 결투장: 상대 장비로 만든 고스트와 바로 붙는다 (거리 1, 대치).
 * 내 장비로 싸우고 소모품은 없다. 페이즈·안개·탈출구가 없고, 고스트가 쓰러지면 승리(탐험 상태로 돌아옴), 내가 쓰러지면 패배.
 */
export function createDuel(opts: { seed: number; classId: ClassId; loadout: Partial<Record<EquipSlot, Item>> | null; rival: MonsterDef; perks?: readonly string[]; classSkills?: readonly SkillId[]; camp?: CampBonus }): GameState {
  const state = createGame({ seed: opts.seed, classId: opts.classId, lobby: true, loadout: opts.loadout, perks: opts.perks, classSkills: opts.classSkills, camp: opts.camp });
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
    tier: 'normal',
    roomSpawn: false,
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
    debuffs: [],
  };
  state.monsters = [m];
  startEncounter(state, m, 1, false);
  state.events.length = 0;
  return state;
}

/** 로비: 인벤토리 정리 명령 (시간이 흐르지 않고 입력 로그에도 들어가지 않는다) */
export function applyLobbyCmd(state: GameState, cmd: Cmd): void {
  if (phaseOf(state) !== 'lobby') return;
  state.events.length = 0;
  handleInventoryCmd(state, cmd);
}

/**
 * 은신처 지도 탁자: Lv2부터 시작 방 가까운 방 3개, Lv3이면 보스방·잠긴 방도 입장할 때 지도에 보인다
 */
function revealByMapTable(state: GameState): void {
  const lv = state.mapTable ?? 0;
  if (lv < 2) return;
  const h = state.hero;
  const here = state.roomOf[h.y * state.width + h.x];
  const cx = (r: Room): number => r.x + Math.floor(r.w / 2);
  const cy = (r: Room): number => r.y + Math.floor(r.h / 2);
  const near = state.rooms.filter((r) => r.id !== here).sort((a, b) => manhattan(cx(a), cy(a), h.x, h.y) - manhattan(cx(b), cy(b), h.x, h.y) || a.id - b.id);
  const show: Room[] = near.slice(0, 3);
  if (lv >= 3) {
    for (const r of state.rooms) if (r.locked && !show.includes(r)) show.push(r);
    const bossRoom = state.monsters.find((m) => m.roomSpawn && defOf(state, m).boss === true)?.roomId ?? -1;
    if (bossRoom >= 0 && !show.includes(state.rooms[bossRoom])) show.push(state.rooms[bossRoom]);
  }
  for (const r of show) {
    for (let y = Math.max(0, r.y - 1); y <= Math.min(state.height - 1, r.y + r.h); y++) {
      for (let x = Math.max(0, r.x - 1); x <= Math.min(state.width - 1, r.x + r.w); x++) state.explored[y * state.width + x] = 1;
    }
  }
}

/** 로비: 직업 스킬 2개를 바꾼다 */
export function setClassSkills(state: GameState, ids: readonly SkillId[]): void {
  state.hero.classSkills = cleanClassSkills(state.hero.classId, ids);
}

/** 로비: 은신처·훈련 보너스를 바꾼다 (체력은 가득 찬 채로) */
export function setCamp(state: GameState, camp: CampBonus): void {
  state.hero.camp = { ...camp };
  recomputeHero(state);
  if (phaseOf(state) === 'lobby') state.hero.hp = state.hero.maxHp;
}

/** 로비: 퍽을 바꾼다 (체력은 가득 찬 채로) */
export function setPerks(state: GameState, perks: readonly string[]): void {
  state.hero.perks = [...perks];
  recomputeHero(state);
  if (phaseOf(state) === 'lobby') state.hero.hp = state.hero.maxHp;
}

/** 던전 입장: 창고에 남긴 것은 따로 보관하고, 난이도에 맞게 던전을 채운 뒤 시간이 흐르기 시작한다 */
export function enterDungeon(state: GameState, difficulty: Difficulty = 'normal', dungeonTheme: DungeonTheme = state.dungeonTheme ?? 'dungeon'): void {
  if (phaseOf(state) !== 'lobby') return;
  const stash = state.containers.find((c) => c.kind === 'stash');
  state.stashLeft = stash === undefined ? [] : stash.items;
  state.containers = state.containers.filter((c) => c.kind !== 'stash');
  state.difficulty = difficulty;
  state.dungeonTheme = dungeonTheme;
  populateDungeon(state);
  initPhases(state);
  revealByMapTable(state);
  state.phase = 'explore';
  state.events.length = 0;
  const first = firstExitTick(state);
  const at = first < 0 ? '' : ` · 첫 탈출구는 ${Math.floor((first * TICK_MS) / 60000)}분 ${Math.floor(((first * TICK_MS) / 1000) % 60)}초에 열린다`;
  state.events.push({ type: 'phase', text: `${THEME_LABEL[dungeonTheme]} · ${DIFFICULTY_LABEL[difficulty]} 던전에 들어섰다. 페이즈 1/${state.phaseLengths.length}${at}` });
}

/** 1틱 진행. 같은 시드와 같은 입력 열이면 항상 같은 결과가 나온다. */
export function step(state: GameState, cmd: Cmd): void {
  if (phaseOf(state) === 'lobby') return;
  state.events.length = 0;
  state.tick++;
  if (isOver(state)) return;
  tickHeroCooldowns(state.hero);
  // 출혈·독은 전투가 끝나도 흐른다
  tickHeroDebuffs(state);
  if (isOver(state)) return;
  // 저주의 안개 시간은 탐험 중이든 전투 중이든 흐른다
  stepPhases(state);
  if (isOver(state)) return;
  if (phaseOf(state) === 'combat') stepCombat(state, cmd);
  else stepExplore(state, cmd);
  checkCleared(state);
}

/**
 * 처음부터 방에 있던 몬스터가 모두 쓰러지면 숨겨진 보물상자가 나타난다.
 * 가급적 저주의 안개 안쪽이면서 지금 서 있는 방이 아닌 곳에 생기고 지도에 정확히 보인다
 */
export function checkCleared(state: GameState): void {
  if (state.hiddenSpawned || state.rival !== null || state.phase === 'lobby') return;
  if (state.monsters.length === 0 || state.monsters.some((m) => m.roomSpawn && m.alive)) return;
  state.hiddenSpawned = true;
  const h = state.hero;
  const here = state.roomOf[h.y * state.width + h.x];
  const openRooms = state.rooms.filter((r) => !r.locked);
  const safe = openRooms.filter((r) => !isInFog(state, r.x + Math.floor(r.w / 2), r.y + Math.floor(r.h / 2)));
  const standing = safe.length > 0 ? safe : openRooms;
  const pool = standing.filter((r) => r.id !== here);
  const list = pool.length > 0 ? pool : standing;
  // 결정적으로 고른다 (시드·틱 기반)
  for (let k = 0; k < list.length; k++) {
    const room = list[(state.seed + state.tick + k) % list.length];
    const spot = emptyTile(state, room);
    if (spot === null) continue;
    addChest(state, spot.x, spot.y, { tier: 'hidden' });
    state.explored[spot.y * state.width + spot.x] = 1;
    const text = `모든 방을 정리했다! 방 ${room.id + 1}에 숨겨진 보물상자가 나타났다 (지도에 ★)`;
    if (state.party !== null) for (const p of state.party) p.events.push({ type: 'warn', text });
    else state.events.push({ type: 'warn', text });
    return;
  }
}

function emptyTile(state: GameState, r: Room): { x: number; y: number } | null {
  for (let y = r.y; y < r.y + r.h; y++) {
    for (let x = r.x; x < r.x + r.w; x++) {
      if (state.tiles[y * state.width + x] !== TILE_FLOOR) continue;
      if (state.containers.some((c) => c.x === x && c.y === y) || state.sites.some((s) => s.x === x && s.y === y)) continue;
      if (state.exits.some((e) => e.x === x && e.y === y) || monsterAt(state, x, y) !== undefined) continue;
      if (x === state.hero.x && y === state.hero.y) continue;
      return { x, y };
    }
  }
  return null;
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
  mix(state.fog?.radius10 ?? 0);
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
  const fill = slowedFill(h.derived.moveFill, h.debuffs);
  h.moveGauge = Math.min(GAUGE_MAX + fill - 1, h.moveGauge + fill);
  if (cmd !== null) {
    if (cmd.kind === 'move' && h.moveGauge >= GAUGE_MAX) moveStep(state, cmd.dir);
    else if (cmd.kind === 'sprint') {
      h.sprint = cmd.on;
      state.events.push({ type: 'sprint', text: cmd.on ? '달리기 켬 (한 번에 2칸)' : '달리기 끔' });
    } else if (cmd.kind === 'item') useItem(state, cmd.item);
    else if (cmd.kind === 'swap') trySwap(state);
    else if (cmd.kind === 'interact') interactHere(state);
    else if (cmd.kind === 'site') chooseSite(state, cmd.id, cmd.opt);
    else handleInventoryCmd(state, cmd);
  }
}

/** 탐험 1틱의 뒷부분: 조우 판정 · 시야 · 탈출 충전 (몬스터 이동 후) */
export function exploreAfter(state: GameState): void {
  // 이번 틱에 이미 전투가 시작됐으면(미믹·이벤트 함정) 새로 조우하지 않는다
  if (phaseOf(state) === 'explore') detectEncounter(state);
  if (state.party === null) updateSeen(state);
  if (phaseOf(state) === 'explore') updateExtraction(state);
}

/**
 * 이동 게이지가 찼을 때의 한 걸음. 달리기를 켜 두었고 스테미너가 있으면 같은 방향으로 한 칸 더 간다.
 * 열린 탈출구 위에 서거나 조우가 일어나면 두 번째 칸은 가지 않는다 (상자·이벤트는 상호작용 전까지 그대로 통과).
 * 남은 게이지는 다음 걸음으로 넘어간다 (평균 이동 시간이 틱 단위로 뭉개지지 않게).
 */
function moveStep(state: GameState, dir: Dir): void {
  const h = state.hero;
  if (!movePlayer(state, dir)) return;
  h.moveGauge -= GAUGE_MAX;
  if (!h.sprint || h.winded || h.stamina < SPRINT_COST) return;
  if (openExitAt(state, h.x, h.y) !== undefined) return;
  detectEncounter(state);
  if (phaseOf(state) !== 'explore') return;
  if (!movePlayer(state, dir)) return;
  h.stamina -= SPRINT_COST;
  addTrainXp(state, 'endurance', 1);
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
  const tile = state.tiles[ny * state.width + nx];
  if (tile === TILE_DOOR) {
    tryOpenDoor(state, nx, ny);
    return false;
  }
  if (isBlockingTile(tile)) return false;
  if (monsterAt(state, nx, ny)) return false;
  h.x = nx;
  h.y = ny;
  if (h.siteId >= 0) h.siteId = -1;
  revealAround(state);
  enterRoomIfNeeded(state);
  return true;
}

/** 잠긴 문: 가방에 열쇠가 있으면 1개 쓰고 그 방의 문을 모두 연다 (퍽 '자물쇠 따기'는 한 판에 한 번 열쇠 없이) */
function tryOpenDoor(state: GameState, x: number, y: number): void {
  const h = state.hero;
  const room = doorRoom(state, x, y);
  if (room === null) return;
  let how = '';
  if (bagCount(state, 'key') > 0) {
    consumeFromBag(state, 'key');
    how = '녹슨 열쇠로 문을 열었다';
  } else if ((h.mods?.lockpick ?? 0) > 0 && !h.lockpickUsed) {
    h.lockpickUsed = true;
    how = '자물쇠를 땄다';
  } else {
    if (state.tick - state.doorMsgTick >= 30) {
      state.doorMsgTick = state.tick;
      state.events.push({ type: 'warn', text: '잠긴 문: 녹슨 열쇠가 필요하다 (엘리트·네임드·보스·상자에서 드물게)' });
    }
    return;
  }
  room.locked = false;
  for (let yy = room.y - 1; yy <= room.y + room.h; yy++) {
    for (let xx = room.x - 1; xx <= room.x + room.w; xx++) {
      if (xx < 0 || yy < 0 || xx >= state.width || yy >= state.height) continue;
      if (state.tiles[yy * state.width + xx] === TILE_DOOR) state.tiles[yy * state.width + xx] = TILE_FLOOR;
    }
  }
  revealAround(state);
  state.events.push({ type: 'warn', text: `${how}: 방 ${room.id + 1}의 잠긴 방이 열렸다` });
}

/** 문 칸이 지키는 방 */
function doorRoom(state: GameState, x: number, y: number): Room | null {
  for (const [dx, dy] of Object.values(DIRS)) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= state.width || ny >= state.height) continue;
    const r = state.roomOf[ny * state.width + nx];
    if (r >= 0 && state.rooms[r].locked) return state.rooms[r];
  }
  return null;
}

/** 미믹이 깨어나 바로 덤빈다 (기습). 상자는 사라지고, 쓰러뜨리면 시체에 내용물이 남는다 */
function wakeMimic(state: GameState, containerId: number, x: number, y: number): void {
  state.containers = state.containers.filter((c) => c.id !== containerId);
  const m = createMonster(state.monsters.length, 'mimic', x, y, state.roomOf[y * state.width + x], state.difficulty === 'nightmare' ? 'elite' : 'normal');
  m.active = true;
  state.monsters.push(m);
  state.events.push({ type: 'warn', text: '보물상자가 입을 벌렸다! 미믹이다' });
  startEncounter(state, m, 1, true);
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
      const def = defOf(state, m);
      if (def.named !== undefined) state.events.push({ type: 'warn', text: `네임드 등장! ${def.name}` });
      else if (def.boss === true) state.events.push({ type: 'warn', text: `보스방! ${def.name}` });
    }
  }
  const text = activated > 0 ? `방 ${r + 1}에 들어섰다: 몬스터 ${activated}마리가 깨어났다` : `방 ${r + 1}에 들어섰다: 비어 있다`;
  state.events.push({ type: 'room', text });
}

/**
 * 보이는 활성 몬스터가 조우 거리(근접 1칸 · 원거리 무기 장착 시 3칸) 안에 들어오면 조우한다 (그때의 칸 수가 전투 시작 거리).
 * 직전 틱에 안 보이던 몬스터가 갑자기 바로 옆에 나타나면 기습이다.
 */
function detectEncounter(state: GameState): void {
  const h = state.hero;
  if (h.encounterImmune > 0) return;
  let leader: Monster | null = null;
  let best = 99;
  const range = currentWeapon(h).ranged ? RANGED_ENCOUNTER_RANGE : ENCOUNTER_RANGE;
  for (const m of state.monsters) {
    // 재정비 중인 상대(후퇴로 떼어 냄)와는 다시 싸울 수 없다
    if (!m.alive || !m.active || m.regroup > 0) continue;
    if (m.engaged >= 0 && m.engaged !== state.me) continue; // 다른 파티원과 싸우는 몬스터
    const d = manhattan(m.x, m.y, h.x, h.y);
    if (d > range || !isVisible(state, m.x, m.y)) continue;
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
