// 직업별 퍽 10개와 레벨. 퍽과 퍽 칸은 직업 레벨이 오르면서 열린다.
// 퍽 효과는 PerkMods 숫자로만 표현하고, sim 곳곳(recomputeHero·전투·탈출·이벤트)에서 그 값을 읽는다.
import { DEATH_XP_PCT, ESCAPE_XP_BONUS_PCT, MAX_LEVEL, PERK_LEVELS, PERK_SLOT_LEVELS, RUN_XP_SCALE_PCT } from './constants';
import type { ClassId } from './data';

/** 퍽 효과 합계. 모두 0이 기본값 */
export interface PerkMods {
  str: number;
  vit: number;
  agi: number;
  dex: number;
  det: number;
  int: number;
  wil: number;
  hpPct: number;
  powerPct: number;
  cdrPct: number;
  armorPct: number;
  evadePct: number;
  poisePct: number;
  groggyTicks: number;
  groggyCritPct: number;
  killHealPct: number;
  lowHpPowerPct: number;
  lowHpArmorPct: number;
  counterPct: number;
  judgeMs: number;
  firstStrike: number;
  openerPct: number;
  potionPct: number;
  retreatPct: number;
  bossPct: number;
  staminaRegenPct: number;
  extractPct: number;
  collapseResistPct: number;
  eventPct: number;
  lootPct: number;
  mimicSense: number;
  lockpick: number;
  ambushImmune: number;
  skillPowerPct: number;
  missReducePct: number;
  throwPct: number;
  cheatDeath: number;
  ironRiposte: number;
  warCry: number;
  shieldReflectPct: number;
  secondWindPct: number;
  steadfast: number;
  chainCounterPct: number;
  executePct: number;
  axeReturnPct: number;
  oathPct: number;
  warlord: number;
  berserk: number;
  rendPct: number;
  bloodPricePct: number;
  roarPct: number;
  challengerPct: number;
  shatter: number;
  frenzyGaugePct: number;
  painSplitPct: number;
  shadowDodge: number;
  vitalStrike: number;
  pickpocketPct: number;
  smokeBomb: number;
  sprintStealth: number;
  venomMaster: number;
  assassinatePct: number;
  // ---- 레인저 특수 퍽 (0.34) ----
  aimSweetPct: number;
  rangedClosePct: number;
  backstepRefundPct: number;
  // ---- 마법사 특수 퍽 (0.35) ----
  runeBonusPct: number;
  burnAmpPct: number;
  startShieldPct: number;
  castRefundPct: number;
  /** 마법사 스크롤북 주문 쿨타임 -% */
  spellCdrPct: number;
  magicPierce: number;
  spellCounterTicks: number;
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
    ironRiposte: 0,
    warCry: 0,
    shieldReflectPct: 0,
    secondWindPct: 0,
    steadfast: 0,
    chainCounterPct: 0,
    executePct: 0,
    axeReturnPct: 0,
    oathPct: 0,
    warlord: 0,
    berserk: 0,
    rendPct: 0,
    bloodPricePct: 0,
    roarPct: 0,
    challengerPct: 0,
    shatter: 0,
    frenzyGaugePct: 0,
    painSplitPct: 0,
    shadowDodge: 0,
    vitalStrike: 0,
    pickpocketPct: 0,
    smokeBomb: 0,
    sprintStealth: 0,
    venomMaster: 0,
    assassinatePct: 0,
    aimSweetPct: 0,
    rangedClosePct: 0,
    backstepRefundPct: 0,
    runeBonusPct: 0,
    burnAmpPct: 0,
    startShieldPct: 0,
    castRefundPct: 0,
    spellCdrPct: 0,
    magicPierce: 0,
    spellCounterTicks: 0,
  };
}

export interface PerkDef {
  id: string;
  classId: ClassId;
  name: string;
  desc: string;
  level: number;
  mods: Partial<PerkMods>;
}

function perks(classId: ClassId, list: readonly [string, string, string, Partial<PerkMods>][]): PerkDef[] {
  return list.map(([id, name, desc, mods], i) => ({ id, classId, name, desc, level: PERK_LEVELS[i] ?? MAX_LEVEL, mods }));
}

export const CLASS_PERKS: Readonly<Record<ClassId, readonly PerkDef[]>> = {
  warrior: perks('warrior', [
    ['w2_iron_riposte', '철벽 응수', '받아치기를 Perfect로 막으면 반격의 무력화 피해가 2배가 된다', { ironRiposte: 1 }],
    ['w2_war_cry', '전투 함성', '조우하는 순간 함성을 질러 선두 상대를 5초 동안 약화시킨다 (약화: 상대가 주는 피해 -25%)', { warCry: 1 }],
    ['w2_reflect', '방패 반사', '방패를 든 채 스왑 판정을 막아내면(Miss가 아니면), 원래 피해의 30%를 상대에게 되돌려 준다', { shieldReflectPct: 30 }],
    ['w2_second_wind', '두 번째 숨결', '전투마다 한 번, 체력이 30% 아래로 떨어지면 최대 체력의 10%를 회복', { secondWindPct: 10 }],
    ['w2_steadfast', '굳건함', '둔화·약화에 걸리지 않는다', { steadfast: 1 }],
    ['w2_chain', '연속 응수', '반격할 때마다 행동 게이지가 50% 찬다', { chainCounterPct: 50 }],
    ['w2_execute', '처형', '체력 20% 이하인 상대를 기본 공격하면 바로 쓰러뜨린다 (보스·네임드는 피해 2배)', { executePct: 20 }],
    ['w2_axe', '도끼 회수', '던진 손도끼가 50% 확률로 가방에 돌아오고, 맞은 상대의 행동을 끊는다', { axeReturnPct: 50 }],
    ['w2_oath', '수호의 맹세', '체력이 50% 아래로 떨어지면 그 전투가 끝날 때까지 받는 피해 -25%', { oathPct: 25 }],
    ['w2_warlord', '전장의 지배자', '상대를 그로기시키면 무리 전체의 행동 게이지가 0이 되고 시전이 끊긴다', { warlord: 1 }],
  ]),
  barbarian: perks('barbarian', [
    ['b_bloodlust', '피의 갈증', '처치할 때마다 최대 체력의 2% 회복', { killHealPct: 2 }],
    ['b2_berserk', '광전사', '전투마다 한 번, 체력이 50% 아래로 떨어지면 행동 게이지가 바로 가득 찬다', { berserk: 1 }],
    ['b2_rend', '찢어발기기', '출혈에 걸린 상대에게 주는 피해 +30%', { rendPct: 30 }],
    ['b2_blood_price', '피의 대가', '직업 스킬이 쿨타임이어도 최대 체력 15%를 내고 바로 쓸 수 있다', { bloodPricePct: 15 }],
    ['b2_roar', '야만의 포효', '조우하는 순간 포효: 후위 몬스터마다 35% 확률로 겁먹고 달아난다', { roarPct: 35 }],
    ['b2_challenger', '도전자', '엘리트 이상·네임드·보스와 조우하면 체력 5% 회복, 첫 공격이 치명타', { challengerPct: 5 }],
    ['b2_shatter', '분쇄', '무력화 게이지가 절반 이하로 깎인 상대에게 기술을 쓰면 바로 그로기에 빠뜨린다', { shatter: 1 }],
    ['b2_frenzy', '피의 광란', '처치할 때마다 행동 게이지가 50% 차서 다음 상대를 바로 칠 수 있다', { frenzyGaugePct: 50 }],
    ['b2_pain', '고통 무시', '받는 피해의 30%를 5초에 걸쳐 나눠 받는다 (회복 물약을 마시면 남은 피해가 사라진다)', { painSplitPct: 30 }],
    ['b_undying', '불사', '한 판에 한 번, 쓰러질 피해를 받아도 체력 1로 버틴다', { cheatDeath: 1 }],
  ]),
  rogue: perks('rogue', [
    ['r_initiative', '선수 필승', '조우하면 바로 행동할 수 있다 (기습당하면 제외)', { firstStrike: 1 }],
    ['r2_dodge', '그림자 회피', '공격을 회피하면 다음 공격이 치명타가 된다', { shadowDodge: 1 }],
    ['r2_vital', '급소 찌르기', '전투마다 첫 공격은 막히지 않는 치명타', { vitalStrike: 1 }],
    ['r_eye', '도둑의 눈', '미믹을 알아본다 · 상자에서 1개 더 나올 확률 30%', { mimicSense: 1, lootPct: 30 }],
    ['r2_pickpocket', '소매치기', '전투마다 처음 때린 상대에게서 35% 확률로 보물 하나를 훔친다', { pickpocketPct: 35 }],
    ['r2_smoke', '연막탄', '전투마다 한 번, 후퇴가 반드시 성공한다', { smokeBomb: 1 }],
    ['r_lockpick', '자물쇠 따기', '잠긴 문을 열쇠 없이 연다 (한 판에 한 번) · 이벤트 성공 +15%p', { lockpick: 1, eventPct: 15 }],
    ['r2_shadow', '그림자 걸음', '기습당하지 않는다 · 달리다가 조우하면 먼저 행동한다', { ambushImmune: 1, sprintStealth: 1 }],
    ['r2_venom', '독의 대가', '독이 5중첩까지 쌓이고, 독에 걸린 상대를 쓰러뜨리면 후위 모두에게 독이 옮는다', { venomMaster: 1 }],
    ['r2_assassin', '암살', '그로기에 빠진 상대의 체력이 30% 이하일 때 직업 스킬을 쓰면 바로 쓰러뜨린다 (보스·네임드는 피해 2배)', { assassinatePct: 30 }],
  ]),
  ranger: perks('ranger', [
    ['rg_eagle_eye', '매의 눈', '원거리 조준 사격 정중앙(급소) 피해 +25% · 정중앙 판정 범위 확대 및 방어 무시', { aimSweetPct: 25 }],
    ['rg_first_arrow', '기선 제압', '전투마다 첫 공격은 막히지 않는 치명타가 된다', { vitalStrike: 1 }],
    ['rg_swift_retreat', '가벼운 발걸음', '물러나기·백스텝 사격 후 행동 게이지 35%를 바로 돌려받는다', { backstepRefundPct: 35 }],
    ['rg_shadow_step', '숲의 경계', '기습당하지 않는다 · 달리다가 조우하면 먼저 행동한다', { ambushImmune: 1, sprintStealth: 1 }],
    ['rg_point_blank', '영거리 사격', '거리 1에서도 원거리 무기 피해 패널티가 크게 줄어든다 (80% → 95%)', { rangedClosePct: 15 }],
    ['rg_evasive_shot', '바람 회피', '공격을 회피하면 다음 공격이 치명타가 된다', { shadowDodge: 1 }],
    ['rg_giant_slayer', '거인 사냥꾼', '엘리트 이상·네임드·보스에게 주는 피해 +20%', { bossPct: 20 }],
    ['rg_smoke_escape', '사냥꾼의 연막', '전투마다 한 번 후퇴가 반드시 성공하고, 탈출 충전 시간이 20% 빨라진다', { smokeBomb: 1, extractPct: 20 }],
    ['rg_deadeye', '명사수의 집중', '상대를 그로기시키면 그로기 시간이 1.5초 늘고(심장 관통 2발), 그로기 치명타 피해 +25%', { groggyTicks: 15, groggyCritPct: 25 }],
    ['rg_kill_rush', '연쇄 사냥', '처치할 때마다 행동 게이지가 55% 차고 최대 체력의 2%를 회복한다', { frenzyGaugePct: 55, killHealPct: 2 }],
  ]),
  mage: perks('mage', [
    ['mg_rune_etch', '룬 각인', '마법진 완벽 시전 추가 피해 +25% · 완벽 룬 판정 기준 완화', { runeBonusPct: 25 }],
    ['mg_mana_veil', '마력 장막', '전투에 조우하면 최대 체력의 18% 마력 보호막을 자동으로 두른다', { startShieldPct: 18 }],
    ['mg_elemental', '원소 공명', '화상·둔화에 걸린 상대에게 주는 피해 +25%', { burnAmpPct: 25 }],
    ['mg_flow', '마력 회류', '마법진을 완벽하게 그려 시전하면 행동 게이지 30%를 돌려받는다', { castRefundPct: 30 }],
    ['mg_spell_compress', '주문 압축', '스크롤북 주문의 쿨타임이 15% 줄어든다', { spellCdrPct: 15 }],
    ['mg_pierce', '비전 관통', '모든 마법 공격과 마법 스킬이 상대의 방어(막기)를 무시한다', { magicPierce: 1 }],
    ['mg_counter_cd', '비전 역류', '받아치기 등 Perfect 반격에 성공하면 모든 스킬 쿨타임이 1.5초 줄어든다', { spellCounterTicks: 15 }],
    ['mg_blink', '점멸 탈출', '전투마다 한 번 후퇴가 반드시 성공하고, 탈출 충전 시간이 20% 빨라진다', { smokeBomb: 1, extractPct: 20 }],
    ['mg_collapse', '비전 붕괴 강화', '상대를 그로기시키면 그로기 시간이 1.5초 늘고(비전 붕괴 2회), 그로기 치명타 피해 +25%', { groggyTicks: 15, groggyCritPct: 25 }],
    ['mg_archmage', '대마법사의 유산', '한 판에 한 번 쓰러질 피해를 받아도 체력 1과 보호막 20%로 버틴다 · 조우 보호막 +10%', { cheatDeath: 1, startShieldPct: 10 }],
  ]),
};

const PERK_BY_ID = new Map<string, PerkDef>();
for (const list of Object.values(CLASS_PERKS)) for (const p of list) PERK_BY_ID.set(p.id, p);

export function perkDef(id: string): PerkDef | undefined {
  return PERK_BY_ID.get(id);
}

/** classId가 null이면 직업을 가리지 않는다 (모험가: 어느 직업 퍽이든 낄 수 있고, 계열 전용 효과는 그 계열 전투에서만 쓰인다) */
export function perkMods(classId: ClassId | null, ids: readonly string[]): PerkMods {
  const m = emptyMods();
  for (const id of ids) {
    const p = PERK_BY_ID.get(id);
    if (p === undefined || (classId !== null && p.classId !== classId)) continue;
    for (const [k, v] of Object.entries(p.mods) as [keyof PerkMods, number][]) m[k] += v;
  }
  return m;
}

export function xpToNext(lv: number): number {
  return 100 + (lv - 1) * 50;
}

export function levelOf(totalXp: number): { level: number; into: number; need: number } {
  let lv = 1;
  let left = Math.max(0, Math.floor(totalXp));
  while (lv < MAX_LEVEL && left >= xpToNext(lv)) {
    left -= xpToNext(lv);
    lv++;
  }
  return { level: lv, into: lv >= MAX_LEVEL ? 0 : left, need: lv >= MAX_LEVEL ? 0 : xpToNext(lv) };
}

export function perkSlots(level: number): number {
  return PERK_SLOT_LEVELS.filter((l) => level >= l).length;
}

export function unlockedPerks(classId: ClassId, level: number): PerkDef[] {
  return CLASS_PERKS[classId].filter((p) => p.level <= level);
}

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

export function runXpReward(runXp: number, escaped: boolean): number {
  const scaled = Math.floor((Math.max(0, Math.floor(runXp)) * RUN_XP_SCALE_PCT) / 100);
  return escaped ? scaled + Math.floor((scaled * ESCAPE_XP_BONUS_PCT) / 100) : Math.floor((scaled * DEATH_XP_PCT) / 100);
}
