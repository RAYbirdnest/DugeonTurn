// 모험가 저장 데이터 (v0.96, v1.0부터 유일한 캐릭터).
// 모험가는 직업이 없는 캐릭터로 3칸까지 키운다. 창고·골드·은신처·상인은 모험가 모두가 같이 쓰고,
// 레벨·스탯 배분·해금한 퍽과 스킬·장착 장비는 모험가마다 따로다.
// 스탯은 모두 8에서 시작하고, 레벨마다 받는 포인트로 나눈다 (스탯 하나 최대 25: 모든 스탯을 높일 수는 없다).
// 퍽·스킬은 던전에서 나오는 서적을 읽어서 연다. 무기 계열이 전투 방식을 정한다 (sim/data.ts WEAPON_FAMILY).
import { cleanFace } from './faces';
import { cleanMastery, MASTERY_MAX_LEVEL, masteryPoints, type MasterySave } from './sim/mastery';
import { ADV_BASE_STAT, ADV_BASIC_SKILLS, ADV_SKILL_SLOTS, ADV_SLOTS, ADV_STAT_MAX, advPoints, CLASS_SKILLS, CLASSES, PLAYABLE_CLASSES, SCROLLBOOK_SLOTS, SKILLS, type ClassId, type SkillId } from './sim/data';
import { bookOf } from './sim/books';
import { cleanDispatch, type DispatchInfo } from './dispatch';
import { levelOf, perkDef, perkSlots } from './sim/perks';
import { STAT_NAMES, type StatKey, type Stats } from './sim/stats';
import type { AdvHero, EquipSlot, Item } from './sim/types';

export const STAT_KEYS: readonly StatKey[] = ['agi', 'det', 'dex', 'str', 'int', 'vit', 'wil'];

/** 처음 만들 때 주는 장비와 보급 (사망 뒤 다시 받는 기본 보급도 같다). 무기는 처음 고른 계열 (advStarterKit) */
export const ADV_STARTER: { equip: Partial<Record<EquipSlot, string>>; supplies: Readonly<Record<string, number>> } = {
  equip: { main: 'shortsword', chest: 'robe', legs: 'clothPants', feet: 'clothShoes' },
  supplies: { potion: 2 },
};

/** 처음 무기 계열 고르기 순서와 이름 (v1.0) */
export const ADV_FAMILY_CHOICES: readonly { family: ClassId; label: string; sub: string }[] = [
  { family: 'warrior', label: '검', sub: '롱소드와 원형 방패 · 막고 버티기' },
  { family: 'barbarian', label: '도끼', sub: '양손 전투도끼 · 묵직하게 둘레를 휩쓸기' },
  { family: 'rogue', label: '단검', sub: '단검과 가죽옷 · 빠른 연타와 독, 기습에 강함' },
  { family: 'ranger', label: '활', sub: '단궁 · 거리를 두고 쏘기' },
  { family: 'mage', label: '마법 무기', sub: '지팡이 · 멀리서 주문 쓰기' },
];

/** 계열마다 더 주는 것 (v9.7): 붙어서 싸우는 검과 단검은 시작이 다른 무기보다 두 배쯤 위험했다 */
const ADV_STARTER_EXTRA: Partial<Record<ClassId, { equip: Partial<Record<EquipSlot, string>>; potion: number }>> = {
  warrior: { equip: { sub: 'roundShield' }, potion: 3 },
  rogue: { equip: { chest: 'leatherArmor', legs: 'leatherPants' }, potion: 4 },
};

/** 처음 무기 계열에 맞춘 기본 장비 (무기 + 옷) */
export function advStarterKit(family: ClassId): { equip: Partial<Record<EquipSlot, string>>; supplies: Readonly<Record<string, number>> } {
  const main = CLASSES[family].starter.main ?? ADV_STARTER.equip.main;
  const extra = ADV_STARTER_EXTRA[family];
  return { equip: { ...ADV_STARTER.equip, main, ...extra?.equip }, supplies: extra === undefined ? ADV_STARTER.supplies : { ...ADV_STARTER.supplies, potion: extra.potion } };
}

export interface AdventurerSave {
  /** 칸이 바뀌어도 같은 모험가임을 알아보는 표시 */
  id: string;
  name: string;
  portrait: number;
  xp: number;
  /** 배분한 스탯 포인트 (8 위에 더한다) */
  alloc: Stats;
  /** 서적으로 연 퍽 */
  perksOpen: string[];
  /** 서적으로 연 스킬 (주문 포함) */
  skillsOpen: SkillId[];
  /** 낀 퍽 (레벨에 따라 1~4칸) */
  perks: string[];
  /** 스킬 칸 (주문이 아닌 것, 최대 2) */
  skills: SkillId[];
  /** 스크롤북 주문 (최대 6, 마법 무기를 들었을 때) */
  spells: SkillId[];
  loadout: Partial<Record<EquipSlot, Item>>;
  /** 기본 보급을 받을 수 있나 (처음 · 사망 뒤) */
  supplyReady: boolean;
  /** 처음 고른 무기 계열 (기본 보급 무기, v1.0) */
  family: ClassId;
  /** 대리 던전 파견 중 (v1.0 2-2) */
  dispatch?: DispatchInfo;
  /** 마스터리 그물망 (v10.0) · 되돌린 횟수 (처음 한 번은 공짜) */
  mastery?: MasterySave;
  masteryResets?: number;
}

/** 모험가 칸 3개 (빈 칸은 null) */
export type AdventurerSlots = (AdventurerSave | null)[];

export function emptyAdventurerSlots(): AdventurerSlots {
  return Array.from({ length: ADV_SLOTS }, () => null);
}

export function zeroStats(): Stats {
  return { agi: 0, det: 0, dex: 0, str: 0, int: 0, vit: 0, wil: 0 };
}

export function isSpell(id: SkillId): boolean {
  return CLASS_SKILLS.mage.includes(id);
}

export function advLevel(a: AdventurerSave): number {
  return levelOf(a.xp).level;
}

/** 기본 스탯 = 8 + 배분 */
export function advBase(a: AdventurerSave): Stats {
  const out = zeroStats();
  for (const k of STAT_KEYS) out[k] = ADV_BASE_STAT + a.alloc[k];
  return out;
}

export function advPointsUsed(a: AdventurerSave): number {
  return STAT_KEYS.reduce((n, k) => n + a.alloc[k], 0);
}

export function advPointsLeft(a: AdventurerSave): number {
  return Math.max(0, advPoints(advLevel(a)) - advPointsUsed(a));
}

/** 스탯 하나에 더 넣을 수 있는 포인트 */
export function advStatRoom(a: AdventurerSave, k: StatKey): number {
  return Math.max(0, ADV_STAT_MAX - ADV_BASE_STAT - a.alloc[k]);
}

/** 포인트 배분 (draft: 스탯별로 더할 양). 남은 포인트·스탯 상한을 넘으면 null */
export function allocate(a: AdventurerSave, draft: Partial<Stats>): AdventurerSave | null {
  const alloc = { ...a.alloc };
  let used = 0;
  for (const k of STAT_KEYS) {
    const add = Math.max(0, Math.floor(draft[k] ?? 0));
    if (add > advStatRoom(a, k)) return null;
    alloc[k] += add;
    used += add;
  }
  if (used <= 0 || used > advPointsLeft(a)) return null;
  return { ...a, alloc };
}

/** 낀 퍽·스킬·주문을 해금·칸 수에 맞게 거른다 */
export function fixLoadoutRules(a: AdventurerSave): AdventurerSave {
  const lv = advLevel(a);
  const perks = uniq(a.perks.filter((id) => a.perksOpen.includes(id))).slice(0, perkSlots(lv));
  const skills = uniq(a.skills.filter((id) => a.skillsOpen.includes(id) && !isSpell(id))).slice(0, ADV_SKILL_SLOTS);
  const spells = uniq(a.spells.filter((id) => a.skillsOpen.includes(id) && isSpell(id))).slice(0, SCROLLBOOK_SLOTS);
  return { ...a, perks, skills, spells };
}

function uniq<T>(xs: readonly T[]): T[] {
  return xs.filter((x, i) => xs.indexOf(x) === i);
}

/** sim에 넘길 모험가 영웅 정보 */
export function advHeroOf(a: AdventurerSave, slot: number): AdvHero {
  const f = fixLoadoutRules(a);
  return { slot, portrait: a.portrait, name: a.name, level: advLevel(a), base: advBase(a), skills: [...f.skills], spells: [...f.spells], ...(a.mastery !== undefined ? { mastery: a.mastery } : {}) };
}

/** 새 모험가 (장비는 받는 쪽에서 아이템으로 만든다) */
export function newAdventurer(id: string, name: string, portrait: number, loadout: Partial<Record<EquipSlot, Item>>, family: ClassId = 'rogue'): AdventurerSave {
  return {
    id,
    name: cleanAdvName(name) || '이름 없는 모험가',
    portrait: cleanFace(portrait),
    xp: 0,
    alloc: zeroStats(),
    perksOpen: [],
    skillsOpen: [...ADV_BASIC_SKILLS],
    perks: [],
    skills: ['advStrike', 'advFirstAid'],
    spells: [],
    loadout,
    supplyReady: false,
    family,
  };
}

export function cleanAdvName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12).trim();
}

/** 서적을 읽는다. 이미 연 것이면 null (서적은 남긴다) */
export function readBook(a: AdventurerSave, item: Item): { next: AdventurerSave; title: string } | null {
  const b = bookOf(item);
  if (b === null) return null;
  if (b.kind === 'perk') {
    if (a.perksOpen.includes(b.id)) return null;
    return { next: { ...a, perksOpen: [...a.perksOpen, b.id] }, title: perkDef(b.id)?.name ?? b.id };
  }
  const sid = b.id as SkillId;
  if (a.skillsOpen.includes(sid)) return null;
  return { next: { ...a, skillsOpen: [...a.skillsOpen, sid] }, title: SKILLS[sid].name };
}

/** 저장본 검사 (모르는 값은 버린다) */
export function cleanAdventurers(raw: unknown, cleanLoadout: (v: unknown) => Partial<Record<EquipSlot, Item>>): AdventurerSlots {
  const out = emptyAdventurerSlots();
  if (!Array.isArray(raw)) return out;
  for (let i = 0; i < ADV_SLOTS; i++) {
    const v = raw[i] as Record<string, unknown> | null | undefined;
    if (typeof v !== 'object' || v === null) continue;
    const alloc = zeroStats();
    const ra = (typeof v.alloc === 'object' && v.alloc !== null ? v.alloc : {}) as Record<string, unknown>;
    for (const k of STAT_KEYS) {
      const n = ra[k];
      alloc[k] = typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(ADV_STAT_MAX - ADV_BASE_STAT, Math.floor(n))) : 0;
    }
    const strList = (x: unknown): string[] => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : []);
    const skillList = (x: unknown): SkillId[] => strList(x).filter((s): s is SkillId => Object.prototype.hasOwnProperty.call(SKILLS, s));
    const xp = typeof v.xp === 'number' && Number.isFinite(v.xp) ? Math.max(0, Math.min(10_000_000, Math.floor(v.xp))) : 0;
    let a: AdventurerSave = {
      id: typeof v.id === 'string' && v.id.length > 0 ? v.id.slice(0, 24) : `adv${i}`,
      name: cleanAdvName(v.name) || '이름 없는 모험가',
      portrait: cleanFace(v.portrait),
      xp,
      alloc,
      perksOpen: uniq(strList(v.perksOpen).filter((id) => perkDef(id) !== undefined)),
      // 기초 스킬은 늘 열려 있다. 기초 스킬이 생기기 전 저장본이면 일격·응급 처치를 빈 칸에 넣어 준다
      skillsOpen: uniq([...ADV_BASIC_SKILLS, ...skillList(v.skillsOpen)]),
      perks: strList(v.perks),
      skills: skillList(v.skills).length === 0 && !skillList(v.skillsOpen).some((s) => ADV_BASIC_SKILLS.includes(s)) ? ['advStrike', 'advFirstAid'] : skillList(v.skills),
      spells: skillList(v.spells),
      loadout: cleanLoadout(v.loadout),
      supplyReady: v.supplyReady === true,
      family: PLAYABLE_CLASSES.includes(v.family as ClassId) ? (v.family as ClassId) : 'rogue',
      dispatch: cleanDispatch(v.dispatch),
    };
    if (a.dispatch === undefined) delete a.dispatch;
    const mastery = cleanMastery(v.mastery, masteryPoints(levelOf(xp).level));
    if (mastery !== undefined) a.mastery = mastery;
    if (typeof v.masteryResets === 'number' && Number.isInteger(v.masteryResets) && v.masteryResets > 0) a.masteryResets = Math.min(9999, v.masteryResets);
    // 배분이 레벨 포인트를 넘으면(저장본 손상) 처음부터 다시 나누게 한다
    if (advPointsUsed(a) > advPoints(advLevel(a))) a = { ...a, alloc: zeroStats() };
    out[i] = fixLoadoutRules(a);
  }
  return out;
}

/** 스탯 이름 (화면용) */
export function statName(k: StatKey): string {
  return STAT_NAMES[k];
}

/** 파티원이 보낸 모험가 정보 검사 (v1.0, 방장에서). 스탯 8~25 · 배분 합 Lv 최대 포인트 이하 · 스킬 칸 수 */
export function cleanAdvHero(raw: unknown): AdvHero | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const v = raw as Record<string, unknown>;
  const rb = (typeof v.base === 'object' && v.base !== null ? v.base : {}) as Record<string, unknown>;
  const base = zeroStats();
  let used = 0;
  for (const k of STAT_KEYS) {
    const n = rb[k];
    base[k] = typeof n === 'number' && Number.isFinite(n) ? Math.max(ADV_BASE_STAT, Math.min(ADV_STAT_MAX, Math.floor(n))) : ADV_BASE_STAT;
    used += base[k] - ADV_BASE_STAT;
  }
  if (used > advPoints(MAX_ADV_LEVEL)) for (const k of STAT_KEYS) base[k] = ADV_BASE_STAT;
  const list = (x: unknown): SkillId[] => (Array.isArray(x) ? x.filter((s): s is SkillId => typeof s === 'string' && Object.prototype.hasOwnProperty.call(SKILLS, s)) : []);
  const skills = uniq(list(v.skills).filter((id) => !isSpell(id))).slice(0, ADV_SKILL_SLOTS);
  const spells = uniq(list(v.spells).filter((id) => isSpell(id))).slice(0, SCROLLBOOK_SLOTS);
  const slot = typeof v.slot === 'number' && Number.isInteger(v.slot) && v.slot >= 0 && v.slot < ADV_SLOTS ? v.slot : 0;
  const portrait = cleanFace(v.portrait);
  const level = typeof v.level === 'number' && Number.isInteger(v.level) ? Math.max(1, Math.min(MAX_ADV_LEVEL, v.level)) : undefined;
  const mastery = cleanMastery(v.mastery, masteryPoints(level ?? 1));
  return { slot, portrait, name: cleanAdvName(v.name) || '모험가', ...(level !== undefined ? { level } : {}), base, skills, spells, ...(mastery !== undefined ? { mastery } : {}) };
}

/** 모험가 최고 레벨 (배분 포인트 상한 계산용) */
const MAX_ADV_LEVEL = MASTERY_MAX_LEVEL;
