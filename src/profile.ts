// 판과 판 사이에 남는 것: 창고, 직업별 장비, 안전 주머니. 지금은 브라우저(localStorage)에 저장한다.
// 기획서대로라면 Firebase 서버에 두고 입장·탈출 때 서버가 검증한다 (다음 단계).
import type { ClassId } from './sim/data';
import { EQUIP_SLOTS } from './sim/inventory';
import type { EquipSlot, GameState, Item } from './sim/types';

export interface Profile {
  version: 1;
  stash: Item[];
  pocket: Item[];
  loadouts: Partial<Record<ClassId, Partial<Record<EquipSlot, Item>>>>;
  runs: number;
  escapes: number;
}

const KEY = 'dungeonturn.profile.v1';

export function emptyProfile(): Profile {
  return { version: 1, stash: [], pocket: [], loadouts: {}, runs: 0, escapes: 0 };
}

export function loadProfile(): Profile {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw !== null) {
      const p = JSON.parse(raw) as Profile;
      if (p !== null && p.version === 1) return p;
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

/**
 * 입장 순간: 착용 장비와 가방은 위험에 노출된다. 도중에 창을 닫으면 사망과 같다.
 * 창고에 남긴 것과 안전 주머니만 저장해 둔다.
 */
export function onEnter(p: Profile, state: GameState): Profile {
  const loadouts = { ...p.loadouts };
  delete loadouts[state.hero.classId];
  return { ...p, stash: [...state.stashLeft], pocket: state.pocket.map((e) => e.item), loadouts, runs: p.runs + 1 };
}

/** 판이 끝났을 때: 탈출하면 장비 유지 + 가방은 창고로. 사망하면 잃고 안전 주머니만 남는다 */
export function onEnd(p: Profile, state: GameState): Profile {
  const pocket = state.pocket.map((e) => e.item);
  if (state.phase !== 'escaped') return { ...p, stash: [...state.stashLeft], pocket };
  return {
    ...p,
    stash: [...state.stashLeft, ...state.bag.map((e) => e.item)],
    pocket,
    loadouts: { ...p.loadouts, [state.hero.classId]: equipmentOf(state) },
    escapes: p.escapes + 1,
  };
}
