// 골드 공방 (v0.64 완전체 — 4대 골드 소모처):
// ① 장비 옵션 재감정: 최대 3회 (500G → 1,000G → 2,000G), 고유 스탯·유물 패시브·세트 유지
// ② 출정 장비 보험: 부위별·일괄 가입(1판 유효), 던전 사망 시 가입 장비 각각 50% 확률로 창고 귀환
// ③ 출정 1판 축복·연마: 축복 출정 후 4판 재충전 (5판당 1회 = 10판 중 2판 가능)
// ④ 암시장 미확인 보급 상자 3종: 상자별 최대 3개 · 10분당 +1 자동 입고 · 등급별 단계적 빛줄기 개봉
import { isArtifactId } from './sim/artifacts';
import { ENHANCE_MAX, enhanceLevelOf, forgeCategoryOfSlot, infusionOf, isForgeCraftBase, isInfusionId } from './sim/forge';
import { clampOption, isPlayableBase, ITEM_BASES, makeArtifactItem, OPTION_NAME, rollItemOf, type LootCtx } from './sim/items';
import { jewelSetOfBase } from './sim/sets';
import type { CampBonus, EquipSlot, Item, ItemOption, OptionKey, Rarity } from './sim/types';
import { reportSaveFail, WIPE_GEN } from './profile';

const STORAGE_KEY = 'dungeonturn.goldSinks.v1';

// ---- ① 장비 옵션 재감정 (최대 3회 · 500G → 1,000G → 2,000G) --------------------

export const REROLL_COSTS: readonly number[] = [500, 1000, 2000];
export const REROLL_MAX = REROLL_COSTS.length;

export function rerollCountOf(item: Item): number {
  const n = item.rerollCount ?? 0;
  return Number.isFinite(n) ? Math.max(0, Math.min(REROLL_MAX, Math.floor(n))) : 0;
}

/** 재감정 가능한 장비인지 (랜덤 옵션이 1개 이상 붙은 무기·방어구·장신구) */
export function canRerollItem(item: Item): boolean {
  const base = ITEM_BASES[item.baseId];
  if (base === undefined) return false;
  if (base.slot === 'valuable' || base.slot === 'bag' || base.slot === 'consumable' || base.slot === 'material' || base.slot === 'pouch' || base.slot === 'gold') {
    return false;
  }
  return item.options.length > 0;
}

/** 다음 재감정 골드 비용 (3회 소진 시 null) */
export function nextRerollCost(item: Item): number | null {
  const rc = rerollCountOf(item);
  if (rc >= REROLL_MAX) return null;
  return REROLL_COSTS[rc];
}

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
  const base = INSURANCE_COST[item.rarity] ?? 100;
  const enh = enhanceLevelOf(item);
  const inf = infusionOf(item);
  return base + enh * 25 + (inf !== null ? 50 : 0);
}

/** 출정 전 장비 교체 꼼수를 막기 위한 아이템 지문 문자열 */
export function itemFingerprint(item: Item): string {
  const opts = item.options.map((o) => `${o.key}:${o.value}`).join(',');
  const uq = item.unique !== null ? `${item.unique.key}:${item.unique.value}` : '';
  return `${item.baseId}|${item.rarity}|${item.name ?? ''}|${item.artifactId ?? ''}|${opts}|${uq}|${item.rerollCount ?? 0}|${enhanceLevelOf(item)}|${item.infusion ?? ''}`;
}

/** 보험 주인: 모험가는 'adv:<모험가 id>' (옛 직업 캐릭터는 직업 id) */
export type InsureKey = string;

export function isSlotInsured(gs: GoldSinksState, classId: InsureKey, slot: EquipSlot, item: Item | null): boolean {
  if (!isInsurableSlot(slot, item)) return false;
  const entry = gs.insuredByClass[classId]?.[slot];
  return entry !== undefined && entry.fp === itemFingerprint(item);
}

/** 장착 중인 보험 장비의 옵션을 재감정했을 때 보험 지문을 최신 옵션으로 갱신한다 */
export function refreshInsuredAfterReroll(gs: GoldSinksState, classId: InsureKey, slot: EquipSlot, updated: Item, prevFp: string): GoldSinksState {
  const clsIns = gs.insuredByClass[classId];
  const cur = clsIns?.[slot];
  if (cur === undefined || cur.fp !== prevFp) return gs;
  const copy: Item = {
    ...updated,
    options: updated.options.map((o) => ({ ...o })),
    unique: updated.unique === null ? null : { ...updated.unique },
  };
  return {
    ...gs,
    insuredByClass: {
      ...gs.insuredByClass,
      [classId]: { ...clsIns, [slot]: { fp: itemFingerprint(updated), item: copy } },
    },
  };
}

// ---- ③ 출정 1판 축복·연마 (축복 1판 + 일반 4판 = 5판당 1회 / 10판 중 2판) --------

export type BlessingId = 'hone' | 'ward' | 'fortune';

/** 축복 출정 후 다시 축복을 받기까지 필요한 일반(비축복) 던전 완료 판 수 */
export const BLESSING_COOLDOWN_RUNS = 4;
export const FORTUNE_XP_BONUS_PCT = 15;

export interface BlessingDef {
  id: BlessingId;
  name: string;
  icon: string;
  cost: number;
  color: string;
  summary: string;
  detail: string;
}

export const BLESSING_IDS: readonly BlessingId[] = ['hone', 'ward', 'fortune'];

export const BLESSINGS: Record<BlessingId, BlessingDef> = {
  hone: {
    id: 'hone',
    name: '무기 연마',
    icon: '◈',
    cost: 400,
    color: '#ff9652',
    summary: '피해 +12% · 치명타 피해 +12% · 판정 여유 +10ms',
    detail: '날을 예리하게 벼려 다음 던전 1판 동안 화력과 치명타, 방어 판정을 강화한다.',
  },
  ward: {
    id: 'ward',
    name: '성수의 가호',
    icon: '⬡',
    cost: 400,
    color: '#72d8ff',
    summary: '최대 체력 +12% · 받는 피해 -6% · 상태이상 지속 -15%',
    detail: '성수의 축복으로 다음 던전 1판 동안 생존력과 상태이상 저항을 끌어올린다.',
  },
  fortune: {
    id: 'fortune',
    name: '황금의 축복',
    icon: '◆',
    cost: 500,
    color: '#ffd24a',
    summary: '행운 +100 · 상자 드랍 +15%p · 탈출 -10% · 경험치 +15%',
    detail: '파밍과 탈출에 특화된 1판 축복. 고등급 장비 획득과 빠른 성장을 돕는다.',
  },
};

export function applyBlessingToCamp(base: CampBonus, blessing: BlessingId | null): CampBonus {
  if (blessing === null) return base;
  const c: CampBonus = { ...base };
  if (blessing === 'hone') {
    c.powerPct += 12;
    c.critPct = (c.critPct ?? 0) + 12;
    c.judgeMs += 10;
  } else if (blessing === 'ward') {
    c.hpPct += 12;
    c.armorPct = (c.armorPct ?? 0) + 6;
    c.debuffResPct = (c.debuffResPct ?? 0) + 15;
  } else if (blessing === 'fortune') {
    c.luck = (c.luck ?? 0) + 100;
    c.lootPct += 15;
    c.extractPct = (c.extractPct ?? 0) + 10;
  }
  return c;
}

/** 출정 시점 확정: 실제 착용 중인 보험 장비 스냅샷 + 1판 축복 소모 및 4판 재충전 쿨타임 적용 */
/** classId가 null이면 보험은 건드리지 않는다 */
export function commitRunGoldSinks(gs: GoldSinksState, classId: InsureKey | null, equipment: Record<EquipSlot, Item | null>): GoldSinksState {
  const clsIns = classId === null ? undefined : gs.insuredByClass[classId];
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
  if (classId !== null) delete nextInsured[classId];
  const usedBlessing = gs.activeBlessing;
  return {
    ...gs,
    insuredByClass: nextInsured,
    inRunInsurance,
    activeBlessing: null,
    inRunBlessing: usedBlessing,
    blessingCooldown: usedBlessing !== null ? BLESSING_COOLDOWN_RUNS : gs.blessingCooldown,
  };
}

/** 이전 던전이 비정상 종료(창 닫기·새로고침)되어 정산되지 않은 보험·축복이 남아 있는지 */
export function hasPendingInRunGoldSinks(gs: GoldSinksState): boolean {
  return gs.inRunInsurance.length > 0 || gs.inRunBlessing !== null;
}

/** 이을 수 없게 된 판: 보험과 축복을 정산하지 않고 되돌린다 (들고 간 것을 그대로 돌려받으므로) */
export function undoRunGoldSinks(gs: GoldSinksState): GoldSinksState {
  return { ...gs, inRunInsurance: [], inRunBlessing: null, ...(gs.inRunBlessing !== null ? { activeBlessing: gs.inRunBlessing, blessingCooldown: 0 } : {}) };
}

/** 던전 종료 시 정산: 사망 시 보험 장비 각 50% 회수 + 일반(비축복) 던전 완료 시 축복 재충전 -1 */
export function settleRunGoldSinks(gs: GoldSinksState, escaped: boolean): { next: GoldSinksState; recovered: Item[]; lostCount: number; blessingReadyNow: boolean } {
  const recovered: Item[] = [];
  let lostCount = 0;
  if (!escaped && gs.inRunInsurance.length > 0) {
    for (const it of gs.inRunInsurance) {
      if (Math.random() * 100 < INSURANCE_RECOVERY_PCT) recovered.push(it);
      else lostCount++;
    }
  }
  const nextCooldown = gs.inRunBlessing !== null ? gs.blessingCooldown : Math.max(0, gs.blessingCooldown - 1);
  const blessingReadyNow = gs.inRunBlessing === null && gs.blessingCooldown > 0 && nextCooldown === 0;
  return {
    next: {
      ...gs,
      inRunInsurance: [],
      inRunBlessing: null,
      blessingCooldown: nextCooldown,
    },
    recovered,
    lostCount,
    blessingReadyNow,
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
  /** [등급, 가중치(합 100,000 = 0.001% 단위)] */
  weights: readonly (readonly [Rarity, number])[];
}

export const CRATES: Record<CrateTier, CrateDef> = {
  supply: {
    tier: 'supply',
    name: '일반 보급 상자',
    cost: 350,
    color: '#6fe08a',
    desc: '던전 보급대에서 회수한 장비 상자. 초·중반 장비 보강용.',
    oddsText: '흔함 38% · 희귀 40% · 매우 희귀 17.95% · 전설적 3.5% · 유일한 0.5% · 유물 0.05%',
    weights: [
      ['common', 38000],
      ['uncommon', 40000],
      ['rare', 17950],
      ['legendary', 3500],
      ['unique', 500],
      ['artifact', 50],
    ],
  },
  blackmarket: {
    tier: 'blackmarket',
    name: '암시장 고급 상자',
    cost: 900,
    color: '#b87dff',
    desc: '밀수업자가 엄선한 고급 장비 상자. 매우 희귀~전설적 주력.',
    oddsText: '희귀 32% · 매우 희귀 42% · 전설적 20.35% · 유일한 5.5% · 유물 0.15%',
    weights: [
      ['uncommon', 32000],
      ['rare', 42000],
      ['legendary', 20350],
      ['unique', 5500],
      ['artifact', 150],
    ],
  },
  abyss: {
    tier: 'abyss',
    name: '심연의 밀수 상자',
    cost: 2200,
    color: '#ff6454',
    desc: '심층에서 빼돌린 최상급 금고. 유일한·전용 유물 도전용.',
    oddsText: '매우 희귀 34% · 전설적 43.7% · 유일한 22% · 전용 유물 0.3%',
    weights: [
      ['rare', 34000],
      ['legendary', 43700],
      ['unique', 22000],
      ['artifact', 300],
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
    jewelSetOfBase(id) === null &&
    !isForgeCraftBase(id) &&
    isPlayableBase(ITEM_BASES[id])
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
  const totalW = def.weights.reduce((sum, [, w]) => sum + w, 0);
  const roll = Math.floor(Math.random() * totalW);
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
  /** 전체 초기화 번호 (profile WIPE_GEN과 같아야 유효) */
  wipe?: number;
  insuredByClass: Partial<Record<InsureKey, Partial<Record<EquipSlot, InsuredEntry>>>>;
  inRunInsurance: Item[];
  /** 로비에서 미리 구매해 둔 다음 출정 1판 축복 */
  activeBlessing: BlessingId | null;
  /** 현재 출정 중인 판에 적용된 축복 */
  inRunBlessing: BlessingId | null;
  /** 축복 재사용까지 남은 일반 출정 판 수 (0이면 구매 가능 · 최대 4) */
  blessingCooldown: number;
  crates: Record<CrateTier, CrateStockEntry>;
}

export function emptyGoldSinks(): GoldSinksState {
  return {
    wipe: WIPE_GEN,
    insuredByClass: {},
    inRunInsurance: [],
    activeBlessing: null,
    inRunBlessing: null,
    blessingCooldown: 0,
    crates: {
      supply: { count: CRATE_MAX_STOCK, updatedAt: 0 },
      blackmarket: { count: CRATE_MAX_STOCK, updatedAt: 0 },
      abyss: { count: CRATE_MAX_STOCK, updatedAt: 0 },
    },
  };
}

function isBlessingId(v: unknown): v is BlessingId {
  return v === 'hone' || v === 'ward' || v === 'fortune';
}

function cleanSavedOption(raw: unknown): ItemOption | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const o = raw as Record<string, unknown>;
  const key = o.key;
  const value = o.value;
  if (typeof key !== 'string' || !Object.prototype.hasOwnProperty.call(OPTION_NAME, key)) return null;
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return clampOption({ key: key as OptionKey, value: Math.floor(value) });
}

function cleanOneSavedItem(raw: unknown): Item | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const x = raw as Record<string, unknown>;
  if (typeof x.baseId !== 'string' || !Object.prototype.hasOwnProperty.call(ITEM_BASES, x.baseId)) return null;
  if (typeof x.rarity !== 'string' || !Object.prototype.hasOwnProperty.call(INSURANCE_COST, x.rarity)) return null;
  const opts = Array.isArray(x.options) ? x.options.map(cleanSavedOption).filter((o): o is ItemOption => o !== null) : [];
  const unique = cleanSavedOption(x.unique);
  const out: Item = {
    id: typeof x.id === 'number' && Number.isFinite(x.id) ? Math.floor(x.id) : 1,
    baseId: x.baseId,
    rarity: x.rarity as Rarity,
    options: opts,
    unique,
  };
  if (typeof x.name === 'string' && x.name.length > 0) out.name = x.name.slice(0, 40);
  if (isArtifactId(x.artifactId)) out.artifactId = x.artifactId;
  if (typeof x.rerollCount === 'number' && Number.isFinite(x.rerollCount) && x.rerollCount > 0) {
    out.rerollCount = Math.min(REROLL_MAX, Math.floor(x.rerollCount));
  }
  if (forgeCategoryOfSlot(ITEM_BASES[x.baseId].slot) !== null && typeof x.enhance === 'number' && Number.isFinite(x.enhance) && x.enhance > 0) {
    const enh = Math.min(ENHANCE_MAX, Math.floor(x.enhance));
    out.enhance = enh;
    if (enh >= ENHANCE_MAX && isInfusionId(x.infusion)) out.infusion = x.infusion;
  }
  return out;
}

export function cleanGoldSinks(raw: unknown): GoldSinksState {
  const base = emptyGoldSinks();
  if (typeof raw !== 'object' || raw === null) return base;
  const r = raw as Record<string, unknown>;
  // 전체 초기화 이전 기록(보험에 맡긴 장비 포함)은 버린다
  if (r.wipe !== WIPE_GEN) return base;

  if (typeof r.insuredByClass === 'object' && r.insuredByClass !== null) {
    const byClass: GoldSinksState['insuredByClass'] = {};
    const keys = Object.keys(r.insuredByClass as Record<string, unknown>).filter((k) => /^(warrior|barbarian|rogue|ranger|mage|adv:[A-Za-z0-9]{1,24})$/.test(k)).slice(0, 8);
    for (const cls of keys) {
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
  if (isBlessingId(r.activeBlessing)) base.activeBlessing = r.activeBlessing;
  if (isBlessingId(r.inRunBlessing)) base.inRunBlessing = r.inRunBlessing;
  if (typeof r.blessingCooldown === 'number' && Number.isFinite(r.blessingCooldown)) {
    base.blessingCooldown = Math.max(0, Math.min(BLESSING_COOLDOWN_RUNS, Math.floor(r.blessingCooldown)));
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
  } catch (e) {
    reportSaveFail(e);
  }
}

/** 홈 화면 골드 공방 버튼의 요약 배지 문자열 */
export function goldWorkshopSummary(gs: GoldSinksState, classId: InsureKey, equipment: Record<EquipSlot, Item | null>): { text: string; active: boolean } {
  let insCnt = 0;
  for (const [sl, it] of Object.entries(equipment) as [EquipSlot, Item | null][]) {
    if (isSlotInsured(gs, classId, sl, it)) insCnt++;
  }
  const parts: string[] = [];
  if (insCnt > 0) parts.push(`보험 ${insCnt}`);
  if (gs.activeBlessing !== null) parts.push(BLESSINGS[gs.activeBlessing].name);
  if (parts.length > 0) return { text: parts.join(' · '), active: true };
  return { text: '재감정·보험·축복·상자', active: false };
}
