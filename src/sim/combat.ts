// 1:1 결투. 행동 게이지가 차면 플레이어가 직접 행동을 고른다(기본 공격·직업 스킬·무기 스킬·이동, 예약 불가).
// 거리·사거리 + 스킬체크(받아치기·요격·비전 역장) + 긴급 물러나기 회피 + 반격·무력화·그로기 + 무리(후위·증원).
import { DEEP_POTION_PCT, deepRule, RISE_HP_PCT } from './deep';
import { bossFell, bossMark, deed, deedAll } from './deeds';
import { contractStep, runXpPct } from './run';
import { byGrowth, floorDmgPct, grownPct } from './floors';
import { stageFloor } from './bossStage';
import { groundBlocked } from './ground';
import {
  bossDamageDealtPct, bossDamageTakenPct, bossGuardBonus, initBossEncounter, isRealBoss, onBossCheckResolved, onBossHit, onBossKilled, onMalokDealDamage, onVladDealDamage, tickBossCombat, spawnBoneKingGuards } from './boss';
import { defOf, isStrong } from './monsters';
import {
  isBlockingTile, BACKSTEP_BOSS_EVADE_PCT, BACKSTEP_CD_TICKS, BACKSTEP_PENALTY_MELEE_PCT, BACKSTEP_PENALTY_RANGED_PCT, BACKSTEP_PRE_EVADE_TICKS, GAUGE_MAX, TURN_TICKS, GROGGY_BARB_MAX_HITS, GROGGY_BARB_MIN_HITS, GROGGY_CRIT_PCT, GROGGY_ROGUE_MAX_SPOTS, GROGGY_ROGUE_MIN_SPOTS, GROGGY_SLASH_MAX_HITS, GROGGY_SLASH_MIN_HITS, GROGGY_SLASH_TICKS_PER_HIT, GROGGY_TICKS, HERO_ACT_PAUSE_TICKS, ITEM_CD_TICKS, MAGE_CAST_MAX_PCT, MAGE_CAST_MID_PCT, MAGE_CAST_MIN_PCT, MAGE_QUICK_CAST_PCT, MAX_DISTANCE, RANGED_DIST_DMG_PCT, RANGER_AIM_MAX_PCT, RANGER_AIM_MID_PCT, RANGER_AIM_MIN_PCT, RANGER_QUICK_SHOT_PCT, REGROUP_TICKS, RETREAT_CD_TICKS, RETREAT_IMMUNE_TICKS, RETREAT_STUN_TICKS, SPRINT_RESUME, SWAP_CD_TICKS, TICK_MS,
} from './constants';
import { ADV_SKILL_SLOTS, SKILL_SLOTS,
  CLASS_SKILL_LEVELS, CLASS_SKILLS, isBowWeapon, CLASSES, DEBUFF_LABEL, DMG_COLOR, FAMILY_NAME, POISON_MAX_STACKS, SKILL_IDS, SKILLS, SPELL_ELEMENT, SLOW_PCT, WEAKEN_PCT, WEAPONS, skillCoef, skillCoefParts, skillDmgType, skillFamily, type ClassId, type DebuffKind, type DebuffSpec, type DmgType, type Grade, type ItemId, type SkillId, type WeaponDef,
} from './data';
import { BASIC_PCT, bursts, costNow, gainMomentum, hasMomentum, fillMomentum, MOMENTUM_CD_PCT, MOMENTUM_MAX, MOMENTUM_WAYS, momentumOf, momentumStart, skillCost } from './momentum';
import { josa } from './josa';
import { CLOSE_HEAL_PCT, closeKill, DARK_SHOT_PCT, darkShot, farShot, FRAIL_GUARD, FRAIL_PCT, isFrail, MELEE_PCT, tossSpot } from './reach';
import { anyHero, fullPact, has, offerAll, pactBlast, pactPower } from './pacts';
import { isWeaponArtifact, type ArtifactId } from './artifacts';
import { addGoldToPouch, addToBag, bagCount, consumeFromBag, createCorpse, dropItemHere, rangerMissingBow, recomputeHero } from './inventory';
import { addTrainXp } from './camp';
import { ITEM_BASES, THROW_STATS, itemTitle, makeItem, monsterLoot, rollItem } from './items';
import { rngNext, rngPercent } from './rng';
import type { TurnWind, Check, CombatFx, Debuff, Encounter, EventType, GameEvent, GameState, Hero, HeroAction, Monster, PerkFx, PerkRunFx, SkillFx } from './types';
import { allOver, eachHero, heroAt, isActive, nearHero } from './heroes';
import { hasLineOfSight } from './vision';
import { roleOf } from './roles';
import { type Gain, mastGain, mastKey, mastTrap } from './mastery';
import { isLit, snuff } from './torch';
import { breakChant, SHELL_PCT, VEIL_PCT } from './moves';
import { breakDoom, inStance, isUnder, splitOnDeath, STANCE_PCT, UNDER_PCT } from './tricks';
import { FLEE_HIT_PCT, WARD_CUT_PCT, wardOf } from './tactics';
import { CHIEF_CUT_PCT, CHIEF_RANGE, underChief } from './squads';
import { clamp, manhattan, pct } from './util';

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

/** 재주의 쿨타임 감소를 적용한 실제 쿨타임. full: 기세를 쓰지 않는 곳(투기장 · 싸움 밖의 응급 처치)은 줄이지 않는다 */
export function effectiveCd(h: Hero, id: SkillId, full = false): number {
  const spell = h.classId === 'mage' && CLASS_SKILLS.mage.includes(id) ? (h.mods?.spellCdrPct ?? 0) : 0;
  const cycle = (h.pkRun?.fams?.length ?? 0) >= 5 ? (h.mods?.familyCyclePct ?? 0) : 0;
  return Math.max(1, pct(pct(SKILLS[id].cd, full ? 100 : MOMENTUM_CD_PCT), Math.max(10, 100 - h.derived.cdrPct - spell - cycle)));
}

/**
 * '직업'(which 0) · '직업 2'(which 1) 버튼에 나가는 스킬.
 * v9.8: 모두 네 칸. 마법사는 스크롤북의 주문이 차례로 들어간다 (예전에는 하나를 골라 썼다).
 */
export function equippedClassSkill(h: Hero, which: number): SkillId | undefined {
  const cs = h.classSkills ?? [];
  // 모험가는 해금해서 낀 것만 (직업 기본 스킬을 공짜로 주지 않는다)
  const adv = h.adv !== undefined;
  if (which >= ADV_SKILL_SLOTS) return undefined;
  return cs[which] ?? (which === 0 && !adv ? CLASSES[h.classId].classSkill : undefined);
}

/** 마법사 스크롤북에서 주문을 고른다 (등록한 칸만) */
export function selectSpell(state: GameState, index: number): void {
  const h = state.hero;
  if (h.classId !== 'mage') return;
  if (!Number.isInteger(index) || index < 0 || index >= (h.classSkills?.length ?? 0)) return;
  if ((h.spellSel ?? 0) === index) return;
  h.spellSel = index;
  log(state, 'info', `스크롤북: ${SKILLS[h.classSkills[index]].name} 준비`);
}

/** 몬스터가 내 공격을 받아칠 확률 (재주·장비 코스트로 감소) */
export function effectiveGuard(state: GameState, m: Monster): number {
  return clamp(defOf(state, m).guardPct + bossGuardBonus(m) - state.hero.derived.guardPierce, 0, 85);
}

/** 그로기 지속 시간(틱)과 직업 특색에 비례한 피니시 횟수 */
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
  label: string;
  ok: boolean;
  note: string;
  color?: string;
}

/** 행동 게이지가 가득 차서 행동을 기다리는 중인지 */
export function heroReady(h: Hero): boolean {
  return h.combatGauge >= GAUGE_MAX;
}

/** 공격 패턴이 진행 중이거나 직전(적 게이지 60% 이상)인지 — 이때 물러나기는 게이지와 무관하게 잠기지 않는다 */
export function isPatternImminent(state: GameState, enc: Encounter): boolean {
  if (enc.checks.some((c) => c.grade === null)) return true;
  const leader = state.monsters[enc.leaderId];
  if (leader === undefined || !leader.alive || leader.groggy > 0) return false;
  return leader.castingCheckId !== -1 || leader.combatGauge >= Math.floor((GAUGE_MAX * 60) / 100);
}

export function heroActionInfo(state: GameState, enc: Encounter): Record<HeroAction, ActionInfo> {
  const h = state.hero;
  const w = currentWeapon(h);
  const d = enc.distance;
  const skill = (id: SkillId, cls: boolean): ActionInfo => {
    const s = SKILLS[id];
    // 모험가: 직업 스킬은 그 계열 무기를 들었을 때만
    if (cls && h.adv !== undefined) {
      const fam = skillFamily(id);
      if (fam !== null && fam !== h.classId && !spellbladeSkill(h, id)) return { label: s.name, ok: false, note: `${FAMILY_NAME[fam]} 필요` };
    }
    const outOfRange = d < s.minRange || d > s.maxRange;
    const need = costNow(state, id, CLASS_SKILLS.mage.includes(id));
    const short = need > momentumOf(h);
    if (h.skillCds[id] > 0 || short) {
      const price = cls ? (h.mods?.bloodPricePct ?? 0) : 0;
      if (price > 0 && !outOfRange) return { label: s.name, ok: true, note: `체력 -${Math.max(1, pct(h.maxHp, price))}` };
      if (h.skillCds[id] <= 0) return { label: s.name, ok: false, note: `기세가 모자란다 (${momentumOf(h)}/${need}). 기본 공격과 막기로 모으자` };
      return { label: s.name, ok: false, note: `${((h.skillCds[id] * TICK_MS) / 1000).toFixed(1)}초` };
    }
    if (outOfRange) return { label: s.name, ok: false, note: `거리 ${s.minRange}~${s.maxRange}만` };
    const blk = skillSpecialBlock(state, enc, id);
    if (blk !== null) return { label: s.name, ok: false, note: blk };
    const est = s.noHit === true ? '' : ` · ${skillDamage(h, id, d)}`;
    const parts = skillCoefParts(id);
    return { label: s.name, ok: true, note: `${skillCoef(id)}${est}`, color: parts[0]?.color };
  };
  const cs0 = equippedClassSkill(h, 0);
  const cs1 = equippedClassSkill(h, 1);
  const emptyNote = h.adv !== undefined ? (h.classId === 'mage' ? '스크롤북이 비었다' : '스킬 서적으로 해금') : '';
  const classSkill1: ActionInfo = cs0 !== undefined ? skill(cs0, true) : { label: '빈 칸', ok: false, note: emptyNote };
  const classSkill2: ActionInfo =
    cs1 !== undefined
      ? skill(cs1, true)
      : { label: '빈 칸', ok: false, note: h.adv !== undefined ? emptyNote : `직업 스킬 2 (Lv ${CLASS_SKILL_LEVELS[1]}~)` };
  const extra = (i: number): ActionInfo => {
    const id = equippedClassSkill(h, i);
    return id !== undefined ? skill(id, true) : { label: '빈 칸', ok: false, note: emptyNote };
  };
  const distMult = w.ranged ? rangedDistPct(h, d) : 100;
  const isMagic = w.dmgType === 'magic';
  // QA 8: 원거리 무기 기본 공격은 사거리 제한 없이 전 거리에서 공격 가능(거리별 데미지 계수 적용)
  const axeThrow = axeThrowOk(h, d);
  const basic: ActionInfo =
    !w.ranged && d > w.maxRange && !axeThrow
      ? { label: '다가가기', ok: true, note: `사거리 밖 (${w.minRange}~${w.maxRange})` }
      : h.classId === 'ranger' && w.ranged
        ? { label: '빠른 속사', ok: true, note: `전 거리 ${distMult}% · Q ${pct(basicDamage(h, d), RANGER_QUICK_SHOT_PCT)}`, color: DMG_COLOR.phys }
        : h.classId === 'mage' && isMagic
          ? { label: '비전탄', ok: true, note: `전 거리 ${distMult}% · 빠른 ${pct(basicDamage(h, d), MAGE_QUICK_CAST_PCT)}`, color: DMG_COLOR.magic }
          : { label: '기본 공격', ok: true, note: `${isMagic ? '마법' : '물리'} ${distMult}% · ${basicDamage(h, d)}`, color: isMagic ? DMG_COLOR.magic : DMG_COLOR.phys };
  const approach: ActionInfo = { label: '다가가기', ok: d > 1, note: d > 1 ? '거리 -1' : '이미 근접' };
  const imminent = isPatternImminent(state, enc);
  const retreatStep: ActionInfo =
    h.backstepCd > 0
      ? { label: '물러나기', ok: false, note: `${((h.backstepCd * TICK_MS) / 1000).toFixed(1)}초` }
      : imminent
        ? { label: '긴급 회피', ok: true, note: d < MAX_DISTANCE ? '회피 · 거리 +1' : '긴급 백스텝 회피' }
        : { label: '물러나기', ok: d < MAX_DISTANCE, note: d < MAX_DISTANCE ? '거리 +1' : '이미 원거리' };
  const move: ActionInfo = w.ranged ? retreatStep : approach;
  if (rangerMissingBow(state)) {
    const locked = (a: ActionInfo): ActionInfo => ({ label: a.label, ok: false, note: '활 장착 필요' });
    return {
      basic: locked(basic),
      classSkill: locked(classSkill1),
      classSkill2: locked(classSkill2),
      classSkill3: locked(extra(2)),
      classSkill4: locked(extra(3)),
      weaponSkill: locked(skill(w.skill, false)),
      approach,
      retreatStep,
      move,
    };
  }
  return { basic, classSkill: classSkill1, classSkill2, classSkill3: extra(2), classSkill4: extra(3), weaponSkill: skill(w.skill, false), approach, retreatStep, move };
}

export function skillDamage(h: Hero, id: SkillId, dist?: number): number {
  const s = SKILLS[id];
  const distMult = dist !== undefined && currentWeapon(h).ranged ? rangedDistPct(h, dist) : 100;
  return Math.max(1, pct(pct(pct(currentWeapon(h).damage, s.powerPct), distMult), 100 + powerBonusOf(h, skillDmgType(id))));
}

export function basicDamage(h: Hero, dist?: number): number {
  const w = currentWeapon(h);
  const distMult = dist !== undefined && w.ranged ? rangedDistPct(h, dist) : 100;
  return Math.max(1, pct(pct(w.damage, distMult), 100 + powerBonusOf(h, w.dmgType ?? 'phys')));
}

export function retreatChance(state: GameState, enc: Encounter): number {
  const h0 = state.hero;
  if ((h0.mods?.smokeBomb ?? 0) > 0 && !(h0.once ?? []).includes('smoke')) return 100;
  const leader = state.monsters[enc.leaderId];
  const heroFill = state.hero.derived.moveFill;
  const monFill = defOf(state, leader).moveFill;
  const chance = 40 + (enc.distance - 1) * 15 + Math.trunc(((heroFill - monFill) * 50) / monFill) + state.hero.gear.retreatPct;
  return clamp(chance, 10, 90);
}

export function tickHeroCooldowns(h: Hero): void {
  h.stamina = Math.min(h.derived.staminaMax, h.stamina + h.derived.staminaRegen);
  if (h.winded && h.stamina >= SPRINT_RESUME) h.winded = false;
  for (const id of SKILL_IDS) if (h.skillCds[id] > 0) h.skillCds[id]--;
  if (h.swapCd > 0) h.swapCd--;
  if (h.itemCd > 0) h.itemCd--;
  if (h.retreatCd > 0) h.retreatCd--;
  if (h.backstepCd > 0) h.backstepCd--;
  if ((h.backstepEvadeTicks ?? 0) > 0) h.backstepEvadeTicks = (h.backstepEvadeTicks ?? 1) - 1;
}

// ---- 디버프 -----------------------------------------------------------------

export function hasDebuff(list: readonly Debuff[] | undefined, kind: DebuffKind): boolean {
  return (list ?? []).some((d) => d.kind === kind && d.ticks > 0);
}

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

function tickDebuffs(list: Debuff[], onDot: (kind: DebuffKind, dmg: number) => void): Debuff[] {
  for (const d of list) {
    d.ticks--;
    if ((d.kind === 'bleed' || d.kind === 'poison' || d.kind === 'pain' || d.kind === 'burn') && d.ticks >= 0 && d.ticks % 10 === 0) onDot(d.kind, Math.max(1, d.power * (d.kind === 'poison' ? d.stacks : 1)));
  }
  return list.filter((d) => d.ticks > 0);
}

export function tickHeroDebuffs(state: GameState): void {
  const h = state.hero;
  tickPerks(state);
  if (state.phase === 'dead') return;
  if ((h.debuffs ?? []).length === 0) return;
  h.debuffs = tickDebuffs(h.debuffs, (kind, raw) => {
    const dmg = kind === 'bleed' ? raw : mastTrap(h, raw);
    if (state.phase !== 'explore' && state.phase !== 'combat') return;
    addTrainXp(state, 'fortitude', 2);
    log(state, 'heroHit', `${DEBUFF_LABEL[kind]}: 피해 ${dmg}`, { fx: { target: 'hero', kind: 'hit', amount: dmg, label: DEBUFF_LABEL[kind] } });
    hurtHero(state, dmg, `${DEBUFF_LABEL[kind]}${kind === 'bleed' ? '로' : '으로'} 쓰러졌다`);
  });
}

/** 지속 시간 글: 턴제에서는 턴으로 */
const spanText = (state: GameState, ticks: number): string => (state.turn !== undefined ? `${Math.max(1, Math.ceil(ticks / TURN_TICKS))}턴` : `${((ticks * TICK_MS) / 1000).toFixed(1)}초`);

function debuffMonster(state: GameState, m: Monster, spec: DebuffSpec, stacks = 1): void {
  if (!m.alive) return;
  m.debuffs ??= [];
  const maxStacks = (state.hero.mods?.venomMaster ?? 0) > 0 ? 5 : POISON_MAX_STACKS;
  const d = applyDebuff(m.debuffs, spec, state.hero.gear.debuffDurPct ?? 0, stacks, maxStacks);
  const tail = d.kind === 'poison' ? ` ${d.stacks}중첩` : '';
  log(state, 'info', `${defOf(state, m).name}: ${DEBUFF_LABEL[d.kind]}${tail} ${spanText(state, d.ticks)}`);
}

export function debuffHero(state: GameState, spec: DebuffSpec): void {
  const h = state.hero;
  if (spec.kind === 'burn' && has(h, 'ash')) return;
  if ((spec.kind === 'slow' || spec.kind === 'weaken') && (h.mods?.steadfast ?? 0) > 0) {
    log(state, 'info', `굳건함: ${DEBUFF_LABEL[spec.kind]}에 걸리지 않았다`);
    return;
  }
  h.debuffs ??= [];
  const dd = applyDebuff(h.debuffs, spec, -(h.gear.debuffResPct ?? 0));
  addTrainXp(state, 'fortitude', 3);
  log(state, 'info', `${DEBUFF_LABEL[dd.kind]}에 걸렸다 (${spanText(state, dd.ticks)})`);
}

/** 전용 유물 패시브 활성 여부 (무기 유물은 현재 손에 든 활성 무기일 때만 적용) */
function hasActiveArtifact(state: GameState, id: ArtifactId): boolean {
  if (isWeaponArtifact(id)) {
    const slot = state.hero.weaponIdx === 0 ? 'main' : 'sub';
    const w = state.equipment[slot];
    return w !== null && w.rarity === 'artifact' && w.artifactId === id;
  }
  return (state.hero.gear.artifacts ?? []).includes(id);
}

/** 피격 처리: 「왕의 수호」 3세트 첫 피격 무효 발동 시 false(상태이상·흡혈도 함께 차단) */
export function takeHit(state: GameState, dmg: number, attacker?: Monster): boolean {
  const h = state.hero;
  if (dmg > 0 && has(h, 'ward') && (state.turn?.guard ?? '') === '' && skOf(h).warded !== true) {
    skOf(h).warded = true;
    log(state, 'perk', '돌가죽! 첫 공격을 막아 냈다', { fx: { target: 'hero', kind: 'evade', amount: 0, label: '돌가죽' } });
    return false;
  }
  const esc = h.mods?.lastEscapePct ?? 0;
  if (esc > 0 && dmg > 0 && state.extract !== null) dmg = Math.max(1, pct(dmg, 100 - esc));
  if (dmg > 0 && inCombat(state) && h.gear.activeSet === 'guardian' && !(h.once ?? []).includes('setGuardian')) {
    (h.once ??= []).push('setGuardian');
    log(state, 'perk', '왕의 수호 3세트! 첫 피격·상태이상 완전 무효', { fx: { target: 'hero', kind: 'evade', amount: 0, label: '절대 수호' } });
    return false;
  }
  if (dmg > 0 && inCombat(state) && hasActiveArtifact(state, 'guardianTear')) {
    const used = h.artCounters?.guardianTear ?? 0;
    if (used < 3) {
      (h.artCounters ??= {}).guardianTear = used + 1;
      dmg = Math.max(1, pct(dmg, 65));
      log(state, 'perk', `수호자의 눈물! 받는 피해 -35% (${used + 1}/3)`);
    }
  }
  const rawHit = dmg;
  let shieldedAll = false;
  if ((h.shield ?? 0) > 0 && dmg > 0) {
    const absorbed = Math.min(h.shield ?? 0, dmg);
    h.shield = (h.shield ?? 0) - absorbed;
    dmg -= absorbed;
    log(state, 'info', `마력 보호막이 피해 ${absorbed} 흡수${(h.shield ?? 0) > 0 ? ` (남음 ${h.shield})` : ' (소멸)'}`);
    if (dmg <= 0) shieldedAll = true;
  }
  if (!shieldedAll) {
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
    if (now > 0) perkOnHurt(state);
  }
  if (rawHit > 0 && h.hp > 0 && inCombat(state) && h.classId === 'barbarian' && !hasMomentum(state)) {
    const prev = h.rage ?? 0;
    h.rage = Math.min(100, prev + 20);
    if (prev < 100 && h.rage >= 100) log(state, 'perk', '분노 100! 다음 스킬이 광전사 폭주로 발동한다');
  }
  if (rawHit > 0 && h.hp > 0 && inCombat(state) && state.encounter !== null && hasActiveArtifact(state, 'abyssalPlate')) {
    const hits = (h.artCounters?.abyssalPlate ?? 0) + 1;
    (h.artCounters ??= {}).abyssalPlate = hits;
    if (hits % 3 === 0) {
      const target = attacker !== undefined && attacker.alive ? attacker : state.monsters[state.encounter.leaderId];
      if (target !== undefined && target.alive) {
        const back = Math.max(1, pct(rawHit, 40));
        log(state, 'perk', `심연의 철갑! 피해 ${back} 반사 · 무력화 15`);
        damageMonster(state, state.encounter, target, back, 15, '심연의 가시');
      }
    }
  }
  return true;
}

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
    log(state, 'perk', '광전사! 한 번 더 행동할 수 있다');
  }
  if (m.oathPct > 0 && h.hp * 100 < h.maxHp * 50 && !h.once.includes('oath')) {
    h.once.push('oath');
    log(state, 'perk', `수호의 맹세! 이번 전투 동안 받는 피해 -${m.oathPct}%`);
  }
  if (h.gear.activeSet === 'immortal' && h.hp * 100 <= h.maxHp * 35 && !h.once.includes('setImmortal')) {
    h.once.push('setImmortal');
    const amt = Math.max(1, pct(h.maxHp, 18));
    h.hp = Math.min(h.maxHp, h.hp + amt);
    const isDot = (k: string): boolean => k === 'bleed' || k === 'poison' || k === 'burn';
    const cured = (h.debuffs ?? []).some((d) => isDot(d.kind));
    h.debuffs = (h.debuffs ?? []).filter((d) => !isDot(d.kind));
    log(state, 'perk', `불멸의 핵 3세트! 체력 +${amt}${cured ? ' · 출혈·독·화상 해제' : ''}`, { fx: { target: 'hero', kind: 'heal', amount: amt, label: '불멸의 재생' } });
  }
  if (hasActiveArtifact(state, 'phoenixAshCloak') && h.hp * 100 <= h.maxHp * 25 && !h.once.includes('artPhoenix')) {
    h.once.push('artPhoenix');
    const sh = Math.max(1, pct(h.maxHp, 20));
    h.shield = Math.min(h.maxHp, (h.shield ?? 0) + sh);
    const leader = state.encounter !== null ? state.monsters[state.encounter.leaderId] : undefined;
    if (leader !== undefined && leader.alive) debuffMonster(state, leader, { kind: 'burn', ticks: 40, power: 4 });
    log(state, 'perk', `불사조의 잿빛 망토! 보호막 +${sh} · 적 화상`, { fx: { target: 'hero', kind: 'heal', amount: sh, label: '잿빛 부활', magic: true } });
  }
}

function enterGroggy(state: GameState, enc: Encounter, m: Monster, prefix?: string, extraTicks = 0): void {
  m.poise = 0;
  m.groggy = GROGGY_TICKS + (state.hero.mods?.groggyTicks ?? 0) + extraTicks;
  m.groggyTotal = m.groggy;
  const cls = state.hero.classId;
  const hits = groggySlashCount(m.groggy, cls);
  m.groggyHitsMax = hits;
  m.groggyHitsLeft = hits;
  const hasRogue =
    cls === 'rogue';
  const spotCount = cls === 'rogue' ? hits : groggySlashCount(m.groggy, 'rogue');
  m.groggySpots = hasRogue ? makeGroggySpots(state.seed, m.id, state.tick, spotCount) : undefined;
  m.combatGauge = 0;
  cancelChecks(enc, m);
  if (m.id === enc.leaderId) {
    for (const fid of enc.followerIds) cancelChecks(enc, state.monsters[fid]);
  }
  const head = prefix !== undefined ? `${prefix}: ${defOf(state, m).name}` : defOf(state, m).name;
  const tag = '때리면 모두 치명타';
  const msg = `${head} 그로기! ${((m.groggy * TICK_MS) / 1000).toFixed(1)}초 · ${tag}`;
  log(state, 'groggy', msg);
  onGroggy(state, enc);
}

function makeGroggy(state: GameState, enc: Encounter, m: Monster, why: string, extraTicks = 0): void {
  if (!m.alive || m.groggy > 0) return;
  enterGroggy(state, enc, m, why, extraTicks);
}

function applyBossPoise(state: GameState, enc: Encounter, m: Monster, amount: number, why: string): void {
  if (!m.alive || m.groggy > 0 || amount <= 0) return;
  m.poise -= amount;
  if (m.poise <= 0) enterGroggy(state, enc, m, why);
}

function onGroggy(state: GameState, enc: Encounter): void {
  if ((state.hero.mods?.warlord ?? 0) === 0) return;
  for (const id of [enc.leaderId, ...enc.followerIds]) {
    const x = state.monsters[id];
    if (!x.alive) continue;
    x.combatGauge = 0;
    cancelChecks(enc, x);
    if (state.turn !== undefined) x.stun = Math.max(x.stun, TURN_TICKS);
  }
  log(state, 'perk', '전장의 지배자! 무리 전체가 움찔했다');
}

function slowed(fill: number, list: readonly Debuff[] | undefined): number {
  return hasDebuff(list, 'slow') ? Math.max(1, pct(fill, 100 - SLOW_PCT)) : fill;
}

function weakened(dmg: number, list: readonly Debuff[] | undefined): number {
  return hasDebuff(list, 'weaken') ? Math.max(1, pct(dmg, 100 - WEAKEN_PCT)) : dmg;
}

export { slowed as slowedFill };

// ---- 조우 ------------------------------------------------------------------

export function startEncounter(state: GameState, leader: Monster): void {
  const h = state.hero;
  leader.active = true;
  // 나와 같은 칸이면 옆으로 비켜 세운다
  if (leader.x === h.x && leader.y === h.y) {
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const x = h.x + dx;
      const y = h.y + dy;
      if (x < 0 || y < 0 || x >= state.width || y >= state.height || isBlockingTile(state.tiles[y * state.width + x])) continue;
      if (state.monsters.some((o) => o.alive && o !== leader && o.x === x && o.y === y)) continue;
      leader.x = x;
      leader.y = y;
      break;
    }
  }
  log(state, 'warn', `${defOf(state, leader).name}이(가) 덤벼든다!`);
}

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

function tickMonsterCds(state: GameState, enc: Encounter): void {
  for (const id of [enc.leaderId, ...enc.followerIds]) {
    const m = state.monsters[id];
    if (m.alive && (m.debuffs ?? []).length > 0) {
      m.debuffs = tickDebuffs(m.debuffs, (kind, dmg) => {
        if (m.alive && inCombat(state)) {
          damageMonster(state, enc, m, anyHero(state, (q) => fullPact(q, 'plague')) ? dmg * 2 : dmg, 0, DEBUFF_LABEL[kind]);
          perkOnDot(state, kind, dmg);
        }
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

function spellVfxOf(id: SkillId | null): CombatFx['spellVfx'] {
  switch (id) {
    case 'fireball':
    case 'emberBolt':
      return 'fireball';
    case 'frostNova':
    case 'frostLance':
      return 'frost';
    case 'thunderbolt':
    case 'chainLightning':
      return 'lightning';
    case 'arcaneShield':
    case 'timeWarp':
      return 'shield';
    case 'meteor':
      return 'meteor';
    default:
      return 'arcane';
  }
}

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

/** 공격·스킬 행동 시작 시 3타 주기 전용 유물(현자의 성좌관·폭풍의 사냥꾼) 발동 */
function beginArtifactAction(state: GameState): { extraPct: number; pierceGuard: boolean } {
  const h = state.hero;
  let extraPct = 0;
  let pierceGuard = false;
  if (hasActiveArtifact(state, 'sageCrown')) {
    const cnt = (h.artCounters?.sageCrown ?? 0) + 1;
    (h.artCounters ??= {}).sageCrown = cnt;
    if (cnt % 3 === 0) {
      extraPct += 35;
      const sh = Math.max(1, pct(h.maxHp, 10));
      h.shield = Math.min(h.maxHp, (h.shield ?? 0) + sh);
      log(state, 'perk', `현자의 성좌관! 피해/주문력 +35% · 보호막 +${sh}`, { fx: { target: 'hero', kind: 'heal', amount: sh, label: '성좌 공명', magic: true } });
    }
  }
  if (hasActiveArtifact(state, 'stormHunterBow')) {
    const cnt = (h.artCounters?.stormHunterBow ?? 0) + 1;
    (h.artCounters ??= {}).stormHunterBow = cnt;
    if (cnt % 3 === 0) {
      extraPct += 45;
      pierceGuard = true;
      log(state, 'perk', '폭풍의 사냥꾼! 방어 무시 번개 화살 (+45%)');
    }
  }
  return { extraPct, pierceGuard };
}

/** 마법 시전 후 무기 유물 패시브 발동 (별빛의 서 · 태양의 홀 · 영겁의 대지팡이) */
function afterMagicArtifactCast(state: GameState): void {
  if (!inCombat(state)) return;
  const h = state.hero;
  if (hasActiveArtifact(state, 'starlightTome')) {
    const cnt = (h.artCounters?.starlightTome ?? 0) + 1;
    (h.artCounters ??= {}).starlightTome = cnt;
    if (cnt % 2 === 0) {
      for (const sid of SKILL_IDS) if (h.skillCds[sid] > 0) h.skillCds[sid] = Math.max(0, h.skillCds[sid] - 10);
      log(state, 'perk', '별빛의 서! 모든 스킬 쿨타임 -1.0초');
    }
  }
  if (hasActiveArtifact(state, 'solarScepter')) {
    const cnt = (h.artCounters?.solarScepter ?? 0) + 1;
    (h.artCounters ??= {}).solarScepter = cnt;
    if (cnt % 2 === 0) {
      h.combatGauge = Math.min(GAUGE_MAX, h.combatGauge + pct(GAUGE_MAX, 25));
      log(state, 'perk', '태양의 홀! 추가 행동 +25%');
    }
  }
  if (hasActiveArtifact(state, 'eternalStaff')) {
    const sh = Math.max(1, pct(h.maxHp, 8));
    h.shield = Math.min(h.maxHp, (h.shield ?? 0) + sh);
    log(state, 'perk', `영겁의 대지팡이! 보호막 +${sh}`, { fx: { target: 'hero', kind: 'heal', amount: sh, label: '영겁의 성좌', magic: true } });
  }
}

interface MeleeAttackEval {
  mult: number;
  grade: 'perfect' | 'good' | 'quick' | 'whiff';
  bonusRes: boolean;
}

/**
 * v2.0 무기별 공격 조작: 단순 터치(점수 없음)는 90%.
 * 검(방향 긋기) 완벽 125% · 도끼(힘 모으기) 완벽 140%, 너무 오래 쥐면 헛스윙 65% · 단검(급소 3곳 순서 연타) 완벽 120% + 확정 치명
 */
function evalMeleeAttack(meleeScore: number | undefined, cls: ClassId): MeleeAttackEval {
  if (typeof meleeScore !== 'number' || !Number.isFinite(meleeScore)) {
    return { mult: 90, grade: 'quick', bonusRes: false };
  }
  const sc = clamp(Math.floor(meleeScore), 0, 100);
  if (sc >= 80) return { mult: cls === 'barbarian' ? 140 : cls === 'warrior' ? 125 : 120, grade: 'perfect', bonusRes: true };
  if (cls === 'barbarian' && sc < 30) return { mult: 65, grade: 'whiff', bonusRes: false };
  return { mult: 100, grade: 'good', bonusRes: false };
}

function heroAct(state: GameState, enc: Encounter, action: HeroAction, aimScore?: number, runeScore?: number, meleeScore?: number): void {
  const h = state.hero;
  const w = currentWeapon(h);
  const isStepBack = action === 'retreatStep' || (action === 'move' && w.ranged);
  const emergency = isStepBack && isPatternImminent(state, enc);

  if (isStepBack) {
    if (h.backstepCd > 0) return;
    if (!heroReady(h) && !emergency) return;
    const info = heroActionInfo(state, enc).retreatStep;
    if (!info.ok) return;
    if (!emergency) h.combatGauge = 0;
    if (enc.distance < MAX_DISTANCE) changeDistance(enc, 1);

    const cdMult = emergency ? (w.ranged ? BACKSTEP_PENALTY_RANGED_PCT : BACKSTEP_PENALTY_MELEE_PCT) : 100;
    const cd = pct(BACKSTEP_CD_TICKS, cdMult);
    h.backstepCd = cd;
    h.backstepCdMax = cd;
    addTrainXp(state, 'agilityTrain', 3);

    const refund = h.mods?.backstepRefundPct ?? 0;
    if (refund > 0) {
      h.combatGauge = Math.min(GAUGE_MAX, Math.max(h.combatGauge, pct(GAUGE_MAX, refund)));
      log(state, 'perk', `가벼운 발걸음! 추가 행동 +${refund}%`);
    }

    if (emergency) {
      const openChecks = enc.checks.filter((c) => c.grade === null).sort((a, b) => a.impactTick - b.impactTick || a.id - b.id);
      if (openChecks.length > 0) {
        const targetCheck = openChecks[0];
        const attacker = state.monsters[targetCheck.monsterId];
        const isBoss = attacker !== undefined && defOf(state, attacker).boss === true;
        const dodged = !isBoss || rngPercent(state) < BACKSTEP_BOSS_EVADE_PCT;
        if (dodged) {
          targetCheck.evaded = true;
          targetCheck.grade = 'perfect';
          log(state, 'heroAct', `긴급 물러나기 회피! (${targetCheck.name} 회피 · 쿨타임 ${((cd * TICK_MS) / 1000).toFixed(1)}초)`, {
            fx: { target: 'hero', kind: 'evade', amount: 0, label: '긴급 회피' },
          });
        } else {
          log(state, 'heroAct', `긴급 물러나기! 보스 공격 회피 실패 (50%) · 쿨타임 ${((cd * TICK_MS) / 1000).toFixed(1)}초`, {
            fx: { target: 'enemy', kind: 'cast', amount: 0, label: '물러나기' },
          });
        }
      } else {
        h.backstepEvadeTicks = BACKSTEP_PRE_EVADE_TICKS;
        log(state, 'heroAct', `선제 물러나기 회피! (거리 ${enc.distance} · 쿨타임 ${((cd * TICK_MS) / 1000).toFixed(1)}초)`, {
          fx: { target: 'hero', kind: 'evade', amount: 0, label: '선제 회피' },
        });
      }
    } else {
      log(state, 'heroAct', `뒤로 물러났다 (거리 ${enc.distance})`, { fx: { target: 'enemy', kind: 'cast', amount: 0, label: '물러나기' } });
    }
    return;
  }

  if (!heroReady(h)) return;
  if (rangerMissingBow(state) && (action === 'basic' || action === 'weaponSkill' || (SKILL_SLOTS as readonly string[]).includes(action))) {
    log(state, 'warn', '활을 장착해야 공격·스킬을 사용할 수 있다 (가방에서 활 장착)');
    return;
  }
  const info = heroActionInfo(state, enc)[action];
  if (!info.ok) return;
  h.combatGauge = 0;
  skOf(h).ready = enc.heroReadyTicks;
  enc.heroReadyTicks = 0;
  enc.pauseTicks = Math.max(enc.pauseTicks ?? 0, HERO_ACT_PAUSE_TICKS);

  switch (action) {
    case 'classSkill':
    case 'classSkill2':
    case 'classSkill3':
    case 'classSkill4':
    case 'weaponSkill': {
      const id = action === 'weaponSkill' ? w.skill : equippedClassSkill(h, SKILL_SLOTS.indexOf(action));
      if (id === undefined) return;
      if (h.skillCds[id] > 0 || costNow(state, id, CLASS_SKILLS.mage.includes(id)) > momentumOf(h)) {
        const cost = Math.max(1, pct(h.maxHp, h.mods?.bloodPricePct ?? 0));
        h.hp = Math.max(1, h.hp - cost);
        perkPaidHp(state, cost);
        log(state, 'perk', `피의 대가! 체력 -${cost}`, { fx: { target: 'hero', kind: 'hit', amount: cost, label: '피의 대가' } });
        lowHpPerks(state);
      }
      const sk = SKILLS[id];
      const isMageMagic = h.classId === 'mage' && skillDmgType(id) === 'magic';
      const isMeleeAttackSkill =
        (h.classId === 'warrior' || h.classId === 'barbarian' || h.classId === 'rogue') &&
        !w.ranged &&
        sk.powerPct > 0;
      const rune = isMageMagic ? evalMageRune(h, runeScore) : null;
      const melee = isMeleeAttackSkill ? evalMeleeAttack(meleeScore, h.classId) : null;
      if (melee?.grade === 'perfect' && h.classId === 'rogue') h.nextCrit = true;
      const runeShape = action === 'classSkill' ? 'triangle' : action === 'weaponSkill' ? 'zigzag' : 'circle';
      const castDebuff = sk.debuff?.kind;
      const castLabel =
        rune !== null && rune.grade === 'perfect'
          ? `${sk.name} 완벽 시전!`
          : melee !== null && melee.grade === 'perfect'
            ? `${sk.name} 완벽 일격!`
            : sk.name;
      log(state, 'heroAct', `${castLabel}!`, {
        fx: {
          target: 'enemy',
          kind: 'cast',
          amount: 0,
          label: castLabel,
          ranged: w.ranged,
          ...(isMageMagic ? { magic: true, spellVfx: spellVfxOf(id) } : {}),
          ...(rune !== null ? { runeGrade: rune.grade, runeShape, ...(rune.score !== undefined ? { score: rune.score } : {}) } : {}),
          ...(melee !== null ? { meleeGrade: melee.grade } : {}),
          ...(castDebuff !== undefined ? { debuff: castDebuff } : {}),
        },
      });
      const artFx = beginArtifactAction(state);
      useHeroSkill(state, enc, id, action !== 'weaponSkill', rune, artFx, melee);
      if (skillDmgType(id) === 'magic') afterMagicArtifactCast(state);
      return;
    }
    case 'approach':
    case 'move':
      changeDistance(enc, -1);
      log(state, 'heroAct', `다가갔다 (거리 ${enc.distance})`, { fx: { target: 'enemy', kind: 'cast', amount: 0, label: '다가가기' } });
      return;
    case 'basic': {
      const d = enc.distance;
      if (!w.ranged && d > w.maxRange && !axeThrowOk(h, d)) {
        changeDistance(enc, -1);
        log(state, 'heroAct', `다가갔다 (거리 ${enc.distance})`, { fx: { target: 'enemy', kind: 'cast', amount: 0, label: '다가가기' } });
        return;
      }
      const distMult = w.ranged ? rangedDistPct(h, d) : 100;
      const target = state.monsters[enc.leaderId];
      // 화살 회수: 기본 공격마다 다른 스킬 쿨타임 1초
      const kfa = h.sk;
      if (kfa !== undefined && (kfa.arrows ?? 0) > 0) {
        kfa.arrows = (kfa.arrows ?? 1) - 1;
        if (hasMomentum(state)) {
          gainMomentum(state, 1);
          log(state, 'perk', `화살 회수: 기세 +1 (${kfa.arrows}번 남음)`);
        } else {
          for (const sid of h.classSkills ?? []) if (h.skillCds[sid] > 0 && sid !== 'bwRecover') h.skillCds[sid] = Math.max(0, h.skillCds[sid] - 10);
          log(state, 'perk', `화살 회수: 스킬 쿨타임 -1턴 (${kfa.arrows}번 남음)`);
        }
      }
      const opener = takeOpener(state, target);
      const artFx = beginArtifactAction(state);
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
            extraPct: artFx.extraPct,
            opener,
            pierceGuard: artFx.pierceGuard || (aimGrade === 'bullseye' && sweetBonus > 0),
          });
        } else {
          const finalPct = pct(RANGER_QUICK_SHOT_PCT, distMult);
          log(state, 'heroAct', `빠른 속사 (${distMult}%)`, {
            fx: { target: 'enemy', kind: 'cast', amount: 0, label: '빠른 속사', ranged: true, aimGrade: 'quick' },
          });
          heroStrike(state, enc, target, w.damage, finalPct, 5, '빠른 속사', { extraPct: artFx.extraPct, pierceGuard: artFx.pierceGuard, opener });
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
            spellVfx: 'arcane',
            ...(rune.score !== undefined ? { score: rune.score } : {}),
            ...(basicDebuff !== undefined ? { debuff: basicDebuff } : {}),
          },
        });
        const eternalBonus = rune.grade === 'perfect' && hasActiveArtifact(state, 'eternalStaff') ? 30 : 0;
        heroStrike(state, enc, target, w.damage, finalPct, poise, label, {
          extraPct: artFx.extraPct + eternalBonus,
          opener,
          dmgType: 'magic',
          pierceGuard: artFx.pierceGuard || rune.grade === 'perfect',
          debuff: basicDebuff,
        });
        if (w.onHit !== undefined && inCombat(state) && target.alive && rngPercent(state) < w.onHit.pct) debuffMonster(state, target, w.onHit.debuff);
        if (rune.grade === 'perfect' && (h.mods?.castRefundPct ?? 0) > 0 && inCombat(state)) {
          h.combatGauge = Math.min(GAUGE_MAX, Math.max(h.combatGauge, pct(GAUGE_MAX, h.mods.castRefundPct)));
          log(state, 'perk', `마력 회류! 추가 행동 +${h.mods.castRefundPct}%`);
        }
        afterMagicArtifactCast(state);
        return;
      }
      const basicDebuff = w.onHit?.debuff.kind;
      const dmgType = w.dmgType ?? 'phys';
      const isMeleeBasic = (h.classId === 'warrior' || h.classId === 'barbarian' || h.classId === 'rogue') && !w.ranged;
      const melee = isMeleeBasic ? evalMeleeAttack(meleeScore, h.classId) : null;
      if (melee?.grade === 'perfect' && h.classId === 'rogue') h.nextCrit = true;
      const meleeMult = melee !== null ? melee.mult : 100;
      const effBasicPct = pct(pct(distMult, meleeMult), hasMomentum(state) ? BASIC_PCT[h.classId] : 100);
      const basicPoise = melee?.grade === 'perfect' ? (h.classId === 'warrior' ? 11 : 8) : melee?.grade === 'whiff' ? 2 : 5;
      const basicLabel =
        melee === null
          ? '기본 공격'
          : melee.grade === 'perfect'
            ? h.classId === 'warrior'
              ? '완벽 검기!'
              : h.classId === 'barbarian'
                ? '광폭 일격!'
                : '급소 연타!'
            : melee.grade === 'quick'
              ? '빠른 공격'
              : melee.grade === 'whiff'
                ? '헛스윙'
                : '기본 공격';
      log(state, 'heroAct', basicLabel, {
        fx: {
          target: 'enemy',
          kind: 'cast',
          amount: 0,
          label: basicLabel,
          ranged: w.ranged,
          ...(dmgType === 'magic' ? { magic: true } : {}),
          ...(melee !== null ? { meleeGrade: melee.grade } : {}),
          ...(basicDebuff !== undefined ? { debuff: basicDebuff } : {}),
        },
      });
      const exec = h.mods?.executePct ?? 0;
      if (exec > 0 && target.hp * 100 <= target.maxHp * exec) {
        const td = defOf(state, target);
        if (td.boss !== true && td.named === undefined) {
          log(state, 'perk', `처형! ${td.name}`);
          damageMonster(state, enc, target, target.hp, 0, '처형', 'crit');
          return;
        }
        heroStrike(state, enc, target, w.damage, pct(200, effBasicPct), basicPoise, `${w.name} 처형 일격`, { extraPct: artFx.extraPct, pierceGuard: artFx.pierceGuard, opener, dmgType });
      } else heroStrike(state, enc, target, w.damage, effBasicPct, basicPoise, melee?.grade === 'perfect' ? basicLabel : `${w.name} 공격`, { extraPct: artFx.extraPct, pierceGuard: artFx.pierceGuard, opener, dmgType });
      if (inCombat(state) && !hasMomentum(state)) {
        const bonus = melee?.bonusRes === true ? 1 : 0;
        if (h.classId === 'warrior') h.shieldMarks = Math.min(3, (h.shieldMarks ?? 0) + 1 + bonus);
        else if (h.classId === 'barbarian') h.rage = Math.min(100, (h.rage ?? 0) + 15 + bonus * 15);
        else if (h.classId === 'rogue') h.comboMarks = Math.min(3, (h.comboMarks ?? 0) + 1 + bonus);
      }
      if (w.onHit !== undefined && inCombat(state) && target.alive && rngPercent(state) < w.onHit.pct) debuffMonster(state, target, w.onHit.debuff);
      if (dmgType === 'magic') afterMagicArtifactCast(state);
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
  artFx: { extraPct: number; pierceGuard: boolean } = { extraPct: 0, pierceGuard: false },
  melee: MeleeAttackEval | null = null,
): void {
  const h = state.hero;
  const s = SKILLS[id];
  const w = currentWeapon(h);
  const dmgType = skillDmgType(id);
  const runeMult = rune !== null ? rune.mult : 100;
  const castMult = rune !== null ? rune.mult : melee !== null ? melee.mult : 100;
  const mo = hasMomentum(state);
  const burst = bursts(state, id);
  payMomentum(state, id, burst);
  h.skillCds[id] = effectiveCd(h, id, !mo);
  if (hasActiveArtifact(state, 'chronosHourglass')) {
    const used = h.artCounters?.chronosHourglass ?? 0;
    if (used < 2) {
      (h.artCounters ??= {}).chronosHourglass = used + 1;
      h.skillCds[id] = Math.max(1, pct(h.skillCds[id], 70));
      log(state, 'perk', `시간의 모래시계! ${s.name} 쿨타임 -30% (${used + 1}/2)`);
    }
  }
  const first = state.monsters[enc.leaderId];
  const kfx = skOf(h);
  kfx.used = (kfx.used ?? 0) + 1;
  if ((kfx.frenzy ?? 0) > 0 && CLASS_SKILLS.mage.includes(id)) {
    h.skillCds[id] = 0;
    const cost = Math.min(h.hp - 1, Math.max(1, pct(h.maxHp, mo ? 3 : 5)));
    h.hp -= cost;
    perkPaidHp(state, cost);
    log(state, 'perk', `마나 폭주: 체력 -${cost}`, { fx: { target: 'hero', kind: 'hit', amount: cost, label: '마나 폭주' } });
  }
  if (s.noHit === true) {
    if (s.special !== undefined && skillSpecialNoHit(state, enc, id, first)) {
      if (inCombat(state)) skillAfter(state, enc, s, first, runeMult, rune?.grade === 'perfect');
      return;
    }
    skillAfter(state, enc, s, first, runeMult, rune?.grade === 'perfect');
    return;
  }
  const opener = takeOpener(state, first);
  let extra = (h.mods?.skillPowerPct ?? 0) + artFx.extraPct + (rune?.grade === 'perfect' && hasActiveArtifact(state, 'eternalStaff') ? 30 : 0);
  let meleePoiseMult = 100;
  let meleePierce = false;
  let barbFrenzyBurst = false;
  let rogueBurst = false;
  if (burst) {
    // 기세 폭발: 무기 계열마다 다르게 터진다
    extra += (h.classId === 'rogue' ? 35 : h.classId === 'mage' ? 60 : 45) + (fullPact(h, 'vigor') ? 30 : 0);
    skOf(h).bursting = true;
    if (h.classId === 'warrior') meleePoiseMult += 60;
    if (h.classId === 'warrior' || h.classId === 'ranger') meleePierce = true;
    if (h.classId === 'barbarian') barbFrenzyBurst = true;
    if (h.classId === 'rogue') {
      h.nextCrit = true;
      h.rogueEvade = true;
      rogueBurst = true;
    }
    if (h.classId === 'mage') h.skillCds[id] = Math.floor(h.skillCds[id] / 2);
    log(state, 'perk', `기세 폭발! ${MOMENTUM_WAYS[h.classId].full}`);
  } else if (mo) {
    // 기세가 가득 차지 않았으면 그냥 쓴다
  } else if (h.classId === 'warrior' && (h.shieldMarks ?? 0) > 0) {
    const marks = h.shieldMarks ?? 0;
    h.shieldMarks = 0;
    extra += marks * 15;
    meleePoiseMult += marks * 20;
    if (marks >= 3) meleePierce = true;
    log(state, 'perk', `방패 각인 폭발! (${marks}중첩 · 피해 +${marks * 15}% · 무력화 +${marks * 20}%${marks >= 3 ? ' · 방어 무시' : ''})`);
  } else if (h.classId === 'barbarian' && (h.rage ?? 0) >= 100) {
    h.rage = 0;
    extra += 35;
    barbFrenzyBurst = true;
    log(state, 'perk', '광전사 폭주! 피해 +35% · 출혈 · 추가 행동 +50% 환급');
  } else if (classSkill && h.classId === 'rogue' && (h.comboMarks ?? 0) >= 3) {
    h.comboMarks = 0;
    extra += 35;
    h.nextCrit = true;
    h.rogueEvade = true;
    rogueBurst = true;
    log(state, 'perk', '약점 폭발! 확정 치명타 +35% · 독×2 · 연막 은신(다음 공격 회피)');
  }
  if ((s.executeBonusPct ?? 0) > 0 && first.hp * 2 <= first.maxHp) extra += s.executeBonusPct ?? 0;
  extra += perkSkillBonus(state, id);
  if (mo && has(h, 'hunger')) extra += 40;
  const spPre = s.special !== undefined ? skillSpecialPre(state, enc, id, first) : { extra: 0, mult: 100 };
  extra += spPre.extra;
  const targets = enc.followerIds.map((fid) => state.monsters[fid]).filter((m) => m.alive);
  const hits = Math.max(1, s.hits ?? 1);
  if ((h.mods?.shatter ?? 0) > 0 && first.groggy === 0 && first.poise * 2 <= first.maxPoise) makeGroggy(state, enc, first, '분쇄');
  const assassin = h.mods?.assassinatePct ?? 0;
  let mult = 100;
  if (classSkill && assassin > 0 && first.groggy > 0 && first.hp * 100 <= first.maxHp * assassin) {
    const td = defOf(state, first);
    if (td.boss !== true && td.named === undefined) {
      log(state, 'perk', `암살! ${td.name}`);
      damageMonster(state, enc, first, first.hp, 1, '암살', 'crit');
      return;
    }
    mult = 200;
  }
  const distMult = w.ranged ? rangedDistPct(h, enc.distance) : 100;
  const effPowerPct = pct(pct(pct(pct(s.powerPct, mult), distMult), castMult), spPre.mult);
  const vampCap = hits > 1 ? { left: Math.max(1, pct(h.maxHp, 18)) } : undefined;
  const slowed = mo && has(h, 'freeze') ? [first, ...targets].filter((m) => hasDebuff(m.debuffs, 'slow') && !isRealBoss(m)) : [];
  const drainFrom = first.hp;
  for (let i = 0; i < hits; i++) {
    const split = enc.spread !== undefined ? state.monsters[enc.spread[i % enc.spread.length]] : undefined;
    const target = split !== undefined && split.alive ? split : state.monsters[enc.leaderId];
    const hitPoise = i === hits - 1 && s.lastHitPoise !== undefined ? s.lastHitPoise : s.poise;
    heroStrike(state, enc, target, w.damage, effPowerPct, hitPoise, hits > 1 ? `${s.name} ${i + 1}` : s.name, {
      extraPct: extra,
      pierceGuard: meleePierce || artFx.pierceGuard || s.pierceGuard === true || rune?.grade === 'perfect',
      opener: i === 0 && opener,
      poiseMult: meleePoiseMult,
      debuff: i === 0 ? s.debuff?.kind : undefined,
      dmgType,
      vampCap,
    });
    if (!inCombat(state)) break;
  }
  for (const m of slowed) {
    if (!m.alive) continue;
    m.stun = Math.max(m.stun, TURN_TICKS);
    m.debuffs = (m.debuffs ?? []).filter((d) => d.kind !== 'slow');
    log(state, 'groggy', `얼어붙은 칼! ${josa(defOf(state, m).name, '이', '가')} 얼어붙었다`);
  }
  // 마력 흡수: 선두에게 준 피해의 %만큼 체력 회복 (상대가 쓰러져 싸움이 끝나도 회복은 받는다)
  if ((s.drainPct ?? 0) > 0 && h.hp > 0 && h.hp < h.maxHp) {
    const dealt = Math.max(0, drainFrom - Math.max(0, first.hp));
    const amt = Math.min(h.maxHp - h.hp, pct(dealt, s.drainPct ?? 0));
    if (amt > 0) {
      h.hp += amt;
      log(state, 'item', `${s.name}: 체력 +${amt}`, { fx: { target: 'hero', kind: 'heal', amount: amt, label: s.name, magic: true } });
    }
  }
  if (inCombat(state)) perkAfterSpell(state, enc, id, first);
  if (!inCombat(state)) return;
  if (barbFrenzyBurst) {
    if (first.alive) debuffMonster(state, first, { kind: 'bleed', ticks: 40, power: 4 });
    h.combatGauge = Math.min(GAUGE_MAX, Math.max(h.combatGauge, Math.floor(GAUGE_MAX / 2)));
  } else if (h.classId === 'barbarian' && !mo) {
    h.rage = Math.min(100, (h.rage ?? 0) + 15);
  }
  if (rogueBurst && first.alive) {
    debuffMonster(state, first, { kind: 'poison', ticks: 40, power: 3 }, 2);
  } else if (!mo && !classSkill && h.classId === 'rogue' && (h.comboMarks ?? 0) < 3) {
    h.comboMarks = (h.comboMarks ?? 0) + 1;
  }
  if (!mo && melee?.bonusRes === true && inCombat(state)) {
    if (h.classId === 'warrior' && (h.shieldMarks ?? 0) < 3) h.shieldMarks = (h.shieldMarks ?? 0) + 1;
    else if (h.classId === 'barbarian') h.rage = Math.min(100, (h.rage ?? 0) + 15);
    else if (h.classId === 'rogue' && (h.comboMarks ?? 0) < 3) h.comboMarks = (h.comboMarks ?? 0) + 1;
  }
  if (s.debuff !== undefined && first.alive) debuffMonster(state, first, s.debuff, s.debuff.stacks ?? 1);
  if (s.pierceFollowersPct > 0) {
    const list = targets;
    const pBonus = powerBonusOf(h, dmgType);
    for (const t of list) {
      if (!t.alive || !enc.followerIds.includes(t.id)) continue;
      const dmg = Math.max(1, pct(pct(pct(pct(pct(pct(w.damage, s.powerPct), s.pierceFollowersPct), distMult), castMult), spPre.mult), 100 + pBonus + extra));
      damageMonster(state, enc, t, dmg, 0, s.name, 'hit', undefined, dmgType === 'magic');
      if (!inCombat(state)) return;
      if (s.debuff !== undefined && t.alive) debuffMonster(state, t, s.debuff, s.debuff.stacks ?? 1);
    }
  }
  skillSpecialPost(state, enc, id, first);
  if (!inCombat(state)) return;
  skillAfter(state, enc, s, first, runeMult, rune?.grade === 'perfect');
}

/** 스킬 값을 치른다: 가득 찼으면 모두, 모자라면(피의 대가) 있는 만큼 */
function payMomentum(state: GameState, id: SkillId, burst: boolean): void {
  const h = state.hero;
  if (!hasMomentum(state)) return;
  h.momentum = Math.max(0, momentumOf(h) - (burst ? MOMENTUM_MAX : costNow(state, id, CLASS_SKILLS.mage.includes(id))));
  if (h.mk?.flow === true) h.mk.flow = undefined;
  // 마스터리 「되울림」: 마법 무기로 스킬을 두 번 쓸 때마다
  if (mastKey(h, 'mgEcho')) {
    const mk = (h.mk ??= {});
    mk.echo = ((mk.echo ?? 0) + 1) % 2;
    if (mk.echo === 0) gainMomentum(state, 1);
  }
  if (has(h, 'light') && skillCost(id) === 1 && state.turn !== undefined) state.turn.bonus = Math.min(GAUGE_MAX * 2, state.turn.bonus + (GAUGE_MAX >> 1));
  if (has(h, 'hunger')) {
    const cost = Math.min(h.hp - 1, Math.max(1, pct(h.maxHp, 2)));
    h.hp -= cost;
    perkPaidHp(state, cost);
    log(state, 'perk', `굶주린 검: 체력 -${cost}`, { fx: { target: 'hero', kind: 'hit', amount: cost, label: '굶주린 검' } });
  }
}

function skillAfter(state: GameState, enc: Encounter, s: (typeof SKILLS)[SkillId], target: Monster, runeMult = 100, perfectRune = false): void {
  const h = state.hero;
  if (!inCombat(state)) return;
  if (s.interrupt === true && target.alive) {
    const was = target.castingCheckId !== -1;
    cancelChecks(enc, target);
    target.combatGauge = 0;
    log(state, 'info', was ? `${defOf(state, target).name}의 시전을 끊었다` : `${defOf(state, target).name}의 행동을 늦췄다`);
    onBossHit(state, target, 0, { fromInterrupt: true }, {
      makeGroggy: (why, extra) => makeGroggy(state, enc, target, why, extra),
      dealRecoil: (recoil, rLabel) => damageMonster(state, enc, target, recoil, 0, rLabel, 'crit', undefined, false, true),
      damagePoise: (amt, why) => applyBossPoise(state, enc, target, amt, why),
    });
    if (!inCombat(state)) return;
  }
  if (s.noHit === true && s.debuff !== undefined) for (const m of [target, ...enc.followerIds.map((i) => state.monsters[i])]) if (m.alive) debuffMonster(state, m, s.debuff, s.debuff.stacks ?? 1);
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
  if ((s.cdCutTicks ?? 0) > 0) {
    const cut = s.cdCutTicks ?? 0;
    for (const id of h.classSkills ?? []) if (SKILLS[id] !== s && h.skillCds[id] > 0) h.skillCds[id] = Math.max(0, h.skillCds[id] - cut);
    log(state, 'perk', `${s.name}: 다른 주문 쿨타임 -${Math.round(cut / TURN_TICKS)}턴`);
  }
  if ((s.gaugeRefundPct ?? 0) > 0) h.combatGauge = Math.min(GAUGE_MAX, Math.max(h.combatGauge, pct(GAUGE_MAX, s.gaugeRefundPct ?? 0)));
  if (perfectRune && (h.mods?.castRefundPct ?? 0) > 0) {
    h.combatGauge = Math.min(GAUGE_MAX, Math.max(h.combatGauge, pct(GAUGE_MAX, h.mods.castRefundPct)));
    log(state, 'perk', `마력 회류! 추가 행동 +${h.mods.castRefundPct}%`);
  }
  if (s.distanceDelta !== 0) {
    changeDistance(enc, s.distanceDelta);
    if (enc.turn !== true) log(state, 'distance', `거리 ${enc.distance}`);
    if (s.distanceDelta > 0 && (h.mods?.backstepRefundPct ?? 0) > 0) {
      h.combatGauge = Math.min(GAUGE_MAX, Math.max(h.combatGauge, pct(GAUGE_MAX, h.mods.backstepRefundPct)));
      log(state, 'perk', `가벼운 발걸음! 추가 행동 +${h.mods.backstepRefundPct}%`);
    }
  }
}

// ---- 고유 규칙 스킬 (v1.2, 모험가 스킬 40종) ------------------------------------------------
// 데이터는 data.ts SKILLS의 special. 전투 중 상태는 hero.sk (전투 시작 때 비운다).

function skOf(h: Hero): SkillFx {
  return (h.sk ??= {});
}

/** 쓰기 전에 막아야 하는 조건 (짓밟기: 그로기 · 배후 습격: 시전 중) */
function skillSpecialBlock(state: GameState, enc: Encounter, id: SkillId): string | null {
  const sp = SKILLS[id].special;
  const lead = state.monsters[enc.leaderId];
  if (sp === 'stomp' && (lead === undefined || lead.groggy <= 0)) return '그로기 상대만';
  if (sp === 'throat' && (lead === undefined || lead.castingCheckId === -1)) return '상대가 준비할 때만';
  if (sp === 'rewind' && (skOf(state.hero).hpLog ?? []).length === 0) return '아직 기록 없음';
  return null;
}

/** 저주 전이: 옮긴 디버프 하나마다 주는 피해 % */
const CURSE_PCT = 90;

/** 때리지 않는 고유 규칙. 처리했으면 true (전투가 끝났을 수도 있다) */
function skillSpecialNoHit(state: GameState, enc: Encounter, id: SkillId, first: Monster): boolean {
  const h = state.hero;
  const s = SKILLS[id];
  const k = skOf(h);
  switch (s.special) {
    case 'parryStance':
      k.parry = 100;
      log(state, 'perk', `${s.name}: 다음 예고 공격을 피하면 3배 반격`);
      return true;
    case 'duel':
      k.duel = 80;
      log(state, 'perk', `${s.name}! 8턴 동안 서로 받는 피해 +30% · 다른 적은 물러선다`);
      return true;
    case 'bloodOath': {
      const cost = Math.min(h.hp - 1, Math.max(1, pct(h.maxHp, 15)));
      h.hp -= cost;
      k.bloodOath = 3;
      k.bloodOwed = (k.bloodOwed ?? 0) + cost;
      log(state, 'perk', `${s.name}! 체력 -${cost} · 다음 공격 3번 +60%`, { fx: { target: 'hero', kind: 'hit', amount: cost, label: s.name } });
      return true;
    }
    case 'berserk':
      k.berserk = 100;
      log(state, 'perk', `${s.name}! 10턴 동안 주는 피해 +40% · 받는 피해 +20%`);
      return true;
    case 'weakSpot':
      k.weak = 3;
      log(state, 'perk', `${s.name}: 약점 3개 · 다음 공격들 +40%`);
      return true;
    case 'clone':
      k.clone = 40;
      log(state, 'perk', `${s.name}: 다음 공격 1번을 분신이 맞는다`);
      return true;
    case 'switch':
      forceSwap(state);
      h.swapCd = 0;
      h.nextCrit = true;
      log(state, 'perk', `${s.name}! 다음 공격 확정 치명타`);
      return true;
    case 'smoke':
      h.smokeFirst = true;
      h.retreatCd = 0;
      tryRetreat(state, enc, true);
      return true;
    case 'hawk':
      k.hawk = 100;
      log(state, 'perk', `${s.name}: 10턴 동안 공격을 30% 확률로 피한다`);
      return true;
    case 'mirror':
      k.mirror = true;
      log(state, 'perk', `${s.name}: 다음 공격을 되돌린다`);
      return true;
    case 'frenzy':
      k.frenzy = 100;
      log(state, 'perk', `${s.name}! 10턴 동안 주문 쿨타임 없음 · 쓸 때마다 체력 5%`);
      return true;
    case 'curseShift': {
      const list = h.debuffs ?? [];
      if (list.length === 0) {
        log(state, 'info', `${s.name}: 옮길 디버프가 없다`);
        return true;
      }
      for (const d of list) if (first.alive) debuffMonster(state, first, { kind: d.kind, ticks: d.ticks, power: d.power }, d.stacks ?? 1);
      h.debuffs = [];
      log(state, 'perk', `${s.name}: 디버프 ${list.length}개를 옮겼다`);
      // 옮긴 저주가 터진다 (v9.5)
      if (hasMomentum(state) && first.alive) heroStrike(state, enc, first, currentWeapon(h).damage, CURSE_PCT * list.length, 10, s.name, { dmgType: 'magic', pierceGuard: true });
      return true;
    }
    case 'rewind': {
      const past = (k.hpLog ?? [])[0];
      if (past !== undefined && past > h.hp) {
        const amt = Math.min(h.maxHp, past) - h.hp;
        h.hp += amt;
        log(state, 'item', `${s.name}: 체력 +${amt}`, { fx: { target: 'hero', kind: 'heal', amount: amt, label: s.name, magic: true } });
      } else log(state, 'info', `${s.name}: 3턴 전보다 체력이 많다`);
      return true;
    }
    default:
      return false;
  }
}

/** 때리기 전 고유 규칙: 피해 덧셈(%)과 배율(%) */
function skillSpecialPre(state: GameState, enc: Encounter, id: SkillId, first: Monster): { extra: number; mult: number } {
  const h = state.hero;
  const s = SKILLS[id];
  const k = skOf(h);
  switch (s.special) {
    case 'issen': {
      const want = Math.min(350, 120 + Math.floor((k.ready ?? 0) / 10) * 60);
      return { extra: 0, mult: Math.round((want * 100) / 120) };
    }
    case 'verdict': {
      const kinds = new Set((first.debuffs ?? []).map((d) => d.kind)).size;
      return { extra: kinds * 50, mult: 100 };
    }
    case 'kingReturn': {
      const n = k.blocks ?? 0;
      k.blocks = 0;
      if (n > 0) log(state, 'perk', `${s.name}: 피하고 막은 ${n}번`);
      return { extra: 0, mult: Math.max(30, n * 40) };
    }
    case 'whirl': {
      const chained = k.whirlAt !== undefined && state.tick - k.whirlAt <= 30;
      k.whirl = chained ? Math.min(5, (k.whirl ?? 1) + 1) : 1;
      k.whirlAt = state.tick;
      if (chained) h.skillCds[id] = Math.max(1, Math.floor(h.skillCds[id] / 2));
      return { extra: ((k.whirl ?? 1) - 1) * 25, mult: 100 };
    }
    case 'lastStand': {
      const lost = Math.max(0, 100 - Math.floor((h.hp * 100) / Math.max(1, h.maxHp)));
      return { extra: lost * 4, mult: 100 };
    }
    case 'danse':
      return { extra: Math.max(0, (k.used ?? 1) - 1) * 30, mult: 100 };
    case 'longShot':
      return { extra: Math.max(0, enc.distance - 1) * 40, mult: 100 };
    case 'gravity':
      if (enc.distance !== 1) changeDistance(enc, 1 - enc.distance);
      return { extra: 0, mult: 100 };
    case 'detonate': {
      const marks = (k.brands ?? {})[first.id] ?? [];
      if (k.brands !== undefined) delete k.brands[first.id];
      if (marks.length > 0) log(state, 'perk', `${s.name}: 낙인 ${marks.length}개 폭발`);
      return { extra: marks.length * 150, mult: 100 };
    }
    default:
      return { extra: 0, mult: 100 };
  }
}

/** 때린 뒤 고유 규칙 (first: 처음 노린 상대) */
function skillSpecialPost(state: GameState, enc: Encounter, id: SkillId, first: Monster): void {
  const h = state.hero;
  const s = SKILLS[id];
  const k = skOf(h);
  const w = currentWeapon(h);
  // 원소 반응: 다른 원소 낙인이 새겨진 상대를 원소 주문으로 맞히면
  const el = SPELL_ELEMENT[id];
  if (el !== undefined) {
    const marks = (k.brands ?? {})[first.id] ?? [];
    const other = marks.find((m) => m !== el);
    if (other !== undefined && first.alive && inCombat(state)) {
      (k.brands ??= {})[first.id] = marks.filter((m) => m !== other);
      heroStrike(state, enc, first, w.damage, 120, 15, '원소 반응', { dmgType: 'magic', pierceGuard: true });
      if (inCombat(state) && first.alive) {
        cancelChecks(enc, first);
        first.combatGauge = 0;
      }
    }
    k.lastElem = el;
  }
  if (!inCombat(state)) return;
  switch (s.special) {
    case 'oathMark':
      if (first.alive) k.oath = { m: first.id, t: 80 };
      return;
    case 'swordThrow':
      if (h.weapons.length > 1 && h.weaponIdx === 0) {
        forceSwap(state);
        k.thrown = 50;
      }
      return;
    case 'blockEcho': {
      const echo = k.echo ?? 0;
      k.echo = 0;
      if (echo > 0 && first.alive) damageMonster(state, enc, first, echo, 10, `${s.name} +${echo}`, 'crit');
      return;
    }
    case 'rend':
      for (const m of [first, ...enc.followerIds.map((i) => state.monsters[i])]) {
        const b = (m.debuffs ?? []).find((d) => d.kind === 'bleed');
        if (b === undefined || !m.alive || !inCombat(state)) continue;
        const left = Math.max(1, b.power * Math.ceil(b.ticks / 10)) * 2;
        m.debuffs = (m.debuffs ?? []).filter((d) => d !== b);
        damageMonster(state, enc, m, left, 10, `${s.name} ${left}`, 'crit');
      }
      return;
    case 'stomp':
      if (first.alive && first.groggy > 0) {
        first.groggy += 30;
        log(state, 'perk', `${s.name}: 그로기 +3턴`);
      }
      return;
    case 'quake':
      for (const mid of [enc.leaderId, ...enc.followerIds]) {
        const m = state.monsters[mid];
        if (m === undefined || !m.alive) continue;
        cancelChecks(enc, m);
        m.combatGauge = 0;
        if (state.turn !== undefined) m.stun = Math.max(m.stun, TURN_TICKS);
      }
      log(state, 'perk', `${s.name}: 모두의 기술을 끊었다`);
      return;
    case 'venomBurst': {
      const p = (first.debuffs ?? []).find((d) => d.kind === 'poison');
      if (p !== undefined && (p.stacks ?? 1) >= 5 && first.alive) {
        const left = Math.max(1, p.power * (p.stacks ?? 1) * Math.ceil(p.ticks / 10));
        first.debuffs = (first.debuffs ?? []).filter((d) => d !== p);
        damageMonster(state, enc, first, left, 10, `${s.name} ${left}`, 'crit');
        for (const i of [...enc.followerIds]) if (inCombat(state) && state.monsters[i].alive) debuffMonster(state, state.monsters[i], { kind: 'poison', ticks: 60, power: 2 }, 3);
      }
      return;
    }
    case 'pickStrike':
      if (k.stole !== true && first.kind !== 'rival') {
        k.stole = true;
        const it = rollItem(state, 'common', 'valuable');
        const res = addToBag(state, it);
        if (res === 'none') dropItemHere(state, it);
        log(state, 'perk', `${s.name}: ${itemTitle(it)}${res === 'none' ? ' (가방이 가득 차 발밑에)' : ''}`);
      }
      return;
    case 'focus':
      k.focus = Math.min(3, (k.focus ?? 0) + 1);
      if ((k.focus ?? 0) >= 3) {
        k.focus = 0;
        h.nextCrit = true;
        log(state, 'perk', `${s.name}: 집중 3! 다음 공격 확정 치명타`);
      } else log(state, 'perk', `${s.name}: 집중 ${k.focus}/3`);
      return;
    case 'arrows':
      k.arrows = 3;
      return;
    case 'markPrey':
      if (first.alive) k.mark = first.id;
      return;
    case 'brand':
      if (first.alive) {
        const elem = k.lastElem ?? 'fire';
        const list = ((k.brands ??= {})[first.id] ??= []);
        if (!list.includes(elem)) list.push(elem);
        log(state, 'perk', `${s.name}: ${elem === 'fire' ? '불' : elem === 'ice' ? '얼음' : '번개'} 낙인`);
      }
      return;
    default:
      return;
  }
}

/** 영웅 공격(반격 제외)에 붙는 고유 규칙 보너스 % (충전을 쓴다) */
function skillFxStrikeBonus(state: GameState): number {
  const k = state.hero.sk;
  if (k === undefined) return 0;
  let b = 0;
  if ((k.bloodOath ?? 0) > 0) {
    k.bloodOath = (k.bloodOath ?? 1) - 1;
    b += 60;
  }
  if ((k.weak ?? 0) > 0) {
    k.weak = (k.weak ?? 1) - 1;
    b += 40;
  }
  if ((k.berserk ?? 0) > 0) b += 40;
  if ((k.duel ?? 0) > 0) b += 30;
  return b;
}

/** 상대 공격이 끝날 때 (방어 판정 뒤): 받을 피해를 바꾼다 */
function skillFxDefense(state: GameState, enc: Encounter, c: Check, m: Monster, grade: Grade, raw: number, dmg: number): number {
  const h = state.hero;
  const k = h.sk;
  if (k === undefined) return dmg;
  let out = dmg;
  if ((k.oath?.t ?? 0) > 0 && k.oath?.m === m.id && h.hp < h.maxHp) {
    const amt = Math.min(h.maxHp - h.hp, Math.max(1, pct(h.maxHp, 2)));
    h.hp += amt;
    log(state, 'item', `맹세의 표식: 체력 +${amt}`, { fx: { target: 'hero', kind: 'heal', amount: amt, label: '맹세' } });
  }
  if (grade === 'perfect' || grade === 'great') k.blocks = (k.blocks ?? 0) + 1;
  if (grade !== 'miss' && raw > out) k.echo = Math.min(9999, (k.echo ?? 0) + (raw - out));
  if ((k.parry ?? 0) > 0) {
    k.parry = 0;
    if (grade === 'perfect' && c.type !== 'support' && m.alive) {
      const back = Math.max(1, raw * 3);
      damageMonster(state, enc, m, back, 20, `칼막이 반격 ${back}`, 'crit');
      if (!inCombat(state)) return 0;
    }
  }
  if (out > 0 && (k.clone ?? 0) > 0) {
    k.clone = 0;
    log(state, 'perk', '그림자 분신이 대신 맞았다', { fx: { target: 'hero', kind: 'evade', amount: 0, label: '분신' } });
    return 0;
  }
  if (out > 0 && k.mirror === true) {
    k.mirror = false;
    if (m.alive) damageMonster(state, enc, m, Math.max(1, raw), 0, '거울 장막 반사', 'crit', undefined, true);
    return 0;
  }
  if (out > 0 && (k.duel ?? 0) > 0) out = pct(out, 130);
  if (out > 0 && (k.berserk ?? 0) > 0) out = pct(out, 120);
  return out;
}

/** 전투 틱마다: 타이머 · 부메랑 · 하늘 화살 · 덫·지뢰 · 체력 기록 · 검 되찾기 · 표적 넘기기 */
function skillFxTick(state: GameState, enc: Encounter): void {
  const h = state.hero;
  const k = h.sk;
  if (k === undefined) return;
  const dec = (v: number | undefined): number | undefined => (v !== undefined && v > 0 ? v - 1 : v);
  k.parry = dec(k.parry);
  k.duel = dec(k.duel);
  k.berserk = dec(k.berserk);
  k.clone = dec(k.clone);
  k.hawk = dec(k.hawk);
  k.frenzy = dec(k.frenzy);
  if (k.oath !== undefined && k.oath.t > 0) k.oath.t--;
  if (state.tick % 10 === 0) {
    k.hpLog = [...(k.hpLog ?? []), h.hp].slice(-4);
    k.posLog = [...(k.posLog ?? []), h.y * state.width + h.x].slice(-4);
  }
  if (k.thrown !== undefined && k.thrown > 0) {
    k.thrown--;
    if (k.thrown === 0 && h.weaponIdx === 1) {
      forceSwap(state);
      h.swapCd = 0;
      log(state, 'perk', '던진 검을 다시 쥐었다');
    }
  }
  if (k.mark !== undefined) {
    const mm = state.monsters[k.mark];
    if (mm === undefined || !mm.alive) {
      const next = state.monsters[enc.leaderId];
      k.mark = next !== undefined && next.alive ? next.id : undefined;
      if (h.skillCds.bwMarkPrey > 0) h.skillCds.bwMarkPrey = 0;
      gainMomentum(state, 2);
      log(state, 'perk', `표적 지정: 다음 표적으로 · 쿨타임 초기화${hasMomentum(state) ? ' · 기세 +2' : ''}`);
    }
  }
}

// ---- v1.3 모험가 퍽 -----------------------------------------------------------

function pkOf(h: Hero): PerkFx {
  return (h.pk ??= {});
}

function runOf(h: Hero): PerkRunFx {
  return (h.pkRun ??= {});
}

/** 광신: 회복 절반 */
function zealHeal(h: Hero, amt: number): number {
  return (h.mods?.zealPct ?? 0) > 0 ? Math.floor(amt / 2) : amt;
}

/** 사냥꾼 전사: 도끼를 들고 거리 2~3이면 기본 공격을 던지기로 */
function axeThrowOk(h: Hero, d: number): boolean {
  return (h.mods?.hunterWarrior ?? 0) > 0 && h.classId === 'barbarian' && !currentWeapon(h).ranged && d >= 2 && d <= 3;
}

/** 마검사: 검을 든 채 쓰는 스크롤북 첫 주문 */
function spellbladeSkill(h: Hero, id: SkillId): boolean {
  return h.classId === 'warrior' && (h.perks ?? []).includes('ap_spellblade') && h.adv?.spells[0] === id && (h.classSkills ?? []).includes(id);
}

/** 영웅 공격에 붙는 퍽 보너스 % (반격이면 충전을 쓰지 않는다) */
function perkStrikeBonus(state: GameState, target: Monster, fromCounter: boolean): number {
  const h = state.hero;
  const m = h.mods;
  if (m === undefined) return 0;
  const k = pkOf(h);
  let b = 0;
  if (!fromCounter && k.swapHit === true) {
    k.swapHit = false;
    b += m.swapFirstPct;
  }
  if (m.flowPct > 0) b += (k.flow ?? 0) * m.flowPct;
  if (m.woundPct > 0) b += new Set((target.debuffs ?? []).filter((d) => d.ticks > 0).map((d) => d.kind)).size * m.woundPct;
  if (m.zealPct > 0) b += Math.min(100, (h.pkRun?.zeal ?? 0) * m.zealPct);
  if (m.cartographerPct > 0) b += Math.floor(state.rooms.filter((r) => r.entered).length / 10) * m.cartographerPct;
  if (m.fivePathsPct > 0 && (h.pkRun?.held?.length ?? 0) >= 5) b += m.fivePathsPct;
  if (!fromCounter && k.paladin === true && h.classId === 'barbarian') {
    k.paladin = false;
    b += m.paladinPct;
  }
  if (!fromCounter && k.general === true) {
    k.general = false;
    b += m.generalPct;
  }
  return b;
}

/** 스킬 피해 퍽 보너스 % (즉흥 연주 · 원한) + 계열 순환 기록 */
function perkSkillBonus(state: GameState, id: SkillId): number {
  const h = state.hero;
  const m = h.mods;
  if (m === undefined || h.adv === undefined) return 0;
  const k = pkOf(h);
  const fam = skillFamily(id) ?? h.classId;
  let b = 0;
  if (m.improvPct > 0 && k.lastSkillFam !== undefined && k.lastSkillFam !== fam) {
    b += m.improvPct;
    log(state, 'perk', `즉흥 연주! 피해 +${m.improvPct}%`);
  }
  k.lastSkillFam = fam;
  if (m.grudgePct > 0 && (k.grudge ?? 0) > 0) {
    b += (k.grudge ?? 0) * m.grudgePct;
    log(state, 'perk', `원한 ${k.grudge}! 피해 +${(k.grudge ?? 0) * m.grudgePct}%`);
    k.grudge = 0;
  }
  if (m.familyCyclePct > 0) {
    const run = runOf(h);
    const fams = (run.fams ??= []);
    if (!fams.includes(fam)) {
      fams.push(fam);
      if (fams.length === 5) log(state, 'perk', `계열 순환! 이번 판 스킬 쿨타임 -${m.familyCyclePct}%`);
    }
  }
  return b;
}

/** 주문을 쓴 뒤: 피의 마술 · 그림자 마법사 */
function perkAfterSpell(state: GameState, enc: Encounter, id: SkillId, first: Monster): void {
  const h = state.hero;
  const m = h.mods;
  if (m === undefined || !CLASS_SKILLS.mage.includes(id)) return;
  const k = pkOf(h);
  if (m.bloodMagic > 0 && (k.bloodMagic ?? 0) > 0 && first.alive) {
    const amt = k.bloodMagic ?? 0;
    k.bloodMagic = 0;
    damageMonster(state, enc, first, amt, 0, `피의 마술 ${amt}`, 'hit', undefined, true);
    if (!inCombat(state)) return;
  }
  if (m.shadowMage > 0 && first.alive) {
    const sk = skOf(h);
    sk.weak = (sk.weak ?? 0) + 1;
    log(state, 'perk', '그림자 마법사: 약점 +1');
  }
}

/** 체력을 내는 효과 (피의 마술) */
function perkPaidHp(state: GameState, amt: number): void {
  const h = state.hero;
  if ((h.mods?.bloodMagic ?? 0) > 0 && amt > 0) pkOf(h).bloodMagic = Math.min(h.maxHp, (pkOf(h).bloodMagic ?? 0) + amt);
}

/** 실제로 체력이 깎였을 때 (흐름 초기화 · 원한) */
function perkOnHurt(state: GameState): void {
  const h = state.hero;
  const m = h.mods;
  if (m === undefined || h.hp <= 0) return;
  const k = pkOf(h);
  if ((k.flow ?? 0) > 0) k.flow = 0;
  if (m.grudgePct > 0 && inCombat(state)) k.grudge = Math.min(5, (k.grudge ?? 0) + 1);
}

/** 방어 판정 결과 (완벽주의자 · 성기사) */
function perkOnDefense(state: GameState, grade: Grade): void {
  const h = state.hero;
  const m = h.mods;
  if (m === undefined) return;
  const k = pkOf(h);
  if (m.perfectionist > 0) {
    k.perfects = grade === 'perfect' ? (k.perfects ?? 0) + 1 : 0;
    if ((k.perfects ?? 0) >= m.perfectionist) {
      k.perfects = 0;
      h.nextCrit = true;
      log(state, 'perk', '완벽주의자! 다음 공격 확정 치명타');
    }
  }
  if (m.paladinPct > 0 && (grade === 'perfect' || grade === 'great')) k.paladin = true;
}

/** 처치할 때 (광신 · 사냥의 열기 · 연쇄 처치) */
function perkOnKill(state: GameState): void {
  const h = state.hero;
  if (h.classId === 'barbarian' && h.hp > 0) gainMomentum(state, 2);
  const m = h.mods;
  if (m === undefined || h.hp <= 0) return;
  const run = runOf(h);
  if (m.zealPct > 0) run.zeal = Math.min(20, (run.zeal ?? 0) + 1);
  if (m.huntHeatPct > 0) run.heat = true;
  const k = pkOf(h);
  if (m.chainKill > 0 && k.chainUsed !== true) {
    let best: SkillId | null = null;
    for (const sid of h.classSkills ?? []) if (h.skillCds[sid] > 0 && (best === null || h.skillCds[sid] > h.skillCds[best])) best = sid;
    if (best !== null) {
      k.chainUsed = true;
      h.skillCds[best] = 0;
      log(state, 'perk', `연쇄 처치! ${SKILLS[best].name} 준비`);
    }
  }
}

/** 맹약: 적을 쓰러뜨렸을 때 */
function pactOnKill(state: GameState, m: Monster): void {
  const t = state.turn;
  const h = state.hero;
  if (t === undefined) return;
  const big = isRealBoss(m) || defOf(state, m).named !== undefined;
  if (big && m.echo !== true && m.bossSummon !== true) offerAll(state);
  if (h.pacts === undefined || h.hp <= 0) return;
  const sk = skOf(h);
  if (sk.bursting === true && has(h, 'rekindle')) {
    sk.bursting = undefined;
    gainMomentum(state, 3);
    log(state, 'perk', '꺼지지 않는 불꽃! 기세 3칸을 돌려받았다');
  }
  if (t.sneak !== undefined && has(h, 'quiet')) t.hush = true;
  const ill = (m.debuffs ?? []).filter((d) => d.ticks > 0);
  if (has(h, 'wildfire') && ill.some((d) => d.kind === 'burn')) pactBlast(state, m.x, m.y, 30, '번지는 불길', 'fire', true);
  if (has(h, 'rupture') && ill.length >= 2) pactBlast(state, m.x, m.y, 90, '터지는 상처', 'venom');
  if (has(h, 'feast') && isStrong(state, m) && h.hp < h.maxHp) {
    const amt = Math.min(h.maxHp - h.hp, pct(h.maxHp, 15));
    h.hp += amt;
    log(state, 'item', `사냥꾼의 식사: 체력 +${amt}`, { fx: { target: 'hero', kind: 'heal', amount: amt, label: '사냥꾼의 식사' } });
  }
  if (has(h, 'vanish') && sk.vanished !== true) {
    const left = state.monsters.filter((o) => o !== m && o.alive && o.active && Math.max(Math.abs(o.x - h.x), Math.abs(o.y - h.y)) <= 7);
    if (left.length > 0) {
      sk.vanished = true;
      for (const o of left) {
        o.regroup = Math.max(o.regroup, TURN_TICKS * 2);
        if (!isRealBoss(o)) o.castingCheckId = -1;
      }
      log(state, 'perk', `사라지기! 적 ${left.length}마리가 2턴 동안 나를 놓쳤다`);
    }
  }
}

/** 전투를 이겼을 때 (최후의 한 수 해제) */
function perkOnVictory(state: GameState): void {
  const run = state.hero.pkRun;
  if (run !== undefined && (run.lastStand ?? 0) > 0) {
    run.lastStand = 0;
    log(state, 'perk', '최후의 한 수를 이겨냈다!');
  }
}

/** 상대 도트 피해 (독 순환 · 피 마시기) */
function perkOnDot(state: GameState, kind: DebuffKind, dmg: number): void {
  const h = state.hero;
  const m = h.mods;
  if (m === undefined) return;
  if (kind === 'poison' && m.poisonCycleTicks > 0) {
    for (const sid of h.classSkills ?? []) if (h.skillCds[sid] > 0) h.skillCds[sid] = Math.max(0, h.skillCds[sid] - m.poisonCycleTicks);
  }
  if (kind === 'bleed' && m.bloodDrinkPct > 0 && h.hp > 0 && h.hp < h.maxHp) {
    const amt = Math.min(h.maxHp - h.hp, zealHeal(h, pct(dmg, m.bloodDrinkPct)));
    if (amt > 0) h.hp += amt;
  }
}

/** 무기를 바꿨을 때 (손바꿈 · 흐름 잇기 · 빈틈 바꿔치기 · 만능 모험가) */
function perkOnSwap(state: GameState, famChanged: boolean): void {
  const h = state.hero;
  const m = h.mods;
  const enc = state.encounter;
  if (m === undefined || enc === null || !inCombat(state)) return;
  const k = pkOf(h);
  if (m.swapFirstPct > 0) k.swapHit = true;
  if (m.gapSwap > 0 && enc.checks.some((c) => c.grade === null && !c.evaded)) {
    k.gap = 15;
    log(state, 'perk', '빈틈 바꿔치기! Perfect 판정 범위 2배', { fx: { target: 'hero', kind: 'evade', amount: 0, label: '빈틈' } });
  }
  if (!famChanged) return;
  if (m.flowPct > 0) k.flow = Math.min(3, (k.flow ?? 0) + 1);
  if (m.allroundPct > 0 && h.hp > 0) {
    const amt = zealHeal(h, Math.min(h.maxHp - h.hp, Math.max(1, pct(h.maxHp, m.allroundPct))));
    const sh = Math.max(1, pct(h.maxHp, 5));
    h.hp = Math.min(h.maxHp, h.hp + amt);
    h.shield = Math.min(h.maxHp, (h.shield ?? 0) + sh);
    log(state, 'perk', `만능 모험가! 체력 +${amt} · 보호막 +${sh}`, amt > 0 ? { fx: { target: 'hero', kind: 'heal', amount: amt, label: '만능' } } : undefined);
  }
}

/** 매 틱 (빈틈 시간 · 최후의 한 수 시간) */
function tickPerks(state: GameState): void {
  const h = state.hero;
  const k = h.pk;
  if (k !== undefined && (k.gap ?? 0) > 0) k.gap = (k.gap ?? 1) - 1;
  const run = h.pkRun;
  if (run !== undefined && (run.lastStand ?? 0) > 0) {
    run.lastStand = (run.lastStand ?? 1) - 1;
    if (run.lastStand === 0 && h.hp > 0 && (state.phase === 'combat' || state.phase === 'explore')) heroDies(state, '최후의 한 수가 끝났다');
  }
}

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

function heroStrike(
  state: GameState,
  enc: Encounter,
  target: Monster,
  base: number,
  powerPct: number,
  poise: number,
  label: string,
  opts: { extraPct?: number; pierceGuard?: boolean; opener?: boolean; poiseMult?: number; debuff?: DebuffKind; dmgType?: DmgType; fromCounter?: boolean; vampCap?: { left: number } } = {},
): void {
  const h = state.hero;
  const mods = h.mods;
  const dmgType = opts.dmgType ?? 'phys';
  let bonus = powerBonusOf(h, dmgType) + (opts.extraPct ?? 0) + (h.buffPower ?? 0) + (opts.fromCounter === true ? 0 : skillFxStrikeBonus(state)) + perkStrikeBonus(state, target, opts.fromCounter === true);
  if (mods !== undefined) {
    if (mods.lowHpPowerPct > 0 && h.hp * 100 <= h.maxHp * 35) bonus += mods.lowHpPowerPct;
    if (mods.bossPct > 0 && isStrong(state, target)) bonus += mods.bossPct;
    if (mods.rendPct > 0 && hasDebuff(target.debuffs, 'bleed')) bonus += mods.rendPct;
    if (mods.burnAmpPct > 0 && (hasDebuff(target.debuffs, 'burn') || hasDebuff(target.debuffs, 'slow'))) bonus += mods.burnAmpPct;
  }
  const hasGuillotine = hasActiveArtifact(state, 'executionerGuillotine');
  if (hasGuillotine && target.hp * 100 <= target.maxHp * 40) bonus += 35;
  if (hasActiveArtifact(state, 'solarScepter') && hasDebuff(target.debuffs, 'burn')) bonus += 30;
  const barbEnraged = h.classId === 'barbarian' && (h.rage ?? 0) >= 50;
  if (barbEnraged) bonus += 18;
  let dmg = weakened(pct(pct(base, powerPct), 100 + bonus), h.debuffs);
  const pp = (h.gear.poisePct ?? 0) + (barbEnraged ? 15 : 0);
  let p = pct(pp > 0 ? pct(poise, 100 + pp) : poise, opts.poiseMult ?? 100);
  let note = '';
  let kind: CombatFx['kind'] = 'hit';
  const vital = opts.opener === true && (mods?.vitalStrike ?? 0) > 0;
  const venom = mastKey(h, 'dgVenom') && hasDebuff(target.debuffs, 'poison') && rngPercent(state) < 25;
  const forced = h.nextCrit || vital || venom;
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
  const wasGroggy = target.groggy > 0;
  damageMonster(state, enc, target, Math.max(1, dmg), p, `${label}${note}`, kind, opts.debuff, dmgType === 'magic', false, opts.fromCounter === true, opts.vampCap);
  // 독 궁수(v1.3): 활 공격에 독 1중첩
  if ((mods?.venomArcher ?? 0) > 0 && isBowWeapon(h.weapons[h.weaponIdx]) && target.alive && inCombat(state)) debuffMonster(state, target, { kind: 'poison', ticks: 40, power: 2 });
  // 맹약 「독니」: 기본 공격마다 독
  if (has(h, 'fang') && state.turn?.part !== undefined && opts.fromCounter !== true && target.alive && inCombat(state)) debuffMonster(state, target, { kind: 'poison', ticks: 40, power: 2 });
  if (hasGuillotine && wasGroggy && inCombat(state) && target.alive) {
    const extraDmg = Math.max(1, pct(pct(base, 50), 100 + powerBonusOf(h, 'phys')));
    log(state, 'perk', `처형자의 단두대! 그로기 추가 참격 ${extraDmg}`);
    damageMonster(state, enc, target, extraDmg, 0, '단두대 추가 참격', 'crit');
  }
}

/** 마스터리가 더하는 피해 (0.1% 단위를 모두 더해 한 번에 곱한다) */
function masteryDamage(state: GameState, m: Monster, dmg: number, strong: boolean): number {
  const h = state.hero;
  const t = state.turn;
  if (h.mast === undefined || t === undefined) return dmg;
  const g = (k: Gain): number => mastGain(h, k);
  const basic = t.part !== undefined;
  let p = g('dmg');
  if (!basic) p += g('skill');
  if ((m.debuffs ?? []).some((d) => d.ticks > 0 && (d.kind === 'poison' || d.kind === 'bleed' || d.kind === 'burn' || d.kind === 'slow'))) p += g('sore');
  if (m.hp >= m.maxHp) p += g('full');
  if (h.hp * 100 <= h.maxHp * 35) p += g('low');
  if (t.sneak !== undefined) p += g('sneak');
  if (strong) p += g('boss');
  if (h.sk?.bursting === true && !basic) p += g('burst');
  const near = Math.max(Math.abs(m.x - h.x), Math.abs(m.y - h.y)) <= 1;
  if (basic && mastKey(h, 'swWall')) p -= 100;
  if (mastKey(h, 'axBlood') && h.hp * 2 < h.maxHp) p += 200;
  if (mastKey(h, 'bwDark') && near) p -= 200;
  if (mastKey(h, 'bwStride') && t.n - (h.mk?.stepAt ?? -9) === 1) p += 200;
  if (!basic && h.classId === 'mage' && mastKey(h, 'mgGlass')) p += 200;
  return p === 0 ? dmg : Math.max(1, Math.floor((dmg * (1000 + p)) / 1000));
}
/** 마스터리가 바꾸는 받는 피해 */
function masteryTaken(state: GameState, dmg: number): number {
  const h = state.hero;
  if (h.mast === undefined) return dmg;
  let p = -mastGain(h, 'cut');
  if (mastKey(h, 'axBlood') && h.hp * 2 < h.maxHp) p += 100;
  if (mastKey(h, 'exShade') && !isLit(state, h.x, h.y)) p -= 100;
  const out = Math.max(1, Math.floor((dmg * (1000 + p)) / 1000));
  const line = pct(h.maxHp, 25);
  return mastKey(h, 'lfThick') && out > line ? line + ((out - line) >> 1) : out;
}

function damageMonster(
  state: GameState,
  enc: Encounter,
  m: Monster,
  dmg: number,
  poise: number,
  label: string,
  kind: CombatFx['kind'] = 'hit',
  debuff?: DebuffKind,
  magic = false,
  rawBossDmg = false,
  fromCounter = false,
  vampCap?: { left: number },
): void {
  const def = defOf(state, m);
  let finalDmg = rawBossDmg ? dmg : Math.max(1, pct(dmg, bossDamageTakenPct(state, enc, m)));
  if (state.turn !== undefined) {
    // 턴제: 몇 번 만에 끝나도록 주는 피해를 키운다 (보스는 덜)
    poise = pct(poise, TURN_POISE_PCT);
    finalDmg = pct(finalDmg, def.boss === true ? TURN_BOSS_DMG_PCT : TURN_HERO_DMG_PCT);
    // 무기마다 다른 기본 공격: 여러 번 때리거나 여럿을 맞히면 한 번의 피해가 다르다
    if (state.turn.part !== undefined && poise > 0) {
      finalDmg = Math.max(1, pct(finalDmg, state.turn.part));
      poise = Math.max(1, pct(poise, state.turn.part));
    }
    if (state.turn.finish !== undefined && poise > 0) finalDmg = pct(finalDmg, state.turn.finish);
    if (state.turn.sneak !== undefined) finalDmg = pct(finalDmg, state.turn.sneak);
    if (poise > 0 && hasMomentum(state)) finalDmg = pct(finalDmg, MELEE_PCT[state.hero.classId] < 100 ? byGrowth(state, MELEE_PCT[state.hero.classId]) : MELEE_PCT[state.hero.classId]);
    if (poise > 0 && !rawBossDmg) finalDmg = masteryDamage(state, m, finalDmg, def.boss === true || def.named !== undefined);
    const pact = pactPower(state, m, state.turn.sneak !== undefined);
    if (pact > 0) finalDmg = pct(finalDmg, 100 + pact);
    const shielded = poise > 0 && state.turn.sunder !== true && shieldUp(state, m);
    if (shielded) finalDmg = Math.max(1, pct(finalDmg, SHIELD_FRONT_PCT));
    const far = poise > 0 && !fromCounter ? farShot(state, m, shielded) : undefined;
    if (far !== undefined && far.pct < 100) finalDmg = Math.max(1, pct(finalDmg, far.pct));
    const dim = poise > 0 && !fromCounter && darkShot(state, m);
    if (dim) {
      finalDmg = Math.max(1, pct(finalDmg, byGrowth(state, DARK_SHOT_PCT)));
      const sk = (state.hero.sk ??= {});
      if (sk.dimmed !== true) {
        sk.dimmed = true;
        log(state, 'warn', '어둠 속의 먼 적이라 제대로 맞지 않았다 · 세 칸 안이나 불빛 안에 있는 적을 노리세요');
      }
    }
    // 방패병이 곁의 사수 · 치유사를 가려 준다
    const ward = poise > 0 && state.turn.sunder !== true && wardOf(state, m, (o) => shieldUp(state, o)) !== undefined;
    if (ward) finalDmg = Math.max(1, pct(finalDmg, WARD_CUT_PCT));
    const shell = m.shell === true && m.groggy === 0;
    if (shell) finalDmg = Math.max(1, pct(finalDmg, SHELL_PCT));
    const veil = (m.veil ?? 0) > 0;
    if (veil) finalDmg = Math.max(1, pct(finalDmg, VEIL_PCT));
    const under = isUnder(m);
    if (under) finalDmg = Math.max(1, pct(finalDmg, UNDER_PCT));
    // 반격 자세: 곁에서 때리면 받아 내고 곧바로 되받아친다
    const parried = poise > 0 && inStance(m) && Math.max(Math.abs(m.x - state.hero.x), Math.abs(m.y - state.hero.y)) <= 1;
    if (parried) {
      finalDmg = Math.max(1, pct(finalDmg, STANCE_PCT));
      m.provoked = true;
    }
    if (m.flee !== undefined) finalDmg = pct(finalDmg, FLEE_HIT_PCT);
    if (m.trait !== 'chief' && underChief(state, m)) finalDmg = Math.max(1, pct(finalDmg, CHIEF_CUT_PCT));
    state.turn.hits.push({ id: m.id, x: m.x, y: m.y, amount: finalDmg, hero: false, crit: kind === 'crit' && !shielded, blocked: kind === 'blocked' || shielded || far?.blocked === true || dim || ward || shell || veil || under || parried, label });
  }
  // 마스터리 「처형인」: 거의 쓰러진 일반 적은 그 자리에서 끝난다
  if (state.turn !== undefined && state.training !== true && poise > 0 && def.boss !== true && def.named === undefined && mastKey(state.hero, 'axReap') && m.hp > finalDmg && (m.hp - finalDmg) * 100 <= m.maxHp * 20) {
    finalDmg = m.hp;
    log(state, 'perk', '처형인! 그 자리에서 쓰러뜨렸다');
  }
  // 보스는 단계의 문턱에서 한 번 멈춘다
  m.hp = state.turn !== undefined && state.training !== true ? Math.max(Math.min(m.hp, stageFloor(m)), m.hp - finalDmg) : m.hp - finalDmg;
  if (!rawBossDmg && state.hero.gear.activeSet === 'vampiric' && (kind === 'crit' || fromCounter) && finalDmg > 0 && state.hero.hp > 0 && state.hero.hp < state.hero.maxHp) {
    const hero = state.hero;
    const perHitCap = Math.max(1, pct(hero.maxHp, 12));
    const cap = vampCap !== undefined ? Math.min(perHitCap, vampCap.left) : perHitCap;
    const leech = cap > 0 ? Math.min(hero.maxHp - hero.hp, Math.max(1, Math.min(cap, pct(finalDmg, 25)))) : 0;
    if (leech > 0) {
      if (vampCap !== undefined) vampCap.left = Math.max(0, vampCap.left - leech);
      hero.hp += leech;
      log(state, 'perk', `진홍의 송곳니 3세트! 흡혈 +${leech}`, { fx: { target: 'hero', kind: 'heal', amount: leech, label: '선혈 갈증' } });
    }
  }
  breakDoom(state, m, finalDmg);
  breakChant(state, m, finalDmg, isRealBoss(m));
  if (state.training === true && m.hp < Math.floor(m.maxHp / 2)) m.hp = m.maxHp;
  addTrainXp(state, 'strength', Math.ceil(Math.min(finalDmg, m.maxHp) / 8));
  if (!rawBossDmg && kind === 'crit') addTrainXp(state, 'precision', 4);
  log(state, 'heroHit', `${label}: ${def.name}에게 ${finalDmg}`, {
    fx: { target: 'enemy', kind, amount: finalDmg, label, ...(debuff !== undefined ? { debuff } : {}), ...(magic ? { magic: true } : {}) },
  });
  if (m.hp <= 0 && state.training !== true) {
    const close = poise > 0 && closeKill(state, m);
    killMonster(state, enc, m, close);
    if (close && m.echo !== true) closeHeal(state);
    return;
  }
  if (!rawBossDmg && magic && m.alive && inCombat(state) && hasActiveArtifact(state, 'starlightTome') && rngPercent(state) < 25) {
    debuffMonster(state, m, { kind: 'slow', ticks: 30, power: 0 });
    debuffMonster(state, m, { kind: 'burn', ticks: 30, power: 4 });
    log(state, 'perk', '별빛의 서! 둔화 + 화상 동시 부여');
  }
  if (!rawBossDmg) {
    onBossHit(state, m, poise, {}, {
      makeGroggy: (why, extra) => makeGroggy(state, enc, m, why, extra),
      dealRecoil: (recoil, rLabel) => damageMonster(state, enc, m, recoil, 0, rLabel, 'crit', undefined, false, true),
      damagePoise: (amt, why) => applyBossPoise(state, enc, m, amt, why),
    });
    if (!m.alive || !inCombat(state)) return;
  }
  if (poise > 0 && m.groggy === 0) {
    m.poise -= poise;
    if (m.poise <= 0) {
      enterGroggy(state, enc, m);
    }
  }
}

/** 맞붙은 승리 (v9.2): 근접 무기로 곁의 적을 쓰러뜨리면 숨을 돌린다 */
function closeHeal(state: GameState): void {
  const h = state.hero;
  if (h.hp <= 0 || h.hp >= h.maxHp) return;
  const amt = Math.min(h.maxHp - h.hp, Math.max(1, pct(h.maxHp, CLOSE_HEAL_PCT)));
  h.hp += amt;
  log(state, 'item', `맞붙은 승리: 체력 +${amt}`, { fx: { target: 'hero', kind: 'heal', amount: amt, label: '맞붙은 승리' } });
}

/** 깊은 악몽 9단계: 쓰러진 보스가 한 번 다시 일어난다 */
function bossRises(state: GameState, m: Monster): boolean {
  const b = m.boss;
  if (b === undefined || b.rose === true || !isRealBoss(m) || !deepRule(state, 9)) return false;
  b.rose = true;
  b.rest = 2;
  b.regenTicks = 0;
  m.hp = Math.max(1, pct(m.maxHp, RISE_HP_PCT));
  m.poise = m.maxPoise;
  m.groggy = m.stun = 0;
  m.castingCheckId = -1;
  if (state.turn !== undefined) state.turn.winds = state.turn.winds.filter((w) => w.monsterId !== m.id);
  log(state, 'warn', `${defOf(state, m).name}의 심장이 다시 뛴다! 한 번 더 쓰러뜨려야 한다`);
  return true;
}

function killMonster(state: GameState, enc: Encounter, m: Monster, close = false): void {
  if (bossRises(state, m)) return;
  m.hp = 0;
  m.alive = false;
  m.engaged = -1;
  if (m.echo !== true) state.kills[m.kind] = (state.kills[m.kind] ?? 0) + 1;
  deed(state, `by_${state.hero.classId}`);
  if (isRealBoss(m)) bossFell(state);
  if (m.kind === 'lordMalok' && (m.boss?.ring ?? 0) >= 2) deedAll(state, 'sink');
  cancelChecks(enc, m);
  const def = defOf(state, m);
  const h = state.hero;
  const owed = h.sk?.bloodOwed ?? 0;
  if (owed > 0 && h.sk !== undefined) {
    // 피의 맹세: 적의 피로 갚는다
    h.sk.bloodOwed = 0;
    h.hp = Math.min(h.maxHp, h.hp + owed);
    log(state, 'item', `맹세를 지켰다: 체력 +${owed}`, { fx: { target: 'hero', kind: 'heal', amount: owed, label: '맹세를 지켰다' } });
  }
  if (state.turn !== undefined && (roleOf(m.kind) === 'bomber' || m.trait === 'spite')) leaveBomb(state, m, def.name, close);
  if (state.turn !== undefined) splitOnDeath(state, m);
  if (state.turn !== undefined && m.trait === 'chief') {
    // 대장이 쓰러지면 곁의 무리가 한 턴 얼어붙는다 (준비하던 공격도 끊긴다)
    const held = state.monsters.filter((o) => o !== m && o.alive && o.active && !isRealBoss(o) && Math.max(Math.abs(o.x - m.x), Math.abs(o.y - m.y)) <= CHIEF_RANGE + 1);
    for (const o of held) o.stun = Math.max(o.stun, TURN_TICKS);
    if (held.length > 0) log(state, 'groggy', `대장이 쓰러졌다! ${held.length}마리가 얼어붙었다`);
  }
  const xp = m.echo === true ? 0 : pct(def.xp, runXpPct(state));
  h.runXp = (h.runXp ?? 0) + xp;
  // 파티: 처치 기록과 경험치는 함께 있는 모두가 받는다
  state.squad?.forEach((p, i) => {
    if (i === state.me || !isActive(p)) return;
    if (m.echo !== true) p.kills[m.kind] = (p.kills[m.kind] ?? 0) + 1;
    p.hero.runXp = (p.hero.runXp ?? 0) + xp;
  });
  log(state, 'kill', `${def.name} 처치${xp > 0 ? ` · 경험치 +${xp}` : ''}`);
  if (def.named !== undefined) {
    log(state, 'warn', `네임드 처치! ${def.name}`);
    contractStep(state, 'named');
  }
  else if (def.boss === true && m.kind !== 'stalker' && m.kind !== 'rival') log(state, 'warn', `보스 처치! ${def.name}`);
  // 마스터리 「그림자 잠수」: 둘레의 적이 두 턴 동안 나를 놓친다 (여덟 턴에 한 번)
  if (state.turn !== undefined && state.duel === undefined && mastKey(h, 'dgFade') && state.turn.n - (h.mk?.fadeAt ?? -99) >= 8) {
    (h.mk ??= {}).fadeAt = state.turn.n;
    let n = 0;
    for (const o of state.monsters) {
      if (!o.alive || !o.active || isRealBoss(o) || Math.max(Math.abs(o.x - h.x), Math.abs(o.y - h.y)) > 7) continue;
      o.regroup = Math.max(o.regroup, TURN_TICKS * 2);
      o.castingCheckId = -1;
      n++;
    }
    if (n > 0) log(state, 'perk', `그림자 잠수! 적 ${n}마리가 나를 놓쳤다`);
  }
  perkOnKill(state);
  pactOnKill(state, m);
  const heal = (h.gear.killHealPct ?? 0) * 10 + (m.echo === true ? 0 : mastGain(h, 'kill'));
  if (heal > 0 && h.hp > 0 && h.hp < h.maxHp) {
    const amt = zealHeal(h, Math.max(1, Math.floor((h.maxHp * heal) / 1000)));
    h.hp = Math.min(h.maxHp, h.hp + amt);
    log(state, 'item', `처치 회복: 체력 +${amt}`, { fx: { target: 'hero', kind: 'heal', amount: amt, label: '처치 회복' } });
  }
  if (hasActiveArtifact(state, 'heartOfGreed')) {
    const added = state.rival === null ? addGoldToPouch(state, 15) : 0;
    const gHeal = h.hp > 0 && h.hp < h.maxHp ? Math.min(h.maxHp - h.hp, Math.max(1, pct(h.maxHp, 4))) : 0;
    if (gHeal > 0) h.hp += gHeal;
    if (added > 0 || gHeal > 0) {
      log(state, 'perk', `탐욕의 심장!${added > 0 ? ` +${added}G` : ''}${gHeal > 0 ? ` · 체력 +${gHeal}` : ''}`, gHeal > 0 ? { fx: { target: 'hero', kind: 'heal', amount: gHeal, label: '황금의 갈증' } } : undefined);
    }
  }
  const frenzy = h.mods?.frenzyGaugePct ?? 0;
  if (frenzy > 0) h.combatGauge = Math.min(GAUGE_MAX, h.combatGauge + pct(GAUGE_MAX, frenzy));
  const poison = (m.debuffs ?? []).find((d) => d.kind === 'poison' && d.ticks > 0);
  const personalDone =
    m.bossSummon === true || m.echo === true
      ? true
      : false;
  // 파티: 보스와 네임드는 두 사람 몫을 떨어뜨린다
  const twice = state.squad !== null && state.squad.filter((p) => p.phase !== 'dead').length > 1 && (def.boss === true || def.named !== undefined);
  if (!personalDone) createCorpse(state, m, twice ? [...monsterLoot(state, m), ...monsterLoot(state, m)] : monsterLoot(state, m));
  onBossKilled(state, enc, m);
  enc.followerIds = enc.followerIds.filter((id) => id !== m.id && state.monsters[id].alive);
  if (poison !== undefined && (h.mods?.venomMaster ?? 0) > 0) {
    const rest = [enc.leaderId, ...enc.followerIds].filter((id) => id !== m.id && state.monsters[id].alive);
    for (const id of rest) debuffMonster(state, state.monsters[id], { kind: 'poison', ticks: Math.max(30, poison.ticks), power: poison.power }, poison.stacks);
    if (rest.length > 0) log(state, 'perk', `독의 대가! 독이 ${rest.length}마리에게 옮았다`);
  }
  if (m.id !== enc.leaderId) return;
  const next = enc.followerIds.shift();
  if (next === undefined) {
    perkOnVictory(state);
    endEncounter(state);
    log(state, 'victory', '전투 승리');
    return;
  }
  enc.leaderId = next;
  changeDistance(enc, 1);
  state.monsters[next].combatGauge = 0;
  log(state, 'info', `선두 교체: ${defOf(state, state.monsters[next]).name} (거리 ${enc.distance})`);
}

// ---- 몬스터 행동 ------------------------------------------------------------

function cancelChecks(enc: Encounter, m: Monster): void {
  const owned = m.castingCheckId !== -1 && enc.checks.some((c) => c.id === m.castingCheckId);
  enc.checks = enc.checks.filter((c) => c.monsterId !== m.id);
  if (owned || !isRealBoss(m) || enc.turn === true) m.castingCheckId = -1;
}

// ---- 수동 개입 --------------------------------------------------------------

export function trySwap(state: GameState): void {
  if (state.hero.swapCd > 0) return;
  if (inCombat(state)) addTrainXp(state, 'agilityTrain', 2);
  forceSwap(state);
}

function forceSwap(state: GameState): void {
  const h = state.hero;
  h.weaponIdx = h.weaponIdx === 0 ? 1 : 0;
  h.swapCd = SWAP_CD_TICKS;
  if (h.adv !== undefined) {
    // 모험가: 무기 계열이 바뀌면 전투 방식도 바뀐다
    const before = h.classId;
    recomputeHero(state);
    perkOnSwap(state, h.classId !== before);
    if (h.classId !== before) {
      log(state, 'swap', `무기 교체: ${currentWeapon(h).name} · ${FAMILY_NAME[h.classId]} 전투 방식`);
      return;
    }
  }
  log(state, 'swap', `무기 교체: ${currentWeapon(h).name}`);
}

/** 때리지 않고 쓴 스킬(빈 돌진 · 바닥에 놓기)의 쿨타임을 매긴다 */
export function payCooldown(state: GameState, id: SkillId): void {
  const h = state.hero;
  payMomentum(state, id, false);
  h.skillCds[id] = effectiveCd(h, id, !hasMomentum(state));
  const k = skOf(h);
  k.used = (k.used ?? 0) + 1;
}

/** 바닥에 놓은 것이 터져 몬스터를 친다 */
export function turnSetHit(state: GameState, m: Monster, power: number, poise: number, label: string, magic: boolean, debuffs: readonly DebuffSpec[] = []): void {
  turnFight(state, m, [], 1, (enc) => {
    if (power > 0) heroStrike(state, enc, m, currentWeapon(state.hero).damage, power, poise, label, { dmgType: magic ? 'magic' : 'phys', pierceGuard: true });
    for (const d of debuffs) if (inCombat(state) && m.alive) debuffMonster(state, m, d, 1);
  });
}

/** 응급 처치: 적이 없어도 쓸 수 있다. 썼으면 true (턴을 쓴다) */
export function soloFirstAid(state: GameState): boolean {
  const h = state.hero;
  const s = SKILLS.advFirstAid;
  if (h.skillCds.advFirstAid > 0) {
    state.events.push({ type: 'info', text: `${s.name}: 재사용까지 ${Math.ceil(h.skillCds.advFirstAid / TURN_TICKS)}턴` });
    return false;
  }
  if (h.hp >= h.maxHp) {
    state.events.push({ type: 'info', text: `${s.name}: 다친 곳이 없다` });
    return false;
  }
  const amt = Math.min(h.maxHp - h.hp, Math.max(1, pct(h.maxHp, s.healPct ?? 0)));
  h.hp += amt;
  h.skillCds.advFirstAid = effectiveCd(h, 'advFirstAid', true);
  log(state, 'item', `${s.name}: 체력 +${amt}`, { fx: { target: 'hero', kind: 'heal', amount: amt, label: s.name } });
  return true;
}

export function useItem(state: GameState, item: ItemId): void {
  const h = state.hero;
  if (h.itemCd > 0 || item === 'key') return;
  if (bagCount(state, item) <= 0) {
    log(state, 'item', `가방에 ${ITEM_BASES[item].name}이(가) 없다`);
    return;
  }
  if (item === 'potion') {
    const dot = (k: string): boolean => k === 'bleed' || k === 'poison' || k === 'pain' || k === 'burn';
    const cup = has(h, 'cup') && state.turn?.fighting === true;
    if (h.hp >= h.maxHp && !cup && !(h.debuffs ?? []).some((d) => dot(d.kind))) return;
    consumeFromBag(state, 'potion');
    deed(state, 'potion');
    h.itemCd = ITEM_CD_TICKS;
    const heal = zealHeal(h, pct(pct(h.maxHp, deepRule(state, 7) ? pct(35, DEEP_POTION_PCT) : 35), 100 + (h.gear.potionPct ?? 0) + (h.camp?.potionPct ?? 0)));
    addTrainXp(state, 'firstAid', 6);
    h.hp = Math.min(h.maxHp, h.hp + heal);
    const cured = (h.debuffs ?? []).some((d) => dot(d.kind));
    h.debuffs = (h.debuffs ?? []).filter((d) => !dot(d.kind));
    if (cup && state.turn !== undefined) {
      fillMomentum(state);
      (h.pactFx ??= {}).rage = state.turn.n + 3;
      log(state, 'perk', '피의 잔! 3턴 동안 주는 피해 +40%');
    }
    log(state, 'item', `회복 물약: 체력 +${heal}${cured ? ' · 출혈·독이 멎었다' : ''}`, { fx: { target: 'hero', kind: 'heal', amount: heal, label: '회복 물약' } });
    return;
  }
  const enc = state.encounter;
  if (enc === null || !inCombat(state)) return;
  const users = ITEM_BASES[item].classes;
  const name = ITEM_BASES[item].name;
  if (users !== null && h.adv === undefined && !users.includes(h.classId)) {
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
  if (inCombat(state) && target.alive) {
    onBossHit(state, target, 0, { fromThrow: true }, {
      makeGroggy: (why, extra) => makeGroggy(state, enc, target, why, extra),
      dealRecoil: (recoil, rLabel) => damageMonster(state, enc, target, recoil, 0, rLabel, 'crit', undefined, false, true),
      damagePoise: (amt, why) => applyBossPoise(state, enc, target, amt, why),
    });
  }
  const ret = h.mods?.axeReturnPct ?? 0;
  if (item === 'axe' && ret > 0) {
    if (inCombat(state) && target.alive) {
      target.combatGauge = 0;
      if (target.castingCheckId !== -1) cancelChecks(enc, target);
    }
    if (rngPercent(state) < ret && addToBag(state, makeItem(state, 'axe')) !== 'none') log(state, 'perk', '도끼 회수! 손도끼가 돌아왔다');
  }
}

function tryRetreat(state: GameState, enc: Encounter, forced = false): void {
  const h = state.hero;
  if (h.retreatCd > 0 && !forced) return;
  h.retreatCd = RETREAT_CD_TICKS;
  addTrainXp(state, 'agilityTrain', 4);
  // 연막탄(forced): 반드시 후퇴
  const chance = forced ? 100 : retreatChance(state, enc);
  if (chance >= 100 && (h.mods?.smokeBomb ?? 0) > 0) {
    (h.once ??= []).push('smoke');
    log(state, 'perk', '연막탄! 연기 속으로 사라졌다');
  }
  if (rngPercent(state) < chance) {
    for (const id of [enc.leaderId, ...enc.followerIds]) {
      const m = state.monsters[id];
      m.stun = RETREAT_STUN_TICKS;
      m.regroup = REGROUP_TICKS;
      m.moveGauge = 0;
    }
    endEncounter(state);
    h.moveGauge = GAUGE_MAX;
    h.encounterImmune = RETREAT_IMMUNE_TICKS;
    log(
      state,
      'retreat',
      `후퇴 성공 (${chance}%) · 상대는 ${(REGROUP_TICKS * TICK_MS) / 1000}초 동안 재정비 (다시 싸울 수 없음)`,
    );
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

export function mitigate(h: Hero, dmg: number): number {
  const oath = (h.once ?? []).includes('oath') ? (h.mods?.oathPct ?? 0) : 0;
  const shieldRed = h.classId === 'warrior' ? (h.shieldMarks ?? 0) * 4 : 0;
  const low = ((h.mods?.lowHpArmorPct ?? 0) > 0 && h.hp * 100 <= h.maxHp * 35 ? h.mods.lowHpArmorPct : 0) + oath + shieldRed;
  return Math.max(1, pct(pct(pct(dmg, 100 - currentWeapon(h).guardPct), 100 - h.gear.armorPct), 100 - low));
}

function changeDistance(enc: Encounter, delta: number): void {
  enc.distance = clamp(enc.distance + delta, 1, MAX_DISTANCE);
}

export function hurtHero(state: GameState, dmg: number, reason = '전투에서 쓰러졌다'): void {
  const h = state.hero;
  if (dmg > 0) deed(state, 'hurt');
  if (dmg > 0) state.turn?.hits.push({ x: h.x, y: h.y, amount: dmg, hero: true, crit: false, blocked: false, label: '', by: state.turn.actor });
  addTrainXp(state, 'vitality', Math.ceil(Math.min(dmg, h.hp) / 6));
  h.hp = Math.max(0, h.hp - dmg);
  if (h.hp > 0) {
    lowHpPerks(state);
    return;
  }
  if (has(h, 'heart') && h.pactFx?.revived !== true) {
    (h.pactFx ??= {}).revived = true;
    h.hp = Math.max(1, pct(h.maxHp, 30));
    log(state, 'perk', `두 번째 심장이 뛴다! 체력 ${h.hp}으로 일어났다`, { fx: { target: 'hero', kind: 'heal', amount: h.hp, label: '두 번째 심장' } });
    return;
  }
  if (((h.mods?.cheatDeath ?? 0) > 0 || mastKey(h, 'lfLast')) && !h.cheatDeathUsed) {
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
  if ((h.mods?.lastStand ?? 0) > 0 && inCombat(state)) {
    const run = (h.pkRun ??= {});
    if (run.lastStandUsed !== true) {
      run.lastStandUsed = true;
      run.lastStand = 50;
      h.hp = 1;
      log(state, 'perk', '최후의 한 수! 체력 1 · 5초 안에 이겨라', { fx: { target: 'hero', kind: 'evade', amount: 0, label: '최후의 한 수' } });
      return;
    }
  }
  heroDies(state, reason);
}

/** 스스로 포기하고 나간다: 사망과 같다 (귀환의 부적과 보험도 사망 때와 똑같이 쓰인다) */
export function giveUpRun(state: GameState): void {
  if (state.phase === 'dead' || state.phase === 'escaped') return;
  state.encounter = null;
  heroDies(state, '던전을 포기했다');
}

function heroDies(state: GameState, reason: string): void {
  const h = state.hero;
  h.hp = 0;
  state.phase = 'dead';
  state.endReason = reason;
  log(state, 'dead', `${reason}… 모든 장비를 잃었다`);
  // 귀환의 부적(v1.3): 가방 아이템 하나를 지킨다
  if ((h.mods?.returnCharm ?? 0) > 0 && state.rival === null && state.training !== true) {
    const cand = state.bag.filter((e) => e.item.baseId !== 'goldPouch' && e.item.baseId !== 'dungeonGold');
    if (cand.length > 0) {
      const pick = cand[Math.min(cand.length - 1, Math.floor(rngNext(state) * cand.length))];
      state.bag = state.bag.filter((e) => e !== pick);
      state.deathKept = pick.item;
      log(state, 'perk', `귀환의 부적! ${itemTitle(pick.item)}을(를) 지켰다`);
    }
  }
}

function endEncounter(state: GameState): void {
  if (state.phase !== 'dead' && state.phase !== 'downed') state.phase = 'explore';
  state.encounter = null;
  // 각인 · 보호막 등은 싸움이 끝날 때(turnFightEnd) 정리한다
}

function log(state: GameState, type: EventType, text: string, extra?: { grade?: Grade; fx?: CombatFx }): void {
  const ev: GameEvent = { type, text };
  if (extra?.grade !== undefined) ev.grade = extra.grade;
  if (extra?.fx !== undefined) ev.fx = extra.fx;
  state.events.push(ev);
}

// ---- 턴제 던전 (v3.0) 연결 ---------------------------------------------------

/** 턴제에서 내가 주는 피해 배율 % */
const TURN_HERO_DMG_PCT = 340;
const TURN_BOSS_DMG_PCT = 230;
/** 턴제에서 내가 주는 무력화 배율 % */
const TURN_POISE_PCT = 220;
/** 막기(대기)로 줄이는 피해 % · 방패를 들었을 때 · 빈틈 바꿔치기 */
const GUARD_CUT = 50;
const GUARD_SHIELD_CUT = 65;
const GUARD_SWAP_CUT = 80;
/** 제대로 막았을 때 더 줄어드는 피해 · 완벽한 막기가 이어질 때마다 커지는 반격 피해 */
const GUARD_GREAT_CUT = 18;
const PARRY_CHAIN_PCT = 20;

/** 예전 전투 계산(퍽 · 치명타 · 전리품)을 그대로 쓰기 위해 이 행동 동안만 전투 상태를 연다 */
export function turnFight(state: GameState, leader: Monster, followers: readonly Monster[], distance: number, fn: (enc: Encounter) => void): void {
  const enc: Encounter = { leaderId: leader.id, followerIds: followers.map((m) => m.id), distance: clamp(distance, 1, MAX_DISTANCE), checks: [], nextCheckId: 1, lastImpactTick: -1000, pauseTicks: 0, heroReadyTicks: 0, turn: true };
  const h = state.hero;
  // 이미 쓰러진 뒤의 피해 (돌진이 나를 쓰러뜨리고 벽에 부딪힌 몬스터 등): 승리 처리가 나를 일으키지 않게 한다
  const fell = state.phase === 'dead' || state.phase === 'downed' ? state.phase : null;
  h.combatGauge = 0;
  state.phase = 'combat';
  state.encounter = enc;
  fn(enc);
  if (fell !== null) {
    state.phase = fell;
    h.hp = 0;
  } else if (inCombat(state)) state.phase = 'explore';
  state.encounter = null;
  const t = state.turn;
  if (t === undefined) return;
  // 예전 「행동 게이지」 보너스는 추가 행동으로 모인다
  t.bonus = Math.min(GAUGE_MAX * 2, t.bonus + h.combatGauge);
  h.combatGauge = 0;
  if ((enc.hazardTicks ?? 0) > 0) addZone(state, Math.max(3, Math.floor((enc.hazardTicks ?? 0) / TURN_TICKS)), leader.kind === 'lordMalok');
}

/** 내가 선 자리 둘레에 위험 지역을 남긴다 */
function addZone(state: GameState, left: number, lava: boolean): void {
  const h = state.hero;
  const tiles: number[] = [];
  for (let y = h.y - 1; y <= h.y + 1; y++) {
    for (let x = h.x - 1; x <= h.x + 1; x++) {
      if (x < 0 || y < 0 || x >= state.width || y >= state.height) continue;
      const i = y * state.width + x;
      if (!isBlockingTile(state.tiles[i])) tiles.push(i);
    }
  }
  state.turn?.zones.push({ tiles, left, lava });
  if ((state.turn?.zones.length ?? 0) > 3) state.turn?.zones.shift();
}

/** 완벽 공격(focus): 직전 턴에 막기 자세로 힘을 모았다 */
export function turnHeroAct(state: GameState, action: HeroAction, focus = false): void {
  const enc = state.encounter;
  if (enc === null) return;
  const h = state.hero;
  h.combatGauge = GAUGE_MAX;
  enc.heroReadyTicks = h.sk?.ready ?? 0;
  const score = focus ? 96 : 60;
  heroAct(state, enc, action, score, score, score);
}

function turnEvade(state: GameState, m: Monster, label: string): boolean {
  const h = state.hero;
  const boots = hasActiveArtifact(state, 'shadowStriderBoots') && (h.artCounters?.shadowStriderBoots ?? 0) < 2;
  const chance = Math.min(60, (h.gear.evadePct ?? 0) + (h.gear.retreatPct ?? 0) + (boots ? 25 : 0) + ((h.sk?.hawk ?? 0) > 0 ? 30 : 0));
  const sure = h.rogueEvade === true;
  if (!sure && rngNext(state) * 1000 >= chance * 10 + mastGain(h, 'evade')) return false;
  h.rogueEvade = false;
  if (boots) {
    (h.artCounters ??= {}).shadowStriderBoots = (h.artCounters?.shadowStriderBoots ?? 0) + 1;
    h.combatGauge = Math.min(GAUGE_MAX, h.combatGauge + pct(GAUGE_MAX, 30));
  }
  log(state, 'monsterHit', `${defOf(state, m).name}: ${label} 회피!`);
  if ((h.sk?.hawk ?? 0) > 0) gainMomentum(state, 1);
  if ((h.mods?.shadowDodge ?? 0) > 0) h.nextCrit = true;
  return true;
}

const plainCheck = (m: Monster, w: TurnWind | undefined, label: string, damage: number): Check => ({ id: 1, monsterId: m.id, name: w?.name ?? label, type: w?.check ?? 'parry', startTick: 0, impactTick: 0, damage, beats: 1, dir: 'left', difficulty: 0, grade: null, ...(w?.bossTag !== undefined ? { bossTag: w.bossTag } : {}) });

function bossHooks(state: GameState, enc: Encounter, m: Monster): Parameters<typeof onBossCheckResolved>[7] {
  return {
    makeGroggy: (why, extra) => makeGroggy(state, enc, m, why, extra),
    damagePoise: (amt, why) => applyBossPoise(state, enc, m, amt, why),
    killGuard: (g) => killMonster(state, enc, g),
  };
}

/** 피하거나 막았을 때 기세 +1 (완벽한 막기 +2 · 검으로 막으면 하나 더) */
function defenseResource(state: GameState, n: number, blocked: boolean): void {
  const h = state.hero;
  if (hasMomentum(state)) return gainMomentum(state, n + (blocked && h.classId === 'warrior' ? 1 : 0));
  if (h.classId === 'warrior') h.shieldMarks = Math.min(3, (h.shieldMarks ?? 0) + 1);
  else if (h.classId === 'barbarian') h.rage = Math.min(100, (h.rage ?? 0) + 20);
  else if (h.classId === 'rogue') h.comboMarks = Math.min(3, (h.comboMarks ?? 0) + 1);
}

/** 몬스터의 공격이 닿았다 (w: 예고 공격). 실제로 피해를 입었으면 true */
export function turnMonsterHit(state: GameState, m: Monster, raw0: number, label: string, w?: TurnWind): boolean {
  const h = state.hero;
  const def = defOf(state, m);
  const t = state.turn;
  if (t === undefined) return false;
  let hit = false;
  t.actor = m.id;
  turnFight(state, m, [], 1, (enc) => {
    if (turnEvade(state, m, label)) return;
    const raw = weakened(pct(pct(pct(raw0, bossDamageDealtPct(m)), floorDmgPct(state, m)), isFrail(state, m) ? byGrowth(state, FRAIL_PCT) : 100), m.debuffs);
    const guard = t.guard !== '';
    const shield = currentWeapon(h).guardPct > 0;
    const great = t.guard === 'great';
    const frail = isFrail(state, m) && grownPct(state) >= 50;
    const block = guard ? mastGain(h, 'block') : 0;
    const wall = guard && mastKey(h, 'swWall') ? 10 : 0;
    const cut = guard ? Math.min((great ? 86 : 78) + (wall > 0 ? 6 : 0), wall + (frail ? -FRAIL_GUARD : 0) + (t.guard === 'swap' ? GUARD_SWAP_CUT : shield ? GUARD_SHIELD_CUT : GUARD_CUT) + (great ? GUARD_GREAT_CUT : 0) + h.gear.judgeMs) : (h.mods?.missReducePct ?? 0);
    const grade: Grade = guard ? 'great' : 'miss';
    const c = plainCheck(m, w, label, raw);
    let dmg = state.training === true ? 0 : Math.max(1, mitigate(h, Math.floor((raw * (1000 - cut * 10 - block)) / 1000)));
    dmg = skillFxDefense(state, enc, c, m, grade, raw, dmg);
    if (!inCombat(state)) return;
    if (dmg > 0 && has(h, 'glass')) dmg = pct(dmg, 130);
    if (dmg > 0) dmg = masteryTaken(state, dmg);
    log(state, 'monsterHit', `${def.name}: ${label} · ${dmg > 0 ? `피해 ${dmg}` : '피해 없음'}${great ? ' (잘 막음)' : guard ? ' (막음)' : ''}`);
    if (w !== undefined) {
      perkOnDefense(state, grade);
      if (guard) {
        defenseResource(state, 1, true);
        addTrainXp(state, 'reflex', 2);
      }
    }
    if (dmg > 0) {
      hit = takeHit(state, dmg, m);
      if (hit && !great) t.parry = 0;
      if (!inCombat(state)) return;
      lowHpPerks(state);
      if ((h.mods?.smokeBomb ?? 0) > 0 && h.hp * 100 < h.maxHp * 40 && !(h.once ?? []).includes('smoke')) {
        (h.once ??= []).push('smoke');
        smokeEscape(state, '연막');
      }
    }
    if (w !== undefined && w.more !== true) onBossCheckResolved(state, enc, m, c, t.worst >= 2 || w.bossTag === undefined ? grade : 'great', hit ? dmg : 0, false, bossHooks(state, enc, m));
    else if (hit) {
      onVladDealDamage(state, m, dmg);
      onMalokDealDamage(state, enc, m, dmg);
    }
    if (!inCombat(state) || !m.alive) return;
    const reflect = h.mods?.shieldReflectPct ?? 0;
    if (guard && shield && reflect > 0) damageMonster(state, enc, m, Math.max(1, pct(raw, reflect)), 0, '방패 반사');
  });
  t.actor = undefined;
  return hit;
}

/** 예고된 공격을 벗어났다: 회피 성공 (닿는 거리면 반격) */
export function turnDodge(state: GameState, m: Monster, w: TurnWind, blocked = false): void {
  const h = state.hero;
  const near = Math.max(Math.abs(m.x - h.x), Math.abs(m.y - h.y));
  const cw = currentWeapon(h);
  const far = cw.ranged || cw.dmgType === 'magic';
  turnFight(state, m, [], near <= 1 ? 1 : near <= 3 ? 2 : 3, (enc) => {
    const raw = weakened(pct(w.damage, bossDamageDealtPct(m)), m.debuffs);
    const c = plainCheck(m, w, w.name, raw);
    log(state, 'checkResolved', `${w.name} ${blocked ? '완벽한 막기!' : '회피 성공!'}`, { grade: 'perfect', fx: { target: 'hero', kind: 'evade', amount: 0, label: w.name } });
    skillFxDefense(state, enc, c, m, 'perfect', raw, 0);
    if (!inCombat(state)) return;
    perkOnDefense(state, 'perfect');
    addTrainXp(state, 'reflex', 4);
    defenseResource(state, (blocked ? 2 : 1) + (!blocked && mastKey(h, 'moStep') ? 1 : 0), blocked);
    if (blocked && mastKey(h, 'swFlow')) (h.mk ??= {}).flow = true;
    if ((h.mods?.shadowDodge ?? 0) > 0) h.nextCrit = true;
    onBossCheckResolved(state, enc, m, c, 'perfect', 0, false, bossHooks(state, enc, m));
    if (!inCombat(state) || !m.alive) return;
    const cdCut = h.mods?.spellCounterTicks ?? 0;
    if (cdCut > 0) {
      for (const sid of SKILL_IDS) if (h.skillCds[sid] > 0) h.skillCds[sid] = Math.max(0, h.skillCds[sid] - cdCut);
      log(state, 'perk', '비전 역류! 모든 스킬 쿨타임 감소');
    }
    if (near > (far ? 5 : 1) || !hasLineOfSight(state, h.x, h.y, m.x, m.y)) return;
    heroStrike(state, enc, m, cw.damage, pct(blocked ? (far ? 50 : 80) : far ? 35 : 55, 100 + h.gear.counterPct + (blocked ? PARRY_CHAIN_PCT * Math.max(0, (state.turn?.parry ?? 1) - 1) : 0)), blocked ? 40 : 15, '반격', { poiseMult: (h.mods?.ironRiposte ?? 0) > 0 ? 200 : 100, dmgType: cw.dmgType ?? 'phys', fromCounter: true });
    const chain = h.mods?.chainCounterPct ?? 0;
    if (chain > 0) h.combatGauge = Math.min(GAUGE_MAX, h.combatGauge + pct(GAUGE_MAX, chain));
  });
}

/** 연막: 눈앞의 적이 5턴 동안 나를 놓친다 (때리면 다시 알아챈다) */
export function smokeEscape(state: GameState, why: string): void {
  const h = state.hero;
  let n = 0;
  for (const m of state.monsters) {
    if (!m.alive || !m.active || Math.max(Math.abs(m.x - h.x), Math.abs(m.y - h.y)) > 7) continue;
    m.regroup = TURN_TICKS * 5;
    m.castingCheckId = -1;
    n++;
  }
  if (n > 0) log(state, 'perk', `${why}! 적 ${n}마리가 나를 놓쳤다`);
}

/** 그로기 상대를 때렸다: 마무리 장인 (그로기마다 한 번) */
export function turnFinisher(state: GameState, m: Monster): void {
  const h = state.hero;
  const fin = h.mods?.finisherHealPct ?? 0;
  if ((m.groggyHitsLeft ?? 0) <= 0) return;
  m.groggyHitsLeft = 0;
  if (fin <= 0 || h.hp <= 0) return;
  const amt = zealHeal(h, Math.min(h.maxHp - h.hp, Math.max(1, pct(h.maxHp, fin))));
  h.hp += amt;
  h.shield = Math.min(h.maxHp, (h.shield ?? 0) + Math.max(1, pct(h.maxHp, fin)));
  log(state, 'perk', `마무리 장인! 체력 +${amt} · 보호막`);
}

export function debuffHeroTurn(state: GameState, spec: DebuffSpec): void {
  if (state.training !== true) debuffHero(state, spec);
}

/** 보스가 근처에 있으면 기믹 상태(대방패 · 선혈 등)를 준비한다 */
export function bossSetup(state: GameState, m: Monster): void {
  if (m.boss !== undefined) return;
  turnFight(state, m, [], 1, (enc) => initBossEncounter(state, enc, m));
  bossMark(state);
  log(state, 'warn', `${defOf(state, m).name}이(가) 모습을 드러냈다!`);
}

/** 소환된 근위병을 보스 옆 빈칸에 세운다 */
function seatSummons(state: GameState, m: Monster, before: number): void {
  for (let k = before; k < state.monsters.length; k++) {
    const g = state.monsters[k];
    g.noticed = true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1], [2, 0], [-2, 0], [0, 2], [0, -2]]) {
      const x = m.x + dx;
      const y = m.y + dy;
      if (x < 0 || y < 0 || x >= state.width || y >= state.height || isBlockingTile(state.tiles[y * state.width + x]) || groundBlocked(state, y * state.width + x)) continue;
      if (heroAt(state, x, y) || state.monsters.some((o) => o.alive && o !== g && o.x === x && o.y === y)) continue;
      g.x = x;
      g.y = y;
      break;
    }
  }
}
/** 망자의 왕이 근위병 둘을 일으킨다 */
export function summonGuards(state: GameState, m: Monster): void {
  const before = state.monsters.length;
  turnFight(state, m, [], 1, (enc) => spawnBoneKingGuards(state, enc, m));
  seatSummons(state, m, before);
}

/** 보스 기믹 한 틱 (재생 · 폭주 · 게이지) */
export function bossTick(state: GameState, m: Monster, pattern: (name: string, tag: NonNullable<TurnWind['bossTag']>, damage: number) => void): void {
  const guards = state.monsters.filter((x) => x.alive && x.bossSummon === true);
  const before = state.monsters.length;
  turnFight(state, m, guards, 1, (enc) =>
    tickBossCombat(state, enc, {
      hurtHero: (dmg, reason) => hurtHero(state, dmg, reason),
      slowHero: () => undefined,
      burnHero: () => undefined,
      hurtSlot: () => undefined,
      bleedSlot: () => undefined,
      damagePoise: (x, amount, why) => applyBossPoise(state, enc, x, amount, why),
      spawnCheck: (_e, x, name, type, _cast, damage, beats, difficulty, tag) => {
        // 2페이즈 큰 기술: 칸 무늬가 이어지는 공격으로 바뀐다
        enc.hazardTicks = 0;
        if (tag !== undefined) pattern(name, tag, damage);
        return { id: 1, monsterId: x.id, name, type, startTick: 0, impactTick: 0, damage, beats, dir: 'left', difficulty, grade: null };
      },
    }),
  );
  seatSummons(state, m, before);
}

/** 깨어 있는 몬스터의 쿨타임 · 디버프 · 그로기를 한 틱 흘린다 */
export function turnTickMonsters(state: GameState): void {
  const awake = state.monsters.filter((m) => m.alive && m.active).sort((a, b) => nearHero(state, a.x, a.y) - nearHero(state, b.x, b.y) || a.id - b.id);
  for (const m of awake) {
    turnFight(state, m, [], 1, (enc) => tickMonsterCds(state, enc));
    if (allOver(state)) return;
  }
  eachHero(state, () => skillTick(state, awake));
}

/** 내 기술이 남긴 효과 한 틱 (가까운 적부터) */
function skillTick(state: GameState, list: readonly Monster[]): void {
  const h = state.hero;
  const awake = state.squad === null ? list : [...list].sort((a, b) => manhattan(a.x, a.y, h.x, h.y) - manhattan(b.x, b.y, h.x, h.y) || a.id - b.id);
  const lead = awake.find((m) => m.alive);
  if (lead === undefined) return;
  const d = Math.max(Math.abs(lead.x - h.x), Math.abs(lead.y - h.y));
  turnFight(state, lead, awake.filter((m) => m !== lead && m.alive), d <= 1 ? 1 : d <= 3 ? 2 : 3, (enc) => skillFxTick(state, enc));
}

/** 싸움이 시작될 때 한 번 (전투 시작 퍽 포함) */
export function turnFightStart(state: GameState, leader: Monster): void {
  const h = state.hero;
  const t = state.turn;
  h.sk = {};
  h.pk = {};
  h.openerReady = true;
  h.once = [];
  h.artCounters = {};
  h.momentum = Math.max(momentumStart(h), h.momentum ?? 0);
  // 어둠 속에서 강해지는 이졸데 앞에서는 불을 끄지 않는다
  if (has(h, 'night') && !state.monsters.some((m) => m.alive && m.active && m.kind === 'duchessIsolde') && snuff(state) > 0) log(state, 'perk', '밤눈: 가까운 횃불이 꺼졌다');
  const run = (h.pkRun ??= {});
  if (t !== undefined) {
    if ((h.mods?.firstStrike ?? 0) > 0) t.bonus += GAUGE_MAX;
    if (run.heat === true) t.bonus += pct(GAUGE_MAX, h.mods?.huntHeatPct ?? 0);
    t.bonus = Math.min(GAUGE_MAX * 2, t.bonus);
  }
  run.heat = false;
  if ((h.mods?.generalPct ?? 0) > 0 && Math.max(Math.abs(leader.x - h.x), Math.abs(leader.y - h.y)) >= 4) h.pk.general = true;
  const others = state.monsters.filter((m) => m.alive && m.active && m !== leader && Math.max(Math.abs(m.x - h.x), Math.abs(m.y - h.y)) <= 7);
  turnFight(state, leader, others, 1, (enc) => encounterPerks(state, enc, leader));
}

/** 주변에 적이 없어진 지 한참 지나면 */
export function turnFightEnd(state: GameState): void {
  const h = state.hero;
  perkOnVictory(state);
  h.shield = 0;
  h.artCounters = {};
  h.shieldMarks = 0;
  h.rage = 0;
  h.comboMarks = 0;
  h.momentum = momentumStart(h);
  h.rogueEvade = false;
  if (state.turn !== undefined) state.turn.bonus = 0;
}

// ---- 몬스터 역할 (v3.1) -------------------------------------------------------

/** 방패병을 정면에서 쳤을 때 들어가는 피해 % */
const SHIELD_FRONT_PCT = 40;

/** 방패병이 정면을 막고 있다 (공격 준비 중 · 기절 · 그로기면 방패를 내린다) */
export function shieldUp(state: GameState, m: Monster): boolean {
  if (roleOf(m.kind) !== 'shield' || m.face === undefined || m.castingCheckId !== -1 || m.groggy > 0 || m.stun > 0) return false;
  const dx = state.hero.x - m.x;
  const dy = state.hero.y - m.y;
  if (Math.abs(dx) === Math.abs(dy)) return false;
  const side = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
  return side === m.face;
}

function leaveBomb(state: GameState, m: Monster, name: string, toss = false): void {
  const tiles: number[] = [];
  const at = toss ? tossSpot(state, m) : m;
  const far = Math.max(Math.abs(at.x - m.x), Math.abs(at.y - m.y));
  for (let y = at.y - 1; y <= at.y + 1; y++) {
    for (let x = at.x - 1; x <= at.x + 1; x++) {
      if (x < 0 || y < 0 || x >= state.width || y >= state.height) continue;
      const i = y * state.width + x;
      if (!isBlockingTile(state.tiles[i])) tiles.push(i);
    }
  }
  state.turn?.bombs.push({ tiles, left: 1, name });
  if (far > 0) {
    if (state.turn !== undefined) (state.turn.sprung ??= []).push({ kind: 'toss', at: at.y * state.width + at.x, tiles, from: m.y * state.width + m.x });
    log(state, 'warn', `부풀어 오르는 ${josa(name, '을', '를')} 걷어 냈다! ${far}칸 뒤에서 한 턴 뒤 터진다`);
  } else log(state, 'warn', `${name}이(가) 부풀어 오른다! 한 턴 뒤 터진다`);
}

/** 구덩이로 떨어진 몬스터는 바로 쓰러진다 */
export function turnFall(state: GameState, m: Monster): void {
  turnFight(state, m, [], 1, (enc) => killMonster(state, enc, m));
}

/** 폭발 · 함정에 휘말린 몬스터: 최대 체력의 % (보스는 따로) */
export function turnBlast(state: GameState, m: Monster, normal = 35, bossPct = 8, label = '폭발'): void {
  const boss = defOf(state, m).boss === true;
  const want = pct(m.maxHp, boss ? bossPct : normal);
  if (want <= 0) return;
  turnFight(state, m, [], 1, (enc) => damageMonster(state, enc, m, Math.max(1, Math.floor((want * 100) / (boss ? TURN_BOSS_DMG_PCT : TURN_HERO_DMG_PCT))), 0, label));
}
