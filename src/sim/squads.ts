// 짜인 무리와 정예 특성 (v6.6). 깊은 층일수록 방의 적이 서로 돕는 편성으로 나온다. 행동은 turn.ts, 피해 규칙은 combat.ts.
import type { DungeonTheme, MonsterKind } from './data';
import { roleOf } from './roles';
import type { Rng } from './rng';
import type { GameState, Monster } from './types';

export interface SquadDef {
  id: string;
  name: string;
  /** 깨어날 때 한 번 보여 주는 대처법 */
  hint: string;
  /** 앞에서부터 필요한 수만큼 쓴다 (둘 이상) */
  kinds: readonly MonsterKind[];
  /** 약한 종류로만 짜인 무리는 이만큼 더 나온다 */
  more?: number;
}
export const SQUADS: Readonly<Record<DungeonTheme, readonly SquadDef[]>> = {
  dungeon: [
    { id: 'wall', name: '방패벽', hint: '방패병이 궁수 앞을 지킨다. 옆으로 돌아 궁수부터 노리자', kinds: ['skeletonWarrior', 'skeletonArcher', 'skeletonArcher', 'cultist'] },
    { id: 'hunt', name: '사냥 무리', hint: '둘러싸이면 아프다. 벽이나 길목을 등지자', kinds: ['goblin', 'goblin', 'rat', 'goblin'], more: 1 },
    { id: 'swarm', name: '쥐 떼', hint: '약하지만 빠르게 둘러싼다. 여럿을 맞히는 공격이 좋다', kinds: ['rat', 'rat', 'rat', 'rat'], more: 2 },
    { id: 'rite', name: '피의 의식', hint: '광신도가 오크를 치유한다. 광신도를 먼저 끊자', kinds: ['orc', 'cultist', 'orc', 'goblin'] },
    { id: 'nest', name: '거미굴', hint: '거미줄에 묶이면 망령이 등 뒤로 온다. 거미줄을 밟지 말자', kinds: ['spider', 'wraith', 'spider', 'wraith'] },
    { id: 'rot', name: '썩은 웅덩이', hint: '슬라임은 죽으면 터진다. 구울 옆에서 터뜨리자', kinds: ['ghoul', 'slime', 'slime', 'ghoul'] },
    { id: 'crypt', name: '깨어나는 납골당', hint: '부름꾼이 쓰러진 해골을 다시 세운다. 부름꾼부터 끊자', kinds: ['skeletonWarrior', 'boneCaller', 'skeletonArcher', 'goblin'] },
    { id: 'burrow', name: '벌레 굴', hint: '발밑이 붉어지면 앞이나 뒤로 벗어나자. 빗나간 벌레는 휘청인다', kinds: ['tunnelWorm', 'rat', 'tunnelWorm', 'rat'] },
  ],
  castle: [
    { id: 'guard', name: '성문 수비대', hint: '기사가 쇠뇌수 앞을 지킨다. 옆으로 돌아 쇠뇌수부터 노리자', kinds: ['cursedKnight', 'boltGuard', 'graveHound', 'boltGuard'] },
    { id: 'kennel', name: '무덤 사냥개', hint: '둘러싸이면 아프다. 벽이나 길목을 등지자', kinds: ['graveHound', 'graveHound', 'graveHound', 'graveHound'], more: 1 },
    { id: 'candle', name: '촛불 시중', hint: '시녀가 흡혈귀를 치유한다. 시녀를 먼저 끊자', kinds: ['vampireNoble', 'candleMaid', 'graveHound', 'candleMaid'] },
    { id: 'roof', name: '지붕 위의 눈', hint: '가고일의 돌진을 벽으로 흘리고, 밴시를 구석으로 몰자', kinds: ['gargoyle', 'banshee', 'gargoyle', 'banshee'] },
    { id: 'hall', name: '갑옷 회랑', hint: '반격 자세를 잡은 갑옷은 치지 말고 다른 적을 치자', kinds: ['hollowArmor', 'boltGuard', 'hollowArmor', 'graveHound'] },
    { id: 'swoop', name: '박쥐 떼', hint: '물고 빠진다. 곁에 붙은 순간을 노리자', kinds: ['bloodBat', 'bloodBat', 'bloodBat', 'bloodBat'], more: 1 },
  ],
  inferno: [
    { id: 'chain', name: '쇠사슬 처형대', hint: '사슬에 끌려가면 악마의 품이다. 같은 줄에 서지 말자', kinds: ['chainWarden', 'abyssDemon', 'emberWisp', 'chainWarden'] },
    { id: 'ash', name: '재의 제단', hint: '주술사가 골렘을 치유한다. 주술사를 먼저 끊자', kinds: ['magmaGolem', 'ashShaman', 'emberWisp', 'ashShaman'] },
    { id: 'blaze', name: '불꽃 추격대', hint: '불길을 등지면 갇힌다. 돌진을 벽으로 흘리자', kinds: ['hellhound', 'emberWisp', 'hellhound', 'emberWisp'] },
    { id: 'volley', name: '화염 사격대', hint: '골렘 뒤에서 임프가 쏜다. 벽 뒤로 끌어들여 임프부터 잡자', kinds: ['hellImp', 'magmaGolem', 'emberWisp', 'hellImp'] },
    { id: 'knell', name: '종말의 행렬', hint: '종지기가 넷을 세기 전에 세게 때려 끊자', kinds: ['doomRinger', 'hellhound', 'emberWisp', 'hellImp'] },
    { id: 'husks', name: '잿더미 무덤', hint: '쓰러지면 둘로 갈라진다. 여럿을 맞히는 공격을 아끼자', kinds: ['ashHusk', 'emberWisp', 'hellImp', 'ashHusk'] },
  ],
};
/** 층마다 방이 짜인 무리일 확률 % */
const SQUAD_PCT: readonly number[] = [35, 75, 100];
/** 일반 던전: 층마다 방 하나의 적 수 [최소, 최대]. 심연은 한 마리 한 마리가 강해서 늘리지 않고, 1층은 둘까지만 (v7.1) */
const ROOM_FOES: Readonly<Record<DungeonTheme, readonly (readonly [number, number])[]>> = {
  dungeon: [[2, 3], [2, 3], [3, 4]],
  castle: [[1, 3], [1, 3], [2, 3]],
  inferno: [[1, 2], [1, 3], [1, 3]],
};
/** 나이트메어: 거의 모두 정예라 한 마리가 무겁다. 쉬운 지하미궁만 수를 늘린다 (v6.7) */
const ROOM_FOES_NM: Readonly<Record<DungeonTheme, readonly (readonly [number, number])[]>> = {
  dungeon: [[2, 3], [3, 3], [3, 4]],
  castle: [[2, 3], [2, 3], [2, 3]],
  inferno: [[2, 3], [2, 3], [2, 3]],
};
/** 정예가 특성을 가질 확률 % (나이트메어는 정예가 흔해서 낮다) */
const TRAIT_PCT = 80;
const TRAIT_PCT_NM = 40;
/** 일반 던전: 층마다 정예가 나올 확률 % */
const ELITE_PCT: readonly number[] = [14, 24, 34];

const at = <T>(list: readonly T[], floor: number): T => list[Math.max(0, Math.min(list.length - 1, floor - 1))];
export const roomFoes = (theme: DungeonTheme, floor: number, nightmare = false): readonly [number, number] => at((nightmare ? ROOM_FOES_NM : ROOM_FOES)[theme], floor);
export const elitePct = (floor: number): number => at(ELITE_PCT, floor);

/** 이 방의 편성. 한 마리뿐이거나 이번에는 아니면 null */
export function pickSquad(theme: DungeonTheme, floor: number, n: number, rng: Rng): SquadDef | null {
  if (rng.int(0, 99) >= at(SQUAD_PCT, floor) || n < 2) return null;
  return rng.pick(SQUADS[theme]);
}
const BY_ID = new Map(Object.values(SQUADS).flatMap((l) => l.map((s) => [s.id, s] as const)));

/** 무리가 처음 깨어날 때 이름과 대처법을 한 번 알린다 */
export function announceSquad(state: GameState, m: Monster): void {
  const s = m.band === undefined ? undefined : BY_ID.get(m.band);
  if (s === undefined) return;
  for (const o of state.monsters) if (o.band === m.band && o.roomId === m.roomId) o.band = undefined;
  state.events.push({ type: 'warn', text: `「${s.name}」 ${s.hint}`, squad: s.id });
}

// ---- 정예 특성 ------------------------------------------------------------------

export type TraitId = 'chief' | 'swift' | 'spite' | 'blood';
export const TRAITS: Readonly<Record<TraitId, { name: string; desc: string }>> = {
  chief: { name: '대장', desc: '곁의 동료가 받는 피해 -25%. 먼저 쓰러뜨리면 무리가 한 턴 얼어붙는다' },
  swift: { name: '재빠른', desc: '한 턴에 두 칸을 움직인다. 물러서기보다 맞받아치자' },
  spite: { name: '앙갚음', desc: '쓰러지면 한 턴 뒤 둘레가 터진다. 다른 적도 함께 맞는다' },
  blood: { name: '피를 탐하는', desc: '때리면 입힌 피해의 절반을 회복한다. 막거나 피하자' },
};
/** 대장의 호령이 닿는 거리 · 곁의 동료가 받는 피해 % */
export const CHIEF_RANGE = 4;
export const CHIEF_CUT_PCT = 75;

/** 정예에게 특성을 준다 (일반은 열에 여덟, 나이트메어는 열에 넷). 이미 비슷한 역할이면 다른 특성으로 */
export function rollTrait(kind: MonsterKind, mates: number, rng: Rng, nightmare = false, sure = false): TraitId | undefined {
  const roll = rng.int(0, 99);
  const k = rng.int(0, 99);
  if (!sure && roll >= (nightmare ? TRAIT_PCT_NM : TRAIT_PCT)) return undefined;
  const role = roleOf(kind);
  const list = (['chief', 'swift', 'spite', 'blood'] as const).filter((t) => (t !== 'chief' || mates > 1) && (t !== 'spite' || role !== 'bomber') && (t !== 'blood' || role !== 'leech') && (t !== 'swift' || (role !== 'archer' && role !== 'healer')));
  return list[k % list.length];
}

/** 곁에 살아 있는 대장이 있다 */
export function underChief(state: GameState, m: Monster): boolean {
  return state.monsters.some((o) => o !== m && o.alive && o.active && o.trait === 'chief' && o.groggy === 0 && o.stun === 0 && Math.max(Math.abs(o.x - m.x), Math.abs(o.y - m.y)) <= CHIEF_RANGE);
}
