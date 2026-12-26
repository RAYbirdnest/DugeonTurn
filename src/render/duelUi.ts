// 투기장 화면 (v7.2): 위쪽의 상대 판 · 남은 시간 · 지난 차례의 선택과 결과 · 끝난 뒤의 창. 전투 화면 자체는 던전과 같은 1인칭이다
import { duelMoveName } from '../sim/duel';
import { josa } from '../sim/turn';
import type { DuelMove, DuelView } from '../sim/types';
import { SKILLS } from '../sim/data';
import { drawSkillIcon } from './skillIcons';
import { UI, type Rect } from './layout';
import { button, fit, font, roundRect, T, txt, wrap } from './theme';

type Ctx = CanvasRenderingContext2D;
export interface DuelHud {
  now: number;
  /** 고를 시간이 얼마나 남았는지 0~1 (없으면 재지 않는다) */
  left: number | null;
  /** 지난 결과를 보여 주기 시작한 시각 */
  noteAt: number;
  /** 끝난 시각 (0이면 아직) */
  overAt: number;
  /** 끝난 창의 아래 줄 · 버튼 글 */
  tail: string;
  again: string | null;
  exit: string;
  /** 사람과의 결투가 끝난 뒤: 「한 번 더」의 상태 */
  rematch?: 'open' | 'sent' | 'asked' | 'gone';
}

const MARK: Readonly<Record<DuelMove, readonly [string, string]>> = {
  attack: ['공', '#e0705a'],
  skill: ['기', '#c08ae8'],
  guard: ['막', '#7fb8e8'],
  kick: ['차', '#e8b860'],
  move: ['걸', '#8fd08a'],
  swap: ['교', '#b8b0a0'],
  rest: ['쉼', '#8a8278'],
  stun: ['틀', '#ffd24a'],
};

function topBox(w: number): Rect {
  const bw = Math.min(UI.compact ? 330 : 460, w * 0.46);
  return { x: w / 2 - bw / 2 + (UI.compact ? 30 : 0), y: 6, w: bw, h: UI.compact ? 62 : 74 };
}
export function duelRects(w: number, h: number): { exit: Rect; again: Rect; leave: Rect; card: Rect } {
  const bw = UI.touch ? 74 : 92;
  const box = topBox(w);
  const cw = Math.min(460, w - 40);
  const ch = Math.min(UI.compact ? 184 : 216, h - 30);
  const card = { x: w / 2 - cw / 2, y: h / 2 - ch / 2, w: cw, h: ch };
  const by = card.y + card.h - (UI.compact ? 50 : 56);
  const half = (cw - 44) / 2;
  return { exit: { x: box.x + box.w + 8, y: 8, w: bw, h: UI.touch ? 40 : 32 }, card, leave: { x: card.x + 16, y: by, w: half, h: UI.compact ? 40 : 42 }, again: { x: card.x + 28 + half, y: by, w: half, h: UI.compact ? 40 : 42 } };
}

function chips(ctx: Ctx, list: readonly DuelMove[], x: number, y: number, s: number): number {
  list.forEach((m, i) => {
    const [t, c] = MARK[m];
    const last = i === list.length - 1;
    ctx.globalAlpha = last ? 1 : 0.5 + i * 0.1;
    ctx.fillStyle = 'rgba(10,7,5,0.9)';
    roundRect(ctx, x + i * (s + 3), y, s, s, 4);
    ctx.fill();
    ctx.strokeStyle = c;
    ctx.lineWidth = last ? 1.8 : 1;
    ctx.stroke();
    txt(ctx, t, x + i * (s + 3) + s / 2, y + s / 2 + 1, s * 0.6, c, { align: 'center', bold: true, baseline: 'middle' });
    ctx.globalAlpha = 1;
  });
  return list.length * (s + 3);
}

export function drawDuelHud(ctx: Ctx, w: number, h: number, v: DuelView, q: DuelHud): void {
  const b = topBox(w);
  const small = UI.compact ? 11 : 12;
  ctx.save();
  ctx.fillStyle = 'rgba(10,7,5,0.84)';
  roundRect(ctx, b.x, b.y, b.w, b.h, 7);
  ctx.fill();
  ctx.strokeStyle = v.foeReel ? '#ffd24a' : 'rgba(201,160,82,0.6)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // 상대 이름과 체력
  const px = b.x + 10;
  const nm = fit(ctx, v.foe.name, b.w * 0.34, small + 3, true, true);
  txt(ctx, nm, px, b.y + 13, small + 3, v.foeReel ? '#ffd24a' : T.goldHi, { bold: true, title: true, baseline: 'middle' });
  if (v.foe.title !== '') {
    ctx.font = font(small + 3, true, true);
    const nw = ctx.measureText(nm).width + 8;
    const room = b.w * 0.56 - nw;
    if (room > 40) txt(ctx, fit(ctx, `「${v.foe.title}」`, room, small), px + nw, b.y + 13.5, small, '#d8b0ee', { baseline: 'middle' });
  }
  const state =
    v.stage === 'over' ? '승부가 났다' : v.guarding ? '막아 내세요!' : v.stage === 'guard' ? '상대가 막는 중' : v.reel ? '비틀거린다' : v.picked ? '상대를 기다리는 중' : v.foeReel ? '지금이 기회!' : '무엇을 할까요?';
  txt(ctx, `${v.round}차례 · ${state}`, b.x + b.w - 10, b.y + 13, small, v.picked ? T.textDim : '#f2e6c8', { align: 'right', bold: true, baseline: 'middle' });
  const bar = { x: px, y: b.y + 24, w: b.w - 20, h: UI.compact ? 11 : 13 };
  ctx.fillStyle = '#2a120e';
  ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
  ctx.fillStyle = '#c8402c';
  ctx.fillRect(bar.x, bar.y, (bar.w * v.foe.hp) / Math.max(1, v.foe.maxHp), bar.h);
  txt(ctx, `${v.foe.hp} / ${v.foe.maxHp}`, bar.x + bar.w / 2, bar.y + bar.h / 2 + 0.5, small - 1, '#fff2e0', { align: 'center', bold: true, baseline: 'middle' });
  // 지난 선택 · 스킬 재사용
  const cs = UI.compact ? 18 : 22;
  const cy = bar.y + bar.h + 5;
  let x = px;
  txt(ctx, '지난 선택', x, cy + cs / 2, small - 1, T.textDim, { baseline: 'middle' });
  x += UI.compact ? 50 : 56;
  x += chips(ctx, v.theirs, x, cy, cs) + 10;
  for (const k of v.foe.skills) {
    if (x + cs > b.x + b.w - 8) break;
    const r = { x, y: cy, w: cs, h: cs };
    ctx.globalAlpha = k.cd > 0 ? 0.4 : 1;
    if (!drawSkillIcon(ctx, k.id, r)) txt(ctx, SKILLS[k.id].name.slice(0, 1), x + cs / 2, cy + cs / 2, small, T.text, { align: 'center', baseline: 'middle' });
    ctx.globalAlpha = 1;
    if (k.cd > 0) txt(ctx, `${k.cd}`, x + cs / 2, cy + cs / 2 + 1, small + 2, '#ffffff', { align: 'center', bold: true, shadow: true, baseline: 'middle' });
    x += cs + 3;
  }
  // 남은 시간
  if (q.left !== null && v.stage !== 'over') {
    ctx.fillStyle = q.left < 0.3 ? '#ff7a5a' : '#e8c878';
    ctx.fillRect(b.x + 4, b.y + b.h - 3, (b.w - 8) * Math.max(0, q.left), 2.5);
  }
  // 규칙과 버릇
  const ly = b.y + b.h + 12;
  const heat = v.heatAt - v.round;
  const spike = v.spikes === 'next' && v.stage !== 'over';
  const tip = spike ? '이번 차례가 끝나면 가시가 솟는다!' : v.round === 1 || (v.round === 2 && v.foe.hint === '') ? `${v.arena}: ${v.arenaTip}` : v.round <= 4 && v.foe.hint !== '' ? `${v.foe.name}의 버릇: ${v.foe.hint}` : heat <= 0 ? '바닥이 달아올라 차례마다 체력이 닳는다' : heat <= 4 ? `${heat}차례 뒤 바닥이 달아오른다` : '공격 > 차기 > 막기 > 공격';
  const line = fit(ctx, tip, b.w + 40, small, true);
  ctx.font = font(small, true);
  const tw = ctx.measureText(line).width + 18;
  // 밝은 벽과 횃불 앞에서도 읽히게
  ctx.fillStyle = 'rgba(10,7,5,0.72)';
  roundRect(ctx, b.x + b.w / 2 - tw / 2, ly - small * 0.85, tw, small * 1.7, 5);
  ctx.fill();
  txt(ctx, line, b.x + b.w / 2, ly, small, heat <= 0 || spike ? '#ff9a7a' : '#d8c8a0', { align: 'center', bold: true, shadow: true, baseline: 'middle' });
  // 지난 차례의 결과
  const age = q.now - q.noteAt;
  if (v.note !== '' && age >= 0 && age < 2200 && v.stage !== 'over') {
    ctx.globalAlpha = Math.min(1, age / 140, (2200 - age) / 400);
    const c = v.good > 0 ? '#9ff0a8' : v.good < 0 ? '#ff9a86' : '#f0e0b8';
    const mine = v.mine[v.mine.length - 1];
    const theirs = v.theirs[v.theirs.length - 1];
    const y = ly + (UI.compact ? 24 : 30);
    const size = UI.compact ? 14 : 17;
    const said = fit(ctx, v.note, w * 0.5, size, true, true);
    ctx.font = font(size, true, true);
    const sw = Math.max(ctx.measureText(said).width, small * 11) + 22;
    ctx.fillStyle = 'rgba(10,7,5,0.62)';
    roundRect(ctx, b.x + b.w / 2 - sw / 2, y - size * 0.85, sw, size * 1.75 + small + 3, 6);
    ctx.fill();
    txt(ctx, said, b.x + b.w / 2, y, size, c, { align: 'center', bold: true, title: true, shadow: true, baseline: 'middle' });
    if (mine !== undefined && theirs !== undefined) txt(ctx, `나 ${duelMoveName(mine)} · 상대 ${duelMoveName(theirs)}`, b.x + b.w / 2, y + size + 4, small, '#cfc4ac', { align: 'center', shadow: true, baseline: 'middle' });
  }
  ctx.restore();
  if (v.stage !== 'over') button(ctx, duelRects(w, h).exit, q.exit, { size: 12 });
}

export function drawDuelEnd(ctx: Ctx, w: number, h: number, v: DuelView, q: DuelHud): void {
  if (q.overAt === 0 || q.now - q.overAt < 1300) return;
  const R = duelRects(w, h);
  const c = R.card;
  const win = v.result === 'win';
  ctx.save();
  ctx.globalAlpha = Math.min(1, (q.now - q.overAt - 1300) / 220);
  ctx.fillStyle = 'rgba(4,3,2,0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(20,14,9,0.97)';
  roundRect(ctx, c.x, c.y, c.w, c.h, 9);
  ctx.fill();
  const tone = win ? '#ffd24a' : v.result === 'draw' ? '#cfc4ac' : '#d0705a';
  ctx.strokeStyle = tone;
  ctx.lineWidth = 2;
  ctx.stroke();
  const mid = c.x + c.w / 2;
  const big = UI.compact ? 26 : 32;
  txt(ctx, win ? '승리' : v.result === 'draw' ? '무승부' : '패배', mid, c.y + big, big, tone, { align: 'center', bold: true, title: true, baseline: 'middle' });
  const size = UI.compact ? 13 : 14.5;
  let y = c.y + big * 1.9;
  txt(ctx, fit(ctx, `${josa(v.foe.name, '과', '와')} ${v.round - 1}차례를 겨뤘다 · ${v.why ?? ''}`, c.w - 32, size), mid, y, size, T.text, { align: 'center', baseline: 'middle' });
  y += size * 1.9;
  for (const line of wrap(ctx, q.tail, c.w - 40, size).slice(0, 3)) {
    txt(ctx, line, mid, y, size, win ? '#ffe2a0' : T.textSub, { align: 'center', baseline: 'middle' });
    y += size * 1.45;
  }
  button(ctx, R.leave, '로비로', { size: 14 });
  if (q.again !== null) button(ctx, R.again, q.again, { size: 14, kind: q.rematch === 'asked' ? 'ok' : 'primary', disabled: q.rematch === 'sent' || q.rematch === 'gone' });
  ctx.restore();
}
