// 모험가 초상화 (v6.5): 기본 2종은 누구나, 나머지는 보상형 광고를 모아 보거나 업적으로 연다. 능력치에는 영향이 없다.
// 번호(id)는 저장 데이터와 파티 통신에 쓰이므로 바꾸거나 지우지 않는다. 새 초상화는 맨 뒤에 더한다.
import type { ClassId } from './sim/data';

export type FaceGet = { kind: 'free' } | { kind: 'ad'; views: number } | { kind: 'feat'; feat: string };
export interface FaceDef {
  id: number;
  name: string;
  desc: string;
  get: FaceGet;
  /** 그림 파일 이름 (portraits/<art>.webp · <art>_attack · _hurt · _dead) */
  art: `adv${number}` | ClassId;
}
export const FACES: readonly FaceDef[] = [
  { id: 0, name: '남자 모험가', desc: '활과 검을 메고 길을 나선 젊은이', get: { kind: 'free' }, art: 'adv0' },
  { id: 1, name: '여자 모험가', desc: '단검 한 자루로 어둠을 헤쳐 온 사람', get: { kind: 'free' }, art: 'adv1' },
  { id: 2, name: '노련한 용병', desc: '은퇴했지만 도끼는 내려놓지 못했다', get: { kind: 'ad', views: 5 }, art: 'adv2' },
  { id: 3, name: '은발의 술사', desc: '금지된 책을 들고 탑을 떠났다', get: { kind: 'ad', views: 5 }, art: 'adv3' },
  { id: 4, name: '철갑의 기사', desc: '여섯 왕좌를 비운 자의 투구', get: { kind: 'feat', feat: 'six' }, art: 'warrior' },
  { id: 5, name: '붉은 바바리안', desc: '피할 줄 모르는 북쪽의 전사', get: { kind: 'ad', views: 8 }, art: 'barbarian' },
  { id: 6, name: '보랏빛 그림자', desc: '아무도 그 얼굴을 본 적이 없다', get: { kind: 'feat', feat: 'ambush' }, art: 'rogue' },
  { id: 7, name: '숲의 사수', desc: '나뭇잎 한 장 흔들지 않고 다가온다', get: { kind: 'ad', views: 8 }, art: 'ranger' },
  { id: 8, name: '푸른 눈의 마법사', desc: '번개가 그의 손끝을 따른다', get: { kind: 'ad', views: 10 }, art: 'mage' },
];
export const FREE_FACES: readonly number[] = FACES.filter((f) => f.get.kind === 'free').map((f) => f.id);

export interface FaceSave {
  /** 열어 둔 초상화 (기본 2종은 적지 않는다). 한 번 열면 모든 모험가가 쓴다 */
  own: number[];
  /** 초상화마다 본 광고 수 */
  ads: Record<string, number>;
}

/** 모르는 번호는 기본 초상화로 */
export function cleanFace(v: unknown): number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < FACES.length ? v : 0;
}
export function cleanFaces(raw: unknown): FaceSave {
  const out: FaceSave = { own: [], ads: {} };
  if (typeof raw !== 'object' || raw === null) return out;
  const r = raw as Record<string, unknown>;
  if (Array.isArray(r.own)) out.own = [...new Set(r.own.filter((n): n is number => typeof n === 'number' && FACES[n] !== undefined && !FREE_FACES.includes(n)))];
  if (typeof r.ads === 'object' && r.ads !== null) {
    for (const f of FACES) {
      const n = (r.ads as Record<string, unknown>)[f.id];
      if (f.get.kind === 'ad' && typeof n === 'number' && Number.isFinite(n) && n > 0) out.ads[f.id] = Math.min(f.get.views, Math.floor(n));
    }
  }
  return out;
}

/** got: 보상까지 받은 업적 */
export function ownsFace(s: FaceSave | undefined, id: number, got: readonly string[]): boolean {
  const f = FACES[id];
  if (f === undefined) return false;
  return f.get.kind === 'free' || s?.own.includes(id) === true || (f.get.kind === 'feat' && got.includes(f.get.feat));
}
/** 업적에 딸린 초상화 */
export const faceOfFeat = (feat: string): FaceDef | undefined => FACES.find((f) => f.get.kind === 'feat' && f.get.feat === feat);
export const faceViews = (s: FaceSave | undefined, id: number): number => s?.ads[id] ?? 0;

/** 광고 한 번을 다 봤다. 다 모으면 열린다 */
export function addFaceView(s: FaceSave | undefined, id: number): { next: FaceSave; opened: boolean } {
  const cur = s ?? { own: [], ads: {} };
  const g = FACES[id]?.get;
  if (g?.kind !== 'ad' || cur.own.includes(id)) return { next: cur, opened: false };
  const n = Math.min(g.views, faceViews(cur, id) + 1);
  const opened = n >= g.views;
  return { next: { own: opened ? [...cur.own, id] : cur.own, ads: { ...cur.ads, [id]: n } }, opened };
}
export function openFaces(s: FaceSave | undefined, ids: readonly number[]): FaceSave {
  const cur = s ?? { own: [], ads: {} };
  return { ...cur, own: [...new Set([...cur.own, ...ids.filter((n) => FACES[n] !== undefined && !FREE_FACES.includes(n))])] };
}
