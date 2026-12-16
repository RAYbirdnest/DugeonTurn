// 결투장 (비동기 고스트): 상대가 올려 둔 결투 카드(직업·장비·점수)로 고스트를 만들어 싸운다.
// 내 장비로 싸우고 소모품은 없다. 아이템을 잃거나 얻지 않고, 결투 점수(엘로)와 전적만 바뀐다.
// 점수는 지금은 클라이언트가 계산한다 (서버 검증은 Cloud Functions 도입 후).
import type { DuelRecord } from './profile';
import { CLASSES, PLAYABLE_CLASSES, SKILLS, WEAPONS, type ClassId, type MonsterDef, type MonsterSkillDef } from './sim/data';
import { createGame } from './sim/sim';
import type { EquipSlot, Item } from './sim/types';

export interface DuelCard {
  uid: string;
  name: string;
  classId: ClassId;
  loadout: Partial<Record<EquipSlot, Item>>;
  rating: number;
  wins: number;
  losses: number;
  /** 올린 시각 (ms) */
  at: number;
}

/** 카드의 장비로 계산한 능력치 요약 (목록 표시용) */
export interface CardStats {
  hp: number;
  armorPct: number;
  equipCost: number;
  weapon: string;
}

function heroOf(card: Pick<DuelCard, 'classId' | 'loadout'>): ReturnType<typeof createGame>['hero'] {
  const classId = PLAYABLE_CLASSES.includes(card.classId) ? card.classId : 'warrior';
  return createGame({ seed: 7, classId, lobby: true, loadout: card.loadout }).hero;
}

const statCache = new Map<string, CardStats>();
const statRefCache = new WeakMap<object, Map<ClassId, CardStats>>();

export function cardStats(card: Pick<DuelCard, 'classId' | 'loadout'>): CardStats {
  const byCls = statRefCache.get(card.loadout);
  const fast = byCls?.get(card.classId);
  if (fast !== undefined) return fast;
  const key = JSON.stringify([card.classId, card.loadout]);
  let st = statCache.get(key);
  if (st === undefined) {
    const h = heroOf(card);
    st = { hp: h.maxHp, armorPct: h.gear.armorPct, equipCost: h.gear.equipCost, weapon: WEAPONS[h.weapons[0]].name };
    if (statCache.size > 200) statCache.clear();
    statCache.set(key, st);
  }
  if (byCls !== undefined) {
    byCls.set(card.classId, st);
  } else {
    statRefCache.set(card.loadout, new Map([[card.classId, st]]));
  }
  return st;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * 고스트 정의: 상대 체력·장비 코스트·방어도·무기 피해로 만든다.
 * 장비 코스트가 높을수록 받아치기 어렵고(난이도), 방어도가 높을수록 내 공격을 잘 막는다(방어 숙련).
 */
export function rivalDef(card: DuelCard): MonsterDef {
  const h = heroOf(card);
  const cls = CLASSES[PLAYABLE_CLASSES.includes(card.classId) ? card.classId : 'warrior'];
  const main = WEAPONS[h.weapons[0]];
  const sub = WEAPONS[h.weapons[1]];
  const dmg = Math.max(main.damage + h.gear.atkMain, sub.damage + h.gear.atkSub);
  const pBonus = main.dmgType === 'magic' ? h.derived.magicPowerPct : h.derived.powerPct;
  const pow = (k: number): number => Math.max(4, Math.round((dmg * k * (100 + pBonus)) / 100));
  const skills: MonsterSkillDef[] = [
    { name: SKILLS[cls.classSkill].name, check: 'parry', castTicks: 18, damage: pow(1.7), cd: 100, minRange: 1, maxRange: 1, beats: 1 },
    { name: SKILLS[main.skill].name, check: 'multi', castTicks: 16, damage: pow(1.5), cd: 120, minRange: 1, maxRange: 1, beats: 3 },
    { name: '빈틈 찌르기', check: 'swap', castTicks: 12, damage: pow(1.1), cd: 80, minRange: 1, maxRange: 1, beats: 1 },
    { name: '휩쓸기', check: 'swipe', castTicks: 14, damage: pow(1.3), cd: 110, minRange: 1, maxRange: 1, beats: 1 },
  ];
  return {
    name: `${card.name}의 고스트`,
    xp: 0,
    glyph: card.name.slice(0, 1) || '혼',
    color: cls.color,
    hp: Math.round(h.maxHp * 1.1),
    poise: 40 + Math.round(h.maxHp * 0.25),
    atk: pow(0.6),
    minRange: 1,
    maxRange: 1,
    combatFill: clamp(Math.round(h.derived.combatFill * 0.85), 28, 48),
    moveFill: 250,
    guardPct: clamp(8 + Math.round(h.gear.armorPct / 3), 8, 35),
    difficulty: clamp(10 + Math.round(h.gear.equipCost / 2), 10, 70),
    supportDamage: pow(0.4),
    traits: ['고스트', cls.name, `장비 코스트 ${h.gear.equipCost}`],
    boss: true,
    skills,
  };
}

/** 엘로 점수 변화 (상대 점수는 바뀌지 않는다: 비동기 결투) */
export function ratingDelta(mine: number, theirs: number, won: boolean): number {
  const expected = 1 / (1 + 10 ** ((theirs - mine) / 400));
  return Math.round(24 * ((won ? 1 : 0) - expected));
}

export function applyResult(rec: DuelRecord, theirs: number, won: boolean): { rec: DuelRecord; delta: number } {
  const delta = ratingDelta(rec.rating, theirs, won);
  return {
    rec: { rating: Math.max(0, rec.rating + delta), wins: rec.wins + (won ? 1 : 0), losses: rec.losses + (won ? 0 : 1) },
    delta,
  };
}
