// 보스전 전용 기믹 & 2인 협동 레이드 엔진
// · 1단계: 조건 연동형 부위 파괴 · HP 50% 2페이즈 · 보스 3종 특수 기믹
// · 2단계: 보스방 2인 협동 레이드 (체력·무력화·부위 공유 · 어그로 교대 · 2.B안 개인 보상 분리 지급)
// · 3단계: 해골 왕 3연속 슬링 패링 · 백작 블라드 협동 「피의 낙인」 · 골렘 협동 재생 차단 · 레이드 스케일링/보상 밸런스
// 순수 시뮬레이션 규칙(4.1)을 지키며 1인 플레이의 난수 호출 순서를 전혀 건드리지 않는다.
import { isoldeInDark } from './boss2';
import { createMonster } from './dungeon';
import type { CheckType, Grade } from './data';
import type { Check, CombatFx, Encounter, EventType, GameEvent, GameState, Monster } from './types';
import { pct } from './util';

export const BONE_KING_SHIELD_MAX = 100;
export const BONE_KING_SHIELD_GUARD_BONUS = 15;
export const BONE_KING_BROKEN_GUARD_PENALTY = 20;
export const BONE_KING_GUARD_REDUCE_PCT = 40;
export const BONE_KING_TRIPLE_SLASH_CD = 150;

export const GOLEM_HAZARD_TICKS = 120;
export const GOLEM_REGEN_BREAK_NEED = 40;
export const GOLEM_REGEN_HEAL_PCT = 4;
export const GOLEM_REGEN_RECOIL_PCT = 10;

export const VLAD_BLOOD_MAX = 100;
export const VLAD_ENRAGE_TICKS = 80;
export const VLAD_VULN_TICKS = 45;
export const VLAD_VULN_DMG_PCT = 130;
export const VLAD_LEECH_PCT = 50;
export const BOSS_ENRAGE_DMG_PCT = 125;

export const MALOK_ARMOR_MAX = 120;
export const MALOK_ARMOR_REDUCE_PCT = 25;
export const MALOK_HELLFIRE_MAX = 100;
export const MALOK_ENRAGE_TICKS = 80;
export const MALOK_VULN_TICKS = 50;
export const MALOK_LAVA_HAZARD_TICKS = 100;

/** 보스 기믹·협동 레이드 대상 여부 (추격자·결투장 고스트·네임드 제외) */
export function isRealBoss(m: Monster | undefined): boolean {
  if (m === undefined) return false;
  return m.kind === 'boneKing' || m.kind === 'fleshGolem' || m.kind === 'countVlad' || m.kind === 'lordMalok' || m.kind === 'duchessIsolde' || m.kind === 'warlordAskar';
}

function logBoss(state: GameState, type: EventType, text: string, fx?: CombatFx): void {
  const ev: GameEvent = { type, text };
  if (fx !== undefined) ev.fx = fx;
  state.events.push(ev);
}

/** 현재 보스 레이드에 살아 있는 상태로 참가 중인 모든 파티 슬롯 번호 (오름차순) */
export function raidActiveSlots(state: GameState, bossId: number): number[] {
  return state.phase === 'combat' && state.encounter?.leaderId === bossId ? [state.me] : [];
}

/** 레이드에 참가 중인 모든 파티원에게 같은 이벤트 전달 (현재 슬롯 포함, 중복 방지) */
export function broadcastRaidEvent(state: GameState, type: EventType, text: string, fx?: CombatFx): void {
  logBoss(state, type, text, fx);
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
      broadcastRaidEvent(state, 'info', `선혈 흡수: 백작 블라드 체력 +${healed}`, { target: 'enemy', kind: 'heal', amount: healed, label: '선혈 흡수' });
    }
  }
  if (m.boss.bloodGauge >= VLAD_BLOOD_MAX) triggerVladFrenzy(state, m);
}

function triggerMalokInferno(state: GameState, enc: Encounter, m: Monster): void {
  if (m.boss === undefined || !m.alive) return;
  m.boss.hellfireGauge = 0;
  m.boss.enrageTicks = MALOK_ENRAGE_TICKS;
  enc.hazardDist = enc.distance;
  enc.hazardTicks = MALOK_LAVA_HAZARD_TICKS;
  broadcastRaidEvent(
    state,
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
    if (!enc.followerIds.includes(g.id)) {
      enc.followerIds.push(g.id);
    }
  }
  if (boss.boss !== undefined) boss.boss.guardsAlive = countBossGuards(state, enc);
  broadcastRaidEvent(state, 'warn', '근위병 둘이 일어섰다! 살아 있는 동안 왕이 받는 피해 -40%');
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
      if (slots.length > 0) {
        const h = state.hero;
        const bleeding = (h.debuffs ?? []).some((d) => d.kind === 'bleed' && d.ticks > 0);
        if (bleeding) {
          b.bloodGauge = Math.min(VLAD_BLOOD_MAX, (b.bloodGauge ?? 0) + 4);
          if (b.bloodGauge >= VLAD_BLOOD_MAX) {
            triggerVladFrenzy(state, m);
          }
        }
      }
    }
  }

  // 지옥군주 말로크: 화상 중인 참가자마다 초당 업화 +5 · 2페이즈 주기적 용암 분출
  if (m.kind === 'lordMalok') {
    const slots = raidActiveSlots(state, m.id);
    if (state.tick % 10 === 0) {
      if (slots.length > 0) {
        const h = state.hero;
        const burning = (h.debuffs ?? []).some((d) => d.kind === 'burn' && d.ticks > 0);
        if (burning) {
          b.hellfireGauge = Math.min(MALOK_HELLFIRE_MAX, (b.hellfireGauge ?? 0) + 5);
          if (b.hellfireGauge >= MALOK_HELLFIRE_MAX) {
            triggerMalokInferno(state, enc, m);
          }
        }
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
        broadcastRaidEvent(state, 'info', `살덩이 골렘 심장 재생: 체력 +${healed}`, { target: 'enemy', kind: 'heal', amount: healed, label: '심장 재생' });
      }
    }
    if ((b.regenTicks ?? 0) <= 0) {
      b.regenBreak = 0;
      b.enrageTicks = VLAD_ENRAGE_TICKS;
      broadcastRaidEvent(state, 'warn', '살덩이 골렘 심장 재생 완료! 광폭화 (8초간 공격력 +25%)');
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
      broadcastRaidEvent(state, 'warn', '왕의 대방패 파괴! 해골 왕 막기 확률 대폭 하락 + 그로기!');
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
        broadcastRaidEvent(state, 'warn', '흑요석 화염 갑각 파괴! 말로크 피해 감소 해제 + 과열 취약 (5초간 피해 +30%) + 그로기!');
        hooks.makeGroggy('화염 갑각 파괴');
      }
    }
  }

  // 살덩이 골렘: 심장 재생 시전 중 (솔로: 투척/끊기 즉시 · 무력화 40 / 2인 협동: 합공 65 차단 시 보너스)
  if (m.kind === 'fleshGolem' && (b.regenTicks ?? 0) > 0) {
    const hits = (b.regenHitSlots ??= []);
    if (!hits.includes(state.me)) hits.push(state.me);
    const special = opts.fromThrow === true || opts.fromInterrupt === true;
    const need = b.regenBreakNeed ?? (GOLEM_REGEN_BREAK_NEED);
    const instant = special;
    if (!instant) {
      const add = special ? 35 : poise > 0 ? poise : 8;
      b.regenBreak = Math.min(need, (b.regenBreak ?? 0) + add);
    }
    if (instant || (b.regenBreak ?? 0) >= need) {
      b.regenTicks = 0;
      b.regenBreak = 0;
      b.regenHitSlots = [];
      const recoil = Math.max(1, pct(m.maxHp, GOLEM_REGEN_RECOIL_PCT));
      broadcastRaidEvent(
        state,
        'warn',
        `살덩이 골렘 심장 재생 차단! 반동 폭발 ${recoil} + 그로기!`,
      );
      hooks.dealRecoil(recoil, '심장 폭발');
      if (m.alive) hooks.makeGroggy('재생 차단', 0);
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
      broadcastRaidEvent(state, 'warn', '지원 공격 완벽 반격! 해골 근위병 즉시 격파!');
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
      broadcastRaidEvent(state, 'warn', '왕의 3연 참격을 모두 피했다! 오래 그로기!');
      hooks.makeGroggy('왕의 3연 참격 완파', 15);
    } else if (grade === 'great') {
      if (b.partBroken !== true && (b.partHp ?? 0) > 0) {
        b.partHp = Math.max(0, (b.partHp ?? 0) - 35);
        if (b.partHp <= 0) {
          b.partBroken = true;
          broadcastRaidEvent(state, 'warn', '3연 참격 반격으로 왕의 대방패 파괴! 그로기!');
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
      broadcastRaidEvent(state, 'warn', '방패 밀치기를 피해 왕의 대방패 파괴! 해골 왕 막기 확률 대폭 하락 + 그로기!');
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
        broadcastRaidEvent(state, 'warn', '적월의 핏빛 파도 파훼! 백작 블라드 실체화 (4초간 받는 피해 +30%)');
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
          broadcastRaidEvent(state, 'warn', '업화 대폭발 파훼로 흑요석 화염 갑각 파괴! 과열 취약 (5초 +30%) + 그로기!');
          hooks.makeGroggy('업화 대폭발 파훼');
          return;
        }
      }
      if (!alreadyFresh) {
        broadcastRaidEvent(state, 'warn', '심연 업화 대폭발 파훼! 말로크 과열 취약 (5초간 받는 피해 +30%) · 업화 -30');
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
        broadcastRaidEvent(state, 'warn', '파고들기를 피해 흑요석 화염 갑각 파괴! 과열 취약 (5초 +30%) + 그로기!');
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

/** 보스 처치 시 남은 소환 근위병 정리 및 모든 레이드 참가자의 지면 균열 해제 */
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
  if (m.boss?.raid !== undefined) {
    m.boss.raid.slots = [];
    m.boss.raid.allies = [];
    m.boss.raid.bloodMark = undefined;
  }
}

