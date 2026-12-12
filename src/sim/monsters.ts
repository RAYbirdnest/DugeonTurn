// 몬스터 정의 찾기. 결투장 고스트(rival)는 판마다 상대 장비로 만든 정의를 GameState에 들고 있다
import { MONSTERS, type MonsterDef } from './data';
import type { GameState, Monster } from './types';

export function defOf(state: GameState, m: Monster): MonsterDef {
  if (m.kind === 'rival' && state.rival !== null) return state.rival;
  return MONSTERS[m.kind];
}
