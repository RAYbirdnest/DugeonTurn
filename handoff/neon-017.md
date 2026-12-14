# neon-017 보고서

BASE: 2ec9130
요약: v0.38: 고블린 상인·골드 주머니·파티·슬링 패링·진자 연속 방어 버그 7건 수정 & resetCombatUiState 단일화
날짜: 2026-12-14

## 한 일
- **1. 고블린 상인 부분 합치기 증발·전액 차감 수정 (`src/sim/inventory.ts`, `src/sim/sim.ts`)**: `canFitInBag()`을 추가해 `buyFromGoblinMerchant()`에서 구매 아이템 전체 수량이 기존 스택 잔여 공간 또는 가방 빈칸에 완전히 들어갈 수 있는지 사전 검증한다. 부분 합치기(`'some'`)로 남은 수량이 사라지고 전액이 차감되던 문제를 차단했다.
- **2. 배낭 교체·해제 시 골드 주머니 바닥 드랍 방지 (`src/sim/inventory.ts`, `src/render/inventory.ts`)**: `packItems()` 정렬에서 `goldPouch`를 최우선 배치하고 `refitBag()`·`changeBag()`·`dropToGround()`에서 `goldPouch`가 넘침·바닥 드랍 대상이 되지 않도록 다중 방어했다. 인벤토리 드래그/더블탭 빠른 이동에서도 `goldPouch`의 컨테이너 드랍을 막았다.
- **3. 파티 입장 시 게스트 `ensureGoldPouch` 방장 창고 오염 수정 (`src/sim/sim.ts`, `src/sim/party.ts`)**: `ensureGoldPouch(state, onOverflow?)`에 넘침 콜백을 추가하고, `addMember()`에서는 방장의 `state.stashLeft` 대신 `dropItemHere(state, it)`로 게스트 발밑에 내려놓도록 수정했다.
- **4. 슬링 패링 조기 투입 판정 누락 & 목표 원 직접 클릭 우회 수정 (`src/main.ts`, `src/render/combat.ts`)**: `pointerdown` 잡기 영역을 중앙 원(코어) 근처로 제한하고 목표 원 내부 클릭을 차단했다. 판정 창(`-win.bad`) 이전 조기 투입 시 `parryDrag.inSocket` 대기 상태(`타이밍에 놓기!` 표시)로 전환해 타이밍에 맞춰 손을 떼거나(`pointerup`) 다시 빼서 재투입할 때 정상 판정되도록 보완했다.
- **5. 연속 공격(`multi`) 진자 왕복 박자 놓침·스윙 꼬임 수정 (`src/main.ts`)**: `flushExpiredMultiBeats()`를 `syncJudge()`·`onTap()`·`triggerPendulumBeat()`·`pointermove`에서 선행 호출해 만료된 박자를 즉시 반영한다. 진자 판정은 실제 판정 창(`off >= -win.bad`) 안에서만 소비해 왕복 준비 동작이 다음 박자의 조기 Miss로 소비되며 좌↔우 위상이 꼬이던 문제를 제거하고, 박자 갱신 시 피벗 동기화·전환 감도(8px)·스윙 문턱(16/20px)을 안정화했다.
- **6. 파티 모드 고블린 상인 `open` 공유 충돌 & 조우 후 재오픈 수정 (`src/sim/types.ts`, `src/sim/sim.ts`, `src/sim/combat.ts`, `src/sim/party.ts`, `src/render/goblinShop.ts`)**: 공유 `goblinMerchant.open` 대신 영웅별 `Hero.goblinOpen`으로 분리해 파티원 간 상점 열림 충돌을 없애고, `startEncounter()`·`movePlayer()`·`downIfDead()`에서 `goblinOpen = false`로 닫아 전투 종료 후 자동 재오픈을 방지했다.
- **7. `dungeonGold → goldPouch` 직접 드래그(`stack`) 합산 지원 (`src/render/inventory.ts`, `src/sim/inventory.ts`)**: `dropTarget()`·`drawDragGhost()`와 `handleInventoryCmd()` `case 'stack'`에서 던전 금화를 가방의 골드 주머니 위에 직접 드래그해 놓을 때 합산되도록 연결했다.
- **전투 UI 상태 초기화 단일화 (`src/main.ts`)**: `openLobby`·`startRun`·`encounter`·`startDuel`·`finishDuel`·`guestStart` 6곳에 흩어져 일부 필드가 누락되던 전투 UI·판정·드래그·잔상 초기화를 `resetCombatUiState()` 단일 함수로 통합했다.

## 파일 목록
- 수정: src/sim/types.ts
- 수정: src/sim/inventory.ts
- 수정: src/sim/sim.ts
- 수정: src/sim/combat.ts
- 수정: src/sim/party.ts
- 수정: src/render/goblinShop.ts
- 수정: src/render/inventory.ts
- 수정: src/render/combat.ts
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: README.md
- 수정: GEMINI.md
- 삭제: 없음

## 눌러 보는 법
- **고블린 상인 구매·파티 충돌·조우 후 닫힘**: 가방에 빈칸 없이 물약 2/3개만 둔 상태에서 고블린 상인의 물약 2개 묶음을 구매하려 할 때 `가방에 빈칸이 없다`가 뜨고 금화·품목이 유지되는지 확인한다. 상점을 연 채 몬스터와 조우 후 전투가 끝나도 상점이 다시 열리지 않는지, 파티 모드에서 한 명이 상점을 열거나 이동해도 다른 파티원 화면에 영향이 없는지 확인한다.
- **골드 주머니 보호 & 금화 직접 드래그**: 가방이 가득 찬 상태에서 배낭을 교체·해제할 때 골드 주머니가 바닥에 떨어지지 않는지, 시체·상자의 금화를 가방의 골드 주머니 칸 위에 직접 드래그할 때 `합산 +NG` 미리보기와 함께 합산되는지 확인한다.
- **슬링 패링 & 진자 왕복**: 전투 중 목표 원을 직접 클릭해도 슬링 패링이 발동하지 않고 중앙 원에서 드래그해야 하는지, 판정 타이밍보다 일찍 목표 원에 넣으면 `타이밍에 놓기!` 대기 후 떼는 시점에 판정이 들어가는지 확인한다. 연속 공격(`multi`) 중 좌↔우로 빠르게 왕복하거나 한 박자를 놓쳐도 다음 방향이 꼬이지 않고 이어지는지 PC와 `?ui=mobile`에서 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` 순수성: DOM·`Math.random`·`Date`·`Math.exp`/`pow` 미사용, 기존 `rng`·`lootRng` 호출 순서·횟수 무변경.
    - 파티 동기화(`Hero.goblinOpen?`): 선택 필드 추가로 기존 `PartySlot`·`sync.ts` 자동 동기화 및 하위 호환 유지, `SKIP`·`LISTS`·`ARRS` 구조 무변경.
    - 저장 형태(`src/profile.ts`): 미수정 (`dungeonturn.profile.v1` · `version: 3` 유지).
    - 그리기/판정 좌표 공유·성능·번들: `parryWidgetGeom`·`dropTarget` 그리기/판정 일치, `shadowBlur` 미사용, Firebase 동적 import 유지.
  - **정적 검증**: 수정 파일 12개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 수 감소 0건·파일 축소 경고 0건·괄호/문자열/템플릿 균형·import/export 심볼 일치·미사용 import 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node.js/TypeScript가 없어 `npm run typecheck`, `npm run build`, `node scripts/check-diff.mjs` 및 실브라우저·파티 플레이는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- **파티 동기화 (`Hero.goblinOpen?`)**: `Hero`에 선택 필드 `goblinOpen?: boolean`을 추가해 `sync.ts`에서 영웅별로 자동 동기화된다(기존 `GoblinMerchant.open` 필드는 호환용으로 유지하며 `false` 고정).
- **저장 형태(`Profile`) / `firestore.rules` / 난수 순서 / 외부 의존성**: 변경 없음.

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.38` (2026-12-14) 항목 추가 (`VERSION = '0.38'`).
- `README.md`: `구현된 것` 맨 위에 `4.38단계 (v0.38 · Gemini NEON 017)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.38` 행 추가.
- `기획서.md`: 로컬 기준본(v0.40)이 `main` 최신본(v0.43)과 달라 덮어쓰기를 방지하기 위해 이번 ZIP에서는 제외함.
