// 전투 화면에서 누르고 긋는 손가락·마우스 경로에 칼로 벤 듯한 잔상을 남긴다.
// 그은 점마다 짧게(0.26초) 살아 있고, 최근 점일수록 굵고 밝다. 가만히 누르기만 하면 짧은 사선 베기 자국.
interface Pt {
  x: number;
  y: number;
  t: number;
}

interface Stroke {
  pts: Pt[];
  start: number;
  done: boolean;
}

const LIFE = 260;
const TAP_LIFE = 230;
let strokes: Stroke[] = [];

export function slashStart(x: number, y: number): void {
  const t = performance.now();
  strokes.push({ pts: [{ x, y, t }], start: t, done: false });
  if (strokes.length > 6) strokes.shift();
}

export function slashMove(x: number, y: number): void {
  const s = strokes[strokes.length - 1];
  if (s === undefined || s.done) return;
  const last = s.pts[s.pts.length - 1];
  if (Math.hypot(x - last.x, y - last.y) < 3) return;
  s.pts.push({ x, y, t: performance.now() });
  if (s.pts.length > 80) s.pts.shift();
}

export function slashEnd(): void {
  const s = strokes[strokes.length - 1];
  if (s !== undefined) s.done = true;
}

export function slashClear(): void {
  strokes = [];
}

/** 잔상 그리기 (전투 화면 맨 위에) */
export function drawSlash(ctx: CanvasRenderingContext2D, now: number): void {
  strokes = strokes.filter((s) => !s.done || now - s.pts[s.pts.length - 1].t < Math.max(LIFE, TAP_LIFE));
  if (strokes.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of strokes) {
    const moved = s.pts.length > 1;
    if (!moved) {
      // 탭: 짧은 사선 베기 자국이 그어졌다가 사라진다
      const age = now - s.start;
      if (age >= TAP_LIFE) continue;
      const p = s.pts[0];
      const draw = Math.min(1, age / 70);
      const fade = 1 - age / TAP_LIFE;
      const L = 22;
      const x0 = p.x - L;
      const y0 = p.y + L * 0.7;
      const x1 = x0 + 2 * L * draw;
      const y1 = y0 - 1.4 * L * draw;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.35 * fade;
      ctx.strokeStyle = '#ffb35a';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.9 * fade;
      ctx.strokeStyle = '#fffaf0';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      continue;
    }
    const pts = s.pts.filter((p) => now - p.t < LIFE);
    if (pts.length < 2) continue;
    const n = pts.length;
    // 바깥 빛 (더하기 합성으로 은은하게)
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 1; i < n; i++) {
      const life = 1 - (now - pts[i].t) / LIFE;
      const taper = i / (n - 1);
      ctx.globalAlpha = 0.28 * life;
      ctx.strokeStyle = '#ff9a3a';
      ctx.lineWidth = 4 + 16 * taper * life;
      ctx.beginPath();
      ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
      ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
    }
    // 칼날 (흰 심)
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 1; i < n; i++) {
      const life = 1 - (now - pts[i].t) / LIFE;
      const taper = i / (n - 1);
      ctx.globalAlpha = 0.95 * life;
      ctx.strokeStyle = taper > 0.7 ? '#ffffff' : '#ffe2b0';
      ctx.lineWidth = 1 + 5 * taper * life;
      ctx.beginPath();
      ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
      ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
    }
  }
  ctx.restore();
}
