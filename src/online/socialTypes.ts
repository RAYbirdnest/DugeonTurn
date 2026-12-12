// 소셜 데이터 모양과 상수 (Firebase 없이 화면에서도 쓰도록 따로 둔다)

/** 이 시간 안에 접속 신호가 있었으면 접속 중으로 본다 */
export const ONLINE_MS = 3.5 * 60 * 1000;
export const CHAT_MAX = 120;
export const PARTY_MAX = 4;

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
}


// ---- 파티 플레이 연결 (WebRTC, 방장 기기가 서버) ------------------------------------

export interface NetHandlers {
  onOpen(uid: string): void;
  onMessage(uid: string, msg: unknown): void;
  onClose(uid: string): void;
}

export interface NetLink {
  /** 연결이 열려 있는 상대 */
  isOpen(uid: string): boolean;
  send(uid: string, msg: unknown): void;
  close(): void;
}
