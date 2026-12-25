/// <reference types="vite/client" />
// 직업(5종)·상인/제작 NPC(6종) 초상화 일러스트 에셋 로더 (public/assets/portraits/<key>.webp).
import { FACES } from '../faces';
import { assetUrl, hasAsset } from './assetUrl';
import type { MerchantId } from '../merchants';
import type { ClassId } from '../sim/data';

export type HeroPortraitState = 'idle' | 'attack' | 'hurt' | 'dead';

type HeroStateSuffix = Exclude<HeroPortraitState, 'idle'>;
type WebpNpcId = MerchantId | 'jeweler';
type PortraitKey = ClassId | `${ClassId}_${HeroStateSuffix}` | `npc_${WebpNpcId}` | `adv${number}` | `adv${number}_${HeroStateSuffix}`;

/** adv0부터 이어지는 모험가 그림 수 (faces.ts의 나머지는 직업 그림을 쓴다) */
const ADV_PORTRAIT_COUNT = FACES.filter((f) => f.art.startsWith('adv')).length;

const HERO_CLASSES: readonly ClassId[] = ['warrior', 'barbarian', 'rogue', 'ranger', 'mage'];
const HERO_STATE_SUFFIXES: readonly HeroStateSuffix[] = ['attack', 'hurt', 'dead'];

const ALL_KEYS: readonly PortraitKey[] = [
  ...HERO_CLASSES,
  ...HERO_CLASSES.flatMap((c) => HERO_STATE_SUFFIXES.map((s) => `${c}_${s}` as PortraitKey)),
  'npc_potion',
  'npc_weapon',
  'npc_armor',
  'npc_arcane',
  'npc_broker',
  'npc_jeweler',
  ...Array.from({ length: ADV_PORTRAIT_COUNT }, (_, i) => `adv${i}` as PortraitKey),
  // 모험가 상태별 그림은 빌드에 파일이 있을 때만 받는다 (없으면 기본 초상)
  ...Array.from({ length: ADV_PORTRAIT_COUNT }, (_, i) => HERO_STATE_SUFFIXES.map((st) => `adv${i}_${st}` as PortraitKey))
    .flat()
    .filter((k) => hasAsset(`portraits/${k}.webp`)),
];

interface Entry {
  status: 'loading' | 'ready' | 'error';
  img: HTMLImageElement;
}

const entries = new Map<PortraitKey, Entry>();
let preloaded = false;

export function portraitImageUrl(key: PortraitKey): string {
  return assetUrl(`portraits/${key}.webp`);
}

function loadOne(key: PortraitKey): void {
  if (entries.has(key) || typeof Image === 'undefined') return;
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
  img.src = portraitImageUrl(key);
}

/** 직업(5종×4상태)·상인/세공사(6종) 초상화 26종을 미리 불러온다 (한 번만 실행) */
export function preloadPortraitImages(): void {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  for (const key of ALL_KEYS) loadOne(key);
}

export type PortraitLookup =
  | { state: 'ready'; img: HTMLImageElement }
  | { state: 'loading' }
  | { state: 'error' };

function lookup(key: PortraitKey): PortraitLookup {
  if (!preloaded) preloadPortraitImages();
  const entry = entries.get(key);
  if (entry === undefined || entry.status === 'loading') return { state: 'loading' };
  if (entry.status === 'ready') return { state: 'ready', img: entry.img };
  return { state: 'error' };
}

/** advPortrait: 모험가 초상 번호 (있으면 무기 계열이 아니라 그 모험가 얼굴. 상태별 그림 adv<n>_attack·hurt·dead가 있으면 그것을 쓴다) */
export function lookupHeroPortrait(classId: ClassId, state: HeroPortraitState = 'idle', advPortrait?: number): PortraitLookup {
  const art = advPortrait !== undefined ? FACES[Math.floor(advPortrait)]?.art : undefined;
  if (art !== undefined) {
    if (state !== 'idle' && hasAsset(`portraits/${art}_${state}.webp`)) {
      const v = lookup(`${art}_${state}` as PortraitKey);
      if (v.state === 'ready') return v;
    }
    const a = lookup(art);
    if (a.state !== 'error') return a;
  }
  if (state !== 'idle') {
    const variant = lookup(`${classId}_${state}` as PortraitKey);
    if (variant.state === 'ready') return variant;
  }
  return lookup(classId);
}

/** v1.8 조력자·고블린 상인 일러스트 (portraits/<key>.webp, 파일이 있을 때만) */
export function lookupExtraPortrait(key: string): PortraitLookup | null {
  if (!hasAsset(`portraits/${key}.webp`)) return null;
  loadOne(key as PortraitKey);
  return lookup(key as PortraitKey);
}

export function lookupNpcPortrait(id: MerchantId): PortraitLookup {
  return lookup(`npc_${id}`);
}

export function lookupJewelerPortrait(): PortraitLookup {
  return lookup('npc_jeweler');
}
