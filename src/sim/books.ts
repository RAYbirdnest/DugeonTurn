// 모험가 퍽·스킬 서적 (v0.96): 던전에서 나오고, 모험가가 로비에서 읽으면 그 퍽·스킬이 영구히 열린다.
// 원래 해금 레벨이 높은 것일수록 드물게 나온다. 서적은 아이템이라 창고에 두거나 거래할 수 있다.
import { ADV_SKILL_LEVELS, CLASS_IDS, CLASS_SKILLS, classSkillLevel, FAMILY_NAME as WEAPON_FAMILY_LABEL, SKILLS, type SkillId } from './data';
import { ADV_PERKS, CLASS_PERKS, perkDef } from './perks';
import type { Item, Rarity } from './types';

export type BookKind = 'perk' | 'skill';

/** 서적 아이템 베이스 id */
export const BOOK_BASE: Readonly<Record<BookKind, string>> = { perk: 'perkBook', skill: 'skillBook' };

/** 봉인된 서적 (v1.0 2-2: 던전에서는 이것으로 나온다) */
export const SEALED_BOOK = 'sealedBook';

/** 서적 아이템 전부 (봉인 포함): 드랍 목록 제외 · 보물 모두 팔기 제외 */
export function isBookBase(baseId: string): boolean {
  return baseId === BOOK_BASE.perk || baseId === BOOK_BASE.skill || baseId === SEALED_BOOK;
}

/** 읽을 수 있는(해독된) 서적: 가리키는 퍽·스킬이 있어야 한다 */
export function isReadableBookBase(baseId: string): boolean {
  return baseId === BOOK_BASE.perk || baseId === BOOK_BASE.skill;
}

/** 해독·교환에 쓰는 서적 등급 */
export type BookRarity = 'uncommon' | 'rare' | 'legendary';
export const BOOK_RARITIES: readonly BookRarity[] = ['uncommon', 'rare', 'legendary'];

/** 해독 비용 · 합치기 비용 (골드) */
export const DECIPHER_FEE: Record<BookRarity, number> = { uncommon: 30, rare: 80, legendary: 200 };
export const MERGE_FEE: Record<'uncommon' | 'rare', number> = { uncommon: 20, rare: 60 };
/** 교환소: 같은 종류 서적 3권 → 새 서적 1권 */
export const EXCHANGE_COUNT = 3;
export const EXCHANGE_FEE = 50;

/** 이 등급(해독 결과)에서 나올 수 있는 서적 중 하나 (rnd: 0~1). 드랍과 같은 가중치 */
export function pickBookOfRarity(rarity: BookRarity, rnd: () => number): { kind: BookKind; id: string } {
  const pool = allTargets().filter((t) => bookRarity(t.level) === rarity);
  return weightedPick(pool.length > 0 ? pool : allTargets(), rnd);
}

/** 이 종류 서적 중 하나 (exclude에 있는 것은 될 수 있으면 피한다) */
export function pickBookOfKind(kind: BookKind, rnd: () => number, exclude: ReadonlySet<string>): { kind: BookKind; id: string; level: number } {
  const all = allTargets().filter((t) => t.kind === kind);
  const fresh = all.filter((t) => !exclude.has(t.id));
  return weightedPick(fresh.length > 0 ? fresh : all, rnd);
}

function weightedPick<T extends { weight: number }>(pool: readonly T[], rnd: () => number): T {
  const total = pool.reduce((n, t) => n + t.weight, 0);
  let left = Math.floor(Math.max(0, Math.min(0.999999, rnd())) * total);
  for (const t of pool) {
    if (left < t.weight) return t;
    left -= t.weight;
  }
  return pool[pool.length - 1];
}

interface BookTarget {
  kind: BookKind;
  id: string;
  /** 원래 해금 레벨 (높을수록 드물다) */
  level: number;
  weight: number;
}

function buildTargets(): BookTarget[] {
  const out: BookTarget[] = [];
  for (const c of CLASS_IDS) {
    for (const p of CLASS_PERKS[c]) out.push({ kind: 'perk', id: p.id, level: p.level, weight: bookWeight(p.level) });
    CLASS_SKILLS[c].forEach((id, i) => {
      const lv = ADV_SKILL_LEVELS[id] ?? classSkillLevel(c, i);
      out.push({ kind: 'skill', id, level: lv, weight: bookWeight(lv) });
    });
  }
  for (const p of ADV_PERKS) out.push({ kind: 'perk', id: p.id, level: p.level, weight: bookWeight(p.level) });
  return out;
}

let targets: BookTarget[] | null = null;
function allTargets(): BookTarget[] {
  if (targets === null) targets = buildTargets();
  return targets;
}

/** 서적 뽑기 가중치 합 (0 ~ 합-1 사이 수로 bookTargetAt을 부른다) */
export function bookWeightTotal(): number {
  return allTargets().reduce((n, t) => n + t.weight, 0);
}

/** 가중치 뽑기 결과 roll(0 ~ 합-1)에 해당하는 서적 */
export function bookTargetAt(roll: number): { kind: BookKind; id: string; level: number } {
  let left = Math.max(0, Math.floor(roll));
  const all = allTargets();
  for (const t of all) {
    if (left < t.weight) return t;
    left -= t.weight;
  }
  return all[all.length - 1];
}

/** 서적 뽑기 가중치 (v1.9: 낮은 등급(희귀, Lv5 이하) 서적을 2.5배 더 자주) */
function bookWeight(level: number): number {
  const w = Math.max(1, 21 - level);
  return level <= 5 ? Math.floor(w * 2.5) : w;
}

/** 서적 등급: 해금 레벨이 높을수록 높다 */
export function bookRarity(level: number): Rarity {
  return level <= 5 ? 'uncommon' : level <= 12 ? 'rare' : 'legendary';
}

/** 서적 이름 (아이템 이름으로 쓴다) */
export function bookTitle(kind: BookKind, id: string): string {
  if (kind === 'perk') return `퍽 서적: ${perkDef(id)?.name ?? id}`;
  return `스킬 서적: ${SKILLS[id as SkillId]?.name ?? id}`;
}

/** 서적 아이템이 가리키는 퍽·스킬 (서적이 아니거나 모르는 대상이면 null) */
/** 상세 창: 무엇이 열리는지 */
export function bookLines(item: Pick<Item, 'baseId' | 'book'>, value: number): string[] | null {
  if (item.baseId === SEALED_BOOK) return [`봉인된 서적 · ${value}골드`, '무엇이 열리는지 알 수 없다 (등급이 높을수록 높은 레벨의 퍽·스킬)', '상인 탭 「조력자」 해독가에게 맡기면 내용이 드러난다 · 같은 등급 2권을 합쳐 등급을 올릴 수도 있다'];
  const b = bookOf(item);
  if (b === null) return null;
  if (b.kind === 'perk') {
    const p = perkDef(b.id);
    return [`퍽 서적 · ${value}골드`, `${p?.name ?? b.id}: ${p?.desc ?? ''}`, '모험가가 로비 직업 탭(모험가)에서 읽으면 영구히 열린다 · 읽으면 사라진다'];
  }
  const sid = b.id as SkillId;
  const fam = CLASS_IDS.find((c) => CLASS_SKILLS[c].includes(sid));
  const where = fam === 'mage' ? '마법 무기를 들었을 때 스크롤북 주문으로' : fam !== undefined ? `${WEAPON_FAMILY_LABEL[fam]} 계열 무기를 들었을 때` : '';
  return [`스킬 서적 · ${value}골드`, `${SKILLS[sid].name}: ${where} 쓴다`, '모험가가 로비 직업 탭(모험가)에서 읽으면 영구히 열린다 · 읽으면 사라진다'];
}

export function bookOf(item: Pick<Item, 'baseId' | 'book'>): { kind: BookKind; id: string } | null {
  if (typeof item.book !== 'string') return null;
  if (item.baseId === BOOK_BASE.perk) return perkDef(item.book) !== undefined ? { kind: 'perk', id: item.book } : null;
  if (item.baseId === BOOK_BASE.skill) return Object.prototype.hasOwnProperty.call(SKILLS, item.book) ? { kind: 'skill', id: item.book } : null;
  return null;
}
