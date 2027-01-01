// 초상화 창 (v6.5): 왼쪽에 크게 미리 보고, 오른쪽에서 골라 쓰거나 연다. 목록과 여는 방법은 faces.ts.
import { FEATS, type Records } from '../codex';
import { FACES, faceViews, ownsFace, type FaceDef, type FaceSave } from '../faces';
import { fontPx, inRect, MIN_TOUCH, UI, type Rect } from './layout';
import { drawFaceFrame, drawHeroFace } from './portrait';
import { drawHeroStand } from './heroStand';
import { button, fit, meter, panel, rowPlate, T, txt, wrap } from './theme';

type Ctx = CanvasRenderingContext2D;
export interface FaceInfo {
  now: number;
  /** 지금 쓰는 초상화 */
  cur: number;
  faces: FaceSave | undefined;
  records: Records;
  /** 오늘 더 볼 수 있는 광고 수 */
  adsLeft: number;
  /** 광고가 아직 테스트용이다 */
  adTest: boolean;
  signedIn: boolean;
}
export interface FaceUi {
  open: boolean;
  sel: number;
  /** 미리 볼 모습: 전신(로비에 선 모습) · 보통 · 공격 · 다침 · 쓰러짐 */
  pose: number;
}
export const createFaceUi = (): FaceUi => ({ open: false, sel: 0, pose: 0 });
export type FaceHit = { kind: 'close' } | { kind: 'pick'; id: number } | { kind: 'pose'; pose: number } | { kind: 'act' } | null;
const POSES = ['전신', '보통', '공격', '다침', '쓰러짐'] as const;

interface Layout {
  s: number;
  box: Rect;
  close: Rect;
  big: Rect;
  poses: Rect[];
  text: Rect;
  act: Rect;
  cells: Rect[];
}
function layout(w: number, h: number): Layout {
  const c = UI.compact;
  const s = c ? 1 : Math.max(0.85, Math.min(1.35, h / 760, w / 1180));
  const bw = Math.min(w - 12, 980 * s);
  const bh = Math.min(h - 10, 640 * s);
  const box = { x: (w - bw) / 2, y: (h - bh) / 2, w: bw, h: bh };
  const pad = c ? 10 : 18 * s;
  const top = box.y + (c ? 44 : 54 * s);
  const cs = c ? MIN_TOUCH - 6 : 36 * s;
  const close = { x: box.x + box.w - cs - 5, y: box.y + 5, w: cs, h: cs };
  const lw = c ? Math.min(236, bw * 0.32) : 320 * s;
  const ah = c ? 42 : 48 * s;
  const act = { x: box.x + pad, y: box.y + box.h - pad - ah, w: lw, h: ah };
  const ph = c ? 26 : 30 * s;
  const g = c ? 5 : 8 * s;
  // 글 자리(이름과 설명)를 남기고 그림을 최대한 크게
  const textH = c ? 62 : 104 * s;
  const fs = Math.max(70, Math.min(lw, act.y - top - ph - textH - g * 2));
  const big = { x: act.x + (lw - fs) / 2, y: top, w: fs, h: fs };
  const pw = (lw - g * (POSES.length - 1)) / POSES.length;
  const poses = POSES.map((_, i) => ({ x: act.x + i * (pw + g), y: big.y + big.h + g, w: pw, h: ph }));
  const ty = poses[0].y + ph + (c ? 4 : 10 * s);
  const gx = act.x + lw + pad;
  const gw = box.x + box.w - pad - gx;
  const gh = box.y + box.h - pad - top;
  const rows = Math.ceil(FACES.length / 3);
  const cw = (gw - g * 2) / 3;
  const ch = (gh - g * (rows - 1)) / rows;
  return { s, box, close, big, poses, text: { x: act.x, y: ty, w: lw, h: act.y - ty - 4 }, act, cells: FACES.map((_, i) => ({ x: gx + (i % 3) * (cw + g), y: top + Math.floor(i / 3) * (ch + g), w: cw, h: ch })) };
}

function face(ctx: Ctx, r: Rect, id: number, now: number, pose = 0): void {
  drawFaceFrame(ctx, r, 1, 1, now);
  drawHeroFace(ctx, r, { hp: pose === 3 ? 0 : 1, maxHp: 1, hurtAge: pose === 2 ? 300 : 9999, healAge: 9999, attackAge: pose === 1 ? 400 : 9999, now, classId: 'warrior', advPortrait: id });
}

/** 로비에 선 모습. 받는 동안에는 얼굴 */
function standing(ctx: Ctx, r: Rect, id: number, now: number): void {
  drawFaceFrame(ctx, r, 1, 1, now);
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();
  const g = ctx.createRadialGradient(r.x + r.w * 0.62, r.y + r.h * 0.5, 4, r.x + r.w * 0.5, r.y + r.h * 0.5, r.w * 0.8);
  g.addColorStop(0, '#4a3320');
  g.addColorStop(0.55, '#241910');
  g.addColorStop(1, '#0e0a07');
  ctx.fillStyle = g;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.fillStyle = 'rgba(8,6,4,0.45)';
  ctx.fillRect(r.x, r.y + r.h * 0.86, r.w, r.h * 0.14);
  const q = { x: r.x + r.w * 0.28, y: r.y + r.h * 0.03, w: r.w * 0.44, h: r.h * 0.94 };
  if (!drawHeroStand(ctx, q, id, now, 'faces')) drawHeroFace(ctx, r, { hp: 1, maxHp: 1, hurtAge: 9999, healAge: 9999, now, classId: 'warrior', advPortrait: id });
  ctx.restore();
}

/** 여는 방법과 지금 상태 한 줄 */
function status(f: FaceDef, info: FaceInfo): { text: string; color: string; part: number } {
  if (info.cur === f.id) return { text: '쓰는 중', color: T.ok, part: 1 };
  if (ownsFace(info.faces, f.id, info.records.got)) return { text: f.get.kind === 'free' ? '기본' : '열림', color: T.textSub, part: 1 };
  if (f.get.kind === 'ad') return { text: `광고 ${faceViews(info.faces, f.id)}/${f.get.views}`, color: T.goldHi, part: faceViews(info.faces, f.id) / f.get.views };
  const feat = featOf(f);
  const n = feat === undefined ? 0 : Math.min(feat.need, feat.count(info.records));
  return { text: feat !== undefined && n >= feat.need ? '보상 받기' : `업적 ${n}/${feat?.need ?? 1}`, color: '#d8b0ee', part: n / (feat?.need ?? 1) };
}
const featOf = (f: FaceDef): (typeof FEATS)[number] | undefined => (f.get.kind === 'feat' ? FEATS.find((q) => f.get.kind === 'feat' && q.id === f.get.feat) : undefined);

export function drawFaces(ctx: Ctx, w: number, h: number, ui: FaceUi, info: FaceInfo): void {
  const L = layout(w, h);
  const s = L.s;
  const c = UI.compact;
  ctx.fillStyle = 'rgba(0,0,0,0.66)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, L.box, { s, tone: 'raised', accent: T.gold });
  const hs = c ? 18 : 23 * s;
  const hy = L.box.y + (c ? 24 : 30 * s);
  txt(ctx, '초상화', L.box.x + (c ? 12 : 20 * s), hy, hs, T.goldHi, { bold: true, title: true, baseline: 'middle', shadow: true });
  ctx.font = `bold ${hs}px sans-serif`;
  const note = info.signedIn ? '한 번 열면 모든 모험가가 쓸 수 있다 · 능력치는 그대로' : '로그인하지 않으면 브라우저 기록과 함께 사라질 수 있다';
  const nx = L.box.x + (c ? 80 : 108 * s);
  txt(ctx, fit(ctx, note, L.close.x - nx - 8, c ? 12 : 13 * s), nx, hy + 2, c ? 12 : 13 * s, info.signedIn ? T.textDim : '#ffb8a0', { baseline: 'middle' });
  button(ctx, L.close, '×', { s, kind: 'ghost', size: 18 });

  const f = FACES[ui.sel] ?? FACES[0];
  const own = ownsFace(info.faces, f.id, info.records.got);
  if (ui.pose === 0) standing(ctx, L.big, f.id, info.now);
  else face(ctx, L.big, f.id, info.now, ui.pose - 1);
  L.poses.forEach((r, i) => button(ctx, r, POSES[i], { s, kind: 'ghost', size: c ? 11.5 : 12, active: ui.pose === i }));
  const ns = c ? 15.5 : 20 * s;
  txt(ctx, fit(ctx, f.name, L.text.w, ns, true, true), L.text.x, L.text.y, ns, T.goldHi, { bold: true, title: true });
  const ds = c ? 11.5 : 13.5 * s;
  let y = L.text.y + fontPx(ns) * 1.32;
  const feat = featOf(f);
  const how = own ? f.desc : f.get.kind === 'ad' ? `${f.desc}. 광고 ${f.get.views}번을 끝까지 보면 열린다` : feat !== undefined ? `업적 「${feat.name}」: ${feat.desc}` : f.desc;
  for (const line of wrap(ctx, how, L.text.w, ds)) {
    if (y + fontPx(ds) > L.text.y + L.text.h) break;
    txt(ctx, line, L.text.x, y, ds, T.textSub);
    y += fontPx(ds) * 1.36;
  }
  const st = status(f, info);
  if (info.cur === f.id) button(ctx, L.act, '쓰는 중', { s, kind: 'ok', disabled: true, size: c ? 14 : 15 });
  else if (own) button(ctx, L.act, '이 초상화 쓰기', { s, kind: 'primary', title: true, size: c ? 14.5 : 16 });
  else if (f.get.kind === 'ad')
    button(ctx, L.act, info.adsLeft > 0 ? `${info.adTest ? '테스트 광고' : '광고'} 보기 (${faceViews(info.faces, f.id)}/${f.get.views})` : '오늘은 다 봤다', { s, kind: 'primary', disabled: info.adsLeft <= 0, size: c ? 13.5 : 14.5, sub: info.adsLeft > 0 ? `오늘 ${info.adsLeft}번 더 볼 수 있다` : '내일 다시 볼 수 있다' });
  else button(ctx, L.act, st.part >= 1 ? '업적에서 보상 받기 ▶' : '업적 보러 가기 ▶', { s, kind: st.part >= 1 ? 'primary' : 'normal', size: c ? 13.5 : 14.5 });

  L.cells.forEach((r, i) => {
    const q = FACES[i];
    const has = ownsFace(info.faces, q.id, info.records.got);
    const on = ui.sel === i;
    rowPlate(ctx, r, { selected: on, accent: info.cur === i ? T.ok : undefined });
    const pad = c ? 6 : 10 * s;
    // 낮고 넓은 칸은 그림 옆에, 높은 칸은 그림 아래에 글을 놓는다
    const side = r.h < r.w * 0.75;
    const fs = side ? Math.min(r.h - pad * 2, r.w * 0.46) : Math.min(r.w - pad * 2, r.h - pad * 2 - 40 * s);
    const fr = { x: side ? r.x + pad : r.x + (r.w - fs) / 2, y: side ? r.y + (r.h - fs) / 2 : r.y + pad, w: fs, h: fs };
    face(ctx, fr, q.id, info.now + i * 500);
    if (!has) {
      ctx.fillStyle = 'rgba(8,6,4,0.16)';
      ctx.fillRect(fr.x, fr.y, fs, fs);
      const k = Math.max(9, fs * 0.13);
      ctx.fillStyle = 'rgba(12,8,5,0.82)';
      ctx.fillRect(fr.x + fs - k * 2.1, fr.y + fs - k * 2.3, k * 2.1, k * 2.3);
      lock(ctx, fr.x + fs - k * 1.05, fr.y + fs - k * 1.2, k * 0.72);
    }
    const t = status(q, info);
    const tx = side ? fr.x + fs + pad : r.x + pad;
    const tw = side ? r.x + r.w - tx - 5 : r.w - pad * 2;
    const a = c ? 12.5 : 14 * s;
    const b = c ? 11.5 : 12.5 * s;
    if (side) {
      // 띄어쓰기에서만 줄을 나눈다
      const cut = q.name.lastIndexOf(' ');
      const lines = fit(ctx, q.name, tw, a, true) === q.name || cut < 0 ? [q.name] : [q.name.slice(0, cut), q.name.slice(cut + 1)];
      const lh = fontPx(a) * 1.25;
      let ly = r.y + r.h / 2 - (lines.length * lh + fontPx(b) * 1.3 + (has ? 0 : 7)) / 2;
      for (const l of lines) {
        txt(ctx, l, tx, ly, a, on ? T.goldHi : T.text, { bold: true });
        ly += lh;
      }
      txt(ctx, fit(ctx, t.text, tw, b, true), tx, ly, b, t.color, { bold: true });
      if (!has) meter(ctx, tx, ly + fontPx(b) * 1.35, tw, 4, t.part, q.get.kind === 'ad' ? T.gold : '#b98ad8', `face.${i}`);
    } else {
      txt(ctx, fit(ctx, q.name, tw, a, true), r.x + r.w / 2, fr.y + fs + 6 * s, a, on ? T.goldHi : T.text, { align: 'center', bold: true });
      txt(ctx, fit(ctx, t.text, tw, b, true), r.x + r.w / 2, fr.y + fs + 6 * s + fontPx(a) * 1.3, b, t.color, { align: 'center', bold: true });
    }
  });
}

function lock(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.save();
  ctx.strokeStyle = '#d8c8a0';
  ctx.lineWidth = Math.max(1.5, r * 0.26);
  ctx.beginPath();
  ctx.arc(x, y - r * 0.3, r * 0.55, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#c9a052';
  ctx.fillRect(x - r * 0.85, y - r * 0.3, r * 1.7, r * 1.3);
  ctx.fillStyle = '#1a120a';
  ctx.beginPath();
  ctx.arc(x, y + r * 0.3, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** 바깥을 누르면 닫힌다 */
export function hitFaces(w: number, h: number, x: number, y: number): FaceHit {
  const L = layout(w, h);
  if (!inRect(L.box, x, y) || inRect(L.close, x, y)) return { kind: 'close' };
  if (inRect(L.act, x, y)) return { kind: 'act' };
  const p = L.poses.findIndex((r) => inRect(r, x, y));
  if (p >= 0) return { kind: 'pose', pose: p };
  if (inRect(L.big, x, y)) return { kind: 'pose', pose: -1 };
  const i = L.cells.findIndex((r) => inRect(r, x, y));
  return i >= 0 ? { kind: 'pick', id: FACES[i].id } : null;
}

/** 로비 초상 모서리의 「바꾸기」 표시 (연필) */
export function changeRect(f: Rect): Rect {
  const k = Math.max(UI.compact ? 26 : 30, f.w * 0.2);
  return { x: f.x + f.w - k * 0.72, y: f.y - k * 0.28, w: k, h: k };
}
export function drawChangeMark(ctx: Ctx, f: Rect): void {
  const r = changeRect(f);
  const x = r.x + r.w / 2;
  const y = r.y + r.h / 2;
  const u = r.w / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(24,16,10,0.94)';
  ctx.strokeStyle = T.gold;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(x, y, u - 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = T.goldHi;
  ctx.fillRect(-u * 0.16, -u * 0.6, u * 0.32, u * 0.86);
  ctx.beginPath();
  ctx.moveTo(-u * 0.16, u * 0.32);
  ctx.lineTo(u * 0.16, u * 0.32);
  ctx.lineTo(0, u * 0.64);
  ctx.fill();
  ctx.restore();
}
