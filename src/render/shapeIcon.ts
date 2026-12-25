// 스킬이 닿는 칸을 작은 그림과 짧은 말로 보여 준다. 모양은 규칙(sim/shapes)의 표에서 그대로 가져온다.
import { type BlowId, isWeaponBlow, shapeOf } from '../sim/shapes';
import type { Rect } from './layout';

type Cell = readonly [number, number];
interface Plan {
  hit: Cell[];
  /** 자리를 옮기는 칸 */
  land: Cell | null;
}

/** 나(0, 0)가 위쪽을 볼 때의 칸들. 먼 거리는 그림에 맞게 줄인다 */
function plan(id: BlowId): Plan {
  const S = shapeOf(id);
  const a = S.a ?? 0;
  const box = (cx: number, cy: number, r: number): Cell[] => {
    const out: Cell[] = [];
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (r < 2 || Math.abs(x) + Math.abs(y) < r * 2) out.push([cx + x, cy + y]);
    return out;
  };
  const back: Cell | null = S.hop !== undefined ? [0, S.hop] : null;
  switch (S.kind) {
    case 'self':
      return { hit: [], land: back };
    case 'one':
      return { hit: [[0, S.r === 1 ? -1 : -3]], land: back };
    case 'arc':
      return { hit: [[-1, -1], [0, -1], [1, -1]], land: null };
    case 'half':
      return { hit: [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0]], land: null };
    case 'around':
      return { hit: box(0, 0, Math.min(2, a)).filter(([x, y]) => x !== 0 || y !== 0), land: null };
    case 'line':
      return { hit: Array.from({ length: Math.min(5, S.r) }, (_, k): Cell => [0, -1 - k]), land: null };
    case 'strip':
      return { hit: Array.from({ length: S.r * 3 }, (_, k): Cell => [(k % 3) - 1, -1 - Math.floor(k / 3)]), land: null };
    case 'cone': {
      const hit: Cell[] = [];
      for (let k = 1; k <= S.r; k++) for (let q = -k; q <= k; q++) hit.push([q, -k]);
      return { hit, land: null };
    }
    case 'blast':
      return { hit: box(0, -2 - a, a), land: null };
    case 'cross':
      return { hit: [[0, -2], [-1, -2], [1, -2], [0, -3], [0, -1]], land: null };
    case 'chain':
      return { hit: ([[0, -2], [1, -3], [-1, -4], [2, -4]] as Cell[]).slice(0, S.n ?? 4), land: null };
    case 'spread':
      if (isWeaponBlow(id)) return { hit: ([[-1, -3], [1, -3]] as Cell[]), land: null };
      return { hit: (S.r === 1 ? [[-1, -1], [0, -1], [1, -1], [1, 0], [-1, 0]] : [[-2, -3], [0, -3], [2, -3], [1, -2]] as Cell[]).slice(0, Math.max(3, S.n ?? 3)) as Cell[], land: null };
    case 'dash':
      return { hit: [[0, -S.r - 1]], land: [0, -S.r] };
    case 'leap':
      return { hit: box(0, -3, Math.max(1, a)).filter(([x, y]) => x !== 0 || y !== -3), land: [0, -3] };
    case 'behind':
      return { hit: [[0, -2]], land: [0, -3] };
    case 'pass':
      return { hit: Array.from({ length: S.r - 1 }, (_, k): Cell => [0, -1 - k]), land: [0, -S.r] };
    default:
      return { hit: box(0, -2 - a, a), land: null };
  }
}

/** 닿는 칸 그림 (하늘색: 맞는 칸, 초록: 내가 옮겨 갈 칸, 흰 세모: 나) */
export function drawShapeIcon(ctx: CanvasRenderingContext2D, id: BlowId, r: Rect, alpha = 1): void {
  const P = plan(id);
  const all: Cell[] = [[0, 0], ...P.hit, ...(P.land !== null ? [P.land] : [])];
  let x0 = Math.min(-1, ...all.map((c) => c[0]));
  let x1 = Math.max(1, ...all.map((c) => c[0]));
  let y0 = Math.min(...all.map((c) => c[1]));
  let y1 = Math.max(...all.map((c) => c[1]));
  // 너무 크게 그려지지 않게 다섯 칸은 둔다
  while (y1 - y0 < 4) if (y0 > -3) y0--; else y1++;
  while (x1 - x0 < 4) { x0--; x1++; }
  const c = Math.min(r.w / (x1 - x0 + 1), r.h / (y1 - y0 + 1));
  const ox = r.x + (r.w - c * (x1 - x0 + 1)) / 2;
  const oy = r.y + (r.h - c * (y1 - y0 + 1)) / 2;
  const g = Math.max(0.5, c * 0.09);
  const cell = (x: number, y: number, col: string): void => {
    ctx.fillStyle = col;
    ctx.fillRect(ox + (x - x0) * c + g, oy + (y - y0) * c + g, c - g * 2, c - g * 2);
  };
  ctx.save();
  ctx.globalAlpha *= alpha;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) cell(x, y, 'rgba(214,196,160,0.1)');
  const placed = shapeOf(id).kind === 'place';
  for (const [x, y] of P.hit) cell(x, y, placed ? '#d9a441' : '#4fc3f0');
  if (P.land !== null) cell(P.land[0], P.land[1], '#6fd36a');
  const hx = ox + (0.5 - x0) * c;
  const hy = oy + (0.5 - y0) * c;
  ctx.fillStyle = shapeOf(id).kind === 'self' ? '#ffe39a' : '#f4ead2';
  ctx.beginPath();
  ctx.moveTo(hx, hy - c * 0.38);
  ctx.lineTo(hx + c * 0.34, hy + c * 0.34);
  ctx.lineTo(hx - c * 0.34, hy + c * 0.34);
  ctx.fill();
  ctx.restore();
}

/** 닿는 곳을 한마디로 */
export function shapeText(id: BlowId): string {
  const S = shapeOf(id);
  const r = S.r;
  switch (S.kind) {
    case 'self':
      return '나에게';
    case 'one':
      return r === 1 ? '바로 앞 하나' : `${r}칸 안 하나`;
    case 'arc':
      return '앞 3칸';
    case 'half':
      return '앞과 옆 5칸';
    case 'around':
      return S.a === 1 ? '둘레 8칸' : `둘레 ${S.a}칸 거리`;
    case 'line':
      return `직선 ${r}칸 관통`;
    case 'strip':
      return `앞으로 3×${r}칸`;
    case 'cone':
      return `부채꼴 ${r}칸`;
    case 'blast':
      return `${r}칸 안 · ${S.a === 2 ? '5×5' : '3×3'} 폭발`;
    case 'cross':
      return '앞 칸과 십자 둘레';
    case 'chain':
      return `${r}칸 안 · ${S.n}마리까지`;
    case 'spread':
      return r === 1 ? `둘레에 ${S.n}번` : `${r}칸 안 · ${S.n}발`;
    case 'dash':
      return `${r}칸 돌진`;
    case 'leap':
      return `${r}칸 도약 · 3×3`;
    case 'behind':
      return `${r}칸 안 · 적 뒤로`;
    case 'pass':
      return `${r}칸 꿰뚫고 지나감`;
    default:
      return S.set === 'sky' ? `${r}칸 안 · 다음 턴 3×3` : S.set === 'mine' ? `${r}칸 안 바닥 · 3×3 폭발` : `${r}칸 안 바닥`;
  }
}
