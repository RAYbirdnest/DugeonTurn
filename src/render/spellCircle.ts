// 마법사 전용 별자리 노드 결속 마법진 (한 붓 잇기 시전):
// 행동 게이지가 100% 차면 마법진 위에 스킬·속성별 빛나는 별자리 노드(3~5개)가 전개된다.
// 마우스·손가락을 누른 채 1번부터 마지막 노드까지 스윽 이으면 노드가 차례로 점화되고,
// 마지막 노드에 닿는 즉시 과충전 마법이 폭발한다! (하단 버튼 1클릭=스킬 전환 · 재클릭/단축키=85% 즉시 시전)
import { activeCheck } from '../judge';
import { currentWeapon, equippedClassSkill, heroActionInfo, heroReady } from '../sim/combat';
import { CLASSES, SKILLS, type SkillId } from '../sim/data';
import type { GameState, HeroAction } from '../sim/types';
import { combatLayout, FONT, fontPx, UI, type CombatLayout } from './layout';

export type SpellRune = 'line' | 'triangle' | 'zigzag' | 'circle' | 'star';
export type SpellTheme = 'fireball' | 'frost' | 'lightning' | 'shield' | 'meteor' | 'arcane';

export interface Pt {
  x: number;
  y: number;
}

export interface SpellCircleGeom {
  cx: number;
  cy: number;
  r: number;
}

export interface SpellNode extends Pt {
  index: number;
}

export interface ConstellationSpec {
  action: 'basic' | 'classSkill' | 'weaponSkill' | 'classSkill2' | 'groggy';
  theme: SpellTheme;
  title: string;
  color: string;
  core: string;
  nodes: SpellNode[];
  hitR: number;
}

export interface SpellGuideView {
  selectedAction: HeroAction | null;
  litCount: number;
  trail: readonly Pt[];
  feedback: { text: string; color: string; until: number } | null;
}

export const SPELL_RUNE_GLYPH: Record<'basic' | 'classSkill' | 'weaponSkill' | 'classSkill2', string> = {
  basic: '◆',
  classSkill: '△',
  weaponSkill: '◇',
  classSkill2: '◈',
};

export function mageCircleMode(state: GameState): 'cast' | 'groggy' | null {
  const enc = state.encounter;
  if (state.phase !== 'combat' || enc === null) return null;
  const h = state.hero;
  if (h.classId !== 'mage') return null;
  const leader = state.monsters[enc.leaderId];
  if (leader === undefined || !leader.alive) return null;
  if (activeCheck(state) !== null) return null;
  if (leader.groggy > 0 && (leader.groggyHitsLeft ?? 0) > 0) return 'groggy';
  if (currentWeapon(h).dmgType === 'magic' && heroReady(h)) return 'cast';
  return null;
}

/** 마법진 화면 좌표 (그리기와 노드 결속 판정이 같은 함수를 공유) */
export function spellCircleGeom(w: number, h: number): SpellCircleGeom {
  const L = combatLayout(w, h);
  const maxR = Math.min(w * 0.21, (L.lane.y - L.topBar.y - 44 * L.s) * 0.44);
  const r = Math.max(UI.touch ? 70 : 62, Math.min(118 * L.s, maxR));
  const cy = Math.max(L.topBar.y + r + 32 * L.s, Math.min(L.lane.y - r - 26 * L.s, h * 0.43));
  return { cx: L.enemyX, cy, r };
}

function themeOfSkill(id: SkillId | null): { theme: SpellTheme; color: string; core: string } {
  switch (id) {
    case 'fireball':
      return { theme: 'fireball', color: '#ff7a3a', core: '#ffe8b0' };
    case 'meteor':
      return { theme: 'meteor', color: '#ff4e2a', core: '#fff0b8' };
    case 'frostNova':
      return { theme: 'frost', color: '#78e6ff', core: '#ffffff' };
    case 'thunderbolt':
    case 'chainLightning':
      return { theme: 'lightning', color: '#b8e8ff', core: '#ffffff' };
    case 'arcaneShield':
      return { theme: 'shield', color: '#6ee2ff', core: '#d8f8ff' };
    case 'timeWarp':
      return { theme: 'shield', color: '#ffd27a', core: '#fff6d8' };
    case 'manaDrain':
      return { theme: 'arcane', color: '#c58aff', core: '#f2e2ff' };
    default:
      return { theme: 'arcane', color: '#72c8ff', core: '#e6f6ff' };
  }
}

/** 정규화 좌표(-1..1)를 마법진 화면 좌표로 변환 */
function toNodes(norm: readonly (readonly [number, number])[], g: SpellCircleGeom): SpellNode[] {
  return norm.map(([nx, ny], index) => ({
    index,
    x: g.cx + nx * g.r * 0.72,
    y: g.cy + ny * g.r * 0.72,
  }));
}

function patternFor(theme: SpellTheme, groggy: boolean): readonly (readonly [number, number])[] {
  if (groggy) {
    // 오망성 별자리 5노드 (위 → 우하 → 좌상 → 우상 → 좌하)
    const order = [0, 2, 4, 1, 3];
    return order.map((k) => {
      const a = -Math.PI / 2 + (k * Math.PI * 2) / 5;
      return [Math.cos(a), Math.sin(a)] as const;
    });
  }
  switch (theme) {
    case 'fireball':
      // 화염 삼각 별자리 (하좌 → 상정점 → 하우 → 중앙 코어)
      return [
        [-0.78, 0.58],
        [0, -0.82],
        [0.78, 0.58],
        [0, 0.14],
      ];
    case 'frost':
      // 서리 마름모 결정 (상 → 우 → 하 → 좌)
      return [
        [0, -0.82],
        [0.82, 0],
        [0, 0.82],
        [-0.82, 0],
      ];
    case 'lightning':
      // 낙뢰/연쇄 번개 지그재그 (좌상 → 우상 → 좌하 → 우하)
      return [
        [-0.76, -0.68],
        [0.64, -0.32],
        [-0.58, 0.24],
        [0.74, 0.72],
      ];
    case 'shield':
      // 방벽 아치 (좌하 → 좌상 → 우상 → 우하)
      return [
        [-0.78, 0.52],
        [-0.48, -0.68],
        [0.48, -0.68],
        [0.78, 0.52],
      ];
    case 'meteor':
      // 거대 운석 낙하 5노드 (우상 → 상 → 좌상 → 중앙 → 하단 충격점)
      return [
        [0.82, -0.68],
        [0.12, -0.82],
        [-0.74, -0.34],
        [0.18, 0.1],
        [-0.12, 0.82],
      ];
    default:
      // 비전탄 / 비전 폭발 3노드 화살 (좌 → 상/중 → 우)
      return [
        [-0.82, 0.18],
        [0, -0.52],
        [0.82, 0.18],
      ];
  }
}

/** 현재 마법진에 펼칠 별자리 액션 결정 (선택된 스킬이 없거나 쿨타임이면 기본 비전탄 자동 선택) */
export function resolveSpellAction(state: GameState, selected: HeroAction | null): 'basic' | 'classSkill' | 'weaponSkill' | 'classSkill2' | null {
  const enc = state.encounter;
  if (enc === null) return null;
  const info = heroActionInfo(state, enc);
  const castable = (a: HeroAction | null): a is 'basic' | 'classSkill' | 'weaponSkill' | 'classSkill2' =>
    (a === 'basic' || a === 'classSkill' || a === 'weaponSkill' || a === 'classSkill2') && info[a].ok;
  if (castable(selected)) return selected;
  if (info.basic.ok) return 'basic';
  for (const a of ['classSkill', 'weaponSkill', 'classSkill2'] as const) if (info[a].ok) return a;
  return null;
}

/** 현재 상태에 맞는 별자리 노드 배치와 색상 테마 반환 (그리기·판정 공용) */
export function activeConstellation(w: number, h: number, state: GameState, selected: HeroAction | null): ConstellationSpec | null {
  const mode = mageCircleMode(state);
  if (mode === null) return null;
  const g = spellCircleGeom(w, h);
  const hitR = Math.max(UI.touch ? 34 : 28, g.r * 0.3);

  if (mode === 'groggy') {
    return {
      action: 'groggy',
      theme: 'arcane',
      title: '비전 붕괴 (오망성 결속)',
      color: '#ffd24a',
      core: '#fff7cc',
      nodes: toNodes(patternFor('arcane', true), g),
      hitR,
    };
  }

  const act = resolveSpellAction(state, selected);
  if (act === null) return null;
  const hero = state.hero;
  let skillId: SkillId | null = null;
  if (act === 'classSkill') skillId = equippedClassSkill(hero, 0) ?? (hero.adv !== undefined ? null : CLASSES[hero.classId].classSkill);
  else if (act === 'classSkill2') skillId = equippedClassSkill(hero, 1) ?? null;
  else if (act === 'weaponSkill') skillId = currentWeapon(hero).skill;

  const th = themeOfSkill(skillId);
  const title = skillId !== null ? SKILLS[skillId].name : '비전탄';
  return {
    action: act,
    theme: th.theme,
    title,
    color: th.color,
    core: th.core,
    nodes: toNodes(patternFor(th.theme, false), g),
    hitR,
  };
}

/**
 * 포인터가 이동할 때 다음 노드에 닿았는지 검사해 결속을 진행시킨다.
 * 마지막 노드까지 모두 결속되면 completed=true와 함께 속도·정밀도 기반 점수(75~100)를 반환한다.
 */
export function advanceConstellation(
  x: number,
  y: number,
  spec: ConstellationSpec,
  litCount: number,
  startedAt: number,
  now: number,
  trail: readonly Pt[],
): { litCount: number; litNew: boolean; completed: boolean; score: number } {
  let lit = litCount;
  let litNew = false;
  while (lit < spec.nodes.length) {
    const nd = spec.nodes[lit];
    // 첫 노드는 살짝 더 넉넉하게 잡아 시작 스트레스를 없앤다
    const rad = lit === 0 ? spec.hitR * 1.2 : spec.hitR;
    if (Math.hypot(x - nd.x, y - nd.y) <= rad) {
      lit++;
      litNew = true;
    } else {
      break;
    }
  }
  const completed = lit >= spec.nodes.length;
  if (!completed) return { litCount: lit, litNew, completed: false, score: 0 };

  // 점수 계산: 빠른 한 붓 결속 + 경로가 직선에서 크게 벗어나지 않을수록 85~100점(완벽 과충전 135%)
  const elapsedMs = Math.max(80, now - startedAt);
  const speedBonus = elapsedMs <= 750 ? 15 : elapsedMs <= 1300 ? 10 : 4;
  let idealLen = 0;
  for (let i = 1; i < spec.nodes.length; i++) {
    idealLen += Math.hypot(spec.nodes[i].x - spec.nodes[i - 1].x, spec.nodes[i].y - spec.nodes[i - 1].y);
  }
  let drawnLen = 0;
  for (let i = 1; i < trail.length; i++) {
    drawnLen += Math.hypot(trail[i].x - trail[i - 1].x, trail[i].y - trail[i - 1].y);
  }
  const ratio = idealLen > 1 ? drawnLen / idealLen : 1;
  const cleanBonus = ratio <= 1.38 ? 14 : ratio <= 1.75 ? 9 : 3;
  const score = Math.max(72, Math.min(100, 74 + speedBonus + cleanBonus));
  return { litCount: lit, litNew, completed: true, score };
}

/** 전투 화면 중앙에 별자리 노드 결속 마법진을 그린다 (shadowBlur 미사용) */
export function drawSpellCircle(
  ctx: CanvasRenderingContext2D,
  L: CombatLayout,
  w: number,
  h: number,
  state: GameState,
  now: number,
  guide: SpellGuideView | null,
): void {
  const spec = activeConstellation(w, h, state, guide?.selectedAction ?? null);
  if (spec === null) return;
  const g = spellCircleGeom(w, h);
  const s = L.s;
  const lit = Math.max(0, Math.min(spec.nodes.length, guide?.litCount ?? 0));
  const progress = spec.nodes.length > 0 ? lit / spec.nodes.length : 0;
  const col = spec.color;
  const rotSpeed = 1 + progress * 3.2;

  ctx.save();
  // 배경 반투명 오라 (점화될수록 밝아짐)
  const bg = ctx.createRadialGradient(g.cx, g.cy, g.r * 0.08, g.cx, g.cy, g.r * 1.15);
  bg.addColorStop(0, `rgba(22,34,58,${0.32 + progress * 0.25})`);
  bg.addColorStop(0.75, `rgba(10,16,30,${0.26 + progress * 0.16})`);
  bg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(g.cx, g.cy, g.r * 1.15, 0, Math.PI * 2);
  ctx.fill();

  // 외곽 이중 마법진 회전 고리 (결속 진행에 따라 가속 & 굵기 증가)
  ctx.save();
  ctx.translate(g.cx, g.cy);
  ctx.rotate((now / 2600) * rotSpeed);
  ctx.strokeStyle = col;
  ctx.globalAlpha = 0.48 + progress * 0.45;
  ctx.lineWidth = (2 + progress * 2) * s;
  ctx.beginPath();
  ctx.arc(0, 0, g.r, 0, Math.PI * 2);
  ctx.stroke();

  // 외곽 8방향 룬 눈금
  ctx.lineWidth = 1.4 * s;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * g.r * 0.9, Math.sin(a) * g.r * 0.9);
    ctx.lineTo(Math.cos(a) * g.r * 1.06, Math.sin(a) * g.r * 1.06);
    ctx.stroke();
  }
  ctx.restore();

  // 내곽 육각형 마법진 (역회전)
  ctx.save();
  ctx.translate(g.cx, g.cy);
  ctx.rotate((-now / 3200) * rotSpeed);
  ctx.strokeStyle = col;
  ctx.globalAlpha = 0.25 + progress * 0.45;
  ctx.lineWidth = 1.4 * s;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const vx = Math.cos(a) * g.r * 0.84;
    const vy = Math.sin(a) * g.r * 0.84;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // 미결속 별자리 점선 가이드
  ctx.save();
  ctx.strokeStyle = col;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 2.2 * s;
  ctx.setLineDash([6 * s, 5 * s]);
  ctx.beginPath();
  spec.nodes.forEach((nd, idx) => {
    if (idx === 0) ctx.moveTo(nd.x, nd.y);
    else ctx.lineTo(nd.x, nd.y);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 결속 완료된 별자리 네온 에너지 선
  if (lit >= 2) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 10 * s;
    ctx.beginPath();
    for (let i = 0; i < lit; i++) {
      const nd = spec.nodes[i];
      if (i === 0) ctx.moveTo(nd.x, nd.y);
      else ctx.lineTo(nd.x, nd.y);
    }
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = spec.core;
    ctx.globalAlpha = 0.96;
    ctx.lineWidth = 3.2 * s;
    ctx.stroke();
    ctx.restore();
  }

  // 드래그 중인 실시간 마력 실선 (마지막 점화 노드 → 현재 커서)
  const trail = guide?.trail ?? [];
  if (lit > 0 && trail.length > 0) {
    const anchor = spec.nodes[lit - 1];
    const tip = trail[trail.length - 1];
    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 7 * s;
    ctx.beginPath();
    ctx.moveTo(anchor.x, anchor.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 2.2 * s;
    ctx.stroke();
    ctx.restore();
  }

  // 별자리 노드(1..N) 그리기
  const pulse = 0.65 + 0.35 * Math.sin(now / 110);
  spec.nodes.forEach((nd, i) => {
    const isLit = i < lit;
    const isNext = i === lit;
    const nr = (isNext ? 15 : isLit ? 13 : 11.5) * s;

    ctx.save();
    if (isNext) {
      // 다음 목표 노드 수축 펄스 링
      const ringT = (now % 760) / 760;
      ctx.strokeStyle = col;
      ctx.globalAlpha = (1 - ringT) * 0.85;
      ctx.lineWidth = 2.4 * s;
      ctx.beginPath();
      ctx.arc(nd.x, nd.y, nr * (1.05 + ringT * 1.1), 0, Math.PI * 2);
      ctx.stroke();
    }
    if (isLit) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.42;
      ctx.beginPath();
      ctx.arc(nd.x, nd.y, nr * 1.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = isLit ? col : isNext ? 'rgba(22,36,58,0.94)' : 'rgba(14,18,28,0.82)';
    ctx.beginPath();
    ctx.arc(nd.x, nd.y, nr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isLit ? '#ffffff' : isNext ? spec.core : col;
    ctx.globalAlpha = isLit || isNext ? 0.96 * (isNext ? 0.78 + 0.22 * pulse : 1) : 0.6;
    ctx.lineWidth = (isNext ? 2.8 : 1.8) * s;
    ctx.stroke();

    ctx.font = `bold ${fontPx(11.5 * s, 15)}px ${FONT}`;
    ctx.fillStyle = isLit ? '#121620' : isNext ? '#ffffff' : spec.core;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isLit ? '◆' : String(i + 1), nd.x, nd.y + 0.5);
    ctx.restore();
  });

  // 마법진 상단 타이틀 · 하단 안내
  const titleY = g.cy - g.r - 12 * s;
  ctx.font = `bold ${fontPx(12.5 * s, 16)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = spec.core;
  ctx.fillText(`${spec.title} (${lit}/${spec.nodes.length})`, g.cx, titleY);

  const fb = guide?.feedback ?? null;
  const hasFb = fb !== null && now < fb.until;
  const subText = hasFb
    ? fb.text
    : spec.action === 'groggy'
      ? '1→5번 별을 한 붓으로 이어 비전 붕괴!'
      : '1번부터 순서대로 드래그 결속 (과충전 135%) · 버튼 재클릭 즉시';
  ctx.font = `bold ${fontPx(10.5 * s, 13)}px ${FONT}`;
  ctx.textBaseline = 'top';
  ctx.fillStyle = hasFb ? fb.color : col;
  ctx.fillText(subText, g.cx, g.cy + g.r + 7 * s);

  ctx.restore();
}
