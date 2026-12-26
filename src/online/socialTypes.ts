// 소셜 데이터 모양과 상수 (Firebase 없이 화면에서도 쓰도록 따로 둔다)

/** 이 시간 안에 접속 신호가 있었으면 접속 중으로 본다 */
export const ONLINE_MS = 3.5 * 60 * 1000;
export const CHAT_MAX = 120;
/** 파티 최대 인원 (초대 중인 사람 포함). 임시로 2명 */
export const PARTY_MAX = 2;

export interface Friend {
  /** friends 문서 id */
  id: string;
  uid: string;
  name: string;
  code: string;
  status: 'pending' | 'accepted';
  /** 상대가 나에게 보낸 요청 */
  incoming: boolean;
  online: boolean;
  /** 마지막 접속 신호 (ms, 모르면 0) */
  seenAt: number;
}

export type ChatChannel = 'all' | 'party' | 'dm';

export interface ChatMsg {
  id: string;
  ch: ChatChannel;
  uid: string;
  name: string;
  text: string;
  at: number;
  /** 보낸 사람이 단 칭호 (업적 id) */
  w?: string;
  /** 귓속말: 상대 */
  peerUid?: string;
  peerName?: string;
  /** 귓속말: 내가 보낸 것 */
  out?: boolean;
}

export interface Party {
  id: string;
  leader: string;
  members: string[];
  names: Record<string, string>;
  ready: Record<string, boolean>;
  invites: string[];
  at: number;
}

export interface SocialState {
  friends: Friend[];
  all: ChatMsg[];
  dms: ChatMsg[];
  party: Party | null;
  partyChat: ChatMsg[];
  /** 나를 초대한 파티들 */
  invites: Party[];
  /** 현재 접속 중인 전체 플레이어 수 (로그인 전이거나 조회 전이면 null) */
  onlineCount: number | null;
}


// ---- 파티 플레이 연결 (WebRTC, 방장 기기가 서버) ------------------------------------

export interface NetHandlers {
  onOpen(uid: string): void;
  onMessage(uid: string, msg: unknown): void;
  onClose(uid: string): void;
  /** 연결 시도가 실패했다 (why: 'timeout' 시간 초과 · 'denied' 서버 규칙 거부 · 'error' 그 밖) */
  onFail?(uid: string, why: 'timeout' | 'denied' | 'error'): void;
}

export interface NetLink {
  /** 연결이 열려 있는 상대 */
  isOpen(uid: string): boolean;
  send(uid: string, msg: unknown): void;
  close(): void;
}

// ---- 운영: 점검·공지 (Firebase 콘솔에서 쓴다) ------------------------------------------

/** Firestore meta/status 문서 */
export interface ServerStatus {
  /** true면 점검 화면 (allow에 든 계정은 그대로 들어간다) */
  maintenance: boolean;
  title: string;
  message: string;
  /** 끝나는 예정 시각 글 (예: "오후 3시") */
  until: string;
  allow: string[];
}

/** Firestore notices 컬렉션 문서 하나 */
export interface Notice {
  id: string;
  title: string;
  body: string;
  /** ms (모르면 0) */
  at: number;
  pinned: boolean;
}
