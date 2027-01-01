// 이어하기 (v9.4): 혼자 하는 판을 턴마다 기기에 저장해 두었다가, 창이 닫혀도 그 턴부터 이어서 한다.
// 저장은 늘 마지막 한 턴만 남기고, 판이 끝나면 바로 지운다. 난수도 함께 저장되므로 껐다 켜도 결과는 바뀌지 않는다.
// 같은 판을 두 번 끝내지 못하게: 프로필의 openRun 번호와 같은 판만 잇고(서버 기록에도 남는다), 한 기기에서는 한 창만 잡는다.
import { cleanItemList } from './profile';
import { step } from './sim/sim';
import type { GameState, Item } from './sim/types';

/** 판의 모양이 크게 바뀌어 예전 저장을 이을 수 없게 되면 하나 올린다 (들고 간 것을 창고로 돌려준다) */
const RUN_FORM = 1;
const KEY = 'abyss.run';
const KIT_KEY = 'abyss.run.kit';
const BAD_KEY = 'abyss.run.bad';
const LOCK = 'abyss-run';

export interface RunMeta {
  id: string;
  /** 시작한 계정 (로그인 전이면 null) */
  uid: string | null;
}
export interface SavedRun extends RunMeta {
  /** 저장한 게임 버전 */
  version: string;
  /** 이번 판에 처음 본 것 (도감) */
  live: string[];
  /** 읽지 못했거나 이을 수 없으면 null */
  state: GameState | null;
  /** 들어갈 때 들고 간 것 */
  kit: Item[];
}

// ---- 판을 글로 --------------------------------------------------------------------

const TYPES = { Uint8Array, Int16Array, Int32Array } as const;
type TypeName = keyof typeof TYPES;

function pack(a: ArrayBufferView): { $: string; d: string } {
  const u8 = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return { $: a.constructor.name, d: btoa(s) };
}

/** 지도처럼 큰 칸 배열은 짧은 글로 바꾼다 (모두 판의 맨 위 칸에 있다) */
export function packState(state: GameState): string {
  const out: Record<string, unknown> = { ...state, events: [] };
  for (const [k, v] of Object.entries(out)) if (ArrayBuffer.isView(v)) out[k] = pack(v);
  return JSON.stringify(out);
}

export function unpackState(raw: string): GameState | null {
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    for (const [k, v] of Object.entries(o)) {
      if (typeof v !== 'object' || v === null || !('$' in v) || !('d' in v)) continue;
      const T = TYPES[(v as { $: string }).$ as TypeName];
      if (T === undefined) return null;
      const bin = atob((v as { d: string }).d);
      const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      o[k] = new T(u8.buffer);
    }
    const s = o as unknown as GameState;
    return s.hero !== undefined && s.turn !== undefined && Array.isArray(s.monsters) && s.tiles.length === s.width * s.height && s.phase === 'explore' ? s : null;
  } catch {
    return null;
  }
}

// ---- 기기에 쓰고 읽기 ----------------------------------------------------------------

/** 들어간 순간 한 번: 들고 간 것을 적어 둔다 (이을 수 없게 됐을 때 돌려준다) */
export function keepKit(m: RunMeta, kit: readonly Item[]): void {
  try {
    window.localStorage.setItem(KIT_KEY, JSON.stringify({ ...m, kit }));
  } catch {
    // 자리가 없으면 keepRun도 실패하고, 그때 부른 쪽이 안다
  }
}

/** 마지막 한 턴만 남긴다. 저장하지 못했으면 false */
export function keepRun(m: RunMeta, state: GameState, version: string, live: readonly string[]): boolean {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...m, form: RUN_FORM, version, live, state: packState(state) }));
    return true;
  } catch {
    return false;
  }
}

export function dropRun(): void {
  try {
    window.localStorage.removeItem(KEY);
    window.localStorage.removeItem(KIT_KEY);
    window.localStorage.removeItem(BAD_KEY);
  } catch {
    // 지울 것이 없다
  }
}

/** 이 판을 그리거나 굴리다 오류로 멈췄다: 다시 켰을 때 잇지 않고 들고 간 것을 돌려준다 */
export function spoilRun(id: string): void {
  try {
    window.localStorage.setItem(BAD_KEY, id);
  } catch {
    // 적지 못하면 평소처럼 잇는다
  }
}

const obj = (raw: string | null): Record<string, unknown> | null => {
  if (raw === null) return null;
  try {
    const v: unknown = JSON.parse(raw);
    return typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
};

/** 저장해 둔 판 (없으면 null) */
export function readRun(version: string): SavedRun | null {
  let run: Record<string, unknown> | null = null;
  let kit: Record<string, unknown> | null = null;
  let bad: string | null = null;
  try {
    run = obj(window.localStorage.getItem(KEY));
    kit = obj(window.localStorage.getItem(KIT_KEY));
    bad = window.localStorage.getItem(BAD_KEY);
  } catch {
    return null;
  }
  const head = run ?? kit;
  if (head === null || typeof head.id !== 'string') return null;
  const sameKit = kit !== null && kit.id === head.id;
  const from = typeof run?.version === 'string' ? run.version : '';
  let state = run !== null && run.form === RUN_FORM && typeof run.state === 'string' ? unpackState(run.state) : null;
  // 그사이 게임이 바뀌었으면 몇 턴 굴려 보고 멀쩡할 때만 잇는다
  if (state !== null && (bad === head.id || (from !== version && !runsFine(state)))) state = null;
  return {
    id: head.id,
    uid: typeof head.uid === 'string' ? head.uid : null,
    version: from,
    live: Array.isArray(run?.live) ? run.live.filter((x): x is string => typeof x === 'string') : [],
    state,
    kit: sameKit ? cleanItemList(kit?.kit, 120) : [],
  };
}

/** 베껴서 몇 턴 굴려 본다 */
function runsFine(state: GameState): boolean {
  try {
    const s = structuredClone(state);
    for (const cmd of [{ kind: 'wait' }, { kind: 'tact', action: 'basic' }, { kind: 'move', dir: 'left' }, { kind: 'move', dir: 'right' }, { kind: 'wait' }] as const) {
      if (s.phase !== 'explore') break;
      step(s, cmd);
      if (!Number.isFinite(s.hero.hp) || !Number.isFinite(s.hero.maxHp)) return false;
    }
    return true;
  } catch {
    return false;
  }
}

// ---- 한 기기에서는 한 창만 --------------------------------------------------------------

let letGo: (() => void) | null = null;

/** 이 창이 판을 잡는다. 다른 창이 하고 있으면 false. 창이 닫히면 저절로 풀린다 */
export function holdRun(): Promise<boolean> {
  if (letGo !== null) return Promise.resolve(true);
  const locks = (navigator as { locks?: LockManager }).locks;
  if (locks === undefined) return Promise.resolve(true);
  return new Promise((resolve) => {
    void locks
      .request(LOCK, { ifAvailable: true }, (lock) => {
        if (lock === null) {
          resolve(false);
          return undefined;
        }
        return new Promise<void>((free) => {
          letGo = free;
          resolve(true);
        });
      })
      .catch(() => resolve(true));
  });
}

export function freeRun(): void {
  letGo?.();
  letGo = null;
}
