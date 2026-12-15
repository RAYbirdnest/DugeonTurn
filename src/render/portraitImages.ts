/// <reference types="vite/client" />
// 직업(5종)·상인/제작 NPC(6종) 초상화 일러스트 에셋 로더 (public/assets/portraits/<key>.webp).
import type { MerchantId } from '../merchants';
import type { ClassId } from '../sim/data';

type WebpNpcId = MerchantId | 'jeweler';
type PortraitKey = ClassId | `npc_${WebpNpcId}`;

const ALL_KEYS: readonly PortraitKey[] = [
  'warrior',
  'barbarian',
  'rogue',
  'ranger',
  'mage',
  'npc_potion',
  'npc_weapon',
  'npc_armor',
  'npc_arcane',
  'npc_broker',
  'npc_jeweler',
];

interface Entry {
  status: 'loading' | 'ready' | 'error';
  img: HTMLImageElement;
}

const entries = new Map<PortraitKey, Entry>();
let preloaded = false;

export function portraitImageUrl(key: PortraitKey): string {
  return `${import.meta.env.BASE_URL}assets/portraits/${key}.webp?v=${__BUILD_ID__}`;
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

/** 직업·상인·세공사 초상화 11종을 미리 불러온다 (한 번만 실행) */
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

export function lookupHeroPortrait(classId: ClassId): PortraitLookup {
  return lookup(classId);
}

export function lookupNpcPortrait(id: MerchantId): PortraitLookup {
  return lookup(`npc_${id}`);
}

export function lookupJewelerPortrait(): PortraitLookup {
  return lookup('npc_jeweler');
}
