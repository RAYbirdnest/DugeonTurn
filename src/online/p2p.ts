// 파티 플레이 연결: 방장 기기와 파티원 기기를 WebRTC 데이터 채널로 직접 잇는다 (서버 비용 없음).
// 연결 정보(SDP)는 Firestore parties/{id}/rtc/{파티원 uid} 문서로 주고받는다.
//   파티원: offer를 쓴다 → 방장: 같은 문서에 answer를 쓴다 → 채널이 열린다
// ICE 후보는 다 모은 뒤 한 번에 보낸다 (문서 한 번 쓰기). TURN 서버가 없어 일부 통신사·회사망에서는 연결이 안 될 수 있다.
import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, updateDoc, type Firestore } from 'firebase/firestore';
import type { NetHandlers, NetLink } from './socialTypes';

const ICE: RTCConfiguration = {
  iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }],
};
/** 연결이 이 안에 안 열리면 다시 시도 */
const RETRY_MS = 15000;
/** 일시 끊김(disconnected)이 이 시간 이상 이어지면 끊김으로 처리 */
const DISCONNECT_GRACE_MS = 4000;
/** 큰 메시지는 잘라 보낸다 (브라우저마다 한 번에 보낼 수 있는 크기가 다르다) */
const CHUNK = 15000;

/** ICE 후보를 다 모을 때까지 (최대 ms) */
function gathered(pc: RTCPeerConnection, ms: number): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((res) => {
    const t = setTimeout(res, ms);
    pc.addEventListener('icegatheringstatechange', () => {
      if (pc.iceGatheringState === 'complete') {
        clearTimeout(t);
        res();
      }
    });
  });
}

/** 데이터 채널 하나: JSON 주고받기 + 큰 메시지 자르기 */
class Pipe {
  private parts = new Map<string, string[]>();
  constructor(
    readonly dc: RTCDataChannel,
    private onMsg: (m: unknown) => void,
  ) {
    dc.onmessage = (e) => this.recv(String(e.data));
  }
  get open(): boolean {
    return this.dc.readyState === 'open';
  }
  send(m: unknown): void {
    if (!this.open) return;
    const s = JSON.stringify(m);
    try {
      if (s.length <= CHUNK) {
        this.dc.send(s);
        return;
      }
      const id = Math.random().toString(36).slice(2, 8);
      const n = Math.ceil(s.length / CHUNK);
      for (let i = 0; i < n; i++) this.dc.send(`#${id}:${i}:${n}:${s.slice(i * CHUNK, (i + 1) * CHUNK)}`);
    } catch {
      // 채널이 막 닫힌 경우: 닫힘 처리에서 정리된다
    }
  }
  private recv(s: string): void {
    if (s.startsWith('#')) {
      const a = s.indexOf(':');
      const b = s.indexOf(':', a + 1);
      const c = s.indexOf(':', b + 1);
      if (a < 2 || b < 0 || c < 0) return;
      const id = s.slice(1, a);
      const i = Number(s.slice(a + 1, b));
      const n = Number(s.slice(b + 1, c));
      if (!Number.isInteger(i) || !Number.isInteger(n) || n < 1 || n > 64 || i < 0 || i >= n) return;
      let list = this.parts.get(id);
      if (list === undefined || list.length !== n) {
        if (this.parts.size >= 16) {
          const oldest = this.parts.keys().next().value;
          if (oldest !== undefined) this.parts.delete(oldest);
        }
        list = new Array<string>(n);
      }
      list[i] = s.slice(c + 1);
      this.parts.set(id, list);
      if (list.filter((x) => x !== undefined).length < n) return;
      this.parts.delete(id);
      s = list.join('');
    }
    let msg: unknown;
    try {
      msg = JSON.parse(s);
    } catch {
      return; // 깨진 메시지는 버린다
    }
    // 처리 중 오류는 삼키지 않는다: 전역 오류 기록(crashGuard)에 남아야 원인을 찾을 수 있다
    this.onMsg(msg);
  }
}

/** 실패 이유: 파이어베이스 규칙 거부는 따로 알린다 (규칙을 콘솔에 게시하지 않았을 때) */
function failWhy(e: unknown): 'denied' | 'error' {
  const code = typeof e === 'object' && e !== null && 'code' in e ? String((e as { code: unknown }).code) : '';
  return code.includes('permission') ? 'denied' : 'error';
}

function rand(): string {
  return Math.random().toString(36).slice(2, 10);
}

/** 방장: 파티원들이 쓰는 offer를 받아 answer를 돌려준다 */
export function hostLink(db: Firestore, partyId: string, isMember: (uid: string) => boolean, h: NetHandlers): NetLink {
  const peers = new Map<string, { sid: string; pc: RTCPeerConnection; pipe: Pipe | null; discTimer: ReturnType<typeof setTimeout> | null }>();
  let closed = false;

  function drop(uid: string, sid: string): void {
    const p = peers.get(uid);
    if (p === undefined || p.sid !== sid) return;
    peers.delete(uid);
    if (p.discTimer !== null) clearTimeout(p.discTimer);
    p.pc.close();
    h.onClose(uid);
  }

  async function accept(uid: string, sid: string, offer: string): Promise<void> {
    const old = peers.get(uid);
    if (old !== undefined) {
      if (old.sid === sid) return;
      peers.delete(uid);
      if (old.discTimer !== null) clearTimeout(old.discTimer);
      old.pc.close();
      if (old.pipe !== null) h.onClose(uid);
    }
    const pc = new RTCPeerConnection(ICE);
    const entry = { sid, pc, pipe: null as Pipe | null, discTimer: null as ReturnType<typeof setTimeout> | null };
    peers.set(uid, entry);
    pc.ondatachannel = (e) => {
      const pipe = new Pipe(e.channel, (m) => h.onMessage(uid, m));
      entry.pipe = pipe;
      e.channel.onopen = () => h.onOpen(uid);
      e.channel.onclose = () => drop(uid, sid);
      if (e.channel.readyState === 'open') h.onOpen(uid);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        if (entry.discTimer !== null) {
          clearTimeout(entry.discTimer);
          entry.discTimer = null;
        }
      } else if (pc.connectionState === 'disconnected') {
        if (entry.discTimer === null) {
          entry.discTimer = setTimeout(() => {
            entry.discTimer = null;
            if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed' || pc.connectionState === 'closed') drop(uid, sid);
          }, DISCONNECT_GRACE_MS);
        }
      } else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        drop(uid, sid);
      }
    };
    try {
      await pc.setRemoteDescription({ type: 'offer', sdp: offer });
      await pc.setLocalDescription(await pc.createAnswer());
      await gathered(pc, 3000);
      if (closed || peers.get(uid) !== entry) return;
      await updateDoc(doc(db, 'parties', partyId, 'rtc', uid), { answer: pc.localDescription?.sdp ?? '' });
    } catch (e) {
      h.onFail?.(uid, failWhy(e));
      drop(uid, sid);
    }
  }

  const unsub = onSnapshot(
    collection(db, 'parties', partyId, 'rtc'),
    (snap) => {
      for (const d of snap.docs) {
        const x = d.data();
        const sid = typeof x.sid === 'string' ? x.sid : '';
        const offer = typeof x.offer === 'string' ? x.offer : '';
        const answer = typeof x.answer === 'string' ? x.answer : '';
        if (!isMember(d.id)) continue;
        // 방장이 relink()·새로고침했을 때 남아 있는 지난 answer 문서를 지워 파티원이 즉시 새 offer를 보내도록 한다
        if (answer !== '' && !peers.has(d.id)) {
          void deleteDoc(d.ref).catch(() => undefined);
          continue;
        }
        if (sid === '' || offer === '' || answer !== '') continue;
        if (peers.get(d.id)?.sid === sid) continue;
        void accept(d.id, sid, offer);
      }
    },
    (e) => h.onFail?.('', failWhy(e)),
  );

  return {
    isOpen: (uid) => peers.get(uid)?.pipe?.open === true,
    send: (uid, m) => peers.get(uid)?.pipe?.send(m),
    close() {
      closed = true;
      unsub();
      for (const p of peers.values()) {
        if (p.discTimer !== null) clearTimeout(p.discTimer);
        p.pc.close();
      }
      peers.clear();
    },
  };
}

/** 파티원: 방장에게 offer를 보내고 answer를 기다린다. 끊기면 다시 잇는다 */
export function guestLink(db: Firestore, partyId: string, myUid: string, hostUid: string, h: NetHandlers): NetLink {
  const ref = doc(db, 'parties', partyId, 'rtc', myUid);
  let closed = false;
  let cur: {
    sid: string;
    pc: RTCPeerConnection;
    pipe: Pipe;
    opened: boolean;
    unsub: () => void;
    timer: ReturnType<typeof setTimeout>;
    discTimer: ReturnType<typeof setTimeout> | null;
  } | null = null;
  let retry: ReturnType<typeof setTimeout> | null = null;
  /** 연달아 실패한 횟수 (방장이 꺼져 있으면 점점 드물게 다시 시도: 서버 쓰기를 아낀다) */
  let fails = 0;

  function end(sid: string, why: 'timeout' | 'denied' | 'error' = 'timeout', immediate = false): void {
    if (cur === null || cur.sid !== sid) return;
    const c = cur;
    cur = null;
    c.unsub();
    clearTimeout(c.timer);
    if (c.discTimer !== null) clearTimeout(c.discTimer);
    c.pc.close();
    if (c.opened) h.onClose(hostUid);
    else if (!immediate) h.onFail?.(hostUid, why);
    fails = c.opened || immediate ? 0 : fails + 1;
    if (!closed) {
      const delay = immediate ? 300 : Math.min(60000, 3000 * 2 ** Math.min(fails, 5));
      retry = setTimeout(() => void connect(), delay);
    }
  }

  async function connect(): Promise<void> {
    retry = null;
    if (closed) return;
    const sid = rand();
    const pc = new RTCPeerConnection(ICE);
    const dc = pc.createDataChannel('game', { ordered: true });
    const pipe = new Pipe(dc, (m) => h.onMessage(hostUid, m));
    const c = {
      sid,
      pc,
      pipe,
      opened: false,
      unsub: () => undefined as void,
      timer: setTimeout(() => end(sid), RETRY_MS),
      discTimer: null as ReturnType<typeof setTimeout> | null,
    };
    cur = c;
    dc.onopen = () => {
      c.opened = true;
      clearTimeout(c.timer);
      // 데이터 채널이 열리면 시그널링 스냅샷 리스너를 즉시 해제해 불필요한 Firestore 구독을 정리한다
      c.unsub();
      c.unsub = () => undefined as void;
      h.onOpen(hostUid);
    };
    dc.onclose = () => end(sid);
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        if (c.discTimer !== null) {
          clearTimeout(c.discTimer);
          c.discTimer = null;
        }
      } else if (pc.connectionState === 'disconnected') {
        if (c.discTimer === null) {
          c.discTimer = setTimeout(() => {
            c.discTimer = null;
            if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed' || pc.connectionState === 'closed') end(sid);
          }, DISCONNECT_GRACE_MS);
        }
      } else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        end(sid);
      }
    };
    try {
      await pc.setLocalDescription(await pc.createOffer());
      await gathered(pc, 3000);
      if (cur !== c) return;
      await setDoc(ref, { sid, offer: pc.localDescription?.sdp ?? '', answer: '', at: serverTimestamp() });
      let sawDoc = false;
      c.unsub = onSnapshot(
        ref,
        (snap) => {
          if (!snap.exists()) {
            // 방장이 relink()로 지난 시그널링 문서를 지웠으면 타임아웃을 기다리지 않고 바로 새 offer를 보낸다
            if (sawDoc && !c.opened) end(sid, 'timeout', true);
            return;
          }
          sawDoc = true;
          const x = snap.data();
          if (x === undefined || x.sid !== sid || typeof x.answer !== 'string' || x.answer === '') return;
          if (pc.signalingState !== 'have-local-offer') return;
          void pc.setRemoteDescription({ type: 'answer', sdp: x.answer }).catch(() => end(sid));
        },
        (e) => h.onFail?.(hostUid, failWhy(e)),
      );
    } catch (e) {
      end(sid, failWhy(e));
    }
  }

  void connect();
  return {
    isOpen: (uid) => uid === hostUid && cur?.pipe.open === true,
    send: (uid, m) => {
      if (uid === hostUid) cur?.pipe.send(m);
    },
    close() {
      closed = true;
      if (retry !== null) clearTimeout(retry);
      if (cur !== null) {
        const c = cur;
        cur = null;
        c.unsub();
        clearTimeout(c.timer);
        if (c.discTimer !== null) clearTimeout(c.discTimer);
        c.pc.close();
      }
    },
  };
}
