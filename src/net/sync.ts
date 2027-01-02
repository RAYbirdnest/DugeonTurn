// 파티 플레이 동기화: 방장 기기의 판(GameState)을 파티원 한 명이 보는 모습으로 잘라 바뀐 부분만 보낸다.
// 파티원 기기는 받은 조각을 자기 state에 덮어써서 그대로 그린다 (파티원 기기에서는 sim을 돌리지 않는다).
import { mateViews } from '../sim/party';
import type { GameEvent, GameState } from '../sim/types';

/** 보내지 않는 칸: 파티 정보(방장만), 내 창고(파티원 것), 이번 틱 이벤트(따로 보냄), 난수 */
const SKIP = new Set(['party', 'squad', 'stashLeft', 'events', 'rng', 'lootRng', 'rival', 'mates']);
/** 원소마다 따로 비교하는 목록 */
const LISTS = new Set(['monsters', 'containers', 'rooms']);
/** 칸마다 비교하는 숫자 배열 */
const ARRS = new Set(['tiles', 'roomOf', 'explored', 'collapsed', 'ground']);

/** 자주 바뀌고 큰 물건: 처음에는 통째로, 다음부터는 안쪽 칸마다 비교해 바뀐 칸만 보낸다 (v7.5, 통신량의 80%가 영웅이었다) */
const SUBS = new Set(['hero', 'turn']);

type Typed = Uint8Array | Int16Array;

export interface ViewCache {
  fields: Map<string, string>;
  subs: Map<string, Map<string, string>>;
  lists: Map<string, string[]>;
  arrs: Map<string, Typed>;
}

export interface ListDelta {
  n: number;
  /** [번호, 값] */
  c: [number, unknown][];
}

export interface ArrDelta {
  /** 통째로 (base64) */
  full?: string;
  kind?: 'u8' | 'i16';
  /** 바뀐 칸만: [번호, 값, 번호, 값, …] */
  p?: number[];
}

export interface SubDelta {
  /** 바뀐 칸 */
  s?: Record<string, unknown>;
  /** 없어진 칸 */
  u?: string[];
}

export interface ViewDelta {
  f?: Record<string, unknown>;
  /** 안쪽 칸만 바뀐 물건 (SUBS) */
  o?: Record<string, SubDelta>;
  l?: Record<string, ListDelta>;
  a?: Record<string, ArrDelta>;
  /** 값이 없어진 칸 (null과 구별한다) */
  u?: string[];
}

export function newCache(): ViewCache {
  return { fields: new Map(), subs: new Map(), lists: new Map(), arrs: new Map() };
}

function b64(a: Typed): string {
  const u8 = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(s);
}

function unb64(s: string, kind: 'u8' | 'i16'): Typed {
  const bin = atob(s);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return kind === 'u8' ? u8 : new Int16Array(u8.buffer);
}

/**
 * 지금 불러온 칸(state.me)이 보는 판에서 지난번 보낸 것과 달라진 부분. 바뀐 게 없으면 null.
 * 처음(빈 cache)이면 판 전체가 나온다.
 */
export function diffView(state: GameState, cache: ViewCache, extra: Record<string, unknown>): ViewDelta | null {
  const d: ViewDelta = {};
  let any = false;
  const rec = state as unknown as Record<string, unknown>;
  const fields: Record<string, unknown> = { ...extra, mates: mateViews(state) };
  for (const k of Object.keys(rec)) {
    if (SKIP.has(k) || LISTS.has(k) || ARRS.has(k)) continue;
    fields[k] = rec[k];
  }
  for (const [k, v] of Object.entries(fields)) {
    if (SUBS.has(k) && v !== undefined && v !== null) {
      const now = new Map<string, string>();
      for (const [q, x] of Object.entries(v)) {
        const s = JSON.stringify(x);
        if (s !== undefined) now.set(q, s);
      }
      const old = cache.subs.get(k);
      cache.subs.set(k, now);
      if (old === undefined) {
        cache.fields.set(k, '');
        (d.f ??= {})[k] = v;
        any = true;
        continue;
      }
      const sub: SubDelta = {};
      for (const [q, s] of now) if (old.get(q) !== s) (sub.s ??= {})[q] = (v as Record<string, unknown>)[q];
      for (const q of old.keys()) if (!now.has(q)) (sub.u ??= []).push(q);
      if (sub.s === undefined && sub.u === undefined) continue;
      (d.o ??= {})[k] = sub;
      any = true;
      continue;
    }
    cache.subs.delete(k);
    if (v === undefined) {
      if (!cache.fields.delete(k)) continue;
      (d.u ??= []).push(k);
      any = true;
      continue;
    }
    const s = JSON.stringify(v);
    if (cache.fields.get(k) === s) continue;
    cache.fields.set(k, s);
    (d.f ??= {})[k] = v;
    any = true;
  }
  for (const k of LISTS) {
    const list = rec[k] as unknown[];
    // 처음에는 빈 목록도 보낸다 (받는 쪽에 목록이 있어야 한다)
    const first = !cache.lists.has(k);
    const prev = cache.lists.get(k) ?? [];
    const next: string[] = new Array<string>(list.length);
    const c: [number, unknown][] = [];
    for (let i = 0; i < list.length; i++) {
      const s = JSON.stringify(list[i]);
      next[i] = s;
      if (prev[i] !== s) c.push([i, list[i]]);
    }
    if (first || c.length > 0 || prev.length !== list.length) {
      (d.l ??= {})[k] = { n: list.length, c };
      any = true;
    }
    cache.lists.set(k, next);
  }
  for (const k of ARRS) {
    const a = rec[k] as Typed;
    const prev = cache.arrs.get(k);
    const kind = a instanceof Int16Array ? 'i16' : 'u8';
    if (prev === undefined || prev.length !== a.length) {
      (d.a ??= {})[k] = { full: b64(a), kind };
      cache.arrs.set(k, a.slice());
      any = true;
      continue;
    }
    const p: number[] = [];
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== prev[i]) {
        p.push(i, a[i]);
        prev[i] = a[i];
      }
    }
    if (p.length > 0) {
      (d.a ??= {})[k] = p.length > a.length / 2 ? { full: b64(a), kind } : { p };
      any = true;
    }
  }
  return any ? d : null;
}

/** 받은 조각을 state에 덮어쓴다 (처음에는 빈 객체에 판 전체) */
export function applyView(state: GameState, d: ViewDelta): void {
  const rec = state as unknown as Record<string, unknown>;
  for (const k of d.u ?? []) delete rec[k];
  if (d.f !== undefined) for (const [k, v] of Object.entries(d.f)) rec[k] = v;
  if (d.o !== undefined) {
    for (const [k, sub] of Object.entries(d.o)) {
      // 새 물건으로 바꾼다 (예전 물건을 들고 있는 화면 코드가 섞이지 않게)
      const next = { ...(rec[k] as Record<string, unknown>), ...sub.s };
      for (const q of sub.u ?? []) delete next[q];
      rec[k] = next;
    }
  }
  if (d.l !== undefined) {
    for (const [k, ld] of Object.entries(d.l)) {
      const list = ((rec[k] as unknown[] | undefined) ?? []).slice(0, ld.n);
      for (const [i, v] of ld.c) list[i] = v;
      rec[k] = list;
    }
  }
  if (d.a !== undefined) {
    for (const [k, ad] of Object.entries(d.a)) {
      if (ad.full !== undefined) rec[k] = unb64(ad.full, ad.kind ?? 'u8');
      else if (ad.p !== undefined) {
        const a = rec[k] as Typed;
        for (let i = 0; i < ad.p.length; i += 2) a[ad.p[i]] = ad.p[i + 1];
      }
    }
  }
}

// ---- 주고받는 말 ----------------------------------------------------------------

import type { ClassId, Difficulty, DungeonTheme } from '../sim/data';
import type { Cmd, EquipSlot, Item } from '../sim/types';

/** 투기장에 나설 싸움꾼: 같은 조건이면 무기 계열만, 아니면 내 모험가와 장비 (방장이 검사한다) */
export interface DuelGear {
  even: boolean;
  name: string;
  /** 단 칭호 (업적 id) */
  title?: string;
  face: number;
  family: ClassId;
  perks?: string[];
  adv?: unknown;
  loadout?: Partial<Record<EquipSlot, Item>>;
}

/** 파티원 → 방장 */
export type GuestMsg =
  /** build: 게임 빌드 번호 (방장과 다르면 함께 들어갈 수 없다) */
  /** adv: 모험가 정보 (v1.0, 방장이 cleanAdvHero로 범위를 검사한다) */
  | { t: 'join'; run: string; build?: string; name: string; classId: ClassId; perks: string[]; skills?: string[]; camp?: unknown; loadout: Partial<Record<EquipSlot, Item>>; bag: Item[]; pocket: Item[]; adv?: unknown }
  | { t: 'nojoin'; run: string; why: string }
  | { t: 'cmd'; c: Exclude<Cmd, null> }
  | { t: 'leave' }
  /** 투기장 (v7.2): 겨루자고 한다 · 받아들인다(내 싸움꾼) · 거절 · 고른 것 · 나감 */
  | { t: 'dwish'; build: string; f: DuelGear }
  | { t: 'dyes'; build: string; f: DuelGear }
  | { t: 'dno'; why: string }
  | { t: 'dcmd'; c: Exclude<Cmd, null> }
  | { t: 'dbye' }
  /** 끝난 뒤: 한 번 더 겨루고 싶다 */
  | { t: 'dagain' }
  /** 로비: 내가 고른 초상화 (faces.ts 번호, v6.5) */
  | { t: 'face'; n: number; w?: string }
  /** 내 판이 끝났다: 남은 파티원을 관전한다 (on=false면 그만) */
  | { t: 'watch'; on: boolean };

/** 방장 → 파티원 */
export type HostMsg =
  | { t: 'prep'; run: string; difficulty?: Difficulty; dungeonTheme?: DungeonTheme; build?: string; deep?: number }
  /** 방장이 고른 던전 난이도 (나이트메어면 파티원도 입장비를 낸다) */
  | { t: 'diff'; d: Difficulty; theme?: DungeonTheme; deep?: number }
  /** 로비: 방장이 고른 초상화 */
  | { t: 'face'; n: number; w?: string }
  | { t: 'start'; run: string; v: ViewDelta }
  | { t: 'snap'; v: ViewDelta | null; ev: GameEvent[] }
  | { t: 'cancel'; why: string }
  | { t: 'end'; why: string }
  /** 투기장: 겨루자고 한다 · 거절 · 시작 · 한 차례 · 상대가 나감 */
  | { t: 'dask'; build: string; even: boolean }
  | { t: 'dno'; why: string }
  | { t: 'dstart'; v: ViewDelta; name: string }
  | { t: 'dsnap'; v: ViewDelta | null; ev: GameEvent[]; c: Cmd; fresh: boolean }
  | { t: 'dbye' }
  /** 끝난 뒤: 한 번 더 겨루고 싶다 */
  | { t: 'dagain' }
  /** 관전: 보고 있는 파티원의 판 (reset이면 처음부터 전체, ev는 이번 틱 전투 연출) */
  | { t: 'watch'; v: ViewDelta; reset: boolean; name: string }
  | { t: 'unwatch' };

/** 파티원 칸의 정보 (보는 판에 덧붙여 보낸다) */
export interface SlotExtra {
  /** 쓰러진 뒤 남은 턴 · 일으키는 손길 */
  downTicks: number;
  revive: number;
  /** 이번 턴에 행동했다 · 행동한 뒤 동료를 기다려야 한다 · 막기 패턴을 할 차례다 · 내려가자고 했다 */
  acted: boolean;
  hold: boolean;
  guarding: boolean;
  wantDown: boolean;
  /** 이번에 남은 시간 (key가 바뀌면 새로 센다). 없으면 기다리는 사람이 없다 */
  due: { key: number; ms: number } | null;
}
