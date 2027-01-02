// 대리 던전 파견 (v1.0 2-2, 상인 탭 동료들의 레인저 「정찰대장」).
// 모험가를 일정 시간 던전에 보내면 등급에 따라 재료·장비·서적·골드를 가져온다. 낮은 확률로 죽으면 들고 간 장비를 잃는다(모험가는 남는다).
// 결과는 파견할 때 정한 seed로 받을 때 계산한다 (같은 파견은 언제 받아도 같은 결과).
import type { AdventurerSave } from './adventurer';
import { advLevel } from './adventurer';
import { ADV_BASIC_SKILLS, type Difficulty } from './sim/data';
import { lootInt, makeArtifactItem, rollItem, type LootCtx } from './sim/items';
import type { Item, Rarity } from './sim/types';

export type AdvGrade = 'D' | 'C' | 'B' | 'A' | 'S';
export const ADV_GRADES: readonly AdvGrade[] = ['D', 'C', 'B', 'A', 'S'];

/** 등급 기준 점수 (이상) */
const GRADE_MIN: Record<AdvGrade, number> = { D: 0, C: 28, B: 50, A: 75, S: 100 };

/** 파견 시간 (ms) */
export const DISPATCH_MS: Record<Difficulty, number> = { normal: 30 * 60_000, nightmare: 120 * 60_000 };
/** 사망 확률 (%) */
export const DISPATCH_DEATH: Record<Difficulty, Record<AdvGrade, number>> = {
  normal: { D: 20, C: 15, B: 10, A: 5, S: 2 },
  nightmare: { D: 45, C: 35, B: 25, A: 15, S: 8 },
};
/** 나이트메어 파견 길잡이 비용 */
export const DISPATCH_NIGHTMARE_FEE = 200;
/** 유물: S등급 나이트메어에서만 (천분율) */
const RELIC_PER_MILLE = 5;

const RARITY_PTS: Record<Rarity, number> = { plain: 0, common: 1, uncommon: 2, rare: 3, legendary: 4, unique: 5, named: 5, artifact: 6 };

export interface DispatchInfo {
  /** 돌아오는 시각 (ms, 기기 시계) */
  until: number;
  diff: Difficulty;
  grade: AdvGrade;
  seed: number;
}

/** 모험가 등급: 레벨 · 장비 등급 · 연 퍽·스킬 수 */
export function advGrade(a: AdventurerSave): { grade: AdvGrade; score: number; next: { grade: AdvGrade; need: number } | null } {
  const lv = Math.min(30, advLevel(a)); // 마스터리 레벨은 셈하지 않는다
  let gear = 0;
  for (const it of Object.values(a.loadout)) if (it !== undefined) gear += RARITY_PTS[it.rarity] ?? 0;
  const opened = a.perksOpen.length + a.skillsOpen.filter((s) => !ADV_BASIC_SKILLS.includes(s)).length;
  const score = lv * 3 + Math.min(50, gear) + Math.min(30, opened);
  let grade: AdvGrade = 'D';
  for (const g of ADV_GRADES) if (score >= GRADE_MIN[g]) grade = g;
  const gi = ADV_GRADES.indexOf(grade);
  const ng = ADV_GRADES[gi + 1];
  return { grade, score, next: ng === undefined ? null : { grade: ng, need: GRADE_MIN[ng] - score } };
}

/** 등급별 가져오는 아이템 수 · 바닥 등급 · 던전 단계(등급 분포) · 골드 */
const LOOT: Record<AdvGrade, { n: number; floor: Rarity; phase: number; gold: [number, number] }> = {
  D: { n: 2, floor: 'plain', phase: 0, gold: [30, 80] },
  C: { n: 3, floor: 'common', phase: 1, gold: [50, 120] },
  B: { n: 3, floor: 'uncommon', phase: 2, gold: [80, 180] },
  A: { n: 4, floor: 'uncommon', phase: 3, gold: [120, 260] },
  S: { n: 5, floor: 'rare', phase: 3, gold: [180, 380] },
};

export interface DispatchResult {
  dead: boolean;
  items: Item[];
  gold: number;
  nextItemId: number;
}

/** 파견 결과 (seed로 정해진다). nextItemId: 로비 판의 다음 아이템 번호 */
export function dispatchResult(d: DispatchInfo, nextItemId: number): DispatchResult {
  const ctx: LootCtx = { lootRng: d.seed >>> 0 || 1, nextItemId, phaseIdx: LOOT[d.grade].phase, difficulty: d.diff, luck: 0 };
  const roll = (lo: number, hi: number): number => lootInt(ctx, lo, hi);
  if (roll(0, 99) < DISPATCH_DEATH[d.diff][d.grade]) return { dead: true, items: [], gold: 0, nextItemId: ctx.nextItemId };
  const L = LOOT[d.grade];
  const n = L.n + (d.diff === 'nightmare' ? 2 : 0);
  const items: Item[] = [];
  for (let i = 0; i < n; i++) items.push(rollItem(ctx, L.floor, i === 0 ? 'equip' : 'any'));
  if (d.grade === 'S' && d.diff === 'nightmare' && roll(0, 999) < RELIC_PER_MILLE) items.push(makeArtifactItem(ctx));
  const gold = roll(L.gold[0], L.gold[1]) * (d.diff === 'nightmare' ? 3 : 1);
  return { dead: false, items, gold, nextItemId: ctx.nextItemId };
}

/** 저장본의 파견 정보 검사 */
export function cleanDispatch(raw: unknown): DispatchInfo | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const v = raw as Record<string, unknown>;
  const diff: Difficulty | null = v.diff === 'normal' || v.diff === 'nightmare' ? v.diff : null;
  const grade = ADV_GRADES.includes(v.grade as AdvGrade) ? (v.grade as AdvGrade) : null;
  if (diff === null || grade === null) return undefined;
  const until = typeof v.until === 'number' && Number.isFinite(v.until) ? Math.floor(v.until) : 0;
  const seed = typeof v.seed === 'number' && Number.isFinite(v.seed) ? Math.floor(v.seed) >>> 0 : 1;
  return { until, diff, grade, seed };
}
