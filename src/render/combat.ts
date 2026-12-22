// 전투 화면 (배경 위 중앙에 상대를 크게, 둘레에 정보와 버튼을 배치한다).
// 행동 게이지가 차면 행동 버튼 4개가 빛나고 플레이어가 고른다. 맞고 때릴 때마다 피해 숫자·번쩍임·흔들림·기술 이름을 띄운다.
import { drawCardHand } from './cardHand';
import { drawFxLoop, type FxName } from './fxSprites';
import { GOLEM_REGEN_BREAK_NEED, GOLEM_REGEN_TICKS, MALOK_ARMOR_MAX, MALOK_HELLFIRE_MAX, VLAD_BLOOD_MAX } from '../sim/boss';
import { defOf } from '../sim/monsters';
import { activeCheck, beatTimesMs, windowsFor } from '../judge';
import { BACKSTEP_CD_TICKS, GAUGE_MAX, GROGGY_SLASH_POWER_PCT, RANGER_AIM_MAX_PCT, TICK_MS } from '../sim/constants';
import { canEmergencyBackstep, currentWeapon, effectiveCd, equippedClassSkill, effectiveGuard, heroActionInfo, heroReady, isCheckPausing, isPatternImminent, nextMonsterIntent, rangedDistPct, retreatChance, type EnemyIntent } from '../sim/combat';
import { CLASSES, DEBUFF_COLOR, DEBUFF_LABEL, TIER_COLOR, WEAPONS, type CheckType, type ClassId, type DebuffKind, type DungeonTheme, type Grade, type MonsterKind } from '../sim/data';
import { ITEM_BASES } from '../sim/items';
import { bagCount, rangerMissingBow } from '../sim/inventory';
import type { Check, CombatFx, Debuff, Encounter, GameState, Hero, HeroAction, Monster } from '../sim/types';
import { combatLayout, FONT, fontPx, UI, type CombatLayout, type Rect } from './layout';
import { drawMonsterArt } from './monsterArt';
import { hasMonsterPose, type MonsterPose } from './monsterImages';
import { isInFog } from '../sim/phases';
import { drawPhaseBadge } from './overlays';
import { drawItemIcon } from './itemImages';
import { drawFaceFrame, drawHeroFace } from './portrait';
import { drawSkillIcon } from './skillIcons';
import { getHitZoom, getScreenShake } from './slash';
import { drawRangedEvadeOverlay, isRangedDefense, type RangedDodgeState } from './rangedDefense';
import { drawRangerInterceptOverlay, isRangerPatternDefense, type RangerInterceptState } from './rangerDefense';
import { drawMeleeAttackOverlay, resolveMeleeAttackAction, type MeleeAttackState } from './meleeAttack';
import { drawMeleeDefenseOverlay, isMeleePatternDefense, type MeleeDefenseState } from './meleeDefense';
import { drawTrainingDummy } from './tutorial';
import { drawSpellCircle, resolveSpellAction, SPELL_RUNE_GLYPH, type SpellGuideView } from './spellCircle';
import { fit, meter, pressFx, roundRect, wrap } from './theme';
import { drawSpellStrip } from './scrollbook';

/** 마법사 주문 쿨타임 줄 자리: 오른쪽 장비(무기 교체·물약) 칸 바로 위 */
function combatSpellStrip(L: CombatLayout): { right: number; bottom: number; size: number } {
  const top = UI.compact ? Math.min(L.potion.y, L.axe.y) : L.retreat.y;
  return { right: L.swap.x + L.swap.w, bottom: top - 6 * L.s, size: UI.compact ? 24 : Math.round(Math.max(24, Math.min(32, L.retreat.h * 0.8))) };
}

export interface Popup {
  text: string;
  sub: string;
  color: string;
  born: number;
  until: number;
}

export interface CombatFeedEntry {
  id: number;
  icon: string;
  actor: string;
  text: string;
  color: string;
  born: number;
}

export interface CombatBanner {
  text: string;
  color: string;
  born: number;
  until: number;
}

export interface CombatView {
  /** sim 기준 현재 시각(ms, 틱 사이 보간 포함) */
  simMs: number;
  /** 실제 시각(ms) */
  realMs: number;
  popups: readonly Popup[];
  /** 연속 터치에서 지금까지 판정된 박자 */
  beatGrades: readonly Grade[];
  /** 최근 전투 연출 (born: 실제 시각 ms) */
  fx: readonly FxView[];
  /** 방금 누른 행동 버튼 (눌림 효과) */
  pressed: { index: number; at: number } | null;
  /** 전사 승리의 일격 차징 진행률 (0~1, 누르고 있는 동안) */
  warriorCharge?: number;
  /** 전사 승리의 일격 차징 중 현재 포인터 좌표 (원 중심→포인터 가이드 선용) */
  warriorChargePos?: { x: number; y: number } | null;
  /** 미니 전투 행동 피드 (C안 · 왼쪽 3~4줄) */
  feed?: readonly CombatFeedEntry[];
  /** 중앙 레인 위 "방금 결과" 1.2초 배너 (D안) */
  banner?: CombatBanner | null;
  /** 히트스톱 적용 시각(ms · 리듬 판정 시계와 분리) */
  fxMs?: number;
  /** v2.0 활 시위 당기기 (at: 시작 시각, x0·y0: 누른 곳, x·y: 지금) */
  rangerPull?: { at: number; x0: number; y0: number; x: number; y: number } | null;
  /** 마법사 마법진 가이드·획 상태 */
  spellGuide?: SpellGuideView | null;
  /** 중앙 원 → 목표 원 슬링 패링 드래그 좌표 (armed: 조기 투입 대기 중) */
  parryDrag?: { x: number; y: number; armed?: boolean } | null;
  /** 연속 공격 진자 왕복 흘려내기 현재 수평 오프셋(-1..1) */
  pendulumOffset?: number;
  /** 원거리 무기 전용 위험 구역 회피 상태 (마법사 고속 회피) */
  rangedDodge?: RangedDodgeState | null;
  /** 레인저 전용 순수 패턴 수행 요격 상태 (리듬게임 완전 삭제) */
  rangerIntercept?: RangerInterceptState | null;
  /** 근거리 3직업 전용 공격 기믹 상태 (전사 검기 링 · 바바리안 차지 스위트스팟 · 도적 급소 2탭) */
  meleeAttack?: MeleeAttackState | null;
  /** 근거리 3직업 전용 공격 기믹 선택 행동 */
  meleeAttackAction?: HeroAction | null;
  /** 근거리 3직업 전용 수행형 방어 상태 (전사 방패 박스 · 바바리안 가로베기 · 도적 그림자 스텝) */
  meleeDefense?: MeleeDefenseState | null;
  /** 실전 던전 노-윈도우 방어 모드 (true: 어두운 창 제거·넓은 영역 전개 · false: 튜토리얼/훈련장 기존 창 유지) */
  defenseWindowless?: boolean;
}

export type FxView = CombatFx & { born: number };

/**
 * 행동 버튼 순서 (layout.actions와 같은 순서): 기본 공격 · 직업 스킬 1 · 무기 스킬 · 직업 스킬 2.
 * 전 직업 공통 다가가기/물러나기가 별도 버튼으로 분리되어 4칸 모두 온전히 사용한다.
 */
export function actionOrder(_h?: Hero): readonly HeroAction[] {
  return ['basic', 'classSkill', 'weaponSkill', 'classSkill2'];
}
const ACTION_KEY = ['Q', 'W', 'E', 'F'];
const TAG: Record<HeroAction, string> = {
  basic: '공격',
  classSkill: '직업 1',
  classSkill2: '직업 2',
  weaponSkill: '무기',
  approach: '이동',
  retreatStep: '이동',
  move: '이동',
};

/** 연출이 화면에 남는 시간(ms) */
export const FX_LIFE_MS = 1000;

export const GRADE_COLOR: Record<Grade, string> = { perfect: '#ffd24a', great: '#7ee07a', good: '#5aa0ff', bad: '#b08ae0', miss: '#ff5a5a' };

const TYPE_COLOR: Record<CheckType, string> = {
  swap: '#5aa0ff',
  swipe: '#5fd1c7',
  multi: '#ff9a4a',
  parry: '#ffd24a',
  support: '#d0d0d0',
};

const DIST_LABEL = ['근접', '중거리', '원거리'];

/** 상태 이상 → 몸에 붙는 반복 이펙트 */
const DEBUFF_FX: Partial<Record<DebuffKind, FxName>> = {
  bleed: 'fx_bleed',
  poison: 'fx_poison',
  burn: 'fx_burn',
  slow: 'fx_slow',
  weaken: 'fx_weak',
  pain: 'fx_weak',
};

export function drawCombat(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, view: CombatView): void {
  const enc = state.encounter;
  if (enc === null) return;
  const L = combatLayout(w, h);
  const now = view.realMs;
  const fxNow = view.fxMs ?? now;
  const lastEnemyHit = latest(view.fx, (f) => f.target === 'enemy' && f.kind !== 'cast');
  const lastHeroHit = latest(view.fx, (f) => f.target === 'hero' && f.kind === 'hit');
  const vDist = visualDistance(state, enc, now);
  const shake = getScreenShake(now);
  const zoom = getHitZoom(now);
  ctx.save();
  if (zoom > 1.0005) {
    ctx.translate(w * 0.5, h * 0.44);
    ctx.scale(zoom, zoom);
    ctx.translate(-w * 0.5, -h * 0.44);
  }
  if (shake.x !== 0 || shake.y !== 0) ctx.translate(shake.x, shake.y);
  drawBackground(ctx, w, h, L, state, enc, vDist, now);
  drawEnemies(ctx, L, h, state, enc, view, lastEnemyHit === null ? 9999 : Math.max(0, fxNow - lastEnemyHit.born), lastEnemyHit?.kind ?? 'hit', fxNow, vDist);
  const leaderMon = state.monsters[enc.leaderId];
  const ld = defOf(state, leaderMon);
  const boss = ld.boss === true || ld.named !== undefined;
  if (boss) drawTopBar(ctx, L, state, enc, view.realMs);
  if (leaderMon.boss?.raid !== undefined && leaderMon.boss.raid.allies.length > 1) {
    drawBossRaidPanel(ctx, L, state, leaderMon, view.realMs);
  }
  const pad = 12 * L.s;
  if (state.rival === null) {
    drawPhaseBadge(ctx, { x: pad, y: L.topBar.y, w: L.topBar.x - pad * 2, h: 30 * L.s }, 12 * L.s, state, view.realMs);
    if (isInFog(state, state.hero.x, state.hero.y)) {
      const fy = L.topBar.y + 34 * L.s;
      const bw = L.topBar.x - pad * 2;
      const bh = 20 * L.s;
      const pulse = 0.65 + 0.3 * Math.sin(view.realMs / 140);
      ctx.save();
      ctx.fillStyle = `rgba(110,20,96,${pulse})`;
      roundRect(ctx, pad, fy, bw, bh, 4);
      ctx.fill();
      ctx.strokeStyle = '#e87aff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
      text(ctx, fit(ctx, '저주의 안개 속 · 지속 피해 중', bw - 8, 10.5 * L.s, true, false, 13), pad + bw / 2, fy + bh / 2, 10.5 * L.s, '#ffd6ff', 'center', true, 'middle', 13);
    }
  }
  drawCombatFeed(ctx, L, state, view);
  if (state.cards === undefined) drawDistance(ctx, L, state, enc, view);
  const heroAge = lastHeroHit === null ? 9999 : Math.max(0, fxNow - lastHeroHit.born);
  ctx.save();
  if (heroAge < 280) {
    const ht = 1 - heroAge / 280;
    ctx.translate(Math.sin(heroAge / 14) * 11 * ht, Math.cos(heroAge / 19) * 4 * ht);
  }
  drawPortrait(ctx, L, state, view);
  ctx.restore();
  if (state.cards !== undefined) drawCardHand(ctx, w, h, state, view.realMs);
  else drawActions(ctx, L, state, enc, view);
  drawButtons(ctx, L, state, enc, view);
  drawCastFx(ctx, L, w, h, enc, view);
  drawShieldFx(ctx, L, h, enc, view);
  drawGroggyOverlay(ctx, L, w, h, state, enc, view);
  drawRangerAimOverlay(ctx, L, w, h, state, view);
  drawSpellCircle(ctx, L, w, h, state, now, view.spellGuide ?? null);
  drawMeleeAttackOverlay(ctx, L, w, h, state, view.meleeAttack ?? null, now);
  drawCheckEdge(ctx, w, h, state, view);
  drawTurnCue(ctx, L, w, h, state, enc, view);
  drawCheckOverlay(ctx, L, h, state, enc, view);
  drawResultBanner(ctx, L, state, view);
  drawDamageNumbers(ctx, L, h, enc, view);
  drawPopups(ctx, L, w, leaderMon, view, state.hero.classId === 'mage' ? combatSpellStrip(L).size + 6 * L.s : 0);
  if (heroAge < 320) drawHurtVignette(ctx, w, h, (1 - heroAge / 320) * 0.45);
  ctx.restore();
}

function latest(list: readonly FxView[], pred: (f: FxView) => boolean): FxView | null {
  for (let i = list.length - 1; i >= 0; i--) if (pred(list[i])) return list[i];
  return null;
}

// ---- 기본 도형 --------------------------------------------------------------

function text(
  ctx: CanvasRenderingContext2D,
  str: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'left',
  bold = false,
  baseline: CanvasTextBaseline = 'top',
  maxPx?: number,
): void {
  ctx.font = `${bold ? 'bold ' : ''}${fontPx(size, maxPx)}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
}

let panelGradCtx: CanvasRenderingContext2D | null = null;
const panelGradCache = new Map<string, CanvasGradient>();

function panelGrad(ctx: CanvasRenderingContext2D, y: number, h: number, alpha: number): CanvasGradient {
  if (panelGradCtx !== ctx) {
    panelGradCtx = ctx;
    panelGradCache.clear();
  }
  const key = `${Math.round(y)}:${Math.round(h)}:${alpha}`;
  let g = panelGradCache.get(key);
  if (g === undefined) {
    g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, `rgba(40,32,24,${alpha})`);
    g.addColorStop(1, `rgba(14,11,8,${alpha})`);
    if (panelGradCache.size >= 48) panelGradCache.clear();
    panelGradCache.set(key, g);
  }
  return g;
}

function panel(ctx: CanvasRenderingContext2D, r: Rect, alpha = 0.6, border = 'rgba(168,131,76,0.45)'): void {
  ctx.save();
  ctx.fillStyle = panelGrad(ctx, r.y, r.h, alpha);
  roundRect(ctx, r.x, r.y, r.w, r.h, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 1;
  roundRect(ctx, r.x - 0.5, r.y - 0.5, r.w + 1, r.h + 1, 4);
  ctx.stroke();
  ctx.strokeStyle = border;
  roundRect(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 4);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,226,170,0.08)';
  ctx.fillRect(r.x + 4, r.y + 1, r.w - 8, 1);
  ctx.restore();
}

function bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, ratio: number, color: string, key?: string): void {
  meter(ctx, x, y, w, h, ratio, color, key);
}

function cdOverlay(ctx: CanvasRenderingContext2D, r: Rect, ratio: number): void {
  if (ratio <= 0) return;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(r.x, r.y, r.w, r.h * Math.min(1, ratio));
}

// ---- 배경과 상대 ------------------------------------------------------------

// ---- 배경 · 3단 원근 바닥 · 부드러운 거리 보간 -------------------------------

let smoothDist = { key: '', from: 1, to: 1, at: -9999 };
const DIST_ANIM_MS = 220;

function visualDistance(state: GameState, enc: Encounter, now: number): { dist: number; dir: number; moving: number } {
  const key = `${state.seed}:${enc.leaderId}`;
  if (smoothDist.key !== key) {
    smoothDist = { key, from: enc.distance, to: enc.distance, at: now - DIST_ANIM_MS };
  } else if (smoothDist.to !== enc.distance) {
    const t0 = Math.min(1, Math.max(0, (now - smoothDist.at) / DIST_ANIM_MS));
    const e0 = 1 - (1 - t0) * (1 - t0) * (1 - t0);
    const cur = smoothDist.from + (smoothDist.to - smoothDist.from) * e0;
    smoothDist = { key, from: cur, to: enc.distance, at: now };
  }
  const t = Math.min(1, Math.max(0, (now - smoothDist.at) / DIST_ANIM_MS));
  const ease = 1 - (1 - t) * (1 - t) * (1 - t);
  const dist = smoothDist.from + (smoothDist.to - smoothDist.from) * ease;
  return { dist, dir: Math.sign(smoothDist.to - smoothDist.from), moving: t < 1 ? 1 - t : 0 };
}

function weaponRangeStatus(h: Hero, dist: number): { tone: 'optimal' | 'penalty' | 'out'; color: string; label: string; mult: number } {
  const w = currentWeapon(h);
  if (w.ranged) {
    const mult = rangedDistPct(h, dist);
    if (mult >= 100) return { tone: 'optimal', color: '#6fe08a', label: `최적 사거리 ${mult}%`, mult };
    if (dist === 1) return { tone: 'penalty', color: '#ff9a52', label: `근접 패널티 ${mult}%`, mult };
    return { tone: 'penalty', color: '#ffd27a', label: `원거리 사격 ${mult}%`, mult };
  }
  if (dist <= w.maxRange) return { tone: 'optimal', color: '#ffd24a', label: '근접 사거리 100%', mult: 100 };
  return { tone: 'out', color: '#b0a283', label: '사거리 밖 · ▲ 다가가기', mult: 0 };
}

let combatBgCache: { w: number; h: number; k: number; cx: number; topY: number; botY: number; theme: DungeonTheme; c: HTMLCanvasElement } | null = null;

function buildCombatBg(w: number, h: number, k: number, cx: number, topY: number, botY: number, theme: DungeonTheme): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.floor(w * k));
  c.height = Math.max(1, Math.floor(h * k));
  const bg = c.getContext('2d');
  if (bg === null) return null;
  bg.scale(k, k);
  const isInferno = theme === 'inferno';
  const g = bg.createRadialGradient(w / 2, h * 0.44, h * 0.05, w / 2, h * 0.44, Math.max(w, h) * 0.78);
  g.addColorStop(0, isInferno ? '#4a1b10' : '#3a2a1c');
  g.addColorStop(1, isInferno ? '#0c0504' : '#080605');
  bg.fillStyle = g;
  bg.fillRect(0, 0, w, h);
  bg.fillStyle = isInferno ? 'rgba(255,112,56,0.045)' : 'rgba(255,255,255,0.03)';
  for (let i = 0; i < 6; i++) bg.fillRect(w * (0.08 + i * 0.17), h * 0.1, w * 0.035, h * 0.6);
  const floorG = bg.createLinearGradient(0, topY, 0, botY);
  floorG.addColorStop(0, isInferno ? 'rgba(20,8,6,0.76)' : 'rgba(12,9,7,0.72)');
  floorG.addColorStop(0.5, isInferno ? 'rgba(42,16,10,0.56)' : 'rgba(24,18,12,0.52)');
  floorG.addColorStop(1, isInferno ? 'rgba(12,5,4,0.82)' : 'rgba(8,6,5,0.78)');
  bg.fillStyle = floorG;
  bg.fillRect(0, topY, w, h - topY);
  bg.strokeStyle = isInferno ? 'rgba(255,112,54,0.13)' : 'rgba(201,160,82,0.08)';
  bg.lineWidth = 1;
  for (const frac of [-0.52, -0.32, -0.14, 0.14, 0.32, 0.52]) {
    bg.beginPath();
    bg.moveTo(cx + w * frac * 0.35, topY);
    bg.lineTo(cx + w * frac * 0.92, botY);
    bg.stroke();
  }
  return c;
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  L: CombatLayout,
  state: GameState,
  enc: Encounter,
  vDist: { dist: number; dir: number; moving: number },
  now: number,
): void {
  const g3 = enemyGeom(L, h, 3).ground;
  const g2 = enemyGeom(L, h, 2).ground;
  const g1 = enemyGeom(L, h, 1).ground;
  const topY = g3 - h * 0.045;
  const botY = Math.min(h, g1 + h * 0.08);
  const cx = L.enemyX;
  const k = Math.min(2, Math.max(1, ctx.getTransform().a || 1));
  const theme: DungeonTheme = state.dungeonTheme ?? 'dungeon';
  if (
    combatBgCache === null ||
    combatBgCache.w !== w ||
    combatBgCache.h !== h ||
    combatBgCache.k !== k ||
    combatBgCache.cx !== cx ||
    combatBgCache.topY !== topY ||
    combatBgCache.botY !== botY ||
    combatBgCache.theme !== theme
  ) {
    const built = buildCombatBg(w, h, k, cx, topY, botY, theme);
    combatBgCache = built === null ? null : { w, h, k, cx, topY, botY, theme, c: built };
  }
  if (combatBgCache !== null) {
    ctx.drawImage(combatBgCache.c, 0, 0, w, h);
  } else {
    ctx.fillStyle = '#18120c';
    ctx.fillRect(0, 0, w, h);
  }

  ctx.save();

  const bands: { d: number; y: number; rx: number; ry: number }[] = [
    { d: 3, y: g3, rx: w * 0.19, ry: h * 0.017 },
    { d: 2, y: g2, rx: w * 0.25, ry: h * 0.022 },
    { d: 1, y: g1, rx: w * 0.32, ry: h * 0.028 },
  ];
  const st = weaponRangeStatus(state.hero, enc.distance);
  const hazDist = (enc.hazardTicks ?? 0) > 0 ? (enc.hazardDist ?? 0) : 0;
  for (const b of bands) {
    const active = enc.distance === b.d;
    const hazard = hazDist === b.d;
    const bst = weaponRangeStatus(state.hero, b.d);
    if (hazard) {
      const hp = 0.55 + 0.45 * Math.sin(now / 130);
      ctx.fillStyle = `rgba(255,74,38,${0.16 + 0.14 * hp})`;
      ctx.beginPath();
      ctx.ellipse(cx, b.y, b.rx, b.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = hazard ? '#ff5a3a' : active ? st.color : bst.tone === 'optimal' ? 'rgba(111,224,138,0.22)' : 'rgba(180,152,108,0.14)';
    ctx.lineWidth = hazard ? 2.4 : active ? 2 : 1;
    if (active && st.tone === 'out' && !hazard) ctx.setLineDash([7, 5]);
    else ctx.setLineDash([]);
    ctx.beginPath();
    ctx.ellipse(cx, b.y, b.rx, b.ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    if (!UI.compact) {
      text(
        ctx,
        hazard ? (state.dungeonTheme === 'inferno' ? `${b.d} 용암!` : `${b.d} 균열!`) : `${b.d} ${DIST_LABEL[b.d - 1]}`,
        cx - b.rx - 10 * L.s,
        b.y,
        10 * L.s,
        hazard ? '#ff7a5a' : active ? st.color : 'rgba(176,162,131,0.45)',
        'right',
        active || hazard,
        'middle',
        12,
      );
    }
  }

  const eg = enemyGeom(L, h, vDist.dist);
  const pulse = 0.72 + 0.28 * Math.sin(now / 220);
  const ringRx = eg.size * 0.44;
  const ringRy = eg.size * 0.095;
  ctx.fillStyle = st.tone === 'optimal' ? 'rgba(111,224,138,0.16)' : st.tone === 'penalty' ? 'rgba(255,168,78,0.15)' : 'rgba(150,140,126,0.12)';
  ctx.beginPath();
  ctx.ellipse(eg.cx, eg.ground, ringRx, ringRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = st.color;
  ctx.globalAlpha = 0.55 * pulse;
  ctx.lineWidth = 2 * L.s;
  if (st.tone === 'out') ctx.setLineDash([6 * L.s, 4 * L.s]);
  ctx.stroke();
  ctx.setLineDash([]);

  if (vDist.moving > 0.05) {
    ctx.globalAlpha = vDist.moving * 0.65;
    ctx.strokeStyle = vDist.dir < 0 ? '#ffd27a' : '#8fd8ff';
    ctx.lineWidth = 2 * L.s;
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      const sx = eg.cx + i * eg.size * 0.14;
      const sy = eg.ground + (Math.abs(i) % 2) * 5 * L.s;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx, sy + (vDist.dir < 0 ? -1 : 1) * 18 * L.s * vDist.moving);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export interface RogueSpotScreen {
  index: number;
  x: number;
  y: number;
  r: number;
  hit: boolean;
}

/** 도적 그로기 약점 원들의 화면 좌표 (그리기와 클릭·터치 판정 공유) */
export function rogueGroggySpots(w: number, h: number, state: GameState): RogueSpotScreen[] {
  const enc = state.encounter;
  if (enc === null || state.hero.classId !== 'rogue') return [];
  const leader = state.monsters[enc.leaderId];
  if (leader === undefined || !leader.alive || leader.groggy <= 0 || leader.groggySpots === undefined) return [];
  const L = combatLayout(w, h);
  const g = enemyGeom(L, h, enc.distance);
  const r = Math.max(UI.touch ? 24 : 20, g.size * 0.135);
  return leader.groggySpots.map((sp, index) => ({
    index,
    x: g.cx + (sp.x / 100) * (g.size * 0.44),
    y: g.ground - g.size * 0.48 + (sp.y / 100) * (g.size * 0.36),
    r,
    hit: sp.hit,
  }));
}

/** 전사 그로기 '승리의 일격' 차징 원의 화면 좌표 및 이탈 발동 반경 (그리기와 판정 공유) */
export function warriorChargeCircle(w: number, h: number, state: GameState): { cx: number; cy: number; r: number; exitR: number; size: number } | null {
  const enc = state.encounter;
  if (enc === null || state.hero.classId !== 'warrior') return null;
  const leader = state.monsters[enc.leaderId];
  if (leader === undefined || !leader.alive || leader.groggy <= 0 || (leader.groggyHitsLeft ?? 0) <= 0) return null;
  const L = combatLayout(w, h);
  const g = enemyGeom(L, h, enc.distance);
  const r = Math.max(UI.touch ? 42 : 36, Math.min(58 * L.s, g.size * 0.23));
  const minCy = L.topBar.y + L.topBar.h + r + 14 * L.s;
  const maxCy = Math.min(L.distance.y, L.lane.y) - r - 14 * L.s;
  const rawCy = g.ground - g.size * 0.48;
  const cy = maxCy > minCy ? Math.max(minCy, Math.min(maxCy, rawCy)) : rawCy;
  return { cx: g.cx, cy, r, exitR: r * 1.12, size: g.size };
}

/** 바바리안 그로기 '두개골 분쇄' 상단→하단 수직 긋기 가이드 좌표 */
export function barbarianCrushZone(w: number, h: number, state: GameState): { cx: number; topY: number; botY: number; size: number } | null {
  const enc = state.encounter;
  if (enc === null || state.hero.classId !== 'barbarian') return null;
  const leader = state.monsters[enc.leaderId];
  if (leader === undefined || !leader.alive || leader.groggy <= 0 || (leader.groggyHitsLeft ?? 0) <= 0) return null;
  const L = combatLayout(w, h);
  const g = enemyGeom(L, h, enc.distance);
  return { cx: g.cx, topY: g.ground - g.size * 0.92, botY: g.ground - g.size * 0.12, size: g.size };
}

export interface RangerSnipeScreen {
  cx: number;
  cy: number;
  targetR: number;
  curR: number;
  outerR: number;
  timingScore: number;
  size: number;
}

export function rangerSnipeRing(w: number, h: number, state: GameState, now: number): RangerSnipeScreen | null {
  const enc = state.encounter;
  if (enc === null || state.hero.classId !== 'ranger' || rangerMissingBow(state)) return null;
  const leader = state.monsters[enc.leaderId];
  if (leader === undefined || !leader.alive || leader.groggy <= 0 || (leader.groggyHitsLeft ?? 0) <= 0) return null;
  const L = combatLayout(w, h);
  const g = enemyGeom(L, h, enc.distance);
  const targetR = Math.max(UI.touch ? 24 : 19, g.size * 0.125);
  const outerR = targetR * 2.75;
  const minR = 2;
  const phase = (now % 1150) / 1150;
  const curR = Math.max(minR, outerR - (outerR - minR) * phase);
  const diff = curR <= targetR ? curR * 0.25 : curR - targetR;
  const timingScore = Math.round(Math.max(15, Math.min(100, (1 - diff / (targetR * 1.5)) * 100)));
  return { cx: g.cx, cy: g.ground - g.size * 0.48, targetR, curR, outerR, timingScore, size: g.size };
}

export interface RangerAimScreen {
  cx: number;
  cy: number;
  r: number;
  ringR: number;
  focusBonus: number;
  sweetRatio: number;
  dist: number;
}

/** 활 시위 당기기 (v2.0): 당기기 시작한 뒤 원이 이 시간 동안 줄어든다. 그 뒤로는 손이 떨려 다시 커진다 */
export const RANGER_PULL_MS = 950;

/** pullAt: 시위를 당기기 시작한 시각 (null이면 아직 안 당김: 조준원이 줄지 않는다) */
export function rangerAimTarget(w: number, h: number, state: GameState, now: number, pullAt: number | null = null): RangerAimScreen | null {
  const enc = state.encounter;
  if (state.phase !== 'combat' || enc === null) return null;
  const hero = state.hero;
  if (hero.classId !== 'ranger' || !currentWeapon(hero).ranged || !heroReady(hero) || rangerMissingBow(state)) return null;
  if (activeCheck(state) !== null) return null;
  const leader = state.monsters[enc.leaderId];
  if (leader === undefined || !leader.alive) return null;
  if (leader.groggy > 0 && (leader.groggyHitsLeft ?? 0) > 0) return null;
  const L = combatLayout(w, h);
  const g = enemyGeom(L, h, enc.distance);
  const swayAmp = enc.distance === 2 ? g.size * 0.065 : enc.distance === 3 ? g.size * 0.105 : g.size * 0.125;
  const cx = g.cx + Math.sin(now / 420) * swayAmp;
  const cy = g.ground - g.size * 0.5 + Math.sin(now / 610 + 1.1) * swayAmp * 0.65;
  const distScale = enc.distance === 2 ? 0.235 : enc.distance === 3 ? 0.2 : 0.215;
  const markBoost = hero.nextCrit ? 1.22 : 1;
  const r = Math.max(UI.touch ? 36 : 30, g.size * distScale * markBoost);
  const sweetRatio = (hero.mods?.aimSweetPct ?? 0) > 0 ? 0.36 : 0.29;
  const startR = r * 1.45;
  const minR = 2;
  let ringR = startR;
  if (pullAt !== null) {
    const t = (now - pullAt) / RANGER_PULL_MS;
    // 줄어들다가(0~1), 너무 오래 당기면 팔이 떨려 다시 커진다
    ringR = t <= 1 ? Math.max(minR, startR - (startR - minR) * t) : Math.min(startR, minR + (startR - minR) * Math.min(1, (t - 1) * 1.6));
  }
  const sweetR = r * sweetRatio;
  const ringErr = ringR <= sweetR ? 0 : ringR - sweetR;
  const focusBonus = Math.round(Math.max(0, 14 * (1 - ringErr / (r * 0.85))));
  return { cx, cy, r, ringR, focusBonus, sweetRatio, dist: enc.distance };
}

function enemyGeom(L: CombatLayout, h: number, dist: number): { cx: number; ground: number; size: number } {
  const d = Math.max(1, Math.min(3, dist));
  const f = 1.06 - (d - 1) * 0.26;
  return { cx: L.enemyX, ground: L.enemyGround - (d - 1) * h * 0.068, size: L.enemySize * f };
}

/** 그로기 난도질 입력을 받는 몬스터 영역 (그리기와 판정 공유) */
export function groggyTargetRect(w: number, h: number, state: GameState): Rect | null {
  const enc = state.encounter;
  if (enc === null) return null;
  const leader = state.monsters[enc.leaderId];
  if (leader === undefined || !leader.alive || leader.groggy <= 0 || (leader.groggyHitsLeft ?? 0) <= 0) return null;
  const L = combatLayout(w, h);
  const g = enemyGeom(L, h, enc.distance);
  const rw = Math.max(g.size * 1.4, 180 * L.s);
  const rh = Math.max(g.size * 1.35, 160 * L.s);
  return { x: g.cx - rw / 2, y: g.ground - rh * 0.92, w: rw, h: rh };
}

export interface ParryWidgetGeom {
  cx: number;
  cy: number;
  coreR: number;
  sockX: number;
  sockY: number;
  sockR: number;
  angle: number;
  dist: number;
}

/** 해골 왕 「왕의 3연 참격」 3연속 목표 원 방향 각도 시퀀스 */
export function tripleSlashAngles(c: Check): readonly number[] {
  return (c.id + c.startTick) % 2 === 0
    ? [-Math.PI * 0.72, 0, Math.PI * 0.72]
    : [-Math.PI * 0.28, Math.PI, Math.PI * 0.28];
}

/** 중앙 원 → 목표 원 슬링 패링 및 진자 방어 좌표 (그리기와 마우스·터치 판정이 같은 함수를 공유) */
export function parryWidgetGeom(w: number, h: number, state: GameState, beatIdx = 0): ParryWidgetGeom | null {
  const c = activeCheck(state);
  if (state.phase !== 'combat' || c === null) return null;
  const L = combatLayout(w, h);
  const s = L.s;
  const coreR = Math.max(UI.touch ? 30 : 26, 31 * s);
  const sockR = Math.max(UI.touch ? 28 : 24, 29 * s);
  const maxDist = Math.min(w * 0.24, (L.lane.y - L.topBar.y - 36 * s) * 0.36);
  const dist = Math.max(UI.touch ? 86 : 78, Math.min(112 * s, maxDist));
  const cx = L.enemyX;
  const cy = Math.max(L.topBar.y + dist + sockR + 28 * s, Math.min(L.lane.y - dist - sockR - 22 * s, h * 0.45));

  let angle = 0;
  if (c.bossTag === 'tripleSlash') {
    const seq = tripleSlashAngles(c);
    angle = seq[Math.max(0, Math.min(seq.length - 1, beatIdx))];
  } else if (c.type === 'swipe') {
    angle = c.dir === 'left' ? Math.PI : 0;
  } else if (c.type === 'swap') {
    angle = c.id % 2 === 0 ? 0 : Math.PI;
  } else if (c.type === 'support') {
    angle = c.dir === 'left' ? -Math.PI * 0.74 : -Math.PI * 0.26;
  } else {
    // parry: 6방향(좌·우·좌상·우상·좌하·우하) 중 결정적 배치
    const dirs = [0, Math.PI, -Math.PI * 0.25, -Math.PI * 0.75, Math.PI * 0.25, Math.PI * 0.75];
    angle = dirs[(c.id * 5 + c.startTick) % dirs.length];
  }
  return {
    cx,
    cy,
    coreR,
    sockX: cx + Math.cos(angle) * dist,
    sockY: cy + Math.sin(angle) * dist,
    sockR,
    angle,
    dist,
  };
}

function drawFigure(
  ctx: CanvasRenderingContext2D,
  kind: MonsterKind,
  cx: number,
  ground: number,
  size: number,
  color: string,
  silhouette: boolean,
  casting: boolean,
  aura: string | null = null,
  now = 0,
  flashAlpha = 0,
  pose: MonsterPose = 'idle',
): void {
  ctx.save();
  if (aura !== null) {
    // 등급 기운: 엘리트 금빛 · 나이트메어 붉은빛 · 네임드 분홍빛
    ctx.save();
    ctx.globalAlpha = 0.22 + 0.12 * Math.sin(now / 160);
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.ellipse(cx, ground - size * 0.5, size * 0.42, size * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = aura;
    ctx.lineWidth = Math.max(1.5, size * 0.015);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(cx, ground, size * 0.34, size * 0.06, 0, 0, Math.PI * 2);
  ctx.fill();
  if (casting) {
    // shadowBlur는 모바일에서 무거워서 반투명 테두리로 대신한다
    ctx.fillStyle = 'rgba(255,106,58,0.24)';
    ctx.beginPath();
    ctx.ellipse(cx, ground - size * 0.45, size * 0.4, size * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  drawMonsterArt(ctx, kind, cx, ground, size, color, silhouette, flashAlpha, null, pose);
  ctx.restore();
}

function auraOf(tier: Monster['tier'], named: boolean): string | null {
  if (named) return '#ff8ad8';
  return tier === 'normal' || tier === undefined ? null : TIER_COLOR[tier];
}

function drawEnemies(
  ctx: CanvasRenderingContext2D,
  L: CombatLayout,
  h: number,
  state: GameState,
  enc: Encounter,
  view: CombatView,
  hitAge: number,
  hitKind: CombatFx['kind'],
  fxNow: number,
  vDist: { dist: number; dir: number; moving: number },
): void {
  const g0 = enemyGeom(L, h, vDist.dist);
  const heavyHit = hitKind === 'crit';
  const blockedHit = hitKind === 'blocked';
  const hitDur = heavyHit ? 280 : blockedHit ? 180 : 230;
  const hitT = hitAge < hitDur ? 1 - hitAge / hitDur : 0;
  const shakeAmp = heavyHit ? 0.068 : blockedHit ? 0.025 : 0.046;
  const shake = hitT > 0 ? Math.sin(hitAge / 13) * g0.size * shakeAmp * hitT : 0;
  const g = { ...g0, cx: g0.cx + shake };
  const followers = enc.followerIds.map((id) => state.monsters[id]).filter((m) => m.alive);
  followers.slice(0, 4).forEach((m, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const k = Math.floor(i / 2) + 1;
    const def = defOf(state, m);
    const fx = g.cx + side * k * g.size * 0.5;
    const fsz = g.size * 0.55;
    const fg = g.ground - h * 0.04;
    drawFigure(ctx, m.kind, fx, fg, fsz, def.color, true, m.castingCheckId !== -1, auraOf(m.tier, def.named !== undefined), view.realMs);
    bar(ctx, fx - fsz * 0.2, fg - fsz * 1.1, fsz * 0.4, 4 * L.s, m.combatGauge / GAUGE_MAX, m.combatGauge >= GAUGE_MAX * 0.75 ? '#ff8a3a' : '#a07cff');
  });
  const leader = state.monsters[enc.leaderId];
  const def = defOf(state, leader);
  const flashDur = heavyHit ? 170 : blockedHit ? 110 : 140;
  const flashPeak = heavyHit ? 0.94 : blockedHit ? 0.42 : 0.78;
  const flash = hitAge < flashDur ? Math.pow(1 - hitAge / flashDur, 1.35) * flashPeak : 0;
  const lastBasic = latest(view.fx, (f) => f.target === 'hero' && f.basicAttack === true);
  const lungeAge = lastBasic === null ? 9999 : Math.max(0, fxNow - lastBasic.born);
  let lungeT = 0;
  if (lungeAge < 250) lungeT = lungeAge < 100 ? lungeAge / 100 : 1 - (lungeAge - 100) / 150;
  let squashX = 1;
  let squashY = 1;
  let knockY = 0;
  if (hitAge < hitDur && hitKind !== 'heal') {
    const p = hitAge / hitDur;
    const power = heavyHit ? 1.45 : blockedHit ? 0.45 : 1;
    const wave = p < 0.28 ? Math.sin((p / 0.28) * Math.PI) : -Math.sin(((p - 0.28) / 0.72) * Math.PI) * 0.34;
    squashX = 1 + 0.11 * power * wave;
    squashY = 1 - 0.095 * power * wave;
    knockY = -g.size * (heavyHit ? 0.062 : blockedHit ? 0.015 : 0.036) * Math.sin(Math.min(1, p * 1.4) * Math.PI);
  }
  const castingNow = leader.castingCheckId !== -1;
  const pose: MonsterPose = !leader.alive || leader.hp <= 0
    ? 'dead'
    : hitAge < 380 && hitKind !== 'heal'
      ? 'hurt'
      : castingNow || lungeAge < 420
        ? 'attack'
        : 'idle';
  const hasBossPose = hasMonsterPose(leader.kind);
  const breath = pose === 'idle' ? Math.sin(view.realMs / 460) * 0.016 : 0;
  let tiltRad = 0;
  if (!hasBossPose) {
    if (pose === 'hurt') tiltRad = -(heavyHit ? 0.14 : 0.085) * hitT;
    else if (pose === 'attack') tiltRad = 0.075 * Math.max(lungeT, castingNow ? 0.5 + 0.5 * Math.sin(view.realMs / 110) : 0);
    else if (leader.groggy > 0) tiltRad = Math.sin(view.realMs / 190) * 0.055;
  }
  const castBoost = !hasBossPose && castingNow ? 0.045 + 0.025 * Math.sin(view.realMs / 110) : 0;
  const drawSize = g.size * (1 + 0.24 * lungeT + castBoost);
  const drawGround = g.ground + 18 * L.s * lungeT + knockY;
  ctx.save();
  if (vDist.dist > 2.2) ctx.globalAlpha = Math.max(0.78, 1 - (vDist.dist - 2.2) * 0.22);
  const sx = squashX * (1 - breath * 0.5);
  const sy = squashY * (1 + breath);
  if (sx !== 1 || sy !== 1 || tiltRad !== 0) {
    ctx.translate(g.cx, drawGround);
    if (tiltRad !== 0) ctx.rotate(tiltRad);
    ctx.scale(sx, sy);
    ctx.translate(-g.cx, -drawGround);
  }
  if (state.training === true) {
    drawTrainingDummy(ctx, g.cx, drawGround, drawSize, castingNow, flash);
  } else {
    drawFigure(ctx, leader.kind, g.cx, drawGround, drawSize, def.color, false, castingNow, auraOf(leader.tier, def.named !== undefined), view.realMs, flash, pose);
  }
  ctx.restore();
  if (!hasBossPose && castingNow && state.training !== true) {
    const glowP = 0.55 + 0.45 * Math.sin(view.realMs / 95);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.48 * glowP;
    ctx.strokeStyle = '#ff5a3a';
    ctx.lineWidth = 3 * L.s;
    ctx.beginPath();
    ctx.arc(g.cx, drawGround - drawSize * 0.55, drawSize * (0.34 + 0.05 * glowP), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (lungeT > 0.25) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.75, lungeT * 0.85);
    ctx.strokeStyle = '#ff6a52';
    ctx.lineWidth = 4 * L.s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(g.cx, drawGround - drawSize * 0.34, drawSize * 0.38, Math.PI * 0.16, Math.PI * 0.84);
    ctx.stroke();
    ctx.restore();
  }
  const intent = nextMonsterIntent(state, enc, leader);
  const gaugeMode: 'pause' | 'slow' | 'normal' = isCheckPausing(enc) ? 'pause' : heroReady(state.hero) ? 'slow' : 'normal';
  if (def.boss !== true && def.named === undefined) {
    drawHeadBars(ctx, L, g, leader, def.name, followers.length, effectiveGuard(state, leader), view.realMs, leader.tier !== 'normal' ? TIER_COLOR[leader.tier] : null, intent, gaugeMode, state.hero.classId, isRangedDefense(state));
  }
  const headY = g.ground - g.size * 1.08;
  // v1.7 이펙트: 상태 이상은 몸에, 그로기 별은 머리 위에 (그림이 없으면 아무것도 안 그린다)
  if (leader.alive) {
    const kinds: DebuffKind[] = [];
    for (const d of leader.debuffs ?? []) if (d.ticks > 0 && !kinds.includes(d.kind)) kinds.push(d.kind);
    kinds.forEach((k, i) => {
      const name = DEBUFF_FX[k];
      if (name === undefined) return;
      const ox = (i - (kinds.length - 1) / 2) * g.size * 0.22;
      drawFxLoop(ctx, name, g.cx + ox, g.ground - g.size * (k === 'slow' ? 0.12 : 0.55), g.size * 0.6, view.realMs + i * 137, 0.85, 900);
    });
    if (leader.groggy > 0) drawFxLoop(ctx, 'fx_groggy', g.cx, headY + g.size * 0.08, g.size * 0.55, view.realMs, 1, 700);
  }
  if (leader.groggy > 0) {
    const left = leader.groggyHitsLeft ?? 0;
    const max = leader.groggyHitsMax ?? 0;
    const sec = ((leader.groggy * TICK_MS) / 1000).toFixed(1);
    const cls = state.hero.classId;
    const col = cls === 'rogue' ? '#d8a6ff' : cls === 'barbarian' ? '#ff725e' : cls === 'ranger' ? '#6fe08a' : cls === 'mage' ? '#72d8ff' : '#ffd24a';
    const subCol = cls === 'rogue' ? '#f0dcff' : cls === 'barbarian' ? '#ffc2b8' : cls === 'ranger' ? '#c8ffd8' : cls === 'mage' ? '#d4f4ff' : '#ffe699';
    const title =
      left <= 0
        ? `[그로기 ${sec}초] 치명타 구간`
        : cls === 'rogue'
          ? `[그로기 ${sec}초] 약점 ${left}/${max}곳`
          : cls === 'warrior'
            ? `[그로기 ${sec}초] 승리의 일격 ${left}/${max}`
            : cls === 'barbarian'
              ? `[그로기 ${sec}초] 두개골 분쇄 ${left}/${max}타`
              : cls === 'ranger'
                ? `[그로기 ${sec}초] 심장 관통 ${left}/${max}발`
                : cls === 'mage'
                  ? `[그로기 ${sec}초] 비전 붕괴 ${left}/${max}회`
                  : `[그로기 ${sec}초] 난도질 ${left}/${max}타`;
    text(ctx, title, g.cx, headY - (left > 0 ? 44 : 26) * L.s, 17 * L.s, col, 'center', true, 'top', 22);
    if (left > 0 && max > 0) {
      const pipGap = 14 * L.s;
      const startX = g.cx - ((max - 1) * pipGap) / 2;
      const py = headY - 19 * L.s;
      const pulse = 0.65 + 0.35 * Math.sin(view.realMs / 100);
      for (let i = 0; i < max; i++) {
        const alivePip = i < left;
        const px = startX + i * pipGap;
        const r = (alivePip ? 5 : 3.5) * L.s;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = alivePip ? col : 'rgba(180,160,120,0.28)';
        ctx.globalAlpha = alivePip ? pulse : 1;
        ctx.fillRect(-r, -r, r * 2, r * 2);
        if (alivePip) {
          ctx.strokeStyle = '#fff5cc';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(-r, -r, r * 2, r * 2);
        }
        ctx.restore();
      }
      const hint =
        cls === 'rogue'
          ? '원을 눌러 약점 찌르기! (정중앙일수록 추가 피해)'
          : cls === 'warrior'
            ? UI.touch
              ? '원 안을 꾹 눌러 차징한 뒤 원 밖으로 그어 승리의 일격!'
              : '원을 좌클릭 꾹 눌러 차징 후 드래그!'
            : cls === 'barbarian'
              ? UI.touch
                ? '위에서 아래로 내려 그어 두개골 분쇄!'
                : '위에서 아래로 마우스 드래그 내려찍기!'
              : cls === 'ranger'
                ? UI.touch
                  ? '수축 링이 심장에 겹칠 때 터치로 심장 관통!'
                  : '수축 링이 심장에 겹칠 때 좌클릭으로 심장 관통!'
                : cls === 'mage'
                  ? '마법진 1→5번 별을 한 붓으로 이어 비전 붕괴!'
                  : UI.touch
                    ? `연속 드래그 · 탭으로 난도질! (타당 물리 ${GROGGY_SLASH_POWER_PCT}%)`
                    : `연속 드래그 · 클릭 · SPACE로 난도질! (타당 물리 ${GROGGY_SLASH_POWER_PCT}%)`;
      text(ctx, hint, g.cx, headY - 8 * L.s, 11.5 * L.s, subCol, 'center', true, 'top', 15);
    }
  }
  if (leader.castingCheckId !== -1) {
    const c = enc.checks.find((x) => x.id === leader.castingCheckId);
    if (c !== undefined) {
      const total = Math.max(1, (c.impactTick - c.startTick) * TICK_MS);
      const prog = (view.simMs - c.startTick * TICK_MS) / total;
      const bw = g.size * 0.9;
      text(ctx, c.name, g.cx, headY - 30 * L.s, 15 * L.s, '#ffb08a', 'center', true);
      bar(ctx, g.cx - bw / 2, headY - 10 * L.s, bw, 7 * L.s, prog, '#ff6a3a');
    }
  }
}

// ---- 정보 패널 --------------------------------------------------------------

function drawTopBar(ctx: CanvasRenderingContext2D, L: CombatLayout, state: GameState, enc: Encounter, now: number): void {
  const r = L.topBar;
  const s = L.s;
  panel(ctx, r, 0.65);
  const leader = state.monsters[enc.leaderId];
  const def = defOf(state, leader);
  const members: Monster[] = [leader, ...enc.followerIds.map((id) => state.monsters[id]).filter((m) => m.alive)];
  const tail = members.length > 1 ? ` · 무리 ${members.length}마리` : '';
  const raidOn = (leader.boss?.raid?.allies.length ?? 0) > 1;
  const tag =
    def.named !== undefined
      ? '[네임드] '
      : def.boss === true && leader.kind !== 'stalker' && leader.kind !== 'rival'
        ? leader.boss?.phase === 2
          ? raidOn
            ? '[협동 보스 · 2P] '
            : '[보스 · 2P] '
          : raidOn
            ? '[협동 보스] '
            : '[보스] '
        : '';
  const titleMaxPx = Math.max(10, Math.floor(r.h * 0.28));
  const subMaxPx = Math.max(9, Math.floor(r.h * 0.22));
  const rightStr = `사거리 ${def.minRange}~${def.maxRange} · 막기 확률 ${effectiveGuard(state, leader)}%`;
  ctx.font = `bold ${fontPx(11 * s, subMaxPx)}px ${FONT}`;
  const rightW = Math.min(r.w * 0.5, ctx.measureText(rightStr).width);
  const titleStr = fit(ctx, `${tag}${def.name}${tail}`, Math.max(40, r.w - 28 * s - rightW), 15 * s, true, false, titleMaxPx);
  text(ctx, titleStr, r.x + 10 * s, r.y + 5 * s, 15 * s, def.named !== undefined ? '#ffb0e8' : '#ece0c2', 'left', true, 'top', titleMaxPx);
  text(ctx, fit(ctx, rightStr, rightW + 4, 11 * s, true, false, subMaxPx), r.x + r.w - 10 * s, r.y + 7 * s, 11 * s, '#c9bb98', 'right', true, 'top', subMaxPx);
  const bx = r.x + 10 * s;
  const bw = r.w - 20 * s;
  const by = r.y + 27 * s;
  const bh = 12 * s;
  const total = members.reduce((a, m) => a + m.maxHp, 0);
  let x = bx;
  for (const m of members) {
    const segW = (bw * m.maxHp) / total;
    bar(ctx, x, by, Math.max(1, segW - 3 * s), bh, m.hp / m.maxHp, m === leader ? '#d84a3a' : '#8f3c3c', `combat.mon.${m.id}`);
    x += segW;
  }
  const half = (bw - 10 * s) / 2;
  const ly = r.y + 45 * s;
  const labMaxPx = Math.max(9, Math.floor(r.h - 46 * s));
  ctx.font = `bold ${fontPx(10 * s, labMaxPx)}px ${FONT}`;
  const pw = Math.ceil(ctx.measureText('무력화').width) + 6 * s;
  const aw = Math.ceil(ctx.measureText('행동').width) + 6 * s;
  text(ctx, '무력화', bx, ly - 1 * s, 10 * s, '#cbbf8a', 'left', true, 'top', labMaxPx);
  bar(ctx, bx + pw, ly, Math.max(20, half - pw), 7 * s, leader.poise / leader.maxPoise, leader.groggy > 0 ? '#ffd24a' : '#c9a640');
  const pause = isCheckPausing(enc);
  const slow = !pause && heroReady(state.hero);
  text(ctx, '행동', bx + half + 10 * s, ly - 1 * s, 10 * s, pause ? '#8fb8e6' : slow ? '#ffd27a' : '#c9bb98', 'left', true, 'top', labMaxPx);
  bar(ctx, bx + half + 10 * s + aw, ly, Math.max(20, half - aw), 7 * s, leader.combatGauge / GAUGE_MAX, pause ? '#6a84a8' : slow ? '#c9a640' : '#8b84c9');
  const gimmickH = drawBossGimmickBar(ctx, r, s, enc, leader, now);
  const underY = r.y + r.h + (gimmickH > 0 ? gimmickH + 6 * s : 4 * s);
  drawDebuffChips(ctx, leader.debuffs, r.x, underY, s, now);
  const intent = nextMonsterIntent(state, enc, leader);
  if (intent !== null) {
    drawIntentPill(ctx, r.x + r.w, underY, intent, leader.combatGauge / GAUGE_MAX, s, now, 'right', state.hero.classId, isRangedDefense(state));
  }
}

/** 보스 전용 기믹 게이지/상태 띠 (상단 보스 바 바로 아래에 배치) */
function drawBossGimmickBar(ctx: CanvasRenderingContext2D, r: Rect, s: number, enc: Encounter, leader: Monster, now: number): number {
  const b = leader.boss;
  if (b === undefined) return 0;
  const h = (UI.compact ? 22 : 24) * s;
  const y = r.y + r.h + 3 * s;
  const pulse = 0.65 + 0.35 * Math.sin(now / 150);
  const maxPx = Math.max(9, Math.floor(h * 0.56));

  let accent = 'rgba(201,160,82,0.7)';
  let fillRatio = -1;
  let barColor = '#e0b75a';
  let leftText = '';
  let rightText = '';
  let textColor = '#f4e8cc';

  if (leader.kind === 'boneKing') {
    if (b.partBroken !== true && (b.partHp ?? 0) > 0) {
      const cur = b.partHp ?? 0;
      const mx = b.partMaxHp ?? 100;
      fillRatio = cur / Math.max(1, mx);
      accent = 'rgba(224,183,90,0.85)';
      barColor = '#d8b454';
      leftText = `[부위] ${b.partName ?? '왕의 대방패'} ${cur}/${mx}`;
      rightText = '스왑 패링·무력화 특효';
    } else if ((b.guardsAlive ?? 0) > 0) {
      accent = `rgba(255,104,84,${0.65 + 0.3 * pulse})`;
      leftText = `[호위] 근위병 ${b.guardsAlive}기 호위 중 (보스 피해 -40%)`;
      rightText = '지원 패링으로 격파!';
      textColor = '#ffd2c4';
    } else {
      accent = 'rgba(138,214,120,0.6)';
      leftText = '[파괴] 왕의 대방패 파괴됨 (막기 확률 대폭 하락)';
      textColor = '#cfeec4';
    }
  } else if (leader.kind === 'fleshGolem') {
    if ((b.regenTicks ?? 0) > 0) {
      const sec = (((b.regenTicks ?? 0) * TICK_MS) / 1000).toFixed(1);
      const br = b.regenBreak ?? 0;
      const need = b.regenBreakNeed ?? GOLEM_REGEN_BREAK_NEED;
      const raidOn = (b.raid?.allies.length ?? 0) > 1;
      const hitCnt = b.regenHitSlots?.length ?? 0;
      fillRatio = Math.min(1, (b.regenTicks ?? 0) / GOLEM_REGEN_TICKS);
      accent = `rgba(110,232,126,${0.6 + 0.35 * pulse})`;
      barColor = '#5fd16a';
      leftText = raidOn ? `[재생] 협동 재생 ${sec}초 · 차단 ${br}/${need}` : `[재생] 심장 재생 ${sec}초 · 차단 ${br}/${need}`;
      rightText = raidOn ? `합공 ${hitCnt}/2명 · 무력화·투척!` : '무력화·끊기·투척!';
      textColor = '#d4ffd8';
    } else if ((b.enrageTicks ?? 0) > 0) {
      const sec = (((b.enrageTicks ?? 0) * TICK_MS) / 1000).toFixed(1);
      accent = `rgba(255,82,58,${0.65 + 0.3 * pulse})`;
      leftText = `[폭주] 골렘 광폭화 ${sec}초 (공격력 +25%)`;
      textColor = '#ffc8be';
    } else if ((enc.hazardTicks ?? 0) > 0 && (enc.hazardDist ?? 0) > 0) {
      const sec = (((enc.hazardTicks ?? 0) * TICK_MS) / 1000).toFixed(1);
      accent = `rgba(255,108,54,${0.65 + 0.3 * pulse})`;
      leftText = `[균열] 거리 ${enc.hazardDist} 지면 균열 (${sec}초)`;
      rightText = enc.hazardDist === enc.distance ? '지금 거리 위험! 이동!' : '안전 거리';
      textColor = '#ffd4b8';
    } else {
      return 0;
    }
  } else if (leader.kind === 'countVlad') {
    const bm = b.raid?.bloodMark;
    const bg = b.bloodGauge ?? 0;
    if (bm !== undefined) {
      const sec = ((bm.ticks * TICK_MS) / 1000).toFixed(1);
      const ally = b.raid?.allies.find((a) => a.slot === bm.targetSlot);
      const who = ally?.name ?? '파티원';
      const at3 = (ally?.distance ?? 1) === 3;
      fillRatio = bm.ticks / Math.max(1, bm.maxTicks);
      accent = `rgba(255,58,90,${0.65 + 0.35 * pulse})`;
      barColor = '#ff2a52';
      leftText = `[낙인] 피의 낙인 → ${who} (${sec}초)`;
      rightText = `거리3 ${at3 ? '완료' : '후퇴!'} · 동료근접 ${bm.distracted ? '완료' : '타격!'}`;
      textColor = '#ffd2dc';
    } else if ((b.enrageTicks ?? 0) > 0) {
      fillRatio = bg / VLAD_BLOOD_MAX;
      const sec = (((b.enrageTicks ?? 0) * TICK_MS) / 1000).toFixed(1);
      accent = `rgba(255,64,96,${0.7 + 0.3 * pulse})`;
      barColor = '#ff3a5a';
      leftText = `[폭주] 선혈 폭주 ${sec}초 (공격+25% · 속도+20%)`;
      textColor = '#ffc8d4';
    } else {
      fillRatio = bg / VLAD_BLOOD_MAX;
      accent = bg >= 70 ? `rgba(255,74,108,${0.65 + 0.3 * pulse})` : 'rgba(208,68,94,0.75)';
      barColor = '#d63254';
      leftText = `[선혈] 게이지 ${bg}/${VLAD_BLOOD_MAX}`;
      rightText =
        (b.vulnTicks ?? 0) > 0
          ? `[취약] 실체화 취약 ${(((b.vulnTicks ?? 0) * TICK_MS) / 1000).toFixed(1)}초 (+30% 피해)`
          : '출혈 시 50% 흡혈 · Perfect -12';
      if ((b.vulnTicks ?? 0) > 0) textColor = '#9ceeff';
    }
  } else if (leader.kind === 'lordMalok') {
    const hf = b.hellfireGauge ?? 0;
    if ((b.enrageTicks ?? 0) > 0) {
      fillRatio = (b.enrageTicks ?? 0) / 80;
      const sec = (((b.enrageTicks ?? 0) * TICK_MS) / 1000).toFixed(1);
      accent = `rgba(255,92,42,${0.7 + 0.3 * pulse})`;
      barColor = '#ff5c2a';
      leftText = `[폭주] 업화 폭주 ${sec}초 (공격력 +25%)`;
      rightText = (b.vulnTicks ?? 0) > 0 ? `[취약] 과열 취약 ${(((b.vulnTicks ?? 0) * TICK_MS) / 1000).toFixed(1)}초 (+30%)` : '발밑 용암 균열 주의!';
      textColor = '#ffd2b8';
    } else if (b.partBroken !== true && (b.partHp ?? 0) > 0) {
      const cur = b.partHp ?? 0;
      const mx = b.partMaxHp ?? MALOK_ARMOR_MAX;
      fillRatio = cur / Math.max(1, mx);
      accent = 'rgba(255,122,64,0.85)';
      barColor = '#e06834';
      leftText = `[부위] ${b.partName ?? '흑요석 화염 갑각'} ${cur}/${mx} (피해 -25%)`;
      rightText = `업화 ${hf}/${MALOK_HELLFIRE_MAX} · 스왑/무력화 특효`;
      textColor = '#ffe2c8';
    } else {
      fillRatio = hf / MALOK_HELLFIRE_MAX;
      accent = hf >= 70 ? `rgba(255,88,40,${0.65 + 0.3 * pulse})` : 'rgba(224,108,52,0.78)';
      barColor = '#ff682e';
      leftText = `[업화] 게이지 ${hf}/${MALOK_HELLFIRE_MAX}`;
      rightText =
        (b.vulnTicks ?? 0) > 0
          ? `[취약] 과열 취약 ${(((b.vulnTicks ?? 0) * TICK_MS) / 1000).toFixed(1)}초 (+30% 피해)`
          : (enc.hazardTicks ?? 0) > 0 && (enc.hazardDist ?? 0) > 0
            ? `[용암] 거리 ${enc.hazardDist} 용암 균열 (${(((enc.hazardTicks ?? 0) * TICK_MS) / 1000).toFixed(1)}초)`
            : '화상 시 업화 가속 · Perfect -14';
      if ((b.vulnTicks ?? 0) > 0) textColor = '#9ceeff';
    }
  } else {
    return 0;
  }

  panel(ctx, { x: r.x, y, w: r.w, h }, 0.78, accent);
  if (fillRatio >= 0) {
    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = barColor;
    roundRect(ctx, r.x + 2, y + 2, Math.max(0, (r.w - 4) * Math.max(0, Math.min(1, fillRatio))), h - 4, 3);
    ctx.fill();
    ctx.restore();
  }
  const padX = 8 * s;
  if (rightText === '') {
    text(ctx, fit(ctx, leftText, r.w - padX * 2, 11 * s, true, false, maxPx), r.x + r.w / 2, y + h / 2 + 0.5, 11 * s, textColor, 'center', true, 'middle', maxPx);
  } else {
    const rw = Math.min(r.w * 0.48, 220 * s);
    text(ctx, fit(ctx, leftText, r.w - padX * 2 - rw - 6 * s, 11 * s, true, false, maxPx), r.x + padX, y + h / 2 + 0.5, 11 * s, textColor, 'left', true, 'middle', maxPx);
    text(ctx, fit(ctx, rightText, rw, 10.5 * s, true, false, maxPx), r.x + r.w - padX, y + h / 2 + 0.5, 10.5 * s, '#f2deb4', 'right', true, 'middle', maxPx);
  }
  return h;
}

/** 보스방 2인 협동 레이드 참가 파티원 미니 상태바 (오른쪽 상단 L.info 안전 영역) */
function drawBossRaidPanel(ctx: CanvasRenderingContext2D, L: CombatLayout, state: GameState, leader: Monster, now: number): void {
  const allies = leader.boss?.raid?.allies;
  if (allies === undefined || allies.length < 2) return;
  const s = L.s;
  const pad = 7 * s;
  const headH = (UI.compact ? 20 : 22) * s;
  const rowH = (UI.compact ? 38 : 44) * s;
  const gap = 5 * s;
  const maxBot = (UI.compact ? L.potion.y : L.retreat.y) - 8 * s;
  const x = L.info.x;
  const y = L.info.y;
  const w = L.info.w;
  const desiredH = pad * 2 + headH + allies.length * rowH + (allies.length - 1) * gap;
  const availH = maxBot - y;
  if (availH < headH + rowH) return;
  const h = Math.min(desiredH, availH);
  const pulse = 0.65 + 0.35 * Math.sin(now / 180);

  panel(ctx, { x, y, w, h }, 0.78, 'rgba(224,183,90,0.72)');
  const headMax = Math.max(10, Math.floor(13 * s));
  text(ctx, fit(ctx, `협동 레이드 (${allies.length}명)`, w - pad * 2, 11.5 * s, true, false, headMax), x + pad, y + pad, 11.5 * s, '#ffe49e', 'left', true, 'top', headMax);

  let ry = y + pad + headH;
  for (const a of allies) {
    if (ry + rowH > y + h + 2) break;
    const isMe = a.slot === state.me;
    const isMarked = leader.boss?.raid?.bloodMark?.targetSlot === a.slot;
    const cls = CLASSES[a.classId];
    const borderCol = isMarked
      ? `rgba(255,64,96,${0.68 + 0.3 * pulse})`
      : a.isTarget
        ? `rgba(255,196,74,${0.65 + 0.3 * pulse})`
        : isMe
          ? 'rgba(143,216,255,0.5)'
          : 'rgba(168,131,76,0.32)';
    panel(ctx, { x: x + pad, y: ry, w: w - pad * 2, h: rowH }, 0.72, borderCol);

    const ix = x + pad + 6 * s;
    const iw = w - pad * 2 - 12 * s;
    const nameMax = Math.max(9, Math.floor(rowH * 0.3));
    const subMax = Math.max(8, Math.floor(rowH * 0.24));

    // 직업 색상 점 + 이름 + (나)
    ctx.save();
    ctx.fillStyle = cls.color;
    ctx.beginPath();
    ctx.arc(ix + 4 * s, ry + 11 * s, 3.8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const badgeStr = isMarked ? '[낙인]' : a.isTarget ? '[어그로]' : '';
    const crownW = badgeStr !== '' ? 54 * s : 0;
    const nameLabel = `${a.name}${isMe ? ' (나)' : ''}`;
    text(ctx, fit(ctx, nameLabel, Math.max(24, iw - 12 * s - crownW), 11 * s, true, false, nameMax), ix + 12 * s, ry + 5 * s, 11 * s, isMe ? '#ffe9a8' : '#ece0c2', 'left', true, 'top', nameMax);

    if (badgeStr !== '') {
      text(ctx, badgeStr, ix + iw, ry + 5 * s, 9.5 * s, isMarked ? '#ff6482' : '#ffd24a', 'right', true, 'top', subMax);
    }

    // 거리 + 체력 숫자
    const distLab = `거리 ${a.distance} ${DIST_LABEL[Math.max(0, Math.min(2, a.distance - 1))]}`;
    const hpRatio = a.hp / Math.max(1, a.maxHp);
    const hpCol = hpRatio > 0.6 ? '#5fd16a' : hpRatio > 0.3 ? '#e0b040' : '#ff5a4a';
    const midY = ry + Math.round(rowH * 0.48);
    text(ctx, distLab, ix, midY, 9.5 * s, a.distance === 1 ? '#ffb878' : '#b8d8f0', 'left', true, 'top', subMax);
    text(ctx, `${a.hp}/${a.maxHp}`, ix + iw, midY, 9.5 * s, hpCol, 'right', true, 'top', subMax);

    // 체력 막대
    const barY = ry + rowH - 8 * s;
    bar(ctx, ix, barY, iw, 5 * s, hpRatio, hpCol, `raid.hp.${a.slot}`);
    ry += rowH + gap;
  }
}

function drawDistance(ctx: CanvasRenderingContext2D, L: CombatLayout, state: GameState, enc: Encounter, view: CombatView): void {
  const r = L.distance;
  const s = L.s;
  const h = state.hero;
  const leader = state.monsters[enc.leaderId];
  const ldef = defOf(state, leader);
  const ready = heroReady(h);
  const info = heroActionInfo(state, enc);
  const pulse = 0.55 + 0.45 * Math.sin(view.realMs / 120);
  const emergencyReady = canEmergencyBackstep(state, enc) && isPatternImminent(state, enc);

  const drawStepBtn = (br: Rect, arrow: string, title: string, key: string, act: { ok: boolean; note: string }, cdRatio: number, isEmergency = false): void => {
    const usable = (isEmergency ? true : ready) && act.ok;
    const borderCol = isEmergency && usable ? `rgba(114,224,255,${0.65 + 0.35 * pulse})` : usable ? `rgba(255,210,74,${pulse})` : 'rgba(255,255,255,0.16)';
    panel(ctx, br, 0.82, borderCol);
    if (isEmergency && usable) {
      ctx.save();
      ctx.fillStyle = `rgba(90,200,255,${0.14 + 0.1 * pulse})`;
      roundRect(ctx, br.x + 1, br.y + 1, Math.max(0, br.w - 2), Math.max(0, br.h - 2), 4);
      ctx.fill();
      ctx.restore();
    } else if (!ready && act.ok) {
      ctx.fillStyle = 'rgba(90,160,255,0.16)';
      const fh = br.h * (h.combatGauge / GAUGE_MAX);
      ctx.fillRect(br.x, br.y + br.h - fh, br.w, fh);
    }
    ctx.save();
    roundRect(ctx, br.x + 1, br.y + 1, Math.max(0, br.w - 2), Math.max(0, br.h - 2), 4);
    ctx.clip();
    if (!act.ok) ctx.globalAlpha = 0.42;
    const tMax = Math.max(9, Math.floor(br.h * 0.36));
    const nMax = Math.max(8, Math.floor(br.h * 0.26));
    const label = `${arrow} ${title}`;
    text(ctx, fit(ctx, label, Math.max(12, br.w - 10 * s), 11.5 * s, true, false, tMax), br.x + br.w / 2, br.y + br.h * 0.36, 11.5 * s, isEmergency && usable ? '#c6f4ff' : usable ? '#fff2c4' : '#e0d4b8', 'center', true, 'middle', tMax);
    const sub = cdRatio > 0 ? act.note : !UI.touch ? `${act.note} · ${key}` : act.note;
    text(ctx, fit(ctx, sub, Math.max(12, br.w - 8 * s), 9.5 * s, true, false, nMax), br.x + br.w / 2, br.y + br.h * 0.74, 9.5 * s, cdRatio > 0 ? '#ff9a9a' : isEmergency && usable ? '#7fe8ff' : usable ? '#ffd27a' : '#b0a283', 'center', true, 'middle', nMax);
    ctx.restore();
    if (cdRatio > 0) cdOverlay(ctx, br, cdRatio);
    pressFx(ctx, br);
  };
  drawStepBtn(L.approach, '▲', info.approach.label, '휠↑', info.approach, 0, false);
  const backstepDenom = Math.max(BACKSTEP_CD_TICKS, h.backstepCdMax ?? BACKSTEP_CD_TICKS);
  drawStepBtn(L.retreatStep, emergencyReady ? '!' : '▼', info.retreatStep.label, '휠↓', info.retreatStep, h.backstepCd / backstepDenom, emergencyReady);

  const st = weaponRangeStatus(h, enc.distance);
  const enemyCanHit = enc.distance >= ldef.minRange && enc.distance <= ldef.maxRange;
  const hazDist = (enc.hazardTicks ?? 0) > 0 ? (enc.hazardDist ?? 0) : 0;
  const standingHazard = hazDist === enc.distance;
  const bm = leader.boss?.raid?.bloodMark;
  const needRetreatMark = bm !== undefined && bm.targetSlot === state.me && enc.distance < 3;
  const needMeleeDistract = bm !== undefined && bm.targetSlot !== state.me && !bm.distracted && enc.distance > 1;
  if (!UI.compact) {
    const headMaxPx = Math.max(10, Math.floor(14 * s));
    const statusText = needRetreatMark
      ? '[낙인] 피의 낙인! 거리 3(원거리)으로 물러나세요!'
      : needMeleeDistract
        ? '[협동] 동료 피의 낙인! 거리 1(근접)에서 타격해 시선 분산!'
        : standingHazard
          ? (leader.kind === 'lordMalok' || state.dungeonTheme === 'inferno'
              ? `[용암] 거리 ${enc.distance} 용암 균열 위험! 다른 거리로 이동하세요`
              : `[균열] 거리 ${enc.distance} 지면 균열 위험! 다른 거리로 이동하세요`)
          : `${st.label} · ${enemyCanHit ? '적 사거리 안' : '적 사거리 밖'}`;
    const statusCol = needRetreatMark ? '#ff6482' : needMeleeDistract ? '#ffd24a' : standingHazard ? '#ff7a5a' : st.color;
    const shown = fit(ctx, statusText, r.w + 150 * s, 11.5 * s, true, false, headMaxPx);
    text(ctx, shown, r.x + r.w / 2, r.y - fontPx(11.5 * s, headMaxPx) - 5 * s, 11.5 * s, statusCol, 'center', true, 'top', headMaxPx);
  }

  panel(ctx, r, 0.72, 'rgba(168,131,76,0.45)');
  const padIn = 3 * s;
  const innerX = r.x + padIn;
  const innerW = r.w - padIn * 2;
  const cw = innerW / 3;
  const stripH = Math.max(3, Math.round(4 * s));
  const cellY = r.y + stripH + 2;
  const cellH = Math.max(14, r.h - stripH - 5);
  const topMaxPx = Math.max(9, Math.floor(cellH * 0.42));
  const botMaxPx = Math.max(8, Math.floor(cellH * 0.36));

  for (let i = 0; i < 3; i++) {
    const d = i + 1;
    const on = enc.distance === d;
    const cx = innerX + i * cw + 1.5 * s;
    const wCell = Math.max(4, cw - 3 * s);
    const dst = weaponRangeStatus(h, d);
    if (d >= ldef.minRange && d <= ldef.maxRange) {
      ctx.fillStyle = on ? '#ff5a4a' : 'rgba(255,90,74,0.55)';
      ctx.fillRect(cx, r.y + 1.5, wCell, stripH);
    }
    ctx.fillStyle = on
      ? dst.tone === 'optimal'
        ? '#e8c454'
        : dst.tone === 'penalty'
          ? '#d88c42'
          : '#9a8e7a'
      : dst.tone === 'optimal'
        ? 'rgba(111,224,138,0.18)'
        : dst.tone === 'penalty'
          ? 'rgba(255,176,80,0.14)'
          : 'rgba(255,255,255,0.05)';
    roundRect(ctx, cx, cellY, wCell, cellH, 3);
    ctx.fill();
    const isHaz = hazDist === d;
    if (isHaz) {
      ctx.fillStyle = `rgba(255,68,36,${0.26 + 0.16 * pulse})`;
      roundRect(ctx, cx, cellY, wCell, cellH, 3);
      ctx.fill();
      ctx.strokeStyle = '#ff5a3a';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    } else if (on) {
      ctx.strokeStyle = '#fff5d4';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    const labelTop = isHaz ? (leader.kind === 'lordMalok' || state.dungeonTheme === 'inferno' ? `${d} 용암` : `${d} 균열`) : `${d} ${DIST_LABEL[i]}`;
    const labelBot = dst.tone === 'out' ? '불가' : `${dst.mult}%${dst.tone === 'optimal' ? '↑' : ''}`;
    text(ctx, fit(ctx, labelTop, wCell - 4, 10.5 * s, true, false, topMaxPx), cx + wCell / 2, cellY + cellH * 0.32, 10.5 * s, on ? '#1a120a' : '#e6dac0', 'center', true, 'middle', topMaxPx);
    text(
      ctx,
      fit(ctx, labelBot, wCell - 4, 9.5 * s, true, false, botMaxPx),
      cx + wCell / 2,
      cellY + cellH * 0.74,
      9.5 * s,
      on ? '#1a120a' : dst.tone === 'optimal' ? '#8fe08a' : dst.tone === 'penalty' ? '#ffd28a' : '#8a7f68',
      'center',
      true,
      'middle',
      botMaxPx,
    );
  }
}

function drawPortrait(ctx: CanvasRenderingContext2D, L: CombatLayout, state: GameState, view: CombatView): void {
  const r = L.portrait;
  const s = L.s;
  const h = state.hero;
  const ready = heroReady(h);
  const now = view.realMs;
  const shield = h.shield ?? 0;
  panel(ctx, r, 0.75, shield > 0 ? 'rgba(114,216,255,0.75)' : ready ? `rgba(255,210,74,${0.5 + 0.4 * Math.sin(now / 140)})` : 'rgba(255,255,255,0.12)');
  const pad = 6 * s;
  const face = { x: r.x + pad, y: r.y + pad, w: r.h - pad * 2, h: r.h - pad * 2 };
  drawFaceFrame(ctx, face, h.hp, h.maxHp, now);
  let hurt: FxView | null = null;
  let heal: FxView | null = null;
  let atk: FxView | null = null;
  for (let i = view.fx.length - 1; i >= 0; i--) {
    const f = view.fx[i];
    if (hurt === null && f.target === 'hero' && f.kind === 'hit') hurt = f;
    if (heal === null && f.target === 'hero' && f.kind === 'heal') heal = f;
    if (atk === null && f.target === 'enemy' && (f.kind === 'cast' || f.kind === 'hit' || f.kind === 'crit')) atk = f;
    if (hurt !== null && heal !== null && atk !== null) break;
  }
  drawHeroFace(ctx, face, {
    hp: h.hp,
    maxHp: h.maxHp,
    hurtAge: hurt === null ? 9999 : now - hurt.born,
    healAge: heal === null ? 9999 : now - heal.born,
    attackAge: atk === null ? 9999 : now - atk.born,
    now,
    classId: h.classId,
    advPortrait: h.adv?.portrait,
  });
  const x = face.x + face.w + 10 * s;
  const bw = r.x + r.w - pad - x;
  const hpRatio = h.hp / Math.max(1, h.maxHp);
  const hpColor = hpRatio > 0.6 ? '#4fbf6f' : hpRatio > 0.3 ? '#e0b040' : '#e04a4a';
  const hpMax = Math.max(12, Math.floor(face.h * 0.42));
  const hpStr = `${h.hp}`;
  text(ctx, hpStr, x, r.y + pad, 22 * s, hpColor, 'left', true, 'top', hpMax);
  if (shield > 0) {
    ctx.font = `bold ${fontPx(22 * s, hpMax)}px ${FONT}`;
    const hpW = ctx.measureText(hpStr).width;
    text(ctx, `+${shield}`, x + hpW + 5 * s, r.y + pad + 4 * s, 13 * s, '#72d8ff', 'left', true, 'top', Math.max(10, Math.floor(hpMax * 0.65)));
  }
  const hpY = r.y + r.h * 0.48;
  bar(ctx, x, hpY, bw, 12 * s, hpRatio, hpColor, 'combat.hero.hp');
  if (shield > 0) {
    const shRatio = Math.min(1, shield / Math.max(1, h.maxHp));
    ctx.fillStyle = 'rgba(114,216,255,0.85)';
    ctx.fillRect(x, hpY, bw * shRatio, Math.max(3, 4 * s));
  }
  bar(ctx, x, hpY + 18 * s, bw, 8 * s, h.combatGauge / GAUGE_MAX, ready ? '#ffd24a' : '#5aa0ff');
  const enc = state.encounter;
  if (ready && enc !== null && !isCheckPausing(enc)) {
    const tag = '내 차례 · 적 감속';
    const maxPx = Math.max(9, Math.floor(11.5 * s));
    text(ctx, fit(ctx, tag, bw, 10 * s, true, false, maxPx), r.x + r.w - pad, r.y + pad + 3 * s, 10 * s, '#ffe9a8', 'right', true, 'top', maxPx);
  }
  const hasMeleeRes = drawMeleeResourceBar(ctx, r, h, s, now);
  drawDebuffChips(ctx, h.debuffs, r.x, r.y - (hasMeleeRes ? 46 : 22) * s, s, now);
}

/** 근거리 3직업 고유 전투 자원 바 (전사 방패 각인 · 바바리안 분노 · 도적 약점 표식/은신) */
function drawMeleeResourceBar(ctx: CanvasRenderingContext2D, r: Rect, h: Hero, s: number, now: number): boolean {
  if (h.classId !== 'warrior' && h.classId !== 'barbarian' && h.classId !== 'rogue') return false;
  const bh = 21 * s;
  const by = r.y - bh - 4 * s;
  const pulse = 0.55 + 0.45 * Math.sin(now / 160);
  if (h.classId === 'warrior') {
    const marks = h.shieldMarks ?? 0;
    const full = marks >= 3;
    panel(ctx, { x: r.x, y: by, w: r.w, h: bh }, 0.85, full ? `rgba(255,210,74,${0.6 + 0.4 * pulse})` : 'rgba(201,160,82,0.55)');
    const pips = [0, 1, 2].map((i) => (i < marks ? '◆' : '◇')).join('');
    const label = UI.cards ? `방패 각인 ${pips} (${marks}/3)` : full ? `방패 각인 ${pips} · 스킬 방어무시!` : `방패 각인 ${pips} (${marks}/3 · 피해 -${marks * 4}%)`;
    text(ctx, fit(ctx, label, r.w - 12 * s, 10.5 * s, true, false, 13), r.x + r.w / 2, by + bh / 2 + 0.5, 10.5 * s, full ? '#ffe48a' : '#e6d5ad', 'center', true, 'middle', 13);
    return true;
  }
  if (h.classId === 'barbarian') {
    const rage = h.rage ?? 0;
    const full = rage >= 100;
    const enraged = rage >= 50;
    const col = full ? '#ff4a5a' : enraged ? '#ff9838' : '#d86848';
    panel(ctx, { x: r.x, y: by, w: r.w, h: bh }, 0.85, full ? `rgba(255,74,90,${0.6 + 0.4 * pulse})` : enraged ? 'rgba(255,152,56,0.7)' : 'rgba(180,90,70,0.5)');
    ctx.save();
    ctx.fillStyle = full ? 'rgba(255,74,90,0.34)' : enraged ? 'rgba(255,152,56,0.28)' : 'rgba(216,104,72,0.22)';
    ctx.fillRect(r.x + 2, by + 2, (r.w - 4) * Math.min(1, rage / 100), bh - 4);
    ctx.restore();
    const label = full ? '분노 100 · 다음 스킬 폭주 (+50% 게이지!)' : enraged ? `광폭화 · 분노 ${rage}/100 (피해 +18%)` : `분노 ${rage}/100`;
    text(ctx, fit(ctx, label, r.w - 12 * s, 10.5 * s, true, false, 13), r.x + r.w / 2, by + bh / 2 + 0.5, 10.5 * s, full ? '#ffd0d4' : col, 'center', true, 'middle', 13);
    return true;
  }
  const marks = h.comboMarks ?? 0;
  const full = marks >= 3;
  const ev = h.rogueEvade === true;
  panel(ctx, { x: r.x, y: by, w: r.w, h: bh }, 0.85, full || ev ? `rgba(192,132,255,${0.6 + 0.4 * pulse})` : 'rgba(155,115,210,0.55)');
  const pips = [0, 1, 2].map((i) => (i < marks ? '◆' : '◇')).join('');
  const label = full ? `약점 표식 ${pips} · 직업스킬 폭발!` : ev ? `표식 ${pips} · 연막 은신(회피 대기)` : `약점 표식 ${pips} (${marks}/3)`;
  text(ctx, fit(ctx, label, r.w - 12 * s, 10.5 * s, true, false, 13), r.x + r.w / 2, by + bh / 2 + 0.5, 10.5 * s, full || ev ? '#e8c4ff' : '#d2b4f2', 'center', true, 'middle', 13);
  return true;
}

/** 지속 피해 글자 → 디버프 종류 (피해 숫자 색·아이콘용) */
const DOT_KIND_BY_LABEL: ReadonlyMap<string, DebuffKind> = new Map((Object.keys(DEBUFF_LABEL) as DebuffKind[]).map((k) => [DEBUFF_LABEL[k], k]));

/** v1.9 디버프 아이콘 (코드로 그린다): 출혈 핏방울 · 독 거품 · 화상 불꽃 · 둔화 눈송이 · 약화 아래 화살 · 고통 번개 */
export function drawDebuffIcon(ctx: CanvasRenderingContext2D, kind: DebuffKind, cx: number, cy: number, size: number, color: string): void {
  const r = size / 2;
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.2, size * 0.13);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (kind === 'bleed') {
    // 핏방울
    ctx.moveTo(cx, cy - r);
    ctx.bezierCurveTo(cx + r * 0.9, cy - r * 0.05, cx + r * 0.75, cy + r, cx, cy + r);
    ctx.bezierCurveTo(cx - r * 0.75, cy + r, cx - r * 0.9, cy - r * 0.05, cx, cy - r);
    ctx.fill();
  } else if (kind === 'poison') {
    // 독 거품 셋
    ctx.arc(cx - r * 0.35, cy + r * 0.3, r * 0.5, 0, Math.PI * 2);
    ctx.moveTo(cx + r * 0.75, cy + r * 0.15);
    ctx.arc(cx + r * 0.4, cy + r * 0.15, r * 0.35, 0, Math.PI * 2);
    ctx.moveTo(cx + r * 0.25, cy - r * 0.55);
    ctx.arc(cx + r * 0.05, cy - r * 0.55, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'burn') {
    // 불꽃
    ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx + r * 0.95, cy - r * 0.1, cx + r * 0.55, cy + r * 0.85);
    ctx.quadraticCurveTo(cx, cy + r * 1.05, cx - r * 0.55, cy + r * 0.85);
    ctx.quadraticCurveTo(cx - r * 0.85, cy + r * 0.1, cx - r * 0.2, cy - r * 0.35);
    ctx.quadraticCurveTo(cx - r * 0.05, cy + r * 0.1, cx, cy - r);
    ctx.fill();
  } else if (kind === 'slow') {
    // 눈송이
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      ctx.moveTo(cx - Math.cos(a) * r, cy - Math.sin(a) * r);
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.stroke();
  } else if (kind === 'weaken') {
    // 아래로 꺾인 화살
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx, cy + r * 0.7);
    ctx.moveTo(cx - r * 0.6, cy + r * 0.15);
    ctx.lineTo(cx, cy + r * 0.8);
    ctx.lineTo(cx + r * 0.6, cy + r * 0.15);
    ctx.stroke();
  } else {
    // 고통: 번개
    ctx.moveTo(cx + r * 0.25, cy - r);
    ctx.lineTo(cx - r * 0.45, cy + r * 0.1);
    ctx.lineTo(cx + r * 0.05, cy + r * 0.1);
    ctx.lineTo(cx - r * 0.25, cy + r);
    ctx.lineTo(cx + r * 0.5, cy - r * 0.15);
    ctx.lineTo(cx, cy - r * 0.15);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawDebuffChips(ctx: CanvasRenderingContext2D, list: readonly Debuff[] | undefined, x0: number, y: number, s: number, now: number): void {
  let x = x0;
  for (const d of list ?? []) {
    if (d.ticks <= 0) continue;
    const label = `${DEBUFF_LABEL[d.kind]}${d.kind === 'poison' && d.stacks > 1 ? `×${d.stacks}` : ''} ${Math.ceil((d.ticks * TICK_MS) / 1000)}`;
    ctx.font = `bold ${fontPx(10 * s)}px ${FONT}`;
    const icon = 11 * s;
    const w = ctx.measureText(label).width + 12 * s + icon + 3 * s;
    const hgt = 17 * s;
    ctx.save();
    ctx.globalAlpha = d.ticks < 20 ? 0.55 + 0.45 * Math.sin(now / 90) : 1;
    ctx.fillStyle = 'rgba(10,8,6,0.85)';
    roundRect(ctx, x, y, w, hgt, hgt / 2);
    ctx.fill();
    ctx.strokeStyle = DEBUFF_COLOR[d.kind];
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
    drawDebuffIcon(ctx, d.kind, x + 6 * s + icon / 2, y + hgt / 2, icon, DEBUFF_COLOR[d.kind]);
    text(ctx, label, x + 6 * s + icon + 3 * s + (w - 12 * s - icon - 3 * s) / 2, y + 3 * s, 10 * s, DEBUFF_COLOR[d.kind], 'center', true);
    x += w + 4 * s;
  }
}

/** v2.0 막기 차례: 버튼 위에 어두운 막 + 방패 + 「막기!」 */
function drawDefenseLock(ctx: CanvasRenderingContext2D, r: Rect, s: number, now: number): void {
  ctx.save();
  ctx.fillStyle = 'rgba(16,10,10,0.72)';
  roundRect(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 4);
  ctx.fill();
  ctx.strokeStyle = `rgba(255,96,96,${0.55 + 0.3 * Math.sin(now / 140)})`;
  ctx.lineWidth = 2;
  ctx.stroke();
  const sz = Math.min(r.w, r.h) * 0.36;
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h * 0.42;
  ctx.fillStyle = 'rgba(200,190,170,0.85)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - sz * 0.6);
  ctx.lineTo(cx + sz * 0.5, cy - sz * 0.4);
  ctx.quadraticCurveTo(cx + sz * 0.48, cy + sz * 0.3, cx, cy + sz * 0.62);
  ctx.quadraticCurveTo(cx - sz * 0.48, cy + sz * 0.3, cx - sz * 0.5, cy - sz * 0.4);
  ctx.closePath();
  ctx.fill();
  text(ctx, '막기!', cx, r.y + r.h - 15 * s, 10 * s, '#ffb0a8', 'center', true, 'top', Math.max(9, Math.floor(r.h * 0.2)));
  ctx.restore();
}

function drawActions(ctx: CanvasRenderingContext2D, L: CombatLayout, state: GameState, enc: Encounter, view: CombatView): void {
  const s = L.s;
  const h = state.hero;
  const w = currentWeapon(h);
  const info = heroActionInfo(state, enc);
  // v2.0: 적 공격 패턴이 떠 있으면 막기 차례 → 공격 버튼을 방패 모양으로 잠근다
  const defLock = activeCheck(state) !== null;
  const ready = heroReady(h) && !defLock;
  const pulse = 0.55 + 0.45 * Math.sin(view.realMs / 120);
  const cs = [equippedClassSkill(h, 0), equippedClassSkill(h, 1)];
  const cdOf = (id: (typeof cs)[number] | undefined): { cd: number; max: number } | undefined => (id === undefined ? undefined : { cd: h.skillCds[id], max: effectiveCd(h, id) });
  const cds: Partial<Record<HeroAction, { cd: number; max: number }>> = {
    classSkill: cdOf(cs[0]),
    classSkill2: cdOf(cs[1]),
    weaponSkill: cdOf(w.skill),
  };
  const isMageMagic = h.classId === 'mage' && w.dmgType === 'magic';
  const guidedAct = isMageMagic && ready ? resolveSpellAction(state, view.spellGuide?.selectedAction ?? null) : null;
  const meleeAct = !isMageMagic && ready ? resolveMeleeAttackAction(state, view.meleeAttackAction ?? null) : null;

  // 마법사: '직업 2' 칸은 스크롤북 휠을 여는 버튼 (전투 행동이 아니라 늘 누를 수 있게 그린다)
  const mageBook = h.classId === 'mage';
  actionOrder(h).forEach((act, i) => {
    const r = L.actions[i];
    const isBook = mageBook && act === 'classSkill2';
    const a = isBook ? { label: '스크롤북', ok: true, note: UI.touch ? '눌러서 주문 고르기' : 'Q·E 누르고 있기' } : info[act];
    const usable = ready && a.ok && !isBook;
    const isGuided = isMageMagic && usable && guidedAct === act;
    const isMeleeSel = !isMageMagic && usable && meleeAct === act;
    const borderCol = isGuided
      ? `rgba(114,216,255,${0.7 + 0.3 * pulse})`
      : isMeleeSel
        ? `rgba(255,232,126,${0.78 + 0.22 * pulse})`
        : usable
          ? `rgba(255,210,74,${pulse})`
          : 'rgba(255,255,255,0.15)';
    panel(ctx, r, 0.82, borderCol);
    if (!ready && !defLock) {
      ctx.fillStyle = 'rgba(90,160,255,0.18)';
      const fh = r.h * (h.combatGauge / GAUGE_MAX);
      ctx.fillRect(r.x, r.y + r.h - fh, r.w, fh);
    }
    if (usable) {
      ctx.save();
      ctx.strokeStyle = isGuided
        ? `rgba(114,216,255,${0.75 + 0.25 * pulse})`
        : isMeleeSel
          ? `rgba(255,236,138,${0.82 + 0.18 * pulse})`
          : `rgba(255,210,74,${pulse})`;
      ctx.lineWidth = isGuided || isMeleeSel ? 3.5 : 3;
      ctx.strokeRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2);
      ctx.restore();
    }
    ctx.save();
    roundRect(ctx, r.x + 1, r.y + 1, Math.max(0, r.w - 2), Math.max(0, r.h - 2), 4);
    ctx.clip();
    const innerR: Rect = { x: r.x + 1, y: r.y + 1, w: Math.max(0, r.w - 2), h: Math.max(0, r.h - 2) };
    let hasArt = false;
    const actSkillId = act === 'classSkill' ? cs[0] : act === 'classSkill2' ? cs[1] : undefined;
    if (actSkillId !== undefined) {
      ctx.save();
      ctx.globalAlpha = usable ? 0.68 : a.ok ? 0.44 : 0.24;
      hasArt = drawSkillIcon(ctx, actSkillId, innerR, 3);
      ctx.restore();
    } else if (act === 'basic' || act === 'weaponSkill') {
      const eqIt = state.equipment[h.weaponIdx === 0 ? 'main' : 'sub'] ?? state.equipment.main;
      const wBaseId = eqIt?.baseId ?? h.weapons[h.weaponIdx];
      const padArt = Math.max(4, Math.round(Math.min(innerR.w, innerR.h) * 0.1));
      ctx.save();
      ctx.globalAlpha = usable ? 0.48 : a.ok ? 0.3 : 0.18;
      hasArt = drawItemIcon(ctx, innerR, wBaseId, false, padArt, eqIt?.artifactId);
      ctx.restore();
    }
    if (hasArt) {
      const topH = Math.max(14, Math.round(innerR.h * 0.26));
      const botH = Math.max(14, Math.round(innerR.h * 0.27));
      ctx.fillStyle = 'rgba(8,6,4,0.68)';
      ctx.fillRect(innerR.x, innerR.y, innerR.w, topH);
      ctx.fillStyle = 'rgba(8,6,4,0.34)';
      ctx.fillRect(innerR.x, innerR.y + topH, innerR.w, Math.max(0, innerR.h - topH - botH));
      ctx.fillStyle = 'rgba(8,6,4,0.74)';
      ctx.fillRect(innerR.x, innerR.y + innerR.h - botH, innerR.w, botH);
    }
    if (!a.ok) ctx.globalAlpha = 0.5;
    const tagMaxPx = Math.max(8, Math.floor(r.h * 0.19));
    const runeGlyph = isMageMagic && (act === 'basic' || act === 'classSkill' || act === 'weaponSkill' || act === 'classSkill2') ? `${SPELL_RUNE_GLYPH[act]} ` : '';
    const tag = mageBook && act === 'classSkill' ? '주문' : TAG[act];
    text(ctx, `${runeGlyph}${tag}`, r.x + 5 * s, r.y + 3 * s, 9 * s, isGuided ? '#72d8ff' : isMeleeSel ? '#fff2aa' : usable ? '#ffe9a8' : '#b0a283', 'left', true, 'top', tagMaxPx);
    const parts = a.label.split(' ');
    const fs = (UI.compact ? 13 : 12) * s;
    const nameMaxPx = Math.max(9, Math.floor(r.h * (parts.length > 1 ? 0.21 : 0.26)));
    const namePx = fontPx(fs, nameMaxPx);
    const nameTop = r.y + Math.max(fontPx(9 * s, tagMaxPx) + 5 * s, r.h * (parts.length > 1 ? 0.26 : 0.34));
    parts.forEach((p, k) => {
      const fitted = fit(ctx, p, Math.max(8, r.w - 6), fs, true, false, nameMaxPx);
      const ny = nameTop + k * (namePx + 2);
      if (hasArt) text(ctx, fitted, r.x + r.w / 2 + 1, ny + 1, fs, 'rgba(0,0,0,0.9)', 'center', true, 'top', nameMaxPx);
      text(ctx, fitted, r.x + r.w / 2, ny, fs, hasArt ? '#fff6dc' : '#ece0c2', 'center', true, 'top', nameMaxPx);
    });
    const noteMaxPx = Math.max(8, Math.floor(r.h * 0.2));
    const noteLabel = isGuided ? '별자리 결속 · 재클릭 즉시' : isMeleeSel ? '적 위 조작 · 재클릭 90%' : a.note;
    const noteStr = fit(ctx, noteLabel, Math.max(8, r.w - 6), 9 * s, true, false, noteMaxPx);
    text(ctx, noteStr, r.x + r.w / 2, r.y + r.h - fontPx(9 * s, noteMaxPx) - 3 * s, 9 * s, isGuided ? '#72d8ff' : isMeleeSel ? '#fff0a0' : a.ok ? (a.color ?? '#f6dc96') : '#ff9a9a', 'center', true, 'top', noteMaxPx);
    ctx.restore();
    const cd = cds[act];
    if (cd !== undefined && cd.cd > 0) cdOverlay(ctx, r, cd.cd / cd.max);
    if (defLock && !isBook) drawDefenseLock(ctx, r, s, view.realMs);
    pressFx(ctx, r);
    if (!UI.touch && !isBook) text(ctx, ACTION_KEY[i], r.x + r.w - 5 * s, r.y + 3 * s, 9 * s, '#b0a283', 'right', true, 'top', Math.max(8, Math.floor(r.h * 0.19)));
    if (view.pressed !== null && view.pressed.index === i) {
      const age = view.realMs - view.pressed.at;
      if (age < 220) {
        ctx.fillStyle = `rgba(255,255,255,${0.45 * (1 - age / 220)})`;
        ctx.fillRect(r.x, r.y, r.w, r.h);
      }
    }
  });
  // 마법사 스크롤북: 오른쪽 장비·물약 칸 위에 주문 쿨타임 줄
  if (mageBook) {
    const sp = combatSpellStrip(L);
    drawSpellStrip(ctx, state, sp.right, sp.bottom, sp.size, 'right');
  }
  const c = activeCheck(state);
  if (c !== null) {
    const nextT = c.type === 'multi' ? (beatTimesMs(c)[view.beatGrades.length] ?? c.impactTick * TICK_MS) : c.impactTick * TICK_MS;
    const dt = nextT - view.simMs;
    if (dt < 900 && dt > -300) {
      const a0 = L.actions[0];
      const a3 = L.actions[L.actions.length - 1];
      const box = { x: Math.min(a0.x, a3.x), y: Math.min(a0.y, a3.y), w: Math.max(a0.x + a0.w, a3.x + a3.w) - Math.min(a0.x, a3.x), h: Math.max(a0.y + a0.h, a3.y + a3.h) - Math.min(a0.y, a3.y) };
      ctx.save();
      ctx.fillStyle = 'rgba(8,6,4,0.55)';
      for (const r of L.actions) ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.restore();
      const clsCol = checkAccentColor(c.type, state.hero.classId);
      const urgentNote = isRangerPatternDefense(state)
        ? '약점 표적 요격 먼저!'
        : isRangedDefense(state)
          ? '비전 방벽 회전 먼저!'
          : isMeleePatternDefense(state)
            ? state.hero.classId === 'warrior'
              ? '방패 박스 막기 먼저!'
              : state.hero.classId === 'barbarian'
                ? '정면 가로베기 먼저!'
                : '그림자 도약 먼저!'
            : '판정 먼저!';
      text(ctx, urgentNote, box.x + box.w / 2, box.y + box.h / 2, 14 * s, clsCol, 'center', true, 'middle');
    }
  } else if (rangerMissingBow(state)) {
    const a0 = L.actions[0];
    const a3 = L.actions[L.actions.length - 1];
    const bx = Math.min(a0.x, a3.x);
    const bw = Math.max(a0.x + a0.w, a3.x + a3.w) - bx;
    const by = Math.min(a0.y, a3.y) - 24 * s;
    panel(ctx, { x: bx, y: by, w: bw, h: 20 * s }, 0.88, '#ff6a5a');
    text(ctx, fit(ctx, '[주의] 활 미장착 — 가방에서 활을 다시 장착해야 공격·스킬 사용 가능', bw - 12, 11 * s, true, false, 13), bx + bw / 2, by + 10 * s, 11 * s, '#ffd2c8', 'center', true, 'middle', 13);
  }
}

function drawButtons(ctx: CanvasRenderingContext2D, L: CombatLayout, state: GameState, enc: Encounter, view: CombatView): void {
  const s = L.s;
  const h = state.hero;
  const active = activeCheck(state);
  const cur = currentWeapon(h);
  const other = WEAPONS[h.weapons[h.weaponIdx === 0 ? 1 : 0]];

  // 스왑
  const pulse = active !== null && active.type === 'swap';
  panel(ctx, L.swap, 0.75, pulse ? '#5aa0ff' : 'rgba(255,255,255,0.15)');
  if (pulse) {
    ctx.save();
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(view.realMs / 90);
    ctx.strokeStyle = '#5aa0ff';
    ctx.lineWidth = 4;
    ctx.strokeRect(L.swap.x - 2, L.swap.y - 2, L.swap.w + 4, L.swap.h + 4);
    ctx.restore();
  }
  ctx.save();
  roundRect(ctx, L.swap.x + 1, L.swap.y + 1, L.swap.w - 2, L.swap.h - 2, 4);
  ctx.clip();
  const swapMainMax = Math.max(10, Math.floor(L.swap.h * 0.36));
  const swapSubMax = Math.max(9, Math.floor(L.swap.h * 0.24));
  text(ctx, '⇄ 스왑', L.swap.x + L.swap.w / 2, L.swap.y + L.swap.h * 0.32, (UI.compact ? 18 : 15) * s, '#ece0c2', 'center', true, 'middle', swapMainMax);
  text(ctx, fit(ctx, `${cur.name} → ${other.name}`, Math.max(12, L.swap.w - 10), 11 * s, true, false, swapSubMax), L.swap.x + L.swap.w / 2, L.swap.y + L.swap.h * 0.72, 11 * s, '#c9bb98', 'center', true, 'middle', swapSubMax);
  ctx.restore();
  if (!UI.touch) text(ctx, 'R', L.swap.x + L.swap.w - 6 * s, L.swap.y + L.swap.h - 14 * s, 10 * s, '#b0a283', 'right', true, 'top', 12);
  cdOverlay(ctx, L.swap, h.swapCd / 20);
  pressFx(ctx, L.swap);

  // 소모품
  const itemBtn = (r: Rect, label: string, count: number, key: string): void => {
    panel(ctx, r, 0.75);
    ctx.save();
    roundRect(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 4);
    ctx.clip();
    if (count <= 0) ctx.globalAlpha = 0.35;
    const labMax = Math.max(9, Math.floor(r.h * 0.32));
    const cntMax = Math.max(10, Math.floor(r.h * 0.34));
    text(ctx, fit(ctx, label, Math.max(8, r.w - 6), 13 * s, true, false, labMax), r.x + r.w / 2, r.y + r.h * 0.3, 13 * s, '#ece0c2', 'center', true, 'middle', labMax);
    text(ctx, `×${count}`, r.x + r.w / 2, r.y + r.h * 0.7, 14 * s, '#f6dc96', 'center', true, 'middle', cntMax);
    ctx.restore();
    if (!UI.touch) text(ctx, key, r.x + r.w - 6 * s, r.y + r.h - 14 * s, 10 * s, '#b0a283', 'right', true, 'top', 12);
    cdOverlay(ctx, r, h.itemCd / 10);
    pressFx(ctx, r);
  };
  const thr = CLASSES[h.classId].throwable;
  if (thr !== null) itemBtn(L.axe, ITEM_BASES[thr].short, bagCount(state, thr), '2');
  itemBtn(L.potion, '물약', bagCount(state, 'potion'), '1');

  // 후퇴
  panel(ctx, L.retreat, 0.75, 'rgba(224,98,74,0.6)');
  const training = state.training === true;
  const duel = state.rival !== null && !training;
  ctx.save();
  roundRect(ctx, L.retreat.x + 1, L.retreat.y + 1, L.retreat.w - 2, L.retreat.h - 2, 4);
  ctx.clip();
  const retMainMax = Math.max(10, Math.floor(L.retreat.h * 0.4));
  const retSubMax = Math.max(9, Math.floor(L.retreat.h * 0.28));
  text(ctx, training ? '나가기' : duel ? (state.cards !== undefined ? '나가기' : '항복') : '후퇴', L.retreat.x + L.retreat.w / 2, L.retreat.y + L.retreat.h * 0.32, 16 * s, training ? '#d2ffe0' : '#ffd0d0', 'center', true, 'middle', retMainMax);
  text(ctx, fit(ctx, training ? '로비로 복귀' : duel ? (state.cards !== undefined ? '시험 그만하기' : '결투 포기') : `성공 ${retreatChance(state, enc)}%`, Math.max(12, L.retreat.w - 10), 12 * s, true, false, retSubMax), L.retreat.x + L.retreat.w / 2, L.retreat.y + L.retreat.h * 0.74, 12 * s, '#ece0c2', 'center', true, 'middle', retSubMax);
  ctx.restore();
  if (!UI.touch) text(ctx, 'X', L.retreat.x + L.retreat.w - 6 * s, L.retreat.y + L.retreat.h - 14 * s, 10 * s, '#b0a283', 'right', true, 'top', 12);
  cdOverlay(ctx, L.retreat, h.retreatCd / 50);
  pressFx(ctx, L.retreat);
}

// ---- 스킬체크 ---------------------------------------------------------------

/** 직업별 방어 스타일 강조 색 (레인저: 에메랄드 요격 · 마법사: 청옥 비전 역장 · 근접: 기존 색) */
function checkAccentColor(type: CheckType, classId: ClassId): string {
  if (type === 'swap') return TYPE_COLOR.swap;
  if (classId === 'ranger' && (type === 'parry' || type === 'swipe' || type === 'multi')) return '#5ee88a';
  if (classId === 'mage' && (type === 'parry' || type === 'swipe' || type === 'multi')) return '#72d8ff';
  return TYPE_COLOR[type];
}

/** 판정 종류별 마우스(PC) / 터치 동작 — 중앙 원 → 목표 원 슬링 패링 & 연속 공격 좌↔우 진자 왕복 */
function keyGlyph(c: Check, classId: ClassId): { key: string; touch: string; verb: string } {
  if (c.bossTag === 'tripleSlash') {
    return { key: '3방향 연속 넣기', touch: '3방향 연속 넣기', verb: '왕의 3연 참격!' };
  }
  if (c.bossTag === 'hellEruption') {
    if (classId === 'mage') return { key: '연속 궤도 회전', touch: '연속 궤도 회전', verb: `심연 업화 대폭발 ×${c.beats}!` };
    return { key: '좌↔우 진자 왕복', touch: '좌↔우 진자 왕복', verb: `심연 업화 대폭발 ×${c.beats}!` };
  }
  if (classId === 'ranger') {
    switch (c.type) {
      case 'swap':
        return { key: '목표 ⇄ 넣기', touch: '목표 ⇄ 넣기', verb: '근접 스왑 방어!' };
      case 'swipe':
        return c.dir === 'left' ? { key: '← 목표 원 넣기', touch: '← 목표 원 넣기', verb: '왼쪽 표적 요격!' } : { key: '목표 원 넣기 →', touch: '목표 원 넣기 →', verb: '오른쪽 표적 요격!' };
      case 'multi':
        return { key: '좌↔우 진자 왕복', touch: '좌↔우 진자 왕복', verb: `연속 요격 ×${c.beats}` };
      case 'parry':
        return { key: '목표 원 넣기', touch: '목표 원 넣기', verb: '약점 요격 사격!' };
      case 'support':
        return { key: '목표 원 넣기', touch: '목표 원 넣기', verb: '후위 견제 사격' };
    }
  }
  if (classId === 'mage') {
    switch (c.type) {
      case 'swap':
        return { key: '방벽 회전 / R', touch: '방벽 회전 / 스왑', verb: '관통창 방벽 정렬!' };
      case 'swipe':
        return { key: '궤도 정면 회전', touch: '궤도 정면 회전', verb: '광역 파동 방벽 상쇄!' };
      case 'multi':
        return { key: '연속 궤도 회전', touch: '연속 궤도 회전', verb: `연속 방벽 반사 ×${c.beats}` };
      case 'parry':
        return { key: '궤도 회전 (◎)', touch: '궤도 회전 (◎)', verb: '비전 방벽 궤도 회전!' };
      case 'support':
        return { key: '궤도 회전', touch: '궤도 회전', verb: '후위 투사체 반사' };
    }
  }
  switch (c.type) {
    case 'swap':
      return { key: '목표 ⇄ 넣기', touch: '목표 ⇄ 넣기', verb: '스왑 막기!' };
    case 'swipe':
      return c.dir === 'left' ? { key: '← 목표 원 넣기', touch: '← 목표 원 넣기', verb: '왼쪽으로 회피!' } : { key: '목표 원 넣기 →', touch: '목표 원 넣기 →', verb: '오른쪽으로 회피!' };
    case 'multi':
      return { key: '좌↔우 진자 왕복', touch: '좌↔우 진자 왕복', verb: `진자 흘려내기 ×${c.beats}` };
    case 'parry':
      return { key: '목표 원 넣기', touch: '목표 원 넣기', verb: '받아치기!' };
    case 'support':
      return { key: '목표 원 넣기', touch: '목표 원 넣기', verb: '지원 공격 쳐내기' };
  }
}

/** 키캡 그림: 둥근 네모 + 글자 (큰 것은 판정선, 작은 것은 레인 위를 흘러오는 표시) */
function keycap(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, label: string, color: string, alpha = 1, fill = 'rgba(18,14,10,0.92)'): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, cx - w / 2, cy - h / 2 + 3, w, h, Math.min(8, h * 0.2));
  ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, cx - w / 2, cy - h / 2, w, h, Math.min(8, h * 0.2));
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.5, h * 0.06);
  ctx.stroke();
  const fs = label.length > 2 ? h * 0.34 : h * 0.52;
  text(ctx, label, cx, cy + 1, fs, color, 'center', true, 'middle');
  ctx.restore();
}

/** 레인이 미리 보여 주는 시간 (이만큼 앞서 오른쪽 끝에서 들어온다) */
const LANE_MS = 1600;

/**
 * 판정 UI: 몬스터 그림과 겹치지 않게 아래쪽 '판정 레인'에 모은다.
 *  - 레인 왼쪽의 큰 키(판정선): 지금 눌러야 할 키 + 줄어드는 원 (원이 키에 닿는 순간 누른다)
 *  - 레인 위: 들어오는 공격이 작은 키로 흘러와 큰 키에 닿을 때 누른다 (여러 개·박자도 한눈에)
 *  - 화면 테두리: 공격 종류 색으로 번쩍인다 (가까워질수록 진하게)
 *  - 공격하는 상대 머리 위에 ! 표시
 */
/** 그로기 상태의 선두 몬스터 위에 직업별 피니시 기믹 UI를 그린다 (도적 약점 원 · 전사 차징 원 · 바바리안 수직 긋기) */
function drawGroggyOverlay(ctx: CanvasRenderingContext2D, L: CombatLayout, w: number, h: number, state: GameState, enc: Encounter, view: CombatView): void {
  const leader = state.monsters[enc.leaderId];
  if (leader === undefined || !leader.alive || leader.groggy <= 0 || (leader.groggyHitsLeft ?? 0) <= 0) return;
  const cls = state.hero.classId;
  const s = L.s;
  const now = view.realMs;

  if (cls === 'rogue') {
    const spots = rogueGroggySpots(w, h, state);
    let firstAlive = true;
    for (const sp of spots) {
      ctx.save();
      if (sp.hit) {
        // 이미 찌른 약점은 희미한 격파 흔적만 남긴다
        ctx.strokeStyle = 'rgba(216,166,255,0.32)';
        ctx.lineWidth = 2;
        const xr = sp.r * 0.4;
        ctx.beginPath();
        ctx.moveTo(sp.x - xr, sp.y - xr);
        ctx.lineTo(sp.x + xr, sp.y + xr);
        ctx.moveTo(sp.x + xr, sp.y - xr);
        ctx.lineTo(sp.x - xr, sp.y + xr);
        ctx.stroke();
        ctx.restore();
        continue;
      }
      const pulse = 1 + 0.08 * Math.sin(now / 110 + sp.index * 1.4);
      const R = sp.r * pulse;
      // 바깥 원 (보라-붉은 표적)
      ctx.fillStyle = 'rgba(28,12,42,0.62)';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d8a6ff';
      ctx.lineWidth = 2.6 * s;
      ctx.stroke();
      // 중간 원
      ctx.strokeStyle = 'rgba(255,220,130,0.75)';
      ctx.lineWidth = 1.4 * s;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, R * 0.56, 0, Math.PI * 2);
      ctx.stroke();
      // 정중앙 급소 코어 (누르는 위치가 여기 가까울수록 추가 피해)
      ctx.fillStyle = '#ffd24a';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, Math.max(3.5, R * 0.2), 0, Math.PI * 2);
      ctx.fill();
      // 짧은 십자 조준선
      ctx.strokeStyle = 'rgba(255,244,210,0.85)';
      ctx.lineWidth = 1.2;
      const cl = R * 0.34;
      const cg = R * 0.18;
      ctx.beginPath();
      ctx.moveTo(sp.x - cl - cg, sp.y);
      ctx.lineTo(sp.x - cg, sp.y);
      ctx.moveTo(sp.x + cg, sp.y);
      ctx.lineTo(sp.x + cl + cg, sp.y);
      ctx.moveTo(sp.x, sp.y - cl - cg);
      ctx.lineTo(sp.x, sp.y - cg);
      ctx.moveTo(sp.x, sp.y + cg);
      ctx.lineTo(sp.x, sp.y + cl + cg);
      ctx.stroke();
      if (firstAlive) {
        text(ctx, '약점', sp.x, sp.y - R - 3 * s, 10.5 * s, '#ffe9a8', 'center', true, 'bottom', 13);
        firstAlive = false;
      }
      ctx.restore();
    }
    return;
  }

  if (cls === 'warrior') {
    const wc = warriorChargeCircle(w, h, state);
    if (wc === null) return;
    const ch = Math.max(0, Math.min(1, view.warriorCharge ?? 0));
    const charging = ch > 0;
    const maxReady = ch >= 0.9;
    const jitter = charging ? (1 + ch * 2.4) * Math.sin(now / 28) : 0;
    const cx = wc.cx + jitter;
    const cy = wc.cy;
    const pulse = charging ? 1 + ch * 0.14 : 1 + 0.06 * Math.sin(now / 130);
    const R = wc.r * pulse;

    ctx.save();
    // 차징 중일 때 바깥에서 원 중심으로 빨려 들어가는 황금 에너지 입자
    if (charging) {
      const count = 12;
      for (let i = 0; i < count; i++) {
        const phase = (now / 520 + i / count) % 1;
        const ang = (Math.PI * 2 * i) / count + now / 700;
        const dist = R * (2.25 - phase * 1.65);
        const px = cx + Math.cos(ang) * dist;
        const py = cy + Math.sin(ang) * dist;
        ctx.fillStyle = maxReady ? '#ffffff' : '#ffd24a';
        ctx.globalAlpha = Math.sin(phase * Math.PI) * (0.45 + 0.55 * ch);
        ctx.beginPath();
        ctx.arc(px, py, (2.2 + 2.4 * ch) * s, 0, Math.PI * 2);
        ctx.fill();
      }
      if (maxReady) {
        const ringT = (now % 420) / 420;
        ctx.strokeStyle = '#fff5cc';
        ctx.lineWidth = 3 * (1 - ringT);
        ctx.globalAlpha = 0.85 * (1 - ringT);
        ctx.beginPath();
        ctx.arc(cx, cy, R * (1 + ringT * 0.75), 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    // 원 바탕
    ctx.globalAlpha = 1;
    ctx.fillStyle = maxReady ? 'rgba(90,62,14,0.82)' : charging ? 'rgba(54,36,10,0.78)' : 'rgba(24,18,10,0.68)';
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    // 기본 테두리
    ctx.strokeStyle = charging ? 'rgba(255,210,74,0.45)' : '#ffd24a';
    ctx.lineWidth = 3 * s;
    ctx.stroke();
    // 차징 진행 아크
    if (charging) {
      ctx.strokeStyle = maxReady ? '#ffffff' : '#ffd24a';
      ctx.lineWidth = 6 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ch);
      ctx.stroke();
    }
    // 차징 중일 때: 이탈 경계선(exitR) 점선 원 + 현재 드래그 연결선 표시
    if (charging) {
      ctx.save();
      ctx.setLineDash([5 * s, 4 * s]);
      ctx.strokeStyle = maxReady ? '#ffffff' : 'rgba(255,224,112,0.85)';
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.arc(wc.cx, wc.cy, wc.exitR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      const ptr = view.warriorChargePos;
      if (ptr !== undefined && ptr !== null) {
        ctx.strokeStyle = maxReady ? '#ffffff' : '#ffd24a';
        ctx.lineWidth = 3 * s;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(wc.cx, wc.cy);
        ctx.lineTo(ptr.x, ptr.y);
        ctx.stroke();
        ctx.fillStyle = '#fff5cc';
        ctx.beginPath();
        ctx.arc(ptr.x, ptr.y, 4.5 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    // 안쪽 라벨
    if (charging) {
      text(ctx, maxReady ? 'MAX!' : `${Math.round(ch * 100)}%`, cx, cy - 7 * s, 16 * s, maxReady ? '#ffffff' : '#ffd24a', 'center', true, 'middle', 22);
      text(ctx, '원 밖으로 →', cx, cy + 12 * s, 10 * s, '#fff2c4', 'center', true, 'middle', 13);
    } else {
      text(ctx, '꾹 누르기', cx, cy - 7 * s, 12.5 * s, '#ffd24a', 'center', true, 'middle', 16);
      text(ctx, '원 밖으로 →', cx, cy + 10 * s, 10 * s, '#ece0c2', 'center', true, 'middle', 13);
    }
    // 차징 중 원 밖 이탈 유도 화살표 (좌·우 바깥 방향)
    if (charging) {
      const slide = ((now % 620) / 620) * 24 * s;
      ctx.strokeStyle = maxReady ? '#ffffff' : '#ffd24a';
      ctx.lineWidth = 3 * s;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.85;
      for (const dirSign of [1, -1] as const) {
        const ax = wc.cx + dirSign * (wc.exitR + 10 * s + slide);
        ctx.beginPath();
        ctx.moveTo(ax - dirSign * 12 * s, wc.cy);
        ctx.lineTo(ax + dirSign * 6 * s, wc.cy);
        ctx.moveTo(ax - dirSign * 1 * s, wc.cy - 7 * s);
        ctx.lineTo(ax + dirSign * 6 * s, wc.cy);
        ctx.lineTo(ax - dirSign * 1 * s, wc.cy + 7 * s);
        ctx.stroke();
      }
    }
    ctx.restore();
    return;
  }

  if (cls === 'barbarian') {
    const bz = barbarianCrushZone(w, h, state);
    if (bz === null) return;
    const { cx, topY, botY } = bz;
    const span = Math.max(60, botY - topY);
    const prog = (now % 760) / 760;
    const curY = topY + span * prog;

    ctx.save();
    // 상단→하단 세로 긋기 트랙 (어두운 외곽 Halo + 고대비 금백색 점선으로 붉은 몬스터 위에서도 선명하게)
    ctx.strokeStyle = 'rgba(6,4,10,0.88)';
    ctx.lineWidth = 18 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, topY);
    ctx.lineTo(cx, botY);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,214,96,0.34)';
    ctx.lineWidth = 11 * s;
    ctx.beginPath();
    ctx.moveTo(cx, topY);
    ctx.lineTo(cx, botY);
    ctx.stroke();
    // 중앙 고대비 밝은 황금-백색 점선
    ctx.setLineDash([8 * s, 6 * s]);
    ctx.strokeStyle = '#fff0a8';
    ctx.lineWidth = 3.2 * s;
    ctx.beginPath();
    ctx.moveTo(cx, topY);
    ctx.lineTo(cx, botY);
    ctx.stroke();
    ctx.setLineDash([]);
    // 상단 시작 원 + 하단 충격 표적
    ctx.fillStyle = 'rgba(12,8,10,0.92)';
    ctx.strokeStyle = '#ffe27a';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.arc(cx, topY, 16 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    text(ctx, '▼', cx, topY + 1, 13 * s, '#ffffff', 'center', true, 'middle', 16);
    // 하단 충격 지점 원
    ctx.fillStyle = 'rgba(12,8,10,0.68)';
    ctx.beginPath();
    ctx.arc(cx, botY, 19 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffdf72';
    ctx.lineWidth = 2.8 * s;
    ctx.stroke();
    // 아래로 흐르는 붉은 내리찍기 화살표 펄스
    ctx.globalAlpha = Math.sin(prog * Math.PI);
    ctx.fillStyle = '#ff3a3a';
    ctx.beginPath();
    ctx.arc(cx, curY, 9 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff0e6';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(cx - 11 * s, curY - 4 * s);
    ctx.lineTo(cx, curY + 8 * s);
    ctx.lineTo(cx + 11 * s, curY - 4 * s);
    ctx.stroke();
    ctx.restore();
  }
  if (cls === 'ranger') {
    const sn = rangerSnipeRing(w, h, state, now);
    if (sn === null) return;
    const { cx, cy, targetR, curR, timingScore } = sn;
    const hot = timingScore >= 82;
    ctx.save();
    ctx.fillStyle = hot ? 'rgba(32,68,36,0.72)' : 'rgba(14,26,18,0.68)';
    ctx.beginPath();
    ctx.arc(cx, cy, targetR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hot ? '#ffd24a' : '#6fe08a';
    ctx.lineWidth = 3 * s;
    ctx.stroke();
    ctx.fillStyle = hot ? '#ffffff' : '#ffd24a';
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(4, targetR * 0.24), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,255,230,0.8)';
    ctx.lineWidth = 1.4;
    const arm = targetR * 1.35;
    ctx.beginPath();
    ctx.moveTo(cx - arm, cy);
    ctx.lineTo(cx - targetR * 0.35, cy);
    ctx.moveTo(cx + targetR * 0.35, cy);
    ctx.lineTo(cx + arm, cy);
    ctx.moveTo(cx, cy - arm);
    ctx.lineTo(cx, cy - targetR * 0.35);
    ctx.moveTo(cx, cy + targetR * 0.35);
    ctx.lineTo(cx, cy + arm);
    ctx.stroke();
    ctx.strokeStyle = hot ? '#fff3a8' : '#7ef2a6';
    ctx.lineWidth = (hot ? 4.5 : 3) * s;
    ctx.beginPath();
    ctx.arc(cx, cy, curR, 0, Math.PI * 2);
    ctx.stroke();
    text(ctx, hot ? '지금 발사!' : '심장 관통', cx, cy + targetR + 10 * s, 12 * s, hot ? '#ffd24a' : '#c8ffd8', 'center', true, 'top', 15);
    ctx.restore();
  }
}

function drawRangerAimOverlay(ctx: CanvasRenderingContext2D, L: CombatLayout, w: number, h: number, state: GameState, view: CombatView): void {
  const pull = view.rangerPull ?? null;
  const aim = rangerAimTarget(w, h, state, view.realMs, pull?.at ?? null);
  if (aim === null) return;
  const s = L.s;
  const { cx, cy, r, ringR, focusBonus, sweetRatio } = aim;
  const marked = state.hero.nextCrit;
  const focused = focusBonus >= 10;
  const sweetPct = RANGER_AIM_MAX_PCT + (state.hero.mods?.aimSweetPct ?? 0);

  ctx.save();
  ctx.fillStyle = marked ? 'rgba(46,38,14,0.34)' : 'rgba(14,32,20,0.32)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = marked ? '#ffd24a' : 'rgba(111,224,138,0.85)';
  ctx.lineWidth = 2.4 * s;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(236,224,194,0.62)';
  ctx.lineWidth = 1.4 * s;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = focused || marked ? 'rgba(255,210,74,0.45)' : 'rgba(255,210,74,0.28)';
  ctx.beginPath();
  ctx.arc(cx, cy, r * sweetRatio, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = focused || marked ? '#ffffff' : '#ffd24a';
  ctx.lineWidth = 1.8 * s;
  ctx.stroke();
  ctx.fillStyle = '#ffd24a';
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(3, r * 0.1), 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = focused ? '#fff4b8' : 'rgba(126,242,166,0.82)';
  ctx.lineWidth = (focused ? 3 : 2) * s;
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
  ctx.stroke();
  if (ringR <= Math.max(4.5, r * 0.14)) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(2.5, ringR), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = marked ? '#ffe9a8' : 'rgba(220,255,230,0.85)';
  ctx.lineWidth = 1.5;
  const g0 = r * 0.42;
  const g1 = r * 1.15;
  ctx.beginPath();
  ctx.moveTo(cx - g1, cy);
  ctx.lineTo(cx - g0, cy);
  ctx.moveTo(cx + g0, cy);
  ctx.lineTo(cx + g1, cy);
  ctx.moveTo(cx, cy - g1);
  ctx.lineTo(cx, cy - g0);
  ctx.moveTo(cx, cy + g0);
  ctx.lineTo(cx, cy + g1);
  ctx.stroke();

  // 시위 (누른 곳 → 지금 손가락)
  if (pull !== null) {
    const drawn = Math.max(0, pull.y - pull.y0);
    ctx.strokeStyle = drawn >= 24 * s ? '#e8ffe0' : 'rgba(232,255,224,0.5)';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(pull.x0 - r * 0.7, pull.y0);
    ctx.lineTo(pull.x, pull.y);
    ctx.lineTo(pull.x0 + r * 0.7, pull.y0);
    ctx.stroke();
  }
  const cap = pull !== null ? (focused ? '지금 놓기!' : `당기는 중 · 원이 가장 작을 때 놓기 (${sweetPct}%)`) : marked ? `표식 치명타! 누르고 아래로 당기기` : '과녁을 누르고 아래로 당겼다가 놓기';
  text(ctx, cap, cx, cy - r - 6 * s, 11.5 * s, marked || focused ? '#ffd24a' : '#c8ffd8', 'center', true, 'bottom', 14);
  ctx.restore();
}

function drawCheckOverlay(ctx: CanvasRenderingContext2D, L: CombatLayout, h: number, state: GameState, enc: Encounter, view: CombatView): void {
  const s = L.s;
  const c = activeCheck(state);
  const lane = L.lane;
  const now = view.simMs;
  const w = lane.x * 2 + lane.w;

  // 방향 2 (v0.58): 근거리 3직업 전용 수행형 방어 (전사 방패 박스 · 바바리안 정면 가로베기 · 도적 그림자 스텝)
  if (isMeleePatternDefense(state)) {
    if (c === null) return;
    const attacker = state.monsters[c.monsterId];
    if (attacker !== undefined) {
      const eg = enemyGeom(L, h, enc.distance);
      const lead = c.monsterId === enc.leaderId;
      const ax = lead ? eg.cx : eg.cx + (enc.followerIds.indexOf(c.monsterId) % 2 === 0 ? -1 : 1) * eg.size * 0.5;
      const ay = (lead ? eg.ground - eg.size * 1.05 : eg.ground - h * 0.04 - eg.size * 0.62) - 6 * s;
      const bob = Math.sin(view.realMs / 90) * 3 * s;
      note(ctx, ax, ay + bob, 14 * s, '!', checkAccentColor(c.type, state.hero.classId), 0.95);
    }
    drawMeleeDefenseOverlay(ctx, w, h, state, c, view.meleeDefense ?? null, now, view.realMs, view.defenseWindowless === true);
    return;
  }

  // QA 12: 레인저는 리듬게임·타이밍 판정을 완전히 삭제하고 순수 패턴 수행(약점 표적 요격)만 표시한다
  if (isRangerPatternDefense(state)) {
    if (c === null) return;
    const attacker = state.monsters[c.monsterId];
    if (attacker !== undefined) {
      const eg = enemyGeom(L, h, enc.distance);
      const lead = c.monsterId === enc.leaderId;
      const ax = lead ? eg.cx : eg.cx + (enc.followerIds.indexOf(c.monsterId) % 2 === 0 ? -1 : 1) * eg.size * 0.5;
      const ay = (lead ? eg.ground - eg.size * 1.05 : eg.ground - h * 0.04 - eg.size * 0.62) - 6 * s;
      const bob = Math.sin(view.realMs / 90) * 3 * s;
      note(ctx, ax, ay + bob, 14 * s, '!', checkAccentColor(c.type, state.hero.classId), 0.95);
    }
    drawRangerInterceptOverlay(ctx, w, h, state, c, view.rangerIntercept ?? null, now, view.realMs, view.defenseWindowless === true);
    return;
  }

  // QA 1·1-1·11: 마법사 등 원거리 무기 장착 시 하단 리듬 레인 대신 고속 위험 구역 회피 아레나를 표시한다
  if (isRangedDefense(state)) {
    if (c === null) return;
    const attacker = state.monsters[c.monsterId];
    if (attacker !== undefined) {
      const eg = enemyGeom(L, h, enc.distance);
      const lead = c.monsterId === enc.leaderId;
      const ax = lead ? eg.cx : eg.cx + (enc.followerIds.indexOf(c.monsterId) % 2 === 0 ? -1 : 1) * eg.size * 0.5;
      const ay = (lead ? eg.ground - eg.size * 1.05 : eg.ground - h * 0.04 - eg.size * 0.62) - 6 * s;
      const bob = Math.sin(view.realMs / 90) * 3 * s;
      note(ctx, ax, ay + bob, 14 * s, '!', checkAccentColor(c.type, state.hero.classId), 0.95);
    }
    drawRangedEvadeOverlay(ctx, w, h, state, c, view.rangedDodge ?? null, view.beatGrades, now, view.realMs, view.defenseWindowless === true);
    return;
  }

  // 하단 리듬 타이밍 레인 (노트가 양쪽에서 중앙 과녁으로 모여드는 박자 기준선)
  ctx.save();
  ctx.fillStyle = c === null ? 'rgba(12,9,6,0.42)' : 'rgba(12,9,6,0.78)';
  roundRect(ctx, lane.x, lane.y, lane.w, lane.h, 8 * s);
  ctx.fill();
  ctx.strokeStyle = c === null ? 'rgba(168,131,76,0.35)' : 'rgba(201,160,82,0.88)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  const R = Math.min(lane.h * 0.42, 26 * s);
  const centerX = lane.x + lane.w / 2;
  const cy = lane.y + lane.h / 2;
  const halfSpan = Math.max(36, lane.w / 2 - R - 12 * s);

  if (c === null) {
    ctx.save();
    ctx.strokeStyle = 'rgba(201,160,82,0.18)';
    ctx.lineWidth = 1.5 * s;
    ctx.beginPath();
    ctx.moveTo(lane.x + 12 * s, cy);
    ctx.lineTo(centerX - R - 6 * s, cy);
    ctx.moveTo(centerX + R + 6 * s, cy);
    ctx.lineTo(lane.x + lane.w - 12 * s, cy);
    ctx.stroke();
    ctx.restore();
    receptor(ctx, centerX, cy, R, 'rgba(201,160,82,0.4)', 0.8, s);
    const idleMaxPx = Math.max(9, Math.floor(lane.h * 0.34));
    text(ctx, fit(ctx, '공격이 오면 중앙 원을 목표 원으로 빠르게 드래그 (연속 공격은 좌↔우 왕복)', lane.w - 16 * s, 11 * s, false, false, idleMaxPx), centerX, lane.y - fontPx(11 * s, idleMaxPx) - 3 * s, 11 * s, 'rgba(201,160,82,0.55)', 'center', false, 'top', idleMaxPx);
    return;
  }

  const cls = state.hero.classId;
  const color = checkAccentColor(c.type, cls);
  const g = keyGlyph(c, cls);
  const win = windowsFor(c, state.hero.gear.judgeMs, (state.hero.pk?.gap ?? 0) > 0);

  // 공격하는 상대 머리 위 !
  const attacker = state.monsters[c.monsterId];
  if (attacker !== undefined) {
    const eg = enemyGeom(L, h, enc.distance);
    const lead = c.monsterId === enc.leaderId;
    const ax = lead ? eg.cx : eg.cx + (enc.followerIds.indexOf(c.monsterId) % 2 === 0 ? -1 : 1) * eg.size * 0.5;
    const ay = (lead ? eg.ground - eg.size * 1.05 : eg.ground - h * 0.04 - eg.size * 0.62) - 6 * s;
    const bob = Math.sin(view.realMs / 90) * 3 * s;
    note(ctx, ax, ay + bob, 14 * s, '!', color, 0.95);
  }

  // 판정 시각들
  const marks: { t: number; c: Check; beat: number }[] = [];
  for (const k of enc.checks) {
    if (k.grade !== null) continue;
    if (k.type === 'multi') beatTimesMs(k).forEach((t, i) => marks.push({ t, c: k, beat: i }));
    else marks.push({ t: k.impactTick * TICK_MS, c: k, beat: 0 });
  }

  // 등급 구간 띠
  const bands: [number, string, number][] = [
    [win.good, GRADE_COLOR.good, 0.14],
    [win.great, GRADE_COLOR.great, 0.19],
    [win.perfect, GRADE_COLOR.perfect, 0.34],
  ];
  ctx.save();
  for (const [ms, col, a] of bands) {
    const bw = Math.max(2.5 * s, (ms / LANE_MS) * halfSpan);
    ctx.globalAlpha = a;
    ctx.fillStyle = col;
    ctx.fillRect(centerX - bw, lane.y + 4 * s, bw * 2, lane.h - 8 * s);
  }
  ctx.restore();

  // 양쪽 노트 트랙
  const isTriple = c.type === 'multi' && c.bossTag === 'tripleSlash';
  const nextBeatIdx = view.beatGrades.length;
  const multiDir: 'left' | 'right' = nextBeatIdx % 2 === 0 ? 'left' : 'right';
  const leftOn = isTriple ? true : c.type === 'multi' ? multiDir === 'left' : c.type !== 'swipe' || c.dir === 'left';
  const rightOn = isTriple ? true : c.type === 'multi' ? multiDir === 'right' : c.type !== 'swipe' || c.dir === 'right';
  ctx.save();
  ctx.lineWidth = 2.2 * s;
  ctx.strokeStyle = leftOn ? 'rgba(201,160,82,0.42)' : 'rgba(201,160,82,0.12)';
  ctx.beginPath();
  ctx.moveTo(lane.x + 12 * s, cy);
  ctx.lineTo(centerX - R, cy);
  ctx.stroke();
  ctx.strokeStyle = rightOn ? 'rgba(201,160,82,0.42)' : 'rgba(201,160,82,0.12)';
  ctx.beginPath();
  ctx.moveTo(centerX + R, cy);
  ctx.lineTo(lane.x + lane.w - 12 * s, cy);
  ctx.stroke();
  ctx.restore();

  // 하단 타이밍 기준 원
  const nextT = c.type === 'multi' ? (beatTimesMs(c)[nextBeatIdx] ?? c.impactTick * TICK_MS) : c.impactTick * TICK_MS;
  const close = Math.max(0, 1 - Math.max(0, nextT - now) / 900);
  const pulse = 1 + (0.04 + 0.06 * close) * Math.sin(view.realMs / 85);
  receptor(ctx, centerX, cy, R * pulse, color, 1, s, close, cls);

  // 흘러오는 리듬 노트
  marks.sort((a, b) => b.t - a.t);
  for (const m of marks) {
    const dt = m.t - now;
    if (dt < -win.bad || dt > LANE_MS) continue;
    const judged = m.c.id === c.id && m.c.type === 'multi' && m.beat < view.beatGrades.length;
    if (judged) continue;
    const norm = Math.min(1, Math.max(-0.08, dt / LANE_MS));
    const active = m.c.id === c.id;
    const r = R * (active ? 0.72 : 0.54);
    const alpha = dt < 0 ? 0.48 : active ? 1 : 0.68;
    const mCol = checkAccentColor(m.c.type, cls);
    if (m.c.type === 'swipe') {
      const side = m.c.dir === 'left' ? -1 : 1;
      const nx = centerX + side * norm * halfSpan;
      note(ctx, nx, cy, r, m.c.dir === 'left' ? '←' : '→', mCol, alpha);
    } else if (m.c.type === 'multi' && m.c.bossTag === 'tripleSlash') {
      const stepLab = `${m.beat + 1}`;
      note(ctx, centerX - norm * halfSpan, cy, r, stepLab, '#ffd24a', alpha);
      note(ctx, centerX + norm * halfSpan, cy, r, stepLab, '#ffd24a', alpha);
    } else if (m.c.type === 'multi') {
      const bDir = m.beat % 2 === 0 ? -1 : 1;
      const nx = centerX + bDir * norm * halfSpan;
      note(ctx, nx, cy, r, bDir < 0 ? '◀' : '▶', mCol, alpha);
    } else {
      const lab = m.c.type === 'swap' ? '⇄' : cls === 'ranger' ? '⊕' : cls === 'mage' ? '⬡' : '';
      note(ctx, centerX - norm * halfSpan, cy, r, lab, mCol, alpha);
      note(ctx, centerX + norm * halfSpan, cy, r, lab, mCol, alpha);
    }
  }

  // ---- 중앙 인터랙티브 방어 기믹 (1: 슬링 패링 · 2: 연속 공격 진자 왕복 · 3: 해골 왕 3연속 슬링) ----
  const pw = parryWidgetGeom(w, h, state, isTriple ? nextBeatIdx : 0);
  if (pw !== null) {
    const remainNorm = Math.max(0, Math.min(1, (nextT - now) / 1100));
    if (c.type === 'multi' && !isTriple) {
      drawPendulumMultiWidget(ctx, pw, multiDir, color, close, remainNorm, view.pendulumOffset ?? 0, s, view.realMs);
    } else {
      drawSlingParryWidget(ctx, pw, c, cls, isTriple ? '#ffd24a' : color, close, remainNorm, state.difficulty === 'normal' || isTriple, view.parryDrag ?? null, s, view.realMs, isTriple ? nextBeatIdx : -1);
    }
  }

  // 하단 안내 한 줄
  const keyLab = UI.touch ? g.touch : g.key;
  const verb = `${g.verb} (${keyLab}) · ${c.name}`;
  const verbMaxPx = Math.max(12, Math.floor(18 * s));
  const verbPx = fontPx(14 * s, verbMaxPx);
  const nameMaxPx = Math.max(10, Math.floor(13 * s));
  const waiting = enc.checks.filter((x) => x.grade === null).length - 1;
  const waitW = waiting > 0 ? 78 * s : 0;
  text(ctx, fit(ctx, verb, Math.max(80, lane.w - waitW - 12 * s), 14 * s, true, false, verbMaxPx), centerX - waitW * 0.25, lane.y - verbPx - 4 * s, 14 * s, color, 'center', true, 'top', verbMaxPx);

  if (c.type === 'multi') {
    const beats = beatTimesMs(c);
    const dotGap = 12 * s;
    const dotStart = centerX - ((beats.length - 1) * dotGap) / 2;
    const dotY = lane.y + lane.h + 8 * s;
    for (let k = 0; k < beats.length; k++) {
      const gk = view.beatGrades[k];
      ctx.beginPath();
      ctx.arc(dotStart + k * dotGap, dotY, 4 * s, 0, Math.PI * 2);
      ctx.fillStyle = gk !== undefined ? GRADE_COLOR[gk] : k === view.beatGrades.length ? color : '#444050';
      ctx.fill();
    }
  }

  if (waiting > 0) text(ctx, `뒤에 ${waiting}개 더`, lane.x + lane.w - 8 * s, lane.y - fontPx(11 * s, nameMaxPx) - 5 * s, 11 * s, '#c9bb98', 'right', true, 'top', nameMaxPx);
}

/**
 * 중앙 원(코어) → 목표 원(소켓) 슬링 패링 위젯 (parry · swipe · swap · support):
 * - 중앙 원 둘레 방향 쐐기(▲) + 목표 원 수축 링 + 일반 던전 은은한 점선 유도선
 * - 중앙 원을 잡아 목표 원에 빠르게 꽂아 넣으면 즉시 판정 발동
 */
function drawSlingParryWidget(
  ctx: CanvasRenderingContext2D,
  pw: ParryWidgetGeom,
  c: Check,
  cls: ClassId,
  color: string,
  close: number,
  remainNorm: number,
  showGuideLine: boolean,
  dragPos: { x: number; y: number; armed?: boolean } | null,
  s: number,
  realMs: number,
  tripleIdx = -1,
): void {
  const { cx, cy, coreR, sockX, sockY, sockR, angle, dist } = pw;
  const dragging = dragPos !== null;
  const armed = dragPos?.armed === true;
  const handleX = armed ? sockX : dragging ? dragPos.x : cx;
  const handleY = armed ? sockY : dragging ? dragPos.y : cy;

  ctx.save();
  // 0. 3연속 슬링 패링: 다음 목표 원 예고 고스트 링 (2·3번째 방향을 미리 읽을 수 있게)
  if (tripleIdx >= 0) {
    const seq = tripleSlashAngles(c);
    for (let k = tripleIdx + 1; k < seq.length; k++) {
      const a = seq[k];
      const gx = cx + Math.cos(a) * dist;
      const gy = cy + Math.sin(a) * dist;
      ctx.save();
      ctx.globalAlpha = k === tripleIdx + 1 ? 0.52 : 0.28;
      ctx.strokeStyle = '#ffd24a';
      ctx.lineWidth = 1.8 * s;
      ctx.setLineDash([4 * s, 4 * s]);
      ctx.beginPath();
      ctx.arc(gx, gy, sockR * 0.84, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, `${k + 1}`, gx, gy + 1, sockR * 0.58, '#ffe699', 'center', true, 'middle', Math.max(10, Math.floor(sockR * 0.7)));
      ctx.restore();
    }
  }
  // 1. 은은한 점선 유도선 + 긋기(swipe) 방향 이동 화살표
  if (showGuideLine || c.type === 'swipe') {
    ctx.save();
    const sx = cx + Math.cos(angle) * (coreR + 4 * s);
    const sy = cy + Math.sin(angle) * (coreR + 4 * s);
    const ex = sockX - Math.cos(angle) * (sockR + 4 * s);
    const ey = sockY - Math.sin(angle) * (sockR + 4 * s);
    if (showGuideLine || c.type === 'swipe') {
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(6,4,10,0.82)';
      ctx.globalAlpha = c.type === 'swipe' ? 0.85 : 0.55;
      ctx.lineWidth = (c.type === 'swipe' ? 9 : 6) * s;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.strokeStyle = c.type === 'swipe' ? '#6ef7ff' : color;
      ctx.globalAlpha = c.type === 'swipe' ? 0.92 : 0.45 + close * 0.25;
      ctx.lineWidth = (c.type === 'swipe' ? 3 : 2.2) * s;
      ctx.setLineDash([6 * s, 5 * s]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (c.type === 'swipe') {
      for (let k = 0; k < 2; k++) {
        const prog = ((realMs + k * 340) % 680) / 680;
        const ax = sx + (ex - sx) * prog;
        const ay = sy + (ey - sy) * prog;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(angle);
        ctx.globalAlpha = Math.sin(prog * Math.PI) * 0.98;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(6,4,10,0.92)';
        ctx.lineWidth = 6 * s;
        ctx.beginPath();
        ctx.moveTo(-5 * s, -7 * s);
        ctx.lineTo(5 * s, 0);
        ctx.lineTo(-5 * s, 7 * s);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.8 * s;
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // 2. 드래그 중인 탄성 테더(연결 빛줄기)
  if (dragging) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.52;
    ctx.lineWidth = 9 * s;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(handleX, handleY);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.92;
    ctx.lineWidth = 2.6 * s;
    ctx.stroke();
    ctx.restore();
  }

  // 3. 목표 원 (소켓) + 수축 타이밍 링
  const sockPulse = 1 + (0.04 + 0.05 * close) * Math.sin(realMs / 85);
  const sR = sockR * sockPulse;
  // 리듬 타이밍 수축 링
  if (remainNorm > 0.01) {
    const shrinkR = sR * (1 + remainNorm * 0.95);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.35 + (1 - remainNorm) * 0.55;
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.arc(sockX, sockY, shrinkR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 소켓 본체
  ctx.save();
  ctx.fillStyle = c.type === 'swap' ? 'rgba(16,32,58,0.86)' : 'rgba(18,15,12,0.84)';
  ctx.beginPath();
  ctx.arc(sockX, sockY, sR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = (2.6 + close * 1.2) * s;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(sockX, sockY, sR * 0.68, 0, Math.PI * 2);
  ctx.strokeStyle = '#ffffff';
  ctx.globalAlpha = 0.32 + close * 0.35;
  ctx.lineWidth = 1.3 * s;
  ctx.stroke();
  ctx.restore();

  const sockSym =
    tripleIdx >= 0
      ? `${tripleIdx + 1}`
      : c.type === 'swap'
        ? '⇄'
        : c.type === 'swipe'
          ? c.dir === 'left'
            ? '←'
            : '→'
          : c.type === 'support'
            ? '!'
            : cls === 'ranger'
              ? '⊕'
              : cls === 'mage'
                ? '⬡'
                : '◎';
  text(ctx, sockSym, sockX, sockY + 1, sR * 0.72, '#fff6dc', 'center', true, 'middle', Math.max(12, Math.floor(sR * 0.9)));

  if (armed) {
    ctx.save();
    ctx.strokeStyle = '#fff5b8';
    ctx.globalAlpha = 0.72 + 0.25 * Math.sin(realMs / 70);
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.arc(sockX, sockY, sR + 5 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    text(ctx, '타이밍에 놓기!', sockX, sockY - sR - 10 * s, 11.5 * s, '#fff5b8', 'center', true, 'bottom', 14);
  }

  // 4. 중앙 원 원래 자리 앵커 링 (드래그 중일 때 원점 표시)
  if (dragging) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1.6 * s;
    ctx.setLineDash([4 * s, 4 * s]);
    ctx.beginPath();
    ctx.arc(cx, cy, coreR * 0.86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 5. 중앙 원 (코어 손잡이) + 테두리 방향 쐐기(▲) 인디케이터
  const cPulse = dragging ? 1.08 : 1 + 0.05 * Math.sin(realMs / 100);
  const cR = coreR * cPulse;
  ctx.save();
  ctx.fillStyle = dragging ? 'rgba(46,38,22,0.95)' : 'rgba(24,20,15,0.92)';
  ctx.beginPath();
  ctx.arc(handleX, handleY, cR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = dragging ? '#ffffff' : color;
  ctx.lineWidth = 2.8 * s;
  ctx.stroke();

  // 중앙 코어 안쪽 점
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(handleX, handleY, cR * 0.34, 0, Math.PI * 2);
  ctx.fill();

  // 중앙 원 테두리 방향 쐐기(▲): 목표 원 쪽 테두리에 작고 선명한 방향 빛 조각
  const wedgeDist = cR + 5 * s;
  const wx = handleX + Math.cos(angle) * wedgeDist;
  const wy = handleY + Math.sin(angle) * wedgeDist;
  ctx.translate(wx, wy);
  ctx.rotate(angle);
  ctx.fillStyle = '#fff5cc';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4 * s;
  ctx.beginPath();
  ctx.moveTo(8 * s, 0);
  ctx.lineTo(-4 * s, -6 * s);
  ctx.lineTo(-2 * s, 0);
  ctx.lineTo(-4 * s, 6 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/**
 * 연속 공격(multi) 전용 진자 왕복 흘려내기 위젯 (A안):
 * - 누른 채 좌 ↔ 우로 왕복하며 다음 박자 방향(◀ 또는 ▶) 반원 호로 공격을 흘려낸다
 */
function drawPendulumMultiWidget(
  ctx: CanvasRenderingContext2D,
  pw: ParryWidgetGeom,
  nextDir: 'left' | 'right',
  color: string,
  close: number,
  remainNorm: number,
  offsetNorm: number,
  s: number,
  realMs: number,
): void {
  const { cx, cy, coreR } = pw;
  const arcR = Math.max(66, 78 * s);
  const leftHot = nextDir === 'left';
  const rightHot = nextDir === 'right';
  const pulse = 0.72 + 0.28 * Math.sin(realMs / 95);

  ctx.save();
  // 좌측 반원 호 (◀)
  ctx.beginPath();
  ctx.arc(cx, cy, arcR, Math.PI * 0.65, Math.PI * 1.35);
  ctx.strokeStyle = leftHot ? color : 'rgba(201,160,82,0.22)';
  ctx.lineWidth = (leftHot ? 7 : 3) * s;
  ctx.lineCap = 'round';
  ctx.globalAlpha = leftHot ? 0.85 * pulse : 0.45;
  ctx.stroke();

  // 우측 반원 호 (▶)
  ctx.beginPath();
  ctx.arc(cx, cy, arcR, -Math.PI * 0.35, Math.PI * 0.35);
  ctx.strokeStyle = rightHot ? color : 'rgba(201,160,82,0.22)';
  ctx.lineWidth = (rightHot ? 7 : 3) * s;
  ctx.lineCap = 'round';
  ctx.globalAlpha = rightHot ? 0.85 * pulse : 0.45;
  ctx.stroke();

  // 활성 방향 수축 링 & 방향 화살표 인디케이터
  const sideSign = leftHot ? -1 : 1;
  const targetX = cx + sideSign * arcR;
  if (remainNorm > 0.01) {
    ctx.globalAlpha = 0.35 + (1 - remainNorm) * 0.55;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.arc(targetX, cy, (18 + remainNorm * 22) * s, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.95;
  text(ctx, leftHot ? '◀' : '▶', targetX + sideSign * 14 * s, cy, 18 * s, '#fff5cc', 'center', true, 'middle', 22);

  // 진자 가드 막대 (플레이어의 수평 스윙에 맞춰 좌우로 기울어짐)
  const clamped = Math.max(-1, Math.min(1, offsetNorm));
  const tilt = clamped * 0.55;
  const barLen = arcR * 0.82;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.45 + close * 0.3;
  ctx.lineWidth = 10 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -barLen * 0.55);
  ctx.lineTo(0, barLen * 0.55);
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = '#ffffff';
  ctx.globalAlpha = 0.95;
  ctx.lineWidth = 3.2 * s;
  ctx.beginPath();
  ctx.moveTo(0, -barLen * 0.55);
  ctx.lineTo(0, barLen * 0.55);
  ctx.stroke();
  ctx.restore();

  // 중앙 진자 축 원
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(24,20,15,0.92)';
  ctx.beginPath();
  ctx.arc(cx + clamped * 18 * s, cy, coreR * 0.78, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5 * s;
  ctx.stroke();
  text(ctx, '↔', cx + clamped * 18 * s, cy + 1, 14 * s, '#fff5cc', 'center', true, 'middle', 17);

  ctx.restore();
}

/** 판정 원(과녁): 두 겹 고리. lit(0~1)이 클수록 안쪽이 밝다 */
function receptor(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, alpha: number, s: number, lit = 0, classId?: ClassId): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  if (classId === 'mage') {
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 3;
      const vx = cx + Math.cos(a) * r;
      const vy = cy + Math.sin(a) * r;
      if (k === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(${Math.round(12 + 30 * lit)},${Math.round(24 + 54 * lit)},${Math.round(42 + 65 * lit)},0.92)`;
    ctx.fill();
    ctx.lineWidth = 3 * s;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 3;
      const vx = cx + Math.cos(a) * r * 0.68;
      const vy = cy + Math.sin(a) * r * 0.68;
      if (k === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.lineWidth = 1.4 * s;
    ctx.globalAlpha = alpha * 0.6;
    ctx.stroke();
    ctx.restore();
    return;
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = classId === 'ranger' ? `rgba(${Math.round(14 + 28 * lit)},${Math.round(28 + 52 * lit)},${Math.round(18 + 30 * lit)},0.92)` : `rgba(${Math.round(18 + 60 * lit)},${Math.round(14 + 44 * lit)},10,0.92)`;
  ctx.fill();
  ctx.lineWidth = 3 * s;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
  ctx.lineWidth = 1.5 * s;
  ctx.globalAlpha = alpha * 0.6;
  ctx.stroke();
  if (classId === 'ranger') {
    ctx.beginPath();
    ctx.moveTo(cx - r * 1.12, cy);
    ctx.lineTo(cx - r * 0.66, cy);
    ctx.moveTo(cx + r * 0.66, cy);
    ctx.lineTo(cx + r * 1.12, cy);
    ctx.moveTo(cx, cy - r * 1.12);
    ctx.lineTo(cx, cy - r * 0.66);
    ctx.moveTo(cx, cy + r * 0.66);
    ctx.lineTo(cx, cy + r * 1.12);
    ctx.lineWidth = 1.8 * s;
    ctx.globalAlpha = alpha * 0.85;
    ctx.stroke();
  }
  ctx.restore();
}

/** 흘러오는 노트: 색 원 + 가운데 글자(방향·스왑만) */
function note(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, label: string, color: string, alpha = 1): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(cx, cy + 2, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.14);
  ctx.strokeStyle = 'rgba(255,248,230,0.9)';
  ctx.stroke();
  if (label !== '') text(ctx, label, cx, cy + 1, label.length > 1 ? r * 0.7 : r * 1.05, '#1a120a', 'center', true, 'middle');
  ctx.restore();
}

/** 화면 테두리 신호: 공격 종류 색으로, 판정 시각이 가까울수록 진하게 */
/** 적 공격 예고 시작점: 적 행동 게이지가 이만큼 차면 머리 위에 「!」 */
const WINDUP_FROM = 0.8;

/** v2.0 적 공격 예고: 0(막 시작)~1(곧 공격). 예고 중이 아니면 null */
export function enemyWindup(state: GameState): number | null {
  const enc = state.encounter;
  if (enc === null || state.phase !== 'combat' || activeCheck(state) !== null) return null;
  if (state.training === true && state.trainingPassive === true) return null;
  const m = state.monsters[enc.leaderId];
  if (m === undefined || !m.alive || m.groggy > 0 || m.castingCheckId !== -1 || m.stun > 0) return null;
  const r = m.combatGauge / GAUGE_MAX;
  if (r < WINDUP_FROM) return null;
  return Math.min(1, (r - WINDUP_FROM) / (1 - WINDUP_FROM));
}

/** v2.0 차례 표시: 막기 차례는 붉은 테두리 + 「막기 차례」, 공격 차례는 금빛 테두리 + 「공격 차례」, 적 공격 직전엔 머리 위 「!」 */
function drawTurnCue(ctx: CanvasRenderingContext2D, L: CombatLayout, w: number, h: number, state: GameState, enc: Encounter, view: CombatView): void {
  const s = L.s;
  const c = activeCheck(state);
  const ready = heroReady(state.hero);
  const pulse = 0.5 + 0.5 * Math.sin(view.realMs / 160);
  let col: string | null = null;
  let label = '';
  if (c !== null) {
    col = `rgba(255,70,70,${0.45 + 0.35 * pulse})`;
    label = '막기 차례 · 패턴을 막으세요';
  } else if (ready) {
    col = `rgba(255,206,84,${0.35 + 0.3 * pulse})`;
    label = '공격 차례';
  }
  if (col !== null) {
    ctx.save();
    const t = Math.max(3, 4 * s);
    ctx.strokeStyle = col;
    ctx.lineWidth = t;
    ctx.strokeRect(t / 2, t / 2, w - t, h - t);
    const fs = 11.5 * s;
    ctx.font = `bold ${fontPx(fs, 14)}px ${FONT}`;
    const tw = ctx.measureText(label).width + 22 * s;
    const ph = fontPx(fs, 14) + 8 * s;
    const px = w / 2 - tw / 2;
    const py = L.topBar.y + L.topBar.h + 4 * s;
    ctx.fillStyle = 'rgba(10,7,6,0.82)';
    roundRect(ctx, px, py, tw, ph, ph / 2);
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    text(ctx, label, w / 2, py + ph / 2, fs, c !== null ? '#ffb0a8' : '#ffe08a', 'center', true, 'middle', 14);
    ctx.restore();
  }
  // 적 공격 예고: 머리 위 붉은 「!」와 닫혀 가는 고리
  const wind = enemyWindup(state);
  if (wind !== null) {
    const g = enemyGeom(L, h, enc.distance);
    const cx = g.cx;
    const cy = g.ground - g.size * 1.16;
    const r = Math.max(13, 15 * s);
    ctx.save();
    ctx.fillStyle = 'rgba(30,6,6,0.85)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff5a4a';
    ctx.lineWidth = Math.max(2.5, 3 * s);
    ctx.beginPath();
    ctx.arc(cx, cy, r + 3 * s, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - wind));
    ctx.stroke();
    text(ctx, '!', cx, cy + 1, 20 * s * (1 + 0.15 * pulse), '#ff6a5a', 'center', true, 'middle', 26);
    ctx.restore();
  }
}

function drawCheckEdge(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, view: CombatView): void {
  const c = activeCheck(state);
  if (c === null) return;
  const nextT = c.type === 'multi' ? (beatTimesMs(c)[view.beatGrades.length] ?? c.impactTick * TICK_MS) : c.impactTick * TICK_MS;
  const dt = nextT - view.simMs;
  if (dt > 1400 || dt < -250) return;
  const k = dt <= 0 ? 0.9 : 1 - dt / 1400;
  const col = checkAccentColor(c.type, state.hero.classId);
  const t = Math.max(18, Math.min(w, h) * 0.06);
  ctx.save();
  ctx.globalAlpha = 0.15 + 0.55 * k * k;
  const edges: [number, number, number, number, number, number, number, number][] = [
    [0, 0, 0, t, 0, 0, w, t],
    [0, h, 0, h - t, 0, h - t, w, t],
    [0, 0, t, 0, 0, 0, t, h],
    [w, 0, w - t, 0, w - t, 0, t, h],
  ];
  for (const [x0, y0, x1, y1, rx, ry, rw, rh] of edges) {
    const gr = ctx.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, col);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(rx, ry, rw, rh);
  }
  ctx.restore();
}

function drawPopups(ctx: CanvasRenderingContext2D, L: CombatLayout, w: number, leader: Monster | undefined, view: CombatView, reserveBottom = 0): void {
  const active = view.popups.filter((p) => p.until > view.realMs);
  if (active.length === 0) return;
  const s = L.s;
  const pad = (UI.compact ? 10 : 12) * s;
  const monsterRight = L.enemyX + L.enemySize * 0.44 + 8 * s;
  const maxAvailW = Math.max(136 * s, w - pad - monsterRight);
  const cardW = Math.min(UI.compact ? 210 * s : 254 * s, maxAvailW);
  const x = w - pad - cardW;
  // 2인 협동 레이드 패널이 열려 있으면 그 아래부터, 평소에는 오른쪽 상단 빈 공간에 쌓는다 (몬스터 가림 0)
  const raidAllies = leader?.boss?.raid?.allies;
  let curY = L.info.y;
  if (raidAllies !== undefined && raidAllies.length >= 2) {
    const rPad = 7 * s;
    const headH = (UI.compact ? 20 : 22) * s;
    const rowH = (UI.compact ? 38 : 44) * s;
    const rGap = 5 * s;
    curY += rPad * 2 + headH + raidAllies.length * rowH + (raidAllies.length - 1) * rGap + 6 * s;
  }
  // reserveBottom: 마법사 주문 쿨타임 줄 자리
  const botLimit = (UI.compact ? L.potion.y : L.retreat.y) - 6 * s - reserveBottom;
  const shown = active.slice(-3).reverse();
  const titleFs = (UI.compact ? 12.5 : 13.5) * s;
  const titleMax = Math.max(10, Math.floor((UI.compact ? 14 : 16) * s));
  const subFs = (UI.compact ? 10.5 : 11.5) * s;
  const subMax = Math.max(9, Math.floor((UI.compact ? 12 : 13) * s));
  const subLh = fontPx(subFs, subMax) + 3 * s;
  const innerW = cardW - 20 * s;

  for (const p of shown) {
    const age = Math.max(0, view.realMs - p.born);
    const left = Math.max(0, p.until - view.realMs);
    const alpha = Math.min(1, age / 90, left / 260);
    if (alpha <= 0.02) continue;
    const slideX = age < 120 ? (1 - age / 120) * 18 * s : 0;
    const subLines = p.sub !== '' ? wrap(ctx, p.sub, innerW, subFs, false, subMax).slice(0, 2) : [];
    const padY = 7 * s;
    const titleH = fontPx(titleFs, titleMax);
    const cardH = padY * 2 + titleH + (subLines.length > 0 ? 4 * s + subLines.length * subLh : 0);
    if (curY + cardH > botLimit) break;

    ctx.save();
    ctx.globalAlpha = alpha;
    const cx = x + slideX;
    // 어두운 반투명 플레이트 + 왼쪽 강조 색 띠로 어떤 배경에서도 선명한 가독성 확보
    ctx.fillStyle = 'rgba(11,8,7,0.9)';
    roundRect(ctx, cx, curY, cardW, cardH, 6 * s);
    ctx.fill();
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 1.4;
    roundRect(ctx, cx + 0.5, curY + 0.5, cardW - 1, cardH - 1, 6 * s);
    ctx.stroke();
    ctx.fillStyle = p.color;
    roundRect(ctx, cx + 2 * s, curY + 3 * s, 3.5 * s, cardH - 6 * s, 2 * s);
    ctx.fill();

    const tx = cx + 11 * s;
    text(ctx, fit(ctx, p.text, innerW, titleFs, true, false, titleMax), tx, curY + padY, titleFs, p.color, 'left', true, 'top', titleMax);
    if (subLines.length > 0) {
      let sy = curY + padY + titleH + 4 * s;
      for (const sl of subLines) {
        text(ctx, fit(ctx, sl, innerW, subFs, false, false, subMax), tx, sy, subFs, '#f2eadc', 'left', false, 'top', subMax);
        sy += subLh;
      }
    }
    ctx.restore();
    curY += cardH + 6 * s;
  }
}

/**
 * 상대 머리 오른쪽 작은 판: 체력 막대(숫자) + 행동 게이지. 게이지가 75%를 넘으면 주황으로 맥박치며 "곧 행동"
 * 조우하자마자 상대가 언제 움직일지 눈에 들어오게 한다 (위쪽 띠의 같은 정보를 가까이에 한 번 더)
 */
function intentDisplay(intent: EnemyIntent, classId: ClassId, ranged = false): { text: string; color: string } {
  if (intent.kind === 'basic') return { text: '기본 공격 예정', color: '#ff8a72' };
  if (intent.kind === 'move') return { text: `${intent.label} 예정`, color: '#c9bb98' };
  const ck = intent.check ?? 'parry';
  const icon =
    classId === 'ranger'
      ? ck === 'swap'
        ? '⇄ 스왑 요격'
        : ck === 'swipe'
          ? '측면 표적'
          : ck === 'multi'
            ? '연속 표적'
            : ck === 'support'
              ? '후위 표적'
              : '약점 요격'
      : ranged
        ? ck === 'swap'
          ? '⇄ 스왑 회피'
          : ck === 'swipe'
            ? '광역 회피'
            : ck === 'multi'
              ? '연속 회피'
              : ck === 'support'
                ? '견제 회피'
                : '위험 구역'
    : ck === 'parry'
      ? '받아치기'
      : ck === 'swap'
        ? '⇄ 스왑'
        : ck === 'swipe'
          ? '↔ 긋기'
          : ck === 'multi'
            ? '◎ 연타'
            : '지원';
  return { text: `${icon}: ${intent.label}`, color: checkAccentColor(ck, classId) };
}

function drawIntentPill(
  ctx: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  intent: EnemyIntent,
  gaugeRatio: number,
  s: number,
  now: number,
  align: 'left' | 'right',
  classId: ClassId,
  ranged = false,
): void {
  const disp = intentDisplay(intent, classId, ranged);
  const urgent = gaugeRatio >= 0.75;
  const maxPx = Math.max(9, Math.floor(12 * s));
  const fs = 10.5 * s;
  const maxW = (UI.compact ? 168 : 210) * s;
  const shown = fit(ctx, disp.text, maxW - 14 * s, fs, true, false, maxPx);
  ctx.font = `bold ${fontPx(fs, maxPx)}px ${FONT}`;
  const pw = Math.min(maxW, Math.ceil(ctx.measureText(shown).width) + 14 * s);
  const ph = Math.max(18, Math.round(20 * s));
  const x = align === 'right' ? ax - pw : ax;
  const pulse = urgent ? 0.65 + 0.35 * Math.sin(now / 100) : 0.88;
  ctx.save();
  ctx.fillStyle = 'rgba(14,10,8,0.88)';
  roundRect(ctx, x, ay, pw, ph, ph / 2);
  ctx.fill();
  ctx.strokeStyle = disp.color;
  ctx.globalAlpha = pulse;
  ctx.lineWidth = urgent ? 1.8 : 1.2;
  ctx.stroke();
  ctx.globalAlpha = 1;
  text(ctx, shown, x + pw / 2, ay + ph / 2 + 0.5, fs, disp.color, 'center', true, 'middle', maxPx);
  ctx.restore();
}

function drawHeadBars(
  ctx: CanvasRenderingContext2D,
  L: CombatLayout,
  g: { cx: number; ground: number; size: number },
  m: Monster,
  name: string,
  followers: number,
  guard: number,
  now: number,
  tierColor: string | null = null,
  intent: EnemyIntent | null = null,
  gaugeMode: 'pause' | 'slow' | 'normal' = 'normal',
  classId: ClassId = 'warrior',
  ranged = false,
): void {
  const s = L.s;
  const bw = Math.max(96 * s, Math.min(150 * s, g.size * 0.46));
  const bx = g.cx + g.size * 0.22 + 12 * s;
  const by = g.ground - g.size * 1.02;
  const gauge = m.combatGauge / GAUGE_MAX;
  const casting = m.castingCheckId !== -1;
  const soon = !casting && gauge >= 0.75;
  const pulse = 0.5 + 0.5 * Math.sin(now / 90);
  const ph = 70 * s;
  ctx.save();
  ctx.fillStyle = 'rgba(10,8,6,0.76)';
  roundRect(ctx, bx - 8 * s, by - 8 * s, bw + 16 * s, ph, 5 * s);
  ctx.fill();
  ctx.strokeStyle = soon ? `rgba(255,138,58,${0.5 + 0.5 * pulse})` : 'rgba(168,131,76,0.55)';
  ctx.lineWidth = soon ? 2 : 1;
  ctx.stroke();
  ctx.restore();
  const headNameMax = Math.max(9, Math.floor(13 * s));
  const headSubMax = Math.max(8, Math.floor(11 * s));
  const guardStr = `막기 ${guard}%`;
  ctx.font = `bold ${fontPx(9 * s, headSubMax)}px ${FONT}`;
  const guardW = ctx.measureText(guardStr).width + 4 * s;
  const fullName = followers > 0 ? `${name} 외 ${followers}` : name;
  text(ctx, fit(ctx, fullName, Math.max(20, bw - guardW), 11 * s, true, false, headNameMax), bx, by - 2 * s, 11 * s, tierColor ?? '#ece0c2', 'left', true, 'top', headNameMax);
  text(ctx, guardStr, bx + bw, by - 1 * s, 9 * s, '#c9bb98', 'right', true, 'top', headSubMax);
  bar(ctx, bx, by + 14 * s, bw, 9 * s, m.hp / m.maxHp, '#d84a3a', `head.hp.${m.id}`);
  text(ctx, `${m.hp}`, bx + bw - 3 * s, by + 14 * s, 8.5 * s, '#fff0e8', 'right', true, 'top', Math.max(8, Math.floor(9.5 * s)));
  bar(ctx, bx, by + 26 * s, bw, 4 * s, m.poise / m.maxPoise, m.groggy > 0 ? '#ffd24a' : '#c9a640');
  const barCol = gaugeMode === 'pause' ? '#6a84a8' : soon ? '#ff8a3a' : gaugeMode === 'slow' ? '#c9a640' : '#a07cff';
  bar(ctx, bx, by + 34 * s, bw, 7 * s, gauge, barCol);
  const label = casting ? '시전 중' : gaugeMode === 'pause' ? '호흡 정지' : soon ? (gaugeMode === 'slow' ? '곧 행동 (감속)' : '곧 행동!') : gaugeMode === 'slow' ? '행동 (감속)' : '행동';
  const labCol = casting || soon ? '#ffb08a' : gaugeMode === 'pause' ? '#8fb8e6' : gaugeMode === 'slow' ? '#ffe28a' : '#b9a0ff';
  ctx.save();
  if (soon && gaugeMode !== 'pause') ctx.globalAlpha = 0.6 + 0.4 * pulse;
  text(ctx, label, bx, by + 44 * s, 10 * s, labCol, 'left', true, 'top', Math.max(9, Math.floor(12 * s)));
  ctx.restore();
  if (intent !== null) {
    drawIntentPill(ctx, bx - 8 * s, by - 8 * s - Math.round(23 * s), intent, gauge, s, now, 'left', classId, ranged);
  }
  drawDebuffChips(ctx, m.debuffs, bx - 8 * s, by - 8 * s + ph + 4 * s, s, now);
}

/** 방패 모양 (윗변이 살짝 휜 카이트 방패) */
function shieldPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.8, cy - r * 0.82);
  ctx.quadraticCurveTo(cx, cy - r * 1.04, cx + r * 0.8, cy - r * 0.82);
  ctx.lineTo(cx + r * 0.8, cy - r * 0.05);
  ctx.quadraticCurveTo(cx + r * 0.74, cy + r * 0.6, cx, cy + r);
  ctx.quadraticCurveTo(cx - r * 0.74, cy + r * 0.6, cx - r * 0.8, cy - r * 0.05);
  ctx.closePath();
}

/**
 * 스왑으로 상대 공격을 막았을 때: 상대 앞에 방패가 튀어나오고, 부딪힌 자리에서 빛 고리와 불꽃이 튄다.
 * Perfect는 금빛 방패 + "완벽 방어", Good은 강철 방패에 금 + "막음". 아래에 줄인 피해 %
 */
function drawShieldFx(ctx: CanvasRenderingContext2D, L: CombatLayout, h: number, enc: Encounter, view: CombatView): void {
  const f = latest(view.fx, (x) => x.target === 'hero' && x.check === 'swap' && x.grade !== undefined && x.grade !== 'miss');
  if (f === null) return;
  const age = view.realMs - f.born;
  const LIFE = 900;
  if (age >= LIFE) return;
  const s = L.s;
  const g = enemyGeom(L, h, enc.distance);
  const perfect = f.grade === 'perfect';
  const r = Math.max(46 * s, Math.min(110 * s, g.size * 0.26));
  const cx = g.cx;
  const cy = g.ground - g.size * 0.3;
  const pop = age < 110 ? 0.55 + (age / 110) * 0.6 : age < 200 ? 1.15 - ((age - 110) / 90) * 0.15 : 1;
  const alpha = age < 520 ? 1 : 1 - (age - 520) / (LIFE - 520);
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  // 부딪힌 빛 고리
  if (age < 420) {
    const k = age / 420;
    ctx.strokeStyle = perfect ? '#fff0b0' : '#d8e8ff';
    ctx.lineWidth = (1 - k) * 10 * s + 1;
    ctx.globalAlpha = Math.max(0, alpha * (1 - k));
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.2, r * (0.9 + k * 1.1), 0, Math.PI * 2);
    ctx.stroke();
    // 불꽃
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.5 * s;
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * 2 * i) / 10 + 0.3;
      const d0 = r * (0.95 + k * 0.6);
      const d1 = d0 + r * 0.35 * (1 - k);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * d0, cy - r * 0.2 + Math.sin(a) * d0);
      ctx.lineTo(cx + Math.cos(a) * d1, cy - r * 0.2 + Math.sin(a) * d1);
      ctx.stroke();
    }
    ctx.globalAlpha = Math.max(0, alpha);
  }
  ctx.translate(cx, cy);
  ctx.scale(pop, pop);
  const grad = ctx.createLinearGradient(0, -r, 0, r);
  if (perfect) {
    grad.addColorStop(0, '#fff2b8');
    grad.addColorStop(0.45, '#e0b040');
    grad.addColorStop(1, '#7a5214');
  } else {
    grad.addColorStop(0, '#eef3fa');
    grad.addColorStop(0.5, '#8c9db4');
    grad.addColorStop(1, '#3c4656');
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  shieldPath(ctx, 3 * s, 5 * s, r);
  ctx.fill();
  ctx.fillStyle = grad;
  shieldPath(ctx, 0, 0, r);
  ctx.fill();
  ctx.lineWidth = 3 * s;
  ctx.strokeStyle = perfect ? '#fff6d0' : '#e8eef8';
  ctx.stroke();
  // 가운데 문양 (십자)
  ctx.strokeStyle = perfect ? 'rgba(120,70,10,0.8)' : 'rgba(40,50,70,0.75)';
  ctx.lineWidth = 4 * s;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.62);
  ctx.lineTo(0, r * 0.62);
  ctx.moveTo(-r * 0.45, -r * 0.18);
  ctx.lineTo(r * 0.45, -r * 0.18);
  ctx.stroke();
  // Good은 금이 간다
  if (!perfect) {
    ctx.strokeStyle = 'rgba(20,24,32,0.85)';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(r * 0.35, -r * 0.8);
    ctx.lineTo(r * 0.15, -r * 0.45);
    ctx.lineTo(r * 0.32, -r * 0.2);
    ctx.lineTo(r * 0.1, r * 0.1);
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  // 스왑 대응은 Miss만 아니면 피해 0 [2026-12-13 QA]
  outlinedText(ctx, perfect ? '완벽 방어! 반격' : '막음!', cx, cy + r * 1.25, 20 * s, perfect ? '#ffe9a8' : '#dfe8f6');
  outlinedText(ctx, '피해 없음', cx, cy + r * 1.25 + 22 * s, 14 * s, '#ffffff');
  ctx.restore();
}

// ---- 미니 전투 행동 피드 (C안) & 중앙 레인 위 결과 배너 (D안) ---------------------

function drawCombatFeed(ctx: CanvasRenderingContext2D, L: CombatLayout, state: GameState, view: CombatView): void {
  const list = view.feed;
  if (list === undefined || list.length === 0) return;
  const s = L.s;
  const fogLine = state.rival === null && isInFog(state, state.hero.x, state.hero.y) ? 26 * s : 0;
  const x = L.log.x;
  const y = Math.max(L.log.y, L.topBar.y + (state.rival === null ? 36 * s + fogLine : 36 * s));
  const botLimit = UI.compact ? L.retreat.y - 8 : L.portrait.y - 28 * s;
  const availH = botLimit - y;
  if (availH < 44) return;
  const maxW = Math.max(150 * s, Math.min(L.log.w, L.enemyX - L.enemySize * 0.44 - x - 8 * s));
  const rowH = Math.round((UI.compact ? 22 : 24) * s);
  const maxRows = Math.min(UI.compact ? 3 : 4, Math.max(1, Math.floor((availH - 10 * s) / rowH)));
  const shown = list.slice(0, maxRows);
  const boxH = shown.length * rowH + 10 * s;

  ctx.save();
  ctx.fillStyle = 'rgba(10,8,6,0.58)';
  roundRect(ctx, x, y, maxW, boxH, 6 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(168,131,76,0.34)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const fs = (UI.compact ? 11 : 11.5) * s;
  const maxPx = Math.max(9, Math.floor(rowH - 6));
  shown.forEach((entry, i) => {
    const ry = y + 5 * s + i * rowH;
    const age = Math.max(0, view.realMs - entry.born);
    const fade = i === 0 ? 1 : Math.max(0.45, 0.86 - i * 0.16);
    const timeFade = age > 10000 ? Math.max(0.45, 1 - (age - 10000) / 6000) : 1;
    ctx.save();
    ctx.globalAlpha = fade * timeFade;
    if (i === 0) {
      ctx.fillStyle = 'rgba(255,226,170,0.06)';
      roundRect(ctx, x + 3 * s, ry + 1, maxW - 6 * s, rowH - 2, 3 * s);
      ctx.fill();
    }
    ctx.fillStyle = entry.color;
    ctx.fillRect(x + 5 * s, ry + 4 * s, 2.5 * s, rowH - 8 * s);
    const line = `${entry.icon} [${entry.actor}] ${entry.text}`;
    text(ctx, fit(ctx, line, maxW - 18 * s, fs, i === 0, false, maxPx), x + 12 * s, ry + rowH / 2 + 0.5, fs, i === 0 ? entry.color : '#dfd4ba', 'left', i === 0, 'middle', maxPx);
    ctx.restore();
  });
  ctx.restore();
}

function drawResultBanner(ctx: CanvasRenderingContext2D, L: CombatLayout, state: GameState, view: CombatView): void {
  const b = view.banner;
  if (b === null || b === undefined) return;
  const now = view.realMs;
  if (now >= b.until) return;
  const s = L.s;
  const age = Math.max(0, now - b.born);
  const left = b.until - now;
  const alpha = Math.min(1, age / 90, left / 280);
  const lift = age < 120 ? (1 - age / 120) * 6 * s : 0;
  const hasCheck = activeCheck(state) !== null;
  const fs = (UI.compact ? 12.5 : 13.5) * s;
  const maxPx = Math.max(10, Math.floor(17 * s));
  const shown = fit(ctx, b.text, Math.max(120, L.lane.w - 28 * s), fs, true, false, maxPx);
  ctx.font = `bold ${fontPx(fs, maxPx)}px ${FONT}`;
  const tw = Math.min(L.lane.w, Math.ceil(ctx.measureText(shown).width) + 28 * s);
  const th = Math.max(22, Math.round(25 * s));
  const cx = L.lane.x + L.lane.w / 2;
  const by = L.lane.y - (hasCheck ? 26 * s : 5 * s) - th - lift;

  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.fillStyle = 'rgba(16,12,8,0.9)';
  roundRect(ctx, cx - tw / 2, by, tw, th, th / 2);
  ctx.fill();
  ctx.strokeStyle = b.color;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  text(ctx, shown, cx, by + th / 2 + 0.5, fs, b.color, 'center', true, 'middle', maxPx);
  ctx.restore();
}

// ---- 타격 연출 --------------------------------------------------------------

function drawCastFx(ctx: CanvasRenderingContext2D, L: CombatLayout, w: number, h: number, enc: Encounter, view: CombatView): void {
  const s = L.s;
  const g = enemyGeom(L, h, enc.distance);
  const cy = g.ground - g.size * 0.5;
  const fxNow = view.fxMs ?? view.realMs;
  for (const f of view.fx) {
    const age = Math.max(0, fxNow - f.born);
    if (f.target === 'enemy' && f.kind === 'cast' && age < 700) {
      const t = age / 700;
      ctx.save();
      ctx.globalAlpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
      const size = (UI.compact ? 22 : 28) * s * (t < 0.15 ? 0.7 + 2 * t : 1);
      text(ctx, f.label, w / 2, L.topBar.y + L.topBar.h + 24 * s, size, f.magic === true ? '#9ce8ff' : '#fff3c4', 'center', true);
      ctx.restore();
      if (f.label === '다가가기' || f.label === '물러나기' || age > 260) continue;
      const k = age / 260;
      ctx.save();
      ctx.globalAlpha = 1 - k;
      ctx.lineCap = 'round';
      const fxCol = f.debuff !== undefined ? DEBUFF_COLOR[f.debuff] : null;
      if (f.spellVfx !== undefined) continue;
      if (f.magic === true) {
        const sx = w / 2;
        const sy = h * 0.66;
        const ex = g.cx;
        const ey = cy;
        const prog = Math.min(1, k * 1.55);
        const hx = sx + (ex - sx) * prog;
        const hy = sy + (ey - sy) * prog;
        const orbCol = fxCol ?? (f.runeGrade === 'perfect' ? '#ffd24a' : '#72d8ff');
        ctx.strokeStyle = orbCol;
        ctx.lineWidth = (f.runeGrade === 'perfect' ? 11 : 8) * s;
        ctx.beginPath();
        ctx.moveTo(sx + (hx - sx) * 0.35, sy + (hy - sy) * 0.35);
        ctx.lineTo(hx, hy);
        ctx.stroke();
        ctx.fillStyle = orbCol;
        ctx.beginPath();
        ctx.arc(hx, hy, (f.runeGrade === 'perfect' ? 13 : 9.5) * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(hx, hy, 4.5 * s, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.ranged === true) {
        const sx = w / 2;
        const sy = h - 10;
        const ex = g.cx;
        const ey = cy;
        const hx = sx + (ex - sx) * Math.min(1, k * 1.6);
        const hy = sy + (ey - sy) * Math.min(1, k * 1.6);
        if (fxCol !== null) {
          ctx.strokeStyle = fxCol;
          ctx.lineWidth = 7 * s;
          ctx.beginPath();
          ctx.moveTo(sx + (hx - sx) * 0.55, sy + (hy - sy) * 0.55);
          ctx.lineTo(hx, hy);
          ctx.stroke();
        }
        ctx.strokeStyle = fxCol !== null ? '#ffffff' : '#dff1ff';
        ctx.lineWidth = 3 * s;
        ctx.beginPath();
        ctx.moveTo(sx + (hx - sx) * 0.6, sy + (hy - sy) * 0.6);
        ctx.lineTo(hx, hy);
        ctx.stroke();
      } else {
        const sweep = Math.PI * 0.56 * Math.min(1, k * 2.4);
        const a0 = Math.PI * 0.02;
        const glowCol = fxCol ?? '#ffcf6a';
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = glowCol;
        ctx.lineWidth = 17 * s * (1 - k * 0.35);
        ctx.beginPath();
        ctx.arc(g.cx - g.size * 0.36, cy - g.size * 0.34, g.size * 0.74, a0, a0 + sweep);
        ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = '#ffffff';
        for (const [off, lw] of [
          [0, 8.2],
          [g.size * 0.09, 3.6],
        ] as const) {
          ctx.lineWidth = lw * s * (1 - k * 0.3);
          ctx.beginPath();
          ctx.arc(g.cx - g.size * 0.36, cy - g.size * 0.34 + off, g.size * 0.74, a0, a0 + sweep);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    if (f.target === 'hero' && f.kind === 'hit' && age < 220) {
      ctx.save();
      ctx.globalAlpha = 1 - age / 220;
      ctx.strokeStyle = '#ff5a5a';
      ctx.lineWidth = 5 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(g.cx, cy);
      ctx.lineTo(L.portrait.x + L.portrait.w / 2, L.portrait.y + 10);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawDamageNumbers(ctx: CanvasRenderingContext2D, L: CombatLayout, h: number, enc: Encounter, view: CombatView): void {
  const s = L.s;
  const g = enemyGeom(L, h, enc.distance);
  const headY = g.ground - g.size * 1.0;
  const fxNow = view.fxMs ?? view.realMs;
  let ei = 0;
  let hi = 0;
  for (const f of view.fx) {
    const age = Math.max(0, fxNow - f.born);
    if (age >= FX_LIFE_MS || f.kind === 'cast') continue;
    const t = age / FX_LIFE_MS;
    const rise = t * 46 * s;
    ctx.save();
    ctx.globalAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
    if (f.target === 'enemy') {
      const laneOff = ((ei % 3) - 1) * g.size * 0.28;
      const x = g.cx + laneOff + (ei % 2 === 0 ? 1 : -1) * t * 14 * s;
      ei++;
      const big = f.kind === 'crit';
      const peak = big ? 1.82 : 1.55;
      const pop = age < 65 ? 0.85 + (age / 65) * (peak - 0.85) : age < 175 ? peak - ((age - 65) / 110) * (peak - 1) : 1;
      const hop = Math.sin(Math.min(1, t * 2.2) * Math.PI) * (big ? 16 : 9) * s;
      const numY = headY - rise - hop;
      if (f.kind === 'heal') {
        outlinedText(ctx, `+${f.amount}`, x, numY, 26 * s * pop, '#6fe08a');
        outlinedText(ctx, f.label, x, numY + 22 * s, 12 * s, '#bdf0a0');
      } else {
        // v1.9: 출혈·독·화상 같은 지속 피해는 디버프 색 + 아이콘
        const dotKind = DOT_KIND_BY_LABEL.get(f.label);
        const color = dotKind !== undefined ? DEBUFF_COLOR[dotKind] : big ? '#ffd24a' : f.kind === 'blocked' ? '#a89a7c' : f.magic === true ? '#9ce8ff' : '#ffffff';
        if (dotKind !== undefined) {
          const fs = 22 * s * pop;
          outlinedText(ctx, `${f.amount}`, x + 9 * s, numY, fs, color);
          ctx.font = `bold ${fontPx(fs)}px ${FONT}`;
          const tw = ctx.measureText(`${f.amount}`).width;
          drawDebuffIcon(ctx, dotKind, x + 9 * s - tw / 2 - 11 * s, numY, 15 * s, color);
          ctx.restore();
          continue;
        }
        if (big && age < 260) {
          const bt = 1 - age / 260;
          const r = 24 * s * (0.6 + 0.7 * (1 - bt));
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = bt * 0.65;
          ctx.fillStyle = '#ff9838';
          ctx.beginPath();
          ctx.moveTo(x, numY - r);
          ctx.lineTo(x + r * 1.4, numY);
          ctx.lineTo(x, numY + r);
          ctx.lineTo(x - r * 1.4, numY);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        outlinedText(ctx, `${f.amount}${big ? '!' : ''}`, x, numY, (big ? 38 : 28) * s * pop, color);
        if (f.kind !== 'hit') outlinedText(ctx, big ? '치명타!' : '막힘', x, numY + (big ? 28 : 24) * s, (big ? 14 : 13) * s, color);
      }
    } else {
      const x = L.portrait.x + L.portrait.w * 0.6 + (hi % 2) * 40 * s;
      hi++;
      const y = L.portrait.y - 8 * s - rise;
      if (f.kind === 'heal') outlinedText(ctx, `${f.magic === true ? '방벽+' : '+'}${f.amount}`, x, y, 24 * s, f.magic === true ? '#72d8ff' : '#6fe08a');
      else if (f.kind === 'evade') outlinedText(ctx, f.label === '긴급 회피' || f.label === '선제 회피' ? `${f.label}!` : '회피!', x, y, 20 * s, '#7fd8ff');
      else {
        const dk = DOT_KIND_BY_LABEL.get(f.label);
        const col = dk !== undefined ? DEBUFF_COLOR[dk] : '#ff6a6a';
        outlinedText(ctx, `-${f.amount}`, x, y, (dk !== undefined ? 22 : 26) * s, col);
        if (dk !== undefined) drawDebuffIcon(ctx, dk, x - 30 * s, y, 14 * s, col);
        else outlinedText(ctx, f.label, x, y + 22 * s, 12 * s, '#ffc0c0');
      }
    }
    ctx.restore();
  }
}

function outlinedText(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, size: number, color: string): void {
  ctx.font = `bold ${fontPx(size)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size * 0.16);
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

/** 맞은 순간 화면 가장자리 붉은 테두리 (흐림 효과 없이 그라디언트 띠 4개) */
let hurtVigCache: { w: number; h: number; c: HTMLCanvasElement } | null = null;

function buildHurtVignette(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const g2 = c.getContext('2d');
  if (g2 === null) return null;
  const band = Math.min(w, h) * 0.12;
  const edge = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number): void => {
    const g = g2.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(255,40,40,1)');
    g.addColorStop(1, 'rgba(255,40,40,0)');
    g2.fillStyle = g;
    g2.fillRect(rx, ry, rw, rh);
  };
  edge(0, 0, 0, band, 0, 0, w, band);
  edge(0, h, 0, h - band, 0, h - band, w, band);
  edge(0, 0, band, 0, 0, 0, band, h);
  edge(w, 0, w - band, 0, w - band, 0, band, h);
  return c;
}

function drawHurtVignette(ctx: CanvasRenderingContext2D, w: number, h: number, alpha: number): void {
  if (alpha <= 0.005) return;
  const rw = Math.max(1, Math.round(w));
  const rh = Math.max(1, Math.round(h));
  if (hurtVigCache === null || hurtVigCache.w !== rw || hurtVigCache.h !== rh) {
    const built = buildHurtVignette(rw, rh);
    hurtVigCache = built === null ? null : { w: rw, h: rh, c: built };
  }
  if (hurtVigCache !== null) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.drawImage(hurtVigCache.c, 0, 0, w, h);
    ctx.restore();
    return;
  }
  ctx.fillStyle = `rgba(255,40,40,${alpha * 0.35})`;
  ctx.fillRect(0, 0, w, h);
}

// ---- 처음 보는 판정 설명 카드 ----------------------------------------------------

const INTRO: Record<CheckType, { title: string; pc: string[]; touch: string[] }> = {
  parry: {
    title: '받아치기',
    pc: ['상대가 크게 공격한다.', '하단 노트가 중앙에 겹치는 순간, 중앙 원을 목표 원으로 빠르게 드래그해 넣는다.', 'Perfect면 피해 0 + 반격, Great·Good·Bad는 피해가 줄어든다.'],
    touch: ['상대가 크게 공격한다.', '하단 노트가 중앙에 겹치는 순간, 중앙 원을 목표 원으로 빠르게 밀어 넣는다.', 'Perfect면 피해 0 + 반격, Great·Good·Bad는 피해가 줄어든다.'],
  },
  multi: {
    title: '연속 공격 (진자 왕복)',
    pc: ['여러 번 이어서 때린다.', '누른 채로 중앙 가드를 좌 ↔ 우로 왕복하며 빛나는 방향(◀/▶)으로 박자마다 흘려낸다.', '아래 점으로 박자마다 결과가 보인다.'],
    touch: ['여러 번 이어서 때린다.', '누른 채로 중앙 가드를 좌 ↔ 우로 왕복하며 빛나는 방향(◀/▶)으로 박자마다 흘려낸다.', '아래 점으로 박자마다 결과가 보인다.'],
  },
  swipe: {
    title: '휩쓸기 피하기',
    pc: ['넓게 휩쓰는 공격이다.', '노트가 중앙에 겹칠 때 중앙 원을 좌·우 목표 원 안으로 빠르게 드래그해 넣는다.', '방향이 틀리면 맞는다.'],
    touch: ['넓게 휩쓰는 공격이다.', '노트가 중앙에 겹칠 때 중앙 원을 좌·우 목표 원 안으로 빠르게 밀어 넣는다.', '방향이 틀리면 맞는다.'],
  },
  swap: {
    title: '스왑 막기',
    pc: ['무기를 바꿔 들어야 막을 수 있는 공격이다.', '파란 노트가 중앙에 겹칠 때 중앙 원을 파란 ⇄ 목표 원으로 드래그해 넣는다.', 'Miss만 아니면 피해를 전부 막는다.'],
    touch: ['무기를 바꿔 들어야 막을 수 있는 공격이다.', '파란 노트가 중앙에 겹칠 때 중앙 원을 파란 ⇄ 목표 원으로 밀어 넣는다.', 'Miss만 아니면 피해를 전부 막는다.'],
  },
  support: {
    title: '후위의 지원 공격',
    pc: ['뒤에 있는 상대가 끼어들어 공격한다.', '노트가 중앙에 겹칠 때 중앙 원을 위쪽 목표 원으로 빠르게 드래그해 쳐낸다.', '받아치기보다 판정이 넉넉하다.'],
    touch: ['뒤에 있는 상대가 끼어들어 공격한다.', '노트가 중앙에 겹칠 때 중앙 원을 위쪽 목표 원으로 빠르게 밀어 쳐낸다.', '받아치기보다 판정이 넉넉하다.'],
  },
};

const RANGED_INTRO: Record<CheckType, { title: string; pc: string[]; touch: string[] }> = {
  parry: {
    title: '비전 방벽 궤도 회전',
    pc: ['적의 강력한 마력탄이 원형 궤도 바깥에서 날아온다.', '마우스 클릭·드래그(또는 좌/우 방향키)로 청옥 비전 방벽을 360° 회전시켜 투사체 정면으로 막는다.', '정중앙 황금 ◎ 코어로 정면 포착하거나 직전 회전으로 막으면 Perfect(피해 0 + 비전 반격)!'],
    touch: ['적의 강력한 마력탄이 원형 궤도 바깥에서 날아온다.', '손가락으로 궤도 주변을 터치·드래그해 청옥 비전 방벽을 360° 회전시켜 막는다.', '정중앙 ◎ 코어로 정면 포착하거나 직전 회전으로 막으면 완벽 반사!'],
  },
  multi: {
    title: '연속 투사체 궤도 방어',
    pc: ['사방에서 마력탄이 연달아 날아온다.', '예고 번호(2·3…)를 보며 청옥 비전 방벽을 연속 회전시켜 궤도 위에서 차례로 막아낸다.', '정중앙 ◎ 코어에 맞출수록 피해가 크게 줄고 반격이 터진다.'],
    touch: ['사방에서 마력탄이 연달아 날아온다.', '예고 번호(2·3…)를 보며 청옥 비전 방벽을 연속 회전시켜 궤도 위에서 차례로 막아낸다.', '정중앙 ◎ 코어에 맞출수록 피해가 크게 줄고 반격이 터진다.'],
  },
  swipe: {
    title: '광역 파동 정면 상쇄',
    pc: ['측면에서 넓은 붉은 파동이 쇄도한다.', '파동이 날아오는 방향으로 청옥 비전 방벽을 돌려(또는 A/D) 정면으로 받아낸다.', '정중앙 ◎로 받아내면 완벽 반사!'],
    touch: ['측면에서 넓은 붉은 파동이 쇄도한다.', '파동이 날아오는 방향으로 청옥 비전 방벽을 돌려 정면으로 받아낸다.', '정중앙 ◎로 받아내면 완벽 반사!'],
  },
  swap: {
    title: '관통창 궤도 방어',
    pc: ['무기 전환 또는 방벽 정렬로 막아야 하는 관통 공격이다.', '푸른 투사체 각도로 방벽을 돌리거나 R 키로 즉시 정렬하면 피해를 막아낸다.'],
    touch: ['무기 전환 또는 방벽 정렬로 막아야 하는 관통 공격이다.', '푸른 투사체 각도로 방벽을 돌리거나 스왑 버튼으로 즉시 정렬해 막아낸다.'],
  },
  support: {
    title: '후위 견제 투사체 반사',
    pc: ['후위의 적이 대각선으로 견제 투사체를 날린다.', '날아오는 각도로 청옥 비전 방벽을 빠르게 회전시켜 튕겨낸다.'],
    touch: ['후위의 적이 대각선으로 견제 투사체를 날린다.', '날아오는 각도로 청옥 비전 방벽을 빠르게 회전시켜 튕겨낸다.'],
  },
};

const RANGER_PATTERN_INTRO: Record<CheckType, { title: string; pc: string[]; touch: string[] }> = {
  parry: {
    title: '약점 표적 요격',
    pc: ['적이 강한 공격을 준비할 때 약점 표적(2~3개)이 나타난다.', '박자 타이밍 없이, 제한 시간 안에 표적을 모두 클릭해 쏴 맞히면 즉시 완벽 요격(피해 0 + 반격)!', '일부만 맞혀도 맞힌 비율만큼 피해가 줄어든다.'],
    touch: ['적이 강한 공격을 준비할 때 약점 표적(2~3개)이 나타난다.', '박자 타이밍 없이, 제한 시간 안에 표적을 모두 터치해 맞히면 즉시 완벽 요격(피해 0 + 반격)!', '일부만 맞혀도 맞힌 비율만큼 피해가 줄어든다.'],
  },
  multi: {
    title: '연속 표적 요격',
    pc: ['여러 번 이어서 공격한다. 번호가 붙은 표적(1→2→3…)이 차례로 활성화된다.', '제한 시간 안에 순서대로 표적을 모두 클릭해 맞히면 즉시 완벽 요격 + 반격!'],
    touch: ['여러 번 이어서 공격한다. 번호가 붙은 표적(1→2→3…)이 차례로 활성화된다.', '제한 시간 안에 순서대로 표적을 모두 터치해 맞히면 즉시 완벽 요격 + 반격!'],
  },
  swipe: {
    title: '측면 표적 요격',
    pc: ['넓게 휩쓰는 공격이다. 공격 방향 쪽에 표적들이 뜬다.', '제한 시간 안에 표적을 모두 클릭해 쏴 맞히면 즉시 완벽 요격 + 반격!'],
    touch: ['넓게 휩쓰는 공격이다. 공격 방향 쪽에 표적들이 뜬다.', '제한 시간 안에 표적을 모두 터치해 맞히면 즉시 완벽 요격 + 반격!'],
  },
  swap: {
    title: '스왑 표적 요격',
    pc: ['무기를 바꿔 들며 대응해야 하는 공격이다.', '파란 ⇄ 표적을 클릭하거나 R 키를 누르면 즉시 피해를 전부 막고 반격한다!'],
    touch: ['무기를 바꿔 들며 대응해야 하는 공격이다.', '파란 ⇄ 표적을 터치하거나 스왑 버튼을 누르면 즉시 피해를 전부 막고 반격한다!'],
  },
  support: {
    title: '후위 견제 요격',
    pc: ['뒤에 있는 상대가 견제 공격을 날린다.', '제한 시간 안에 표적 1개를 클릭해 빠르게 요격한다.'],
    touch: ['뒤에 있는 상대가 견제 공격을 날린다.', '제한 시간 안에 표적 1개를 터치해 빠르게 요격한다.'],
  },
};

const MELEE_CLASS_INTRO: Record<'warrior' | 'barbarian' | 'rogue', { title: string; badge: string; color: string; pc: string[]; touch: string[] }> = {
  warrior: {
    title: '방패 각도 막기',
    badge: '방패 박스',
    color: '#ffd24a',
    pc: ['제한 시간 안에 중앙 방패를 황금 가드 박스로 드래그해 막는다(황금 눈금 안 · 박스 중앙 안착 · 무오조작 시 Perfect 반격!).', '방어 성공 시 「방패 각인」이 쌓여 피해 감소가 오르고, 다음 스킬 사용 시 각인을 폭발시킨다(3중첩 방어 무시).', '방향키·Space 보조 입력은 Great까지 방어하며, 스왑 패턴은 R 키로 빠르게 대응한다.'],
    touch: ['제한 시간 안에 중앙 방패를 황금 가드 박스로 드래그해 막는다(황금 눈금 안 · 박스 중앙 안착 · 무오조작 시 Perfect 반격!).', '방어 성공 시 「방패 각인」이 쌓여 피해 감소가 오르고, 다음 스킬 사용 시 각인을 폭발시킨다(3중첩 방어 무시).'],
  },
  barbarian: {
    title: '정면 가로베기',
    badge: '궤적 베기',
    color: '#ff6a4a',
    pc: ['적의 붉은 공격선(1~3줄)을 화살표 방향으로 가로질러 베어 끊는다(황금 눈금 안 · 중앙 정밀 절단 · 무헛긋기 시 Perfect 반격!).', '가로베기 성공·공격·피격 시 「분노」가 쌓여 50+ 광폭화, 100 도달 시 다음 스킬이 폭주하며 게이지 +50%를 돌려받는다.', 'Space 키 보조 입력은 안정적인 Great 방어로 동작한다.'],
    touch: ['적의 붉은 공격선(1~3줄)을 화살표 방향으로 가로질러 베어 끊는다(황금 눈금 안 · 중앙 정밀 절단 · 무헛긋기 시 Perfect 반격!).', '가로베기 성공·공격·피격 시 「분노」가 쌓여 50+ 광폭화, 100 도달 시 다음 스킬이 폭주하며 게이지 +50%를 돌려받는다.'],
  },
  rogue: {
    title: '그림자 도약',
    badge: '단검 잔영',
    color: '#c084ff',
    pc: ['적의 붉은 공격 범위 바깥에 뜨는 보라색 단검 잔영(도약 화살표 끝)을 클릭해 순간이동 회피! (황금 눈금 안 · 정중앙 · 무오클릭 시 Perfect 반격!)', '도약 성공·기본 공격 시 「약점 표식」이 쌓이며, 3중첩에 직업 스킬을 쓰면 확정 치명타+독×2+연막 은신이 발동한다.', '붉은 위험 구역 오클릭 시 Perfect가 차단된다.'],
    touch: ['적의 붉은 공격 범위 바깥에 뜨는 보라색 단검 잔영(도약 화살표 끝)을 터치해 순간이동 회피! (황금 눈금 안 · 정중앙 · 무오클릭 시 Perfect 반격!)', '도약 성공·기본 공격 시 「약점 표식」이 쌓이며, 3중첩에 직업 스킬을 쓰면 확정 치명타+독×2+연막 은신이 발동한다.'],
  },
};

/** 판정 종류를 처음 만났을 때 한 번 띄우는 설명. paused: 혼자 하는 판은 시간이 멈춰 있다 */
export function drawCheckIntro(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  type: CheckType,
  paused: boolean,
  now: number,
  mode: boolean | 'ranger' | 'warrior' | 'barbarian' | 'rogue' = false,
): void {
  const isMeleeCls = mode === 'warrior' || mode === 'barbarian' || mode === 'rogue';
  const isRanger = mode === 'ranger';
  const ranged = mode === true;
  const info = isMeleeCls ? MELEE_CLASS_INTRO[mode] : isRanger ? RANGER_PATTERN_INTRO[type] : ranged ? RANGED_INTRO[type] : INTRO[type];
  const lines = UI.touch ? info.touch : info.pc;
  const color = isMeleeCls ? (type === 'swap' ? '#5aa0ff' : MELEE_CLASS_INTRO[mode].color) : isRanger || ranged ? (type === 'swap' ? '#5aa0ff' : '#5ee88a') : TYPE_COLOR[type];
  const s = Math.max(0.75, Math.min(1.1, Math.min(w / 1000, h / 600)));
  if (UI.compact) {
    // 모바일: 가운데 큰 창이 패턴을 가리던 것 → 화면 아래쪽 얇은 띠로, 어둡게 덮지 않는다
    const bw2 = w - 16;
    const fs2 = 11;
    const lh2 = fontPx(fs2) + 3;
    const body = wrap(ctx, lines.join(' '), bw2 - 20, fs2);
    const maxBody = Math.max(1, Math.floor((h * 0.3 - 44) / lh2));
    const shown = body.slice(0, maxBody);
    const bh2 = 22 + shown.length * lh2 + 22;
    const x2 = 8;
    const y2 = h - bh2 - 6;
    ctx.save();
    ctx.fillStyle = 'rgba(22,17,12,0.9)';
    roundRect(ctx, x2, y2, bw2, bh2, 8);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    text(ctx, fit(ctx, `처음 보는 공격 · ${info.title}`, bw2 - 20, 13, true, false, 15), x2 + 10, y2 + 5, 13, color, 'left', true, 'top', 15);
    shown.forEach((ln, i) => text(ctx, ln, x2 + 10, y2 + 22 + i * lh2, fs2, '#ece0c2', 'left'));
    const foot = paused ? '화면을 눌러 계속 (지금은 멈춰 있다)' : '파티 중에는 멈추지 않는다';
    text(ctx, fit(ctx, foot, bw2 - 20, 10.5, true, false, 12), w / 2, y2 + bh2 - 16, 10.5, paused ? '#ffe9a8' : '#b0a283', 'center', true, 'top', 12);
    return;
  }
  if (paused) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, w, h);
  }
  const bw = Math.min(w - 40, 540 * s);
  const tx = 150 * s;
  const fs = 13 * s;
  const lh = fontPx(fs) + 6 * s;
  const wrapped = lines.flatMap((ln) => wrap(ctx, ln, bw - tx - 18 * s, fs));
  const titleH = fontPx(18 * s, 24) + 22 * s;
  const footH = fontPx(12 * s, 16) + 18 * s;
  const bh = Math.min(h - 24, Math.max(150 * s, titleH + wrapped.length * lh + footH));
  const x = w / 2 - bw / 2;
  const y = paused ? Math.max(12, h / 2 - bh / 2 - 20 * s) : Math.min(70 * s, Math.max(12, h - bh - 12));
  ctx.save();
  ctx.fillStyle = 'rgba(22,17,12,0.96)';
  roundRect(ctx, x, y, bw, bh, 10 * s);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
  text(ctx, fit(ctx, `처음 보는 공격 · ${info.title}`, bw - 36 * s, 18 * s, true, false, 24), x + 18 * s, y + 14 * s, 18 * s, color, 'left', true, 'top', 24);
  // 큰 키 그림
  const key = isMeleeCls
    ? type === 'swap'
      ? '⇄ 스왑 대응'
      : MELEE_CLASS_INTRO[mode].badge
    : isRanger
    ? type === 'swap'
      ? '⇄ 표적 / R'
      : type === 'multi'
        ? '순서대로 사격'
        : '표적 클릭 요격'
    : ranged
      ? type === 'swap'
        ? '⇄ 안전지대'
        : type === 'multi'
          ? '연속 회피'
          : '안전지대 이동'
      : type === 'swap'
      ? '목표 ⇄ 넣기'
      : type === 'multi'
        ? '좌↔우 왕복'
        : '목표 원 넣기';
  const kh = 54 * s;
  const pulse = 1 + 0.06 * Math.sin(now / 160);
  keycap(ctx, x + 18 * s + 56 * s, y + titleH + kh / 2, 112 * s * pulse, kh * pulse, key, color);
  const footY = y + bh - footH + 4 * s;
  wrapped.forEach((ln, i) => {
    const ly = y + titleH + i * lh;
    if (ly + lh <= footY + 2) text(ctx, ln, x + tx, ly, fs, '#ece0c2', 'left');
  });
  const footStr = paused ? '아무 키나 누르거나 화면을 눌러 계속 (지금은 시간이 멈춰 있다)' : '파티 중에는 멈추지 않는다 · 잠시 뒤 사라진다';
  text(ctx, fit(ctx, footStr, bw - 24 * s, 12 * s, true, false, 16), w / 2, footY, 12 * s, paused ? '#ffe9a8' : '#b0a283', 'center', true, 'top', 16);
}


export interface DefeatFx {
  kind: MonsterKind;
  name: string;
  color: string;
  boss: boolean;
  born: number;
  life: number;
}

/**
 * 몬스터·보스 처치 직후 짧은 쓰러짐·붕괴 연출(비차단 오버레이).
 * - 보스 3종은 전용 손그림 사망(dead) 일러스트로 무너지며 금빛/붉은 불씨와 함께 소멸한다.
 * - 일반·네임드 몬스터는 옆으로 쓰러지며 어두워지고 소멸하는 역동 모션으로 연출한다.
 */
export function drawDefeatFx(ctx: CanvasRenderingContext2D, w: number, h: number, fx: DefeatFx, now: number): void {
  const age = now - fx.born;
  if (age < 0 || age >= fx.life) return;
  const t = age / fx.life;
  const L = combatLayout(w, h);
  const s = L.s;
  const hasDeadArt = hasMonsterPose(fx.kind);
  const alpha = t < 0.14 ? t / 0.14 : t < 0.62 ? 1 : 1 - (t - 0.62) / 0.38;
  const size = L.enemySize * (fx.boss ? 0.94 : 0.72);
  const cx = w * 0.5;
  const ground = L.enemyGround - (fx.boss ? 0 : 12 * s);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  if (fx.boss) {
    const grad = ctx.createRadialGradient(cx, ground - size * 0.38, size * 0.05, cx, ground - size * 0.38, size * 0.68);
    grad.addColorStop(0, 'rgba(255,210,110,0.28)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, ground - size * 0.38, size * 0.68, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  if (hasDeadArt) {
    const dropY = Math.min(1, t * 3.2) * 14 * s;
    ctx.translate(cx, ground + dropY);
    const settle = 1 - Math.min(1, t * 2.5) * 0.04;
    ctx.scale(1 + (1 - settle) * 0.6, settle);
    ctx.translate(-cx, -(ground + dropY));
    drawMonsterArt(ctx, fx.kind, cx, ground + dropY, size, fx.color, false, t < 0.18 ? (1 - t / 0.18) * 0.75 : 0, null, 'dead');
  } else {
    const fall = Math.min(1, t * 1.9);
    const tilt = fall * 0.58;
    const sink = fall * size * 0.18;
    ctx.translate(cx, ground + sink);
    ctx.rotate(tilt);
    ctx.scale(1 + fall * 0.12, 1 - fall * 0.28);
    ctx.translate(-cx, -(ground + sink));
    drawMonsterArt(ctx, fx.kind, cx, ground + sink, size, fx.color, false, t < 0.15 ? (1 - t / 0.15) * 0.8 : 0, null, 'idle');
  }
  ctx.restore();
  const count = fx.boss ? 16 : 9;
  for (let i = 0; i < count; i++) {
    const seed = i * 1.37;
    const px = cx + Math.sin(seed * 3.1) * size * 0.38 + Math.cos(seed + t * 2) * 14 * s;
    const py = ground - size * (0.1 + ((i % 5) * 0.14)) - t * size * 0.45;
    const pr = (fx.boss ? 3.5 : 2.5) * s * (1 - t * 0.6);
    ctx.fillStyle = i % 2 === 0 ? '#ffd27a' : fx.color;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(1, pr), 0, Math.PI * 2);
    ctx.fill();
  }
  if (fx.boss) {
    outlinedText(ctx, `${fx.name} 격파!`, cx, ground - size * 0.88 - t * 14 * s, 24 * s, '#ffd24a');
  }
  ctx.restore();
}
