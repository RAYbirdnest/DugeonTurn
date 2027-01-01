/// <reference types="vite/client" />
// 스킬 다크 판타지 손그림 아이콘 로더 (public/assets/skills/<SkillId>.webp).
import { assetUrl, hasAsset } from './assetUrl';
import type { SkillId } from '../sim/data';
import type { Rect } from './layout';
import { roundRect } from './theme';

/** 스킬은 아니지만 단추에 쓰는 그림: 차기 · 밀어 붙이기 · 방패로 막기 · 무기로 받아치기 · 장전 · 주문 바꿈 */
export type ActIconId = 'actKick' | 'actShove' | 'actGuard' | 'actParry' | 'actLoad' | 'actSwapSpell';
export type SkillIconId = SkillId | ActIconId;

export const CLASS_SKILL_ICON_IDS: readonly SkillIconId[] = [
  // v8.5 무기 스킬 18종과 단추 그림 (scripts/icons/cut.py)
  'cleave', 'doubleSlash', 'whirlwind', 'overhead', 'skullCrack', 'shieldBash', 'flurry', 'lunge', 'venomStab',
  'piercingShot', 'curvedShot', 'heavyDraw', 'boltVolley', 'arcaneBlast', 'manaPulse', 'chainLightning', 'emberBolt', 'frostLance',
  'actKick', 'actShove', 'actGuard', 'actParry', 'actLoad', 'actSwapSpell',
  'crushingBlow',
  'shieldCharge',
  'rally',
  'sweep',
  'judgment',
  'savageStrike',
  'leapSmash',
  'bloodRoar',
  'frenzyBlows',
  'decapitate',
  'shadowStab',
  'poisonDart',
  'vanish',
  'throatCut',
  'deathDance',
  'backstepShot',
  'snareArrow',
  'rapidFire',
  'hunterMark',
  'piercingSnipe',
  'fireball',
  'frostNova',
  'arcaneShield',
  'thunderbolt',
  'meteor',
  // v0.95 스크롤북 새 주문 (그림은 Gemini 리소스 요청 중: 파일이 생기면 저절로 보인다)
  'arcaneBarrage',
  'manaDrain',
  'timeWarp',
  // v1.2 모험가 스킬 40종 + 기초 스킬 3종 (neon-073)
  'swParryStance',
  'swOathMark',
  'swSwordThrow',
  'swDuel',
  'swBlockEcho',
  'swIssen',
  'swVerdict',
  'swKingReturn',
  'axBloodOath',
  'axWhirl',
  'axRend',
  'axRoar',
  'axBoomerang',
  'axStomp',
  'axLastStand',
  'axQuake',
  'dgWeakSpot',
  'dgVenomBurst',
  'dgClone',
  'dgSwitch',
  'dgPickStrike',
  'dgThroat',
  'dgSmoke',
  'dgDanse',
  'bwFocus',
  'bwTrap',
  'bwRecover',
  'bwLongShot',
  'bwMarkPrey',
  'bwScatter',
  'bwHawkEye',
  'bwSkyArrow',
  'mgBrand',
  'mgMirror',
  'mgFrenzy',
  'mgCurseShift',
  'mgGravity',
  'mgMine',
  'mgRewind',
  'mgDetonate',
  'advStrike',
  'advFirstAid',
  'advPebble',
];

const SKILL_ICON_SET: ReadonlySet<string> = new Set(CLASS_SKILL_ICON_IDS);

interface Entry {
  status: 'loading' | 'ready' | 'error';
  img: HTMLImageElement;
}

const entries = new Map<SkillIconId, Entry>();
let preloaded = false;

export function skillIconUrl(id: SkillIconId): string {
  return assetUrl(`skills/${id}.webp`);
}

function loadOne(id: SkillIconId): Entry | null {
  if (!SKILL_ICON_SET.has(id) || !hasAsset(`skills/${id}.webp`)) return null;
  const existing = entries.get(id);
  if (existing !== undefined) return existing;
  if (typeof Image === 'undefined') return null;
  const img = new Image();
  img.decoding = 'async';
  const entry: Entry = { status: 'loading', img };
  entries.set(id, entry);
  const markReady = (): void => {
    entry.status = img.naturalWidth > 0 && img.naturalHeight > 0 ? 'ready' : 'error';
  };
  img.onload = () => {
    if (typeof img.decode === 'function') {
      void img.decode().then(markReady, markReady);
    } else {
      markReady();
    }
  };
  img.onerror = () => {
    entry.status = 'error';
  };
  img.src = skillIconUrl(id);
  return entry;
}

/** 앱 시작 시 전직업 액티브 스킬 아이콘 25종을 백그라운드로 미리 불러온다 */
export function preloadSkillIcons(): void {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  for (const id of CLASS_SKILL_ICON_IDS) loadOne(id);
}

/** 로드 완료된 스킬 아이콘 이미지를 반환한다 (전용 아이콘이 없거나 미완료 시 null) */
export function lookupSkillIcon(id: SkillIconId): HTMLImageElement | null {
  const entry = loadOne(id);
  return entry !== null && entry.status === 'ready' ? entry.img : null;
}

/**
 * 스킬 아이콘을 사각형 r 안에 둥근 모서리 클리핑과 비율 유지(cover)로 선명하게 그린다.
 * 로딩 전이거나 전용 아이콘이 없으면 false를 반환해 호출부가 기존 스타일 폴백을 유지하게 한다.
 */
export function drawSkillIcon(ctx: CanvasRenderingContext2D, id: SkillIconId, r: Rect, radius = 4): boolean {
  const img = lookupSkillIcon(id);
  if (img === null) return false;
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  if (nw <= 0 || nh <= 0 || r.w <= 2 || r.h <= 2) return false;
  const scale = Math.max(r.w / nw, r.h / nh);
  const dw = nw * scale;
  const dh = nh * scale;
  const dx = r.x + (r.w - dw) / 2;
  const dy = r.y + (r.h - dh) / 2;
  ctx.save();
  roundRect(ctx, r.x, r.y, r.w, r.h, radius);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
  return true;
}
