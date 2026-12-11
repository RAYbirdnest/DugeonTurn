// 1:1 결투. 행동 게이지 자동 전투 + 거리·사거리 + 스킬체크(받아치기) + 반격·체간·그로기 + 무리(후위·증원).
import {
  BACKSTEP_CD_TICKS,
  CHECK_GAP_TICKS,
  CHECK_GRACE_TICKS,
  CHECK_QUEUE_MAX,
  FOLLOWER_FILL_PCT,
  FOLLOWER_RANGE,
  GAUGE_MAX,
  GROGGY_CRIT_PCT,
  GROGGY_TICKS,
  ITEM_CD_TICKS,
  MAX_DISTANCE,
  REDUCTION_PCT,
  REINFORCE_RANGE,
  RETREAT_CD_TICKS,
  RETREAT_IMMUNE_TICKS,
  RETREAT_STUN_TICKS,
  SUPPORT_CAST_TICKS,
  SWAP_CD_TICKS,
  TICK_MS,
} from './constants';
import {
  CHECK_LABEL,
  CLASSES,
  GRADE_LABEL,
  MONSTERS,
  SKILLS,
  SKILL_IDS,
  WEAPONS,
  type CheckType,
  type Grade,
  type ItemId,
  type SkillId,
  type WeaponDef,
} from './data';
import { bagCount, consumeFromBag, createCorpse } from './inventory';
import { ITEM_BASES, monsterLoot } from './items';
import { rngNext, rngPercent } from './rng';
import type { Check, Cmd, Encounter, EventType, GameState, Hero, Monster } from './types';
import { clamp, manhattan, pct } from './util';
import { stepWorldMonsters } from './world';

// ---- 공개 헬퍼 (UI도 사용) ----------------------------------------------------

export function currentWeapon(h: Hero): WeaponDef {
  return WEAPONS[h.weapons[h.weaponIdx]];
}

/** 재주의 쿨타임 감소를 적용한 실제 쿨타임 */
export function effectiveCd(h: Hero, id: SkillId): number {
  return Math.max(1, pct(SKILLS[id].cd, 100 - h.derived.cdrPct));
}

/** 몬스터가 내 공격을 받아칠 확률 (재주·장비 코스트로 감소) */
export function effectiveGuard(state: GameState, m: Monster): number {
  return Math.max(0, MONSTERS[m.kind].guardPct - state.hero.derived.guardPierce);
}

export type HeroPlan = { kind: 'skill'; id: SkillId } | { kind: 'backstep' } | { kind: 'approach' } | { kind: 'basic'; penaltyPct: number };

/** 행동 게이지가 찼을 때 할 행동. 예약 순서(직업 스킬 → 무기 스킬) 중 쿨타임이 끝나고 사거리 안인 첫 스킬 */
export function planHeroAction(state: GameState, enc: Encounter): HeroPlan {
  const h = state.hero;
  const w = currentWeapon(h);
  const d = enc.distance;
  for (const id of [CLASSES[h.classId].classSkill, w.skill]) {
    const s = SKILLS[id];
    if (h.skillCds[id] === 0 && d >= s.minRange && d <= s.maxRange) return { kind: 'skill', id };
  }
  if (w.ranged && d < w.minRange && h.backstepCd === 0) return { kind: 'backstep' };
  if (d > w.maxRange) return { kind: 'approach' };
  return { kind: 'basic', penaltyPct: d < w.minRange ? 50 : 100 };
}

export function retreatChance(state: GameState, enc: Encounter): number {
  const leader = state.monsters[enc.leaderId];
  const heroFill = state.hero.derived.moveFill;
  const monFill = MONSTERS[leader.kind].moveFill;
  const chance = 40 + (enc.distance - 1) * 15 + Math.trunc(((heroFill - monFill) * 50) / monFill) + state.hero.gear.retreatPct;
  return clamp(chance, 10, 90);
}

export function tickHeroCooldowns(h: Hero): void {
  for (const id of SKILL_IDS) if (h.skillCds[id] > 0) h.skillCds[id]--;
  if (h.swapCd > 0) h.swapCd--;
  if (h.itemCd > 0) h.itemCd--;
  if (h.retreatCd > 0) h.retreatCd--;
  if (h.backstepCd > 0) h.backstepCd--;
}

// ---- 조우 ------------------------------------------------------------------

export function startEncounter(state: GameState, leader: Monster, tileDistance: number, ambush: boolean): void {
  const h = state.hero;
  const followers = state.monsters
    .filter((m) => m.alive && m.active && m.id !== leader.id && manhattan(m.x, m.y, h.x, h.y) <= FOLLOWER_RANGE)
    .sort((a, b) => manhattan(a.x, a.y, h.x, h.y) - manhattan(b.x, b.y, h.x, h.y) || a.id - b.id);
  const distance = ambush ? 1 : clamp(tileDistance, 1, MAX_DISTANCE);
  state.phase = 'combat';
  state.encounter = {
    leaderId: leader.id,
    followerIds: followers.map((m) => m.id),
    distance,
    checks: [],
    nextCheckId: 1,
    lastImpactTick: -1000,
  };
  for (const m of [leader, ...followers]) {
    m.combatGauge = 0;
    m.castingCheckId = -1;
  }
  // 원거리 무기는 선공권 (기습당하면 몬스터가 선공)
  const firstStrike = !ambush && currentWeapon(h).ranged;
  h.combatGauge = firstStrike ? GAUGE_MAX : 0;
  if (ambush) leader.combatGauge = GAUGE_MAX;
  const tail = followers.length > 0 ? ` + 후위 ${followers.length}` : '';
  const how = ambush ? '기습당했다! 몬스터 선공' : firstStrike ? '원거리 선공권' : '대치';
  log(state, 'encounter', `조우: ${MONSTERS[leader.kind].name}${tail} · 거리 ${distance} · ${how}`);
}

// ---- 전투 1틱 --------------------------------------------------------------

export function stepCombat(state: GameState, cmd: Cmd): void {
  const enc = state.encounter;
  if (enc === null) {
    state.phase = 'explore';
    return;
  }
  handleCombatCmd(state, enc, cmd);
  if (!inCombat(state)) return;
  tickMonsterCds(state, enc);
  heroTurn(state, enc);
  if (!inCombat(state)) return;
  leaderTurn(state, enc);
  if (!inCombat(state)) return;
  followersTurn(state, enc);
  resolveChecks(state, enc);
  if (!inCombat(state)) return;
  // 전투 중에도 시간은 흐른다: 전투에 끼지 않은 몬스터는 계속 다가오고, 가까워지면 증원으로 합류
  stepWorldMonsters(state, new Set([enc.leaderId, ...enc.followerIds]));
  joinReinforcements(state, enc);
}

/** 수동 개입: 스킬체크 판정, 무기 교체, 소모품, 후퇴 */
function handleCombatCmd(state: GameState, enc: Encounter, cmd: Cmd): void {
  if (cmd === null) return;
  switch (cmd.kind) {
    case 'check': {
      const c = enc.checks.find((x) => x.id === cmd.id);
      if (c !== undefined && c.grade === null) {
        c.grade = cmd.grade;
        // 스왑 대응은 실제로 무기를 바꾼다
        if (c.type === 'swap') forceSwap(state);
      }
      return;
    }
    case 'swap':
      trySwap(state);
      return;
    case 'item':
      useItem(state, cmd.item);
      return;
    case 'retreat':
      tryRetreat(state, enc);
      return;
    case 'move':
      return;
  }
}

function tickMonsterCds(state: GameState, enc: Encounter): void {
  for (const id of [enc.leaderId, ...enc.followerIds]) {
    const m = state.monsters[id];
    for (let i = 0; i < m.skillCds.length; i++) if (m.skillCds[i] > 0) m.skillCds[i]--;
    if (m.backstepCd > 0) m.backstepCd--;
    if (m.groggy > 0) {
      m.groggy--;
      if (m.groggy === 0) m.poise = m.maxPoise;
    }
  }
}

// ---- 영웅 행동 --------------------------------------------------------------

function heroTurn(state: GameState, enc: Encounter): void {
  const h = state.hero;
  h.combatGauge = Math.min(GAUGE_MAX, h.combatGauge + h.derived.combatFill);
  if (h.combatGauge < GAUGE_MAX) return;
  h.combatGauge = 0;
  const plan = planHeroAction(state, enc);
  const w = currentWeapon(h);
  switch (plan.kind) {
    case 'skill':
      useHeroSkill(state, enc, plan.id);
      return;
    case 'backstep':
      changeDistance(enc, 1);
      h.backstepCd = BACKSTEP_CD_TICKS;
      log(state, 'distance', `뒤로 물러났다 (거리 ${enc.distance})`);
      return;
    case 'approach':
      changeDistance(enc, -1);
      log(state, 'distance', `다가갔다 (거리 ${enc.distance})`);
      return;
    case 'basic':
      heroStrike(state, enc, state.monsters[enc.leaderId], pct(w.damage, plan.penaltyPct), 100, 5, `${w.name} 공격`);
      return;
  }
}

function useHeroSkill(state: GameState, enc: Encounter, id: SkillId): void {
  const h = state.hero;
  const s = SKILLS[id];
  const w = currentWeapon(h);
  h.skillCds[id] = effectiveCd(h, id);
  const pierceTarget = enc.followerIds.map((fid) => state.monsters[fid]).find((m) => m.alive);
  heroStrike(state, enc, state.monsters[enc.leaderId], w.damage, s.powerPct, s.poise, s.name);
  if (!inCombat(state)) return;
  if (s.pierceFollowersPct > 0 && pierceTarget !== undefined && pierceTarget.alive && enc.followerIds.includes(pierceTarget.id)) {
    const dmg = Math.max(1, pct(pct(w.damage, s.powerPct), s.pierceFollowersPct));
    damageMonster(state, enc, pierceTarget, dmg, 0, `${s.name} 관통`);
    if (!inCombat(state)) return;
  }
  if (s.distanceDelta !== 0) {
    changeDistance(enc, s.distanceDelta);
    log(state, 'distance', `거리 ${enc.distance}`);
  }
}

/** 영웅의 공격. 그로기 상대에게는 치명타, 아니면 상대의 방어 숙련도 확률로 막힐 수 있다 (막혀도 0은 아님) */
function heroStrike(state: GameState, enc: Encounter, target: Monster, base: number, powerPct: number, poise: number, label: string): void {
  const h = state.hero;
  let dmg = pct(pct(base, powerPct), 100 + h.derived.powerPct);
  let p = poise;
  let note = '';
  if (target.groggy > 0) {
    dmg = pct(dmg, GROGGY_CRIT_PCT);
    note = ' (치명타)';
  } else if (rngPercent(state) < effectiveGuard(state, target)) {
    dmg = Math.floor(dmg / 2);
    p = Math.floor(p / 2);
    note = ' (막힘)';
  }
  damageMonster(state, enc, target, Math.max(1, dmg), p, `${label}${note}`);
}

function damageMonster(state: GameState, enc: Encounter, m: Monster, dmg: number, poise: number, label: string): void {
  const def = MONSTERS[m.kind];
  m.hp -= dmg;
  log(state, 'heroHit', `${label}: ${def.name}에게 ${dmg}`);
  if (m.hp <= 0) {
    killMonster(state, enc, m);
    return;
  }
  if (poise > 0 && m.groggy === 0) {
    m.poise -= poise;
    if (m.poise <= 0) {
      m.poise = 0;
      m.groggy = GROGGY_TICKS;
      m.combatGauge = 0;
      cancelChecks(enc, m);
      log(state, 'groggy', `${def.name} 그로기! ${(GROGGY_TICKS * TICK_MS) / 1000}초간 치명타`);
    }
  }
}

function killMonster(state: GameState, enc: Encounter, m: Monster): void {
  m.hp = 0;
  m.alive = false;
  cancelChecks(enc, m);
  log(state, 'kill', `${MONSTERS[m.kind].name} 처치`);
  // 쓰러진 자리에 시체가 남는다. 전투가 끝난 뒤 걸어가서 뒤진다
  createCorpse(state, m, monsterLoot(state, m));
  enc.followerIds = enc.followerIds.filter((id) => id !== m.id && state.monsters[id].alive);
  if (m.id !== enc.leaderId) return;
  const next = enc.followerIds.shift();
  if (next === undefined) {
    endEncounter(state);
    log(state, 'victory', '전투 승리');
    return;
  }
  // 후위가 앞으로 나선다: 한 칸 뒤에 있었으므로 거리 +1
  enc.leaderId = next;
  changeDistance(enc, 1);
  state.monsters[next].combatGauge = 0;
  log(state, 'info', `선두 교체: ${MONSTERS[state.monsters[next].kind].name} (거리 ${enc.distance})`);
}

// ---- 몬스터 행동 ------------------------------------------------------------

function leaderTurn(state: GameState, enc: Encounter): void {
  const m = state.monsters[enc.leaderId];
  if (m.groggy > 0 || m.castingCheckId !== -1) return;
  m.combatGauge = Math.min(GAUGE_MAX, m.combatGauge + MONSTERS[m.kind].combatFill);
  if (m.combatGauge < GAUGE_MAX) return;
  m.combatGauge = 0;
  monsterAct(state, enc, m);
}

function monsterAct(state: GameState, enc: Encounter, m: Monster): void {
  const def = MONSTERS[m.kind];
  const d = enc.distance;
  if (enc.checks.length < CHECK_QUEUE_MAX) {
    for (let i = 0; i < def.skills.length; i++) {
      const s = def.skills[i];
      if (m.skillCds[i] === 0 && d >= s.minRange && d <= s.maxRange) {
        m.skillCds[i] = s.cd;
        const c = addCheck(state, enc, m, s.name, s.check, s.castTicks, s.damage, s.beats, def.difficulty);
        m.castingCheckId = c.id;
        log(state, 'checkOpen', `${def.name}: ${s.name} (${CHECK_LABEL[s.check]})`);
        return;
      }
    }
  }
  if (d < def.minRange && m.backstepCd === 0) {
    changeDistance(enc, 1);
    m.backstepCd = BACKSTEP_CD_TICKS;
    log(state, 'distance', `${def.name}: 거리를 벌림 (거리 ${enc.distance})`);
    return;
  }
  if (d > def.maxRange) {
    changeDistance(enc, -1);
    log(state, 'distance', `${def.name}: 다가옴 (거리 ${enc.distance})`);
    return;
  }
  // 기본 공격은 대응 없이 들어온다 (사거리보다 가까우면 절반)
  const h = state.hero;
  if (rngPercent(state) < CLASSES[h.classId].evadePct) {
    log(state, 'monsterHit', `${def.name} 공격: 회피!`);
    return;
  }
  const dmg = mitigate(h, pct(def.atk, d < def.minRange ? 50 : 100));
  log(state, 'monsterHit', `${def.name} 공격: 피해 ${dmg}`);
  hurtHero(state, dmg);
}

/** 후위는 이동하지 않고, 느린 게이지로 지원 공격(쉬운 터치 대응)만 끼워 넣는다 */
function followersTurn(state: GameState, enc: Encounter): void {
  for (const id of enc.followerIds) {
    const m = state.monsters[id];
    const def = MONSTERS[m.kind];
    if (!m.alive || m.groggy > 0 || m.castingCheckId !== -1) continue;
    m.combatGauge = Math.min(GAUGE_MAX, m.combatGauge + pct(def.combatFill, FOLLOWER_FILL_PCT));
    if (m.combatGauge < GAUGE_MAX) continue;
    m.combatGauge = 0;
    if (enc.checks.length >= CHECK_QUEUE_MAX) continue;
    const c = addCheck(state, enc, m, `${def.name} 지원 공격`, 'support', SUPPORT_CAST_TICKS, def.supportDamage, 1, 0);
    m.castingCheckId = c.id;
    log(state, 'checkOpen', `후위 ${def.name}: 지원 공격 (터치)`);
  }
}

/** 대응 창은 한 번에 하나씩 순서대로 열리도록 충돌 시점 사이에 최소 간격을 둔다 */
function addCheck(
  state: GameState,
  enc: Encounter,
  m: Monster,
  name: string,
  type: CheckType,
  castTicks: number,
  damage: number,
  beats: number,
  difficulty: number,
): Check {
  const impactTick = Math.max(state.tick + castTicks, enc.lastImpactTick + CHECK_GAP_TICKS);
  enc.lastImpactTick = impactTick;
  const c: Check = {
    id: enc.nextCheckId++,
    monsterId: m.id,
    name,
    type,
    startTick: state.tick,
    impactTick,
    damage,
    beats,
    dir: rngNext(state) < 0.5 ? 'left' : 'right',
    difficulty,
    grade: null,
  };
  enc.checks.push(c);
  return c;
}

function cancelChecks(enc: Encounter, m: Monster): void {
  enc.checks = enc.checks.filter((c) => c.monsterId !== m.id);
  m.castingCheckId = -1;
}

/** 충돌 시점이 지난 대응 창을 판정한다. 결과가 아직 안 왔으면 여유 시간까지 기다리고, 그래도 없으면 Miss */
function resolveChecks(state: GameState, enc: Encounter): void {
  if (enc.checks.length === 0) return;
  enc.checks.sort((a, b) => a.impactTick - b.impactTick || a.id - b.id);
  const c = enc.checks[0];
  if (state.tick < c.impactTick) return;
  if (c.grade === null && state.tick < c.impactTick + CHECK_GRACE_TICKS) return;
  enc.checks.shift();
  const grade: Grade = c.grade ?? 'miss';
  const m = state.monsters[c.monsterId];
  if (m.castingCheckId === c.id) m.castingCheckId = -1;
  if (!m.alive) return;
  const h = state.hero;
  // 받아쳐도 피해가 0이 되지는 않는다
  const dmg = mitigate(h, pct(c.damage, 100 - REDUCTION_PCT[grade]));
  const counter = grade === 'perfect' && c.type !== 'support';
  log(state, 'checkResolved', `${c.name} → ${GRADE_LABEL[grade]} · 피해 ${dmg}${counter ? ' · 반격!' : ''}`, grade);
  hurtHero(state, dmg);
  if (!inCombat(state)) return;
  if (counter) {
    const parry = c.type === 'parry';
    const power = pct(parry ? 150 : 80, 100 + h.gear.counterPct);
    heroStrike(state, enc, state.monsters[enc.leaderId], currentWeapon(h).damage, power, parry ? 35 : 20, parry ? '받아치기 반격' : '반격');
  }
}

function joinReinforcements(state: GameState, enc: Encounter): void {
  const h = state.hero;
  for (const m of state.monsters) {
    if (!m.alive || !m.active || m.stun > 0) continue;
    if (m.id === enc.leaderId || enc.followerIds.includes(m.id)) continue;
    if (manhattan(m.x, m.y, h.x, h.y) > REINFORCE_RANGE) continue;
    enc.followerIds.push(m.id);
    m.combatGauge = 0;
    m.castingCheckId = -1;
    log(state, 'reinforce', `증원 합류: ${MONSTERS[m.kind].name}`);
  }
}

// ---- 수동 개입 --------------------------------------------------------------

export function trySwap(state: GameState): void {
  if (state.hero.swapCd > 0) return;
  forceSwap(state);
}

function forceSwap(state: GameState): void {
  const h = state.hero;
  h.weaponIdx = h.weaponIdx === 0 ? 1 : 0;
  h.swapCd = SWAP_CD_TICKS;
  log(state, 'swap', `무기 교체: ${currentWeapon(h).name}`);
}

/** 소모품 사용: 가방 안의 해당 아이템을 1개 쓴다 */
export function useItem(state: GameState, item: ItemId): void {
  const h = state.hero;
  if (h.itemCd > 0) return;
  if (bagCount(state, item) <= 0) {
    log(state, 'item', `가방에 ${ITEM_BASES[item].name}이(가) 없다`);
    return;
  }
  if (item === 'potion') {
    if (h.hp >= h.maxHp) return;
    consumeFromBag(state, 'potion');
    h.itemCd = ITEM_CD_TICKS;
    const heal = pct(h.maxHp, 35);
    h.hp = Math.min(h.maxHp, h.hp + heal);
    log(state, 'item', `회복 물약: 체력 +${heal}`);
    return;
  }
  const enc = state.encounter;
  if (enc === null || !inCombat(state)) return;
  const users = ITEM_BASES.axe.classes;
  if (users !== null && !users.includes(h.classId)) {
    log(state, 'item', '손도끼는 전사만 던질 수 있다');
    return;
  }
  consumeFromBag(state, 'axe');
  h.itemCd = ITEM_CD_TICKS;
  heroStrike(state, enc, state.monsters[enc.leaderId], 12, 100, 10, '작은 손도끼');
}

function tryRetreat(state: GameState, enc: Encounter): void {
  const h = state.hero;
  if (h.retreatCd > 0) return;
  h.retreatCd = RETREAT_CD_TICKS;
  const chance = retreatChance(state, enc);
  if (rngPercent(state) < chance) {
    for (const id of [enc.leaderId, ...enc.followerIds]) {
      const m = state.monsters[id];
      m.stun = RETREAT_STUN_TICKS;
      m.moveGauge = 0;
    }
    endEncounter(state);
    h.moveGauge = GAUGE_MAX;
    h.encounterImmune = RETREAT_IMMUNE_TICKS;
    log(state, 'retreat', `후퇴 성공 (${chance}%) · 지금 거리를 벌려야 한다`);
    return;
  }
  const dmg = MONSTERS[state.monsters[enc.leaderId].kind].atk;
  log(state, 'retreat', `후퇴 실패 (${chance}%) · 피해 ${dmg}`);
  hurtHero(state, dmg);
}

// ---- 내부 헬퍼 --------------------------------------------------------------

function inCombat(state: GameState): boolean {
  return state.phase === 'combat' && state.encounter !== null;
}

/** 들고 있는 무기(방패)의 피해 감소와 방어도에 따른 피해 감소를 적용한다 */
function mitigate(h: Hero, dmg: number): number {
  return Math.max(1, pct(pct(dmg, 100 - currentWeapon(h).guardPct), 100 - h.gear.armorPct));
}

function changeDistance(enc: Encounter, delta: number): void {
  enc.distance = clamp(enc.distance + delta, 1, MAX_DISTANCE);
}

function hurtHero(state: GameState, dmg: number): void {
  const h = state.hero;
  h.hp = Math.max(0, h.hp - dmg);
  if (h.hp === 0) {
    state.phase = 'dead';
    state.endReason = '전투에서 쓰러졌다';
    log(state, 'dead', '쓰러졌다… 모든 장비를 잃었다');
  }
}

function endEncounter(state: GameState): void {
  state.phase = 'explore';
  state.encounter = null;
  state.hero.combatGauge = 0;
  for (const m of state.monsters) m.castingCheckId = -1;
}

function log(state: GameState, type: EventType, text: string, grade?: Grade): void {
  state.events.push(grade === undefined ? { type, text } : { type, text, grade });
}
