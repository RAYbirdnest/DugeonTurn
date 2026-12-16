// 골드 공방 1/2 (v0.63):
// - 출정 장비 보험: 부위별·일괄 가입(1판 유효), 던전 사망 시 가입 장비 각각 50% 확률로 창고 귀환
// - 암시장 미확인 보급 상자 3종: 상자별 최대 3개 · 10분당 +1 자동 입고 · 등급별 단계적 빛줄기 개봉
import type { ClassId } from './sim/data';
import { ITEM_BASES, makeArtifactItem, rollItemOf, type LootCtx } from './sim/items';
import { jewelSetOfBase } from './sim/sets';
import type { EquipSlot, Item, Rarity } from './sim/types';

const STORAGE_KEY = 'dungeonturn.goldSinks.v1';

// ---- 출정 장비 보험 (사망 시 부위별 50% 확률 창고 귀환) -------------------------

export const INSURANCE_RECOVERY_PCT = 50;

export const INSURANCE_COST: Record<Rarity, number> = {
  plain: 40,
  common: 80,
  uncommon: 160,
  rare: 320,
  legendary: 650,
  unique: 1200,
  artifact: 2000,
  named: 900,
};

export interface InsuredEntry {
  fp: string;
  item: Item;
}

export function isInsurableSlot(slot: EquipSlot, item: Item | null): item is Item {
  if (item === null || slot === 'bag' || slot === 'pouch') return false;
  const b = ITEM_BASES[item.baseId];
  if (b === undefined) return false;
  return b.slot !== 'bag' && b.slot !== 'pouch' && b.slot !== 'consumable' && b.slot !== 'material' && b.slot !== 'gold';
}

export function insuranceCostOf(item: Item): number {
  return INSURANCE_COST[item.rarity] ?? 100;
}

/** 출정 전 장비 교체 꼼수를 막기 위한 아이템 지문 문자열 */
export function itemFingerprint(item: Item): string {
  const opts = item.options.map((o) => `${o.key}:${o.value}`).join(',');
  const uq = item.unique !== null ? `${item.unique.key}:${item.unique.value}` : '';
  return `${item.baseId}|${item.rarity}|${item.name ?? ''}|${item.artifactId ?? ''}|${opts}|${uq}`;
}

export function isSlotInsured(gs: GoldSinksState, classId: ClassId, slot: EquipSlot, item: Item | null): boolean {
  if (!isInsurableSlot(slot, item)) return false;
  const entry = gs.insuredByClass[classId]?.[slot];
  return entry !== undefined && entry.fp === itemFingerprint(item);
}

/** 출정 시점에 실제 착용 중인 보험 장비만 유효 스냅샷으로 확정한다 */
export function commitRunInsurance(gs: GoldSinksState, classId: ClassId, equipment: Record<EquipSlot, Item | null>): GoldSinksState {
  const clsIns = gs.insuredByClass[classId];
  const inRunInsurance: Item[] = [];
  if (clsIns !== undefined) {
    for (const [sl, entry] of Object.entries(clsIns) as [EquipSlot, InsuredEntry][]) {
      const worn = equipment[sl];
      if (isInsurableSlot(sl, worn) && itemFingerprint(worn) === entry.fp) {
        inRunInsurance.push({
          ...worn,
          options: worn.options.map((o) => ({ ...o })),
          unique: worn.unique === null ? null : { ...worn.unique },
        });
      }
    }
  }
  const nextInsured = { ...gs.insuredByClass };
  delete nextInsured[classId];
  return { ...gs, insuredByClass: nextInsured, inRunInsurance };
}

/** 던전 종료 시 보험을 정산한다 (사망 시 부위별 50% 확률 창고 귀환 · 탈출 시 1판 보험 소멸) */
export function settleRunInsurance(gs: GoldSinksState, escaped: boolean): { next: GoldSinksState; recovered: Item[]; lostCount: number } {
  const recovered: Item[] = [];
  let lostCount = 0;
  if (!escaped && gs.inRunInsurance.length > 0) {
    for (const it of gs.inRunInsurance) {
      if (Math.random() * 100 < INSURANCE_RECOVERY_PCT) recovered.push(it);
      else lostCount++;
    }
  }
  return {
    next: { ...gs, inRunInsurance: [] },
    recovered,
    lostCount,
  };
}

// ---- 암시장 미확인 보급 상자 (최대 3개 · 10분당 +1 자동 입고) --------------------

export type CrateTier = 'supply' | 'blackmarket' | 'abyss';

export const CRATE_TIERS: readonly CrateTier[] = ['supply', 'blackmarket', 'abyss'];
export const CRATE_MAX_STOCK = 3;
export const CRATE_REGEN_MS = 10 * 60 * 1000;

export interface CrateStockEntry {
  count: number;
  /** 마지막 회복 기준 시각(epoch ms). count === CRATE_MAX_STOCK이면 0 */
  updatedAt: number;
}

export interface CrateDef {
  tier: CrateTier;
  name: string;
  cost: number;
  color: string;
  desc: string;
  oddsText: string;
  /** [등급, 가중치(합 1000)] */
  weights: readonly (readonly [Rarity, number])[];
}

export const CRATES: Record<CrateTier, CrateDef> = {
  supply: {
    tier: 'supply',
    name: '일반 보급 상자',
    cost: 350,
    color: '#6fe08a',
    desc: '던전 보급대에서 회수한 장비 상자. 초·중반 장비 보강용.',
    oddsText: '흔함 38% · 희귀 40% · 매우 희귀 18% · 전설적 3.5% · 유일한 0.5%',
    weights: [
      ['common', 380],
      ['uncommon', 400],
      ['rare', 180],
      ['legendary', 35],
      ['unique', 5],
    ],
  },
  blackmarket: {
    tier: 'blackmarket',
    name: '암시장 고급 상자',
    cost: 900,
    color: '#b87dff',
    desc: '밀수업자가 엄선한 고급 장비 상자. 매우 희귀~전설적 주력.',
    oddsText: '희귀 32% · 매우 희귀 42% · 전설적 20% · 유일한 5.5% · 유물 0.5%',
    weights: [
      ['uncommon', 320],
      ['rare', 420],
      ['legendary', 200],
      ['unique', 55],
      ['artifact', 5],
    ],
  },
  abyss: {
    tier: 'abyss',
    name: '심연의 밀수 상자',
    cost: 2200,
    color: '#ff6454',
    desc: '심층에서 빼돌린 최상급 금고. 유일한·전용 유물 도전용.',
    oddsText: '매우 희귀 34% · 전설적 42% · 유일한 22% · 전용 유물 2.0%',
    weights: [
      ['rare', 340],
      ['legendary', 420],
      ['unique', 220],
      ['artifact', 20],
    ],
  },
};

const CRATE_EQUIP_IDS: readonly string[] = Object.keys(ITEM_BASES).filter((id) => {
  const sl = ITEM_BASES[id].slot;
  return (
    sl !== 'valuable' &&
    sl !== 'bag' &&
    sl !== 'consumable' &&
    sl !== 'material' &&
    sl !== 'pouch' &&
    sl !== 'gold' &&
    jewelSetOfBase(id) === null
  );
});

/** 현재 시각 기준으로 10분당 +1 자동 입고를 반영한 재고와 다음 회복까지 남은 ms를 반환한다 */
export function crateStockAt(entry: CrateStockEntry, nowEpochMs: number): { count: number; updatedAt: number; nextInMs: number } {
  let count = Math.max(0, Math.min(CRATE_MAX_STOCK, Math.floor(entry.count)));
  let updatedAt = entry.updatedAt > 0 ? entry.updatedAt : nowEpochMs;
  if (count >= CRATE_MAX_STOCK) {
    return { count: CRATE_MAX_STOCK, updatedAt: 0, nextInMs: 0 };
  }
  const elapsed = Math.max(0, nowEpochMs - updatedAt);
  const gained = Math.floor(elapsed / CRATE_REGEN_MS);
  if (gained > 0) {
    count = Math.min(CRATE_MAX_STOCK, count + gained);
    updatedAt = count >= CRATE_MAX_STOCK ? 0 : updatedAt + gained * CRATE_REGEN_MS;
  }
  const nextInMs = count >= CRATE_MAX_STOCK ? 0 : Math.max(0, CRATE_REGEN_MS - (nowEpochMs - updatedAt));
  return { count, updatedAt, nextInMs };
}

/** 상자 1개를 소모하고 새 재고 상태를 반환한다 (재고 부족 시 null) */
export function consumeCrateStock(entry: CrateStockEntry, nowEpochMs: number): CrateStockEntry | null {
  const cur = crateStockAt(entry, nowEpochMs);
  if (cur.count <= 0) return null;
  const nextCount = cur.count - 1;
  const nextUpdated = cur.count >= CRATE_MAX_STOCK ? nowEpochMs : cur.updatedAt;
  return { count: nextCount, updatedAt: nextUpdated };
}

export function formatCrateTimer(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** 상자 등급 확률표에 따라 장비 1개를 생성한다 (전용 유물 포함) */
export function rollCrateItem(tier: CrateTier, nextItemId: number): { item: Item; nextItemId: number } {
  const def = CRATES[tier];
  const roll = Math.floor(Math.random() * 1000);
  let acc = 0;
  let rarity: Rarity = def.weights[0][0];
  for (const [r, w] of def.weights) {
    acc += w;
    if (roll < acc) {
      rarity = r;
      break;
    }
  }
  const ctx: LootCtx = {
    lootRng: Math.max(1, Math.floor(Math.random() * 0x7ffffff0)),
    nextItemId,
    phaseIdx: 3,
    difficulty: tier === 'abyss' ? 'nightmare' : 'normal',
  };
  const item = rarity === 'artifact' ? makeArtifactItem(ctx) : rollItemOf(ctx, CRATE_EQUIP_IDS, rarity);
  return { item, nextItemId: ctx.nextItemId };
}

// ---- 상태 보관 및 정제 ----------------------------------------------------------

export interface GoldSinksState {
  insuredByClass: Partial<Record<ClassId, Partial<Record<EquipSlot, InsuredEntry>>>>;
  inRunInsurance: Item[];
  crates: Record<CrateTier, CrateStockEntry>;
}

export function emptyGoldSinks(): GoldSinksState {
  return {
    insuredByClass: {},
    inRunInsurance: [],
    crates: {
      supply: { count: CRATE_MAX_STOCK, updatedAt: 0 },
      blackmarket: { count: CRATE_MAX_STOCK, updatedAt: 0 },
      abyss: { count: CRATE_MAX_STOCK, updatedAt: 0 },
    },
  };
}

function cleanOneSavedItem(raw: unknown): Item | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const x = raw as Record<string, unknown>;
  if (typeof x.baseId !== 'string' || !(x.baseId in ITEM_BASES)) return null;
  if (typeof x.rarity !== 'string' || !(x.rarity in INSURANCE_COST)) return null;
  const opts = Array.isArray(x.options)
    ? x.options
        .filter((o): o is { key: string; value: number } => typeof o === 'object' && o !== null && typeof (o as Record<string, unknown>).key === 'string' && typeof (o as Record<string, unknown>).value === 'number')
        .map((o) => ({ key: o.key as Item['options'][number]['key'], value: Math.floor(o.value) }))
    : [];
  const uqRaw = x.unique;
  const unique =
    typeof uqRaw === 'object' && uqRaw !== null && typeof (uqRaw as Record<string, unknown>).key === 'string' && typeof (uqRaw as Record<string, unknown>).value === 'number'
      ? { key: (uqRaw as Record<string, unknown>).key as Item['options'][number]['key'], value: Math.floor((uqRaw as Record<string, unknown>).value as number) }
      : null;
  const out: Item = {
    id: typeof x.id === 'number' && Number.isFinite(x.id) ? Math.floor(x.id) : 1,
    baseId: x.baseId,
    rarity: x.rarity as Rarity,
    options: opts,
    unique,
  };
  if (typeof x.name === 'string' && x.name.length > 0) out.name = x.name.slice(0, 40);
  if (typeof x.artifactId === 'string' && x.artifactId.length > 0) out.artifactId = x.artifactId as Item['artifactId'];
  return out;
}

export function cleanGoldSinks(raw: unknown): GoldSinksState {
  const base = emptyGoldSinks();
  if (typeof raw !== 'object' || raw === null) return base;
  const r = raw as Record<string, unknown>;

  if (typeof r.insuredByClass === 'object' && r.insuredByClass !== null) {
    const byClass: GoldSinksState['insuredByClass'] = {};
    for (const cls of ['warrior', 'barbarian', 'rogue', 'ranger', 'mage'] as const) {
      const cRaw = (r.insuredByClass as Record<string, unknown>)[cls];
      if (typeof cRaw !== 'object' || cRaw === null) continue;
      const slots: Partial<Record<EquipSlot, InsuredEntry>> = {};
      for (const [sl, ev] of Object.entries(cRaw as Record<string, unknown>)) {
        if (typeof ev !== 'object' || ev === null) continue;
        const eObj = ev as Record<string, unknown>;
        const it = cleanOneSavedItem(eObj.item);
        if (it !== null && typeof eObj.fp === 'string') {
          slots[sl as EquipSlot] = { fp: eObj.fp, item: it };
        }
      }
      if (Object.keys(slots).length > 0) byClass[cls] = slots;
    }
    base.insuredByClass = byClass;
  }

  if (Array.isArray(r.inRunInsurance)) {
    base.inRunInsurance = r.inRunInsurance.map(cleanOneSavedItem).filter((x): x is Item => x !== null).slice(0, 12);
  }

  if (typeof r.crates === 'object' && r.crates !== null) {
    const cr = r.crates as Record<string, unknown>;
    for (const t of CRATE_TIERS) {
      const tv = cr[t];
      if (typeof tv === 'object' && tv !== null) {
        const to = tv as Record<string, unknown>;
        const cnt = typeof to.count === 'number' && Number.isFinite(to.count) ? Math.max(0, Math.min(CRATE_MAX_STOCK, Math.floor(to.count))) : CRATE_MAX_STOCK;
        const upd = typeof to.updatedAt === 'number' && Number.isFinite(to.updatedAt) && to.updatedAt >= 0 ? Math.floor(to.updatedAt) : 0;
        base.crates[t] = { count: cnt, updatedAt: cnt >= CRATE_MAX_STOCK ? 0 : upd };
      }
    }
  }
  return base;
}

export function loadGoldSinks(): GoldSinksState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return emptyGoldSinks();
    return cleanGoldSinks(JSON.parse(raw));
  } catch {
    return emptyGoldSinks();
  }
}

export function saveGoldSinks(gs: GoldSinksState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(gs));
  } catch {
    // 저장 공간 부족 등은 조용히 무시
  }
}

/** 홈 화면 골드 공방 버튼의 요약 배지 문자열 */
export function goldWorkshopSummary(gs: GoldSinksState, classId: ClassId, equipment: Record<EquipSlot, Item | null>): string {
  let insCnt = 0;
  for (const [sl, it] of Object.entries(equipment) as [EquipSlot, Item | null][]) {
    if (isSlotInsured(gs, classId, sl, it)) insCnt++;
  }
  if (insCnt > 0) return `보험 ${insCnt}부위 · 암시장`;
  return '장비 보험 · 암시장 상자';
}
