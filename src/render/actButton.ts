// 전투 단추 한 벌 (v8.5): 공격 · 스킬 · 막기 · 차기 · 교체 · 물약 · 지도 · 가방이 모두 같은 틀을 쓴다.
// 그림이 칸을 채우고, 아래 띠에 이름, 왼쪽 위에 키, 오른쪽 위에 개수, 쓴 뒤에는 남은 턴만큼 어둠이 걷힌다.
import { lookupIconKey, lookupItemImage, type ItemIconKey } from './itemImages';
import { fontPx, type Rect, UI } from './layout';
import { drawCost } from './momentumUi';
import { drawSkillIcon, type SkillIconId } from './skillIcons';
import { fit, font, gradV, pressFx, roundRect, T, txt } from './theme';

type Ctx = CanvasRenderingContext2D;

/** 칸을 채울 그림: 스킬 그림 · 무기(비스듬히) · 물건 */
export type ActPic = { skill: SkillIconId } | { weapon: string } | { item: ItemIconKey };
export interface ActOpts {
  pic?: ActPic;
  label: string;
  /** PC에서만 보이는 키 */
  key?: string;
  /** 오른쪽 위 작은 글 (개수) */
  count?: string;
  /** 남은 턴과 처음 턴 */
  cd?: number;
  cdMax?: number;
  /** 가장 자주 누르는 단추 (금테) */
  main?: boolean;
  /** 지금 쓸 수 없다 (물약 0개, 빈 칸) */
  off?: boolean;
  /** 스킬에 드는 기세 · 지금 가진 기세 · 가득 차서 폭발한다 (v9.0) */
  cost?: { need: number; have: number; burst: boolean };
  /** 준비 스킬: 쓰고도 시간이 흐르지 않는다 (v9.5) */
  fast?: boolean;
  /** 둘레를 밝히는 빛깔 */
  ring?: string;
  /** 방금 다시 쓸 수 있게 됐다 1 → 0 */
  ready?: number;
}

const RAD = 8;

/** 그림 둘레의 빈 곳을 뺀 자리 (한 번만 잰다) */
const boxes = new WeakMap<HTMLImageElement, { x: number; y: number; w: number; h: number }>();
function bounds(img: HTMLImageElement): { x: number; y: number; w: number; h: number } {
  const hit = boxes.get(img);
  if (hit !== undefined) return hit;
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  const box = { x: 0, y: 0, w: W, h: H };
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (g !== null) {
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, W, H).data;
    let x0 = W;
    let y0 = H;
    let x1 = -1;
    let y1 = -1;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (d[(y * W + x) * 4 + 3] < 40) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    if (x1 >= x0) Object.assign(box, { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 });
  }
  boxes.set(img, box);
  return box;
}

function paintPic(ctx: Ctx, r: Rect, pic: ActPic, warm: boolean): boolean {
  if ('skill' in pic) return drawSkillIcon(ctx, pic.skill, r, 0);
  const img = 'weapon' in pic ? lookupItemImage(pic.weapon) : lookupIconKey(pic.item);
  if (img === null) return false;
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h * 0.45;
  const back = ctx.createRadialGradient(cx, cy, 1, cx, cy, Math.max(r.w, r.h) * 0.72);
  back.addColorStop(0, warm ? '#b07a2c' : '#62543f');
  back.addColorStop(0.55, warm ? '#5a3812' : '#332a20');
  back.addColorStop(1, '#120d08');
  ctx.fillStyle = back;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  const B = bounds(img);
  const nw = B.w;
  const nh = B.h;
  // 긴 무기는 비스듬히 뉘어 칸을 채운다
  // (터치의 공격 단추는 오른쪽 위에 범위 표시가 있으니 왼쪽 위를 향한다)
  const tilt = 'weapon' in pic && nh > nw * 2.1 ? (warm && UI.touch ? -1 : 1) * (Math.PI / 4) : 0;
  const k = tilt !== 0 ? (Math.min(r.w, r.h) * 1.32) / Math.max(nw, nh) : Math.min((r.w * 0.82) / nw, (r.h * 0.76) / nh);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, B.x, B.y, nw, nh, (-nw * k) / 2, (-nh * k) / 2, nw * k, nh * k);
  // 작은 칸에서도 쇠가 보이게 한 번 더 밝힌다
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha *= 0.4;
  ctx.drawImage(img, B.x, B.y, nw, nh, (-nw * k) / 2, (-nh * k) / 2, nw * k, nh * k);
  ctx.restore();
  return true;
}

/** 이름이 한 줄에 안 들어가면 띄어쓰기에서 두 줄로 */
function nameLines(ctx: Ctx, label: string, w: number, size: number, max: number): string[] {
  const one = fit(ctx, label, w, size, true, false, max);
  const cut = label.indexOf(' ');
  if (one === label || cut < 0) return [one];
  return [label.slice(0, cut), label.slice(cut + 1)].map((l) => fit(ctx, l, w, size, true, false, max));
}

export function actButton(ctx: Ctx, r: Rect, o: ActOpts): void {
  const cd = o.cd ?? 0;
  const off = o.off === true;
  const short = o.cost !== undefined && o.cost.need > o.cost.have;
  const inner = { x: r.x + 2, y: r.y + 2, w: r.w - 4, h: r.h - 4 };
  const main = o.main === true;
  ctx.save();
  // 그림자와 바탕
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, r.x, r.y + 2, r.w, r.h, RAD);
  ctx.fill();
  ctx.fillStyle = gradV(ctx, r.y, r.h, '#2e2519', '#14100b');
  roundRect(ctx, r.x, r.y, r.w, r.h, RAD);
  ctx.fill();

  ctx.save();
  roundRect(ctx, inner.x, inner.y, inner.w, inner.h, RAD - 2);
  ctx.clip();
  if (off) ctx.globalAlpha = 0.34;
  const drew = o.pic !== undefined && paintPic(ctx, inner, o.pic, main);
  ctx.globalAlpha = 1;
  if (short && cd <= 0) {
    // 기세가 모자란다: 그림을 가라앉힌다
    ctx.fillStyle = 'rgba(10,8,6,0.56)';
    ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
  }
  if (cd > 0) {
    // 남은 만큼 어둡게: 위에서부터 시계 방향으로 걷힌다
    ctx.fillStyle = 'rgba(8,6,4,0.3)';
    ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
    const left = Math.min(1, cd / Math.max(1, o.cdMax ?? cd));
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    ctx.fillStyle = 'rgba(8,6,4,0.46)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r.w + r.h, -Math.PI / 2 + Math.PI * 2 * (1 - left), Math.PI * 1.5);
    ctx.fill();
  }
  const size = main ? 13 : 10.5;
  const max = Math.max(9, Math.floor(r.h * (main ? 0.25 : 0.2)));
  const px = fontPx(size, max);
  if (o.label !== '') {
    if (drew) {
      const lines = nameLines(ctx, o.label, inner.w - 4, size, max);
      const band = px * lines.length + (lines.length > 1 ? 7 : 6);
      const top = inner.y + inner.h - band;
      // 띠 위로 그림이 자연스럽게 어두워진다
      ctx.fillStyle = gradV(ctx, top - band * 0.7, band * 0.7, 'rgba(8,6,4,0)', 'rgba(8,6,4,0.72)');
      ctx.fillRect(inner.x, top - band * 0.7, inner.w, band * 0.7 + 0.5);
      ctx.fillStyle = 'rgba(8,6,4,0.76)';
      ctx.fillRect(inner.x, top, inner.w, band);
      const color = off || cd > 0 || short ? '#a99b80' : main ? '#ffe6a4' : '#f4e9cf';
      lines.forEach((l, i) => txt(ctx, l, r.x + r.w / 2, top + band / 2 + 0.5 + (i - (lines.length - 1) / 2) * (px + 1), size, color, { align: 'center', bold: true, baseline: 'middle', maxPx: max }));
    } else {
      const big = main ? 17 : 13;
      const m2 = Math.floor(r.h * 0.34);
      const lines = nameLines(ctx, o.label, inner.w - 4, big, m2);
      lines.forEach((l, i) => txt(ctx, l, r.x + r.w / 2, r.y + r.h / 2 + 1 + (i - (lines.length - 1) / 2) * (fontPx(big, m2) + 3), big, off ? T.textFaint : T.goldHi, { align: 'center', bold: true, baseline: 'middle', maxPx: m2 }));
    }
  }
  ctx.restore();

  if (cd > 0) txt(ctx, `${cd}`, r.x + r.w / 2, r.y + r.h * 0.42, Math.round(Math.min(r.w, r.h) * 0.42), '#ffffff', { align: 'center', bold: true, shadow: true, baseline: 'middle', maxPx: Math.round(Math.min(r.w, r.h) * 0.46) });

  // 테: 바깥의 어두운 줄 안에 청동 줄, 위쪽에 얇은 빛
  ctx.strokeStyle = 'rgba(6,4,2,0.85)';
  ctx.lineWidth = 1;
  roundRect(ctx, r.x - 0.5, r.y - 0.5, r.w + 1, r.h + 1, RAD + 0.5);
  ctx.stroke();
  ctx.strokeStyle = main ? gradV(ctx, r.y, r.h, '#ffe08a', '#a8742a') : off ? 'rgba(112,92,62,0.55)' : gradV(ctx, r.y, r.h, '#b7935a', '#6a4f2c');
  ctx.lineWidth = main ? 2.4 : 1.6;
  roundRect(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, RAD - 1);
  ctx.stroke();
  const glow = (o.ready ?? 0) > 0 && !short ? '#ffe6a0' : o.ring;
  if (glow !== undefined) {
    const a = o.ring !== undefined ? 1 : (o.ready ?? 0);
    ctx.strokeStyle = glow;
    ctx.globalAlpha = a * 0.3;
    ctx.lineWidth = 6;
    roundRect(ctx, r.x - 1, r.y - 1, r.w + 2, r.h + 2, RAD + 1);
    ctx.stroke();
    ctx.globalAlpha = a;
    ctx.lineWidth = 2.4;
    roundRect(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, RAD);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (o.cost !== undefined) drawCost(ctx, r.x + r.w - 4, r.y + 4, o.cost.need, o.cost.have, Math.max(3.4, Math.min(5, r.h * 0.07)), o.cost.burst);
  if (o.count !== undefined) chip(ctx, o.count, r.x + r.w - 4, r.y + 4, 'right', off ? '#b0a080' : '#fff0c4', r.h);
  const keyed = !UI.touch && o.key !== undefined && o.key !== '';
  if (keyed) chip(ctx, o.key ?? '', r.x + 4, r.y + 4, 'left', T.goldHi, r.h);
  // 준비 스킬: 시간이 흐르지 않는다
  if (o.fast === true && cd <= 0) chip(ctx, '즉시', r.x + 4, r.y + 4 + (keyed ? fontPx(10, Math.max(8, Math.floor(r.h * 0.2))) + 6 : 0), 'left', short ? '#7d98a0' : '#9fe8ff', r.h);
  ctx.restore();
  if (!off) pressFx(ctx, r, RAD);
}

/** 모서리에 붙는 작은 글 (키 · 개수) */
function chip(ctx: Ctx, s: string, x: number, y: number, side: 'left' | 'right', color: string, h: number): void {
  const max = Math.max(8, Math.floor(h * 0.2));
  ctx.font = font(10, true, false, max);
  const px = fontPx(10, max);
  const w = Math.max(px + 5, ctx.measureText(s).width + 7);
  const bx = side === 'left' ? x : x - w;
  ctx.fillStyle = 'rgba(8,6,4,0.82)';
  roundRect(ctx, bx, y, w, px + 4, 3);
  ctx.fill();
  txt(ctx, s, bx + w / 2, y + px / 2 + 2.5, 10, color, { align: 'center', bold: true, baseline: 'middle', maxPx: max });
}

// ---- 남은 턴의 처음 값 · 다시 쓸 수 있게 된 순간 ---------------------------------------

const seen = new Map<string, { left: number; max: number; readyAt: number }>();
/** 단추마다 남은 턴을 지켜본다: 줄어드는 몫과, 막 돌아온 순간의 빛 */
export function coolView(id: string, left: number, now: number): { cd: number; cdMax: number; ready: number } {
  const s = seen.get(id) ?? { left: 0, max: 0, readyAt: -99999 };
  if (left > s.left) s.max = left;
  if (left === 0 && s.left > 0) s.readyAt = now;
  s.left = left;
  seen.set(id, s);
  return { cd: left, cdMax: s.max, ready: left > 0 ? 0 : Math.max(0, 1 - (now - s.readyAt) / 700) };
}
