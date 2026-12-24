// 불꽃 그림 (v5.3): 처음 한 번 열두 장을 만들어 두고 이어서 돌린다. 앞뒤 장을 겹쳐 부드럽게 넘어가므로 깜빡이지 않는다.
type Ctx = CanvasRenderingContext2D;
const FW = 48;
const FH = 80;
const FRAMES = 12;
const LOOP_MS = 1150;
/** 세로로 한 바퀴 도는 무늬 칸 수 */
const WRAP = 6;

const lattice = new Float32Array(WRAP * 16);
let s0 = 20261225;
for (let i = 0; i < lattice.length; i++) {
  s0 = (Math.imul(s0, 1664525) + 1013904223) >>> 0;
  lattice[i] = s0 / 4294967296;
}
const at = (x: number, y: number): number => lattice[(((y % WRAP) + WRAP) % WRAP) * 16 + (((x % 16) + 16) % 16)];
function value(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const u = x - ix;
  const v = y - iy;
  const fx = u * u * (3 - 2 * u);
  const fy = v * v * (3 - 2 * v);
  const a = at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx;
  const b = at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx;
  return a * (1 - fy) + b * fy;
}

/** 뜨거운 정도 → 색 (안쪽 흰빛 · 노랑 · 주황 · 붉은 끝) */
const RAMP: readonly (readonly [number, number, number, number, number])[] = [
  [0.0, 90, 10, 0, 0],
  [0.12, 150, 26, 6, 0.55],
  [0.3, 226, 74, 14, 0.92],
  [0.52, 250, 140, 30, 1],
  [0.74, 255, 206, 92, 1],
  [1.0, 255, 248, 214, 1],
];
let sheets: Record<'warm' | 'hell', HTMLCanvasElement[]> | null = null;

function build(hell: boolean): HTMLCanvasElement[] {
  const out: HTMLCanvasElement[] = [];
  for (let f = 0; f < FRAMES; f++) {
    const c = document.createElement('canvas');
    c.width = FW;
    c.height = FH;
    const g = c.getContext('2d');
    if (g === null) return [];
    const img = g.createImageData(FW, FH);
    const go = (f / FRAMES) * WRAP;
    for (let y = 0; y < FH; y++) {
      // q 0 밑동 → 1 끝
      const q = 1 - (y + 0.5) / FH;
      const sway = (value(1.7, q * 2.2 - go) - 0.5) * 0.62 * q;
      const wide = 0.3 * Math.sqrt(Math.min(1, q * 7 + 0.25)) * (1 - q) ** 0.62 + 0.012;
      for (let x = 0; x < FW; x++) {
        const u = (x + 0.5) / FW - 0.5 - sway;
        const n = value(u * 7 + 3, q * 3.4 - go) * 0.62 + value(u * 15 + 9, q * 6.8 - go * 2) * 0.38;
        const body = 1 - Math.abs(u) / wide;
        let heat = body * 1.15 - (1 - n) * (0.28 + q * 1.05) + 0.34 * (1 - q);
        if (q < 0.05) heat *= q / 0.05;
        if (heat <= 0) continue;
        heat = Math.min(1, heat);
        let k = 1;
        while (k < RAMP.length - 1 && heat > RAMP[k][0]) k++;
        const a = RAMP[k - 1];
        const b = RAMP[k];
        const t = Math.max(0, Math.min(1, (heat - a[0]) / (b[0] - a[0])));
        const o = (y * FW + x) * 4;
        img.data[o] = a[1] + (b[1] - a[1]) * t;
        img.data[o + 1] = (a[2] + (b[2] - a[2]) * t) * (hell ? 0.72 : 1);
        img.data[o + 2] = (a[3] + (b[3] - a[3]) * t) * (hell ? 0.7 : 1);
        img.data[o + 3] = 255 * (a[4] + (b[4] - a[4]) * t);
      }
    }
    g.putImageData(img, 0, 0);
    out.push(c);
  }
  return out;
}

/** 불꽃 하나. (x, y)는 밑동 가운데, s는 높이 */
export function drawFire(ctx: Ctx, x: number, y: number, s: number, now: number, seed: number, hell = false): void {
  if (s < 1) return;
  sheets ??= { warm: build(false), hell: build(true) };
  const list = sheets[hell ? 'hell' : 'warm'];
  if (list.length === 0) return;
  const p = (((now / LOOP_MS + Math.abs(seed) * 0.37) % 1) + 1) % 1 * FRAMES;
  const i = Math.floor(p) % FRAMES;
  const h = s * 1.12;
  const w = (h * FW) / FH;
  // 좌우를 번갈아 뒤집어 옆 불꽃과 똑같아 보이지 않게 한다
  const flip = Math.floor(Math.abs(seed) * 7) % 2 === 0 ? 1 : -1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip, 1);
  const base = ctx.globalAlpha;
  ctx.drawImage(list[i], -w / 2, -h, w, h);
  ctx.globalAlpha = base * (p - Math.floor(p));
  ctx.drawImage(list[(i + 1) % FRAMES], -w / 2, -h, w, h);
  ctx.restore();
}
