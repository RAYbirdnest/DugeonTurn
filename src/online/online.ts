// Firebase 연동 (처음 화면이 뜬 뒤에 따로 불러온다). Google 로그인 · 프로필 서버 저장 · 경매장(즉시 구매가) · 1:1 거래.
//
// 무료 요금제(Spark)라 서버 함수 없이 클라이언트가 Firestore 트랜잭션으로 처리한다.
// 규칙(firestore.rules)이 막을 수 있는 것: 남의 프로필 읽기·쓰기, 남의 매물 가로채기, 남의 거래 칸 고치기.
// 막을 수 없는 것: 조작된 클라이언트가 자기 프로필(골드·창고)을 마음대로 고치는 것. 정식 서비스 전에 서버 함수로 옮긴다.
//
// 문서 구조
//   users/{uid}     본인만 읽고 쓰는 프로필 { profile, updatedAt }
//   players/{uid}   공개 정보 { name, code, updatedAt } — 거래 상대를 코드로 찾는다
//   listings/{id}   경매장 매물 { sellerUid, sellerName, item, price, status(open|sold|cancelled), buyerUid, buyerName, collected, ... }
//   trades/{id}     1:1 거래 { a, b, 이름, status(pending|open|locked|done|cancelled), 양쪽 제안·골드·맡김·확정·받음 }
import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  deleteUser,
  getRedirectResult,
  GoogleAuthProvider,
  reauthenticateWithPopup,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  initializeFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
  type Firestore,
  type Transaction,
} from 'firebase/firestore';
import { cleanItem, cleanNickname, profileFromData, WIPE_GEN, type Profile } from '../profile';

/** 초기화 이전 경매·거래를 건드리려 할 때 */
const WIPED_MSG = '전체 초기화 이전 기록이라 손댈 수 없다';
import { compactStacks } from '../sim/items';
import type { Item } from '../sim/types';
import { AUCTION_FEE_PCT, firebaseConfig, LISTING_DAYS, listingExpired, MAX_LISTINGS, MAX_PRICE } from './config';
import { createSocial, type SocialApi, type SocialState } from './social';
import type { Notice, ServerStatus } from './socialTypes';

export interface Account {
  uid: string;
  name: string;
  /** 거래 상대에게 알려 줄 6자리 코드 */
  code: string;
  /** 사용자가 닉네임을 직접 정했는지 (false면 임시 닉네임 상태) */
  hasNickname: boolean;
}

export interface Listing {
  id: string;
  sellerUid: string;
  sellerName: string;
  item: Item;
  price: number;
  status: 'open' | 'sold' | 'cancelled';
  buyerUid: string | null;
  buyerName: string;
  collected: boolean;
  createdAt: number;
  /** 이 시각(ms)이 지나면 살 수 없고 판매자에게 돌아간다 (올린 지 3일) */
  expiresAt: number;
  /** 전체 초기화 이전 등록품 (보이지 않고 손댈 수 없다) */
  old: boolean;
}

export type Side = 'a' | 'b';

export interface Trade {
  id: string;
  a: string;
  b: string;
  aName: string;
  bName: string;
  status: 'pending' | 'open' | 'locked' | 'done' | 'cancelled';
  aItems: Item[];
  bItems: Item[];
  aGold: number;
  bGold: number;
  /** 제안을 창고에서 빼서 거래에 맡겼는지 */
  aEscrowed: boolean;
  bEscrowed: boolean;
  /** 이 조건으로 확정했는지 (양쪽 다 확정하면 locked) */
  aLocked: boolean;
  bLocked: boolean;
  /** 상대 물건을 받아 갔는지 */
  aClaimed: boolean;
  bClaimed: boolean;
  createdAt: number;
  /** 전체 초기화 이전 거래 (보이지 않고 손댈 수 없다) */
  old: boolean;
}

export interface OnlineCallbacks {
  onAccount(acc: Account | null): void;
  /**
   * 로그인 직후 서버 프로필 (없으면 null: 지금 기기의 프로필을 올린다).
   * behind: 이 기기가 마지막으로 맞춘 뒤 다른 기기·탭이 서버 기록을 바꿨다 (이 기기 기록을 올리면 덮어쓴다)
   */
  onServerProfile(p: Profile | null, behind: boolean): void;
  /** 다른 기기·탭이 서버 기록을 바꿨다: 이 화면은 더 저장하지 않는다 (다시 불러와야 한다) */
  onStale(): void;
  onTrades(list: Trade[]): void;
  onMyListings(list: Listing[]): void;
  /** 친구·채팅·파티가 바뀔 때마다 */
  onSocial(s: SocialState): void;
  /** 점검 상태 (meta/status, 로그인 없이도 받는다) */
  onStatus(s: ServerStatus | null): void;
  /** 공지 (notices, 최신 30개) */
  onNotices(list: Notice[]): void;
  onError(message: string): void;
}

export interface OnlineApi {
  /** 친구·채팅·결투 카드·파티 */
  social: SocialApi;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
  /** 닉네임 변경 (이메일·본명 노출 금지 · players/{uid}와 소셜에 즉시 반영) */
  setNickname(name: string): Promise<string>;
  /** 저장할 때마다 부른다 (0.8초 모아서 올림) */
  pushProfile(p: Profile): void;
  flush(): Promise<void>;
  fetchListings(): Promise<Listing[]>;
  createListing(itemId: number, price: number): Promise<Profile>;
  buyListing(id: string): Promise<Profile>;
  cancelListing(id: string): Promise<Profile>;
  /** 팔린 매물의 대금을 받는다 (수수료 제외) */
  collectSales(): Promise<{ profile: Profile; gold: number; count: number } | null>;
  requestTrade(code: string): Promise<void>;
  respondTrade(id: string, accept: boolean): Promise<void>;
  setOffer(id: string, items: Item[], gold: number): Promise<void>;
  lockOffer(id: string): Promise<Profile>;
  unlockOffer(id: string, refund: boolean): Promise<Profile>;
  cancelTrade(id: string): Promise<Profile | null>;
  /** 거래가 끝났거나 취소됐을 때 내 몫을 정리한다 (받기·돌려받기). 할 일이 없으면 null */
  settleTrade(id: string): Promise<Profile | null>;
  /** 회원 탈퇴: 다시 로그인을 확인한 뒤 서버 기록(프로필·공개 정보·친구·편지함·파티)과 계정을 지운다 */
  deleteAccount(): Promise<void>;
}

// ---- 도우미 ----------------------------------------------------------------

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** uid로 6자리 코드를 만든다 (헷갈리는 글자 제외) */
function codeOf(uid: string): string {
  let h = 2166136261;
  for (let i = 0; i < uid.length; i++) h = Math.imul(h ^ uid.charCodeAt(i), 16777619) >>> 0;
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += CODE_CHARS[h % CODE_CHARS.length];
    h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0;
  }
  return out;
}

/** 닉네임을 정하기 전 임시 이름 (Google 본명·이메일을 절대 쓰지 않는다) */
function defaultNickname(code: string): string {
  return `모험가${code.slice(0, 4)}`;
}

/** 서버 players/{uid}.name이 예전에 저장된 본명·이메일인지 가려낸다 */
function isRealOrEmailName(name: string, u: User): boolean {
  const n = name.trim().toLowerCase();
  if (n === '' || n.includes('@')) return true;
  const dn = (u.displayName ?? '').trim().toLowerCase();
  const em = (u.email?.split('@')[0] ?? '').trim().toLowerCase();
  if (dn !== '' && (n === dn || n === dn.slice(0, 12))) return true;
  if (em !== '' && (n === em || n === em.slice(0, 12))) return true;
  return false;
}

function millis(v: unknown): number {
  if (typeof v === 'object' && v !== null && 'toMillis' in v && typeof (v as { toMillis: unknown }).toMillis === 'function') {
    return (v as { toMillis(): number }).toMillis();
  }
  return 0;
}

/** 서버에 올릴 아이템 (id는 판에 들어갈 때 새로 붙으므로 0 · 유물·네임드·정련·각인·재감정·공허봉인 속성 전부 보존) */
function plainItem(it: Item, depth = 0): Item {
  const out: Item = { id: 0, baseId: it.baseId, rarity: it.rarity, options: it.options.map((o) => ({ ...o })), unique: it.unique === null ? null : { ...it.unique } };
  if (it.count !== undefined) out.count = it.count;
  if (it.name !== undefined && it.name.length > 0) out.name = it.name;
  if (it.artifactId !== undefined) out.artifactId = it.artifactId;
  if (it.rerollCount !== undefined && it.rerollCount > 0) out.rerollCount = it.rerollCount;
  if (it.enhance !== undefined && it.enhance > 0) out.enhance = it.enhance;
  if (it.infusion !== undefined) out.infusion = it.infusion;
  if (it.book !== undefined) out.book = it.book;
  if (depth === 0 && it.sealed !== undefined && it.sealed !== null) out.sealed = plainItem(it.sealed, 1);
  return out;
}

/** 창고에 넣을 때 겹치지 않는 id를 붙인다 */
function withIds(stash: Item[], items: readonly Item[]): Item[] {
  let next = stash.reduce((m, it) => Math.max(m, it.id), 0) + 1;
  return compactStacks([...stash, ...items.map((it) => ({ ...plainItem(it), id: next++ }))]);
}

const FALLBACK_ITEM: Item = { id: 0, baseId: 'goldCoins', rarity: 'plain', options: [], unique: null };

function cleanOnlineItem(raw: unknown): Item | null {
  return cleanItem(raw);
}

function toListing(id: string, d: DocumentData): Listing {
  const cleaned = cleanOnlineItem(d.item);
  return {
    id,
    sellerUid: String(d.sellerUid ?? ''),
    sellerName: String(d.sellerName ?? '?'),
    item: cleaned ?? FALLBACK_ITEM,
    price: Number(d.price ?? 0),
    status: d.status as Listing['status'],
    buyerUid: (d.buyerUid as string | null) ?? null,
    buyerName: String(d.buyerName ?? ''),
    collected: d.collected === true,
    createdAt: millis(d.createdAt),
    expiresAt: millis(d.createdAt) + LISTING_DAYS * 86400000,
    old: d.wipe !== WIPE_GEN,
  };
}

function toTrade(id: string, d: DocumentData): Trade {
  const items = (v: unknown): Item[] =>
    Array.isArray(v)
      ? v
          .map((raw) => {
            const c = cleanOnlineItem(raw);
            if (c === null) return null;
            const rawId = typeof raw === 'object' && raw !== null && 'id' in raw && typeof (raw as { id: unknown }).id === 'number' ? (raw as { id: number }).id : 0;
            return { ...c, id: rawId };
          })
          .filter((x): x is Item => x !== null)
      : [];
  return {
    id,
    a: String(d.a),
    b: String(d.b),
    aName: String(d.aName ?? '?'),
    bName: String(d.bName ?? '?'),
    status: d.status as Trade['status'],
    aItems: items(d.aItems),
    bItems: items(d.bItems),
    aGold: Number(d.aGold ?? 0),
    bGold: Number(d.bGold ?? 0),
    aEscrowed: d.aEscrowed === true,
    bEscrowed: d.bEscrowed === true,
    aLocked: d.aLocked === true,
    bLocked: d.bLocked === true,
    aClaimed: d.aClaimed === true,
    bClaimed: d.bClaimed === true,
    createdAt: millis(d.createdAt),
    old: d.wipe !== WIPE_GEN,
  };
}

export function sideOf(t: Trade, uid: string): Side {
  return t.a === uid ? 'a' : 'b';
}

export function other(s: Side): Side {
  return s === 'a' ? 'b' : 'a';
}

// ---- 시작 ------------------------------------------------------------------

export async function initOnline(cb: OnlineCallbacks): Promise<OnlineApi> {
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db: Firestore = initializeFirestore(app, { ignoreUndefinedProperties: true });
  await setPersistence(auth, browserLocalPersistence).catch(() => undefined);
  let account: Account | null = null;
  let unsub: (() => void)[] = [];
  let pending: Profile | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  /** 로그인 직후 서버 프로필을 받기 전에는 올리지 않는다 (서버 것을 덮어쓰지 않게) */
  let synced = false;
  // ---- 여러 기기·탭 덮어쓰기 막기 ----
  // 서버 기록(profile)에 수정 번호(rev)와 쓴 화면 표시(writer)를 함께 적는다.
  // 내 기록이 바탕으로 한 번호(baseRev)와 서버 번호가 다르고, 쓴 화면도 내가 아니면 다른 기기·탭이 바꾼 것이다.
  // 그때는 이 화면이 더 쓰지 않는다 (나중에 쓴 쪽이 통째로 덮어써서 진행이 사라지거나, 경매장·거래와 섞여 물건이 복사되는 것을 막는다).
  // 수정 번호는 profile 안에 있어 firestore.rules를 바꿀 필요가 없다.
  /** 이 화면(페이지 한 번 열기)의 표시 */
  const writer = Math.random().toString(36).slice(2, 10);
  /** 내 기록이 바탕으로 한 서버 수정 번호 (로그인 전에는 null) */
  let baseRev: number | null = null;
  /** 다른 기기·탭이 기록을 바꿨다: 더 쓰지 않는다 */
  let stale = false;
  const revKey = (uid: string): string => `abyss.rev.${uid}`;
  const revOf = (d: DocumentData | undefined): number => {
    const r = (d?.profile as { rev?: unknown } | undefined)?.rev;
    return typeof r === 'number' && Number.isFinite(r) ? r : 0;
  };
  const writerOf = (d: DocumentData | undefined): string => {
    const w = (d?.profile as { writer?: unknown } | undefined)?.writer;
    return typeof w === 'string' ? w : '';
  };
  /** 이 기기가 마지막으로 서버와 맞춘 번호 (다음에 열 때 로그인 직후 비교한다) */
  function storedRev(uid: string): number | null {
    try {
      const v = window.localStorage.getItem(revKey(uid));
      return v === null ? null : Number(v);
    } catch {
      return null; // 기기 저장소를 못 쓰면 모른다고 본다
    }
  }
  function setBase(uid: string, rev: number): void {
    baseRev = baseRev === null ? rev : Math.max(baseRev, rev);
    try {
      window.localStorage.setItem(revKey(uid), String(baseRev));
    } catch {
      // 기기 저장소를 못 쓰면 다음 로그인 때 비교만 못 한다 (서버 쪽 검사는 그대로)
    }
  }
  /** 서버 문서가 다른 기기·탭이 바꾼 것인가 */
  const foreign = (d: DocumentData | undefined): boolean => baseRev !== null && revOf(d) !== baseRev && writerOf(d) !== writer;
  class StaleError extends Error {
    constructor() {
      super('다른 기기나 다른 탭에서 이 계정의 기록이 바뀌었다. 다시 불러와 주세요');
    }
  }
  function goStale(): void {
    if (stale) return;
    stale = true;
    pending = null;
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    cb.onStale();
  }
  /** 트랜잭션마다: 프로필을 썼을 때 그 번호를 알려 줄 곳 */
  const txWrote = new WeakMap<Transaction, (rev: number) => void>();
  /** 트랜잭션마다: 읽은 서버 수정 번호 */
  const txRev = new WeakMap<Transaction, number>();
  /** 내 프로필을 쓰는 트랜잭션: 다른 기기·탭이 바꿨으면 멈추고, 끝나면 바탕 번호를 올린다 */
  async function profileTx<T>(fn: (tx: Transaction) => Promise<T>): Promise<T> {
    if (stale) throw new StaleError();
    const uid = me().uid;
    let wrote: number | null = null;
    try {
      const out = await runTransaction(db, async (tx) => {
        wrote = null;
        txWrote.set(tx, (r) => {
          wrote = r;
        });
        return fn(tx);
      });
      if (wrote !== null) setBase(uid, wrote);
      return out;
    } catch (e) {
      if (e instanceof StaleError) goStale();
      throw e;
    }
  }

  const fail = (e: unknown): never => {
    const code = typeof e === 'object' && e !== null && 'code' in e ? String((e as { code: unknown }).code) : '';
    if (code === 'permission-denied') throw new Error('서버가 거절했다 (보안 규칙을 확인해 주세요)');
    if (code === 'unavailable') throw new Error('서버에 연결할 수 없다 (인터넷 연결 확인)');
    throw e instanceof Error ? e : new Error(String(e));
  };

  const userRef = (uid: string) => doc(db, 'users', uid);
  const social = createSocial(db, (st) => cb.onSocial(st), (m) => cb.onError(m), fail);

  /** 트랜잭션 안에서 내 프로필을 읽는다 (다른 기기·탭이 바꿨으면 멈춘다) */
  async function readProfile(tx: Transaction, uid: string): Promise<Profile> {
    const snap = await tx.get(userRef(uid));
    const d = snap.data();
    if (foreign(d)) throw new StaleError();
    const p = profileFromData(d?.profile);
    if (p === null) throw new Error('서버 프로필이 없다. 잠시 뒤 다시 시도해 주세요');
    txRev.set(tx, revOf(d));
    return p;
  }

  /** readProfile 다음에만 부른다: 수정 번호를 하나 올려 쓴다 */
  function writeProfile(tx: Transaction, uid: string, p: Profile): void {
    const rev = (txRev.get(tx) ?? 0) + 1;
    tx.set(userRef(uid), { profile: { ...p, rev, writer }, updatedAt: serverTimestamp() }, { merge: true });
    txWrote.get(tx)?.(rev);
  }

  function me(): Account {
    if (account === null) throw new Error('먼저 Google로 로그인해 주세요');
    return account;
  }

  async function flush(): Promise<void> {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    const p = pending;
    pending = null;
    if (p === null || account === null || !synced || stale) return;
    const uid = account.uid;
    try {
      await profileTx(async (tx) => {
        const d = (await tx.get(userRef(uid))).data();
        if (foreign(d)) throw new StaleError();
        txRev.set(tx, revOf(d));
        writeProfile(tx, uid, p);
      });
    } catch (e) {
      if (e instanceof StaleError) return; // profileTx가 이미 알렸다
      // 못 올렸다: 그사이 새 저장이 없으면 잠시 뒤 다시 올린다 (예전 setDoc처럼 연결이 돌아오면 이어서)
      if (pending === null && !stale && account?.uid === uid) {
        pending = p;
        if (timer === null) timer = setTimeout(() => void flush(), 5000);
      }
      cb.onError(e instanceof Error ? e.message : String(e));
    }
  }

  function listen(uid: string): void {
    unsub.forEach((u) => u());
    unsub = [];
    const tradesA = new Map<string, Trade>();
    const tradesB = new Map<string, Trade>();
    const emit = (): void => cb.onTrades([...tradesA.values(), ...tradesB.values()].sort((x, y) => y.createdAt - x.createdAt));
    const onErr = (e: Error): void => cb.onError(e.message);
    unsub.push(
      // 다른 기기·탭이 내 기록을 바꾸면 바로 알아챈다 (내가 쓴 것은 writer로 거른다)
      onSnapshot(
        userRef(uid),
        (snap) => {
          if (foreign(snap.data())) goStale();
        },
        onErr,
      ),
      onSnapshot(
        query(collection(db, 'trades'), where('a', '==', uid)),
        (snap) => {
          tradesA.clear();
          snap.forEach((d) => {
            const t = toTrade(d.id, d.data());
            if (!t.old) tradesA.set(d.id, t);
          });
          emit();
        },
        onErr,
      ),
      onSnapshot(
        query(collection(db, 'trades'), where('b', '==', uid)),
        (snap) => {
          tradesB.clear();
          snap.forEach((d) => {
            const t = toTrade(d.id, d.data());
            if (!t.old) tradesB.set(d.id, t);
          });
          emit();
        },
        onErr,
      ),
      onSnapshot(
        query(collection(db, 'listings'), where('sellerUid', '==', uid)),
        (snap) => {
          const list: Listing[] = [];
          snap.forEach((d) => {
            const l = toListing(d.id, d.data());
            if (!l.old) list.push(l);
          });
          cb.onMyListings(list.sort((x, y) => y.createdAt - x.createdAt));
        },
        onErr,
      ),
    );
  }

  onAuthStateChanged(auth, (u) => {
    void (async () => {
      if (u === null) {
        account = null;
        synced = false;
        baseRev = null;
        unsub.forEach((f) => f());
        unsub = [];
        social.stop();
        cb.onAccount(null);
        return;
      }
      const code = codeOf(u.uid);
      const fallbackName = defaultNickname(code);
      // Google 본명·이메일은 절대 화면·서버에 노출하지 않는다 (불러오는 동안도 임시 닉네임만)
      account = { uid: u.uid, name: fallbackName, code, hasNickname: false };
      cb.onAccount(account);
      try {
        const [playerSnap, userSnap] = await Promise.all([getDoc(doc(db, 'players', u.uid)), getDoc(userRef(u.uid))]);
        const server = profileFromData(userSnap.data()?.profile);
        const serverRev = revOf(userSnap.data());
        const behind = server !== null && storedRev(u.uid) !== serverRev;
        baseRev = null;
        stale = false;
        setBase(u.uid, serverRev);
        const profNick = cleanNickname(server?.nickname);
        const rawPlayerName = typeof playerSnap.data()?.name === 'string' ? cleanNickname(playerSnap.data()?.name) : '';
        const safePlayerName = rawPlayerName !== '' && !isRealOrEmailName(rawPlayerName, u) && !rawPlayerName.startsWith('모험가') ? rawPlayerName : '';
        const chosen = profNick !== '' ? profNick : safePlayerName;
        const hasNickname = chosen !== '';
        const finalName = hasNickname ? chosen : fallbackName;
        account = { uid: u.uid, name: finalName, code, hasNickname };
        cb.onAccount(account);
        // merge: 결투 카드·채팅 시각 같은 다른 칸은 남기고, 본명·이메일이 들어 있었으면 안전한 닉네임으로 덮어쓴다
        await setDoc(doc(db, 'players', u.uid), { name: finalName, code, updatedAt: serverTimestamp(), seen: serverTimestamp() }, { merge: true });
        synced = true;
        cb.onServerProfile(server, behind);
        listen(u.uid);
        social.start(u.uid, finalName, code);
      } catch (e) {
        cb.onError(e instanceof Error ? e.message : String(e));
      }
    })();
  });
  // 점검·공지: 로그인 없이 누구나 읽는다 (Firebase 콘솔에서 고친다)
  onSnapshot(
    doc(db, 'meta', 'status'),
    (snap) => {
      const d = snap.data();
      if (d === undefined) return cb.onStatus(null);
      cb.onStatus({
        maintenance: d.maintenance === true,
        title: typeof d.title === 'string' ? d.title.slice(0, 60) : '',
        message: typeof d.message === 'string' ? d.message.slice(0, 600) : '',
        until: typeof d.until === 'string' ? d.until.slice(0, 60) : '',
        allow: Array.isArray(d.allow) ? d.allow.filter((x: unknown): x is string => typeof x === 'string') : [],
      });
    },
    () => cb.onStatus(null),
  );
  onSnapshot(
    query(collection(db, 'notices'), orderBy('at', 'desc'), limit(30)),
    (snap) => {
      const list: Notice[] = [];
      snap.forEach((d) => {
        const x = d.data();
        list.push({
          id: d.id,
          title: typeof x.title === 'string' ? x.title.slice(0, 80) : '공지',
          body: typeof x.body === 'string' ? x.body.slice(0, 3000) : '',
          at: millis(x.at),
          pinned: x.pinned === true,
        });
      });
      cb.onNotices(list.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.at - a.at));
    },
    () => cb.onNotices([]),
  );

  // 모바일에서 팝업 대신 이동 방식으로 로그인했다가 돌아온 경우
  getRedirectResult(auth).catch((e: unknown) => cb.onError(e instanceof Error ? e.message : String(e)));

  const api: OnlineApi = {
    social: social.api,
    async signIn() {
      const provider = new GoogleAuthProvider();
      try {
        await signInWithPopup(auth, provider);
      } catch (e) {
        const code = typeof e === 'object' && e !== null && 'code' in e ? String((e as { code: unknown }).code) : '';
        // 팝업이 막히는 브라우저(일부 모바일·앱 안 브라우저)는 페이지 이동 방식으로
        if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
          await signInWithRedirect(auth, provider);
          return;
        }
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
        if (code === 'auth/unauthorized-domain') throw new Error('이 주소가 Firebase 승인된 도메인에 없다 (Authentication → 설정 → 승인된 도메인)');
        fail(e);
      }
    },

    async signOut() {
      await flush();
      await fbSignOut(auth);
    },

    async setNickname(name: string) {
      const acc = me();
      const nick = cleanNickname(name);
      if (nick === '') throw new Error('닉네임은 2~12자여야 하며 @는 넣을 수 없다');
      try {
        await setDoc(doc(db, 'players', acc.uid), { name: nick, code: acc.code, updatedAt: serverTimestamp(), seen: serverTimestamp() }, { merge: true });
      } catch (e) {
        fail(e);
      }
      account = { ...acc, name: nick, hasNickname: true };
      social.setName(nick);
      cb.onAccount(account);
      return nick;
    },

    pushProfile(p: Profile) {
      if (account === null) return;
      pending = p;
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => void flush(), 800);
    },

    flush,

    async fetchListings() {
      me();
      try {
        const snap = await getDocs(query(collection(db, 'listings'), where('status', '==', 'open'), limit(200)));
        const list: Listing[] = [];
        snap.forEach((d) => {
          if (cleanOnlineItem(d.data().item) !== null) list.push(toListing(d.id, d.data()));
        });
        return list.filter((l) => !l.old && !listingExpired(l)).sort((x, y) => y.createdAt - x.createdAt);
      } catch (e) {
        return fail(e);
      }
    },

    async createListing(itemId, price) {
      const acc = me();
      if (!Number.isInteger(price) || price <= 0 || price > MAX_PRICE) throw new Error(`가격은 1~${MAX_PRICE}골드`);
      await flush();
      const mine = await getDocs(query(collection(db, 'listings'), where('sellerUid', '==', acc.uid)));
      let open = 0;
      mine.forEach((d) => {
        if (d.data().status === 'open' && d.data().wipe === WIPE_GEN) open++;
      });
      if (open >= MAX_LISTINGS) throw new Error(`동시에 ${MAX_LISTINGS}개까지만 올릴 수 있다`);
      const ref = doc(collection(db, 'listings'));
      try {
        return await profileTx(async (tx) => {
          const p = await readProfile(tx, acc.uid);
          const item = p.stash.find((it) => it.id === itemId);
          if (item === undefined) throw new Error('창고에서 그 물건을 찾지 못했다 (새로고침 후 다시)');
          const next: Profile = { ...p, stash: p.stash.filter((it) => it !== item) };
          writeProfile(tx, acc.uid, next);
          tx.set(ref, {
            wipe: WIPE_GEN,
            sellerUid: acc.uid,
            sellerName: acc.name,
            item: plainItem(item),
            price,
            status: 'open',
            buyerUid: null,
            buyerName: '',
            collected: false,
            createdAt: serverTimestamp(),
          });
          return next;
        });
      } catch (e) {
        return fail(e);
      }
    },

    async buyListing(id) {
      const acc = me();
      await flush();
      try {
        return await profileTx(async (tx) => {
          const ref = doc(db, 'listings', id);
          const snap = await tx.get(ref);
          if (!snap.exists()) throw new Error('없는 매물이다');
          const l = toListing(id, snap.data());
          if (l.old) throw new Error(WIPED_MSG);
          const p = await readProfile(tx, acc.uid);
          if (l.status !== 'open') throw new Error('이미 팔렸거나 내려간 매물이다');
          if (l.sellerUid === acc.uid) throw new Error('내 매물은 살 수 없다 (내 물건 탭에서 취소)');
          if (listingExpired(l)) throw new Error('등록 기한(3일)이 지난 매물이다');
          if (p.gold < l.price) throw new Error('골드가 부족하다');
          tx.update(ref, { status: 'sold', buyerUid: acc.uid, buyerName: acc.name, soldAt: serverTimestamp() });
          const next: Profile = { ...p, gold: p.gold - l.price, stash: withIds(p.stash, [l.item]) };
          writeProfile(tx, acc.uid, next);
          return next;
        });
      } catch (e) {
        return fail(e);
      }
    },

    async cancelListing(id) {
      const acc = me();
      await flush();
      try {
        return await profileTx(async (tx) => {
          const ref = doc(db, 'listings', id);
          const snap = await tx.get(ref);
          if (!snap.exists()) throw new Error('없는 매물이다');
          const l = toListing(id, snap.data());
          if (l.old) throw new Error(WIPED_MSG);
          const p = await readProfile(tx, acc.uid);
          if (l.sellerUid !== acc.uid) throw new Error('내 매물이 아니다');
          if (l.status !== 'open') throw new Error('이미 팔렸다 (대금 받기)');
          tx.update(ref, { status: 'cancelled' });
          const next: Profile = { ...p, stash: withIds(p.stash, [l.item]) };
          writeProfile(tx, acc.uid, next);
          return next;
        });
      } catch (e) {
        return fail(e);
      }
    },

    async collectSales() {
      const acc = me();
      await flush();
      const mine = await getDocs(query(collection(db, 'listings'), where('sellerUid', '==', acc.uid)));
      const todo: string[] = [];
      mine.forEach((d) => {
        const v = d.data();
        // 초기화 이전 판매 대금은 받지 않는다
        if (v.status === 'sold' && v.collected !== true && v.wipe === WIPE_GEN) todo.push(d.id);
      });
      if (todo.length === 0) return null;
      let profile: Profile | null = null;
      let gold = 0;
      for (const id of todo) {
        try {
          const r = await profileTx(async (tx) => {
            const ref = doc(db, 'listings', id);
            const snap = await tx.get(ref);
            const l = toListing(id, snap.data() ?? {});
            if (l.old) throw new Error(WIPED_MSG);
            const p = await readProfile(tx, acc.uid);
            if (l.status !== 'sold' || l.collected) return { p, net: 0 };
            const net = l.price - Math.floor((l.price * AUCTION_FEE_PCT) / 100);
            tx.update(ref, { collected: true });
            const next: Profile = { ...p, gold: p.gold + net };
            writeProfile(tx, acc.uid, next);
            return { p: next, net };
          });
          profile = r.p;
          gold += r.net;
        } catch (e) {
          return fail(e);
        }
      }
      return profile === null ? null : { profile, gold, count: todo.length };
    },

    async deleteAccount() {
      const acc = me();
      const u = auth.currentUser;
      if (u === null) throw new Error('먼저 Google로 로그인해 주세요');
      // 지우기 전에 본인 확인 (최근에 로그인하지 않았으면 Firebase가 계정 삭제를 거절한다)
      try {
        await reauthenticateWithPopup(u, new GoogleAuthProvider());
      } catch (e) {
        const code = typeof e === 'object' && e !== null && 'code' in e ? String((e as { code: unknown }).code) : '';
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') throw new Error('본인 확인을 취소했다');
        fail(e);
      }
      // 지우는 동안 프로필을 다시 올리지 않게
      synced = false;
      pending = null;
      if (timer !== null) clearTimeout(timer);
      timer = null;
      try {
        await social.wipe();
        const mine = await getDocs(query(collection(db, 'listings'), where('sellerUid', '==', acc.uid)));
        for (const d of mine.docs) if (d.data().status === 'open') await updateDoc(d.ref, { status: 'cancelled' });
        await deleteDoc(doc(db, 'players', acc.uid));
        await deleteDoc(userRef(acc.uid));
        await deleteUser(u);
      } catch (e) {
        fail(e);
      }
    },

    async requestTrade(code) {
      const acc = me();
      const c = code.trim().toUpperCase();
      if (c === acc.code) throw new Error('내 코드다');
      const snap = await getDocs(query(collection(db, 'players'), where('code', '==', c), limit(1)));
      if (snap.empty) throw new Error('그 코드의 플레이어가 없다');
      const target = snap.docs[0];
      const name = String(target.data().name ?? '?');
      try {
        await setDoc(doc(collection(db, 'trades')), {
          wipe: WIPE_GEN,
          a: acc.uid,
          b: target.id,
          aName: acc.name,
          bName: name,
          status: 'pending',
          aItems: [],
          bItems: [],
          aGold: 0,
          bGold: 0,
          aEscrowed: false,
          bEscrowed: false,
          aLocked: false,
          bLocked: false,
          aClaimed: false,
          bClaimed: false,
          createdAt: serverTimestamp(),
        });
      } catch (e) {
        fail(e);
      }
    },

    async respondTrade(id, accept) {
      me();
      try {
        await updateDoc(doc(db, 'trades', id), { status: accept ? 'open' : 'cancelled' });
      } catch (e) {
        fail(e);
      }
    },

    async setOffer(id, items, gold) {
      const acc = me();
      try {
        await runTransaction(db, async (tx) => {
          const ref = doc(db, 'trades', id);
          const t = toTrade(id, (await tx.get(ref)).data() ?? {});
          if (t.old) throw new Error(WIPED_MSG);
          const s = sideOf(t, acc.uid);
          if (t.status !== 'open') throw new Error('지금은 제안을 바꿀 수 없다');
          if (t[`${s}Escrowed`]) throw new Error('맡긴 물건을 먼저 내려 주세요');
          // 내 제안이 바뀌면 상대는 다시 확정해야 한다
          tx.update(ref, { [`${s}Items`]: items.map((it) => ({ ...plainItem(it), id: it.id })), [`${s}Gold`]: Math.max(0, Math.floor(gold)), [`${other(s)}Locked`]: false });
        });
      } catch (e) {
        fail(e);
      }
    },

    async lockOffer(id) {
      const acc = me();
      await flush();
      try {
        return await profileTx(async (tx) => {
          const ref = doc(db, 'trades', id);
          const t = toTrade(id, (await tx.get(ref)).data() ?? {});
          if (t.old) throw new Error(WIPED_MSG);
          const p = await readProfile(tx, acc.uid);
          const s = sideOf(t, acc.uid);
          const o = other(s);
          if (t.status !== 'open') throw new Error('지금은 확정할 수 없다');
          let next = p;
          const upd: Record<string, unknown> = { [`${s}Locked`]: true };
          if (!t[`${s}Escrowed`]) {
            // 제안한 물건과 골드를 창고에서 빼서 거래에 맡긴다
            const offer = t[`${s}Items`];
            const gold = t[`${s}Gold`];
            if (p.gold < gold) throw new Error('골드가 부족하다');
            let stash = p.stash;
            for (const it of offer) {
              const found = stash.find((x) => x.id === it.id);
              if (found === undefined) throw new Error('제안한 물건이 창고에 없다 (다시 골라 주세요)');
              stash = stash.filter((x) => x !== found);
            }
            next = { ...p, gold: p.gold - gold, stash };
            writeProfile(tx, acc.uid, next);
            upd[`${s}Escrowed`] = true;
          }
          if (t[`${o}Locked`]) upd.status = 'locked';
          tx.update(ref, upd);
          return next;
        });
      } catch (e) {
        return fail(e);
      }
    },

    async unlockOffer(id, refund) {
      const acc = me();
      await flush();
      try {
        return await profileTx(async (tx) => {
          const ref = doc(db, 'trades', id);
          const t = toTrade(id, (await tx.get(ref)).data() ?? {});
          if (t.old) throw new Error(WIPED_MSG);
          const p = await readProfile(tx, acc.uid);
          const s = sideOf(t, acc.uid);
          if (t.status !== 'open') throw new Error('이미 확정된 거래다');
          const upd: Record<string, unknown> = { [`${s}Locked`]: false, [`${other(s)}Locked`]: false };
          let next = p;
          if (refund && t[`${s}Escrowed`]) {
            next = { ...p, gold: p.gold + t[`${s}Gold`], stash: withIds(p.stash, t[`${s}Items`]) };
            writeProfile(tx, acc.uid, next);
            upd[`${s}Escrowed`] = false;
          }
          tx.update(ref, upd);
          return next;
        });
      } catch (e) {
        return fail(e);
      }
    },

    async cancelTrade(id) {
      const acc = me();
      await flush();
      try {
        return await profileTx(async (tx) => {
          const ref = doc(db, 'trades', id);
          const t = toTrade(id, (await tx.get(ref)).data() ?? {});
          if (t.old) throw new Error(WIPED_MSG);
          const p = await readProfile(tx, acc.uid);
          const s = sideOf(t, acc.uid);
          if (t.status !== 'pending' && t.status !== 'open') throw new Error('이미 확정되어 취소할 수 없다');
          const upd: Record<string, unknown> = { status: 'cancelled' };
          let next: Profile | null = null;
          if (t[`${s}Escrowed`]) {
            next = { ...p, gold: p.gold + t[`${s}Gold`], stash: withIds(p.stash, t[`${s}Items`]) };
            writeProfile(tx, acc.uid, next);
            upd[`${s}Escrowed`] = false;
          }
          tx.update(ref, upd);
          return next;
        });
      } catch (e) {
        return fail(e);
      }
    },

    async settleTrade(id) {
      const acc = me();
      await flush();
      try {
        return await profileTx(async (tx) => {
          const ref = doc(db, 'trades', id);
          const t = toTrade(id, (await tx.get(ref)).data() ?? {});
          if (t.old) throw new Error(WIPED_MSG);
          const s = sideOf(t, acc.uid);
          const o = other(s);
          if (t.status === 'locked' && !t[`${s}Claimed`]) {
            // 양쪽이 확정했다: 상대가 맡긴 물건과 골드를 내 창고로
            const p = await readProfile(tx, acc.uid);
            const next: Profile = { ...p, gold: p.gold + t[`${o}Gold`], stash: withIds(p.stash, t[`${o}Items`]) };
            writeProfile(tx, acc.uid, next);
            tx.update(ref, { [`${s}Claimed`]: true, ...(t[`${o}Claimed`] ? { status: 'done' } : {}) });
            return next;
          }
          if (t.status === 'cancelled' && t[`${s}Escrowed`]) {
            // 취소된 거래: 내가 맡긴 것을 돌려받는다
            const p = await readProfile(tx, acc.uid);
            const next: Profile = { ...p, gold: p.gold + t[`${s}Gold`], stash: withIds(p.stash, t[`${s}Items`]) };
            writeProfile(tx, acc.uid, next);
            tx.update(ref, { [`${s}Escrowed`]: false });
            return next;
          }
          return null;
        });
      } catch (e) {
        return fail(e);
      }
    },
  };
  return api;
}
