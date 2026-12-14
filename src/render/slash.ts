// 전투 화면에서 누르고 긋는 손가락·마우스 경로에 직업별(근접 칼날 · 레인저 바람 화살 · 마법사 비전 룬) 잔상을 남긴다.
interface Pt {
  x: number;
  y: number;
  t: number;
}

export type SlashStyle = 'melee' | 'ranger' | 'mage';

interface Stroke {
  pts: Pt[];
  start: number;
  done: boolean;
  style: SlashStyle;
}

const LIFE = 260;
const TAP_LIFE = 230;
let strokes: Stroke[] = [];

export function slashStart(x: number, y: number, style: SlashStyle = 'melee'): void {
  const t = performance.now();
  strokes.push({ pts: [{ x, y, t }], start: t, done: false, style });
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
  fParticles = [];
  fBursts = [];
}

function strokePalette(style: SlashStyle): { glow: string; core: string; tip: string } {
  if (style === 'ranger') return { glow: '#5ee88a', core: '#c8ffd8', tip: '#fff5b8' };
  if (style === 'mage') return { glow: '#5caeff', core: '#b8ecff', tip: '#e6d8ff' };
  return { glow: '#ff9a3a', core: '#ffe2b0', tip: '#ffffff' };
}

/** 잔상 그리기 (전투 화면 맨 위에) */
export function drawSlash(ctx: CanvasRenderingContext2D, now: number): void {
  strokes = strokes.filter((s) => !s.done || now - s.pts[s.pts.length - 1].t < Math.max(LIFE, TAP_LIFE));
  drawFinisherFx(ctx, now);
  if (strokes.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of strokes) {
    const pal = strokePalette(s.style);
    const moved = s.pts.length > 1;
    if (!moved) {
      const age = now - s.start;
      if (age >= TAP_LIFE) continue;
      const p = s.pts[0];
      const fade = 1 - age / TAP_LIFE;
      if (s.style === 'ranger') {
        const rad = 10 + (age / TAP_LIFE) * 18;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.75 * fade;
        ctx.strokeStyle = pal.glow;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
        continue;
      }
      if (s.style === 'mage') {
        const rad = 12 + (age / TAP_LIFE) * 18;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.8 * fade;
        ctx.strokeStyle = pal.glow;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3 + age / 180;
          const vx = p.x + Math.cos(a) * rad;
          const vy = p.y + Math.sin(a) * rad;
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
        continue;
      }
      const draw = Math.min(1, age / 70);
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
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 1; i < n; i++) {
      const life = 1 - (now - pts[i].t) / LIFE;
      const taper = i / (n - 1);
      ctx.globalAlpha = 0.28 * life;
      ctx.strokeStyle = pal.glow;
      ctx.lineWidth = 4 + 16 * taper * life;
      ctx.beginPath();
      ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
      ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 1; i < n; i++) {
      const life = 1 - (now - pts[i].t) / LIFE;
      const taper = i / (n - 1);
      ctx.globalAlpha = 0.95 * life;
      ctx.strokeStyle = taper > 0.7 ? pal.tip : pal.core;
      ctx.lineWidth = 1 + 5 * taper * life;
      ctx.beginPath();
      ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
      ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---- 직업별 그로기 피니시 이펙트 ----

interface FinisherParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  gravity: number;
  born: number;
  life: number;
}

interface FinisherBurst {
  kind: 'rogue' | 'warrior' | 'barbarian' | 'ranger' | 'mage';
  x: number;
  y: number;
  size: number;
  score: number;
  born: number;
  life: number;
}

let fParticles: FinisherParticle[] = [];
let fBursts: FinisherBurst[] = [];

export function spawnRogueStab(x: number, y: number, score: number): void {
  const now = performance.now();
  const bullseye = score >= 85;
  fBursts.push({ kind: 'rogue', x, y, size: bullseye ? 58 : 42, score, born: now, life: 360 });
  const n = bullseye ? 18 : 11;
  const cols = bullseye ? ['#fff7cc', '#ffd24a', '#d8a6ff', '#ffffff'] : ['#e8d8ff', '#b47aff', '#ffffff'];
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n + (i % 3) * 0.19;
    const spd = (bullseye ? 190 : 130) + ((i * 53) % 140);
    fParticles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      size: bullseye ? 3.5 : 2.6,
      color: cols[i % cols.length],
      gravity: 160,
      born: now,
      life: 260 + ((i * 37) % 140),
    });
  }
  if (fParticles.length > 160) fParticles.splice(0, fParticles.length - 160);
}

export function spawnWarriorStrike(cx: number, cy: number, size: number, score: number): void {
  const now = performance.now();
  const max = score >= 85;
  fBursts.push({ kind: 'warrior', x: cx, y: cy, size: Math.max(90, size * 0.72), score, born: now, life: 520 });
  const n = max ? 30 : 20;
  const cols = max ? ['#ffffff', '#fff2b0', '#ffd24a', '#ff9a3a'] : ['#fff2c4', '#ffd24a', '#e0a238'];
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n + (i % 5) * 0.13;
    const spd = (max ? 240 : 160) + ((i * 67) % 210);
    fParticles.push({
      x: cx,
      y: cy,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 40,
      size: max ? 4.5 : 3.4,
      color: cols[i % cols.length],
      gravity: 240,
      born: now,
      life: 360 + ((i * 43) % 220),
    });
  }
  if (fParticles.length > 160) fParticles.splice(0, fParticles.length - 160);
}

export function spawnBarbarianCrush(cx: number, cy: number, size: number, score: number): void {
  const now = performance.now();
  fBursts.push({ kind: 'barbarian', x: cx, y: cy, size: Math.max(84, size * 0.65), score, born: now, life: 540 });
  const n = 30 + Math.floor(score / 15);
  const bloodCols = ['#7a080e', '#b81018', '#e01c24', '#ff3b3b', '#ff6e5a'];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * 0.92 + ((i * 137) % 100) * 0.0185 + (i % 2 === 0 ? 0 : Math.PI * 0.35);
    const spd = 110 + ((i * 83) % 290);
    fParticles.push({
      x: cx + ((i % 7) - 3) * 7,
      y: cy + (((i * 3) % 7) - 3) * 6,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 90,
      size: 2.8 + ((i * 19) % 5),
      color: bloodCols[i % bloodCols.length],
      gravity: 680,
      born: now,
      life: 440 + ((i * 47) % 260),
    });
  }
  if (fParticles.length > 180) fParticles.splice(0, fParticles.length - 180);
}

export function spawnRangerSnipe(cx: number, cy: number, size: number, score: number, major = true): void {
  const now = performance.now();
  const bull = score >= 85;
  fBursts.push({ kind: 'ranger', x: cx, y: cy, size: Math.max(major ? 78 : 42, size * (major ? 0.62 : 0.34)), score, born: now, life: major ? 480 : 300 });
  const n = major ? (bull ? 26 : 18) : bull ? 14 : 8;
  const cols = bull ? ['#ffffff', '#fff2b0', '#7ef2a6', '#ffd24a'] : ['#d8ffe6', '#6fe08a', '#ffffff'];
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n + (i % 4) * 0.17;
    const spd = (major ? 210 : 140) + ((i * 59) % 160);
    fParticles.push({
      x: cx,
      y: cy,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      size: major ? (bull ? 4 : 3.2) : 2.6,
      color: cols[i % cols.length],
      gravity: 110,
      born: now,
      life: (major ? 320 : 220) + ((i * 31) % 140),
    });
  }
  if (fParticles.length > 180) fParticles.splice(0, fParticles.length - 180);
}

export function spawnMageSpell(cx: number, cy: number, size: number, score: number, major = false): void {
  const now = performance.now();
  const perf = score >= 85;
  fBursts.push({
    kind: 'mage',
    x: cx,
    y: cy,
    size: Math.max(major ? 86 : 46, size * (major ? 0.7 : 0.38)),
    score,
    born: now,
    life: major ? 560 : 340,
  });
  const n = major ? (perf ? 34 : 24) : perf ? 18 : 10;
  const cols = major
    ? ['#ffffff', '#ffd24a', '#72d8ff', '#a890ff']
    : perf
      ? ['#ffffff', '#9ce8ff', '#5caeff', '#ffd24a']
      : ['#d6f2ff', '#72d8ff', '#5caeff'];
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n + (i % 5) * 0.14;
    const spd = (major ? 220 : 145) + ((i * 61) % 175);
    fParticles.push({
      x: cx,
      y: cy,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - (major ? 25 : 10),
      size: major ? (perf ? 4.4 : 3.4) : 2.8,
      color: cols[i % cols.length],
      gravity: 75,
      born: now,
      life: (major ? 380 : 250) + ((i * 37) % 160),
    });
  }
  if (fParticles.length > 200) fParticles.splice(0, fParticles.length - 200);
}

function drawFinisherFx(ctx: CanvasRenderingContext2D, now: number): void {
  fBursts = fBursts.filter((b) => now - b.born < b.life);
  fParticles = fParticles.filter((p) => now - p.born < p.life);
  if (fBursts.length === 0 && fParticles.length === 0) return;
  ctx.save();
  for (const b of fBursts) {
    const t = (now - b.born) / b.life;
    const fade = 1 - t;
    if (b.kind === 'rogue') {
      const bullseye = b.score >= 85;
      ctx.strokeStyle = bullseye ? '#ffd24a' : '#d2a2ff';
      ctx.lineWidth = (bullseye ? 4.5 : 3) * fade;
      ctx.globalAlpha = 0.9 * fade;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.size * (0.25 + t * 0.95), 0, Math.PI * 2);
      ctx.stroke();
      const len = b.size * (0.55 + Math.min(1, t * 2.4) * 0.85);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = bullseye ? '#fff4b8' : '#e6ccff';
      ctx.lineWidth = (bullseye ? 6 : 4) * fade;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.x - len * 0.85, b.y - len * 0.45);
      ctx.lineTo(b.x + len * 0.85, b.y + len * 0.45);
      ctx.moveTo(b.x + len * 0.55, b.y - len * 0.65);
      ctx.lineTo(b.x - len * 0.55, b.y + len * 0.65);
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    } else if (b.kind === 'warrior') {
      const k = Math.min(1, t * 2.2);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.85 * fade;
      ctx.strokeStyle = '#ffd24a';
      ctx.lineWidth = 10 * fade + 1;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.size * (0.25 + t * 1.15), 0, Math.PI * 2);
      ctx.stroke();
      const x0 = b.x - b.size * 1.05;
      const y0 = b.y - b.size * 0.65;
      const x1 = x0 + b.size * 2.1 * k;
      const y1 = y0 + b.size * 1.3 * k;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#ffae38';
      ctx.lineWidth = (b.score >= 85 ? 26 : 18) * fade;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.95 * fade;
      ctx.strokeStyle = '#fffef0';
      ctx.lineWidth = (b.score >= 85 ? 9 : 6) * fade;
      ctx.stroke();
    } else if (b.kind === 'ranger') {
      const bull = b.score >= 85;
      const k = Math.min(1, t * 2.5);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.9 * fade;
      ctx.strokeStyle = bull ? '#ffd24a' : '#6fe08a';
      ctx.lineWidth = (bull ? 6 : 4) * fade;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.size * (0.2 + t * 1.05), 0, Math.PI * 2);
      ctx.stroke();
      const dx = b.size * 1.15;
      const dy = b.size * 0.45;
      ctx.lineCap = 'round';
      ctx.strokeStyle = bull ? '#7ef2a6' : '#4fae6f';
      ctx.lineWidth = (bull ? 14 : 9) * fade;
      ctx.beginPath();
      ctx.moveTo(b.x - dx, b.y + dy);
      ctx.lineTo(b.x - dx + dx * 2 * k, b.y + dy - dy * 2 * k);
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.96 * fade;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = (bull ? 4.5 : 3) * fade;
      ctx.stroke();
    } else if (b.kind === 'mage') {
      const perf = b.score >= 85;
      const rad = b.size * (0.24 + t * 1.05);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.9 * fade;
      ctx.strokeStyle = perf ? '#ffd24a' : '#72d8ff';
      ctx.lineWidth = (perf ? 5.5 : 3.8) * fade;
      ctx.beginPath();
      ctx.arc(b.x, b.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#9ad8ff';
      ctx.lineWidth = 2.2 * fade;
      ctx.beginPath();
      ctx.arc(b.x, b.y, rad * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      const rot = t * 1.4;
      const order = [0, 2, 4, 1, 3, 0];
      ctx.strokeStyle = perf ? '#fff4b8' : '#d6f4ff';
      ctx.lineWidth = (perf ? 3.8 : 2.5) * fade;
      ctx.beginPath();
      order.forEach((vi, idx) => {
        const a = -Math.PI / 2 + rot + (vi * Math.PI * 2) / 5;
        const px = b.x + Math.cos(a) * rad * 0.88;
        const py = b.y + Math.sin(a) * rad * 0.88;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    } else {
      const k = Math.min(1, t * 2.8);
      const topY = b.y - b.size * 0.95;
      const botY = topY + b.size * 1.9 * k;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.85 * fade;
      ctx.strokeStyle = '#b81018';
      ctx.lineWidth = 22 * fade + 2;
      ctx.beginPath();
      ctx.moveTo(b.x, topY);
      ctx.lineTo(b.x, botY);
      ctx.stroke();
      ctx.strokeStyle = '#fff0e6';
      ctx.lineWidth = 6 * fade + 1;
      ctx.stroke();
      ctx.strokeStyle = '#e01c24';
      ctx.lineWidth = 7 * fade + 1;
      ctx.globalAlpha = 0.72 * fade;
      ctx.beginPath();
      ctx.arc(b.x, b.y + b.size * 0.15, b.size * (0.18 + t * 0.95), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#9e0c14';
      ctx.globalAlpha = 0.55 * fade;
      for (let i = 0; i < 6; i++) {
        const ang = i * 1.05 + 0.3;
        const dist = b.size * (0.22 + (i % 3) * 0.16) * (0.6 + 0.4 * k);
        ctx.beginPath();
        ctx.arc(b.x + Math.cos(ang) * dist, b.y + Math.sin(ang) * dist, (6 + (i % 3) * 4) * (0.7 + 0.3 * fade), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  for (const p of fParticles) {
    const age = (now - p.born) / 1000;
    const life = 1 - (now - p.born) / p.life;
    const x = p.x + p.vx * age;
    const y = p.y + p.vy * age + 0.5 * p.gravity * age * age;
    ctx.globalAlpha = Math.max(0, Math.min(1, life * 1.35));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1, p.size * (0.55 + 0.45 * life)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
