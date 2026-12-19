// 모험가 퍽·스킬 서적 (v0.96): 던전에서 나오고, 모험가가 로비에서 읽으면 그 퍽·스킬이 영구히 열린다.
// 원래 해금 레벨이 높은 것일수록 드물게 나온다. 서적은 아이템이라 창고에 두거나 거래할 수 있다.
import { CLASS_IDS, CLASS_SKILLS, classSkillLevel, FAMILY_NAME as WEAPON_FAMILY_LABEL, SKILLS, type SkillId } from './data';
import { CLASS_PERKS, perkDef } from './perks';
import type { Item, Rarity } from './types';

export type BookKind = 'perk' | 'skill';

/** 서적 아이템 베이스 id */
export const BOOK_BASE: Readonly<Record<BookKind, string>> = { perk: 'perkBook', skill: 'skillBook' };

export function isBookBase(baseId: string): boolean {
  return baseId === BOOK_BASE.perk || baseId === BOOK_BASE.skill;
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
    for (const p of CLASS_PERKS[c]) out.push({ kind: 'perk', id: p.id, level: p.level, weight: Math.max(1, 21 - p.level) });
    CLASS_SKILLS[c].forEach((id, i) => {
      const lv = classSkillLevel(c, i);
      out.push({ kind: 'skill', id, level: lv, weight: Math.max(1, 21 - lv) });
    });
  }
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
