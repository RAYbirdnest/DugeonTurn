// 1:1 결투. 행동 게이지가 차면 플레이어가 직접 행동을 고른다(기본 공격·직업 스킬·무기 스킬·이동, 예약 불가).
// 거리·사거리 + 스킬체크(받아치기·요격·비전 역장) + 긴급 물러나기 회피 + 반격·무력화·그로기 + 무리(후위·증원).
import { bossFell, bossMark, deed, deedAll } from './deeds';
import { contractStep, runXpPct } from './run';
import { floorDmgPct } from './floors';
import { stageFloor } from './bossStage';
import { groundBlocked } from './ground';
import {
  addBossThreat,
  bossDamageDealtPct,
  bossDamageTakenPct,
  bossFillPct,
  bossGuardBonus,
  bossIsChanneling,
  broadcastRaidEvent,
  consumeTripleSlash,
  distributeRaidBossRewards,
  initBossEncounter,
  isBossRaidJoin,
  isBossRaidShared,
  isRealBoss,
  joinBossRaid,
  leaveBossRaid,
  onBossCheckResolved,
  onBossGuardKilled,
  onBossHit,
  onBossKilled,
  onBossRelease,
  onMalokDealDamage,
  onVladDealDamage,
  raidActiveSlots,
  shouldUpgradeTripleSlash,
  tickBossCombat,
  withPartySlot, spawnBoneKingGuards } from './boss';
import { defOf, isStrong } from './monsters';
import {
  isBlockingTile,
  BACKSTEP_BOSS_EVADE_PCT,
  BACKSTEP_CD_TICKS,
  BACKSTEP_PENALTY_MELEE_PCT,
  BACKSTEP_PENALTY_RANGED_PCT,
  BACKSTEP_PRE_EVADE_TICKS,
  CHECK_AFTER_PAUSE_TICKS,
  CHECK_GAP_TICKS,
  CHECK_GRACE_TICKS,
  CHECK_QUEUE_MAX,
  FOLLOWER_DMG_PCT,
  FOLLOWER_FILL_PCT,
  FOLLOWER_RANGE,
  GAUGE_MAX,
  TURN_TICKS,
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
  HERO_ACT_PAUSE_TICKS,
  HERO_ATTACK_HOLD_TICKS,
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
  CLASS_SKILLS,
  isBowWeapon,
  CLASSES,
  DEBUFF_LABEL,
  DMG_COLOR,
  FAMILY_NAME,
  GRADE_LABEL,
  POISON_MAX_STACKS,
  SKILL_IDS,
  SKILLS,
  SPELL_ELEMENT,
  SLOW_PCT,
  WEAKEN_PCT,
  WEAPONS,
  skillCoef,
  skillCoefParts,
  skillDmgType,
  skillFamily,
  type CheckType,
  type ClassId,
  type DebuffKind,
  type DebuffSpec,
  type DmgType,
  type Grade,
  type ItemId,
  type SkillId,
  type WeaponDef,
} from './data';
import { isWeaponArtifact, type ArtifactId } from './artifacts';
import { addGoldToPouch, addToBag, bagCount, consumeFromBag, createCorpse, dropItemHere, rangerMissingBow, recomputeHero } from './inventory';
import { addTrainXp } from './camp';
import { ITEM_BASES, THROW_STATS, itemTitle, makeItem, monsterLoot, rollItem } from './items';
import { rngNext, rngPercent } from './rng';
import type { TurnWind, Check, CheckAffix, Cmd, CombatFx, Debuff, Encounter, EventType, GameEvent, GameState, Hero, HeroAction, Monster, PerkFx, PerkRunFx, SkillFx } from './types';
import { allOver, eachHero, heroAt, isActive, nearHero } from './heroes';
import { hasLineOfSight } from './vision';
import { roleOf } from './roles';
import { breakDoom, inStance, isUnder, splitOnDeath, STANCE_PCT, UNDER_PCT } from './tricks';
import { FLEE_HIT_PCT, WARD_CUT_PCT, wardOf } from './tactics';
import { CHIEF_CUT_PCT, CHIEF_RANGE, underChief } from './squads';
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
  return (dmgType === 'magic' ? h.derived.magicPowerPct : h.derived.powerPct) + (h.camp?.powerPct ?? 0) + (h.blessPct ?? 0);
}

/** 재주의 쿨타임 감소를 적용한 실제 쿨타임 */
export function effectiveCd(h: Hero, id: SkillId): number {
  const spell = h.classId === 'mage' && CLASS_SKILLS.mage.includes(id) ? (h.mods?.spellCdrPct ?? 0) : 0;
  const cycle = (h.pkRun?.fams?.length ?? 0) >= 5 ? (h.mods?.familyCyclePct ?? 0) : 0;
  return Math.max(1, pct(SKILLS[id].cd, Math.max(10, 100 - h.derived.cdrPct - spell - cycle)));
}

/**
 * '직업'(which 0) · '직업 2'(which 1) 버튼에 나가는 스킬.
 * 마법사는 스크롤북에서 고른 주문 하나가 '직업' 버튼이고 '직업 2'는 없다.
 */
export function equippedClassSkill(h: Hero, which: 0 | 1): SkillId | undefined {
  const cs = h.classSkills ?? [];
  // 모험가는 해금해서 낀 것만 (직업 기본 스킬을 공짜로 주지 않는다)
  const adv = h.adv !== undefined;
  if (h.classId === 'mage') {
    if (which === 1) return undefined;
    const sel = h.spellSel ?? 0;
    return cs[sel >= 0 && sel < cs.length ? sel : 0] ?? (adv ? undefined : CLASSES.mage.classSkill);
  }
  return which === 0 ? (cs[0] ?? (adv ? undefined : CLASSES[h.classId].classSkill)) : cs[1];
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

/** 지금 물러나기를 누를 수 있는지 (행동 게이지 100% 또는 공격 패턴 중/직전, 쿨타임 0) */
export function canEmergencyBackstep(state: GameState, enc: Encounter): boolean {
  const h = state.hero;
  if (h.backstepCd > 0) return false;
  return heroReady(h) || isPatternImminent(state, enc);
}

export interface EnemyIntent {
  kind: 'skill' | 'basic' | 'move';
  label: string;
  check?: CheckType;
}

export function nextMonsterIntent(state: GameState, enc: Encounter, m: Monster): EnemyIntent | null {
  if (!m.alive || m.groggy > 0 || m.castingCheckId !== -1 || bossIsChanneling(m)) return null;
  if (m.combatGauge < GAUGE_MAX / 2) return null;
  const def = defOf(state, m);
  const d = enc.distance;
  if (enc.checks.length < CHECK_QUEUE_MAX) {
    for (let i = 0; i < def.skills.length; i++) {
      const sk = def.skills[i];
      if (m.skillCds[i] === 0 && d >= sk.minRange && d <= sk.maxRange) {
        if (m.kind === 'boneKing' && sk.name === '왕의 일격' && shouldUpgradeTripleSlash(m)) {
          return { kind: 'skill', label: '왕의 3연 참격', check: 'multi' };
        }
        return { kind: 'skill', label: sk.name, check: sk.check };
      }
    }
  }
  if (d < def.minRange && m.backstepCd === 0) return { kind: 'move', label: '거리 벌리기' };
  if (d > def.maxRange) return { kind: 'move', label: '다가오기' };
  return { kind: 'basic', label: '기본 공격' };
}

export function isCheckPausing(enc: Encounter): boolean {
  return (enc.pauseTicks ?? 0) > 0 || enc.checks.some((c) => c.grade === null);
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
    if (h.skillCds[id] > 0) {
      const price = cls ? (h.mods?.bloodPricePct ?? 0) : 0;
      if (price > 0 && !outOfRange) return { label: s.name, ok: true, note: `체력 -${Math.max(1, pct(h.maxHp, price))}` };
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
      : h.classId === 'mage'
        ? { label: '스크롤북', ok: false, note: '「주문 바꿈」으로 고르기' }
        : { label: '빈 칸', ok: false, note: h.adv !== undefined ? emptyNote : `직업 스킬 2 (Lv ${CLASS_SKILL_LEVELS[1]}~)` };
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
      weaponSkill: locked(skill(w.skill, false)),
      approach,
      retreatStep,
      move,
    };
  }
  return { basic, classSkill: classSkill1, classSkill2, weaponSkill: skill(w.skill, false), approach, retreatStep, move };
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
  h.debuffs = tickDebuffs(h.debuffs, (kind, dmg) => {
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
  if (rawHit > 0 && h.hp > 0 && inCombat(state) && h.classId === 'barbarian') {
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
  const raidSlots = isRealBoss(m) && state.party !== null ? raidActiveSlots(state, m.id) : [];
  const cls = state.hero.classId;
  const hits = groggySlashCount(m.groggy, cls) + (raidSlots.length > 1 ? 1 : 0);
  m.groggyHitsMax = hits;
  m.groggyHitsLeft = hits;
  const hasRogue =
    cls === 'rogue' ||
    (state.party !== null && raidSlots.some((s) => (s === state.me ? state.hero.classId : state.party?.[s]?.hero.classId) === 'rogue'));
  const spotCount = cls === 'rogue' ? hits : groggySlashCount(m.groggy, 'rogue');
  m.groggySpots = hasRogue ? makeGroggySpots(state.seed, m.id, state.tick, spotCount) : undefined;
  m.combatGauge = 0;
  if (state.party !== null && raidSlots.length > 1) {
    for (const s of raidSlots) {
      const sEnc = s === state.me ? enc : state.party[s].encounter;
      if (sEnc === null) continue;
      cancelChecks(sEnc, m);
      if (m.id === sEnc.leaderId) {
        for (const fid of sEnc.followerIds) cancelChecks(sEnc, state.monsters[fid]);
      }
    }
    m.castingCheckId = -1;
  } else {
    cancelChecks(enc, m);
    if (m.id === enc.leaderId) {
      for (const fid of enc.followerIds) cancelChecks(enc, state.monsters[fid]);
    }
  }
  const head = prefix !== undefined ? `${prefix}: ${defOf(state, m).name}` : defOf(state, m).name;
  const tag =
    state.turn !== undefined
      ? '때리면 모두 치명타'
      : cls === 'rogue'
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
  const msg = `${head} 그로기! ${((m.groggy * TICK_MS) / 1000).toFixed(1)}초 · ${tag}`;
  if (raidSlots.length > 1) broadcastRaidEvent(state, m.id, 'groggy', msg);
  else log(state, 'groggy', msg);
  onGroggy(state, enc);
}

function makeGroggy(state: GameState, enc: Encounter, m: Monster, why: string, extraTicks = 0): void {
  if (!m.alive || m.groggy > 0) return;
  enterGroggy(state, enc, m, why, extraTicks);
}

/** 로비 훈련장 전용: 버튼으로 허수아비를 즉시 그로기 상태로 전환해 직업별 피니시를 연습한다 */
export function forceTrainingGroggy(state: GameState): void {
  if (state.training !== true || state.encounter === null) return;
  const m = state.monsters[state.encounter.leaderId];
  if (m === undefined || !m.alive) return;
  m.groggy = 0;
  enterGroggy(state, state.encounter, m, '연습', 15);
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

export function startEncounter(state: GameState, leader: Monster, tileDistance: number, ambushIn: boolean): void {
  const h = state.hero;
  if (state.turn !== undefined) {
    // 턴제: 전투 화면이 없다. 깨우기만 하고, 나와 같은 칸이면 옆으로 비켜 세운다
    leader.active = true;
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
    return;
  }
  const raidJoin = isBossRaidJoin(state, leader);
  const quiet = (h.mods?.quietStep ?? 0) > 0 && h.sprint && !h.winded;
  const ambush = !raidJoin && ambushIn && (h.mods?.ambushImmune ?? 0) === 0 && !quiet;
  const followers = raidJoin
    ? state.monsters.filter((m) => m.alive && m.bossSummon === true && m.roomId === leader.roomId)
    : state.monsters
        .filter((m) => m.alive && m.active && m.regroup === 0 && m.id !== leader.id && (m.engaged < 0 || m.engaged === state.me) && manhattan(m.x, m.y, h.x, h.y) <= FOLLOWER_RANGE)
        .sort((a, b) => manhattan(a.x, a.y, h.x, h.y) - manhattan(b.x, b.y, h.x, h.y) || a.id - b.id);
  const distance = ambush ? 1 : clamp(tileDistance, 1, MAX_DISTANCE);
  state.phase = 'combat';
  state.encounter = {
    leaderId: leader.id,
    followerIds: followers.map((m) => m.id),
    distance,
    checks: [],
    nextCheckId: state.me * 10000 + 1,
    lastImpactTick: -1000,
    pauseTicks: 0,
    heroReadyTicks: 0,
  };
  if (!raidJoin) {
    for (const m of [leader, ...followers]) {
      m.combatGauge = 0;
      m.castingCheckId = -1;
      m.engaged = state.me;
    }
  }
  const sprintFirst = ((h.mods?.sprintStealth ?? 0) > 0 && h.sprint && !h.winded) || quiet;
  const smokeFirst = h.smokeFirst === true;
  h.smokeFirst = false;
  const firstStrike = !ambush && (currentWeapon(h).ranged || (h.mods?.firstStrike ?? 0) > 0 || sprintFirst || smokeFirst);
  h.combatGauge = firstStrike ? GAUGE_MAX : 0;
  h.sk = {};
  h.pk = {};
  const run = (h.pkRun ??= {});
  if (run.heat === true) {
    run.heat = false;
    const heat = h.mods?.huntHeatPct ?? 0;
    if (!firstStrike && heat > 0) h.combatGauge = pct(GAUGE_MAX, heat);
  }
  if ((h.mods?.generalPct ?? 0) > 0 && distance === 3) h.pk.general = true;
  h.openerReady = true;
  h.once = [];
  h.artCounters = {};
  h.nextCrit = false;
  h.shieldMarks = 0;
  h.rage = 0;
  h.comboMarks = 0;
  h.rogueEvade = false;
  h.shield = 0;
  h.backstepEvadeTicks = 0;
  h.goblinOpen = false;
  if (ambush) leader.combatGauge = GAUGE_MAX;
  const tail = followers.length > 0 ? ` + 후위 ${followers.length}` : '';
  const how = raidJoin ? '협동 보스 레이드 합류!' : ambush ? '기습당했다! 몬스터 선공' : firstStrike ? '선공권: 바로 행동할 수 있다' : '대치';
  if (raidJoin) joinBossRaid(state, state.encounter, leader);
  else initBossEncounter(state, state.encounter, leader);
  log(state, 'encounter', `조우: ${defOf(state, leader).name}${tail} · 거리 ${distance} · ${how}`);
  encounterPerks(state, state.encounter, leader);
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
  tickBossCombat(state, enc, {
    hurtHero: (dmg, reason) => hurtHero(state, dmg, reason),
    slowHero: () => debuffHero(state, { kind: 'slow', ticks: 15, power: 0 }),
    burnHero: () => debuffHero(state, { kind: 'burn', ticks: 30, power: 3 }),
    hurtSlot: (slotIdx, dmg, reason) => {
      withPartySlot(state, slotIdx, () => {
        if (state.phase === 'combat') hurtHero(state, dmg, reason);
      });
    },
    bleedSlot: (slotIdx) => {
      withPartySlot(state, slotIdx, () => {
        if (state.phase === 'combat') debuffHero(state, { kind: 'bleed', ticks: 50, power: 4 });
      });
    },
    damagePoise: (m, amount, why) => applyBossPoise(state, enc, m, amount, why),
    spawnCheck: (sEnc, m, name, type, castTicks, damage, beats, difficulty, bossTag) => {
      const ck = addCheck(state, sEnc, m, name, type, castTicks, damage, beats, difficulty);
      if (bossTag !== undefined) ck.bossTag = bossTag;
      return ck;
    },
  });
  if (!inCombat(state)) return;
  heroTurn(state, enc);
  if (!inCombat(state)) return;
  skillFxTick(state, enc);
  if (!inCombat(state)) return;
  leaderTurn(state, enc);
  if (!inCombat(state)) return;
  followersTurn(state, enc);
  if (hadPause && (enc.pauseTicks ?? 0) > 0) enc.pauseTicks = (enc.pauseTicks ?? 1) - 1;
  resolveChecks(state, enc);
  if (!inCombat(state)) return;
  if (state.party === null) stepWorldMonsters(state, new Set([enc.leaderId, ...enc.followerIds]));
  joinReinforcements(state, enc);
}

function handleCombatCmd(state: GameState, enc: Encounter, cmd: Cmd): void {
  if (cmd === null) return;
  switch (cmd.kind) {
    case 'selectSpell':
      selectSpell(state, cmd.index);
      return;
    case 'check': {
      const c = enc.checks.find((x) => x.id === cmd.id);
      if (c !== undefined && c.grade === null) {
        c.grade = cmd.grade;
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
      heroAct(state, enc, cmd.action, cmd.aimScore, cmd.runeScore, cmd.meleeScore);
      return;
    default:
      return;
  }
}

function tryGroggyHit(state: GameState, enc: Encounter, scoreRaw?: number, spotRaw?: number): void {
  const leader = state.monsters[enc.leaderId];
  const before = leader?.groggyHitsLeft ?? 0;
  groggyHitInner(state, enc, scoreRaw, spotRaw);
  // 마무리 장인(v1.3): 그로기 마무리 공격을 끝까지 넣으면
  const fin = state.hero.mods?.finisherHealPct ?? 0;
  if (fin > 0 && leader !== undefined && before > 0 && (leader.groggyHitsLeft ?? 0) < before && ((leader.groggyHitsLeft ?? 0) === 0 || !leader.alive)) {
    const h = state.hero;
    if (h.hp > 0) {
      const amt = zealHeal(h, Math.min(h.maxHp - h.hp, Math.max(1, pct(h.maxHp, fin))));
      const sh = Math.max(1, pct(h.maxHp, fin));
      h.hp = Math.min(h.maxHp, h.hp + amt);
      h.shield = Math.min(h.maxHp, (h.shield ?? 0) + sh);
      log(state, 'perk', `마무리 장인! 체력 +${amt} · 보호막 +${sh}`, amt > 0 ? { fx: { target: 'hero', kind: 'heal', amount: amt, label: '마무리 장인' } } : undefined);
    }
  }
}

function groggyHitInner(state: GameState, enc: Encounter, scoreRaw?: number, spotRaw?: number): void {
  if (rangerMissingBow(state)) {
    log(state, 'warn', '활을 장착해야 공격할 수 있다');
    return;
  }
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
      const idx = typeof spotRaw === 'number' && Number.isInteger(spotRaw) && spotRaw >= 0 && spotRaw < spots.length && !spots[spotRaw].hit ? spotRaw : spots.findIndex((s) => !s.hit);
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
    log(state, 'heroAct', `${label} (${score}%)`, { fx: { target: 'enemy', kind: 'cast', amount: 0, label, ranged: true, magic: true, finisher: 'mageCollapse', runeShape: 'star', spellVfx: 'arcane', score } });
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
    if (state.party !== null && (isRealBoss(m) || m.bossSummon === true)) {
      if (m.lastCdTick === state.tick) continue;
      m.lastCdTick = state.tick;
    }
    if (m.alive && (m.debuffs ?? []).length > 0) {
      m.debuffs = tickDebuffs(m.debuffs, (kind, dmg) => {
        if (m.alive && inCombat(state)) {
          damageMonster(state, enc, m, dmg, 0, DEBUFF_LABEL[kind]);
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

/** 플레이어가 행동 게이지 100%로 공격 패턴을 수행 중일 때 일정 시간 적 방어 패턴 발동을 보류한다 */
function isHeroAttackHolding(state: GameState, enc: Encounter): boolean {
  const leader = state.monsters[enc.leaderId];
  if (leader === undefined || !leader.alive || leader.groggy > 0) return false;
  return heroReady(state.hero) && (enc.heroReadyTicks ?? 0) < HERO_ATTACK_HOLD_TICKS && !isCheckPausing(enc);
}

function heroTurn(state: GameState, enc: Encounter): void {
  const h = state.hero;
  if (isCheckPausing(enc)) return;
  if (h.combatGauge >= GAUGE_MAX) {
    const leader = state.monsters[enc.leaderId];
    if (leader !== undefined && leader.alive && leader.groggy === 0) {
      enc.heroReadyTicks = Math.min(HERO_ATTACK_HOLD_TICKS + 1, (enc.heroReadyTicks ?? 0) + 1);
    }
    return;
  }
  enc.heroReadyTicks = 0;
  const wSpd = currentWeapon(h).speedPct ?? 0;
  const fill = wSpd !== 0 ? Math.max(1, pct(h.derived.combatFill, 100 + wSpd)) : h.derived.combatFill;
  h.combatGauge = Math.min(GAUGE_MAX, h.combatGauge + slowed(fill, h.debuffs));
  if (h.combatGauge >= GAUGE_MAX) {
    enc.heroReadyTicks = 0;
    log(state, 'info', '행동 게이지가 찼다: 행동을 고르자');
  }
}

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
  if (rangerMissingBow(state) && (action === 'basic' || action === 'classSkill' || action === 'classSkill2' || action === 'weaponSkill')) {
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
    case 'weaponSkill': {
      const id = action === 'weaponSkill' ? w.skill : action === 'classSkill' ? equippedClassSkill(h, 0) : equippedClassSkill(h, 1);
      if (id === undefined) return;
      if (h.skillCds[id] > 0) {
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
        for (const sid of h.classSkills ?? []) if (h.skillCds[sid] > 0 && sid !== 'bwRecover') h.skillCds[sid] = Math.max(0, h.skillCds[sid] - 10);
        log(state, 'perk', `화살 회수: 스킬 쿨타임 -1초 (${kfa.arrows}번 남음)`);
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
      const effBasicPct = pct(distMult, meleeMult);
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
      if (inCombat(state)) {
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
  h.skillCds[id] = effectiveCd(h, id);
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
    const cost = Math.min(h.hp - 1, Math.max(1, pct(h.maxHp, 5)));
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
  if (h.classId === 'warrior' && (h.shieldMarks ?? 0) > 0) {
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
      damageMonster(state, enc, first, first.hp, 0, '암살', 'crit');
      return;
    }
    mult = 200;
  }
  const distMult = w.ranged ? rangedDistPct(h, enc.distance) : 100;
  const effPowerPct = pct(pct(pct(pct(s.powerPct, mult), distMult), castMult), spPre.mult);
  const vampCap = hits > 1 ? { left: Math.max(1, pct(h.maxHp, 18)) } : undefined;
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
  } else if (h.classId === 'barbarian') {
    h.rage = Math.min(100, (h.rage ?? 0) + 15);
  }
  if (rogueBurst && first.alive) {
    debuffMonster(state, first, { kind: 'poison', ticks: 40, power: 3 }, 2);
  } else if (!classSkill && h.classId === 'rogue' && (h.comboMarks ?? 0) < 3) {
    h.comboMarks = (h.comboMarks ?? 0) + 1;
  }
  if (melee?.bonusRes === true && inCombat(state)) {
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

function skillAfter(state: GameState, enc: Encounter, s: (typeof SKILLS)[SkillId], target: Monster, runeMult = 100, perfectRune = false): void {
  const h = state.hero;
  if (!inCombat(state)) return;
  if (s.interrupt === true && target.alive) {
    const was = target.castingCheckId !== -1;
    cancelChecks(enc, target);
    target.combatGauge = 0;
    log(state, 'info', was ? `${defOf(state, target).name}의 시전을 끊었다` : `${defOf(state, target).name}의 행동을 늦췄다`);
    onBossHit(state, enc, target, 0, { fromInterrupt: true }, {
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

/** 쓰기 전에 막아야 하는 조건 (짓밟기: 그로기 · 목 긋기: 시전 중) */
function skillSpecialBlock(state: GameState, enc: Encounter, id: SkillId): string | null {
  const sp = SKILLS[id].special;
  const lead = state.monsters[enc.leaderId];
  if (sp === 'stomp' && (lead === undefined || lead.groggy <= 0)) return '그로기 상대만';
  if (sp === 'throat' && (lead === undefined || lead.castingCheckId === -1)) return '상대가 준비할 때만';
  if (sp === 'rewind' && (skOf(state.hero).hpLog ?? []).length === 0) return '아직 기록 없음';
  return null;
}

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
      return { extra: marks.length * 100, mult: 100 };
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
      heroStrike(state, enc, first, w.damage, 80, 15, '원소 반응', { dmgType: 'magic', pierceGuard: true });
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
      k.focus = Math.min(5, (k.focus ?? 0) + 1);
      if ((k.focus ?? 0) >= 5) {
        k.focus = 0;
        h.nextCrit = true;
        log(state, 'perk', `${s.name}: 집중 5! 다음 공격 확정 치명타`);
      } else log(state, 'perk', `${s.name}: 집중 ${k.focus}/5`);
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
      log(state, 'perk', '표적 지정: 다음 표적으로 · 쿨타임 초기화');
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
  const wasGroggy = target.groggy > 0;
  damageMonster(state, enc, target, Math.max(1, dmg), p, `${label}${note}`, kind, opts.debuff, dmgType === 'magic', false, opts.fromCounter === true, opts.vampCap);
  // 독 궁수(v1.3): 활 공격에 독 1중첩
  if ((mods?.venomArcher ?? 0) > 0 && isBowWeapon(h.weapons[h.weaponIdx]) && target.alive && inCombat(state)) debuffMonster(state, target, { kind: 'poison', ticks: 40, power: 2 });
  if (hasGuillotine && wasGroggy && inCombat(state) && target.alive) {
    const extraDmg = Math.max(1, pct(pct(base, 50), 100 + powerBonusOf(h, 'phys')));
    log(state, 'perk', `처형자의 단두대! 그로기 추가 참격 ${extraDmg}`);
    damageMonster(state, enc, target, extraDmg, 0, '단두대 추가 참격', 'crit');
  }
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
    const shielded = poise > 0 && state.turn.sunder !== true && shieldUp(state, m);
    if (shielded) finalDmg = Math.max(1, pct(finalDmg, SHIELD_FRONT_PCT));
    // 방패병이 곁의 사수 · 치유사를 가려 준다
    const ward = poise > 0 && state.turn.sunder !== true && wardOf(state, m, (o) => shieldUp(state, o)) !== undefined;
    if (ward) finalDmg = Math.max(1, pct(finalDmg, WARD_CUT_PCT));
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
    state.turn.hits.push({ id: m.id, x: m.x, y: m.y, amount: finalDmg, hero: false, crit: kind === 'crit' && !shielded, blocked: kind === 'blocked' || shielded || ward || under || parried, label });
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
  if (state.training === true && m.hp < Math.floor(m.maxHp / 2)) m.hp = m.maxHp;
  addTrainXp(state, 'strength', Math.ceil(Math.min(finalDmg, m.maxHp) / 8));
  if (!rawBossDmg && kind === 'crit') addTrainXp(state, 'precision', 4);
  log(state, 'heroHit', `${label}: ${def.name}에게 ${finalDmg}`, {
    fx: { target: 'enemy', kind, amount: finalDmg, label, ...(debuff !== undefined ? { debuff } : {}), ...(magic ? { magic: true } : {}) },
  });
  if (!rawBossDmg) addBossThreat(state, enc, m, finalDmg, poise);
  if (m.hp <= 0 && state.training !== true) {
    killMonster(state, enc, m);
    return;
  }
  if (!rawBossDmg && magic && m.alive && inCombat(state) && hasActiveArtifact(state, 'starlightTome') && rngPercent(state) < 25) {
    debuffMonster(state, m, { kind: 'slow', ticks: 30, power: 0 });
    debuffMonster(state, m, { kind: 'burn', ticks: 30, power: 4 });
    log(state, 'perk', '별빛의 서! 둔화 + 화상 동시 부여');
  }
  if (!rawBossDmg) {
    onBossHit(state, enc, m, poise, {}, {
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

function killMonster(state: GameState, enc: Encounter, m: Monster): void {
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
  if (state.turn !== undefined && (roleOf(m.kind) === 'bomber' || m.trait === 'spite')) leaveBomb(state, m, def.name);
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
  perkOnKill(state);
  const heal = h.gear.killHealPct ?? 0;
  if (heal > 0 && h.hp > 0 && h.hp < h.maxHp) {
    const amt = zealHeal(h, Math.max(1, pct(h.maxHp, heal)));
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
      : distributeRaidBossRewards(state, m, state.me, (bossId) => {
          const aEnc = state.encounter;
          if (aEnc === null || aEnc.leaderId !== bossId) return;
          aEnc.followerIds = aEnc.followerIds.filter((id) => {
            const fm = state.monsters[id];
            return fm !== undefined && fm.alive && fm.bossSummon !== true;
          });
          aEnc.checks = aEnc.checks.filter((c) => c.monsterId !== bossId);
          const nxt = aEnc.followerIds.shift();
          if (nxt === undefined) {
            perkOnVictory(state);
            endEncounter(state);
            log(state, 'victory', '협동 보스 레이드 승리!');
          } else {
            aEnc.leaderId = nxt;
            changeDistance(aEnc, 1);
            state.monsters[nxt].combatGauge = 0;
            log(state, 'info', `선두 교체: ${defOf(state, state.monsters[nxt]).name} (거리 ${aEnc.distance})`);
          }
        });
  // 파티: 보스와 네임드는 두 사람 몫을 떨어뜨린다
  const twice = state.squad !== null && state.squad.filter((p) => p.phase !== 'dead').length > 1 && (def.boss === true || def.named !== undefined);
  if (!personalDone) createCorpse(state, m, twice ? [...monsterLoot(state, m), ...monsterLoot(state, m)] : monsterLoot(state, m));
  onBossGuardKilled(state, m);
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

function leaderTurn(state: GameState, enc: Encounter): void {
  const m = state.monsters[enc.leaderId];
  if (m === undefined || !m.alive) return;
  if (isBossRaidShared(state, m) && m.boss?.raid !== undefined) {
    if (m.boss.lastActTick === state.tick) return;
    m.boss.lastActTick = state.tick;
    const raid = m.boss.raid;
    const targetSlot = raid.targetSlot;
    const allies = raid.slots.filter((s) => s !== targetSlot);
    let firedMain = false;
    withPartySlot(state, targetSlot, () => {
      const tEnc = state.encounter;
      if (tEnc === null || isCheckPausing(tEnc)) return;
      if (m.groggy > 0 || m.castingCheckId !== -1 || bossIsChanneling(m)) return;
      const tactic = heroReady(state.hero) ? HERO_READY_ENEMY_SLOW_PCT : 100;
      const fill = Math.max(1, pct(pct(pct(defOf(state, m).combatFill, LEADER_PATTERN_FREQ_PCT), tactic), bossFillPct(m)));
      if (isHeroAttackHolding(state, tEnc)) {
        m.combatGauge = Math.min(GAUGE_MAX - 1, m.combatGauge + slowed(fill, m.debuffs));
        return;
      }
      m.combatGauge = Math.min(GAUGE_MAX, m.combatGauge + slowed(fill, m.debuffs));
      if (m.combatGauge < GAUGE_MAX) return;
      m.combatGauge = 0;
      firedMain = true;
      monsterAct(state, tEnc, m);
    });
    // 주 타깃에게 보스 본 패턴이 나가는 순간, 비타깃 파티원에게도 견제 여파 패턴을 날려 협동 긴장감을 유지한다
    if (firedMain && m.alive && m.groggy === 0) {
      const def = defOf(state, m);
      const harassDmg = Math.max(12, pct(pct(def.atk, 140), bossDamageDealtPct(m)));
      for (const s of allies) {
        withPartySlot(state, s, () => {
          const aEnc = state.encounter;
          if (state.phase !== 'combat' || aEnc === null || aEnc.checks.length >= CHECK_QUEUE_MAX) return;
          addCheck(state, aEnc, m, `${def.name} 여파 공격`, 'support', SUPPORT_CAST_TICKS, harassDmg, 1, 0);
          log(state, 'checkOpen', `${def.name}: 여파 공격 (견제)`);
        });
      }
    }
    return;
  }
  if (state.training === true && state.trainingPassive === true) return;
  if (isCheckPausing(enc)) return;
  if (m.groggy > 0 || m.castingCheckId !== -1 || bossIsChanneling(m)) return;
  const freq = m.kind === 'rival' ? 100 : LEADER_PATTERN_FREQ_PCT;
  const tactic = heroReady(state.hero) ? HERO_READY_ENEMY_SLOW_PCT : 100;
  const fill = Math.max(1, pct(pct(pct(defOf(state, m).combatFill, freq), tactic), bossFillPct(m)));
  if (isHeroAttackHolding(state, enc)) {
    m.combatGauge = Math.min(GAUGE_MAX - 1, m.combatGauge + slowed(fill, m.debuffs));
    return;
  }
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
        m.skillCds[i] = m.kind === 'rival' ? s.cd : Math.max(10, Math.floor((s.cd * 100) / LEADER_PATTERN_FREQ_PCT));
        if (m.kind === 'boneKing' && s.name === '왕의 일격' && shouldUpgradeTripleSlash(m)) {
          consumeTripleSlash(m);
          const dmg = Math.max(30, pct(pct(def.atk, 240), bossDamageDealtPct(m)));
          const c = addCheck(state, enc, m, '왕의 3연 참격', 'multi', 24, dmg, 3, def.difficulty);
          c.bossTag = 'tripleSlash';
          m.castingCheckId = c.id;
          log(state, 'checkOpen', `${def.name}: 왕의 3연 참격 (3방향 연속 슬링 패링!)`);
          broadcastRaidEvent(state, m.id, 'warn', '해골 왕: 왕의 3연 참격! 3방향 연속 슬링 패링으로 막아라!');
          return;
        }
        const c = addCheck(state, enc, m, s.name, s.check, s.castTicks, pct(s.damage, bossDamageDealtPct(m)), s.beats, def.difficulty);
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
  const h = state.hero;
  if (h.rogueEvade === true) {
    h.rogueEvade = false;
    log(state, 'perk', `연막 은신 회피! ${def.name}의 공격을 흘려보냈다`, { fx: { target: 'hero', kind: 'evade', amount: 0, label: '연막 은신', ranged: def.minRange > 1, basicAttack: true } });
    if ((h.mods?.shadowDodge ?? 0) > 0 && !h.nextCrit) {
      h.nextCrit = true;
      log(state, 'perk', '그림자 회피! 다음 공격이 치명타');
    }
    return;
  }
  const bootsOn = hasActiveArtifact(state, 'shadowStriderBoots');
  const bootsUsed = h.artCounters?.shadowStriderBoots ?? 0;
  const bootsBonus = bootsOn && bootsUsed < 2 ? 25 : 0;
  if (rngPercent(state) < (h.adv !== undefined ? 0 : CLASSES[h.classId].evadePct) + (h.gear.evadePct ?? 0) + bootsBonus) {
    log(state, 'monsterHit', `${def.name} 공격: 회피!`, { fx: { target: 'hero', kind: 'evade', amount: 0, label: `${def.name} 공격`, ranged: def.minRange > 1, basicAttack: true } });
    if (bootsOn && bootsUsed < 2) {
      (h.artCounters ??= {}).shadowStriderBoots = bootsUsed + 1;
      h.combatGauge = Math.min(GAUGE_MAX, h.combatGauge + pct(GAUGE_MAX, 30));
      log(state, 'perk', `그림자 추적자의 장화! 회피 · 게이지 +30% (${bootsUsed + 1}/2)`);
    }
    if ((h.mods?.shadowDodge ?? 0) > 0 && !h.nextCrit) {
      h.nextCrit = true;
      log(state, 'perk', '그림자 회피! 다음 공격이 치명타');
    }
    return;
  }
  const dmg = state.training === true ? 0 : mitigate(h, weakened(pct(pct(def.atk, d < def.minRange ? 50 : 100), bossDamageDealtPct(m)), m.debuffs));
  log(state, 'monsterHit', `${def.name} 공격: ${dmg > 0 ? `피해 ${dmg}` : '피해 없음 (연습)'}`, { fx: { target: 'hero', kind: 'hit', amount: dmg, label: `${def.name} 공격`, ranged: def.minRange > 1, basicAttack: true } });
  let hitLanded = false;
  if (dmg > 0) hitLanded = takeHit(state, dmg, m);
  if (!inCombat(state)) return;
  if (hitLanded) {
    onVladDealDamage(state, m, dmg);
    onMalokDealDamage(state, enc, m, dmg);
  }
  lowHpPerks(state);
}

function followersTurn(state: GameState, enc: Encounter): void {
  if (isCheckPausing(enc) || state.monsters[enc.leaderId]?.groggy > 0) return;
  // 결투 선언: 후위가 끼어들지 못한다
  if ((state.hero.sk?.duel ?? 0) > 0) return;
  const tactic = heroReady(state.hero) ? HERO_READY_ENEMY_SLOW_PCT : 100;
  const leader = state.monsters[enc.leaderId];
  const raidSlots = isBossRaidShared(state, leader) ? raidActiveSlots(state, leader.id) : [];
  for (const id of enc.followerIds) {
    const m = state.monsters[id];
    const def = defOf(state, m);
    if (!m.alive || m.groggy > 0 || m.castingCheckId !== -1) continue;
    if (m.bossSummon === true && raidSlots.length > 1) {
      if (m.lastActTick === state.tick) continue;
      m.lastActTick = state.tick;
    }
    const fill = Math.max(1, pct(pct(def.combatFill, FOLLOWER_FILL_PCT), tactic));
    if (isHeroAttackHolding(state, enc)) {
      m.combatGauge = Math.min(GAUGE_MAX - 1, m.combatGauge + slowed(fill, m.debuffs));
      continue;
    }
    m.combatGauge = Math.min(GAUGE_MAX, m.combatGauge + slowed(fill, m.debuffs));
    if (m.combatGauge < GAUGE_MAX) continue;
    m.combatGauge = 0;
    if (m.bossSummon === true && raidSlots.length > 1) {
      const targetSlot = raidSlots[(state.tick + m.id) % raidSlots.length];
      withPartySlot(state, targetSlot, () => {
        const tEnc = state.encounter;
        if (state.phase !== 'combat' || tEnc === null || tEnc.checks.length >= CHECK_QUEUE_MAX) return;
        const c = addCheck(state, tEnc, m, `${def.name} 지원 공격`, 'support', SUPPORT_CAST_TICKS, def.supportDamage, 1, 0);
        m.castingCheckId = c.id;
        log(state, 'checkOpen', `후위 ${def.name}: 지원 공격 (터치)`);
      });
      continue;
    }
    if (enc.checks.length >= CHECK_QUEUE_MAX) continue;
    const c = addCheck(state, enc, m, `${def.name} 지원 공격`, 'support', SUPPORT_CAST_TICKS, def.supportDamage, 1, 0);
    m.castingCheckId = c.id;
    log(state, 'checkOpen', `후위 ${def.name}: 지원 공격 (터치)`);
  }
}

/** 무기 계열별로 붙을 수 있는 나이트메어 패턴 변형 */
const AFFIX_POOL: Record<ClassId, readonly CheckAffix[]> = {
  warrior: ['memory', 'haste', 'decoy', 'drift', 'chain'],
  barbarian: ['haste', 'drift', 'blink', 'chain'],
  rogue: ['memory', 'haste', 'decoy', 'blink', 'chain'],
  ranger: ['memory', 'haste', 'decoy', 'drift', 'blink', 'chain'],
  mage: ['haste', 'reverse'],
};

/** 나이트메어의 엘리트·나이트메어 등급·네임드는 변형 1개, 보스는 2개 (RNG를 쓰지 않는 해시로 정한다) */
function rollAffixes(state: GameState, m: Monster, type: CheckType, checkId: number): CheckAffix[] | undefined {
  if (state.difficulty !== 'nightmare' || type === 'swap' || type === 'support') return undefined;
  const def = defOf(state, m);
  // 훈련장 하이롤러 연습: 허수아비도 변형 1개 (네 번에 한 번은 2개)
  const training = state.training === true;
  const boss = def.boss === true || (training && checkId % 4 === 3);
  if (!training && !boss && def.named === undefined && m.tier === 'normal') return undefined;
  const pool = AFFIX_POOL[state.hero.classId] ?? AFFIX_POOL.warrior;
  let x = (Math.imul(checkId + 1, 0x9e3779b1) ^ Math.imul(m.id + 7, 0x85ebca6b) ^ Math.imul(state.seed, 0xc2b2ae35)) >>> 0;
  const out: CheckAffix[] = [];
  const n = boss ? 2 : 1;
  for (let i = 0; i < 6 && out.length < n; i++) {
    x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d) >>> 0;
    const a = pool[x % pool.length];
    if (!out.includes(a)) out.push(a);
  }
  return out;
}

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
  const affixes = rollAffixes(state, m, type, enc.nextCheckId);
  // 급습: 제한 시간 -35%
  if (affixes?.includes('haste') === true) castTicks = Math.max(8, Math.floor((castTicks * 65) / 100));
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
  if (affixes !== undefined) c.affixes = affixes;
  if ((state.hero.backstepEvadeTicks ?? 0) > 0) {
    state.hero.backstepEvadeTicks = 0;
    const isBoss = defOf(state, m).boss === true;
    if (!isBoss || rngPercent(state) < BACKSTEP_BOSS_EVADE_PCT) {
      c.evaded = true;
      c.grade = 'perfect';
    }
  }
  enc.checks.push(c);
  return c;
}

function cancelChecks(enc: Encounter, m: Monster): void {
  const owned = m.castingCheckId !== -1 && enc.checks.some((c) => c.id === m.castingCheckId);
  enc.checks = enc.checks.filter((c) => c.monsterId !== m.id);
  if (owned || !isRealBoss(m) || enc.turn === true) m.castingCheckId = -1;
}

function resolveChecks(state: GameState, enc: Encounter): void {
  if (enc.checks.length === 0) return;
  enc.checks.sort((a, b) => a.impactTick - b.impactTick || a.id - b.id);
  const c = enc.checks[0];
  if (!c.evaded && state.tick < c.impactTick) return;
  const grace = state.party !== null ? CHECK_GRACE_TICKS * 2 : CHECK_GRACE_TICKS;
  if (c.grade === null && state.tick < c.impactTick + grace) return;
  enc.checks.shift();
  enc.pauseTicks = CHECK_AFTER_PAUSE_TICKS;
  const m = state.monsters[c.monsterId];
  if (m.castingCheckId === c.id) m.castingCheckId = -1;
  if (!m.alive) return;
  if (c.evaded === true) {
    log(state, 'checkResolved', `${c.name} → 긴급 회피! · 피해 없음`, {
      fx: { target: 'hero', kind: 'evade', amount: 0, label: c.name, check: c.type },
    });
    onBossCheckResolved(state, enc, m, c, 'perfect', 0, true, {
      makeGroggy: (why, extra) => makeGroggy(state, enc, m, why, extra),
      damagePoise: (amt, why) => applyBossPoise(state, enc, m, amt, why),
      killGuard: (g) => killMonster(state, enc, g),
    });
    return;
  }
  const grade: Grade = c.grade ?? 'miss';
  const h = state.hero;
  const cut = c.type === 'swap' && grade !== 'miss' ? SWAP_SUCCESS_PCT : REDUCTION_PCT[grade];
  const missCut = grade === 'miss' ? (h.mods?.missReducePct ?? 0) : 0;
  const rear = c.type === 'support' || m.id !== enc.leaderId;
  if (rear && state.monsters[enc.leaderId]?.groggy > 0) return;
  const raw = weakened(rear ? pct(c.damage, FOLLOWER_DMG_PCT) : c.damage, m.debuffs);
  let dmg = state.training === true || cut >= 100 ? 0 : mitigate(h, pct(pct(raw, 100 - cut), 100 - missCut));
  dmg = skillFxDefense(state, enc, c, m, grade, raw, dmg);
  if (!inCombat(state)) return;
  const counter = grade === 'perfect' && c.type !== 'support';
  perkOnDefense(state, grade);
  addTrainXp(state, 'reflex', grade === 'perfect' ? 4 : grade === 'great' ? 2 : grade === 'good' ? 1 : 0);
  log(state, 'checkResolved', `${c.name} → ${GRADE_LABEL[grade]} · ${dmg > 0 ? `피해 ${dmg}` : '피해 없음'}${counter ? ' · 반격!' : ''}`, { grade, fx: { target: 'hero', kind: 'hit', amount: dmg, label: c.name, check: c.type, grade } });
  let hitLanded = false;
  if (dmg > 0) {
    hitLanded = takeHit(state, dmg, m);
    if (!inCombat(state)) return;
    lowHpPerks(state);
  }
  if (c.debuff !== undefined && hitLanded) debuffHero(state, grade === 'great' || grade === 'good' ? { ...c.debuff, ticks: Math.floor(c.debuff.ticks / 2) } : c.debuff);
  onBossCheckResolved(state, enc, m, c, grade, hitLanded ? dmg : 0, false, {
    makeGroggy: (why, extra) => makeGroggy(state, enc, m, why, extra),
    damagePoise: (amt, why) => applyBossPoise(state, enc, m, amt, why),
    killGuard: (g) => killMonster(state, enc, g),
  });
  if (!inCombat(state)) return;
  const reflect = h.mods?.shieldReflectPct ?? 0;
  if (reflect > 0 && c.type === 'swap' && grade !== 'miss' && currentWeapon(h).guardPct > 0 && m.alive) {
    const back = Math.max(1, pct(weakened(c.damage, m.debuffs), reflect));
    damageMonster(state, enc, m, back, 0, '방패 반사');
    if (!inCombat(state)) return;
  }
  // 근거리 3직업 방어 성공(Perfect/Great) 시 고유 직업 자원 축적
  if ((grade === 'perfect' || grade === 'great') && inCombat(state)) {
    if (h.classId === 'warrior' && (h.shieldMarks ?? 0) < 3) {
      h.shieldMarks = (h.shieldMarks ?? 0) + 1;
      log(state, 'perk', `방패 각인 +1 (${h.shieldMarks}/3)`);
    } else if (h.classId === 'barbarian') {
      const prev = h.rage ?? 0;
      h.rage = Math.min(100, prev + 20);
      log(state, 'perk', `가로베기 분노 +20 (${h.rage}/100)`);
    } else if (h.classId === 'rogue' && (h.comboMarks ?? 0) < 3) {
      h.comboMarks = (h.comboMarks ?? 0) + 1;
      log(state, 'perk', `그림자 약점 표식 +1 (${h.comboMarks}/3)`);
    }
  }
  if (counter) {
    const parry = c.type === 'parry';
    const power = pct(parry ? 150 : 80, 100 + h.gear.counterPct);
    const poiseMult = parry && (h.mods?.ironRiposte ?? 0) > 0 ? 200 : 100;
    const cw = currentWeapon(h);
    const counterLabel =
      h.classId === 'ranger'
        ? parry
          ? '약점 요격 반격'
          : '요격 사격 반격'
        : h.classId === 'mage'
          ? parry
            ? '비전 역장 반격'
            : '대항 룬 반격'
          : h.classId === 'warrior'
            ? '방패 반격'
            : h.classId === 'barbarian'
              ? '가로베기 반격'
              : h.classId === 'rogue'
                ? '그림자 반격'
                : parry
                  ? '받아치기 반격'
                  : '반격';
    const counterDmgType: DmgType = h.classId === 'mage' ? 'magic' : (cw.dmgType ?? 'phys');
    heroStrike(state, enc, state.monsters[enc.leaderId], cw.damage, power, parry ? 35 : 20, counterLabel, { poiseMult, dmgType: counterDmgType, fromCounter: true });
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
    if (m.engaged >= 0 && m.engaged !== state.me) continue;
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
  h.skillCds[id] = effectiveCd(h, id);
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
  h.skillCds.advFirstAid = effectiveCd(h, 'advFirstAid');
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
    if (h.hp >= h.maxHp && !(h.debuffs ?? []).some((d) => dot(d.kind))) return;
    consumeFromBag(state, 'potion');
    deed(state, 'potion');
    h.itemCd = ITEM_CD_TICKS;
    const heal = zealHeal(h, pct(pct(h.maxHp, 35), 100 + (h.gear.potionPct ?? 0) + (h.camp?.potionPct ?? 0)));
    addTrainXp(state, 'firstAid', 6);
    h.hp = Math.min(h.maxHp, h.hp + heal);
    const cured = (h.debuffs ?? []).some((d) => dot(d.kind));
    h.debuffs = (h.debuffs ?? []).filter((d) => !dot(d.kind));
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
    onBossHit(state, enc, target, 0, { fromThrow: true }, {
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
    const raidShared = isBossRaidShared(state, state.monsters[enc.leaderId]);
    for (const id of [enc.leaderId, ...enc.followerIds]) {
      const m = state.monsters[id];
      if (raidShared && (isRealBoss(m) || m.bossSummon === true)) continue;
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
      raidShared
        ? `후퇴 성공 (${chance}%) · 보스 레이드에서 잠시 이탈했다 (파티원은 계속 교전 중)`
        : `후퇴 성공 (${chance}%) · 상대는 ${(REGROUP_TICKS * TICK_MS) / 1000}초 동안 재정비 (다시 싸울 수 없음)`,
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
  const enc = state.encounter;
  if (state.phase !== 'dead' && state.phase !== 'downed') state.phase = 'explore';
  state.encounter = null;
  if (state.turn !== undefined) return; // 턴제: 각인 · 보호막 등은 싸움이 끝날 때(turnFightEnd) 정리한다
  state.hero.combatGauge = 0;
  state.hero.shield = 0;
  state.hero.backstepEvadeTicks = 0;
  state.hero.artCounters = {};
  state.hero.shieldMarks = 0;
  state.hero.rage = 0;
  state.hero.comboMarks = 0;
  state.hero.rogueEvade = false;
  if (enc !== null) releaseMonsters(state, enc);
}

export function releaseMonsters(state: GameState, enc: Encounter): void {
  const leader = state.monsters[enc.leaderId];
  const raidContinues = leader !== undefined && leaveBossRaid(state, enc, leader);
  for (const id of [enc.leaderId, ...enc.followerIds]) {
    const m = state.monsters[id];
    if (m === undefined) continue;
    if (raidContinues && (isRealBoss(m) || m.bossSummon === true)) continue;
    m.castingCheckId = -1;
    m.debuffs = [];
    onBossRelease(m);
    if (m.engaged === state.me) m.engaged = -1;
  }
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
const GUARD_GREAT_CUT = 20;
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
  if (!sure && rngPercent(state) >= chance) return false;
  h.rogueEvade = false;
  if (boots) {
    (h.artCounters ??= {}).shadowStriderBoots = (h.artCounters?.shadowStriderBoots ?? 0) + 1;
    h.combatGauge = Math.min(GAUGE_MAX, h.combatGauge + pct(GAUGE_MAX, 30));
  }
  log(state, 'monsterHit', `${defOf(state, m).name}: ${label} 회피!`);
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

/** 피하거나 막았을 때 무기 자원 +1 */
function defenseResource(state: GameState): void {
  const h = state.hero;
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
    const raw = weakened(pct(pct(raw0, bossDamageDealtPct(m)), floorDmgPct(state, m)), m.debuffs);
    const guard = t.guard !== '';
    const shield = currentWeapon(h).guardPct > 0;
    const great = t.guard === 'great';
    const cut = guard ? Math.min(great ? 92 : 85, (t.guard === 'swap' ? GUARD_SWAP_CUT : shield ? GUARD_SHIELD_CUT : GUARD_CUT) + (great ? GUARD_GREAT_CUT : 0) + h.gear.judgeMs) : (h.mods?.missReducePct ?? 0);
    const grade: Grade = guard ? 'great' : 'miss';
    const c = plainCheck(m, w, label, raw);
    let dmg = state.training === true ? 0 : Math.max(1, mitigate(h, pct(raw, 100 - cut)));
    dmg = skillFxDefense(state, enc, c, m, grade, raw, dmg);
    if (!inCombat(state)) return;
    log(state, 'monsterHit', `${def.name}: ${label} · ${dmg > 0 ? `피해 ${dmg}` : '피해 없음'}${great ? ' (잘 막음)' : guard ? ' (막음)' : ''}`);
    if (w !== undefined) {
      perkOnDefense(state, grade);
      if (guard) {
        defenseResource(state);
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
    defenseResource(state);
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

function leaveBomb(state: GameState, m: Monster, name: string): void {
  const tiles: number[] = [];
  for (let y = m.y - 1; y <= m.y + 1; y++) {
    for (let x = m.x - 1; x <= m.x + 1; x++) {
      if (x < 0 || y < 0 || x >= state.width || y >= state.height) continue;
      const i = y * state.width + x;
      if (!isBlockingTile(state.tiles[i])) tiles.push(i);
    }
  }
  state.turn?.bombs.push({ tiles, left: 1, name });
  log(state, 'warn', `${name}이(가) 부풀어 오른다! 한 턴 뒤 터진다`);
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
