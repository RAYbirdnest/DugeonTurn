// 직업별 퍽 10개와 레벨. 퍽과 퍽 칸은 직업 레벨이 오르면서 열린다.
// 퍽 효과는 PerkMods 숫자로만 표현하고, sim 곳곳(recomputeHero·전투·탈출·이벤트)에서 그 값을 읽는다.
import { DEATH_XP_PCT, ESCAPE_XP_BONUS_PCT, MAX_LEVEL, PERK_LEVELS, PERK_SLOT_LEVELS } from './constants';
import type { ClassId } from './data';

/** 퍽 효과 합계. 모두 0이 기본값 */
export interface PerkMods {
  // 스탯 (그대로 더한다)
  str: number;
  vit: number;
  agi: number;
  dex: number;
  det: number;
  int: number;
  wil: number;
  /** 최대 체력 % */
  hpPct: number;
  /** 주는 피해 % */
  powerPct: number;
  /** 쿨타임 감소 %p */
  cdrPct: number;
  /** 받는 피해 감소 % */
  armorPct: number;
  /** 회피 %p */
  evadePct: number;
  /** 체간 피해 % */
  poisePct: number;
  /** 그로기 시간 +틱 */
  groggyTicks: number;
  /** 그로기 치명타 피해 +% */
  groggyCritPct: number;
  /** 처치하면 최대 체력의 % 회복 */
  killHealPct: number;
  /** 체력 35% 이하일 때 주는 피해 +% */
  lowHpPowerPct: number;
  /** 체력 35% 이하일 때 받는 피해 -% */
  lowHpArmorPct: number;
  /** 반격 피해 +% */
  counterPct: number;
  /** 판정 창 +ms */
  judgeMs: number;
  /** 조우하면 바로 행동 (기습당하면 제외) */
  firstStrike: number;
  /** 전투마다 첫 공격 피해 +% */
  openerPct: number;
  /** 회복 물약 회복량 +% */
  potionPct: number;
  /** 후퇴 확률 +%p */
  retreatPct: number;
  /** 엘리트·나이트메어·네임드·보스에게 주는 피해 +% */
  bossPct: number;
  /** 스테미너 회복 +% */
  staminaRegenPct: number;
  /** 탈출 충전 시간 -% */
  extractPct: number;
  /** 붕괴 피해 -% */
  collapseResistPct: number;
  /** 이벤트 성공 확률 +%p */
  eventPct: number;
  /** 상자에서 아이템이 1개 더 나올 확률 % */
  lootPct: number;
  /** 미믹을 알아본다 */
  mimicSense: number;
  /** 잠긴 문을 열쇠 없이 연다 (한 판에 한 번) */
  lockpick: number;
  /** 기습당하지 않는다 */
  ambushImmune: number;
  /** 기술(직업·무기 스킬) 피해 +% */
  skillPowerPct: number;
  /** Miss 판정 피해 -% */
  missReducePct: number;
  /** 투척 피해 +% */
  throwPct: number;
  /** 한 판에 한 번 쓰러질 피해를 받아도 체력 1로 버틴다 */
  cheatDeath: number;
}

export function emptyMods(): PerkMods {
  return {
    str: 0,
    vit: 0,
    agi: 0,
    dex: 0,
    det: 0,
    int: 0,
    wil: 0,
    hpPct: 0,
    powerPct: 0,
    cdrPct: 0,
    armorPct: 0,
    evadePct: 0,
    poisePct: 0,
    groggyTicks: 0,
    groggyCritPct: 0,
    killHealPct: 0,
    lowHpPowerPct: 0,
    lowHpArmorPct: 0,
    counterPct: 0,
    judgeMs: 0,
    firstStrike: 0,
    openerPct: 0,
    potionPct: 0,
    retreatPct: 0,
    bossPct: 0,
    staminaRegenPct: 0,
    extractPct: 0,
    collapseResistPct: 0,
    eventPct: 0,
    lootPct: 0,
    mimicSense: 0,
    lockpick: 0,
    ambushImmune: 0,
    skillPowerPct: 0,
    missReducePct: 0,
    throwPct: 0,
    cheatDeath: 0,
  };
}

export interface PerkDef {
  id: string;
  classId: ClassId;
  name: string;
  desc: string;
  /** 열리는 레벨 */
  level: number;
  mods: Partial<PerkMods>;
}

function perks(classId: ClassId, list: readonly [string, string, string, Partial<PerkMods>][]): PerkDef[] {
  return list.map(([id, name, desc, mods], i) => ({ id, classId, name, desc, level: PERK_LEVELS[i] ?? MAX_LEVEL, mods }));
}

/** 직업별 퍽 (레벨 순서) */
export const CLASS_PERKS: Readonly<Record<ClassId, readonly PerkDef[]>> = {
  warrior: perks('warrior', [
    ['w_bulwark', '철벽', '받는 피해 -6%', { armorPct: 6 }],
    ['w_vigor', '단련된 몸', '최대 체력 +10%', { hpPct: 10 }],
    ['w_riposte', '응수', '반격 피해 +35%', { counterPct: 35 }],
    ['w_warcry', '전장의 함성', '전투마다 첫 공격 피해 +40%', { openerPct: 40 }],
    ['w_steady', '굳건함', 'Miss 판정 피해 -25%', { missReducePct: 25 }],
    ['w_medic', '응급 처치', '회복 물약 회복량 +50%', { potionPct: 50 }],
    ['w_focus', '집중', '판정 창 +25ms', { judgeMs: 25 }],
    ['w_throw', '투척 숙련', '손도끼 피해 +60%', { throwPct: 60 }],
    ['w_unyield', '불굴', '체력 35% 이하일 때 받는 피해 -15%', { lowHpArmorPct: 15 }],
    ['w_executioner', '처형인', '그로기 상대에게 치명타 피해 +40%', { groggyCritPct: 40 }],
  ]),
  barbarian: perks('barbarian', [
    ['b_bloodlust', '피의 갈증', '처치할 때마다 최대 체력의 6% 회복', { killHealPct: 6 }],
    ['b_frenzy', '광분', '체력 35% 이하일 때 주는 피해 +30%', { lowHpPowerPct: 30 }],
    ['b_hide', '두꺼운 가죽', '최대 체력 +12%', { hpPct: 12 }],
    ['b_crush', '분쇄', '체간 피해 +40%', { poisePct: 40 }],
    ['b_giant', '거인 사냥꾼', '엘리트·나이트메어·네임드·보스에게 피해 +20%', { bossPct: 20 }],
    ['b_wild', '야성', '민첩 +6', { agi: 6 }],
    ['b_roar', '포효', '그로기 시간 +1.5초', { groggyTicks: 15 }],
    ['b_rage', '끝없는 분노', '기술 피해 +20%', { skillPowerPct: 20 }],
    ['b_iron', '강철 피부', '받는 피해 -6% · 붕괴 피해 -50%', { armorPct: 6, collapseResistPct: 50 }],
    ['b_undying', '불사', '한 판에 한 번, 쓰러질 피해를 받아도 체력 1로 버틴다', { cheatDeath: 1 }],
  ]),
  rogue: perks('rogue', [
    ['r_initiative', '선수 필승', '조우하면 바로 행동할 수 있다 (기습당하면 제외)', { firstStrike: 1 }],
    ['r_nimble', '날렵함', '회피 +6%', { evadePct: 6 }],
    ['r_vital', '급소 찌르기', '전투마다 첫 공격 피해 +50%', { openerPct: 50 }],
    ['r_eye', '도둑의 눈', '미믹을 알아본다 · 상자에서 1개 더 나올 확률 30%', { mimicSense: 1, lootPct: 30 }],
    ['r_quick', '잽싼 손', '쿨타임 -10%', { cdrPct: 10 }],
    ['r_escape', '도주의 달인', '후퇴 확률 +15%p', { retreatPct: 15 }],
    ['r_lockpick', '자물쇠 따기', '잠긴 문을 열쇠 없이 연다 (한 판에 한 번) · 이벤트 성공 +15%p', { lockpick: 1, eventPct: 15 }],
    ['r_shadow', '그림자 걸음', '기습당하지 않는다 · 스테미너 회복 +30%', { ambushImmune: 1, staminaRegenPct: 30 }],
    ['r_exit', '탈출 전문가', '탈출 충전 시간 -30%', { extractPct: 30 }],
    ['r_assassin', '암살', '그로기 상대에게 치명타 피해 +60%', { groggyCritPct: 60 }],
  ]),
  // 레인저는 임시로 뺀 직업이라 퍽이 없다
  ranger: [],
};

const PERK_BY_ID = new Map<string, PerkDef>();
for (const list of Object.values(CLASS_PERKS)) for (const p of list) PERK_BY_ID.set(p.id, p);

export function perkDef(id: string): PerkDef | undefined {
  return PERK_BY_ID.get(id);
}

/** 퍽 목록의 효과 합계 (이 직업 것만) */
export function perkMods(classId: ClassId, ids: readonly string[]): PerkMods {
  const m = emptyMods();
  for (const id of ids) {
    const p = PERK_BY_ID.get(id);
    if (p === undefined || p.classId !== classId) continue;
    for (const [k, v] of Object.entries(p.mods) as [keyof PerkMods, number][]) m[k] += v;
  }
  return m;
}

// ---- 레벨 ------------------------------------------------------------------

/** 레벨 lv에서 다음 레벨까지 필요한 경험치 */
export function xpToNext(lv: number): number {
  return 100 + (lv - 1) * 50;
}

/** 누적 경험치 → 레벨, 이번 레벨에서 쌓인 양, 다음까지 필요한 양 */
export function levelOf(totalXp: number): { level: number; into: number; need: number } {
  let lv = 1;
  let left = Math.max(0, Math.floor(totalXp));
  while (lv < MAX_LEVEL && left >= xpToNext(lv)) {
    left -= xpToNext(lv);
    lv++;
  }
  return { level: lv, into: lv >= MAX_LEVEL ? 0 : left, need: lv >= MAX_LEVEL ? 0 : xpToNext(lv) };
}

/** 이 레벨에서 쓸 수 있는 퍽 칸 수 */
export function perkSlots(level: number): number {
  return PERK_SLOT_LEVELS.filter((l) => level >= l).length;
}

/** 이 레벨에서 열린 퍽 */
export function unlockedPerks(classId: ClassId, level: number): PerkDef[] {
  return CLASS_PERKS[classId].filter((p) => p.level <= level);
}

/** 저장된 퍽 목록을 레벨·칸 수에 맞게 거른다 (모르는 퍽·안 열린 퍽·넘치는 칸은 뺀다) */
export function validPerks(classId: ClassId, level: number, ids: readonly unknown[]): string[] {
  const out: string[] = [];
  const slots = perkSlots(level);
  for (const id of ids) {
    if (typeof id !== 'string' || out.includes(id)) continue;
    const p = PERK_BY_ID.get(id);
    if (p === undefined || p.classId !== classId || p.level > level) continue;
    if (out.length >= slots) break;
    out.push(id);
  }
  return out;
}

/** 판이 끝났을 때 받는 경험치: 탈출하면 +20%, 사망하면 절반 */
export function runXpReward(runXp: number, escaped: boolean): number {
  const base = Math.max(0, Math.floor(runXp));
  return escaped ? base + Math.floor((base * ESCAPE_XP_BONUS_PCT) / 100) : Math.floor((base * DEATH_XP_PCT) / 100);
}
