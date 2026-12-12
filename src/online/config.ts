// Firebase 웹 앱 설정. 이 값은 원래 웹 페이지에 공개되는 값이다 (보안은 Firestore 보안 규칙이 맡는다: firestore.rules).
export const firebaseConfig = {
  apiKey: 'AIzaSyCYEixbjoYFnbnVVrTKE4xCQM2wqOOLl5I',
  authDomain: 'dungeonturn-8a5f1.firebaseapp.com',
  projectId: 'dungeonturn-8a5f1',
  storageBucket: 'dungeonturn-8a5f1.firebasestorage.app',
  messagingSenderId: '593648165626',
  appId: '1:593648165626:web:e0415cafe9cc261b601f43',
};

/** 경매장 판매 수수료(%): 팔린 금액에서 떼고 받는다 (골드가 계속 불어나지 않게) */
export const AUCTION_FEE_PCT = 10;
/** 한 사람이 동시에 올려 둘 수 있는 매물 수 */
export const MAX_LISTINGS = 10;
/** 경매장 등록 기한 (일). 지나면 살 수 없고 판매자 창고로 돌아간다 */
export const LISTING_DAYS = 3;

/** 기한이 지난 열린 매물 (서버 시각이 아직 안 정해진 방금 올린 매물은 제외) */
export function listingExpired(l: { status: string; createdAt: number; expiresAt: number }, now = Date.now()): boolean {
  return l.status === 'open' && l.createdAt > 0 && now >= l.expiresAt;
}

/** 남은 기한 글 (예: 2일 5시간, 3시간 10분) */
export function leftText(ms: number): string {
  if (ms <= 0) return '기한 지남';
  const m = Math.floor(ms / 60000);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  if (d > 0) return `${d}일 ${h}시간 남음`;
  if (h > 0) return `${h}시간 ${m % 60}분 남음`;
  return `${Math.max(1, m)}분 남음`;
}
/** 경매장 가격 상한 */
export const MAX_PRICE = 1_000_000;
