// 스킬의 모양 (v6.1): 어느 칸이 맞고, 내가 어디에 서게 되는지 정한다.
// 규칙(turn.ts)과 조준 화면(fps.ts · turnMap.ts)이 이 계산 하나를 함께 쓰므로, 보이는 칸이 곧 맞는 칸이다. 상태를 바꾸지 않는다.
import { isBlockingTile } from './constants';
import type { DebuffKind, SkillId, WeaponId } from './data';
import { groundBlocked, solidGround, groundAt } from './ground';
import { heroAt } from './heroes';
import type { Dir, GameState, Monster } from './types';
import { hasLineOfSight, isVisible } from './vision';
import { monsterAt } from './world';

// ---- 무기마다 다른 기본 공격 (v6.2) -------------------------------------------------

export interface WeaponShape extends Shape {
  /** 설명 한 줄 */
  tag: string;
  /** 무기 피해에 곱하는 % (기본 100) · 주 대상이 아닌 적 % (기본 100) */
  power?: number;
  rest?: number;
  /** 같은 적을 이만큼 이어 때린다 */
  hits?: number;
  /** [칸, %]: 이만큼 떨어져 있으면 피해 + · 바로 옆이면 피해 % */
  far?: readonly [number, number];
  near?: number;
  /** 곁에 다른 적이 없으면 피해 + */
  alone?: number;
  /** 이 상태이상에 걸린 적에게 피해 + */
  hurt?: readonly [DebuffKind, number];
  /** 방패병의 방패를 무시한다 */
  sunder?: boolean;
  /** 막은 다음 공격은 이만큼 밀쳐 낸다 */
  bash?: number;
  /** 한 번 쏘면 장전해야 한다 (다른 행동을 하면 저절로) */
  load?: boolean;
  /** 맞은 칸의 기름에 불이 붙는다 */
  fire?: boolean;
}

export const WEAPON_SHAPES: Readonly<Record<WeaponId, WeaponShape>> = {
  // 검 · 방패
  longsword: { kind: 'arc', r: 1, tag: '앞 3칸을 벤다' },
  shortsword: { kind: 'one', r: 1, hits: 2, power: 72, tag: '앞의 적 하나를 두 번 벤다 (한 번에 72%)' },
  broadsword: { kind: 'half', r: 1, rest: 80, tag: '앞과 옆 5칸을 휩쓴다 (주 대상 말고는 80%)' },
  falchion: { kind: 'arc', r: 1, hurt: ['bleed', 35], tag: '앞 3칸을 벤다. 출혈 중인 적에게 피해 +35%' },
  zweihander: { kind: 'strip', r: 2, rest: 80, tag: '앞으로 폭 3칸, 두 칸 깊이까지 벤다 (주 대상 말고는 80%)' },
  rapier: { kind: 'line', r: 2, rest: 80, far: [2, 45], tag: '앞으로 2칸을 꿰뚫는다. 두 칸 떨어진 적에게 피해 +45%' },
  roundShield: { kind: 'one', r: 1, bash: 2, power: 120, tag: '앞의 적을 후려친다. 막은 다음에 치면 두 칸 밀쳐 낸다' },
  kiteShield: { kind: 'arc', r: 1, bash: 1, tag: '앞 3칸을 후려친다. 막은 다음에 치면 한 칸 밀쳐 낸다' },
  bossKingSword: { kind: 'half', r: 1, tag: '앞과 옆 5칸을 모두 온전한 피해로 휩쓴다' },
  bossMalokBlade: { kind: 'strip', r: 2, rest: 90, fire: true, tag: '앞으로 폭 3칸, 두 칸 깊이까지 불길로 벤다 (주 대상 말고는 90%)' },
  // 도끼
  greataxe: { kind: 'around', r: 1, a: 1, tag: '둘레 8칸을 한 번에 휩쓴다' },
  handaxe: { kind: 'one', r: 1, power: 145, sunder: true, tag: '붙어 있는 적 하나를 내려찍는다 (145%). 방패를 무시한다' },
  bossGolemAxe: { kind: 'around', r: 1, a: 1, bash: 1, tag: '둘레 8칸을 휩쓴다. 막은 다음에 치면 모두 한 칸 밀려난다' },
  // 단검
  dagger: { kind: 'one', r: 1, hits: 2, power: 65, tag: '앞의 적을 두 번 찌른다 (한 번에 65%)' },
  stiletto: { kind: 'one', r: 1, alone: 55, tag: '앞의 적을 깊이 찌른다. 곁에 다른 적이 없으면 피해 +55%' },
  bossVladDagger: { kind: 'one', r: 1, hits: 3, power: 52, tag: '앞의 적을 세 번 찌른다 (한 번에 52%)' },
  // 활
  shortbow: { kind: 'spread', r: 4, n: 2, power: 88, tag: '4칸 안에 화살 두 발 (한 발에 88%). 적이 하나면 두 발 다 맞는다' },
  recurveBow: { kind: 'chain', r: 5, n: 2, rest: 75, tag: '5칸 안의 적을 맞히고, 튕겨서 곁의 적 하나를 더 맞힌다 (75%)' },
  longbow: { kind: 'one', r: 7, far: [4, 15], near: 70, tag: '7칸 안의 적 하나. 4칸 넘게 떨어지면 피해 +15%, 바로 옆이면 -30%' },
  crossbow: { kind: 'line', r: 5, power: 190, rest: 80, load: true, tag: '직선 5칸을 꿰뚫는다 (190%). 쏜 뒤에는 장전해야 한다 (걷거나 막으면 저절로)' },
  bossVladBow: { kind: 'line', r: 6, rest: 85, tag: '직선 6칸을 꿰뚫는다 (뒤쪽 적은 85%)' },
  // 마법
  staff: { kind: 'one', r: 5, tag: '5칸 안의 적 하나에게 비전탄' },
  crystalStaff: { kind: 'line', r: 5, rest: 65, tag: '직선 5칸을 꿰뚫는 빛줄기 (뒤쪽 적은 65%)' },
  runicStaff: { kind: 'blast', r: 5, a: 1, rest: 50, tag: '5칸 안에서 3×3으로 터진다 (둘레는 50%)' },
  archmageStaff: { kind: 'chain', r: 5, n: 3, rest: 60, tag: '5칸 안의 적에서 곁의 적 둘에게 번개가 옮겨간다 (60%)' },
  arcaneWand: { kind: 'spread', r: 4, n: 2, power: 62, tag: '4칸 안에 비전탄 두 발 (한 발에 62%)' },
  emberWand: { kind: 'one', r: 4, hurt: ['burn', 40], fire: true, tag: '4칸 안의 적 하나. 화상 입은 적에게 피해 +40%, 기름에 불이 붙는다' },
  frostWand: { kind: 'one', r: 5, hurt: ['slow', 35], tag: '5칸 안의 적 하나. 둔화된 적에게 피해 +35%' },
  grimoire: { kind: 'cone', r: 2, power: 120, tag: '앞으로 퍼지는 부채꼴 2칸을 모두 맞힌다 (120%)' },
  ancientTome: { kind: 'cone', r: 3, rest: 80, power: 115, tag: '앞으로 퍼지는 부채꼴 3칸을 모두 맞힌다 (115%, 주 대상 말고는 80%)' },
  bossVladTome: { kind: 'cone', r: 3, power: 115, fire: true, tag: '앞으로 퍼지는 부채꼴 3칸을 불태운다 (115%)' },
  bossMalokStaff: { kind: 'blast', r: 5, a: 1, rest: 75, fire: true, tag: '5칸 안에서 3×3 불길로 터진다 (둘레는 75%)' },
};

/** 연출과 그림이 쓰는 이름표: 스킬이거나, 기본 공격이면 무기 */
export type BlowId = SkillId | WeaponId;
export const isWeaponBlow = (id: BlowId): id is WeaponId => id in WEAPON_SHAPES;
export const shapeOf = (id: BlowId): Shape => (isWeaponBlow(id) ? WEAPON_SHAPES[id] : SHAPES[id]);

export const DIR_VEC: Readonly<Record<Dir, readonly [number, number]>> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const ALL_DIRS: readonly Dir[] = ['up', 'right', 'down', 'left'];
export const cheb = (ax: number, ay: number, bx: number, by: number): number => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

export type ShapeKind =
  | 'self' // 나에게
  | 'one' // 고른 적 하나
  | 'arc' // 앞 3칸
  | 'half' // 앞 3칸과 양옆
  | 'around' // 내 둘레 (a칸)
  | 'line' // 일직선으로 꿰뚫는다
  | 'strip' // 앞으로 폭 3칸
  | 'cone' // 앞으로 퍼지는 부채꼴
  | 'blast' // 고른 칸에서 터진다 (a칸)
  | 'cross' // 맞은 자리에서 십자로
  | 'chain' // 가까운 적으로 이어진다 (n번)
  | 'spread' // 여러 발이 보이는 적들에게 나뉜다 (n발)
  | 'dash' // 달려가 부딪힌다
  | 'leap' // 뛰어들어 둘레를 친다
  | 'behind' // 등 뒤로 파고든다
  | 'pass' // 지나가며 벤다
  | 'place'; // 바닥에 놓는다

export interface Shape {
  kind: ShapeKind;
  /** 닿는 칸 수 */
  r: number;
  /** 터지는 반지름 · 둘레 반지름 */
  a?: number;
  n?: number;
  /** 맞은 적을 밀어내는 칸 (음수: 가운데로 모은다) */
  push?: number;
  /** 쓰고 나서 물러서는 칸 */
  hop?: number;
  set?: 'trap' | 'mine' | 'sky';
}

const one = (r: number, push?: number): Shape => ({ kind: 'one', r, ...(push !== undefined ? { push } : {}) });
const SELF: Shape = { kind: 'self', r: 0 };
const ARC: Shape = { kind: 'arc', r: 1 };

export const SHAPES: Readonly<Record<SkillId, Shape>> = {
  // 어떤 무기로도
  advStrike: one(1),
  advFirstAid: SELF,
  advPebble: one(5),
  // 검 · 방패
  swParryStance: SELF,
  swOathMark: one(1),
  swSwordThrow: { kind: 'line', r: 5 },
  swDuel: one(5),
  swBlockEcho: one(1),
  swIssen: { kind: 'pass', r: 3 },
  swVerdict: one(1),
  swKingReturn: ARC,
  crushingBlow: { kind: 'line', r: 2 },
  cleave: ARC,
  shieldBash: one(1, 2),
  doubleSlash: one(1),
  overhead: { kind: 'line', r: 2 },
  lunge: { kind: 'line', r: 2 },
  shieldCharge: { kind: 'dash', r: 3, push: 1 },
  rally: { kind: 'around', r: 1, a: 1 },
  sweep: { kind: 'half', r: 1 },
  judgment: { kind: 'cross', r: 1, a: 1 },
  // 도끼
  axBloodOath: SELF,
  axWhirl: { kind: 'around', r: 1, a: 1 },
  axRend: { kind: 'around', r: 1, a: 1 },
  axRoar: SELF,
  axBoomerang: { kind: 'line', r: 4 },
  axStomp: one(1),
  axLastStand: one(1),
  axQuake: { kind: 'strip', r: 4 },
  savageStrike: one(1),
  whirlwind: { kind: 'around', r: 1, a: 1 },
  skullCrack: one(1),
  leapSmash: { kind: 'leap', r: 5, a: 1 },
  bloodRoar: { kind: 'around', r: 3, a: 3 },
  frenzyBlows: one(1, 1),
  decapitate: one(1),
  // 단검
  dgWeakSpot: SELF,
  dgVenomBurst: { kind: 'cross', r: 1, a: 1 },
  dgClone: SELF,
  dgSwitch: SELF,
  dgPickStrike: one(1),
  dgThroat: { kind: 'behind', r: 3 },
  dgSmoke: SELF,
  dgDanse: one(1),
  shadowStab: { kind: 'behind', r: 4 },
  flurry: one(1),
  venomStab: one(1),
  poisonDart: { kind: 'cone', r: 3 },
  vanish: { kind: 'self', r: 0, hop: 2 },
  throatCut: one(1),
  deathDance: { kind: 'spread', r: 1, n: 5 },
  // 활
  bwFocus: one(5),
  bwTrap: { kind: 'place', r: 4, set: 'trap' },
  bwRecover: one(5),
  bwLongShot: one(7),
  bwMarkPrey: one(5),
  bwScatter: { kind: 'cone', r: 2, push: 1 },
  bwHawkEye: SELF,
  bwSkyArrow: { kind: 'place', r: 6, a: 1, set: 'sky' },
  backstepShot: { kind: 'one', r: 5, hop: 2 },
  piercingShot: { kind: 'line', r: 6 },
  curvedShot: { kind: 'blast', r: 5, a: 1 },
  heavyDraw: one(5, 1),
  boltVolley: one(5),
  snareArrow: { kind: 'blast', r: 5, a: 1 },
  rapidFire: { kind: 'spread', r: 5, n: 3 },
  hunterMark: SELF,
  piercingSnipe: { kind: 'line', r: 8 },
  // 마법
  mgBrand: one(5),
  mgMirror: SELF,
  mgFrenzy: SELF,
  mgCurseShift: one(5),
  mgGravity: { kind: 'blast', r: 5, a: 2, push: -2 },
  mgMine: { kind: 'place', r: 4, a: 1, set: 'mine' },
  mgRewind: SELF,
  mgDetonate: { kind: 'blast', r: 5, a: 1 },
  arcaneBlast: { kind: 'blast', r: 5, a: 1 },
  manaPulse: { kind: 'cone', r: 3, push: 2 },
  chainLightning: { kind: 'chain', r: 5, n: 4 },
  emberBolt: one(5),
  frostLance: { kind: 'line', r: 5 },
  fireball: { kind: 'blast', r: 5, a: 1 },
  frostNova: { kind: 'around', r: 2, a: 2, push: 1 },
  arcaneShield: SELF,
  thunderbolt: one(7),
  arcaneBarrage: { kind: 'spread', r: 5, n: 4 },
  manaDrain: one(5),
  timeWarp: SELF,
  meteor: { kind: 'blast', r: 6, a: 2 },
};

/** 조준 결과 */
export interface Aim {
  ok: boolean;
  /** 못 쓰는 까닭 */
  why: string;
  dir: Dir;
  /** 맞는 칸 */
  tiles: number[];
  /** 맞는 적 (첫 번째가 주 대상) */
  hits: Monster[];
  /** 연출의 가운데 칸 */
  center: number;
  /** 쓰고 나서 내가 서 있을 칸 (움직이지 않으면 없음) */
  land?: number;
  /** 앞에는 적이 없지만 이쪽으로 돌아서면 닿는다 */
  turn?: Dir;
}

/** 근접 무기 범위: 검은 앞 3칸 · 도끼는 둘레 8칸 · 단검(그 밖)은 앞 1칸 */
export function meleeTiles(state: GameState, dir: Dir): [number, number][] {
  const h = state.hero;
  const [dx, dy] = DIR_VEC[dir];
  if (h.classId === 'barbarian') return ring(h.x, h.y, 1);
  if (h.classId !== 'warrior') return [[h.x + dx, h.y + dy]];
  return arcTiles(h.x, h.y, dir);
}
function ring(cx: number, cy: number, r: number): [number, number][] {
  const out: [number, number][] = [];
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x !== 0 || y !== 0) out.push([cx + x, cy + y]);
  return out;
}
function arcTiles(x: number, y: number, dir: Dir): [number, number][] {
  const [dx, dy] = DIR_VEC[dir];
  const front: [number, number] = [x + dx, y + dy];
  return [front, [front[0] + dy, front[1] + dx], [front[0] - dy, front[1] - dx]];
}

/** 바라보는 쪽에 있다: 앞으로 퍼지는 90도 (화면에 보이는 너비와 같다). 투기장은 늘 마주 본다 */
export function inFrontOf(state: GameState, x: number, y: number, face: Dir = state.turn?.facing ?? 'down'): boolean {
  if (state.duel !== undefined) return true;
  const [fx, fy] = DIR_VEC[face];
  const dx = x - state.hero.x;
  const dy = y - state.hero.y;
  const fwd = dx * fx + dy * fy;
  return fwd > 0 && Math.abs(dx * fy) + Math.abs(dy * fx) <= fwd;
}

/** 사거리 안의 적: 고른 적 → 보는 쪽 → 가까운 순서. face를 주면 그쪽에 있는 적만 */
export function nearestInReach(state: GameState, reach: number, target?: number, face?: Dir): Monster | null {
  const h = state.hero;
  const seen = (m: Monster): boolean => face === undefined || inFrontOf(state, m.x, m.y, face);
  const want = target !== undefined ? state.monsters[target] : undefined;
  if (want !== undefined && seen(want) && want.alive && isVisible(state, want.x, want.y) && cheb(want.x, want.y, h.x, h.y) <= reach) return want;
  let best: Monster | null = null;
  let bd = 99;
  for (const m of state.monsters) {
    if (!m.alive || !isVisible(state, m.x, m.y) || !seen(m)) continue;
    const far = cheb(m.x, m.y, h.x, h.y);
    // 보는 쪽에 있는 적을 먼저 노린다
    const [fx, fy] = DIR_VEC[state.turn?.facing ?? 'down'];
    const fwd = (m.x - h.x) * fx + (m.y - h.y) * fy;
    const side = Math.abs((m.x - h.x) * fy) + Math.abs((m.y - h.y) * fx);
    const d = far + (fwd > 0 && side <= fwd ? side * 0.6 : 10);
    if (far <= reach && (d < bd || (d === bd && best !== null && m.hp < best.hp))) {
      best = m;
      bd = d;
    }
  }
  return best;
}

/** (dx, dy) 쪽을 네 방향으로 */
export function dirTo(dx: number, dy: number, keep: Dir): Dir {
  if (dx === 0 && dy === 0) return keep;
  // 딱 비스듬하면 보던 쪽을 그대로 본다
  if (Math.abs(dx) === Math.abs(dy) && dx * DIR_VEC[keep][0] + dy * DIR_VEC[keep][1] > 0) return keep;
  return Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
}

/**
 * 스킬이 어디에 맞는지. target은 고른 적, tile은 손으로 겨눈 칸이다.
 * 바라보는 쪽만 맞힌다 (v9.3). 앞에 적이 없고 돌아서면 닿을 때는 turn에 그쪽을 적는다.
 */
export const aimSkill = (state: GameState, id: SkillId, want: { target?: number; tile?: number } = {}): Aim => aimShape(state, SHAPES[id], want);

/** 지금 든 무기의 기본 공격이 닿는 곳 */
export function aimBasic(state: GameState, want: { target?: number; tile?: number } = {}): Aim {
  const h = state.hero;
  const a = aimShape(state, WEAPON_SHAPES[h.weapons[h.weaponIdx]], want, true);
  // 사냥꾼 전사: 닿는 적이 없으면 도끼를 던진다
  if (a.ok || (h.mods?.hunterWarrior ?? 0) <= 0 || h.classId !== 'barbarian') return a;
  const far = aimShape(state, { kind: 'one', r: 5 }, want, true);
  return far.ok ? far : a;
}

/** 기본 공격이 이 적에게 주는 피해 % */
export function basicPct(state: GameState, m: Monster, lead: boolean): number {
  const h = state.hero;
  const S = WEAPON_SHAPES[h.weapons[h.weaponIdx]];
  const d = cheb(m.x, m.y, h.x, h.y);
  let more = 100;
  if (S.far !== undefined && d >= S.far[0]) more += S.far[1];
  if (S.hurt !== undefined && (m.debuffs ?? []).some((x) => x.kind === S.hurt?.[0] && x.ticks > 0)) more += S.hurt[1];
  if (S.alone !== undefined && !state.monsters.some((o) => o !== m && o.alive && cheb(o.x, o.y, m.x, m.y) <= 1)) more += S.alone;
  let p = Math.floor(((S.power ?? 100) * more) / 100);
  if (S.near !== undefined && d <= 1) p = Math.floor((p * S.near) / 100);
  return Math.max(1, lead ? p : Math.floor((p * (S.rest ?? 100)) / 100));
}

/** 바라보는 쪽에서 맞는 곳. 앞에서 못 맞히면 어느 쪽으로 돌아서야 하는지 함께 알려 준다 */
export function aimShape(state: GameState, S: Shape, want: { target?: number; tile?: number } = {}, stay = false): Aim {
  const facing = state.turn?.facing ?? 'down';
  const a = aimFacing(state, S, want, stay, facing);
  if (a.ok || state.duel !== undefined || state.turn === undefined || want.tile !== undefined || S.kind === 'self' || S.kind === 'place') return a;
  const h = state.hero;
  let best = 99;
  for (const d of ALL_DIRS) {
    if (d === facing) continue;
    const b = aimFacing(state, S, want, stay, d);
    const lead = b.hits[0];
    if (!b.ok || lead === undefined) continue;
    const far = lead.id === want.target ? -1 : cheb(lead.x, lead.y, h.x, h.y);
    if (far < best) {
      best = far;
      a.turn = d;
    }
  }
  return a.turn === undefined ? a : { ...a, why: '그쪽을 보고 있지 않다' };
}

/** stay: 보는 쪽에 적이 있으면 돌아서지 않는다 (기본 공격) */
function aimFacing(state: GameState, S: Shape, want: { target?: number; tile?: number }, stay: boolean, facing: Dir): Aim {
  const h = state.hero;
  const W = state.width;
  const any = state.duel !== undefined;
  const front = (m: { x: number; y: number }): boolean => inFrontOf(state, m.x, m.y, facing);
  const at = (x: number, y: number): number => y * W + x;
  const open = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < state.height && !isBlockingTile(state.tiles[at(x, y)]);
  const free = (x: number, y: number): boolean => open(x, y) && state.collapsed[at(x, y)] !== 1 && !groundBlocked(state, at(x, y)) && monsterAt(state, x, y) === undefined && !heroAt(state, x, y);
  const los = (x: number, y: number): boolean => open(x, y) && hasLineOfSight(state, h.x, h.y, x, y);
  const mobs = (tiles: readonly number[]): Monster[] => {
    const set = new Set(tiles);
    return state.monsters.filter((m) => m.alive && set.has(at(m.x, m.y)));
  };
  const near = (a: Monster, b: Monster): number => cheb(a.x, a.y, h.x, h.y) - cheb(b.x, b.y, h.x, h.y) || a.id - b.id;
  const aimed = want.tile !== undefined ? monsterAt(state, want.tile % W, Math.floor(want.tile / W)) : undefined;
  // 고른 적이 등 뒤에 있으면 앞의 적부터 친다
  const chosen = aimed?.id ?? want.target;
  const target = chosen !== undefined && state.monsters[chosen] !== undefined && front(state.monsters[chosen]) ? chosen : undefined;
  const spot = want.tile !== undefined && aimed === undefined ? { x: want.tile % W, y: Math.floor(want.tile / W) } : null;
  const first = (list: Monster[]): Monster[] => list.sort((a, b) => Number(b.id === target) - Number(a.id === target) || Number(front(b)) - Number(front(a)) || near(a, b));
  const res = (p: Partial<Aim>): Aim => ({ ok: true, why: '', dir: facing, tiles: [], hits: [], center: at(h.x, h.y), ...p });
  const no = (why: string, p: Partial<Aim> = {}): Aim => res({ ...p, ok: false, why });
  const toward = (m: { x: number; y: number }): Dir => dirTo(m.x - h.x, m.y - h.y, facing);

  /** 바라보는 쪽을 휩쓴다 (투기장은 네 방향 가운데 가장 많이 맞는 쪽). 앞에 적이 하나는 있어야 한다 */
  const sweepDir = (tilesOf: (d: Dir) => [number, number][]): Aim => {
    let best: Aim | null = null;
    let score = -1;
    const order: readonly Dir[] = !any ? [facing] : spot !== null ? [toward(spot)] : [facing, ...ALL_DIRS.filter((d) => d !== facing)];
    for (const d of order) {
      const tiles = tilesOf(d).filter(([x, y]) => los(x, y)).map(([x, y]) => at(x, y));
      const hits = first(mobs(tiles));
      const s = hits.length + (hits.some((m) => m.id === target) ? 100 : 0) + (d === facing && hits.length > 0 ? (stay ? 50 : 0.5) : 0);
      if (s > score) {
        score = s;
        const [dx, dy] = DIR_VEC[d];
        best = res({ dir: d, tiles, hits, center: hits[0] !== undefined ? at(hits[0].x, hits[0].y) : open(h.x + dx, h.y + dy) ? at(h.x + dx, h.y + dy) : at(h.x, h.y) });
      }
    }
    const a = best ?? res({});
    return a.hits.some(front) ? a : { ...a, ok: false, why: '닿는 곳에 적이 없다' };
  };
  /** (tx, ty) 쪽으로 곧게 뻗는 칸들. 벽에서 멈춘다 */
  const ray = (tx: number, ty: number, len: number): [number, number][] => {
    const dx = tx - h.x;
    const dy = ty - h.y;
    const m = Math.max(Math.abs(dx), Math.abs(dy));
    const out: [number, number][] = [];
    if (m === 0) return out;
    for (let k = 1; k <= len; k++) {
      const x = h.x + Math.round((dx * k) / m);
      const y = h.y + Math.round((dy * k) / m);
      if (!los(x, y)) break;
      out.push([x, y]);
    }
    return out;
  };
  const ahead = { x: h.x + DIR_VEC[facing][0], y: h.y + DIR_VEC[facing][1] };
  /** 곧게 뻗는 스킬이 겨눌 쪽: 고른 적 · 칸이 없으면 가장 많이 꿰뚫는 쪽 */
  const rayAim = (len: number): { x: number; y: number } => {
    if (spot !== null) return front(spot) ? spot : ahead;
    const picked = target !== undefined ? state.monsters[target] : undefined;
    if (picked !== undefined && picked.alive && cheb(picked.x, picked.y, h.x, h.y) <= len && isVisible(state, picked.x, picked.y)) return picked;
    const lead = nearestInReach(state, len, undefined, facing);
    if (lead === null) return ahead;
    let best: { x: number; y: number } = lead;
    let most = 0;
    for (const m of state.monsters) {
      if (!m.alive || !front(m) || !isVisible(state, m.x, m.y) || cheb(m.x, m.y, h.x, h.y) > len) continue;
      const n = mobs(ray(m.x, m.y, len).map(([x, y]) => at(x, y))).length + (toward(m) === facing ? (stay ? 50 : 0.5) : 0) + (m === lead ? 0.2 : 0);
      if (n > most) {
        most = n;
        best = m;
      }
    }
    return best;
  };
  const disc = (cx: number, cy: number, a: number): number[] => {
    const out: number[] = [];
    for (let y = cy - a; y <= cy + a; y++) for (let x = cx - a; x <= cx + a; x++) if (open(x, y) && (a < 2 || Math.abs(x - cx) + Math.abs(y - cy) < a * 2) && hasLineOfSight(state, cx, cy, x, y)) out.push(at(x, y));
    return out;
  };
  /** 물러설 자리: (from)의 반대쪽으로 */
  const hop = (a: Aim): Aim => {
    if (S.hop === undefined || !a.ok) return a;
    const c = { x: a.center % W, y: Math.floor(a.center / W) };
    const d = c.x === h.x && c.y === h.y ? facing : dirTo(c.x - h.x, c.y - h.y, facing);
    const [dx, dy] = DIR_VEC[d];
    let land: number | undefined;
    for (let k = 1; k <= S.hop && free(h.x - dx * k, h.y - dy * k); k++) land = at(h.x - dx * k, h.y - dy * k);
    return land === undefined ? a : { ...a, land };
  };

  switch (S.kind) {
    case 'self':
      return hop(res({ tiles: [at(h.x, h.y)] }));
    case 'one': {
      if (S.r === 1) {
        const a = sweepDir((d) => meleeTiles(state, d));
        if (!a.ok) return a;
        const m = a.hits[0];
        return res({ dir: a.dir, tiles: [at(m.x, m.y)], hits: [m], center: at(m.x, m.y) });
      }
      const m = nearestInReach(state, S.r, target, facing);
      if (m === null) return no('닿는 곳에 적이 없다');
      return hop(res({ dir: toward(m), tiles: [at(m.x, m.y)], hits: [m], center: at(m.x, m.y) }));
    }
    case 'arc':
      return sweepDir((d) => arcTiles(h.x, h.y, d));
    case 'half':
      return sweepDir((d) => {
        const [dx, dy] = DIR_VEC[d];
        return [...arcTiles(h.x, h.y, d), [h.x + dy, h.y + dx], [h.x - dy, h.y - dx]];
      });
    case 'cone':
      return sweepDir((d) => {
        const [dx, dy] = DIR_VEC[d];
        const out: [number, number][] = [];
        for (let k = 1; k <= S.r; k++) for (let q = -k; q <= k; q++) out.push([h.x + dx * k + dy * q, h.y + dy * k + dx * q]);
        return out;
      });
    case 'strip':
      return sweepDir((d) => {
        const [dx, dy] = DIR_VEC[d];
        const out: [number, number][] = [];
        for (let k = 1; k <= S.r; k++) for (let q = -1; q <= 1; q++) out.push([h.x + dx * k + dy * q, h.y + dy * k + dx * q]);
        return out;
      });
    case 'around': {
      const a = S.a ?? 1;
      const tiles = disc(h.x, h.y, a).filter((i) => i !== at(h.x, h.y));
      const hits = first(mobs(tiles));
      return hits.some(front) ? res({ tiles, hits, dir: a === 1 && !hits.some((m) => toward(m) === facing) ? toward(hits[0]) : facing }) : no('앞에 적이 없다', { tiles });
    }
    case 'line': {
      const to = rayAim(S.r);
      const tiles = ray(to.x, to.y, S.r).map(([x, y]) => at(x, y));
      const order = new Map(tiles.map((i, k) => [i, k]));
      const hits = mobs(tiles).sort((a, b) => (order.get(at(a.x, a.y)) ?? 0) - (order.get(at(b.x, b.y)) ?? 0));
      const p = { dir: toward(to), tiles, hits, center: tiles[tiles.length - 1] ?? at(h.x, h.y) };
      return hits.length > 0 ? res(p) : no('닿는 곳에 적이 없다', p);
    }
    case 'blast': {
      const a = S.a ?? 1;
      let c = spot !== null && front(spot) && cheb(spot.x, spot.y, h.x, h.y) <= S.r && open(spot.x, spot.y) && isVisible(state, spot.x, spot.y) ? spot : null;
      let lead: Monster | null = null;
      if (c === null) {
        lead = nearestInReach(state, S.r, target, facing);
        if (lead === null) return no('닿는 곳에 적이 없다');
        // 더 많이 휘말리는 자리로 조금 옮겨 터뜨린다 (주 대상은 늘 들어간다)
        let most = -1;
        for (let y = lead.y - a; y <= lead.y + a; y++) {
          for (let x = lead.x - a; x <= lead.x + a; x++) {
            if (!open(x, y) || cheb(x, y, h.x, h.y) > S.r || !isVisible(state, x, y)) continue;
            const list = mobs(disc(x, y, a));
            if (!list.includes(lead)) continue;
            const n = list.length * 10 - cheb(x, y, lead.x, lead.y);
            if (n > most) {
              most = n;
              c = { x, y };
            }
          }
        }
        c ??= lead;
      }
      const tiles = disc(c.x, c.y, a);
      const q = c;
      const hits = mobs(tiles).sort((m, o) => Number(o === lead) - Number(m === lead) || Number(o.id === target) - Number(m.id === target) || cheb(m.x, m.y, q.x, q.y) - cheb(o.x, o.y, q.x, q.y) || m.id - o.id);
      const p = { dir: toward(c), tiles, hits, center: at(c.x, c.y) };
      return hits.length > 0 ? res(p) : no('맞는 적이 없다', p);
    }
    case 'cross': {
      const m = sweepDir((d) => meleeTiles(state, d));
      if (!m.ok) return m;
      const lead = m.hits[0];
      const tiles = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => [lead.x + x, lead.y + y] as const).filter(([x, y]) => open(x, y) && !(x === h.x && y === h.y)).map(([x, y]) => at(x, y));
      return res({ dir: m.dir, tiles, hits: [lead, ...mobs(tiles).filter((x) => x !== lead)], center: at(lead.x, lead.y) });
    }
    case 'chain': {
      const lead = nearestInReach(state, S.r, target, facing);
      if (lead === null) return no('닿는 곳에 적이 없다');
      const hits = [lead];
      while (hits.length < (S.n ?? 3)) {
        const from = hits[hits.length - 1];
        const next = state.monsters
          .filter((m) => m.alive && !hits.includes(m) && cheb(m.x, m.y, from.x, from.y) <= 3 && isVisible(state, m.x, m.y) && hasLineOfSight(state, from.x, from.y, m.x, m.y))
          .sort((a, b) => cheb(a.x, a.y, from.x, from.y) - cheb(b.x, b.y, from.x, from.y) || a.id - b.id)[0];
        if (next === undefined) break;
        hits.push(next);
      }
      return res({ dir: toward(lead), tiles: hits.map((m) => at(m.x, m.y)), hits, center: at(lead.x, lead.y) });
    }
    case 'spread': {
      const all = S.r === 1 ? mobs(disc(h.x, h.y, 1)) : state.monsters.filter((m) => m.alive && front(m) && isVisible(state, m.x, m.y) && cheb(m.x, m.y, h.x, h.y) <= S.r);
      const lead = nearestInReach(state, S.r, target, facing);
      if (lead === null || all.length === 0) return no('닿는 곳에 적이 없다');
      const hits = [lead, ...all.filter((m) => m !== lead).sort(near)].slice(0, S.n ?? 3);
      return res({ dir: toward(lead), tiles: hits.map((m) => at(m.x, m.y)), hits, center: at(lead.x, lead.y) });
    }
    case 'dash': {
      const run = (to: { x: number; y: number }): { land?: number; hit?: Monster; path: number[]; stop?: number } => {
        const path: number[] = [];
        let land: number | undefined;
        for (const [x, y] of ray(to.x, to.y, S.r + 1)) {
          const m = monsterAt(state, x, y);
          if (m !== undefined) return { land, hit: m, path: [...path, at(x, y)] };
          if (path.length >= S.r || !free(x, y)) return { land, path, stop: at(x, y) };
          land = at(x, y);
          path.push(land);
          if (spot !== null && x === spot.x && y === spot.y) break;
        }
        return { land, path };
      };
      let to: { x: number; y: number } = spot !== null && front(spot) ? spot : ahead;
      let r = run(to);
      if (spot === null) {
        const list = first(state.monsters.filter((m) => m.alive && front(m) && isVisible(state, m.x, m.y) && cheb(m.x, m.y, h.x, h.y) <= S.r + 1)).sort((a, b) => Number(b.id === target) - Number(a.id === target) || Number(toward(b) === facing) - Number(toward(a) === facing) || near(a, b));
        for (const m of list) {
          const q = run(m);
          if (q.hit === m) {
            r = q;
            to = m;
            break;
          }
        }
      }
      // 비스듬히 달려들면 적의 정면으로 돌아 들어가 마주 본다
      let look = toward(to);
      if (r.hit !== undefined && r.land !== undefined) {
        const m = r.hit;
        const was = r.land;
        const lx = was % W;
        const ly = Math.floor(was / W);
        if (lx !== m.x && ly !== m.y) {
          const side = [[m.x, ly], [lx, m.y]].filter(([x, y]) => free(x, y) && los(x, y) && cheb(x, y, h.x, h.y) <= S.r);
          const c = side.find(([x, y]) => dirTo(m.x - x, m.y - y, facing) === facing) ?? side[0];
          if (c !== undefined) {
            const land = at(c[0], c[1]);
            r = { ...r, land, path: r.path.map((i) => (i === was ? land : i)) };
          }
        }
        look = dirTo(m.x - (r.land! % W), m.y - Math.floor(r.land! / W), facing);
      }
      const p = { dir: look, tiles: r.path, hits: r.hit !== undefined ? [r.hit] : [], center: r.hit !== undefined ? at(r.hit.x, r.hit.y) : (r.land ?? at(h.x, h.y)), ...(r.land !== undefined ? { land: r.land } : {}) };
      return r.hit === undefined && r.land === undefined ? no('달려갈 자리가 없다', p) : res(p);
    }
    case 'pass': {
      const to = rayAim(S.r);
      const cells = ray(to.x, to.y, S.r + 1);
      const tiles: number[] = [];
      const hits: Monster[] = [];
      let land: number | undefined;
      let before: number | undefined;
      for (let k = 0; k < cells.length; k++) {
        const [x, y] = cells[k];
        const m = monsterAt(state, x, y);
        if (m === undefined && !free(x, y)) break;
        if (m !== undefined && k < S.r) hits.push(m);
        if (k < S.r) tiles.push(at(x, y));
        if (m === undefined) {
          if (hits.length > 0 || k < S.r) {
            if (hits.length === 0) before = at(x, y);
            else {
              land = at(x, y);
              if (k + 1 >= cells.length || k + 1 >= S.r) break;
            }
          }
        }
      }
      const end = land ?? before;
      // 지나친 뒤에는 벤 적을 돌아본다
      const last = hits[hits.length - 1];
      const back = land !== undefined && last !== undefined ? dirTo(last.x - (land % W), last.y - Math.floor(land / W), facing) : toward(to);
      const p = { dir: back, tiles, hits, center: hits[0] !== undefined ? at(hits[0].x, hits[0].y) : (end ?? at(h.x, h.y)), ...(end !== undefined ? { land: end } : {}) };
      return hits.length === 0 && end === undefined ? no('지나갈 자리가 없다', p) : res(p);
    }
    case 'leap': {
      const lead = spot === null ? nearestInReach(state, S.r, target, facing) : null;
      let land: number | undefined;
      if (lead !== null) {
        let best = 99;
        if (cheb(lead.x, lead.y, h.x, h.y) <= 1) land = at(h.x, h.y);
        else
          for (const [x, y] of ring(lead.x, lead.y, 1)) {
            if (!free(x, y) || !isVisible(state, x, y) || cheb(x, y, h.x, h.y) > S.r) continue;
            const s = cheb(x, y, h.x, h.y) + (x !== lead.x && y !== lead.y ? 1.5 : 0);
            if (s < best) {
              best = s;
              land = at(x, y);
            }
          }
      } else if (spot !== null) {
        if (cheb(spot.x, spot.y, h.x, h.y) <= S.r && free(spot.x, spot.y) && isVisible(state, spot.x, spot.y)) land = at(spot.x, spot.y);
      } else {
        const [dx, dy] = DIR_VEC[facing];
        for (let k = 1; k <= 3; k++) if (free(h.x + dx * k, h.y + dy * k) && isVisible(state, h.x + dx * k, h.y + dy * k)) land = at(h.x + dx * k, h.y + dy * k);
      }
      if (land === undefined) return no('뛰어내릴 자리가 없다');
      const lx = land % W;
      const ly = Math.floor(land / W);
      const tiles = disc(lx, ly, S.a ?? 1);
      const hits = mobs(tiles).sort((a, b) => Number(b === lead) - Number(a === lead) || a.id - b.id);
      const look = lead ?? hits[0];
      return res({ dir: look !== undefined ? dirTo(look.x - lx, look.y - ly, facing) : dirTo(lx - h.x, ly - h.y, facing), tiles, hits, center: land, ...(land !== at(h.x, h.y) ? { land } : {}) });
    }
    case 'behind': {
      const m = nearestInReach(state, S.r, target, facing);
      if (m === null) return no('닿는 곳에 적이 없다');
      const bx = m.face !== undefined ? -DIR_VEC[m.face][0] : Math.sign(m.x - h.x);
      const by = m.face !== undefined ? -DIR_VEC[m.face][1] : Math.sign(m.y - h.y);
      let land: number | undefined;
      let best = -99;
      for (const [x, y] of ring(m.x, m.y, 1)) {
        if (!free(x, y) || !hasLineOfSight(state, m.x, m.y, x, y)) continue;
        const s = (x - m.x) * bx + (y - m.y) * by - (x !== m.x && y !== m.y ? 1.5 : 0);
        if (s > best) {
          best = s;
          land = at(x, y);
        }
      }
      if (land === undefined && cheb(m.x, m.y, h.x, h.y) > 1) return no('파고들 자리가 없다', { tiles: [at(m.x, m.y)] });
      const lx = land !== undefined ? land % W : h.x;
      const ly = land !== undefined ? Math.floor(land / W) : h.y;
      return res({ dir: dirTo(m.x - lx, m.y - ly, facing), tiles: [at(m.x, m.y)], hits: [m], center: at(m.x, m.y), ...(land !== undefined ? { land } : {}) });
    }
    default: {
      // 바닥에 놓는다: 덫 · 지뢰는 빈칸에, 하늘 화살은 적이 선 칸에도
      const sky = S.set === 'sky';
      const can = (x: number, y: number): boolean => cheb(x, y, h.x, h.y) <= S.r && isVisible(state, x, y) && (sky ? open(x, y) : free(x, y) && !solidGround(groundAt(state, x, y)));
      let c: { x: number; y: number } | null = null;
      if (want.tile !== undefined) {
        const p = { x: want.tile % W, y: Math.floor(want.tile / W) };
        if (!can(p.x, p.y)) return no(cheb(p.x, p.y, h.x, h.y) > S.r ? `${S.r}칸 안에만 놓을 수 있다` : '그 자리에는 놓을 수 없다', { center: want.tile });
        c = p;
      } else {
        const m = nearestInReach(state, sky ? S.r : 9, target);
        if (sky) c = m;
        else if (m !== null) {
          // 적이 다가올 길목: 나와 적 사이
          for (const [x, y] of ray(m.x, m.y, 2)) if (can(x, y)) c = { x, y };
        }
        if (c === null && can(ahead.x, ahead.y)) c = ahead;
      }
      if (c === null) return no('놓을 자리가 없다');
      const tiles = S.a !== undefined ? disc(c.x, c.y, S.a) : [at(c.x, c.y)];
      return res({ dir: toward(c), tiles, hits: [], center: at(c.x, c.y) });
    }
  }
}
