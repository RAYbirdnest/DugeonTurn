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

interface Entry {
  status: 'loading' | 'ready' | 'error';
  img: HTMLImageElement;
}

const entries = new Map<PortraitKey, Entry>();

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

export type PortraitLookup =
  | { state: 'ready'; img: HTMLImageElement }
  | { state: 'loading' }
  | { state: 'error' };

function lookup(key: PortraitKey): PortraitLookup {
  // 화면에 처음 나올 때 받는다 (마흔 장이 넘는 얼굴을 로비에서 한꺼번에 받지 않게, v7.7)
  loadOne(key);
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
