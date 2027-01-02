// 스킬과 퍽의 설명 판 (v9.8): 꾹 누르고 있는 동안만 보인다. 던전의 스킬 단추와 로비의 목록이 같이 쓴다.
// 무기를 가리는 퍽에는 그 무기 그림을 모서리에 붙인다.
import { CLASSES, FAMILY_NAME, skillCoefParts, skillFamily, SKILLS, type ClassId, type SkillId } from '../sim/data';
import { costText } from '../sim/momentum';
import { perkDef, perkNeeds } from '../sim/perks';
import { FONT, fontPx, type Rect, UI } from './layout';
import { drawPerkIcon } from './perkIcons';
import { shapeText } from './shapeIcon';
import { drawSkillIcon } from './skillIcons';
import { fit, font, panel, roundRect, T, txt, wrap } from './theme';

export type LoadoutTip = { kind: 'skill'; id: SkillId } | { kind: 'perk'; id: string };

/** 이만큼 누르고 있으면 설명이 나온다 (ms) */
export const TIP_MS = 380;

const SHORT: Record<ClassId, string> = { warrior: '검', barbarian: '도끼', rogue: '단검', ranger: '활', mage: '마법' };

/** 이 퍽에 필요한 무기를 지금 갖췄나. held: 주무기와 보조 무기의 계열 */
export function needsMet(id: string, held: readonly ClassId[]): boolean {
  const need = perkNeeds(id);
  return need.length === 0 || need.every((f) => held.includes(f));
}
/** 「검 전용」 「단검+활 전용」. 무기를 가리지 않으면 빈 글 */
export const needText = (id: string): string => {
  const need = perkNeeds(id);
  return need.length === 0 ? '' : `${need.map((f) => SHORT[f]).join('+')} 전용`;
};

/** 퍽 그림 아래쪽에 붙는 무기 이름표 (「활」 「검+활」). 지금 무기로 켜지면 그 무기 색, 아니면 붉은색 */
export function drawNeedMark(ctx: CanvasRenderingContext2D, ic: Rect, id: string, held: readonly ClassId[]): void {
  const need = perkNeeds(id);
  if (need.length === 0) return;
  const ok = needsMet(id, held);
  const word = need.map((f) => SHORT[f]).join('+');
  const size = Math.max(8.5, Math.min(12, ic.w * 0.29));
  const hh = size + 4;
  const r: Rect = { x: ic.x, y: ic.y + ic.h - hh + 1, w: ic.w, h: hh };
  ctx.fillStyle = ok ? 'rgba(10,8,6,0.9)' : 'rgba(74,14,10,0.94)';
  roundRect(ctx, r.x, r.y, r.w, r.h, 3);
  ctx.fill();
  ctx.fillStyle = ok ? CLASSES[need[0]].color : '#ff5a4a';
  ctx.fillRect(r.x + 2, r.y, r.w - 4, 1.2);
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = ok ? '#fff2cf' : '#ffb3a6';
  ctx.fillText(word, r.x + r.w / 2, r.y + r.h / 2 + 0.8, r.w - 2);
}

/** 설명 판. anchor 위에, 자리가 없으면 아래나 왼쪽에 뜬다 */
export function drawLoadoutTip(ctx: CanvasRenderingContext2D, tip: LoadoutTip, anchor: Rect, w: number, h: number, held: readonly ClassId[], top = 8, foot = ''): void {
  const c = UI.compact;
  const W = Math.min(w - 20, c ? 300 : 360);
  const pad = c ? 10 : 13;
  const icon = c ? 34 : 42;
  const fsT = c ? 14 : 16;
  const fsS = c ? 11 : 12;
  const fsD = c ? 12 : 13.5;
  let name = '';
  let sub = '';
  let desc = '';
  let need = '';
  let accent: string = T.goldHi;
  let bad = false;
  if (tip.kind === 'skill') {
    const fam = skillFamily(tip.id);
    const coef = skillCoefParts(tip.id).map((p) => p.text).join(' · ');
    name = SKILLS[tip.id].name;
    sub = `${costText(tip.id)}${coef !== '' ? ` · ${coef}` : ''}`;
    desc = [SKILLS[tip.id].desc ?? '', `닿는 곳: ${shapeText(tip.id)}`].filter((x) => x !== '').join('. ');
    if (fam !== null) {
      accent = CLASSES[fam].color;
      need = `${FAMILY_NAME[fam]}${fam === 'mage' || fam === 'barbarian' ? '를' : '을'} 들었을 때 쓴다`;
      bad = !held.includes(fam);
      if (bad) need += ' · 지금은 그 무기가 없다';
    }
  } else {
    const p = perkDef(tip.id);
    if (p === undefined) return;
    name = p.name;
    sub = `해금 Lv ${p.level}`;
    desc = p.desc;
    const fams = perkNeeds(tip.id);
    if (fams.length > 0) {
      accent = CLASSES[fams[0]].color;
      need = needsMet(tip.id, held) ? `${needText(tip.id)} · 지금 무기로 켜진다` : `${needText(tip.id)} · 지금 무기로는 꺼져 있다`;
    } else need = '무기를 가리지 않는다';
  }
  if (tip.kind === 'perk') bad = !needsMet(tip.id, held);
  ctx.font = font(fsD, false, false);
  const lines = wrap(ctx, desc, W - pad * 2, fsD, false).slice(0, 7);
  const lh = fontPx(fsD) + 5;
  const headH = Math.max(icon, fontPx(fsT) + fontPx(fsS) + 7);
  const notes: { t: string; c: string }[] = [];
  if (need !== '') notes.push({ t: need, c: bad ? '#ff8a74' : T.textDim });
  if (foot !== '') notes.push({ t: foot, c: '#e8c98a' });
  const nh = fontPx(fsS) + 5;
  const H = pad + headH + 8 + lines.length * lh + (notes.length > 0 ? notes.length * nh + 4 : 0) + pad - 3;
  let x = anchor.x + anchor.w / 2 - W / 2;
  let y = anchor.y - H - 12;
  if (y < top) {
    // 위에 자리가 없으면 왼쪽(또는 오른쪽) 옆으로
    y = Math.max(top, Math.min(h - H - 8, anchor.y + anchor.h / 2 - H / 2));
    x = anchor.x - W - 14 >= 8 ? anchor.x - W - 14 : anchor.x + anchor.w + 14;
  }
  x = Math.max(8, Math.min(w - W - 8, x));
  panel(ctx, { x, y, w: W, h: H }, { tone: 'raised', accent, glow: true });
  const ic: Rect = { x: x + pad, y: y + pad, w: icon, h: icon };
  const drew = tip.kind === 'skill' ? drawSkillIcon(ctx, tip.id, ic, 5) : drawPerkIcon(ctx, tip.id, ic, 5);
  if (tip.kind === 'perk') drawNeedMark(ctx, ic, tip.id, held);
  const tx = drew ? ic.x + icon + 11 : x + pad;
  const tw = x + W - pad - tx;
  txt(ctx, fit(ctx, name, tw, fsT, true, true), tx, y + pad + 1, fsT, accent, { bold: true, title: true });
  txt(ctx, fit(ctx, sub, tw, fsS, true), tx, y + pad + fontPx(fsT) + 7, fsS, T.textSub, { bold: true });
  let ty = y + pad + headH + 8;
  for (const l of lines) {
    txt(ctx, l, x + pad, ty, fsD, T.text);
    ty += lh;
  }
  notes.forEach((n, i) => txt(ctx, fit(ctx, n.t, W - pad * 2, fsS, true), x + pad, ty + 4 + i * nh, fsS, n.c, { bold: true }));
}
