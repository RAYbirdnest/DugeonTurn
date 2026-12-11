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
/** 경매장 가격 상한 */
export const MAX_PRICE = 1_000_000;
