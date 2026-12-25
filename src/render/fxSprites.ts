// v1.7 이펙트 스프라이트 (Gemini 리소스: public/assets/fx/<이름>.webp, 128×128 8칸 가로 시트, 투명 배경)
// 그림이 없거나 아직 못 받았으면 아무것도 그리지 않는다 (예전 코드 연출은 그대로 남아 있다).
import { assetUrl, hasAsset } from './assetUrl';

export type FxName =
  | 'fx_hit_phys'
  | 'fx_hit_magic'
  | 'fx_crit'
  | 'fx_block'
  | 'fx_perfect'
  | 'fx_groggy'
  | 'fx_trail_sword'
  | 'fx_trail_axe'
  | 'fx_trail_dagger'
  | 'fx_trail_arrow'
  | 'fx_trail_magic'
  | 'fx_fire'
  | 'fx_ice'
  | 'fx_bolt'
  | 'fx_explode'
  | 'fx_bleed'
  | 'fx_poison'
  | 'fx_burn'
  | 'fx_slow'
  | 'fx_weak'
  | 'fx_heal'
  | 'fx_shield'
  | 'fx_levelup'
  | 'fx_buff'
  | 'fx_chest'
  | 'fx_drop_beam'
  | 'fx_extract'
  | 'fx_collapse_dust'
  // v1.8 추가 요청분 (파일이 들어오면 저절로 쓰인다)
  | 'fx_sword_qi'
  | 'fx_skull_crush'
  | 'fx_stab_point'
  | 'fx_shield_raise'
  | 'fx_target_lock'
  | 'fx_shadow_leap'
  | 'fx_arrow_pierce';

const FRAMES = 8;
const CELL = 128;

/** 빛 이펙트는 더해 그리기(lighter), 먼지·피는 보통으로 */
const NORMAL_BLEND: ReadonlySet<FxName> = new Set<FxName>(['fx_bleed', 'fx_collapse_dust', 'fx_slow', 'fx_weak', 'fx_skull_crush']);

interface Entry {
  img: HTMLImageElement;
  ready: boolean;
}
const cache = new Map<FxName, Entry | null>();

function sheet(name: FxName): HTMLImageElement | null {
  let e = cache.get(name);
  if (e === undefined) {
    const path = `fx/${name}.webp`;
    if (typeof Image === 'undefined' || !hasAsset(path)) {
      cache.set(name, null);
      return null;
    }
    const img = new Image();
    img.decoding = 'async';
    const entry: Entry = { img, ready: false };
    img.onload = () => {
      entry.ready = img.naturalWidth >= CELL;
    };
    img.src = assetUrl(path);
    cache.set(name, entry);
    e = entry;
  }
  return e !== null && e.ready ? e.img : null;
}

/** 그 이펙트 그림 파일이 빌드에 들어 있는지 */
export function hasFx(name: FxName): boolean {
  return hasAsset(`fx/${name}.webp`);
}

/** 전투·던전 진입 때 미리 받아 둔다 (첫 타격에 비어 보이지 않게) */
export function preloadFxSprites(): void {
  for (const n of ALL_FX) sheet(n);
}

const ALL_FX: readonly FxName[] = [
  'fx_hit_phys', 'fx_hit_magic', 'fx_crit', 'fx_block', 'fx_perfect', 'fx_groggy',
  'fx_trail_sword', 'fx_trail_axe', 'fx_trail_dagger', 'fx_trail_arrow', 'fx_trail_magic',
  'fx_fire', 'fx_ice', 'fx_bolt', 'fx_explode',
  'fx_bleed', 'fx_poison', 'fx_burn', 'fx_slow', 'fx_weak',
  'fx_heal', 'fx_shield', 'fx_levelup', 'fx_buff',
  'fx_chest', 'fx_drop_beam', 'fx_extract', 'fx_collapse_dust',
  'fx_sword_qi', 'fx_skull_crush', 'fx_stab_point', 'fx_shield_raise', 'fx_target_lock', 'fx_shadow_leap', 'fx_arrow_pierce',
];

interface Live {
  name: FxName;
  x: number;
  y: number;
  size: number;
  born: number;
  dur: number;
  rot: number;
  flip: boolean;
  alpha: number;
}
const live: Live[] = [];

export interface FxOpts {
  durMs?: number;
  rot?: number;
  flip?: boolean;
  alpha?: number;
  delayMs?: number;
}

/** 한 번 재생하는 이펙트를 띄운다 (화면 좌표 · 크기 px) */
export function spawnFx(name: FxName, x: number, y: number, size: number, o: FxOpts = {}): void {
  if (sheet(name) === null && cache.get(name) === null) return;
  live.push({
    name,
    x,
    y,
    size,
    born: performance.now() + (o.delayMs ?? 0),
    dur: o.durMs ?? 420,
    rot: o.rot ?? 0,
    flip: o.flip ?? false,
    alpha: o.alpha ?? 1,
  });
  if (live.length > 48) live.shift();
}

function drawFrame(ctx: CanvasRenderingContext2D, img: HTMLImageElement, name: FxName, frame: number, x: number, y: number, size: number, rot: number, flip: boolean, alpha: number): void {
  const cw = img.naturalWidth / FRAMES;
  const ch = img.naturalHeight;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (!NORMAL_BLEND.has(name)) ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, y);
  if (rot !== 0) ctx.rotate(rot);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, frame * cw, 0, cw, ch, -size / 2, -size / 2, size, size);
  ctx.restore();
}

/** 떠 있는 일회성 이펙트를 모두 그린다 (프레임마다) */
export function drawFxSprites(ctx: CanvasRenderingContext2D, now: number): void {
  for (let i = live.length - 1; i >= 0; i--) {
    const f = live[i];
    const t = (now - f.born) / f.dur;
    if (t >= 1) {
      live.splice(i, 1);
      continue;
    }
    if (t < 0) continue;
    const img = sheet(f.name);
    if (img === null) continue;
    drawFrame(ctx, img, f.name, Math.min(FRAMES - 1, Math.floor(t * FRAMES)), f.x, f.y, f.size, f.rot, f.flip, f.alpha);
  }
}

/** 반복 이펙트 한 장면 (상태 이상·그로기·드랍 빛기둥). periodMs 동안 8칸을 돈다 */
export function drawFxLoop(ctx: CanvasRenderingContext2D, name: FxName, x: number, y: number, size: number, now: number, alpha = 1, periodMs = 800): boolean {
  const img = sheet(name);
  if (img === null) return false;
  const frame = Math.floor(((now % periodMs) / periodMs) * FRAMES) % FRAMES;
  drawFrame(ctx, img, name, frame, x, y, size, 0, false, alpha);
  return true;
}

/** 진행된 만큼(u 0~1)의 한 장면을 그 자리에 그린다. foot이면 (x, y)가 바닥에 닿는 곳. 그림이 없으면 false */
export function drawFxAt(ctx: CanvasRenderingContext2D, name: FxName, u: number, x: number, y: number, size: number, alpha = 1, foot = false, rot = 0): boolean {
  const img = sheet(name);
  if (img === null) return false;
  if (u >= 0 && u < 1 && alpha > 0) drawFrame(ctx, img, name, Math.min(FRAMES - 1, Math.floor(u * FRAMES)), x, foot ? y - size * 0.46 : y, size, rot, false, alpha);
  return true;
}

/** 전투가 끝나거나 화면이 바뀌면 비운다 */
export function clearFxSprites(): void {
  live.length = 0;
}
