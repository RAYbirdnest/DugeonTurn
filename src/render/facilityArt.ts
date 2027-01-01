// 은신처 시설 그림 (v8.7): 카드 전체에 깔리는 배경. 그림은 public/assets/hideout/<시설>.webp (scripts/hideout/cut.py)
// 아직 짓지 않은 시설은 빛을 잃은 잿빛이고, 지으면 색이 살아난다.
import type { FacilityId } from '../hideout';
import type { Rect } from './layout';
import { propImage } from './props';
import { roundRect } from './theme';

type Ctx = CanvasRenderingContext2D;

const baked = new Map<string, HTMLCanvasElement>();

/** 카드 크기에 맞춰 자르고, 글이 놓이는 위아래를 어둡게 한 그림 (크기마다 한 번만 만든다) */
function bake(id: FacilityId, img: HTMLImageElement, r: Rect, k: number, alive: boolean, text: number): HTMLCanvasElement | null {
  const W = Math.max(1, Math.round(r.w * k));
  const H = Math.max(1, Math.round(r.h * k));
  const key = `${id}|${W}|${H}|${alive ? 1 : 0}|${Math.round(text)}`;
  const hit = baked.get(key);
  if (hit !== undefined) return hit;
  if (baked.size > 48) baked.clear();
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  if (g === null) return null;
  const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
  const w = img.naturalWidth * s;
  const h = img.naturalHeight * s;
  g.imageSmoothingQuality = 'high';
  // 아래쪽은 글이 덮으니 그림을 조금 위로 올려 주인공이 보이게 한다
  g.drawImage(img, (W - w) / 2, (H - h) * 0.72, w, h);
  if (!alive) {
    g.globalCompositeOperation = 'saturation';
    g.fillStyle = '#808080';
    g.globalAlpha = 0.86;
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(12,10,9,0.4)';
    g.fillRect(0, 0, W, H);
  }
  const top = g.createLinearGradient(0, 0, 0, H * 0.34);
  top.addColorStop(0, 'rgba(10,7,4,0.84)');
  top.addColorStop(1, 'rgba(10,7,4,0)');
  g.fillStyle = top;
  g.fillRect(0, 0, W, H * 0.34);
  // 글이 시작되는 높이부터 짙어진다
  const y = Math.max(0, text * k - H * 0.14);
  const bot = g.createLinearGradient(0, y, 0, H);
  bot.addColorStop(0, 'rgba(10,7,4,0)');
  bot.addColorStop(Math.min(0.9, (H * 0.14) / Math.max(1, H - y)), 'rgba(10,7,4,0.78)');
  bot.addColorStop(1, 'rgba(10,7,4,0.94)');
  g.fillStyle = bot;
  g.fillRect(0, y, W, H - y);
  baked.set(key, c);
  return c;
}

const levels = new Map<FacilityId, { lv: number; at: number }>();
const GROW_MS = 1100;

/** 카드 바탕을 그린다. textTop: 아래 글이 시작되는 높이(카드 안). 그림을 받는 중이면 거짓 */
export function facilityBack(ctx: Ctx, r: Rect, id: FacilityId, lv: number, textTop: number, hover: boolean): boolean {
  const img = propImage(`hideout/${id}.webp`);
  if (img === null) return false;
  const now = performance.now();
  const seen = levels.get(id);
  if (seen === undefined) levels.set(id, { lv, at: -99999 });
  else if (seen.lv !== lv) levels.set(id, { lv, at: lv > seen.lv ? now : -99999 });
  const grow = Math.max(0, 1 - (now - (levels.get(id)?.at ?? -99999)) / GROW_MS);
  const k = Math.min(2, Math.max(1, ctx.getTransform().a));
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, r.x, r.y + 2, r.w, r.h, 7);
  ctx.fill();
  roundRect(ctx, r.x, r.y, r.w, r.h, 7);
  ctx.clip();
  const alive = bake(id, img, r, k, lv > 0, textTop);
  if (grow > 0 && lv === 1) {
    // 막 지었다: 잿빛에서 색이 살아난다
    const ash = bake(id, img, r, k, false, textTop);
    if (ash !== null) ctx.drawImage(ash, r.x, r.y, r.w, r.h);
    ctx.globalAlpha = 1 - grow;
  }
  if (alive !== null) ctx.drawImage(alive, r.x, r.y, r.w, r.h);
  ctx.globalAlpha = 1;
  if (grow > 0) {
    // 가운데에서 따뜻한 빛이 번졌다가 가라앉는다
    ctx.globalCompositeOperation = 'lighter';
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h * 0.42;
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r.w * 0.62);
    glow.addColorStop(0, `rgba(255,176,72,${0.42 * grow})`);
    glow.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
  ctx.strokeStyle = hover || grow > 0 ? '#f0cf84' : lv > 0 ? 'rgba(212,170,92,0.85)' : 'rgba(122,100,68,0.6)';
  ctx.lineWidth = lv > 0 || grow > 0 ? 1.8 : 1.2;
  roundRect(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 7);
  ctx.stroke();
  return true;
}

/** 판의 빈자리에 은은하게 까는 그림. right: 왼쪽으로 사라진다 (제목 줄) · bottom: 위로 사라진다 (목록 아래) */
export function facilityMood(ctx: Ctx, r: Rect, id: FacilityId, fade: 'right' | 'bottom', strength = 0.6): void {
  if (r.w < 60 || r.h < 40) return;
  const img = propImage(`hideout/${id}.webp`);
  if (img === null) return;
  const k = Math.min(2, Math.max(1, ctx.getTransform().a));
  const W = Math.round(r.w * k);
  const H = Math.round(r.h * k);
  const key = `mood|${id}|${W}|${H}|${fade}`;
  let c = baked.get(key);
  if (c === undefined) {
    if (baked.size > 48) baked.clear();
    c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    if (g === null) return;
    const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    const w = img.naturalWidth * s;
    const h = img.naturalHeight * s;
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, (W - w) / 2, (H - h) * 0.46, w, h);
    g.globalCompositeOperation = 'destination-in';
    const m = fade === 'right' ? g.createLinearGradient(0, 0, W, 0) : g.createLinearGradient(0, 0, 0, H);
    m.addColorStop(0, 'rgba(0,0,0,0)');
    m.addColorStop(fade === 'right' ? 0.55 : 0.5, 'rgba(0,0,0,0.9)');
    m.addColorStop(1, 'rgba(0,0,0,1)');
    g.fillStyle = m;
    g.fillRect(0, 0, W, H);
    baked.set(key, c);
  }
  ctx.save();
  ctx.globalAlpha = strength;
  ctx.drawImage(c, r.x, r.y, r.w, r.h);
  ctx.restore();
}
