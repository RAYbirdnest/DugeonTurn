// 투기장 1:1 (v7.2). 두 사람이 동시에 고르고 한꺼번에 부딪힌다.
//
// 판 두 개를 나란히 둔다: 판마다 영웅은 자기 자신이고, 맞은편에는 상대의 그림자(몬스터 0번, kind 'rival')가 선다.
// 덕분에 무기 모양 · 스킬 · 퍽 · 조준 · 1인칭 연출을 던전과 똑같이 쓴다. 한 차례가 끝날 때마다 두 판을 맞춘다.
//
// 규칙
// · 공격 > 차기 > 막기 > 공격. 막기는 패턴을 잘 할수록 덜 맞고, 제대로 막으면 되받아친다
// · 막는 사람을 차면 자세가 무너져 다음 차례를 쉰다. 공격하는 사람을 차면 차기는 실패하고 더 아프게 맞는다
// · 움직이면 공격을 피한다. 넓은 공격이나 아직 닿는 거리면 다 피하지 못한다
// · 경기장마다 지형이 다르다 (arenas.ts): 구덩이나 화로를 등지고 밀리면 크게 다치고, 가시는 네 차례마다 솟는다
// · 오래 끌면 바닥이 달아올라 둘 다 체력을 잃는다
import { ARENA_AT, ARENA_IDS, ARENA_SIZE, ARENAS, arenaCells, arenaStart, type ArenaId } from './arenas';
import { G_BRAZIER_LIT, G_PIT, G_SPIKE, solidGround, spikesNext, spikesUp } from './ground';
import { TILE_FLOOR, TILE_WALL, TURN_TICKS } from './constants';
import { currentWeapon, debuffHero, equippedClassSkill, mitigate, takeHit, turnFight } from './combat';
import { ADV_BASE_STAT, SKILLS, type ClassId, type SkillId } from './data';
import { emptyFog } from './phases';
import { createGame, newTurn, turnCmd } from './sim';
import { aimBasic, aimSkill, cheb } from './shapes';
import { josa } from './josa';
import { turnSkillId, worldTurn } from './turn';
import type { AdvHero, Cmd, Dir, DuelMove, DuelView, EquipSlot, GameState, Item, Monster, PatternGrade } from './types';
import { manhattan, pct } from './util';

export interface Fighter {
  name: string;
  classId: ClassId;
  portrait: number;
  adv: AdvHero;
  perks: readonly string[];
  loadout: Partial<Record<EquipSlot, Item>>;
  /** 화면에 보일 상대의 버릇 (검투사만) */
  hint?: string;
  /** 주는 피해 % (검투사의 순서를 고르게 맞춘다. 사람은 100) */
  power?: number;
  /** 달고 있는 칭호 */
  title?: string;
}

type Side = 0 | 1;
type Pick = { move: DuelMove; cmd: Exclude<Cmd, null> | null };

export interface Duel {
  arena: ArenaId;
  /** 상대를 구덩이나 화로로 밀어 넣은 수 */
  shoved: [number, number];
  st: [GameState, GameState];
  f: [Fighter, Fighter];
  round: number;
  stage: 'pick' | 'guard' | 'over';
  picks: [Pick | null, Pick | null];
  grades: [PatternGrade | null, PatternGrade | null];
  guarding: [boolean, boolean];
  /** 이번 차례에 비틀거린다 · 다시 비틀거리지 않는 남은 차례 */
  reel: [boolean, boolean];
  steady: [number, number];
  past: [DuelMove[], DuelMove[]];
  note: [string, string];
  good: [-1 | 0 | 1, -1 | 0 | 1];
  winner: Side | -1 | null;
  why: string;
}

const W = 13;
const H = 13;
/** 그림자의 체력 배율: 한 번에 쓰러지지 않으면서 체력 %를 보는 퍽이 맞게 돈다 */
const HP_X = 1000;
/** 서로 주는 피해 % (던전의 적보다 사람의 체력이 적다) */
const DMG_PCT = 57;
/** 무기 계열마다 주는 피해 %: 던전에서는 몰이와 기습으로 갚던 차이를 1:1에 맞춘다 */
const FAMILY_PCT: Readonly<Record<string, number>> = { warrior: 97, barbarian: 65, rogue: 182, ranger: 160, mage: 168 };
/** 갓 시작한 모험가끼리의 값: 달려드는 스킬이 없어 활과 마법이 앞서던 것을 맞춘다 (v7.3) */
const EARLY_PCT: Readonly<Record<string, number>> = { warrior: 154, barbarian: 128, rogue: 220, ranger: 84, mage: 98 };
/** 올린 능력치가 이만큼이면 평소 값 (Lv 8 무렵) */
const GROWN_POINTS = 17;
function familyPct(h: { classId: ClassId; adv?: AdvHero }): number {
  const late = FAMILY_PCT[h.classId] ?? 100;
  if (h.adv === undefined) return late;
  const got = Object.values(h.adv.base).reduce((a, v) => a + v - ADV_BASE_STAT, 0);
  const t = Math.max(0, Math.min(GROWN_POINTS, got));
  return Math.floor(((EARLY_PCT[h.classId] ?? 100) * (GROWN_POINTS - t) + late * t) / GROWN_POINTS);
}
/** 이 차례부터 바닥이 달아오른다 · 차례마다 최대 체력의 % */
export const HEAT_AT = 18;
const HEAT_PCT = 3;
/** 막기: 패턴 결과마다 받는 피해 % · 되받아치는 피해 (상대 최대 체력의 %) */
const GUARD_TAKE: Readonly<Record<PatternGrade, number>> = { perfect: 0, great: 15, good: 40 };
const GUARD_BACK: Readonly<Record<PatternGrade, number>> = { perfect: 10, great: 5, good: 0 };
const LATE_TAKE = 55;
/** 움직였지만 아직 닿는다 · 차려다 맞았다 · 비틀거릴 때 맞았다 */
const GRAZE = 50;
const KICKED_LATE = 130;
const REEL_TAKE = 120;
const KICK_CD = 2;
/** 두 칸 넘게 떨어져서 때리면 힘이 빠진다 % */
const FAR_PCT = 82;
/** 단숨에 거리를 좁히며 때리면 힘이 덜 실린다 % */
const DASH_PCT = 50;
/** 한 번에 줄 수 있는 피해: 상대 최대 체력의 % (한 방에 끝나지 않게) */
const MAX_HIT_PCT = 34;
const TRAP_PCT = 25;
/** 지형에 다치는 양: 최대 체력의 % */
const PIT_PCT = 15;
const FIRE_PCT = 7;
const SPIKE_PCT = 11;
const SLAM_PCT = 4;

const DIRS: Readonly<Record<Dir, readonly [number, number]>> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const KO = '상대를 쓰러뜨렸다';
const other = (i: Side): Side => (i === 0 ? 1 : 0);
export const foeOf = (state: GameState): Monster => state.monsters[0];

// ---- 준비 --------------------------------------------------------------------

function shadowOf(x: number, y: number): Monster {
  return {
    id: 0, kind: 'rival', tier: 'normal', roomSpawn: false, x, y, roomId: 0, active: true, alive: true, seen: true, noticed: true,
    hp: 1, maxHp: 1, poise: 100, maxPoise: 100, groggy: 0, moveGauge: 0, combatGauge: 0, stun: 0, regroup: 0,
    skillCds: [], castingCheckId: -1, backstepCd: 0, engaged: -1, debuffs: [],
  };
}

/** 그림자의 이름표 (파티원 기기에서도 만든다) */
export const duelRivalDef = (name: string): NonNullable<GameState['rival']> => ({
  name, glyph: '결', color: '#d8b070', hp: 100, poise: 100, atk: 0, minRange: 1, maxRange: 1, combatFill: 36, moveFill: 0, guardPct: 0, difficulty: 20,
  supportDamage: 0, traits: [], xp: 0, skills: [],
});

function build(seed: number, me: Fighter, foe: Fighter, side: Side, arena: ArenaId): GameState {
  const st = createGame({ seed, classId: me.classId, lobby: true, loadout: me.loadout, perks: me.perks, classSkills: [], adventurer: { ...me.adv, mastery: undefined } }); // 투기장에서는 마스터리를 끈다 (v10.0)
  st.phase = 'explore';
  st.width = W;
  st.height = H;
  st.tiles = new Uint8Array(W * H).fill(TILE_WALL);
  st.roomOf = new Int16Array(W * H).fill(-1) as GameState['roomOf'];
  st.explored = new Uint8Array(W * H).fill(1);
  st.collapsed = new Uint8Array(W * H);
  st.ground = new Uint8Array(W * H);
  for (const c of arenaCells(arena)) {
    const k = c.y * W + c.x;
    if (c.wall) continue;
    st.tiles[k] = TILE_FLOOR;
    st.roomOf[k] = 0;
    st.ground[k] = c.ground;
  }
  st.rooms = [{ ...st.rooms[0], id: 0, x: ARENA_AT, y: ARENA_AT, w: ARENA_SIZE, h: ARENA_SIZE, entered: true, locked: false }];
  st.fog = emptyFog(W, H);
  st.containers = [];
  st.sites = [];
  st.devices = [];
  st.exits = [];
  st.nextExitTick = -1;
  st.phaseLengths = [1_000_000_000];
  st.phaseEndTick = 1_000_000_000;
  st.stashLeft = [];
  st.bag = [];
  st.pocket = [];
  st.currentRoom = 0;
  st.floor = undefined;
  st.dungeonTheme = ARENAS[arena].theme;
  st.run = undefined;
  st.turn = newTurn();
  st.turn.facing = side === 0 ? 'up' : 'down';
  const mine = arenaStart(arena, side === 0 ? 'A' : 'B');
  const theirs = arenaStart(arena, side === 0 ? 'B' : 'A');
  st.hero.x = mine.x;
  st.hero.y = mine.y;
  st.hero.hp = st.hero.maxHp;
  st.hero.pkRun = { held: [st.hero.classId] };
  st.hero.pk = {};
  st.monsters = [shadowOf(theirs.x, theirs.y)];
  st.rival = duelRivalDef(foe.name);
  st.events.length = 0;
  return st;
}

/** 경기장을 정하지 않으면 씨앗으로 고른다. not: 방금 싸운 곳은 빼고 */
export const pickArena = (seed: number, not?: ArenaId): ArenaId => {
  const pool = ARENA_IDS.filter((q) => q !== not);
  return pool[(Math.imul(seed ^ 0x5bd1e995, 0x1b873593) >>> 8) % pool.length];
};

export function createDuelMatch(seed: number, a: Fighter, b: Fighter, arena: ArenaId = pickArena(seed)): Duel {
  const d: Duel = {
    arena,
    shoved: [0, 0],
    st: [build(seed, a, b, 0, arena), build(seed, b, a, 1, arena)],
    f: [a, b],
    round: 1,
    stage: 'pick',
    picks: [null, null],
    grades: [null, null],
    guarding: [false, false],
    reel: [false, false],
    steady: [0, 0],
    past: [[], []],
    note: ['', ''],
    good: [0, 0],
    winner: null,
    why: '',
  };
  align(d);
  return d;
}

/** 두 판을 맞춘다: 그림자는 상대의 자리와 체력을 따른다 */
function align(d: Duel): void {
  for (const i of [0, 1] as const) {
    const me = d.st[i];
    const foe = d.st[other(i)].hero;
    const m = foeOf(me);
    m.x = foe.x;
    m.y = foe.y;
    m.hp = Math.max(0, foe.hp);
    m.maxHp = foe.maxHp;
    m.poise = m.maxPoise = 100;
    m.groggy = 0;
    m.regroup = 0;
    m.stun = d.reel[other(i)] ? TURN_TICKS : 0;
    m.alive = foe.hp > 0;
    m.active = true;
    m.castingCheckId = -1;
    m.debuffs = foe.debuffs.map((x) => ({ ...x }));
    me.duel = viewFor(d, i);
  }
}

function skillsOf(st: GameState): { id: SkillId; cd: number }[] {
  const h = st.hero;
  const ids = [h.classId === 'mage' ? undefined : equippedClassSkill(h, 0), h.classId === 'mage' ? undefined : equippedClassSkill(h, 1), currentWeapon(h).skill, ...(h.classId === 'mage' ? (h.classSkills ?? []) : [])];
  const out: { id: SkillId; cd: number }[] = [];
  for (const id of ids) if (id !== undefined && !out.some((q) => q.id === id)) out.push({ id, cd: Math.ceil(Math.max(0, h.skillCds[id] ?? 0) / TURN_TICKS) });
  return out.slice(0, 5);
}

function viewFor(d: Duel, i: Side): DuelView {
  const j = other(i);
  const foe = d.st[j].hero;
  return {
    round: d.round,
    stage: d.stage,
    foe: { name: d.f[j].name, title: d.f[j].title ?? '', cls: foe.classId, portrait: d.f[j].portrait, hp: Math.max(0, foe.hp), maxHp: foe.maxHp, skills: skillsOf(d.st[j]), hint: d.f[j].hint ?? '' },
    mine: d.past[i].slice(-4),
    theirs: d.past[j].slice(-4),
    picked: d.picks[i] !== null,
    foePicked: d.picks[j] !== null,
    guarding: d.stage === 'guard' && d.guarding[i],
    reel: d.reel[i],
    foeReel: d.reel[j],
    note: d.note[i],
    good: d.good[i],
    heatAt: HEAT_AT,
    arena: ARENAS[d.arena].name,
    arenaTip: ARENAS[d.arena].tip,
    spikes: d.arena !== 'spikes' ? 'none' : spikesNext(d.st[i]) ? 'next' : 'wait',
    shoved: d.shoved[i],
    ...(d.winner !== null ? { result: d.winner === -1 ? 'draw' : d.winner === i ? 'win' : 'lose', why: d.winner >= 0 && d.winner !== i && d.why === KO ? '쓰러졌다' : d.why } : {}),
  };
}

// ---- 고르기 ------------------------------------------------------------------

const say = (st: GameState, text: string): void => {
  st.events.push({ type: 'info', text });
};
const bigShadow = (st: GameState): void => {
  const m = foeOf(st);
  m.hp *= HP_X;
  m.maxHp *= HP_X;
};

/** 던전의 전투 규칙을 쓰는 동안 지형을 감춘다: 지형은 아래의 투기장 규칙만 다룬다 */
function bare<T>(st: GameState, run: () => T): T {
  const ground = st.ground;
  st.ground = new Uint8Array(W * H);
  const out = run();
  st.ground = ground;
  return out;
}
/** 걸어 들어갈 수 있는 칸 */
export const openTile = (st: GameState, x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H && st.tiles[y * W + x] === TILE_FLOOR && !solidGround(st.ground?.[y * W + x] ?? 0);

/** 이 공격을 지금 쓸 수 있는지 (판을 베껴서 써 본다). 못 쓰면 까닭 */
function tryAct(st: GameState, cmd: Exclude<Cmd, null>): string | null {
  const copy = structuredClone(st);
  copy.events = [];
  bigShadow(copy);
  const did = bare(copy, () => turnCmd(copy, cmd));
  if (did === 'spent' || did === 'bonus') return null;
  return copy.events.find((e) => e.type === 'info')?.text ?? '지금은 쓸 수 없다';
}

/** 칸 i가 고른다. 받아들였으면 true. 돌아보기와 주문 바꾸기는 차례를 쓰지 않는다 */
export function duelPick(d: Duel, i: Side, cmd: Exclude<Cmd, null>): boolean {
  const st = d.st[i];
  if (cmd.kind === 'guard') {
    if (d.stage !== 'guard' || !d.guarding[i] || d.grades[i] !== null) return false;
    d.grades[i] = cmd.grade;
    d.guarding[i] = false;
    align(d);
    return true;
  }
  if (d.stage !== 'pick') return false;
  st.events = [];
  if (cmd.kind === 'face' || cmd.kind === 'selectSpell') {
    turnCmd(st, cmd);
    return true;
  }
  if (d.picks[i] !== null || d.reel[i]) return false;
  const p = pickOf(d, i, cmd);
  if (typeof p === 'string') {
    say(st, p);
    return false;
  }
  d.picks[i] = p;
  align(d);
  return true;
}

function pickOf(d: Duel, i: Side, cmd: Exclude<Cmd, null>): Pick | string {
  const st = d.st[i];
  const h = st.hero;
  const m = foeOf(st);
  switch (cmd.kind) {
    case 'wait':
      return { move: 'guard', cmd };
    case 'move': {
      const [dx, dy] = DIRS[cmd.dir];
      const x = h.x + dx;
      const y = h.y + dy;
      if (m.x === x && m.y === y) {
        // 상대 쪽으로 걸으면 공격 (던전과 같다)
        if (cmd.keep === true && cmd.dir !== st.turn?.facing) return '상대가 막아서고 있다';
        return pickOf(d, i, { kind: 'tact', action: 'basic', target: 0 });
      }
      if (st.tiles[y * W + x] !== TILE_FLOOR) return '그쪽은 벽이다';
      if (!openTile(st, x, y)) return st.ground?.[y * W + x] === G_PIT ? '구덩이다. 돌아가자' : '화로가 막고 있다';
      return { move: 'move', cmd };
    }
    case 'tact': {
      if (cmd.action === 'kick') {
        if ((st.turn?.kickCd ?? 0) > 0) return `차기: ${st.turn?.kickCd}턴 뒤에 다시 쓸 수 있다`;
        if (manhattan(h.x, h.y, m.x, m.y) !== 1) return '바로 옆에 붙어야 찰 수 있다';
        return { move: 'kick', cmd };
      }
      const act = { ...cmd, target: cmd.target ?? 0 };
      delete act.finish;
      const why = tryAct(st, act);
      return why ?? { move: act.action === 'basic' ? 'attack' : 'skill', cmd: act };
    }
    case 'swap':
      return { move: 'swap', cmd };
    case 'item':
      return '투기장에서는 물약과 투척 도구를 쓸 수 없다';
    default:
      return '투기장에서는 할 수 없다';
  }
}

/** 시간이 다 됐다: 가만히 막은 것으로 친다 (패턴은 없다) */
export function duelIdle(d: Duel, i: Side): void {
  if (d.stage === 'pick' && d.picks[i] === null) d.picks[i] = { move: 'rest', cmd: null };
  if (d.stage === 'guard' && d.guarding[i]) d.guarding[i] = false;
  align(d);
}

/** 비틀거리는 사람은 저절로 쉰다 */
export function duelAuto(d: Duel): void {
  for (const i of [0, 1] as const) if (d.stage === 'pick' && d.reel[i] && d.picks[i] === null) d.picks[i] = { move: 'stun', cmd: null };
}
export const duelReady = (d: Duel): boolean => d.stage === 'pick' && d.picks[0] !== null && d.picks[1] !== null;
export const guardsReady = (d: Duel): boolean => d.stage === 'guard' && !d.guarding[0] && !d.guarding[1];

const strikes = (p: Pick | null): boolean => p !== null && (p.move === 'attack' || p.move === 'skill');

/** 이 공격이 (서 있는) 상대에게 닿는지 */
function reaches(st: GameState, p: Pick): boolean {
  if (p.cmd?.kind !== 'tact') return false;
  const id = p.cmd.action === 'basic' ? undefined : turnSkillId(st, p.cmd.action as 'classSkill');
  const want = { target: 0, ...(p.cmd.tile !== undefined ? { tile: p.cmd.tile } : {}) };
  const a = id === undefined ? aimBasic(st, want) : aimSkill(st, id, want);
  return a.ok && a.hits.length > 0;
}

/** 둘 다 골랐다: 막기를 골랐고 공격이 오면 막기 패턴 차례를 연다 */
export function duelOpenGuards(d: Duel): boolean {
  let any = false;
  for (const i of [0, 1] as const) {
    const j = other(i);
    const p = d.picks[j];
    d.guarding[i] = false;
    if (d.picks[i]?.move !== 'guard' || p === null || !strikes(p) || !reaches(d.st[j], p)) continue;
    const st = d.st[i];
    const t = st.turn;
    if (t === undefined) continue;
    const a = p.cmd?.kind === 'tact' ? p.cmd.action : 'basic';
    const far = cheb(st.hero.x, st.hero.y, foeOf(st).x, foeOf(st).y) > 1;
    // 공격마다 막는 모양이 다르다: 넓은 무기는 휩쓸기, 단검은 연속, 나머지는 내려치기
    const cls = d.st[j].hero.classId;
    t.winds = [{ monsterId: 0, tiles: [st.hero.y * W + st.hero.x], name: a === 'basic' ? '공격' : '스킬', damage: 0, check: far ? 'parry' : cls === 'barbarian' ? 'swipe' : cls === 'rogue' ? 'multi' : 'parry', delay: 0, aimed: true }];
    d.guarding[i] = true;
    any = true;
  }
  if (any) d.stage = 'guard';
  align(d);
  return any;
}

// ---- 부딪히기 ------------------------------------------------------------------

interface Blow {
  raw: number;
  tiles: number[];
  label: string;
  push: [number, number] | null;
  stun: boolean;
  debuffs: { kind: Monster['debuffs'] extends (infer D)[] | undefined ? (D extends { kind: infer K } ? K : never) : never; ticks: number; power: number }[];
}

/** i의 공격을 자기 판에서 그대로 써 보고, 그림자가 입은 것을 잰다 */
function strike(d: Duel, i: Side, p: Pick, at: { x: number; y: number }): Blow | null {
  const st = d.st[i];
  const t = st.turn;
  if (p.cmd === null || t === undefined) return null;
  const m = foeOf(st);
  bigShadow(st);
  m.x = at.x;
  m.y = at.y;
  m.stun = 0;
  const had = new Map((m.debuffs ?? []).map((x) => [x.kind, x.ticks]));
  const hp0 = m.hp;
  t.fighting = true;
  const home = { x: st.hero.x, y: st.hero.y };
  const did = bare(st, () => turnCmd(st, p.cmd as Exclude<Cmd, null>));
  // 구덩이나 화로 위에 내려서는 돌진은 없다
  if (!openTile(st, st.hero.x, st.hero.y)) Object.assign(st.hero, home);
  if (did !== 'spent' && did !== 'bonus') return null;
  const action = p.cmd.kind === 'tact' ? p.cmd.action : 'basic';
  const id = action === 'basic' ? undefined : turnSkillId(st, action as 'classSkill');
  return {
    // 추가 행동이 찼으면 한 번 더 때린 것으로 친다
    raw: Math.floor(((hp0 - m.hp) * (did === 'bonus' ? 160 : 100)) / 100),
    tiles: t.cast?.tiles ?? t.swung,
    label: id === undefined ? '공격' : SKILLS[id].name,
    push: m.x !== at.x || m.y !== at.y ? [m.x - at.x, m.y - at.y] : null,
    stun: m.stun > 0 || m.groggy > 0,
    debuffs: (m.debuffs ?? []).filter((x) => x.ticks > (had.get(x.kind) ?? 0)).map((x) => ({ kind: x.kind, ticks: x.ticks, power: x.power })),
  };
}

const free = (d: Duel, x: number, y: number): boolean => openTile(d.st[0], x, y) && !d.st.some((s) => s.hero.x === x && s.hero.y === y);

/** j가 i에게 맞는다. 실제로 준 피해 */
function hurt(d: Duel, j: Side, dmg: number, label: string): number {
  const st = d.st[j];
  const h = st.hero;
  const t = st.turn;
  if (t === undefined || h.hp <= 0 || dmg <= 0) return 0;
  const m = foeOf(st);
  const before = h.hp + (h.shield ?? 0);
  t.actor = 0;
  turnFight(st, m, [], 1, () => {
    st.events.push({ type: 'monsterHit', text: `${d.f[other(j)].name}: ${label} · 피해 ${dmg}` });
    takeHit(st, dmg, m);
  });
  t.actor = undefined;
  revive(st);
  return Math.max(0, before - h.hp - (h.shield ?? 0));
}

/** 투기장에서는 죽지 않는다: 쓰러진 것은 체력 0으로만 남긴다 */
function revive(st: GameState): void {
  if (st.phase !== 'dead') return;
  st.phase = 'explore';
  st.endReason = '';
  st.encounter = null;
  st.hero.hp = 0;
  st.events = st.events.filter((e) => e.type !== 'dead');
}

function reel(d: Duel, i: Side): boolean {
  if (d.steady[i] > 0) return false;
  d.reel[i] = true;
  d.steady[i] = 3;
  return true;
}

const NAME: Readonly<Record<DuelMove, string>> = { attack: '공격', skill: '스킬', guard: '막기', kick: '차기', move: '이동', swap: '무기 교체', rest: '머뭇거림', stun: '비틀거림' };
export const duelMoveName = (m: DuelMove): string => NAME[m];

/** 고른 것을 한꺼번에 부딪힌다 */
export function duelResolve(d: Duel): void {
  const picks = [d.picks[0] ?? { move: 'rest', cmd: null }, d.picks[1] ?? { move: 'rest', cmd: null }] as [Pick, Pick];
  const old = d.st.map((s) => ({ x: s.hero.x, y: s.hero.y }));
  const was = [...d.reel];
  d.reel = [false, false];
  d.note = ['', ''];
  d.good = [0, 0];
  for (const i of [0, 1] as const) {
    const st = d.st[i];
    const t = st.turn;
    if (t === undefined) continue;
    st.events = [];
    Object.assign(t, { hits: [], swung: [], struck: [], acted: false, guard: '', used: undefined, cast: undefined, sprung: undefined, winds: [] });
    if (picks[i].move === 'guard') t.guard = d.grades[i] === 'great' || d.grades[i] === 'perfect' ? (d.grades[i] as 'great') : 'guard';
    d.steady[i] = Math.max(0, d.steady[i] - 1);
  }
  // 1) 걷기
  const want = picks.map((p, i) => {
    if (p.move !== 'move' || p.cmd?.kind !== 'move') return old[i];
    const [dx, dy] = DIRS[p.cmd.dir];
    const one = { x: old[i].x + dx, y: old[i].y + dy };
    // 멀리서 상대 쪽으로 걸으면 두 칸을 달려든다
    const foe = old[i === 0 ? 1 : 0];
    const two = { x: one.x + dx, y: one.y + dy };
    const gap = (q: { x: number; y: number }): number => manhattan(q.x, q.y, foe.x, foe.y);
    return gap(old[i]) >= 4 && gap(two) === gap(old[i]) - 2 && openTile(d.st[0], two.x, two.y) ? two : one;
  });
  const same = (a: { x: number; y: number }, b: { x: number; y: number }): boolean => a.x === b.x && a.y === b.y;
  const bump = same(want[0], want[1]) || (same(want[0], old[1]) && same(want[1], old[0]));
  for (const i of [0, 1] as const) {
    const st = d.st[i];
    const p = picks[i];
    if (p.move !== 'move' || p.cmd?.kind !== 'move') continue;
    if (p.cmd.keep !== true && st.turn !== undefined) st.turn.facing = p.cmd.dir;
    if (bump) say(st, '서로 부딪혀 제자리에 멈췄다');
    else Object.assign(st.hero, want[i]);
  }
  const moved = d.st.map((s, i) => !same(s.hero, old[i]));
  // 2) 공격 · 무기 바꾸기: 서로 상대의 처음 자리를 겨눈다
  const blows: (Blow | null)[] = [null, null];
  for (const i of [0, 1] as const) {
    const p = picks[i];
    if (strikes(p)) blows[i] = strike(d, i, p, old[other(i)]);
    else if (p.move === 'swap' && p.cmd !== null) turnCmd(d.st[i], p.cmd);
  }
  // 둘이 같은 칸으로 뛰어들었다: 나중 사람은 제자리
  if (same(d.st[0].hero, d.st[1].hero)) Object.assign(d.st[1].hero, old[1]);
  // 3) 차기
  const kickOf = (i: Side): 'no' | 'fail' | 'clash' | 'break' | 'hit' | 'miss' => {
    if (picks[i].move !== 'kick') return 'no';
    const j = other(i);
    if (strikes(picks[j]) && blows[j] !== null && (blows[j]?.raw ?? 0) > 0) return 'fail';
    if (picks[j].move === 'kick') return 'clash';
    if (manhattan(d.st[0].hero.x, d.st[0].hero.y, d.st[1].hero.x, d.st[1].hero.y) !== 1) return 'miss';
    return picks[j].move === 'guard' ? 'break' : 'hit';
  };
  const kicks = [kickOf(0), kickOf(1)];
  const dealt = [0, 0];
  const plans: (() => void)[] = [];
  for (const i of [0, 1] as const) {
    const j = other(i);
    const me = d.st[i];
    const foe = d.st[j];
    const b = blows[i];
    const tell = (a: string, z: string, good: -1 | 0 | 1): void => {
      d.note[i] = a;
      d.note[j] = z;
      d.good[i] = good;
      d.good[j] = (good * -1) as -1 | 0 | 1;
    };
    if (picks[i].move === 'kick' && me.turn !== undefined) {
      me.turn.kickCd = KICK_CD + 1;
      me.turn.acted = false;
      const k = kicks[i];
      if (k === 'break') {
        const n = Math.max(1, pct(foe.hero.maxHp, 5));
        plans.push(() => (dealt[i] += hurt(d, j, n, '차기')));
        reel(d, j);
        // 막다가 차이면 제자리에서 무너지지만, 등 뒤가 구덩이나 화로면 그리로 넘어간다
        if (hazardBehind(d, i, j)) plans.push(() => shove(d, i, j));
        me.events.push({ type: 'heroAct', text: `막고 있던 ${josa(d.f[j].name, '을', '를')} 걷어찼다! 자세가 무너졌다` });
        tell('차기로 막기를 무너뜨렸다! 이번에 몰아치자', '막다가 걷어차였다! 자세가 무너졌다', 1);
      } else if (k === 'hit') {
        const n = Math.max(1, pct(foe.hero.maxHp, 4));
        plans.push(() => (dealt[i] += hurt(d, j, n, '차기')));
        plans.push(() => shove(d, i, j));
        me.events.push({ type: 'heroAct', text: `${josa(d.f[j].name, '을', '를')} 걷어찼다! 뒤로 밀려났다` });
        tell('걷어차서 밀어냈다', '걷어차여 밀려났다', 1);
      } else if (k === 'clash') {
        say(me, '서로 걷어차다 비켜섰다');
        d.note[i] = '서로 걷어찼다';
      } else if (k === 'miss') tell('차기가 빗나갔다', '차기를 피했다', -1);
      continue;
    }
    if (b === null) continue;
    // 얼마나 맞는지
    const at = foe.hero.y * W + foe.hero.x;
    let rate = 100;
    let word = '';
    if (b.raw > 0) {
      const mv = picks[j].move;
      if (moved[j]) {
        const m = foeOf(me);
        const back = { x: m.x, y: m.y };
        m.x = foe.hero.x;
        m.y = foe.hero.y;
        const still = reaches(me, picks[i]);
        m.x = back.x;
        m.y = back.y;
        // 단검을 든 사람은 움직일 때 몸이 더 가볍다
        const light = foe.hero.classId === 'rogue';
        rate = b.tiles.includes(at) ? (light ? 55 : 100) : still ? (light ? 25 : GRAZE) : 0;
        word = rate === 0 ? 'dodge' : rate < 100 ? 'graze' : '';
      } else if (mv === 'guard') {
        const g = d.grades[j];
        rate = g === null ? LATE_TAKE : GUARD_TAKE[g];
        word = 'guard';
        const backPct = g === null ? 0 : GUARD_BACK[g];
        if (g === 'perfect') foe.hero.nextCrit = true;
        if (backPct > 0 && cheb(me.hero.x, me.hero.y, foe.hero.x, foe.hero.y) <= 1) {
          const n = Math.max(1, pct(me.hero.maxHp, backPct));
          plans.push(() => {
            dealt[j] += hurt(d, i, n, '되받아치기');
            foe.turn?.hits.push({ id: 0, x: me.hero.x, y: me.hero.y, amount: n, hero: false, crit: g === 'perfect', blocked: false, label: '되받아치기' });
          });
        }
      } else if (mv === 'kick') {
        rate = KICKED_LATE;
        word = 'late';
      } else if (was[j]) rate = REEL_TAKE;
    }
    const far = cheb(old[i].x, old[i].y, old[j].x, old[j].y) > 2 ? (moved[i] || !same(me.hero, old[i]) ? DASH_PCT : FAR_PCT) : 100;
    const cut = Math.min(20, Math.floor((foe.hero.gear.evadePct ?? 0) / 2));
    const dmg = b.raw <= 0 || rate === 0 ? 0 : Math.max(1, Math.min(pct(foe.hero.maxHp, MAX_HIT_PCT), pct(mitigate(foe.hero, pct(pct(b.raw, pct(DMG_PCT, pct(familyPct(me.hero), d.f[i].power ?? 100))), pct(rate, far))), 100 - cut)));
    // 내 화면의 피해 숫자도 실제로 들어간 만큼으로
    const hits = me.turn?.hits ?? [];
    for (const x of hits) if (!x.hero) x.amount = b.raw <= 0 ? 0 : Math.max(dmg > 0 ? 1 : 0, Math.floor((x.amount * dmg) / b.raw));
    if (me.turn !== undefined) {
      me.turn.hits = hits.filter((x) => x.hero || x.amount > 0).map((x) => (x.hero ? x : { ...x, x: foe.hero.x, y: foe.hero.y, blocked: word === 'guard' || x.blocked }));
      me.events = me.events.filter((e) => e.type !== 'heroHit' && e.type !== 'groggy');
    }
    if (dmg > 0) {
      me.events.push({ type: 'heroHit', text: `${b.label}: ${d.f[j].name}에게 ${dmg}${word === 'guard' ? ' (막힘)' : word === 'graze' ? ' (스침)' : ''}` });
      plans.push(() => (dealt[i] += hurt(d, j, dmg, b.label)));
    }
    if (word === 'dodge') tell('공격이 빗나갔다', '움직여서 공격을 피했다!', -1);
    else if (word === 'graze') tell('움직이는 상대를 스쳤다', '피하려 했지만 스쳤다', 0);
    else if (word === 'guard') {
      const g = d.grades[j];
      if (g === 'perfect') tell('완벽하게 막혔다! 되받아쳐졌다', '완벽한 막기! 되받아쳤다', -1);
      else if (g === 'great') tell('잘 막혔다', '잘 막아 냈다!', -1);
      else tell('막혔지만 조금 들어갔다', '막았지만 충격이 남았다', 0);
    } else if (word === 'late') tell('차려는 틈을 때렸다! 더 아프게 들어갔다', '차려다 먼저 맞았다', 1);
    else if (rate >= 100 && b.raw > 0 && d.note[i] === '') {
      if (strikes(picks[j]) && (blows[j]?.raw ?? 0) > 0) d.note[i] = d.note[j] = '서로 맞부딪쳤다';
      else tell('제대로 맞혔다!', '공격을 맞았다', 1);
    }
    // 상태이상 · 밀치기 · 기절: 막았거나 피했으면 걸리지 않는다
    if (word !== 'guard' && rate >= 40 && b.raw > 0) {
      plans.push(() => {
        for (const q of b.debuffs) debuffHero(foe, { kind: q.kind, ticks: Math.min(q.ticks, 40), power: Math.min(q.power, 5) });
        if (b.stun && word !== 'graze') reel(d, j);
      });
      const push = b.push;
      if (push !== null && !moved[j]) {
        plans.push(() => {
          for (let k = 0; k < Math.max(Math.abs(push[0]), Math.abs(push[1])); k++) if (!pushTo(d, i, j, Math.sign(push[0]), Math.sign(push[1]), false)) break;
        });
      }
    }
  }
  for (const run of plans) run();
  // 4) 시간이 흐른다: 쿨타임 · 상태이상 · 놓아둔 덫
  for (const i of [0, 1] as const) {
    const st = d.st[i];
    const m = foeOf(st);
    const foe = d.st[other(i)].hero;
    m.x = foe.x;
    m.y = foe.y;
    m.alive = m.active = true;
    m.maxHp = foe.maxHp * HP_X;
    m.hp = m.maxHp;
    m.debuffs = [];
    m.poise = 100;
    m.groggy = 0;
    m.stun = 0;
    if (st.hero.hp <= 0) continue;
    const at = { x: m.x, y: m.y };
    bare(st, () => worldTurn(st, () => undefined));
    revive(st);
    // 덫 · 지뢰 · 화살비에 걸렸다
    const trap = m.maxHp - m.hp;
    if (trap > 0 && foe.hp > 0) {
      const dmg = Math.max(1, Math.min(pct(foe.maxHp, TRAP_PCT), mitigate(foe, pct(trap, pct(DMG_PCT, pct(familyPct(st.hero), d.f[i].power ?? 100))))));
      hurt(d, other(i), dmg, '설치한 덫');
      for (const x of st.turn?.hits ?? []) if (!x.hero && x.amount > dmg) x.amount = dmg;
      if (m.stun > 0) reel(d, other(i));
    }
    m.x = at.x;
    m.y = at.y;
  }
  // 5) 가시
  if (d.arena === 'spikes' && spikesUp(d.st[0])) {
    for (const j of [0, 1] as const) {
      const h = d.st[j].hero;
      if (h.hp <= 0 || d.st[0].ground?.[h.y * W + h.x] !== G_SPIKE) continue;
      harm(d, j, Math.max(1, pct(h.maxHp, SPIKE_PCT)), '가시', '솟아오른 가시에 찔렸다');
    }
  }
  // 6) 달아오르는 바닥
  if (d.round >= HEAT_AT) {
    for (const st of d.st) {
      const n = Math.max(1, pct(st.hero.maxHp, HEAT_PCT * (d.round - HEAT_AT + 1)));
      if (st.hero.hp <= 0) continue;
      st.hero.hp = Math.max(0, st.hero.hp - n);
      st.turn?.hits.push({ x: st.hero.x, y: st.hero.y, amount: n, hero: true, crit: false, blocked: false, label: '' });
      st.events.push({ type: 'warn', text: `바닥이 달아오른다! 체력 -${n}` });
    }
  } else if (d.round === HEAT_AT - 3) for (const st of d.st) st.events.push({ type: 'warn', text: '곧 투기장 바닥이 달아오른다. 승부를 서두르자' });
  // 7) 정리
  for (const i of [0, 1] as const) {
    d.past[i].push(picks[i].move);
    d.picks[i] = null;
    d.grades[i] = null;
    d.guarding[i] = false;
    if (d.reel[i] && d.st[i].hero.hp > 0) {
      d.st[i].events.push({ type: 'warn', text: '비틀거린다! 다음 차례에는 움직일 수 없다' });
      d.st[other(i)].events.push({ type: 'warn', text: `${josa(d.f[i].name, '이', '가')} 비틀거린다! 지금 공격하자` });
    }
  }
  d.round++;
  d.stage = 'pick';
  const [a, b] = d.st.map((s) => s.hero.hp);
  if (a <= 0 || b <= 0) end(d, a <= 0 && b <= 0 ? -1 : a <= 0 ? 1 : 0, a <= 0 && b <= 0 ? '함께 쓰러졌다' : KO);
  align(d);
}

/** 지형에 다친다: 막기와 방어구가 줄여 주지 않는다 */
function harm(d: Duel, j: Side, dmg: number, label: string, text: string): void {
  const st = d.st[j];
  if (st.hero.hp <= 0) return;
  st.hero.hp = Math.max(0, st.hero.hp - dmg);
  st.turn?.hits.push({ x: st.hero.x, y: st.hero.y, amount: dmg, hero: true, crit: false, blocked: false, label });
  st.events.push({ type: 'monsterHit', text: `${text} · 피해 ${dmg}` });
  const me = d.st[other(j)];
  me.turn?.hits.push({ id: 0, x: st.hero.x, y: st.hero.y, amount: dmg, hero: false, crit: false, blocked: false, label });
}

/** i가 j를 미는 쪽 (바로 옆일 때) */
const awayFrom = (d: Duel, i: Side, j: Side): [number, number] => [Math.sign(d.st[j].hero.x - d.st[i].hero.x), Math.sign(d.st[j].hero.y - d.st[i].hero.y)];
const groundOf = (st: GameState, x: number, y: number): number => st.ground?.[y * W + x] ?? 0;
/** j의 등 뒤가 구덩이나 화로다 */
export function hazardBehind(d: Duel, i: Side, j: Side): boolean {
  const [dx, dy] = awayFrom(d, i, j);
  const g = groundOf(d.st[j], d.st[j].hero.x + dx, d.st[j].hero.y + dy);
  return g === G_PIT || g === G_BRAZIER_LIT;
}

/** j를 한 칸 민다. 계속 밀릴 수 있으면 true. slam: 벽에 부딪혀도 다친다 */
function pushTo(d: Duel, i: Side, j: Side, dx: number, dy: number, slam: boolean): boolean {
  const st = d.st[j];
  const h = st.hero;
  if (h.hp <= 0) return false;
  const x = h.x + dx;
  const y = h.y + dy;
  const g = groundOf(st, x, y);
  const tell = (a: string, z: string): void => {
    d.note[i] = a;
    d.note[j] = z;
    d.good[i] = 1;
    d.good[j] = -1;
  };
  if (g === G_PIT) {
    d.shoved[i]++;
    harm(d, j, Math.max(1, pct(h.maxHp, PIT_PCT)), '추락', '구덩이에 떨어졌다가 기어올랐다');
    reel(d, j);
    tell('구덩이로 떨어뜨렸다!', '구덩이에 떨어졌다!');
    return false;
  }
  if (g === G_BRAZIER_LIT) {
    d.shoved[i]++;
    harm(d, j, Math.max(1, pct(h.maxHp, FIRE_PCT)), '화로', '불붙은 화로에 부딪혔다');
    debuffHero(st, { kind: 'burn', ticks: TURN_TICKS * 3, power: 3 });
    tell('화로로 밀어 넣었다!', '화로에 부딪혀 불이 붙었다!');
    return false;
  }
  if (!openTile(st, x, y)) {
    if (slam) {
      harm(d, j, Math.max(1, pct(h.maxHp, SLAM_PCT)), '벽', '벽에 세게 부딪혔다');
      tell('걷어차서 벽에 처박았다', '걷어차여 벽에 부딪혔다');
    }
    return false;
  }
  if (!free(d, x, y)) return false;
  Object.assign(h, { x, y });
  return true;
}

function shove(d: Duel, i: Side, j: Side): void {
  const [dx, dy] = awayFrom(d, i, j);
  pushTo(d, i, j, dx, dy, true);
}

function end(d: Duel, winner: Side | -1, why: string): void {
  d.stage = 'over';
  d.winner = winner;
  d.why = why;
  d.reel = [false, false];
}

/** 항복하거나 나갔다 */
export function duelForfeit(d: Duel, i: Side, why: string): void {
  if (d.stage === 'over') return;
  end(d, other(i), why);
  align(d);
}
