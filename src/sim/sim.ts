import { DEEP_FOG_PCT, DEEP_RULES, deepOf, deepRule } from './deep';
import { stepRooms } from './rooms';
import { fixJosa } from './josa';
import { announceGoal, goalHere, placeGoal, stepGoal, takeBoon, useGoal } from './goals';
import { clearPacts, has, offerAll, offerPact, takePact } from './pacts';
import { deed } from './deeds';
import { flushPacts, awakeInSight, heroTurnAct, stepOnSets, worldTurn } from './turn';
import { mastKey, mastTrap } from './mastery';
import { isQuick } from './momentum';
import { GAUGE_MAX, isBlockingTile, PHASE_TICKS, SPRINT_COST, TICK_MS, TURN_PHASE_PCT, TURN_TICKS, TILE_DOOR, TILE_FLOOR, TILE_WALL } from './constants';
import { CLASS_SKILLS, CLASSES, classSkillSlots, DIFFICULTY_LABEL, SKILL_IDS, THEME_LABEL, type ClassId, type Difficulty, type DungeonTheme, type ItemId, type MonsterDef, type SkillId } from './data';
import { debuffHero, equippedClassSkill, hurtHero, selectSpell, slowedFill, startEncounter, trySwap, turnFight, turnFightEnd, useItem } from './combat';
import { createMonster, generateDungeon } from './dungeon';
import {
  accessibleContainer,
  addChest,
  addStash,
  addToBag,
  bagCount,
  canFitInBag,
  consumeFromBag,
  EQUIP_SLOTS,
  emptyEquipment,
  emptyGear,
  handleInventoryCmd,
  openContainerHere,
  placeInBag,
  placeInPocket,
  pouchGold,
  pushStacked,
  recomputeHero,
  slotsForItem,
  spendPouchGold,
} from './inventory';
import { cloneItem, CONSUMABLE_STACK, itemTitle, lootInt, makeItem, stackCount, THROW_STATS } from './items';
import { FLOOR_SIZE, FLOOR_TIME_PCT } from './floors';
import { G_BARREL, G_BRAZIER, G_BRAZIER_LIT, G_PILLAR, G_PIT, G_STAIRS, groundAt, LAST_FLOOR, plainGround, solidGround } from './ground';
import { contractStep, MUTATORS, newRun } from './run';
import { lightBarrel, moveBarrel, placeTerrain } from './terrain';
import { frontTarget, useFront, type FrontKind } from './devices';
import { dimTorches, torchesOf } from './torch';
import { downedMate, eachHero, heroAt, mateAt } from './heroes';
import { emptyFog, firstExitTick, initPhases, isInFog, isLastPhase, openExitAt } from './phases';
import { emptyMods } from './perks';
import { addTrainXp, emptyCamp } from './camp';
import { populateDungeon } from './populate';
import { createRng } from './rng';
import { chooseSite, openSiteHere, SITE_INFO, siteAt } from './sites';
import { deriveStats } from './stats';
import type { TurnState, AdvHero, CampBonus, Cmd, Dir, EquipSlot, GameState, Hero, InputLogEntry, Item, Monster, Phase, Room, RunInfo } from './types';
import { manhattan, pct } from './util';
import { hasLineOfSight, isVisible, revealAround } from './vision';
import { monsterAt } from './world';
import { defOf } from './monsters';

export interface GameOptions {
  seed: number;
  classId: ClassId;
  timeScalePct?: number;
  lobby?: boolean;
  loadout?: Partial<Record<EquipSlot, Item>> | null;
  pocket?: readonly Item[];
  stash?: readonly Item[];
  difficulty?: Difficulty;
  dungeonTheme?: DungeonTheme;
  perks?: readonly string[];
  classSkills?: readonly SkillId[];
  camp?: CampBonus;
  mapTable?: number;
  adventurer?: AdvHero;
}

export function cleanClassSkills(classId: ClassId, ids: readonly unknown[] | undefined): SkillId[] {
  const pool = CLASS_SKILLS[classId];
  const max = classSkillSlots(classId);
  const out: SkillId[] = [];
  for (const id of ids ?? []) if (typeof id === 'string' && pool.includes(id as SkillId) && !out.includes(id as SkillId) && out.length < max) out.push(id as SkillId);
  if (out.length === 0) out.push(CLASSES[classId].classSkill);
  return out;
}

const DIRS: Record<Dir, readonly [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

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
    backstepCdMax: 40,
    backstepEvadeTicks: 0,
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
    goblinOpen: false,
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

/** QA 9: 던전 입장 시 장비창 골드 주머니 전용 칸에 빈 골드 주머니를 지급한다 (가방 칸 미차지) */
export function ensureGoldPouch(state: GameState, _onOverflow?: (item: Item) => void): void {
  void _onOverflow;
  state.bag = state.bag.filter((e) => e.item.baseId !== 'goldPouch' && e.item.baseId !== 'dungeonGold');
  state.equipment.pouch = makeItem(state, 'goldPouch', 'plain', 0);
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
    endReason: '',
    kills: {},
    sites: [],
    goblinMerchant: null,
    hiddenSpawned: false,
    doorMsgTick: -999,
    party: null,
    squad: null,
    me: 0,
    collapsedAll: false,
    mates: null,
  };
  state.hero.perks = [...(opts.perks ?? [])];
  if (opts.adventurer !== undefined) {
    // 모험가: 스킬은 recomputeHero가 무기 계열에 맞춰 채운다
    const a = opts.adventurer;
    state.hero.adv = { slot: a.slot, portrait: a.portrait, name: a.name, ...(a.level !== undefined ? { level: a.level } : {}), base: { ...a.base }, skills: [...a.skills], spells: [...a.spells], ...(a.mastery !== undefined ? { mastery: { r: { ...a.mastery.r }, k: [...a.mastery.k] } } : {}) };
    state.hero.classSkills = [];
  } else state.hero.classSkills = cleanClassSkills(opts.classId, opts.classSkills);
  state.hero.camp = { ...(opts.camp ?? emptyCamp()) };
  equipLoadout(state, opts.loadout ?? null);
  const stashItems = [...state.stashLeft, ...(opts.stash ?? []).map((it) => cloneItem(state, it))];
  state.stashLeft = [];
  for (const it of opts.pocket ?? []) {
    const copy = cloneItem(state, it);
    if (!placeInPocket(state, copy)) stashItems.push(copy);
  }
  if (opts.lobby === true) addStash(state, stashItems);
  else state.stashLeft = stashItems;
  recomputeHero(state);
  state.hero.stamina = state.hero.derived.staminaMax;
  if (startRoom >= 0) state.rooms[startRoom].entered = true;
  if (opts.lobby !== true) {
    ensureGoldPouch(state);
    populateDungeon(state);
    initPhases(state);
    revealByMapTable(state);
  }
  revealAround(state);
  updateSeen(state);
  return state;
}

export function equipLoadout(state: GameState, loadout: Partial<Record<EquipSlot, Item>> | null): void {
  if (loadout === null) return;
  for (const slot of ['bag' as const, ...EQUIP_SLOTS.filter((x) => x !== 'bag' && x !== 'pouch')]) {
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

/** kit: 직업 기본 보급 대신 줄 것 (모험가) */
export function grantStarterSupplies(
  state: GameState,
  kit?: { starter: Partial<Record<EquipSlot, string>>; supplies: Readonly<Record<string, number>> },
): { equipped: number; toBag: number; toStash: number } {
  const cls = kit ?? CLASSES[state.hero.classId];
  const stash = state.containers.find((c) => c.kind === 'stash');
  let equipped = 0;
  let toBag = 0;
  let toStash = 0;
  const storeOverflow = (it: Item): void => {
    if (stash !== undefined) pushStacked(stash.items, it);
    else state.stashLeft.push(it);
    toStash++;
  };
  for (const slot of ['bag' as const, ...EQUIP_SLOTS.filter((x) => x !== 'bag' && x !== 'pouch')]) {
    const base = cls.starter[slot];
    // 이미 입은 자리는 건너뛴다: 똑같은 옷과 무기가 첫 출정 가방을 2/3나 채웠다 (v9.7)
    if (base === undefined || state.equipment[slot] !== null) continue;
    const it = makeItem(state, base);
    if (slotsForItem(state, it).includes(slot)) {
      state.equipment[slot] = it;
      equipped++;
    } else if (placeInBag(state, it)) {
      toBag++;
    } else {
      storeOverflow(it);
    }
  }
  for (const id of Object.keys(cls.supplies) as ItemId[]) {
    let left = (cls.supplies as Readonly<Record<string, number>>)[id] ?? 0;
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
  kind: 'revive' | 'site' | 'container' | 'goblin' | 'stairs' | 'relic' | 'goal' | FrontKind;
  label: string;
}

export function interactTarget(state: GameState): InteractTarget | null {
  if (phaseOf(state) !== 'explore') return null;
  const h = state.hero;
  const down = downedMate(state);
  if (down !== null) return { kind: 'revive', label: `${down.name} 일으키기 (${down.revive}/${REVIVE_STEPS})` };
  const gm = state.goblinMerchant;
  if (gm !== null && gm !== undefined && gm.x === h.x && gm.y === h.y) {
    return { kind: 'goblin', label: '고블린 상인 그릭' };
  }
  if (groundAt(state, h.x, h.y) === G_STAIRS) return { kind: 'stairs', label: `${(state.floor ?? 1) + 1}층으로 내려가는 계단` };
  const rel = state.run?.relic;
  if (rel !== undefined && rel.x === h.x && rel.y === h.y) return { kind: 'relic', label: '저주받은 유물 줍기' };
  const goal = goalHere(state);
  if (goal !== null) return { kind: 'goal', label: goal };
  const s = siteAt(state, h.x, h.y);
  if (s !== undefined) return { kind: 'site', label: SITE_INFO[s.kind].name };
  const c = accessibleContainer(state);
  if (c !== undefined && (c.kind === 'chest' || c.items.length > 0)) return { kind: 'container', label: c.label };
  return frontTarget(state);
}

/** 쓰러진 동료를 일으키는 데 드는 손길 */
export const REVIVE_STEPS = 3;

function interactHere(state: GameState): void {
  const h = state.hero;
  const down = downedMate(state);
  if (down !== null && state.squad !== null && down.i >= 0) {
    // 다 채우면 party.ts가 일으켜 세운다
    const p = state.squad[down.i];
    p.revive++;
    state.events.push({ type: 'party', text: `${p.name}님을 일으킨다 (${p.revive}/${REVIVE_STEPS})` });
    p.events.push({ type: 'party', text: `${actorName(state)}님이 손을 내민다 (${p.revive}/${REVIVE_STEPS})` });
    return;
  }
  const gm = state.goblinMerchant;
  if (gm !== null && gm !== undefined && gm.x === h.x && gm.y === h.y) {
    h.goblinOpen = true;
    state.events.push({ type: 'site', text: '고블린 상인 그릭: "크크, 반짝이는 금화만 있다면 귀한 물건을 내주지!"' });
    return;
  }
  const what = interactTarget(state);
  if (what?.kind === 'relic' && state.run !== undefined) {
    state.run.relic = undefined;
    state.run.carry = true;
    contractStep(state, 'relic');
    state.events.push({ type: 'warn', text: '저주받은 유물을 집었다. 어둠 속에서 눈들이 뜨인다…' });
    return;
  }
  if (what?.kind === 'goal') return useGoal(state);
  const front = what !== null && (what.kind === 'torch' || what.kind === 'brazier' || what.kind === 'oil' || what.kind === 'device') ? frontTarget(state) : null;
  if (front !== null) {
    useFront(state, front);
    return;
  }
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
  // 저주받은 행운(v1.3): 일반 상자 10% 미믹
  if (c.kind === 'chest' && !c.generated && c.tier === undefined && (h.mods?.cursedLuck ?? 0) > 0 && lootInt(state, 0, 99) < 10) {
    state.events.push({ type: 'warn', text: '저주받은 행운: 상자가 꿈틀댄다' });
    wakeMimic(state, c.id, c.x, c.y);
    return;
  }
  if (c.kind === 'chest' && !c.generated) {
    contractStep(state, 'hoard');
    deed(state, 'chest');
  }
  if (c.kind === 'chest' || c.items.length > 0) openContainerHere(state);
}

export function createDuel(opts: { seed: number; classId: ClassId; loadout: Partial<Record<EquipSlot, Item>> | null; rival: MonsterDef; perks?: readonly string[]; classSkills?: readonly SkillId[]; camp?: CampBonus; adventurer?: AdvHero }): GameState {
  const state = createGame({ seed: opts.seed, classId: opts.classId, lobby: true, loadout: opts.loadout, perks: opts.perks, classSkills: opts.classSkills, camp: opts.camp, adventurer: opts.adventurer });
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
  state.events.length = 0;
  return state;
}

/** 로비 훈련장 전용 허수아비 정의: 피해 0 · 4종 방어 패턴 연습 · 무한 체력 · 그로기 연습 */
/** 1인칭: 벽을 보고 시작하지 않게, 가장 멀리 트인 쪽 */
export function openView(state: GameState): Dir {
  let best: Dir = 'down';
  let far = -1;
  for (const d of ['up', 'right', 'down', 'left'] as const) {
    const [dx, dy] = DIRS[d];
    let n = 0;
    while (n < 12) {
      const x = state.hero.x + dx * (n + 1);
      const y = state.hero.y + dy * (n + 1);
      if (x < 0 || y < 0 || x >= state.width || y >= state.height || isBlockingTile(state.tiles[y * state.width + x])) break;
      n++;
    }
    if (n > far) {
      far = n;
      best = d;
    }
  }
  return best;
}

export function newTurn(): TurnState {
  return { n: 0, noise: 0, facing: 'down', winds: [], hits: [], swung: [], struck: [], acted: false, zones: [], bombs: [], bonus: 0, guard: '', focus: false, worst: 0, fighting: false, calm: 0 };
}

export function trainingDummyDef(): MonsterDef {
  return {
    name: '훈련 허수아비',
    glyph: '허',
    color: '#d4ad64',
    hp: 99999,
    poise: 90,
    atk: 0,
    minRange: 1,
    maxRange: 3,
    combatFill: 36,
    moveFill: 0,
    guardPct: 0,
    difficulty: 20,
    boss: true,
    supportDamage: 0,
    traits: ['피해 없음', '피하기 연습', '무한 체력'],
    skills: [
      { name: '연습 강타', check: 'parry', castTicks: 20, damage: 0, cd: 60, minRange: 1, maxRange: 3, beats: 1 },
      { name: '연습 휩쓸기', check: 'swipe', castTicks: 18, damage: 0, cd: 60, minRange: 1, maxRange: 1, beats: 1 },
      { name: '연습 연속 타격', check: 'multi', castTicks: 18, damage: 0, cd: 70, minRange: 1, maxRange: 3, beats: 3 },
    ],
    xp: 0,
  };
}

/** 로비 훈련장 전투 상태 생성 (장비·스킬·퍽·은신처 보너스를 그대로 반영해 실제 딜을 측정한다) */
export function createTraining(opts: {
  seed: number;
  classId: ClassId;
  loadout: Partial<Record<EquipSlot, Item>> | null;
  perks?: readonly string[];
  classSkills?: readonly SkillId[];
  camp?: CampBonus;
  /** 모험가로 훈련할 때 */
  adventurer?: AdvHero;
}): GameState {
  const state = createDuel({
    seed: opts.seed,
    classId: opts.classId,
    adventurer: opts.adventurer,
    loadout: opts.loadout,
    rival: trainingDummyDef(),
    perks: opts.perks,
    classSkills: opts.classSkills,
    camp: opts.camp,
  });
  state.training = true;
  state.trainingPassive = false;
  state.trainingDodge = false;
  // v3.0: 훈련장도 턴제. 가장 넓은 방 하나만 남기고 가운데에 허수아비를 세운다
  state.phase = 'explore';
  state.encounter = null;
  state.sites = [];
  state.turn = newTurn();
  state.turn.facing = 'up';
  const h = state.hero;
  const room = state.rooms.filter((r) => !r.locked).sort((a, b) => b.w * b.h - a.w * a.h || a.id - b.id)[0];
  for (let y = 0; y < state.height; y++) {
    for (let x = 0; x < state.width; x++) {
      const i = y * state.width + x;
      const inside = x >= room.x && y >= room.y && x < room.x + room.w && y < room.y + room.h;
      if (inside) state.tiles[i] = TILE_FLOOR;
      else state.tiles[i] = TILE_WALL;
      if (x >= room.x - 1 && y >= room.y - 1 && x <= room.x + room.w && y <= room.y + room.h) state.explored[i] = 1;
    }
  }
  const m = state.monsters[0];
  m.x = room.x + Math.floor(room.w / 2);
  m.y = room.y + Math.floor(room.h / 2) - 1;
  m.roomId = room.id;
  m.noticed = true;
  h.x = m.x;
  h.y = Math.min(room.y + room.h - 1, m.y + 3);
  return state;
}

export function applyLobbyCmd(state: GameState, cmd: Cmd): void {
  if (phaseOf(state) !== 'lobby') return;
  state.events.length = 0;
  handleInventoryCmd(state, cmd);
}

function revealByMapTable(state: GameState): void {
  const lv = state.mapTable ?? 0;
  if (lv < 2) return;
  const h = state.hero;
  const here = state.roomOf[h.y * state.width + h.x];
  const cx = (r: Room): number => r.x + Math.floor(r.w / 2);
  const cy = (r: Room): number => r.y + Math.floor(r.h / 2);
  const near = state.rooms.filter((r) => r.id !== here).sort((a, b) => manhattan(cx(a), cy(a), h.x, h.y) - manhattan(cx(b), cy(b), h.x, h.y) || a.id - b.id);
  const show: Room[] = near.slice(0, lv >= 3 ? 3 : 1);
  if (lv >= 4) {
    for (const r of state.rooms) if (r.locked && !show.includes(r)) show.push(r);
  }
  if (lv >= 5) {
    const bossRoom = state.monsters.find((m) => m.roomSpawn && defOf(state, m).boss === true)?.roomId ?? -1;
    if (bossRoom >= 0 && !show.includes(state.rooms[bossRoom])) show.push(state.rooms[bossRoom]);
  }
  for (const r of show) {
    for (let y = Math.max(0, r.y - 1); y <= Math.min(state.height - 1, r.y + r.h); y++) {
      for (let x = Math.max(0, r.x - 1); x <= Math.min(state.width - 1, r.x + r.w); x++) state.explored[y * state.width + x] = 1;
    }
  }
}

export function setClassSkills(state: GameState, ids: readonly SkillId[]): void {
  const h = state.hero;
  const prev = equippedClassSkill(h, 0);
  h.classSkills = cleanClassSkills(h.classId, ids);
  // 스크롤북이 바뀌어도 고른 주문은 그대로 (빠졌으면 첫 칸)
  if (h.classId === 'mage') h.spellSel = Math.max(0, prev === undefined ? 0 : h.classSkills.indexOf(prev));
}

export function setCamp(state: GameState, camp: CampBonus): void {
  state.hero.camp = { ...camp };
  recomputeHero(state);
  if (phaseOf(state) === 'lobby') state.hero.hp = state.hero.maxHp;
}

export function setPerks(state: GameState, perks: readonly string[]): void {
  state.hero.perks = [...perks];
  recomputeHero(state);
  if (phaseOf(state) === 'lobby') state.hero.hp = state.hero.maxHp;
}

export function enterDungeon(state: GameState, difficulty: Difficulty = 'normal', dungeonTheme: DungeonTheme = state.dungeonTheme ?? 'dungeon', run?: RunInfo): void {
  if (phaseOf(state) !== 'lobby') return;
  const stash = state.containers.find((c) => c.kind === 'stash');
  state.stashLeft = stash === undefined ? [] : stash.items;
  state.containers = state.containers.filter((c) => c.kind !== 'stash');
  state.difficulty = difficulty;
  state.dungeonTheme = dungeonTheme;
  state.goblinMerchant = null;
  state.hero.goblinOpen = false;
  state.deathKept = undefined;
  clearPacts(state.hero);
  state.hero.pkRun = { held: [state.hero.classId] };
  state.hero.pk = {};
  ensureGoldPouch(state);
  // v5.0: 혼자 하는 던전은 세 층
  state.run = run ?? newRun('none', null);
  state.baseLengths = state.phaseLengths;
  loadFloor(state, 1);
  state.phase = 'explore';
  // v3.0: 혼자 하는 던전은 턴제
  state.turn = newTurn();
  if (state.turn !== undefined) state.turn.facing = openView(state);
  state.events.length = 0;
  const first = firstExitTick(state);
  const at = first < 0 ? '' : state.turn !== undefined ? ` · 첫 탈출구는 ${Math.ceil(first / TURN_TICKS)}턴에 열린다` : ` · 첫 탈출구는 ${Math.floor((first * TICK_MS) / 60000)}분 ${Math.floor(((first * TICK_MS) / 1000) % 60)}초에 열린다`;
  state.events.push({ type: 'phase', text: `${THEME_LABEL[dungeonTheme]} · ${DIFFICULTY_LABEL[difficulty]} 던전에 들어섰다${at}` });
  if (state.run !== undefined && state.run.mutator !== 'none') {
    const mu = MUTATORS[state.run.mutator];
    state.events.push({ type: 'warn', text: `${mu.name}: ${mu.desc} · ${mu.good}` });
  }
  const deep = deepOf(state);
  if (deep > 0) state.events.push({ type: 'warn', text: `깊은 악몽 ${deep}단계 「${DEEP_RULES[deep - 1].name}」: ${DEEP_RULES[deep - 1].desc}` });
  announceGoal(state);
  offerPact(state);
}

/** 층을 새로 만든다. 영웅 · 가방 · 처치 기록은 그대로 */
function loadFloor(state: GameState, floor: number): void {
  const layout = generateDungeon(createRng((state.seed ^ Math.imul(floor, 0x9e3779b1)) >>> 0), FLOOR_SIZE[floor - 1], floor > 1);
  const n = layout.width * layout.height;
  const h = state.hero;
  state.floor = floor;
  state.width = layout.width;
  state.height = layout.height;
  state.tiles = layout.tiles;
  state.roomOf = layout.roomOf;
  state.rooms = layout.rooms;
  state.monsters = [];
  state.containers = [];
  state.sites = [];
  state.exits = [];
  state.goblinMerchant = null;
  state.doused = [];
  state.devices = [];
  state.spikesOff = false;
  state.warmed = [];
  state.ground = undefined;
  state.explored = new Uint8Array(n);
  state.collapsed = new Uint8Array(n);
  state.extract = null;
  state.stalkerSpawned = false;
  state.hiddenSpawned = false;
  state.doorMsgTick = -999;
  h.x = layout.start.x;
  h.y = layout.start.y;
  h.siteId = -1;
  h.goblinOpen = false;
  h.encounterImmune = 0;
  state.currentRoom = layout.roomOf[h.y * layout.width + h.x];
  if (state.currentRoom >= 0) state.rooms[state.currentRoom].entered = true;
  const speed = pct(TURN_PHASE_PCT, state.run?.mutator === 'crumble' ? 75 : 100);
  const hurry = deepRule(state, 6) ? pct(speed, DEEP_FOG_PCT) : speed;
  state.phaseLengths = (state.baseLengths ?? state.phaseLengths).map((v) => Math.max(TURN_TICKS * 10, pct(pct(v, hurry), FLOOR_TIME_PCT[floor - 1])));
  populateDungeon(state);
  initPhases(state);
  placeTerrain(state);
  placeGoal(state);
  coolPaths(state);
  if (state.run?.mutator === 'dark') state.doused = torchesOf(state).map((_, k) => k);
  else dimTorches(state);
  revealByMapTable(state);
  revealAround(state);
  updateSeen(state);
}

/** 심연: 구덩이 · 폭발통과 함께 길을 막는 용암은 식혀 둔다. 어느 자리든 용암을 밟지 않고 갈 수 있다 (v9.3) */
function coolPaths(state: GameState): void {
  state.cooled = undefined;
  if (state.dungeonTheme !== 'inferno') return;
  const W = state.width;
  const n = W * state.height;
  const lava = (i: number): boolean => isInfernoLavaTile(state, i % W, Math.floor(i / W));
  const from = new Int32Array(n).fill(-2);
  const hot = new Uint8Array(n);
  const start = state.hero.y * W + state.hero.x;
  from[start] = -1;
  // 용암을 가장 적게 밟는 길을 안쪽부터 넓혀 간다
  let now = [start];
  const cooled = new Set<number>();
  while (now.length > 0) {
    const later: number[] = [];
    for (let k = 0; k < now.length; k++) {
      const i = now[k];
      for (const j of [i - 1, i + 1, i - W, i + W]) {
        if (j < 0 || j >= n || from[j] !== -2 || isBlockingTile(state.tiles[j]) || solidGround(state.ground?.[j] ?? 0)) continue;
        from[j] = i;
        hot[j] = hot[i];
        if (lava(j)) {
          hot[j]++;
          later.push(j);
        } else {
          now.push(j);
          // 여기까지 오는 길의 용암을 식힌다
          if (hot[j] > 0) for (let q = i; q >= 0; q = from[q]) if (lava(q)) cooled.add(q);
        }
      }
    }
    now = later;
  }
  if (cooled.size > 0) state.cooled = [...cooled];
}

/** (cx, cy) 가까이의 빈 바닥 (다른 영웅 · 몬스터 · 물건과 겹치지 않게) */
export function spotBeside(state: GameState, cx: number, cy: number): { x: number; y: number } {
  // 마땅한 자리가 없으면 물건 옆이나 시야 밖이라도 빈칸을 찾는다
  for (const strict of [true, false]) {
    for (let r = 1; r < 8; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) + Math.abs(dy) !== r) continue;
          const x = cx + dx;
          const y = cy + dy;
          if (x < 0 || y < 0 || x >= state.width || y >= state.height || isBlockingTile(state.tiles[y * state.width + x])) continue;
          if (heroAt(state, x, y) || monsterAt(state, x, y) !== undefined || (strict ? !plainGround(state, x, y) : solidGround(groundAt(state, x, y)))) continue;
          if (strict && (state.containers.some((c) => c.x === x && c.y === y) || state.sites.some((q) => q.x === x && q.y === y) || !hasLineOfSight(state, cx, cy, x, y))) continue;
          return { x, y };
        }
      }
    }
  }
  return { x: cx, y: cy };
}

/** 층을 옮긴 뒤 다른 영웅들도 시작 자리 곁에 세운다 (쓰러진 동료도 함께 데려온다) */
function gatherHeroes(state: GameState): void {
  const { x, y } = state.hero;
  state.squad?.forEach((p, i) => {
    if (i === state.me || p.phase === 'dead' || p.phase === 'escaped') return;
    const at = spotBeside(state, x, y);
    const h = p.hero;
    h.x = at.x;
    h.y = at.y;
    h.siteId = -1;
    h.goblinOpen = false;
    h.encounterImmune = 0;
    p.extract = null;
    p.currentRoom = state.roomOf[at.y * state.width + at.x];
  });
}

/** 아래층으로 내려간다 (fell: 구덩이로 뛰어내렸다) */
export function descend(state: GameState, fell: boolean): void {
  const next = (state.floor ?? 1) + 1;
  const t = state.turn;
  const h = state.hero;
  if (t === undefined || next > LAST_FLOOR) return;
  eachHero(state, () => {
    if (state.turn?.fighting === true) turnFightEnd(state);
  });
  loadFloor(state, next);
  t.winds = [];
  t.zones = [];
  t.bombs = [];
  t.sets = undefined;
  gatherHeroes(state);
  eachHero(state, () => {
    const q = state.turn;
    if (q === undefined) return;
    q.pit = undefined;
    q.fighting = false;
    q.calm = 0;
    q.facing = openView(state);
  });
  state.events.push({ type: 'phase', text: `${next}층에 ${fell ? '떨어졌다' : '내려왔다'}. 적이 더 강하고 전리품이 더 좋다 · 탈출구는 다시 열려야 한다` });
  if (next === LAST_FLOOR) contractStep(state, 'deep', LAST_FLOOR);
  if (fell) {
    const dmg = Math.max(1, Math.min(h.hp - 1, pct(h.maxHp, 15)));
    state.events.push({ type: 'monsterHit', text: `떨어지며 다쳤다 · 피해 ${dmg}` });
    h.hp -= dmg;
  } else
    eachHero(state, () => {
      const me = state.hero;
      const heal = Math.min(me.maxHp - me.hp, pct(me.maxHp, 12));
      if (heal > 0) {
        me.hp += heal;
        state.events.push({ type: 'item', text: `계단참에서 숨을 골랐다: 체력 +${heal}` });
      }
    });
  eachHero(state, () => announceGoal(state));
  offerAll(state);
  const r = state.run;
  if (r?.relic !== undefined) state.events.push({ type: 'warn', text: '임무: 이 층 어딘가에 저주받은 유물이 있다 (지도에 표시)' });
  if (next === 2 && r?.contract === 'named') state.events.push({ type: 'warn', text: '임무: 이 층 어딘가에 현상 수배된 네임드가 있다' });
}

export function step(state: GameState, cmd: Cmd): void {
  if (phaseOf(state) === 'lobby') return;
  state.events.length = 0;
  if (state.turn !== undefined) stepTurn(state, cmd);
}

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
  for (let k = 0; k < list.length; k++) {
    const room = list[(state.seed + state.tick + k) % list.length];
    const spot = emptyTile(state, room);
    if (spot === null) continue;
    addChest(state, spot.x, spot.y, { tier: 'hidden' });
    state.explored[spot.y * state.width + spot.x] = 1;
    const text = `모든 방을 정리했다! 방 ${room.id + 1}에 숨겨진 보물상자가 나타났다 (지도에 ◈)`;
    state.events.push({ type: 'warn', text });
    notifyMates(state, 'warn', text);
    return;
  }
}

function emptyTile(state: GameState, r: Room): { x: number; y: number } | null {
  for (let y = r.y; y < r.y + r.h; y++) {
    for (let x = r.x; x < r.x + r.w; x++) {
      if (state.tiles[y * state.width + x] !== TILE_FLOOR || !plainGround(state, x, y)) continue;
      if (state.containers.some((c) => c.x === x && c.y === y) || state.sites.some((s) => s.x === x && s.y === y)) continue;
      if (state.exits.some((e) => e.x === x && e.y === y) || monsterAt(state, x, y) !== undefined) continue;
      if (state.goblinMerchant?.x === x && state.goblinMerchant?.y === y) continue;
      if (heroAt(state, x, y)) continue;
      return { x, y };
    }
  }
  return null;
}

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

function phaseOf(state: GameState): Phase {
  return state.phase;
}

function isOver(state: GameState): boolean {
  const p = phaseOf(state);
  return p === 'escaped' || p === 'dead';
}

export { isOver as isRunOver };

export function exploreCmd(state: GameState, cmd: Cmd): void {
  const h = state.hero;
  if (h.encounterImmune > 0) h.encounterImmune--;
  const dash = (h.mods?.collapseDashPct ?? 0) > 0 && isLastPhase(state) ? h.mods.collapseDashPct : 0;
  const fill = slowedFill(dash > 0 ? Math.floor((h.derived.moveFill * (100 + dash)) / 100) : h.derived.moveFill, h.debuffs);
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
    else if (cmd.kind === 'selectSpell') selectSpell(state, cmd.index);
    else if (cmd.kind === 'goblinClose') {
      h.goblinOpen = false;
    } else if (cmd.kind === 'goblinBuy') {
      buyFromGoblinMerchant(state, cmd.offerId);
    } else handleInventoryCmd(state, cmd);
  }
}

function buyFromGoblinMerchant(state: GameState, offerId: number): void {
  const h = state.hero;
  const gm = state.goblinMerchant;
  if (gm === null || gm === undefined || h.goblinOpen !== true || gm.x !== h.x || gm.y !== h.y) return;
  const offer = gm.offers.find((o) => o.id === offerId);
  if (offer === undefined || offer.sold) return;
  if (pouchGold(state) < offer.price) {
    state.events.push({ type: 'inventory', text: `골드 주머니 금화가 부족하다 (${offer.price - pouchGold(state)}골드 모자람)` });
    return;
  }
  if (!canFitInBag(state, offer.item)) {
    state.events.push({ type: 'inventory', text: '가방에 빈칸이 없다' });
    return;
  }
  const copy = cloneItem(state, offer.item);
  const res = addToBag(state, copy);
  if (res !== 'all') {
    state.events.push({ type: 'inventory', text: '가방에 빈칸이 없다' });
    return;
  }
  spendPouchGold(state, offer.price);
  offer.sold = true;
  state.events.push({ type: 'loot', text: `고블린 상인 구매: ${itemTitle(offer.item)} (-${offer.price}G · 남음 ${pouchGold(state)}G)` });
}

/** 불타는 심연 전용: (x, y)가 활화산 용암 균열 위험 타일인지 (완전 결정론적 좌표 해시 · 난수 미사용) */
export function isInfernoLavaTile(state: GameState, x: number, y: number): boolean {
  if (state.dungeonTheme !== 'inferno' || state.rival !== null || state.training === true) return false;
  if (x < 0 || y < 0 || x >= state.width || y >= state.height) return false;
  const idx = y * state.width + x;
  if (state.tiles[idx] !== TILE_FLOOR || (state.ground !== undefined && state.ground[idx] !== 0)) return false;
  // 시작 방·탈출구·상자·이벤트·고블린 상인 자리는 안전하게 제외한다
  if (state.roomOf[idx] === 0) return false;
  const hash = ((x * 73856093) ^ (y * 19349663)) >>> 0;
  const mod = hash % 20;
  if (mod !== 12 && mod !== 14) return false;
  if (state.cooled?.includes(idx) === true || state.goal?.spots.some((s) => s.x === x && s.y === y) === true) return false;
  // 좁은 길과 문 앞은 비워 둔다: 용암은 언제나 돌아서 갈 수 있다 (v9.3)
  const room = state.roomOf[idx];
  if (room < 0) return false;
  const W = state.width;
  for (const j of [idx - 1, idx + 1, idx - W, idx + W]) if (state.tiles[j] !== TILE_WALL && state.roomOf[j] !== room) return false;
  if (state.exits.some((e) => e.x === x && e.y === y)) return false;
  if (state.containers.some((c) => c.x === x && c.y === y)) return false;
  if (state.sites.some((s) => s.x === x && s.y === y)) return false;
  if (state.goblinMerchant?.x === x && state.goblinMerchant?.y === y) return false;
  return true;
}

function applyInfernoLavaHazard(state: GameState): void {
  if (phaseOf(state) !== 'explore') return;
  const h = state.hero;
  if (!isInfernoLavaTile(state, h.x, h.y) || has(h, 'ash')) return;
  const dmg = mastTrap(h, Math.max(2, pct(h.maxHp, 3)));
  state.events.push({
    type: 'warn',
    text: `[용암 균열] 열기 피해 ${dmg} · 화상 (불타는 균열을 피해 이동하세요)`,
    fx: { target: 'hero', kind: 'hit', amount: dmg, label: '용암 균열' },
  });
  hurtHero(state, dmg, '용암 균열의 열기에 쓰러졌다');
  if (phaseOf(state) === 'explore') {
    debuffHero(state, { kind: 'burn', ticks: 25, power: 2 });
  }
}

function moveStep(state: GameState, dir: Dir): void {
  const h = state.hero;
  if (!movePlayer(state, dir)) return;
  h.moveGauge -= GAUGE_MAX;
  if (!h.sprint || h.winded || h.stamina < SPRINT_COST) return;
  if (openExitAt(state, h.x, h.y) !== undefined) return;
  if (!movePlayer(state, dir)) return;
  h.stamina -= SPRINT_COST;
  addTrainXp(state, 'endurance', 1);
  if (h.stamina < SPRINT_COST) {
    h.winded = true;
    state.events.push({ type: 'sprint', text: '숨이 찬다: 스테미너가 조금 찰 때까지 달릴 수 없다' });
  }
}

/** 돌진 · 도약 · 물러서기로 자리를 옮긴 뒤 */
function arrive(state: GameState): void {
  const h = state.hero;
  h.siteId = -1;
  h.goblinOpen = false;
  if (state.turn !== undefined) {
    // 뛰어나오면 거미줄이 끊긴다
    const here = h.y * state.width + h.x;
    for (const z of state.turn.zones) if (z.web === true) z.tiles = z.tiles.filter((i) => i !== here);
  }
  revealAround(state);
  enterRoomIfNeeded(state);
  applyInfernoLavaHazard(state);
}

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
  const g = groundAt(state, nx, ny);
  if (g === G_PIT || g === G_BRAZIER || g === G_BRAZIER_LIT || g === G_PILLAR) return false;
  if (g === G_BARREL && !moveBarrel(state, ny * state.width + nx, dx, dy)) {
    state.events.push({ type: 'info', text: '폭발통이 막혀서 더 밀리지 않는다' });
    return false;
  }
  h.x = nx;
  h.y = ny;
  if (state.turn !== undefined && mastKey(h, 'bwStride')) (h.mk ??= {}).stepAt = state.turn.n;
  if (h.siteId >= 0) h.siteId = -1;
  if (h.goblinOpen === true) h.goblinOpen = false;
  revealAround(state);
  enterRoomIfNeeded(state);
  applyInfernoLavaHazard(state);
  return true;
}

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
  deed(state, 'lock');
  state.events.push({ type: 'warn', text: `${how}: 방 ${room.id + 1}의 잠긴 방이 열렸다` });
  notifyMates(state, 'warn', `${actorName(state)}님이 방 ${room.id + 1}의 잠긴 방을 열었다`);
}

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

function wakeMimic(state: GameState, containerId: number, x: number, y: number): void {
  state.containers = state.containers.filter((c) => c.id !== containerId);
  // 상자 위에 누가 서 있으면 그 옆에서 덤벼든다
  if (heroAt(state, x, y)) ({ x, y } = spotBeside(state, x, y));
  const m = createMonster(state.monsters.length, 'mimic', x, y, state.roomOf[y * state.width + x], state.difficulty === 'nightmare' ? 'elite' : 'normal');
  m.active = true;
  state.monsters.push(m);
  state.events.push({ type: 'warn', text: '보물상자가 입을 벌렸다! 미믹이다' });
  startEncounter(state, m);
}

function enterRoomIfNeeded(state: GameState): void {
  const r = state.roomOf[state.hero.y * state.width + state.hero.x];
  state.currentRoom = r;
  if (r < 0) return;
  const room = state.rooms[r];
  if (room.entered) return;
  room.entered = true;
  let activated = 0;
  let unaware = 0;
  for (const m of state.monsters) {
    if (m.alive && !m.active && m.roomId === r && m.mood !== undefined) unaware++;
    else if (m.alive && !m.active && m.roomId === r) {
      m.active = true;
      m.moveGauge = 0;
      activated++;
      const def = defOf(state, m);
      if (def.named !== undefined) {
        state.events.push({ type: 'warn', text: `네임드 등장! ${def.name}` });
        notifyMates(state, 'warn', `${actorName(state)}님이 네임드 발견! ${def.name} (방 ${r + 1})`);
      } else if (def.boss === true) {
        state.events.push({ type: 'warn', text: `보스방! ${def.name}` });
        notifyMates(state, 'warn', `${actorName(state)}님이 보스방 발견! ${def.name} (방 ${r + 1})`);
      }
    }
  }
  if (state.goblinMerchant?.roomId === r) {
    state.events.push({ type: 'warn', text: '방 한구석에 암시장 고블린 상인 그릭이 있다!' });
    notifyMates(state, 'warn', `${actorName(state)}님이 암시장 고블린 상인 그릭을 발견했다! (방 ${r + 1})`);
  }
  const text = unaware > 0 ? `방 ${r + 1}에 들어섰다: 적 ${unaware + activated}마리${activated > 0 ? ` (${activated}마리는 깨어 있다)` : '가 아직 나를 모른다'}` : activated > 0 ? `방 ${r + 1}에 들어섰다: 몬스터 ${activated}마리가 깨어났다` : `방 ${r + 1}에 들어섰다: 비어 있다`;
  state.events.push({ type: 'room', text });
}

function actorName(state: GameState): string {
  return state.squad?.[state.me]?.name ?? '파티원';
}

/** 파티 판이면 다른 파티원에게도 알림을 보낸다 (난수·상태 변경 없음) */
function notifyMates(state: GameState, type: 'warn' | 'party', text: string): void {
  if (state.squad === null) return;
  state.squad.forEach((p, i) => {
    if (i !== state.me && !p.gone) p.events.push({ type, text });
  });
}

/** 「4.8초」 → 「5턴」 (한 턴 = 1초 분량) */
export function secondsToTurns(s: string): string {
  return s.replace(/(\d+(?:\.\d+)?)초/g, (_, v: string) => `${Math.max(1, Math.round((Number(v) * 1000) / TICK_MS / TURN_TICKS))}턴`);
}

/** 예전 문구의 「초」를 턴으로 바꿔 보여 준다 */
export function finishEvents(state: GameState): void {
  for (const ev of state.events) ev.text = fixJosa(secondsToTurns(ev.text));
}

/** 싸우는 중이 아닐 때 던지는 물건: 보는 쪽 다섯 칸 안의 폭발통을 맞힌다 */
function throwAtBarrel(state: GameState, item: ItemId): boolean {
  const t = state.turn;
  const h = state.hero;
  if (t === undefined || h.itemCd > 0 || THROW_STATS[item] === undefined || bagCount(state, item) <= 0) return false;
  const [dx, dy] = DIRS[t.facing];
  for (let i = 1; i <= 5; i++) {
    const x = h.x + dx * i;
    const y = h.y + dy * i;
    if (x < 0 || y < 0 || x >= state.width || y >= state.height || isBlockingTile(state.tiles[y * state.width + x])) return false;
    if (groundAt(state, x, y) !== G_BARREL) continue;
    consumeFromBag(state, item);
    h.itemCd = TURN_TICKS * 2;
    lightBarrel(state, y * state.width + x, i === 1 ? 1 : 0);
    state.events.push({ type: 'heroAct', text: '폭발통을 맞혔다!' });
    return true;
  }
  return false;
}

/** 턴제 던전: 내가 행동했을 때만 세상이 한 턴 흐른다 */
function stepTurn(state: GameState, cmd: Cmd): void {
  const did = turnCmd(state, cmd);
  if (did === 'none') return;
  if (did !== 'moved') {
    if (did === 'spent' && !isOver(state)) {
      worldTurn(state, () => applyInfernoLavaHazard(state));
      if (!isOver(state)) {
        stepGoal(state);
        stepRooms(state);
      }
    }
    finishEvents(state);
    if (isOver(state)) return;
    updateSeen(state);
    checkCleared(state);
  } else finishEvents(state);
}

/** 파티 판: 모두 행동한 뒤의 세상 한 턴 */
export function squadWorldTurn(state: GameState): void {
  worldTurn(state, () => applyInfernoLavaHazard(state));
  stepGoal(state);
  stepRooms(state);
}

/**
 * 영웅 한 명의 행동. none 할 수 없음 · free 턴을 쓰지 않음 · spent 턴을 씀 · bonus 한 번 더 행동 · moved 층을 옮김
 */
export function turnCmd(state: GameState, cmd: Cmd): 'none' | 'free' | 'spent' | 'bonus' | 'moved' {
  const t = state.turn;
  if (t === undefined || cmd === null || isOver(state)) return 'none';
  t.hits = [];
  t.swung = [];
  t.struck = [];
  t.acted = false;
  t.guard = '';
  t.used = undefined;
  const wasEmpty = t.empty === true;
  t.cast = undefined;
  t.sprung = undefined;
  t.rush = undefined;
  t.hush = undefined;
  t.was = state.hero.y * state.width + state.hero.x;
  t.noise = cmd.kind === 'move' ? 2 : cmd.kind === 'wait' ? 0 : 1;
  if (cmd.kind !== 'move') t.pit = undefined;
  const focusWas = t.focus;
  const h = state.hero;
  let spent = false;
  switch (cmd.kind) {
    case 'face':
      t.facing = cmd.dir;
      break;
    case 'move': {
      const faced = t.facing === cmd.dir;
      if (cmd.keep !== true) t.facing = cmd.dir;
      const [dx, dy] = DIRS[cmd.dir];
      if (monsterAt(state, h.x + dx, h.y + dy) !== undefined) {
        // 다른 쪽을 보고 있었다: 먼저 돌아서기만 한다 (시간은 흐르지 않는다)
        if (!faced && state.duel === undefined) break;
        // 옆걸음 · 뒷걸음으로는 공격하지 않는다
        if (cmd.keep === true && cmd.dir !== t.facing) break;
        // 몬스터 쪽으로 걸으면 공격
        spent = heroTurnAct(state, 'basic');
        break;
      }
      const x = h.x;
      const y = h.y;
      const here = y * state.width + x;
      const web = t.zones.find((z) => z.web === true && z.tiles.includes(here));
      if (web !== undefined) {
        // 거미줄: 한 턴 발버둥쳐 이 칸의 거미줄을 끊는다
        web.tiles = web.tiles.filter((i) => i !== here);
        state.events.push({ type: 'warn', text: '거미줄을 끊었다! 다음 턴부터 움직일 수 있다' });
        spent = true;
        break;
      }
      const to = (y + dy) * state.width + x + dx;
      if (groundAt(state, x + dx, y + dy) === G_PIT) {
        if (state.squad !== null) state.events.push({ type: 'info', text: '파티에서는 구덩이로 뛰어내릴 수 없다. 적을 밀어 떨어뜨리고, 아래층은 계단으로 함께 내려가세요' });
        else if ((state.floor ?? 1) >= LAST_FLOOR) state.events.push({ type: 'info', text: '바닥이 보이지 않는 구덩이다. 적을 밀어 떨어뜨릴 수 있다' });
        else if (t.pit !== to) {
          t.pit = to;
          state.events.push({ type: 'warn', text: '구덩이다. 한 번 더 걸으면 아래층으로 뛰어내린다 (체력 15% 피해)' });
        } else {
          descend(state, true);
          return 'moved';
        }
        break;
      }
      t.pit = undefined;
      const mate = mateAt(state, x + dx, y + dy);
      if (mate >= 0 && state.squad !== null) {
        // 좁은 길에서 막히지 않게 동료와 자리를 바꾼다
        const other = state.squad[mate].hero;
        h.x = other.x;
        h.y = other.y;
        other.x = x;
        other.y = y;
        other.siteId = -1;
        other.goblinOpen = false;
        revealAround(state);
        enterRoomIfNeeded(state);
        spent = true;
        break;
      }
      h.moveGauge = GAUGE_MAX;
      moveStep(state, cmd.dir);
      spent = h.x !== x || h.y !== y;
      if (spent && t.n % 3 === 0) addTrainXp(state, 'endurance', 1);
      break;
    }
    case 'tact': {
      const x = h.x;
      const y = h.y;
      spent = heroTurnAct(state, cmd.action, cmd.target, cmd.finish, cmd.tile);
      // 밀려서 덫을 밟은 적 · 돌진과 도약으로 옮겨 간 자리
      if (spent && !isOver(state)) stepOnSets(state);
      if (h.x !== x || h.y !== y) arrive(state);
      break;
    }
    case 'wait':
      // 막기 자세: 이번 턴에 받는 피해가 줄고, 다음 공격은 완벽 공격
      t.guard = cmd.grade === 'perfect' || cmd.grade === 'great' ? cmd.grade : 'guard';
      spent = true;
      break;
    case 'swap':
      h.swapCd = 0;
      if ((h.mods?.gapSwap ?? 0) > 0 && t.winds.length > 0) t.guard = 'swap';
      trySwap(state);
      spent = true;
      break;
    case 'item': {
      const before = h.itemCd;
      const foe = awakeInSight(state)[0];
      if (foe === undefined && cmd.item !== 'potion' && throwAtBarrel(state, cmd.item)) {
        spent = true;
        break;
      }
      if (foe === undefined) useItem(state, cmd.item);
      else turnFight(state, foe, [], 1, () => useItem(state, cmd.item));
      spent = h.itemCd > before;
      break;
    }
    case 'interact':
      // 계단은 내려갈지 물어본 뒤 descend로 온다
      if (interactTarget(state)?.kind === 'stairs') break;
      interactHere(state);
      spent = true;
      break;
    case 'boon':
      takeBoon(state, cmd.pick);
      break;
    case 'pact':
      if (takePact(state, cmd.pick)) recomputeHero(state);
      break;
    case 'descend':
      // 파티는 party.ts가 모두의 뜻을 모아 함께 내려보낸다
      if (state.squad !== null || groundAt(state, h.x, h.y) !== G_STAIRS) break;
      descend(state, false);
      return 'moved';
    default:
      exploreCmd(state, cmd);
  }
  flushPacts(state);
  // 석궁: 쏘는 것 말고 다른 행동을 하면 그사이 장전된다
  if (spent && wasEmpty) t.empty = undefined;
  if (spent) {
    t.focus = cmd.kind === 'wait';
    // 일섬: 기다린 턴이 쌓인다 (다른 행동을 하면 사라진다)
    (h.sk ??= {}).ready = cmd.kind === 'wait' ? (h.sk.ready ?? 0) + TURN_TICKS : 0;
  } else t.focus = focusWas;
  // 붕괴 질주: 마지막 페이즈에는 세 걸음마다 한 걸음이 공짜다
  if (spent && cmd.kind === 'move' && !t.acted && (h.mods?.collapseDashPct ?? 0) > 0 && isLastPhase(state) && !isOver(state)) {
    const run = (h.pkRun ??= {});
    run.dash = (run.dash ?? 0) + 1;
    if (run.dash % 3 === 0) {
      state.events.push({ type: 'perk', text: '붕괴 질주! 이 걸음에는 시간이 흐르지 않았다' });
      return 'bonus';
    }
  }
  // 맹약 「빠른 심장」: 막기를 뺀 세 번째 행동마다 시간이 멈춘다
  if (spent && cmd.kind !== 'wait' && has(h, 'haste') && !isOver(state)) {
    const fx = (h.pactFx ??= {});
    fx.beat = (fx.beat ?? 0) + 1;
    if (fx.beat >= 3) {
      fx.beat = 0;
      state.events.push({ type: 'perk', text: '빠른 심장! 시간이 흐르지 않았다' });
      return 'bonus';
    }
  }
  // 준비 스킬은 시간이 흐르지 않는다 (한 턴에 한 번)
  const used = state.turn?.cast?.id;
  if (spent && used !== undefined && isQuick(state, used as SkillId) && t.quickAt !== t.n && !isOver(state)) {
    t.quickAt = t.n;
    return 'bonus';
  }
  if (spent && t.bonus >= GAUGE_MAX && t.fighting && !isOver(state)) {
    // 추가 행동: 세상은 멈춰 있고 한 번 더 움직인다
    t.bonus -= GAUGE_MAX;
    state.events.push({ type: 'perk', text: '한 번 더 행동!' });
    return 'bonus';
  }
  return spent ? 'spent' : 'free';
}

export function updateSeen(state: GameState): void {
  for (const m of state.monsters) {
    if (m.alive) m.seen = isVisible(state, m.x, m.y);
  }
}
