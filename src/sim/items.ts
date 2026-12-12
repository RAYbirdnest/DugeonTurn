// 아이템 베이스와 드랍. 등급(커먼~유니크) · 랜덤 옵션 · 칸 크기.
// 일반 난이도 기준이라 네임드 유니크와 유물은 아직 없다. 무게 시스템은 없다.
// 소모품(회복 물약·손도끼)도 칸을 차지하는 아이템이고, 같은 종류끼리 3개까지 겹쳐 쌓인다.
import { BAG_DIMS, CHEST_ITEM_MAX, CHEST_ITEM_MIN, CHEST_POTION_PCT, MONSTER_DROP_PCT } from './constants';
import { PLAYABLE_CLASSES, type ClassId, type Difficulty, type NamedLoot } from './data';
import { defOf } from './monsters';
import { rngNext } from './rng';
import type { Container, GameState, Item, ItemOption, Monster, OptionKey, Rarity } from './types';

export type Material = 'cloth' | 'leather' | 'plate';
export type SlotKind = 'head' | 'chest' | 'legs' | 'feet' | 'hands' | 'cloak' | 'ring' | 'neck' | 'bag' | 'weapon' | 'valuable' | 'consumable';

export const SLOT_LABEL: Record<SlotKind, string> = {
  head: '머리',
  chest: '가슴',
  legs: '다리',
  feet: '신발',
  hands: '손',
  cloak: '망토',
  ring: '반지',
  neck: '목걸이',
  bag: '가방',
  weapon: '무기',
  valuable: '보물',
  consumable: '소모품',
};

export const MATERIAL_LABEL: Record<Material, string> = { cloth: '천', leather: '가죽', plate: '판금' };
/** 장비 착용 코스트 (부위당) */
export const MATERIAL_COST: Record<Material, number> = { cloth: 1, leather: 3, plate: 6 };

export interface ItemBase {
  name: string;
  /** 칸 인벤토리에서 표시할 짧은 이름 */
  short: string;
  slot: SlotKind;
  material: Material | null;
  /** 차지하는 칸 (가로 × 세로) */
  w: number;
  h: number;
  /** 기본 가치(골드) */
  value: number;
  armor: number;
  damage: number;
  /** 착용(소모품은 사용) 가능 직업 (null이면 전 직업) */
  classes: readonly ClassId[] | null;
  /** 한 칸에 겹쳐 쌓을 수 있는 최대 개수 (소모품 3, 나머지 1) */
  stack: number;
  /** 소모품 설명 */
  desc: string;
}

const PLATE: readonly ClassId[] = ['warrior', 'barbarian'];

function eq(name: string, short: string, slot: SlotKind, material: Material | null, w: number, h: number, value: number, armor: number, classes: readonly ClassId[] | null = null): ItemBase {
  return { name, short, slot, material, w, h, value, armor, damage: 0, classes, stack: 1, desc: '' };
}

function weapon(name: string, short: string, w: number, h: number, value: number, damage: number, classes: readonly ClassId[]): ItemBase {
  return { name, short, slot: 'weapon', material: null, w, h, value, armor: 0, damage, classes, stack: 1, desc: '' };
}

function valuable(name: string, short: string, w: number, h: number, value: number): ItemBase {
  return { name, short, slot: 'valuable', material: null, w, h, value, armor: 0, damage: 0, classes: null, stack: 1, desc: '' };
}

/** 소모품: 1×1, 3개까지 겹침. classes는 사용할 수 있는 직업 */
function consumable(name: string, short: string, value: number, desc: string, classes: readonly ClassId[] | null = null): ItemBase {
  return { name, short, slot: 'consumable', material: null, w: 1, h: 1, value, armor: 0, damage: 0, classes, stack: CONSUMABLE_STACK, desc };
}

/** 소모품 한 칸에 쌓이는 최대 개수 */
export const CONSUMABLE_STACK = 3;

export const ITEM_BASES: Record<string, ItemBase> = {
  hood: eq('천 두건', '두건', 'head', 'cloth', 2, 2, 8, 1),
  leatherCap: eq('가죽 모자', '가죽모자', 'head', 'leather', 2, 2, 12, 3),
  plateHelm: eq('판금 투구', '투구', 'head', 'plate', 2, 2, 20, 6, PLATE),
  robe: eq('천 로브', '로브', 'chest', 'cloth', 2, 3, 12, 2),
  leatherArmor: eq('가죽 갑옷', '가죽갑옷', 'chest', 'leather', 2, 3, 18, 5),
  plateCuirass: eq('판금 흉갑', '흉갑', 'chest', 'plate', 2, 3, 30, 10, PLATE),
  clothPants: eq('천 바지', '천바지', 'legs', 'cloth', 2, 2, 8, 1),
  leatherPants: eq('가죽 바지', '가죽바지', 'legs', 'leather', 2, 2, 12, 3),
  plateGreaves: eq('판금 각반', '각반', 'legs', 'plate', 2, 2, 20, 6, PLATE),
  clothShoes: eq('천 신발', '천신발', 'feet', 'cloth', 2, 2, 6, 1),
  leatherBoots: eq('가죽 장화', '장화', 'feet', 'leather', 2, 2, 10, 2),
  plateSabatons: eq('판금 철화', '철화', 'feet', 'plate', 2, 2, 16, 4, PLATE),
  clothGloves: eq('천 장갑', '천장갑', 'hands', 'cloth', 2, 2, 6, 1),
  leatherGloves: eq('가죽 장갑', '가죽장갑', 'hands', 'leather', 2, 2, 10, 2),
  gauntlets: eq('판금 건틀릿', '건틀릿', 'hands', 'plate', 2, 2, 16, 4, PLATE),
  travelCloak: eq('여행자 망토', '망토', 'cloak', 'cloth', 2, 2, 10, 1),
  copperRing: eq('구리 반지', '구리반지', 'ring', null, 1, 1, 14, 0),
  silverRing: eq('은 반지', '은반지', 'ring', null, 1, 1, 22, 0),
  boneNecklace: eq('뼈 목걸이', '목걸이', 'neck', null, 1, 1, 18, 0),
  // 가방: 장비 가방 칸에 끼우면 등급에 따라 가방이 커진다 (능력치·랜덤 옵션 없음)
  backpack: eq('모험가 배낭', '배낭', 'bag', null, 2, 2, 15, 0),
  longsword: weapon('한손검', '한손검', 1, 3, 20, 14, ['warrior']),
  roundShield: weapon('원형 방패', '방패', 2, 2, 16, 7, ['warrior']),
  shortbow: weapon('단궁', '단궁', 2, 3, 20, 12, ['ranger']),
  shortsword: weapon('숏소드', '숏소드', 1, 2, 14, 10, ['warrior', 'ranger', 'rogue']),
  greataxe: weapon('양손 전투도끼', '전투도끼', 2, 4, 26, 20, ['barbarian']),
  handaxe: weapon('한손 도끼', '한손도끼', 1, 3, 18, 13, ['barbarian']),
  dagger: weapon('단검', '단검', 1, 2, 14, 10, ['rogue']),
  goldCoins: valuable('금화 주머니', '금화', 1, 1, 25),
  ruby: valuable('루비', '루비', 1, 1, 40),
  silverGoblet: valuable('은 잔', '은잔', 1, 2, 35),
  ancientScroll: valuable('고대 두루마리', '두루마리', 1, 2, 50),
  goldIdol: valuable('황금 우상', '우상', 2, 2, 120),
  potion: consumable('회복 물약', '물약', 10, '체력 35% 회복 · 탐험·전투 중 사용 (1번 키)'),
  axe: consumable('작은 손도끼', '손도끼', 6, '던져서 피해 12 · 전사·바바리안 사용 (2번 키)', ['warrior', 'barbarian']),
  star: consumable('투척 표창', '표창', 6, '던져서 피해 9 · 체간 피해 큼 · 도적만 사용 (2번 키)', ['rogue']),
  key: consumable('녹슨 열쇠', '열쇠', 60, '잠긴 방의 문으로 걸어가면 열린다 (1개 소모) · 드물게 엘리트·네임드·보스·상자에서'),
};

/** 던지는 소모품의 피해와 체간 피해 */
export const THROW_STATS: Readonly<Partial<Record<string, { damage: number; poise: number }>>> = {
  axe: { damage: 12, poise: 10 },
  star: { damage: 9, poise: 18 },
};

const ITEM_BASE_IDS: readonly string[] = Object.keys(ITEM_BASES);
/** 지금 고를 수 있는 직업 중 하나라도 쓸 수 있는 아이템인지 (임시로 뺀 직업 전용 장비는 나오지 않게) */
export function isPlayableBase(b: ItemBase): boolean {
  return b.classes === null || b.classes.some((c) => PLAYABLE_CLASSES.includes(c));
}

/** 무작위 드랍 후보 (소모품은 따로 나온다) */
const DROP_IDS: readonly string[] = ITEM_BASE_IDS.filter((id) => ITEM_BASES[id].slot !== 'consumable' && isPlayableBase(ITEM_BASES[id]));
const VALUABLE_IDS: readonly string[] = DROP_IDS.filter((id) => ITEM_BASES[id].slot === 'valuable');
const EQUIP_IDS: readonly string[] = DROP_IDS.filter((id) => ITEM_BASES[id].slot !== 'valuable');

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

export function isConsumable(item: Item): boolean {
  return itemBase(item).slot === 'consumable';
}

/** 겹쳐 있는 개수 (소모품이 아니면 1) */
export function stackCount(item: Item): number {
  return item.count ?? 1;
}

/** 이 칸에 더 쌓을 수 있는 개수 */
export function stackRoom(item: Item): number {
  return Math.max(0, itemBase(item).stack - stackCount(item));
}

/** 같은 소모품끼리 합칠 수 있는지 */
export function canStack(a: Item, b: Item): boolean {
  return a !== b && a.baseId === b.baseId && isConsumable(a) && stackRoom(b) > 0;
}

/** src에서 into로 들어갈 만큼 옮긴다. 옮긴 개수를 돌려준다 (src가 0개가 되면 호출한 쪽이 치운다) */
export function moveStack(src: Item, into: Item): number {
  if (!canStack(src, into)) return 0;
  const moved = Math.min(stackRoom(into), stackCount(src));
  into.count = stackCount(into) + moved;
  src.count = stackCount(src) - moved;
  return moved;
}

/**
 * 목록 안의 같은 소모품을 최대 개수까지 합친 새 목록 (원본 아이템은 건드리지 않는다).
 * 창고처럼 칸이 없는 목록을 저장할 때 쓴다.
 */
export function compactStacks(items: readonly Item[]): Item[] {
  const out: Item[] = [];
  for (const it of items) {
    const copy: Item = { ...it };
    if (isConsumable(copy)) {
      for (const kept of out) if (stackCount(copy) > 0) moveStack(copy, kept);
      if (stackCount(copy) <= 0) continue;
    }
    out.push(copy);
  }
  return out;
}

export function itemTitle(item: Item): string {
  if (isConsumable(item)) return `${itemBase(item).name} ×${stackCount(item)}`;
  if (item.name !== undefined) return `[네임드] ${item.name}`;
  return `[${RARITY_LABEL[item.rarity]}] ${itemBase(item).name}`;
}

/** 표시 이름 (네임드는 고유 이름) */
export function itemName(item: Item): string {
  return item.name ?? itemBase(item).name;
}

/** 가치(골드). 소모품은 개수만큼 */
export function itemValue(item: Item): number {
  return itemBase(item).value * RARITY_VALUE_MULT[item.rarity] * stackCount(item);
}

/** 기본 정보 한 줄 + 옵션 줄들 */
export function itemLines(item: Item): string[] {
  const b = itemBase(item);
  if (b.slot === 'consumable') {
    return [`소모품 · ${b.w}×${b.h}칸 · 개당 ${b.value}골드 · ${stackCount(item)}/${b.stack}개`, b.desc, '같은 소모품 위에 끌어다 놓으면 합쳐진다 · 안전 주머니 불가'];
  }
  if (b.slot === 'bag') {
    const [c, r] = BAG_DIMS[item.rarity];
    return [`가방 · 가방 크기 ${c}×${r} = ${c * r}칸 · ${b.w}×${b.h}칸 · ${itemValue(item)}골드`, '장비의 가방 칸에 끼우면 가방이 커진다 (가방 없음: 6×5 = 30칸)', '능력치는 오르지 않는다 · 등급이 높을수록 크다 (40 · 45 · 50 · 60칸)'];
  }
  const head = [SLOT_LABEL[b.slot]];
  if (b.material !== null) head.push(MATERIAL_LABEL[b.material]);
  if (b.armor > 0) head.push(`방어도 ${b.armor}`);
  if (b.damage > 0) head.push(`피해 ${b.damage}`);
  head.push(`${b.w}×${b.h}칸`);
  head.push(`${itemValue(item)}골드`);
  const lines = [head.join(' · ')];
  if (item.name !== undefined) lines.push(`네임드 유니크 · ${itemBase(item).name}`);
  for (const o of item.options) lines.push(optionText(o));
  if (item.unique !== null) lines.push(`★ ${optionText(item.unique)}`);
  return lines;
}

/** 드랍을 굴리는 데 필요한 것. GameState가 그대로 맞고, 상점처럼 판 밖에서 굴릴 때는 따로 만든다 */
export interface LootCtx {
  lootRng: number;
  nextItemId: number;
  phaseIdx: number;
  /** 나이트메어 던전은 등급 분포가 좋다 (상점 등 판 밖에서는 없음) */
  difficulty?: Difficulty;
}

export function makeItem(state: LootCtx, baseId: string, rarity: Rarity = 'common', count = 1): Item {
  const it: Item = { id: state.nextItemId++, baseId, rarity, options: [], unique: null };
  if (ITEM_BASES[baseId].slot === 'consumable') it.count = Math.max(1, Math.min(ITEM_BASES[baseId].stack, count));
  return it;
}

/** 저장된 아이템을 새 판에 들여올 때 id만 새로 붙인다 */
export function cloneItem(state: LootCtx, it: Item): Item {
  const copy: Item = { id: state.nextItemId++, baseId: it.baseId, rarity: it.rarity, options: it.options.map((o) => ({ ...o })), unique: it.unique === null ? null : { ...it.unique } };
  if (it.count !== undefined) copy.count = it.count;
  if (it.name !== undefined) copy.name = it.name;
  return copy;
}

// ---- 드랍 ------------------------------------------------------------------

function lootRandom(state: LootCtx): number {
  const holder = { rng: state.lootRng };
  const v = rngNext(holder);
  state.lootRng = holder.rng;
  return v;
}

function lootInt(state: LootCtx, lo: number, hi: number): number {
  return lo + Math.floor(lootRandom(state) * (hi - lo + 1));
}

/**
 * 일반 던전: 커먼 55 / 언커먼 28 / 레어 13 / 유니크 4 (%). 나이트메어 던전: 35 / 32 / 23 / 10.
 * 페이즈가 오를수록 레어·유니크가 2%p씩 늘어난다
 */
function rollRarity(state: LootCtx, floor: Rarity): Rarity {
  const r = lootInt(state, 0, 99);
  const shift = state.phaseIdx * 2;
  const nm = state.difficulty === 'nightmare';
  const unique = (nm ? 10 : 4) + shift;
  const rare = (nm ? 23 : 13) + shift;
  const uncommon = nm ? 32 : 28;
  let rarity: Rarity = r < unique ? 'unique' : r < unique + rare ? 'rare' : r < unique + rare + uncommon ? 'uncommon' : 'common';
  if (RARITIES.indexOf(rarity) < RARITIES.indexOf(floor)) rarity = floor;
  return rarity;
}

function optionValue(state: LootCtx, key: OptionKey, tier: number): number {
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

/** 보물(잡템)은 옵션 없이 등급에 따라 가치만 달라진다 */
/** pool: any 전부 · valuable 보물만 · equip 장비만 (상점 장비 상자) */
export function rollItem(state: LootCtx, floor: Rarity = 'common', pool: 'any' | 'valuable' | 'equip' = 'any'): Item {
  const rarity = rollRarity(state, floor);
  const ids = pool === 'valuable' ? VALUABLE_IDS : pool === 'equip' ? EQUIP_IDS : DROP_IDS;
  return rollItemOf(state, ids, rarity);
}

/** 조건에 맞는 아이템 베이스 id 목록 (상인 판매 목록 등) */
export function baseIdsWhere(pred: (b: ItemBase) => boolean): string[] {
  return ITEM_BASE_IDS.filter((id) => pred(ITEM_BASES[id]));
}

/** 정해진 베이스 목록에서 정해진 등급으로 하나 (등급에 맞는 랜덤 옵션 포함) */
export function rollItemOf(state: LootCtx, ids: readonly string[], rarity: Rarity): Item {
  const tier = RARITIES.indexOf(rarity);
  const baseId = ids[lootInt(state, 0, ids.length - 1)];
  const item: Item = { id: state.nextItemId++, baseId, rarity, options: [], unique: null };
  if (ITEM_BASES[baseId].slot === 'valuable' || ITEM_BASES[baseId].slot === 'bag') return item;
  const [lo, hi] = OPTION_COUNT[rarity];
  const count = lootInt(state, lo, hi);
  const keys = [...NORMAL_OPTIONS];
  for (let i = 0; i < count && keys.length > 0; i++) {
    const key = keys.splice(lootInt(state, 0, keys.length - 1), 1)[0];
    item.options.push({ key, value: optionValue(state, key, tier) });
  }
  if (rarity === 'unique') {
    const key = UNIQUE_OPTIONS[lootInt(state, 0, UNIQUE_OPTIONS.length - 1)];
    item.unique = { key, value: optionValue(state, key, tier) };
  }
  return item;
}

/** 등급을 한 칸 올린다 (유니크가 최대) */
function bump(r: Rarity): Rarity {
  return RARITIES[Math.min(RARITIES.length - 1, RARITIES.indexOf(r) + 1)];
}

/** 확률(%)로 녹슨 열쇠 1개 */
function maybeKey(state: GameState, pct: number, out: Item[]): void {
  if (pct > 0 && lootInt(state, 0, 99) < pct) out.push(makeItem(state, 'key'));
}

/**
 * 보물상자 내용물 (처음 열 때 정해진다). 확률로 회복 물약 1개가 같이 들어 있다.
 * 잠긴 방 상자는 레어 이상 3~4개(유니크 확률 업), 숨겨진 상자는 유니크 1개 확정 + 레어 이상 3개.
 * bonusPct: 1개 더 나올 확률 (퍽)
 */
export function rollChestItems(state: GameState, c?: Container, bonusPct = 0): Item[] {
  const items: Item[] = [];
  if (c?.tier === 'hidden') {
    items.push(rollItem(state, 'unique', 'equip'));
    for (let i = 0; i < 3; i++) items.push(rollItem(state, 'rare'));
    items.push(rollItem(state, 'rare', 'valuable'));
    maybeKey(state, 35, items);
    return items;
  }
  if (c?.tier === 'vault') {
    const n = lootInt(state, 3, 4);
    for (let i = 0; i < n; i++) {
      const it = rollItem(state, 'rare');
      items.push(lootInt(state, 0, 99) < 25 && it.rarity !== 'unique' ? rerollAt(state, it, bump(it.rarity)) : it);
    }
    maybeKey(state, 10, items);
    return items;
  }
  const n = lootInt(state, CHEST_ITEM_MIN, CHEST_ITEM_MAX) + (bonusPct > 0 && lootInt(state, 0, 99) < bonusPct ? 1 : 0);
  for (let i = 0; i < n; i++) items.push(rollItem(state));
  if (lootInt(state, 0, 99) < CHEST_POTION_PCT) items.push(makeItem(state, 'potion'));
  maybeKey(state, state.difficulty === 'nightmare' ? 4 : 2, items);
  return items;
}

/** 같은 종류로 등급만 다시 굴린다 */
function rerollAt(state: LootCtx, it: Item, rarity: Rarity): Item {
  return rollItemOf(state, [it.baseId], rarity);
}

/** 네임드 고유 유니크: 유니크 랜덤 옵션 + 고정된 고유 옵션 + 고유 이름 */
export function namedItem(state: LootCtx, loot: NamedLoot): Item {
  const it = rollItemOf(state, [loot.baseId], 'unique');
  it.unique = { key: loot.unique.key, value: loot.unique.value };
  it.name = loot.title;
  return it;
}

/**
 * 몬스터 시체에 남는 것. 등급이 높을수록 더 많이·더 좋게.
 * 추격자 레어 이상 2개 + 보물 · 보스 레어 이상 3개(30% 유니크로) + 보물 · 네임드 고유 유니크 + 레어 이상 1개 · 미믹 상자 내용물
 */
export function monsterLoot(state: GameState, m: Monster): Item[] {
  if (m.kind === 'rival') return [];
  const def = defOf(state, m);
  const items: Item[] = [];
  if (m.kind === 'stalker') return [rollItem(state, 'rare'), rollItem(state, 'rare'), rollItem(state, 'uncommon', 'valuable')];
  if (def.named !== undefined) {
    items.push(namedItem(state, def.named), rollItem(state, 'rare'));
    maybeKey(state, 25, items);
    return items;
  }
  if (def.boss === true) {
    for (let i = 0; i < 3; i++) items.push(rollItem(state, 'rare'));
    if (lootInt(state, 0, 99) < 30) items[0] = rollItem(state, 'unique', 'equip');
    items.push(rollItem(state, 'rare', 'valuable'));
    maybeKey(state, 50, items);
    return items;
  }
  if (m.kind === 'mimic') {
    const n = lootInt(state, 3, 4);
    for (let i = 0; i < n; i++) items.push(rollItem(state, 'uncommon'));
    maybeKey(state, 10, items);
    return items;
  }
  if (m.tier === 'nightmare') {
    items.push(rollItem(state, 'rare'), rollItem(state, 'rare'), rollItem(state, 'uncommon', 'valuable'));
    maybeKey(state, 8, items);
    return items;
  }
  if (m.tier === 'elite') {
    items.push(rollItem(state, 'uncommon'));
    if (lootInt(state, 0, 99) < 40) items.push(rollItem(state));
    maybeKey(state, 3, items);
    return items;
  }
  if (lootInt(state, 0, 99) < MONSTER_DROP_PCT) items.push(rollItem(state));
  if (lootInt(state, 0, 99) < MONSTER_DROP_PCT / 2) items.push(rollItem(state));
  return items;
}

/** 이벤트 보상용: 정해진 등급 이상 아이템 n개 */
export function rewardItems(state: GameState, n: number, floor: Rarity, pool: 'any' | 'valuable' | 'equip' = 'any'): Item[] {
  const out: Item[] = [];
  for (let i = 0; i < n; i++) out.push(rollItem(state, floor, pool));
  return out;
}
