// 턴제 던전 (v3.0): 내가 한 번 행동하면 모두가 한 번씩 행동한다. 전투 화면 없이 지도 위에서 싸운다.
// 한 턴 = TURN_TICKS 틱. 쿨타임 · 디버프 · 페이즈(붕괴) · 탈출은 예전 틱 규칙을 그대로 쓴다.
// 피해 · 치명타 · 퍽 · 전리품 계산은 combat.ts를 그대로 쓰고, 여기서는 「누가 언제 어디를 때리는지」만 정한다.
import { DEEP_REST_PCT, deepRule } from './deep';
import { josa } from './josa';
import { flankShove, hazardBehindHero, shoveHero, shoveOf } from './shove';
import { deed } from './deeds';
import { bossSetup, bossTick, summonGuards, turnBlast, currentWeapon, debuffHeroTurn, equippedClassSkill, heroActionInfo, hurtHero, payCooldown, shieldUp, smokeEscape, soloFirstAid, tickHeroCooldowns, tickHeroDebuffs, turnDodge, turnFight, turnFightEnd, turnFightStart, turnFinisher, turnHeroAct, turnMonsterHit, turnSetHit, turnTickMonsters } from './combat';
import { bossIsChanneling, consumeTripleSlash, isRealBoss, shouldUpgradeTripleSlash } from './boss';
import { HERO_COMBAT_BASE_FILL, isBlockingTile, TURN_TICKS } from './constants';
import { SKILL_SLOTS, SKILLS, type SkillId } from './data';
import { aimBasic, aimSkill, ALL_DIRS, basicPct, cheb, DIR_VEC, dirTo, inFrontOf, nearestInReach, SHAPES, WEAPON_SHAPES } from './shapes';
import { G_BARREL, G_NONE, G_PIT, groundAt, groundBlocked } from './ground';
import { allOver, asSlot, eachHero, heroAt, isActive, nearHero } from './heroes';
import { contractStep } from './run';
import { addPool, bossCharge, stageOf, stageTurn, stageUpkeep, stepStage, ultDone } from './bossStage';
import { loseTrack, senseTurn } from './stealth';
import { breakWall, fallIn, ignite, kick, lightBarrel, pushMonster, stepBombs, stepHazards } from './terrain';
import { BOW_FAR, BOW_NEAR, fillMomentum, gainMomentum, momentumStart } from './momentum';
import { fullPact, has, pactBlast } from './pacts';
import { endShot, FAR_SHOT, hideTurn, rushesBow, wideShield } from './reach';
import { type MasteryMods, mastPct, mastTrap } from './mastery';
import { defOf } from './monsters';
import { endChant, followWinds, moveLanded, moveTurn, RAGE_PCT } from './moves';
import { BOSS_SHOVES, roleOf, SHOVERS } from './roles';
import { burstOut, trickTurn } from './tricks';
import { flee, heavyChance, holdLine, surround } from './tactics';
import { stepPhasesHero, stepPhasesWorld, updateExtraction } from './phases';
import { rngPercent } from './rng';
import type { Dir, GameState, Monster, PatternGrade, SkillSlot, TurnAction, TurnSet, TurnState, TurnWind } from './types';
import { manhattan, pct } from './util';
import { hasLineOfSight, isVisible, revealAround } from './vision';
import { distanceField, monsterAt, stepToward } from './world';

export { DIR_VEC, meleeTiles } from './shapes';
/** 예전 거리(1~3)를 칸으로: 근접 1 · 중거리 3 · 원거리 5 */
const REACH: readonly number[] = [0, 1, 3, 5];
/** 몬스터 기본 공격 피해 % · 예고 공격 피해 % */
const BASIC_DMG_PCT = 26;
const HEAVY_DMG_PCT = 37;
const BOSS_BASIC_DMG_PCT = 26;
const BOSS_HEAVY_DMG_PCT = 43;
/** 예고 공격 재사용 대기 (예전 쿨타임의 %) */
const HEAVY_CD_PCT = 80;
/** 예고 공격을 고를 확률 % · 동시에 예고할 수 있는 수 */
const HEAVY_CHANCE = 40;
const MAX_WINDS = 2;
/** 동시에 예고할 수 있는 공격 수 (파티는 하나 더) */
export const maxWinds = (state: GameState): number => MAX_WINDS + (state.squad === null ? 0 : 1);
/** 지금 예고하고 있는 몬스터 수 (이어지는 공격은 하나로 센다) */
export const windCount = (state: GameState): number => new Set((state.turn?.winds ?? []).map((w) => w.monsterId)).size;
/** 파티: 누구를 노린 공격인지 */
export const aimAt = (state: GameState): { who?: number } => (state.squad === null ? {} : { who: state.me });

/** 싸움이 끝난 뒤 한 턴에 회복하는 체력 % */
const REST_PCT = 1;

function over(state: GameState): boolean {
  return state.phase === 'dead' || state.phase === 'escaped';
}

/** 깨어 있고 내 눈에 보이는 몬스터 */
export function awakeInSight(state: GameState, range = 7): Monster[] {
  const h = state.hero;
  return state.monsters.filter((m) => m.alive && m.active && cheb(m.x, m.y, h.x, h.y) <= range && isVisible(state, m.x, m.y));
}

/** 위험하면 길게 눌러 걷기를 멈춘다 (한 번에 한 칸) */
export function inDanger(state: GameState): boolean {
  if (state.turn === undefined) return false;
  const h = state.hero;
  // 아직 나를 모르는 적도 눈에 들어오면 멈춘다 (몰래 다가갈지 고를 수 있게)
  return state.turn.winds.length > 0 || state.turn.bombs.length > 0 || awakeInSight(state).length > 0 || state.monsters.some((m) => m.alive && !m.active && cheb(m.x, m.y, h.x, h.y) <= 6 && isVisible(state, m.x, m.y));
}

function faceTo(state: GameState, x: number, y: number): void {
  const h = state.hero;
  const t = state.turn;
  if (t === undefined || (x === h.x && y === h.y)) return;
  const dx = x - h.x;
  const dy = y - h.y;
  t.facing = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
}

export function turnSkillId(state: GameState, action: TurnAction): SkillId | undefined {
  const h = state.hero;
  const slot = (SKILL_SLOTS as readonly string[]).indexOf(action);
  if (slot >= 0) return equippedClassSkill(h, slot);
  if (action === 'weaponSkill') return currentWeapon(h).skill;
  return undefined;
}

function oldDistance(state: GameState, m: Monster): number {
  const d = cheb(m.x, m.y, state.hero.x, state.hero.y);
  return d <= 1 ? 1 : d <= 3 ? 2 : 3;
}

/** 지금 자리에서 한 걸음이면 이 칸들을 벗어날 수 있나 */
function canStepOut(state: GameState, tiles: readonly number[]): boolean {
  const h = state.hero;
  return [[0, -1], [0, 1], [-1, 0], [1, 0]].some(([dx, dy]) => freeTile(state, h.x + dx, h.y + dy) && !tiles.includes((h.y + dy) * state.width + h.x + dx));
}

export function freeTile(state: GameState, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= state.width || y >= state.height) return false;
  const i = y * state.width + x;
  return !isBlockingTile(state.tiles[i]) && state.collapsed[i] !== 1 && !groundBlocked(state, i) && monsterAt(state, x, y) === undefined && !heroAt(state, x, y);
}

/** 맞은 적을 민다 (n칸, 음수면 가운데로 모은다). along이 있으면 그쪽으로 */
function pushAll(state: GameState, list: readonly Monster[], n: number, cx: number, cy: number, along?: readonly [number, number]): void {
  const order = [...list].sort((a, b) => (cheb(b.x, b.y, cx, cy) - cheb(a.x, a.y, cx, cy)) * Math.sign(n));
  for (const m of order) {
    for (let k = 0; k < Math.abs(n) && m.alive && !over(state); k++) {
      const dx = m.x - cx;
      const dy = m.y - cy;
      if (n > 0) {
        const v = along ?? DIR_VEC[dirTo(dx, dy, state.turn?.facing ?? 'down')];
        if (pushMonster(state, m, v[0], v[1]) === 'stopped') break;
      } else {
        if (isRealBoss(m) || (dx === 0 && dy === 0)) break;
        // 한 칸씩 가운데로 (막히면 다른 축으로)
        const tries: [number, number][] = [[-Math.sign(dx), -Math.sign(dy)], [-Math.sign(dx), 0], [0, -Math.sign(dy)]];
        const to = tries.find(([x, y]) => (x !== 0 || y !== 0) && freeTile(state, m.x + x, m.y + y));
        if (to === undefined) break;
        m.x += to[0];
        m.y += to[1];
      }
    }
  }
}

/** 영웅을 그 칸으로 옮긴다 (돌진 · 도약 · 파고들기). 방에 들어선 처리는 sim.ts가 한다 */
function moveHero(state: GameState, tile: number): void {
  const h = state.hero;
  h.x = tile % state.width;
  h.y = Math.floor(tile / state.width);
  revealAround(state);
}

const SET_TURNS = 20;
/** 설치물: 피해 % · 무력화 · 이름 */
const SET_BLOW: Record<TurnSet['kind'], { pct: number; rest: number; poise: number; id: SkillId; magic: boolean }> = {
  trap: { pct: 110, rest: 0, poise: 10, id: 'bwTrap', magic: false },
  mine: { pct: 260, rest: 70, poise: 20, id: 'mgMine', magic: true },
  sky: { pct: 360, rest: 60, poise: 30, id: 'bwSkyArrow', magic: false },
  axe: { pct: 110, rest: 100, poise: 10, id: 'axBoomerang', magic: false },
};

/** 놓은 사람의 피해로 터뜨린다 */
function spring(state: GameState, s: TurnSet): void {
  const run = (): void => {
    const t = state.turn;
    if (t === undefined || over(state)) return;
    const B = SET_BLOW[s.kind];
    const cx = s.at % state.width;
    const cy = Math.floor(s.at / state.width);
    const list = state.monsters.filter((m) => m.alive && s.tiles.includes(m.y * state.width + m.x)).sort((a, b) => cheb(a.x, a.y, cx, cy) - cheb(b.x, b.y, cx, cy) || a.id - b.id);
    if (s.kind === 'trap') state.events.push({ type: 'warn', text: '덫이 발동했다!' });
    else if (s.kind === 'mine') state.events.push({ type: 'warn', text: '비전 지뢰가 폭발했다!' });
    list.forEach((m, k) => {
      if (over(state)) return;
      m.active = true;
      m.mood = undefined;
      turnSetHit(state, m, k === 0 ? B.pct : pct(B.pct, B.rest), B.poise, SKILLS[B.id].name, B.magic, s.kind === 'trap' ? [{ kind: 'slow', ticks: 40, power: 0 }, { kind: 'bleed', ticks: 40, power: 4 }] : []);
      if (s.kind === 'trap' && m.alive && !isRealBoss(m)) m.stun = Math.max(m.stun, TURN_TICKS);
    });
    if (s.kind === 'mine') for (const i of s.tiles) lightBarrel(state, i, 1);
  };
  if (state.squad === null || s.who === state.me) run();
  else if (state.squad[s.who] !== undefined && !state.squad[s.who].gone && state.squad[s.who].phase !== 'dead' && state.squad[s.who].phase !== 'escaped') asSlot(state, s.who, run);
  (state.turn as TurnState).sprung = [...(state.turn?.sprung ?? []), { kind: s.kind, at: s.at, tiles: s.tiles }];
}

/** 밟힌 덫과 지뢰를 터뜨린다 (걸어와서든 밀려서든) */
export function stepOnSets(state: GameState): void {
  for (let guard = 0; guard < 8; guard++) {
    const list = state.turn?.sets;
    if (list === undefined || over(state)) return;
    const hit = list.find((s) => (s.kind === 'trap' || s.kind === 'mine') && state.monsters.some((m) => m.alive && m.y * state.width + m.x === s.at));
    if (hit === undefined) return;
    shareSets(state, list.filter((s) => s !== hit));
    spring(state, hit);
  }
}
/** 떨어질 때가 된 화살비 · 도끼 */
function dropSets(state: GameState): void {
  const list = state.turn?.sets;
  if (list === undefined) return;
  for (const s of list) s.left--;
  const due = list.filter((s) => s.left <= 0 && (s.kind === 'sky' || s.kind === 'axe'));
  shareSets(state, list.filter((s) => s.left > 0));
  for (const s of due) if (!allOver(state)) spring(state, s);
}
function shareSets(state: GameState, sets: TurnSet[]): void {
  const next = sets.length > 0 ? sets : undefined;
  if (state.turn !== undefined) state.turn.sets = next;
  for (const p of state.squad ?? []) p.turn.sets = next;
}

/** 스킬을 쓴다. 모양(shapes.ts)이 정한 칸과 적에게 */
/** 앞에는 적이 없고 다른 쪽에 있다: 때리지 않고 그쪽을 바라본다 (시간은 흐르지 않는다) */
function lookAround(state: GameState, dir: Dir): false {
  if (state.turn !== undefined) state.turn.facing = dir;
  state.events.push({ type: 'info', text: '앞에 적이 없다. 적이 있는 쪽을 바라봤다' });
  return false;
}

function castSkill(state: GameState, action: SkillSlot | 'weaponSkill', id: SkillId, target?: number, tile?: number): boolean {
  const t = state.turn;
  const h = state.hero;
  if (t === undefined) return false;
  const S = SHAPES[id];
  const sk = SKILLS[id];
  const W = state.width;
  const say = (text: string): boolean => {
    state.events.push({ type: 'info', text });
    return false;
  };
  // 쿨타임 · 무기 계열 · 조건 (사거리는 모양이 정한다)
  const probe = (lead: number): string | null => {
    const info = heroActionInfo(state, { leaderId: lead, followerIds: [], distance: 1, checks: [], nextCheckId: 1, lastImpactTick: -1000, pauseTicks: 0, heroReadyTicks: 0, turn: true })[action];
    return info.ok ? null : `${info.label}: ${info.note}`;
  };
  if (h.skillCds[id] > 0 && (action === 'weaponSkill' || (h.mods?.bloodPricePct ?? 0) <= 0)) return say(`${sk.name}: 재사용까지 ${Math.ceil(h.skillCds[id] / TURN_TICKS)}턴`);
  const aim = aimSkill(state, id, { target, tile });
  if (!aim.ok && aim.turn !== undefined) return lookAround(state, aim.turn);
  if (!aim.ok) return say(aim.why);
  const from = h.y * W + h.x;
  let list = aim.hits;
  if (S.kind === 'self') {
    const foe = nearestInReach(state, 9) ?? state.monsters.filter((m) => m.alive && m.active && cheb(m.x, m.y, h.x, h.y) <= 9).sort((a, b) => cheb(a.x, a.y, h.x, h.y) - cheb(b.x, b.y, h.x, h.y) || a.id - b.id)[0];
    if (foe === undefined) return say('적이 가까이 있을 때 쓸 수 있다');
    list = [foe];
  }
  const cast = (): void => {
    t.cast = { id, from, land: h.y * W + h.x, center: aim.center, tiles: aim.tiles, hits: S.kind === 'self' ? [] : aim.hits.map((m) => m.y * W + m.x), dir: aim.dir };
    t.swung = aim.tiles;
  };
  // 때릴 적이 없는 돌진 · 도약 · 설치
  if (list.length === 0) {
    if (h.skillCds[id] > 0) return say(`${sk.name}: 재사용까지 ${Math.ceil(h.skillCds[id] / TURN_TICKS)}턴`);
    const why = probe(-1);
    if (why !== null) return say(why);
    payCooldown(state, id);
    t.acted = true;
    t.facing = aim.dir;
    t.noise = Math.max(t.noise ?? 0, S.kind === 'place' ? 1 : 4);
    if (S.kind === 'place' && S.set !== undefined) {
      const mine = (t.sets ?? []).filter((s) => s.who === state.me && s.kind === S.set);
      // 덫과 지뢰는 셋까지
      const drop = S.set !== 'sky' && mine.length >= 3 ? mine[0] : undefined;
      shareSets(state, [...(t.sets ?? []).filter((s) => s !== drop && !(s.at === aim.center && s.kind === S.set)), { kind: S.set, at: aim.center, tiles: aim.tiles, left: S.set === 'sky' ? 2 : SET_TURNS, who: state.me }]);
      state.events.push({ type: 'heroAct', text: S.set === 'sky' ? `${sk.name}: 다음 턴 뒤에 쏟아진다` : `${sk.name}: 바닥에 놓았다` });
    } else {
      if (aim.land !== undefined) moveHero(state, aim.land);
      state.events.push({ type: 'heroAct', text: `${sk.name}: 단숨에 자리를 옮겼다` });
    }
    cast();
    return true;
  }
  const bad = probe(list[0].id);
  if (bad !== null) return say(bad);
  h.encounterImmune = 0;
  t.facing = aim.dir;
  t.noise = Math.max(t.noise ?? 0, 4);
  if (S.kind === 'dash' || S.kind === 'leap' || S.kind === 'behind' || S.kind === 'pass') if (aim.land !== undefined) moveHero(state, aim.land);
  const lead = list[0];
  const real = S.kind !== 'self';
  if (real && list.length >= 3) deed(state, 'triple');
  if (real) for (const m of list) m.regroup = 0;
  const wasGroggy = real ? list.filter((m) => m.groggy > 0) : [];
  const gain = speedGain(state);
  // 기습: 아직 나를 모르는 적은 두 배로 아프다
  const unaware = real && !lead.active && lead.mood !== undefined;
  const focus = t.focus === true;
  let acted = false;
  const dist = Math.max(sk.minRange, Math.min(sk.maxRange, oldDistance(state, lead)));
  if (h.classId === 'ranger') t.shot = true;
  turnFight(state, lead, real ? list.slice(1) : [], dist, (enc) => {
    if (S.kind === 'spread') enc.spread = list.map((m) => m.id);
    acted = true;
    if (unaware) sneakHit(state, lead);
    turnHeroAct(state, action, focus);
    t.sneak = undefined;
  });
  if (h.sk !== undefined) h.sk.bursting = undefined;
  endShot(state, list);
  if (!acted) return false;
  if (unaware) gainMomentum(state, 1);
  t.acted = true;
  cast();
  if (real)
    for (const m of list) {
      m.active = true;
      m.mood = undefined;
    }
  // 불 붙는 기술은 기름과 폭발통에도 옮는다. 터지고 가르는 기술은 폭발통을 건드리고 금 간 벽을 무너뜨린다
  const fire = sk.debuff?.kind === 'burn';
  const force = S.kind === 'blast' || S.kind === 'strip' || S.kind === 'line' || S.kind === 'cone' || S.kind === 'leap' || S.kind === 'dash';
  if (real && (fire || force))
    for (const i of aim.tiles) {
      if (fire) ignite(state, i);
      lightBarrel(state, i, cheb(i % W, Math.floor(i / W), h.x, h.y) <= 1 ? 1 : 0);
    }
  if (S.kind === 'strip' || S.kind === 'dash') {
    const [dx, dy] = DIR_VEC[aim.dir];
    for (let k = 1; k <= S.r + 1; k++) if (breakWall(state, (from % W) + dx * k, Math.floor(from / W) + dy * k)) break;
  }
  t.bonus += gain;
  for (const m of wasGroggy) turnFinisher(state, m);
  if (id === 'swDuel') for (const m of awakeInSight(state)) if (m !== lead) m.regroup = TURN_TICKS * 8;
  if (id === 'dgSmoke') smokeEscape(state, '연막탄');
  if (id === 'axBoomerang') shareSets(state, [...(t.sets ?? []), { kind: 'axe', at: aim.center, tiles: aim.tiles, left: 2, who: state.me }]);
  if (S.push !== undefined && !over(state)) {
    const c = S.push < 0 ? aim.center : h.y * W + h.x;
    pushAll(state, list.filter((m) => m.alive), S.push, c % W, Math.floor(c / W), S.kind === 'dash' || S.kind === 'cone' ? DIR_VEC[aim.dir] : undefined);
  }
  // 쓰고 나서 물러선다 · 되감기는 3턴 전 자리로
  if (S.hop !== undefined && aim.land !== undefined && freeTile(state, aim.land % W, Math.floor(aim.land / W))) moveHero(state, aim.land);
  if (id === 'mgRewind') {
    const past = h.sk?.posLog?.[0];
    if (past !== undefined && freeTile(state, past % W, Math.floor(past / W))) moveHero(state, past);
  }
  if (t.cast !== undefined) t.cast.land = h.y * W + h.x;
  shareWithMates(state, id);
  return true;
}

/** 곁의 동료에게도 닿는 기술: 전투 의지(회복) · 마력 보호막 */
function shareWithMates(state: GameState, id: SkillId): void {
  if (state.squad === null || (id !== 'rally' && id !== 'arcaneShield')) return;
  const { x, y } = state.hero;
  const reach = id === 'rally' ? 3 : 2;
  const shield = pct(state.hero.maxHp, 12);
  state.squad.forEach((p, i) => {
    if (i === state.me || !isActive(p) || cheb(p.hero.x, p.hero.y, x, y) > reach) return;
    const q = p.hero;
    if (id === 'rally') {
      const amt = Math.min(q.maxHp - q.hp, Math.max(1, pct(q.maxHp, SKILLS.rally.healPct ?? 0)));
      if (amt <= 0) return;
      q.hp += amt;
      p.events.push({ type: 'item', text: `동료의 ${SKILLS.rally.name}: 체력 +${amt}` });
    } else {
      q.shield = Math.min(q.maxHp, (q.shield ?? 0) + shield);
      p.events.push({ type: 'item', text: `동료의 ${SKILLS.arcaneShield.name}: 보호막 +${shield}` });
    }
  });
}

/** 민첩 · 무기 속도: 공격할 때마다 추가 행동이 조금씩 찬다 (빠르면 몇 턴에 한 번 더 행동) */
export function speedGain(state: GameState): number {
  const h = state.hero;
  const fill = pct(h.derived.combatFill, 100 + (currentWeapon(h).speedPct ?? 0));
  return Math.max(0, Math.min(500, Math.floor((fill * 1000) / HERO_COMBAT_BASE_FILL) - 1000));
}

/** 마무리할 수 있는 상대: 무력화되어 있고 아직 마무리하지 않았다 */
export function finishable(m: Monster): boolean {
  return m.alive && m.groggy > 0 && (m.groggyHitsLeft ?? 0) > 0;
}

/** 적이 닿지 않을 때 공격 버튼: 폭발통에 불을 붙이거나 금 간 벽을 부순다. 원거리 무기는 멀리 있는 폭발통도 쏜다 */
function hitScenery(state: GameState, tile: number | undefined, reach: readonly number[]): boolean {
  const t = state.turn;
  if (t === undefined || state.ground === undefined) return false;
  const h = state.hero;
  const w = currentWeapon(h);
  const W = state.width;
  const [fx, fy] = DIR_VEC[t.facing];
  if (w.ranged || w.dmgType === 'magic') {
    let at = -1;
    if (tile !== undefined && state.ground[tile] === G_BARREL && cheb(tile % W, Math.floor(tile / W), h.x, h.y) <= 5 && isVisible(state, tile % W, Math.floor(tile / W))) at = tile;
    for (let i = 1; at < 0 && i <= 5; i++) {
      const x = h.x + fx * i;
      const y = h.y + fy * i;
      if (x < 0 || y < 0 || x >= W || y >= state.height || isBlockingTile(state.tiles[y * W + x])) break;
      if (groundAt(state, x, y) === G_BARREL) at = y * W + x;
    }
    if (at >= 0) {
      faceTo(state, at % W, Math.floor(at / W));
      // 바로 옆이면 피할 틈을 준다
      lightBarrel(state, at, cheb(at % W, Math.floor(at / W), h.x, h.y) <= 1 ? 1 : 0);
      t.acted = true;
      return true;
    }
  } else {
    for (const i of reach) {
      if (state.ground[i] !== G_BARREL) continue;
      lightBarrel(state, i, 1);
      t.acted = true;
      return true;
    }
  }
  if (breakWall(state, h.x + fx, h.y + fy)) {
    t.acted = true;
    return true;
  }
  return false;
}

/** 공격 · 스킬 · 걷어차기. 턴을 썼으면 true */
export function heroTurnAct(state: GameState, action: TurnAction, target?: number, finish?: PatternGrade, tile?: number): boolean {
  if (action === 'kick') {
    const sel = target !== undefined ? state.monsters[target] : undefined;
    if (state.turn === undefined) return false;
    const [dx, dy] = DIR_VEC[state.turn.facing];
    // 차기도 바라보는 쪽만: 앞이 비었고 고른 적이 옆이나 뒤에 있으면 먼저 돌아선다
    if (sel !== undefined && sel.alive && manhattan(sel.x, sel.y, state.hero.x, state.hero.y) === 1 && !inFrontOf(state, sel.x, sel.y) && monsterAt(state, state.hero.x + dx, state.hero.y + dy) === undefined && groundAt(state, state.hero.x + dx, state.hero.y + dy) === G_NONE) return lookAround(state, dirTo(sel.x - state.hero.x, sel.y - state.hero.y, state.turn.facing));
    const done = kick(state, dx, dy);
    if (done) state.hero.encounterImmune = 0;
    return done;
  }
  if (tile !== undefined && action === 'basic' && state.ground?.[tile] === G_BARREL && hitScenery(state, tile, [tile])) return true;
  if (action !== 'basic') {
    const id = turnSkillId(state, action);
    if (id === undefined) {
      state.events.push({ type: 'info', text: '빈 스킬 칸이다' });
      return false;
    }
    if (id === 'advFirstAid' && awakeInSight(state).length === 0) {
      if (!soloFirstAid(state)) return false;
      if (state.turn !== undefined) state.turn.acted = true;
      return true;
    }
    return castSkill(state, action, id, target, tile);
  }
  return basicAttack(state, target, finish, tile);
}

/** 기본 공격: 닿는 칸과 피해는 무기마다 다르다 (shapes.ts WEAPON_SHAPES) */
function basicAttack(state: GameState, target?: number, finish?: PatternGrade, tile?: number): boolean {
  const t = state.turn;
  if (t === undefined) return false;
  const h = state.hero;
  const wid = h.weapons[h.weaponIdx];
  const S = WEAPON_SHAPES[wid];
  if (S.load === true && t.empty === true) {
    t.empty = undefined;
    t.used = 'load';
    state.events.push({ type: 'info', text: '석궁을 장전했다' });
    return true;
  }
  const aim = aimBasic(state, { target, tile });
  if (!aim.ok) {
    if (hitScenery(state, undefined, aim.tiles)) return true;
    if (aim.turn !== undefined) return lookAround(state, aim.turn);
    state.events.push({ type: 'info', text: aim.why });
    return false;
  }
  const W = state.width;
  const list = aim.hits;
  const lead = list[0];
  t.facing = aim.dir;
  h.encounterImmune = 0;
  for (const m of list) m.regroup = 0;
  const shields = S.sunder === true ? [] : list.filter((m) => shieldUp(state, m));
  const winding = new Set(t.winds.map((w) => w.monsterId));
  const focus = t.focus === true;
  const wasGroggy = list.filter((m) => m.groggy > 0);
  const gain = speedGain(state);
  const at = h.y * W + h.x;
  // 기습: 아직 나를 모르는 적은 두 배로 아프다
  const unaware = new Set(list.filter((m) => !m.active && m.mood !== undefined));
  const sneaks = new Map<number, number | undefined>();
  t.noise = Math.max(t.noise ?? 0, 4);
  t.acted = true;
  t.swung = aim.tiles;
  // 여러 칸에 닿는 공격은 스킬처럼 모양대로 보여 준다
  if (S.kind !== 'one' && S.kind !== 'arc') t.cast = { id: wid, from: at, land: at, center: aim.center, tiles: aim.tiles, hits: list.map((m) => m.y * W + m.x), dir: aim.dir };
  // 화살 여러 발은 나눠 맞고, 연달아 찌르는 무기는 같은 적을 이어 때린다
  const blows = S.kind === 'spread' ? Array.from({ length: S.n ?? 1 }, (_, k) => list[k % list.length]) : list.flatMap((m) => Array.from({ length: S.hits ?? 1 }, () => m));
  const ending = finish !== undefined && list.some(finishable);
  const sore = (lead.debuffs ?? []).some((d) => d.ticks > 0 && (d.kind === 'poison' || d.kind === 'bleed'));
  let acted = false;
  const wide = h.classId === 'ranger' ? list.filter((m) => cheb(m.x, m.y, h.x, h.y) >= FAR_SHOT && wideShield(m, h)) : [];
  if (h.classId === 'ranger') t.shot = true;
  for (const want of blows) {
    if (over(state)) break;
    const m = want.alive ? want : S.kind === 'spread' ? list.find((x) => x.alive) : undefined;
    if (m === undefined) continue;
    m.active = true;
    if (unaware.delete(m)) {
      sneakHit(state, m);
      sneaks.set(m.id, t.sneak);
    }
    t.sneak = sneaks.get(m.id);
    // 단검: 힘을 모으느라 무방비인 적은 급소를 찌른다
    if (h.classId === 'rogue' && winding.has(m.id)) h.nextCrit = true;
    if (finish !== undefined && finishable(m)) t.finish = finish === 'perfect' ? 300 : finish === 'great' ? 220 : 150;
    t.part = basicPct(state, m, m === lead || S.kind === 'spread');
    t.sunder = S.sunder;
    turnFight(state, m, list.filter((x) => x !== m && x.alive), S.kind === 'cone' ? 2 : cheb(m.x, m.y, h.x, h.y) <= S.r && !currentWeapon(h).ranged ? 1 : oldDistance(state, m), () => turnHeroAct(state, 'basic', focus));
    t.finish = t.sneak = t.part = t.sunder = undefined;
    acted = true;
  }
  endShot(state, list);
  if (S.load === true) t.empty = true;
  if (ending && acted) deed(state, 'finish');
  if (list.length >= 3) deed(state, 'triple');
  if (S.fire === true) for (const i of aim.tiles) ignite(state, i);
  if (aim.tiles.length > 1) for (const i of aim.tiles) lightBarrel(state, i, 1);
  if (acted) t.bonus += gain;
  if (acted) gainMomentum(state, basicGain(state, cheb(lead.x, lead.y, h.x, h.y), list.length, sore) + (sneaks.size > 0 ? 1 : 0));
  for (const m of wasGroggy) turnFinisher(state, m);
  if (S.bash !== undefined && focus && !over(state)) pushAll(state, list.filter((m) => m.alive), S.bash, h.x, h.y);
  if (wide.length > 0) state.events.push({ type: 'info', text: '큰 방패에 막혔다! 두 칸 안으로 다가가 대각선에서 쏘거나, 방패를 내리고 기술을 준비할 때 쏘세요' });
  else if (shields.length > 0) state.events.push({ type: 'info', text: '방패에 막혔다! 대각선이나 옆에서 치세요' });
  return acted;
}

/** 기본 공격이 맞았을 때 쌓이는 기세: 무기 계열마다 빨리 쌓는 법이 다르다 */
function basicGain(state: GameState, d: number, n: number, sore: boolean): number {
  const cls = state.hero.classId;
  if (cls === 'ranger') return d >= BOW_FAR ? 0 : d <= BOW_NEAR ? 2 : 1;
  return (cls === 'mage' && n >= 2) || (cls === 'rogue' && sore) ? 2 : 1;
}

function sneakHit(state: GameState, m: Monster): void {
  const t = state.turn;
  if (t === undefined) return;
  t.sneak = state.hero.classId === 'rogue' ? 260 : 200;
  m.mood = undefined;
  m.stun = Math.max(m.stun, TURN_TICKS);
  state.events.push({ type: 'perk', text: `기습! 피해 ${t.sneak / 100}배` });
  if (fullPact(state.hero, 'shade')) {
    const fx = (state.hero.pactFx ??= {});
    fx.shade = Math.min(50, (fx.shade ?? 0) + 5);
    state.events.push({ type: 'perk', text: `그림자의 맹약: 이 판 동안 주는 피해 +${fx.shade}%` });
  }
  contractStep(state, 'sneak');
  deed(state, 'ambush');
}

// ---- 몬스터 차례 -------------------------------------------------------------

function windTiles(state: GameState, m: Monster, check: string, reach: number, big = false): number[] {
  const h = state.hero;
  const dx = h.x - m.x;
  const dy = h.y - m.y;
  const horiz = Math.abs(dx) >= Math.abs(dy);
  const fx = horiz ? Math.sign(dx) : 0;
  const fy = horiz ? 0 : Math.sign(dy);
  const pts: [number, number][] = [];
  if (reach === 1) {
    if (check === 'swipe') {
      // 휩쓸기: 몬스터 둘레 8칸
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (x !== 0 || y !== 0) pts.push([m.x + x, m.y + y]);
    } else if (check === 'multi') {
      // 연속 공격: 앞으로 3칸
      for (let i = 1; i <= (big ? 5 : 3); i++) pts.push([m.x + fx * i, m.y + fy * i]);
    } else {
      // 내려찍기: 앞 3칸 폭 × 2칸 깊이
      for (let i = 1; i <= (big ? 3 : 2); i++) for (let k = -1; k <= 1; k++) pts.push([m.x + fx * i + fy * k, m.y + fy * i + fx * k]);
    }
  } else if (check === 'swipe' || check === 'multi') {
    // 원거리: 나를 향한 직선
    const n = Math.max(Math.abs(dx), Math.abs(dy));
    for (let i = 1; i <= reach; i++) pts.push([m.x + Math.round((dx * i) / n), m.y + Math.round((dy * i) / n)]);
  } else {
    // 원거리: 내가 선 자리 둘레 3×3
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) pts.push([h.x + x, h.y + y]);
  }
  const out: number[] = [];
  for (const [x, y] of pts) {
    if (x < 0 || y < 0 || x >= state.width || y >= state.height) continue;
    const i = y * state.width + x;
    if (isBlockingTile(state.tiles[i]) || (x === m.x && y === m.y) || !hasLineOfSight(state, m.x, m.y, x, y)) continue;
    if (!out.includes(i)) out.push(i);
  }
  return out;
}

/** 예고 공격이 떨어진다. covers: 완벽하게 막아 낸 동료의 자리 (바로 옆은 함께 막힌다) */
function resolveWind(state: GameState, w: TurnWind, covers: { x: number; y: number; name: string }[] = []): void {
  const m = state.monsters[w.monsterId];
  const t = state.turn;
  if (t === undefined || m === undefined || !m.alive || m.groggy > 0 || m.stun > 0) return;
  const h = state.hero;
  const inside = w.tiles.includes(h.y * state.width + h.x);
  if (inside && t.guard !== 'perfect') {
    const by = covers.find((c) => cheb(c.x, c.y, h.x, h.y) <= 1);
    if (by !== undefined) {
      const mate = state.squad?.find((p) => p.hero.x === by.x && p.hero.y === by.y);
      if (mate !== undefined) (mate.hero.deeds ??= {}).cover = (mate.hero.deeds.cover ?? 0) + 1;
      state.events.push({ type: 'checkResolved', text: `${josa(by.name, '이', '가')} ${josa(w.name, '을', '를')} 대신 막아 줬다!` });
      return;
    }
  }
  if (t.guard === 'perfect' && inside) {
    covers.push({ x: h.x, y: h.y, name: state.squad?.[state.me]?.name ?? '' });
    deed(state, 'perfect');
    // 완벽한 막기: 피해 없이 받아치고 크게 휘청이게 한다 (이어지는 공격은 마지막에 반격)
    if (w.more === true) state.events.push({ type: 'checkResolved', text: `${w.name}: 완벽한 막기!` });
    else {
      t.parry = Math.min(4, (t.parry ?? 0) + 1);
      turnDodge(state, m, w, true);
    }
    if (!over(state)) pactGuard(state, true);
    return;
  }
  if (!inside) {
    // 동료를 노린 공격이면 내 회피로 치지 않는다
    if (w.more === true || (w.who !== undefined && w.who !== state.me)) return;
    // 벗어났다: 회피 성공 (이어지는 공격은 모두 피했을 때만)
    if (w.aimed && t.worst === 0) {
      turnDodge(state, m, w);
      if (has(h, 'ghost') && t.was !== undefined) pactBlast(state, t.was % state.width, Math.floor(t.was / state.width), 80, '잔상', 'ghost');
    }
    else state.events.push({ type: 'info', text: `${defOf(state, m).name}: ${josa(w.name, '이', '가')} 빗나갔다` });
    return;
  }
  const guarded = t.guard !== '';
  if (w.bossTag !== undefined || w.combo === true) t.worst = Math.max(t.worst, guarded ? 1 : 2);
  const hit = strike(state, m, pct(w.damage, isRealBoss(m) ? BOSS_HEAVY_DMG_PCT : HEAVY_DMG_PCT), w.name, w);
  if (guarded && !over(state)) pactGuard(state, false);
  if (hit && w.pull === true && !guarded && !over(state)) {
    // 사슬에 끌려간다 (구덩이 앞에서는 멈춘다)
    const dx = Math.sign(m.x - h.x);
    const dy = Math.sign(m.y - h.y);
    let n = 0;
    while (n < 3 && manhattan(m.x, m.y, h.x, h.y) > 1 && freeTile(state, h.x + dx, h.y + dy)) {
      h.x += dx;
      h.y += dy;
      n++;
    }
    if (n > 0) {
      revealAround(state);
      state.events.push({ type: 'warn', text: `사슬에 걸려 ${n}칸 끌려갔다` });
    }
  }
  if (hit && (w.sap ?? 0) > 0 && !guarded && !over(state) && (h.momentum ?? 0) > 0) {
    const lost = Math.min(h.momentum ?? 0, w.sap ?? 0);
    h.momentum = (h.momentum ?? 0) - lost;
    state.events.push({ type: 'warn', text: `기세 ${lost}을 빼앗겼다` });
  }
  // 큰 몬스터의 큰 기술: 막지 못하면 밀려난다 (막으면 버틴다)
  const shove = hit && !over(state) && state.training !== true ? shoveOf(w) : 0;
  if (shove > 0 && !guarded) shoveHero(state, m, shove);
  else if (shove > 0) state.events.push({ type: 'info', text: '막아 내어 밀려나지 않았다' });
  // 제대로 막으면 상태 이상은 걸리지 않는다
  if (hit && w.debuff !== undefined && t.guard !== 'great' && !over(state)) debuffHeroTurn(state, guarded ? { ...w.debuff, ticks: Math.floor(w.debuff.ticks / 2) } : w.debuff);
}

/** 맹약: 예고 공격을 막았다 */
function pactGuard(state: GameState, perfect: boolean): void {
  const h = state.hero;
  const t = state.turn;
  if (t === undefined || h.pacts === undefined) return;
  if (perfect && has(h, 'peak')) fillMomentum(state);
  if (has(h, 'breath') && h.hp < h.maxHp) {
    const amt = Math.min(h.maxHp - h.hp, Math.max(1, pct(h.maxHp, 3)));
    h.hp += amt;
    state.events.push({ type: 'item', text: `숨 고르기: 체력 +${amt}`, fx: { target: 'hero', kind: 'heal', amount: amt, label: '숨 고르기' } });
  }
  if (has(h, 'brace')) t.braced = true;
  if (fullPact(h, 'parry')) h.nextCrit = true;
}

/** 맹약: 이 행동이나 이 턴에 터질 것을 차례로 터뜨린다 (터져서 쓰러진 적이 또 터질 수 있다) */
export function flushPacts(state: GameState): void {
  const t = state.turn;
  if (t === undefined) return;
  const h = state.hero;
  if (t.braced === true) {
    t.braced = undefined;
    pushAll(state, state.monsters.filter((m) => m.alive && cheb(m.x, m.y, h.x, h.y) <= 1), 1, h.x, h.y);
  }
  for (let n = 0; n < 40 && !over(state); n++) {
    const b = t.blasts?.shift();
    if (b === undefined) break;
    const list = state.monsters.filter((m) => m.alive && cheb(m.x, m.y, b.x, b.y) <= 1);
    if (list.length === 0) continue;
    state.events.push({ type: 'perk', text: `${b.label}! 둘레의 적 ${list.length}마리` });
    const tiles: number[] = [];
    for (let y = b.y - 1; y <= b.y + 1; y++) for (let x = b.x - 1; x <= b.x + 1; x++) if (x >= 0 && y >= 0 && x < state.width && y < state.height && !isBlockingTile(state.tiles[y * state.width + x])) tiles.push(y * state.width + x);
    // 내 발밑에서 퍼지는 힘은 맞은 적마다 터지는 모습으로 보인다
    const mine = b.x === h.x && b.y === h.y;
    (t.sprung ??= []).push(...(mine ? list.map((m) => m.y * state.width + m.x) : [b.y * state.width + b.x]).map((at) => ({ kind: 'pact' as const, at, tiles, hue: b.hue })));
    if (!mine) for (const i of tiles) lightBarrel(state, i, 1);
    for (const m of list) {
      if (!m.alive || over(state)) continue;
      m.active = true;
      m.mood = undefined;
      turnSetHit(state, m, b.power, 10, b.label, false, b.burn === true ? [{ kind: 'burn', ticks: 40, power: 4 }] : []);
    }
  }
  t.blasts = undefined;
}

/** 보스의 이어지는 공격 (2페이즈 큰 기술 · 왕의 3연 참격). 칸 무늬가 턴마다 바뀐다 */
export function bossPattern(state: GameState, m: Monster, name: string, tag: NonNullable<TurnWind['bossTag']>, damage: number): void {
  const t = state.turn;
  if (t === undefined) return;
  const steps: number[][] = [];
  const pick = (r: number, ok: (dx: number, dy: number) => boolean): number[] => {
    const out: number[] = [];
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = m.x + dx;
        const y = m.y + dy;
        if ((dx === 0 && dy === 0) || x < 0 || y < 0 || x >= state.width || y >= state.height) continue;
        const i = y * state.width + x;
        if (!isBlockingTile(state.tiles[i]) && ok(dx, dy) && hasLineOfSight(state, m.x, m.y, x, y)) out.push(i);
      }
    }
    return out;
  };
  const ring = (dx: number, dy: number): number => Math.max(Math.abs(dx), Math.abs(dy));
  if (tag === 'tripleSlash') {
    // 가까이 → 십자 → 바깥: 물러났다가 파고들면 모두 피한다
    steps.push(pick(1, () => true), pick(4, (dx, dy) => dx === 0 || dy === 0), pick(3, (dx, dy) => ring(dx, dy) >= 2));
  } else if (tag === 'bloodWave') {
    // 안쪽에서 바깥으로 밀려 나가는 물결
    for (let k = 0; k < 3; k++) steps.push(pick(6, (dx, dy) => (ring(dx, dy) - 1 - k + 6) % 3 !== 1));
  } else {
    // 바둑판이 번갈아 터진다: 매 턴 한 칸씩 움직이면 피한다
    const p0 = (state.hero.x + state.hero.y) % 2;
    for (let k = 0; k < 3; k++) steps.push(pick(6, (dx, dy) => (m.x + dx + m.y + dy) % 2 === (p0 + k) % 2));
  }
  t.worst = 0;
  for (const p of state.squad ?? []) p.turn.worst = 0;
  steps.forEach((tiles, i) => t.winds.push({ monsterId: m.id, tiles, name, damage: pct(damage, 45), check: 'multi', delay: i, aimed: true, more: i < steps.length - 1, bossTag: tag }));
  m.castingCheckId = 1;
}

// ---- 역할별 행동 (v3.1) --------------------------------------------------------

const toDir = (dx: number, dy: number): Dir => (Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');

/** 영웅의 등 뒤에 있다 */
function behindHero(state: GameState, m: Monster): boolean {
  const f = state.turn?.facing;
  if (f === undefined) return false;
  const h = state.hero;
  return m.x === h.x - DIR_VEC[f][0] && m.y === h.y - DIR_VEC[f][1];
}

/** 역할이 주는 피해 배율 % */
function rolePower(state: GameState, m: Monster): number {
  const h = state.hero;
  switch (roleOf(m.kind)) {
    case 'assassin':
      return behindHero(state, m) ? 150 : 100;
    case 'pack':
      return state.monsters.some((o) => o !== m && o.alive && o.active && roleOf(o.kind) === 'pack' && cheb(o.x, o.y, h.x, h.y) <= 1) ? 130 : 100;
    case 'brute':
      return m.hp * 100 < m.maxHp * 40 ? 140 : 100;
    default:
      return 100;
  }
}

/** 몬스터의 한 대 (역할 배율 · 흡혈 포함) */
export function strike(state: GameState, m: Monster, raw: number, label: string, w?: TurnWind): boolean {
  const power = (rolePower(state, m) * ((m.rage ?? 0) > 0 ? RAGE_PCT : 100)) / 100;
  const before = state.hero.hp;
  const tag = rolePower(state, m) > 100 && roleOf(m.kind) === 'assassin' ? ' (등 뒤)' : '';
  const hit = turnMonsterHit(state, m, pct(raw, power), `${label}${tag}`, w);
  if (hit && m.alive && m.kind === 'countVlad' && stageOf(m) >= 2) addPool(state, m, state.hero.y * state.width + state.hero.x);
  if (hit && m.alive && (roleOf(m.kind) === 'leech' || m.trait === 'blood')) {
    const took = Math.max(0, before - state.hero.hp);
    const got = Math.min(m.maxHp - m.hp, m.trait === 'blood' ? took >> 1 : took);
    if (got > 0) {
      m.hp += got;
      state.events.push({ type: 'warn', text: `${josa(defOf(state, m).name, '이', '가')} 체력을 ${got} 빨아들였다` });
    }
  }
  return hit;
}

/** 조건에 맞는 옆 칸 중 점수가 가장 높은 곳으로 한 칸 */
export function stepBest(state: GameState, m: Monster, score: (x: number, y: number) => number): boolean {
  let best = 0;
  let to: readonly [number, number] | null = null;
  for (const d of ALL_DIRS) {
    const x = m.x + DIR_VEC[d][0];
    const y = m.y + DIR_VEC[d][1];
    if (!freeTile(state, x, y)) continue;
    const s = score(x, y);
    if (s > best) {
      best = s;
      to = [x, y];
    }
  }
  if (to === null) return false;
  m.x = to[0];
  m.y = to[1];
  return true;
}

/** 역할 행동을 했으면 true (이번 턴 끝) */
function roleTurn(state: GameState, m: Monster, d: number, sight: boolean): boolean {
  const h = state.hero;
  const t = state.turn;
  const role = roleOf(m.kind);
  if (t === undefined || role === undefined) return false;
  if (trickTurn(state, m, d, sight)) return true;
  const name = defOf(state, m).name;
  if (role === 'healer' && (m.roleCd ?? 0) <= 0) {
    const hurt = state.monsters.filter((o) => o !== m && o.alive && o.active && o.hp * 100 < o.maxHp * 70 && !isRealBoss(o) && cheb(o.x, o.y, m.x, m.y) <= 5 && hasLineOfSight(state, m.x, m.y, o.x, o.y)).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (hurt !== undefined) {
      const amt = Math.min(hurt.maxHp - hurt.hp, Math.max(1, pct(hurt.maxHp, 25)));
      hurt.hp += amt;
      m.roleCd = 4;
      state.events.push({ type: 'warn', text: `${josa(name, '이', '가')} ${josa(defOf(state, hurt).name, '을', '를')} 치유했다 (+${amt})` });
      return true;
    }
  }
  if (hideTurn(state, m, sight, (score) => stepBest(state, m, score))) return true;
  if ((role === 'archer' || role === 'healer' || role === 'raiser') && sight) {
    // 붙으면 두 턴에 한 번 물러난다 (구석이면 못 물러난다)
    if (d <= 2 && (t.n + m.id) % 2 === 0) {
      const now = manhattan(m.x, m.y, h.x, h.y);
      if (stepBest(state, m, (x, y) => (manhattan(x, y, h.x, h.y) > now ? 1 + Number(hasLineOfSight(state, x, y, h.x, h.y)) : 0))) return true;
    }
  }
  if (role === 'hook' && sight && (m.roleCd ?? 0) <= 0 && d >= 2 && d <= 4 && (m.x === h.x || m.y === h.y) && windCount(state) < maxWinds(state)) {
    const [fx, fy] = DIR_VEC[toDir(h.x - m.x, h.y - m.y)];
    const tiles: number[] = [];
    for (let i = 1; i <= 4; i++) {
      const x = m.x + fx * i;
      const y = m.y + fy * i;
      if (x < 0 || y < 0 || x >= state.width || y >= state.height || isBlockingTile(state.tiles[y * state.width + x])) break;
      tiles.push(y * state.width + x);
    }
    m.roleCd = 5;
    m.castingCheckId = 1;
    t.winds.push({ monsterId: m.id, tiles, name: '사슬 던지기', damage: pct(defOf(state, m).atk, 130), check: 'parry', delay: 0, aimed: true, pull: true, ...aimAt(state) });
    state.events.push({ type: 'warn', text: `${josa(name, '이', '가')} 사슬을 돌린다` });
    return true;
  }
  if (role === 'charger' && sight && (m.roleCd ?? 0) <= 0 && d >= 2 && d <= 5 && (m.x === h.x || m.y === h.y) && windCount(state) < maxWinds(state)) {
    const [fx, fy] = DIR_VEC[toDir(h.x - m.x, h.y - m.y)];
    const tiles: number[] = [];
    for (let i = 1; i <= 6; i++) {
      const x = m.x + fx * i;
      const y = m.y + fy * i;
      if (x < 0 || y < 0 || x >= state.width || y >= state.height || isBlockingTile(state.tiles[y * state.width + x])) break;
      tiles.push(y * state.width + x);
    }
    m.roleCd = 5;
    m.castingCheckId = 1;
    t.winds.push({ monsterId: m.id, tiles, name: '돌진', damage: pct(defOf(state, m).atk, 200), check: 'parry', delay: 0, aimed: true, charge: true, ...aimAt(state) });
    state.events.push({ type: 'warn', text: `${josa(name, '이', '가')} 돌진을 준비한다` });
    return true;
  }
  return false;
}

/** 돌진이 떨어진다: 줄을 따라 달리고, 빗나가 벽에 부딪히면 기절 */
function runCharge(state: GameState, m: Monster, w: TurnWind): void {
  if (isRealBoss(m)) return bossCharge(state, m, w, (p) => turnBlast(state, m, 0, p, '충돌'));
  const W = state.width;
  for (const i of w.tiles) {
    const x = i % W;
    const y = Math.floor(i / W);
    if (heroAt(state, x, y)) return;
    if (groundAt(state, x, y) === G_PIT) {
      fallIn(state, m);
      return;
    }
    if (!freeTile(state, x, y)) return;
    m.x = x;
    m.y = y;
  }
  const end = w.tiles[w.tiles.length - 1];
  if (end === undefined || w.tiles.length >= 6) return;
  m.stun = TURN_TICKS * 2;
  state.events.push({ type: 'groggy', text: `${josa(defOf(state, m).name, '이', '가')} 벽에 부딪혀 기절했다!` });
}

function monsterTurn(state: GameState, m: Monster, field: () => Int16Array): void {
  const t = state.turn;
  const h = state.hero;
  if (t === undefined) return;
  if (m.noticed !== true) {
    m.noticed = true;
    // 그림자 걸음 · 숲의 경계 · 조용한 발: 한 턴 더 늦게 알아챈다
    if ((h.mods?.ambushImmune ?? 0) > 0 || (h.mods?.quietStep ?? 0) > 0) m.stun = TURN_TICKS;
    return;
  }
  if (state.duel !== undefined) return; // 투기장: 상대는 duel.ts가 움직인다
  if (h.encounterImmune > 0 && !isRealBoss(m)) return;
  if (bossIsChanneling(m) || m.castingCheckId !== -1) return;
  const def = defOf(state, m);
  const boss = isRealBoss(m);
  const slowed = (m.debuffs ?? []).some((d) => d.kind === 'slow' && d.ticks > 0);
  if (slowed && t.n % 2 === 0) return;
  const d = cheb(m.x, m.y, h.x, h.y);
  const near = manhattan(m.x, m.y, h.x, h.y) === 1;
  if (state.training === true && state.trainingPassive === true) return;
  const sight = d <= 7 && hasLineOfSight(state, m.x, m.y, h.x, h.y);
  const role = roleOf(m.kind);
  if (role === 'shield' && sight) {
    // 방패병은 돌아서는 데 한 턴을 쓴다 (대각선에 있으면 돌아서지 않는다)
    const want = toDir(h.x - m.x, h.y - m.y);
    const diag = Math.abs(h.x - m.x) === Math.abs(h.y - m.y);
    if (m.face === undefined) m.face = want;
    else if (!diag && m.face !== want) {
      m.face = want;
      if (d <= 1) return;
    }
  }
  if (boss && stageTurn(state, m)) return;
  if (loseTrack(state, m)) return;
  if (flee(state, m)) return;
  if (roleTurn(state, m, d, sight)) return;
  if (!boss && moveTurn(state, m, d, sight)) return;
  if (sight && flankShove(state, m, (x, y) => freeTile(state, x, y))) return;
  if (sight) {
    for (let i = 0; i < def.skills.length; i++) {
      const s = def.skills[i];
      const reach = REACH[Math.max(1, Math.min(3, s.maxRange))];
      if (m.skillCds[i] > 0 || d > reach || (reach === 1 && !near && s.check !== 'swipe')) continue;
      if (((s.check !== 'swap' || boss) && windCount(state) >= maxWinds(state)) || (state.training !== true && rngPercent(state) >= (boss ? HEAVY_CHANCE : heavyChance(state, HEAVY_CHANCE) + (hazardBehindHero(state, m) ? 25 : 0)))) continue;
      m.skillCds[i] = Math.max(TURN_TICKS * 3, pct(s.cd, HEAVY_CD_PCT));
      if (boss && s.name === '왕의 일격' && shouldUpgradeTripleSlash(m)) {
        consumeTripleSlash(m);
        bossPattern(state, m, '왕의 3연 참격', 'tripleSlash', pct(def.atk, 240));
        state.events.push({ type: 'warn', text: '해골 왕: 왕의 3연 참격! 빨간 칸을 차례로 피하면 크게 휘청인다' });
        return;
      }
      if (s.check === 'swap' && !boss) {
        // 재빠른 공격: 예고 없이 바로
        if (strike(state, m, pct(s.damage, BASIC_DMG_PCT), s.name) && s.debuff !== undefined && !over(state)) debuffHeroTurn(state, s.debuff);
        return;
      }
      const tiles = windTiles(state, m, s.check === 'swap' ? 'parry' : s.check, reach, boss);
      if (tiles.length === 0) continue;
      if (state.trainingDodge === true && !canStepOut(state, tiles)) {
        m.skillCds[i] = 0;
        continue;
      }
      t.winds.push({ monsterId: m.id, tiles, name: s.name, damage: s.damage, debuff: s.debuff, check: s.check, delay: 0, aimed: tiles.includes(h.y * state.width + h.x), ...(boss && BOSS_SHOVES[s.name] !== undefined ? { shove: BOSS_SHOVES[s.name] } : SHOVERS.has(m.kind) && (reach === 1 || d <= 1) ? { shove: def.named !== undefined ? 2 : 1 } : {}), ...(role === 'web' && s.check === 'swipe' ? { web: true } : {}), ...aimAt(state) });
      m.castingCheckId = 1;
      state.events.push({ type: 'warn', text: `${josa(def.name, '이', '가')} ${josa(s.name, '을', '를')} 준비한다` });
      return;
    }
    if (state.training === true) return;
    const aligned = m.x === h.x || m.y === h.y;
    if (near || (def.maxRange >= 2 && aligned && d <= REACH[Math.min(3, def.maxRange)])) {
      strike(state, m, pct(def.atk, boss ? BOSS_BASIC_DMG_PCT : BASIC_DMG_PCT), `${def.name} 공격`);
      return;
    }
  }
  // 이동 속도: 내 이동 속도와 견준다 (느린 몬스터는 가끔 쉬고, 빠른 몬스터는 가끔 두 칸)
  const from = m.y * state.width + m.x;
  m.moveGauge = Math.min(2000, m.moveGauge + Math.floor((def.moveFill * 1000) / Math.max(120, h.derived.moveFill)) + (m.trait === 'swift' ? 1000 : 0));
  if (rushesBow(state, m, sight)) {
    // 활을 든 나를 보면 한 칸 더 뛰어온다
    m.moveGauge = Math.min(2000, m.moveGauge + 1000);
    const sk = (h.sk ??= {});
    if (sk.chased !== true) {
      sk.chased = true;
      state.events.push({ type: 'warn', text: '멀리서 싸우는 나를 보고 적이 뛰어온다! 세 칸 안에서는 걸음이 느려진다' });
    }
  }
  while (m.moveGauge >= 1000 && !over(state)) {
    m.moveGauge -= 1000;
    if (manhattan(m.x, m.y, h.x, h.y) <= 1) break;
    if (sight && (role === 'archer' || role === 'healer' || role === 'raiser') && d <= 5) {
      // 사수는 다가오지 않고 쏠 줄을 맞춘다
      stepBest(state, m, (x, y) => ((x === h.x || y === h.y) && manhattan(x, y, h.x, h.y) >= 2 && hasLineOfSight(state, x, y, h.x, h.y) ? 1 : 0));
      break;
    }
    if (role === 'assassin' && d <= 4 && t !== undefined) {
      const bx = h.x - DIR_VEC[t.facing][0];
      const by = h.y - DIR_VEC[t.facing][1];
      if (freeTile(state, bx, by) && stepBest(state, m, (x, y) => (manhattan(x, y, bx, by) < manhattan(m.x, m.y, bx, by) ? 1 : 0))) continue;
    }
    if (holdLine(state, m)) break;
    if (!surround(state, m)) stepToward(state, m, field());
    if (role === 'shield') m.face = toDir(h.x - m.x, h.y - m.y);
  }
  if (role === 'ember' && m.y * state.width + m.x !== from) {
    // 지나간 자리에 불이 남는다
    ignite(state, from);
    t.zones.push({ tiles: [from], left: 3, lava: true, fire: true });
  }
}

/** 이 몬스터가 노릴 영웅의 칸: 보이고 가까운 쪽. 한 번 쫓기 시작하면 쉽게 바꾸지 않는다 */
function targetOf(state: GameState, m: Monster): number {
  let best = state.me;
  let low = 9999;
  state.squad?.forEach((p, i) => {
    const here = i === state.me;
    if (here ? state.phase !== 'explore' && state.phase !== 'combat' : !isActive(p)) return;
    const h = here ? state.hero : p.hero;
    const v = cheb(m.x, m.y, h.x, h.y) * 10 + (hasLineOfSight(state, m.x, m.y, h.x, h.y) ? 0 : 60) - (m.aim === i ? 15 : 0);
    if (v < low) {
      low = v;
      best = i;
    }
  });
  return best;
}

/** 이 몬스터가 노리는 영웅을 불러와 돌린다 */
function onTarget(state: GameState, m: Monster, fn: () => void): void {
  if (state.squad === null) return fn();
  m.aim = targetOf(state, m);
  asSlot(state, m.aim, fn);
}

/** 바닥에 남은 균열 · 용암 위에 서 있다 */
function burnFeet(state: GameState): void {
  const t = state.turn;
  const h = state.hero;
  if (t === undefined) return;
  const here = h.y * state.width + h.x;
  for (const z of t.zones) {
    if (z.web === true || (z.soon ?? 0) > 0 || !z.tiles.includes(here)) continue;
    if (z.poison === true) {
      state.events.push({ type: 'warn', text: '독 웅덩이를 밟았다 · 이 칸을 벗어나세요' });
      debuffHeroTurn(state, { kind: 'poison', ticks: 30, power: 3 });
      continue;
    }
    if (z.blood === true) {
      // 밟으면 흩어진다: 조금 다치는 대신 백작이 쓰지 못한다
      z.tiles = z.tiles.filter((i) => i !== here);
      const cost = Math.max(1, pct(h.maxHp, 3));
      state.events.push({ type: 'monsterHit', text: `핏빛 웅덩이를 흩뜨렸다 · 피해 ${cost}` });
      hurtHero(state, cost, '핏빛 웅덩이에 쓰러졌다');
      if (over(state)) return;
      continue;
    }
    if (has(h, 'ash') && (z.fire === true || z.lava)) continue;
    const dmg = mastTrap(h, Math.max(2, pct(h.maxHp, 5)));
    state.events.push({ type: 'monsterHit', text: `${z.fire === true ? '불길' : z.lava ? '용암 균열' : '지면 균열'}: 피해 ${dmg} · 이 칸을 벗어나세요` });
    hurtHero(state, dmg, z.fire === true ? '불길에 휩싸여 쓰러졌다' : z.lava ? '용암 균열의 불길에 쓰러졌다' : '지면 균열에 휩쓸려 쓰러졌다');
    if (over(state)) return;
    debuffHeroTurn(state, z.lava ? { kind: 'burn', ticks: 30, power: 3 } : { kind: 'slow', ticks: 15, power: 0 });
    return;
  }
}

/** 예고 공격 하나가 떨어진다. 파티는 완벽하게 막은 사람부터 (옆의 동료까지 지켜 준다) */
function landWind(state: GameState, w: TurnWind): void {
  if (state.squad === null) return resolveWind(state, w);
  const covers: { x: number; y: number; name: string }[] = [];
  const order = state.squad.map((p, i) => ({ p, i })).filter(({ p }) => isActive(p)).sort((a, b) => Number(b.p.turn.guard === 'perfect') - Number(a.p.turn.guard === 'perfect') || a.i - b.i);
  for (const { p, i } of order) if (isActive(p)) asSlot(state, i, () => resolveWind(state, w, covers));
}

/** 보스의 큰 기술에 그대로 맞은 영웅이 없다 (모두 벗어났거나 막았다): 보스가 한 턴 숨을 고른다 (v9.5) */
function everyoneAnswered(state: GameState, w: TurnWind): boolean {
  const safe = (x: number, y: number, guard: string): boolean => guard !== '' || !w.tiles.includes(y * state.width + x);
  if (state.squad === null) return safe(state.hero.x, state.hero.y, state.turn?.guard ?? '');
  return state.squad.every((p) => !isActive(p) || safe(p.hero.x, p.hero.y, p.turn.guard));
}

/** 싸움 시작 · 끝과 쉬는 회복 (영웅마다) */
function settleFight(state: GameState): void {
  const t = state.turn;
  const h = state.hero;
  if (t === undefined) return;
  // 싸움 시작·끝: 전투 동안만 쌓이는 것(각인 · 보호막 등)을 관리한다
  const foes = awakeInSight(state);
  if (foes.length > 0) {
    t.calm = 0;
    if (!t.fighting) {
      t.fighting = true;
      turnFightStart(state, foes[0]);
    }
  } else if (t.fighting && ++t.calm >= 8) {
    t.fighting = false;
    turnFightEnd(state);
  }
  if (!t.fighting) h.momentum = momentumStart(h);
  // 주변이 조용하면 조금씩 회복한다 (대신 시간이 흐른다)
  if (!t.fighting && foes.length === 0 && (h.debuffs ?? []).length === 0 && h.hp < h.maxHp) h.hp = Math.min(h.maxHp, h.hp + restHeal(h, t.n, deepRule(state, 4) ? DEEP_REST_PCT : 100));
}

/** 조용할 때 한 턴에 차는 체력. 침상 · 인내 훈련의 보너스는 소수점까지 여러 턴에 나눠 모두 들어간다 */
export function restHeal(h: { maxHp: number; camp?: { staminaRegenPct: number }; mast?: MasteryMods }, n: number, share = 100): number {
  const rate = Math.max(1, pct(h.maxHp, REST_PCT)) * (100 + (h.camp?.staminaRegenPct ?? 0) * 2 + mastPct(h, 'rest')) * share;
  return Math.floor((rate * n) / 10000) - Math.floor((rate * (n - 1)) / 10000);
}

/** 세상 한 턴: 시간이 흐르고, 예고된 공격이 떨어지고, 몬스터가 움직인다. 파티 판이면 영웅마다 할 일은 eachHero로 돈다 */
export function worldTurn(state: GameState, hazard: () => void): void {
  if (state.turn === undefined) return;
  state.turn.n++;
  eachHero(state, () => {
    const t = state.turn;
    if (t !== undefined && (t.kickCd ?? 0) > 0) t.kickCd = (t.kickCd ?? 1) - 1;
    state.hero.encounterImmune = Math.max(0, state.hero.encounterImmune - TURN_TICKS);
  });
  const boss = state.monsters.find((m) => {
    if (!m.alive || !m.active || !isRealBoss(m)) return false;
    if (state.squad === null) return cheb(m.x, m.y, state.hero.x, state.hero.y) <= 9;
    return state.squad.some((p) => isActive(p) && cheb(m.x, m.y, p.hero.x, p.hero.y) <= 9);
  });
  if (boss !== undefined)
    onTarget(state, boss, () => {
      bossSetup(state, boss);
      stepStage(state, boss, () => summonGuards(state, boss));
    });
  for (let i = 0; i < TURN_TICKS; i++) {
    state.tick++;
    eachHero(state, () => {
      tickHeroCooldowns(state.hero);
      tickHeroDebuffs(state);
    });
    if (allOver(state)) return;
    stepPhasesWorld(state);
    if (allOver(state)) return;
    eachHero(state, () => stepPhasesHero(state));
    if (allOver(state)) return;
    turnTickMonsters(state);
    if (allOver(state)) return;
    if (boss !== undefined && boss.alive) onTarget(state, boss, () => bossTick(state, boss, (name, tag, dmg) => bossPattern(state, boss, name, tag, dmg)));
    if (allOver(state)) return;
    if (state.tick % 20 === 0) eachHero(state, hazard);
    if (allOver(state)) return;
    eachHero(state, () => updateExtraction(state));
    if (allOver(state)) return;
  }
  for (const z of state.turn.zones) z.left--;
  stageUpkeep(state);
  eachHero(state, () => burnFeet(state));
  if (allOver(state)) return;
  // 영웅이 쓰러지면 불러온 칸이 바뀔 수 있어, 함께 쓰는 턴 상태는 여기서 다시 잡는다
  followWinds(state);
  let t = state.turn;
  t.zones = t.zones.filter((z) => z.left > 0);
  // 끊긴 기술(기절 · 그로기 · 시전 끊기)은 사라진다
  const all = t.winds.filter((w) => {
    const m = state.monsters[w.monsterId];
    return m !== undefined && m.alive && m.castingCheckId !== -1 && m.groggy === 0;
  });
  const winds = all.filter((w) => w.delay <= 0);
  t.winds = all.filter((w) => w.delay > 0);
  for (const w of t.winds) w.delay--;
  dropSets(state);
  if (allOver(state)) return;
  t = state.turn;
  const busy = new Set<number>(t.winds.map((w) => w.monsterId));
  for (const w of winds) {
    busy.add(w.monsterId);
    if (state.monsters[w.monsterId]?.alive === true) t.struck.push(...w.tiles);
    const by = state.monsters[w.monsterId];
    if (w.chant !== undefined) {
      by.castingCheckId = -1;
      if (by.alive && by.stun <= 0 && by.groggy <= 0) endChant(state, by, w);
      continue;
    }
    const inHit = w.tiles.some((i) => heroAt(state, i % state.width, Math.floor(i / state.width)));
    const answered = isRealBoss(by) && w.more !== true && everyoneAnswered(state, w);
    landWind(state, w);
    if (answered && by.alive && by.groggy <= 0) {
      by.winded = true;
      state.events.push({ type: 'perk', text: `${josa(defOf(state, by).name, '이', '가')} 숨을 고른다. 지금이 때릴 틈이다!` });
    }
    t = state.turn;
    if (w.charge === true && by.alive && by.groggy === 0 && !allOver(state)) runCharge(state, by, w);
    if (w.burst === true && by.alive && !allOver(state)) burstOut(state, by, w);
    if (w.web === true && by.alive) t.zones.push({ tiles: w.tiles.filter((i) => i !== by.y * state.width + by.x), left: 8, lava: false, web: true });
    if (w.ult === true) ultDone(state, by, w);
    if (w.more !== true || by.stun > 0 || by.groggy > 0) state.monsters[w.monsterId].castingCheckId = -1;
    if (!allOver(state))
      moveLanded(state, by, w, inHit, (o, label) => turnBlast(state, o, 30, 3, label), () => turnBlast(state, by, 1000, 0, w.name));
    if (allOver(state)) return;
  }
  // 예고 공격이 폭발통을 때리면 바로 터진다
  for (const i of t.struck) lightBarrel(state, i, 0);
  eachHero(state, () => flushPacts(state));
  if (allOver(state)) return;
  stepBombs(state);
  if (allOver(state)) return;
  for (const m of state.monsters) {
    if ((m.rage ?? 0) > 0) m.rage = (m.rage ?? 0) - 1 || undefined;
    if ((m.veil ?? 0) > 0) m.veil = (m.veil ?? 0) - 1 || undefined;
    if (m.shell === true && m.castingCheckId === -1) m.shell = undefined;
  }
  const cache = new Map<number, Int16Array>();
  const field = (): Int16Array => {
    let f = cache.get(state.me);
    if (f === undefined) cache.set(state.me, (f = distanceField(state)));
    return f;
  };
  const order = state.monsters.filter((m) => m.alive && m.active && !busy.has(m.id)).sort((a, b) => nearHero(state, a.x, a.y) - nearHero(state, b.x, b.y) || a.id - b.id);
  for (const m of order) {
    if (!m.alive) continue;
    if ((m.roleCd ?? 0) > 0) m.roleCd = (m.roleCd ?? 0) - 1;
    if ((m.moveCd ?? 0) > 0) m.moveCd = (m.moveCd ?? 0) - 1;
    if (m.winded === true) {
      // 보스의 기술을 피하거나 막아 냈다: 한 턴 숨을 고른다
      m.winded = undefined;
      if (m.stun <= 0 && m.groggy <= 0) continue;
    }
    if (m.regroup > 0) {
      // 연막 등으로 나를 놓쳤다: 길어야 8턴
      m.regroup = Math.max(0, Math.min(m.regroup, TURN_TICKS * 8) - TURN_TICKS);
      continue;
    }
    if (m.stun > 0) {
      m.stun = Math.max(0, m.stun - TURN_TICKS);
      continue;
    }
    if (m.groggy > 0) {
      m.castingCheckId = -1;
      continue;
    }
    onTarget(state, m, () => monsterTurn(state, m, field));
    if (allOver(state)) return;
  }
  stepOnSets(state);
  if (allOver(state)) return;
  stepHazards(state);
  eachHero(state, () => flushPacts(state));
  if (allOver(state)) return;
  followWinds(state);
  senseTurn(state);
  eachHero(state, () => settleFight(state));
}
