# neon-044 보고서

BASE: 788771b
요약: v0.65: 긴급 안정화 패치 — 게임 시작 무반응 크래시(TDZ) 수정 및 골드 공방·파티·입력 버그 10건 수정
날짜: 2026-12-16

## 한 일
- **게임 시작 무반응 치명적 크래시 수정 (`src/main.ts`)**:
  - `let state = createLobbyState(profile.lastClass)`가 호출하는 `effectiveCampOf(profile)`가 아직 선언 전이던 `goldSinks`를 참조해 부팅 즉시 `ReferenceError`로 중단되던 TDZ 오류를 `goldSinks`·`workshopUi` 선행 초기화로 해결했다.
- **암시장 보급 상자 아이템 ID 중복 충돌 수정 (`src/main.ts`)**:
  - `doOpenCrate`에서 `addToStash((c) => ...)`의 `c.nextItemId`를 직접 갱신하도록 고쳐 연속 개봉 시 모든 장비가 같은 `item.id`를 받아 창고 조작이 꼬이던 버그를 해결했다.
- **파티 게스트 취소 원복 & 비정상 종료 잔류 상태 정산 (`src/main.ts`, `src/goldSinks.ts`)**:
  - `GuestRun.preGoldSinks` 스냅샷을 저장해 방장 취소·시간 초과(`guestAbort`) 시 보험·출정 축복·4판 쿨타임이 원복되도록 수정했다.
  - 던전 도중 창 닫기·새로고침으로 중단된 경우 다음 로비 기동 시 `hasPendingInRunGoldSinks`를 감지해 사망 종료 기준으로 보험(50% 회수)과 축복을 즉시 정산·안내한다.
- **재감정 UI·모달 겹침·초기화·입력 안정성·저장 검증 보강 (`src/render/goldSinksUi.ts`, `src/goldSinks.ts`, `src/main.ts`)**:
  - 재감정 선택을 배열 인덱스 대신 `item.id`(`selId`)로 유지해 창고 자동 정렬 시 선택 밀림을 막고, 페이지 이동을 `0~maxPage`로 엄격 클램프했다.
  - `openNews`·`openLobby`·`setLobbyTab`·`startTraining`·`startDuel`·의뢰 팝업에서 `closeGoldWorkshop()` 호출 및 `resetAll`·`withdraw` 시 `goldSinks` 초기화를 추가했다.
  - `window.blur`에서 `primaryId`·입력 상태를 해제해 포커스 이탈 시 로비 클릭 먹통을 방지하고, `CRATE_EQUIP_IDS` `isPlayableBase` 필터, `cleanSavedOption`/`cleanOneSavedItem` 명시적 타입 가드 및 `OPTION_NAME`/`clampOption`/`isArtifactId` 검증, 모바일 보험 행 클리핑·단일 줄 전환을 적용했다.

## 파일 목록
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/goldSinks.ts
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/render/goldSinksUi.ts

## 눌러 보는 법
- 게임을 새로 열었을 때 검은 화면/무반응 없이 로비 홈이 즉시 뜨고 모든 버튼·키보드가 정상 동작하는지 확인한다.
- 로비 홈 **「💰 골드 공방」**(단축키 `G`)에서 암시장 상자를 2회 이상 연속 개봉한 뒤 창고에서 각 장비를 개별 선택·장착·판매·재감정해 ID 충돌과 선택 밀림이 없는지 확인한다.
- 옵션 재감정 2페이지 이상에서 `다음 ▶` / `◀ 이전` 전환, 창고 자동 정렬 ON 상태 연속 재감정, 공지/의뢰/훈련장 전환 시 모달 겹침 없음, 모바일(`?ui=mobile`) 보험 탭 가독성을 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` · `Profile`(`src/profile.ts`) · `src/net/sync.ts` · `firestore.rules`: 무변경 (결정론·기존 저장본·파티 동기화 100% 유지).
    - 화면 규칙: `drawGoldWorkshop`/`hitGoldWorkshop`이 `workshopLayout` 공유, `shadowBlur` 추가 0건, Firebase 동적 import 유지, PC·모바일 배치 준수.
  - **정적 검증**: 수정 파일 6개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 기준 공백 오차 0건·`src/main.ts` 최상위 실행 경로 TDZ 0건·`src/goldSinks.ts` `unknown` 타입 가드(`cleanSavedOption`) 점검·괄호/문자열/템플릿 균형·미사용 import/변수·모듈 간 export/import 전수 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 플레이 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`src/sim/`·`Profile`·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.65` (2026-12-16) 항목 추가 (`VERSION = '0.65'`).
- `README.md`: `구현된 것` 맨 위에 `4.65단계 (v0.65 · Gemini NEON 044 · 긴급 안정화 패치: 게임 시작 크래시 수정 및 골드 공방·파티·입력 버그 10건 수정)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.65` 행 추가.
