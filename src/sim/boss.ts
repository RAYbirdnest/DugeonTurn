// 보스전 전용 기믹 엔진 (1단계: 조건 연동형 부위 파괴 · HP 50% 2페이즈 · 보스 3종 특수 기믹).
// 순수 시뮬레이션 규칙(4.1)을 지키며 난수(state.rng / state.lootRng)를 전혀 호출하지 않는다.
import { CHECK_QUEUE_MAX } from './constants';
import { createMonster } from './dungeon';
import { defOf } from './monsters';
import type { CheckType, Grade } from './data';
import type { Check, CombatFx, Encounter, EventType, GameEvent, GameState, Monster } from './types';
import { pct } from './util';

export const BONE_KING_SHIELD_MAX = 100;
export const BONE_KING_SHIELD_GUARD_BONUS = 15;
export const BONE_KING_BROKEN_GUARD_PENALTY = 20;
export const BONE_KING_GUARD_REDUCE_PCT = 40;

export const GOLEM_HAZARD_TICKS = 120;
export const GOLEM_REGEN_TICKS = 50;
export const GOLEM_REGEN_BREAK_NEED = 40;
export const GOLEM_REGEN_HEAL_PCT = 4;
export const GOLEM_REGEN_RECOIL_PCT = 10;

export const VLAD_BLOOD_MAX = 100;
export const VLAD_ENRAGE_TICKS = 80;
export const VLAD_VULN_TICKS = 45;
export const VLAD_VULN_DMG_PCT = 130;
export const VLAD_LEECH_PCT = 50;
export const BOSS_ENRAGE_DMG_PCT = 125;
export const VLAD_ENRAGE_FILL_PCT = 120;

/** 보스 기믹 대상 여부 (추격자·결투장 고스트·네임드 제외) */
export function isRealBoss(m: Monster | undefined): m is Monster {
  if (m === undefined) return false;
  return m.kind === 'boneKing' || m.kind === 'fleshGolem' || m.kind === 'countVlad';
}

function logBoss(state: GameState, type: EventType, text: string, fx?: CombatFx): void {
  const ev: GameEvent = { type, text };
  if (fx !== undefined) ev.fx = fx;
  state.events.push(ev);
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
}

/** 보스 기믹에 따른 막기 확률 증감(%p) */
export function bossGuardBonus(m: Monster): number {
  if (m.kind !== 'boneKing' || m.boss === undefined) return 0;
  if (m.boss.partBroken === true) return -BONE_KING_BROKEN_GUARD_PENALTY;
  return (m.boss.partHp ?? 0) > 0 ? BONE_KING_SHIELD_GUARD_BONUS : 0;
}

/** 보스가 받는 피해 배율(%) — 해골 왕 근위병 보호(-40%) · 블라드 실체화 취약(+30%) */
export function bossDamageTakenPct(state: GameState, enc: Encounter, m: Monster): number {
  if (!isRealBoss(m) || m.boss === undefined) return 100;
  let mult = 100;
  if (m.kind === 'boneKing') {
    const guards = countBossGuards(state, enc);
    m.boss.guardsAlive = guards;
    if (guards > 0) mult = pct(mult, 100 - BONE_KING_GUARD_REDUCE_PCT);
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

function triggerVladFrenzy(state: GameState, m: Monster): void {
  if (m.boss === undefined || !m.alive) return;
  m.boss.bloodGauge = 0;
  m.boss.enrageTicks = VLAD_ENRAGE_TICKS;
  const heal = Math.min(m.maxHp - m.hp, Math.max(1, pct(m.maxHp, 6)));
  m.hp += heal;
  logBoss(
    state,
    'warn',
    `백작 블라드 선혈 폭주!${heal > 0 ? ` 체력 +${heal} ·` : ''} 8초간 공격력 +25% · 속도 +20%`,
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
      logBoss(state, 'info', `선혈 흡수: 백작 블라드 체력 +${healed}`, { target: 'enemy', kind: 'heal', amount: healed, label: '선혈 흡수' });
    }
  }
  if (m.boss.bloodGauge >= VLAD_BLOOD_MAX) triggerVladFrenzy(state, m);
}

function spawnBoneKingGuards(state: GameState, enc: Encounter, boss: Monster): void {
  const tier = state.difficulty === 'nightmare' ? 'elite' : 'normal';
  for (let k = 0; k < 2; k++) {
    const g = createMonster(state.monsters.length, 'skeletonWarrior', boss.x, boss.y, boss.roomId, tier);
    const scaledHp = Math.max(1, pct(g.maxHp, 65));
    g.hp = scaledHp;
    g.maxHp = scaledHp;
    g.roomSpawn = false;
    g.bossSummon = true;
    g.active = true;
    g.seen = true;
    g.engaged = state.me;
    g.combatGauge = k === 0 ? 450 : 150;
    state.monsters.push(g);
    enc.followerIds.push(g.id);
  }
  if (boss.boss !== undefined) boss.boss.guardsAlive = countBossGuards(state, enc);
  logBoss(state, 'warn', '해골 왕 2페이즈! 근위병 2기 소집 (생존 중 보스 피해 -40% · 지원 패링으로 격파)');
}

export interface BossTickHooks {
  hurtHero: (dmg: number, reason: string) => void;
  slowHero: () => void;
  spawnCheck: (m: Monster, name: string, type: CheckType, castTicks: number, damage: number, beats: number, difficulty: number, bossTag?: Check['bossTag']) => Check;
}

/** 전투 매 틱: 지면 균열 피해 · 보스 버프/재생 틱 · HP 50% 2페이즈 발동 */
export function tickBossCombat(state: GameState, enc: Encounter, hooks: BossTickHooks): void {
  if ((enc.hazardTicks ?? 0) > 0) {
    enc.hazardTicks = (enc.hazardTicks ?? 1) - 1;
    if (enc.hazardDist === enc.distance && enc.hazardTicks % 10 === 0 && state.phase === 'combat') {
      const dmg = Math.max(2, pct(state.hero.maxHp, 4));
      logBoss(state, 'monsterHit', `지면 균열: 피해 ${dmg} (다른 거리로 이동하세요!)`, { target: 'hero', kind: 'hit', amount: dmg, label: '지면 균열' });
      hooks.hurtHero(dmg, '지면 균열에 휩쓸려 쓰러졌다');
      if (state.phase !== 'combat') return;
      hooks.slowHero();
    }
    if ((enc.hazardTicks ?? 0) <= 0) enc.hazardDist = 0;
  }

  const m = state.monsters[enc.leaderId];
  if (!isRealBoss(m) || !m.alive || m.boss === undefined) return;
  const b = m.boss;

  if (m.kind === 'boneKing') b.guardsAlive = countBossGuards(state, enc);
  if ((b.enrageTicks ?? 0) > 0) b.enrageTicks = (b.enrageTicks ?? 1) - 1;
  if ((b.vulnTicks ?? 0) > 0) b.vulnTicks = (b.vulnTicks ?? 1) - 1;

  // 백작 블라드: 플레이어 출혈 틱마다 선혈 게이지 +4
  if (m.kind === 'countVlad' && state.tick % 10 === 0) {
    const bleeding = (state.hero.debuffs ?? []).some((d) => d.kind === 'bleed' && d.ticks > 0);
    if (bleeding) {
      b.bloodGauge = Math.min(VLAD_BLOOD_MAX, (b.bloodGauge ?? 0) + 4);
      if (b.bloodGauge >= VLAD_BLOOD_MAX) triggerVladFrenzy(state, m);
    }
  }

  // 살덩이 골렘: 심장 재생 시전 중 (5초간 초당 최대 체력 4% 회복)
  if (m.kind === 'fleshGolem' && (b.regenTicks ?? 0) > 0) {
    b.regenTicks = (b.regenTicks ?? 1) - 1;
    if (b.regenTicks % 10 === 0 && m.hp < m.maxHp) {
      const healed = Math.min(m.maxHp - m.hp, Math.max(1, pct(m.maxHp, GOLEM_REGEN_HEAL_PCT)));
      if (healed > 0) {
        m.hp += healed;
        logBoss(state, 'info', `살덩이 골렘 심장 재생: 체력 +${healed}`, { target: 'enemy', kind: 'heal', amount: healed, label: '심장 재생' });
      }
    }
    if ((b.regenTicks ?? 0) <= 0) {
      b.regenBreak = 0;
      b.enrageTicks = VLAD_ENRAGE_TICKS;
      logBoss(state, 'warn', '살덩이 골렘 심장 재생 완료! 광폭화 (8초간 공격력 +25%)');
    }
  }

  // HP 50% 이하 2페이즈 진입 (진행 중인 스킬체크·그로기가 없을 때 깔끔하게 발동)
  if (b.phase === 1 && m.hp * 100 <= m.maxHp * 50 && m.groggy === 0 && m.castingCheckId === -1) {
    if (m.kind === 'boneKing') {
      b.phase = 2;
      spawnBoneKingGuards(state, enc, m);
    } else if (m.kind === 'fleshGolem') {
      b.phase = 2;
      b.regenTicks = GOLEM_REGEN_TICKS;
      b.regenBreak = 0;
      b.regenBreakNeed = GOLEM_REGEN_BREAK_NEED;
      m.combatGauge = 0;
      logBoss(state, 'warn', '살덩이 골렘 2페이즈! 심장 노출 · 재생 시전 (5초 내 무력화·시전 끊기·투척으로 차단!)');
    } else if (m.kind === 'countVlad' && enc.checks.length < CHECK_QUEUE_MAX) {
      b.phase = 2;
      m.combatGauge = 0;
      const def = defOf(state, m);
      const waveDmg = Math.max(24, pct(pct(def.atk, 210), bossDamageDealtPct(m)));
      const c = hooks.spawnCheck(m, '적월의 핏빛 파도', 'multi', 24, waveDmg, 6, def.difficulty, 'bloodWave');
      m.castingCheckId = c.id;
      logBoss(state, 'warn', '백작 블라드 2페이즈! 적월 강림 · 6연타 핏빛 파도 (흘려내기 성공 시 실체화 취약!)');
    }
  }
}

export interface BossHitHooks {
  makeGroggy: (why: string) => void;
  dealRecoil: (dmg: number, label: string) => void;
}

/** 플레이어 공격·무력화·시전 끊기·투척 적중 시 조건 연동형 보스 부위/시전 처리 */
export function onBossHit(
  state: GameState,
  m: Monster,
  poise: number,
  opts: { fromThrow?: boolean; fromInterrupt?: boolean },
  hooks: BossHitHooks,
): void {
  if (!isRealBoss(m) || !m.alive || m.boss === undefined) return;
  const b = m.boss;

  // 해골 왕: 왕의 대방패 (무력화 타격 누적 시 파괴)
  if (m.kind === 'boneKing' && b.partBroken !== true && (b.partHp ?? 0) > 0 && poise > 0) {
    b.partHp = Math.max(0, (b.partHp ?? 0) - poise);
    if (b.partHp <= 0) {
      b.partBroken = true;
      logBoss(state, 'warn', '왕의 대방패 파괴! 해골 왕 막기 확률 대폭 하락 + 그로기!');
      hooks.makeGroggy('대방패 파괴');
    }
  }

  // 살덩이 골렘: 심장 재생 시전 중 (투척·시전 끊기 즉시 차단 / 무력화 40 누적 차단)
  if (m.kind === 'fleshGolem' && (b.regenTicks ?? 0) > 0) {
    const instant = opts.fromThrow === true || opts.fromInterrupt === true;
    const need = b.regenBreakNeed ?? GOLEM_REGEN_BREAK_NEED;
    if (!instant && poise > 0) b.regenBreak = Math.min(need, (b.regenBreak ?? 0) + poise);
    if (instant || (b.regenBreak ?? 0) >= need) {
      b.regenTicks = 0;
      b.regenBreak = 0;
      const recoil = Math.max(1, pct(m.maxHp, GOLEM_REGEN_RECOIL_PCT));
      logBoss(state, 'warn', `살덩이 골렘 심장 재생 차단! 반동 폭발 ${recoil} + 그로기!`);
      hooks.dealRecoil(recoil, '심장 폭발');
      if (m.alive) hooks.makeGroggy('재생 차단');
    }
  }
}

export interface BossCheckHooks {
  makeGroggy: (why: string) => void;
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
      logBoss(state, 'warn', '지원 공격 완벽 반격! 해골 근위병 즉시 격파!');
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

  // 해골 왕: 방패 밀치기(swap) 패링 시 대방패 크게 손상
  if (attacker.kind === 'boneKing' && c.type === 'swap' && b.partBroken !== true && (b.partHp ?? 0) > 0 && !evaded && grade !== 'miss') {
    const shDmg = grade === 'perfect' ? 42 : 28;
    b.partHp = Math.max(0, (b.partHp ?? 0) - shDmg);
    if (b.partHp <= 0) {
      b.partBroken = true;
      logBoss(state, 'warn', '스왑 패링으로 왕의 대방패 파괴! 해골 왕 막기 확률 대폭 하락 + 그로기!');
      hooks.makeGroggy('대방패 파괴');
    } else {
      logBoss(state, 'info', `왕의 대방패 균열! (${b.partHp}/${b.partMaxHp ?? BONE_KING_SHIELD_MAX})`);
    }
  }

  // 살덩이 골렘: 대지 강타 피격 시 현재 거리 칸에 12초간 지면 균열 생성
  if (attacker.kind === 'fleshGolem' && c.name === '대지 강타' && !evaded && dmgTaken > 0) {
    enc.hazardDist = enc.distance;
    enc.hazardTicks = GOLEM_HAZARD_TICKS;
    logBoss(state, 'warn', `지면 균열 발생! 거리 ${enc.distance} 위험 구역 (다른 거리로 이동하세요!)`);
  }

  // 백작 블라드: 적월의 핏빛 파도 파훼 · 선혈 게이지 증감
  if (attacker.kind === 'countVlad') {
    if (c.bossTag === 'bloodWave' && (evaded || grade === 'perfect' || grade === 'great' || grade === 'good')) {
      b.vulnTicks = VLAD_VULN_TICKS;
      b.bloodGauge = Math.max(0, (b.bloodGauge ?? 0) - 20);
      logBoss(state, 'warn', '적월의 핏빛 파도 파훼! 백작 블라드 실체화 (4.5초간 받는 피해 +30%)');
    }
    if (!evaded && grade === 'perfect') {
      b.bloodGauge = Math.max(0, (b.bloodGauge ?? 0) - 12);
    } else if (dmgTaken > 0) {
      onVladDealDamage(state, attacker, dmgTaken);
    }
  }
}

/** 보스 처치 시 남은 소환 근위병 정리 및 지면 균열 해제 */
export function onBossKilled(state: GameState, enc: Encounter, m: Monster): void {
  if (!isRealBoss(m)) return;
  enc.hazardDist = 0;
  enc.hazardTicks = 0;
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
      } else {
        keep.push(id);
      }
    }
    enc.followerIds = keep;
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
    m.boss.enrageTicks = 0;
    m.boss.vulnTicks = 0;
    m.boss.guardsAlive = 0;
  }
}
