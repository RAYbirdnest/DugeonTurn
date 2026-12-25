// 보스전 전용 기믹 & 2인 협동 레이드 엔진
// · 1단계: 조건 연동형 부위 파괴 · HP 50% 2페이즈 · 보스 3종 특수 기믹
// · 2단계: 보스방 2인 협동 레이드 (체력·무력화·부위 공유 · 어그로 교대 · 2.B안 개인 보상 분리 지급)
// · 3단계: 해골 왕 3연속 슬링 패링 · 백작 블라드 협동 「피의 낙인」 · 골렘 협동 재생 차단 · 레이드 스케일링/보상 밸런스
// 순수 시뮬레이션 규칙(4.1)을 지키며 1인 플레이의 난수 호출 순서를 전혀 건드리지 않는다.
import { isoldeInDark } from './boss2';
import { CHECK_QUEUE_MAX, GAUGE_MAX } from './constants';
import { createMonster } from './dungeon';
import { addToBag, createRemains } from './inventory';
import { makeItem, MATERIAL_IDS, monsterLoot, stackCount } from './items';
import { defOf } from './monsters';
import type { CheckType, Grade } from './data';
import type { BossRaidAlly, BossRaidState, Check, CombatFx, Encounter, EventType, GameEvent, GameState, Item, Monster } from './types';
import { pct } from './util';

export const BONE_KING_SHIELD_MAX = 100;
export const BONE_KING_SHIELD_GUARD_BONUS = 15;
export const BONE_KING_BROKEN_GUARD_PENALTY = 20;
export const BONE_KING_GUARD_REDUCE_PCT = 40;
export const BONE_KING_TRIPLE_SLASH_CD = 150;

export const GOLEM_HAZARD_TICKS = 120;
export const GOLEM_REGEN_TICKS = 50;
export const GOLEM_REGEN_BREAK_NEED = 40;
export const GOLEM_REGEN_BREAK_NEED_RAID = 65;
export const GOLEM_REGEN_HEAL_PCT = 4;
export const GOLEM_REGEN_RECOIL_PCT = 10;
export const GOLEM_REGEN_RECOIL_COOP_PCT = 14;

export const VLAD_BLOOD_MAX = 100;
export const VLAD_ENRAGE_TICKS = 80;
export const VLAD_VULN_TICKS = 45;
export const VLAD_VULN_DMG_PCT = 130;
export const VLAD_LEECH_PCT = 50;
export const VLAD_BLOOD_MARK_TICKS = 80;
export const VLAD_BLOOD_MARK_CD = 180;
export const BOSS_ENRAGE_DMG_PCT = 125;
export const VLAD_ENRAGE_FILL_PCT = 120;

export const MALOK_ARMOR_MAX = 120;
export const MALOK_ARMOR_REDUCE_PCT = 25;
export const MALOK_HELLFIRE_MAX = 100;
export const MALOK_ENRAGE_TICKS = 80;
export const MALOK_VULN_TICKS = 50;
export const MALOK_LAVA_HAZARD_TICKS = 100;
export const MALOK_ERUPTION_CD = 140;

export const RAID_HP_SCALE_PCT = 145;
export const RAID_POISE_SCALE_PCT = 135;
export const RAID_BONUS_GOLD = 25;

/** 보스 기믹·협동 레이드 대상 여부 (추격자·결투장 고스트·네임드 제외) */
export function isRealBoss(m: Monster | undefined): boolean {
  if (m === undefined) return false;
  return m.kind === 'boneKing' || m.kind === 'fleshGolem' || m.kind === 'countVlad' || m.kind === 'lordMalok' || m.kind === 'duchessIsolde' || m.kind === 'warlordAskar';
}

function saveSlotLocal(state: GameState): void {
  const P = state.party;
  if (P === null) return;
  const p = P[state.me];
  if (p === undefined) return;
  p.hero = state.hero;
  p.phase = state.phase;
  p.encounter = state.encounter;
  p.bag = state.bag;
  p.pocket = state.pocket;
  p.equipment = state.equipment;
  p.extract = state.extract;
  p.kills = state.kills;
  p.endReason = state.endReason;
  p.currentRoom = state.currentRoom;
  p.events = state.events;
}

function loadSlotLocal(state: GameState, i: number): void {
  const P = state.party;
  if (P === null) return;
  const p = P[i];
  if (p === undefined) return;
  state.me = i;
  state.hero = p.hero;
  state.phase = p.phase;
  state.encounter = p.encounter;
  state.bag = p.bag;
  state.pocket = p.pocket;
  state.equipment = p.equipment;
  state.extract = p.extract;
  state.kills = p.kills;
  state.endReason = p.endReason;
  state.currentRoom = p.currentRoom;
  state.events = p.events;
}

/** 파티 슬롯 하나를 잠시 state에 불러와 실행한 뒤 원래 슬롯으로 복원한다 (순환 참조 없음) */
export function withPartySlot<T>(state: GameState, slotIdx: number, fn: () => T): T {
  if (state.party === null || slotIdx === state.me) return fn();
  const back = state.me;
  saveSlotLocal(state);
  loadSlotLocal(state, slotIdx);
  try {
    return fn();
  } finally {
    saveSlotLocal(state);
    loadSlotLocal(state, back);
  }
}

function logBoss(state: GameState, type: EventType, text: string, fx?: CombatFx): void {
  const ev: GameEvent = { type, text };
  if (fx !== undefined) ev.fx = fx;
  state.events.push(ev);
}

/** 현재 보스 레이드에 살아 있는 상태로 참가 중인 모든 파티 슬롯 번호 (오름차순) */
export function raidActiveSlots(state: GameState, bossId: number): number[] {
  const P = state.party;
  if (P === null) return state.phase === 'combat' && state.encounter?.leaderId === bossId ? [state.me] : [];
  const out: number[] = [];
  for (let i = 0; i < P.length; i++) {
    const p = P[i];
    if (p.gone) continue;
    const phase = i === state.me ? state.phase : p.phase;
    const enc = i === state.me ? state.encounter : p.encounter;
    if (phase === 'combat' && enc !== null && enc.leaderId === bossId) out.push(i);
  }
  return out;
}

/** 현재 몬스터가 2명 이상이 공유 중인 보스 레이드 대상인지 */
export function isBossRaidShared(state: GameState, m: Monster | undefined): boolean {
  if (state.party === null || m === undefined || !isRealBoss(m)) return false;
  return raidActiveSlots(state, m.id).length > 1;
}

/** 다른 파티원이 이미 교전 중인 보스에 협동 레이드로 합류하는 상황인지 */
export function isBossRaidJoin(state: GameState, m: Monster | undefined): boolean {
  if (state.party === null || m === undefined || !isRealBoss(m)) return false;
  if (m.engaged < 0 || m.engaged === state.me) return false;
  return raidActiveSlots(state, m.id).some((s) => s !== state.me);
}

/** 레이드에 참가 중인 모든 파티원에게 같은 이벤트 전달 (현재 슬롯 포함, 중복 방지) */
export function broadcastRaidEvent(state: GameState, bossId: number, type: EventType, text: string, fx?: CombatFx): void {
  const P = state.party;
  if (P === null) {
    logBoss(state, type, text, fx);
    return;
  }
  const slots = raidActiveSlots(state, bossId);
  if (slots.length === 0) {
    logBoss(state, type, text, fx);
    return;
  }
  for (const s of slots) {
    const ev: GameEvent = { type, text };
    if (fx !== undefined) ev.fx = fx;
    if (s === state.me) state.events.push(ev);
    else P[s].events.push(ev);
  }
}

/** 현재 전투에 살아 있는 보스 소환 근위병 수 */
export function countBossGuards(state: GameState, enc: Encounter): number {
  let n = 0;
  for (const id of enc.followerIds) {
    const f = state.monsters[id];
    if (f !== undefined && f.alive && f.bossSummon === true) n++;
  }
  return n;
}

function buildRaidAllies(state: GameState, slots: readonly number[], raid: BossRaidState): BossRaidAlly[] {
  const P = state.party;
  if (P === null) return [];
  const out: BossRaidAlly[] = [];
  for (const s of slots) {
    const p = P[s];
    if (p === undefined || p.gone) continue;
    const h = s === state.me ? state.hero : p.hero;
    const enc = s === state.me ? state.encounter : p.encounter;
    out.push({
      slot: s,
      uid: p.uid,
      name: p.name,
      classId: h.classId,
      hp: h.hp,
      maxHp: h.maxHp,
      distance: enc?.distance ?? 1,
      threat: Math.round(raid.threat[s] ?? 0),
      isTarget: s === raid.targetSlot,
    });
  }
  return out;
}

function ensureRaidState(state: GameState, boss: Monster): BossRaidState | null {
  if (state.party === null || boss.boss === undefined) return null;
  if (boss.boss.raid === undefined) {
    const slots = raidActiveSlots(state, boss.id);
    const target = slots[0] ?? state.me;
    boss.boss.raid = {
      slots,
      targetSlot: target,
      threat: { [target]: 10 },
      contributors: [...slots],
      allies: [],
    };
  }
  return boss.boss.raid;
}

function syncRaidSnapshot(state: GameState, boss: Monster, allowSwitchMsg = false): void {
  if (state.party === null || boss.boss === undefined) return;
  const raid = ensureRaidState(state, boss);
  if (raid === null) return;
  const slots = raidActiveSlots(state, boss.id);
  raid.slots = slots;
  for (const s of slots) {
    if (raid.threat[s] === undefined) raid.threat[s] = 1;
    if (!raid.contributors.includes(s)) raid.contributors.push(s);
  }
  if (slots.length > 0) {
    const prevTarget = raid.targetSlot;
    if (!slots.includes(raid.targetSlot)) {
      let best = slots[0];
      for (const s of slots) if ((raid.threat[s] ?? 0) > (raid.threat[best] ?? 0)) best = s;
      raid.targetSlot = best;
    } else if (slots.length > 1) {
      const curT = raid.threat[raid.targetSlot] ?? 0;
      let best = raid.targetSlot;
      let bestT = curT;
      for (const s of slots) {
        const t = raid.threat[s] ?? 0;
        if (s !== raid.targetSlot && t >= curT * 1.15 + 10 && t > bestT) {
          best = s;
          bestT = t;
        }
      }
      raid.targetSlot = best;
    }
    boss.engaged = raid.targetSlot;
    if (allowSwitchMsg && raid.targetSlot !== prevTarget && slots.length > 1) {
      const name = state.party[raid.targetSlot]?.name ?? '파티원';
      broadcastRaidEvent(state, boss.id, 'party', `[어그로] 교대! ${defOf(state, boss).name}이(가) ${name}님을 노린다!`);
    }
  }
  raid.allies = buildRaidAllies(state, slots, raid);
}

/** 보스 조우 시작 시 기믹 상태 초기화 (재조우 시 부위 파괴·페이즈 진행은 유지) */
export function initBossEncounter(state: GameState, enc: Encounter, leader: Monster): void {
  enc.hazardDist = 0;
  enc.hazardTicks = 0;
  if (!isRealBoss(leader)) return;
  if (leader.boss === undefined) {
    if (leader.kind === 'boneKing') {
      leader.boss = {
        phase: 1,
        partName: '왕의 대방패',
        partHp: BONE_KING_SHIELD_MAX,
        partMaxHp: BONE_KING_SHIELD_MAX,
        partBroken: false,
        guardsAlive: 0,
      };
    } else if (leader.kind === 'fleshGolem') {
      leader.boss = {
        phase: 1,
        regenTicks: 0,
        regenBreak: 0,
        regenBreakNeed: GOLEM_REGEN_BREAK_NEED,
        enrageTicks: 0,
      };
    } else if (leader.kind === 'lordMalok') {
      leader.boss = {
        phase: 1,
        partName: '흑요석 화염 갑각',
        partHp: MALOK_ARMOR_MAX,
        partMaxHp: MALOK_ARMOR_MAX,
        partBroken: false,
        hellfireGauge: 0,
        enrageTicks: 0,
        vulnTicks: 0,
        infernoEruptionCd: 0,
      };
    } else {
      leader.boss = {
        phase: 1,
        bloodGauge: 0,
        enrageTicks: 0,
        vulnTicks: 0,
      };
    }
  }
  if (leader.kind === 'boneKing') {
    leader.boss.guardsAlive = countBossGuards(state, enc);
  }
  if (state.party !== null) {
    const raid = ensureRaidState(state, leader);
    if (raid !== null) {
      raid.threat[state.me] = Math.max(10, raid.threat[state.me] ?? 0);
      raid.targetSlot = state.me;
      syncRaidSnapshot(state, leader, false);
    }
    const actor = state.party[state.me]?.name ?? '파티원';
    const bName = defOf(state, leader).name;
    state.party.forEach((p, i) => {
      if (i !== state.me && !p.gone) {
        p.events.push({ type: 'party', text: `[레이드] ${actor}님이 보스 ${bName}과 교전 시작! 가까이 다가가면 협동 레이드 합류` });
      }
    });
  }
}

/** 이미 진행 중인 보스전에 파티원이 협동 레이드로 합류한다 (보스 게이지·시전·디버프 보존) */
export function joinBossRaid(state: GameState, enc: Encounter, leader: Monster): void {
  enc.hazardDist = 0;
  enc.hazardTicks = 0;
  if (!isRealBoss(leader)) return;
  if (leader.boss === undefined) initBossEncounter(state, enc, leader);
  if (leader.kind === 'boneKing' && leader.boss !== undefined) {
    for (const m of state.monsters) {
      if (m.alive && m.bossSummon === true && m.roomId === leader.roomId && !enc.followerIds.includes(m.id)) {
        enc.followerIds.push(m.id);
      }
    }
    leader.boss.guardsAlive = countBossGuards(state, enc);
  }
  if (state.party !== null) {
    const raid = ensureRaidState(state, leader);
    let scaledNow = false;
    if (raid !== null) {
      if (raid.scaled !== true) {
        leader.maxHp = Math.max(1, pct(leader.maxHp, RAID_HP_SCALE_PCT));
        leader.hp = Math.min(leader.maxHp, Math.max(1, pct(leader.hp, RAID_HP_SCALE_PCT)));
        leader.maxPoise = Math.max(1, pct(leader.maxPoise, RAID_POISE_SCALE_PCT));
        leader.poise = Math.min(leader.maxPoise, Math.max(0, pct(leader.poise, RAID_POISE_SCALE_PCT)));
        raid.scaled = true;
        scaledNow = true;
      }
      raid.threat[state.me] = Math.max(1, raid.threat[state.me] ?? 0);
      syncRaidSnapshot(state, leader, false);
    }
    const joiner = state.party[state.me]?.name ?? '파티원';
    broadcastRaidEvent(
      state,
      leader.id,
      'party',
      scaledNow
        ? `[레이드] ${joiner}님이 보스 협동 레이드에 합류! (2인 스케일링 HP +45% · 협동 보너스 보상)`
        : `[레이드] ${joiner}님이 보스 협동 레이드에 합류했다! (체력·무력화·부위 공유)`,
    );
  }
}

/** 플레이어가 보스에게 피해·무력화를 가했을 때 어그로 누적 및 교대 판정 */
export function addBossThreat(state: GameState, enc: Encounter, m: Monster, dmg: number, poise: number): void {
  if (state.party === null || !isRealBoss(m) || m.boss === undefined || !m.alive) return;
  const raid = ensureRaidState(state, m);
  if (raid === null) return;
  const distMult = enc.distance === 1 ? 140 : enc.distance === 2 ? 100 : 75;
  const gain = Math.max(1, pct(dmg, distMult)) + Math.round(poise * 1.5);
  raid.threat[state.me] = (raid.threat[state.me] ?? 0) + gain;
  if (!raid.contributors.includes(state.me)) raid.contributors.push(state.me);
  syncRaidSnapshot(state, m, true);
}

/** 보스 기믹에 따른 막기 확률 증감(%p) */
export function bossGuardBonus(m: Monster): number {
  if (m.kind !== 'boneKing' || m.boss === undefined) return 0;
  if (m.boss.partBroken === true) return -BONE_KING_BROKEN_GUARD_PENALTY;
  return (m.boss.partHp ?? 0) > 0 ? BONE_KING_SHIELD_GUARD_BONUS : 0;
}

/** 보스가 받는 피해 배율(%) — 해골 왕 근위병 보호(-40%) · 블라드 실체화 취약(+30%) */
export function bossDamageTakenPct(state: GameState, enc: Encounter, m: Monster): number {
  if (m.kind === 'duchessIsolde') return (m.boss?.vulnTicks ?? 0) > 0 ? 145 : isoldeInDark(state, m) ? 60 : 125;
  if (m.kind === 'warlordAskar') return (m.boss?.vulnTicks ?? 0) > 0 ? 145 : 100;
  if (!isRealBoss(m) || m.boss === undefined) return 100;
  let mult = 100;
  if (m.kind === 'boneKing') {
    const guards = countBossGuards(state, enc);
    m.boss.guardsAlive = guards;
    if (guards > 0) mult = pct(mult, 100 - BONE_KING_GUARD_REDUCE_PCT);
  } else if (m.kind === 'lordMalok' && m.boss.partBroken !== true && (m.boss.partHp ?? 0) > 0) {
    mult = pct(mult, 100 - MALOK_ARMOR_REDUCE_PCT);
  }
  if ((m.boss.vulnTicks ?? 0) > 0) mult = pct(mult, VLAD_VULN_DMG_PCT);
  return mult;
}

/** 보스가 주는 피해 배율(%) — 광폭화 +25% */
export function bossDamageDealtPct(m: Monster): number {
  return isRealBoss(m) && (m.boss?.enrageTicks ?? 0) > 0 ? BOSS_ENRAGE_DMG_PCT : 100;
}

/** 보스 행동 게이지 충전 배율(%) — 블라드 선혈 폭주 +20% */
export function bossFillPct(m: Monster): number {
  return m.kind === 'countVlad' && (m.boss?.enrageTicks ?? 0) > 0 ? VLAD_ENRAGE_FILL_PCT : 100;
}

/** 보스가 특수 시전(살덩이 골렘 심장 재생)으로 일반 행동 게이지 충전을 멈추는지 */
export function bossIsChanneling(m: Monster): boolean {
  return m.kind === 'fleshGolem' && (m.boss?.regenTicks ?? 0) > 0;
}

/** 해골 왕 「왕의 일격」을 3연속 슬링 패링 「왕의 3연 참격」으로 승격할 수 있는지 */
export function shouldUpgradeTripleSlash(m: Monster): boolean {
  if (m.kind !== 'boneKing' || m.boss === undefined) return false;
  const active = m.boss.phase === 2 || (m.boss.raid?.slots.length ?? 0) > 1;
  return active && (m.boss.tripleSlashCd ?? 0) <= 0;
}

/** 해골 왕 「왕의 3연 참격」 사용 후 쿨타임 기록 */
export function consumeTripleSlash(m: Monster): void {
  if (m.kind === 'boneKing' && m.boss !== undefined) {
    m.boss.tripleSlashCd = BONE_KING_TRIPLE_SLASH_CD;
  }
}

function triggerVladFrenzy(state: GameState, m: Monster): void {
  if (m.boss === undefined || !m.alive) return;
  m.boss.bloodGauge = 0;
  m.boss.enrageTicks = VLAD_ENRAGE_TICKS;
  const heal = Math.min(m.maxHp - m.hp, Math.max(1, pct(m.maxHp, 6)));
  m.hp += heal;
  broadcastRaidEvent(
    state,
    m.id,
    'warn',
    `백작 블라드 선혈 폭주!${heal > 0 ? ` 체력 +${heal} ·` : ''} 8초간 공격력 +25%`,
    heal > 0 ? { target: 'enemy', kind: 'heal', amount: heal, label: '선혈 폭주' } : undefined,
  );
}

/** 백작 블라드가 플레이어에게 피해를 입혔을 때: 선혈 게이지 누적 + 출혈 대상 50% 흡혈 */
export function onVladDealDamage(state: GameState, m: Monster, dmg: number): void {
  if (m.kind !== 'countVlad' || m.boss === undefined || !m.alive || dmg <= 0) return;
  const bleeding = (state.hero.debuffs ?? []).some((d) => d.kind === 'bleed' && d.ticks > 0);
  const gain = bleeding ? 25 : 14;
  m.boss.bloodGauge = Math.min(VLAD_BLOOD_MAX, (m.boss.bloodGauge ?? 0) + gain);
  if (bleeding) {
    const want = Math.max(1, pct(dmg, VLAD_LEECH_PCT));
    const healed = Math.min(m.maxHp - m.hp, want);
    if (healed > 0) {
      m.hp += healed;
      broadcastRaidEvent(state, m.id, 'info', `선혈 흡수: 백작 블라드 체력 +${healed}`, { target: 'enemy', kind: 'heal', amount: healed, label: '선혈 흡수' });
    }
  }
  if (m.boss.bloodGauge >= VLAD_BLOOD_MAX) triggerVladFrenzy(state, m);
}

function triggerMalokInferno(state: GameState, enc: Encounter, m: Monster): void {
  if (m.boss === undefined || !m.alive) return;
  m.boss.hellfireGauge = 0;
  m.boss.enrageTicks = MALOK_ENRAGE_TICKS;
  const slots = raidActiveSlots(state, m.id);
  if (state.party !== null && slots.length > 0) {
    for (const s of slots) {
      const sEnc = s === state.me ? enc : state.party[s].encounter;
      if (sEnc !== null) {
        sEnc.hazardDist = sEnc.distance;
        sEnc.hazardTicks = MALOK_LAVA_HAZARD_TICKS;
      }
    }
  } else {
    enc.hazardDist = enc.distance;
    enc.hazardTicks = MALOK_LAVA_HAZARD_TICKS;
  }
  broadcastRaidEvent(
    state,
    m.id,
    'warn',
    '지옥군주 말로크 업화 폭주! 8초간 공격력 +25% · 발밑 용암 균열 분출 (그 자리를 벗어나세요!)',
  );
}

/** 지옥군주 말로크가 피해를 입혔을 때: 업화 게이지 누적 (화상 대상이면 가속) */
export function onMalokDealDamage(state: GameState, enc: Encounter, m: Monster, dmg: number): void {
  if (m.kind !== 'lordMalok' || m.boss === undefined || !m.alive || dmg <= 0) return;
  const burning = (state.hero.debuffs ?? []).some((d) => d.kind === 'burn' && d.ticks > 0);
  const gain = burning ? 22 : 12;
  m.boss.hellfireGauge = Math.min(MALOK_HELLFIRE_MAX, (m.boss.hellfireGauge ?? 0) + gain);
  if (m.boss.hellfireGauge >= MALOK_HELLFIRE_MAX) triggerMalokInferno(state, enc, m);
}

export function spawnBoneKingGuards(state: GameState, enc: Encounter, boss: Monster): void {
  const tier = state.difficulty === 'nightmare' ? 'elite' : 'normal';
  const slots = raidActiveSlots(state, boss.id);
  const ownerSlot = boss.boss?.raid?.targetSlot ?? state.me;
  for (let k = 0; k < 2; k++) {
    const g = createMonster(state.monsters.length, 'skeletonWarrior', boss.x, boss.y, boss.roomId, tier);
    const scaledHp = Math.max(1, pct(g.maxHp, 65));
    g.hp = scaledHp;
    g.maxHp = scaledHp;
    g.roomSpawn = false;
    g.bossSummon = true;
    g.active = true;
    g.seen = true;
    g.engaged = ownerSlot;
    g.combatGauge = k === 0 ? 450 : 150;
    state.monsters.push(g);
    if (state.party !== null && slots.length > 0) {
      for (const s of slots) {
        const sEnc = s === state.me ? enc : state.party[s].encounter;
        if (sEnc !== null && !sEnc.followerIds.includes(g.id)) sEnc.followerIds.push(g.id);
      }
    } else if (!enc.followerIds.includes(g.id)) {
      enc.followerIds.push(g.id);
    }
  }
  if (boss.boss !== undefined) boss.boss.guardsAlive = countBossGuards(state, enc);
  broadcastRaidEvent(state, boss.id, 'warn', '근위병 둘이 일어섰다! 살아 있는 동안 왕이 받는 피해 -40%');
}

export interface BossTickHooks {
  hurtHero: (dmg: number, reason: string) => void;
  slowHero: () => void;
  burnHero: () => void;
  hurtSlot: (slotIdx: number, dmg: number, reason: string) => void;
  bleedSlot: (slotIdx: number) => void;
  damagePoise: (m: Monster, amount: number, why: string) => void;
  spawnCheck: (enc: Encounter, m: Monster, name: string, type: CheckType, castTicks: number, damage: number, beats: number, difficulty: number, bossTag?: Check['bossTag']) => Check;
}

/** 전투 매 틱: 슬롯별 지면 균열 피해 + 공유 보스 버프/재생/어그로/2페이즈 (틱당 1회 보장) */
export function tickBossCombat(state: GameState, enc: Encounter, hooks: BossTickHooks): void {
  // 슬롯별 지면 균열(골렘) · 용암 균열(말로크)은 각 참가자마다 독립 처리
  if ((enc.hazardTicks ?? 0) > 0) {
    enc.hazardTicks = (enc.hazardTicks ?? 1) - 1;
    if (enc.hazardDist === enc.distance && enc.hazardTicks % 10 === 0 && state.phase === 'combat') {
      const leaderMon = state.monsters[enc.leaderId];
      const isLava = leaderMon?.kind === 'lordMalok' || state.dungeonTheme === 'inferno';
      const dmg = Math.max(2, pct(state.hero.maxHp, 4));
      logBoss(
        state,
        'monsterHit',
        isLava ? `용암 균열: 피해 ${dmg} · 화상 (다른 거리로 이동하세요!)` : `지면 균열: 피해 ${dmg} (다른 거리로 이동하세요!)`,
        { target: 'hero', kind: 'hit', amount: dmg, label: isLava ? '용암 균열' : '지면 균열' },
      );
      hooks.hurtHero(dmg, isLava ? '용암 균열의 불길에 쓰러졌다' : '지면 균열에 휩쓸려 쓰러졌다');
      if (state.phase !== 'combat') return;
      if (isLava) hooks.burnHero();
      else hooks.slowHero();
    }
    if ((enc.hazardTicks ?? 0) <= 0) enc.hazardDist = 0;
  }

  const m = state.monsters[enc.leaderId];
  if (m === undefined || !isRealBoss(m) || !m.alive || m.boss === undefined) return;
  const b = m.boss;
  // 2인 레이드 중복 틱 차단: 같은 틱에 이미 보스 공유 기믹을 처리했으면 건너뛴다
  if (b.lastTick === state.tick) return;
  b.lastTick = state.tick;

  if (state.party !== null) {
    const raid = ensureRaidState(state, m);
    if (raid !== null && state.tick % 10 === 0) {
      const slots = raidActiveSlots(state, m.id);
      for (const s of slots) {
        const sEnc = s === state.me ? enc : state.party[s].encounter;
        const decayed = Math.floor(((raid.threat[s] ?? 0) * 97) / 100);
        const meleePresence = sEnc?.distance === 1 ? 3 : 0;
        raid.threat[s] = Math.max(1, decayed + meleePresence);
      }
    }
    syncRaidSnapshot(state, m, true);
  }

  if (m.kind === 'boneKing') {
    b.guardsAlive = countBossGuards(state, enc);
    if ((b.tripleSlashCd ?? 0) > 0) b.tripleSlashCd = (b.tripleSlashCd ?? 1) - 1;
  }
  if ((b.enrageTicks ?? 0) > 0) b.enrageTicks = (b.enrageTicks ?? 1) - 1;
  if ((b.vulnTicks ?? 0) > 0) b.vulnTicks = (b.vulnTicks ?? 1) - 1;

  // 백작 블라드: 참가자 중 출혈 중인 영웅마다 1초당 선혈 게이지 +4 + 2인 협동 기믹 「피의 낙인」
  if (m.kind === 'countVlad') {
    const slots = raidActiveSlots(state, m.id);
    if (state.tick % 10 === 0) {
      for (const s of slots) {
        const h = state.party !== null && s !== state.me ? state.party[s].hero : state.hero;
        const bleeding = (h.debuffs ?? []).some((d) => d.kind === 'bleed' && d.ticks > 0);
        if (bleeding) {
          b.bloodGauge = Math.min(VLAD_BLOOD_MAX, (b.bloodGauge ?? 0) + 4);
          if (b.bloodGauge >= VLAD_BLOOD_MAX) {
            triggerVladFrenzy(state, m);
            break;
          }
        }
      }
    }
    if (state.party !== null && b.raid !== undefined) {
      const raid = b.raid;
      if ((raid.bloodMarkCd ?? 0) > 0) raid.bloodMarkCd = (raid.bloodMarkCd ?? 1) - 1;
      if (raid.bloodMark !== undefined) {
        const bm = raid.bloodMark;
        if (slots.length < 2 || !slots.includes(bm.targetSlot)) {
          raid.bloodMark = undefined;
        } else {
          const tEnc = bm.targetSlot === state.me ? enc : state.party[bm.targetSlot].encounter;
          if (tEnc !== null && tEnc.distance === 3 && bm.distracted) {
            raid.bloodMark = undefined;
            raid.bloodMarkCd = VLAD_BLOOD_MARK_CD;
            b.bloodGauge = Math.max(0, (b.bloodGauge ?? 0) - 35);
            b.vulnTicks = VLAD_VULN_TICKS;
            broadcastRaidEvent(state, m.id, 'warn', '피의 낙인 협동 해제! 블라드 대무력화 + 실체화 취약 (4.5초간 피해 +30%)');
            hooks.damagePoise(m, 75, '피의 낙인 해제');
          } else {
            bm.ticks--;
            if (bm.ticks <= 0) {
              raid.bloodMark = undefined;
              raid.bloodMarkCd = VLAD_BLOOD_MARK_CD;
              const targetH = bm.targetSlot === state.me ? state.hero : state.party[bm.targetSlot].hero;
              const blast = Math.max(12, pct(targetH.maxHp, 18));
              const heal = Math.min(m.maxHp - m.hp, Math.max(1, pct(m.maxHp, 5)));
              m.hp += heal;
              b.bloodGauge = Math.min(VLAD_BLOOD_MAX, (b.bloodGauge ?? 0) + 30);
              broadcastRaidEvent(
                state,
                m.id,
                'warn',
                `피의 낙인 폭발! 피해 ${blast}${heal > 0 ? ` · 블라드 체력 +${heal}` : ''} · 선혈 +30`,
                heal > 0 ? { target: 'enemy', kind: 'heal', amount: heal, label: '피의 낙인' } : undefined,
              );
              hooks.hurtSlot(bm.targetSlot, blast, '피의 낙인 폭발로 쓰러졌다');
              hooks.bleedSlot(bm.targetSlot);
              if (b.bloodGauge >= VLAD_BLOOD_MAX) triggerVladFrenzy(state, m);
            }
          }
        }
      } else if (slots.length >= 2 && (raid.bloodMarkCd ?? 0) <= 0 && m.groggy === 0 && m.castingCheckId === -1 && m.hp * 100 <= m.maxHp * 85) {
        const alt = slots.find((s) => s !== raid.lastMarkSlot);
        const chosen = alt ?? raid.targetSlot;
        raid.bloodMark = { targetSlot: chosen, ticks: VLAD_BLOOD_MARK_TICKS, maxTicks: VLAD_BLOOD_MARK_TICKS, distracted: false };
        raid.lastMarkSlot = chosen;
        const who = state.party[chosen]?.name ?? '파티원';
        broadcastRaidEvent(state, m.id, 'warn', `피의 낙인 → ${who}님! (8초) 낙인은 거리 3 후퇴 · 동료는 거리 1 타격으로 해제!`);
      }
    }
  }

  // 지옥군주 말로크: 화상 중인 참가자마다 초당 업화 +5 · 2페이즈 주기적 용암 분출
  if (m.kind === 'lordMalok') {
    const slots = raidActiveSlots(state, m.id);
    if (state.tick % 10 === 0) {
      for (const s of slots) {
        const h = state.party !== null && s !== state.me ? state.party[s].hero : state.hero;
        const burning = (h.debuffs ?? []).some((d) => d.kind === 'burn' && d.ticks > 0);
        if (burning) {
          b.hellfireGauge = Math.min(MALOK_HELLFIRE_MAX, (b.hellfireGauge ?? 0) + 5);
          if (b.hellfireGauge >= MALOK_HELLFIRE_MAX) {
            triggerMalokInferno(state, enc, m);
            break;
          }
        }
      }
    }
    if (b.phase === 2 && state.turn === undefined) {
      if ((b.infernoEruptionCd ?? 0) > 0) {
        b.infernoEruptionCd = (b.infernoEruptionCd ?? 1) - 1;
      } else if (m.groggy === 0 && m.castingCheckId === -1) {
        b.infernoEruptionCd = MALOK_ERUPTION_CD;
        if (state.party !== null && slots.length > 0) {
          for (const s of slots) {
            const sEnc = s === state.me ? enc : state.party[s].encounter;
            if (sEnc !== null) {
              sEnc.hazardDist = sEnc.distance;
              sEnc.hazardTicks = MALOK_LAVA_HAZARD_TICKS;
            }
          }
        } else {
          enc.hazardDist = enc.distance;
          enc.hazardTicks = MALOK_LAVA_HAZARD_TICKS;
        }
        broadcastRaidEvent(state, m.id, 'warn', '심연 용암 분출! 발밑에 용암 균열 생성 (그 자리를 벗어나세요!)');
      }
    }
  }

  // 살덩이 골렘: 심장 재생 시전 중 (5초간 초당 최대 체력 4% 회복)
  if (m.kind === 'fleshGolem' && (b.regenTicks ?? 0) > 0) {
    b.regenTicks = (b.regenTicks ?? 1) - 1;
    if (b.regenTicks % 10 === 0 && m.hp < m.maxHp) {
      const healed = Math.min(m.maxHp - m.hp, Math.max(1, pct(m.maxHp, GOLEM_REGEN_HEAL_PCT)));
      if (healed > 0) {
        m.hp += healed;
        broadcastRaidEvent(state, m.id, 'info', `살덩이 골렘 심장 재생: 체력 +${healed}`, { target: 'enemy', kind: 'heal', amount: healed, label: '심장 재생' });
      }
    }
    if ((b.regenTicks ?? 0) <= 0) {
      b.regenBreak = 0;
      b.enrageTicks = VLAD_ENRAGE_TICKS;
      broadcastRaidEvent(state, m.id, 'warn', '살덩이 골렘 심장 재생 완료! 광폭화 (8초간 공격력 +25%)');
    }
  }

  // HP 50% 이하 2페이즈 진입 (진행 중인 스킬체크·그로기가 없을 때 깔끔하게 발동)
  // (턴제 던전은 bossStage.ts의 세 단계를 쓴다)
  if (state.turn === undefined && b.phase === 1 && m.hp * 100 <= m.maxHp * 50 && m.groggy === 0 && m.castingCheckId === -1) {
    if (m.kind === 'boneKing') {
      b.phase = 2;
      spawnBoneKingGuards(state, enc, m);
    } else if (m.kind === 'fleshGolem') {
      const isRaid = raidActiveSlots(state, m.id).length > 1;
      b.phase = 2;
      b.regenTicks = GOLEM_REGEN_TICKS;
      b.regenBreak = 0;
      b.regenBreakNeed = isRaid ? GOLEM_REGEN_BREAK_NEED_RAID : GOLEM_REGEN_BREAK_NEED;
      b.regenHitSlots = [];
      m.combatGauge = 0;
      broadcastRaidEvent(
        state,
        m.id,
        'warn',
        isRaid
          ? '살덩이 골렘 2페이즈! 협동 심장 재생 시전 (5초 내 두 사람 합공 차단 시 대형 폭발 + 게이지 +50%!)'
          : '살덩이 골렘 2페이즈! 심장 노출 · 재생 시전 (5초 내 무력화·시전 끊기·투척으로 차단!)',
      );
    } else if (m.kind === 'countVlad') {
      const slots = raidActiveSlots(state, m.id);
      const targetSlot = b.raid?.targetSlot ?? state.me;
      const targetEnc = state.party !== null && targetSlot !== state.me ? state.party[targetSlot].encounter : enc;
      if (targetEnc !== null && targetEnc.checks.length < CHECK_QUEUE_MAX) {
        b.phase = 2;
        m.combatGauge = 0;
        const def = defOf(state, m);
        const waveDmg = Math.max(24, pct(pct(def.atk, 210), bossDamageDealtPct(m)));
        for (const s of slots) {
          withPartySlot(state, s, () => {
            const sEnc = state.encounter;
            if (sEnc === null || sEnc.checks.length >= CHECK_QUEUE_MAX) return;
            const c = hooks.spawnCheck(sEnc, m, '적월의 핏빛 파도', 'multi', 24, waveDmg, 6, def.difficulty, 'bloodWave');
            if (s === targetSlot) m.castingCheckId = c.id;
          });
        }
        broadcastRaidEvent(state, m.id, 'warn', '백작 블라드 2페이즈! 적월 강림 · 번갈아 밀려오는 핏빛 파도 (모두 피하면 실체화 취약!)');
      }
    } else if (m.kind === 'lordMalok') {
      const slots = raidActiveSlots(state, m.id);
      const targetSlot = b.raid?.targetSlot ?? state.me;
      const targetEnc = state.party !== null && targetSlot !== state.me ? state.party[targetSlot].encounter : enc;
      if (targetEnc !== null && targetEnc.checks.length < CHECK_QUEUE_MAX) {
        b.phase = 2;
        b.infernoEruptionCd = MALOK_ERUPTION_CD;
        m.combatGauge = 0;
        const def = defOf(state, m);
        const erupDmg = Math.max(26, pct(pct(def.atk, 220), bossDamageDealtPct(m)));
        for (const s of slots) {
          withPartySlot(state, s, () => {
            const sEnc = state.encounter;
            if (sEnc === null || sEnc.checks.length >= CHECK_QUEUE_MAX) return;
            sEnc.hazardDist = sEnc.distance;
            sEnc.hazardTicks = MALOK_LAVA_HAZARD_TICKS;
            const c = hooks.spawnCheck(sEnc, m, '심연 업화 대폭발', 'multi', 24, erupDmg, 5, def.difficulty, 'hellEruption');
            if (s === targetSlot) m.castingCheckId = c.id;
          });
        }
        broadcastRaidEvent(state, m.id, 'warn', '지옥군주 말로크 2페이즈! 심연 업화 대폭발: 바닥이 번갈아 터진다 (매 턴 움직여 모두 피하면 갑각 대파손 · 과열 취약!)');
      }
    }
  }
}

export interface BossHitHooks {
  makeGroggy: (why: string, extraTicks?: number) => void;
  dealRecoil: (dmg: number, label: string) => void;
  damagePoise?: (amount: number, why: string) => void;
}

/** 플레이어 공격·무력화·시전 끊기·투척 적중 시 조건 연동형 보스 부위/시전/협동 기믹 처리 */
export function onBossHit(
  state: GameState,
  enc: Encounter,
  m: Monster,
  poise: number,
  opts: { fromThrow?: boolean; fromInterrupt?: boolean },
  hooks: BossHitHooks,
): void {
  if (!isRealBoss(m) || !m.alive || m.boss === undefined) return;
  const b = m.boss;

  // 백작 블라드 「피의 낙인」: 동료가 거리 1(근접)에서 블라드를 타격하면 시선 분산 완료
  if (m.kind === 'countVlad' && state.party !== null && b.raid?.bloodMark !== undefined) {
    const bm = b.raid.bloodMark;
    if (state.me !== bm.targetSlot && enc.distance === 1 && !bm.distracted) {
      bm.distracted = true;
      const tEnc = state.party[bm.targetSlot]?.encounter ?? null;
      if (tEnc !== null && tEnc.distance === 3) {
        b.raid.bloodMark = undefined;
        b.raid.bloodMarkCd = VLAD_BLOOD_MARK_CD;
        b.bloodGauge = Math.max(0, (b.bloodGauge ?? 0) - 35);
        b.vulnTicks = VLAD_VULN_TICKS;
        broadcastRaidEvent(state, m.id, 'warn', '피의 낙인 협동 해제! 블라드 대무력화 + 실체화 취약 (4.5초간 피해 +30%)');
        hooks.damagePoise?.(75, '피의 낙인 해제');
        if (!m.alive) return;
      } else {
        broadcastRaidEvent(state, m.id, 'party', '[협동] 시선 분산 완료! 낙인 대상이 거리 3으로 물러나면 즉시 해제!');
      }
    }
  }

  // 해골 왕: 왕의 대방패 (무력화 타격 누적 시 파괴)
  if (m.kind === 'boneKing' && b.partBroken !== true && (b.partHp ?? 0) > 0 && poise > 0) {
    b.partHp = Math.max(0, (b.partHp ?? 0) - poise);
    if (b.partHp <= 0) {
      b.partBroken = true;
      broadcastRaidEvent(state, m.id, 'warn', '왕의 대방패 파괴! 해골 왕 막기 확률 대폭 하락 + 그로기!');
      hooks.makeGroggy('대방패 파괴');
    }
  }

  // 지옥군주 말로크: 흑요석 화염 갑각 (무력화·투척·시전 끊기 누적 시 파괴 → 피해감소 소멸 + 취약 + 그로기)
  if (m.kind === 'lordMalok' && b.partBroken !== true && (b.partHp ?? 0) > 0) {
    const special = opts.fromThrow === true || opts.fromInterrupt === true;
    const partHit = special ? Math.max(25, poise) : poise;
    if (partHit > 0) {
      b.partHp = Math.max(0, (b.partHp ?? 0) - partHit);
      if (b.partHp <= 0) {
        b.partBroken = true;
        b.vulnTicks = MALOK_VULN_TICKS;
        broadcastRaidEvent(state, m.id, 'warn', '흑요석 화염 갑각 파괴! 말로크 피해 감소 해제 + 과열 취약 (5초간 피해 +30%) + 그로기!');
        hooks.makeGroggy('화염 갑각 파괴');
      }
    }
  }

  // 살덩이 골렘: 심장 재생 시전 중 (솔로: 투척/끊기 즉시 · 무력화 40 / 2인 협동: 합공 65 차단 시 보너스)
  if (m.kind === 'fleshGolem' && (b.regenTicks ?? 0) > 0) {
    const isRaid = isBossRaidShared(state, m);
    const hits = (b.regenHitSlots ??= []);
    if (!hits.includes(state.me)) hits.push(state.me);
    const special = opts.fromThrow === true || opts.fromInterrupt === true;
    const need = b.regenBreakNeed ?? (isRaid ? GOLEM_REGEN_BREAK_NEED_RAID : GOLEM_REGEN_BREAK_NEED);
    const instant = special && !isRaid;
    if (!instant) {
      const add = special ? 35 : poise > 0 ? poise : 8;
      b.regenBreak = Math.min(need, (b.regenBreak ?? 0) + add);
    }
    if (instant || (b.regenBreak ?? 0) >= need) {
      const coopBreak = isRaid && hits.length >= 2;
      b.regenTicks = 0;
      b.regenBreak = 0;
      b.regenHitSlots = [];
      const recoil = Math.max(1, pct(m.maxHp, coopBreak ? GOLEM_REGEN_RECOIL_COOP_PCT : GOLEM_REGEN_RECOIL_PCT));
      if (coopBreak && state.party !== null) {
        const slots = raidActiveSlots(state, m.id);
        for (const s of slots) {
          const h = s === state.me ? state.hero : state.party[s].hero;
          h.combatGauge = Math.min(GAUGE_MAX, h.combatGauge + pct(GAUGE_MAX, 50));
        }
      }
      broadcastRaidEvent(
        state,
        m.id,
        'warn',
        coopBreak
          ? `협동 재생 차단! 반동 폭발 ${recoil} + 초대형 그로기 + 전원 게이지 +50%!`
          : `살덩이 골렘 심장 재생 차단! 반동 폭발 ${recoil} + 그로기!`,
      );
      hooks.dealRecoil(recoil, coopBreak ? '협동 심장 폭발' : '심장 폭발');
      if (m.alive) hooks.makeGroggy(coopBreak ? '협동 재생 차단' : '재생 차단', coopBreak ? 15 : 0);
    }
  }
}

export interface BossCheckHooks {
  makeGroggy: (why: string, extraTicks?: number) => void;
  damagePoise: (amount: number, why: string) => void;
  killGuard: (guard: Monster) => void;
}

/** 스킬체크 판정 직후 보스 기믹 연동 (스왑 방패 파훼 · 근위병 지원 패링 격파 · 지면 균열 · 적월 파도 파훼) */
export function onBossCheckResolved(
  state: GameState,
  enc: Encounter,
  attacker: Monster,
  c: Check,
  grade: Grade,
  dmgTaken: number,
  evaded: boolean,
  hooks: BossCheckHooks,
): void {
  const leader = state.monsters[enc.leaderId];

  // 해골 왕 소환 근위병 지원 공격 패링: Perfect 즉시 격파 · Great 체력 50% 반사
  if (attacker.bossSummon === true && c.type === 'support' && attacker.alive && !evaded) {
    if (grade === 'perfect') {
      broadcastRaidEvent(state, enc.leaderId, 'warn', '지원 공격 완벽 반격! 해골 근위병 즉시 격파!');
      hooks.killGuard(attacker);
    } else if (grade === 'great') {
      const half = Math.max(1, pct(attacker.maxHp, 50));
      attacker.hp = Math.max(0, attacker.hp - half);
      logBoss(state, 'info', `근위병 지원 반격! 해골 근위병 체력 -${half}`);
      if (attacker.hp <= 0) hooks.killGuard(attacker);
    }
    if (leader !== undefined && leader.kind === 'boneKing' && leader.boss !== undefined) {
      leader.boss.guardsAlive = countBossGuards(state, enc);
    }
    return;
  }

  if (!isRealBoss(attacker) || attacker.boss === undefined || !attacker.alive) return;
  const b = attacker.boss;

  // 해골 왕: 왕의 3연 참격(3연속 슬링 패링) 완파 보상 (초대형 그로기 + 대방패 파쇄)
  if (attacker.kind === 'boneKing' && c.bossTag === 'tripleSlash' && !evaded) {
    if (grade === 'perfect') {
      if (b.partBroken !== true && (b.partHp ?? 0) > 0) {
        b.partHp = Math.max(0, (b.partHp ?? 0) - 60);
        if (b.partHp <= 0) b.partBroken = true;
      }
      broadcastRaidEvent(state, attacker.id, 'warn', '왕의 3연 참격을 모두 피했다! 오래 그로기!');
      hooks.makeGroggy('왕의 3연 참격 완파', 15);
    } else if (grade === 'great') {
      if (b.partBroken !== true && (b.partHp ?? 0) > 0) {
        b.partHp = Math.max(0, (b.partHp ?? 0) - 35);
        if (b.partHp <= 0) {
          b.partBroken = true;
          broadcastRaidEvent(state, attacker.id, 'warn', '3연 참격 반격으로 왕의 대방패 파괴! 그로기!');
          hooks.makeGroggy('대방패 파괴');
          return;
        }
      }
      logBoss(state, 'info', '왕의 3연 참격 반격! 해골 왕 무력화 크게 감소');
      hooks.damagePoise(45, '3연 참격 반격');
    }
  }

  // 해골 왕: 방패 밀치기(swap) 패링 시 대방패 크게 손상
  if (attacker.kind === 'boneKing' && c.type === 'swap' && b.partBroken !== true && (b.partHp ?? 0) > 0 && !evaded && grade !== 'miss') {
    const shDmg = grade === 'perfect' ? 42 : 28;
    b.partHp = Math.max(0, (b.partHp ?? 0) - shDmg);
    if (b.partHp <= 0) {
      b.partBroken = true;
      broadcastRaidEvent(state, attacker.id, 'warn', '방패 밀치기를 피해 왕의 대방패 파괴! 해골 왕 막기 확률 대폭 하락 + 그로기!');
      hooks.makeGroggy('대방패 파괴');
    } else {
      logBoss(state, 'info', `왕의 대방패 균열! (${b.partHp}/${b.partMaxHp ?? BONE_KING_SHIELD_MAX})`);
    }
  }

  // 살덩이 골렘: 대지 강타 피격 시 현재 거리 칸에 12초간 지면 균열 생성
  if (attacker.kind === 'fleshGolem' && c.name === '대지 강타' && !evaded && dmgTaken > 0) {
    enc.hazardDist = enc.distance;
    enc.hazardTicks = GOLEM_HAZARD_TICKS;
    logBoss(state, 'warn', `지면 균열 발생! 빨갛게 빛나는 칸을 벗어나세요`);
  }

  // 백작 블라드: 적월의 핏빛 파도 파훼 · 선혈 게이지 증감
  if (attacker.kind === 'countVlad') {
    if (c.bossTag === 'bloodWave' && (evaded || grade === 'perfect' || grade === 'great' || grade === 'good')) {
      const alreadyFresh = (b.vulnTicks ?? 0) >= VLAD_VULN_TICKS - 5;
      b.vulnTicks = VLAD_VULN_TICKS;
      b.bloodGauge = Math.max(0, (b.bloodGauge ?? 0) - 20);
      if (!alreadyFresh) {
        broadcastRaidEvent(state, attacker.id, 'warn', '적월의 핏빛 파도 파훼! 백작 블라드 실체화 (4초간 받는 피해 +30%)');
      }
    }
    if (!evaded && grade === 'perfect') {
      b.bloodGauge = Math.max(0, (b.bloodGauge ?? 0) - 12);
    } else if (dmgTaken > 0) {
      onVladDealDamage(state, attacker, dmgTaken);
    }
  }

  // 지옥군주 말로크: 심연 업화 대폭발 파훼 · 용암 파동 균열 생성 · 스왑 갑각 파쇄 · 업화 게이지 증감
  if (attacker.kind === 'lordMalok') {
    if (c.bossTag === 'hellEruption' && (evaded || grade === 'perfect' || grade === 'great' || grade === 'good')) {
      const alreadyFresh = (b.vulnTicks ?? 0) >= MALOK_VULN_TICKS - 5;
      b.vulnTicks = MALOK_VULN_TICKS;
      b.hellfireGauge = Math.max(0, (b.hellfireGauge ?? 0) - 30);
      if (b.partBroken !== true && (b.partHp ?? 0) > 0) {
        b.partHp = Math.max(0, (b.partHp ?? 0) - 45);
        if (b.partHp <= 0) {
          b.partBroken = true;
          broadcastRaidEvent(state, attacker.id, 'warn', '업화 대폭발 파훼로 흑요석 화염 갑각 파괴! 과열 취약 (5초 +30%) + 그로기!');
          hooks.makeGroggy('업화 대폭발 파훼');
          return;
        }
      }
      if (!alreadyFresh) {
        broadcastRaidEvent(state, attacker.id, 'warn', '심연 업화 대폭발 파훼! 말로크 과열 취약 (5초간 받는 피해 +30%) · 업화 -30');
      }
    }
    if (c.name === '용암 파동' && !evaded && dmgTaken > 0) {
      enc.hazardDist = enc.distance;
      enc.hazardTicks = MALOK_LAVA_HAZARD_TICKS;
      logBoss(state, 'warn', `용암 균열 발생! 붉게 끓는 칸을 벗어나세요`);
    }
    if (c.type === 'swap' && b.partBroken !== true && (b.partHp ?? 0) > 0 && !evaded && grade !== 'miss') {
      const shDmg = grade === 'perfect' ? 40 : 24;
      b.partHp = Math.max(0, (b.partHp ?? 0) - shDmg);
      if (b.partHp <= 0) {
        b.partBroken = true;
        b.vulnTicks = MALOK_VULN_TICKS;
        broadcastRaidEvent(state, attacker.id, 'warn', '파고들기를 피해 흑요석 화염 갑각 파괴! 과열 취약 (5초 +30%) + 그로기!');
        hooks.makeGroggy('화염 갑각 파괴');
      } else {
        logBoss(state, 'info', `흑요석 화염 갑각 균열! (${b.partHp}/${b.partMaxHp ?? MALOK_ARMOR_MAX})`);
      }
    }
    if (!evaded && grade === 'perfect') {
      b.hellfireGauge = Math.max(0, (b.hellfireGauge ?? 0) - 14);
    } else if (dmgTaken > 0) {
      onMalokDealDamage(state, enc, attacker, dmgTaken);
    }
  }
}

/** 보스 소환 근위병이 처치되면 모든 레이드 참가자의 followerIds·checks에서 제거한다 */
export function onBossGuardKilled(state: GameState, guard: Monster): void {
  if (guard.bossSummon !== true || state.party === null) return;
  for (let i = 0; i < state.party.length; i++) {
    const p = state.party[i];
    const enc = i === state.me ? state.encounter : p.encounter;
    if (enc === null) continue;
    enc.followerIds = enc.followerIds.filter((id) => id !== guard.id);
    enc.checks = enc.checks.filter((c) => c.monsterId !== guard.id);
  }
}

/**
 * 2.B안 개인 보상 분리 지급:
 * 2명 이상이 참여한 보스 레이드 처치 시, 기여·참가한 파티원 각자에게 개인 보스 전리품을 굴려
 * 가방(금화는 골드 주머니)으로 바로 지급하고 넘치는 아이템은 본인 발밑 개인 전리품에 내려놓는다.
 * 개인 보상을 분리 지급했으면 true (호출자는 공용 시체 생성을 건너뛴다).
 */
export function distributeRaidBossRewards(
  state: GameState,
  boss: Monster,
  killerSlot: number,
  finishAllyCombat: (bossId: number) => void,
): boolean {
  const P = state.party;
  if (P === null || !isRealBoss(boss)) return false;
  const set = new Set<number>([killerSlot]);
  for (const s of raidActiveSlots(state, boss.id)) set.add(s);
  for (const s of boss.boss?.raid?.contributors ?? []) set.add(s);
  const participants = [...set]
    .filter((s) => {
      const p = P[s];
      if (p === undefined || p.gone) return false;
      const ph = s === state.me ? state.phase : p.phase;
      return ph !== 'dead' && ph !== 'escaped';
    })
    .sort((a, b) => a - b);

  if (participants.length <= 1) return false;

  const def = defOf(state, boss);
  for (const s of participants) {
    withPartySlot(state, s, () => {
      if (s !== killerSlot) {
        state.kills[boss.kind] = (state.kills[boss.kind] ?? 0) + 1;
        state.hero.runXp = (state.hero.runXp ?? 0) + def.xp;
        logBoss(state, 'kill', `${def.name} 협동 처치${def.xp > 0 ? ` · 경험치 +${def.xp}` : ''}`);
        logBoss(state, 'warn', `보스 처치! ${def.name}`);
      }
      const loot = monsterLoot(state, boss);
      if (MATERIAL_IDS.length > 0) {
        const bonusMat = MATERIAL_IDS[(state.seed + boss.id + s) % MATERIAL_IDS.length];
        loot.push(makeItem(state, bonusMat, 'common', 1));
      }
      loot.push(makeItem(state, 'dungeonGold', 'common', RAID_BONUS_GOLD));
      let inBag = 0;
      let goldAdded = 0;
      const overflow: Item[] = [];
      for (const it of loot) {
        if (it.baseId === 'dungeonGold') {
          const before = stackCount(it);
          const res = addToBag(state, it);
          const got = before - (res === 'all' ? 0 : stackCount(it));
          goldAdded += got;
          if (res !== 'all' && stackCount(it) > 0) overflow.push(it);
        } else {
          const res = addToBag(state, it);
          if (res === 'all') inBag++;
          else if (res === 'some') {
            inBag++;
            overflow.push(it);
          } else {
            overflow.push(it);
          }
        }
      }
      if (overflow.length > 0) {
        const who = P[s]?.name ?? '파티원';
        createRemains(state, state.hero.x, state.hero.y, `${who}의 보스 전리품`, overflow);
      }
      const parts: string[] = [];
      if (inBag > 0) parts.push(`아이템 ${inBag}개`);
      if (goldAdded > 0) parts.push(`금화 +${goldAdded}G`);
      const head = parts.length > 0 ? `${parts.join(' · ')} 가방 지급` : '가방 가득 참';
      const tail = overflow.length > 0 ? ` · 넘친 ${overflow.length}개는 발밑 전리품` : '';
      logBoss(state, 'loot', `보스 개인 보상 (${def.name}): ${head}${tail} · 협동 보너스(+${RAID_BONUS_GOLD}G·재료)`);
      if (s !== killerSlot && state.phase === 'combat' && state.encounter?.leaderId === boss.id) {
        finishAllyCombat(boss.id);
      }
    });
  }
  return true;
}

/** 보스 처치 시 남은 소환 근위병 정리 및 모든 레이드 참가자의 지면 균열 해제 */
export function onBossKilled(state: GameState, enc: Encounter, m: Monster): void {
  if (!isRealBoss(m)) return;
  enc.hazardDist = 0;
  enc.hazardTicks = 0;
  if (state.party !== null) {
    for (let i = 0; i < state.party.length; i++) {
      const sEnc = i === state.me ? enc : state.party[i].encounter;
      if (sEnc !== null && sEnc.leaderId === m.id) {
        sEnc.hazardDist = 0;
        sEnc.hazardTicks = 0;
      }
    }
  }
  if (m.kind === 'boneKing') {
    const keep: number[] = [];
    for (const id of enc.followerIds) {
      const f = state.monsters[id];
      if (f !== undefined && f.bossSummon === true) {
        f.alive = false;
        f.hp = 0;
        f.engaged = -1;
        f.castingCheckId = -1;
        enc.checks = enc.checks.filter((c) => c.monsterId !== f.id);
        onBossGuardKilled(state, f);
      } else {
        keep.push(id);
      }
    }
    enc.followerIds = keep;
  }
  if (m.boss?.raid !== undefined) {
    m.boss.raid.slots = [];
    m.boss.raid.allies = [];
    m.boss.raid.bloodMark = undefined;
  }
}

/**
 * 파티원이 보스 레이드에서 이탈(후퇴·쓰러짐·사망·연결 끊김)할 때 호출.
 * 다른 파티원이 여전히 보스와 교전 중이면 true를 반환해 보스 상태(디버프·소환수·시전)를 유지한다.
 */
export function leaveBossRaid(state: GameState, enc: Encounter, m: Monster): boolean {
  if (state.party === null || !isRealBoss(m) || m.boss === undefined) return false;
  const remaining = raidActiveSlots(state, m.id).filter((s) => s !== state.me);
  const raid = m.boss.raid;
  if (raid !== undefined) {
    delete raid.threat[state.me];
    if (remaining.length < 2 || raid.bloodMark?.targetSlot === state.me) raid.bloodMark = undefined;
  }
  if (remaining.length === 0) {
    if (raid !== undefined) {
      raid.slots = [];
      raid.allies = [];
    }
    return false;
  }
  // 떠나는 슬롯의 시전 창이 보스 castingCheckId였다면 해제해 남은 파티원 턴이 막히지 않게 한다
  if (m.castingCheckId !== -1 && enc.checks.some((c) => c.id === m.castingCheckId)) {
    m.castingCheckId = -1;
  }
  if (raid !== undefined) {
    raid.slots = remaining;
    if (!remaining.includes(raid.targetSlot)) {
      let best = remaining[0];
      for (const s of remaining) if ((raid.threat[s] ?? 0) > (raid.threat[best] ?? 0)) best = s;
      raid.targetSlot = best;
    }
    m.engaged = raid.targetSlot;
    raid.allies = buildRaidAllies(state, remaining, raid);
  } else {
    m.engaged = remaining[0];
  }
  const leaver = state.party[state.me]?.name ?? '파티원';
  for (const s of remaining) {
    state.party[s].events.push({ type: 'party', text: `${leaver}님이 보스전에서 이탈했다 · 남은 파티원이 레이드를 계속한다` });
  }
  return true;
}

/** 파티 틱 종료 시점에 모든 활성 보스 레이드의 파티원 HP·거리·어그로 요약을 최신화한다 */
export function refreshBossRaids(state: GameState): void {
  if (state.party === null) return;
  for (const m of state.monsters) {
    if (!m.alive || !isRealBoss(m) || m.boss?.raid === undefined) continue;
    const slots = raidActiveSlots(state, m.id);
    if (slots.length === 0) {
      m.boss.raid.slots = [];
      m.boss.raid.allies = [];
      continue;
    }
    syncRaidSnapshot(state, m, false);
  }
}

/** 전투 이탈(후퇴·쓰러짐) 시 일시 보스 시전·소환 근위병 정리 (부위 파괴·페이즈는 유지) */
export function onBossRelease(m: Monster): void {
  if (m.bossSummon === true) {
    m.alive = false;
    m.hp = 0;
    m.engaged = -1;
    m.castingCheckId = -1;
    return;
  }
  if (m.boss !== undefined) {
    m.boss.regenTicks = 0;
    m.boss.regenBreak = 0;
    m.boss.regenHitSlots = undefined;
    m.boss.enrageTicks = 0;
    m.boss.vulnTicks = 0;
    m.boss.guardsAlive = 0;
    if (m.boss.raid !== undefined) m.boss.raid.bloodMark = undefined;
  }
}
