// 탐험 화면(탑다운 타일, 임시 그림), 직업 선택, 종료 화면
import { defOf } from '../sim/monsters';
import { ENCOUNTER_RANGE, GAUGE_MAX, TICK_MS, TILE_DOOR, TILE_WALL } from '../sim/constants';
import { CLASSES, DEBUFF_COLOR, DEBUFF_LABEL, TIER_COLOR, WEAPONS } from '../sim/data';
import { SITE_INFO } from '../sim/sites';
import { bagCapacity, bagCount, EQUIP_SLOTS, usedCells } from '../sim/inventory';
import { ITEM_BASES, itemBase, itemTitle, itemValue, RARITY_COLOR } from '../sim/items';
import type { Dir, GameState, Item, MateView } from '../sim/types';
import { isVisible } from '../sim/vision';
import { exploreLayout, statusRowY, UI, type DPad, type Hotbar, type Rect } from './layout';
import { button, fit, meter, panel, pressFx, roundRect, T, txt, type BtnKind } from './theme';
import { DOWN_TICKS, mateViews, REVIVE_TICKS } from '../sim/party';
import { extractTicks, isCollapsedAt } from '../sim/phases';
import { drawPhaseBadge } from './overlays';
import { drawFaceFrame, drawHeroFace } from './portrait';

const TS = 32; // 타일 한 칸의 화면 크기(px)

export interface ExploreInfo {
  seed: number;
  /** 마지막으로 체력이 줄었을/늘었을 때 (실제 시각 ms, 얼굴 표정용) */
  hurtAt: number;
  healAt: number;
  realMs: number;
  /** 방향 패드에서 누르고 있는 방향 (터치) */
  padDir: Dir | null;
}

function text(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', bold = false): void {
  txt(ctx, str, x, y, size, color, { align, bold });
}

function drawBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, ratio: number, color: string, h = 4): void {
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, ratio)), h);
}

/** PC 오른쪽 위 작은 버튼 (이름 + 단축키) */
// 무기 교체 알림: 무기가 바뀐 순간을 기억해 잠깐 크게 보여 준다
let lastWeapon = '';
let swapFlashAt = -99999;

function noteWeaponSwap(state: GameState, now: number): void {
  const h = state.hero;
  const key = `${state.seed}:${h.weapons[h.weaponIdx]}:${h.weaponIdx}`;
  if (lastWeapon !== '' && key !== lastWeapon && key.split(':')[0] === lastWeapon.split(':')[0]) swapFlashAt = now;
  lastWeapon = key;
}

/** 무기 교체 직후 화면 아래쪽 가운데에 크게: ⇄ 장검으로 교체 */
function drawSwapFlash(ctx: CanvasRenderingContext2D, w: number, y: number, state: GameState, now: number): void {
  const age = now - swapFlashAt;
  if (age < 0 || age > 1100) return;
  const h = state.hero;
  const a = age < 120 ? age / 120 : 1 - Math.max(0, age - 700) / 400;
  ctx.save();
  ctx.globalAlpha = Math.max(0, a);
  const label = `⇄ ${WEAPONS[h.weapons[h.weaponIdx]].name}(으)로 교체`;
  const fs = UI.compact ? 18 : 22;
  ctx.font = `bold ${fs}px sans-serif`;
  const tw = ctx.measureText(label).width + 36;
  const by = y - (age < 200 ? (1 - age / 200) * 10 : 0);
  ctx.fillStyle = 'rgba(20,14,8,0.85)';
  roundRect(ctx, w / 2 - tw / 2, by - fs - 6, tw, fs + 16, 8);
  ctx.fill();
  ctx.strokeStyle = T.goldHi;
  ctx.lineWidth = 2;
  ctx.stroke();
  txt(ctx, label, w / 2, by - fs + 1, fs, T.goldHi, { align: 'center', bold: true });
  ctx.restore();
}

/** 단축 막대 한 칸: 위에 이름, 가운데 값, 아래에 키 */
function hotSlot(ctx: CanvasRenderingContext2D, r: Rect, s: number, name: string, value: string, key: string, o: { on?: boolean; dim?: boolean; color?: string; flash?: number } = {}): void {
  ctx.save();
  if (o.dim === true) ctx.globalAlpha = 0.55;
  pressFx(ctx, r, 6 * s);
  ctx.fillStyle = o.on === true ? 'rgba(70,52,24,0.92)' : 'rgba(18,14,10,0.88)';
  roundRect(ctx, r.x, r.y, r.w, r.h, 6 * s);
  ctx.fill();
  ctx.strokeStyle = o.on === true ? T.goldHi : 'rgba(150,118,72,0.6)';
  ctx.lineWidth = o.on === true ? 2 : 1;
  ctx.stroke();
  if ((o.flash ?? 0) > 0) {
    ctx.globalAlpha = o.flash ?? 0;
    ctx.fillStyle = '#ffe6a0';
    roundRect(ctx, r.x, r.y, r.w, r.h, 6 * s);
    ctx.fill();
    ctx.globalAlpha = o.dim === true ? 0.55 : 1;
  }
  txt(ctx, fit(ctx, name, r.w - 8 * s, 10 * s), r.x + r.w / 2, r.y + 4 * s, 10 * s, o.on === true ? T.goldHi : T.textDim, { align: 'center' });
  txt(ctx, fit(ctx, value, r.w - 8 * s, 14 * s, true), r.x + r.w / 2, r.y + r.h / 2 - 7 * s, 14 * s, o.color ?? (o.on === true ? '#fff1c8' : T.text), { align: 'center', bold: true });
  if (key !== '') {
    ctx.font = `bold ${10 * s}px sans-serif`;
    const kw = ctx.measureText(key).width + 10 * s;
    const kx = r.x + r.w / 2 - kw / 2;
    const ky = r.y + r.h - 15 * s;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, kx, ky, kw, 12 * s, 3 * s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,170,110,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
    txt(ctx, key, r.x + r.w / 2, ky + 1 * s, 10 * s, '#e8d8b0', { align: 'center', bold: true });
  }
  ctx.restore();
}

/** PC 탐험 단축 막대: 지금 무기(금테)·보조 무기 · 물약 · 투척 · 열쇠 · 지도 · 가방 */
function drawHotbar(ctx: CanvasRenderingContext2D, H: Hotbar, state: GameState, now: number): void {
  const s = H.s;
  const hero = state.hero;
  panel(ctx, H.box, { tone: 'base', corners: false });
  const flash = Math.max(0, 1 - (now - swapFlashAt) / 500) * 0.55;
  [H.main, H.sub].forEach((r, i) => {
    const on = hero.weaponIdx === i;
    const wd = WEAPONS[hero.weapons[i]];
    hotSlot(ctx, r, s, on ? `사용 중 · 물리 ${wd.damage} · 사거리 ${wd.minRange}~${wd.maxRange}` : `${i === 0 ? '주무기' : '보조 무기'} · 눌러서 교체`, wd.name, on ? '' : 'E', { on, dim: !on, flash: on ? flash : 0 });
  });
  // 두 무기 사이 ⇄
  txt(ctx, '⇄', (H.main.x + H.main.w + H.sub.x) / 2, H.main.y + H.main.h / 2 - 7 * s, 13 * s, T.goldHi, { align: 'center', bold: true });
  const pot = bagCount(state, 'potion');
  hotSlot(ctx, H.potion, s, '회복 물약', `×${pot}`, '1', { dim: pot === 0, color: pot > 0 ? '#9fe08a' : T.textFaint });
  const tid = CLASSES[hero.classId].throwable;
  const tn = tid === null ? 0 : bagCount(state, tid);
  hotSlot(ctx, H.throwable, s, tid === null ? '투척' : `${ITEM_BASES[tid].short} (전투)`, tid === null ? '-' : `×${tn}`, '2', { dim: tn === 0 });
  const keys = bagCount(state, 'key');
  hotSlot(ctx, H.key, s, '녹슨 열쇠', `×${keys}`, '', { dim: keys === 0, color: keys > 0 ? '#ffd27a' : T.textFaint });
  hotSlot(ctx, H.map, s, '지도', '보기', 'M');
  hotSlot(ctx, H.bag, s, '가방', `${usedCells(state.bag)}/${bagCapacity(state)}`, 'B');
}

/** 터치용 큰 버튼: 위에 이름, 아래에 작은 보조 글자 */
function thumbButton(ctx: CanvasRenderingContext2D, r: Rect, label: string, sub: string, kind: BtnKind = 'normal', disabled = false): void {
  button(ctx, r, label, { sub: sub === '' ? undefined : sub, size: 16, kind, disabled });
}

/** 터치: 달리기 켜기/끄기 + 스테미너 막대 */
function drawSprintToggle(ctx: CanvasRenderingContext2D, r: Rect, on: boolean, winded: boolean, ratio: number): void {
  button(ctx, { x: r.x, y: r.y, w: r.w, h: r.h }, '', { active: on, kind: on ? 'primary' : 'normal' });
  text(ctx, on ? (winded ? '달리기 · 숨참' : '달리기 켬 ×2') : '달리기 끔', r.x + r.w / 2, r.y + 7, 14, on ? T.goldHi : T.textSub, 'center', true);
  meter(ctx, r.x + 12, r.y + r.h - 12, r.w - 24, 5, ratio, winded ? '#e08a3a' : T.gold, 'hud.sprint');
}

/** 가상 방향 패드: 반투명 십자, 누르는 방향은 밝게 */
function drawDPad(ctx: CanvasRenderingContext2D, p: DPad, active: Dir | null): void {
  const k = p.key;
  const arms: { dir: Dir; x: number; y: number; arrow: string }[] = [
    { dir: 'up', x: p.cx - k / 2, y: p.cy - k * 1.5, arrow: '▲' },
    { dir: 'down', x: p.cx - k / 2, y: p.cy + k / 2, arrow: '▼' },
    { dir: 'left', x: p.cx - k * 1.5, y: p.cy - k / 2, arrow: '◀' },
    { dir: 'right', x: p.cx + k / 2, y: p.cy - k / 2, arrow: '▶' },
  ];
  ctx.save();
  ctx.fillStyle = 'rgba(12,9,6,0.5)';
  ctx.beginPath();
  ctx.arc(p.cx, p.cy, k * 1.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(168,131,76,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (const a of arms) {
    const on = a.dir === active;
    const g = ctx.createLinearGradient(0, a.y, 0, a.y + k);
    g.addColorStop(0, on ? '#8a6a2c' : 'rgba(58,47,35,0.85)');
    g.addColorStop(1, on ? '#4a3612' : 'rgba(26,21,16,0.85)');
    ctx.fillStyle = g;
    roundRect(ctx, a.x + 3, a.y + 3 + (on ? 1 : 0), k - 6, k - 6, 10);
    ctx.fill();
    ctx.strokeStyle = on ? T.goldHi : 'rgba(168,131,76,0.45)';
    ctx.lineWidth = on ? 2 : 1.2;
    ctx.stroke();
    txt(ctx, a.arrow, a.x + k / 2, a.y + k / 2 + 1 + (on ? 1 : 0), 20, on ? '#fff3c4' : 'rgba(236,224,194,0.85)', { align: 'center', bold: true, baseline: 'middle' });
  }
  ctx.restore();
}

/** 왼쪽 위: 얼굴 + 체력(숫자·막대) + 스테미너 막대 */
function drawHeroHud(ctx: CanvasRenderingContext2D, state: GameState, info: ExploreInfo): void {
  const hero = state.hero;
  const size = UI.compact ? 64 : 84;
  const face = { x: 10, y: 10, w: size, h: size };
  const barW = UI.compact ? 120 : 150;
  panel(ctx, { x: 4, y: 4, w: size + barW + 26, h: size + 12 }, { corners: false });
  drawFaceFrame(ctx, face, hero.hp, hero.maxHp, info.realMs);
  drawHeroFace(ctx, face, { hp: hero.hp, maxHp: hero.maxHp, hurtAge: info.realMs - info.hurtAt, healAge: info.realMs - info.healAt, now: info.realMs, classId: hero.classId });
  const x = face.x + size + 10;
  const ratio = hero.hp / Math.max(1, hero.maxHp);
  const color = ratio > 0.6 ? '#5fbf5a' : ratio > 0.3 ? '#e0b040' : '#e04a3a';
  txt(ctx, `${hero.hp}`, x, face.y + 2, UI.compact ? 20 : 24, color, { bold: true, shadow: true });
  txt(ctx, `/ ${hero.maxHp}`, x + (UI.compact ? 40 : 48), face.y + (UI.compact ? 8 : 10), 12, T.textDim);
  meter(ctx, x, face.y + size * 0.5, barW, 10, ratio, color, 'hud.hp');
  meter(ctx, x, face.y + size * 0.5 + 17, barW, 6, hero.stamina / hero.derived.staminaMax, hero.winded ? '#e08a3a' : T.gold, 'hud.stamina');
}

// ---- 상태 표시 (글 대신 그림) ------------------------------------------------------

let facing: { x: number; y: number; dx: number; dy: number } = { x: -1, y: -1, dx: 1, dy: 0 };

/** 마지막으로 움직인 방향 (바람 줄기를 뒤쪽에 그리려고) */
function trackFacing(x: number, y: number): void {
  if (facing.x >= 0 && (x !== facing.x || y !== facing.y)) {
    facing = { x, y, dx: Math.sign(x - facing.x), dy: Math.sign(y - facing.y) };
  } else if (facing.x < 0) facing = { ...facing, x, y };
}

function drawSpeedLines(ctx: CanvasRenderingContext2D, px: number, py: number, now: number): void {
  const bx = -facing.dx;
  const by = -facing.dy;
  const nx = -by;
  const ny = bx;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const off = (i - 1.5) * TS * 0.2;
    const t = (now / 140 + i * 0.37) % 1;
    const start = TS * (0.45 + t * 0.2);
    const len = TS * (0.35 + 0.25 * (1 - t));
    ctx.globalAlpha = 0.65 * (1 - t);
    ctx.strokeStyle = i % 2 === 0 ? '#ffe9a8' : '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + bx * start + nx * off, py + by * start + ny * off);
    ctx.lineTo(px + bx * (start + len) + nx * off, py + by * (start + len) + ny * off);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSweat(ctx: CanvasRenderingContext2D, px: number, py: number, now: number): void {
  ctx.save();
  for (let i = 0; i < 2; i++) {
    const t = (now / 700 + i * 0.5) % 1;
    const x = px + (i === 0 ? TS * 0.42 : -TS * 0.38);
    const y = py - TS * 0.45 + t * TS * 0.35;
    ctx.globalAlpha = 1 - t;
    ctx.fillStyle = '#9ad0ff';
    ctx.beginPath();
    ctx.moveTo(x, y - 5);
    ctx.quadraticCurveTo(x + 4, y + 1, x, y + 3);
    ctx.quadraticCurveTo(x - 4, y + 1, x, y - 5);
    ctx.fill();
  }
  ctx.restore();
}

/** 쓰러진 영웅 자리: 해골 */
function drawSkull(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rim: string): void {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.85, r * 0.9, r * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8e0cc';
  ctx.strokeStyle = rim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.1, r * 0.75, Math.PI * 0.85, Math.PI * 2.15);
  ctx.lineTo(cx + r * 0.45, cy + r * 0.6);
  ctx.lineTo(cx - r * 0.45, cy + r * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1a120c';
  for (const dx of [-0.3, 0.3]) {
    ctx.beginPath();
    ctx.arc(cx + dx * r, cy - r * 0.05, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillRect(cx - r * 0.05, cy + r * 0.2, r * 0.1, r * 0.18);
  ctx.restore();
}

/** 다른 파티원 (이름표 · 체력 · 쓰러지면 해골과 남은 시간·살리는 진행) */
function drawMate(ctx: CanvasRenderingContext2D, m: MateView, x: number, y: number, now: number, visible: boolean): void {
  const cls = CLASSES[m.classId];
  ctx.save();
  if (!visible) ctx.globalAlpha = 0.55;
  if (m.phase === 'downed') {
    drawSkull(ctx, x, y, TS * 0.4, cls.color);
    const left = m.downTicks / DOWN_TICKS;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.beginPath();
    ctx.arc(x, y, TS * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = left < 0.25 ? '#ff5a3a' : '#e0b75a';
    ctx.beginPath();
    ctx.arc(x, y, TS * 0.62, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
    ctx.stroke();
    if (m.revive > 0) {
      ctx.strokeStyle = '#8fe06a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, y, TS * 0.78, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (m.revive / REVIVE_TICKS));
      ctx.stroke();
    }
    txt(ctx, `${Math.ceil((m.downTicks * TICK_MS) / 1000)}초`, x, y + TS * 0.62, 10, '#ffd6c8', { align: 'center', bold: true, shadow: true });
    txt(ctx, m.revive > 0 ? '살리는 중… (내 체력 절반)' : '옆에 가만히 서서 살리기', x, y - TS * 1.15, 10, m.revive > 0 ? '#bdf0a0' : '#ffd6c8', { align: 'center', bold: true, shadow: true });
  } else {
    if (m.sprint) {
      ctx.strokeStyle = 'rgba(246,210,106,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, TS * 0.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x, y, TS * 0.33, 0, Math.PI * 2);
    ctx.fillStyle = cls.color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#b9e0ff';
    ctx.stroke();
    drawBar(ctx, x - TS * 0.35, y + TS * 0.42, TS * 0.7, m.hp / Math.max(1, m.maxHp), m.phase === 'combat' ? '#e0602a' : '#5fbf5a', 3);
    if (m.phase === 'combat') txt(ctx, '⚔', x + TS * 0.38, y - TS * 0.55, 11, '#ffb08a', { bold: true });
  }
  txt(ctx, m.name, x, y - TS * 0.85, 10, '#b9e0ff', { align: 'center', bold: true, shadow: true });
  ctx.restore();
  void now;
}

/** 얼굴 판 아래 상태 줄: 달리기(PC는 눌러서 켜고 끔) · 숨참 · 안전 · 탈출 중 · 곧 무너짐. 끝나는 y를 돌려준다 */
function drawStatusRow(ctx: CanvasRenderingContext2D, state: GameState, info: ExploreInfo): number {
  const h = state.hero;
  const y = statusRowY();
  const ph = UI.compact ? 26 : 28;
  let x = 4;
  const pill = (label: string, color: string, on: boolean, icon: (cx: number, cy: number) => void, minW = 0): void => {
    ctx.font = `bold ${UI.compact ? 12 : 12}px sans-serif`;
    const pw = Math.max(minW, ctx.measureText(label).width + 40);
    ctx.save();
    ctx.fillStyle = on ? 'rgba(40,30,16,0.88)' : 'rgba(14,11,8,0.72)';
    roundRect(ctx, x, y, pw, ph, ph / 2);
    ctx.fill();
    ctx.strokeStyle = on ? color : 'rgba(120,95,62,0.5)';
    ctx.lineWidth = on ? 1.6 : 1;
    ctx.stroke();
    ctx.restore();
    icon(x + 15, y + ph / 2);
    txt(ctx, label, x + 28, y + ph / 2 + 1, 12, on ? color : T.textDim, { bold: on, baseline: 'middle' });
    x += pw + 6;
  };
  const runIcon = (color: string) => (cx: number, cy: number): void => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (const off of [-4, 2]) {
      ctx.beginPath();
      ctx.moveTo(cx + off - 3, cy - 5);
      ctx.lineTo(cx + off + 2, cy);
      ctx.lineTo(cx + off - 3, cy + 5);
      ctx.stroke();
    }
    ctx.restore();
  };
  const dotIcon = (color: string) => (cx: number, cy: number): void => {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  if (state.phase === 'downed') return y;
  const L = exploreLayout(1, 1);
  const runLabel = h.winded ? '숨참 · 회복 중' : h.sprint ? '달리기 ×2' : '걷기';
  const runColor = h.winded ? '#ff9a4a' : '#f6d26a';
  if (!UI.touch && L.sprint !== null) {
    // PC: 눌러서 켜고 끄는 버튼 (Shift)
    const r = { x, y, w: L.sprint.w, h: ph };
    pressFx(ctx, r, ph / 2);
    pill(`${runLabel}`, runColor, h.sprint, runIcon(h.sprint ? runColor : T.textDim), L.sprint.w);
    txt(ctx, 'Shift', r.x + r.w - 10, r.y + ph / 2 + 1, 9, T.textFaint, { align: 'right', baseline: 'middle' });
  } else if (h.sprint || h.winded) {
    pill(runLabel, runColor, true, runIcon(runColor));
  }
  if (h.encounterImmune > 0) pill(`안전 ${Math.ceil((h.encounterImmune * TICK_MS) / 1000)}초`, '#8fd0ff', true, dotIcon('#8fd0ff'));
  if (state.extract !== null) pill(`탈출 ${(((extractTicks(h) - state.extract.progress) * TICK_MS) / 1000).toFixed(0)}초`, T.arcane, true, dotIcon(T.arcane));
  if ((h.buffPower ?? 0) > 0) pill(`피해 +${h.buffPower}%`, '#ff9a5a', true, dotIcon('#ff9a5a'));
  for (const d of h.debuffs ?? []) {
    if (d.ticks <= 0) continue;
    const col = DEBUFF_COLOR[d.kind];
    pill(`${DEBUFF_LABEL[d.kind]}${d.kind === 'poison' && d.stacks > 1 ? ` ×${d.stacks}` : ''} ${Math.ceil((d.ticks * TICK_MS) / 1000)}초`, col, true, dotIcon(col));
  }
  const r = state.roomOf[h.y * state.width + h.x];
  if (r >= 0 && state.rooms[r].collapseNext) {
    const blink = 0.5 + 0.5 * Math.sin(info.realMs / 140);
    pill('곧 무너짐', `rgba(255,120,60,${0.6 + 0.4 * blink})`, true, dotIcon('#ff7a3a'));
  }
  return y + ph;
}

/** 왼쪽: 파티원 얼굴·이름·체력 (쓰러짐·탈출·사망 표시) */
function drawMatesHud(ctx: CanvasRenderingContext2D, state: GameState, info: ExploreInfo, y0: number): void {
  const mates = mateViews(state);
  if (mates.length === 0) return;
  const fs = UI.compact ? 30 : 34;
  const w = UI.compact ? 150 : 170;
  mates.forEach((m, i) => {
    const y = y0 + 8 + i * (fs + 8);
    panel(ctx, { x: 4, y, w, h: fs + 4 }, { corners: false });
    const face = { x: 6, y: y + 2, w: fs, h: fs };
    drawHeroFace(ctx, face, { hp: Math.max(0, m.hp), maxHp: Math.max(1, m.maxHp), hurtAge: 9999, healAge: 9999, now: info.realMs + i * 700, classId: m.classId });
    if (m.phase === 'downed' || m.phase === 'dead' || m.gone) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(face.x, face.y, face.w, face.h);
    }
    const tx = face.x + fs + 6;
    txt(ctx, fit(ctx, m.name, w - fs - 16, 11, true), tx, y + 3, 11, '#b9e0ff', { bold: true });
    const status =
      m.gone ? '연결 끊김' : m.phase === 'downed' ? `쓰러짐 ${Math.ceil((m.downTicks * TICK_MS) / 1000)}초` : m.phase === 'escaped' ? '탈출' : m.phase === 'dead' ? '사망' : m.phase === 'combat' ? '전투 중' : '';
    if (status !== '') txt(ctx, status, 4 + w - 6, y + 3, 10, m.phase === 'downed' ? '#ff9a7a' : m.phase === 'escaped' ? T.arcane : T.textDim, { align: 'right', bold: true });
    if (m.phase === 'explore' || m.phase === 'combat') meter(ctx, tx, y + fs - 8, w - fs - 16, 6, m.hp / Math.max(1, m.maxHp), m.hp / Math.max(1, m.maxHp) > 0.3 ? '#5fbf5a' : '#e04a3a', `mate.${m.uid}`);
  });
}

/** 내가 쓰러졌을 때: 붉게 어두워지고, 남은 시간과 살리는 진행 */
function drawDownedOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, info: ExploreInfo): void {
  const me = state.party?.[state.me] ?? null;
  const down = me?.downTicks ?? downedTicksOf(state);
  const revive = me?.revive ?? reviveOf(state);
  ctx.save();
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.7);
  g.addColorStop(0, 'rgba(40,0,0,0.25)');
  g.addColorStop(1, 'rgba(60,0,0,0.75)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
  const pulse = 1 + 0.04 * Math.sin(info.realMs / 200);
  txt(ctx, '쓰러졌다', w / 2, h * 0.28, 30 * pulse, '#ff8a72', { align: 'center', bold: true, title: true, shadow: true });
  txt(ctx, `파티원이 옆에서 5초 가만히 있으면 살아난다 · 남은 시간 ${Math.ceil((down * TICK_MS) / 1000)}초`, w / 2, h * 0.28 + 44, 14, '#ffd6c8', { align: 'center', bold: true, shadow: true });
  if (revive > 0) {
    const bw = Math.min(320, w * 0.5);
    meter(ctx, w / 2 - bw / 2, h * 0.28 + 72, bw, 10, revive / REVIVE_TICKS, '#8fe06a');
    txt(ctx, '살아나는 중…', w / 2, h * 0.28 + 88, 12, '#bdf0a0', { align: 'center', bold: true, shadow: true });
  }
}

/** 파티원 기기: 내 쓰러짐 정보는 상태에 따로 들고 있다 */
let guestDown = { downTicks: 0, revive: 0 };
export function setGuestDown(downTicks: number, revive: number): void {
  guestDown = { downTicks, revive };
}
function downedTicksOf(state: GameState): number {
  void state;
  return guestDown.downTicks;
}
function reviveOf(state: GameState): number {
  void state;
  return guestDown.revive;
}

function valueOf(items: readonly Item[]): number {
  return items.reduce((a, it) => a + itemValue(it), 0);
}

/** 잠긴 문: 나무 문짝과 자물쇠 */
function drawDoor(ctx: CanvasRenderingContext2D, x: number, y: number, vis: boolean): void {
  ctx.fillStyle = vis ? '#3e3428' : '#1d1813';
  ctx.fillRect(x, y, TS, TS);
  ctx.fillStyle = vis ? '#6a4a26' : '#3a2a18';
  ctx.fillRect(x + 4, y + 2, TS - 8, TS - 4);
  ctx.strokeStyle = vis ? '#2a1a0c' : '#1a1008';
  ctx.lineWidth = 1;
  for (const dx of [TS / 3, (TS * 2) / 3]) {
    ctx.beginPath();
    ctx.moveTo(x + dx, y + 3);
    ctx.lineTo(x + dx, y + TS - 3);
    ctx.stroke();
  }
  ctx.fillStyle = vis ? '#e0b84a' : '#6a5a30';
  ctx.fillRect(x + TS / 2 - 4, y + TS / 2 - 1, 8, 7);
  ctx.strokeStyle = vis ? '#e0b84a' : '#6a5a30';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x + TS / 2, y + TS / 2 - 2, 3, Math.PI, 0);
  ctx.stroke();
}

// ---- 탐험 ------------------------------------------------------------------

export function drawExplore(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, info: ExploreInfo): void {
  ctx.fillStyle = '#080605';
  ctx.fillRect(0, 0, w, h);

  const hero = state.hero;
  // 플레이어가 항상 화면 중앙에 오도록 카메라를 맞춘다
  const camX = hero.x * TS + TS / 2 - w / 2;
  const camY = hero.y * TS + TS / 2 - h / 2;
  const x0 = Math.max(0, Math.floor(camX / TS));
  const x1 = Math.min(state.width - 1, Math.ceil((camX + w) / TS));
  const y0 = Math.max(0, Math.floor(camY / TS));
  const y1 = Math.min(state.height - 1, Math.ceil((camY + h) / TS));
  const flicker = 0.25 + 0.15 * Math.sin(info.realMs / 180);

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = y * state.width + x;
      if (state.explored[i] === 0) continue;
      const vis = isVisible(state, x, y);
      const wall = state.tiles[i] === TILE_WALL;
      if (state.tiles[i] === TILE_DOOR) {
        drawDoor(ctx, x * TS - camX, y * TS - camY, vis);
        continue;
      }
      ctx.fillStyle = wall ? (vis ? '#3e3428' : '#1d1813') : vis ? '#2b241c' : '#15110d';
      ctx.fillRect(x * TS - camX, y * TS - camY, TS, TS);
      if (wall) continue;
      if (state.collapsed[i] === 1) {
        ctx.fillStyle = 'rgba(160,30,30,0.55)';
        ctx.fillRect(x * TS - camX, y * TS - camY, TS, TS);
      } else {
        const r = state.roomOf[i];
        if (r >= 0 && state.rooms[r].collapseNext) {
          ctx.fillStyle = `rgba(255,140,40,${flicker * 0.5})`;
          ctx.fillRect(x * TS - camX, y * TS - camY, TS, TS);
        }
      }
      ctx.strokeStyle = vis ? 'rgba(255,226,170,0.05)' : 'rgba(255,226,170,0.02)';
      ctx.strokeRect(x * TS - camX + 0.5, y * TS - camY + 0.5, TS - 1, TS - 1);
    }
  }

  // 상자 · 시체 · 버린 물건
  for (const c of state.containers) {
    if (c.kind === 'stash' || state.explored[c.y * state.width + c.x] === 0) continue;
    const cx = c.x * TS - camX;
    const cy = c.y * TS - camY;
    const full = (c.kind === 'chest' && !c.generated) || c.items.length > 0;
    if (c.kind === 'chest') {
      const special = c.tier === 'hidden' ? '#ffe27a' : c.tier === 'vault' ? '#8ac8ff' : null;
      if (special !== null && full) {
        // 숨겨진 상자·잠긴 방 상자: 빛나는 테두리
        ctx.save();
        ctx.globalAlpha = 0.35 + 0.25 * Math.sin(info.realMs / 220);
        ctx.fillStyle = special;
        ctx.beginPath();
        ctx.arc(cx + TS / 2, cy + TS / 2, TS * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = full ? (c.tier === 'hidden' ? '#d0a030' : c.tier === 'vault' ? '#4a6a9a' : '#a8742a') : '#4a3d28';
      ctx.fillRect(cx + 6, cy + 9, TS - 12, TS - 16);
      ctx.strokeStyle = full ? (special ?? '#ffd24a') : '#6a5a3a';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx + 6, cy + 9, TS - 12, TS - 16);
      if (c.tier === 'hidden' && full) text(ctx, '★', cx + TS / 2, cy - 4, 12, '#fff3b0', 'center', true);
      // 퍽 '도둑의 눈': 미믹을 알아본다
      if (c.mimic === true && !c.generated && (state.hero.mods?.mimicSense ?? 0) > 0 && isVisible(state, c.x, c.y)) {
        text(ctx, '미믹?', cx + TS / 2, cy - 6, 10, '#ff7a6a', 'center', true);
      }
    } else if (c.kind === 'corpse') {
      ctx.strokeStyle = full ? '#d8d0c0' : '#5a5650';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + 8, cy + 8);
      ctx.lineTo(cx + TS - 8, cy + TS - 8);
      ctx.moveTo(cx + TS - 8, cy + 8);
      ctx.lineTo(cx + 8, cy + TS - 8);
      ctx.stroke();
    } else {
      ctx.fillStyle = full ? '#8a6a4a' : '#4a3d30';
      ctx.beginPath();
      ctx.arc(cx + TS / 2, cy + TS / 2 + 2, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    // 아직 남은 게 있으면 반짝인다
    if (full && c.kind !== 'chest') {
      ctx.fillStyle = `rgba(255,230,150,${0.3 + 0.3 * Math.sin(info.realMs / 200)})`;
      ctx.fillRect(cx + TS / 2 - 2, cy + 3, 4, 4);
    }
  }

  // 이벤트 자리
  for (const st of state.sites) {
    if (state.explored[st.y * state.width + st.x] === 0) continue;
    const cx = st.x * TS - camX + TS / 2;
    const cy = st.y * TS - camY + TS / 2;
    const si = SITE_INFO[st.kind];
    ctx.save();
    ctx.globalAlpha = st.used ? 0.35 : 1;
    ctx.fillStyle = 'rgba(10,8,6,0.75)';
    ctx.beginPath();
    ctx.moveTo(cx, cy - TS * 0.42);
    ctx.lineTo(cx + TS * 0.42, cy);
    ctx.lineTo(cx, cy + TS * 0.42);
    ctx.lineTo(cx - TS * 0.42, cy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = st.used ? '#6a5a48' : si.color;
    ctx.lineWidth = st.used ? 1 : 2 + Math.sin(info.realMs / 260);
    ctx.stroke();
    text(ctx, si.glyph, cx, cy - 7, 12, st.used ? '#8a7a68' : si.color, 'center', true);
    ctx.restore();
    if (!st.used && Math.abs(st.x - hero.x) + Math.abs(st.y - hero.y) <= 3 && isVisible(state, st.x, st.y)) {
      text(ctx, si.name, cx, cy - TS * 0.95, 10, si.color, 'center', true);
    }
  }

  // 탈출구 (보이는 것만 정확히 그린다. 멀리 있는 건 지도에서 대략 확인)
  for (const e of state.exits) {
    if (!isVisible(state, e.x, e.y)) continue;
    const cx = e.x * TS - camX + TS / 2;
    const cy = e.y * TS - camY + TS / 2;
    if (!e.open) {
      // 봉인된(아직 안 열린 / 무너져 막힌) 고정 탈출구: 회색 고리와 자물쇠
      if (!e.fixed) continue;
      ctx.save();
      ctx.strokeStyle = 'rgba(150,140,170,0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(cx, cy, TS * 0.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(150,140,170,0.85)';
      ctx.fillRect(cx - 5, cy - 1, 10, 8);
      ctx.beginPath();
      ctx.arc(cx, cy - 2, 3.5, Math.PI, 0);
      ctx.stroke();
      ctx.restore();
      if (Math.abs(e.x - hero.x) + Math.abs(e.y - hero.y) <= 3) {
        txt(ctx, isCollapsedAt(state, e.x, e.y) ? '무너져 막혔다' : '봉인된 탈출구 · 2페이즈에 열린다', cx, cy - TS * 0.75, 10, '#c8c0d8', { align: 'center', bold: true, shadow: true });
      }
      continue;
    }
    ctx.beginPath();
    ctx.arc(cx, cy, TS * (0.42 + 0.06 * Math.sin(info.realMs / 150)), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(138,92,255,0.75)';
    ctx.fill();
    ctx.strokeStyle = '#d8c8ff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  for (const m of state.monsters) {
    if (!m.alive || !isVisible(state, m.x, m.y)) continue;
    const def = defOf(state, m);
    const cx = m.x * TS - camX + TS / 2;
    const cy = m.y * TS - camY + TS / 2;
    const near = m.active && Math.abs(m.x - hero.x) + Math.abs(m.y - hero.y) <= ENCOUNTER_RANGE;
    const big = m.kind === 'stalker' || def.boss === true || def.named !== undefined;
    // 등급: 엘리트 금빛 고리 · 나이트메어 붉은 고리(맥박) · 네임드 왕관 · 보스 큰 몸집
    if (m.tier !== 'normal' || def.named !== undefined) {
      const col = def.named !== undefined ? '#ff8ad8' : TIER_COLOR[m.tier];
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = m.tier === 'nightmare' ? 3 : 2;
      ctx.globalAlpha = m.tier === 'nightmare' ? 0.65 + 0.35 * Math.sin(info.realMs / 140) : 0.9;
      ctx.beginPath();
      ctx.arc(cx, cy, TS * (big ? 0.56 : 0.5), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, TS * (big ? 0.46 : 0.38), 0, Math.PI * 2);
    ctx.fillStyle = def.color;
    ctx.fill();
    const regroup = m.regroup > 0;
    ctx.lineWidth = near && !regroup ? 4 : 2;
    ctx.strokeStyle = regroup ? '#7fd8ff' : m.stun > 0 ? '#8a8a8a' : m.active ? '#ff5a5a' : 'rgba(255,255,255,0.25)';
    ctx.stroke();
    text(ctx, def.glyph, cx, cy - 8, 14, '#101018', 'center', true);
    if (def.named !== undefined || (def.boss === true && m.kind !== 'stalker')) {
      text(ctx, def.named !== undefined ? '♛' : '☠', cx, cy - TS * 0.98, 13, def.named !== undefined ? '#ffb0e8' : '#ffd24a', 'center', true);
    }
    if (regroup) {
      // 후퇴로 떼어 낸 상대: 재정비 중에는 쫓아오지도, 다시 싸우지도 않는다
      text(ctx, `재정비 ${Math.ceil((m.regroup * TICK_MS) / 1000)}`, cx, cy - TS * 0.95, 11, '#7fd8ff', 'center', true);
    } else if (m.active) drawBar(ctx, cx - TS * 0.35, cy + TS * 0.42, TS * 0.7, m.moveGauge / GAUGE_MAX, '#ff5a5a');
  }

  // 파티원 (쓰러지면 해골 + 남은 시간·살리는 진행 고리)
  for (const m of mateViews(state)) {
    if (m.phase === 'escaped' || m.phase === 'dead') continue;
    drawMate(ctx, m, m.x * TS - camX + TS / 2, m.y * TS - camY + TS / 2, info.realMs, isVisible(state, m.x, m.y));
  }

  // 플레이어
  const cls = CLASSES[hero.classId];
  const px = hero.x * TS - camX + TS / 2;
  const py = hero.y * TS - camY + TS / 2;
  trackFacing(hero.x, hero.y);
  if (state.phase === 'downed') {
    drawSkull(ctx, px, py, TS * 0.42, cls.color);
  } else {
    // 달리기: 뒤로 바람 줄기 + 금빛 테 · 숨참: 주황 맥박 + 땀방울
    if (hero.sprint && !hero.winded) drawSpeedLines(ctx, px, py, info.realMs);
    ctx.beginPath();
    ctx.arc(px, py, TS * 0.36, 0, Math.PI * 2);
    ctx.fillStyle = cls.color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    text(ctx, cls.short, px, py - 8, 13, '#ffffff', 'center', true);
    // 스테미너 고리 (가득 차 있고 걷는 중이면 숨긴다)
    const st = hero.stamina / hero.derived.staminaMax;
    if (hero.sprint || st < 0.999) {
      ctx.save();
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.beginPath();
      ctx.arc(px, py, TS * 0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = hero.winded ? `rgba(255,140,60,${0.6 + 0.4 * Math.sin(info.realMs / 120)})` : hero.sprint ? '#f6d26a' : 'rgba(246,210,106,0.55)';
      ctx.beginPath();
      ctx.arc(px, py, TS * 0.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * st);
      ctx.stroke();
      ctx.restore();
    }
    if (hero.winded) drawSweat(ctx, px, py, info.realMs);
    drawBar(ctx, px - TS * 0.35, py + TS * 0.42 + 4, TS * 0.7, hero.moveGauge / GAUGE_MAX, '#5aa0ff', 3);
  }

  // 횃불빛: 플레이어 둘레는 따뜻하게, 화면 가장자리는 어둡게
  const torch = ctx.createRadialGradient(px, py, TS * 1.5, px, py, Math.max(w, h) * 0.65);
  torch.addColorStop(0, 'rgba(255,170,80,0.06)');
  torch.addColorStop(0.45, 'rgba(0,0,0,0)');
  torch.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = torch;
  ctx.fillRect(0, 0, w, h);

  // 상태는 글 대신 얼굴로: 체력이 줄수록 피범벅이 되는 얼굴 + 체력·스테미너 막대 + 상태 줄 + 파티원
  drawHeroHud(ctx, state, info);
  const rowEnd = drawStatusRow(ctx, state, info);
  drawMatesHud(ctx, state, info, rowEnd);
  if (state.phase === 'downed') drawDownedOverlay(ctx, w, h, state, info);

  const badgeW = UI.compact ? Math.min(260, w * 0.34) : 300;
  const badge = { x: w / 2 - badgeW / 2 + (UI.compact ? 40 : 0), y: 10, w: badgeW, h: 30 };
  drawPhaseBadge(ctx, badge, 14, state, info.realMs);
  // 열린 탈출구가 있으면 배지 옆에 초록 표시 (위치는 지도에서 대략)
  // 숨은 고정 탈출구는 세지 않는다 (직접 찾아야 한다)
  const open = state.exits.filter((e) => e.open && !e.fixed).length;
  if (open > 0) {
    const pill = { x: badge.x + badge.w + 6, y: badge.y, w: 92, h: badge.h };
    ctx.save();
    ctx.fillStyle = `rgba(36,92,48,${0.78 + 0.18 * Math.sin(info.realMs / 300)})`;
    roundRect(ctx, pill.x, pill.y, pill.w, pill.h, 6);
    ctx.fill();
    ctx.strokeStyle = '#8fd06a';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
    text(ctx, `탈출구 ${open}`, pill.x + pill.w / 2, pill.y + 8, 13, '#e0ffd0', 'center', true);
  }
  const L = exploreLayout(w, h);
  if (L.dpad !== null && L.potion !== null && L.swap !== null) {
    drawDPad(ctx, L.dpad, info.padDir);
    thumbButton(ctx, L.map, '지도', '');
    thumbButton(ctx, L.bag, '가방', `${usedCells(state.bag)}/${bagCapacity(state)}`);
    thumbButton(ctx, L.potion, '물약', `${bagCount(state, 'potion')}개`, bagCount(state, 'potion') > 0 ? 'ok' : 'normal', bagCount(state, 'potion') === 0);
    thumbButton(ctx, L.swap, '⇄ 교체', WEAPONS[hero.weapons[hero.weaponIdx === 0 ? 1 : 0]].name);
    if (L.sprint !== null) drawSprintToggle(ctx, L.sprint, hero.sprint, hero.winded, hero.stamina / hero.derived.staminaMax);
  } else if (L.hotbar !== null) {
    drawHotbar(ctx, L.hotbar, state, info.realMs);
  }
  noteWeaponSwap(state, info.realMs);
  drawSwapFlash(ctx, w, L.hotbar !== null ? L.hotbar.box.y - 40 : L.swap !== null ? L.swap.y - (L.map.h + 30) : h - 120, state, info.realMs);

  // 탈출 충전
  if (state.extract !== null) {
    const bw = Math.min(420, w * 0.6);
    const by = h * 0.68;
    panel(ctx, { x: w / 2 - bw / 2 - 12, y: by - 32, w: bw + 24, h: 60 }, { accent: 'rgba(185,160,255,0.8)' });
    const need = extractTicks(hero);
    text(ctx, `탈출 ${(((need - state.extract.progress) * TICK_MS) / 1000).toFixed(1)}초`, w / 2, by - 24, 14, T.arcane, 'center', true);
    meter(ctx, w / 2 - bw / 2, by, bw, 12, state.extract.progress / need, '#9a7aff');
  }

  if (!UI.touch && L.hotbar !== null) {
    text(ctx, '이동: WASD·방향키 또는 화면 누르기 · Shift 달리기 · 상자·시체 위에 서면 루팅 · ◆ 이벤트 · 탈출구 위에서 버티면 탈출', w / 2, L.hotbar.box.y - 16, 11, 'rgba(236,224,194,0.45)', 'center');
  }
}

// ---- 종료 ------------------------------------------------------------------

/** 판이 끝나고 받은 경험치 (결과 화면에 한 줄) */
export interface RunXpView {
  gained: number;
  level: number;
  leveledUp: boolean;
  /** 새로 열린 퍽·칸 */
  unlocked: string[];
  /** 일일 보상 경험치 보너스(+50%)를 썼다 */
  boosted: boolean;
  /** 광고로 2배를 받았다 */
  doubled: boolean;
}

/** 결과 화면 패널 크기 (그리기와 누르기가 같은 계산을 쓴다) */
function endPanel(w: number, h: number, state: GameState, xp: RunXpView | null | undefined): { r: Rect; ph: number; xpH: number; shown: number } {
  const bag = state.bag.length;
  const shown = Math.min(bag, h < 480 ? 4 : 8);
  const xpH = xp !== undefined && xp !== null ? (xp.unlocked.length > 0 ? 44 : 24) + (xp.gained > 0 ? 44 : 0) : 0;
  const ph = 196 + shown * 20 + xpH;
  return { r: { x: (w - 480) / 2, y: Math.max(10, (h - ph) / 2), w: 480, h: ph }, ph, xpH, shown };
}

/** 결과 화면: '광고 보고 경험치 2배' 버튼 (받을 경험치가 있을 때만) */
export function endXpAdRect(w: number, h: number, state: GameState, xp: RunXpView | null | undefined): Rect | null {
  if (xp === undefined || xp === null || xp.gained <= 0) return null;
  const P = endPanel(w, h, state, xp);
  const bw = 280;
  return { x: w / 2 - bw / 2, y: P.r.y + P.ph - 28 - 50, w: bw, h: 40 };
}

export function drawEndOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, footer?: string, xp?: RunXpView | null): void {
  const dead = state.phase === 'dead';
  const bag = state.bag.map((e) => e.item);
  const pocket = state.pocket.map((e) => e.item);
  const equipped = EQUIP_SLOTS.map((s) => state.equipment[s]).filter((it): it is Item => it !== null);
  const P = endPanel(w, h, state, xp);
  const shown = bag.slice(0, P.shown);
  const xpH = P.xpH;
  const ph = P.ph;
  const r = P.r;
  ctx.fillStyle = dead ? 'rgba(40,4,2,0.55)' : 'rgba(8,4,20,0.5)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, r, { accent: dead ? '#d0402a' : '#9a7aff', glow: true, tone: 'raised' });
  txt(ctx, dead ? '사망' : '탈출 성공', w / 2, r.y + 14, 28, dead ? '#ff7a6a' : '#c4b0ff', { align: 'center', bold: true, title: true, shadow: true });
  text(ctx, state.endReason, w / 2, r.y + 54, 13, T.textSub, 'center');
  const head = dead
    ? `잃은 것: 착용 장비 ${equipped.length}개 + 가방 ${bag.length}개 (가치 ${valueOf(bag) + valueOf(equipped)})`
    : `창고로: 가방 ${bag.length}개 (가치 ${valueOf(bag)}) · 착용 장비는 다음 판에도 유지`;
  text(ctx, head, w / 2, r.y + 78, 14, dead ? '#ffb6a2' : '#e8dcff', 'center', true);
  text(ctx, `안전 주머니로 지킨 것: ${pocket.length}개 (가치 ${valueOf(pocket)})`, w / 2, r.y + 102, 13, T.arcane, 'center');
  shown.forEach((it, i) => {
    ctx.save();
    if (dead) ctx.globalAlpha = 0.45;
    text(ctx, `${itemTitle(it)} · ${itemBase(it).w}×${itemBase(it).h}`, w / 2, r.y + 128 + i * 20, 13, RARITY_COLOR[it.rarity], 'center');
    ctx.restore();
  });
  if (bag.length > shown.length) text(ctx, `외 ${bag.length - shown.length}개`, w / 2, r.y + 128 + shown.length * 20, 12, T.textDim, 'center');
  if (xp !== undefined && xp !== null) {
    const xy = r.y + ph - 28 - xpH - 6;
    const tags = [dead ? '사망: 절반' : '탈출 +20%'];
    if (xp.boosted) tags.push('일일 보너스 +50%');
    if (xp.doubled) tags.push('광고 ×2');
    const total = xp.doubled ? xp.gained * 2 : xp.gained;
    const line = `경험치 +${total} (${tags.join(' · ')}) · ${CLASSES[state.hero.classId].name} Lv ${xp.level}${xp.leveledUp ? ' 레벨 업!' : ''}`;
    text(ctx, fit(ctx, line, r.w - 24, 14, true), w / 2, xy, 14, xp.leveledUp ? '#ffe27a' : T.goldHi, 'center', true);
    if (xp.unlocked.length > 0) text(ctx, fit(ctx, `새로 열림: ${xp.unlocked.join(' · ')}`, r.w - 24, 12, true), w / 2, xy + 20, 12, '#bdf0a0', 'center', true);
    const ad = endXpAdRect(w, h, state, xp);
    if (ad !== null) {
      if (xp.doubled) text(ctx, `광고 보상: 경험치 +${xp.gained} 받음`, w / 2, ad.y + 12, 13, '#bdf0a0', 'center', true);
      else button(ctx, ad, `▶ 광고 보고 경험치 2배 (+${xp.gained})`, { kind: 'ok', size: 14 });
    }
  }
  text(ctx, footer ?? (UI.touch ? '화면을 누르면 로비로' : 'R 또는 클릭: 로비로'), w / 2, r.y + ph - 28, 13, T.goldHi, 'center');
}
