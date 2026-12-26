// 투기장의 경기장들 (v7.4). 안쪽 7×7의 모양을 글자로 적는다. 두 사람에게 똑같도록 모두 180도 돌려도 같은 모양이다.
//   # 기둥   ^ 가시   O 구덩이   f 불 붙은 화로   A · B 두 사람이 서는 자리   . 바닥
import { G_BRAZIER_LIT, G_NONE, G_PIT, G_SPIKE } from './ground';
import type { DungeonTheme } from './data';

export type ArenaId = 'pillars' | 'spikes' | 'pits' | 'fires' | 'stones';
export interface Arena {
  id: ArenaId;
  name: string;
  /** 처음 세 차례에 보여 주는 한마디 */
  tip: string;
  /** 벽과 바닥의 모습 */
  theme: DungeonTheme;
  map: readonly string[];
}

export const ARENAS: Readonly<Record<ArenaId, Arena>> = {
  pillars: {
    id: 'pillars', name: '네 기둥 마당', theme: 'dungeon', tip: '기둥 뒤에서는 활과 마법이 닿지 않는다',
    map: ['.......', '.#.B.#.', '.......', '.......', '.......', '.#.A.#.', '.......'],
  },
  spikes: {
    id: 'spikes', name: '가시 마당', theme: 'dungeon', tip: '가시는 네 차례마다 솟는다. 때를 세고 밟자',
    map: ['.......', '...B...', '.^^.^^.', '.^.#.^.', '.^^.^^.', '...A...', '.......'],
  },
  pits: {
    id: 'pits', name: '구덩이 마당', theme: 'castle', tip: '구덩이를 등진 상대를 걷어차면 떨어진다',
    map: ['.......', 'O..B..O', 'O.....O', '..O#O..', 'O.....O', 'O..A..O', '.......'],
  },
  fires: {
    id: 'fires', name: '화로 마당', theme: 'inferno', tip: '화로를 등진 상대를 걷어차면 불이 붙는다',
    map: ['.......', '.f.B.f.', '.......', 'f..f..f', '.......', '.f.A.f.', '.......'],
  },
  stones: {
    id: 'stones', name: '돌기둥 숲', theme: 'castle', tip: '기둥이 빽빽하다. 돌아 나오는 길목을 노리자',
    map: ['.......', '#..B..#', '..#.#..', '...#...', '..#.#..', '#..A..#', '.......'],
  },
};
export const ARENA_IDS = Object.keys(ARENAS) as ArenaId[];
/** 판에서 안쪽 7×7이 시작하는 칸 */
export const ARENA_AT = 3;
export const ARENA_SIZE = 7;
const GROUND: Readonly<Record<string, number>> = { '^': G_SPIKE, O: G_PIT, f: G_BRAZIER_LIT };

export function arenaCells(id: ArenaId): { x: number; y: number; wall: boolean; ground: number }[] {
  return ARENAS[id].map.flatMap((row, y) => [...row].map((c, x) => ({ x: x + ARENA_AT, y: y + ARENA_AT, wall: c === '#', ground: GROUND[c] ?? G_NONE })));
}
export function arenaStart(id: ArenaId, who: 'A' | 'B'): { x: number; y: number } {
  const y = ARENAS[id].map.findIndex((r) => r.includes(who));
  return { x: ARENAS[id].map[y].indexOf(who) + ARENA_AT, y: y + ARENA_AT };
}
