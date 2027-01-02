// 판마다 달라지는 것 (v5.0): 던전 변수 하나와 임무 하나. 들어가기 전에 보고 고른다.
import type { GameState, RunInfo } from './types';
import { deepGainPct, deepLoot, deepOf } from './deep';
import { pct } from './util';

export type MutatorId = 'none' | 'dark' | 'restless' | 'rich' | 'crumble' | 'powder' | 'champions' | 'thin';
export type ContractId = 'named' | 'relic' | 'sneak' | 'trap' | 'deep' | 'swift' | 'hoard';

export const MUTATORS: Readonly<Record<MutatorId, { name: string; desc: string; good: string }>> = {
  none: { name: '고요한 던전', desc: '특별한 일이 없다', good: '' },
  dark: { name: '꺼진 횃불', desc: '모든 횃불이 꺼져 있다 (직접 켤 수 있다)', good: '적이 나를 훨씬 늦게 알아챈다' },
  restless: { name: '잠들지 않는 밤', desc: '방에 들어서면 적이 모두 깨어난다', good: '처치 경험치 +30%' },
  rich: { name: '도굴꾼의 소문', desc: '보물상자 넷 중 하나가 미믹이다', good: '모든 방에 보물상자가 있다' },
  crumble: { name: '서두르는 안개', desc: '저주의 안개가 25% 빨리 조여 온다', good: '좋은 장비가 더 잘 나온다' },
  powder: { name: '버려진 화약고', desc: '폭발통과 기름이 곳곳에 널려 있다', good: '함정으로 싸우기 좋다' },
  champions: { name: '강자들의 던전', desc: '강한 적이 자주 나온다', good: '방마다 적이 한 마리 적다' },
  thin: { name: '금 간 벽', desc: '벽 뒤에서 바람 소리가 들린다', good: '숨은 방이 훨씬 많다' },
};
export const MUTATOR_IDS = Object.keys(MUTATORS) as MutatorId[];

export const CONTRACTS: Readonly<Record<ContractId, { name: string; desc: string; need: number; gold: number }>> = {
  named: { name: '현상 수배', desc: '2층에 숨은 네임드를 쓰러뜨리고 탈출', need: 1, gold: 320 },
  relic: { name: '저주받은 유물', desc: '2층의 유물을 들고 탈출. 들고 있으면 적이 몰려온다', need: 1, gold: 340 },
  sneak: { name: '그림자 일', desc: '기습 6번 성공하고 탈출', need: 6, gold: 220 },
  trap: { name: '덫꾼의 솜씨', desc: '폭발 · 불 · 가시 · 구덩이로 적 5마리를 쓰러뜨리고 탈출', need: 5, gold: 260 },
  deep: { name: '가장 깊은 곳', desc: '3층까지 내려갔다가 탈출', need: 3, gold: 380 },
  swift: { name: '급한 전갈', desc: '700턴 안에 탈출', need: 700, gold: 200 },
  hoard: { name: '보물 사냥', desc: '보물상자 8개를 열고 탈출', need: 8, gold: 200 },
};
export const CONTRACT_IDS = Object.keys(CONTRACTS) as ContractId[];

export function newRun(mutator: MutatorId, contract: ContractId | null): RunInfo {
  return { mutator, contract, count: 0 };
}

/** 임무 목표를 채웠는지 (탈출까지 해야 보상을 받는다) */
export function contractMet(state: GameState): boolean {
  const r = state.run;
  if (r === undefined || r.contract === null) return false;
  if (r.contract === 'swift') return (state.turn?.n ?? 0) <= CONTRACTS.swift.need;
  return r.count >= CONTRACTS[r.contract].need;
}

/** 임무 진행 +1 */
export function contractStep(state: GameState, id: ContractId, n = 1): void {
  const r = state.run;
  if (r === undefined || r.contract !== id) return;
  const need = CONTRACTS[id].need;
  if (r.count >= need) return;
  r.count = Math.min(need, r.count + n);
  state.events.push({ type: 'warn', text: r.count >= need ? `임무 「${CONTRACTS[id].name}」 목표 달성! 이제 탈출하면 보상을 받는다` : `임무 「${CONTRACTS[id].name}」 ${r.count}/${need}` });
}

/** 탈출하면 받는 임무 보상 골드 */
export function contractGold(state: GameState): number {
  const r = state.run;
  if (r === undefined || r.contract === null || state.phase !== 'escaped' || !contractMet(state)) return 0;
  return contractPay(r.contract, state.difficulty === 'nightmare', deepOf(state));
}
/** 임무 보상: 나이트메어는 두 배, 깊은 악몽은 단계마다 +10% */
export const contractPay = (id: ContractId, nightmare: boolean, deep = 0): number => pct(CONTRACTS[id].gold * (nightmare ? 2 : 1), deepGainPct(nightmare ? deep : 0));

/** 화면에 보일 임무 한 줄 */
export function contractText(state: GameState): string {
  const r = state.run;
  if (r === undefined || r.contract === null) return '';
  const c = CONTRACTS[r.contract];
  if (r.contract === 'swift') {
    const left = c.need - (state.turn?.n ?? 0);
    return left >= 0 ? `${c.name}: ${left}턴 남음` : `${c.name}: 늦었다`;
  }
  return `${c.name} ${r.count}/${c.need}${r.count >= c.need ? ' · 탈출하면 완료' : ''}`;
}

/** 층 · 변수에 따른 처치 경험치 % */
export function runXpPct(state: GameState): number {
  // 나이트메어는 훨씬 위험한 만큼 1.5배 (v10.0)
  return pct(pct(pct([100, 100, 125, 150][state.floor ?? 1] ?? 100, state.run?.mutator === 'restless' ? 130 : 100), state.difficulty === 'nightmare' ? 150 : 100), deepGainPct(deepOf(state)));
}

/** 층 · 변수에 따른 드랍 등급 보정 (페이즈 한 단계 = 1) */
export const lootShift = (s: { floor?: number; run?: RunInfo; difficulty?: string }): number => ((s.floor ?? 1) - 1) * 2 + (s.run?.mutator === 'crumble' ? 2 : 0) + deepLoot(deepOf(s));
