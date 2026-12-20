// 몬스터 정의 찾기. 결투장 고스트(rival)는 판마다 상대 장비로 만든 정의를 GameState에 들고 있다.
// 등급(일반·엘리트·나이트메어)은 기본 정의에 배율을 곱한 정의로 바꿔서 돌려준다 (엘리트·나이트메어는 이름 앞에 등급이 붙는다).
import { MONSTERS, TIER_LABEL, type MonsterDef, type MonsterKind, type MonsterTier } from './data';
import type { GameState, Monster } from './types';

/** 등급별 배율: 체력 · 피해 · 무력화 % / 행동·이동 속도 +% / 방어 · 대응 난이도 +, 경험치 % */
export const TIER_SCALE: Readonly<Record<MonsterTier, { hp: number; dmg: number; poise: number; speed: number; guard: number; diff: number; xp: number }>> = {
  // v1.9 밸런스: 모험가 Lv30 · 스킬·퍽 80종에 맞춰 체력 약 +20% · 피해 약 +17% · 속도·대응 난이도 소폭 상향
  // (2026-12-13 QA 6차 값: 일반 150·145 / 엘리트 250·180 / 나이트메어 400·230)
  normal: { hp: 180, dmg: 170, poise: 150, speed: 8, guard: 9, diff: 13, xp: 125 },
  elite: { hp: 300, dmg: 210, poise: 215, speed: 17, guard: 13, diff: 25, xp: 300 },
  nightmare: { hp: 480, dmg: 270, poise: 300, speed: 30, guard: 19, diff: 41, xp: 680 },
};

const cache = new Map<string, MonsterDef>();

function scale(v: number, p: number): number {
  return Math.max(1, Math.floor((v * p) / 100));
}

/** 등급을 반영한 정의 (결투장 고스트는 원본 그대로) */
export function tierDef(kind: MonsterKind, tier: MonsterTier): MonsterDef {
  const base = MONSTERS[kind];
  if (kind === 'rival') return base;
  const key = `${kind}:${tier}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const k = TIER_SCALE[tier];
  const def: MonsterDef = {
    ...base,
    name: tier === 'normal' || base.named !== undefined || base.boss === true ? base.name : `${TIER_LABEL[tier]} ${base.name}`,
    hp: scale(base.hp, k.hp),
    poise: scale(base.poise, k.poise),
    atk: scale(base.atk, k.dmg),
    combatFill: scale(base.combatFill, 100 + k.speed),
    moveFill: scale(base.moveFill, 100 + Math.floor(k.speed / 2)),
    guardPct: base.guardPct + k.guard,
    difficulty: Math.min(90, base.difficulty + k.diff),
    supportDamage: scale(base.supportDamage, k.dmg),
    skills: base.skills.map((s) => ({ ...s, damage: scale(s.damage, k.dmg) })),
    xp: scale(base.xp, k.xp),
  };
  cache.set(key, def);
  return def;
}

export function defOf(state: GameState, m: Monster): MonsterDef {
  if (m.kind === 'rival' && state.rival !== null) return state.rival;
  return tierDef(m.kind, m.tier ?? 'normal');
}

/** 보통 몹보다 강한 상대 (거인 사냥꾼 퍽 · 큰 체력바): 엘리트 이상 · 네임드 · 보스 */
export function isStrong(state: GameState, m: Monster): boolean {
  const d = defOf(state, m);
  return (m.tier ?? 'normal') !== 'normal' || d.boss === true || d.named !== undefined;
}
