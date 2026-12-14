# neon-020 보고서

BASE: 8dd6ee0
요약: v0.41: 로비·파티 입장 흐름 안정화 & 파티 탭 정비 (하위 탭 상단 버튼 동기화·합류 실패 시 취소·joining 입력 차단·파티 탭 PARTY_MAX/버튼 정리)
날짜: 2026-12-14

## 한 일
- **하위 탭 우상단 입장 버튼 통일 & 파티 상태 동기화 (`src/render/lobby.ts`, `src/main.ts`)**: `ChromeInfo`에 `party` 상태를 연결해 직업·창고·은신처·상인·거래·소셜 등 모든 로비 하위 탭 우상단 버튼이 파티원에게는 `파티 준비` / `준비 완료 ✓`, 방장에게는 `파티 입장 (N명) ▶` / `파티원 연결 중…`으로 표시되도록 동기화했다. 클릭 시에도 `startRun()` 대신 `triggerLobbyEnter()`를 호출해 파티원을 두고 혼자 들어가거나 파티원이 혼자 입장해 버리는 문제를 차단했다.
- **파티원 미합류 시 강제 솔로 입장 방지 (`src/main.ts`)**: `startPartyRun()`과 `pumpHostPrep()`에서 준비·응답한 파티원이 0명이 되면 `startRun(true)`로 혼자 출발시키지 않고 파티 입장 대기를 취소하며 알림을 띄운다. 나이트메어 난이도에서도 골드가 차감되지 않는다.
- **게스트 입장 준비(`guestPrep`) 안정화 & `joining` 입력 차단 (`src/main.ts`)**: `guestPrep()`의 준비 해제가 `runSocial()`의 `socialUi.busy` 잠금에 막히지 않도록 `api?.social.setReady(false)`를 직접 호출하고, 입장 직전 로비 공지·의뢰 팝업·채팅 입력칸·방향키 상태를 정리했다. 또한 `guest.stage === 'joining'` 대기 화면 동안 `keydown`·`pointerdown`·`wheel` 입력을 모두 차단하고 `guestStart()`에서 `runXp = null`을 초기화했다.
- **소셜 파티 탭 4칸 오버스캔 버그 수정 & 버튼 정리 (`src/render/social.ts`, `src/main.ts`)**: `partyLayout()`의 고정 4칸(`[0, 1, 2, 3]`)을 `PARTY_MAX` 길이로 고쳐 화면 오른쪽 밖으로 빈 슬롯이 삐져나가던 UI 깨짐을 수정했다. 방장 슬롯에는 `방장`을 표시하고 하단 버튼 바를 역할별로 정리했다(방장: `친구 초대` · `파티 해산` · `파티와 입장 (N명) ▶` / `로비 홈으로`, 파티원: `준비` / `준비 취소` · `나가기` · `로비 홈으로`). 비활성화돼 있던 오른쪽 버튼을 `partyGo` 동작으로 연결했으며 `drawMe`의 `전체 접속 N명` 표시와 `font()` 정리를 유지했다.
- **typecheck 오류 수정 (`src/main.ts`)**: `onSocialDown`의 `case 'partyGo'` 클로저 안에서 `account.uid`를 직접 참조해 발생하던 `TS18047 ('account' is possibly 'null')` 오류를 `const me = account.uid`로 먼저 캡처하도록 수정했다.

## 파일 목록
- 수정: src/render/lobby.ts
- 수정: src/render/social.ts
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: README.md
- 수정: GEMINI.md
- 삭제: 없음

## 눌러 보는 법
- **하위 탭 우상단 버튼 동기화:** 2인 파티를 맺은 뒤 `창고·장비` 또는 `소셜` 탭으로 이동해 우상단 버튼이 파티원에게는 `파티 준비`/`준비 완료 ✓`, 방장에게는 `파티 입장 (2명) ▶`으로 바뀌는지 확인하고 눌러서 홈과 동일하게 동작하는지 확인한다.
- **파티 합류 실패 시 대기 취소:** 나이트메어 난이도에서 파티원이 200G 미만 상태로 준비하거나 입장 확인 중 창을 열어 거절되게 한 뒤 방장이 `파티와 입장`을 눌렀을 때, 방장이 혼자 들어가지 않고 대기가 취소되며 200G가 그대로 남는지 확인한다.
- **게스트 `joining` 대기 & 준비 해제:** 방장이 입장할 때 파티원의 "방장의 던전으로 들어가는 중…" 화면에서 키보드(`M`/`B`/`WASD`)·클릭이 무시되는지, 입장 후 파티 준비 상태가 확실히 풀리는지 확인한다.
- **파티 탭 2칸 & 버튼 정리:** `소셜 → 파티` 탭에서 PC와 `?ui=mobile` 모두 슬롯이 정확히 2칸만 표시되고, 방장에게 `친구 초대 · 파티 해산 · 파티와 입장/로비 홈으로`, 파티원에게 `준비 · 나가기 · 로비 홈으로` 버튼이 겹침 없이 눌리는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` 미수정 (시뮬레이션 결정론·기존 난수 호출 순서 무변경).
    - 파티 동기화(`GameState`·`src/net/sync.ts`) 및 저장 형태(`Profile`) 미수정.
    - 그리기/판정 쌍(`lobbyLayout` → `drawLobbyChrome`/`hitLobbyChrome`, `partyLayout(S, leader)` → `drawParty`/`hitParty`) 100% 일치, `shadowBlur` 미사용, Firebase 동적 import 유지.
  - **정적 검증**: 수정 파일 6개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·괄호/문자열/템플릿 균형·import/export 일치·미사용 import/함수/변수 0건·클로저 내부 nullable `let` 참조 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs`·실브라우저 2인 플레이는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (로비·파티 UI 및 입장 핸드셰이크만 수정. `src/sim/`, `src/profile.ts`, `src/net/sync.ts`, `firestore.rules`, 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.41` (2026-12-14) 항목 추가 (`VERSION = '0.41'`).
- `README.md`: `구현된 것` 맨 위에 `4.41단계 (v0.41 · Gemini NEON 020)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.41` 행 추가.
- `기획서.md`: 샌드박스 외부 네트워크 제한으로 `v0.43` 원본을 직접 내려받을 수 없어 덮어쓰기 방지를 위해 이번 ZIP에서는 제외함.
