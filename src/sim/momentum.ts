// 기세 (v9.0): 기본 공격 · 막기 · 피하기 · 걷어차기로 모으고 스킬로 쓴다. 가득 차면 다음 공격 스킬이 모두 쓰면서 강해진다.
// 예전에 무기 계열마다 따로 쌓이던 방패 각인 · 분노 · 연계 표식을 하나로 합쳤다. 투기장은 예전 규칙(재사용 시간만)을 그대로 쓴다.
import { SKILLS, type ClassId, type SkillId } from './data';
import { mastKey } from './mastery';
import { has, pactBlast } from './pacts';
import type { GameState, Hero } from './types';

export const MOMENTUM_MAX = 5;
/** 쌓을 수 있는 칸 (마스터리 「넘치는 그릇」이면 하나 더. 폭발은 늘 다섯 칸에서) */
export const momentumCap = (h: Hero): number => MOMENTUM_MAX + (mastKey(h, 'moSix') ? 1 : 0);
/** 싸움을 시작할 때 가진 기세 */
export const MOMENTUM_START = 2;
/** 기세를 쓰는 대신 짧아진 스킬 재사용 시간 % */
export const MOMENTUM_CD_PCT = 60;
/** 기본 공격의 피해 % (기세를 모으는 턴이 헛되지 않게. 맞으면서 싸우는 근접 무기만) */
export const BASIC_PCT: Readonly<Record<ClassId, number>> = { warrior: 150, barbarian: 130, rogue: 155, ranger: 100, mage: 100 };
/** 활 · 석궁: 이보다 멀리서 쏜 기본 공격은 기세가 쌓이지 않는다 · 이 안이면 하나 더 */
export const BOW_FAR = 4;
export const BOW_NEAR = 2;

/** 무기 계열마다 빨리 쌓는 법 · 가득 찼을 때 더해지는 힘 (화면과 도감의 글) */
export const MOMENTUM_WAYS: Readonly<Record<ClassId, { name: string; fast: string; full: string }>> = {
  warrior: { name: '검', fast: '예고 공격을 막으면 1칸 더', full: '피해 +45% · 무력화 +60% · 방어를 꿰뚫는다' },
  barbarian: { name: '도끼', fast: '적을 쓰러뜨리면 2칸', full: '피해 +45% · 출혈 · 추가 행동이 절반 찬다' },
  rogue: { name: '단검', fast: '독이나 출혈에 걸린 적을 기본 공격하면 1칸 더', full: '확정 치명타 · 피해 +35% · 독 · 다음 공격을 피한다' },
  ranger: { name: '활', fast: '두 칸 안의 적을 쏘면 1칸 더. 네 칸 넘게 떨어지면 쌓이지 않는다', full: '피해 +45% · 방어를 꿰뚫는다' },
  mage: { name: '마법', fast: '기본 공격으로 둘 이상 맞히면 1칸 더', full: '피해 +60% · 그 주문의 재사용이 절반' },
};

/** 투기장이 아닌 턴제 판에서만 쓴다 */
export const hasMomentum = (state: GameState): boolean => state.turn !== undefined && state.duel === undefined;
/** 싸움을 시작할 때의 기세 (맹약 「끓는 피」) */
export const momentumStart = (h: Hero): number => (has(h, 'boil') ? 4 : MOMENTUM_START);
export const momentumOf = (h: Hero): number => h.momentum ?? momentumStart(h);

/** 쉬는 시간에 견줘 쓸모가 큰 기술은 따로 매긴다 (자리를 옮기며 치거나 오래 묶는 것) */
const COST: Partial<Record<SkillId, number>> = { shadowStab: 2, backstepShot: 3, snareArrow: 2, advFirstAid: 1, advPebble: 1, hunterMark: 1, bwHawkEye: 1, mgMirror: 1, mgFrenzy: 2, mgCurseShift: 1, mgRewind: 2, timeWarp: 1, mgDetonate: 3 };

/** 준비 스킬 (v9.5): 때리지 않고 몸이나 바닥을 갖추는 기술은 시간이 흐르지 않는다 (한 턴에 한 번). 기세와 쿨타임은 그대로 든다 */
const QUICK: ReadonlySet<SkillId> = new Set<SkillId>(['swParryStance', 'swDuel', 'axBloodOath', 'axRoar', 'dgWeakSpot', 'dgClone', 'dgSwitch', 'hunterMark', 'bwTrap', 'bwHawkEye', 'arcaneShield', 'timeWarp', 'mgMirror', 'mgFrenzy', 'mgCurseShift', 'mgMine', 'mgRewind']);
export const isQuick = (state: GameState, id: SkillId): boolean => hasMomentum(state) && QUICK.has(id);
export const quickSkill = (id: SkillId): boolean => QUICK.has(id);

/** 스킬이 쓰는 기세: 오래 쉬어야 하는 큰 기술일수록 많이 든다. 때리지 않는 가벼운 기술과 상대의 기술을 끊는 기술은 싸다 */
export function skillCost(id: SkillId): number {
  const s = SKILLS[id];
  const n = s.cd <= 50 ? 1 : s.cd <= 80 ? 2 : s.cd <= 130 ? 3 : 4;
  return COST[id] ?? (s.noHit === true && s.cd <= 70 ? 1 : s.interrupt === true ? Math.max(1, n - 1) : n);
}

/** 지금 이 스킬에 드는 기세 (마나 폭주 중인 주문은 체력으로 낸다) */
export function costNow(state: GameState, id: SkillId, spell: boolean): number {
  if (!hasMomentum(state)) return 0;
  return (spell && (state.hero.sk?.frenzy ?? 0) > 0) || has(state.hero, 'hunger') ? 0 : Math.max(0, skillCost(id) - (state.hero.mk?.flow === true && mastKey(state.hero, 'swFlow') ? 1 : 0));
}

/** 가득 찬 기세로 쓰면 강해지는 스킬 (때리는 것만) */
export const bursts = (state: GameState, id: SkillId): boolean => hasMomentum(state) && SKILLS[id].noHit !== true && SKILLS[id].powerPct > 0 && momentumOf(state.hero) >= MOMENTUM_MAX;

/** 목록에 적는 값: 「기세 2 · 쿨 3턴」 · 준비 스킬은 「기세 1 · 즉시 · 쿨 5턴」 */
export const costText = (id: SkillId): string => `기세 ${skillCost(id)}${QUICK.has(id) ? ' · 즉시' : ''} · 쿨 ${Math.ceil((SKILLS[id].cd * MOMENTUM_CD_PCT) / 1000)}턴`;

/** 맹약 「넘치는 힘」: 넘친 한 칸마다 둘레에 주는 피해 (무기 피해의 %) */
const SPILL_PCT = 45;

/** 가득 채운다 (넘치지는 않는다) */
export const fillMomentum = (state: GameState): void => gainMomentum(state, MOMENTUM_MAX - momentumOf(state.hero));

export function gainMomentum(state: GameState, n: number): void {
  if (n <= 0 || !hasMomentum(state)) return;
  const h = state.hero;
  const was = momentumOf(h);
  const cap = momentumCap(h);
  h.momentum = Math.min(cap, was + n);
  const over = was + n - cap;
  if (over > 0 && has(h, 'spill')) pactBlast(state, h.x, h.y, SPILL_PCT * over, '넘치는 힘', 'force');
  if (was < MOMENTUM_MAX && h.momentum >= MOMENTUM_MAX) state.events.push({ type: 'perk', text: '기세가 가득 찼다! 다음 공격 스킬이 폭발한다' });
}
