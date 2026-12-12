import { isBlockingTile, LIGHT_RADIUS } from './constants';
import type { GameState } from './types';

/** 브레젠험 직선 위의 중간 타일에 벽이 없으면 시선이 통한다 (끝점은 검사하지 않아 벽면도 보인다). */
export function hasLineOfSight(state: GameState, x0: number, y0: number, x1: number, y1: number): boolean {
  let x = x0;
  let y = y0;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  while (x !== x1 || y !== y1) {
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
    if (x === x1 && y === y1) break;
    if (isBlockingTile(state.tiles[y * state.width + x])) return false;
  }
  return true;
}

/** 광원 반경 안이고 시선이 통하는 타일인지 */
export function isVisible(state: GameState, x: number, y: number): boolean {
  const h = state.hero;
  const dx = x - h.x;
  const dy = y - h.y;
  if (dx * dx + dy * dy > LIGHT_RADIUS * LIGHT_RADIUS) return false;
  return hasLineOfSight(state, h.x, h.y, x, y);
}

/** 현재 보이는 타일을 탐험 기록에 추가 */
export function revealAround(state: GameState): void {
  revealAroundAt(state, state.hero);
}

/** 이 자리에서 보이는 타일을 탐험 기록에 추가 (파티원 시야도 지도에 함께 쌓인다) */
export function revealAroundAt(state: GameState, h: { x: number; y: number }): void {
  const visible = (x: number, y: number): boolean => {
    const dx = x - h.x;
    const dy = y - h.y;
    return dx * dx + dy * dy <= LIGHT_RADIUS * LIGHT_RADIUS && hasLineOfSight(state, h.x, h.y, x, y);
  };
  for (let dy = -LIGHT_RADIUS; dy <= LIGHT_RADIUS; dy++) {
    for (let dx = -LIGHT_RADIUS; dx <= LIGHT_RADIUS; dx++) {
      const x = h.x + dx;
      const y = h.y + dy;
      if (x < 0 || y < 0 || x >= state.width || y >= state.height) continue;
      if (visible(x, y)) state.explored[y * state.width + x] = 1;
    }
  }
}
