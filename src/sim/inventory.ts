// 칸 인벤토리 · 장비 · 안전 주머니 · 컨테이너(상자·시체·더미·창고)
import { BAG_COLS, BAG_ROWS, POCKET_COLS, POCKET_ROWS } from './constants';
import { CLASSES, isWeaponId, MONSTERS } from './data';
import { itemBase, itemTitle, MATERIAL_COST, rollChestItems } from './items';
import { CURVES, curve, deriveStats, type Stats } from './stats';
import type { Cmd, Container, ContainerKind, EquipSlot, EventType, GameState, GridEntry, Item, ItemOption, Monster } from './types';
import { clamp } from './util';

export const EQUIP_SLOTS: readonly EquipSlot[] = ['main', 'sub', 'head', 'chest', 'legs', 'feet', 'hands', 'cloak', 'ring1', 'ring2', 'neck'];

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
};

export function emptyEquipment(): Record<EquipSlot, Item | null> {
  return { main: null, sub: null, head: null, chest: null, legs: null, feet: null, hands: null, cloak: null, ring1: null, ring2: null, neck: null };
}

// ---- 칸 배치 ----------------------------------------------------------------

function occupied(entries: readonly GridEntry[], x: number, y: number): boolean {
  return entries.some((e) => {
    const b = itemBase(e.item);
    return x >= e.x && x < e.x + b.w && y >= e.y && y < e.y + b.h;
  });
}

/** 왼쪽 위부터 차례로 훑어 들어갈 첫 자리를 찾는다 */
export function findFreeSpot(entries: readonly GridEntry[], cols: number, rows: number, w: number, h: number): { x: number; y: number } | null {
  for (let y = 0; y + h <= rows; y++) {
    for (let x = 0; x + w <= cols; x++) {
      let ok = true;
      for (let dy = 0; dy < h && ok; dy++) for (let dx = 0; dx < w && ok; dx++) if (occupied(entries, x + dx, y + dy)) ok = false;
      if (ok) return { x, y };
    }
  }
  return null;
}

function placeIn(entries: GridEntry[], cols: number, rows: number, item: Item): boolean {
  const b = itemBase(item);
  const spot = findFreeSpot(entries, cols, rows, b.w, b.h);
  if (spot === null) return false;
  entries.push({ item, x: spot.x, y: spot.y });
  return true;
}

export function placeInBag(state: GameState, item: Item): boolean {
  return placeIn(state.bag, BAG_COLS, BAG_ROWS, item);
}

export function placeInPocket(state: GameState, item: Item): boolean {
  return placeIn(state.pocket, POCKET_COLS, POCKET_ROWS, item);
}

export function usedCells(entries: readonly GridEntry[]): number {
  let n = 0;
  for (const e of entries) n += itemBase(e.item).w * itemBase(e.item).h;
  return n;
}

// ---- 규칙 ------------------------------------------------------------------

/** 이 직업이 이 아이템을 끼울 수 있는 칸. 방패는 보조무기만 */
export function slotsForItem(state: GameState, item: Item): EquipSlot[] {
  const b = itemBase(item);
  if (b.classes !== null && !b.classes.includes(state.hero.classId)) return [];
  switch (b.slot) {
    case 'weapon':
      return item.baseId === 'roundShield' ? ['sub'] : ['main', 'sub'];
    case 'ring':
      return ['ring1', 'ring2'];
    case 'valuable':
      return [];
    default:
      return [b.slot];
  }
}

/** 안전 주머니: 비싼 잡템(보물)·반지·목걸이만. 무기와 방어구는 안 된다 */
export function pocketAllowed(item: Item): boolean {
  const s = itemBase(item).slot;
  return s === 'valuable' || s === 'ring' || s === 'neck';
}

/** 지금 손댈 수 있는 컨테이너: 로비에서는 창고, 던전에서는 발밑 */
export function accessibleContainer(state: GameState): Container | undefined {
  if (state.phase === 'lobby') return state.containers.find((c) => c.kind === 'stash');
  const h = state.hero;
  return state.containers.find((c) => c.kind !== 'stash' && c.x === h.x && c.y === h.y);
}

// ---- 장비 스탯 --------------------------------------------------------------

/** 장착한 장비를 스탯에 반영한다: 랜덤 옵션 · 방어도 · 장비 코스트 · 유니크 옵션 · 무기 */
export function recomputeHero(state: GameState): void {
  const h = state.hero;
  const stats: Stats = { ...CLASSES[h.classId].stats };
  let hp = 0;
  let power = 0;
  let cdr = 0;
  let judge = 0;
  let counter = 0;
  let retreat = 0;
  let armor = 0;
  let cost = 0;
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
      case 'hp':
        hp += o.value;
        return;
      case 'power':
        power += o.value;
        return;
      case 'cdr':
        cdr += o.value;
        return;
      case 'judge':
        judge += o.value;
        return;
      case 'counter':
        counter += o.value;
        return;
      case 'retreat':
        retreat += o.value;
        return;
    }
  };
  for (const slot of EQUIP_SLOTS) {
    const it = state.equipment[slot];
    if (it === null) continue;
    const b = itemBase(it);
    armor += b.armor;
    if (b.material !== null) cost += MATERIAL_COST[b.material];
    it.options.forEach(apply);
    if (it.unique !== null) apply(it.unique);
  }
  const d = deriveStats(stats, cost);
  d.maxHp += hp;
  d.powerPct += power;
  d.cdrPct = Math.min(50, d.cdrPct + cdr);
  const oldMax = h.maxHp;
  h.stats = stats;
  h.derived = d;
  h.maxHp = d.maxHp;
  h.hp = oldMax > 0 ? clamp(h.hp + (h.maxHp - oldMax), 1, h.maxHp) : h.maxHp;
  h.gear = { armor, armorPct: curve(CURVES.armor, armor), equipCost: cost, judgeMs: judge, counterPct: counter, retreatPct: retreat };
  const main = state.equipment.main;
  const sub = state.equipment.sub;
  const mainId = main !== null && isWeaponId(main.baseId) ? main.baseId : 'shortsword';
  const subId = sub !== null && isWeaponId(sub.baseId) ? sub.baseId : mainId;
  h.weapons = [mainId, subId];
}

// ---- 컨테이너 ----------------------------------------------------------------

function newContainer(state: GameState, kind: ContainerKind, x: number, y: number, label: string, items: Item[], generated: boolean): Container {
  const c: Container = { id: state.nextContainerId++, kind, x, y, label, items, generated };
  state.containers.push(c);
  return c;
}

export function addChest(state: GameState, x: number, y: number): void {
  newContainer(state, 'chest', x, y, '보물상자', [], false);
}

export function addStash(state: GameState, items: Item[]): void {
  const h = state.hero;
  newContainer(state, 'stash', h.x, h.y, '창고', items, true);
}

/** 몬스터가 쓰러진 자리에 시체가 남는다 (가져갈 것이 있을 때만) */
export function createCorpse(state: GameState, m: Monster, items: Item[]): void {
  if (items.length === 0) return;
  newContainer(state, 'corpse', m.x, m.y, `${MONSTERS[m.kind].name}의 시체`, items, true);
  log(state, 'loot', `${MONSTERS[m.kind].name}의 시체에 무언가 남아 있다`);
}

/** 발밑 컨테이너를 연다. 보물상자는 이때 내용물이 정해진다 */
export function openContainerHere(state: GameState): void {
  const c = accessibleContainer(state);
  if (c === undefined) return;
  if (c.kind === 'chest' && !c.generated) {
    const roll = rollChestItems(state);
    c.items = roll.items;
    c.generated = true;
    if (roll.potion) {
      state.hero.items.potion++;
      log(state, 'loot', '상자에서 회복 물약을 챙겼다');
    }
  }
  if (c.items.length > 0 || c.kind === 'chest') log(state, 'container', `${c.label}${c.items.length === 0 ? ' (비어 있다)' : ''}`);
}

/** 버린 물건은 발밑 컨테이너에 쌓인다. 로비에서는 창고로 */
function dropToGround(state: GameState, item: Item): void {
  const here = accessibleContainer(state);
  if (here !== undefined) {
    here.items.push(item);
    return;
  }
  const h = state.hero;
  newContainer(state, 'pile', h.x, h.y, '버린 물건', [item], true);
}

// ---- 명령 ------------------------------------------------------------------

function removeEntry(entries: GridEntry[], itemId: number): Item | null {
  const i = entries.findIndex((e) => e.item.id === itemId);
  if (i < 0) return null;
  return entries.splice(i, 1)[0].item;
}

function findEquipped(state: GameState, itemId: number): EquipSlot | null {
  for (const s of EQUIP_SLOTS) if (state.equipment[s]?.id === itemId) return s;
  return null;
}

/** 인벤토리 명령을 처리했으면 true */
export function handleInventoryCmd(state: GameState, cmd: Cmd): boolean {
  if (cmd === null) return false;
  switch (cmd.kind) {
    case 'take': {
      const c = accessibleContainer(state);
      if (c === undefined || c.id !== cmd.containerId) return true;
      const i = c.items.findIndex((it) => it.id === cmd.itemId);
      if (i < 0) return true;
      const item = c.items[i];
      if (!placeInBag(state, item)) {
        log(state, 'inventory', `가방에 자리가 없다: ${itemTitle(item)}`);
        return true;
      }
      c.items.splice(i, 1);
      log(state, 'loot', `획득: ${itemTitle(item)}`);
      return true;
    }
    case 'equip': {
      const entry = state.bag.find((e) => e.item.id === cmd.itemId);
      if (entry === undefined || !slotsForItem(state, entry.item).includes(cmd.slot)) return true;
      const item = removeEntry(state.bag, cmd.itemId);
      if (item === null) return true;
      const old = state.equipment[cmd.slot];
      state.equipment[cmd.slot] = item;
      if (old !== null && !placeInBag(state, old)) {
        dropToGround(state, old);
        log(state, 'inventory', `가방에 자리가 없어 내려놓았다: ${itemTitle(old)}`);
      }
      recomputeHero(state);
      log(state, 'inventory', `장착: ${itemTitle(item)}`);
      return true;
    }
    case 'unequip': {
      if (cmd.slot === 'main' || cmd.slot === 'sub') return true; // 무기는 다른 무기로 바꿔서만 교체
      const item = state.equipment[cmd.slot];
      if (item === null) return true;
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
      let item = removeEntry(state.bag, cmd.itemId) ?? removeEntry(state.pocket, cmd.itemId);
      if (item === null) {
        const slot = findEquipped(state, cmd.itemId);
        if (slot === null || slot === 'main' || slot === 'sub') return true;
        item = state.equipment[slot];
        state.equipment[slot] = null;
        recomputeHero(state);
      }
      if (item === null) return true;
      dropToGround(state, item);
      log(state, 'inventory', `${state.phase === 'lobby' ? '창고에 넣었다' : '버렸다'}: ${itemTitle(item)}`);
      return true;
    }
    case 'pocket': {
      const entry = state.bag.find((e) => e.item.id === cmd.itemId);
      if (entry === undefined) return true;
      if (!pocketAllowed(entry.item)) {
        log(state, 'inventory', '안전 주머니에는 보물·반지·목걸이만 넣을 수 있다');
        return true;
      }
      const b = itemBase(entry.item);
      if (findFreeSpot(state.pocket, POCKET_COLS, POCKET_ROWS, b.w, b.h) === null) {
        log(state, 'inventory', '안전 주머니에 자리가 없다');
        return true;
      }
      const item = removeEntry(state.bag, cmd.itemId);
      if (item === null) return true;
      placeInPocket(state, item);
      log(state, 'inventory', `안전 주머니에 넣었다: ${itemTitle(item)}`);
      return true;
    }
    case 'unpocket': {
      const entry = state.pocket.find((e) => e.item.id === cmd.itemId);
      if (entry === undefined) return true;
      const b = itemBase(entry.item);
      if (findFreeSpot(state.bag, BAG_COLS, BAG_ROWS, b.w, b.h) === null) {
        log(state, 'inventory', '가방에 자리가 없다');
        return true;
      }
      const item = removeEntry(state.pocket, cmd.itemId);
      if (item !== null) placeInBag(state, item);
      return true;
    }
    default:
      return false;
  }
}

function log(state: GameState, type: EventType, text: string): void {
  state.events.push({ type, text });
}
