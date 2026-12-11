// 장비와 드랍. 등급(커먼~유니크) · 랜덤 옵션 · 가방 칸과 무게.
// 일반 난이도 기준이라 네임드 유니크와 유물은 아직 없다.
import {
  BAG_FREE_WEIGHT,
  BAG_SLOTS,
  BAG_WEIGHT_PENALTY_MAX,
  BAG_WEIGHT_PENALTY_PER,
  CHEST_POTION_PCT,
  MONSTER_DROP_PCT,
} from './constants';
import type { ClassId } from './data';
import { rngNext } from './rng';
import type { Chest, EventType, GameState, Item, ItemOption, Monster, OptionKey, Rarity } from './types';
import { pct } from './util';

export type Material = 'cloth' | 'leather' | 'plate';
export type SlotKind = 'head' | 'chest' | 'legs' | 'feet' | 'hands' | 'cloak' | 'ring' | 'neck' | 'weapon';

export const SLOT_LABEL: Record<SlotKind, string> = {
  head: '머리',
  chest: '가슴',
  legs: '다리',
  feet: '신발',
  hands: '손',
  cloak: '망토',
  ring: '반지',
  neck: '목걸이',
  weapon: '무기',
};

export const MATERIAL_LABEL: Record<Material, string> = { cloth: '천', leather: '가죽', plate: '판금' };

export interface ItemBase {
  name: string;
  slot: SlotKind;
  material: Material | null;
  /** 가방 무게 */
  weight: number;
  /** 기본 가치(골드) */
  value: number;
  armor: number;
  damage: number;
  /** 착용 가능 직업 (null이면 전 직업) */
  classes: readonly ClassId[] | null;
}

const PLATE_CLASSES: readonly ClassId[] = ['warrior'];

export const ITEM_BASES: Record<string, ItemBase> = {
  hood: { name: '천 두건', slot: 'head', material: 'cloth', weight: 1, value: 8, armor: 1, damage: 0, classes: null },
  leatherCap: { name: '가죽 모자', slot: 'head', material: 'leather', weight: 2, value: 12, armor: 3, damage: 0, classes: null },
  plateHelm: { name: '판금 투구', slot: 'head', material: 'plate', weight: 4, value: 20, armor: 6, damage: 0, classes: PLATE_CLASSES },
  robe: { name: '천 로브', slot: 'chest', material: 'cloth', weight: 2, value: 12, armor: 2, damage: 0, classes: null },
  leatherArmor: { name: '가죽 갑옷', slot: 'chest', material: 'leather', weight: 3, value: 18, armor: 5, damage: 0, classes: null },
  plateCuirass: { name: '판금 흉갑', slot: 'chest', material: 'plate', weight: 6, value: 30, armor: 10, damage: 0, classes: PLATE_CLASSES },
  clothPants: { name: '천 바지', slot: 'legs', material: 'cloth', weight: 1, value: 8, armor: 1, damage: 0, classes: null },
  leatherPants: { name: '가죽 바지', slot: 'legs', material: 'leather', weight: 2, value: 12, armor: 3, damage: 0, classes: null },
  plateGreaves: { name: '판금 각반', slot: 'legs', material: 'plate', weight: 4, value: 20, armor: 6, damage: 0, classes: PLATE_CLASSES },
  clothShoes: { name: '천 신발', slot: 'feet', material: 'cloth', weight: 1, value: 6, armor: 1, damage: 0, classes: null },
  leatherBoots: { name: '가죽 장화', slot: 'feet', material: 'leather', weight: 2, value: 10, armor: 2, damage: 0, classes: null },
  plateSabatons: { name: '판금 철화', slot: 'feet', material: 'plate', weight: 3, value: 16, armor: 4, damage: 0, classes: PLATE_CLASSES },
  clothGloves: { name: '천 장갑', slot: 'hands', material: 'cloth', weight: 1, value: 6, armor: 1, damage: 0, classes: null },
  leatherGloves: { name: '가죽 장갑', slot: 'hands', material: 'leather', weight: 1, value: 10, armor: 2, damage: 0, classes: null },
  gauntlets: { name: '판금 건틀릿', slot: 'hands', material: 'plate', weight: 3, value: 16, armor: 4, damage: 0, classes: PLATE_CLASSES },
  travelCloak: { name: '여행자 망토', slot: 'cloak', material: 'cloth', weight: 1, value: 10, armor: 1, damage: 0, classes: null },
  copperRing: { name: '구리 반지', slot: 'ring', material: null, weight: 0, value: 14, armor: 0, damage: 0, classes: null },
  silverRing: { name: '은 반지', slot: 'ring', material: null, weight: 0, value: 22, armor: 0, damage: 0, classes: null },
  boneNecklace: { name: '뼈 목걸이', slot: 'neck', material: null, weight: 0, value: 18, armor: 0, damage: 0, classes: null },
  longsword: { name: '한손검', slot: 'weapon', material: null, weight: 3, value: 20, armor: 0, damage: 14, classes: ['warrior'] },
  roundShield: { name: '원형 방패', slot: 'weapon', material: null, weight: 4, value: 16, armor: 0, damage: 7, classes: ['warrior'] },
  shortbow: { name: '단궁', slot: 'weapon', material: null, weight: 2, value: 20, armor: 0, damage: 12, classes: ['ranger'] },
  shortsword: { name: '숏소드', slot: 'weapon', material: null, weight: 2, value: 14, armor: 0, damage: 10, classes: ['warrior', 'ranger'] },
};

const ITEM_BASE_IDS: readonly string[] = Object.keys(ITEM_BASES);

export const RARITIES: readonly Rarity[] = ['common', 'uncommon', 'rare', 'unique'];
export const RARITY_LABEL: Record<Rarity, string> = { common: '커먼', uncommon: '언커먼', rare: '레어', unique: '유니크' };
export const RARITY_COLOR: Record<Rarity, string> = { common: '#c8c8c8', uncommon: '#5fd16a', rare: '#5aa0ff', unique: '#ffb347' };
const RARITY_VALUE_MULT: Record<Rarity, number> = { common: 1, uncommon: 2, rare: 4, unique: 10 };
/** 등급별 랜덤 옵션 수 [최소, 최대]. 최대 5개 규칙 안에서 유니크는 3~4 + 유니크 전용 스탯 1 */
const OPTION_COUNT: Record<Rarity, readonly [number, number]> = { common: [0, 1], uncommon: [1, 2], rare: [2, 3], unique: [3, 4] };

const NORMAL_OPTIONS: readonly OptionKey[] = ['agi', 'det', 'dex', 'str', 'int', 'vit', 'wil', 'hp', 'power', 'cdr'];
const UNIQUE_OPTIONS: readonly OptionKey[] = ['judge', 'counter', 'retreat'];

const OPTION_NAME: Record<OptionKey, string> = {
  agi: '민첩',
  det: '탐지력',
  dex: '재주',
  str: '힘',
  int: '지능',
  vit: '활력',
  wil: '의지',
  hp: '최대 체력',
  power: '물리 피해',
  cdr: '쿨타임 감소',
  judge: '판정 창',
  counter: '반격 피해',
  retreat: '후퇴 확률',
};

export function optionText(o: ItemOption): string {
  const unit = o.key === 'power' || o.key === 'cdr' || o.key === 'counter' ? '%' : o.key === 'judge' ? 'ms' : o.key === 'retreat' ? '%p' : '';
  return `${OPTION_NAME[o.key]} +${o.value}${unit}`;
}

export function itemBase(item: Item): ItemBase {
  return ITEM_BASES[item.baseId];
}

export function itemTitle(item: Item): string {
  return `[${RARITY_LABEL[item.rarity]}] ${itemBase(item).name}`;
}

export function itemValue(item: Item): number {
  return itemBase(item).value * RARITY_VALUE_MULT[item.rarity];
}

/** 기본 정보 한 줄 + 옵션 줄들 */
export function itemLines(item: Item): string[] {
  const b = itemBase(item);
  const head = [SLOT_LABEL[b.slot]];
  if (b.material !== null) head.push(MATERIAL_LABEL[b.material]);
  if (b.armor > 0) head.push(`방어도 ${b.armor}`);
  if (b.damage > 0) head.push(`피해 ${b.damage}`);
  head.push(`무게 ${b.weight}`);
  const lines = [head.join(' · ')];
  for (const o of item.options) lines.push(optionText(o));
  if (item.unique !== null) lines.push(`★ ${optionText(item.unique)}`);
  return lines;
}

// ---- 가방 ------------------------------------------------------------------

export function bagWeight(state: GameState): number {
  let w = 0;
  for (const it of state.bag) w += itemBase(it).weight;
  return w;
}

export function weightPenaltyPct(weight: number): number {
  return Math.min(BAG_WEIGHT_PENALTY_MAX, Math.max(0, weight - BAG_FREE_WEIGHT) * BAG_WEIGHT_PENALTY_PER);
}

/** 가방 무게를 반영한 맵 이동 게이지 충전량 */
export function effectiveMoveFill(state: GameState): number {
  return Math.max(1, pct(state.hero.derived.moveFill, 100 - weightPenaltyPct(bagWeight(state))));
}

export function bagValue(state: GameState): number {
  let v = 0;
  for (const it of state.bag) v += itemValue(it);
  return v;
}

// ---- 드랍 ------------------------------------------------------------------

function lootRandom(state: GameState): number {
  const holder = { rng: state.lootRng };
  const v = rngNext(holder);
  state.lootRng = holder.rng;
  return v;
}

function lootInt(state: GameState, lo: number, hi: number): number {
  return lo + Math.floor(lootRandom(state) * (hi - lo + 1));
}

/** 일반 난이도: 커먼 55 / 언커먼 28 / 레어 13 / 유니크 4 (%). 페이즈가 오를수록 레어·유니크가 2%p씩 늘어난다 */
function rollRarity(state: GameState, floor: Rarity): Rarity {
  const r = lootInt(state, 0, 99);
  const shift = state.phaseIdx * 2;
  const unique = 4 + shift;
  const rare = 13 + shift;
  const uncommon = 28;
  let rarity: Rarity = r < unique ? 'unique' : r < unique + rare ? 'rare' : r < unique + rare + uncommon ? 'uncommon' : 'common';
  if (RARITIES.indexOf(rarity) < RARITIES.indexOf(floor)) rarity = floor;
  return rarity;
}

function optionValue(state: GameState, key: OptionKey, tier: number): number {
  switch (key) {
    case 'hp':
      return lootInt(state, 4 + 3 * tier, 8 + 5 * tier);
    case 'power':
      return lootInt(state, 1 + tier, 3 + 2 * tier);
    case 'cdr':
      return lootInt(state, 1, 2 + tier);
    case 'judge':
      return lootInt(state, 10, 20);
    case 'counter':
      return lootInt(state, 10, 25);
    case 'retreat':
      return lootInt(state, 5, 12);
    default:
      return lootInt(state, 1 + tier, 2 + 2 * tier);
  }
}

export function rollItem(state: GameState, floor: Rarity = 'common'): Item {
  const rarity = rollRarity(state, floor);
  const tier = RARITIES.indexOf(rarity);
  const baseId = ITEM_BASE_IDS[lootInt(state, 0, ITEM_BASE_IDS.length - 1)];
  const [lo, hi] = OPTION_COUNT[rarity];
  const count = lootInt(state, lo, hi);
  const pool = [...NORMAL_OPTIONS];
  const options: ItemOption[] = [];
  for (let i = 0; i < count && pool.length > 0; i++) {
    const key = pool.splice(lootInt(state, 0, pool.length - 1), 1)[0];
    options.push({ key, value: optionValue(state, key, tier) });
  }
  let unique: ItemOption | null = null;
  if (rarity === 'unique') {
    const key = UNIQUE_OPTIONS[lootInt(state, 0, UNIQUE_OPTIONS.length - 1)];
    unique = { key, value: optionValue(state, key, tier) };
  }
  return { id: state.nextItemId++, baseId, rarity, options, unique };
}

function log(state: GameState, type: EventType, text: string): void {
  state.events.push({ type, text });
}

/** 가방에 넣는다. 칸이 없으면 버린다 */
export function addLoot(state: GameState, item: Item): void {
  if (state.bag.length >= BAG_SLOTS) {
    log(state, 'loot', `가방이 가득 차서 버렸다: ${itemTitle(item)}`);
    return;
  }
  state.bag.push(item);
  log(state, 'loot', `획득: ${itemTitle(item)}`);
}

export function openChest(state: GameState, chest: Chest): void {
  if (chest.opened) return;
  chest.opened = true;
  log(state, 'loot', '상자를 열었다');
  const n = lootInt(state, 1, 2);
  for (let i = 0; i < n; i++) addLoot(state, rollItem(state));
  if (lootInt(state, 0, 99) < CHEST_POTION_PCT) {
    state.hero.items.potion++;
    log(state, 'loot', '획득: 회복 물약');
  }
}

export function monsterDrop(state: GameState, m: Monster): void {
  if (m.kind === 'stalker') {
    addLoot(state, rollItem(state, 'rare'));
    addLoot(state, rollItem(state, 'rare'));
    return;
  }
  if (lootInt(state, 0, 99) < MONSTER_DROP_PCT) addLoot(state, rollItem(state));
}
