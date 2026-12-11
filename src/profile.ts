// 판과 판 사이에 남는 것: 창고, 직업별 장비, 안전 주머니, 골드, 사 둔 소모품. 지금은 브라우저(localStorage)에 저장한다.
// 기획서대로라면 Firebase 서버에 두고 입장·탈출 때 서버가 검증한다 (다음 단계).
import { CLASSES, type ClassId, type ItemId } from './sim/data';
import { EQUIP_SLOTS } from './sim/inventory';
import type { EquipSlot, GameState, Item } from './sim/types';

export interface Profile {
  version: 1;
  stash: Item[];
  pocket: Item[];
  loadouts: Partial<Record<ClassId, Partial<Record<EquipSlot, Item>>>>;
  gold: number;
  /** 상점에서 사서 다음 판에 들고 갈 소모품 */
  supplies: Record<ItemId, number>;
  lastClass: ClassId;
  runs: number;
  escapes: number;
}

const KEY = 'dungeonturn.profile.v1';

export function emptyProfile(): Profile {
  return { version: 1, stash: [], pocket: [], loadouts: {}, gold: 100, supplies: { potion: 0, axe: 0 }, lastClass: 'warrior', runs: 0, escapes: 0 };
}

export function loadProfile(): Profile {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw !== null) {
      const p = JSON.parse(raw) as Partial<Profile>;
      // 예전 저장본에 없던 항목은 기본값으로 채운다
      if (p !== null && p.version === 1) return { ...emptyProfile(), ...p, supplies: { ...emptyProfile().supplies, ...(p.supplies ?? {}) } };
    }
  } catch {
    // 저장소를 못 쓰는 환경이면 빈 프로필로 진행
  }
  return emptyProfile();
}

export function saveProfile(p: Profile): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // 저장 실패는 무시 (다음 판에 반영되지 않을 뿐)
  }
}

function equipmentOf(state: GameState): Partial<Record<EquipSlot, Item>> {
  const out: Partial<Record<EquipSlot, Item>> = {};
  for (const s of EQUIP_SLOTS) {
    const it = state.equipment[s];
    if (it !== null) out[s] = it;
  }
  return out;
}

/** 로비에서 바꾼 것을 바로 저장한다. 가방에 꺼내 둔 것은 로비를 떠나면 창고로 돌아간다 */
export function lobbySnapshot(p: Profile, state: GameState): Profile {
  const stash = state.containers.find((c) => c.kind === 'stash');
  return {
    ...p,
    stash: [...(stash?.items ?? []), ...state.bag.map((e) => e.item)],
    pocket: state.pocket.map((e) => e.item),
    loadouts: { ...p.loadouts, [state.hero.classId]: equipmentOf(state) },
    lastClass: state.hero.classId,
  };
}

/**
 * 입장 순간: 착용 장비와 가방, 사 둔 소모품은 위험에 노출된다. 도중에 창을 닫으면 사망과 같다.
 * 창고에 남긴 것과 안전 주머니만 저장해 둔다.
 */
export function onEnter(p: Profile, state: GameState): Profile {
  const loadouts = { ...p.loadouts };
  delete loadouts[state.hero.classId];
  const tookAxes = CLASSES[state.hero.classId].items.axe > 0;
  return {
    ...p,
    stash: [...state.stashLeft],
    pocket: state.pocket.map((e) => e.item),
    loadouts,
    supplies: { potion: 0, axe: tookAxes ? 0 : p.supplies.axe },
    lastClass: state.hero.classId,
    runs: p.runs + 1,
  };
}

/** 판이 끝났을 때: 탈출하면 장비 유지 + 가방은 창고로 + 남은 소모품(기본 지급분 초과)은 다음 판으로. 사망하면 안전 주머니만 남는다 */
export function onEnd(p: Profile, state: GameState): Profile {
  const pocket = state.pocket.map((e) => e.item);
  if (state.phase !== 'escaped') return { ...p, stash: [...state.stashLeft], pocket };
  const base = CLASSES[state.hero.classId].items;
  return {
    ...p,
    stash: [...state.stashLeft, ...state.bag.map((e) => e.item)],
    pocket,
    loadouts: { ...p.loadouts, [state.hero.classId]: equipmentOf(state) },
    supplies: { potion: Math.max(0, state.hero.items.potion - base.potion), axe: base.axe > 0 ? Math.max(0, state.hero.items.axe - base.axe) : p.supplies.axe },
    escapes: p.escapes + 1,
  };
}
