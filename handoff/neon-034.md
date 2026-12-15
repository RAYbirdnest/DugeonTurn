# neon-034 보고서

BASE: d3dc587
요약: v0.55: 신규 상인 2종(마법 서적상 셀렌·암시장 중개인 마르코) 추가 및 보석 세공사 오린 매대 나열식 개편
날짜: 2026-12-15

## 한 일
- **신규 상인 2종 추가 (`src/merchants.ts`, `src/render/portraitImages.ts`, `src/render/portrait.ts`, `src/main.ts`)**:
  - **마법 서적상 셀렌 (`arcane` · 마법·원거리 상인):** 지팡이·마도서·마법봉·활·석궁과 천 방어구를 매 판 6칸 입고하며, 전용 의뢰 4종(광신도·마력 수정·망령·고대 두루마리)과 전용 Canvas 2D 초상화(`drawArcaneMerchantFace`)를 추가했다.
  - **암시장 중개인 마르코 (`broker` · 장신구·재료 중개인):** 일반 반지·목걸이·배낭 4칸과 함께 매 판 일반 제작 재료 2종(각 2~3개)을 소량 입고하고 녹슨 열쇠(120G)를 상시 판매한다. 전용 의뢰 4종(은화 꾸러미·오크 도끼병·사파이어·미믹), 우호도별 보물(잡템) 판매가 추가 보너스(`+5% / +12% / +20%`, 보물 감정대와 합산), 전용 초상화(`drawBrokerFace`)를 추가했다.
  - 기존 `v3` 저장본은 `cleanMerchants()`가 누락 상인 2종을 기본값으로 자동 생성해 손실 없이 호환된다.
- **보석 세공사 오린 매대 나열식 UI 개편 (`src/render/lobby.ts`, `src/main.ts`)**:
  - 왼쪽 상인 목록을 6명(기존 3명 + 셀렌 + 마르코 + 보석 세공사 오린)으로 정리했다.
  - 보석 세공사 오린 화면에서 상단 4세트 토글 버튼을 완전히 제거하고, 4대 세트 12종 전체를 세트 컬러 배지(`[왕의 수호]`·`[불멸의 핵]`·`[진홍 송곳니]`·`[황금의 손]`)와 제작 가능 표시가 붙은 매대 나열식 목록(페이지 전환)으로 개편했다.
  - 상인 탭의 의뢰 완료 배지 및 오른쪽 의뢰 패널도 창고+로비 가방 합산(`lobbyItems`)을 기준으로 일관되게 표시되도록 통일했다.
- **의뢰 빠른 보기 5상인 높이 보정 (`src/render/quests.ts`)**:
  - 탐험 화면 오른쪽 상단 의뢰 펼침 목록과 로비 의뢰 팝업이 상인 5명 분량에 맞춰 PC·모바일 모두 잘리지 않게 높이를 동적 계산하도록 보강했다.

## 파일 목록
- 수정: src/merchants.ts
- 수정: src/render/portraitImages.ts
- 수정: src/render/portrait.ts
- 수정: src/render/quests.ts
- 수정: src/render/lobby.ts
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: README.md
- 수정: GEMINI.md

## 눌러 보는 법
- **신규 상인 2종 확인 (PC · `?ui=mobile`):** 로비 `상인` 탭 왼쪽에서 **마법 서적상 셀렌**(지팡이·활·천 방어구)과 **암시장 중개인 마르코**(반지·목걸이·배낭·재료 2종·녹슨 열쇠)를 눌러 초상화·입고 목록·의뢰 4종·구매를 확인한다.
- **마르코 보물 판매가 보너스:** 상인 탭 `팔기` 또는 `보물 전부 팔기`에서 보물(잡템) 판매가에 마르코 우호도 보너스(`+5%/+12%/+20%`)와 은신처 보물 감정대 보너스가 합산 적용되는지 확인한다.
- **보석 세공사 오린 매대 나열식:** 왼쪽 맨 아래 **💎 보석 세공사 오린**을 눌렀을 때 상단 세트 토글 버튼 없이 12종 전체가 세트 컬러 배지와 함께 매대 목록(`◀ 1/2 ▶`)에 나열되고, 항목 선택 시 하단 상세·제작 버튼과 오른쪽 3세트/재료 현황이 즉시 연동되는지 확인한다.
- **의뢰 빠른 보기 (5명):** 로비 상단 `의뢰` 버튼과 던전 탐험 중 `의뢰 (J)` 창에 상인 5명의 의뢰가 겹침 없이 모두 표시되는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` 무변경(순수성·결정론·난수 순서 완전 보존).
    - 저장 형태(`Profile`) 호환: `MerchantsState`에 `arcane`·`broker` 2종 추가, `cleanMerchants()`가 누락 키를 안전 초기화(저장 키·`version: 3`·`src/net/sync.ts`·`firestore.rules` 무변경).
    - 화면 규칙: `shadowBlur` 신규 추가 0건, Firebase 동적 import 유지, `drawMerchantTab`·`hitMerchant`가 `merchLayout` 공유, `drawQuestTracker`/`drawQuestPopup`과 `hitQuest*`가 동일 레이아웃 공유, PC·모바일 배치 준수, 신규 상인 2종 404 WebP 네트워크 요청 없음.
  - **정적 검증**: 수정 파일 9개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 기준 공백 오차 0건·괄호/문자열/템플릿 균형·TS2300 중복 선언 0건·미사용 import/변수 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 플레이 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- **저장 형태(`MerchantsState`) 확장 (`src/merchants.ts`)**: `MerchantId`에 `'arcane'`·`'broker'` 2종을 추가했으며 `cleanMerchants()`가 기존 v3 저장본 로드 시 누락 상인을 기본 상태로 자동 초기화한다. 저장 키·`version: 3`·`src/net/sync.ts`·`firestore.rules`·기존 난수 호출 순서·외부 의존성 변경 없음.

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.55` (2026-12-15) 항목 추가 (`VERSION = '0.55'`).
- `README.md`: `구현된 것` 맨 위에 `4.55단계 (v0.55 · Gemini NEON 034 · 개편 2/3: 신규 상인 2종 & 보석 세공사 매대 나열식 개편)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.55` 행 추가.
