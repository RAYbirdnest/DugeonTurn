// 칸 인벤토리 · 장비 · 안전 주머니 · 골드 주머니 · 컨테이너(상자·시체·더미·창고)
import { mastGain, mastKey, masteryMods, mastPct } from './mastery';
import { defOf } from './monsters';
import { BAG_COLS, BAG_DIMS, BAG_ROWS, GOLD_POUCH_MAX, LUCK_MAX, PLATE_AGI_PENALTY, PLATE_SPEED_PENALTY_PCT, POCKET_COLS, POCKET_ROWS, TILE_FLOOR } from './constants';
import { ADV_SKILL_SLOTS, advStyleSkills, CLASSES, isBowWeapon, isWeaponId, WEAPON_FAMILY, type ItemId, type WeaponId } from './data';
import { canStack, cursedLuckBump, isConsumable, itemBase, itemInnateStat, itemTitle, itemValue, lootInt, makeItem, MATERIAL_COST, moveStack, OPTION_NAME, RARITIES, rollChestItems, rollItem, rollSealedBook, stackCount, stackRoom } from './items';
import { advPerkMods, perkMods } from './perks';
import { equippedArtifacts } from './artifacts';
import { enhanceLevelOf, forgeCategoryOfSlot, forgeCraftOfBase, infusionOf } from './forge';
import { canSealInVoidPouch, hasSealedItem, isVoidPouch } from './voidPouch';
import { activeJewelSet } from './sets';
import { addTrainXp } from './camp';
import { CURVES, curve, deriveStats, type Stats } from './stats';
import type { Cmd, Container, ContainerKind, EquipSlot, EventType, GameState, GearBonus, GridEntry, Item, ItemOption, Monster, OptionKey } from './types';
import { G_STAIRS, groundAt, plainGround } from './ground';
import { fullPact, has } from './pacts';
import { wake } from './stealth';
import { clamp } from './util';

export const EQUIP_SLOTS: readonly EquipSlot[] = ['main', 'sub', 'head', 'chest', 'legs', 'feet', 'hands', 'cloak', 'ring1', 'ring2', 'neck', 'bag', 'pouch'];

export const EQUIP_SLOT_LABEL: Record<EquipSlot, string> = {
  main: '주무기',
  sub: '보조무기',
  head: '머리',
  chest: '가슴',
  legs: '다리',
  feet: '신발',
  hands: '손',
  cloak: '망토',
  ring1: '반지 1',
  ring2: '반지 2',
  neck: '목걸이',
  bag: '가방',
  pouch: '골드 주머니',
};

/** 주무기·보조무기 중 활(단궁·곡궁·장궁)이 하나 이상 장착되어 있는지 */
export function hasEquippedBow(equipment: Record<EquipSlot, Item | null>): boolean {
  const m = equipment.main;
  const s = equipment.sub;
  return (m !== null && isBowWeapon(m.baseId)) || (s !== null && isBowWeapon(s.baseId));
}

/** QA 10: 레인저가 활을 장착하지 않은 상태인지 (입장·전투 공격/스킬 차단 기준) */
export function rangerMissingBow(state: GameState): boolean {
  return state.hero.classId === 'ranger' && state.hero.adv === undefined && !hasEquippedBow(state.equipment);
}

export function emptyEquipment(): Record<EquipSlot, Item | null> {
  return { main: null, sub: null, head: null, chest: null, legs: null, feet: null, hands: null, cloak: null, ring1: null, ring2: null, neck: null, bag: null, pouch: null };
}

// ---- 골드 주머니 (인게임 파밍 전용 · 최대 500골드) -----------------------------------

/** QA 9: 장비창 골드 주머니 전용 칸을 우선 조회한다 (가방 칸 미차지 · 구 저장본 호환 fallback 포함) */
export function findGoldPouch(state: GameState): Item | null {
  if (state.equipment.pouch !== null && state.equipment.pouch.baseId === 'goldPouch') return state.equipment.pouch;
  for (const e of state.bag) if (e.item.baseId === 'goldPouch') return e.item;
  return null;
}

export function pouchGold(state: GameState): number {
  return findGoldPouch(state)?.count ?? 0;
}

/** 골드 주머니에 금화를 합산한다 (상한 없음, v9.8). 실제 들어간 골드를 돌려준다 */
/** 던전에서 주운 금화 (마스터리 「동전 냄새」가 덤을 얹는다). 주운 만큼을 돌려준다 */
function pickGold(state: GameState, n: number): number {
  const added = addGoldToPouch(state, n);
  const more = Math.floor((added * mastGain(state.hero, 'gold')) / 1000);
  if (more > 0) addGoldToPouch(state, more);
  return added;
}

export function addGoldToPouch(state: GameState, amount: number): number {
  const add = Math.max(0, Math.floor(amount));
  if (add <= 0) return 0;
  const pouch = findGoldPouch(state);
  if (pouch === null) return 0;
  const cur = pouch.count ?? 0;
  const room = Math.max(0, GOLD_POUCH_MAX - cur);
  const moved = Math.min(room, add);
  pouch.count = cur + moved;
  return moved;
}

/** 골드 주머니에서 골드를 차감한다 (고블린 상인 거래용) */
export function spendPouchGold(state: GameState, amount: number): boolean {
  const cost = Math.max(0, Math.floor(amount));
  const pouch = findGoldPouch(state);
  if (pouch === null) return false;
  const cur = pouch.count ?? 0;
  if (cur < cost) return false;
  pouch.count = cur - cost;
  return true;
}

// ---- 칸 배치 (자동 회전) -------------------------------------------------------

export function entryDims(e: GridEntry): [number, number] {
  const b = itemBase(e.item);
  return e.rot ? [b.h, b.w] : [b.w, b.h];
}

export function bagDimsOf(bag: Item | null): [number, number] {
  if (bag === null) return [BAG_COLS, BAG_ROWS];
  const d = BAG_DIMS[bag.rarity];
  return [d[0], d[1]];
}

export function bagDims(state: GameState): [number, number] {
  const [c, r] = bagDimsOf(state.equipment.bag);
  return mastKey(state.hero, 'ltBag') ? [c, r + 1] : [c, r];
}

export function bagCapacity(state: GameState): number {
  const [c, r] = bagDims(state);
  return c * r;
}

export function gridSize(state: GameState, target: 'bag' | 'pocket'): [number, number] {
  return target === 'bag' ? bagDims(state) : [POCKET_COLS, POCKET_ROWS];
}

export function fitsAt(entries: readonly GridEntry[], cols: number, rows: number, x: number, y: number, w: number, h: number, ignoreId = -1): boolean {
  if (x < 0 || y < 0 || x + w > cols || y + h > rows) return false;
  for (const e of entries) {
    if (e.item.id === ignoreId) continue;
    const [ew, eh] = entryDims(e);
    if (x < e.x + ew && x + w > e.x && y < e.y + eh && y + h > e.y) return false;
  }
  return true;
}

export function autoPlace(
  entries: readonly GridEntry[],
  cols: number,
  rows: number,
  item: Item,
  fx: number,
  fy: number,
  gx: number,
  gy: number,
  preferRot: boolean,
  ignoreId = -1,
): { x: number; y: number; rot: boolean } | null {
  const b = itemBase(item);
  const orient = b.w === b.h ? [preferRot] : [preferRot, !preferRot];
  const cands = orient.map((rot) => {
    const w = rot ? b.h : b.w;
    const h = rot ? b.w : b.h;
    const sameDir = rot === preferRot;
    const ox = Math.min(w - 1, Math.max(0, sameDir ? gx : gy));
    const oy = Math.min(h - 1, Math.max(0, sameDir ? gy : gx));
    return { rot, w, h, x: fx - ox, y: fy - oy };
  });
  const tryAt = (c: (typeof cands)[number], x: number, y: number): { x: number; y: number; rot: boolean } | null =>
    fitsAt(entries, cols, rows, x, y, c.w, c.h, ignoreId) ? { x, y, rot: c.rot } : null;
  for (const c of cands) {
    const r = tryAt(c, c.x, c.y);
    if (r !== null) return r;
  }
  const clampX = (c: (typeof cands)[number], x: number): number => Math.max(0, Math.min(cols - c.w, x));
  const clampY = (c: (typeof cands)[number], y: number): number => Math.max(0, Math.min(rows - c.h, y));
  for (const c of cands) {
    if (c.w > cols || c.h > rows) continue;
    const r = tryAt(c, clampX(c, c.x), clampY(c, c.y));
    if (r !== null) return r;
  }
  const near: [number, number][] = [[0, -1], [-1, 0], [1, 0], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
  for (const c of cands) {
    if (c.w > cols || c.h > rows) continue;
    for (const [dx, dy] of near) {
      const r = tryAt(c, clampX(c, c.x + dx), clampY(c, c.y + dy));
      if (r !== null) return r;
    }
  }
  return null;
}

export function findFreeSpot(entries: readonly GridEntry[], cols: number, rows: number, item: Item): { x: number; y: number; rot: boolean } | null {
  const b = itemBase(item);
  const options = b.w === b.h ? [false] : [false, true];
  for (const rot of options) {
    const w = rot ? b.h : b.w;
    const h = rot ? b.w : b.h;
    for (let y = 0; y + h <= rows; y++) {
      for (let x = 0; x + w <= cols; x++) if (fitsAt(entries, cols, rows, x, y, w, h)) return { x, y, rot };
    }
  }
  return null;
}

function placeIn(entries: GridEntry[], cols: number, rows: number, item: Item): boolean {
  const spot = findFreeSpot(entries, cols, rows, item);
  if (spot === null) return false;
  entries.push({ item, x: spot.x, y: spot.y, rot: spot.rot });
  return true;
}

export function placeInBag(state: GameState, item: Item): boolean {
  const [c, r] = bagDims(state);
  return placeIn(state.bag, c, r, item);
}

/** 아이템 전체 수량이 가방(또는 골드 주머니)에 손실 없이 들어갈 수 있는지 사전 확인한다 */
export function canFitInBag(state: GameState, item: Item): boolean {
  if (item.baseId === 'dungeonGold') {
    return findGoldPouch(state) !== null && GOLD_POUCH_MAX - pouchGold(state) >= stackCount(item);
  }
  const need = stackCount(item);
  if (isConsumable(item)) {
    let free = 0;
    for (const e of state.bag) {
      if (canStack(item, e.item)) free += stackRoom(e.item);
    }
    if (free >= need) return true;
  }
  const [c, r] = bagDims(state);
  return findFreeSpot(state.bag, c, r, item) !== null;
}

/**
 * 가방에 넣는다. 던전 금화는 골드 주머니에 자동 합산되고, 소모품은 같은 소모품에 먼저 합친다.
 */
export function addToBag(state: GameState, item: Item): 'all' | 'some' | 'none' {
  if (item.baseId === 'dungeonGold') {
    const cur = stackCount(item);
    const added = pickGold(state, cur);
    item.count = cur - added;
    if (stackCount(item) <= 0) return 'all';
    return added > 0 ? 'some' : 'none';
  }
  let merged = 0;
  if (isConsumable(item)) {
    for (const e of state.bag) if (stackCount(item) > 0) merged += moveStack(item, e.item);
    if (stackCount(item) <= 0) return 'all';
  }
  if (placeInBag(state, item)) return 'all';
  return merged > 0 ? 'some' : 'none';
}

export function pushStacked(list: Item[], item: Item): void {
  if (isConsumable(item)) {
    for (const it of list) if (stackCount(item) > 0) moveStack(item, it);
    if (stackCount(item) <= 0) return;
  }
  list.push(item);
}

export function bagCount(state: GameState, id: ItemId): number {
  let n = 0;
  for (const e of state.bag) if (e.item.baseId === id) n += stackCount(e.item);
  return n;
}

export function consumeFromBag(state: GameState, id: ItemId): boolean {
  let pick: GridEntry | null = null;
  for (const e of state.bag) {
    if (e.item.baseId !== id || stackCount(e.item) <= 0) continue;
    if (pick === null || stackCount(e.item) < stackCount(pick.item)) pick = e;
  }
  if (pick === null) return false;
  pick.item.count = stackCount(pick.item) - 1;
  if (pick.item.count <= 0) state.bag.splice(state.bag.indexOf(pick), 1);
  return true;
}

export function placeInPocket(state: GameState, item: Item): boolean {
  return placeIn(state.pocket, POCKET_COLS, POCKET_ROWS, item);
}

export function usedCells(entries: readonly GridEntry[]): number {
  let n = 0;
  for (const e of entries) n += itemBase(e.item).w * itemBase(e.item).h;
  return n;
}

// ---- 종류 (창고 보기·경매장 필터) ---------------------------------------------------

export type ItemCategory = 'all' | 'weapon' | 'armor' | 'jewel' | 'consumable' | 'material' | 'valuable';
export const CATEGORIES: readonly ItemCategory[] = ['all', 'weapon', 'armor', 'jewel', 'consumable', 'material', 'valuable'];
export const CATEGORY_LABEL: Record<ItemCategory, string> = { all: '전체', weapon: '무기', armor: '방어구', jewel: '장신구', consumable: '소모품', material: '재료', valuable: '보물' };

export function categoryOf(it: Item): Exclude<ItemCategory, 'all'> {
  const slot = itemBase(it).slot;
  if (slot === 'weapon') return 'weapon';
  if (slot === 'ring' || slot === 'neck') return 'jewel';
  if (slot === 'valuable') return 'valuable';
  if (slot === 'consumable' || slot === 'pouch' || slot === 'gold') return 'consumable';
  if (slot === 'material') return 'material';
  return 'armor';
}

export function inCategory(it: Item, cat: ItemCategory): boolean {
  return cat === 'all' || categoryOf(it) === cat;
}

// ---- 가방 정리 ---------------------------------------------------------------

export function tidyBag(state: GameState): boolean {
  const [c, r] = bagDims(state);
  const out = packItems(state.bag.map((e) => e.item), c, r);
  if (out.overflow.length > 0) return false;
  state.bag = out.placed;
  return true;
}

export function packItems(items: readonly Item[], cols: number, rows: number): { placed: GridEntry[]; overflow: Item[] } {
  const order = [...items].sort((a, b) => {
    const pa = a.baseId === 'goldPouch' ? 0 : 1;
    const pb = b.baseId === 'goldPouch' ? 0 : 1;
    if (pa !== pb) return pa - pb;
    const ba = itemBase(a);
    const bb = itemBase(b);
    return (
      bb.w * bb.h - ba.w * ba.h ||
      Math.max(bb.w, bb.h) - Math.max(ba.w, ba.h) ||
      KIND_ORDER.indexOf(ba.slot) - KIND_ORDER.indexOf(bb.slot) ||
      RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity) ||
      a.id - b.id
    );
  });
  const placed: GridEntry[] = [];
  const overflow: Item[] = [];
  for (const it of order) {
    const b = itemBase(it);
    const prefer = b.w > b.h;
    let done = false;
    for (const rot of b.w === b.h ? [false] : [prefer, !prefer]) {
      const w = rot ? b.h : b.w;
      const h = rot ? b.w : b.h;
      for (let x = 0; x + w <= cols && !done; x++) {
        for (let y = 0; y + h <= rows && !done; y++) {
          if (fitsAt(placed, cols, rows, x, y, w, h)) {
            placed.push({ item: it, x, y, rot });
            done = true;
          }
        }
      }
      if (done) break;
    }
    if (!done) overflow.push(it);
  }
  return { placed, overflow };
}

function refitBag(state: GameState, newBag: Item | null, keep: readonly GridEntry[], extra: readonly Item[]): { entries: GridEntry[]; overflow: Item[] } | null {
  const [oc, or] = bagDims(state);
  const [nc, nr] = bagDimsOf(newBag);
  if (nc >= oc && nr >= or) {
    const entries = keep.map((e) => ({ ...e }));
    let ok = true;
    for (const it of extra) {
      const spot = findFreeSpot(entries, nc, nr, it);
      if (spot === null) {
        ok = false;
        break;
      }
      entries.push({ item: it, x: spot.x, y: spot.y, rot: spot.rot });
    }
    if (ok) return { entries, overflow: [] };
  }
  const packed = packItems([...keep.map((e) => e.item), ...extra], nc, nr);
  if (packed.overflow.some((it) => it.baseId === 'goldPouch')) return null;
  if (packed.overflow.length > 0 && state.phase !== 'lobby') return null;
  return { entries: packed.placed, overflow: packed.overflow };
}

// ---- 정렬 (창고) -------------------------------------------------------------

export type SortKey = 'rarity' | 'kind' | 'value' | 'stat';
export interface SortSpec {
  keys: SortKey[];
  stat: OptionKey | null;
}
export const SORT_KEYS: readonly Exclude<SortKey, 'stat'>[] = ['rarity', 'kind', 'value'];
export const SORT_LABEL: Record<SortKey, string> = { rarity: '등급별', kind: '무기별', value: '가치순', stat: '추가 스탯' };
export const SORT_STATS: readonly OptionKey[] = ['str', 'agi', 'dex', 'vit', 'wil', 'int', 'det', 'luck', 'all', 'power', 'hp', 'reduce', 'atkSpd', 'crit', 'evade'];
export function sortStatLabel(k: OptionKey): string {
  return OPTION_NAME[k] ?? k;
}
export function emptySort(): SortSpec {
  return { keys: [], stat: null };
}
export function sortActive(spec: SortSpec): boolean {
  return spec.keys.length > 0;
}
export function sortSummary(spec: SortSpec): string {
  return spec.keys.map((k) => (k === 'stat' && spec.stat !== null ? sortStatLabel(spec.stat) : SORT_LABEL[k])).join(' → ');
}
export function sortToString(spec: SortSpec): string {
  return `${spec.keys.join(',')}|${spec.stat ?? ''}`;
}
export function sortFromString(v: unknown): SortSpec {
  if (typeof v !== 'string') return emptySort();
  const [ks, st] = v.split('|');
  const keys = (ks ?? '').split(',').filter((k): k is SortKey => k === 'rarity' || k === 'kind' || k === 'value' || k === 'stat');
  const stat = SORT_STATS.includes(st as OptionKey) ? (st as OptionKey) : null;
  return { keys: [...new Set(keys)].filter((k) => k !== 'stat' || stat !== null), stat };
}

export const STASH_MAX = 100;

/** 은신처 대형 금고 레벨을 반영한 창고 최대 칸 수 (기본 100 · 최대 160) */
export function stashMaxOfState(state: GameState): number {
  return Math.max(STASH_MAX, state.stashMax ?? STASH_MAX);
}

export function stashHasRoom(c: Container, item: Item, cap = STASH_MAX): boolean {
  if (c.items.length < cap) return true;
  if (!isConsumable(item)) return false;
  const max = itemBase(item).stack;
  const free = c.items.filter((it) => canStack(it, item)).reduce((a, it) => a + Math.max(0, max - stackCount(it)), 0);
  return free >= stackCount(item);
}

function statValue(it: Item, k: OptionKey): number {
  const base = k === 'str' || k === 'agi' || k === 'dex' || k === 'vit' || k === 'wil' || k === 'int' || k === 'det';
  let v = 0;
  for (const o of [...it.options, ...(it.unique !== null ? [it.unique] : [])]) {
    if (o.key === k || (base && o.key === 'all')) v += o.value;
  }
  return v;
}

const KIND_ORDER = ['pouch', 'weapon', 'head', 'chest', 'legs', 'feet', 'hands', 'cloak', 'ring', 'neck', 'bag', 'consumable', 'material', 'gold', 'valuable'];

export function sortItems(items: readonly Item[], spec: SortSpec): Item[] {
  if (!sortActive(spec)) return [...items];
  const kind = (it: Item): number => KIND_ORDER.indexOf(itemBase(it).slot);
  const rar = (it: Item): number => -RARITIES.indexOf(it.rarity);
  const val = (it: Item): number => -itemValue(it);
  const stat = (it: Item): number => (spec.stat === null ? 0 : -statValue(it, spec.stat));
  const name = (a: Item, b: Item): number => (a.name ?? itemBase(a).name).localeCompare(b.name ?? itemBase(b).name, 'ko');
  const by: Record<SortKey, (it: Item) => number> = { rarity: rar, kind, value: val, stat };
  const keys = spec.keys.map((k) => by[k]);
  return [...items].sort((a, b) => {
    for (const k of keys) {
      const d = k(a) - k(b);
      if (d !== 0) return d;
    }
    return name(a, b) || rar(a) - rar(b) || val(a) - val(b) || a.id - b.id;
  });
}

// ---- 규칙 ------------------------------------------------------------------

export function slotsForItem(state: GameState, item: Item): EquipSlot[] {
  const b = itemBase(item);
  // 모험가는 직업 제한 없이 무엇이든 낀다
  if (b.classes !== null && state.hero.adv === undefined && !b.classes.includes(state.hero.classId)) return [];
  switch (b.slot) {
    case 'weapon':
      return item.baseId === 'roundShield' || item.baseId === 'kiteShield' ? ['sub'] : ['main', 'sub'];
    case 'ring':
      return ['ring1', 'ring2'];
    case 'valuable':
    case 'consumable':
    case 'material':
    case 'pouch':
    case 'gold':
      return [];
    default:
      return [b.slot];
  }
}

export function accessibleContainer(state: GameState): Container | undefined {
  if (state.phase === 'lobby') return state.containers.find((c) => c.kind === 'stash');
  const h = state.hero;
  // 한 칸에 여럿이면 아직 꺼낼 것이 있는 것부터 (v9.6.1: 빈 시체가 다음 시체를 가리던 버그)
  let first: Container | undefined;
  for (const c of state.containers) {
    if (c.kind === 'stash' || c.x !== h.x || c.y !== h.y) continue;
    if (c.items.length > 0 || (c.kind === 'chest' && !c.generated)) return c;
    first ??= c;
  }
  return first;
}

// ---- 장비 스탯 --------------------------------------------------------------

export function emptyGear(): GearBonus {
  return {
    armor: 0,
    armorPct: 0,
    equipCost: 0,
    judgeMs: 0,
    counterPct: 0,
    retreatPct: 0,
    evadePct: 0,
    poisePct: 0,
    critPct: 0,
    atkSpdPct: 0,
    debuffDurPct: 0,
    debuffResPct: 0,
    killHealPct: 0,
    extractPct: 0,
    potionPct: 0,
    atkMain: 0,
    atkSub: 0,
    platePieces: 0,
    luck: 0,
    activeSet: null,
    artifacts: [],
  };
}

/** 장착한 주·보조 무기 (없으면 숏소드) */
function equippedWeaponIds(state: GameState): [WeaponId, WeaponId] {
  const main = state.equipment.main;
  const sub = state.equipment.sub;
  const mainId: WeaponId = main !== null && isWeaponId(main.baseId) ? main.baseId : 'shortsword';
  const subId: WeaponId = sub !== null && isWeaponId(sub.baseId) ? sub.baseId : mainId;
  return [mainId, subId];
}

/**
 * 모험가: 지금 들고 있는 무기 계열로 전투 방식(classId)과 쓸 스킬을 맞춘다.
 * 마법 무기면 스크롤북 주문, 아니면 스킬 칸 (다른 계열 스킬은 버튼에 나오되 쓸 수 없다)
 */
function applyAdventurerStyle(state: GameState): void {
  const h = state.hero;
  const a = h.adv;
  if (a === undefined) return;
  h.weapons = equippedWeaponIds(state);
  const style = WEAPON_FAMILY[h.weapons[h.weaponIdx]] ?? 'rogue';
  const want = advStyleSkills(a, style);
  // 마검사(v1.3): 검+마법 무기를 차고 검을 들면 2번째 칸이 스크롤북 첫 주문
  const sp = a.spells[0];
  if (style === 'warrior' && sp !== undefined && (h.perks ?? []).includes('ap_spellblade')) {
    const pair = [WEAPON_FAMILY[h.weapons[0]], WEAPON_FAMILY[h.weapons[1]]];
    if (pair.includes('warrior') && pair.includes('mage')) want.splice(1, want.includes(sp) ? 0 : Math.max(0, want.length - ADV_SKILL_SLOTS + 1), sp);
    want.splice(ADV_SKILL_SLOTS);
  }
  if (h.classId !== style) {
    const prev = h.classSkills?.[h.spellSel ?? 0];
    h.classId = style;
    h.classSkills = want;
    h.spellSel = style === 'mage' && prev !== undefined ? Math.max(0, h.classSkills.indexOf(prev)) : 0;
  } else {
    // 같은 계열이어도 칸 구성이 바뀌었을 수 있다 (로비에서 바꿈)
    if (h.classSkills.length !== want.length || h.classSkills.some((id, i) => id !== want[i])) h.classSkills = [...want];
  }
  if ((h.spellSel ?? 0) >= h.classSkills.length) h.spellSel = 0;
}

export function recomputeHero(state: GameState): void {
  const h = state.hero;
  applyAdventurerStyle(state);
  const mods =
    h.adv !== undefined
      ? advPerkMods(h.classId, [WEAPON_FAMILY[h.weapons[0]], WEAPON_FAMILY[h.weapons[1]]], h.perks ?? [])
      : perkMods(h.classId, h.perks ?? []);
  h.mods = mods;
  // 마스터리 (v10.0): 지금 든 무기의 길과 공통 길만 켜진다
  h.mast = h.adv !== undefined ? masteryMods(h.adv.mastery, h.classId) : undefined;
  // 다섯 갈래 길: 이번 판에 들어 본 계열
  if (h.adv !== undefined && state.phase !== 'lobby') {
    const run = (h.pkRun ??= {});
    if (!(run.held ??= []).includes(h.classId)) run.held.push(h.classId);
  }
  const base = h.adv?.base ?? CLASSES[h.classId].stats;
  // 고독한 늑대: 혼자 +2 · 파티 -1
  const wolf = mods.loneWolf > 0 ? (state.squad === null ? 2 : -1) : 0;
  const stats: Stats = {
    agi: base.agi + mods.agi + wolf,
    det: base.det + mods.det + wolf,
    dex: base.dex + mods.dex + wolf,
    str: base.str + mods.str + wolf,
    int: base.int + mods.int + wolf,
    vit: base.vit + mods.vit + wolf,
    wil: base.wil + mods.wil + wolf,
  };
  const g = emptyGear();
  let hp = 0;
  let power = 0;
  let cdr = 0;
  let reduce = 0;
  const apply = (o: ItemOption): void => {
    switch (o.key) {
      case 'agi':
      case 'det':
      case 'dex':
      case 'str':
      case 'int':
      case 'vit':
      case 'wil':
        stats[o.key] += o.value;
        return;
      case 'all':
        for (const k of ['agi', 'det', 'dex', 'str', 'int', 'vit', 'wil'] as const) stats[k] += o.value;
        return;
      case 'hp':
        hp += o.value;
        return;
      case 'power':
        power += o.value;
        return;
      case 'reduce':
        reduce += o.value;
        return;
      case 'cdr':
        cdr += o.value;
        return;
      case 'atkSpd':
        g.atkSpdPct += o.value;
        return;
      case 'poise':
        g.poisePct += o.value;
        return;
      case 'crit':
        g.critPct += o.value;
        return;
      case 'evade':
        g.evadePct += o.value;
        return;
      case 'debuffDur':
        g.debuffDurPct += o.value;
        return;
      case 'debuffRes':
        g.debuffResPct += o.value;
        return;
      case 'extract':
      case 'potion':
        return; // 없앤 옵션 (v9.8)
      case 'judge':
        g.judgeMs += o.value;
        return;
      case 'counter':
        g.counterPct += o.value;
        return;
      case 'retreat':
        g.retreatPct += o.value;
        return;
      case 'killHeal':
        g.killHealPct += o.value;
        return;
      case 'luck':
        g.luck += o.value;
        return;
      case 'atk':
        return;
      default:
        return;
    }
  };
  const seenCraft = new Set<string>();
  for (const slot of EQUIP_SLOTS) {
    const it = state.equipment[slot];
    if (it === null) continue;
    const b = itemBase(it);
    const enh = enhanceLevelOf(it);
    const fcat = forgeCategoryOfSlot(b.slot);
    g.armor += b.armor;
    if (fcat === 'armor' && enh > 0) reduce += enh;
    if (fcat === 'accessory') hp += enh * 3;
    const innate = itemInnateStat(it);
    if (innate !== null) stats[innate.key] += innate.value;
    if (b.material !== null) g.equipCost += MATERIAL_COST[b.material];
    if (b.material === 'plate') g.platePieces++;
    it.options.forEach(apply);
    if (it.unique !== null) apply(it.unique);
    const inf = infusionOf(it);
    if (inf !== null) {
      if (inf.atkSpdPct !== undefined) g.atkSpdPct += inf.atkSpdPct;
      if (inf.judgeMs !== undefined) g.judgeMs += inf.judgeMs;
      if (inf.poisePct !== undefined) g.poisePct += inf.poisePct;
      if (inf.critPct !== undefined) g.critPct += inf.critPct;
      if (inf.debuffDurPct !== undefined) g.debuffDurPct += inf.debuffDurPct;
      if (inf.debuffResPct !== undefined) g.debuffResPct += inf.debuffResPct;
      if (inf.evadePct !== undefined) g.evadePct += inf.evadePct;
      if (inf.cdrPct !== undefined) cdr += inf.cdrPct;
      if (inf.powerPct !== undefined) power += inf.powerPct;
      if (inf.counterPct !== undefined) g.counterPct += inf.counterPct;
      if (inf.armorPct !== undefined) reduce += inf.armorPct;
      if (inf.hp !== undefined) hp += inf.hp;
      if (inf.killHealPct !== undefined) g.killHealPct += inf.killHealPct;
      if (inf.luck !== undefined) g.luck += inf.luck;
    }
    const craft = forgeCraftOfBase(it.baseId);
    if (craft !== null && !seenCraft.has(craft.baseId)) {
      seenCraft.add(craft.baseId);
      if (craft.poisePct !== undefined) g.poisePct += craft.poisePct;
      if (craft.armorPct !== undefined) reduce += craft.armorPct;
      if (craft.critPct !== undefined) g.critPct += craft.critPct;
      if (craft.killHealPct !== undefined) g.killHealPct += craft.killHealPct;
      if (craft.powerPct !== undefined) power += craft.powerPct;
      if (craft.cdrPct !== undefined) cdr += craft.cdrPct;
      if (craft.debuffDurPct !== undefined) g.debuffDurPct += craft.debuffDurPct;
      if (craft.debuffResPct !== undefined) g.debuffResPct += craft.debuffResPct;
      if (craft.hp !== undefined) hp += craft.hp;
      if (craft.potionPct !== undefined) g.potionPct += craft.potionPct;
      if (craft.evadePct !== undefined) g.evadePct += craft.evadePct;
    }
    const atk = it.options.reduce((n, o) => n + (o.key === 'atk' ? o.value : 0), 0) + (fcat === 'weapon' ? enh : 0);
    if (slot === 'main') g.atkMain = atk;
    if (slot === 'sub') g.atkSub = atk;
  }
  if (state.equipment.sub === null) g.atkSub = g.atkMain;
  stats.agi = Math.max(1, stats.agi - g.platePieces * PLATE_AGI_PENALTY);
  const d = deriveStats(stats, g.equipCost);
  d.maxHp += hp;
  const camp = h.camp;
  // 무기 수집가: 가방 무기 계열 1종마다
  let collect = 0;
  if (mods.collectorHpPct > 0) {
    const fams = new Set<string>();
    for (const e of state.bag) if (isWeaponId(e.item.baseId)) fams.add(WEAPON_FAMILY[e.item.baseId]);
    collect = fams.size * mods.collectorHpPct;
  }
  const hpPct = mods.hpPct + collect + (camp?.hpPct ?? 0) + (fullPact(h, 'life') ? 20 : 0);
  if (hpPct !== 0) d.maxHp = Math.max(1, d.maxHp + Math.floor((d.maxHp * hpPct) / 100));
  const hp10 = mastGain(h, 'hp') - (mastKey(h, 'mgGlass') ? 150 : 0);
  if (hp10 !== 0) d.maxHp = Math.max(1, d.maxHp + Math.trunc((d.maxHp * hp10) / 1000));
  const regenPct = mods.staminaRegenPct + (camp?.staminaRegenPct ?? 0);
  if (regenPct > 0) d.staminaRegen += Math.floor((d.staminaRegen * regenPct) / 100);
  if ((camp?.staminaMaxPct ?? 0) > 0) d.staminaMax += Math.floor((d.staminaMax * (camp?.staminaMaxPct ?? 0)) / 100);
  // 가벼운 몸: 방어구 3부위 이하면 행동 속도 +, 피해 감소 0
  let lightBody = false;
  if (mods.lightBodyPct > 0) {
    let worn = 0;
    for (const slot of EQUIP_SLOTS) {
      const it = state.equipment[slot];
      if (it !== null && forgeCategoryOfSlot(itemBase(it).slot) === 'armor') worn++;
    }
    if (worn <= 3) {
      lightBody = true;
      g.atkSpdPct += mods.lightBodyPct;
    }
  }
  g.atkSpdPct = Math.max(-50, Math.min(40, g.atkSpdPct - g.platePieces * PLATE_SPEED_PENALTY_PCT));
  if (g.atkSpdPct !== 0) d.combatFill = Math.max(1, Math.floor((d.combatFill * (100 + g.atkSpdPct)) / 100));
  if (h.hpCutPct > 0) d.maxHp = Math.max(1, Math.floor((d.maxHp * (100 - h.hpCutPct)) / 100));
  d.powerPct += power + mods.powerPct;
  d.magicPowerPct += power + mods.powerPct;
  d.cdrPct = Math.min(50, d.cdrPct + cdr + mods.cdrPct + (h.buffCdrPct ?? 0));
  const oldMax = h.maxHp;
  h.stats = stats;
  h.derived = d;
  h.maxHp = d.maxHp;
  h.hp = oldMax > 0 ? clamp(h.hp + (h.maxHp - oldMax), 1, h.maxHp) : h.maxHp;
  const wil = curve(CURVES.debuffWil, stats.wil);
  g.armorPct = Math.min(75, curve(CURVES.armor, g.armor) + reduce + mods.armorPct + (camp?.armorPct ?? 0) + (h.buffArmorPct ?? 0));
  if (lightBody) g.armorPct = 0;
  g.evadePct = Math.min(30, g.evadePct + (camp?.evadePct ?? 0));
  g.debuffDurPct += wil;
  g.debuffResPct = Math.min(80, g.debuffResPct + wil + (camp?.debuffResPct ?? 0) + (h.buffDebuffResPct ?? 0));
  g.extractPct = Math.min(50, g.extractPct + (camp?.extractPct ?? 0));
  g.judgeMs += mods.judgeMs + (camp?.judgeMs ?? 0);
  g.counterPct += mods.counterPct;
  g.retreatPct += mods.retreatPct + (camp?.retreatPct ?? 0);
  g.potionPct += mods.potionPct;
  g.extractPct = Math.min(60, g.extractPct + mods.extractPct);
  g.killHealPct += mods.killHealPct;
  g.critPct += mods.groggyCritPct + (camp?.critPct ?? 0) + (h.buffCritPct ?? 0);
  g.poisePct += mods.poisePct;
  g.evadePct = Math.min(45, g.evadePct + mods.evadePct);
  g.judgeMs += mastPct(h, 'judge');
  g.counterPct += mastPct(h, 'counter');
  g.critPct += mastPct(h, 'crit');
  g.poisePct += mastPct(h, 'poise');
  g.potionPct += mastPct(h, 'potion');
  g.debuffResPct = Math.min(80, g.debuffResPct + mastPct(h, 'resist'));
  g.activeSet = activeJewelSet(state.equipment);
  g.artifacts = equippedArtifacts(state.equipment);
  const setLuck = g.activeSet === 'fortune' ? 120 : 0;
  g.luck = Math.min(LUCK_MAX, Math.max(0, g.luck + (camp?.luck ?? 0) + mastPct(h, 'luck') + setLuck + (h.buffLuck ?? 0)));
  h.gear = g;
  h.weapons = equippedWeaponIds(state);
}

// ---- 컨테이너 ----------------------------------------------------------------

function newContainer(state: GameState, kind: ContainerKind, x: number, y: number, label: string, items: Item[], generated: boolean): Container {
  const c: Container = { id: state.nextContainerId++, kind, x, y, label, items, generated };
  state.containers.push(c);
  return c;
}

export function addChest(state: GameState, x: number, y: number, opts: { mimic?: boolean; tier?: 'vault' | 'hidden' } = {}): Container {
  const label = opts.tier === 'hidden' ? '숨겨진 보물상자' : opts.tier === 'vault' ? '잠긴 방의 보물상자' : '보물상자';
  const c = newContainer(state, 'chest', x, y, label, [], false);
  if (opts.mimic === true) c.mimic = true;
  if (opts.tier !== undefined) c.tier = opts.tier;
  return c;
}

export function giveHere(state: GameState, label: string, items: Item[]): void {
  if (items.length === 0) return;
  const here = accessibleContainer(state);
  if (here !== undefined) for (const it of items) pushStacked(here.items, it);
  else {
    const h = state.hero;
    newContainer(state, 'pile', h.x, h.y, label, items, true);
  }
  log(state, 'container', label);
}

export function addStash(state: GameState, items: Item[]): void {
  const h = state.hero;
  newContainer(state, 'stash', h.x, h.y, '창고', items, true);
}

export function createCorpse(state: GameState, m: Monster, items: Item[]): void {
  if (items.length === 0) return;
  const def = defOf(state, m);
  layBody(state, m.x, m.y, `${def.name}의 시체`, items, def.boss === true || def.named !== undefined);
  log(state, 'loot', `${defOf(state, m).name}의 시체에 무언가 남아 있다`);
}

/** 뒤질 것이 남은 시체 위에 또 쓰러지면 한 무더기로 모은다 (v9.6.1). lead: 무더기에 이 이름을 내건다 (보스 · 동료) */
function layBody(state: GameState, x0: number, y0: number, label: string, items: Item[], lead = false): void {
  const { x, y } = bodySpot(state, x0, y0);
  const under = state.containers.find((c) => (c.kind === 'corpse' || c.kind === 'pile') && c.x === x && c.y === y && c.items.length > 0);
  if (under === undefined) {
    newContainer(state, 'corpse', x, y, label, items, true);
    return;
  }
  for (const it of items) pushStacked(under.items, it);
  if (under.kind === 'pile') {
    under.kind = 'corpse';
    under.label = label;
    return;
  }
  under.searched = searchedOf(under);
  under.bodies = (under.bodies ?? 1) + 1;
  under.label = bodyLabel(lead ? label : under.label, under.bodies);
}

/** 「고블린의 시체 외 2구」 */
function bodyLabel(label: string, bodies: number): string {
  const base = label.replace(/ 외 \d+구$/, '');
  return bodies > 1 ? `${base} 외 ${bodies - 1}구` : base;
}

/** 계단·유적·목표처럼 먼저 손이 가는 것 위에 쓰러지면 바로 옆 빈칸에 눕는다 (그 자리에서는 시체를 뒤질 수 없다) */
function bodySpot(state: GameState, x: number, y: number): { x: number; y: number } {
  const site = (a: number, b: number): boolean => state.sites.some((s) => s.x === a && s.y === b && !s.used);
  const goal = (a: number, b: number): boolean => state.goal !== undefined && state.goal.done !== true && state.goal.spots.some((s) => s.x === a && s.y === b && s.done !== true);
  const relic = (a: number, b: number): boolean => state.run?.relic?.x === a && state.run.relic.y === b;
  const busy = (a: number, b: number): boolean => groundAt(state, a, b) === G_STAIRS || site(a, b) || goal(a, b) || relic(a, b);
  if (!busy(x, y)) return { x, y };
  for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const a = x + dx;
    const b = y + dy;
    if (a < 0 || b < 0 || a >= state.width || b >= state.height || state.tiles[b * state.width + a] !== TILE_FLOOR) continue;
    if (!plainGround(state, a, b) || busy(a, b) || state.exits.some((e) => e.x === a && e.y === b) || state.containers.some((c) => c.kind !== 'stash' && c.x === a && c.y === b)) continue;
    return { x: a, y: b };
  }
  return { x, y };
}

/** 시체 뒤지기(v1.3)로 이미 살펴본 시체 수 */
const searchedOf = (c: Container): number => c.searched ?? (c.robbed === true ? (c.bodies ?? 1) : 0);

/** 시체 뒤지기(v1.3): 시체·짐을 처음 열 때 한 구에 하나씩 더 */
function searchBodies(state: GameState, c: Container): void {
  if (c.kind !== 'corpse' || (state.hero.mods?.corpseLoot ?? 0) <= 0) return;
  const bodies = c.bodies ?? 1;
  const left = bodies - searchedOf(c);
  if (left <= 0) return;
  c.searched = bodies;
  c.robbed = true;
  for (let i = 0; i < left; i++) c.items.push(rollItem(state));
  log(state, 'perk', `시체 뒤지기: ${left === 1 ? '하나' : `${left}개`} 더 찾았다`);
}

/** 같은 칸에 따로 놓인 것(상자 위의 시체, 떨어뜨린 짐)을 지금 여는 곳으로 모은다 (v9.6.1) */
function gatherHere(state: GameState, c: Container): void {
  for (const o of state.containers) {
    if (o === c || o.kind === 'stash' || o.x !== c.x || o.y !== c.y || o.items.length === 0 || (o.kind === 'chest' && !o.generated)) continue;
    searchBodies(state, o);
    for (const it of o.items) pushStacked(c.items, it);
    o.items = [];
  }
}

export function openContainerHere(state: GameState): void {
  const c = accessibleContainer(state);
  if (c === undefined) return;
  if (c.kind === 'chest' && !c.generated) {
    const setLoot = state.hero.gear.activeSet === 'fortune' ? 40 : 0;
    c.items = rollChestItems(state, c, (state.hero.mods?.lootPct ?? 0) + (state.hero.camp?.lootPct ?? 0) + mastPct(state.hero, 'loot') + setLoot);
    c.generated = true;
    addTrainXp(state, 'search', 3);
    if (has(state.hero, 'greed')) {
      c.items.push(rollItem(state));
      const h = state.hero;
      const far = (m: Monster): number => Math.max(Math.abs(m.x - h.x), Math.abs(m.y - h.y));
      const near = state.monsters.filter((m) => m.alive && !m.active && m.mood !== undefined && far(m) <= 14).sort((a, b) => far(a) - far(b) || a.id - b.id)[0];
      log(state, 'perk', '탐욕의 열쇠: 물건이 하나 더 있다');
      if (near !== undefined) wake(state, near, '열쇠 소리를 듣고 깨어났다');
    }
    if (mastKey(state.hero, 'ltMore') && state.hero.mk?.lootFloor !== (state.floor ?? 1)) {
      (state.hero.mk ??= {}).lootFloor = state.floor ?? 1;
      c.items.push(rollItem(state));
      log(state, 'perk', '꼼꼼한 손: 물건이 하나 더 있다');
    }
    const pm = state.hero.mods;
    if (pm !== undefined && c.tier === undefined && pm.cursedLuck > 0) {
      const up = cursedLuckBump(state, c.items);
      if (up > 0) log(state, 'perk', `저주받은 행운: ${up}개가 한 등급 위로`);
    }
    const rob = (pm?.graveRobPct ?? 0) * 10 + mastGain(state.hero, 'book');
    if (rob > 0 && lootInt(state, 0, 999) < rob) {
      c.items.push(rollSealedBook(state));
      log(state, 'perk', '상자 밑바닥에 봉인된 서적이 하나 더 있다');
    }
  }
  searchBodies(state, c);
  gatherHere(state, c);
  if (c.items.length > 0 || c.kind === 'chest') log(state, 'container', `${c.label}${c.items.length === 0 ? ' (비어 있다)' : ''}`);
}

export function createRemains(state: GameState, x: number, y: number, label: string, items: Item[]): void {
  const filtered = items.filter((it) => it.baseId !== 'goldPouch' && !hasSealedItem(it));
  if (filtered.length === 0) return;
  layBody(state, x, y, label, filtered, true);
}

export function dropItemHere(state: GameState, item: Item): void {
  dropToGround(state, item);
}

function dropToGround(state: GameState, item: Item): void {
  if (item.baseId === 'goldPouch') return;
  const here = accessibleContainer(state);
  if (here !== undefined) {
    pushStacked(here.items, item);
    return;
  }
  const h = state.hero;
  newContainer(state, 'pile', h.x, h.y, '버린 물건', [item], true);
}

// ---- 아이템 위치 찾기 ----------------------------------------------------------

type Source =
  | { from: 'bag' | 'pocket'; item: Item; entry: GridEntry }
  | { from: 'equip'; item: Item; slot: EquipSlot }
  | { from: 'container'; item: Item; container: Container };

function findSource(state: GameState, itemId: number): Source | null {
  const b = state.bag.find((e) => e.item.id === itemId);
  if (b !== undefined) return { from: 'bag', item: b.item, entry: b };
  const p = state.pocket.find((e) => e.item.id === itemId);
  if (p !== undefined) return { from: 'pocket', item: p.item, entry: p };
  for (const slot of EQUIP_SLOTS) {
    const it = state.equipment[slot];
    if (it !== null && it.id === itemId) return { from: 'equip', item: it, slot };
  }
  const c = accessibleContainer(state);
  const ci = c?.items.find((it) => it.id === itemId);
  if (c !== undefined && ci !== undefined) return { from: 'container', item: ci, container: c };
  return null;
}

function removeFromSource(state: GameState, src: Source): void {
  switch (src.from) {
    case 'bag':
      state.bag.splice(state.bag.indexOf(src.entry), 1);
      return;
    case 'pocket':
      state.pocket.splice(state.pocket.indexOf(src.entry), 1);
      return;
    case 'equip':
      state.equipment[src.slot] = null;
      recomputeHero(state);
      return;
    case 'container':
      src.container.items.splice(src.container.items.indexOf(src.item), 1);
      return;
  }
}

/** 던전 안에서 레인저가 마지막으로 장착한 활을 잃게 되는지 (전투 중 재장착 불가 잠금 방지) */
function wouldLoseLastBow(state: GameState, slot: EquipSlot, replacement: Item | null = null): boolean {
  // 모험가는 어떤 무기로든 싸울 수 있다
  if (state.phase === 'lobby' || state.hero.classId !== 'ranger' || state.hero.adv !== undefined) return false;
  if (slot !== 'main' && slot !== 'sub') return false;
  const cur = state.equipment[slot];
  if (cur === null || !isBowWeapon(cur.baseId)) return false;
  if (replacement !== null && isBowWeapon(replacement.baseId)) return false;
  const otherSlot: EquipSlot = slot === 'main' ? 'sub' : 'main';
  const other = state.equipment[otherSlot];
  return other === null || !isBowWeapon(other.baseId);
}

function canUnequipWeapon(state: GameState, slot: EquipSlot): boolean {
  if (slot === 'pouch') return false;
  if (slot !== 'main' && slot !== 'sub') return true;
  if (state.phase === 'lobby') return true;
  return state.hero.classId === 'ranger' && state.hero.adv === undefined && !wouldLoseLastBow(state, slot);
}

// ---- 명령 ------------------------------------------------------------------

/** 인벤토리 명령을 처리했으면 true */
export function handleInventoryCmd(state: GameState, cmd: Cmd): boolean {
  if (cmd === null) return false;
  switch (cmd.kind) {
    case 'take': {
      const src = findSource(state, cmd.itemId);
      if (src === null || src.from !== 'container' || src.container.id !== cmd.containerId) return true;
      if (src.item.baseId === 'goldPouch') return true;
      if (src.item.baseId === 'dungeonGold') {
        const before = stackCount(src.item);
        const res = addToBag(state, src.item);
        if (res === 'none') {
          log(state, 'inventory', `골드 주머니가 없다`);
          return true;
        }
        if (res === 'some') {
          log(state, 'loot', `골드 주머니에 ${before - stackCount(src.item)}골드 합산 (${pouchGold(state)}G · 주머니 가득 참)`);
          return true;
        }
        removeFromSource(state, src);
        log(state, 'loot', `골드 주머니에 +${before}골드 합산 (${pouchGold(state)}G)`);
        return true;
      }
      const before = stackCount(src.item);
      const res = addToBag(state, src.item);
      if (res === 'none') {
        log(state, 'inventory', `가방에 자리가 없다: ${itemTitle(src.item)}`);
        return true;
      }
      if (res === 'some') {
        log(state, 'loot', `${before - stackCount(src.item)}개만 합쳐 넣었다 (가방에 자리가 없다): ${itemBase(src.item).name}`);
        return true;
      }
      removeFromSource(state, src);
      addTrainXp(state, 'search', 2);
      log(state, 'loot', `획득: ${isConsumable(src.item) ? `${itemBase(src.item).name} ×${before}` : itemTitle(src.item)}`);
      return true;
    }
    case 'tidy': {
      if (state.bag.length === 0) return true;
      log(state, 'inventory', tidyBag(state) ? '가방을 정리했다' : '이 모양으로는 더 정리할 수 없다');
      return true;
    }
    case 'split': {
      const src = findSource(state, cmd.itemId);
      if (src === null || !isConsumable(src.item) || src.item.baseId === 'dungeonGold' || src.item.baseId === 'goldPouch') return true;
      const total = stackCount(src.item);
      const take = Math.floor(cmd.count);
      if (take < 1 || take >= total) return true;
      if (src.from === 'bag') {
        const [bc, br] = bagDims(state);
        const spot = findFreeSpot(state.bag, bc, br, src.item);
        if (spot === null) {
          log(state, 'inventory', '가방에 나눌 빈칸이 없다');
          return true;
        }
        src.item.count = total - take;
        const piece = makeItem(state, src.item.baseId, src.item.rarity, take);
        state.bag.push({ item: piece, x: spot.x, y: spot.y, rot: spot.rot });
        log(state, 'inventory', `나누었다: ${itemBase(src.item).name} ${total - take} / ${take}`);
        return true;
      }
      if (src.from === 'container') {
        const cap = stashMaxOfState(state);
        if (src.container.kind === 'stash' && src.container.items.length >= cap) {
          log(state, 'warn', `창고가 가득 찼다 (${src.container.items.length}/${cap}) · 정리한 뒤에 나눌 수 있다`);
          return true;
        }
        const idx = src.container.items.indexOf(src.item);
        src.item.count = total - take;
        const piece = makeItem(state, src.item.baseId, src.item.rarity, take);
        src.container.items.splice(idx >= 0 ? idx + 1 : src.container.items.length, 0, piece);
        log(state, 'inventory', `나누었다: ${itemBase(src.item).name} ${total - take} / ${take}`);
        return true;
      }
      return true;
    }
    case 'stack': {
      const src = findSource(state, cmd.itemId);
      const pouchIt = state.equipment.pouch;
      const target =
        state.bag.find((e) => e.item.id === cmd.targetId) ??
        (pouchIt !== null && pouchIt.id === cmd.targetId ? { item: pouchIt } : undefined);
      if (src === null || target === undefined || src.from === 'equip') return true;
      if (src.item.baseId === 'dungeonGold' && target.item.baseId === 'goldPouch') {
        const before = stackCount(src.item);
        const moved = pickGold(state, before);
        if (moved <= 0) {
          log(state, 'inventory', `골드 주머니가 없다`);
          return true;
        }
        src.item.count = before - moved;
        if (stackCount(src.item) <= 0) removeFromSource(state, src);
        const tail = stackCount(src.item) > 0 ? ' · 주머니 가득 참' : '';
        log(state, src.from === 'container' ? 'loot' : 'inventory', `골드 주머니에 +${moved}골드 합산 (${pouchGold(state)}G${tail})`);
        return true;
      }
      if (!canStack(src.item, target.item)) return true;
      const moved = moveStack(src.item, target.item);
      if (stackCount(src.item) <= 0) removeFromSource(state, src);
      log(state, src.from === 'container' ? 'loot' : 'inventory', `합쳤다: ${itemBase(target.item).name} +${moved} (${stackCount(target.item)}개)`);
      return true;
    }
    case 'place': {
      const src = findSource(state, cmd.itemId);
      if (src === null) return true;
      if (src.from === 'equip' && wouldLoseLastBow(state, src.slot)) {
        log(state, 'inventory', '던전에서는 레인저의 마지막 활을 해제할 수 없다');
        return true;
      }
      if (src.from === 'equip' && !canUnequipWeapon(state, src.slot)) return true;
      if (src.item.baseId === 'dungeonGold' && cmd.target === 'bag' && src.from === 'container') {
        const before = stackCount(src.item);
        const res = addToBag(state, src.item);
        if (res === 'none') {
          log(state, 'inventory', `골드 주머니가 없다`);
          return true;
        }
        if (res === 'all') removeFromSource(state, src);
        log(state, 'loot', `골드 주머니에 +${before - stackCount(src.item)}골드 합산 (${pouchGold(state)}G)`);
        return true;
      }
      if (cmd.target === 'pocket') {
        log(state, 'inventory', '안전 주머니는 없어졌다 · 공허 주머니를 쓰세요');
        return true;
      }
      if (src.from === 'equip' && src.slot === 'bag') return changeBag(state, null, src, false);
      const grid = cmd.target === 'bag' ? state.bag : state.pocket;
      const [cols, rows] = gridSize(state, cmd.target);
      const b = itemBase(src.item);
      const w = cmd.rot ? b.h : b.w;
      const h = cmd.rot ? b.w : b.h;
      if (!fitsAt(grid, cols, rows, cmd.x, cmd.y, w, h, src.from === cmd.target ? src.item.id : -1)) {
        log(state, 'inventory', '그 자리에는 들어가지 않는다');
        return true;
      }
      removeFromSource(state, src);
      grid.push({ item: src.item, x: cmd.x, y: cmd.y, rot: cmd.rot });
      if (src.from === 'container') {
        addTrainXp(state, 'search', 2);
        log(state, 'loot', `획득: ${itemTitle(src.item)}`);
      }
      return true;
    }
    case 'equip': {
      const src = findSource(state, cmd.itemId);
      if (src === null || src.from === 'equip') return true;
      if (!slotsForItem(state, src.item).includes(cmd.slot)) {
        log(state, 'inventory', '그 칸에는 낄 수 없다');
        return true;
      }
      if (wouldLoseLastBow(state, cmd.slot, src.item)) {
        log(state, 'inventory', '던전에서는 레인저의 마지막 활을 비활 무기로 교체할 수 없다');
        return true;
      }
      if (cmd.slot === 'bag') return changeBag(state, src.item, src, false);
      removeFromSource(state, src);
      const old = state.equipment[cmd.slot];
      state.equipment[cmd.slot] = src.item;
      if (old !== null && !placeInBag(state, old)) {
        dropToGround(state, old);
        log(state, 'inventory', `가방에 자리가 없어 내려놓았다: ${itemTitle(old)}`);
      }
      recomputeHero(state);
      log(state, 'inventory', `장착: ${itemTitle(src.item)}`);
      return true;
    }
    case 'unequip': {
      if (wouldLoseLastBow(state, cmd.slot)) {
        log(state, 'inventory', '던전에서는 레인저의 마지막 활을 해제할 수 없다');
        return true;
      }
      if (!canUnequipWeapon(state, cmd.slot)) return true;
      const item = state.equipment[cmd.slot];
      if (item === null) return true;
      if (cmd.slot === 'bag') return changeBag(state, null, { from: 'equip', item, slot: 'bag' }, false);
      if (!placeInBag(state, item)) {
        log(state, 'inventory', '가방에 자리가 없다');
        return true;
      }
      state.equipment[cmd.slot] = null;
      recomputeHero(state);
      log(state, 'inventory', `해제: ${itemTitle(item)}`);
      return true;
    }
    case 'drop': {
      const src = findSource(state, cmd.itemId);
      if (src === null || src.from === 'container') return true;
      if (src.item.baseId === 'goldPouch') {
        log(state, 'inventory', '골드 주머니는 버리거나 창고에 넣을 수 없다');
        return true;
      }
      if (src.from === 'equip' && wouldLoseLastBow(state, src.slot)) {
        log(state, 'inventory', '던전에서는 레인저의 마지막 활을 버릴 수 없다');
        return true;
      }
      if (src.from === 'equip' && !canUnequipWeapon(state, src.slot)) return true;
      if (src.from === 'equip' && src.slot === 'bag') return changeBag(state, null, src, true);
      const here = accessibleContainer(state);
      const cap = stashMaxOfState(state);
      if (state.phase === 'lobby' && here !== undefined && here.kind === 'stash' && !stashHasRoom(here, src.item, cap)) {
        log(state, 'warn', `창고가 가득 찼다 (${here.items.length}/${cap}) · 팔거나 정리한 뒤에 넣을 수 있다`);
        return true;
      }
      removeFromSource(state, src);
      dropToGround(state, src.item);
      log(state, 'inventory', `${state.phase === 'lobby' ? '창고에 넣었다' : '버렸다'}: ${itemTitle(src.item)}`);
      return true;
    }
    case 'pocket': {
      const src = findSource(state, cmd.itemId);
      if (src === null || src.from !== 'bag') return true;
      log(state, 'inventory', '안전 주머니는 없어졌다 · 공허 주머니를 쓰세요');
      return true;
    }
    case 'unpocket': {
      const src = findSource(state, cmd.itemId);
      if (src === null || src.from !== 'pocket') return true;
      const [bc, br] = bagDims(state);
      if (findFreeSpot(state.bag, bc, br, src.item) === null) {
        log(state, 'inventory', '가방에 자리가 없다');
        return true;
      }
      removeFromSource(state, src);
      placeInBag(state, src.item);
      return true;
    }
    case 'sealVoid': {
      if (state.phase !== 'explore') {
        log(state, 'inventory', '공허 주머니 봉인은 던전 탐험 중에만 할 수 있다');
        return true;
      }
      const pouchEntry = state.bag.find((e) => e.item.id === cmd.pouchId);
      const src = findSource(state, cmd.itemId);
      if (pouchEntry === undefined || src === null || src.from === 'equip') return true;
      const b = itemBase(src.item);
      const check = canSealInVoidPouch(pouchEntry.item, src.item, b.w, b.h);
      if (!check.ok) {
        log(state, 'inventory', `봉인 불가: ${check.reason ?? '넣을 수 없다'}`);
        return true;
      }
      removeFromSource(state, src);
      pouchEntry.item.sealed = src.item;
      if (src.from === 'container') addTrainXp(state, 'search', 2);
      log(state, src.from === 'container' ? 'loot' : 'inventory', `공허 주머니에 봉인했다: ${itemTitle(src.item)}`);
      return true;
    }
    case 'unsealVoid': {
      const pouchSrc = findSource(state, cmd.pouchId);
      if (pouchSrc === null || !isVoidPouch(pouchSrc.item)) return true;
      const sealed = pouchSrc.item.sealed;
      if (sealed === null || sealed === undefined) return true;
      if (pouchSrc.from === 'container') {
        if (state.phase !== 'lobby' || pouchSrc.container.kind !== 'stash') return true;
        const cap = stashMaxOfState(state);
        if (!stashHasRoom(pouchSrc.container, sealed, cap)) {
          log(state, 'warn', `창고가 가득 차서 봉인을 꺼낼 수 없다 (${pouchSrc.container.items.length}/${cap})`);
          return true;
        }
        pouchSrc.item.sealed = null;
        delete pouchSrc.item.sealed;
        pushStacked(pouchSrc.container.items, sealed);
        log(state, 'inventory', `공허 주머니에서 창고로 꺼냈다: ${itemTitle(sealed)}`);
        return true;
      }
      if (pouchSrc.from === 'bag') {
        if (!canFitInBag(state, sealed)) {
          log(state, 'inventory', '가방에 봉인을 꺼낼 빈칸이 없다');
          return true;
        }
        pouchSrc.item.sealed = null;
        delete pouchSrc.item.sealed;
        addToBag(state, sealed);
        log(state, 'inventory', `공허 주머니에서 꺼냈다: ${itemTitle(sealed)}`);
        return true;
      }
      return true;
    }
    default:
      return false;
  }
}

function changeBag(state: GameState, newBag: Item | null, src: Source, dropOld: boolean): boolean {
  const old = state.equipment.bag;
  const keep = state.bag.filter((e) => !(src.from === 'bag' && e.item.id === src.item.id));
  const extra: Item[] = [];
  if (newBag !== null && old !== null) extra.push(old);
  if (newBag === null && !dropOld && old !== null) extra.push(old);
  let fit = refitBag(state, newBag, keep, extra);
  let oldToGround = false;
  if (fit === null && newBag !== null && old !== null) {
    fit = refitBag(state, newBag, keep, []);
    oldToGround = fit !== null;
  }
  if (fit === null) {
    log(state, 'inventory', newBag === null ? '가방을 벗으면 물건이 다 안 들어간다 (먼저 비우세요)' : '새 가방이 작아서 물건이 다 안 들어간다 (먼저 비우세요)');
    return true;
  }
  if (src.from !== 'equip') removeFromSource(state, src);
  state.bag = fit.entries;
  state.equipment.bag = newBag;
  recomputeHero(state);
  for (const it of fit.overflow) {
    if (it.baseId !== 'goldPouch') dropToGround(state, it);
  }
  if ((dropOld || oldToGround) && old !== null) dropToGround(state, old);
  const [c, r] = bagDims(state);
  const moved = fit.overflow.length > 0 ? ` · 넘친 ${fit.overflow.length}개는 창고로` : '';
  log(state, 'inventory', newBag === null ? `가방을 벗었다: 가방 ${c}×${r}칸${moved}` : `가방 장착: ${itemTitle(newBag)} → ${c}×${r} = ${c * r}칸${moved}`);
  return true;
}

function log(state: GameState, type: EventType, text: string): void {
  state.events.push({ type, text });
}
