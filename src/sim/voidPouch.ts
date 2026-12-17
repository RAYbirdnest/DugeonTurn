// 순수 시뮬레이션: 연금술 작업대 「공허 주머니」 3종 (소형 1×1 · 중형 1×2 · 대형 2×2).
// 던전에서 아이템 1개를 봉인해 두면 사망 시 주머니가 소멸하며 내부 아이템을 창고로 자동 보존한다.
// 탈출 시에는 봉인 아이템이 창고로 자동 개봉되고 주머니는 빈 상태로 유지되어 재사용할 수 있다.
import type { Item, Rarity } from './types';

export type VoidPouchId = 'voidPouchS' | 'voidPouchM' | 'voidPouchL';

export const VOID_POUCH_IDS: readonly VoidPouchId[] = ['voidPouchS', 'voidPouchM', 'voidPouchL'];

export interface VoidPouchRecipe {
  id: VoidPouchId;
  name: string;
  short: string;
  rarity: Rarity;
  /** 가방 안에서 차지하는 칸 (가로 × 세로) */
  w: number;
  h: number;
  /** 봉인 가능한 아이템 최대 칸 수 (w * h 기준, 99는 크기 무관) */
  maxCells: number;
  capLabel: string;
  /** 해금에 필요한 은신처 「연금술 작업대」 레벨 */
  alchemyReq: number;
  gold: number;
  mats: Readonly<Record<string, number>>;
  color: string;
  desc: string;
}

export const VOID_POUCH_RECIPES: readonly VoidPouchRecipe[] = [
  {
    id: 'voidPouchS',
    name: '소형 공허 주머니',
    short: '소형공허',
    rarity: 'uncommon',
    w: 1,
    h: 1,
    maxCells: 2,
    capLabel: '최대 2칸 이하 (1×1 · 1×2 · 2×1) 1개 봉인',
    alchemyReq: 1,
    gold: 350,
    mats: { arcaneDust: 3, venomGland: 2 },
    color: '#6eb6ff',
    desc: '반지·목걸이·보스 재료·단검·완드 등 소형 전리품 1개를 차원 틈에 봉인한다',
  },
  {
    id: 'voidPouchM',
    name: '중형 공허 주머니',
    short: '중형공허',
    rarity: 'rare',
    w: 1,
    h: 2,
    maxCells: 4,
    capLabel: '최대 4칸 이하 (2×2 · 1×3 · 1×4 포함) 1개 봉인',
    alchemyReq: 2,
    gold: 750,
    mats: { arcaneDust: 5, wraithEssence: 3, toughLeather: 3 },
    color: '#c88aff',
    desc: '투구·장갑·장화·망토·방패·한손검·지팡이 등 중형 장비 1개를 봉인한다',
  },
  {
    id: 'voidPouchL',
    name: '대형 공허 주머니',
    short: '대형공허',
    rarity: 'legendary',
    w: 2,
    h: 2,
    maxCells: 99,
    capLabel: '크기 무관 모든 장비·유물 1개 봉인',
    alchemyReq: 3,
    gold: 1400,
    mats: { arcaneDust: 7, wraithEssence: 4, golemCore: 1 },
    color: '#ffaa52',
    desc: '판금 흉갑·장궁·양손도끼·전용 유물까지 크기 제한 없이 1개를 봉인한다',
  },
];

export const VOID_POUCH_BY_ID: Readonly<Record<VoidPouchId, VoidPouchRecipe>> = {
  voidPouchS: VOID_POUCH_RECIPES[0],
  voidPouchM: VOID_POUCH_RECIPES[1],
  voidPouchL: VOID_POUCH_RECIPES[2],
};

export function isVoidPouchBase(baseId: string): baseId is VoidPouchId {
  return baseId === 'voidPouchS' || baseId === 'voidPouchM' || baseId === 'voidPouchL';
}

export function isVoidPouch(item: Item): boolean {
  return isVoidPouchBase(item.baseId);
}

export function voidPouchOf(baseId: string): VoidPouchRecipe | null {
  return isVoidPouchBase(baseId) ? VOID_POUCH_BY_ID[baseId] : null;
}

export function hasSealedItem(item: Item): boolean {
  return isVoidPouch(item) && item.sealed !== null && item.sealed !== undefined;
}

/** 공허 주머니 안에 대상 아이템을 봉인할 수 있는지 검사 */
export function canSealInVoidPouch(
  pouch: Item,
  target: Item,
  targetW: number,
  targetH: number,
): { ok: boolean; reason?: string } {
  const def = voidPouchOf(pouch.baseId);
  if (def === null) return { ok: false, reason: '공허 주머니가 아니다' };
  if (pouch.sealed !== null && pouch.sealed !== undefined) return { ok: false, reason: '이미 봉인됨' };
  if (target.id === pouch.id || isVoidPouchBase(target.baseId)) return { ok: false, reason: '중첩 봉인 불가' };
  if (target.baseId === 'goldPouch' || target.baseId === 'dungeonGold') return { ok: false, reason: '금화 봉인 불가' };
  const cells = targetW * targetH;
  if (cells > def.maxCells) return { ok: false, reason: `크기 초과 (최대 ${def.maxCells}칸)` };
  return { ok: true };
}

export function canCraftVoidPouch(
  rec: VoidPouchRecipe,
  gold: number,
  mats: Readonly<Record<string, number>>,
  alchemyLv: number,
): boolean {
  if (alchemyLv < rec.alchemyReq || gold < rec.gold) return false;
  for (const [m, need] of Object.entries(rec.mats)) {
    if ((mats[m] ?? 0) < need) return false;
  }
  return true;
}

export interface VoidPouchSettleResult {
  /** 탈출 시 창고로 들어가는 일반 가방 물품 + 비워진 공허 주머니 (사망 시 빈 배열) */
  kept: Item[];
  /** 공허 주머니에서 꺼내져 창고로 보존되는 봉인 아이템 목록 (사망·탈출 모두 보존) */
  preserved: Item[];
  /** 사망 시 봉인 아이템을 보존하며 소멸한 공허 주머니 수 */
  consumedPouches: number;
  /** 탈출 시 빈 상태로 유지되어 돌아온 공허 주머니 수 */
  keptPouches: number;
}

/** 던전 종료(사망·탈출) 시 가방 속 공허 주머니와 봉인 아이템 정산 */
export function settleVoidPouchesOnEnd(bagItems: readonly Item[], escaped: boolean): VoidPouchSettleResult {
  const kept: Item[] = [];
  const preserved: Item[] = [];
  let consumedPouches = 0;
  let keptPouches = 0;
  for (const it of bagItems) {
    if (isVoidPouch(it)) {
      if (it.sealed !== null && it.sealed !== undefined) {
        preserved.push(it.sealed);
        if (escaped) {
          const emptied: Item = { ...it };
          delete emptied.sealed;
          kept.push(emptied);
          keptPouches++;
        } else {
          consumedPouches++;
        }
      } else if (escaped) {
        kept.push(it);
        keptPouches++;
      }
      continue;
    }
    if (escaped) kept.push(it);
  }
  return { kept, preserved, consumedPouches, keptPouches };
}
