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
  spellAnims = [];
  hitImpacts = [];
  cutAnims = [];
  shakeUntil = 0;
  zoomUntil = 0;
}

function strokePalette(style: SlashStyle): { glow: string; core: string; tip: string } {
  if (style === 'ranger') return { glow: '#5ee88a', core: '#c8ffd8', tip: '#fff5b8' };
  if (style === 'mage') return { glow: '#5caeff', core: '#b8ecff', tip: '#e6d8ff' };
  return { glow: '#ff9a3a', core: '#ffe2b0', tip: '#ffffff' };
}

/** 잔상 그리기 (전투 화면 맨 위에) */
export function drawSlash(ctx: CanvasRenderingContext2D, now: number): void {
  strokes = strokes.filter((s) => !s.done || now - s.pts[s.pts.length - 1].t < Math.max(LIFE, TAP_LIFE));
  drawHitImpacts(ctx, now);
  drawSlashCutFx(ctx, now);
  drawFinisherFx(ctx, now);
  drawSpellVfx(ctx, now);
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

// ---- 속성별 대형 스펠 VFX & 화면 흔들림 -----------------------------------------

export type SpellVfxKind = 'fireball' | 'frost' | 'lightning' | 'shield' | 'meteor' | 'arcane';

interface SpellAnim {
  kind: SpellVfxKind;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  size: number;
  score: number;
  born: number;
  life: number;
}

let spellAnims: SpellAnim[] = [];
export type HitImpactKind = 'hit' | 'skill' | 'crit' | 'blocked' | 'counter';

interface ImpactSpark {
  vx: number;
  vy: number;
  len: number;
  w: number;
  col: string;
}

interface HitImpactAnim {
  x: number;
  y: number;
  size: number;
  kind: HitImpactKind;
  color: string;
  angle: number;
  born: number;
  life: number;
  sparks: ImpactSpark[];
}

let hitImpacts: HitImpactAnim[] = [];
let shakeBorn = 0;
let shakeUntil = 0;
let shakeAmp = 0;
let kickDx = 0;
let kickDy = 0;
let zoomBorn = 0;
let zoomUntil = 0;
let zoomExtra = 0;

export function triggerScreenShake(amp: number, ms: number, dx = 0, dy = 0): void {
  const now = performance.now();
  if (now < shakeUntil && amp < shakeAmp) return;
  shakeBorn = now;
  shakeUntil = now + ms;
  shakeAmp = amp;
  kickDx = dx;
  kickDy = dy;
}

export function getScreenShake(now: number): { x: number; y: number } {
  if (now >= shakeUntil || shakeUntil <= shakeBorn) return { x: 0, y: 0 };
  const left = (shakeUntil - now) / (shakeUntil - shakeBorn);
  const mag = shakeAmp * left * left;
  const kick = Math.pow(left, 2.2);
  return {
    x: Math.sin(now * 0.21) * mag + kickDx * kick,
    y: Math.cos(now * 0.27) * mag * 0.75 + kickDy * kick,
  };
}

/** 타격 시 짧은 카메라 줌 펄스(1.015~1.05×)를 일으켜 타격감을 살린다 */
export function triggerHitZoom(scale: number, ms = 170): void {
  const now = performance.now();
  const extra = Math.max(0, Math.min(0.06, scale - 1));
  if (now < zoomUntil && extra < zoomExtra) return;
  zoomBorn = now;
  zoomUntil = now + ms;
  zoomExtra = extra;
}

export function getHitZoom(now: number): number {
  if (now >= zoomUntil || zoomUntil <= zoomBorn) return 1;
  const t = (now - zoomBorn) / (zoomUntil - zoomBorn);
  const env = t < 0.22 ? t / 0.22 : Math.pow(1 - (t - 0.22) / 0.78, 1.8);
  return 1 + zoomExtra * Math.max(0, env);
}

/** 명중 지점에 충격파 링 · 4각 십자 섬광 · 비산 파편 스파크 · 참격 균열선을 생성한다 */
export function spawnHitImpact(x: number, y: number, size: number, kind: HitImpactKind, color: string, angle?: number): void {
  const now = performance.now();
  const heavy = kind === 'crit' || kind === 'counter';
  const med = kind === 'skill';
  const blocked = kind === 'blocked';
  const count = heavy ? 18 : med ? 13 : blocked ? 10 : 8;
  const spdBase = Math.max(150, size * (heavy ? 1.85 : med ? 1.45 : 1.15));
  const ang = angle ?? (-0.65 + (Math.random() - 0.5) * 0.6);
  const sparks: ImpactSpark[] = [];
  for (let i = 0; i < count; i++) {
    const spread = blocked ? -Math.PI * 0.5 + (Math.random() - 0.5) * 2.4 : (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
    const spd = spdBase * (0.45 + Math.random() * 0.85);
    const col = i % 3 === 0 ? '#ffffff' : blocked ? '#d8e4f2' : heavy && i % 2 === 0 ? '#ffd24a' : color;
    sparks.push({
      vx: Math.cos(spread) * spd,
      vy: Math.sin(spread) * spd - (blocked ? 60 : 30),
      len: (heavy ? 18 : med ? 14 : 10) * (0.7 + Math.random() * 0.7),
      w: (heavy ? 3.2 : med ? 2.5 : 2) * (0.75 + Math.random() * 0.5),
      col,
    });
  }
  hitImpacts.push({
    x,
    y,
    size: Math.max(58, size),
    kind,
    color: blocked ? '#d2dce8' : color,
    angle: ang,
    born: now,
    life: heavy ? 360 : med ? 300 : 240,
    sparks,
  });
  if (hitImpacts.length > 12) hitImpacts.shift();
}

function drawHitImpacts(ctx: CanvasRenderingContext2D, now: number): void {
  hitImpacts = hitImpacts.filter((h) => now - h.born < h.life);
  if (hitImpacts.length === 0) return;
  ctx.save();
  for (const h of hitImpacts) {
    const dt = (now - h.born) / 1000;
    const t = Math.min(1, (now - h.born) / h.life);
    const inv = 1 - t;
    const heavy = h.kind === 'crit' || h.kind === 'counter';
    const med = h.kind === 'skill';
    const blocked = h.kind === 'blocked';

    const ringR = h.size * (heavy ? 0.18 + t * 0.72 : med ? 0.16 + t * 0.58 : 0.14 + t * 0.45);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.max(0, inv * (heavy ? 0.88 : 0.72));
    ctx.strokeStyle = h.color;
    ctx.lineWidth = Math.max(1.5, (heavy ? 7.5 : med ? 5.5 : 4) * inv);
    ctx.beginPath();
    ctx.arc(h.x, h.y, ringR, 0, Math.PI * 2);
    ctx.stroke();

    if (heavy || med) {
      const innerR = ringR * 0.62;
      ctx.globalAlpha = Math.max(0, inv * 0.65);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, (heavy ? 3.2 : 2.2) * inv);
      ctx.beginPath();
      ctx.arc(h.x, h.y, innerR, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (t < 0.52) {
      const ft = 1 - t / 0.52;
      const arm = h.size * (heavy ? 0.46 : med ? 0.34 : 0.24) * (0.45 + 0.55 * ft);
      const thick = Math.max(2, arm * 0.17);
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(h.angle);
      ctx.globalAlpha = Math.min(1, ft * 1.15);
      ctx.fillStyle = h.color;
      for (const rot of [0, Math.PI / 2]) {
        ctx.save();
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.moveTo(-arm, 0);
        ctx.quadraticCurveTo(0, -thick, arm, 0);
        ctx.quadraticCurveTo(0, thick, -arm, 0);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, (heavy ? 11 : med ? 8 : 6) * ft, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (!blocked && t < 0.68) {
      const gt = 1 - t / 0.68;
      const halfL = h.size * (heavy ? 0.56 : med ? 0.44 : 0.34) * (0.7 + 0.3 * (1 - gt));
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(h.angle);
      ctx.lineCap = 'round';
      ctx.globalAlpha = gt * 0.72;
      ctx.strokeStyle = h.color;
      ctx.lineWidth = (heavy ? 11 : med ? 8 : 6) * gt;
      ctx.beginPath();
      ctx.moveTo(-halfL, 0);
      ctx.lineTo(halfL, 0);
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = gt * 0.95;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = (heavy ? 3.6 : 2.5) * gt;
      ctx.stroke();
      ctx.restore();
    }

    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const sp of h.sparks) {
      const drag = 1 - t * 0.42;
      const sx = h.x + sp.vx * dt * drag;
      const sy = h.y + sp.vy * dt * drag + 220 * dt * dt;
      const tail = (sp.len / Math.max(120, Math.hypot(sp.vx, sp.vy))) * inv;
      ctx.globalAlpha = Math.max(0, inv * 0.95);
      ctx.strokeStyle = sp.col;
      ctx.lineWidth = Math.max(1, sp.w * inv);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - sp.vx * tail, sy - sp.vy * tail);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function spawnSpellVfx(
  kind: SpellVfxKind,
  tx: number,
  ty: number,
  size: number,
  score: number,
  sx?: number,
  sy?: number,
): void {
  const now = performance.now();
  const perf = score >= 85;
  const baseSize = Math.max(76, size * (perf ? 0.85 : 0.7));
  const life =
    kind === 'meteor' ? 760 : kind === 'fireball' ? 620 : kind === 'lightning' ? 540 : kind === 'frost' ? 660 : kind === 'shield' ? 720 : 580;

  spellAnims.push({
    kind,
    sx: sx ?? tx,
    sy: sy ?? ty + Math.max(120, size * 0.9),
    tx,
    ty,
    size: baseSize,
    score,
    born: now,
    life,
  });
  if (spellAnims.length > 10) spellAnims.shift();

  // 속성별 입자 폭발 & 화면 흔들림
  if (kind === 'fireball') {
    triggerScreenShake(perf ? 10 : 6.5, perf ? 240 : 180);
    const n = perf ? 32 : 22;
    const cols = ['#fff6cc', '#ffd24a', '#ff8c2a', '#ff441a', '#b81a0a'];
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + (i % 5) * 0.14;
      const spd = (perf ? 240 : 170) + ((i * 71) % 200);
      fParticles.push({
        x: tx,
        y: ty,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 45,
        size: 3.2 + ((i * 13) % 4),
        color: cols[i % cols.length],
        gravity: 220,
        born: now + 110,
        life: 360 + ((i * 41) % 220),
      });
    }
  } else if (kind === 'meteor') {
    triggerScreenShake(perf ? 16 : 11, perf ? 340 : 260);
    const n = perf ? 46 : 34;
    const cols = ['#ffffff', '#ffe89c', '#ff9828', '#ff3b1a', '#991408'];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * 0.95 + ((i * 127) % 100) * 0.019;
      const spd = (perf ? 280 : 210) + ((i * 83) % 250);
      fParticles.push({
        x: tx + ((i % 9) - 4) * 8,
        y: ty + 14,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 90,
        size: 3.6 + ((i * 17) % 5),
        color: cols[i % cols.length],
        gravity: 340,
        born: now + 180,
        life: 440 + ((i * 47) % 260),
      });
    }
  } else if (kind === 'frost') {
    triggerScreenShake(perf ? 6.5 : 4.5, 170);
    const n = perf ? 30 : 20;
    const cols = ['#ffffff', '#d8faff', '#84ecff', '#48b8ff'];
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + (i % 3) * 0.21;
      const spd = 120 + ((i * 59) % 180);
      fParticles.push({
        x: tx + ((i % 7) - 3) * 10,
        y: ty + 18,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 65,
        size: 3 + ((i * 11) % 3),
        color: cols[i % cols.length],
        gravity: 130,
        born: now + 70,
        life: 380 + ((i * 37) % 200),
      });
    }
  } else if (kind === 'lightning') {
    triggerScreenShake(perf ? 12 : 8, perf ? 220 : 170);
    const n = perf ? 30 : 20;
    const cols = ['#ffffff', '#e8f8ff', '#8ee6ff', '#ffe97a'];
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + (i % 4) * 0.18;
      const spd = 200 + ((i * 73) % 220);
      fParticles.push({
        x: tx,
        y: ty,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.6 + ((i * 7) % 3),
        color: cols[i % cols.length],
        gravity: 80,
        born: now + 40,
        life: 260 + ((i * 29) % 180),
      });
    }
  } else if (kind === 'shield') {
    const n = 20;
    const cols = ['#ffffff', '#bdf6ff', '#64d8ff', '#a890ff'];
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n;
      fParticles.push({
        x: tx + Math.cos(a) * 32,
        y: ty + Math.sin(a) * 32,
        vx: Math.cos(a) * 90,
        vy: Math.sin(a) * 90 - 25,
        size: 2.8,
        color: cols[i % cols.length],
        gravity: -40,
        born: now,
        life: 440 + ((i * 23) % 180),
      });
    }
  } else {
    triggerScreenShake(perf ? 6 : 3.5, 130);
    const n = perf ? 24 : 16;
    const cols = ['#ffffff', '#c6f4ff', '#72c8ff', '#c89cff', '#ffd24a'];
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + (i % 5) * 0.13;
      const spd = 150 + ((i * 61) % 170);
      fParticles.push({
        x: tx,
        y: ty,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + ((i * 9) % 3),
        color: cols[i % cols.length],
        gravity: 60,
        born: now + 130,
        life: 320 + ((i * 31) % 180),
      });
    }
  }
  if (fParticles.length > 240) fParticles.splice(0, fParticles.length - 240);
}

function drawSpellVfx(ctx: CanvasRenderingContext2D, now: number): void {
  spellAnims = spellAnims.filter((a) => now - a.born < a.life);
  if (spellAnims.length === 0) return;
  ctx.save();
  for (const a of spellAnims) {
    const age = now - a.born;
    const t = Math.max(0, Math.min(1, age / a.life));
    const perf = a.score >= 85;

    if (a.kind === 'fireball') {
      const flyT = Math.min(1, t / 0.24);
      if (t < 0.28) {
        const hx = a.sx + (a.tx - a.sx) * flyT;
        const hy = a.sy + (a.ty - a.sy) * flyT - Math.sin(flyT * Math.PI) * 34;
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#ff6a22';
        ctx.lineWidth = (perf ? 24 : 18) * (1 - flyT * 0.2);
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.moveTo(a.sx + (hx - a.sx) * 0.45, a.sy + (hy - a.sy) * 0.45);
        ctx.lineTo(hx, hy);
        ctx.stroke();
        ctx.fillStyle = '#ff9a2e';
        ctx.globalAlpha = 0.92;
        ctx.beginPath();
        ctx.arc(hx, hy, perf ? 22 : 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff9d6';
        ctx.beginPath();
        ctx.arc(hx, hy, perf ? 11 : 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
      if (t >= 0.2) {
        const bt = (t - 0.2) / 0.8;
        const fade = 1 - bt;
        ctx.globalCompositeOperation = 'lighter';
        // 화염구 중심 열구
        const coreR = a.size * (0.28 + bt * 0.88);
        const grad = ctx.createRadialGradient(a.tx, a.ty, coreR * 0.08, a.tx, a.ty, coreR);
        grad.addColorStop(0, `rgba(255,248,200,${0.88 * fade})`);
        grad.addColorStop(0.42, `rgba(255,120,32,${0.65 * fade})`);
        grad.addColorStop(1, 'rgba(200,24,10,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(a.tx, a.ty, coreR, 0, Math.PI * 2);
        ctx.fill();
        // 이중 충격파 링
        ctx.strokeStyle = '#ffd24a';
        ctx.lineWidth = (perf ? 9 : 6) * fade;
        ctx.globalAlpha = 0.9 * fade;
        ctx.beginPath();
        ctx.arc(a.tx, a.ty, a.size * (0.22 + bt * 1.05), 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ff5422';
        ctx.lineWidth = (perf ? 5 : 3.5) * fade;
        ctx.beginPath();
        ctx.arc(a.tx, a.ty, a.size * (0.4 + bt * 1.25), 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
      }
    } else if (a.kind === 'meteor') {
      const startX = a.tx + a.size * 1.45;
      const startY = Math.max(-40, a.ty - a.size * 2.1);
      if (t < 0.3) {
        const ft = t / 0.3;
        const mx = startX + (a.tx - startX) * ft;
        const my = startY + (a.ty - startY) * ft;
        ctx.globalCompositeOperation = 'lighter';
        // 거대 불꽃 꼬리
        ctx.strokeStyle = '#ff5418';
        ctx.lineWidth = perf ? 46 : 36;
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.moveTo(mx - (a.tx - startX) * 0.42, my - (a.ty - startY) * 0.42);
        ctx.lineTo(mx, my);
        ctx.stroke();
        // 운석 암석 코어
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#3a1a12';
        ctx.strokeStyle = '#ffae38';
        ctx.lineWidth = 4;
        ctx.globalAlpha = 0.96;
        ctx.beginPath();
        ctx.arc(mx, my, perf ? 28 : 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = '#fff2b0';
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.arc(mx - 4, my + 4, perf ? 14 : 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
      if (t >= 0.25) {
        const bt = (t - 0.25) / 0.75;
        const fade = 1 - bt;
        ctx.globalCompositeOperation = 'lighter';
        const rad = a.size * (0.35 + bt * 1.35);
        const grad = ctx.createRadialGradient(a.tx, a.ty + 12, rad * 0.05, a.tx, a.ty + 12, rad);
        grad.addColorStop(0, `rgba(255,255,220,${0.95 * fade})`);
        grad.addColorStop(0.35, `rgba(255,140,36,${0.78 * fade})`);
        grad.addColorStop(0.72, `rgba(220,38,16,${0.42 * fade})`);
        grad.addColorStop(1, 'rgba(120,10,6,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(a.tx, a.ty + 12, rad, 0, Math.PI * 2);
        ctx.fill();
        // 지면 충격 타원 3겹
        for (let k = 0; k < 3; k++) {
          const rr = a.size * (0.4 + k * 0.28 + bt * 1.1);
          ctx.strokeStyle = k === 0 ? '#fff2b0' : k === 1 ? '#ff8a2a' : '#ff3a1a';
          ctx.lineWidth = (7 - k * 1.8) * fade;
          ctx.globalAlpha = (0.92 - k * 0.2) * fade;
          ctx.beginPath();
          ctx.ellipse(a.tx, a.ty + a.size * 0.36, rr, rr * 0.28, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        // 지면 균열 광선
        ctx.strokeStyle = '#ffcf70';
        ctx.lineWidth = 2.6 * fade;
        ctx.globalAlpha = 0.85 * fade;
        for (let i = 0; i < 8; i++) {
          const ang = (i * Math.PI) / 4 + 0.2;
          const l0 = a.size * 0.16;
          const l1 = a.size * (0.55 + bt * 0.75);
          ctx.beginPath();
          ctx.moveTo(a.tx + Math.cos(ang) * l0, a.ty + a.size * 0.34 + Math.sin(ang) * l0 * 0.32);
          ctx.lineTo(a.tx + Math.cos(ang) * l1, a.ty + a.size * 0.34 + Math.sin(ang) * l1 * 0.32);
          ctx.stroke();
        }
        ctx.globalCompositeOperation = 'source-over';
      }
    } else if (a.kind === 'frost') {
      const rise = Math.min(1, t / 0.26);
      const fade = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;
      const baseY = a.ty + a.size * 0.42;
      ctx.globalCompositeOperation = 'lighter';
      // 바닥 육각 냉기 서리 파동
      const waveR = a.size * (0.35 + t * 1.15);
      ctx.strokeStyle = '#84ecff';
      ctx.lineWidth = (perf ? 6 : 4) * fade;
      ctx.globalAlpha = 0.85 * fade;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const ang = (k * Math.PI) / 3 + t * 0.3;
        const vx = a.tx + Math.cos(ang) * waveR;
        const vy = baseY + Math.sin(ang) * waveR * 0.34;
        if (k === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.stroke();
      // 솟구치는 5개 얼음 결정 기둥
      const spikes: readonly [number, number, number][] = [
        [-0.58, 0.72, -0.22],
        [-0.28, 0.96, -0.1],
        [0, 1.18, 0],
        [0.28, 0.96, 0.1],
        [0.58, 0.72, 0.22],
      ];
      ctx.globalCompositeOperation = 'source-over';
      for (const [ox, hh, tilt] of spikes) {
        const bx = a.tx + ox * a.size * 0.72;
        const hLen = a.size * 0.92 * hh * rise;
        const wHalf = a.size * 0.11;
        const tipX = bx + tilt * hLen;
        const tipY = baseY - hLen;
        ctx.fillStyle = `rgba(130,234,255,${0.72 * fade})`;
        ctx.strokeStyle = `rgba(240,252,255,${0.95 * fade})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx - wHalf, baseY);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(bx + wHalf, baseY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (a.kind === 'lightning') {
      const fade = 1 - t;
      const topY = Math.max(0, a.ty - a.size * 2.4);
      ctx.globalCompositeOperation = 'lighter';
      // 꺾인 번개 줄기 3갈래 (결정적 지그재그)
      for (let b = 0; b < 3; b++) {
        const jitterX = (b - 1) * a.size * 0.22;
        const segs = 7;
        ctx.beginPath();
        ctx.moveTo(a.tx + jitterX * 1.4, topY);
        for (let k = 1; k < segs; k++) {
          const frac = k / segs;
          const zig = (((k * 37 + b * 19 + Math.floor(now / 45)) % 11) - 5) * a.size * 0.065;
          ctx.lineTo(a.tx + jitterX * (1 - frac) + zig, topY + (a.ty - topY) * frac);
        }
        ctx.lineTo(a.tx, a.ty);
        ctx.strokeStyle = b === 1 ? '#72dcff' : '#a8c8ff';
        ctx.lineWidth = (b === 1 ? (perf ? 16 : 12) : 7) * fade;
        ctx.globalAlpha = (b === 1 ? 0.85 : 0.52) * fade;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = (b === 1 ? 4.5 : 2) * fade;
        ctx.globalAlpha = 0.96 * fade;
        ctx.stroke();
      }
      // 정수리 순간 섬광 + 바닥 전격 링
      if (t < 0.35) {
        const ft = 1 - t / 0.35;
        ctx.fillStyle = `rgba(220,248,255,${0.55 * ft})`;
        ctx.beginPath();
        ctx.arc(a.tx, a.ty, a.size * (0.4 + t * 1.4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#b8f0ff';
      ctx.lineWidth = 4 * fade;
      ctx.globalAlpha = 0.85 * fade;
      ctx.beginPath();
      ctx.ellipse(a.tx, a.ty + a.size * 0.32, a.size * (0.28 + t * 0.9), a.size * (0.1 + t * 0.26), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    } else if (a.kind === 'shield') {
      const fade = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
      const rad = a.size * (0.58 + Math.min(1, t * 2.2) * 0.38);
      ctx.globalCompositeOperation = 'lighter';
      // 육각 비전 방벽 돔 2겹
      for (const scale of [1, 0.76]) {
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = -Math.PI / 2 + t * (scale === 1 ? 0.6 : -0.9) + (k * Math.PI) / 3;
          const vx = a.tx + Math.cos(ang) * rad * scale;
          const vy = a.ty + Math.sin(ang) * rad * scale;
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fillStyle = `rgba(100,216,255,${(scale === 1 ? 0.2 : 0.14) * fade})`;
        ctx.fill();
        ctx.strokeStyle = scale === 1 ? '#78e6ff' : '#ffffff';
        ctx.lineWidth = (scale === 1 ? 4.5 : 2) * fade;
        ctx.globalAlpha = 0.9 * fade;
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
    } else {
      // arcane: 호밍 비전 미사일 4발 곡선 비행 + 충격파 폭발
      const flyT = Math.min(1, t / 0.34);
      const count = perf ? 5 : 3;
      ctx.globalCompositeOperation = 'lighter';
      if (t < 0.42) {
        for (let i = 0; i < count; i++) {
          const spread = (i - (count - 1) / 2) * a.size * 0.75;
          const cx = (a.sx + a.tx) * 0.5 + spread;
          const cy = (a.sy + a.ty) * 0.5 - Math.abs(spread) * 0.25;
          const u = flyT;
          const inv = 1 - u;
          const mx = inv * inv * a.sx + 2 * inv * u * cx + u * u * a.tx;
          const my = inv * inv * a.sy + 2 * inv * u * cy + u * u * a.ty;
          const u0 = Math.max(0, u - 0.24);
          const inv0 = 1 - u0;
          const px = inv0 * inv0 * a.sx + 2 * inv0 * u0 * cx + u0 * u0 * a.tx;
          const py = inv0 * inv0 * a.sy + 2 * inv0 * u0 * cy + u0 * u0 * a.ty;
          ctx.strokeStyle = i % 2 === 0 ? '#72c8ff' : '#c08aff';
          ctx.lineWidth = perf ? 8 : 6;
          ctx.lineCap = 'round';
          ctx.globalAlpha = 0.85 * (1 - Math.max(0, t - 0.3) * 6);
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(mx, my);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(mx, my, perf ? 6.5 : 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (t >= 0.28) {
        const bt = (t - 0.28) / 0.72;
        const fade = 1 - bt;
        ctx.strokeStyle = perf ? '#ffd24a' : '#72d8ff';
        ctx.lineWidth = (perf ? 6.5 : 4.5) * fade;
        ctx.globalAlpha = 0.9 * fade;
        ctx.beginPath();
        ctx.arc(a.tx, a.ty, a.size * (0.2 + bt * 0.95), 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#c89cff';
        ctx.lineWidth = 3 * fade;
        ctx.beginPath();
        ctx.arc(a.tx, a.ty, a.size * (0.36 + bt * 1.15), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  ctx.restore();
}


// ---- 긋기 패턴 절단 잔상 이펙트 (패턴이 닫혀도 0.44초간 두 조각 분리·섬광·스파크 유지) ----

interface CutSpark {
  ang: number;
  speed: number;
  size: number;
  color: string;
}

interface SlashCutAnim {
  lx1: number;
  ly1: number;
  lx2: number;
  ly2: number;
  sx1: number;
  sy1: number;
  sx2: number;
  sy2: number;
  ix: number;
  iy: number;
  precise: boolean;
  start: number;
  dur: number;
  sparks: CutSpark[];
}

let cutAnims: SlashCutAnim[] = [];

export function spawnSlashCutFx(
  lx1: number,
  ly1: number,
  lx2: number,
  ly2: number,
  sx1: number,
  sy1: number,
  sx2: number,
  sy2: number,
  ix: number,
  iy: number,
  precise: boolean,
): void {
  const now = performance.now();
  const count = precise ? 16 : 12;
  const sparks: CutSpark[] = [];
  const pal = precise ? ['#ffffff', '#ffe47a', '#ff9a4a', '#ff5a3a'] : ['#fff0cc', '#ffae52', '#ff6a4a'];
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + ((i * 73) % 19) * 0.03;
    const speed = (precise ? 68 : 52) + ((i * 37) % 64);
    sparks.push({ ang, speed, size: 2.2 + ((i * 13) % 3) * 0.9, color: pal[i % pal.length] });
  }
  cutAnims.push({ lx1, ly1, lx2, ly2, sx1, sy1, sx2, sy2, ix, iy, precise, start: now, dur: 440, sparks });
  if (cutAnims.length > 6) cutAnims.shift();
}

function drawSlashCutFx(ctx: CanvasRenderingContext2D, now: number): void {
  cutAnims = cutAnims.filter((a) => now - a.start < a.dur);
  if (cutAnims.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (const a of cutAnims) {
    const t = Math.max(0, Math.min(1, (now - a.start) / a.dur));
    const ease = 1 - Math.pow(1 - t, 2.4);
    const fade = 1 - t;
    const ldx = a.lx2 - a.lx1;
    const ldy = a.ly2 - a.ly1;
    const llen = Math.max(1, Math.hypot(ldx, ldy));
    const lux = ldx / llen;
    const luy = ldy / llen;
    const lnx = -luy;
    const lny = lux;
    const splitAlong = 10 + ease * 26;
    const splitSide = ease * 14;
    const pieces: readonly [number, number, number, number][] = [
      [a.lx1 - lux * (splitAlong * 0.4) + lnx * splitSide, a.ly1 - luy * (splitAlong * 0.4) + lny * splitSide, a.ix - lux * splitAlong + lnx * splitSide, a.iy - luy * splitAlong + lny * splitSide],
      [a.ix + lux * splitAlong - lnx * splitSide, a.iy + luy * splitAlong - lny * splitSide, a.lx2 + lux * (splitAlong * 0.4) - lnx * splitSide, a.ly2 + luy * (splitAlong * 0.4) - lny * splitSide],
    ];
    ctx.globalAlpha = 0.85 * fade;
    for (const [x1, y1, x2, y2] of pieces) {
      ctx.strokeStyle = 'rgba(255,90,64,0.6)';
      ctx.lineWidth = 9 * (0.4 + 0.6 * fade);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.strokeStyle = a.precise ? '#ffe47a' : '#ff9a7a';
      ctx.lineWidth = 3.2 * (0.4 + 0.6 * fade);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    const sdx = a.sx2 - a.sx1;
    const sdy = a.sy2 - a.sy1;
    const slen = Math.max(1, Math.hypot(sdx, sdy));
    const sux = sdx / slen;
    const suy = sdy / slen;
    const reach = (a.precise ? 76 : 62) * (0.7 + 0.4 * ease);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.9 * fade;
    ctx.strokeStyle = a.precise ? '#ffd24a' : '#ff8c42';
    ctx.lineWidth = (a.precise ? 11 : 8.5) * fade;
    ctx.beginPath();
    ctx.moveTo(a.ix - sux * reach, a.iy - suy * reach);
    ctx.lineTo(a.ix + sux * reach, a.iy + suy * reach);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = (a.precise ? 4 : 3) * fade;
    ctx.beginPath();
    ctx.moveTo(a.ix - sux * reach * 0.85, a.iy - suy * reach * 0.85);
    ctx.lineTo(a.ix + sux * reach * 0.85, a.iy + suy * reach * 0.85);
    ctx.stroke();

    const ringR = 10 + ease * (a.precise ? 44 : 34);
    ctx.strokeStyle = a.precise ? '#ffe87a' : '#ff9a5a';
    ctx.lineWidth = 3.2 * fade;
    ctx.globalAlpha = 0.92 * fade;
    ctx.beginPath();
    ctx.arc(a.ix, a.iy, ringR, 0, Math.PI * 2);
    ctx.stroke();
    if (t < 0.42) {
      const ft = 1 - t / 0.42;
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.95 * ft;
      ctx.beginPath();
      ctx.arc(a.ix, a.iy, (a.precise ? 16 : 12) * ft, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const sp of a.sparks) {
      const dist = sp.speed * ease;
      const px = a.ix + Math.cos(sp.ang) * dist;
      const py = a.iy + Math.sin(sp.ang) * dist;
      const tx = a.ix + Math.cos(sp.ang) * Math.max(0, dist - 10);
      const ty = a.iy + Math.sin(sp.ang) * Math.max(0, dist - 10);
      ctx.strokeStyle = sp.color;
      ctx.lineWidth = sp.size * (0.4 + 0.6 * fade);
      ctx.globalAlpha = 0.9 * fade;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(px, py);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';

    const pop = t < 0.22 ? 0.72 + (t / 0.22) * 0.42 : 1.14 - Math.min(0.14, ((t - 0.22) / 0.25) * 0.14);
    const label = a.precise ? '✂ 완벽 절단!' : '✂ 절단!';
    ctx.save();
    ctx.translate(a.ix, a.iy - 22 - ease * 18);
    ctx.scale(pop, pop);
    ctx.globalAlpha = Math.min(1, fade * 1.45);
    ctx.font = `bold ${a.precise ? 16 : 14}px 'Malgun Gothic', 'Apple SD Gothic Neo', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(12,8,4,0.78)';
    ctx.fillText(label, 1.5, 1.5);
    ctx.fillStyle = a.precise ? '#ffe87a' : '#ffb86a';
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}
