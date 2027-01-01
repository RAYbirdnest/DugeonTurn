// 투기장 검투사와 빌린 장비 (v7.2). 검투사는 낮은 순위부터 차례로 겨룬다. 사람마다 버릇(되풀이하는 순서)이 있다.
import type { ArenaId } from './sim/arenas';
import { ADV_BASE_STAT, ADV_STAT_MAX, advPoints, CLASS_SKILLS, type ClassId, type SkillId } from './sim/data';
import { advStarterKit } from './adventurer';
import type { Fighter } from './sim/duel';
import type { Habit } from './sim/duelAi';
import { isPlayableBase, ITEM_BASES, makeItem, rollItemOf } from './sim/items';
import type { StatKey, Stats } from './sim/stats';
import type { AdvHero, EquipSlot, Item, Rarity } from './sim/types';

export interface Duelist {
  name: string;
  title: string;
  family: ClassId;
  portrait: number;
  level: number;
  rarity: Rarity;
  /** 지켜보면 알 수 있는 버릇 */
  hint: string;
  /** 싸우기 전 한마디 */
  line: string;
  habit: Habit;
  /** 주는 피해 % */
  power: number;
  /** 이 검투사와 싸우는 경기장 */
  arena: ArenaId;
}

export const DUELISTS: readonly Duelist[] = [
  { name: '덴', title: '견습 검투사', family: 'warrior', portrait: 0, level: 1, rarity: 'plain', hint: '두 번 치고 나면 꼭 막는다', line: '이, 이번에는 정말 이길 겁니다!', habit: { loop: ['attack', 'attack', 'guard'], keepPct: 90, readPct: 0, perfect: 0, great: 15 }, power: 70, arena: 'pillars' },
  { name: '모라', title: '뒷골목의 칼', family: 'rogue', portrait: 1, level: 4, rarity: 'plain', hint: '먼저 막고 나서 두 번 찌른다', line: '천천히 해. 네가 지치는 걸 보고 싶거든.', habit: { loop: ['guard', 'attack', 'attack'], keepPct: 85, readPct: 5, perfect: 5, great: 30 }, power: 85, arena: 'stones' },
  { name: '하겐', title: '술통 부수는 자', family: 'barbarian', portrait: 2, level: 7, rarity: 'plain', hint: '좀처럼 막지 않고 몰아친다', line: '막는 건 겁쟁이나 하는 짓이다!', habit: { loop: ['attack', 'skill', 'attack', 'attack', 'kick'], keepPct: 85, readPct: 5, perfect: 0, great: 10 }, power: 88, arena: 'spikes' },
  { name: '시르', title: '바람 읽는 사수', family: 'ranger', portrait: 7, level: 7, rarity: 'common', hint: '쏘고 나면 자리를 옮긴다', line: '한 걸음만 더 와 봐.', habit: { loop: ['attack', 'move', 'skill', 'move'], keepPct: 80, readPct: 15, perfect: 10, great: 35 }, power: 100, arena: 'pillars' },
  { name: '오벨', title: '재가 된 학자', family: 'mage', portrait: 3, level: 7, rarity: 'common', hint: '주문을 쓴 다음에는 몸을 사린다', line: '자네의 움직임은 이미 책에 적혀 있네.', habit: { loop: ['skill', 'guard', 'skill', 'attack'], keepPct: 85, readPct: 10, perfect: 5, great: 30 }, power: 92, arena: 'fires' },
  { name: '카르단', title: '무너지지 않는 벽', family: 'warrior', portrait: 4, level: 20, rarity: 'rare', hint: '두 번 막고 나서 걷어찬다', line: '칠 테면 쳐 보아라.', habit: { loop: ['guard', 'guard', 'kick', 'skill'], keepPct: 65, readPct: 40, perfect: 30, great: 45 }, power: 98, arena: 'pits' },
  { name: '베사', title: '북쪽의 늑대', family: 'barbarian', portrait: 5, level: 25, rarity: 'rare', hint: '같은 것을 거듭하면 바로 읽는다', line: '네 숨소리만 들어도 다음 수를 안다.', habit: { loop: ['attack', 'kick', 'skill', 'guard'], keepPct: 45, readPct: 60, perfect: 25, great: 50 }, power: 108, arena: 'spikes' },
  { name: '이름 없는 챔피언', title: '투기장의 주인', family: 'rogue', portrait: 6, level: 30, rarity: 'legendary', hint: '버릇이 거의 없다. 나를 읽는 쪽은 상대다', line: '…', habit: { loop: ['attack', 'guard', 'skill', 'move', 'kick'], keepPct: 30, readPct: 65, perfect: 45, great: 45 }, power: 104, arena: 'fires' },
];

const MAIN: Readonly<Record<string, readonly [string, string | null]>> = { warrior: ['longsword', 'kiteShield'], barbarian: ['greataxe', null], rogue: ['dagger', 'dagger'], ranger: ['shortbow', null], mage: ['staff', null] };
const GROW: Readonly<Record<string, readonly [StatKey, StatKey]>> = { warrior: ['str', 'vit'], barbarian: ['str', 'vit'], rogue: ['dex', 'agi'], ranger: ['dex', 'agi'], mage: ['int', 'wil'] };
const PICKS: Readonly<Record<string, readonly SkillId[]>> = {
  warrior: ['crushingBlow', 'shieldCharge', 'sweep', 'judgment'],
  barbarian: ['savageStrike', 'leapSmash', 'axWhirl', 'decapitate'],
  rogue: ['shadowStab', 'poisonDart', 'throatCut', 'deathDance'],
  ranger: ['rapidFire', 'snareArrow', 'backstepShot', 'piercingSnipe'],
  mage: ['fireball', 'frostNova', 'thunderbolt', 'arcaneShield'],
};

/** 정해진 레벨과 등급의 싸움꾼. 씨앗이 같으면 늘 같은 장비다 */
export function makeFighter(o: { name: string; family: ClassId; portrait: number; level: number; rarity: Rarity; seed: number; hint?: string }): Fighter {
  const ctx = { lootRng: (o.seed * 77 + 5) >>> 0, nextItemId: 1, phaseIdx: 1, difficulty: 'normal' as const };
  const loadout: Partial<Record<EquipSlot, Item>> = {};
  if (o.rarity === 'plain') for (const [slot, base] of Object.entries(advStarterKit(o.family).equip)) loadout[slot as EquipSlot] = makeItem(ctx, base, 'plain');
  const [main, sub] = MAIN[o.family];
  const roll = (ids: readonly string[]): Item => (o.rarity === 'plain' ? makeItem(ctx, ids[0], 'plain') : rollItemOf(ctx, ids, o.rarity));
  loadout.main = roll([main]);
  if (sub !== null) loadout.sub = roll([sub]);
  if (o.rarity !== 'plain') {
    for (const slot of ['head', 'chest', 'legs', 'feet', 'hands', 'cloak'] as const) {
      const ids = Object.keys(ITEM_BASES).filter((id) => {
        const b = ITEM_BASES[id];
        return b.slot === slot && isPlayableBase(b) && (b.classes === null || b.classes.includes(o.family)) && !/plate/i.test(id);
      });
      if (ids.length > 0) loadout[slot] = rollItemOf(ctx, ids, o.rarity);
    }
  }
  const base = { agi: ADV_BASE_STAT, det: ADV_BASE_STAT, dex: ADV_BASE_STAT, str: ADV_BASE_STAT, int: ADV_BASE_STAT, vit: ADV_BASE_STAT, wil: ADV_BASE_STAT } as Stats;
  const [a, b] = GROW[o.family];
  for (let k = 0; k < advPoints(o.level); k++) {
    const key = k % 2 === 0 ? a : b;
    if (base[key] < ADV_STAT_MAX) base[key]++;
  }
  const mine = PICKS[o.family].slice(0, o.level >= 20 ? 4 : o.level >= 8 ? 3 : 1);
  const adv: AdvHero = {
    slot: 0,
    portrait: o.portrait,
    name: o.name,
    base,
    skills: o.family === 'mage' ? ['advFirstAid'] : o.level < 5 ? ['advStrike'] : [...mine],
    spells: o.family === 'mage' ? (o.level >= 8 ? [...mine] : CLASS_SKILLS.mage.slice(0, 1)) : [],
  };
  return { name: o.name, classId: o.family, portrait: o.portrait, adv, perks: [], loadout, ...(o.hint !== undefined ? { hint: o.hint } : {}) };
}

export const duelistFighter = (i: number): Fighter => {
  const q = DUELISTS[i];
  return { ...makeFighter({ name: q.name, family: q.family, portrait: q.portrait, level: q.level, rarity: q.rarity, seed: 900 + i, hint: q.hint }), power: q.power, title: q.title };
};

/** 같은 조건 겨루기: 모두 Lv 12 · 같은 등급의 장비 */
export const evenFighter = (name: string, family: ClassId, portrait: number): Fighter => makeFighter({ name, family, portrait, level: 12, rarity: 'uncommon', seed: 41 });
