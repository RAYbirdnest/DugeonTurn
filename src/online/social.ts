// 소셜 (Firestore): 친구 · 접속 표시 · 전체 채팅 · 귓속말 · 파티(대기실) · 결투 카드 · 신고.
// 무료 요금제라 서버 함수 없이 클라이언트가 쓰고, 보안 규칙(firestore.rules)이 남의 것을 고치지 못하게 막는다.
// 도배 제한: 채팅·귓속말은 players/{uid}.chatAt을 같은 묶음 쓰기로 갱신하고, 규칙이 2초 안에 다시 쓰는 것을 거절한다.
//
// 문서 구조
//   players/{uid}          { name, code, updatedAt, seen(접속 신호), chatAt(마지막 채팅), duel(결투 카드), duelAt }
//   friends/{uidA_uidB}    { a(신청한 사람), b, aName, bName, status(pending|accepted), at } — 문서 id는 두 uid를 정렬해서 잇는다
//   chat/{id}              전체 채팅 { uid, name, text, at }
//   users/{uid}/inbox/{id} 귓속말 { from, fromName, to, toName, text, at, out(내가 보낸 사본) }
//   parties/{id}           { leader, members[], names{}, ready{}, invites[], at } — 최대 2명 (임시)
//   parties/{id}/msgs/{id} 파티 채팅 { uid, name, text, at }
//   reports/{id}           신고 { by, target, targetName, text, at } (쓰기만)
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteField,
  doc,
  getCountFromServer,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Firestore,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import type { DuelCard } from '../duel';
import { cleanLoadout, WIPE_GEN } from '../profile';
import { PLAYABLE_CLASSES, type ClassId } from '../sim/data';
import type { EquipSlot, Item } from '../sim/types';

import { guestLink, hostLink } from './p2p';
import { CHAT_MAX, ONLINE_MS, PARTY_MAX, type ChatChannel, type ChatMsg, type Friend, type NetHandlers, type NetLink, type Party, type SocialState } from './socialTypes';

export type { ChatChannel, ChatMsg, Friend, Party, SocialState };
export { CHAT_MAX, ONLINE_MS, PARTY_MAX };

const HEARTBEAT_MS = 90 * 1000;
const CHAT_GAP_MS = 2000;

export interface SocialApi {
  /** 코드로 친구 요청 (상대가 먼저 보냈으면 바로 친구) */
  addFriend(code: string): Promise<string>;
  /** 채팅에서 이름을 눌러 친구 요청 */
  addFriendUid(uid: string, name: string): Promise<string>;
  respondFriend(id: string, accept: boolean): Promise<void>;
  removeFriend(id: string): Promise<void>;
  sendChat(ch: ChatChannel, text: string, to?: { uid: string; name: string }): Promise<void>;
  report(target: { uid: string; name: string }, text: string): Promise<void>;
  publishDuel(card: Omit<DuelCard, 'uid' | 'at' | 'name'>): Promise<void>;
  fetchDuelists(): Promise<DuelCard[]>;
  createParty(): Promise<void>;
  inviteParty(uid: string): Promise<void>;
  respondParty(id: string, accept: boolean): Promise<void>;
  leaveParty(): Promise<void>;
  setReady(on: boolean): Promise<void>;
  kick(uid: string): Promise<void>;
  /** 파티 플레이 연결: 방장은 파티원 전부와, 파티원은 방장과 (지금 파티 기준) */
  link(h: NetHandlers): NetLink | null;
}

function millis(v: unknown): number {
  if (typeof v === 'object' && v !== null && 'toMillis' in v && typeof (v as { toMillis: unknown }).toMillis === 'function') {
    return (v as { toMillis(): number }).toMillis();
  }
  return 0;
}

/** 아직 서버에 안 올라간 내 글도 시각이 보이게 (예상 시각) */
function dataOf(d: QueryDocumentSnapshot): DocumentData {
  return d.data({ serverTimestamps: 'estimate' });
}

function str(v: unknown, max: number, fallback = ''): string {
  return typeof v === 'string' ? v.slice(0, max) : fallback;
}

function toParty(id: string, d: DocumentData): Party {
  const arr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  const rec = <T>(v: unknown, ok: (x: unknown) => x is T): Record<string, T> => {
    const out: Record<string, T> = {};
    if (typeof v === 'object' && v !== null) for (const [k, x] of Object.entries(v)) if (ok(x)) out[k] = x;
    return out;
  };
  return {
    id,
    leader: str(d.leader, 64),
    members: arr(d.members),
    names: rec(d.names, (x): x is string => typeof x === 'string'),
    ready: rec(d.ready, (x): x is boolean => typeof x === 'boolean'),
    invites: arr(d.invites),
    at: millis(d.at),
  };
}

function pairId(a: string, b: string): string {
  return a < b ? `${a}_${b}` : `${b}_${a}`;
}

export interface SocialHandle {
  api: SocialApi;
  start(uid: string, name: string, code: string): void;
  stop(): void;
  /** 닉네임 변경을 소셜 상태와 현재 파티에 반영한다 */
  setName(name: string): void;
  /** 회원 탈퇴: 친구 관계·파티·받은 편지함을 지운다 */
  wipe(): Promise<void>;
}

export function createSocial(db: Firestore, onChange: (s: SocialState) => void, onError: (msg: string) => void, fail: (e: unknown) => never): SocialHandle {
  let me: { uid: string; name: string; code: string } | null = null;
  let unsub: (() => void)[] = [];
  let partyUnsub: (() => void) | null = null;
  const presence = new Map<string, () => void>();
  const seen = new Map<string, { name: string; code: string; seen: number }>();
  let heartbeat: ReturnType<typeof setInterval> | null = null;
  let onlineTimer: ReturnType<typeof setInterval> | null = null;
  let lastSent = 0;

  const st: SocialState = { friends: [], all: [], dms: [], party: null, partyChat: [], invites: [], onlineCount: null };
  // 접속 시점에 이미 쌓여 있던 이전 채팅(전체·파티·귓속말)을 숨기고, 접속 이후 새 대화만 보여 준다
  let sessionAt = 0;
  let allReady = false;
  let dmReady = false;
  const oldAllIds = new Set<string>();
  const oldDmIds = new Set<string>();
  const friendsA = new Map<string, DocumentData>();
  const friendsB = new Map<string, DocumentData>();

  const emit = (): void => onChange({ ...st });
  const onErr = (e: Error): void => onError(e.message);

  function user(): { uid: string; name: string; code: string } {
    if (me === null) throw new Error('먼저 Google로 로그인해 주세요');
    return me;
  }

  /** 친구 목록을 다시 만들고, 친구의 접속 신호를 듣는다 */
  function rebuildFriends(): void {
    if (me === null) return;
    const uid = me.uid;
    const out: Friend[] = [];
    for (const [id, d] of [...friendsA, ...friendsB]) {
      const mine = d.a === uid;
      const other = String(mine ? d.b : d.a);
      const p = seen.get(other);
      const seenAt = p?.seen ?? 0;
      out.push({
        id,
        uid: other,
        name: p?.name ?? str(mine ? d.bName : d.aName, 24, '?'),
        code: p?.code ?? '',
        status: d.status === 'accepted' ? 'accepted' : 'pending',
        incoming: !mine,
        online: seenAt > 0 && Date.now() - seenAt < ONLINE_MS,
        seenAt,
      });
    }
    // 접속 신호는 친구가 된 사람만 듣는다
    const want = new Set(out.filter((f) => f.status === 'accepted').map((f) => f.uid));
    for (const [u, stop] of presence) {
      if (!want.has(u)) {
        stop();
        presence.delete(u);
      }
    }
    for (const u of want) {
      if (presence.has(u)) continue;
      presence.set(
        u,
        onSnapshot(
          doc(db, 'players', u),
          (snap) => {
            const d = snap.data();
            if (d === undefined) return;
            seen.set(u, { name: str(d.name, 24, '?'), code: str(d.code, 6), seen: millis(d.seen) });
            rebuildFriends();
          },
          onErr,
        ),
      );
    }
    out.sort((x, y) => Number(y.online) - Number(x.online) || y.seenAt - x.seenAt || x.name.localeCompare(y.name, 'ko'));
    st.friends = out;
    emit();
  }

  function listenParty(p: Party | null): void {
    const prev = st.party?.id ?? null;
    st.party = p;
    if ((p?.id ?? null) === prev) {
      emit();
      return;
    }
    partyUnsub?.();
    partyUnsub = null;
    st.partyChat = [];
    if (p !== null) {
      let partyReady = false;
      const oldPartyIds = new Set<string>();
      partyUnsub = onSnapshot(
        query(collection(db, 'parties', p.id, 'msgs'), orderBy('at', 'desc'), limit(40)),
        (snap) => {
          if (!partyReady) {
            partyReady = true;
            for (const d of snap.docs) oldPartyIds.add(d.id);
            st.partyChat = [];
            emit();
            return;
          }
          st.partyChat = snap.docs
            .filter((d) => !oldPartyIds.has(d.id))
            .map((d) => {
              const x = dataOf(d);
              return { id: d.id, ch: 'party' as const, uid: str(x.uid, 64), name: str(x.name, 24, '?'), text: str(x.text, CHAT_MAX), at: millis(x.at) };
            })
            .filter((m) => m.at === 0 || m.at >= sessionAt - 5000)
            .reverse();
          emit();
        },
        onErr,
      );
    }
    emit();
  }

  async function refreshOnlineCount(): Promise<void> {
    if (me === null) return;
    try {
      const cutoff = Timestamp.fromMillis(Date.now() - ONLINE_MS);
      const snap = await getCountFromServer(query(collection(db, 'players'), where('seen', '>=', cutoff)));
      if (me === null) return;
      st.onlineCount = Math.max(1, snap.data().count);
      emit();
    } catch {
      // 일시적인 네트워크·권한 오류는 기존 표시를 유지한다
    }
  }

  function start(uid: string, name: string, code: string): void {
    stop();
    me = { uid, name, code };
    sessionAt = Date.now();
    allReady = false;
    dmReady = false;
    oldAllIds.clear();
    oldDmIds.clear();
    const ping = async (): Promise<void> => {
      if (me === null || (typeof document !== 'undefined' && document.visibilityState !== 'visible')) return;
      await updateDoc(doc(db, 'players', me.uid), { seen: serverTimestamp() }).catch(() => undefined);
    };
    void ping().then(() => refreshOnlineCount());
    heartbeat = setInterval(() => {
      void ping();
    }, HEARTBEAT_MS);
    onlineTimer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      void refreshOnlineCount();
    }, 60 * 1000);
    unsub.push(
      onSnapshot(
        query(collection(db, 'friends'), where('a', '==', uid)),
        (snap) => {
          friendsA.clear();
          snap.forEach((d) => friendsA.set(d.id, d.data()));
          rebuildFriends();
        },
        onErr,
      ),
      onSnapshot(
        query(collection(db, 'friends'), where('b', '==', uid)),
        (snap) => {
          friendsB.clear();
          snap.forEach((d) => friendsB.set(d.id, d.data()));
          rebuildFriends();
        },
        onErr,
      ),
      onSnapshot(
        query(collection(db, 'chat'), orderBy('at', 'desc'), limit(50)),
        (snap) => {
          if (!allReady) {
            allReady = true;
            for (const d of snap.docs) oldAllIds.add(d.id);
            st.all = [];
            emit();
            return;
          }
          st.all = snap.docs
            .filter((d) => !oldAllIds.has(d.id))
            .map((d) => {
              const x = dataOf(d);
              return { id: d.id, ch: 'all' as const, uid: str(x.uid, 64), name: str(x.name, 24, '?'), text: str(x.text, CHAT_MAX), at: millis(x.at) };
            })
            .filter((m) => m.at === 0 || m.at >= sessionAt - 5000)
            .reverse();
          emit();
        },
        onErr,
      ),
      onSnapshot(
        query(collection(db, 'users', uid, 'inbox'), orderBy('at', 'desc'), limit(60)),
        (snap) => {
          if (!dmReady) {
            dmReady = true;
            for (const d of snap.docs) oldDmIds.add(d.id);
            st.dms = [];
            emit();
            return;
          }
          st.dms = snap.docs
            .filter((d) => !oldDmIds.has(d.id))
            .map((d) => {
              const x = dataOf(d);
              const out = x.out === true;
              return {
                id: d.id,
                ch: 'dm' as const,
                uid: str(x.from, 64),
                name: str(x.fromName, 24, '?'),
                text: str(x.text, CHAT_MAX),
                at: millis(x.at),
                peerUid: out ? str(x.to, 64) : str(x.from, 64),
                peerName: out ? str(x.toName, 24, '?') : str(x.fromName, 24, '?'),
                out,
              };
            })
            .filter((m) => m.at === 0 || m.at >= sessionAt - 5000)
            .reverse();
          emit();
        },
        onErr,
      ),
      onSnapshot(
        query(collection(db, 'parties'), where('members', 'array-contains', uid)),
        (snap) => listenParty(snap.empty ? null : toParty(snap.docs[0].id, snap.docs[0].data())),
        onErr,
      ),
      onSnapshot(
        query(collection(db, 'parties'), where('invites', 'array-contains', uid)),
        (snap) => {
          st.invites = snap.docs.map((d) => toParty(d.id, d.data()));
          emit();
        },
        onErr,
      ),
    );
  }

  function stop(): void {
    unsub.forEach((f) => f());
    unsub = [];
    partyUnsub?.();
    partyUnsub = null;
    for (const f of presence.values()) f();
    presence.clear();
    seen.clear();
    friendsA.clear();
    friendsB.clear();
    if (heartbeat !== null) clearInterval(heartbeat);
    heartbeat = null;
    if (onlineTimer !== null) clearInterval(onlineTimer);
    onlineTimer = null;
    me = null;
    st.friends = [];
    st.all = [];
    st.dms = [];
    st.party = null;
    st.partyChat = [];
    st.invites = [];
    st.onlineCount = null;
    emit();
  }

  async function findByCode(code: string): Promise<{ uid: string; name: string }> {
    const c = code.trim().toUpperCase();
    const snap = await getDocs(query(collection(db, 'players'), where('code', '==', c), limit(1)));
    if (snap.empty) throw new Error('그 코드의 플레이어가 없다');
    return { uid: snap.docs[0].id, name: str(snap.docs[0].data().name, 24, '?') };
  }

  const api: SocialApi = {
    async addFriend(code) {
      const u = user();
      if (code.trim().toUpperCase() === u.code) throw new Error('내 코드다');
      const target = await findByCode(code);
      return api.addFriendUid(target.uid, target.name);
    },

    async addFriendUid(uid, name) {
      const u = user();
      if (uid === u.uid) throw new Error('나 자신이다');
      const target = { uid, name };
      const ref = doc(db, 'friends', pairId(u.uid, target.uid));
      try {
        return await runTransaction(db, async (tx) => {
          const snap = await tx.get(ref);
          if (snap.exists()) {
            const d = snap.data();
            if (d.status === 'accepted') return `${target.name}님과 이미 친구다`;
            if (d.b === u.uid) {
              tx.update(ref, { status: 'accepted', at: serverTimestamp() });
              return `${target.name}님과 친구가 되었다`;
            }
            return `${target.name}님에게 이미 요청을 보냈다`;
          }
          tx.set(ref, { a: u.uid, b: target.uid, aName: u.name, bName: target.name, status: 'pending', at: serverTimestamp() });
          return `${target.name}님에게 친구 요청을 보냈다`;
        });
      } catch (e) {
        return fail(e);
      }
    },

    async respondFriend(id, accept) {
      user();
      try {
        const ref = doc(db, 'friends', id);
        if (accept) await updateDoc(ref, { status: 'accepted', at: serverTimestamp() });
        else await writeBatch(db).delete(ref).commit();
      } catch (e) {
        fail(e);
      }
    },

    async removeFriend(id) {
      user();
      try {
        await writeBatch(db).delete(doc(db, 'friends', id)).commit();
      } catch (e) {
        fail(e);
      }
    },

    async sendChat(ch, text, to) {
      const u = user();
      const body = text.trim().slice(0, CHAT_MAX);
      if (body === '') return;
      if (Date.now() - lastSent < CHAT_GAP_MS) throw new Error('조금 천천히 보내 주세요 (2초에 한 번)');
      const b = writeBatch(db);
      b.update(doc(db, 'players', u.uid), { chatAt: serverTimestamp() });
      if (ch === 'all') {
        b.set(doc(collection(db, 'chat')), { uid: u.uid, name: u.name, text: body, at: serverTimestamp() });
      } else if (ch === 'party') {
        if (st.party === null) throw new Error('파티에 들어가 있지 않다');
        b.set(doc(collection(db, 'parties', st.party.id, 'msgs')), { uid: u.uid, name: u.name, text: body, at: serverTimestamp() });
      } else {
        if (to === undefined) throw new Error('귓속말 상대를 고르세요');
        if (to.uid === u.uid) throw new Error('나에게는 보낼 수 없다');
        const msg = { from: u.uid, fromName: u.name, to: to.uid, toName: to.name, text: body, at: serverTimestamp() };
        b.set(doc(collection(db, 'users', to.uid, 'inbox')), { ...msg, out: false });
        b.set(doc(collection(db, 'users', u.uid, 'inbox')), { ...msg, out: true });
      }
      lastSent = Date.now();
      try {
        await b.commit();
      } catch (e) {
        const code = typeof e === 'object' && e !== null && 'code' in e ? String((e as { code: unknown }).code) : '';
        if (code === 'permission-denied') throw new Error('보내지 못했다 (너무 빠르거나 규칙이 아직 게시되지 않았다)');
        fail(e);
      }
    },

    async report(target, text) {
      const u = user();
      try {
        await setDoc(doc(collection(db, 'reports')), { by: u.uid, target: target.uid, targetName: target.name.slice(0, 24), text: text.slice(0, 200), at: serverTimestamp() });
      } catch (e) {
        fail(e);
      }
    },

    async publishDuel(card) {
      const u = user();
      try {
        await updateDoc(doc(db, 'players', u.uid), {
          duel: { classId: card.classId, loadout: card.loadout, rating: card.rating, wins: card.wins, losses: card.losses, wipe: WIPE_GEN },
          duelAt: serverTimestamp(),
        });
      } catch (e) {
        fail(e);
      }
    },

    async fetchDuelists() {
      const u = user();
      try {
        const snap = await getDocs(query(collection(db, 'players'), orderBy('duelAt', 'desc'), limit(40)));
        const out: DuelCard[] = [];
        snap.forEach((d) => {
          if (d.id === u.uid) return;
          const x = d.data();
          const duel = x.duel as Record<string, unknown> | undefined;
          if (typeof duel !== 'object' || duel === null) return;
          // 전체 초기화 이전 결투 카드는 상대로 나오지 않는다
          if (duel.wipe !== WIPE_GEN) return;
          const classId = PLAYABLE_CLASSES.includes(duel.classId as ClassId) ? (duel.classId as ClassId) : null;
          if (classId === null) return;
          const n = (v: unknown, f: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : f);
          out.push({
            uid: d.id,
            name: str(x.name, 24, '?'),
            classId,
            loadout: cleanLoadout(duel.loadout) as Partial<Record<EquipSlot, Item>>,
            rating: Math.min(5000, n(duel.rating, 1000)),
            wins: n(duel.wins, 0),
            losses: n(duel.losses, 0),
            at: millis(x.duelAt),
          });
        });
        return out;
      } catch (e) {
        return fail(e);
      }
    },

    async createParty() {
      const u = user();
      if (st.party !== null) throw new Error('이미 파티에 있다');
      try {
        await setDoc(doc(collection(db, 'parties')), { leader: u.uid, members: [u.uid], names: { [u.uid]: u.name }, ready: { [u.uid]: false }, invites: [], at: serverTimestamp() });
      } catch (e) {
        fail(e);
      }
    },

    async inviteParty(uid) {
      const u = user();
      const p = st.party;
      // 파티가 없으면 초대한 사람이 방장인 파티를 새로 만든다
      if (p === null) {
        try {
          const ref = doc(collection(db, 'parties'));
          await setDoc(ref, { leader: u.uid, members: [u.uid], names: { [u.uid]: u.name }, ready: { [u.uid]: false }, invites: [], at: serverTimestamp() });
          await updateDoc(ref, { invites: arrayUnion(uid) });
        } catch (e) {
          fail(e);
        }
        return;
      }
      if (p.leader !== u.uid) throw new Error('방장만 초대할 수 있다');
      if (p.members.includes(uid)) throw new Error('이미 파티원이다');
      if (p.members.length + p.invites.length >= PARTY_MAX) throw new Error(`파티는 최대 ${PARTY_MAX}명이다 (초대 중인 사람 포함)`);
      try {
        await updateDoc(doc(db, 'parties', p.id), { invites: arrayUnion(uid) });
      } catch (e) {
        fail(e);
      }
    },

    async respondParty(id, accept) {
      const u = user();
      const ref = doc(db, 'parties', id);
      try {
        if (!accept) {
          await updateDoc(ref, { invites: arrayRemove(u.uid) });
          return;
        }
        if (st.party !== null && st.party.id !== id) await api.leaveParty();
        await runTransaction(db, async (tx) => {
          const snap = await tx.get(ref);
          if (!snap.exists()) throw new Error('파티가 사라졌다');
          const p = toParty(snap.id, snap.data());
          if (p.members.length >= PARTY_MAX) throw new Error('파티가 가득 찼다');
          tx.update(ref, { members: arrayUnion(u.uid), invites: arrayRemove(u.uid), [`names.${u.uid}`]: u.name, [`ready.${u.uid}`]: false });
        });
      } catch (e) {
        fail(e);
      }
    },

    async leaveParty() {
      const u = user();
      const p = st.party;
      if (p === null) return;
      const ref = doc(db, 'parties', p.id);
      try {
        if (p.leader === u.uid) await writeBatch(db).delete(ref).commit();
        else await updateDoc(ref, { members: arrayRemove(u.uid), [`names.${u.uid}`]: deleteField(), [`ready.${u.uid}`]: deleteField() });
      } catch (e) {
        fail(e);
      }
    },

    async setReady(on) {
      const u = user();
      const p = st.party;
      if (p === null) return;
      try {
        await updateDoc(doc(db, 'parties', p.id), { [`ready.${u.uid}`]: on });
      } catch (e) {
        fail(e);
      }
    },

    link(h) {
      const u = user();
      const p = st.party;
      if (p === null || p.members.length < 2) return null;
      if (p.leader === u.uid) return hostLink(db, p.id, (uid) => st.party?.members.includes(uid) === true && uid !== u.uid, h);
      return guestLink(db, p.id, u.uid, p.leader, h);
    },

    async kick(uid) {
      const u = user();
      const p = st.party;
      if (p === null || p.leader !== u.uid || uid === u.uid) return;
      try {
        await updateDoc(doc(db, 'parties', p.id), { members: arrayRemove(uid), [`names.${uid}`]: deleteField(), [`ready.${uid}`]: deleteField() });
      } catch (e) {
        fail(e);
      }
    },
  };

  async function wipe(): Promise<void> {
    const u = user();
    await api.leaveParty().catch(() => undefined);
    const b = writeBatch(db);
    let n = 0;
    for (const f of st.friends) {
      b.delete(doc(db, 'friends', f.id));
      n++;
    }
    const inbox = await getDocs(query(collection(db, 'users', u.uid, 'inbox'), limit(400)));
    inbox.forEach((d) => {
      if (n < 450) b.delete(d.ref);
      n++;
    });
    await b.commit();
  }

  function setName(name: string): void {
    if (me === null) return;
    me = { ...me, name };
    const p = st.party;
    if (p !== null && p.members.includes(me.uid)) {
      void updateDoc(doc(db, 'parties', p.id), { [`names.${me.uid}`]: name }).catch(() => undefined);
    }
  }

  return { api, start, stop, wipe, setName };
}
