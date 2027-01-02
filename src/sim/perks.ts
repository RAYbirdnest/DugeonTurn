// 직업별 퍽 10개와 레벨. 퍽과 퍽 칸은 직업 레벨이 오르면서 열린다.
// 퍽 효과는 PerkMods 숫자로만 표현하고, sim 곳곳(recomputeHero·전투·탈출·이벤트)에서 그 값을 읽는다.
import { MASTERY_MAX_LEVEL } from './mastery';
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
  // ---- 모험가 퍽 40종 (v1.3) ----
  swapFirstPct: number;
  flowPct: number;
  gapSwap: number;
  improvPct: number;
  dualMastery: number;
  collectorHpPct: number;
  familyCyclePct: number;
  allroundPct: number;
  lightBodyPct: number;
  greedExtractPct: number;
  zealPct: number;
  loneWolf: number;
  cursedLuck: number;
  lastStand: number;
  woundPct: number;
  grudgePct: number;
  huntHeatPct: number;
  chainKill: number;
  perfectionist: number;
  finisherHealPct: number;
  poisonCycleTicks: number;
  bloodDrinkPct: number;
  cartographerPct: number;
  graveRobPct: number;
  lastEscapePct: number;
  collapseDashPct: number;
  quietStep: number;
  treasureSense: number;
  corpseLoot: number;
  returnCharm: number;
  spellblade: number;
  hunterWarrior: number;
  venomArcher: number;
  paladinPct: number;
  shadowMage: number;
  generalPct: number;
  bloodMagic: number;
  fivePathsPct: number;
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
    swapFirstPct: 0,
    flowPct: 0,
    gapSwap: 0,
    improvPct: 0,
    dualMastery: 0,
    collectorHpPct: 0,
    familyCyclePct: 0,
    allroundPct: 0,
    lightBodyPct: 0,
    greedExtractPct: 0,
    zealPct: 0,
    loneWolf: 0,
    cursedLuck: 0,
    lastStand: 0,
    woundPct: 0,
    grudgePct: 0,
    huntHeatPct: 0,
    chainKill: 0,
    perfectionist: 0,
    finisherHealPct: 0,
    poisonCycleTicks: 0,
    bloodDrinkPct: 0,
    cartographerPct: 0,
    graveRobPct: 0,
    lastEscapePct: 0,
    collapseDashPct: 0,
    quietStep: 0,
    treasureSense: 0,
    corpseLoot: 0,
    returnCharm: 0,
    spellblade: 0,
    hunterWarrior: 0,
    venomArcher: 0,
    paladinPct: 0,
    shadowMage: 0,
    generalPct: 0,
    bloodMagic: 0,
    fivePathsPct: 0,
  };
}

export interface PerkDef {
  id: string;
  /** 직업(계열) 퍽이면 그 계열. 모험가 공용 퍽(v1.3)은 null */
  classId: ClassId | null;
  /** 모험가 공용 퍽 갈래 */
  group?: AdvPerkGroup;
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
    ['w2_iron_riposte', '철벽 응수', '예고 공격을 피하고 하는 반격의 무력화 피해가 2배가 된다', { ironRiposte: 1 }],
    ['w2_war_cry', '전투 함성', '싸움이 시작되면 함성을 질러 가장 가까운 적을 5턴 동안 약화시킨다 (약화: 상대가 주는 피해 -25%)', { warCry: 1 }],
    ['w2_reflect', '방패 반사', '방패를 든 채 막으면(대기) 원래 피해의 30%를 상대에게 되돌려 준다', { shieldReflectPct: 30 }],
    ['w2_second_wind', '두 번째 숨결', '전투마다 한 번, 체력이 30% 아래로 떨어지면 최대 체력의 10%를 회복', { secondWindPct: 10 }],
    ['w2_steadfast', '굳건함', '둔화·약화에 걸리지 않는다', { steadfast: 1 }],
    ['w2_chain', '연속 응수', '반격할 때마다 추가 행동이 50% 찬다 (가득 차면 한 번 더 행동)', { chainCounterPct: 50 }],
    ['w2_execute', '처형', '체력 20% 이하인 상대를 기본 공격하면 바로 쓰러뜨린다 (보스·네임드는 피해 2배)', { executePct: 20 }],
    ['w2_axe', '도끼 회수', '던진 손도끼가 50% 확률로 가방에 돌아오고, 맞은 상대의 행동을 끊는다', { axeReturnPct: 50 }],
    ['w2_oath', '수호의 맹세', '체력이 50% 아래로 떨어지면 그 전투가 끝날 때까지 받는 피해 -25%', { oathPct: 25 }],
    ['w2_warlord', '전장의 지배자', '상대를 그로기시키면 함께 있던 적의 시전이 끊기고 1턴 기절한다', { warlord: 1 }],
  ]),
  barbarian: perks('barbarian', [
    ['b_bloodlust', '피의 갈증', '처치할 때마다 최대 체력의 2% 회복', { killHealPct: 2 }],
    ['b2_berserk', '광전사', '싸움마다 한 번, 체력이 50% 아래로 떨어지면 바로 한 번 더 행동한다', { berserk: 1 }],
    ['b2_rend', '찢어발기기', '출혈에 걸린 상대에게 주는 피해 +30%', { rendPct: 30 }],
    ['b2_blood_price', '피의 대가', '직업 스킬이 쿨타임이거나 기세가 모자라도 최대 체력 15%를 내고 바로 쓸 수 있다', { bloodPricePct: 15 }],
    ['b2_roar', '야만의 포효', '싸움이 시작되면 포효: 다른 몬스터마다 35% 확률로 겁먹고 움츠린다', { roarPct: 35 }],
    ['b2_challenger', '도전자', '엘리트 이상·네임드·보스와 조우하면 체력 5% 회복, 첫 공격이 치명타', { challengerPct: 5 }],
    ['b2_shatter', '분쇄', '무력화 게이지가 절반 이하로 깎인 상대에게 기술을 쓰면 바로 그로기에 빠뜨린다', { shatter: 1 }],
    ['b2_frenzy', '피의 광란', '처치할 때마다 추가 행동이 50% 찬다 (가득 차면 한 번 더 행동)', { frenzyGaugePct: 50 }],
    ['b2_pain', '고통 무시', '받는 피해의 30%를 5턴에 걸쳐 나눠 받는다 (회복 물약을 마시면 남은 피해가 사라진다)', { painSplitPct: 30 }],
    ['b_undying', '불사', '한 판에 한 번, 쓰러질 피해를 받아도 체력 1로 버틴다', { cheatDeath: 1 }],
  ]),
  rogue: perks('rogue', [
    ['r_initiative', '선수 필승', '싸움이 시작되면 추가 행동이 가득 찬 채로 시작한다', { firstStrike: 1 }],
    ['r2_dodge', '그림자 회피', '공격을 회피하면 다음 공격이 치명타가 된다', { shadowDodge: 1 }],
    ['r2_vital', '급소 찌르기', '전투마다 첫 공격은 막히지 않는 치명타', { vitalStrike: 1 }],
    ['r_eye', '도둑의 눈', '미믹을 알아본다 · 상자에서 1개 더 나올 확률 30%', { mimicSense: 1, lootPct: 30 }],
    ['r2_pickpocket', '소매치기', '전투마다 처음 때린 상대에게서 35% 확률로 보물 하나를 훔친다', { pickpocketPct: 35 }],
    ['r2_smoke', '연막탄', '싸움마다 한 번, 체력이 40% 아래로 떨어지면 연막이 터져 적들이 5턴 동안 나를 놓친다', { smokeBomb: 1 }],
    ['r_lockpick', '자물쇠 따기', '잠긴 문을 열쇠 없이 연다 (한 판에 한 번) · 이벤트 성공 +15%p', { lockpick: 1, eventPct: 15 }],
    ['r2_shadow', '그림자 걸음', '깨어난 몬스터가 한 턴 늦게 나를 알아챈다', { ambushImmune: 1, sprintStealth: 1 }],
    ['r2_venom', '독의 대가', '독이 5중첩까지 쌓이고, 독에 걸린 상대를 쓰러뜨리면 함께 맞은 적에게 독이 옮는다', { venomMaster: 1 }],
    ['r2_assassin', '암살', '그로기에 빠진 상대의 체력이 30% 이하일 때 직업 스킬을 쓰면 바로 쓰러뜨린다 (보스·네임드는 피해 2배)', { assassinatePct: 30 }],
  ]),
  ranger: perks('ranger', [
    ['rg_eagle_eye', '매의 눈', '대기로 힘을 모은 뒤 쏘는 활 공격 피해 +25% · 방어 무시', { aimSweetPct: 25 }],
    ['rg_first_arrow', '기선 제압', '전투마다 첫 공격은 막히지 않는 치명타가 된다', { vitalStrike: 1 }],
    ['rg_swift_retreat', '가벼운 발걸음', '밀어내는 스킬을 쓰면 추가 행동이 35% 찬다', { backstepRefundPct: 35 }],
    ['rg_shadow_step', '숲의 경계', '깨어난 몬스터가 한 턴 늦게 나를 알아챈다', { ambushImmune: 1, sprintStealth: 1 }],
    ['rg_point_blank', '영거리 사격', '바로 옆에서 쏠 때의 피해 감소가 크게 줄어든다 (80% → 95%)', { rangedClosePct: 15 }],
    ['rg_evasive_shot', '바람 회피', '공격을 회피하면 다음 공격이 치명타가 된다', { shadowDodge: 1 }],
    ['rg_giant_slayer', '거인 사냥꾼', '엘리트 이상·네임드·보스에게 주는 피해 +20%', { bossPct: 20 }],
    ['rg_smoke_escape', '사냥꾼의 연막', '싸움마다 한 번, 체력이 40% 아래로 떨어지면 적들이 5턴 동안 나를 놓친다 · 탈출이 20% 빨라진다', { smokeBomb: 1, extractPct: 20 }],
    ['rg_deadeye', '명사수의 집중', '상대를 그로기시키면 그로기 시간이 1턴 늘고, 그로기 치명타 피해 +25%', { groggyTicks: 10, groggyCritPct: 25 }],
    ['rg_kill_rush', '연쇄 사냥', '처치할 때마다 추가 행동이 55% 차고 최대 체력의 2%를 회복한다', { frenzyGaugePct: 55, killHealPct: 2 }],
  ]),
  mage: perks('mage', [
    ['mg_rune_etch', '룬 각인', '대기로 힘을 모은 뒤 쓰는 마법 피해 +25%', { runeBonusPct: 25 }],
    ['mg_mana_veil', '마력 장막', '싸움이 시작되면 최대 체력의 18% 마력 보호막을 자동으로 두른다', { startShieldPct: 18 }],
    ['mg_elemental', '원소 공명', '화상·둔화에 걸린 상대에게 주는 피해 +25%', { burnAmpPct: 25 }],
    ['mg_flow', '마력 회류', '대기로 힘을 모은 뒤 마법을 쓰면 추가 행동이 30% 찬다', { castRefundPct: 30 }],
    ['mg_spell_compress', '주문 압축', '스크롤북 주문의 쿨타임이 15% 줄어든다', { spellCdrPct: 15 }],
    ['mg_pierce', '비전 관통', '모든 마법 공격과 마법 스킬이 상대의 방어(막기)를 무시한다', { magicPierce: 1 }],
    ['mg_counter_cd', '비전 역류', '예고 공격을 피하면 모든 스킬 쿨타임이 2턴 줄어든다', { spellCounterTicks: 20 }],
    ['mg_blink', '점멸 탈출', '싸움마다 한 번, 체력이 40% 아래로 떨어지면 적들이 5턴 동안 나를 놓친다 · 탈출이 20% 빨라진다', { smokeBomb: 1, extractPct: 20 }],
    ['mg_collapse', '비전 붕괴 강화', '상대를 그로기시키면 그로기 시간이 1턴 늘고, 그로기 치명타 피해 +25%', { groggyTicks: 10, groggyCritPct: 25 }],
    ['mg_archmage', '대마법사의 유산', '한 판에 한 번 쓰러질 피해를 받아도 체력 1과 보호막 20%로 버틴다 · 시작 보호막 +10%', { cheatDeath: 1, startShieldPct: 10 }],
  ]),
};

export type AdvPerkGroup = 'swap' | 'price' | 'stack' | 'dungeon' | 'combo';
export const ADV_PERK_GROUP_NAME: Record<AdvPerkGroup, string> = { swap: '전환', price: '대가', stack: '쌓기', dungeon: '던전', combo: '조합' };

function advPerk(group: AdvPerkGroup, id: string, name: string, level: number, desc: string, mods: Partial<PerkMods>): PerkDef {
  return { id, classId: null, group, name, desc, level, mods };
}

/** 모험가 공용 퍽 40종 (v1.3). 무기 계열과 상관없이 켜진다. 조합 퍽은 주무기·보조 무기 계열이 맞을 때만 */
export const ADV_PERKS: readonly PerkDef[] = [
  advPerk('swap', 'ap_hand_swap', '손바꿈', 1, '무기를 바꾼 직후 첫 공격 피해 +35%', { swapFirstPct: 35 }),
  advPerk('swap', 'ap_flow', '흐름 잇기', 3, '다른 계열 무기로 바꿀 때마다 흐름 1 (최대 3). 흐름마다 피해 +8%, 피해를 받으면 흐름이 사라진다', { flowPct: 8 }),
  advPerk('swap', 'ap_gap_swap', '빈틈 바꿔치기', 5, '공격이 예고된 턴에 무기를 바꾸면 그 턴에 받는 피해 -80%', { gapSwap: 1 }),
  advPerk('swap', 'ap_improv', '즉흥 연주', 7, '바로 전에 쓴 스킬과 다른 계열의 스킬을 쓰면 피해 +30%', { improvPct: 30 }),
  advPerk('swap', 'ap_dual_mastery', '이중 숙련', 10, '들고 있지 않은 다른 무기 계열의 계열 퍽도 함께 켜진다', { dualMastery: 1 }),
  advPerk('swap', 'ap_collector', '무기 수집가', 12, '가방에 든 무기의 계열 1종마다 최대 체력 +3%', { collectorHpPct: 3 }),
  advPerk('swap', 'ap_family_cycle', '계열 순환', 15, '한 판에 다섯 계열 스킬을 모두 쓰면 그 판이 끝날 때까지 스킬 쿨타임 -20%', { familyCyclePct: 20 }),
  advPerk('swap', 'ap_allround', '만능 모험가', 20, '전투 중 무기 계열이 바뀔 때마다 체력 3% 회복 + 보호막 5%', { allroundPct: 3 }),
  advPerk('price', 'ap_glass_cannon', '유리 대포', 2, '주는 피해 +25% · 최대 체력 -25%', { powerPct: 25, hpPct: -25 }),
  advPerk('price', 'ap_blood_pact', '피의 계약', 6, '쿨타임이거나 기세가 모자란 계열 스킬도 최대 체력 8%를 내고 바로 쓴다', { bloodPricePct: 8 }),
  advPerk('price', 'ap_light_body', '가벼운 몸', 8, '방어구를 3부위 이하로 입으면 행동 속도 +20% · 대신 피해 감소 0%', { lightBodyPct: 20 }),
  advPerk('price', 'ap_greed', '탐욕', 9, '상자 전리품 +30% · 탈출 준비 시간 +50%', { lootPct: 30, greedExtractPct: 50 }),
  advPerk('price', 'ap_zeal', '광신', 11, '물약·처치·퍽 회복이 절반 · 처치할 때마다 그 판 동안 피해 +5% (최대 +100%)', { zealPct: 5 }),
  advPerk('price', 'ap_lone_wolf', '고독한 늑대', 13, '혼자 들어가면 모든 스탯 +2 · 파티로 들어가면 모든 스탯 -1', { loneWolf: 1 }),
  advPerk('price', 'ap_cursed_luck', '저주받은 행운', 16, '일반 상자를 열면 아이템마다 25% 확률로 한 등급 위 · 대신 10% 확률로 미믹이 깨어난다', { cursedLuck: 1 }),
  advPerk('price', 'ap_last_stand', '최후의 한 수', 18, '판마다 한 번, 쓰러질 피해를 받으면 체력 1로 버틴다. 5턴 안에 그 싸움을 이기지 못하면 쓰러진다', { lastStand: 1 }),
  advPerk('stack', 'ap_wound_collector', '상처 수집가', 1, '상대에게 걸린 디버프 종류마다 주는 피해 +7%', { woundPct: 7 }),
  advPerk('stack', 'ap_grudge', '원한', 4, '피해를 받을 때마다 원한 1 (최대 5). 다음 스킬이 원한마다 피해 +15%를 얻고 원한을 모두 쓴다', { grudgePct: 15 }),
  advPerk('stack', 'ap_hunt_heat', '사냥의 열기', 5, '처치하면 다음 싸움을 추가 행동 40%로 시작한다', { huntHeatPct: 40 }),
  advPerk('stack', 'ap_chain_kill', '연쇄 처치', 9, '전투마다 한 번, 처치하면 쿨타임이 가장 긴 스킬이 바로 준비된다', { chainKill: 1 }),
  advPerk('stack', 'ap_perfectionist', '완벽주의자', 12, '예고 공격을 3번 연속 피하면 다음 공격이 확정 치명타', { perfectionist: 3 }),
  advPerk('stack', 'ap_finisher', '마무리 장인', 14, '그로기 상대를 때리면 체력 10% 회복 + 보호막 10% (그로기마다 한 번)', { finisherHealPct: 10 }),
  advPerk('stack', 'ap_poison_cycle', '독 순환', 16, '상대가 독 피해를 받을 때마다 내 스킬 쿨타임이 조금씩 줄어든다 (4번에 1턴)', { poisonCycleTicks: 3 }),
  advPerk('stack', 'ap_blood_drink', '피 마시기', 19, '상대가 받는 출혈 피해의 25%만큼 체력 회복', { bloodDrinkPct: 25 }),
  advPerk('dungeon', 'ap_cartographer', '지도 제작자', 2, '이번 판에 들어선 방 10개마다 주는 피해 +3%', { cartographerPct: 3 }),
  advPerk('dungeon', 'ap_grave_robber', '도굴꾼', 4, '상자를 처음 열 때 15% 확률로 봉인된 서적이 하나 더 들어 있다', { graveRobPct: 15 }),
  advPerk('dungeon', 'ap_last_escape', '마지막 탈출', 6, '탈출 준비 중에 받는 피해 -50%', { lastEscapePct: 50 }),
  advPerk('dungeon', 'ap_collapse_dash', '붕괴 질주', 8, '안개의 마지막 단계가 시작되면 세 걸음마다 한 걸음은 시간이 흐르지 않는다 (적도 안개도 멈춰 있다)', { collapseDashPct: 30 }),
  advPerk('dungeon', 'ap_quiet_step', '조용한 발', 10, '깨어난 몬스터가 한 턴 늦게 나를 알아챈다', { quietStep: 1 }),
  advPerk('dungeon', 'ap_treasure_sense', '보물 감각', 12, '지도에 아직 안 연 보물 상자가 보인다 (안 가 본 방도)', { treasureSense: 1 }),
  advPerk('dungeon', 'ap_corpse_loot', '시체 뒤지기', 14, '몬스터 시체·쓰러진 모험가 짐을 처음 열 때 물건이 하나 더 나온다', { corpseLoot: 1 }),
  advPerk('dungeon', 'ap_return_charm', '귀환의 부적', 17, '쓰러져도 가방 아이템 1개를 무작위로 지켜 창고로 가져온다', { returnCharm: 1 }),
  advPerk('combo', 'ap_spellblade', '마검사', 7, '[검+마법 무기] 검을 들면 스킬 2번째 칸이 스크롤북 첫 주문이 된다', { spellblade: 1 }),
  advPerk('combo', 'ap_hunter_warrior', '사냥꾼 전사', 9, '[도끼+활] 도끼를 들고도 5칸까지 기본 공격(던지기)이 닿는다', { hunterWarrior: 1 }),
  advPerk('combo', 'ap_venom_archer', '독 궁수', 11, '[단검+활] 활 공격이 들어가면 독 1중첩', { venomArcher: 1 }),
  advPerk('combo', 'ap_paladin', '성기사', 13, '[검+도끼] 예고 공격을 피하거나 막은 뒤 다음 도끼 공격 피해 +40%', { paladinPct: 40 }),
  advPerk('combo', 'ap_shadow_mage', '그림자 마법사', 15, '[단검+마법 무기] 주문이 맞으면 상대에게 약점 1 (다음 공격 피해 +40%)', { shadowMage: 1 }),
  advPerk('combo', 'ap_general', '대장군', 16, '[검+활] 4칸 밖에서 시작한 싸움은 첫 공격 피해 2배', { generalPct: 100 }),
  advPerk('combo', 'ap_blood_magic', '피의 마술', 18, '[도끼+마법 무기] 체력을 내는 효과로 잃은 체력만큼 다음 주문이 추가 피해를 준다', { bloodMagic: 1 }),
  advPerk('combo', 'ap_five_paths', '다섯 갈래 길', 20, '한 판에 다섯 계열 무기를 한 번씩 들어 보면 그 판 동안 주는 피해 +15%', { fivePathsPct: 15 }),
];

/** 조합 퍽이 요구하는 두 계열 */
export const ADV_COMBO_FAMILIES: Readonly<Record<string, readonly [ClassId, ClassId]>> = {
  ap_spellblade: ['warrior', 'mage'],
  ap_hunter_warrior: ['barbarian', 'ranger'],
  ap_venom_archer: ['rogue', 'ranger'],
  ap_paladin: ['warrior', 'barbarian'],
  ap_shadow_mage: ['rogue', 'mage'],
  ap_general: ['warrior', 'ranger'],
  ap_blood_magic: ['barbarian', 'mage'],
};

const PERK_BY_ID = new Map<string, PerkDef>();
for (const list of Object.values(CLASS_PERKS)) for (const p of list) PERK_BY_ID.set(p.id, p);
for (const p of ADV_PERKS) PERK_BY_ID.set(p.id, p);

/** 이 퍽이 켜지는 데 필요한 무기 계열 (없으면 무기를 가리지 않는다, 둘이면 둘 다 차야 한다) */
export function perkNeeds(id: string): readonly ClassId[] {
  const c = PERK_BY_ID.get(id)?.classId ?? null;
  return c !== null ? [c] : (ADV_COMBO_FAMILIES[id] ?? []);
}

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

/**
 * 모험가 퍽 합계 (v1.3). 계열 퍽은 들고 있는 무기 계열(이중 숙련이면 다른 손 계열도)만 켜지고,
 * 공용 퍽은 늘 켜진다. 조합 퍽은 주무기·보조 무기 계열이 맞아야 한다.
 */
export function advPerkMods(held: ClassId, pair: readonly [ClassId | undefined, ClassId | undefined], ids: readonly string[]): PerkMods {
  const m = emptyMods();
  const dual = ids.includes('ap_dual_mastery');
  const fams = new Set<ClassId>([held]);
  if (dual) for (const f of pair) if (f !== undefined) fams.add(f);
  for (const id of ids) {
    const p = PERK_BY_ID.get(id);
    if (p === undefined) continue;
    if (p.classId !== null && !fams.has(p.classId)) continue;
    const combo = ADV_COMBO_FAMILIES[id];
    if (combo !== undefined && !(pair.includes(combo[0]) && pair.includes(combo[1]))) continue;
    for (const [k, v] of Object.entries(p.mods) as [keyof PerkMods, number][]) m[k] += v;
  }
  return m;
}

/** 만렙(30) 뒤에는 마스터리 레벨: 400에서 시작해 레벨마다 2씩 는다 (v10.0) */
export function xpToNext(lv: number): number {
  if (lv >= MAX_LEVEL) return 400 + (lv - MAX_LEVEL) * 2;
  return 100 + (lv - 1) * 50;
}

export function levelOf(totalXp: number): { level: number; into: number; need: number } {
  let lv = 1;
  let left = Math.max(0, Math.floor(totalXp));
  while (lv < MASTERY_MAX_LEVEL && left >= xpToNext(lv)) {
    left -= xpToNext(lv);
    lv++;
  }
  return { level: lv, into: lv >= MASTERY_MAX_LEVEL ? 0 : left, need: lv >= MASTERY_MAX_LEVEL ? 0 : xpToNext(lv) };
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
