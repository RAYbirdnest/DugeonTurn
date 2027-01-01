// 로비에 서 있는 모험가 전신 (v8.6). 그림은 public/assets/heroes/<초상화 이름>.webp (scripts/lobby/cut.py), 발끝이 그림 맨 아래에 닿는다.
import { FACES } from '../faces';
import { glowDot, softShadow } from './fpsMood';
import type { Rect } from './layout';
import { propImage } from './props';

type Ctx = CanvasRenderingContext2D;

/** 전신 그림의 가로세로 비 (그림마다 조금씩 다르지만 자리는 이 비로 잡는다) */
export const STAND_ASPECT = 0.42;

/** 자리마다(로비 · 초상화 창) 지금 보이는 사람과 바뀐 때 */
const shown = new Map<string, { id: number; at: number }>();

/** 전신 그림이 있고 다 받았으면 그린다. r의 아래 끝이 바닥이다 */
export function drawHeroStand(ctx: Ctx, r: Rect, portrait: number | undefined, now: number, place = 'home'): boolean {
  const id = Math.floor(portrait ?? 0);
  const art = (FACES[id] ?? FACES[0]).art;
  const img = propImage(`heroes/${art}.webp`);
  if (img === null) return false;
  let s = shown.get(place);
  if (s === undefined || s.id !== id) shown.set(place, (s = { id, at: now }));
  const k = Math.max(0, Math.min(1, (now - s.at) / 320));
  const cx = r.x + r.w / 2;
  const foot = r.y + r.h;
  ctx.save();
  // 등 뒤의 따뜻한 빛과 발밑 그림자
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.34 * k;
  const g = r.h * 0.62;
  ctx.drawImage(glowDot('#a8642a', 0.02), cx - g * 0.86, r.y + r.h * 0.42 - g, g * 2, g * 2);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = k;
  softShadow(ctx, cx, foot - r.h * 0.016, r.h * 0.2, r.h * 0.028, 0.85);
  // 숨 쉬듯 아주 조금 오르내린다 (발은 움직이지 않는다)
  const h = r.h * (1 + 0.0035 * Math.sin(now / 1150));
  const w = (r.h * img.naturalWidth) / img.naturalHeight;
  ctx.globalAlpha = k;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, cx - w / 2 + (1 - k) * 10, foot - h, w, h);
  ctx.restore();
  return true;
}
