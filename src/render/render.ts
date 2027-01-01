// 탐험 화면(탑다운 타일, 임시 그림), 직업 선택, 종료 화면
import { goalText } from '../sim/goals';
import { fixJosa } from '../sim/josa';
import { contractMet, contractText } from '../sim/run';
import { isRealBoss } from '../sim/boss';
import { isLit } from '../sim/torch';
import { defOf } from '../sim/monsters';
import { ENCOUNTER_RANGE, GAUGE_MAX, GOLD_POUCH_MAX, LIGHT_RADIUS, RANGED_ENCOUNTER_RANGE, TICK_MS, TURN_TICKS, TILE_DOOR, TILE_WALL } from '../sim/constants';
import { currentWeapon } from '../sim/combat';
import { CLASSES, DEBUFF_COLOR, DEBUFF_LABEL, TIER_COLOR, WEAPONS } from '../sim/data';
import { interactTarget, isInfernoLavaTile } from '../sim/sim';
import { SITE_INFO } from '../sim/sites';
import { bagCapacity, bagCount, EQUIP_SLOTS, pouchGold, usedCells } from '../sim/inventory';
import { hasSealedItem, settleVoidPouchesOnEnd } from '../sim/voidPouch';
import { ITEM_BASES, itemTitle, itemValue, RARITIES, RARITY_COLOR } from '../sim/items';
import { drawFxLoop } from './fxSprites';
import type { Dir, GameState, Item, MateView } from '../sim/types';
import { isVisible } from '../sim/vision';
import { GUEST_END_BANNER, GUEST_MAX_LEVEL } from '../guestPolicy';
import { exploreLayout, fontPx, inRect, MIN_TOUCH, statusRowY, UI, type DPad, type Hotbar, type Rect } from './layout';
import { button, fit, font, meter, noticeCover, panel, pressFx, roundRect, T, txt, type BtnKind } from './theme';
import { DOWN_TURNS, mateViews, REVIVE_STEPS } from '../sim/party';
import { extractTicks, isInFog, isInNextFog } from '../sim/phases';
import { drawPhaseBadge } from './overlays';
import { openGoblinShop } from './goblinShop';
import { openSite } from './sitePrompt';
import { drawFaceFrame, drawHeroFace } from './portrait';
import { getCastleImage, getCastleImageDim, type CastleAssetKey } from './castleImages';
import { getInfernoImage, getInfernoImageDim, type InfernoAssetKey } from './infernoImages';
import { drawHeroToken, getDungeonImage, getDungeonImageDim, type DungeonAssetKey } from './dungeonImages';
import { drawMonsterHeadToken } from './monsterImages';
import { shapeText } from './shapeIcon';
import { drawSpellStrip } from './scrollbook';
import { drawFps, drawRadar, fpsAngle, fpsOpening, radarRect } from './fps';
import { patternActive } from './fpsPattern';
import { currentTravelPath, selectedMonster, drawMonsterInfo, drawTurnBoss, drawTurnButtons, drawTurnFloats, drawTurnLog, drawTurnMonsterInfo, drawTurnTiles, heroLunge, heroVisual, monsterVisual, setTurnCamera } from './turnMap';

const BASE_TS = 32; // 기본 타일 크기(px)

/** 옵션 '던전 확대'(UI.mapZoom)를 반영한 현재 타일 크기(px) */
function tileSize(): number {
  return Math.max(24, Math.round(BASE_TS * UI.mapZoom));
}

export interface ExploreInfo {
  seed: number;
  /** 마지막으로 체력이 줄었을/늘었을 때 (실제 시각 ms, 얼굴 표정용) */
  hurtAt: number;
  healAt: number;
  realMs: number;
  /** 방향 패드에서 누르고 있는 방향 (터치) */
  padDir: Dir | null;
  /** 관전 화면 여부 (전역 방향·무기 교체 연출 상태 오염 방지) */
  spectating?: boolean;
  /** 파티: 이번 턴의 내 차례 (혼자면 없음) */
  party?: { acted: boolean; hold: boolean; due: { key: number; ms: number } | null };
}

function text(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', bold = false, maxPx?: number): void {
  txt(ctx, str, x, y, size, color, { align, bold, maxPx });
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
  const label = fixJosa(`⇄ ${WEAPONS[h.weapons[h.weaponIdx]].name}(으)로 교체`);
  const fs = UI.compact ? 18 : 22;
  const maxPx = 28;
  const px = fontPx(fs, maxPx);
  const shown = fit(ctx, label, Math.max(80, w - 48), fs, true, false, maxPx);
  ctx.font = font(fs, true, false, maxPx);
  const tw = Math.min(w - 20, ctx.measureText(shown).width + 36);
  const by = y - (age < 200 ? (1 - age / 200) * 10 : 0);
  ctx.fillStyle = 'rgba(20,14,8,0.85)';
  roundRect(ctx, w / 2 - tw / 2, by - px - 6, tw, px + 16, 8);
  ctx.fill();
  ctx.strokeStyle = T.goldHi;
  ctx.lineWidth = 2;
  ctx.stroke();
  txt(ctx, shown, w / 2, by - px + 1, fs, T.goldHi, { align: 'center', bold: true, maxPx });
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
  ctx.save();
  roundRect(ctx, r.x + 1, r.y + 1, Math.max(0, r.w - 2), Math.max(0, r.h - 2), 6 * s);
  ctx.clip();
  const nameMax = Math.max(8, Math.floor(r.h * 0.2));
  const valMax = Math.max(10, Math.floor(r.h * 0.3));
  const keyMax = Math.max(8, Math.floor(r.h * 0.19));
  txt(ctx, fit(ctx, name, Math.max(8, r.w - 8 * s), 10 * s, o.on === true, false, nameMax), r.x + r.w / 2, r.y + 3 * s, 10 * s, o.on === true ? T.goldHi : T.textDim, { align: 'center', bold: o.on === true, maxPx: nameMax });
  txt(ctx, fit(ctx, value, Math.max(8, r.w - 8 * s), 14 * s, true, false, valMax), r.x + r.w / 2, r.y + r.h * 0.5, 14 * s, o.color ?? (o.on === true ? '#fff1c8' : T.text), { align: 'center', bold: true, baseline: 'middle', maxPx: valMax });
  if (key !== '') {
    ctx.font = font(10 * s, true, false, keyMax);
    const kh = Math.min(r.h * 0.26, fontPx(10 * s, keyMax) + 3 * s);
    const kw = ctx.measureText(key).width + 10 * s;
    const kx = r.x + r.w / 2 - kw / 2;
    const ky = r.y + r.h - kh - 2 * s;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, kx, ky, kw, kh, 3 * s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,170,110,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
    txt(ctx, key, r.x + r.w / 2, ky + kh / 2 + 0.5, 10 * s, '#e8d8b0', { align: 'center', bold: true, baseline: 'middle', maxPx: keyMax });
  }
  ctx.restore();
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
    hotSlot(ctx, r, s, on ? `피해 ${wd.damage} · ${shapeText(hero.weapons[i])}` : `${i === 0 ? '주무기' : '보조'} · 눌러서 교체`, wd.name, on ? '' : 'R', { on, dim: !on, flash: on ? flash : 0 });
  });
  // 두 무기 사이 ⇄ (정중앙 정렬)
  txt(ctx, '⇄', (H.main.x + H.main.w + H.sub.x) / 2, H.main.y + H.main.h / 2 + 1, 13 * s, T.goldHi, { align: 'center', bold: true, baseline: 'middle' });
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
function drawDPad(ctx: CanvasRenderingContext2D, p: DPad, active: Dir | null, turns = false): void {
  const k = p.key;
  if (turns) {
    // 1인칭: 패드 양옆의 큰 버튼은 왼쪽 · 오른쪽으로 돌기
    for (const side of [-1, 1]) {
      const r = side < 0 ? p.turnL : p.turnR;
      const x = r.x + r.w / 2;
      const y = r.y + r.h * 0.42;
      const q = r.w * 0.24;
      ctx.save();
      ctx.fillStyle = 'rgba(24,50,64,0.62)';
      roundRect(ctx, r.x, r.y, r.w, r.h, 14);
      ctx.fill();
      ctx.strokeStyle = 'rgba(143,232,255,0.75)';
      ctx.lineWidth = 2;
      ctx.stroke();
      pressFx(ctx, r, 14);
      // 휘어진 화살표
      ctx.strokeStyle = '#d8f6ff';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y, q, side < 0 ? 0 : Math.PI, side < 0 ? Math.PI : 0, side < 0);
      ctx.stroke();
      const ax = x + side * q;
      ctx.fillStyle = '#d8f6ff';
      ctx.beginPath();
      ctx.moveTo(ax - q * 0.72, y - q * 0.1);
      ctx.lineTo(ax + q * 0.72, y - q * 0.1);
      ctx.lineTo(ax, y + q * 0.85);
      ctx.fill();
      ctx.restore();
      txt(ctx, side < 0 ? '왼쪽' : '오른쪽', x, r.y + r.h - 14, 11, '#bfeaf8', { align: 'center', bold: true, baseline: 'middle', maxPx: 13 });
    }
  }
  const arms: { dir: Dir; x: number; y: number; arrow: string }[] = [
    { dir: 'up', x: p.cx - k / 2, y: p.cy - k * 1.5, arrow: '▲' },
    { dir: 'down', x: p.cx - k / 2, y: p.cy + k / 2, arrow: '▼' },
    { dir: 'left', x: p.cx - k * 1.5, y: p.cy - k / 2, arrow: '◀' },
    { dir: 'right', x: p.cx + k / 2, y: p.cy - k / 2, arrow: '▶' },
  ];
  ctx.save();
  // 1인칭에서는 뒤의 적이 비쳐 보이게 옅게 그린다
  const see = turns ? 0.5 : 0.85;
  ctx.fillStyle = `rgba(12,9,6,${turns ? 0.2 : 0.5})`;
  ctx.beginPath();
  ctx.arc(p.cx, p.cy, k * 1.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(168,131,76,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (const a of arms) {
    const on = a.dir === active;
    const g = ctx.createLinearGradient(0, a.y, 0, a.y + k);
    g.addColorStop(0, on ? '#8a6a2c' : `rgba(58,47,35,${see})`);
    g.addColorStop(1, on ? '#4a3612' : `rgba(26,21,16,${see})`);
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
/** 왼쪽 위 내 상태판의 오른쪽 끝 */
export function heroHudRight(): number {
  return UI.compact ? 214 : 264;
}

function drawHeroHud(ctx: CanvasRenderingContext2D, state: GameState, info: ExploreInfo): void {
  const hero = state.hero;
  const size = UI.compact ? 64 : 84;
  const face = { x: 10, y: 10, w: size, h: size };
  const barW = UI.compact ? 120 : 150;
  panel(ctx, { x: 4, y: 4, w: heroHudRight() - 4, h: size + 12 }, { corners: false });
  drawFaceFrame(ctx, face, hero.hp, hero.maxHp, info.realMs);
  drawHeroFace(ctx, face, { hp: hero.hp, maxHp: hero.maxHp, hurtAge: info.realMs - info.hurtAt, healAge: info.realMs - info.healAt, now: info.realMs, classId: hero.classId, advPortrait: hero.adv?.portrait });
  const x = face.x + size + 10;
  const ratio = hero.hp / Math.max(1, hero.maxHp);
  const color = ratio > 0.6 ? '#5fbf5a' : ratio > 0.3 ? '#e0b040' : '#e04a3a';
  const hpMax = Math.max(14, Math.floor(size * 0.36));
  const subMax = Math.max(10, Math.floor(size * 0.2));
  const hpStr = `${hero.hp}`;
  txt(ctx, hpStr, x, face.y + 2, UI.compact ? 20 : 24, color, { bold: true, shadow: true, maxPx: hpMax });
  ctx.font = font(UI.compact ? 20 : 24, true, false, hpMax);
  const hpW = ctx.measureText(hpStr).width;
  txt(ctx, `/ ${hero.maxHp}`, x + hpW + 5, face.y + fontPx(UI.compact ? 20 : 24, hpMax) - fontPx(12, subMax) + 1, 12, T.textSub, { bold: true, maxPx: subMax });
  meter(ctx, x, face.y + size * 0.5, barW, 10, ratio, color, 'hud.hp');
  // 턴제: 스테미너 대신 추가 행동 (가득 차면 한 번 더 행동)
  if (state.turn !== undefined) meter(ctx, x, face.y + size * 0.5 + 17, barW, 6, Math.min(1, state.turn.bonus / GAUGE_MAX), T.arcane, 'hud.bonus');
  else meter(ctx, x, face.y + size * 0.5 + 17, barW, 6, hero.stamina / hero.derived.staminaMax, hero.winded ? '#e08a3a' : T.gold, 'hud.stamina');
}

// ---- 상태 표시 (글 대신 그림) ------------------------------------------------------

let facing: { x: number; y: number; dx: number; dy: number } = { x: -1, y: -1, dx: 1, dy: 0 };

/** 마지막으로 움직인 방향 (바람 줄기를 뒤쪽에 그리려고) */
function trackFacing(x: number, y: number): void {
  if (facing.x >= 0 && (x !== facing.x || y !== facing.y)) {
    facing = { x, y, dx: Math.sign(x - facing.x), dy: Math.sign(y - facing.y) };
  } else if (facing.x < 0) facing = { ...facing, x, y };
}

function drawSpeedLines(ctx: CanvasRenderingContext2D, px: number, py: number, now: number, ts: number): void {
  const bx = -facing.dx;
  const by = -facing.dy;
  const nx = -by;
  const ny = bx;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const off = (i - 1.5) * ts * 0.2;
    const t = (now / 140 + i * 0.37) % 1;
    const start = ts * (0.45 + t * 0.2);
    const len = ts * (0.35 + 0.25 * (1 - t));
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

function drawSweat(ctx: CanvasRenderingContext2D, px: number, py: number, now: number, ts: number): void {
  ctx.save();
  for (let i = 0; i < 2; i++) {
    const t = (now / 700 + i * 0.5) % 1;
    const x = px + (i === 0 ? ts * 0.42 : -ts * 0.38);
    const y = py - ts * 0.45 + t * ts * 0.35;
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
function drawMate(ctx: CanvasRenderingContext2D, m: MateView, x: number, y: number, now: number, visible: boolean, ts: number): void {
  const cls = CLASSES[m.classId];
  ctx.save();
  if (!visible) ctx.globalAlpha = 0.55;
  if (m.phase === 'downed') {
    drawSkull(ctx, x, y, ts * 0.4, cls.color);
    const left = m.downTicks / DOWN_TURNS;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.beginPath();
    ctx.arc(x, y, ts * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = left < 0.25 ? '#ff5a3a' : '#e0b75a';
    ctx.beginPath();
    ctx.arc(x, y, ts * 0.62, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
    ctx.stroke();
    if (m.revive > 0) {
      ctx.strokeStyle = '#8fe06a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, y, ts * 0.78, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (m.revive / REVIVE_STEPS));
      ctx.stroke();
    }
    txt(ctx, `${m.downTicks}턴`, x, y + ts * 0.62, 10, '#ffd6c8', { align: 'center', bold: true, shadow: true });
    txt(ctx, m.revive > 0 ? `일으키는 중 ${m.revive}/${REVIVE_STEPS}` : '옆에서 일으키기', x, y - ts * 1.15, 10, m.revive > 0 ? '#bdf0a0' : '#ffd6c8', { align: 'center', bold: true, shadow: true });
  } else {
    if (m.sprint) {
      ctx.strokeStyle = 'rgba(246,210,106,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, ts * 0.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (!drawHeroToken(ctx, x, y, ts * 0.4, m.classId, '#b9e0ff', 2)) {
      ctx.beginPath();
      ctx.arc(x, y, ts * 0.33, 0, Math.PI * 2);
      ctx.fillStyle = cls.color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#b9e0ff';
      ctx.stroke();
    }
    drawBar(ctx, x - ts * 0.35, y + ts * 0.42, ts * 0.7, m.hp / Math.max(1, m.maxHp), '#5fbf5a', 3);
  }
  txt(ctx, m.name, x, y - ts * 0.85, 10, '#b9e0ff', { align: 'center', bold: true, shadow: true });
  ctx.restore();
  void now;
}

/** 화면 밖에 있는 파티원의 방향·거리 포인터 (쓰러짐 시 붉은 해골과 남은 시간 강조) */
function drawOffscreenMatePointers(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, camX: number, camY: number, ts: number, now: number): void {
  const mates = mateViews(state);
  if (mates.length === 0) return;
  const cx = w / 2;
  const cy = h / 2;
  const padX = UI.compact ? 38 : 48;
  const padTop = UI.compact ? 64 : 58;
  const padBot = UI.compact ? 106 : 96;
  const rx = Math.max(40, w / 2 - padX);
  const ryTop = Math.max(40, cy - padTop);
  const ryBot = Math.max(40, h - padBot - cy);

  for (const m of mates) {
    if (m.gone || m.phase === 'escaped' || m.phase === 'dead') continue;
    const mx = m.x * ts - camX + ts / 2;
    const my = m.y * ts - camY + ts / 2;
    if (mx >= 28 && mx <= w - 28 && my >= 48 && my <= h - 48) continue;
    const dx = mx - cx;
    const dy = my - cy;
    if (dx === 0 && dy === 0) continue;
    const tx = dx !== 0 ? rx / Math.abs(dx) : Infinity;
    const ty = dy < 0 ? ryTop / Math.abs(dy) : dy > 0 ? ryBot / Math.abs(dy) : Infinity;
    const t = Math.min(tx, ty);
    const px = cx + dx * t;
    const py = cy + dy * t;
    const angle = Math.atan2(dy, dx);
    const dist = Math.abs(m.x - state.hero.x) + Math.abs(m.y - state.hero.y);
    const downed = m.phase === 'downed';
    const urgent = downed && m.downTicks < DOWN_TURNS * 0.3;
    const pulse = downed ? 0.65 + 0.35 * Math.sin(now / (urgent ? 110 : 180)) : 1;
    const col = downed ? '#ff5a4a' : '#8fd8ff';
    const r = downed ? (UI.compact ? 19 : 21) : UI.compact ? 15 : 17;

    ctx.save();
    // 바깥을 가리키는 방향 삼각 화살표
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle);
    ctx.fillStyle = col;
    ctx.strokeStyle = 'rgba(10,8,6,0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(r + 11, 0);
    ctx.lineTo(r + 1, -6.5);
    ctx.lineTo(r + 1, 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 쓰러짐 시 바깥 맥박 고리
    if (downed) {
      ctx.save();
      ctx.globalAlpha = 0.55 * pulse;
      ctx.strokeStyle = '#ff5a4a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px, py, r + 4 + (1 - pulse) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 원형 메달
    ctx.fillStyle = downed ? 'rgba(54,10,10,0.92)' : 'rgba(14,18,24,0.88)';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = downed ? 2.4 : 1.8;
    ctx.stroke();

    if (downed) {
      const left = m.downTicks / DOWN_TURNS;
      ctx.strokeStyle = left < 0.25 ? '#ff3a2a' : '#ffd24a';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(px, py, r - 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
      ctx.stroke();
      drawSkull(ctx, px, py, r * 0.54, CLASSES[m.classId].color);
    } else {
      if (!drawHeroToken(ctx, px, py, r - 2, m.classId, col, 1.6)) {
        const cls = CLASSES[m.classId];
        ctx.fillStyle = cls.color;
        ctx.beginPath();
        ctx.arc(px, py, r - 3, 0, Math.PI * 2);
        ctx.fill();
        txt(ctx, cls.short, px, py + 1, 10, '#ffffff', { align: 'center', bold: true, baseline: 'middle', maxPx: 12 });
      }
    }

    // 이름·거리(쓰러짐은 남은 구조 시간) 라벨
    const labelStr = downed
      ? `구조! ${m.downTicks}턴 · ${dist}칸`
      : `${fit(ctx, m.name, 64, 10, true, false, 12)} · ${dist}칸`;
    const lx = Math.max(54, Math.min(w - 54, px));
    const ly = py > h - padBot - 24 ? py - r - 18 : py + r + 4;
    ctx.font = font(10, true, false, 12);
    const lw = Math.min(130, Math.ceil(ctx.measureText(labelStr).width) + 12);
    const lh = 17;
    ctx.fillStyle = downed ? 'rgba(56,12,12,0.88)' : 'rgba(10,12,16,0.82)';
    roundRect(ctx, lx - lw / 2, ly, lw, lh, 4);
    ctx.fill();
    ctx.strokeStyle = downed ? 'rgba(255,90,74,0.85)' : 'rgba(143,216,255,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    txt(ctx, fit(ctx, labelStr, lw - 8, 10, true, false, 12), lx, ly + lh / 2 + 0.5, 10, downed ? '#ffd6c8' : '#d8eeff', { align: 'center', bold: true, baseline: 'middle', maxPx: 12 });
    ctx.restore();
  }
}

/** 파티원이 쓰러졌을 때 상단 페이즈 배지 아래에 긴급 구조 안내 배지를 띄운다 */
function drawDownedMateAlert(ctx: CanvasRenderingContext2D, w: number, state: GameState, now: number): void {
  if (state.phase !== 'explore') return;
  const downed = mateViews(state).find((m) => !m.gone && m.phase === 'downed');
  if (downed === undefined) return;
  const dist = Math.abs(downed.x - state.hero.x) + Math.abs(downed.y - state.hero.y);
  const reviving = downed.revive > 0;
  const msg = reviving
    ? `${downed.name} 일으키는 중 ${downed.revive}/${REVIVE_STEPS} · 남은 시간 ${downed.downTicks}턴`
    : dist <= 2 && Math.max(Math.abs(downed.x - state.hero.x), Math.abs(downed.y - state.hero.y)) <= 1
      ? `${downed.name} 쓰러짐! 「일으키기」를 ${REVIVE_STEPS}번 누르세요 · ${downed.downTicks}턴`
      : `[구조] ${downed.name} 쓰러짐! ${downed.downTicks}턴 · ${dist}칸 떨어져 있다`;
  const pw = Math.min(UI.compact ? 300 : 360, w - 180);
  if (pw < 120) return;
  const ph = 24;
  const x = w / 2 - pw / 2 + (UI.compact ? 40 : 0);
  const y = 45;
  const pulse = 0.72 + 0.28 * Math.sin(now / 150);
  ctx.save();
  ctx.fillStyle = reviving ? 'rgba(22,56,28,0.88)' : `rgba(88,16,16,${0.76 + 0.16 * pulse})`;
  roundRect(ctx, x, y, pw, ph, 6);
  ctx.fill();
  ctx.strokeStyle = reviving ? '#8fe06a' : '#ff6a52';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  txt(ctx, fit(ctx, msg, pw - 14, 11.5, true, false, 14), x + pw / 2, y + ph / 2 + 0.5, 11.5, reviving ? '#d6ffc2' : '#ffe0d4', { align: 'center', bold: true, baseline: 'middle', maxPx: 14 });
  ctx.restore();
}

/** 얼굴 판 아래 상태 줄: 달리기(PC는 눌러서 켜고 끔) · 숨참 · 안전 · 탈출 중 · 저주의 안개. 끝나는 y를 돌려준다 */
function drawStatusRow(ctx: CanvasRenderingContext2D, w: number, state: GameState): number {
  const h = state.hero;
  let y = statusRowY();
  const ph = UI.compact ? 26 : 28;
  let x = 4;
  let row = 0;
  // 터치: 가운데(적이 서는 자리)를 덮지 않게 다음 줄로 넘긴다
  const right = UI.touch && state.turn !== undefined ? w * 0.36 : Infinity;
  const pillMax = Math.max(9, ph - 10);
  const pill = (label: string, color: string, on: boolean, icon: (cx: number, cy: number) => void, minW = 0, padRight = 12): void => {
    ctx.font = font(12, true, false, pillMax);
    const pw = Math.max(minW, Math.ceil(ctx.measureText(label).width) + 28 + padRight);
    if (x > 4 && x + pw > right && row < 2) {
      x = 4;
      row++;
      y += ph + 3;
    }
    ctx.save();
    ctx.fillStyle = on ? 'rgba(40,30,16,0.88)' : 'rgba(14,11,8,0.72)';
    roundRect(ctx, x, y, pw, ph, ph / 2);
    ctx.fill();
    ctx.strokeStyle = on ? color : 'rgba(120,95,62,0.5)';
    ctx.lineWidth = on ? 1.6 : 1;
    ctx.stroke();
    ctx.restore();
    icon(x + 15, y + ph / 2);
    txt(ctx, fit(ctx, label, Math.max(16, pw - 28 - padRight), 12, true, false, pillMax), x + 28, y + ph / 2 + 1, 12, on ? color : T.textSub, { bold: true, baseline: 'middle', maxPx: pillMax });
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
    // PC: 눌러서 켜고 끄는 버튼 (Shift) — 클릭 영역(L.sprint)과 1:1 폭·높이 일치
    const r = { x, y, w: L.sprint.w, h: ph };
    ctx.save();
    ctx.fillStyle = h.sprint ? 'rgba(40,30,16,0.88)' : 'rgba(14,11,8,0.72)';
    roundRect(ctx, r.x, r.y, r.w, r.h, ph / 2);
    ctx.fill();
    ctx.strokeStyle = h.sprint ? runColor : 'rgba(120,95,62,0.5)';
    ctx.lineWidth = h.sprint ? 1.6 : 1;
    ctx.stroke();
    ctx.restore();
    pressFx(ctx, r, ph / 2);
    runIcon(h.sprint ? runColor : T.textDim)(r.x + 15, r.y + ph / 2);
    txt(ctx, fit(ctx, runLabel, r.w - 64, 11.5, true, false, pillMax), r.x + 28, r.y + ph / 2 + 1, 11.5, h.sprint ? runColor : T.textSub, { bold: true, baseline: 'middle', maxPx: pillMax });
    txt(ctx, 'Shift', r.x + r.w - 10, r.y + ph / 2 + 1, 9, T.textFaint, { align: 'right', baseline: 'middle', maxPx: 11 });
    x += r.w + 6;
  } else if (h.sprint || h.winded) {
    pill(runLabel, runColor, true, runIcon(runColor));
  }
  if (h.encounterImmune > 0) pill(`안전 ${Math.ceil(h.encounterImmune / TURN_TICKS)}턴`, '#8fd0ff', true, dotIcon('#8fd0ff'));
  if (state.extract !== null) pill(`탈출 ${Math.ceil((extractTicks(h) - state.extract.progress) / TURN_TICKS)}턴`, T.arcane, true, dotIcon(T.arcane));
  if (state.rival === null) pill(`금화 ${pouchGold(state)}/${GOLD_POUCH_MAX}G`, T.goldHi, pouchGold(state) > 0, dotIcon(T.goldHi));
  if ((h.buffPower ?? 0) > 0) pill(`피해 +${h.buffPower}%`, '#ff9a5a', true, dotIcon('#ff9a5a'));
  for (const d of h.debuffs ?? []) {
    if (d.ticks <= 0) continue;
    const col = DEBUFF_COLOR[d.kind];
    pill(`${DEBUFF_LABEL[d.kind]}${d.kind === 'poison' && d.stacks > 1 ? ` ×${d.stacks}` : ''} ${Math.ceil(d.ticks / TURN_TICKS)}턴`, col, true, dotIcon(col));
  }
  // 아직 나를 모르는 적이 보이면 지금 자리가 밝은지 알려 준다
  if (state.ground !== undefined && state.monsters.some((m) => m.alive && !m.active && m.mood !== undefined && isVisible(state, m.x, m.y))) {
    if (isLit(state, h.x, h.y)) pill('밝은 곳: 눈에 띈다', '#ffc860', true, dotIcon('#ffc860'));
    else pill('어두운 곳: 숨었다', '#8fb8ff', true, dotIcon('#8fb8ff'));
  }
  if (isInFog(state, h.x, h.y)) {
    pill('저주의 안개! 피해 중', '#e878ff', true, dotIcon('#e878ff'));
  } else if (state.fog?.shrinking === true) {
    pill('안개 축소 중', '#c896ff', true, dotIcon('#c896ff'));
  } else if (isInNextFog(state, h.x, h.y)) {
    pill('다음 안개 구역', '#ff9a5a', true, dotIcon('#ff9a5a'));
  }
  return y + ph;
}

/** 왼쪽: 파티원 얼굴·이름·체력 (쓰러짐·탈출·사망 표시) */
/** 탐험 화면 왼쪽 '의뢰' 칩의 y: 상태 줄과 파티원 판 아래 */
export function questTrackerTop(state: GameState): number {
  const fs = UI.compact ? 30 : 34;
  return statusRowY() + (UI.compact ? 26 : 28) + 8 + mateViews(state).length * (fs + 8) + 6;
}

function drawMatesHud(ctx: CanvasRenderingContext2D, state: GameState, info: ExploreInfo, y0: number): void {
  const mates = mateViews(state);
  if (mates.length === 0) return;
  const fs = UI.compact ? 30 : 34;
  const w = UI.compact ? 150 : 170;
  mates.forEach((m, i) => {
    const y = y0 + 8 + i * (fs + 8);
    panel(ctx, { x: 4, y, w, h: fs + 4 }, { corners: false });
    const face = { x: 6, y: y + 2, w: fs, h: fs };
    drawHeroFace(ctx, face, { hp: Math.max(0, m.hp), maxHp: Math.max(1, m.maxHp), hurtAge: 9999, healAge: 9999, now: info.realMs + i * 700, classId: m.classId, advPortrait: m.portrait });
    if (m.phase === 'downed' || m.phase === 'dead' || m.gone) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(face.x, face.y, face.w, face.h);
    }
    const tx = face.x + fs + 6;
    const dist = Math.max(Math.abs(m.x - state.hero.x), Math.abs(m.y - state.hero.y));
    const busy = info.party !== undefined && (info.party.hold || info.party.due !== null);
    const status =
      m.gone ? '연결 끊김' : m.phase === 'downed' ? `쓰러짐 ${m.downTicks}턴` : m.phase === 'escaped' ? '탈출' : m.phase === 'dead' ? '사망' : m.wantDown ? '내려가자!' : busy ? (m.acted ? '행동함' : '고르는 중') : dist > 1 ? `${dist}칸` : '';
    const mateMax = Math.max(9, Math.floor(fs * 0.42));
    const stMax = Math.max(8, Math.floor(fs * 0.36));
    let stW = 0;
    if (status !== '') {
      ctx.font = font(10, true, false, stMax);
      stW = Math.min(w * 0.45, ctx.measureText(status).width + 6);
    }
    txt(ctx, fit(ctx, m.name, Math.max(16, w - fs - 16 - stW), 11, true, false, mateMax), tx, y + 3, 11, '#b9e0ff', { bold: true, maxPx: mateMax });
    if (status !== '') txt(ctx, fit(ctx, status, stW, 10, true, false, stMax), 4 + w - 6, y + 3, 10, m.phase === 'downed' ? '#ff9a7a' : m.phase === 'escaped' ? T.arcane : m.wantDown || (busy && !m.acted) ? '#ffd98a' : T.textDim, { align: 'right', bold: true, maxPx: stMax });
    if (m.phase === 'explore') meter(ctx, tx, y + fs - 8, w - fs - 16, 6, m.hp / Math.max(1, m.maxHp), m.hp / Math.max(1, m.maxHp) > 0.3 ? '#5fbf5a' : '#e04a3a', `mate.${m.uid}`);
    if (state.turn !== undefined && info.spectating !== true && dist > 1 && !m.gone && m.phase !== 'escaped' && m.phase !== 'dead') {
      // 내가 보는 쪽을 위로 두었을 때 동료가 있는 쪽
      const a = Math.atan2(m.y - state.hero.y, m.x - state.hero.x) - fpsAngle();
      ctx.save();
      ctx.translate(4 + w + 14, y + (fs + 4) / 2);
      ctx.rotate(a);
      ctx.fillStyle = m.phase === 'downed' ? '#ff7a5a' : '#8fd8ff';
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-6, -7);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-6, 7);
      ctx.fill();
      ctx.restore();
    }
  });
}

let downedVigCache: HTMLCanvasElement | null = null;
function getDownedVigTex(): HTMLCanvasElement | null {
  if (downedVigCache !== null) return downedVigCache;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (g === null) return null;
  const rg = g.createRadialGradient(32, 32, 12, 32, 32, 46);
  rg.addColorStop(0, 'rgba(40,0,0,0.25)');
  rg.addColorStop(1, 'rgba(60,0,0,0.75)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 64, 64);
  downedVigCache = c;
  return c;
}

let fogVigCache: HTMLCanvasElement | null = null;
function getFogVigTex(): HTMLCanvasElement | null {
  if (fogVigCache !== null) return fogVigCache;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (g === null) return null;
  const rg = g.createRadialGradient(32, 32, 14, 32, 32, 44);
  rg.addColorStop(0, 'rgba(0,0,0,0)');
  rg.addColorStop(1, 'rgba(170,32,145,1)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 64, 64);
  fogVigCache = c;
  return c;
}

/** 내가 쓰러졌을 때: 붉게 어두워지고, 남은 시간과 살리는 진행 */
function drawDownedOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, info: ExploreInfo): void {
  const me = state.squad?.[state.me] ?? null;
  const down = me?.downTicks ?? downedTicksOf(state);
  const revive = me?.revive ?? reviveOf(state);
  const dv = getDownedVigTex();
  if (dv !== null) ctx.drawImage(dv, 0, 0, w, h);
  const pulse = 1 + 0.04 * Math.sin(info.realMs / 200);
  txt(ctx, '쓰러졌다', w / 2, h * 0.28, 30 * pulse, '#ff8a72', { align: 'center', bold: true, title: true, shadow: true });
  txt(ctx, `동료가 옆에서 ${REVIVE_STEPS}번 손을 쓰면 일어난다 · 남은 시간 ${down}턴`, w / 2, h * 0.28 + 44, 14, '#ffd6c8', { align: 'center', bold: true, shadow: true });
  if (revive > 0) {
    const bw = Math.min(320, w * 0.5);
    meter(ctx, w / 2 - bw / 2, h * 0.28 + 72, bw, 10, revive / REVIVE_STEPS, '#8fe06a');
    txt(ctx, `일으키는 중 ${revive}/${REVIVE_STEPS}`, w / 2, h * 0.28 + 88, 12, '#bdf0a0', { align: 'center', bold: true, shadow: true });
  }
}

/** 파티원 기기: 내 쓰러짐 정보는 상태에 따로 들고 있다 (관전 시에는 ws._slot을 우선 읽는다) */
let guestDown = { downTicks: 0, revive: 0 };
export function setGuestDown(downTicks: number, revive: number): void {
  guestDown = { downTicks, revive };
}
interface SlotExtraView {
  downTicks?: number;
  revive?: number;
}
function slotExtraOf(state: GameState): SlotExtraView | undefined {
  return (state as unknown as { _slot?: SlotExtraView })._slot;
}
function downedTicksOf(state: GameState): number {
  return slotExtraOf(state)?.downTicks ?? guestDown.downTicks;
}
function reviveOf(state: GameState): number {
  return slotExtraOf(state)?.revive ?? guestDown.revive;
}

/** 함께 고르는 턴: 남은 시간과 누구를 기다리는지. 시간은 새로 센 순간부터 이 화면의 시계로 센다 */
let dueSeen = { key: -1, at: 0 };
function drawPartyTurn(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, info: ExploreInfo): void {
  const p = info.party;
  if (p === undefined || state.phase !== 'explore' || patternActive()) return;
  const mate = mateViews(state).find((m) => !m.gone && m.phase === 'explore');
  if (mate === undefined) return;
  if (p.due !== null && p.due.key !== dueSeen.key) dueSeen = { key: p.due.key, at: info.realMs };
  const left = p.due === null ? 0 : Math.max(0, p.due.ms - (info.realMs - dueSeen.at));
  const mine = !p.acted && p.due !== null;
  if (!mine && !p.hold) return;
  const label = mine ? UI.touch ? '내 차례' : `${mate.name}: 행동했다 · 내 차례` : mate.guard && p.due === null ? `${mate.name}: 막는 중` : `${mate.name}: 고르는 중`;
  const sec = p.due === null ? '' : ` ${Math.ceil(left / 1000)}초`;
  // 터치: 아래쪽 돌기 버튼과 공격 버튼 사이의 빈자리
  const L = exploreLayout(w, h);
  const low = [L.turn.basic, L.turn.skill1, L.turn.skill2, L.turn.weapon].filter((q) => q.y + q.h > h - 60);
  const x0 = L.dpad === null ? w / 2 - 150 : L.dpad.turnR.x + L.dpad.turnR.w + 8;
  const x1 = L.dpad === null ? w / 2 + 150 : Math.min(...low.map((q) => q.x)) - 8;
  const bw = Math.max(150, Math.min(300, x1 - x0));
  const y = L.dpad === null ? h * 0.76 : h - 44;
  const x = (x0 + x1) / 2 - bw / 2;
  const late = mine && left < 3500;
  ctx.save();
  ctx.fillStyle = mine ? 'rgba(52,34,12,0.86)' : 'rgba(10,16,24,0.8)';
  roundRect(ctx, x, y, bw, 30, 7);
  ctx.fill();
  ctx.strokeStyle = late ? '#ff8a5a' : mine ? '#ffd24a' : 'rgba(143,216,255,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  if (p.due !== null) {
    ctx.fillStyle = late ? '#ff7a4a' : mine ? '#ffd24a' : '#6ab8e0';
    ctx.fillRect(x + 6, y + 25, ((bw - 12) * left) / p.due.ms, 3);
  }
  txt(ctx, fit(ctx, `${label}${sec}`, bw - 16, 13, true), x + bw / 2, y + 13, 13, mine ? '#ffe9b0' : '#cfeaff', { align: 'center', bold: true, baseline: 'middle' });
  ctx.restore();
}

function valueOf(items: readonly Item[]): number {
  return items.reduce((a, it) => a + itemValue(it), 0);
}

interface CarpetBounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  boss: boolean;
}

let carpetCache: { seed: number; rooms: number; map: Map<number, CarpetBounds> } | null = null;

/** 저주받은 성: 보스방과 큰 방 중앙에만 이음새 없이 이어지는 금테 붉은 융단 영역을 계산·캐시한다 */
function castleCarpetMap(state: GameState): Map<number, CarpetBounds> {
  if (carpetCache !== null && carpetCache.seed === state.seed && carpetCache.rooms === state.rooms.length) {
    return carpetCache.map;
  }
  const map = new Map<number, CarpetBounds>();
  let bossRoomId = -1;
  for (const m of state.monsters) {
    if (m.roomSpawn && defOf(state, m).boss === true) {
      bossRoomId = m.roomId;
      break;
    }
  }
  for (const r of state.rooms) {
    const isBoss = r.id === bossRoomId;
    const large = r.w >= 7 && r.h >= 6;
    if (!isBoss && !large) continue;
    if (r.w < 5 || r.h < 5) continue;
    map.set(r.id, { x0: r.x + 1, y0: r.y + 1, x1: r.x + r.w - 2, y1: r.y + r.h - 2, boss: isBoss });
  }
  carpetCache = { seed: state.seed, rooms: state.rooms.length, map };
  return map;
}

const VIS_SPAN = LIGHT_RADIUS * 2 + 1;
let visCache: { seed: number; hx: number; hy: number; doorHash: number; grid: Uint8Array } | null = null;

/** 탐험 렌더 전용 시야 프레임 캐시: 영웅 위치·문 열림 상태가 같으면 LIGHT_RADIUS 반경 Raycast를 1회만 계산한다 */
function exploreVisibleFn(state: GameState): (x: number, y: number) => boolean {
  const hx = state.hero.x;
  const hy = state.hero.y;
  let doorHash = 0;
  for (let dy = -LIGHT_RADIUS; dy <= LIGHT_RADIUS; dy++) {
    const y = hy + dy;
    if (y < 0 || y >= state.height) continue;
    const row = y * state.width;
    for (let dx = -LIGHT_RADIUS; dx <= LIGHT_RADIUS; dx++) {
      const x = hx + dx;
      if (x < 0 || x >= state.width) continue;
      if (state.tiles[row + x] === TILE_DOOR) doorHash = ((doorHash * 31) ^ (row + x)) | 0;
    }
  }
  if (visCache === null || visCache.seed !== state.seed || visCache.hx !== hx || visCache.hy !== hy || visCache.doorHash !== doorHash) {
    const grid = visCache !== null ? visCache.grid : new Uint8Array(VIS_SPAN * VIS_SPAN);
    grid.fill(0);
    for (let dy = -LIGHT_RADIUS; dy <= LIGHT_RADIUS; dy++) {
      const y = hy + dy;
      if (y < 0 || y >= state.height) continue;
      const gy = (dy + LIGHT_RADIUS) * VIS_SPAN;
      for (let dx = -LIGHT_RADIUS; dx <= LIGHT_RADIUS; dx++) {
        const x = hx + dx;
        if (x < 0 || x >= state.width) continue;
        if (isVisible(state, x, y)) grid[gy + dx + LIGHT_RADIUS] = 1;
      }
    }
    visCache = { seed: state.seed, hx, hy, doorHash, grid };
  }
  const g = visCache.grid;
  return (x: number, y: number): boolean => {
    const dx = x - hx;
    const dy = y - hy;
    if (dx < -LIGHT_RADIUS || dx > LIGHT_RADIUS || dy < -LIGHT_RADIUS || dy > LIGHT_RADIUS) return false;
    return g[(dy + LIGHT_RADIUS) * VIS_SPAN + (dx + LIGHT_RADIUS)] === 1;
  };
}

let wallShadowCache: { h: number; bright: HTMLCanvasElement; dim: HTMLCanvasElement } | null = null;

/** 북쪽 벽 아래 바닥 그림자용 1×H 오프스크린 텍스처 캐시 (매 프레임 타일마다 createLinearGradient 호출 제거) */
function wallShadowStrip(shH: number, vis: boolean): HTMLCanvasElement | null {
  if (typeof document === 'undefined' || shH <= 0) return null;
  if (wallShadowCache === null || wallShadowCache.h !== shH) {
    const make = (alpha: number): HTMLCanvasElement => {
      const c = document.createElement('canvas');
      c.width = 1;
      c.height = shH;
      const g = c.getContext('2d');
      if (g !== null) {
        const grad = g.createLinearGradient(0, 0, 0, shH);
        grad.addColorStop(0, `rgba(0,0,0,${alpha})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, 1, shH);
      }
      return c;
    };
    wallShadowCache = { h: shH, bright: make(0.44), dim: make(0.28) };
  }
  return vis ? wallShadowCache.bright : wallShadowCache.dim;
}

let torchGradCache: { ctx: CanvasRenderingContext2D; w: number; h: number; px: number; py: number; ts: number; grad: CanvasGradient } | null = null;

/** 저주받은 성 연속 붉은 융단 한 칸: 바깥 경계 칸에만 금실 이중 테두리와 모서리 장식을 연결한다 */
function drawCastleCarpetTile(ctx: CanvasRenderingContext2D, tx: number, ty: number, ts: number, x: number, y: number, b: CarpetBounds, vis: boolean): void {
  const top = y === b.y0;
  const bot = y === b.y1;
  const left = x === b.x0;
  const right = x === b.x1;
  ctx.save();
  // 깊은 진홍 벨벳 바탕
  ctx.fillStyle = vis ? (b.boss ? 'rgba(132,20,34,0.82)' : 'rgba(112,22,34,0.74)') : 'rgba(48,10,16,0.7)';
  ctx.fillRect(tx, ty, ts, ts);
  // 은은한 직조 음영 및 중앙 고딕 마름모 문양
  ctx.fillStyle = vis ? 'rgba(255,210,160,0.045)' : 'rgba(255,210,160,0.015)';
  ctx.fillRect(tx, ty + Math.floor(ts * 0.5), ts, 1);
  if (!top && !bot && !left && !right) {
    const cx = tx + ts * 0.5;
    const cy = ty + ts * 0.5;
    const d = ts * 0.24;
    ctx.strokeStyle = vis ? 'rgba(218,176,88,0.22)' : 'rgba(110,88,44,0.14)';
    ctx.lineWidth = Math.max(1, ts * 0.035);
    ctx.beginPath();
    ctx.moveTo(cx, cy - d);
    ctx.lineTo(cx + d, cy);
    ctx.lineTo(cx, cy + d);
    ctx.lineTo(cx - d, cy);
    ctx.closePath();
    ctx.stroke();
  }
  // 외곽 암적색 테두리 띠 + 금실 이중 테두리
  const edgeW = Math.max(2, Math.round(ts * 0.1));
  const goldOff = Math.max(3, Math.round(ts * 0.16));
  const goldW = Math.max(1.2, ts * 0.045);
  ctx.fillStyle = vis ? 'rgba(54,8,14,0.68)' : 'rgba(24,4,8,0.62)';
  if (top) ctx.fillRect(tx, ty, ts, edgeW);
  if (bot) ctx.fillRect(tx, ty + ts - edgeW, ts, edgeW);
  if (left) ctx.fillRect(tx, ty, edgeW, ts);
  if (right) ctx.fillRect(tx + ts - edgeW, ty, edgeW, ts);

  ctx.strokeStyle = vis ? (b.boss ? '#e5be64' : '#caa04e') : '#665228';
  ctx.lineWidth = goldW;
  const xL = left ? tx + goldOff : tx;
  const xR = right ? tx + ts - goldOff : tx + ts;
  const yT = top ? ty + goldOff : ty;
  const yB = bot ? ty + ts - goldOff : ty + ts;
  ctx.beginPath();
  if (top) {
    ctx.moveTo(xL, ty + goldOff);
    ctx.lineTo(xR, ty + goldOff);
  }
  if (bot) {
    ctx.moveTo(xL, ty + ts - goldOff);
    ctx.lineTo(xR, ty + ts - goldOff);
  }
  if (left) {
    ctx.moveTo(tx + goldOff, yT);
    ctx.lineTo(tx + goldOff, yB);
  }
  if (right) {
    ctx.moveTo(tx + ts - goldOff, yT);
    ctx.lineTo(tx + ts - goldOff, yB);
  }
  ctx.stroke();
  // 네 모서리 금빛 장식점
  if ((top || bot) && (left || right)) {
    const cx = left ? tx + goldOff : tx + ts - goldOff;
    const cy = top ? ty + goldOff : ty + ts - goldOff;
    ctx.fillStyle = vis ? '#f4d686' : '#786232';
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(1.8, ts * 0.065), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** 잠긴 문: 나무 문짝과 자물쇠 */
function drawDoor(ctx: CanvasRenderingContext2D, x: number, y: number, vis: boolean, ts: number): void {
  ctx.fillStyle = vis ? '#3e3428' : '#1d1813';
  ctx.fillRect(x, y, ts, ts);
  ctx.fillStyle = vis ? '#6a4a26' : '#3a2a18';
  ctx.fillRect(x + 4, y + 2, ts - 8, ts - 4);
  ctx.strokeStyle = vis ? '#2a1a0c' : '#1a1008';
  ctx.lineWidth = 1;
  for (const dx of [ts / 3, (ts * 2) / 3]) {
    ctx.beginPath();
    ctx.moveTo(x + dx, y + 3);
    ctx.lineTo(x + dx, y + ts - 3);
    ctx.stroke();
  }
  ctx.fillStyle = vis ? '#e0b84a' : '#6a5a30';
  ctx.fillRect(x + ts / 2 - 4, y + ts / 2 - 1, 8, 7);
  ctx.strokeStyle = vis ? '#e0b84a' : '#6a5a30';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x + ts / 2, y + ts / 2 - 2, 3, Math.PI, 0);
  ctx.stroke();
}

// ---- 탐험 ------------------------------------------------------------------

/** 위에서 본 지도 (파티 던전 · 관전). 혼자 하는 던전은 1인칭(fps.ts)으로 그린다 */
function drawMapWorld(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, info: ExploreInfo): { camX: number; camY: number; ts: number } {
  const ts = tileSize();
  const zf = Math.min(1.35, Math.max(1, UI.mapZoom));
  const hero = state.hero;
  const isCastle = state.dungeonTheme === 'castle';
  const isInferno = state.dungeonTheme === 'inferno';
  const carpets = isCastle ? castleCarpetMap(state) : null;
  const visAt = exploreVisibleFn(state);
  const shH = Math.round(7 * UI.mapZoom);
  // 플레이어가 항상 화면 중앙에 오도록 카메라를 맞춘다
  const hv = heroVisual(state, info.realMs);
  const hvx = Math.round(hv.x * ts);
  const hvy = Math.round(hv.y * ts);
  const camX = hvx + ts / 2 - w / 2;
  const camY = hvy + ts / 2 - h / 2;
  setTurnCamera(camX, camY, ts);
  const x0 = Math.max(0, Math.floor(camX / ts));
  const x1 = Math.min(state.width - 1, Math.ceil((camX + w) / ts));
  const y0 = Math.max(0, Math.floor(camY / ts));
  const y1 = Math.min(state.height - 1, Math.ceil((camY + h) / ts));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = y * state.width + x;
      if (state.explored[i] === 0) continue;
      const vis = visAt(x, y);
      const tx = x * ts - camX;
      const ty = y * ts - camY;
      const tile = state.tiles[i];
      if (tile === TILE_DOOR) {
        const doorImg = isInferno
          ? vis ? getInfernoImage('inferno_door') : getInfernoImageDim('inferno_door')
          : isCastle
            ? vis ? getCastleImage('castle_door') : getCastleImageDim('castle_door')
            : vis ? getDungeonImage('door') : getDungeonImageDim('door');
        if (doorImg !== null) {
          ctx.drawImage(doorImg, tx, ty, ts, ts);
        } else {
          drawDoor(ctx, tx, ty, vis, ts);
        }
        continue;
      }
      const hash = ((x * 73856093) ^ (y * 19349663)) >>> 0;
      if (tile === TILE_WALL) {
        const southOpen = y + 1 < state.height && state.tiles[(y + 1) * state.width + x] !== TILE_WALL;
        if (isInferno) {
          const iWallKey: InfernoAssetKey = southOpen ? (x % 2 === 0 && hash % 4 === 0 ? 'inferno_wall_1' : 'inferno_wall') : 'inferno_wall_top';
          const wallImg = vis ? getInfernoImage(iWallKey) : getInfernoImageDim(iWallKey);
          if (wallImg !== null) {
            ctx.drawImage(wallImg, tx, ty, ts, ts);
          } else {
            ctx.fillStyle = southOpen ? (vis ? '#3a2824' : '#1b1210') : vis ? '#1e1412' : '#0f0908';
            ctx.fillRect(tx, ty, ts, ts);
          }
          continue;
        }
        if (isCastle) {
          const cWallKey: CastleAssetKey = southOpen ? (x % 2 === 0 && hash % 5 === 0 ? 'castle_wall_1' : 'castle_wall') : 'castle_wall_top';
          const wallImg = vis ? getCastleImage(cWallKey) : getCastleImageDim(cWallKey);
          if (wallImg !== null) {
            ctx.drawImage(wallImg, tx, ty, ts, ts);
          } else {
            ctx.fillStyle = southOpen ? (vis ? '#383d46' : '#191c22') : vis ? '#11141c' : '#090b10';
            ctx.fillRect(tx, ty, ts, ts);
          }
          // 좌·우·하단 성벽이 바닥처럼 보이지 않도록 열린 방 쪽 경계에 입체 석재 난간(코니스)과 줄눈 음영을 올린다
          const eastOpen = x + 1 < state.width && state.tiles[i + 1] !== TILE_WALL;
          const westOpen = x > 0 && state.tiles[i - 1] !== TILE_WALL;
          const northOpen = y > 0 && state.tiles[(y - 1) * state.width + x] !== TILE_WALL;
          const trim = Math.max(4, Math.round(ts * 0.17));
          const stoneBody = vis ? '#414957' : '#1d2129';
          const stoneRim = vis ? '#748094' : '#323845';
          const stoneDark = vis ? '#161a22' : '#0a0c10';
          if (eastOpen && !southOpen) {
            ctx.fillStyle = stoneBody;
            ctx.fillRect(tx + ts - trim, ty, trim, ts);
            ctx.fillStyle = stoneRim;
            ctx.fillRect(tx + ts - trim, ty, 1.5, ts);
            ctx.fillStyle = stoneDark;
            ctx.fillRect(tx + ts - 1.5, ty, 1.5, ts);
            ctx.fillRect(tx + ts - trim, ty + Math.floor(ts * 0.5), trim, 1);
          }
          if (westOpen && !southOpen) {
            ctx.fillStyle = stoneBody;
            ctx.fillRect(tx, ty, trim, ts);
            ctx.fillStyle = stoneRim;
            ctx.fillRect(tx + trim - 1.5, ty, 1.5, ts);
            ctx.fillStyle = stoneDark;
            ctx.fillRect(tx, ty, 1.5, ts);
            ctx.fillRect(tx, ty + Math.floor(ts * 0.5), trim, 1);
          }
          if (northOpen && !southOpen) {
            ctx.fillStyle = stoneBody;
            ctx.fillRect(tx, ty, ts, trim);
            ctx.fillStyle = stoneRim;
            ctx.fillRect(tx, ty + trim - 1.5, ts, 1.5);
            ctx.fillStyle = stoneDark;
            ctx.fillRect(tx, ty, ts, 1.5);
            ctx.fillRect(tx + Math.floor(ts * 0.5), ty, 1, trim);
          }
          if (southOpen && !northOpen) {
            ctx.fillStyle = stoneRim;
            ctx.fillRect(tx, ty, ts, Math.max(1.5, Math.round(ts * 0.05)));
          }
          continue;
        }
        const wKey: DungeonAssetKey = southOpen ? 'wall' : 'wall_top';
        const wallImg = vis ? getDungeonImage(wKey) : getDungeonImageDim(wKey);
        if (wallImg !== null) {
          ctx.drawImage(wallImg, tx, ty, ts, ts);
        } else {
          ctx.fillStyle = vis ? '#3e3428' : '#1d1813';
          ctx.fillRect(tx, ty, ts, ts);
        }
        continue;
      }
      const mod = hash % 20;
      if (isInferno) {
        const lavaHazard = isInfernoLavaTile(state, x, y);
        const iKey: InfernoAssetKey = lavaHazard ? 'inferno_floor_1' : mod < 11 ? 'inferno_floor_0' : mod < 16 ? 'inferno_floor_1' : 'inferno_floor_2';
        const iImg = vis ? getInfernoImage(iKey) : getInfernoImageDim(iKey);
        if (iImg !== null) {
          ctx.drawImage(iImg, tx, ty, ts, ts);
        } else {
          ctx.fillStyle = vis ? '#281e1c' : '#140e0d';
          ctx.fillRect(tx, ty, ts, ts);
        }
        if (lavaHazard) {
          const pulse = 0.5 + 0.5 * Math.sin(info.realMs / 240 + (x + y) * 0.7);
          ctx.fillStyle = vis ? `rgba(255,92,28,${0.16 + 0.14 * pulse})` : 'rgba(180,52,18,0.14)';
          ctx.fillRect(tx + 1, ty + 1, ts - 2, ts - 2);
          if (vis) {
            ctx.strokeStyle = `rgba(255,152,64,${0.48 + 0.34 * pulse})`;
            ctx.lineWidth = 1.6;
            ctx.strokeRect(tx + 1.5, ty + 1.5, ts - 3, ts - 3);
          }
        }
      } else if (isCastle) {
        const cKey: CastleAssetKey = mod < 12 ? 'castle_floor_0' : mod < 17 ? 'castle_floor_1' : 'castle_floor_2';
        const cImg = vis ? getCastleImage(cKey) : getCastleImageDim(cKey);
        if (cImg !== null) {
          ctx.drawImage(cImg, tx, ty, ts, ts);
        } else {
          ctx.fillStyle = vis ? '#282c34' : '#14171c';
          ctx.fillRect(tx, ty, ts, ts);
        }
        if (carpets !== null) {
          const rid = state.roomOf[i];
          const cb = rid >= 0 ? carpets.get(rid) : undefined;
          if (cb !== undefined && x >= cb.x0 && x <= cb.x1 && y >= cb.y0 && y <= cb.y1) {
            drawCastleCarpetTile(ctx, tx, ty, ts, x, y, cb, vis);
          }
        }
      } else {
        const fKey: DungeonAssetKey = mod < 12 ? 'floor_0' : mod < 17 ? 'floor_1' : 'floor_2';
        const floorImg = vis ? getDungeonImage(fKey) : getDungeonImageDim(fKey);
        if (floorImg !== null) {
          ctx.drawImage(floorImg, tx, ty, ts, ts);
        } else {
          ctx.fillStyle = vis ? '#2b241c' : '#15110d';
          ctx.fillRect(tx, ty, ts, ts);
          ctx.strokeStyle = vis ? 'rgba(255,226,170,0.05)' : 'rgba(255,226,170,0.02)';
          ctx.strokeRect(tx + 0.5, ty + 0.5, ts - 1, ts - 1);
        }
      }
      // 위쪽 칸이 벽이면 바닥 상단에 얕은 벽 그림자를 깐다 (오프스크린 1×H 캐시 사용)
      if (y > 0 && state.tiles[(y - 1) * state.width + x] === TILE_WALL) {
        const strip = wallShadowStrip(shH, vis);
        if (strip !== null) {
          ctx.drawImage(strip, tx, ty, ts, shH);
        } else {
          ctx.fillStyle = vis ? 'rgba(0,0,0,0.34)' : 'rgba(0,0,0,0.2)';
          ctx.fillRect(tx, ty, ts, Math.max(2, Math.round(shH * 0.6)));
        }
      }
      // 저주받은 성: 좌·우 벽 바로 옆 바닥에 입체 측벽 그림자를 드리워 벽과 바닥 경계를 뚜렷이 분리한다
      if (isCastle) {
        const sideW = Math.max(3, Math.round(shH * 0.85));
        if (x > 0 && state.tiles[i - 1] === TILE_WALL) {
          ctx.fillStyle = vis ? 'rgba(4,6,12,0.42)' : 'rgba(4,6,12,0.24)';
          ctx.fillRect(tx, ty, sideW, ts);
        }
        if (x + 1 < state.width && state.tiles[i + 1] === TILE_WALL) {
          ctx.fillStyle = vis ? 'rgba(4,6,12,0.32)' : 'rgba(4,6,12,0.18)';
          ctx.fillRect(tx + ts - sideW, ty, sideW, ts);
        }
      }
    }
  }

  // 상자 · 시체 · 버린 물건
  for (const c of state.containers) {
    if (c.kind === 'stash' || state.explored[c.y * state.width + c.x] === 0) continue;
    const cx = c.x * ts - camX;
    const cy = c.y * ts - camY;
    const vis = visAt(c.x, c.y);
    const full = (c.kind === 'chest' && !c.generated) || c.items.length > 0;
    if (c.kind === 'chest') {
      const special = c.tier === 'hidden' ? '#ffe27a' : c.tier === 'vault' ? '#8ac8ff' : null;
      if (special !== null && full) {
        // 숨겨진 상자·잠긴 방 상자: 빛나는 바닥 오라
        ctx.save();
        ctx.globalAlpha = 0.3 + 0.22 * Math.sin(info.realMs / 220);
        ctx.fillStyle = special;
        ctx.beginPath();
        ctx.arc(cx + ts / 2, cy + ts / 2, ts * 0.56, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      const cKey: DungeonAssetKey = !full ? 'chest_empty' : c.tier === 'hidden' ? 'chest_hidden' : c.tier === 'vault' ? 'chest_vault' : 'chest';
      const cImg = vis ? getDungeonImage(cKey) : getDungeonImageDim(cKey);
      if (cImg !== null) {
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath();
        ctx.ellipse(cx + ts / 2, cy + ts * 0.82, ts * 0.38, ts * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(cImg, cx + 1, cy + 1, ts - 2, ts - 2);
      } else {
        ctx.fillStyle = full ? (c.tier === 'hidden' ? '#d0a030' : c.tier === 'vault' ? '#4a6a9a' : '#a8742a') : '#4a3d28';
        ctx.fillRect(cx + 6, cy + 9, ts - 12, ts - 16);
        ctx.strokeStyle = full ? (special ?? '#ffd24a') : '#6a5a3a';
        ctx.lineWidth = 2;
        ctx.strokeRect(cx + 6, cy + 9, ts - 12, ts - 16);
      }
      if (c.tier === 'hidden' && full) text(ctx, '◈', cx + ts / 2, cy - 4, 12, '#fff3b0', 'center', true);
      // 퍽 '도둑의 눈': 미믹을 알아본다
      if (c.mimic === true && !c.generated && (state.hero.mods?.mimicSense ?? 0) > 0 && vis) {
        text(ctx, '미믹?', cx + ts / 2, cy - 6, 10, '#ff7a6a', 'center', true);
      }
    } else if (c.kind === 'corpse') {
      const corpseImg = vis ? getDungeonImage('corpse') : getDungeonImageDim('corpse');
      if (corpseImg !== null) {
        ctx.save();
        if (!full) ctx.globalAlpha = 0.42;
        ctx.drawImage(corpseImg, cx + 1, cy + 1, ts - 2, ts - 2);
        ctx.restore();
      } else {
        ctx.strokeStyle = full ? '#d8d0c0' : '#5a5650';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx + 8, cy + 8);
        ctx.lineTo(cx + ts - 8, cy + ts - 8);
        ctx.moveTo(cx + ts - 8, cy + 8);
        ctx.lineTo(cx + 8, cy + ts - 8);
        ctx.stroke();
      }
    } else {
      const pileImg = vis ? getDungeonImage('pile') : getDungeonImageDim('pile');
      if (pileImg !== null) {
        ctx.save();
        if (!full) ctx.globalAlpha = 0.42;
        ctx.drawImage(pileImg, cx + 2, cy + 2, ts - 4, ts - 4);
        ctx.restore();
      } else {
        ctx.fillStyle = full ? '#8a6a4a' : '#4a3d30';
        ctx.beginPath();
        ctx.arc(cx + ts / 2, cy + ts / 2 + 2, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // 아직 남은 게 있으면 반짝인다
    if (full && c.kind !== 'chest') {
      ctx.fillStyle = `rgba(255,230,150,${0.3 + 0.3 * Math.sin(info.realMs / 200)})`;
      ctx.fillRect(cx + ts / 2 - 2, cy + 3, 4, 4);
    }
  }

  // v1.7 드랍 빛기둥: 시체·버린 물건에 희귀 이상 아이템이 있으면 등급 색 빛기둥
  for (const c of state.containers) {
    if (c.kind === 'chest' || c.kind === 'stash' || c.items.length === 0) continue;
    if (state.explored[c.y * state.width + c.x] === 0 || !visAt(c.x, c.y)) continue;
    let best = -1;
    for (const it of c.items) best = Math.max(best, RARITIES.indexOf(it.rarity));
    if (best < RARITIES.indexOf('rare')) continue;
    const col = RARITY_COLOR[RARITIES[best]];
    const bx = c.x * ts - camX + ts / 2;
    const by = c.y * ts - camY + ts / 2;
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.15 * Math.sin(info.realMs / 260);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(bx, by + ts * 0.3, ts * 0.42, ts * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawFxLoop(ctx, 'fx_drop_beam', bx, by - ts * 0.35, ts * 1.5, info.realMs + c.id * 97, 0.9, 1100);
  }

  // 던전 내 고블린 상인
  const gm = state.goblinMerchant ?? null;
  if (gm !== null && state.explored[gm.y * state.width + gm.x] !== 0) {
    const gx = gm.x * ts - camX + ts / 2;
    const gy = gm.y * ts - camY + ts / 2;
    const vis = visAt(gm.x, gm.y);
    ctx.save();
    if (!vis) ctx.globalAlpha = 0.55;
    if (!drawMonsterHeadToken(ctx, 'namedGoblin', gx, gy, ts * 0.44, '#ffd24a', 2.4)) {
      ctx.beginPath();
      ctx.arc(gx, gy, ts * 0.4, 0, Math.PI * 2);
      ctx.fillStyle = '#c8a040';
      ctx.fill();
      ctx.strokeStyle = '#fff2b0';
      ctx.lineWidth = 2;
      ctx.stroke();
      text(ctx, '상', gx, gy - 8, 13, '#1a120a', 'center', true);
    }
    if (vis && Math.abs(gm.x - hero.x) + Math.abs(gm.y - hero.y) <= 4) {
      text(ctx, '고블린 상인', gx, gy - ts * 0.96, 10.5, '#ffe9a8', 'center', true);
    }
    ctx.restore();
  }

  // 이벤트 자리
  for (const st of state.sites) {
    if (state.explored[st.y * state.width + st.x] === 0) continue;
    const cx = st.x * ts - camX + ts / 2;
    const cy = st.y * ts - camY + ts / 2;
    const vis = visAt(st.x, st.y);
    const si = SITE_INFO[st.kind];
    const siteImg = vis ? getDungeonImage('site') : getDungeonImageDim('site');
    ctx.save();
    ctx.globalAlpha = st.used ? 0.35 : 1;
    if (siteImg !== null) {
      if (!st.used) {
        ctx.save();
        ctx.globalAlpha = 0.28 + 0.2 * Math.sin(info.realMs / 260);
        ctx.strokeStyle = si.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy + 1, ts * 0.46, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.drawImage(siteImg, cx - ts * 0.48, cy - ts * 0.48, ts * 0.96, ts * 0.96);
      if (!st.used) {
        // 오른쪽 위 작은 이벤트 심볼 뱃지
        const br = Math.round(7 * zf);
        ctx.fillStyle = 'rgba(12,10,8,0.86)';
        ctx.beginPath();
        ctx.arc(cx + ts * 0.34, cy - ts * 0.32, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = si.color;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        text(ctx, si.glyph, cx + ts * 0.34, cy - ts * 0.32 - br * 0.78, Math.round(9 * zf), si.color, 'center', true);
      }
    } else {
      ctx.fillStyle = 'rgba(10,8,6,0.75)';
      ctx.beginPath();
      ctx.moveTo(cx, cy - ts * 0.42);
      ctx.lineTo(cx + ts * 0.42, cy);
      ctx.lineTo(cx, cy + ts * 0.42);
      ctx.lineTo(cx - ts * 0.42, cy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = st.used ? '#6a5a48' : si.color;
      ctx.lineWidth = st.used ? 1 : 2 + Math.sin(info.realMs / 260);
      ctx.stroke();
      text(ctx, si.glyph, cx, cy - 7, 12, st.used ? '#8a7a68' : si.color, 'center', true);
    }
    ctx.restore();
    if (!st.used && Math.abs(st.x - hero.x) + Math.abs(st.y - hero.y) <= 3 && vis) {
      text(ctx, si.name, cx, cy - ts * 0.95, 10, si.color, 'center', true);
    }
  }

  // 탈출구 (보이는 것만 정확히 그린다. 멀리 있는 건 지도에서 대략 확인)
  for (const e of state.exits) {
    if (!visAt(e.x, e.y)) continue;
    const cx = e.x * ts - camX + ts / 2;
    const cy = e.y * ts - camY + ts / 2;
    if (!e.open) {
      // 봉인된(아직 안 열린 / 무너져 막힌) 고정 탈출구: 어두운 포탈 바탕 + 회색 고리와 자물쇠
      if (!e.fixed) continue;
      ctx.save();
      const dimPortal = getDungeonImageDim('portal');
      if (dimPortal !== null) {
        ctx.globalAlpha = 0.48;
        ctx.drawImage(dimPortal, cx - ts * 0.48, cy - ts * 0.48, ts * 0.96, ts * 0.96);
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = 'rgba(150,140,170,0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(cx, cy, ts * 0.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(150,140,170,0.85)';
      ctx.fillRect(cx - 5, cy - 1, 10, 8);
      ctx.beginPath();
      ctx.arc(cx, cy - 2, 3.5, Math.PI, 0);
      ctx.stroke();
      ctx.restore();
      if (Math.abs(e.x - hero.x) + Math.abs(e.y - hero.y) <= 3) {
        txt(ctx, '봉인된 탈출구 · 2페이즈에 열린다', cx, cy - ts * 0.75, 10, '#c8c0d8', { align: 'center', bold: true, shadow: true });
      }
      continue;
    }
    const portalImg = getDungeonImage('portal');
    if (portalImg !== null) {
      const sz = ts * (1.02 + 0.06 * Math.sin(info.realMs / 170));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(info.realMs / 2400);
      ctx.drawImage(portalImg, -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, ts * (0.42 + 0.06 * Math.sin(info.realMs / 150)), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(138,92,255,0.75)';
      ctx.fill();
      ctx.strokeStyle = '#d8c8ff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  drawTurnTiles(ctx, state, info.realMs);
  for (const m of state.monsters) {
    if (!m.alive || !visAt(m.x, m.y)) continue;
    const def = defOf(state, m);
    const mv = monsterVisual(state, m, info.realMs);
    const cx = mv.x * ts - camX + ts / 2;
    const cy = mv.y * ts - camY + ts / 2;
    const encRange = currentWeapon(hero).ranged ? RANGED_ENCOUNTER_RANGE : ENCOUNTER_RANGE;
    const near = m.active && Math.abs(m.x - hero.x) + Math.abs(m.y - hero.y) <= encRange;
    const big = m.kind === 'stalker' || def.boss === true || def.named !== undefined;
    const mr = ts * (big ? 0.49 : 0.42);
    const regroup = m.regroup > 0;
    const ringColor = regroup ? '#7fd8ff' : m.stun > 0 ? '#8a8a8a' : m.active ? '#ff5a5a' : '#a88a5a';
    const ringWidth = near && !regroup ? 3.5 : 2;
    // 등급: 엘리트 금빛 고리 · 나이트메어 붉은 고리(맥박) · 네임드 분홍 고리
    if (m.tier !== 'normal' || def.named !== undefined) {
      const col = def.named !== undefined ? '#ff8ad8' : TIER_COLOR[m.tier];
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = m.tier === 'nightmare' ? 3 : 2;
      ctx.globalAlpha = m.tier === 'nightmare' ? 0.65 + 0.35 * Math.sin(info.realMs / 140) : 0.9;
      ctx.beginPath();
      ctx.arc(cx, cy, mr + 3.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (!drawMonsterHeadToken(ctx, m.kind, cx, cy, mr, ringColor, ringWidth)) {
      ctx.beginPath();
      ctx.arc(cx, cy, ts * (big ? 0.46 : 0.38), 0, Math.PI * 2);
      ctx.fillStyle = def.color;
      ctx.fill();
      ctx.lineWidth = near && !regroup ? 4 : 2;
      ctx.strokeStyle = regroup ? '#7fd8ff' : m.stun > 0 ? '#8a8a8a' : m.active ? '#ff5a5a' : 'rgba(255,255,255,0.25)';
      ctx.stroke();
      text(ctx, def.glyph, cx, cy - 8, 14, '#101018', 'center', true);
    }
    if (state.training !== true && !(state.turn?.winds.some((x) => x.monsterId === m.id) === true) && (def.named !== undefined || (def.boss === true && m.kind !== 'stalker'))) {
      text(ctx, def.named !== undefined ? '네임드' : '보스', cx, cy - ts * 1.02, 10, def.named !== undefined ? '#ffb0e8' : '#ffd24a', 'center', true);
    }
    if (state.turn !== undefined) drawTurnMonsterInfo(ctx, state, m, cx, cy, mr, info.realMs);
    else if (regroup) {
      // 후퇴로 떼어 낸 상대: 재정비 중에는 쫓아오지도, 다시 싸우지도 않는다
      text(ctx, `재정비 ${Math.ceil((m.regroup * TICK_MS) / 1000)}`, cx, cy - ts * 0.98, 11, '#7fd8ff', 'center', true);
    } else if (m.active) drawBar(ctx, cx - ts * 0.35, cy + mr + 2, ts * 0.7, m.moveGauge / GAUGE_MAX, '#ff5a5a');
  }

  // 파티원 (쓰러지면 해골 + 남은 시간·살리는 진행 고리)
  for (const m of mateViews(state)) {
    if (m.gone || m.phase === 'escaped' || m.phase === 'dead') continue;
    drawMate(ctx, m, m.x * ts - camX + ts / 2, m.y * ts - camY + ts / 2, info.realMs, visAt(m.x, m.y), ts);
  }

  // 플레이어
  const cls = CLASSES[hero.classId];
  const lg = heroLunge(state, info.realMs);
  const px = hvx - camX + ts / 2 + lg.x * ts;
  const py = hvy - camY + ts / 2 + lg.y * ts;
  if (info.spectating !== true) trackFacing(hero.x, hero.y);
  if (state.phase === 'downed') {
    drawSkull(ctx, px, py, ts * 0.42, cls.color);
  } else {
    // 달리기: 뒤로 바람 줄기 + 금빛 테 · 숨참: 주황 맥박 + 땀방울
    if (hero.sprint && !hero.winded) drawSpeedLines(ctx, px, py, info.realMs, ts);
    const pr = ts * 0.44;
    const pRing = hero.sprint && !hero.winded ? '#f6d26a' : '#f4ecd8';
    if (!drawHeroToken(ctx, px, py, pr, hero.classId, pRing, 2.2, hero.adv?.portrait)) {
      ctx.beginPath();
      ctx.arc(px, py, ts * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = cls.color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      text(ctx, cls.short, px, py - 8, 13, '#ffffff', 'center', true);
    }
    // 스테미너 고리 (가득 차 있고 걷는 중이면 숨긴다)
    const st = hero.stamina / hero.derived.staminaMax;
    if (state.turn === undefined && (hero.sprint || st < 0.999)) {
      ctx.save();
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.beginPath();
      ctx.arc(px, py, ts * 0.54, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = hero.winded ? `rgba(255,140,60,${0.6 + 0.4 * Math.sin(info.realMs / 120)})` : hero.sprint ? '#f6d26a' : 'rgba(246,210,106,0.55)';
      ctx.beginPath();
      ctx.arc(px, py, ts * 0.54, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * st);
      ctx.stroke();
      ctx.restore();
    }
    if (hero.winded) drawSweat(ctx, px, py, info.realMs, ts);
    if (state.turn !== undefined) drawBar(ctx, px - ts * 0.42, py + pr + 4, ts * 0.84, hero.hp / hero.maxHp, '#6fd07a', 4);
    else drawBar(ctx, px - ts * 0.35, py + pr + 4, ts * 0.7, hero.moveGauge / GAUGE_MAX, '#5aa0ff', 3);
  }

  // 저주의 안개 (원형 자기장): 원 바깥은 보랏빛 안개, 다음 안전 구역은 점선 원
  const fog = state.fog;
  if (fog !== undefined && state.rival === null) {
    const fcx = (fog.cx + 0.5) * ts - camX;
    const fcy = (fog.cy + 0.5) * ts - camY;
    const fr = (fog.radius10 / 10) * ts;
    const tr = (fog.target10 / 10) * ts;
    const pulse = 0.65 + 0.3 * Math.sin(info.realMs / 200);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    if (fr > 0) ctx.arc(fcx, fcy, fr, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(92,16,76,0.44)';
    ctx.fill('evenodd');
    if (fr > 0) {
      ctx.beginPath();
      ctx.arc(fcx, fcy, fr, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(224,110,255,${pulse})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    if (tr > 0 && fog.target10 < fog.radius10) {
      ctx.beginPath();
      ctx.arc(fcx, fcy, tr, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,226,145,0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (isInFog(state, hero.x, hero.y)) {
      const fv = getFogVigTex();
      if (fv !== null) {
        ctx.save();
        ctx.globalAlpha = 0.25 + 0.15 * Math.sin(info.realMs / 150);
        ctx.drawImage(fv, 0, 0, w, h);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // 횃불빛: 플레이어 둘레는 따뜻하게, 화면 가장자리는 어둡게 (화면 크기·줌 불변 시 그라디언트 캐시)
  if (torchGradCache === null || torchGradCache.ctx !== ctx || torchGradCache.w !== w || torchGradCache.h !== h || torchGradCache.px !== px || torchGradCache.py !== py || torchGradCache.ts !== ts) {
    const grad = ctx.createRadialGradient(px, py, ts * 1.5, px, py, Math.max(w, h) * 0.65);
    grad.addColorStop(0, 'rgba(255,170,80,0.06)');
    grad.addColorStop(0.45, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.55)');
    torchGradCache = { ctx, w, h, px, py, ts, grad };
  }
  ctx.fillStyle = torchGradCache.grad;
  ctx.fillRect(0, 0, w, h);

  drawTurnFloats(ctx, state, info.realMs);
  return { camX, camY, ts };
}

export function drawExplore(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, info: ExploreInfo): void {
  ctx.fillStyle = '#080605';
  ctx.fillRect(0, 0, w, h);
  const hero = state.hero;
  const fps = state.turn !== undefined && info.spectating !== true;
  let cam = { camX: 0, camY: 0, ts: 1 };
  if (fps) drawFps(ctx, w, h, state, info.realMs, currentTravelPath(), selectedMonster(state)?.id ?? -1);
  else cam = drawMapWorld(ctx, w, h, state, info);
  // 상태는 글 대신 얼굴로: 체력이 줄수록 피범벅이 되는 얼굴 + 체력·스테미너 막대 + 상태 줄 + 파티원
  if (!fps) drawOffscreenMatePointers(ctx, w, h, state, cam.camX, cam.camY, cam.ts, info.realMs);
  else if (state.training !== true || !UI.touch) drawRadar(ctx, w, h, state);
  drawHeroHud(ctx, state, info);
  const rowEnd = drawStatusRow(ctx, w, state);
  drawMatesHud(ctx, state, info, rowEnd);
  drawDownedMateAlert(ctx, w, state, info.realMs);
  if (state.phase === 'downed') drawDownedOverlay(ctx, w, h, state, info);

  const badgeW = UI.compact ? Math.min(260, w * 0.34) : 300;
  const badge = { x: w / 2 - badgeW / 2 + (UI.compact ? 40 : 0), y: 10, w: badgeW, h: 30 };
  const duel = state.duel !== undefined;
  // 안내 칸이 뜨는 동안에는 이 자리를 내준다
  const cover = fps ? noticeCover() : 0;
  ctx.save();
  ctx.globalAlpha = 1 - cover;
  if (state.training !== true && !duel && cover < 1) drawPhaseBadge(ctx, badge, 14, state, info.realMs);
  ctx.restore();
  const job = contractText(state);
  const bossNear = state.monsters.some((m) => m.alive && m.active && isRealBoss(m) && isVisible(state, m.x, m.y));
  if (job !== '' && !bossNear) txt(ctx, fit(ctx, job, badge.w + 60, 12, true), badge.x + badge.w / 2, badge.y + badge.h + 11, 12, contractMet(state) && state.run?.contract !== 'swift' ? '#a8f0b0' : '#ffe2a0', { align: 'center', bold: true, shadow: true, baseline: 'middle' });
  const aim = goalText(state);
  if (aim !== '' && !bossNear) txt(ctx, fit(ctx, aim, badge.w + 60, 12, true), badge.x + badge.w / 2, badge.y + badge.h + (job !== '' ? 26 : 11), 12, state.goal?.done === true ? '#a8f0b0' : '#8ff0c8', { align: 'center', bold: true, shadow: true, baseline: 'middle' });
  drawTurnBoss(ctx, w, state);
  // 열린 탈출구가 있으면 배지 옆에 초록 표시 (위치는 지도에서 대략)
  // 숨은 고정 탈출구는 세지 않는다 (직접 찾아야 한다)
  const open = state.exits.filter((e) => e.open && !e.fixed).length;
  if (open > 0 && cover < 1) {
    const pill = { x: badge.x + badge.w + 6, y: badge.y, w: 92, h: badge.h };
    ctx.save();
    ctx.globalAlpha = 1 - cover;
    ctx.fillStyle = `rgba(36,92,48,${0.78 + 0.18 * Math.sin(info.realMs / 300)})`;
    roundRect(ctx, pill.x, pill.y, pill.w, pill.h, 6);
    ctx.fill();
    ctx.strokeStyle = '#8fd06a';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    txt(ctx, fit(ctx, `탈출구 ${open}`, pill.w - 10, 13, true, false, pill.h - 10), pill.x + pill.w / 2, pill.y + pill.h / 2 + 1, 13, '#e0ffd0', { align: 'center', bold: true, baseline: 'middle', maxPx: pill.h - 10 });
    ctx.restore();
  }
  const L = exploreLayout(w, h);
  if (info.spectating === true) {
    // 관전 중에는 조작 버튼이 없다
  } else if (L.dpad !== null && L.potion !== null && L.swap !== null) {
    drawDPad(ctx, L.dpad, info.padDir, fps);
    if (!duel) thumbButton(ctx, L.map, '지도', '');
    if (!duel) thumbButton(ctx, L.bag, '가방', `${usedCells(state.bag)}/${bagCapacity(state)}`);
    if (!duel) thumbButton(ctx, L.potion, '물약', `${bagCount(state, 'potion')}개`, bagCount(state, 'potion') > 0 ? 'ok' : 'normal', bagCount(state, 'potion') === 0);
    thumbButton(ctx, L.swap, '⇄ 교체', WEAPONS[hero.weapons[hero.weaponIdx === 0 ? 1 : 0]].name);
    if (L.sprint !== null) drawSprintToggle(ctx, L.sprint, hero.sprint, hero.winded, hero.stamina / hero.derived.staminaMax);
  } else if (L.hotbar !== null && !duel) {
    drawHotbar(ctx, L.hotbar, state, info.realMs);
  }
  if (state.turn !== undefined && info.spectating !== true) {
    drawTurnButtons(ctx, L.turn, state);
    drawTurnLog(ctx, w, h, state, info.realMs, rowEnd + 6 + mateViews(state).length * (UI.compact ? 40 : 44), L.dpad === null ? h : Math.min(L.dpad.area.y, L.dpad.turnL.y) - 4);
    drawMonsterInfo(ctx, w, h, state);
  }
  // 마법사 스크롤북: 장비칸 위에 주문 쿨타임 줄
  if (hero.classId === 'mage' && info.spectating !== true) {
    const far = radarRect(w, h, state.training === true);
    if (state.turn !== undefined && L.hotbar !== null) drawSpellStrip(ctx, state, L.hotbar.box.x + L.hotbar.box.w, L.hotbar.box.y - 30, 32, 'right');
    else if (state.turn !== undefined) drawSpellStrip(ctx, state, far.x - 8, Math.min(L.turn.wait.y, L.turn.kick.y) - 8, 26, 'right');
    else if (L.hotbar !== null) drawSpellStrip(ctx, state, L.hotbar.main.x, L.hotbar.box.y - 6, Math.round(30 * L.hotbar.s + 4), 'left');
    else if (L.swap !== null) drawSpellStrip(ctx, state, L.swap.x + L.swap.w, L.interact.y - 8, 30, 'right');
  }
  // 발밑 상자·시체·이벤트 상호작용 버튼 (QA 7차: 밟을 때 자동 열림 대신 직접 상호작용)
  const target = !duel && info.spectating !== true && !fpsOpening() && openSite(state) === null && openGoblinShop(state) === null ? interactTarget(state) : null;
  if (target !== null) {
    const front = target.kind === 'revive' || target.kind === 'torch' || target.kind === 'brazier' || target.kind === 'oil' || target.kind === 'device';
    const label = front ? `${target.label}${UI.touch ? '' : ' (F)'}` : UI.touch ? `상호작용 · ${target.label}` : `상호작용: ${target.label} (F)`;
    button(ctx, L.interact, label, { kind: 'primary', size: UI.touch ? 15 : 13, title: true });
  }
  if (info.spectating !== true) {
    noteWeaponSwap(state, info.realMs);
    drawSwapFlash(ctx, w, L.hotbar !== null ? L.hotbar.box.y - 76 : L.swap !== null ? L.swap.y - (L.map.h + 30) : h - 120, state, info.realMs);
    drawPartyTurn(ctx, w, h, state, info);
  }

  // 탈출 충전
  if (state.extract !== null) {
    const bw = Math.min(420, w * 0.6);
    const by = h * 0.68;
    panel(ctx, { x: w / 2 - bw / 2 - 12, y: by - 32, w: bw + 24, h: 60 }, { accent: 'rgba(185,160,255,0.8)' });
    const need = extractTicks(hero);
    text(ctx, `탈출까지 ${Math.ceil((need - state.extract.progress) / TURN_TICKS)}턴 · 이 자리에서 대기`, w / 2, by - 24, 14, T.arcane, 'center', true);
    meter(ctx, w / 2 - bw / 2, by, bw, 12, state.extract.progress / need, '#9a7aff');
  }

  if (duel && !UI.touch) text(ctx, 'W A S D 걷기 · Space 공격 · C 막기 · V 차기 · 3 4 5 스킬 · R 무기 교체 · 스킬 키를 누르고 있으면 맞는 칸이 보인다', w / 2, h - 26, 12, T.textDim, 'center');
  else if (!UI.touch && L.hotbar !== null && info.spectating !== true && showsKeys(state)) {
    // 처음 몇 턴만: 뒤의 손과 바닥 위에서도 읽히게 어두운 띠를 깐다
    const line = fit(ctx, 'W A S D 걷기 · Q E 돌기 · Space 공격 · C 막기 · V 차기 · 3 4 5 스킬 · F 상호작용 · G 자동 탐험', w - 60, 12, false, false, 13);
    ctx.font = font(12, false, false, 13);
    const tw = ctx.measureText(line).width + 28;
    const y = L.hotbar.box.y - 27;
    ctx.fillStyle = 'rgba(8,6,4,0.66)';
    roundRect(ctx, w / 2 - tw / 2, y, tw, 22, 11);
    ctx.fill();
    txt(ctx, line, w / 2, y + 11.5, 12, 'rgba(240,228,198,0.86)', { align: 'center', baseline: 'middle', maxPx: 13 });
  }
}

/** PC 조작 안내 한 줄은 들어온 뒤 처음 몇 턴만 보인다 (그 뒤로는 단추에 적힌 키로 충분하다) */
const showsKeys = (state: GameState): boolean => (state.turn?.n ?? 99) < 12;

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
  /** 게스트 레벨 상한(Lv 5) 도달 여부 */
  guestCapped?: boolean;
  /** 이번 판에 이룬 업적과 도감 새 기록 (없으면 빈 글) */
  news?: string;
}

/** 업적과 도감 소식 한 줄의 높이 */
const newsH = (xp: RunXpView): number => (xp.news !== undefined && xp.news !== '' ? fontPx(13, 16) + 8 : 0);

/** 결과 화면 패널 크기 (그리기와 누르기가 같은 계산을 쓴다) */
function endPanel(
  w: number,
  h: number,
  state: GameState,
  xp: RunXpView | null | undefined,
  signedIn = true,
): { r: Rect; ph: number; xpH: number; guestH: number; loginBtn: Rect | null; shown: number; itemLh: number } {
  const bagRaw = state.bag.map((e) => e.item).filter((it) => it.baseId !== 'goldPouch' && it.baseId !== 'dungeonGold');
  const vp = settleVoidPouchesOnEnd(bagRaw, state.phase !== 'dead');
  const hasVoidLine = vp.preserved.length > 0 || (state.phase !== 'dead' && vp.keptPouches > 0);
  const bag = state.phase === 'dead' ? bagRaw.filter((it) => !hasSealedItem(it)).length : bagRaw.length;
  const itemLh = fontPx(13, 16) + 7;
  const hasXpSub = xp !== undefined && xp !== null && (xp.unlocked.length > 0 || xp.guestCapped === true);
  const xpH = xp !== undefined && xp !== null ? (hasXpSub ? fontPx(14, 17) + fontPx(12, 15) + 16 : fontPx(14, 17) + 10) + newsH(xp) : 0;
  const guestH = signedIn ? 0 : UI.compact ? 64 : 68;
  const maxPh = Math.max(240, h - 24);
  const pw = Math.min(500, w - 20);
  const headH = hasVoidLine ? 158 : 136;
  const footH = 42;
  const cap = Math.max(0, Math.floor((maxPh - headH - footH - xpH - guestH - 20) / itemLh));
  const shown = Math.min(bag, Math.min(h < 480 ? 3 : 7, cap));
  const ph = Math.min(maxPh, headH + shown * itemLh + (bag > shown ? 20 : 0) + xpH + guestH + footH);
  const r: Rect = { x: (w - pw) / 2, y: Math.max(10, (h - ph) / 2), w: pw, h: ph };
  let loginBtn: Rect | null = null;
  if (!signedIn) {
    const footY = r.y + ph - fontPx(13, 16) - 12;
    const bh = UI.compact ? Math.max(32, MIN_TOUCH - 8) : 34;
    const bw = Math.min(pw - 40, 270);
    loginBtn = { x: r.x + (pw - bw) / 2, y: footY - bh - 8, w: bw, h: bh };
  }
  return { r, ph, xpH, guestH, loginBtn, shown, itemLh };
}

/** 비로그인 게스트 결과 화면의 'Google 로그인으로 기록 백업' 버튼 클릭 판정 */
export function hitEndLogin(w: number, h: number, state: GameState, xp: RunXpView | null | undefined, signedIn: boolean, x: number, y: number): boolean {
  if (signedIn) return false;
  const P = endPanel(w, h, state, xp, false);
  return P.loginBtn !== null && inRect(P.loginBtn, x, y);
}

/** 결과 화면: 탈출·사망 요약과 이번 판 경험치 */
export function drawEndOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, footer?: string, xp?: RunXpView | null, signedIn = true): void {
  const dead = state.phase === 'dead';
  const farmedGold = pouchGold(state);
  const bagRaw = state.bag.map((e) => e.item).filter((it) => it.baseId !== 'goldPouch' && it.baseId !== 'dungeonGold');
  const vp = settleVoidPouchesOnEnd(bagRaw, !dead);
  const bag = dead ? bagRaw.filter((it) => !hasSealedItem(it)) : bagRaw;
  const pocket = state.pocket.map((e) => e.item);
  const equipped = EQUIP_SLOTS.filter((s) => s !== 'pouch').map((s) => state.equipment[s]).filter((it): it is Item => it !== null);
  const P = endPanel(w, h, state, xp, signedIn);
  const shown = bag.slice(0, P.shown);
  const xpH = P.xpH;
  const ph = P.ph;
  const r = P.r;
  ctx.fillStyle = dead ? 'rgba(40,4,2,0.55)' : 'rgba(8,4,20,0.5)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, r, { accent: dead ? '#d0402a' : '#9a7aff', glow: true, tone: 'raised' });
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
  ctx.clip();
  const maxW = r.w - 24;
  txt(ctx, dead ? '사망' : '탈출 성공', w / 2, r.y + 12, 28, dead ? '#ff7a6a' : '#c4b0ff', { align: 'center', bold: true, title: true, shadow: true, maxPx: 32 });
  text(ctx, fit(ctx, state.endReason, maxW, 13, false, false, 16), w / 2, r.y + 52, 13, T.textSub, 'center', false, 16);
  const goldNote = farmedGold > 0 ? (dead ? ` · 금화 ${farmedGold}G 소실` : ` · 획득 금화 +${farmedGold}G`) : '';
  const head = dead
    ? `잃은 것: 착용 장비 ${state.hero.lost?.gear ?? equipped.length}개 + 가방 ${state.hero.lost?.bag ?? bag.length}개 (가치 ${state.hero.lost?.value ?? valueOf(bag) + valueOf(equipped)})${goldNote}`
    : `창고로: 가방 ${bag.length}개 (가치 ${valueOf(bag)})${goldNote} · 착용 장비 유지`;
  text(ctx, fit(ctx, head, maxW, 14, true, false, 16), w / 2, r.y + 76, 14, dead ? '#ffb6a2' : '#e8dcff', 'center', true, 16);
  if (pocket.length > 0) text(ctx, fit(ctx, `지킨 것: ${pocket.length}개 (가치 ${valueOf(pocket)})`, maxW, 13, true, false, 15), w / 2, r.y + 100, 13, T.arcane, 'center', true, 15);
  const hasVoidLine = vp.preserved.length > 0 || (!dead && vp.keptPouches > 0);
  if (hasVoidLine) {
    const vNames = vp.preserved.map((it) => itemTitle(it)).join(', ');
    const vLine = dead
      ? `공허 주머니 소멸 · 창고 보존 ${vp.preserved.length}개 (${vNames})`
      : vp.preserved.length > 0
        ? `공허 주머니: 봉인 ${vp.preserved.length}개 창고 보관 · 주머니 ${vp.keptPouches}개 유지`
        : `공허 주머니 ${vp.keptPouches}개 유지 (창고 보관)`;
    text(ctx, fit(ctx, vLine, maxW, 12.5, true, false, 15), w / 2, r.y + 122, 12.5, '#dfb8ff', 'center', true, 15);
  }
  const listTop = r.y + (hasVoidLine ? 148 : 126);
  shown.forEach((it, i) => {
    ctx.save();
    if (dead) ctx.globalAlpha = 0.45;
    text(ctx, fit(ctx, itemTitle(it), maxW, 13, true, false, 16), w / 2, listTop + i * P.itemLh, 13, RARITY_COLOR[it.rarity], 'center', true, 16);
    ctx.restore();
  });
  if (bag.length > shown.length) text(ctx, `외 ${bag.length - shown.length}개`, w / 2, listTop + shown.length * P.itemLh, 12, T.textDim, 'center', false, 14);
  const footY = r.y + ph - fontPx(13, 16) - 12;
  if (xp !== undefined && xp !== null) {
    const nh = newsH(xp);
    if (nh > 0) text(ctx, fit(ctx, xp.news ?? '', maxW, 13, true, false, 16), w / 2, footY - P.guestH - xpH - 6, 13, '#e8c0ff', 'center', true, 16);
    const xy = footY - P.guestH - xpH - 6 + nh;
    const tags = [dead ? '사망: 절반' : '탈출 +20%'];
    if (xp.boosted) tags.push('일일 보너스 +50%');
    const total = xp.gained;
    const line = `경험치 +${total} (${tags.join(' · ')}) · ${state.hero.adv?.name ?? CLASSES[state.hero.classId].name} Lv ${xp.level}${xp.leveledUp ? ' 레벨 업!' : ''}`;
    text(ctx, fit(ctx, line, maxW, 14, true, false, 17), w / 2, xy, 14, xp.leveledUp ? '#ffe27a' : T.goldHi, 'center', true, 17);
    if (xp.guestCapped === true) {
      text(ctx, fit(ctx, `[잠금] 게스트 상한 Lv ${GUEST_MAX_LEVEL} 도달 · Google 로그인 시 Lv 30 해제`, maxW, 12, true, false, 15), w / 2, xy + fontPx(14, 17) + 5, 12, '#ffd27a', 'center', true, 15);
    } else if (xp.unlocked.length > 0) {
      text(ctx, fit(ctx, `새로 열림: ${xp.unlocked.join(' · ')}`, maxW, 12, true, false, 15), w / 2, xy + fontPx(14, 17) + 5, 12, '#bdf0a0', 'center', true, 15);
    }
  }
  if (!signedIn && P.loginBtn !== null) {
    const warnY = P.loginBtn.y - fontPx(11.5, 14) - 6;
    text(ctx, fit(ctx, GUEST_END_BANNER, maxW, 11.5, true, false, 14), w / 2, warnY, 11.5, '#ffb8a0', 'center', true, 14);
    button(ctx, P.loginBtn, 'G Google 로그인으로 기록 영구 백업', { kind: 'primary', size: 12.5, title: true });
  }
  text(ctx, fit(ctx, footer ?? (UI.touch ? '화면을 누르면 로비로' : 'R 또는 클릭: 로비로'), maxW, 13, true, false, 16), w / 2, footY, 13, T.goldHi, 'center', true, 16);
  ctx.restore();
}
