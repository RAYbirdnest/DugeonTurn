export function manhattan(ax: number, ay: number, bx: number, by: number): number {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** 정수 퍼센트 계산 (v × p / 100, 내림) */
export function pct(v: number, p: number): number {
  return Math.floor((v * p) / 100);
}
