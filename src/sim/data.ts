// 게임 데이터 (시작값). 수치 조정은 이 파일에서 한다. 시간 단위는 틱(0.1초).
import type { Stats } from './stats';
import type { EquipSlot } from './types';

export type Grade = 'perfect' | 'good' | 'miss';
/** swap 스왑 · swipe 드래그 · multi 연속 터치 · parry 타이밍 받아치기 · support 후위 지원 공격(터치) */
export type CheckType = 'swap' | 'swipe' | 'multi' | 'parry' | 'support';
export type ClassId = 'warrior' | 'ranger';
export type WeaponId = 'longsword' | 'roundShield' | 'shortbow' | 'shortsword';
export type SkillId = 'crushingBlow' | 'backstepShot' | 'cleave' | 'shieldBash' | 'piercingShot' | 'doubleSlash';
export type MonsterKind = 'goblin' | 'skeletonArcher' | 'ghoul' | 'stalker' | 'rival';
export type ItemId = 'potion' | 'axe';

export const GRADE_LABEL: Record<Grade, string> = { perfect: 'Perfect', good: 'Good', miss: 'Miss' };

export const CHECK_LABEL: Record<CheckType, string> = {
  swap: '스왑',
  swipe: '드래그',
  multi: '연속 터치',
  parry: '타이밍 받아치기',
  support: '터치',
};

// ---- 무기 ------------------------------------------------------------------

export interface WeaponDef {
  name: string;
  ranged: boolean;
  /** 사거리. 이보다 가까우면 피해 절반 */
  minRange: number;
  maxRange: number;
  damage: number;
  skill: SkillId;
  /** 들고 있는 동안 받는 피해 감소 % */
  guardPct: number;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  longsword: { name: '한손검', ranged: false, minRange: 1, maxRange: 1, damage: 14, skill: 'cleave', guardPct: 0 },
  roundShield: { name: '원형 방패', ranged: false, minRange: 1, maxRange: 1, damage: 7, skill: 'shieldBash', guardPct: 15 },
  shortbow: { name: '단궁', ranged: true, minRange: 2, maxRange: 3, damage: 12, skill: 'piercingShot', guardPct: 0 },
  shortsword: { name: '숏소드', ranged: false, minRange: 1, maxRange: 1, damage: 10, skill: 'doubleSlash', guardPct: 0 },
};

// ---- 영웅 스킬 --------------------------------------------------------------

export interface HeroSkillDef {
  name: string;
  cd: number;
  minRange: number;
  maxRange: number;
  /** 현재 무기 기본 피해에 곱하는 배율 % */
  powerPct: number;
  poise: number;
  /** 사용 후 거리 변화 (+1 벌림) */
  distanceDelta: number;
  /** 첫 번째 후위에게 주는 관통 피해 % */
  pierceFollowersPct: number;
}

export const SKILL_IDS: readonly SkillId[] = ['crushingBlow', 'backstepShot', 'cleave', 'shieldBash', 'piercingShot', 'doubleSlash'];

export const SKILLS: Record<SkillId, HeroSkillDef> = {
  crushingBlow: { name: '분쇄 강타', cd: 100, minRange: 1, maxRange: 1, powerPct: 200, poise: 30, distanceDelta: 0, pierceFollowersPct: 0 },
  backstepShot: { name: '백스텝 사격', cd: 90, minRange: 1, maxRange: 3, powerPct: 90, poise: 5, distanceDelta: 1, pierceFollowersPct: 0 },
  cleave: { name: '베어 가르기', cd: 60, minRange: 1, maxRange: 1, powerPct: 150, poise: 15, distanceDelta: 0, pierceFollowersPct: 0 },
  shieldBash: { name: '방패 밀치기', cd: 80, minRange: 1, maxRange: 1, powerPct: 70, poise: 25, distanceDelta: 1, pierceFollowersPct: 0 },
  piercingShot: { name: '관통 사격', cd: 70, minRange: 2, maxRange: 3, powerPct: 160, poise: 10, distanceDelta: 0, pierceFollowersPct: 50 },
  doubleSlash: { name: '연속 베기', cd: 60, minRange: 1, maxRange: 1, powerPct: 140, poise: 12, distanceDelta: 0, pierceFollowersPct: 0 },
};

// ---- 직업 ------------------------------------------------------------------

export interface ClassDef {
  name: string;
  short: string;
  color: string;
  trait: string;
  stats: Stats;
  classSkill: SkillId;
  /** 기본 공격 회피 확률 % */
  evadePct: number;
  /** 기본 장비를 줄 때 가방에 같이 넣어 주는 소모품 (처음 시작·사망 후) */
  supplies: Partial<Record<ItemId, number>>;
  /** 저장된 장비가 없을 때 주는 기본 장비 (아이템 베이스 id, 커먼) */
  starter: Partial<Record<EquipSlot, string>>;
}

export const CLASS_IDS: readonly ClassId[] = ['warrior', 'ranger'];
/**
 * 지금 고를 수 있는 직업. 원거리 직업(레인저)은 거리·선공권 규칙이 정리될 때까지 임시로 뺀다.
 * 데이터는 남겨 두고, 원거리 전용 장비(단궁)도 드랍·상인 입고에서 뺀다.
 */
export const PLAYABLE_CLASSES: readonly ClassId[] = ['warrior'];

export const CLASSES: Record<ClassId, ClassDef> = {
  warrior: {
    name: '전사',
    short: '전',
    color: '#d9534f',
    trait: '판금 착용 가능 · 방패를 들면 받는 피해 -15%',
    stats: { agi: 12, det: 10, dex: 10, str: 22, int: 5, vit: 24, wil: 10 },
    classSkill: 'crushingBlow',
    evadePct: 0,
    supplies: { potion: 3, axe: 3 },
    starter: { main: 'longsword', sub: 'roundShield', head: 'plateHelm', chest: 'plateCuirass', legs: 'leatherPants', feet: 'leatherBoots' },
  },
  ranger: {
    name: '레인저',
    short: '레',
    color: '#4fae6f',
    trait: '원거리 선공권 · 회피 12% · 빠른 이동',
    stats: { agi: 24, det: 30, dex: 20, str: 12, int: 8, vit: 12, wil: 10 },
    classSkill: 'backstepShot',
    evadePct: 12,
    supplies: { potion: 3 },
    starter: { main: 'shortbow', sub: 'shortsword', head: 'leatherCap', chest: 'leatherArmor', legs: 'leatherPants', feet: 'clothShoes' },
  },
};

export function isWeaponId(id: string): id is WeaponId {
  return id in WEAPONS;
}

// ---- 몬스터 ----------------------------------------------------------------

export interface MonsterSkillDef {
  name: string;
  check: Exclude<CheckType, 'support'>;
  castTicks: number;
  damage: number;
  cd: number;
  minRange: number;
  maxRange: number;
  /** 연속 터치 박자 수 (그 외 1) */
  beats: number;
}

export interface MonsterDef {
  name: string;
  glyph: string;
  color: string;
  hp: number;
  poise: number;
  atk: number;
  minRange: number;
  maxRange: number;
  combatFill: number;
  moveFill: number;
  /** 내 공격을 받아치는 방어 숙련도 % (재주·장비 코스트로 감소) */
  guardPct: number;
  /** 대응 난이도 0~100 (판정 창이 좁아짐) */
  difficulty: number;
  /** 보스: 전투 화면 위쪽에 큰 체력바 (일반 몹은 머리 옆 작은 판) */
  boss?: boolean;
  supportDamage: number;
  traits: readonly string[];
  skills: readonly MonsterSkillDef[];
}

/** 던전에 무작위로 배치되는 일반 몬스터 (추격자는 탈출을 시작하면 등장) */
export const MONSTER_KIND_LIST: readonly MonsterKind[] = ['goblin', 'skeletonArcher', 'ghoul'];

export const MONSTERS: Record<MonsterKind, MonsterDef> = {
  goblin: {
    name: '고블린',
    glyph: '고',
    color: '#5fbf5f',
    hp: 45,
    poise: 35,
    atk: 6,
    minRange: 1,
    maxRange: 1,
    combatFill: 45,
    moveFill: 280,
    guardPct: 10,
    difficulty: 0,
    supportDamage: 4,
    traits: ['빠름', '근접'],
    skills: [
      { name: '기습 찌르기', check: 'swap', castTicks: 12, damage: 13, cd: 70, minRange: 1, maxRange: 1, beats: 1 },
      { name: '난도질', check: 'multi', castTicks: 14, damage: 15, cd: 110, minRange: 1, maxRange: 1, beats: 3 },
    ],
  },
  skeletonArcher: {
    name: '해골 궁수',
    glyph: '해',
    color: '#d9d2bd',
    hp: 38,
    poise: 30,
    atk: 6,
    minRange: 2,
    maxRange: 3,
    combatFill: 36,
    moveFill: 200,
    guardPct: 20,
    difficulty: 20,
    supportDamage: 5,
    traits: ['원거리', '방어 숙련 높음'],
    skills: [
      { name: '화살 비', check: 'swipe', castTicks: 16, damage: 15, cd: 100, minRange: 1, maxRange: 3, beats: 1 },
      { name: '조준 사격', check: 'parry', castTicks: 20, damage: 20, cd: 130, minRange: 2, maxRange: 3, beats: 1 },
    ],
  },
  ghoul: {
    name: '구울',
    glyph: '구',
    color: '#a46bd1',
    hp: 80,
    poise: 60,
    atk: 9,
    minRange: 1,
    maxRange: 1,
    combatFill: 30,
    moveFill: 150,
    guardPct: 15,
    difficulty: 30,
    supportDamage: 6,
    traits: ['느림', '체간 높음'],
    skills: [
      { name: '내려찍기', check: 'parry', castTicks: 18, damage: 24, cd: 100, minRange: 1, maxRange: 1, beats: 1 },
      { name: '물어뜯기', check: 'swap', castTicks: 12, damage: 15, cd: 80, minRange: 1, maxRange: 1, beats: 1 },
    ],
  },
  stalker: {
    name: '추격자',
    glyph: '추',
    color: '#ff3a5a',
    hp: 120,
    poise: 80,
    atk: 11,
    minRange: 1,
    maxRange: 1,
    combatFill: 40,
    moveFill: 330,
    guardPct: 20,
    difficulty: 45,
    supportDamage: 8,
    traits: ['매우 빠름', '탈출을 노림', '처치 시 레어 이상 2개'],
    boss: true,
    skills: [
      { name: '도약 베기', check: 'parry', castTicks: 16, damage: 26, cd: 90, minRange: 1, maxRange: 2, beats: 1 },
      { name: '연속 할퀴기', check: 'multi', castTicks: 18, damage: 24, cd: 110, minRange: 1, maxRange: 1, beats: 4 },
      { name: '그림자 휩쓸기', check: 'swipe', castTicks: 14, damage: 22, cd: 100, minRange: 1, maxRange: 3, beats: 1 },
    ],
  },
  // 결투장 고스트: 실제 값은 상대 장비로 만든 정의(GameState.rival)를 쓴다. 이건 자리용 기본값
  rival: {
    name: '고스트',
    glyph: '혼',
    color: '#b9a0ff',
    hp: 120,
    poise: 70,
    atk: 10,
    minRange: 1,
    maxRange: 1,
    combatFill: 38,
    moveFill: 250,
    guardPct: 15,
    difficulty: 30,
    supportDamage: 6,
    traits: ['고스트'],
    boss: true,
    skills: [{ name: '베기', check: 'parry', castTicks: 16, damage: 18, cd: 90, minRange: 1, maxRange: 1, beats: 1 }],
  },
};
