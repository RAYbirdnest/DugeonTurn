/// <reference types="vite/client" />
// 무기·방어구·장신구·소모품·보물·재료 손그림 아이템 일러스트 로더 (public/assets/items/<key>.webp).
// 각 이미지는 인게임 칸 수(1×1 · 1×2 · 2×1 · 1×3 · 1×4 · 2×2 · 2×3 · 2×4)에 맞춘 해상도(칸당 128px)로 제작되어
// 강제 늘이기/찌그러짐 없이 원본 비율 그대로 선명하게 렌더링된다.
import { assetUrl } from './assetUrl';
import type { ArtifactId } from '../sim/artifacts';
import { ITEM_BASES } from '../sim/items';
import type { Rect } from './layout';

export type ItemIconKey =
  // 1×1 소모품·골드·장신구·보석·보물
  | 'potion'
  | 'axe'
  | 'star'
  | 'key'
  | 'goldPouch'
  | 'voidPouchS'
  | 'dungeonGold'
  | 'silverRing'
  | 'rubyRing'
  | 'emeraldRing'
  | 'boneNecklace'
  | 'holyPendant'
  | 'ruby'
  | 'manaCrystal'
  | 'spices'
  | 'silverCoins'
  // 1×1 제작 재료 15종
  | 'ironScrap'
  | 'toughLeather'
  | 'arcaneDust'
  | 'goblinGear'
  | 'rottenBone'
  | 'venomGland'
  | 'wraithEssence'
  | 'orcFang'
  | 'cursedPlate'
  | 'crimsonCrystal'
  | 'kingCrownShard'
  | 'golemCore'
  | 'vladChaliceShard'
  | 'infernoEmber'
  | 'malokHeart'
  // 1×2 무기·보물 (128×256)
  | 'shortsword'
  | 'dagger'
  | 'stiletto'
  | 'emberWand'
  | 'silverGoblet'
  | 'ancientScroll'
  | 'perkBook'
  | 'skillBook'
  | 'silverCandle'
  | 'skullChalice'
  | 'voidPouchM'
  // 2×1 보물 (256×128)
  | 'oldMap'
  // 1×3 무기 (128×384)
  | 'longsword'
  | 'handaxe'
  | 'rapier'
  | 'arcaneWand'
  | 'frostWand'
  // 1×4 무기 (128×512)
  | 'zweihander'
  | 'staff'
  | 'crystalStaff'
  | 'runicStaff'
  | 'archmageStaff'
  // 2×2 방어구·배낭·방패·마도서·보물 (256×256)
  | 'headCloth'
  | 'headLeather'
  | 'headPlate'
  | 'handsCloth'
  | 'handsLeather'
  | 'handsPlate'
  | 'feetCloth'
  | 'feetLeather'
  | 'feetPlate'
  | 'legsCloth'
  | 'legsLeather'
  | 'legsPlate'
  | 'cloak'
  | 'backpack'
  | 'voidPouchL'
  | 'roundShield'
  | 'grimoire'
  | 'goldIdol'
  | 'jeweledCrown'
  | 'dragonScale'
  // 2×3 갑옷·활·석궁·대방패 (256×384)
  | 'chestCloth'
  | 'chestLeather'
  | 'chestPlate'
  | 'recurveBow'
  | 'crossbow'
  | 'kiteShield'
  // 2×4 대형 무기 (256×512)
  | 'greataxe'
  | 'longbow'
  // 전용 유물 12종 고유 일러스트
  | 'art_guardianTear'
  | 'art_chronosHourglass'
  | 'art_heartOfGreed'
  | 'art_phoenixAshCloak'
  | 'art_shadowStriderBoots'
  | 'art_abyssalPlate'
  | 'art_sageCrown'
  | 'art_executionerGuillotine'
  | 'art_stormHunterBow'
  | 'art_starlightTome'
  | 'art_solarScepter'
  | 'art_eternalStaff';

/** 전용 유물 12종 고유 아이콘 매핑 (유물 아이템은 일반 베이스 대신 전용 외형을 사용한다) */
const ARTIFACT_TO_ICON: Readonly<Record<ArtifactId, ItemIconKey>> = {
  guardianTear: 'art_guardianTear',
  chronosHourglass: 'art_chronosHourglass',
  heartOfGreed: 'art_heartOfGreed',
  phoenixAshCloak: 'art_phoenixAshCloak',
  shadowStriderBoots: 'art_shadowStriderBoots',
  abyssalPlate: 'art_abyssalPlate',
  sageCrown: 'art_sageCrown',
  executionerGuillotine: 'art_executionerGuillotine',
  stormHunterBow: 'art_stormHunterBow',
  starlightTome: 'art_starlightTome',
  solarScepter: 'art_solarScepter',
  eternalStaff: 'art_eternalStaff',
};

/** 개별 baseId → 정확한 칸 비율의 손그림 아이콘 매핑 */
const BASE_TO_ICON: Readonly<Record<string, ItemIconKey>> = {
  // 소모품 · 골드 (1×1)
  potion: 'potion',
  axe: 'axe',
  star: 'star',
  key: 'key',
  goldPouch: 'goldPouch',
  voidPouchS: 'voidPouchS',
  voidPouchM: 'voidPouchM',
  voidPouchL: 'voidPouchL',
  dungeonGold: 'dungeonGold',
  // 재료 15종 (1×1)
  ironScrap: 'ironScrap',
  toughLeather: 'toughLeather',
  arcaneDust: 'arcaneDust',
  goblinGear: 'goblinGear',
  rottenBone: 'rottenBone',
  venomGland: 'venomGland',
  wraithEssence: 'wraithEssence',
  orcFang: 'orcFang',
  cursedPlate: 'cursedPlate',
  crimsonCrystal: 'crimsonCrystal',
  kingCrownShard: 'kingCrownShard',
  golemCore: 'golemCore',
  vladChaliceShard: 'vladChaliceShard',
  infernoEmber: 'infernoEmber',
  malokHeart: 'malokHeart',
  // 무기 (정확한 칸 비율 매칭)
  shortsword: 'shortsword',
  dagger: 'dagger',
  stiletto: 'stiletto',
  longsword: 'longsword',
  broadsword: 'longsword',
  falchion: 'longsword',
  handaxe: 'handaxe',
  rapier: 'rapier',
  arcaneWand: 'arcaneWand',
  emberWand: 'emberWand',
  frostWand: 'frostWand',
  zweihander: 'zweihander',
  staff: 'staff',
  crystalStaff: 'crystalStaff',
  runicStaff: 'runicStaff',
  archmageStaff: 'archmageStaff',
  roundShield: 'roundShield',
  grimoire: 'grimoire',
  ancientTome: 'grimoire',
  shortbow: 'recurveBow',
  recurveBow: 'recurveBow',
  crossbow: 'crossbow',
  kiteShield: 'kiteShield',
  greataxe: 'greataxe',
  longbow: 'longbow',
  // 보스·몬스터 테마 전용 제작 장비 11종 (칸 비율 1:1 일치)
  bossKingSword: 'longsword',
  bossGolemAxe: 'greataxe',
  bossVladDagger: 'stiletto',
  bossVladBow: 'longbow',
  bossVladTome: 'grimoire',
  bossKingPlate: 'chestPlate',
  bossGolemCoat: 'chestLeather',
  bossVladRobe: 'chestCloth',
  bossMalokBlade: 'zweihander',
  bossMalokStaff: 'runicStaff',
  bossMalokPlate: 'chestPlate',
  // 보물 (1×1 · 1×2 · 2×1 · 2×2)
  goldCoins: 'goldPouch',
  ancientCoin: 'dungeonGold',
  silverCoins: 'silverCoins',
  goldChain: 'silverCoins',
  spices: 'spices',
  ruby: 'ruby',
  sapphire: 'manaCrystal',
  emerald: 'manaCrystal',
  manaCrystal: 'manaCrystal',
  silverGoblet: 'silverGoblet',
  ancientScroll: 'ancientScroll',
  perkBook: 'perkBook',
  skillBook: 'skillBook',
  silverCandle: 'silverCandle',
  ivoryFigure: 'skullChalice',
  skullChalice: 'skullChalice',
  oldMap: 'oldMap',
  goldIdol: 'goldIdol',
  dragonScale: 'dragonScale',
  jeweledCrown: 'jeweledCrown',
  // 반지 (1×1)
  copperRing: 'silverRing',
  silverRing: 'silverRing',
  ironRing: 'silverRing',
  kingBastionRing: 'silverRing',
  knightVowRing: 'silverRing',
  goldRing: 'rubyRing',
  garnetRing: 'rubyRing',
  obsidianRing: 'rubyRing',
  rubySignet: 'rubyRing',
  golemHeartRing: 'rubyRing',
  crimsonFangRing: 'rubyRing',
  bloodMoonRing: 'rubyRing',
  greedSeekerRing: 'rubyRing',
  emeraldRing: 'emeraldRing',
  cloverRing: 'emeraldRing',
  toxinPurgeRing: 'emeraldRing',
  goblinLuckyRing: 'emeraldRing',
  // 목걸이 (1×1)
  boneNecklace: 'boneNecklace',
  leatherChoker: 'boneNecklace',
  amberCharm: 'boneNecklace',
  silverAmulet: 'holyPendant',
  holyPendant: 'holyPendant',
  sapphireLocket: 'holyPendant',
  crimsonMedallion: 'holyPendant',
  fortuneTalisman: 'holyPendant',
  sovereignAegisNeck: 'holyPendant',
  immortalCoreNeck: 'holyPendant',
  vladChaliceNeck: 'holyPendant',
  gildedRelicNeck: 'holyPendant',
};

/** baseId(및 전용 유물 artifactId)에 대응하는 정확한 칸 비율의 아이템 아이콘 키를 반환한다 */
export function itemIconKey(baseId: string, artifactId?: ArtifactId): ItemIconKey | null {
  if (artifactId !== undefined) {
    const artKey = ARTIFACT_TO_ICON[artifactId];
    if (artKey !== undefined) return artKey;
  }
  const direct = BASE_TO_ICON[baseId];
  if (direct !== undefined) return direct;
  const b = ITEM_BASES[baseId];
  if (b === undefined) return null;
  if (b.slot === 'bag') return 'backpack';
  if (b.slot === 'cloak') return 'cloak';
  if (b.slot === 'ring') return 'silverRing';
  if (b.slot === 'neck') return 'holyPendant';
  const mat = b.material ?? 'leather';
  if (b.slot === 'head') return mat === 'cloth' ? 'headCloth' : mat === 'plate' ? 'headPlate' : 'headLeather';
  if (b.slot === 'chest') return mat === 'cloth' ? 'chestCloth' : mat === 'plate' ? 'chestPlate' : 'chestLeather';
  if (b.slot === 'hands') return mat === 'cloth' ? 'handsCloth' : mat === 'plate' ? 'handsPlate' : 'handsLeather';
  if (b.slot === 'legs') return mat === 'cloth' ? 'legsCloth' : mat === 'plate' ? 'legsPlate' : 'legsLeather';
  if (b.slot === 'feet') return mat === 'cloth' ? 'feetCloth' : mat === 'plate' ? 'feetPlate' : 'feetLeather';
  return null;
}

interface Entry {
  status: 'loading' | 'ready' | 'error';
  img: HTMLImageElement;
}

const entries = new Map<ItemIconKey, Entry>();

export function itemImageUrl(key: ItemIconKey): string {
  return assetUrl(`items/${key}.webp`);
}

function loadOne(key: ItemIconKey): Entry | null {
  const existing = entries.get(key);
  if (existing !== undefined) return existing;
  if (typeof Image === 'undefined') return null;
  const img = new Image();
  img.decoding = 'async';
  const entry: Entry = { status: 'loading', img };
  entries.set(key, entry);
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
  img.src = itemImageUrl(key);
  return entry;
}

/** 화면에 표시되는 아이템 아이콘을 온디맨드로 로드·캐시해 반환한다 */
export function lookupItemImage(baseId: string, artifactId?: ArtifactId): HTMLImageElement | null {
  const key = itemIconKey(baseId, artifactId);
  if (key === null) return null;
  const entry = loadOne(key);
  return entry !== null && entry.status === 'ready' ? entry.img : null;
}

/** 물건 이름이 아니라 그림 이름으로 찾는다 (단추에 쓰는 지도 · 가방) */
export function lookupIconKey(key: ItemIconKey): HTMLImageElement | null {
  const entry = loadOne(key);
  return entry !== null && entry.status === 'ready' ? entry.img : null;
}

/**
 * 아이템 일러스트를 원본 비율(contain)을 유지해 사각형 r 안에 선명하게 그린다.
 * rot=true(가방에서 90° 회전 배치된 아이템)이면 중심을 기준으로 90° 회전해 강제 찌그러짐 없이 그린다.
 * 아직 로딩 중이면 false를 반환해 호출부가 기존 텍스트/도형 폴백을 그릴 수 있게 한다.
 */
export function drawItemIcon(ctx: CanvasRenderingContext2D, r: Rect, baseId: string, rot = false, pad = 2, artifactId?: ArtifactId): boolean {
  const img = lookupItemImage(baseId, artifactId);
  if (img === null) return false;
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  if (nw <= 0 || nh <= 0) return false;
  const availW = Math.max(4, (rot ? r.h : r.w) - pad * 2);
  const availH = Math.max(4, (rot ? r.w : r.h) - pad * 2);
  const scale = Math.min(availW / nw, availH / nh);
  const dw = nw * scale;
  const dh = nh * scale;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (rot) {
    ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
  } else {
    const dx = r.x + (r.w - dw) / 2;
    const dy = r.y + (r.h - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
  }
  ctx.restore();
  return true;
}
