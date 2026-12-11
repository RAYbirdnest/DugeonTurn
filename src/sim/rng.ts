// 시드 기반 난수 (mulberry32). 같은 시드는 항상 같은 수열을 만든다.

export interface Rng {
  /** [0, 1) 실수 */
  next(): number;
  /** [min, max] 정수 */
  int(min: number, max: number): number;
  pick<T>(arr: readonly T[]): T;
}

function mulberry(a: number): { state: number; value: number } {
  const state = (a + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { state, value: ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
}

/** 던전 생성용: 클로저에 상태를 담는 난수 */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  const next = (): number => {
    const r = mulberry(a);
    a = r.state;
    return r.value;
  };
  return {
    next,
    int(min: number, max: number): number {
      return min + Math.floor(next() * (max - min + 1));
    },
    pick<T>(arr: readonly T[]): T {
      return arr[Math.floor(next() * arr.length)];
    },
  };
}

/** 전투용: 상태를 GameState의 숫자 필드에 저장해 리플레이와 해시에 포함되게 한다 */
export function rngNext(holder: { rng: number }): number {
  const r = mulberry(holder.rng);
  holder.rng = r.state;
  return r.value;
}

/** [0, 100) 정수 */
export function rngPercent(holder: { rng: number }): number {
  return Math.floor(rngNext(holder) * 100);
}
