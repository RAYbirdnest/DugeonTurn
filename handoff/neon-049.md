# neon-049 보고서

BASE: 1dccf1e
요약: v0.70: 개편 5/6 — 게스트 균형형 제한(Lv 5·창고 30칸·은신처 Lv 1·일반/지하미궁) 및 Google 로그인 유도
날짜: 2026-12-16

## 한 일
- **게스트 균형형 제한 정책 신설 (`src/guestPolicy.ts`, `src/profile.ts`, `src/main.ts`)**:
  - **직업 레벨 상한 (`Lv 5`):** 비로그인(게스트) 상태에서는 던전 경험치가 `Lv 5` 상한까지만 누적되며(`capGuestXpGain`), 이미 `Lv 5` 이상을 달성한 기존 기록은 절대 깎지 않고 그대로 보존한다. 로그인 즉시 `Lv 20` 상한이 해금된다.
  - **창고 30칸 · 은신처 시설 Lv 1 상한:** `effectiveStashMax` · `effectiveFacilityMax`로 게스트는 창고 30칸(초과 보유분은 기존 넘침 보호 로직으로 유지) · 은신처 시설 `Lv 1`까지 이용 가능하며, 로그인 즉시 기본 100칸(최대 150칸) · `Lv 5`로 실시간 확장된다.
  - **던전 테마·난이도 제한:** 게스트는 **일반 · 지하미궁**만 입장 가능하며, **저주받은 성**과 **나이트메어**는 `🔒` 잠금 표시 후 클릭 시 혜택 안내와 함께 Google 로그인으로 연결된다.
- **골드 공방 게스트 체험 & 잠금 (`src/render/goldSinksUi.ts`, `src/main.ts`)**:
  - 게스트에게 **암시장 일반 보급 상자(350G)**만 체험 열어 두고(공방 열 때 상자 탭 우선 표시), **옵션 재감정 · 출정 장비 보험 · 출정 1판 축복 · 암시장 고급(900G)/심연(2,200G) 상자**는 `🔒 Google 로그인 전용` 잠금 화면 및 원클릭 로그인 버튼으로 전환했다.
- **심리적 유도 & 원클릭 Google 로그인 UI (`src/render/lobby.ts`, `src/render/hideout.ts`, `src/render/render.ts`)**:
  - 로비 상단 우측(홈·옵션·직업 탭)에 눈에 띄는 **`G Google 로그인`** 원클릭 버튼을 배치했다.
  - 로비 홈 중앙에 *"⚠ 게스트 기록은 브라우저 삭제 시 소실 · Google 로그인 시 장비·골드 영구 저장 + 창고 100칸·나이트메어·Lv 20 해금"* 클릭 배너를 추가했다.
  - 던전 결과 화면(탈출·사망) 하단에 게스트 기록 소실 경고 문구와 **`G Google 로그인으로 기록 영구 백업`** 원클릭 버튼(`hitEndLogin`)을 추가했다.

## 파일 목록
- 새 파일: src/guestPolicy.ts
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/profile.ts
- 수정: src/render/goldSinksUi.ts
- 수정: src/render/hideout.ts
- 수정: src/render/lobby.ts
- 수정: src/render/render.ts

## 눌러 보는 법
- **로그아웃(게스트) 상태에서 로비 확인:**
  - 우측 상단 `G Google 로그인` 버튼과 홈 중앙 경고 배너, `🔒 저주받은 성` · `🔒 나이트메어` 잠금 칩, `창고 N/30` 표기를 확인하고 클릭 시 로그인 유도 창이 뜨는지 확인한다.
  - **은신처 탭:** Lv 1 시설이 `🔒 로그인 해금`으로 표시되고 클릭 시 로그인 안내가 뜨는지 확인한다.
  - **골드 공방(`G`):** 일반 보급 상자(350G)는 개봉 가능하고, 고급·심연 상자 및 재감정·장비 보험·출정 축복 탭은 로그인 전용 화면과 원클릭 로그인 버튼이 뜨는지 확인한다.
  - **던전 결과 화면(탈출/사망):** 하단 경고 문구와 `G Google 로그인으로 기록 영구 백업` 버튼(및 Lv 5 도달 시 상한 안내)이 정상 표시·클릭되는지 확인한다.
- **Google 로그인 후 확인:** 위 모든 잠금·배너·경고 버튼이 즉시 사라지고 창고 100칸(이상)·저주받은 성·나이트메어·은신처 Lv 5·골드 공방 전 기능이 정상 복구되는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` · `Profile` 저장 키(`dungeonturn.profile.v1`)/`version: 3` · `src/net/sync.ts` · `firestore.rules`: 무변경.
    - 그리기/판정 쌍 일치: `drawLobbyChrome`/`hitLobbyChrome`, `drawHome`/`hitHome`, `drawGoldWorkshop`/`hitGoldWorkshop`, `drawEndOverlay`/`hitEndLogin` 모두 동일 레이아웃 함수 공유 확인.
    - `shadowBlur` 추가 0건, Firebase 동적 import 유지, `src/main.ts` 최상위 실행 경로 TDZ(`account` 선행 초기화) 0건 검증.
  - **정적 검증**: 새 파일 1개 + 수정 파일 9개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 동일 기준(전체 변경 vs 공백 제외 변경 비율) 전 파일 통과·괄호/문자열/템플릿 균형·미사용/누락 import 및 매개변수 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 로그인/로그아웃 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`src/sim/`·`Profile` 저장 형태·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.70` (2026-12-16) 항목 추가 (`VERSION = '0.70'`).
- `README.md`: `구현된 것` 맨 위에 `4.70단계 (v0.70 · Gemini NEON 049 · 개편 5/6: 게스트 균형형 제한 및 Google 로그인 유도)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.70` 행 추가.
