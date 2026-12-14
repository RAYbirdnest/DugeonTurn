// 1:1 결투. 행동 게이지가 차면 플레이어가 직접 행동을 고른다(기본 공격·직업 스킬·무기 스킬·이동, 예약 불가).
// 거리·사거리 + 스킬체크(받아치기) + 반격·무력화·그로기(연타·난도질) + 무리(후위·증원). 후퇴로 떼어 낸 상대는 재정비 동안 다시 싸울 수 없다.
import { defOf, isStrong } from './monsters';
import {
  BACKSTEP_CD_TICKS,
  CHECK_AFTER_PAUSE_TICKS,
  CHECK_GAP_TICKS,
  CHECK_GRACE_TICKS,
  CHECK_QUEUE_MAX,
  FOLLOWER_DMG_PCT,
  FOLLOWER_FILL_PCT,
  FOLLOWER_RANGE,
  GAUGE_MAX,
  GROGGY_BARB_BASE_PCT,
  GROGGY_BARB_FORCE_BONUS_PCT,
  GROGGY_BARB_MAX_HITS,
  GROGGY_BARB_MIN_HITS,
  GROGGY_CRIT_PCT,
  GROGGY_MAGE_BASE_PCT,
  GROGGY_MAGE_RUNE_BONUS_PCT,
  GROGGY_RANGER_BASE_PCT,
  GROGGY_RANGER_BULLSEYE_BONUS_PCT,
  GROGGY_ROGUE_BASE_PCT,
  GROGGY_ROGUE_CENTER_BONUS_PCT,
  GROGGY_ROGUE_MAX_SPOTS,
  GROGGY_ROGUE_MIN_SPOTS,
  GROGGY_SLASH_MAX_HITS,
  GROGGY_SLASH_MIN_HITS,
  GROGGY_SLASH_POWER_PCT,
  GROGGY_SLASH_TICKS_PER_HIT,
  GROGGY_TICKS,
  GROGGY_WARRIOR_BASE_PCT,
  GROGGY_WARRIOR_CHARGE_BONUS_PCT,
  HERO_READY_ENEMY_SLOW_PCT,
  ITEM_CD_TICKS,
  LEADER_PATTERN_FREQ_PCT,
  MAGE_CAST_MAX_PCT,
  MAGE_CAST_MID_PCT,
  MAGE_CAST_MIN_PCT,
  MAGE_QUICK_CAST_PCT,
  MAX_DISTANCE,
  MULTI_BEAT_GAP_TICKS,
  RANGED_DIST_DMG_PCT,
  RANGER_AIM_MAX_PCT,
  RANGER_AIM_MID_PCT,
  RANGER_AIM_MIN_PCT,
  RANGER_QUICK_SHOT_PCT,
  REDUCTION_PCT,
  REGROUP_TICKS,
  REINFORCE_RANGE,
  RETREAT_CD_TICKS,
  RETREAT_IMMUNE_TICKS,
  RETREAT_STUN_TICKS,
  SPRINT_RESUME,
  SUPPORT_CAST_TICKS,
  SWAP_CD_TICKS,
  SWAP_SUCCESS_PCT,
  TICK_MS,
} from './constants';
import {
  CHECK_LABEL,
  CLASS_SKILL_LEVELS,
  CLASSES,
  DEBUFF_LABEL,
  DMG_COLOR,
  GRADE_LABEL,
  POISON_MAX_STACKS,
  SKILL_IDS,
  SKILLS,
  SLOW_PCT,
  WEAKEN_PCT,
  WEAPONS,
  skillCoef,
  skillCoefParts,
  skillDmgType,
  type CheckType,
  type DmgType,
  type ClassId,
  type DebuffKind,
  type DebuffSpec,
  type Grade,
  type ItemId,
  type SkillId,
  type WeaponDef,
} from './data';
import { addToBag, bagCount, consumeFromBag, createCorpse, dropItemHere } from './inventory';
import { addTrainXp } from './camp';
import { ITEM_BASES, THROW_STATS, itemTitle, makeItem, monsterLoot, rollItem } from './items';
import { rngNext, rngPercent } from './rng';
import type { Check, Cmd, CombatFx, Debuff, Encounter, EventType, GameEvent, GameState, Hero, HeroAction, Monster } from './types';
import { clamp, manhattan, pct } from './util';
import { stepWorldMonsters } from './world';

// ---- 공개 헬퍼 (UI도 사용) ----------------------------------------------------

/** 지금 든 무기. 무기 옵션 '물리 공격력 +N'이 기본 피해에 더해져 있다 */
export function currentWeapon(h: Hero): WeaponDef {
  const def = WEAPONS[h.weapons[h.weaponIdx]];
  const atk = h.weaponIdx === 0 ? (h.gear.atkMain ?? 0) : (h.gear.atkSub ?? 0);
  return atk > 0 ? { ...def, damage: def.damage + atk } : def;
}

/** 원거리 무기 거리별 피해 배율(%) [거리 1: 80% · 거리 2: 100% · 거리 3: 90%]. 근접 무기는 100% */
export function rangedDistPct(h: Hero, dist: number): number {
  if (!currentWeapon(h).ranged) return 100;
  const d = clamp(dist, 1, MAX_DISTANCE);
  const base = RANGED_DIST_DMG_PCT[d - 1] ?? 100;
  return d === 1 ? Math.min(100, base + (h.mods?.rangedClosePct ?? 0)) : base;
}

function powerBonusOf(h: Hero, dmgType: DmgType): number {
  return (dmgType === 'magic' ? h.derived.magicPowerPct : h.derived.powerPct) + (h.camp?.powerPct ?? 0);
}

/** 재주의 쿨타임 감소를 적용한 실제 쿨타임 */
export function effectiveCd(h: Hero, id: SkillId): number {
  return Math.max(1, pct(SKILLS[id].cd, 100 - h.derived.cdrPct));
}

/** 몬스터가 내 공격을 받아칠 확률 (재주·장비 코스트로 감소) */
export function effectiveGuard(state: GameState, m: Monster): number {
  return Math.max(0, defOf(state, m).guardPct - state.hero.derived.guardPierce);
}

/** 그로기 지속 시간(틱)과 직업 특색에 비례한 피니시 횟수(약점수·일격수·분쇄 타수) */
export function groggySlashCount(groggyTicks: number, classId?: ClassId): number {
  switch (classId) {
    case 'rogue':
      return clamp(Math.floor((groggyTicks + 4) / 6), GROGGY_ROGUE_MIN_SPOTS, GROGGY_ROGUE_MAX_SPOTS);
    case 'warrior':
      return clamp(Math.floor(groggyTicks / 24), 1, 2);
    case 'barbarian':
      return clamp(Math.floor((groggyTicks + 4) / 16), GROGGY_BARB_MIN_HITS, GROGGY_BARB_MAX_HITS);
    case 'ranger':
    case 'mage':
      return clamp(Math.floor(groggyTicks / 22), 1, 2);
    default:
      return clamp(Math.floor((groggyTicks + 2) / GROGGY_SLASH_TICKS_PER_HIT), GROGGY_SLASH_MIN_HITS, GROGGY_SLASH_MAX_HITS);
  }
}

/** 도적 그로기 약점 원 좌표(-100..100)를 기존 rng를 건드리지 않고 결정적으로 배치한다 */
function makeGroggySpots(seed: number, monsterId: number, tick: number, count: number): { x: number; y: number; hit: boolean }[] {
  let h = (seed ^ Math.imul(monsterId + 1, 2654435761) ^ Math.imul(tick + 17, 1597334677)) >>> 0;
  const next = (): number => {
    h = (Math.imul(h ^ (h >>> 15), 2246822519) + 3266489917) >>> 0;
    return h % 1000;
  };
  const out: { x: number; y: number; hit: boolean }[] = [];
  for (let i = 0; i < count; i++) {
    let bx = 0;
    let by = 0;
    let bestMinD2 = -1;
    // 서로 겹치지 않게 여러 후보 중 가장 떨어진 자리를 고른다
    for (let tries = 0; tries < 18; tries++) {
      const cx = -62 + Math.floor((next() * 124) / 1000);
      const cy = -72 + Math.floor((next() * 124) / 1000);
      let minD2 = 999999;
      for (const p of out) {
        const dx = cx - p.x;
        const dy = cy - p.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < minD2) minD2 = d2;
      }
      if (minD2 >= 36 * 36) {
        bx = cx;
        by = cy;
        break;
      }
      if (minD2 > bestMinD2) {
        bestMinD2 = minD2;
        bx = cx;
        by = cy;
      }
    }
    out.push({ x: bx, y: by, hit: false });
  }
  return out;
}

export interface ActionInfo {
  /** 버튼에 쓸 이름 */
  label: string;
  /** 지금 누르면 실행되는지 (게이지와 별개: 쿨타임·사거리) */
  ok: boolean;
  /** 못 쓰는 이유나 덧붙일 말 */
  note: string;
  /** 덧붙일 말의 색 (물리 붉은색 · 마법 파란색 · 회복 초록) */
  color?: string;
}

/** 행동 게이지가 가득 차서 행동을 기다리는 중인지 */
export function heroReady(h: Hero): boolean {
  return h.combatGauge >= GAUGE_MAX;
}

/** 적 다음 행동 예고 (B안): 행동 게이지 50% 이상일 때 monsterAct와 같은 조건으로 예측한다 (난수 미사용) */
export interface EnemyIntent {
  kind: 'skill' | 'basic' | 'move';
  label: string;
  check?: CheckType;
}

export function nextMonsterIntent(state: GameState, enc: Encounter, m: Monster): EnemyIntent | null {
  if (!m.alive || m.groggy > 0 || m.castingCheckId !== -1) return null;
  if (m.combatGauge < GAUGE_MAX / 2) return null;
  const def = defOf(state, m);
  const d = enc.distance;
  if (enc.checks.length < CHECK_QUEUE_MAX) {
    for (let i = 0; i < def.skills.length; i++) {
      const sk = def.skills[i];
      if (m.skillCds[i] === 0 && d >= sk.minRange && d <= sk.maxRange) {
        return { kind: 'skill', label: sk.name, check: sk.check };
      }
    }
  }
  if (d < def.minRange && m.backstepCd === 0) return { kind: 'move', label: '거리 벌리기' };
  if (d > def.maxRange) return { kind: 'move', label: '다가오기' };
  return { kind: 'basic', label: '기본 공격' };
}

/** 스킬체크 진행 중이거나 판정 직후 짧은 여운 중인지 (이 동안 나와 적의 행동 게이지 충전을 멈춘다) */
export function isCheckPausing(enc: Encounter): boolean {
  return (enc.pauseTicks ?? 0) > 0 || enc.checks.some((c) => c.grade === null);
}

/** 전투 행동 4가지 + 공통 이동의 지금 상태 (화면 버튼과 sim이 같은 규칙을 쓴다) */
export function heroActionInfo(state: GameState, enc: Encounter): Record<HeroAction, ActionInfo> {
  const h = state.hero;
  const w = currentWeapon(h);
  const d = enc.distance;
  const skill = (id: SkillId, cls: boolean): ActionInfo => {
    const s = SKILLS[id];
    const outOfRange = d < s.minRange || d > s.maxRange;
    if (h.skillCds[id] > 0) {
      const price = cls ? (h.mods?.bloodPricePct ?? 0) : 0;
      if (price > 0 && !outOfRange) return { label: s.name, ok: true, note: `체력 -${Math.max(1, pct(h.maxHp, price))}` };
      return { label: s.name, ok: false, note: `${((h.skillCds[id] * TICK_MS) / 1000).toFixed(1)}초` };
    }
    if (outOfRange) return { label: s.name, ok: false, note: `거리 ${s.minRange}~${s.maxRange}만` };
    const est = s.noHit === true ? '' : ` · ${skillDamage(h, id, d)}`;
    const parts = skillCoefParts(id);
    return { label: s.name, ok: true, note: `${skillCoef(id)}${est}`, color: parts[0]?.color };
  };
  const cs = h.classSkills ?? [CLASSES[h.classId].classSkill];
  const classSkill2: ActionInfo =
    cs[1] !== undefined ? skill(cs[1], true) : { label: '빈 칸', ok: false, note: `직업 스킬 2 (Lv ${CLASS_SKILL_LEVELS[1]}~)` };
  const distMult = w.ranged ? rangedDistPct(h, d) : 100;
  const isMagic = w.dmgType === 'magic';
  const basic: ActionInfo =
    d > w.maxRange
      ? { label: '다가가기', ok: true, note: `사거리 밖 (${w.minRange}~${w.maxRange})` }
      : h.classId === 'ranger' && w.ranged
        ? { label: '빠른 속사', ok: true, note: `과녁 클릭 · Q ${pct(basicDamage(h, d), RANGER_QUICK_SHOT_PCT)}`, color: DMG_COLOR.phys }
        : h.classId === 'mage' && isMagic
          ? { label: '비전탄', ok: true, note: `룬 ─ · 빠른 ${pct(basicDamage(h, d), MAGE_QUICK_CAST_PCT)}`, color: DMG_COLOR.magic }
          : { label: '기본 공격', ok: true, note: `${isMagic ? '마법' : '물리'} ${distMult}% · ${basicDamage(h, d)}`, color: isMagic ? DMG_COLOR.magic : DMG_COLOR.phys };
  const approach: ActionInfo = { label: '다가가기', ok: d > 1, note: d > 1 ? '거리 -1' : '이미 근접' };
  const retreatStep: ActionInfo =
    h.backstepCd > 0
      ? { label: '물러나기', ok: false, note: `${((h.backstepCd * TICK_MS) / 1000).toFixed(1)}초` }
      : { label: '물러나기', ok: d < MAX_DISTANCE, note: d < MAX_DISTANCE ? '거리 +1' : '이미 원거리' };
  const move: ActionInfo = w.ranged ? retreatStep : approach;
  return { basic, classSkill: skill(cs[0] ?? CLASSES[h.classId].classSkill, true), classSkill2, weaponSkill: skill(w.skill, false), approach, retreatStep, move };
}

/** 스킬 한 번의 예상 피해 (막힘·치명타 제외, 여러 번 치면 한 번 피해) */
export function skillDamage(h: Hero, id: SkillId, dist?: number): number {
  const s = SKILLS[id];
  const distMult = dist !== undefined && currentWeapon(h).ranged ? rangedDistPct(h, dist) : 100;
  return Math.max(1, pct(pct(pct(currentWeapon(h).damage, s.powerPct), distMult), 100 + powerBonusOf(h, skillDmgType(id))));
}

/** 기본 공격의 예상 피해 */
export function basicDamage(h: Hero, dist?: number): number {
  const w = currentWeapon(h);
  const distMult = dist !== undefined && w.ranged ? rangedDistPct(h, dist) : 100;
  return Math.max(1, pct(pct(w.damage, distMult), 100 + powerBonusOf(h, w.dmgType ?? 'phys')));
}

export function retreatChance(state: GameState, enc: Encounter): number {
  const h0 = state.hero;
  // 퍽 '연막탄': 전투마다 한 번 반드시 성공
  if ((h0.mods?.smokeBomb ?? 0) > 0 && !(h0.once ?? []).includes('smoke')) return 100;
  const leader = state.monsters[enc.leaderId];
  const heroFill = state.hero.derived.moveFill;
  const monFill = defOf(state, leader).moveFill;
  const chance = 40 + (enc.distance - 1) * 15 + Math.trunc(((heroFill - monFill) * 50) / monFill) + state.hero.gear.retreatPct;
  return clamp(chance, 10, 90);
}

export function tickHeroCooldowns(h: Hero): void {
  // 스테미너는 민첩에 따라 늘 차오른다. 바닥났으면 일정량 찰 때까지 숨을 고른다
  h.stamina = Math.min(h.derived.staminaMax, h.stamina + h.derived.staminaRegen);
  if (h.winded && h.stamina >= SPRINT_RESUME) h.winded = false;
  for (const id of SKILL_IDS) if (h.skillCds[id] > 0) h.skillCds[id]--;
  if (h.swapCd > 0) h.swapCd--;
  if (h.itemCd > 0) h.itemCd--;
  if (h.retreatCd > 0) h.retreatCd--;
  if (h.backstepCd > 0) h.backstepCd--;
}

// ---- 디버프 -----------------------------------------------------------------

export function hasDebuff(list: readonly Debuff[] | undefined, kind: DebuffKind): boolean {
  return (list ?? []).some((d) => d.kind === kind && d.ticks > 0);
}

/**
 * 디버프를 건다. 지속은 durPct만큼 늘거나 준다 (내가 거는 것: +옵션·의지 / 받는 것: -옵션·의지).
 * 같은 종류가 있으면 남은 시간은 긴 쪽, 세기는 큰 쪽. 독은 최대 3중첩
 */
export function applyDebuff(list: Debuff[], spec: DebuffSpec, durPct: number, stacks = 1, maxStacks = POISON_MAX_STACKS): Debuff {
  const ticks = Math.max(5, Math.floor((spec.ticks * (100 + durPct)) / 100));
  const cur = list.find((d) => d.kind === spec.kind);
  if (cur !== undefined) {
    cur.ticks = Math.max(cur.ticks, ticks);
    cur.power = Math.max(cur.power, spec.power);
    if (spec.kind === 'poison') cur.stacks = Math.min(maxStacks, cur.stacks + stacks);
    return cur;
  }
  const d: Debuff = { kind: spec.kind, ticks, power: spec.power, stacks: spec.kind === 'poison' ? Math.min(maxStacks, stacks) : 1 };
  list.push(d);
  return d;
}

/** 1초마다 들어가는 지속 피해 (출혈·독). 끝난 디버프는 지운다 */
function tickDebuffs(list: Debuff[], onDot: (kind: DebuffKind, dmg: number) => void): Debuff[] {
  for (const d of list) {
    d.ticks--;
    if ((d.kind === 'bleed' || d.kind === 'poison' || d.kind === 'pain' || d.kind === 'burn') && d.ticks >= 0 && d.ticks % 10 === 0) onDot(d.kind, Math.max(1, d.power * (d.kind === 'poison' ? d.stacks : 1)));
  }
  return list.filter((d) => d.ticks > 0);
}

/** 영웅 디버프 1틱 (탐험·전투 공통). 지속 피해로 쓰러질 수 있다 */
export function tickHeroDebuffs(state: GameState): void {
  const h = state.hero;
  if ((h.debuffs ?? []).length === 0) return;
  h.debuffs = tickDebuffs(h.debuffs, (kind, dmg) => {
    if (state.phase !== 'explore' && state.phase !== 'combat') return;
    log(state, 'heroHit', `${DEBUFF_LABEL[kind]}: 피해 ${dmg}`, { fx: { target: 'hero', kind: 'hit', amount: dmg, label: DEBUFF_LABEL[kind] } });
    hurtHero(state, dmg, `${DEBUFF_LABEL[kind]}으로 쓰러졌다`);
  });
}

/** 내가 상대에게 거는 디버프 (살아 있을 때만). 퍽 '독의 대가'면 독이 5중첩까지 */
function debuffMonster(state: GameState, m: Monster, spec: DebuffSpec, stacks = 1): void {
  if (!m.alive) return;
  m.debuffs ??= [];
  const maxStacks = (state.hero.mods?.venomMaster ?? 0) > 0 ? 5 : POISON_MAX_STACKS;
  const d = applyDebuff(m.debuffs, spec, state.hero.gear.debuffDurPct ?? 0, stacks, maxStacks);
  const tail = d.kind === 'poison' ? ` ${d.stacks}중첩` : '';
  log(state, 'info', `${defOf(state, m).name}: ${DEBUFF_LABEL[d.kind]}${tail} ${((d.ticks * TICK_MS) / 1000).toFixed(1)}초`);
}

/** 몬스터가 영웅에게 거는 디버프 (퍽 '굳건함': 둔화·약화 무시) */
function debuffHero(state: GameState, spec: DebuffSpec): void {
  const h = state.hero;
  if ((spec.kind === 'slow' || spec.kind === 'weaken') && (h.mods?.steadfast ?? 0) > 0) {
    log(state, 'info', `굳건함: ${DEBUFF_LABEL[spec.kind]}에 걸리지 않았다`);
    return;
  }
  h.debuffs ??= [];
  const dd = applyDebuff(h.debuffs, spec, -(h.gear.debuffResPct ?? 0));
  log(state, 'info', `${DEBUFF_LABEL[dd.kind]}에 걸렸다 (${((dd.ticks * TICK_MS) / 1000).toFixed(1)}초)`);
}

/**
 * 전투에서 맞는 피해 (몬스터 공격·스킬). 퍽 '고통 무시'면 일부를 5초에 걸쳐 나눠 받는다.
 * 그 뒤 체력이 낮아지면 발동하는 퍽(두 번째 숨결·광전사·수호의 맹세)을 확인한다
 */
function takeHit(state: GameState, dmg: number): void {
  const h = state.hero;
  if ((h.shield ?? 0) > 0 && dmg > 0) {
    const absorbed = Math.min(h.shield ?? 0, dmg);
    h.shield = (h.shield ?? 0) - absorbed;
    dmg -= absorbed;
    log(state, 'info', `마력 보호막이 피해 ${absorbed} 흡수${(h.shield ?? 0) > 0 ? ` (남음 ${h.shield})` : ' (소멸)'}`);
    if (dmg <= 0) return;
  }
  const split = h.mods?.painSplitPct ?? 0;
  let now = dmg;
  if (split > 0 && dmg >= 2) {
    const later = pct(dmg, split);
    now = dmg - later;
    h.debuffs ??= [];
    const cur = h.debuffs.find((d) => d.kind === 'pain');
    const left = cur === undefined ? 0 : cur.power * Math.ceil(cur.ticks / 10);
    const total = left + later;
    const pain: Debuff = { kind: 'pain', ticks: 50, power: Math.max(1, Math.ceil(total / 5)), stacks: 1 };
    h.debuffs = [...h.debuffs.filter((d) => d.kind !== 'pain'), pain];
  }
  hurtHero(state, now);
}

/** 체력이 낮아질 때 발동하는 퍽 (전투마다 한 번씩) */
function lowHpPerks(state: GameState): void {
  const h = state.hero;
  const m = h.mods;
  if (m === undefined || h.hp <= 0 || !inCombat(state)) return;
  h.once ??= [];
  if (m.secondWindPct > 0 && h.hp * 100 < h.maxHp * 30 && !h.once.includes('secondWind')) {
    h.once.push('secondWind');
    const amt = Math.max(1, pct(h.maxHp, m.secondWindPct));
    h.hp = Math.min(h.maxHp, h.hp + amt);
    log(state, 'perk', `두 번째 숨결! 체력 +${amt}`, { fx: { target: 'hero', kind: 'heal', amount: amt, label: '두 번째 숨결' } });
  }
  if (m.berserk > 0 && h.hp * 100 < h.maxHp * 50 && !h.once.includes('berserk')) {
    h.once.push('berserk');
    h.combatGauge = GAUGE_MAX;
    log(state, 'perk', '광전사! 행동 게이지가 가득 찼다');
  }
  if (m.oathPct > 0 && h.hp * 100 < h.maxHp * 50 && !h.once.includes('oath')) {
    h.once.push('oath');
    log(state, 'perk', `수호의 맹세! 이번 전투 동안 받는 피해 -${m.oathPct}%`);
  }
}

/** 그로기 상태를 연다: 직업 특색과 그로기 시간에 비례해 약점수·타격수·피해를 준비한다 */
function enterGroggy(state: GameState, enc: Encounter, m: Monster, prefix?: string): void {
  m.poise = 0;
  m.groggy = GROGGY_TICKS + (state.hero.mods?.groggyTicks ?? 0);
  m.groggyTotal = m.groggy;
  const cls = state.hero.classId;
  const hits = groggySlashCount(m.groggy, cls);
  m.groggyHitsMax = hits;
  m.groggyHitsLeft = hits;
  m.groggySpots = cls === 'rogue' ? makeGroggySpots(state.seed, m.id, state.tick, hits) : undefined;
  m.combatGauge = 0;
  cancelChecks(enc, m);
  // QA 7차: 선두가 그로기에 들어가면 후위 몬스터의 진행 중인 지원 공격도 모두 취소한다
  if (m.id === enc.leaderId) {
    for (const fid of enc.followerIds) cancelChecks(enc, state.monsters[fid]);
  }
  const head = prefix !== undefined ? `${prefix}: ${defOf(state, m).name}` : defOf(state, m).name;
  const tag =
    cls === 'rogue'
      ? `약점 ${hits}곳 노출`
      : cls === 'warrior'
        ? `승리의 일격 ${hits}회 가능`
        : cls === 'barbarian'
          ? `두개골 분쇄 ${hits}타 가능`
          : cls === 'ranger'
            ? `심장 관통 ${hits}발 가능`
            : cls === 'mage'
              ? `비전 붕괴 ${hits}회 가능`
              : `난도질 ${hits}타 가능`;
  log(state, 'groggy', `${head} 그로기! ${((m.groggy * TICK_MS) / 1000).toFixed(1)}초 · ${tag}`);
  onGroggy(state, enc);
}

/** 상대를 바로 그로기에 빠뜨린다 (분쇄) */
function makeGroggy(state: GameState, enc: Encounter, m: Monster, why: string): void {
  if (!m.alive || m.groggy > 0) return;
  enterGroggy(state, enc, m, why);
}

/** 퍽 '전장의 지배자': 그로기를 만들면 무리 전체의 행동 게이지 0 · 시전 취소 */
function onGroggy(state: GameState, enc: Encounter): void {
  if ((state.hero.mods?.warlord ?? 0) === 0) return;
  for (const id of [enc.leaderId, ...enc.followerIds]) {
    const x = state.monsters[id];
    if (!x.alive) continue;
    x.combatGauge = 0;
    cancelChecks(enc, x);
  }
  log(state, 'perk', '전장의 지배자! 무리 전체가 움찔했다');
}

/** 게이지 충전량: 둔화면 -30% */
function slowed(fill: number, list: readonly Debuff[] | undefined): number {
  return hasDebuff(list, 'slow') ? Math.max(1, pct(fill, 100 - SLOW_PCT)) : fill;
}

/** 주는 피해: 약화면 -25% */
function weakened(dmg: number, list: readonly Debuff[] | undefined): number {
  return hasDebuff(list, 'weaken') ? Math.max(1, pct(dmg, 100 - WEAKEN_PCT)) : dmg;
}

export { slowed as slowedFill };

// ---- 조우 ------------------------------------------------------------------

export function startEncounter(state: GameState, leader: Monster, tileDistance: number, ambushIn: boolean): void {
  const h = state.hero;
  // 퍽: 기습당하지 않는다
  const ambush = ambushIn && (h.mods?.ambushImmune ?? 0) === 0;
  const followers = state.monsters
    .filter((m) => m.alive && m.active && m.regroup === 0 && m.id !== leader.id && (m.engaged < 0 || m.engaged === state.me) && manhattan(m.x, m.y, h.x, h.y) <= FOLLOWER_RANGE)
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
    pauseTicks: 0,
  };
  for (const m of [leader, ...followers]) {
    m.combatGauge = 0;
    m.castingCheckId = -1;
    m.engaged = state.me;
  }
  // 원거리 무기는 선공권 (기습당하면 몬스터가 선공). 퍽 '선수 필승'도 선공권
  // 퍽 '그림자 걸음': 달리다가 조우하면 먼저 행동한다
  const sprintFirst = (h.mods?.sprintStealth ?? 0) > 0 && h.sprint && !h.winded;
  const firstStrike = !ambush && (currentWeapon(h).ranged || (h.mods?.firstStrike ?? 0) > 0 || sprintFirst);
  h.combatGauge = firstStrike ? GAUGE_MAX : 0;
  h.openerReady = true;
  h.once = [];
  h.nextCrit = false;
  h.shield = 0;
  if (ambush) leader.combatGauge = GAUGE_MAX;
  const tail = followers.length > 0 ? ` + 후위 ${followers.length}` : '';
  const how = ambush ? '기습당했다! 몬스터 선공' : firstStrike ? '선공권: 바로 행동할 수 있다' : '대치';
  log(state, 'encounter', `조우: ${defOf(state, leader).name}${tail} · 거리 ${distance} · ${how}`);
  encounterPerks(state, state.encounter, leader);
}

/** 조우하는 순간 발동하는 퍽: 전투 함성 · 야만의 포효 · 도전자 */
function encounterPerks(state: GameState, enc: Encounter, leader: Monster): void {
  const h = state.hero;
  const m = h.mods;
  if (m === undefined || state.rival !== null) return;
  if (m.warCry > 0) {
    debuffMonster(state, leader, { kind: 'weaken', ticks: 50, power: 0 });
    log(state, 'perk', `전투 함성! ${defOf(state, leader).name} 약화`);
  }
  if (m.roarPct > 0 && enc.followerIds.length > 0) {
    const fled: string[] = [];
    for (const id of [...enc.followerIds]) {
      const f = state.monsters[id];
      if (isStrong(state, f) || rngPercent(state) >= m.roarPct) continue;
      // 겁먹고 달아난다: 재정비 (쫓아오지도, 다시 싸우지도 않는다)
      f.engaged = -1;
      f.castingCheckId = -1;
      f.stun = RETREAT_STUN_TICKS;
      f.regroup = REGROUP_TICKS;
      f.moveGauge = 0;
      enc.followerIds = enc.followerIds.filter((x) => x !== id);
      fled.push(defOf(state, f).name);
    }
    log(state, 'perk', fled.length > 0 ? `야만의 포효! ${fled.join('·')}이(가) 겁먹고 달아났다` : '야만의 포효! (아무도 달아나지 않았다)');
  }
  if (m.challengerPct > 0 && isStrong(state, leader)) {
    const amt = Math.min(h.maxHp - h.hp, pct(h.maxHp, m.challengerPct));
    h.hp += amt;
    h.nextCrit = true;
    log(state, 'perk', `도전자! 체력 +${amt} · 첫 공격 치명타`, amt > 0 ? { fx: { target: 'hero', kind: 'heal', amount: amt, label: '도전자' } } : undefined);
  }
  if (m.startShieldPct > 0) {
    const sh = Math.max(1, pct(h.maxHp, m.startShieldPct));
    h.shield = Math.min(h.maxHp, (h.shield ?? 0) + sh);
    log(state, 'perk', `마력 장막! 보호막 +${sh}`);
  }
}

// ---- 전투 1틱 --------------------------------------------------------------

export function stepCombat(state: GameState, cmd: Cmd): void {
  const enc = state.encounter;
  if (enc === null) {
    state.phase = 'explore';
    return;
  }
  const hadPause = (enc.pauseTicks ?? 0) > 0;
  handleCombatCmd(state, enc, cmd);
  if (!inCombat(state)) return;
  tickMonsterCds(state, enc);
  if (!inCombat(state)) return;
  heroTurn(state, enc);
  if (!inCombat(state)) return;
  leaderTurn(state, enc);
  if (!inCombat(state)) return;
  followersTurn(state, enc);
  if (hadPause && (enc.pauseTicks ?? 0) > 0) enc.pauseTicks = (enc.pauseTicks ?? 1) - 1;
  resolveChecks(state, enc);
  if (!inCombat(state)) return;
  // 전투 중에도 시간은 흐른다: 전투에 끼지 않은 몬스터는 계속 다가오고, 가까워지면 증원으로 합류
  // (파티 플레이에서는 몬스터 이동을 판 전체에서 한 번만 돌린다)
  if (state.party === null) stepWorldMonsters(state, new Set([enc.leaderId, ...enc.followerIds]));
  joinReinforcements(state, enc);
}

/** 수동 개입: 스킬체크 판정, 그로기 난도질, 무기 교체, 소모품, 후퇴 */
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
    case 'groggyHit':
      tryGroggyHit(state, enc, cmd.score, cmd.spot);
      return;
    case 'swap':
      trySwap(state);
      return;
    case 'item':
      useItem(state, cmd.item);
      return;
    case 'retreat':
      tryRetreat(state, enc);
      return;
    case 'act':
      heroAct(state, enc, cmd.action, cmd.aimScore, cmd.runeScore);
      return;
    default:
      return;
  }
}

/**
 * 그로기 상태의 선두 몬스터에 직업별 피니시 공격을 가한다 (행동 게이지 미소모, 그로기 시간 비례 피해·타수·약점수).
 * - 도적: 약점 찌르기 (원 정중앙에 가까울수록 추가 피해)
 * - 전사: 승리의 일격 (차징률 0~100% + 그로기 시간 비례 강타)
 * - 바바리안: 두개골 분쇄 (상단→하단 내려찍기 연타)
 */
function tryGroggyHit(state: GameState, enc: Encounter, scoreRaw?: number, spotRaw?: number): void {
  const leader = state.monsters[enc.leaderId];
  if (leader === undefined || !leader.alive || leader.groggy <= 0) return;
  const left = leader.groggyHitsLeft ?? 0;
  if (left <= 0) return;
  const max = leader.groggyHitsMax ?? left;
  const cls = state.hero.classId;
  const score = clamp(Math.floor(typeof scoreRaw === 'number' && Number.isFinite(scoreRaw) ? scoreRaw : 55), 0, 100);
  const totalTicks = leader.groggyTotal ?? Math.max(leader.groggy, GROGGY_TICKS);
  const w = currentWeapon(state.hero);

  if (cls === 'rogue') {
    const spots = leader.groggySpots;
    if (spots !== undefined && spots.length > 0) {
      let idx = typeof spotRaw === 'number' && Number.isInteger(spotRaw) && spotRaw >= 0 && spotRaw < spots.length && !spots[spotRaw].hit ? spotRaw : spots.findIndex((s) => !s.hit);
      if (idx < 0) return;
      spots[idx].hit = true;
    }
    leader.groggyHitsLeft = left - 1;
    const hitNum = max - left + 1;
    const timeBonus = clamp(totalTicks - 20, 0, 25);
    const powerPct = GROGGY_ROGUE_BASE_PCT + Math.floor((score * GROGGY_ROGUE_CENTER_BONUS_PCT) / 100) + timeBonus;
    const label = score >= 85 ? `약점 급소! (${hitNum}/${max})` : score >= 55 ? `약점 찌르기 ${hitNum}` : `급소 베기 ${hitNum}`;
    log(state, 'heroAct', label, { fx: { target: 'enemy', kind: 'cast', amount: 0, label, ranged: w.ranged, finisher: 'rogueStab', score } });
    heroStrike(state, enc, leader, w.damage, powerPct, 0, label, { pierceGuard: true });
    return;
  }

  if (cls === 'warrior') {
    leader.groggyHitsLeft = left - 1;
    const timeBonus = Math.floor((totalTicks * 12) / 10);
    const powerPct = GROGGY_WARRIOR_BASE_PCT + Math.floor((score * GROGGY_WARRIOR_CHARGE_BONUS_PCT) / 100) + timeBonus;
    const label = score >= 90 ? '승리의 일격 MAX!' : score >= 50 ? '승리의 일격!' : '승리의 일격';
    log(state, 'heroAct', `${label} (${score}%)`, { fx: { target: 'enemy', kind: 'cast', amount: 0, label, ranged: w.ranged, finisher: 'warriorStrike', score } });
    heroStrike(state, enc, leader, w.damage, powerPct, 0, label, { pierceGuard: true });
    return;
  }

  if (cls === 'barbarian') {
    leader.groggyHitsLeft = left - 1;
    const hitNum = max - left + 1;
    const timeBonus = Math.floor(totalTicks / 6);
    const powerPct = GROGGY_BARB_BASE_PCT + Math.floor((score * GROGGY_BARB_FORCE_BONUS_PCT) / 100) + timeBonus;
    const label = `두개골 분쇄 ${hitNum}`;
    log(state, 'heroAct', `${label}/${max}`, { fx: { target: 'enemy', kind: 'cast', amount: 0, label, ranged: w.ranged, finisher: 'barbarianCrush', score } });
    heroStrike(state, enc, leader, w.damage, powerPct, 0, label, { pierceGuard: true });
    return;
  }

  if (cls === 'ranger') {
    leader.groggyHitsLeft = left - 1;
    const timeBonus = Math.floor((totalTicks * 8) / 10);
    const powerPct = GROGGY_RANGER_BASE_PCT + Math.floor((score * GROGGY_RANGER_BULLSEYE_BONUS_PCT) / 100) + timeBonus;
    const label = score >= 88 ? '심장 관통 급소!' : score >= 55 ? '심장 관통!' : '급소 저격';
    log(state, 'heroAct', `${label} (${score}%)`, { fx: { target: 'enemy', kind: 'cast', amount: 0, label, ranged: true, finisher: 'rangerSnipe', score } });
    heroStrike(state, enc, leader, w.damage, powerPct, 0, label, { pierceGuard: true });
    return;
  }

  if (cls === 'mage') {
    leader.groggyHitsLeft = left - 1;
    const timeBonus = Math.floor((totalTicks * 9) / 10);
    const powerPct = GROGGY_MAGE_BASE_PCT + Math.floor((score * GROGGY_MAGE_RUNE_BONUS_PCT) / 100) + timeBonus;
    const label = score >= 85 ? '비전 붕괴 완벽!' : score >= 55 ? '비전 붕괴!' : '비전 폭발';
    log(state, 'heroAct', `${label} (${score}%)`, { fx: { target: 'enemy', kind: 'cast', amount: 0, label, ranged: true, magic: true, finisher: 'mageCollapse', runeShape: 'star', score } });
    heroStrike(state, enc, leader, w.damage, powerPct, 0, label, { pierceGuard: true, dmgType: 'magic' });
    return;
  }

  leader.groggyHitsLeft = left - 1;
  const hitNum = max - left + 1;
  log(state, 'heroAct', `난도질 ${hitNum}/${max}`, { fx: { target: 'enemy', kind: 'cast', amount: 0, label: `난도질 ${hitNum}`, ranged: w.ranged } });
  heroStrike(state, enc, leader, w.damage, GROGGY_SLASH_POWER_PCT, 0, `난도질 ${hitNum}`, { pierceGuard: true });
}

function tickMonsterCds(state: GameState, enc: Encounter): void {
  for (const id of [enc.leaderId, ...enc.followerIds]) {
    const m = state.monsters[id];
    // 걸어 둔 출혈·독 (쓰러뜨릴 수도 있다)
    if (m.alive && (m.debuffs ?? []).length > 0) {
      m.debuffs = tickDebuffs(m.debuffs, (kind, dmg) => {
        if (m.alive && inCombat(state)) damageMonster(state, enc, m, dmg, 0, DEBUFF_LABEL[kind]);
      });
      if (!inCombat(state)) return;
      if (!m.alive) continue;
    }
    for (let i = 0; i < m.skillCds.length; i++) if (m.skillCds[i] > 0) m.skillCds[i]--;
    if (m.backstepCd > 0) m.backstepCd--;
    if (m.groggy > 0) {
      m.groggy--;
      if (m.groggy === 0) {
        m.poise = m.maxPoise;
        m.groggyTotal = 0;
        m.groggyHitsLeft = 0;
        m.groggyHitsMax = 0;
        m.groggySpots = undefined;
      }
    }
  }
}

// ---- 영웅 행동 --------------------------------------------------------------

/** 행동 게이지를 채운다. 가득 차면 플레이어가 행동을 고를 때까지 기다린다 (자동 행동 없음) */
function heroTurn(state: GameState, enc: Encounter): void {
  const h = state.hero;
  if (h.combatGauge >= GAUGE_MAX || isCheckPausing(enc)) return;
  h.combatGauge = Math.min(GAUGE_MAX, h.combatGauge + slowed(h.derived.combatFill, h.debuffs));
  if (h.combatGauge >= GAUGE_MAX) log(state, 'info', '행동 게이지가 찼다: 행동을 고르자');
}

/** 마법사 룬 정확도(0~100 또는 undefined 빠른 시전)를 위력 배율·등급으로 변환한다 */
function evalMageRune(
  h: Hero,
  runeScore: number | undefined,
): { mult: number; grade: 'perfect' | 'good' | 'weak' | 'quick'; score?: number } {
  if (typeof runeScore !== 'number' || !Number.isFinite(runeScore)) {
    return { mult: MAGE_QUICK_CAST_PCT, grade: 'quick' };
  }
  const sc = clamp(Math.floor(runeScore), 0, 100);
  const bonus = h.mods?.runeBonusPct ?? 0;
  const perfCut = bonus > 0 ? 78 : 85;
  if (sc >= perfCut) return { mult: MAGE_CAST_MAX_PCT + bonus, grade: 'perfect', score: sc };
  if (sc >= 50) return { mult: MAGE_CAST_MID_PCT, grade: 'good', score: sc };
  return { mult: MAGE_CAST_MIN_PCT, grade: 'weak', score: sc };
}

/** 플레이어가 고른 행동. 게이지가 덜 찼거나(예약 불가) 쓸 수 없는 행동이면 아무 일도 없다 */
function heroAct(state: GameState, enc: Encounter, action: HeroAction, aimScore?: number, runeScore?: number): void {
  const h = state.hero;
  if (!heroReady(h)) return;
  const info = heroActionInfo(state, enc)[action];
  if (!info.ok) return;
  const w = currentWeapon(h);
  h.combatGauge = 0;
  const doRetreatStep = (): void => {
    changeDistance(enc, 1);
    h.backstepCd = BACKSTEP_CD_TICKS;
    const refund = h.mods?.backstepRefundPct ?? 0;
    if (refund > 0) {
      h.combatGauge = Math.min(GAUGE_MAX, pct(GAUGE_MAX, refund));
      log(state, 'perk', `가벼운 발걸음! 게이지 +${refund}%`);
    }
    log(state, 'heroAct', `뒤로 물러났다 (거리 ${enc.distance})`, { fx: { target: 'enemy', kind: 'cast', amount: 0, label: '물러나기' } });
  };
  switch (action) {
    case 'classSkill':
    case 'classSkill2':
    case 'weaponSkill': {
      const cs = h.classSkills ?? [CLASSES[h.classId].classSkill];
      const id = action === 'weaponSkill' ? w.skill : action === 'classSkill' ? (cs[0] ?? CLASSES[h.classId].classSkill) : cs[1];
      if (id === undefined) return;
      if (h.skillCds[id] > 0) {
        const cost = Math.max(1, pct(h.maxHp, h.mods?.bloodPricePct ?? 0));
        h.hp = Math.max(1, h.hp - cost);
        log(state, 'perk', `피의 대가! 체력 -${cost}`, { fx: { target: 'hero', kind: 'hit', amount: cost, label: '피의 대가' } });
      }
      const sk = SKILLS[id];
      const isMageMagic = h.classId === 'mage' && skillDmgType(id) === 'magic';
      const rune = isMageMagic ? evalMageRune(h, runeScore) : null;
      const runeShape = action === 'classSkill' ? 'triangle' : action === 'weaponSkill' ? 'zigzag' : 'circle';
      const castDebuff = sk.debuff?.kind;
      const castLabel = rune !== null && rune.grade === 'perfect' ? `${sk.name} 완벽 시전!` : sk.name;
      log(state, 'heroAct', `${castLabel}!`, {
        fx: {
          target: 'enemy',
          kind: 'cast',
          amount: 0,
          label: castLabel,
          ranged: w.ranged,
          ...(isMageMagic ? { magic: true } : {}),
          ...(rune !== null ? { runeGrade: rune.grade, runeShape, ...(rune.score !== undefined ? { score: rune.score } : {}) } : {}),
          ...(castDebuff !== undefined ? { debuff: castDebuff } : {}),
        },
      });
      useHeroSkill(state, enc, id, action !== 'weaponSkill', rune);
      return;
    }
    case 'approach':
      changeDistance(enc, -1);
      log(state, 'heroAct', `다가갔다 (거리 ${enc.distance})`, { fx: { target: 'enemy', kind: 'cast', amount: 0, label: '다가가기' } });
      return;
    case 'retreatStep':
      doRetreatStep();
      return;
    case 'move':
      if (w.ranged) doRetreatStep();
      else {
        changeDistance(enc, -1);
        log(state, 'heroAct', `다가갔다 (거리 ${enc.distance})`, { fx: { target: 'enemy', kind: 'cast', amount: 0, label: '다가가기' } });
      }
      return;
    case 'basic': {
      const d = enc.distance;
      if (d > w.maxRange) {
        changeDistance(enc, -1);
        log(state, 'heroAct', `다가갔다 (거리 ${enc.distance})`, { fx: { target: 'enemy', kind: 'cast', amount: 0, label: '다가가기' } });
        return;
      }
      const distMult = w.ranged ? rangedDistPct(h, d) : 100;
      const target = state.monsters[enc.leaderId];
      const opener = takeOpener(state, target);
      if (h.classId === 'ranger' && w.ranged) {
        if (typeof aimScore === 'number' && Number.isFinite(aimScore)) {
          const sc = clamp(Math.floor(aimScore), 0, 100);
          const sweetBonus = h.mods?.aimSweetPct ?? 0;
          const sweetCut = sweetBonus > 0 ? 74 : 82;
          const aimGrade: 'bullseye' | 'inner' | 'outer' = sc >= sweetCut ? 'bullseye' : sc >= 45 ? 'inner' : 'outer';
          const aimPct = aimGrade === 'bullseye' ? RANGER_AIM_MAX_PCT + sweetBonus : aimGrade === 'inner' ? RANGER_AIM_MID_PCT : RANGER_AIM_MIN_PCT;
          const poise = aimGrade === 'bullseye' ? 10 : aimGrade === 'inner' ? 7 : 5;
          const label = aimGrade === 'bullseye' ? '급소 조준!' : aimGrade === 'inner' ? '정밀 사격' : '조준 사격';
          const finalPct = pct(aimPct, distMult);
          log(state, 'heroAct', `${label} (${distMult}%)`, {
            fx: { target: 'enemy', kind: 'cast', amount: 0, label, ranged: true, aimGrade, score: sc },
          });
          heroStrike(state, enc, target, w.damage, finalPct, poise, label, {
            opener,
            pierceGuard: aimGrade === 'bullseye' && sweetBonus > 0,
          });
        } else {
          const finalPct = pct(RANGER_QUICK_SHOT_PCT, distMult);
          log(state, 'heroAct', `빠른 속사 (${distMult}%)`, {
            fx: { target: 'enemy', kind: 'cast', amount: 0, label: '빠른 속사', ranged: true, aimGrade: 'quick' },
          });
          heroStrike(state, enc, target, w.damage, finalPct, 5, '빠른 속사', { opener });
        }
        return;
      }
      if (h.classId === 'mage' && w.dmgType === 'magic') {
        const rune = evalMageRune(h, runeScore);
        const label =
          rune.grade === 'perfect'
            ? '비전탄 완벽 시전!'
            : rune.grade === 'good'
              ? '비전탄'
              : rune.grade === 'weak'
                ? '불안정한 비전탄'
                : '빠른 비전탄';
        const finalPct = pct(rune.mult, distMult);
        const poise = rune.grade === 'perfect' ? 10 : rune.grade === 'good' ? 6 : 4;
        const basicDebuff = w.onHit?.debuff.kind;
        log(state, 'heroAct', `${label} (${distMult}%)`, {
          fx: {
            target: 'enemy',
            kind: 'cast',
            amount: 0,
            label,
            ranged: true,
            magic: true,
            runeGrade: rune.grade,
            runeShape: 'line',
            ...(rune.score !== undefined ? { score: rune.score } : {}),
            ...(basicDebuff !== undefined ? { debuff: basicDebuff } : {}),
          },
        });
        heroStrike(state, enc, target, w.damage, finalPct, poise, label, {
          opener,
          dmgType: 'magic',
          pierceGuard: rune.grade === 'perfect',
          debuff: basicDebuff,
        });
        if (w.onHit !== undefined && inCombat(state) && target.alive && rngPercent(state) < w.onHit.pct) debuffMonster(state, target, w.onHit.debuff);
        if (rune.grade === 'perfect' && (h.mods?.castRefundPct ?? 0) > 0 && inCombat(state)) {
          h.combatGauge = Math.min(GAUGE_MAX, Math.max(h.combatGauge, pct(GAUGE_MAX, h.mods.castRefundPct)));
          log(state, 'perk', `마력 회류! 게이지 +${h.mods.castRefundPct}%`);
        }
        return;
      }
      const basicDebuff = w.onHit?.debuff.kind;
      const dmgType = w.dmgType ?? 'phys';
      log(state, 'heroAct', '기본 공격', {
        fx: { target: 'enemy', kind: 'cast', amount: 0, label: '기본 공격', ranged: w.ranged, ...(dmgType === 'magic' ? { magic: true } : {}), ...(basicDebuff !== undefined ? { debuff: basicDebuff } : {}) },
      });
      const exec = h.mods?.executePct ?? 0;
      if (exec > 0 && target.hp * 100 <= target.maxHp * exec) {
        const td = defOf(state, target);
        if (td.boss !== true && td.named === undefined) {
          log(state, 'perk', `처형! ${td.name}`);
          damageMonster(state, enc, target, target.hp, 0, '처형', 'crit');
          return;
        }
        heroStrike(state, enc, target, w.damage, pct(200, distMult), 5, `${w.name} 처형 일격`, { opener, dmgType });
      } else heroStrike(state, enc, target, w.damage, distMult, 5, `${w.name} 공격`, { opener, dmgType });
      if (w.onHit !== undefined && inCombat(state) && target.alive && rngPercent(state) < w.onHit.pct) debuffMonster(state, target, w.onHit.debuff);
      return;
    }
  }
}

function useHeroSkill(
  state: GameState,
  enc: Encounter,
  id: SkillId,
  classSkill: boolean,
  rune: { mult: number; grade: 'perfect' | 'good' | 'weak' | 'quick'; score?: number } | null = null,
): void {
  const h = state.hero;
  const s = SKILLS[id];
  const w = currentWeapon(h);
  const dmgType = skillDmgType(id);
  const runeMult = rune !== null ? rune.mult : 100;
  h.skillCds[id] = effectiveCd(h, id);
  const first = state.monsters[enc.leaderId];
  if (s.noHit === true) {
    skillAfter(state, enc, s, first, runeMult, rune?.grade === 'perfect');
    return;
  }
  const opener = takeOpener(state, first);
  let extra = h.mods?.skillPowerPct ?? 0;
  if ((s.executeBonusPct ?? 0) > 0 && first.hp * 2 <= first.maxHp) extra += s.executeBonusPct ?? 0;
  const targets = enc.followerIds.map((fid) => state.monsters[fid]).filter((m) => m.alive);
  const hits = Math.max(1, s.hits ?? 1);
  if ((h.mods?.shatter ?? 0) > 0 && first.groggy === 0 && first.poise * 2 <= first.maxPoise) makeGroggy(state, enc, first, '분쇄');
  const assassin = h.mods?.assassinatePct ?? 0;
  let mult = 100;
  if (classSkill && assassin > 0 && first.groggy > 0 && first.hp * 100 <= first.maxHp * assassin) {
    const td = defOf(state, first);
    if (td.boss !== true && td.named === undefined) {
      log(state, 'perk', `암살! ${td.name}`);
      damageMonster(state, enc, first, first.hp, 0, '암살', 'crit');
      return;
    }
    mult = 200;
  }
  const distMult = w.ranged ? rangedDistPct(h, enc.distance) : 100;
  const effPowerPct = pct(pct(pct(s.powerPct, mult), distMult), runeMult);
  for (let i = 0; i < hits; i++) {
    const target = state.monsters[enc.leaderId];
    heroStrike(state, enc, target, w.damage, effPowerPct, s.poise, hits > 1 ? `${s.name} ${i + 1}` : s.name, {
      extraPct: extra,
      pierceGuard: s.pierceGuard === true || rune?.grade === 'perfect',
      opener: i === 0 && opener,
      debuff: i === 0 ? s.debuff?.kind : undefined,
      dmgType,
    });
    if (!inCombat(state)) return;
  }
  if (s.debuff !== undefined && first.alive) debuffMonster(state, first, s.debuff, s.debuff.stacks ?? 1);
  if (s.pierceFollowersPct > 0) {
    const list = s.pierceAll === true ? targets : targets.slice(0, 1);
    const pBonus = powerBonusOf(h, dmgType);
    for (const t of list) {
      if (!t.alive || !enc.followerIds.includes(t.id)) continue;
      const dmg = Math.max(1, pct(pct(pct(pct(pct(w.damage, s.powerPct), s.pierceFollowersPct), distMult), runeMult), 100 + pBonus + extra));
      damageMonster(state, enc, t, dmg, 0, `${s.name} ${s.pierceAll === true ? '휩쓸기' : '관통'}`, 'hit', undefined, dmgType === 'magic');
      if (!inCombat(state)) return;
      if (s.pierceAll === true && s.debuff !== undefined && t.alive) debuffMonster(state, t, s.debuff, s.debuff.stacks ?? 1);
    }
  }
  skillAfter(state, enc, s, first, runeMult, rune?.grade === 'perfect');
}

/** 기술의 부가 효과: 시전 끊기 · 회복 · 보호막 · 다음 치명타 · 게이지 환급 · 거리 변화 (때리지 않는 기술은 디버프도 여기서) */
function skillAfter(state: GameState, enc: Encounter, s: (typeof SKILLS)[SkillId], target: Monster, runeMult = 100, perfectRune = false): void {
  const h = state.hero;
  if (!inCombat(state)) return;
  if (s.interrupt === true && target.alive) {
    const was = target.castingCheckId !== -1;
    cancelChecks(enc, target);
    target.combatGauge = 0;
    log(state, 'info', was ? `${defOf(state, target).name}의 시전을 끊었다` : `${defOf(state, target).name}의 행동을 늦췄다`);
  }
  if (s.noHit === true && s.debuff !== undefined && target.alive) debuffMonster(state, target, s.debuff, s.debuff.stacks ?? 1);
  if ((s.healPct ?? 0) > 0 && h.hp < h.maxHp) {
    const amt = Math.min(h.maxHp - h.hp, Math.max(1, pct(h.maxHp, s.healPct ?? 0)));
    h.hp += amt;
    log(state, 'item', `${s.name}: 체력 +${amt}`, { fx: { target: 'hero', kind: 'heal', amount: amt, label: s.name } });
  }
  if ((s.shieldPct ?? 0) > 0) {
    const amt = Math.max(1, pct(pct(h.maxHp, s.shieldPct ?? 0), runeMult));
    h.shield = Math.min(h.maxHp, (h.shield ?? 0) + amt);
    log(state, 'item', `${s.name}: 보호막 +${amt} (총 ${h.shield})`, { fx: { target: 'hero', kind: 'heal', amount: amt, label: `${s.name} 보호막`, magic: true } });
  }
  if (s.nextCrit === true) h.nextCrit = true;
  if ((s.gaugeRefundPct ?? 0) > 0) h.combatGauge = Math.min(GAUGE_MAX, Math.max(h.combatGauge, pct(GAUGE_MAX, s.gaugeRefundPct ?? 0)));
  if (perfectRune && (h.mods?.castRefundPct ?? 0) > 0) {
    h.combatGauge = Math.min(GAUGE_MAX, Math.max(h.combatGauge, pct(GAUGE_MAX, h.mods.castRefundPct)));
    log(state, 'perk', `마력 회류! 게이지 +${h.mods.castRefundPct}%`);
  }
  if (s.distanceDelta !== 0) {
    changeDistance(enc, s.distanceDelta);
    log(state, 'distance', `거리 ${enc.distance}`);
    if (s.distanceDelta > 0 && (h.mods?.backstepRefundPct ?? 0) > 0) {
      h.combatGauge = Math.min(GAUGE_MAX, Math.max(h.combatGauge, pct(GAUGE_MAX, h.mods.backstepRefundPct)));
      log(state, 'perk', `가벼운 발걸음! 게이지 +${h.mods.backstepRefundPct}%`);
    }
  }
}

/** 이번 전투의 첫 공격인지 (퍽 '급소 찌르기' · '소매치기'). 첫 공격이면 소매치기를 굴린다 */
function takeOpener(state: GameState, target: Monster): boolean {
  const h = state.hero;
  if (!h.openerReady) return false;
  h.openerReady = false;
  const pick = h.mods?.pickpocketPct ?? 0;
  if (pick > 0 && target.kind !== 'rival' && rngPercent(state) < pick) {
    const it = rollItem(state, 'common', 'valuable');
    const res = addToBag(state, it);
    if (res === 'none') dropItemHere(state, it);
    log(state, 'perk', `소매치기! ${itemTitle(it)}${res === 'none' ? ' (가방이 가득 차 발밑에)' : ''}`);
  }
  return true;
}

/**
 * 영웅의 공격. 그로기 상대에게는 치명타, 아니면 상대의 방어 숙련도 확률로 막힐 수 있다 (막혀도 0은 아님).
 * extraPct: 추가 피해 % (퍽·기술) · pierceGuard: 막히지 않는다
 */
function heroStrike(
  state: GameState,
  enc: Encounter,
  target: Monster,
  base: number,
  powerPct: number,
  poise: number,
  label: string,
  opts: { extraPct?: number; pierceGuard?: boolean; opener?: boolean; poiseMult?: number; debuff?: DebuffKind; dmgType?: DmgType } = {},
): void {
  const h = state.hero;
  const mods = h.mods;
  const dmgType = opts.dmgType ?? 'phys';
  let bonus = powerBonusOf(h, dmgType) + (opts.extraPct ?? 0) + (h.buffPower ?? 0);
  if (mods !== undefined) {
    if (mods.lowHpPowerPct > 0 && h.hp * 100 <= h.maxHp * 35) bonus += mods.lowHpPowerPct;
    if (mods.bossPct > 0 && isStrong(state, target)) bonus += mods.bossPct;
    if (mods.rendPct > 0 && hasDebuff(target.debuffs, 'bleed')) bonus += mods.rendPct;
    if (mods.burnAmpPct > 0 && (hasDebuff(target.debuffs, 'burn') || hasDebuff(target.debuffs, 'slow'))) bonus += mods.burnAmpPct;
  }
  let dmg = weakened(pct(pct(base, powerPct), 100 + bonus), h.debuffs);
  const pp = h.gear.poisePct ?? 0;
  let p = pct(pp > 0 ? pct(poise, 100 + pp) : poise, opts.poiseMult ?? 100);
  let note = '';
  let kind: CombatFx['kind'] = 'hit';
  const vital = opts.opener === true && (mods?.vitalStrike ?? 0) > 0;
  const forced = h.nextCrit || vital;
  if (h.nextCrit) h.nextCrit = false;
  const pierce = opts.pierceGuard === true || (dmgType === 'magic' && (mods?.magicPierce ?? 0) > 0);
  if (target.groggy > 0 || forced) {
    dmg = pct(dmg, GROGGY_CRIT_PCT + (h.gear.critPct ?? 0));
    note = vital ? ' (급소 · 치명타)' : ' (치명타)';
    kind = 'crit';
  } else if (!pierce && rngPercent(state) < effectiveGuard(state, target)) {
    dmg = Math.floor(dmg / 2);
    p = Math.floor(p / 2);
    note = ' (막힘)';
    kind = 'blocked';
  }
  damageMonster(state, enc, target, Math.max(1, dmg), p, `${label}${note}`, kind, opts.debuff, dmgType === 'magic');
}

function damageMonster(state: GameState, enc: Encounter, m: Monster, dmg: number, poise: number, label: string, kind: CombatFx['kind'] = 'hit', debuff?: DebuffKind, magic = false): void {
  const def = defOf(state, m);
  m.hp -= dmg;
  addTrainXp(state, 'strength', Math.ceil(Math.min(dmg, m.maxHp) / 8));
  log(state, 'heroHit', `${label}: ${def.name}에게 ${dmg}`, {
    fx: { target: 'enemy', kind, amount: dmg, label, ...(debuff !== undefined ? { debuff } : {}), ...(magic ? { magic: true } : {}) },
  });
  if (m.hp <= 0) {
    killMonster(state, enc, m);
    return;
  }
  if (poise > 0 && m.groggy === 0) {
    m.poise -= poise;
    if (m.poise <= 0) {
      enterGroggy(state, enc, m);
    }
  }
}

function killMonster(state: GameState, enc: Encounter, m: Monster): void {
  m.hp = 0;
  m.alive = false;
  m.engaged = -1;
  state.kills[m.kind] = (state.kills[m.kind] ?? 0) + 1;
  cancelChecks(enc, m);
  const def = defOf(state, m);
  const h = state.hero;
  h.runXp = (h.runXp ?? 0) + def.xp;
  log(state, 'kill', `${def.name} 처치${def.xp > 0 ? ` · 경험치 +${def.xp}` : ''}`);
  if (def.named !== undefined) log(state, 'warn', `네임드 처치! ${def.name}`);
  else if (def.boss === true && m.kind !== 'stalker' && m.kind !== 'rival') log(state, 'warn', `보스 처치! ${def.name}`);
  // 퍽 '피의 갈증': 처치하면 회복
  const heal = h.gear.killHealPct ?? 0;
  if (heal > 0 && h.hp > 0 && h.hp < h.maxHp) {
    const amt = Math.max(1, pct(h.maxHp, heal));
    h.hp = Math.min(h.maxHp, h.hp + amt);
    log(state, 'item', `처치 회복: 체력 +${amt}`, { fx: { target: 'hero', kind: 'heal', amount: amt, label: '처치 회복' } });
  }
  // 퍽 '피의 광란': 처치하면 행동 게이지가 찬다
  const frenzy = h.mods?.frenzyGaugePct ?? 0;
  if (frenzy > 0) h.combatGauge = Math.min(GAUGE_MAX, h.combatGauge + pct(GAUGE_MAX, frenzy));
  // 퍽 '독의 대가': 독 걸린 상대가 쓰러지면 남은 무리에게 옮는다
  const poison = (m.debuffs ?? []).find((d) => d.kind === 'poison' && d.ticks > 0);
  // 쓰러진 자리에 시체가 남는다. 전투가 끝난 뒤 걸어가서 뒤진다
  createCorpse(state, m, monsterLoot(state, m));
  enc.followerIds = enc.followerIds.filter((id) => id !== m.id && state.monsters[id].alive);
  if (poison !== undefined && (h.mods?.venomMaster ?? 0) > 0) {
    const rest = [enc.leaderId, ...enc.followerIds].filter((id) => id !== m.id && state.monsters[id].alive);
    for (const id of rest) debuffMonster(state, state.monsters[id], { kind: 'poison', ticks: Math.max(30, poison.ticks), power: poison.power }, poison.stacks);
    if (rest.length > 0) log(state, 'perk', `독의 대가! 독이 ${rest.length}마리에게 옮았다`);
  }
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
  log(state, 'info', `선두 교체: ${defOf(state, state.monsters[next]).name} (거리 ${enc.distance})`);
}

// ---- 몬스터 행동 ------------------------------------------------------------

/** 선두 몬스터 행동: 2026-12-13 QA 5차로 공격·패턴 빈도 1.3배 적용 (결투장 고스트는 제외) */
function leaderTurn(state: GameState, enc: Encounter): void {
  if (isCheckPausing(enc)) return;
  const m = state.monsters[enc.leaderId];
  if (m.groggy > 0 || m.castingCheckId !== -1) return;
  const freq = m.kind === 'rival' ? 100 : LEADER_PATTERN_FREQ_PCT;
  const tactic = heroReady(state.hero) ? HERO_READY_ENEMY_SLOW_PCT : 100;
  const fill = Math.max(1, pct(pct(defOf(state, m).combatFill, freq), tactic));
  m.combatGauge = Math.min(GAUGE_MAX, m.combatGauge + slowed(fill, m.debuffs));
  if (m.combatGauge < GAUGE_MAX) return;
  m.combatGauge = 0;
  monsterAct(state, enc, m);
}

function monsterAct(state: GameState, enc: Encounter, m: Monster): void {
  const def = defOf(state, m);
  const d = enc.distance;
  if (enc.checks.length < CHECK_QUEUE_MAX) {
    for (let i = 0; i < def.skills.length; i++) {
      const s = def.skills[i];
      if (m.skillCds[i] === 0 && d >= s.minRange && d <= s.maxRange) {
        // 선두 패턴 빈도 1.3배에 맞춰 스킬 쿨타임도 /1.3 (결투장 고스트는 1배)
        m.skillCds[i] = m.kind === 'rival' ? s.cd : Math.max(10, Math.floor((s.cd * 100) / LEADER_PATTERN_FREQ_PCT));
        const c = addCheck(state, enc, m, s.name, s.check, s.castTicks, s.damage, s.beats, def.difficulty);
        if (s.debuff !== undefined) c.debuff = s.debuff;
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
  if (rngPercent(state) < CLASSES[h.classId].evadePct + (h.gear.evadePct ?? 0)) {
    log(state, 'monsterHit', `${def.name} 공격: 회피!`, { fx: { target: 'hero', kind: 'evade', amount: 0, label: `${def.name} 공격`, ranged: def.minRange > 1, basicAttack: true } });
    // 퍽 '그림자 회피': 회피하면 다음 공격이 치명타
    if ((h.mods?.shadowDodge ?? 0) > 0 && !h.nextCrit) {
      h.nextCrit = true;
      log(state, 'perk', '그림자 회피! 다음 공격이 치명타');
    }
    return;
  }
  const dmg = mitigate(h, weakened(pct(def.atk, d < def.minRange ? 50 : 100), m.debuffs));
  log(state, 'monsterHit', `${def.name} 공격: 피해 ${dmg}`, { fx: { target: 'hero', kind: 'hit', amount: dmg, label: `${def.name} 공격`, ranged: def.minRange > 1, basicAttack: true } });
  takeHit(state, dmg);
  lowHpPerks(state);
}

/** 후위는 이동하지 않고, 기존 빈도 그대로 지원 공격(쉬운 터치 대응)만 끼워 넣는다 (QA 7차: 선두 그로기 중에는 완전 정지) */
function followersTurn(state: GameState, enc: Encounter): void {
  if (isCheckPausing(enc) || state.monsters[enc.leaderId]?.groggy > 0) return;
  const tactic = heroReady(state.hero) ? HERO_READY_ENEMY_SLOW_PCT : 100;
  for (const id of enc.followerIds) {
    const m = state.monsters[id];
    const def = defOf(state, m);
    if (!m.alive || m.groggy > 0 || m.castingCheckId !== -1) continue;
    const fill = Math.max(1, pct(pct(def.combatFill, FOLLOWER_FILL_PCT), tactic));
    m.combatGauge = Math.min(GAUGE_MAX, m.combatGauge + slowed(fill, m.debuffs));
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
  // 연속 공격은 첫 박자가 최소 1.0초 여유를 갖도록 보장 (첫 패턴 씹힘 방지)
  const minCast = type === 'multi' ? (beats - 1) * MULTI_BEAT_GAP_TICKS + 10 : castTicks;
  const impactTick = Math.max(state.tick + Math.max(castTicks, minCast), enc.lastImpactTick + CHECK_GAP_TICKS);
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
  // 파티 판은 파티원 입력이 인터넷을 거쳐 오므로 조금 더 기다린다
  const grace = state.party !== null ? CHECK_GRACE_TICKS * 2 : CHECK_GRACE_TICKS;
  if (c.grade === null && state.tick < c.impactTick + grace) return;
  enc.checks.shift();
  enc.pauseTicks = CHECK_AFTER_PAUSE_TICKS;
  const grade: Grade = c.grade ?? 'miss';
  const m = state.monsters[c.monsterId];
  if (m.castingCheckId === c.id) m.castingCheckId = -1;
  if (!m.alive) return;
  const h = state.hero;
  // 등급별 피해 감소: Perfect 0 · Great -70% · Good -40% · Bad -20% · Miss 그대로. 스왑 대응은 Miss만 아니면 0 (퍽 '굳건함': Miss 피해 감소)
  const cut = c.type === 'swap' && grade !== 'miss' ? SWAP_SUCCESS_PCT : REDUCTION_PCT[grade];
  const missCut = grade === 'miss' ? (h.mods?.missReducePct ?? 0) : 0;
  // 후위(선두가 아닌) 몬스터의 공격은 피해 절반 [2026-12-13 QA]
  const rear = c.type === 'support' || m.id !== enc.leaderId;
  // QA 7차: 선두 그로기 중에는 후위 지원 공격이 발동하지 않는다
  if (rear && state.monsters[enc.leaderId]?.groggy > 0) return;
  const raw = weakened(rear ? pct(c.damage, FOLLOWER_DMG_PCT) : c.damage, m.debuffs);
  const dmg = cut >= 100 ? 0 : mitigate(h, pct(pct(raw, 100 - cut), 100 - missCut));
  const counter = grade === 'perfect' && c.type !== 'support';
  addTrainXp(state, 'reflex', grade === 'perfect' ? 4 : grade === 'great' ? 2 : grade === 'good' ? 1 : 0);
  log(state, 'checkResolved', `${c.name} → ${GRADE_LABEL[grade]} · ${dmg > 0 ? `피해 ${dmg}` : '피해 없음'}${counter ? ' · 반격!' : ''}`, { grade, fx: { target: 'hero', kind: 'hit', amount: dmg, label: c.name, check: c.type, grade } });
  if (dmg > 0) {
    takeHit(state, dmg);
    if (!inCombat(state)) return;
    lowHpPerks(state);
  }
  // 막지 못한 공격의 디버프: 피해를 다 막으면 없음 · Great/Good 절반 시간 · Bad/Miss 그대로 (받는 디버프 지속 옵션·의지로 짧아진다)
  if (c.debuff !== undefined && dmg > 0) debuffHero(state, grade === 'great' || grade === 'good' ? { ...c.debuff, ticks: Math.floor(c.debuff.ticks / 2) } : c.debuff);
  // 퍽 '방패 반사': 방패를 든 채 스왑 대응을 막으면 원래 피해의 일부를 되돌려 준다
  const reflect = h.mods?.shieldReflectPct ?? 0;
  if (reflect > 0 && c.type === 'swap' && grade !== 'miss' && currentWeapon(h).guardPct > 0 && m.alive) {
    const back = Math.max(1, pct(weakened(c.damage, m.debuffs), reflect));
    damageMonster(state, enc, m, back, 0, '방패 반사');
    if (!inCombat(state)) return;
  }
  if (counter) {
    const parry = c.type === 'parry';
    const power = pct(parry ? 150 : 80, 100 + h.gear.counterPct);
    // 퍽 '철벽 응수': 받아치기 반격의 무력화 피해 2배
    const poiseMult = parry && (h.mods?.ironRiposte ?? 0) > 0 ? 200 : 100;
    const cw = currentWeapon(h);
    heroStrike(state, enc, state.monsters[enc.leaderId], cw.damage, power, parry ? 35 : 20, parry ? '받아치기 반격' : '반격', { poiseMult, dmgType: cw.dmgType ?? 'phys' });
    const chain = h.mods?.chainCounterPct ?? 0;
    if (chain > 0 && inCombat(state)) h.combatGauge = Math.min(GAUGE_MAX, h.combatGauge + pct(GAUGE_MAX, chain));
    const cdCut = h.mods?.spellCounterTicks ?? 0;
    if (cdCut > 0 && inCombat(state)) {
      for (const sid of SKILL_IDS) if (h.skillCds[sid] > 0) h.skillCds[sid] = Math.max(0, h.skillCds[sid] - cdCut);
      log(state, 'perk', `비전 역류! 모든 스킬 쿨타임 -${((cdCut * TICK_MS) / 1000).toFixed(1)}초`);
    }
  }
}

function joinReinforcements(state: GameState, enc: Encounter): void {
  const h = state.hero;
  for (const m of state.monsters) {
    if (!m.alive || !m.active || m.stun > 0 || m.regroup > 0) continue;
    if (m.id === enc.leaderId || enc.followerIds.includes(m.id)) continue;
    if (m.engaged >= 0 && m.engaged !== state.me) continue; // 다른 파티원과 싸우는 몬스터
    if (manhattan(m.x, m.y, h.x, h.y) > REINFORCE_RANGE) continue;
    enc.followerIds.push(m.id);
    m.engaged = state.me;
    m.combatGauge = 0;
    m.castingCheckId = -1;
    log(state, 'reinforce', `증원 합류: ${defOf(state, m).name}`);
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

/** 소모품 사용: 가방 안의 해당 아이템을 1개 쓴다 (열쇠는 잠긴 문 앞에서 저절로 쓰인다) */
export function useItem(state: GameState, item: ItemId): void {
  const h = state.hero;
  if (h.itemCd > 0 || item === 'key') return;
  if (bagCount(state, item) <= 0) {
    log(state, 'item', `가방에 ${ITEM_BASES[item].name}이(가) 없다`);
    return;
  }
  if (item === 'potion') {
    const dot = (k: string): boolean => k === 'bleed' || k === 'poison' || k === 'pain' || k === 'burn';
    if (h.hp >= h.maxHp && !(h.debuffs ?? []).some((d) => dot(d.kind))) return;
    consumeFromBag(state, 'potion');
    h.itemCd = ITEM_CD_TICKS;
    const heal = pct(pct(h.maxHp, 35), 100 + (h.gear.potionPct ?? 0) + (h.camp?.potionPct ?? 0));
    addTrainXp(state, 'firstAid', 6);
    h.hp = Math.min(h.maxHp, h.hp + heal);
    // 물약은 출혈과 독을 멎게 한다
    const cured = (h.debuffs ?? []).some((d) => dot(d.kind));
    h.debuffs = (h.debuffs ?? []).filter((d) => !dot(d.kind));
    log(state, 'item', `회복 물약: 체력 +${heal}${cured ? ' · 출혈·독이 멎었다' : ''}`, { fx: { target: 'hero', kind: 'heal', amount: heal, label: '회복 물약' } });
    return;
  }
  const enc = state.encounter;
  if (enc === null || !inCombat(state)) return;
  const users = ITEM_BASES[item].classes;
  const name = ITEM_BASES[item].name;
  if (users !== null && !users.includes(h.classId)) {
    log(state, 'item', `${name}은(는) ${users.map((c) => CLASSES[c].name).join('·')}만 던질 수 있다`);
    return;
  }
  const t = THROW_STATS[item];
  if (t === undefined) return;
  consumeFromBag(state, item);
  h.itemCd = ITEM_CD_TICKS;
  log(state, 'heroAct', `${name}!`, { fx: { target: 'enemy', kind: 'cast', amount: 0, label: name, ranged: true } });
  const target = state.monsters[enc.leaderId];
  heroStrike(state, enc, target, t.damage, 100, t.poise, name, { extraPct: h.mods?.throwPct ?? 0 });
  // 퍽 '도끼 회수': 손도끼가 돌아오고, 맞은 상대의 행동을 끊는다
  const ret = h.mods?.axeReturnPct ?? 0;
  if (item === 'axe' && ret > 0) {
    if (inCombat(state) && target.alive) {
      target.combatGauge = 0;
      if (target.castingCheckId !== -1) cancelChecks(enc, target);
    }
    if (rngPercent(state) < ret && addToBag(state, makeItem(state, 'axe')) !== 'none') log(state, 'perk', '도끼 회수! 손도끼가 돌아왔다');
  }
}

function tryRetreat(state: GameState, enc: Encounter): void {
  const h = state.hero;
  if (h.retreatCd > 0) return;
  h.retreatCd = RETREAT_CD_TICKS;
  const chance = retreatChance(state, enc);
  if (chance >= 100 && (h.mods?.smokeBomb ?? 0) > 0) {
    (h.once ??= []).push('smoke');
    log(state, 'perk', '연막탄! 연기 속으로 사라졌다');
  }
  if (rngPercent(state) < chance) {
    // 떼어 낸 상대는 재정비: 한동안 쫓아오지 않고 다시 싸울 수 없다
    for (const id of [enc.leaderId, ...enc.followerIds]) {
      const m = state.monsters[id];
      m.stun = RETREAT_STUN_TICKS;
      m.regroup = REGROUP_TICKS;
      m.moveGauge = 0;
    }
    endEncounter(state);
    h.moveGauge = GAUGE_MAX;
    h.encounterImmune = RETREAT_IMMUNE_TICKS;
    log(state, 'retreat', `후퇴 성공 (${chance}%) · 상대는 ${(REGROUP_TICKS * TICK_MS) / 1000}초 동안 재정비 (다시 싸울 수 없음)`);
    return;
  }
  const dmg = defOf(state, state.monsters[enc.leaderId]).atk;
  log(state, 'retreat', `후퇴 실패 (${chance}%) · 피해 ${dmg}`, { fx: { target: 'hero', kind: 'hit', amount: dmg, label: '후퇴 실패' } });
  takeHit(state, dmg);
  lowHpPerks(state);
}

// ---- 내부 헬퍼 --------------------------------------------------------------

function inCombat(state: GameState): boolean {
  return state.phase === 'combat' && state.encounter !== null;
}

/** 들고 있는 무기(방패)의 피해 감소와 방어도에 따른 피해 감소를 적용한다 (퍽 '불굴': 체력이 낮으면 더) */
function mitigate(h: Hero, dmg: number): number {
  // 퍽 '수호의 맹세'가 발동했으면 이번 전투 동안 받는 피해 감소
  const oath = (h.once ?? []).includes('oath') ? (h.mods?.oathPct ?? 0) : 0;
  const low = ((h.mods?.lowHpArmorPct ?? 0) > 0 && h.hp * 100 <= h.maxHp * 35 ? h.mods.lowHpArmorPct : 0) + oath;
  return Math.max(1, pct(pct(pct(dmg, 100 - currentWeapon(h).guardPct), 100 - h.gear.armorPct), 100 - low));
}

function changeDistance(enc: Encounter, delta: number): void {
  enc.distance = clamp(enc.distance + delta, 1, MAX_DISTANCE);
}

/** 영웅이 피해를 받는다. 체력이 0이 되면 사망 (퍽 '불사': 한 판에 한 번 체력 1로 버틴다) */
export function hurtHero(state: GameState, dmg: number, reason = '전투에서 쓰러졌다'): void {
  const h = state.hero;
  addTrainXp(state, 'vitality', Math.ceil(Math.min(dmg, h.hp) / 6));
  h.hp = Math.max(0, h.hp - dmg);
  if (h.hp > 0) return;
  if ((h.mods?.cheatDeath ?? 0) > 0 && !h.cheatDeathUsed) {
    h.cheatDeathUsed = true;
    h.hp = 1;
    if (h.classId === 'mage') {
      const sh = Math.max(1, pct(h.maxHp, 20));
      h.shield = Math.min(h.maxHp, (h.shield ?? 0) + sh);
      log(state, 'perk', `대마법사의 유산! 체력 1 · 보호막 +${sh}`);
    } else {
      log(state, 'perk', '불사! 쓰러지지 않고 버텼다 (체력 1)');
    }
    return;
  }
  state.phase = 'dead';
  state.endReason = reason;
  log(state, 'dead', `${reason}… 모든 장비를 잃었다`);
}

function endEncounter(state: GameState): void {
  const enc = state.encounter;
  state.phase = 'explore';
  state.encounter = null;
  state.hero.combatGauge = 0;
  state.hero.shield = 0;
  if (enc !== null) releaseMonsters(state, enc);
}

/** 전투에서 풀려난 몬스터 (전투 끝·후퇴·파티원이 쓰러짐): 시전을 멈추고 다른 상대를 찾을 수 있게 */
export function releaseMonsters(state: GameState, enc: Encounter): void {
  for (const id of [enc.leaderId, ...enc.followerIds]) {
    const m = state.monsters[id];
    if (m === undefined) continue;
    m.castingCheckId = -1;
    m.debuffs = [];
    if (m.engaged === state.me) m.engaged = -1;
  }
}

function log(state: GameState, type: EventType, text: string, extra?: { grade?: Grade; fx?: CombatFx }): void {
  const ev: GameEvent = { type, text };
  if (extra?.grade !== undefined) ev.grade = extra.grade;
  if (extra?.fx !== undefined) ev.fx = extra.fx;
  state.events.push(ev);
}
