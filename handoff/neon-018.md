# neon-018 보고서

BASE: f3ca5a7
요약: v0.39: 파티 멀티플레이 버그 8건 수정 (Enter 입장·게스트 패턴 카드·쓰러짐 입력·관전 연출·전투 사망 바·테마 동기화·아이템 검증·WebRTC 청크/시계)
날짜: 2026-12-14

## 한 일
- **로비 `Enter` 키 파티 동작 통일 (`src/main.ts`)**: `triggerLobbyEnter()`로 홈 버튼과 `Enter` 키 경로를 통합해, 파티 중 `Enter`를 눌러도 파티원이 혼자 들어가거나 방장이 파티원을 두고 출발하지 않도록 수정했다.
- **게스트 패턴 알림·설명 카드 복구 (`src/main.ts`)**: `frame()`의 게스트 분기에서도 `watchNewCheck(now)`를 호출해, 게스트 기기에서도 적 패턴 진동과 처음 보는 패턴 설명 카드(일시정지 없이 4.5초 표시)가 정상 동작하도록 수정했다.
- **쓰러짐(`downed`) 입력 차단 및 큐/UI 정리 (`src/main.ts`)**: `downed` 상태에서는 지도 확인(`M`/`Esc`)과 전체화면만 허용하고 나머지 키·포인터 입력을 차단했다. `case 'downed'`에서 `resetCombatUiState()`와 `pending.length = 0`을 수행하고, 방장 `hostTick()`에서도 쓰러진 슬롯의 대기 큐를 비워 부활 직후 묵힌 명령이 실행되지 않도록 했다.
- **관전 모드 전투 연출 보강 (`src/net/sync.ts`, `src/main.ts`)**: `HostMsg` `watch`에 선택 필드 `ev?: GameEvent[]`를 추가해 방장이 관전 중인 파티원에게 `fx` 이벤트를 함께 전달하고, 공용 `spawnCombatVfx()`와 `drawSlash()`를 관전 화면에도 연결해 피해 숫자·기술명·피니시·마법사 스펠 VFX가 표시되도록 수정했다.
- **전투 중 사망 시 관전/나가기 바 누락 수정 (`src/main.ts`)**: `state.encounter !== null && state.phase === 'dead'` 분기에서도 남은 파티원이 있으면 `drawEndOverlay` 안내 문구와 `drawEndBar`를 함께 그려 클릭 판정(`hitEndBar`)과 일치시켰다.
- **방장 던전 테마(`partyTheme`) 게스트 동기화 (`src/main.ts`)**: 방장의 `diff` 메시지에 담긴 `theme`을 게스트 `partyTheme`으로 저장·반영하고 변경 알림과 준비 완료 토스트에 테마·난이도를 함께 안내하도록 수정했다.
- **게스트 가방·안전 주머니 검증 (`src/profile.ts`, `src/main.ts`)**: `cleanItemList()`를 추가해 방장 `pumpHostPrep()`에서 게스트의 `bag`·`pocket`을 `cleanItem`으로 검증한 뒤 `addMember()`에 넘겨 손상/구버전 아이템으로 인한 방장 크래시를 차단했다.
- **WebRTC 청크 재조립 방어 및 게스트 시계 보정 (`src/online/p2p.ts`, `src/main.ts`)**: `Pipe.recv()`에 청크 인덱스·개수 범위 검증(`1..64`)과 미완성 버퍼 상한(16개)을 추가했고, 게스트 `guestSnap`/`guestWatchView`의 `acc` 보정이 음수로 역행하지 않도록 안정화했다.
- **보류 항목 안내 (A-1번 `src/render/social.ts`)**: 로컬 기준본(809줄)과 `main` 최신본(810줄, v0.28 접속자 표시 1줄)에 1줄 차이가 확인되어 `GEMINI.md` 0.2 규칙(구버전 덮어쓰기 금지)에 따라 이번 ZIP에서는 `src/render/social.ts`를 제외했다. 다음 B 개선점 사이클에서 최신 `src/render/social.ts` 기준으로 파티 탭 4칸 오버스캔 버그와 파티 탭 버튼 정리를 함께 반영할 예정이다.

## 파일 목록
- 수정: src/profile.ts
- 수정: src/net/sync.ts
- 수정: src/online/p2p.ts
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: README.md
- 수정: GEMINI.md
- 삭제: 없음

## 눌러 보는 법
- **로비 `Enter`·테마 동기화:** 파티 구성 후 파티원 기기에서 `Enter`를 누르면 혼자 입장 대신 준비 토글(토스트에 방장이 고른 테마·난이도 표시)이 동작하고, 방장이 테마·난이도를 바꿀 때 파티원 화면에 알림이 뜨는지 확인한다.
- **게스트 패턴·쓰러짐:** 파티원 기기에서 전투 중 첫 패턴 설명 카드·진동이 뜨는지, 쓰러짐(해골) 상태에서 `B`/`I`/이동/물약 입력이 차단되고 지도(`M`)만 열리는지 확인한다.
- **전투 사망 바·관전 연출:** 한 명이 먼저 탈출하거나 전투 중 사망했을 때 `[관전하기 | 나가기]` 버튼이 정상 표시되는지, 관전 중 파티원의 전투 피해 숫자·기술명·스펠/피니시 이펙트가 보이는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` 미수정 (결정론·기존 난수 호출 순서 무변경).
    - 파티 메시지(`src/net/sync.ts`): `HostMsg` `watch`에 선택 필드 `ev?: GameEvent[]`만 추가해 하위 호환 유지, `GameState` 및 `SKIP`/`LISTS`/`ARRS` 무변경.
    - 저장 형태(`src/profile.ts`): `dungeonturn.profile.v1` · `version: 3` · 기존 `loadProfile`/`cleanList` 동작 무변경, 파티 검증용 `cleanItemList()` export만 추가.
    - 번들·성능·그리기/판정 쌍: `shadowBlur` 미사용, Firebase 동적 import 유지, 전투 사망 화면 `drawEndBar`와 `hitEndBar` 일치.
  - **정적 검증**: 수정 파일 7개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·괄호/문자열/템플릿 균형·import/export 심볼 일치·미사용 import/함수/변수 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node.js/TypeScript가 없어 `npm run typecheck`, `npm run build`, `node scripts/check-diff.mjs` 및 실브라우저 2인 WebRTC 파티 플레이는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- **파티 메시지 (`src/net/sync.ts`)**: `HostMsg`의 `watch` 메시지에 선택 필드 `ev?: GameEvent[]`를 추가했다(구 클라이언트에서는 무시되어 하위 호환됨).
- **저장 형태(`Profile`) / `firestore.rules` / 난수 순서 / 외부 의존성**: 변경 없음 (`src/profile.ts`는 `cleanItemList` 헬퍼 추가만).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.39` (2026-12-14) 항목 추가 (`VERSION = '0.39'`).
- `README.md`: `구현된 것` 맨 위에 `4.39단계 (v0.39 · Gemini NEON 018)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.39` 행 추가.
- `기획서.md`: 로컬 기준본(v0.40)이 `main` 최신본(v0.43)과 달라 덮어쓰기를 방지하기 위해 이번 ZIP에서는 제외함.
