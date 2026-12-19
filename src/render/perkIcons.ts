/// <reference types="vite/client" />
// 전직업 퍽 50종 다크 판타지 손그림 아이콘 로더 (public/assets/perks/<perkId>.webp).
import { assetUrl, hasAsset } from './assetUrl';
import type { Rect } from './layout';
import { roundRect } from './theme';

export const CLASS_PERK_ICON_IDS: readonly string[] = [
  'w2_iron_riposte',
  'w2_war_cry',
  'w2_reflect',
  'w2_second_wind',
  'w2_steadfast',
  'w2_chain',
  'w2_execute',
  'w2_axe',
  'w2_oath',
  'w2_warlord',
  'b_bloodlust',
  'b2_berserk',
  'b2_rend',
  'b2_blood_price',
  'b2_roar',
  'b2_challenger',
  'b2_shatter',
  'b2_frenzy',
  'b2_pain',
  'b_undying',
  'r_initiative',
  'r2_dodge',
  'r2_vital',
  'r_eye',
  'r2_pickpocket',
  'r2_smoke',
  'r_lockpick',
  'r2_shadow',
  'r2_venom',
  'r2_assassin',
  'rg_eagle_eye',
  'rg_first_arrow',
  'rg_swift_retreat',
  'rg_shadow_step',
  'rg_point_blank',
  'rg_evasive_shot',
  'rg_giant_slayer',
  'rg_smoke_escape',
  'rg_deadeye',
  'rg_kill_rush',
  'mg_rune_etch',
  'mg_mana_veil',
  'mg_elemental',
  'mg_flow',
  'mg_spell_compress',
  'mg_pierce',
  'mg_counter_cd',
  'mg_blink',
  'mg_collapse',
  'mg_archmage',
  // v1.3 공용 퍽 40종 (그림은 Gemini 리소스 요청 중: 파일이 생기면 저절로 보인다)
  'ap_hand_swap',
  'ap_flow',
  'ap_gap_swap',
  'ap_improv',
  'ap_dual_mastery',
  'ap_collector',
  'ap_family_cycle',
  'ap_allround',
  'ap_glass_cannon',
  'ap_blood_pact',
  'ap_light_body',
  'ap_greed',
  'ap_zeal',
  'ap_lone_wolf',
  'ap_cursed_luck',
  'ap_last_stand',
  'ap_wound_collector',
  'ap_grudge',
  'ap_hunt_heat',
  'ap_chain_kill',
  'ap_perfectionist',
  'ap_finisher',
  'ap_poison_cycle',
  'ap_blood_drink',
  'ap_cartographer',
  'ap_grave_robber',
  'ap_last_escape',
  'ap_collapse_dash',
  'ap_quiet_step',
  'ap_treasure_sense',
  'ap_corpse_loot',
  'ap_return_charm',
  'ap_spellblade',
  'ap_hunter_warrior',
  'ap_venom_archer',
  'ap_paladin',
  'ap_shadow_mage',
  'ap_general',
  'ap_blood_magic',
  'ap_five_paths',
];

const PERK_ICON_SET: ReadonlySet<string> = new Set(CLASS_PERK_ICON_IDS);

interface Entry {
  status: 'loading' | 'ready' | 'error';
  img: HTMLImageElement;
}

const entries = new Map<string, Entry>();
let preloaded = false;

export function perkIconUrl(id: string): string {
  return assetUrl(`perks/${id}.webp`);
}

function loadOne(id: string): Entry | null {
  if (!PERK_ICON_SET.has(id) || !hasAsset(`perks/${id}.webp`)) return null;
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
  img.src = perkIconUrl(id);
  return entry;
}

/** 앱 시작 시 전직업 퍽 아이콘 50종을 백그라운드로 미리 불러온다 */
export function preloadPerkIcons(): void {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  for (const id of CLASS_PERK_ICON_IDS) loadOne(id);
}

/** 로드 완료된 퍽 아이콘 이미지를 반환한다 (전용 아이콘이 없거나 미완료 시 null) */
export function lookupPerkIcon(id: string): HTMLImageElement | null {
  const entry = loadOne(id);
  return entry !== null && entry.status === 'ready' ? entry.img : null;
}

/**
 * 퍽 아이콘을 사각형 r 안에 둥근 모서리 클리핑과 비율 유지(cover)로 선명하게 그린다.
 * 로딩 전이거나 전용 아이콘이 없으면 false를 반환해 호출부가 기존 스타일 폴백을 유지하게 한다.
 */
export function drawPerkIcon(ctx: CanvasRenderingContext2D, id: string, r: Rect, radius = 4): boolean {
  const img = lookupPerkIcon(id);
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
