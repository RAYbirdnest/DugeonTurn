// 로비 상인 5명: 포션 상인 · 무기 상인 · 방어구 상인 · 마법 서적상 · 암시장 중개인 (+ 제작 NPC 보석 세공사 오린).
// 장비는 레어까지만 팔고, 우호도가 오를수록 더 높은 등급(커먼 → 언커먼 → 레어)을 들여놓는다.
// 우호도는 상인이 주는 의뢰(잡템 가져오기 · 몬스터 처치)를 끝내면 오른다.
// 입고는 판이 끝날 때마다 바뀐다. 지금은 브라우저에서 굴리고, Firebase 연동 후에는 서버가 정한다.
import type { ItemId, MonsterKind } from './sim/data';
import { isWeaponId, MONSTERS, WEAPONS } from './sim/data';
import { baseIdsWhere, COMMON_MATERIAL_IDS, isPlayableBase, itemBase, ITEM_BASES, itemValue, makeItem, RARITIES, RARITY_LABEL, rollItemOf, type LootCtx } from './sim/items';
import { isForgeCraftBase } from './sim/forge';
import { ITEM_SET_BY_BASE } from './sim/sets';
import type { Item, Rarity } from './sim/types';

export type MerchantId = 'potion' | 'weapon' | 'armor' | 'arcane' | 'broker';
export const MERCHANT_IDS: readonly MerchantId[] = ['potion', 'weapon', 'armor', 'arcane', 'broker'];

export type QuestDef =
  | { kind: 'fetch'; baseId: string; count: number; affinity: number; gold: number }
  | { kind: 'kill'; monster: MonsterKind; count: number; affinity: number; gold: number };

export interface MerchantDef {
  name: string;
  /** 무엇을 파는 상인인지 */
  title: string;
  color: string;
  greeting: string;
  /** 입고되는 장비 베이스 (포션 상인은 없음) */
  pool: readonly string[];
  /** 입고 칸 수 */
  stockSize: number;
  /** 늘 파는 소모품과 기본 가격 */
  consumables: readonly { id: ItemId; price: number }[];
  /** 순서대로 하나씩 주는 의뢰 */
  quests: readonly QuestDef[];
}

const WEAPON_IDS = baseIdsWhere((b) => b.slot === 'weapon' && isPlayableBase(b)).filter((id) => !isForgeCraftBase(id));
const ARMOR_IDS = baseIdsWhere((b) => b.slot !== 'weapon' && b.slot !== 'valuable' && b.slot !== 'consumable' && b.slot !== 'material' && b.slot !== 'pouch' && b.slot !== 'gold' && isPlayableBase(b)).filter((id) => !(id in ITEM_SET_BY_BASE) && !isForgeCraftBase(id));
const ARCANE_IDS = [
  ...baseIdsWhere((b) => b.slot === 'weapon' && isPlayableBase(b)).filter((id) => isWeaponId(id) && WEAPONS[id].ranged),
  ...baseIdsWhere((b) => b.material === 'cloth' && isPlayableBase(b)),
].filter((id) => !(id in ITEM_SET_BY_BASE) && !isForgeCraftBase(id));
const BROKER_IDS = baseIdsWhere((b) => (b.slot === 'ring' || b.slot === 'neck' || b.slot === 'bag') && isPlayableBase(b)).filter((id) => !(id in ITEM_SET_BY_BASE));

export const MERCHANTS: Record<MerchantId, MerchantDef> = {
  potion: {
    name: '약초상 엘라',
    title: '포션 상인',
    color: '#5fd16a',
    greeting: '물약은 넉넉히. 던전에선 숨 돌릴 틈이 없으니까.',
    pool: [],
    stockSize: 0,
    consumables: [
      { id: 'potion', price: 30 },
      { id: 'axe', price: 20 },
      { id: 'star', price: 18 },
    ],
    quests: [
      { kind: 'kill', monster: 'goblin', count: 3, affinity: 40, gold: 60 },
      { kind: 'fetch', baseId: 'goldCoins', count: 2, affinity: 60, gold: 80 },
      { kind: 'kill', monster: 'ghoul', count: 3, affinity: 80, gold: 120 },
      { kind: 'fetch', baseId: 'ancientScroll', count: 1, affinity: 100, gold: 200 },
    ],
  },
  weapon: {
    name: '대장장이 브론',
    title: '무기 상인',
    color: '#ff9a4a',
    greeting: '날 선 물건만 판다. 실력을 보여 주면 더 좋은 걸 꺼내 주지.',
    pool: WEAPON_IDS,
    stockSize: 5,
    consumables: [],
    quests: [
      { kind: 'kill', monster: 'skeletonArcher', count: 2, affinity: 40, gold: 60 },
      { kind: 'fetch', baseId: 'silverGoblet', count: 1, affinity: 60, gold: 100 },
      { kind: 'kill', monster: 'goblin', count: 5, affinity: 80, gold: 120 },
      { kind: 'kill', monster: 'stalker', count: 1, affinity: 120, gold: 300 },
    ],
  },
  armor: {
    name: '갑옷장이 하넬',
    title: '방어구 상인',
    color: '#5aa0ff',
    greeting: '살아 돌아오는 게 제일 큰 이문이지. 방어구·장신구, 그리고 넉넉한 배낭을 다룬다.',
    pool: ARMOR_IDS,
    stockSize: 6,
    consumables: [],
    quests: [
      { kind: 'fetch', baseId: 'ruby', count: 1, affinity: 40, gold: 80 },
      { kind: 'kill', monster: 'ghoul', count: 2, affinity: 60, gold: 80 },
      { kind: 'fetch', baseId: 'goldIdol', count: 1, affinity: 100, gold: 250 },
      { kind: 'kill', monster: 'skeletonArcher', count: 4, affinity: 80, gold: 150 },
    ],
  },
  arcane: {
    name: '마법 서적상 셀렌',
    title: '마법·원거리 상인',
    color: '#72d8ff',
    greeting: '활시위와 비전 룬은 같은 결이지. 지팡이·마도서·활과 가벼운 천 갑옷을 들여온다.',
    pool: ARCANE_IDS,
    stockSize: 6,
    consumables: [],
    quests: [
      { kind: 'kill', monster: 'cultist', count: 2, affinity: 40, gold: 70 },
      { kind: 'fetch', baseId: 'manaCrystal', count: 1, affinity: 60, gold: 110 },
      { kind: 'kill', monster: 'wraith', count: 3, affinity: 80, gold: 150 },
      { kind: 'fetch', baseId: 'ancientScroll', count: 2, affinity: 100, gold: 240 },
    ],
  },
  broker: {
    name: '암시장 중개인 마르코',
    title: '장신구·재료 중개인',
    color: '#ffd24a',
    greeting: '반지·목걸이·배낭에 귀한 재료까지. 보물을 넘기면 시세보다 후하게 쳐 주지.',
    pool: BROKER_IDS,
    stockSize: 4,
    consumables: [{ id: 'key', price: 120 }],
    quests: [
      { kind: 'fetch', baseId: 'silverCoins', count: 2, affinity: 40, gold: 65 },
      { kind: 'kill', monster: 'orc', count: 3, affinity: 60, gold: 110 },
      { kind: 'fetch', baseId: 'sapphire', count: 1, affinity: 80, gold: 160 },
      { kind: 'kill', monster: 'mimic', count: 1, affinity: 100, gold: 280 },
    ],
  },
};

// ---- 우호도 ----------------------------------------------------------------

/** 레벨이 오르는 우호도 (Lv1 0 · Lv2 100 · Lv3 250) */
export const AFFINITY_LEVELS: readonly number[] = [0, 100, 250];
/** 레벨별 장비 판매 등급 상한 (매우 희귀가 최대) */
const LEVEL_CAP: readonly Rarity[] = ['common', 'uncommon', 'rare'];
const MERCH_RARITIES: readonly Rarity[] = ['plain', 'common', 'uncommon', 'rare'];
/** 레벨별 입고 등급 확률(%) [평범, 흔함, 희귀, 매우 희귀] */
const LEVEL_WEIGHTS: readonly (readonly number[])[] = [
  [55, 45, 0, 0],
  [25, 45, 30, 0],
  [0, 35, 40, 25],
];
/** 포션 상인 레벨별 할인(%) */
const POTION_DISCOUNT: readonly number[] = [0, 10, 20];
/** 암시장 중개인 마르코 우호도별 보물(잡템) 판매가 추가 보너스(%) */
const BROKER_VALUABLE_BONUS: readonly number[] = [5, 12, 20];

export function affinityLevel(affinity: number): number {
  let lv = 1;
  for (let i = 1; i < AFFINITY_LEVELS.length; i++) if (affinity >= AFFINITY_LEVELS[i]) lv = i + 1;
  return lv;
}

/** 다음 레벨까지 필요한 우호도 (최고 레벨이면 null) */
export function nextLevelAt(affinity: number): number | null {
  const lv = affinityLevel(affinity);
  return lv >= AFFINITY_LEVELS.length ? null : AFFINITY_LEVELS[lv];
}

export function rarityCap(affinity: number): Rarity {
  return LEVEL_CAP[affinityLevel(affinity) - 1];
}

/** 암시장 중개인 마르코 우호도 → 보물 판매가 추가 +% (은신처 보물 감정대와 합산) */
export function brokerValuableBonusPct(affinity: number): number {
  return BROKER_VALUABLE_BONUS[affinityLevel(affinity) - 1] ?? 5;
}

/** 이 레벨에서 상인이 주는 혜택 한 줄 */
export function levelPerk(id: MerchantId, affinity: number): string {
  const lv = affinityLevel(affinity);
  if (id === 'potion') return lv === 1 ? '정가' : `소모품 ${POTION_DISCOUNT[lv - 1]}% 할인`;
  const cap = rarityCap(affinity);
  if (id === 'broker') return `${RARITY_LABEL[cap]} · 보물 판매가 +${brokerValuableBonusPct(affinity)}%`;
  return `${RARITY_LABEL[cap]}까지 판매`;
}

// ---- 상인별 상태 (저장) ---------------------------------------------------------

export interface MerchantState {
  affinity: number;
  /** 지금 진행 중인 의뢰 순번 (quests.length면 모두 끝남) */
  questIdx: number;
  /** 처치 의뢰 진행 (탈출할 때 반영) */
  progress: number;
  /** 지금 들여놓은 장비 */
  stock: Item[];
  /** 이번 입고를 이미 굴렸는지 (판이 끝나면 false로 돌아가 새로 들여놓는다) */
  stocked: boolean;
}

export type MerchantsState = Record<MerchantId, MerchantState>;

export function emptyMerchants(): MerchantsState {
  const m = {} as MerchantsState;
  for (const id of MERCHANT_IDS) m[id] = { affinity: 0, questIdx: 0, progress: 0, stock: [], stocked: false };
  return m;
}

// ---- 입고와 가격 --------------------------------------------------------------

function lootCtx(): LootCtx {
  return { lootRng: (Math.random() * 4294967296) >>> 0, nextItemId: 1, phaseIdx: 0 };
}

/** 우호도에 맞는 등급으로 새로 들여놓는다 */
export function rollStock(id: MerchantId, affinity: number): Item[] {
  const def = MERCHANTS[id];
  if (def.pool.length === 0) return [];
  const ctx = lootCtx();
  const weights = LEVEL_WEIGHTS[affinityLevel(affinity) - 1];
  const out: Item[] = [];
  for (let i = 0; i < def.stockSize; i++) {
    let r = Math.floor(Math.random() * 100);
    let rarity: Rarity = 'plain';
    for (let k = 0; k < weights.length; k++) {
      if (r < weights[k]) {
        rarity = MERCH_RARITIES[k];
        break;
      }
      r -= weights[k];
    }
    out.push(rollItemOf(ctx, def.pool, rarity));
  }
  // 방어구 상인은 가방을 늘 하나는 들여놓는다 (같은 확률로 등급을 굴린다)
  if (id === 'armor' && out.length > 0 && !out.some((it) => itemBase(it).slot === 'bag')) {
    out[out.length - 1] = rollItemOf(ctx, ['backpack', 'scoutPack', 'expeditionPack'], out[out.length - 1].rarity);
  }
  // 좋은 물건이 위로
  out.sort((a, b) => RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity) || itemValue(b) - itemValue(a));
  // 암시장 중개인 마르코: 일반 제작 재료 2종(각 2~3개)을 매 판 소량 함께 들여놓는다
  if (id === 'broker' && COMMON_MATERIAL_IDS.length > 0) {
    const picked: string[] = [];
    for (let k = 0; k < 2; k++) {
      const cand = COMMON_MATERIAL_IDS.filter((m) => !picked.includes(m));
      const pool = cand.length > 0 ? cand : COMMON_MATERIAL_IDS;
      const matId = pool[Math.floor(Math.random() * pool.length)];
      picked.push(matId);
      const cnt = 2 + Math.floor(Math.random() * 2);
      out.push(makeItem(ctx, matId, 'plain', cnt));
    }
  }
  return out;
}

/** 장비 구매 가격: 가치의 3배 */
export function buyPrice(item: Item): number {
  return itemValue(item) * 3;
}

/** 소모품 구매 가격 (포션 상인 우호도 할인) */
export function consumablePrice(id: MerchantId, basePrice: number, affinity: number): number {
  if (id !== 'potion') return basePrice;
  return Math.max(1, Math.round((basePrice * (100 - POTION_DISCOUNT[affinityLevel(affinity) - 1])) / 100));
}

// ---- 의뢰 ------------------------------------------------------------------

export function currentQuest(id: MerchantId, st: MerchantState): QuestDef | null {
  return MERCHANTS[id].quests[st.questIdx] ?? null;
}

export function questText(q: QuestDef): string {
  if (q.kind === 'fetch') return `${ITEM_BASES[q.baseId].name} ${q.count}개 가져오기`;
  return `${MONSTERS[q.monster].name} ${q.count}마리 처치`;
}

/** 창고에 있는 의뢰 물건 수 (등급 무관) */
export function fetchHave(stash: readonly Item[], q: QuestDef): number {
  if (q.kind !== 'fetch') return 0;
  return stash.filter((it) => it.baseId === q.baseId).reduce((a, it) => a + (it.count ?? 1), 0);
}

export function questDone(st: MerchantState, q: QuestDef, stash: readonly Item[]): boolean {
  return q.kind === 'fetch' ? fetchHave(stash, q) >= q.count : st.progress >= q.count;
}

/** 탈출에 성공했을 때: 이번 판 처치 수를 진행 중인 처치 의뢰에 더한다 (죽으면 반영되지 않음) */
export function applyKills(merchants: MerchantsState, kills: Partial<Record<MonsterKind, number>>): MerchantsState {
  const out = { ...merchants };
  for (const id of MERCHANT_IDS) {
    const st = merchants[id];
    const q = currentQuest(id, st);
    if (q === null || q.kind !== 'kill') continue;
    const n = kills[q.monster] ?? 0;
    if (n > 0) out[id] = { ...st, progress: Math.min(q.count, st.progress + n) };
  }
  return out;
}

/** 판이 끝났다: 모든 상인이 새로 들여놓는다 */
export function markRestock(merchants: MerchantsState): MerchantsState {
  const out = { ...merchants };
  for (const id of MERCHANT_IDS) out[id] = { ...merchants[id], stocked: false };
  return out;
}

/** 저장본 검사: 모양이 어긋난 값은 기본값으로 */
export function cleanMerchants(raw: unknown, cleanItem: (v: unknown) => Item | null): MerchantsState {
  const out = emptyMerchants();
  if (typeof raw !== 'object' || raw === null) return out;
  const r = raw as Record<string, unknown>;
  for (const id of MERCHANT_IDS) {
    const v = r[id];
    if (typeof v !== 'object' || v === null) continue;
    const m = v as Record<string, unknown>;
    const num = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.floor(x)) : 0);
    out[id] = {
      affinity: num(m.affinity),
      questIdx: Math.min(num(m.questIdx), MERCHANTS[id].quests.length),
      progress: num(m.progress),
      stock: Array.isArray(m.stock) ? m.stock.map(cleanItem).filter((it): it is Item => it !== null) : [],
      stocked: m.stocked === true,
    };
  }
  return out;
}
