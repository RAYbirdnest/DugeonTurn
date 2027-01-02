// 로비의 도감과 업적 화면 (v6.4). 자료와 조건은 codex.ts, 여기는 배치 · 그리기 · 누른 곳만 다룬다.
import { faceOfFeat } from '../faces';
import { lookupHeroPortrait } from './portraitImages';
import {
  codexCount,
  FEAT_CATS,
  featDone,
  featReady,
  FEATS,
  MON_PAGES,
  MUTATOR_LIST,
  PACT_LIST,
  NAMED_LIST,
  researchLevel,
  researchNeed,
  SITES,
  HALLS,
  WEAPON_LIST,
  type Feat,
  type Records,
} from '../codex';
import { ARTIFACT_IDS, ARTIFACTS } from '../sim/artifacts';
import { BOSS_STAGES } from '../sim/bossStage';
import { DEBUFF_LABEL, FAMILY_NAME, MONSTERS, SKILLS, THEME_LABEL, WEAPONS, type DungeonTheme, type MonsterKind, type MonsterSkillDef, type WeaponId } from '../sim/data';
import { ITEM_BASES, optionText } from '../sim/items';
import { josa } from '../sim/josa';
import { movesOf } from '../sim/moves';
import { ROLE_INFO, roleOf } from '../sim/roles';
import { MUTATORS } from '../sim/run';
import { WEAPON_SHAPES } from '../sim/shapes';
import { drawItemIcon } from './itemImages';
import { fontPx, inRect, UI, type Rect } from './layout';
import { contentRect, lobbyLayout } from './lobby';
import { monsterImage } from './monsterImages';
import { propImage } from './props';
import { drawShapeIcon } from './shapeIcon';
import { PACT_KINDS, PACTS, type PactId } from '../sim/pacts';
import { drawPactIcon } from './pactUi';
import { button, chip, coin, dot, fit, meter, panel, rowPlate, T, tabs, toast, txt, wrap } from './theme';

type Ctx = CanvasRenderingContext2D;
type View = 'feat' | 'mon' | 'gear' | 'site';
const VIEWS: readonly View[] = ['feat', 'mon', 'gear', 'site'];
const THEMES: readonly DungeonTheme[] = ['dungeon', 'castle', 'inferno'];
const CHIPS: Readonly<Record<View, readonly string[]>> = {
  feat: FEAT_CATS.map((c) => c.name),
  mon: THEMES.map((t) => THEME_LABEL[t]),
  gear: ['무기', '유물', '이름난 장비'],
  site: ['지형과 장치', '목표와 방', '던전 변수', '맹약'],
};
/** 고른 탭 · 칩 · 쪽 · 칸 (화면을 나갔다 와도 그대로) */
const ui = { view: 'feat' as View, chip: { feat: 0, mon: 0, gear: 0, site: 0 } as Record<View, number>, page: 0, sel: {} as Record<string, string>, skip: 0, over: 0, find: '' };

export type CodexAct = { kind: 'claim'; ids: string[] } | { kind: 'wear'; id: string } | null;

/** 지금 칩의 목록 (도감 이름) */
function entries(): string[] {
  const c = ui.chip[ui.view];
  if (ui.view === 'mon') return MON_PAGES[THEMES[c]].map((k) => `m:${k}`);
  if (ui.view === 'gear') return c === 0 ? WEAPON_LIST.map((w) => `w:${w}`) : c === 1 ? ARTIFACT_IDS.map((a) => `a:${a}`) : NAMED_LIST.map((n) => `n:${n}`);
  return c === 0 ? SITES.map((s) => `s:${s.id}`) : c === 1 ? HALLS.map((s) => `h:${s.id}`) : c === 2 ? MUTATOR_LIST.map((m) => `u:${m}`) : PACT_LIST.map((m) => `p:${m}`);
}
/** 받을 것이 먼저, 그다음 진행 중, 끝난 것은 뒤로 */
function featList(r: Records): Feat[] {
  const rank = (f: Feat): number => (r.got.includes(f.id) ? 2 : featDone(r, f) ? 0 : 1);
  return FEATS.filter((f) => f.cat === FEAT_CATS[ui.chip.feat].id).sort((a, b) => rank(a) - rank(b));
}

// ---- 배치 --------------------------------------------------------------------

interface Layout {
  s: number;
  tabs: Rect[];
  chips: Rect[];
  prev: Rect;
  next: Rect;
  body: Rect;
  /** 목록 칸 (이번 쪽) */
  cells: Rect[];
  detail: Rect | null;
  all: Rect | null;
  pages: number;
  from: number;
}

function layout(w: number, h: number, r: Records): Layout {
  const C = contentRect(w, h);
  const s = UI.compact ? 1 : lobbyLayout(w, h).s;
  const pad = UI.compact ? 8 : 12 * s;
  const g = UI.compact ? 5 : 8 * s;
  const th = UI.compact ? 38 : 38 * s;
  const x0 = C.x + pad;
  const W = C.w - pad * 2;
  let y = C.y + pad;
  const names = CHIPS[ui.view];
  const pagerW = (UI.compact ? 34 : 34 * s) * 3 + 4;
  let tw: number;
  let cw: number;
  let cx: number;
  let cy: number;
  let ch: number;
  if (UI.compact) {
    // 휴대폰: 탭 · 칩 · 쪽 넘기기를 한 줄에
    const room = W - pagerW - g * 2;
    tw = Math.min(92, (room * 0.54 - g * 3) / 4);
    cx = x0 + (tw + g) * 4 + 4;
    cw = Math.min(100, (x0 + W - pagerW - g - cx - g * (names.length - 1)) / names.length);
    cy = y;
    ch = th;
  } else {
    tw = Math.min(150 * s, (W * 0.7 - g * 3) / 4);
    cx = x0;
    cw = Math.min(128 * s, (W - pagerW - g * names.length) / names.length);
    cy = y + th + g;
    ch = 30 * s;
  }
  const tabR = VIEWS.map((_, i) => ({ x: x0 + i * (tw + g), y, w: tw, h: th }));
  const chipR = names.map((_, i) => ({ x: cx + i * (cw + g), y: cy, w: cw, h: ch }));
  const pb = (pagerW - 4) / 3;
  const prev = { x: x0 + W - pagerW, y: cy, w: pb, h: ch };
  const next = { x: x0 + W - pb, y: cy, w: pb, h: ch };
  y = cy + ch + g;
  const body = { x: x0, y, w: W, h: C.y + C.h - y - pad };
  const cells: Rect[] = [];
  let detail: Rect | null = null;
  let all: Rect | null = null;
  let cols: number;
  let rowH: number;
  let list = body;
  let n: number;
  if (ui.view === 'feat') {
    n = featList(r).length;
    if (featReady(r).length > 1) {
      const ah = UI.compact ? 36 : 38 * s;
      all = { x: body.x, y: body.y, w: body.w, h: ah };
      list = { ...body, y: body.y + ah + g, h: body.h - ah - g };
    }
    cols = W >= 620 ? 2 : 1;
    rowH = UI.compact ? 58 : 70 * s;
  } else {
    n = entries().length;
    const dw = Math.min(UI.compact ? 380 : 520 * s, W * 0.46);
    detail = { x: body.x + body.w - dw, y: body.y, w: dw, h: body.h };
    list = { ...body, w: body.w - dw - g };
    const wide = ui.view === 'site';
    const t = UI.compact ? 58 : 92 * s;
    cols = wide ? 2 : Math.max(3, Math.floor((list.w + g) / (t + g)));
    rowH = wide ? (UI.compact ? 44 : 52 * s) : Math.min((list.w - g * (cols - 1)) / cols, UI.compact ? 66 : 104 * s);
  }
  const rows = Math.max(1, Math.floor((list.h + g) / (rowH + g)));
  const per = rows * cols;
  const pages = Math.max(1, Math.ceil(n / per));
  if (ui.find !== '' && ui.view === 'feat') ui.page = Math.max(0, Math.floor(featList(r).findIndex((f) => f.id === ui.find) / per));
  ui.find = '';
  ui.page = Math.max(0, Math.min(ui.page, pages - 1));
  const from = ui.page * per;
  const cell = (list.w - g * (cols - 1)) / cols;
  for (let i = 0; i < Math.min(per, n - from); i++) cells.push({ x: list.x + (i % cols) * (cell + g), y: list.y + Math.floor(i / cols) * (rowH + g), w: cell, h: rowH });
  return { s, tabs: tabR, chips: chipR, prev, next, body, cells, detail, all, pages, from };
}

// ---- 그림 --------------------------------------------------------------------

const thumbs = new Map<string, HTMLCanvasElement>();
/** 목록용 작은 그림. dark면 모르는 몬스터의 그림자 */
function thumb(kind: MonsterKind, dark: boolean): HTMLCanvasElement | null {
  const key = `${kind}${dark ? '_' : ''}`;
  const hit = thumbs.get(key);
  if (hit !== undefined) return hit;
  const img = monsterImage(kind);
  if (img === null) return null;
  const c = document.createElement('canvas');
  const k = 200 / Math.max(img.naturalWidth, img.naturalHeight);
  c.width = Math.max(1, Math.round(img.naturalWidth * k));
  c.height = Math.max(1, Math.round(img.naturalHeight * k));
  const g = c.getContext('2d');
  if (g === null) return null;
  g.drawImage(img, 0, 0, c.width, c.height);
  if (dark) {
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#33291f';
    g.fillRect(0, 0, c.width, c.height);
  }
  thumbs.set(key, c);
  return c;
}
function put(ctx: Ctx, img: HTMLImageElement | HTMLCanvasElement, r: Rect): void {
  const iw = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
  const ih = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
  const k = Math.min(r.w / iw, r.h / ih);
  ctx.drawImage(img, r.x + (r.w - iw * k) / 2, r.y + r.h - ih * k, iw * k, ih * k);
}

/** 장치와 변수의 작은 그림 */
function siteIcon(ctx: Ctx, id: string, r: Rect, have = true): void {
  const hall = HALLS.find((s) => s.id === id);
  const art = hall?.art ?? SITES.find((s) => s.id === id)?.art;
  const img = art === undefined ? null : propImage(art);
  if (img !== null) {
    if (id === 'spike') for (const k of [-1, 0, 1]) put(ctx, img, { x: r.x + r.w * (0.32 + k * 0.26), y: r.y, w: r.w * 0.36, h: r.h });
    else put(ctx, img, r);
    return;
  }
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  const u = Math.min(r.w, r.h) / 2;
  ctx.save();
  ctx.lineWidth = Math.max(1.5, u * 0.12);
  ctx.lineCap = ctx.lineJoin = 'round';
  if (hall !== undefined) {
    // 그림이 오기 전: 이름의 첫 글자를 새긴 둥근 문장
    ctx.fillStyle = '#1c1611';
    ctx.strokeStyle = hall.color;
    ctx.beginPath();
    ctx.arc(cx, cy, u * 0.82, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    txt(ctx, have ? hall.glyph : '?', cx, cy + u * 0.04, u * 0.9, hall.color, { align: 'center', bold: true, title: true, baseline: 'middle' });
    ctx.restore();
    return;
  }
  const blob = (fill: string, stroke: string, ry: number): void => {
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.beginPath();
    ctx.ellipse(cx, cy + u * 0.2, u * 0.86, u * ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };
  const path = (pts: readonly (readonly [number, number])[], color: string, fill = false): void => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(cx + x * u, cy + y * u) : ctx.lineTo(cx + x * u, cy + y * u)));
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    } else {
      ctx.strokeStyle = color;
      ctx.stroke();
    }
  };
  const flame = (y: number, k: number): void => {
    for (const [c, q] of [['#d9661c', 1], ['#ffc64a', 0.55]] as const) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(cx, cy + (y - 0.8 * k * q) * u);
      ctx.quadraticCurveTo(cx + 0.55 * k * q * u, cy + y * u, cx, cy + (y + 0.35 * k * q) * u);
      ctx.quadraticCurveTo(cx - 0.55 * k * q * u, cy + y * u, cx, cy + (y - 0.8 * k * q) * u);
      ctx.fill();
    }
  };
  if (id === 'oil') blob('#1a1410', '#6a5424', 0.42);
  else if (id === 'pit') blob('#030202', '#5a4a34', 0.5);
  else if (id === 'torch' || id === 'dark') {
    path([[-0.12, -0.05], [0.12, -0.05], [0.07, 0.85], [-0.07, 0.85]], '#7a5a34', true);
    if (id === 'torch') flame(-0.2, 0.9);
    else path([[-0.05, -0.2], [0.12, -0.45], [-0.08, -0.65], [0.08, -0.9]], '#8a8278');
  } else if (id === 'crack' || id === 'thin') {
    path([[-0.85, -0.7], [0.85, -0.7], [0.85, 0.75], [-0.85, 0.75]], '#4a4036', true);
    path([[0.1, -0.7], [-0.18, -0.25], [0.2, 0.05], [-0.1, 0.4], [0.08, 0.75]], '#0b0806');
    path([[0.2, 0.05], [0.55, 0.2]], '#0b0806');
  } else if (id === 'lock') {
    path([[-0.6, -0.05], [0.6, -0.05], [0.6, 0.8], [-0.6, 0.8]], '#b08a44', true);
    ctx.strokeStyle = '#8a8278';
    ctx.beginPath();
    ctx.arc(cx, cy - u * 0.1, u * 0.4, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#1a120a';
    ctx.beginPath();
    ctx.arc(cx, cy + u * 0.32, u * 0.13, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'restless') {
    for (const k of [-0.42, 0.42]) {
      ctx.fillStyle = '#e8d8a0';
      ctx.beginPath();
      ctx.ellipse(cx + k * u, cy, u * 0.32, u * 0.2, k * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8a1c12';
      ctx.beginPath();
      ctx.arc(cx + k * u, cy, u * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === 'rich') {
    for (const [x, y] of [[-0.4, 0.35], [0.4, 0.35], [0, -0.3]]) coin(ctx, cx + x * u, cy + y * u, u * 0.36);
  } else if (id === 'crumble') {
    for (const k of [-0.45, 0, 0.45]) path([[-0.8, k], [-0.35, k - 0.18], [0.1, k + 0.12], [0.8, k - 0.08]], '#9a7ad0');
  } else if (id === 'powder') {
    const keg = propImage('props/barrel.webp');
    if (keg !== null) for (const k of [-0.3, 0.3]) put(ctx, keg, { x: cx + (k - 0.45) * u, y: cy - u * 0.5, w: u * 0.9, h: u * 1.2 });
  } else if (id === 'champions') {
    path([[-0.75, 0.6], [-0.85, -0.35], [-0.35, 0.05], [0, -0.7], [0.35, 0.05], [0.85, -0.35], [0.75, 0.6]], '#d8b050', true);
  } else if (id === 'pillar') path([[-0.25, 0.9], [-0.25, -0.8], [0.25, -0.8], [0.25, 0.9]], '#d0c09a', true);
  ctx.restore();
}

// ---- 자세히 ------------------------------------------------------------------

/** 이 기술이 닿는 곳을 한마디로 (turn.ts windTiles와 같은 규칙) */
function reachText(k: MonsterSkillDef): string {
  const line = k.check === 'swipe' || k.check === 'multi';
  if (k.maxRange > 1) return line ? '나를 향한 한 줄' : '내 둘레 3×3';
  return k.check === 'swipe' ? '제 둘레 8칸' : k.check === 'multi' ? '앞으로 3칸' : '앞으로 3×2칸';
}

/** 위에서 아래로 글을 채운다. 자리가 없으면 멈추고, 설명 칸을 누르면 이어서 보여 준다 (ui.skip줄을 건너뛴다) */
class Flow {
  private n = 0;
  private shown = 0;
  constructor(private readonly ctx: Ctx, private readonly x: number, public y: number, private readonly w: number, private readonly end: number, private readonly size: number) {}
  line(text: string, color: string, o: { bold?: boolean; gap?: number; max?: number } = {}): void {
    const px = fontPx(this.size, this.size + 2);
    const lh = px * 1.38;
    if (this.n > ui.skip) this.y += o.gap ?? 0;
    for (const s of wrap(this.ctx, text, this.w, this.size, o.bold === true, this.size + 2).slice(0, o.max ?? 4)) {
      if (this.n++ < ui.skip) continue;
      if (ui.over > 0 || this.y + lh > this.end) {
        if (ui.over === 0) ui.over = this.shown;
        return;
      }
      this.shown++;
      txt(this.ctx, s, this.x, this.y, this.size, color, { bold: o.bold, maxPx: this.size + 2 });
      this.y += lh;
    }
  }
}

function drawDetail(ctx: Ctx, r: Rect, s: number, rec: Records, id: string): void {
  panel(ctx, r, { s, tone: 'raised', corners: true });
  ui.over = 0;
  const pad = UI.compact ? 9 : 14 * s;
  const kind = id.slice(0, 1);
  const key = id.slice(2);
  const size = UI.compact ? 12 : 15 * s;
  const head = UI.compact ? 16 : 23 * s;
  const picW = UI.compact ? Math.min(104, r.w * 0.31) : r.w * 0.38;
  const pic: Rect = { x: r.x + pad, y: r.y + pad, w: picW, h: Math.min(r.h - pad * 2, picW * 1.35) };
  const tx = pic.x + pic.w + pad;
  const tw = r.x + r.w - pad - tx;
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
  ctx.clip();
  ctx.fillStyle = 'rgba(8,6,4,0.6)';
  ctx.fillRect(pic.x, pic.y, pic.w, pic.h);
  ctx.strokeStyle = 'rgba(168,131,76,0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(pic.x + 0.5, pic.y + 0.5, pic.w - 1, pic.h - 1);
  const inner: Rect = { x: pic.x + 5, y: pic.y + 5, w: pic.w - 10, h: pic.h - 10 };
  const title = (name: string, sub: string, color: string = T.goldHi): Flow => {
    txt(ctx, fit(ctx, name, tw, head, true, true, head + 3), tx, r.y + pad, head, color, { bold: true, title: true, maxPx: head + 3 });
    const f = new Flow(ctx, tx, r.y + pad + fontPx(head, head + 3) * 1.3, tw, r.y + r.h - pad - (UI.compact ? 14 : 18 * s), size);
    if (sub !== '') f.line(sub, T.textSub, { bold: true, max: 2 });
    return f;
  };
  if (kind === 'm') monster(key as MonsterKind);
  else if (kind === 'w' || kind === 'a' || kind === 'n') gear();
  else if (kind === 'p') pact(key as PactId);
  else site();
  if (ui.over > 0 || ui.skip > 0) txt(ctx, ui.over > 0 ? '누르면 이어서 ▼' : '누르면 처음으로 ▲', r.x + r.w - pad, r.y + r.h - pad, size * 0.92, T.gold, { align: 'right', bold: true, baseline: 'bottom', maxPx: size });
  ctx.restore();

  function monster(k: MonsterKind): void {
    const def = MONSTERS[k];
    const lv = researchLevel(rec, k);
    const t = thumb(k, lv === 0);
    // 아는 몬스터는 큰 그림으로
    const big = lv === 0 ? null : monsterImage(k);
    if (big !== null) put(ctx, big, inner);
    else if (t !== null) put(ctx, t, inner);
    const role = roleOf(k);
    const what = def.boss === true ? '보스' : def.named !== undefined ? '네임드' : k === 'stalker' ? '추격자' : k === 'mimic' ? '상자에 숨은 몬스터' : role !== undefined ? ROLE_INFO[role].name : '몬스터';
    if (lv === 0) {
      const f = title('알 수 없음', what, T.textDim);
      f.line('아직 만나지 못했다. 던전에서 마주치면 이름과 모습이 적힌다', T.textDim, { gap: 4 });
      return;
    }
    const n = rec.k[k] ?? 0;
    const [a, b] = researchNeed(k);
    const f = title(def.name, what);
    const goal = lv < 2 ? a : b;
    f.line(lv === 3 ? `연구 완료 · 처치 ${n}` : `연구 ${lv}단계 · 처치 ${n}/${goal}`, lv === 3 ? T.ok : T.gold, { bold: true });
    if (ui.skip === 0) {
      meter(ctx, tx, f.y, tw, UI.compact ? 5 : 6 * s, lv === 3 ? 1 : n / goal, lv === 3 ? T.ok : T.gold, 'codex.study');
      f.y += UI.compact ? 11 : 14 * s;
    }
    const stages = BOSS_STAGES[k];
    if (role !== undefined) f.line(`${ROLE_INFO[role].name}: ${ROLE_INFO[role].desc}`, T.text);
    else if (stages === undefined) f.line(def.traits.join(' · '), T.text);
    if (stages !== undefined) {
      stages.forEach((q, i) => {
        const known = i === 0 || rec.seen.includes(`b:${k}${i + 1}`) || lv >= 2;
        f.line(known ? `${i + 1}단계 ${q.title}` : `${i + 1}단계 ???`, known ? T.goldHi : T.textDim, { bold: true, gap: 2, max: 1 });
        if (known) f.line(q.tip, T.text, { max: 2 });
      });
    }
    if (lv < 2) {
      f.line(`${a - n}마리 더 쓰러뜨리면 상대하는 법과 기술이 적힌다`, T.textDim, { gap: 4 });
      return;
    }
    if (role !== undefined) f.line(ROLE_INFO[role].tip, T.info, { gap: 2 });
    for (const q of def.skills) f.line(`${q.name}: ${reachText(q)}${q.debuff !== undefined ? ` · ${DEBUFF_LABEL[q.debuff.kind]}` : ''}`, T.textSub, { gap: 1, max: 2 });
    for (const q of movesOf(k)) f.line(`${q.name}: ${q.tip}`, T.info, { gap: 1, max: 2 });
    if (lv < 3) f.line(`${b - n}마리 더 쓰러뜨리면 연구 완료`, T.textDim, { gap: 4 });
    else f.line(`체력 ${def.hp} · 공격 ${def.atk} · 경험치 ${def.xp} (일반 등급, 1층)`, T.ok, { gap: 4 });
  }

  function gear(): void {
    const have = rec.seen.includes(id);
    if (!have) {
      ctx.globalAlpha = 0.5;
      txt(ctx, '?', pic.x + pic.w / 2, pic.y + pic.h / 2, 44 * (UI.compact ? 1 : s), T.textFaint, { align: 'center', baseline: 'middle', bold: true, title: true });
      ctx.globalAlpha = 1;
      const f = title('알 수 없음', kind === 'w' ? '무기' : kind === 'a' ? '유물' : '이름난 장비', T.textDim);
      f.line(
        kind === 'w' ? '손에 넣으면 이름과 닿는 칸이 적힌다' : kind === 'a' ? '깊은 곳에서 아주 드물게 나온다. 유물마다 하나뿐인 힘이 있다' : `${rec.seen.includes(`m:${key}`) || (rec.k[key as MonsterKind] ?? 0) > 0 ? josa(MONSTERS[key as MonsterKind].name, '이', '가') : '어떤 네임드가'} 지니고 있다`,
        T.textDim,
        { gap: 4 },
      );
      return;
    }
    if (kind === 'w') {
      const b = ITEM_BASES[key];
      const W = WEAPONS[key as WeaponId];
      drawItemIcon(ctx, inner, key);
      const f = title(b.name, `${(b.classes ?? []).map((c) => FAMILY_NAME[c]).join(' · ')} · 기본 피해 ${b.damage}`);
      f.line(WEAPON_SHAPES[key as WeaponId].tag ?? '', T.text, { gap: 3 });
      f.line(`무기 스킬: ${SKILLS[W.skill].name}`, T.textSub, { gap: 3 });
      const q = Math.min(UI.compact ? 84 : 130 * s, r.y + r.h - pad - f.y - 6);
      if (q > 36) drawShapeIcon(ctx, key as WeaponId, { x: tx, y: f.y + 6, w: q, h: q });
    } else if (kind === 'a') {
      const A = ARTIFACTS[key as keyof typeof ARTIFACTS];
      drawItemIcon(ctx, inner, A.baseId, false, 2, A.id);
      const f = title(A.name, `유물 · ${ITEM_BASES[A.baseId].name}`, '#ff9a6a');
      f.line(A.passiveName, T.goldHi, { bold: true, gap: 3 });
      f.line(A.passiveDesc, T.text, { max: 6 });
    } else {
      const m = MONSTERS[key as MonsterKind];
      const L = m.named;
      if (L === undefined) return;
      drawItemIcon(ctx, inner, L.baseId);
      const f = title(L.title, `이름난 장비 · ${ITEM_BASES[L.baseId].name}`, '#ff8ad8');
      f.line(`고유 효과: ${optionText(L.unique)}`, T.text, { gap: 3 });
      f.line(`${josa(m.name, '이', '가')} 떨어뜨린다`, T.textSub, { gap: 3 });
    }
  }

  /** 맹약: 아직 맺지 않았어도 효과는 읽을 수 있다 (미리 알아야 고를 수 있다) */
  function pact(p: PactId): void {
    const P = PACTS[p];
    const K = PACT_KINDS[P.kind];
    const have = rec.seen.includes(id);
    const q = Math.min(inner.w, inner.h);
    ctx.save();
    if (!have) ctx.globalAlpha = 0.28;
    drawPactIcon(ctx, p, { x: inner.x + (inner.w - q) / 2, y: inner.y + (inner.h - q) / 2, w: q, h: q }, 6);
    ctx.restore();
    const f = title(P.name, P.kind === 'peril' ? '위험한 맹약' : `맹약 · ${K.name}`, have ? T.goldHi : T.textSub);
    f.line(P.desc, T.text, { gap: 4 });
    if (P.kind === 'peril') f.line('강한 대신 대가가 따른다. 셋을 모아도 완성 효과는 없다', '#ffb07a', { gap: 4 });
    else {
      f.line(`같은 갈래를 셋 모으면: ${K.full}`, K.color, { bold: true, gap: 5 });
      f.line(`같은 갈래: ${PACT_LIST.filter((o) => o !== p && PACTS[o].kind === P.kind).map((o) => PACTS[o].name).join(' · ')}`, T.textSub, { gap: 4 });
    }
    f.line(have ? (rec.seen.includes(`q:${P.kind}`) ? '맺어 보았다 · 이 갈래를 완성한 적이 있다' : '맺어 보았다') : '아직 맺지 않았다', have ? T.ok : T.textDim, { gap: 6 });
  }

  function site(): void {
    const have = rec.seen.includes(id);
    ctx.save();
    if (!have) ctx.globalAlpha = 0.16;
    siteIcon(ctx, key, { x: inner.x + inner.w * 0.1, y: inner.y + inner.h * 0.18, w: inner.w * 0.8, h: inner.h * 0.64 }, have);
    ctx.restore();
    if (kind === 'u') {
      const m = MUTATORS[key as keyof typeof MUTATORS];
      const f = title(have ? m.name : '알 수 없음', '던전 변수', have ? T.goldHi : T.textDim);
      f.line(have ? m.desc : '이 변수가 걸린 던전에 들어가면 적힌다', have ? T.text : T.textDim, { gap: 4 });
      if (have) f.line(m.good, T.ok, { gap: 3 });
      return;
    }
    const hall = kind === 'h' ? HALLS.find((x) => x.id === key) : undefined;
    const q = hall ?? SITES.find((x) => x.id === key);
    if (q === undefined) return;
    const f = title(have ? q.name : '알 수 없음', hall === undefined ? '지형과 장치' : hall.goal ? '층 목표' : '판단하는 방', have ? T.goldHi : T.textDim);
    f.line(have ? q.desc : hall?.goal === true ? '던전에서 이 목표를 만나면 적힌다' : '던전에서 가까이 가면 적힌다', have ? T.text : T.textDim, { gap: 4 });
    if (have) f.line(q.tip, T.info, { gap: 4 });
  }
}

// ---- 그리기 -------------------------------------------------------------------

function drawFeat(ctx: Ctx, r: Rect, s: number, rec: Records, f: Feat): void {
  const got = rec.got.includes(f.id);
  const done = got || featDone(rec, f);
  const pad = UI.compact ? 9 : 13 * s;
  rowPlate(ctx, r, { dim: got, accent: got ? T.ok : done ? T.goldHi : undefined });
  const bw = UI.compact ? 92 : 124 * s;
  const tw = r.w - pad * 2 - bw - 6;
  const big = UI.compact ? 14 : 15.5 * s;
  const small = UI.compact ? 11.5 : 12.5 * s;
  const secret = !done && f.hint !== undefined;
  const x = r.x + pad + 2;
  const y1 = r.y + r.h * 0.27;
  txt(ctx, fit(ctx, f.name, tw, big, true, true, big + 2), x, y1, big, got ? T.textSub : done ? T.goldHi : T.text, { bold: true, title: true, baseline: 'middle', maxPx: big + 2 });
  txt(ctx, fit(ctx, secret ? `숨은 업적: ${f.hint}` : f.desc, tw + (done ? 0 : bw * 0.2), small, false, false, small + 1.5), x, r.y + r.h * 0.57, small, secret ? T.arcane : T.textSub, { baseline: 'middle', maxPx: small + 1.5 });
  const n = Math.min(f.need, f.count(rec));
  const mh = UI.compact ? 5 : 6 * s;
  const my = r.y + r.h - mh - (UI.compact ? 6 : 8 * s);
  if (!got) meter(ctx, x, my, tw * 0.72, mh, n / f.need, done ? T.ok : T.gold, `feat.${f.id}`);
  const cnt = got ? (f.title !== undefined ? `칭호 「${f.title}」` : '보상을 받았다') : `${n}/${f.need}`;
  txt(ctx, fit(ctx, cnt, got ? tw : tw * 0.27, small, true, false, small), got ? x : x + tw * 0.72 + 6, my + mh / 2, small, got ? (f.title !== undefined ? '#e8c0ff' : T.textFaint) : T.textDim, { bold: true, baseline: 'middle', maxPx: small });
  const b = btnOf(r, s);
  if (done && !got) button(ctx, b, `+${f.gold}G 받기`, { s, kind: 'primary', size: UI.compact ? 13 : 13 });
  else if (got && f.title !== undefined) button(ctx, b, rec.title === f.id ? '칭호 떼기' : '칭호 달기', { s, kind: rec.title === f.id ? 'ok' : 'normal', size: UI.compact ? 12.5 : 12.5 });
  else if (got) txt(ctx, '완료', r.x + r.w - pad, r.y + r.h / 2, big, T.ok, { align: 'right', bold: true, baseline: 'middle', maxPx: big });
  else {
    const gx = r.x + r.w - pad;
    txt(ctx, `${f.gold}`, gx, r.y + r.h * (f.title !== undefined ? 0.34 : 0.5), big, T.goldHi, { align: 'right', bold: true, baseline: 'middle', maxPx: big });
    coin(ctx, gx - ctx.measureText(`${f.gold}`).width - big * 0.8, r.y + r.h * (f.title !== undefined ? 0.34 : 0.5), big * 0.42);
    const face = faceOfFeat(f.id);
    if (face !== undefined) {
      const q = r.h * 0.44;
      const p = lookupHeroPortrait('warrior', 'idle', face.id);
      const px = gx - ctx.measureText(`${f.gold}`).width - big * 1.6 - q;
      if (p.state === 'ready') ctx.drawImage(p.img, px, r.y + r.h * 0.1, q, q);
      ctx.strokeStyle = 'rgba(224,183,90,0.8)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, r.y + r.h * 0.1 + 0.5, q - 1, q - 1);
    }
    if (f.title !== undefined) txt(ctx, fit(ctx, `칭호 「${f.title}」`, bw + 10, small, false, false, small), gx, r.y + r.h * 0.7, small, '#d8b0ee', { align: 'right', baseline: 'middle', maxPx: small });
  }
}
function btnOf(r: Rect, s: number): Rect {
  const w = UI.compact ? 92 : 124 * s;
  const h = Math.min(r.h - 10, UI.compact ? 42 : 40 * s);
  return { x: r.x + r.w - w - (UI.compact ? 7 : 10 * s), y: r.y + (r.h - h) / 2, w, h };
}

function drawCell(ctx: Ctx, r: Rect, s: number, rec: Records, id: string, on: boolean): void {
  const kind = id.slice(0, 1);
  const key = id.slice(2);
  const have = kind === 'm' ? researchLevel(rec, key as MonsterKind) > 0 : rec.seen.includes(id);
  rowPlate(ctx, r, { selected: on, dim: !have });
  if (kind === 's' || kind === 'u' || kind === 'h') {
    const q = r.h - 10;
    ctx.save();
    if (!have) ctx.globalAlpha = 0.16;
    siteIcon(ctx, key, { x: r.x + 8, y: r.y + 5, w: q, h: q }, have);
    ctx.restore();
    const name = !have ? '???' : kind === 'u' ? MUTATORS[key as keyof typeof MUTATORS].name : ((kind === 'h' ? HALLS : SITES).find((x) => x.id === key)?.name ?? '');
    const size = UI.compact ? 13.5 : 14.5 * s;
    txt(ctx, fit(ctx, name, r.w - q - 24, size, true, false, size + 2), r.x + q + 16, r.y + r.h / 2 + 1, size, have ? T.text : T.textFaint, { bold: true, baseline: 'middle', maxPx: size + 2 });
    return;
  }
  if (kind === 'p') {
    const P = PACTS[key as PactId];
    const color = PACT_KINDS[P.kind].color;
    const q = r.h - 10;
    ctx.save();
    if (!have) ctx.globalAlpha = 0.3;
    drawPactIcon(ctx, key as PactId, { x: r.x + 7, y: r.y + 5, w: q, h: q }, 5);
    ctx.restore();
    const size = UI.compact ? 13 : 14 * s;
    const tx = r.x + q + 15;
    txt(ctx, fit(ctx, P.name, r.w - q - 22, size, true, false, size + 2), tx, r.y + r.h * 0.36, size, have ? T.text : T.textSub, { bold: true, baseline: 'middle', maxPx: size + 2 });
    txt(ctx, PACT_KINDS[P.kind].name, tx, r.y + r.h * 0.72, size * 0.8, color, { bold: true, baseline: 'middle', maxPx: size });
    return;
  }
  const named = r.h > 78;
  const inner: Rect = { x: r.x + 4, y: r.y + 4, w: r.w - 8, h: r.h - (named ? 24 * (UI.compact ? 1 : s) : 10) };
  if (kind === 'm') {
    const k = key as MonsterKind;
    const lv = researchLevel(rec, k);
    const t = thumb(k, lv === 0);
    ctx.save();
    if (lv === 0) ctx.globalAlpha = 0.85;
    if (t !== null) put(ctx, t, inner);
    ctx.restore();
    // 연구 단계: 아래쪽 점 셋
    for (let i = 0; i < 3; i++) dot(ctx, r.x + r.w - 7 - (2 - i) * 7, r.y + 8, 2.3, i < lv ? (lv === 3 ? T.ok : T.gold) : 'rgba(120,100,74,0.45)');
    if (named) txt(ctx, fit(ctx, lv > 0 ? MONSTERS[k].name : '???', r.w - 8, 11.5 * s, true, false, 13), r.x + r.w / 2, r.y + r.h - 10 * s, 11.5 * s, lv > 0 ? T.textSub : T.textFaint, { align: 'center', bold: true, baseline: 'middle', maxPx: 13 });
    return;
  }
  if (!have) {
    txt(ctx, '?', r.x + r.w / 2, r.y + r.h / 2, r.h * 0.34, 'rgba(150,130,100,0.5)', { align: 'center', baseline: 'middle', bold: true, title: true });
    return;
  }
  const A = kind === 'a' ? ARTIFACTS[key as keyof typeof ARTIFACTS] : null;
  const base = A !== null ? A.baseId : kind === 'n' ? (MONSTERS[key as MonsterKind].named?.baseId ?? '') : key;
  drawItemIcon(ctx, inner, base, false, 2, A?.id);
  if (named) txt(ctx, fit(ctx, A !== null ? A.short : kind === 'n' ? (MONSTERS[key as MonsterKind].named?.title ?? '') : ITEM_BASES[base].name, r.w - 8, 11.5 * s, true, false, 13), r.x + r.w / 2, r.y + r.h - 10 * s, 11.5 * s, A !== null ? '#ff9a6a' : kind === 'n' ? '#ff8ad8' : T.textSub, { align: 'center', bold: true, baseline: 'middle', maxPx: 13 });
}

const selKey = (): string => `${ui.view}${ui.chip[ui.view]}`;
/** 고른 칸 (없으면 아는 것 가운데 처음) */
function selected(rec: Records, list: readonly string[]): string {
  const s = ui.sel[selKey()];
  if (s !== undefined && list.includes(s)) return s;
  return list.find((id) => rec.seen.includes(id) || (id.startsWith('m:') && researchLevel(rec, id.slice(2) as MonsterKind) > 0)) ?? list[0];
}

export function drawCodex(ctx: Ctx, w: number, h: number, rec: Records): void {
  const L = layout(w, h, rec);
  const s = L.s;
  const ready = featReady(rec);
  const c = codexCount(rec);
  const wide = L.tabs[0].w >= 84;
  const part = (prefix: string): number => rec.seen.filter((x) => x.startsWith(prefix)).length;
  const met = THEMES.flatMap((t) => MON_PAGES[t]).filter((k) => researchLevel(rec, k) > 0).length;
  const labels = ['업적', '몬스터', '장비', '던전'].map((name, i) => (wide ? `${name} ${[rec.got.length + ready.length, met, part('w:') + part('a:') + part('n:'), part('s:') + part('h:') + part('u:') + part('p:')][i]}` : name));
  tabs(ctx, L.tabs, labels, VIEWS.indexOf(ui.view), 'codex.tab', { s, badges: [ready.length, 0, 0, 0] });
  if (!UI.compact) txt(ctx, `도감 ${c.have}/${c.all} · 업적 ${rec.got.length + ready.length}/${FEATS.length}`, L.body.x + L.body.w, L.tabs[0].y + L.tabs[0].h / 2, 14 * s, T.goldHi, { align: 'right', bold: true, baseline: 'middle' });
  CHIPS[ui.view].forEach((name, i) => {
    const n = ui.view === 'feat' ? ready.filter((f) => f.cat === FEAT_CATS[i].id).length : 0;
    chip(ctx, L.chips[i], name, ui.chip[ui.view] === i, { s, textColor: n > 0 ? T.goldHi : undefined });
    if (n > 0) dot(ctx, L.chips[i].x + L.chips[i].w - 9, L.chips[i].y + 8, 3.4, '#ff5a3a');
  });
  if (L.pages > 1) {
    button(ctx, L.prev, '◀', { s, disabled: ui.page === 0 });
    button(ctx, L.next, '▶', { s, disabled: ui.page >= L.pages - 1 });
    txt(ctx, `${ui.page + 1}/${L.pages}`, (L.prev.x + L.next.x + L.next.w) / 2, L.prev.y + L.prev.h / 2 + 1, UI.compact ? 13 : 13 * s, T.textSub, { align: 'center', bold: true, baseline: 'middle', maxPx: 15 });
  }
  if (ui.view === 'feat') {
    if (L.all !== null) button(ctx, L.all, `받을 보상 ${ready.length}개 모두 받기 · +${ready.reduce((a, f) => a + f.gold, 0)}G`, { s, kind: 'primary', size: 14, title: true });
    const list = featList(rec);
    L.cells.forEach((r, i) => drawFeat(ctx, r, s, rec, list[L.from + i]));
    return;
  }
  const list = entries();
  const sel = selected(rec, list);
  L.cells.forEach((r, i) => drawCell(ctx, r, s, rec, list[L.from + i], list[L.from + i] === sel));
  if (L.detail !== null) drawDetail(ctx, L.detail, s, rec, sel);
}

/** 누른 곳: 탭 · 칩 · 쪽 · 칸은 여기서 바꾸고, 보상과 칭호는 돌려준다 */
export function hitCodex(w: number, h: number, rec: Records, x: number, y: number): CodexAct {
  const L = layout(w, h, rec);
  const at = (list: readonly Rect[]): number => list.findIndex((r) => inRect(r, x, y));
  const t = at(L.tabs);
  if (t >= 0) {
    ui.view = VIEWS[t];
    ui.page = ui.skip = 0;
    return null;
  }
  const c = at(L.chips);
  if (c >= 0) {
    ui.chip[ui.view] = c;
    ui.page = ui.skip = 0;
    return null;
  }
  if (L.pages > 1 && inRect(L.prev, x, y)) return turnCodex(-1);
  if (L.pages > 1 && inRect(L.next, x, y)) return turnCodex(1);
  if (L.all !== null && inRect(L.all, x, y)) return { kind: 'claim', ids: featReady(rec).map((f) => f.id) };
  if (L.detail !== null && inRect(L.detail, x, y)) {
    ui.skip = ui.over > 0 ? ui.skip + ui.over : 0;
    return null;
  }
  const i = at(L.cells);
  if (i < 0) return null;
  if (ui.view !== 'feat') {
    ui.sel[selKey()] = entries()[L.from + i];
    ui.skip = 0;
    return null;
  }
  const f = featList(rec)[L.from + i];
  if (!rec.got.includes(f.id)) {
    if (featDone(rec, f)) return { kind: 'claim', ids: [f.id] };
    toast(f.hint !== undefined ? `숨은 업적: ${f.hint}` : `${f.name}: ${f.desc} (${Math.min(f.need, f.count(rec))}/${f.need})`, 'info');
    return null;
  }
  return f.title !== undefined && inRect(btnOf(L.cells[i], L.s), x, y) ? { kind: 'wear', id: f.id } : null;
}
/** 쪽 넘기기 (버튼 · 휠 · 방향키). 넘치면 그릴 때 맞춘다 */
export function turnCodex(n: number): null {
  ui.page = Math.max(0, ui.page + n);
  return null;
}
/** 이 업적이 있는 쪽을 연다 */
export function showFeat(id: string): void {
  const f = FEATS.find((q) => q.id === id);
  if (f === undefined) return;
  ui.view = 'feat';
  ui.chip.feat = FEAT_CATS.findIndex((c) => c.id === f.cat);
  ui.page = ui.skip = 0;
  ui.find = id;
}
/** 받을 보상이 있으면 업적부터 연다 */
export function openCodex(rec: Records): void {
  const f = featReady(rec)[0];
  if (f === undefined) return;
  ui.view = 'feat';
  ui.chip.feat = FEAT_CATS.findIndex((c) => c.id === f.cat);
  ui.page = 0;
}
