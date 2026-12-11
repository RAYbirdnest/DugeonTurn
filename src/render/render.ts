// 탐험 화면(탑다운 타일, 임시 그림), 직업 선택, 종료 화면
import { ENCOUNTER_RANGE, GAUGE_MAX, TICK_MS, TILE_PORTAL, TILE_WALL } from '../sim/constants';
import { CLASSES, CLASS_IDS, MONSTERS, SKILLS, WEAPONS } from '../sim/data';
import { deriveStats } from '../sim/stats';
import type { GameState } from '../sim/types';
import { isVisible } from '../sim/vision';
import { FONT, selectLayout, type Rect } from './layout';

const TS = 32; // 타일 한 칸의 화면 크기(px)

export interface ExploreInfo {
  message: string;
  seed: number;
}

function secondsPerAction(fill: number): string {
  return ((Math.ceil(GAUGE_MAX / fill) * TICK_MS) / 1000).toFixed(1);
}

function text(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', bold = false): void {
  ctx.font = `${bold ? 'bold ' : ''}${Math.round(size)}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(str, x, y);
}

function drawBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, ratio: number, color: string): void {
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(x, y, w, 4);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, ratio)), 4);
}

function panel(ctx: CanvasRenderingContext2D, r: Rect, border: string): void {
  ctx.fillStyle = 'rgba(8,8,14,0.88)';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.strokeRect(r.x, r.y, r.w, r.h);
}

// ---- 탐험 ------------------------------------------------------------------

export function drawExplore(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, info: ExploreInfo): void {
  ctx.fillStyle = '#07070b';
  ctx.fillRect(0, 0, w, h);

  const hero = state.hero;
  // 플레이어가 항상 화면 중앙에 오도록 카메라를 맞춘다
  const camX = hero.x * TS + TS / 2 - w / 2;
  const camY = hero.y * TS + TS / 2 - h / 2;
  const x0 = Math.max(0, Math.floor(camX / TS));
  const x1 = Math.min(state.width - 1, Math.ceil((camX + w) / TS));
  const y0 = Math.max(0, Math.floor(camY / TS));
  const y1 = Math.min(state.height - 1, Math.ceil((camY + h) / TS));

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = y * state.width + x;
      if (state.explored[i] === 0) continue;
      const vis = isVisible(state, x, y);
      const t = state.tiles[i];
      ctx.fillStyle =
        t === TILE_WALL ? (vis ? '#3a3548' : '#1c1a26') : t === TILE_PORTAL ? (vis ? '#8a5cff' : '#3b2a7a') : vis ? '#2b2838' : '#16151e';
      ctx.fillRect(x * TS - camX, y * TS - camY, TS, TS);
      if (t !== TILE_WALL) {
        ctx.strokeStyle = vis ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.02)';
        ctx.strokeRect(x * TS - camX + 0.5, y * TS - camY + 0.5, TS - 1, TS - 1);
      }
    }
  }

  for (const m of state.monsters) {
    if (!m.alive || !isVisible(state, m.x, m.y)) continue;
    const def = MONSTERS[m.kind];
    const cx = m.x * TS - camX + TS / 2;
    const cy = m.y * TS - camY + TS / 2;
    const near = m.active && Math.abs(m.x - hero.x) + Math.abs(m.y - hero.y) <= ENCOUNTER_RANGE;
    ctx.beginPath();
    ctx.arc(cx, cy, TS * 0.38, 0, Math.PI * 2);
    ctx.fillStyle = def.color;
    ctx.fill();
    ctx.lineWidth = near ? 4 : 2;
    ctx.strokeStyle = m.stun > 0 ? '#8a8a8a' : m.active ? '#ff5a5a' : 'rgba(255,255,255,0.25)';
    ctx.stroke();
    text(ctx, def.glyph, cx, cy - 8, 14, '#101018', 'center', true);
    if (m.active) drawBar(ctx, cx - TS * 0.35, cy + TS * 0.42, TS * 0.7, m.moveGauge / GAUGE_MAX, '#ff5a5a');
  }

  // 플레이어
  const cls = CLASSES[hero.classId];
  const px = hero.x * TS - camX + TS / 2;
  const py = hero.y * TS - camY + TS / 2;
  ctx.beginPath();
  ctx.arc(px, py, TS * 0.36, 0, Math.PI * 2);
  ctx.fillStyle = cls.color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  text(ctx, cls.short, px, py - 8, 13, '#ffffff', 'center', true);
  drawBar(ctx, px - TS * 0.35, py + TS * 0.42, TS * 0.7, hero.moveGauge / GAUGE_MAX, '#5aa0ff');

  // HUD
  const alive = state.monsters.filter((m) => m.alive).length;
  const active = state.monsters.filter((m) => m.alive && m.active).length;
  const wpn = WEAPONS[hero.weapons[hero.weaponIdx]];
  const lines = [
    `${cls.name}  ·  체력 ${hero.hp} / ${hero.maxHp}`,
    `탐지력 ${hero.stats.det} → 한 칸 ${secondsPerAction(hero.derived.moveFill)}초`,
    `무기 ${wpn.name}  ·  물약 ${hero.items.potion}${hero.items.axe > 0 ? `  ·  손도끼 ${hero.items.axe}` : ''}`,
    `${state.currentRoom >= 0 ? `방 ${state.currentRoom + 1}` : '복도'}  ·  몬스터 ${alive}마리 (활성 ${active})`,
    `시드 ${info.seed}  ·  ${((state.tick * TICK_MS) / 1000).toFixed(1)}초`,
  ];
  if (hero.encounterImmune > 0) lines.push(`도주 중 ${((hero.encounterImmune * TICK_MS) / 1000).toFixed(1)}초`);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(8, 8, 300, lines.length * 20 + 12);
  lines.forEach((line, i) => text(ctx, line, 16, 14 + i * 20, 13, '#e8e6f2'));

  text(ctx, '이동: WASD / 방향키 (누르고 있으면 게이지가 찰 때마다 한 칸) · 터치: 화면을 누르고 있기 · 1: 물약 · E: 무기 교체', w / 2, h - 26, 12, 'rgba(255,255,255,0.55)', 'center');
  text(ctx, '보이는 몬스터가 3칸 안에 들어오면 조우합니다 (테두리가 굵은 몬스터 = 조우 거리 안)', w / 2, h - 44, 12, 'rgba(255,255,255,0.4)', 'center');
  if (info.message !== '') text(ctx, info.message, w / 2, h - 72, 15, '#ffe9a8', 'center', true);
}

// ---- 직업 선택 --------------------------------------------------------------

export function drawSelect(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#0b0a12';
  ctx.fillRect(0, 0, w, h);
  const cards = selectLayout(w, h);
  text(ctx, 'DungeonTurn 프로토타입 · 2단계 (전투)', w / 2, cards[0].y - 64, 22, '#f0e8ff', 'center', true);
  text(ctx, '직업을 고르세요 (클릭/터치 또는 1·2 키)', w / 2, cards[0].y - 32, 14, '#a9a6c2', 'center');
  CLASS_IDS.forEach((id, i) => {
    const r = cards[i];
    const cls = CLASSES[id];
    const d = deriveStats(cls.stats, cls.equipCost);
    panel(ctx, r, cls.color);
    const x = r.x + 16;
    let y = r.y + 14;
    text(ctx, `[${i + 1}] ${cls.name}`, x, y, 20, cls.color, 'left', true);
    y += 34;
    text(ctx, cls.trait, x, y, 13, '#e8e6f2');
    y += 26;
    const st = cls.stats;
    text(ctx, `민첩 ${st.agi} · 탐지력 ${st.det} · 재주 ${st.dex}`, x, y, 13, '#cfcbe0');
    y += 20;
    text(ctx, `힘 ${st.str} · 활력 ${st.vit}`, x, y, 13, '#cfcbe0');
    y += 26;
    text(ctx, `체력 ${d.maxHp} · 행동 ${secondsPerAction(d.combatFill)}초 · 한 칸 ${secondsPerAction(d.moveFill)}초`, x, y, 13, '#cfcbe0');
    y += 26;
    text(ctx, `무기: ${WEAPONS[cls.weapons[0]].name} / ${WEAPONS[cls.weapons[1]].name}`, x, y, 13, '#cfcbe0');
    y += 20;
    text(ctx, `직업 스킬: ${SKILLS[cls.classSkill].name}`, x, y, 13, '#cfcbe0');
    y += 20;
    text(ctx, cls.armor, x, y, 13, '#9d99b5');
  });
  text(ctx, 'URL에 ?seed=숫자 를 붙이면 같은 던전, ?latency=ms 로 입력 지연 보정', w / 2, cards[0].y + cards[0].h + 20, 12, '#6f6b88', 'center');
}

// ---- 종료 ------------------------------------------------------------------

export function drawEndOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState): void {
  const dead = state.phase === 'dead';
  const r = { x: (w - 420) / 2, y: (h - 150) / 2, w: 420, h: 150 };
  panel(ctx, r, dead ? '#ff5a5a' : '#8a5cff');
  text(ctx, dead ? '사망' : '탈출 성공', w / 2, r.y + 18, 24, dead ? '#ff7a7a' : '#a98aff', 'center', true);
  text(
    ctx,
    dead ? '착용 장비와 가방을 모두 잃었습니다 (파밍은 3단계).' : '임시: 포탈에 닿으면 바로 탈출합니다 (페이즈·탈출구는 3단계).',
    w / 2,
    r.y + 62,
    13,
    'rgba(255,255,255,0.7)',
    'center',
  );
  text(ctx, 'R 또는 화면 터치: 직업 선택으로', w / 2, r.y + 100, 13, 'rgba(255,255,255,0.7)', 'center');
}
