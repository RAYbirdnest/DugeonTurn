# neon-021 보고서

BASE: e0801c2
요약: v0.42: 파티 멀티플레이 2차 안정화 (관전 쓰러짐·WebRTC 재연결·동시 사망 대칭·관전 오염 차단) & 협동 편의 개선 (공유 알림·부활 진행 바·공동 루팅 정리)
날짜: 2026-12-14

## 한 일
- **4. 게스트 관전 쓰러짐 시간·부활 바 복구 & `unwatch` 즉시 동기화 (`src/render/render.ts`, `src/main.ts`)**: `downedTicksOf()`·`reviveOf()`가 `state`에 실린 `_slot`을 우선 읽도록 고쳐, 게스트가 쓰러진 파티원을 관전할 때 `남은 시간 0초`로 뜨고 부활 바가 안 보이던 버그를 수정했다. 방장이 `unwatch`를 보낼 때 `sendView(uid, slot, false)`도 함께 전송해 종료 화면의 `관전하기` 버튼이 즉시 사라지게 했다.
- **6. WebRTC 재연결·`disconnected` 감지·시그널링 리스너 해제 (`src/online/p2p.ts`)**: 방장이 `relink()`나 새로고침으로 새 `hostLink`를 열었을 때 활성 피어가 없는데 `answer`가 남아 있는 `parties/{id}/rtc/{uid}` 문서를 `deleteDoc`으로 정리하고(`firestore.rules` 기존 허용 규칙 범위), 게스트는 문서가 지워지면 타임아웃을 기다리지 않고 300ms 후 즉시 새 `offer`를 보내도록 개선했다. 양쪽 모두 `pc.connectionState === 'disconnected'`에 4초 유예 타이머를 두어 망 전환·끊김을 빠르게 감지하고, 게스트는 `dc.onopen` 시점에 Firestore 스냅샷 리스너(`c.unsub()`)를 즉시 해제한다.
- **7. `partyStep` 동시 사망 비대칭 처리 수정 (`src/sim/party.ts`)**: 틱 시작 시점의 기존 사망 여부(`wasDead`)를 기록하고 모든 슬롯의 피해·행동을 먼저 정산한 뒤 `anyActiveAfter` 기준으로 쓰러짐/즉시 사망을 일괄 결정하도록 변경했다. 같은 틱에 2명이 동시 사망할 때 0번만 `downed`→`finalDeath`(유해 생성·사인 덮어쓰기)되고 1번은 전투 상태가 남던 비대칭을 해소했다.
- **8. 관전 중 탐험 전역 연출 상태 오염 차단 (`src/render/render.ts`, `src/main.ts`)**: `ExploreInfo`에 `spectating?: boolean`을 추가해 `drawWatch()`에서 `spectating: true`를 넘기고, 관전 화면에서는 `trackFacing`·`noteWeaponSwap`·`drawSwapFlash`를 건너뛰어 내 영웅의 방향·무기 교체 배너 상태가 오염되지 않도록 수정했다.
- **공유 이벤트 알림 확장 (`src/sim/sim.ts`)**: `notifyMates()`를 추가해 잠긴 방 문 열림(`tryOpenDoor`), 보스방·네임드 방 진입, 암시장 고블린 상인 발견(`enterRoomIfNeeded`)을 다른 파티원에게도 알림으로 공유한다.
- **부활 진행 바 추가 (`src/render/render.ts`)**: 쓰러진 파티원 옆 1칸 안에서 살리는 중일 때 살리는 사람 화면 하단·중앙에 `이름 살리는 중… N.N초 (완료 시 내 체력 절반 소모 · 움직이면 취소)` 진행 바(`drawRevivingBar`)를 표시한다.
- **공동 루팅 선택·팝업 자동 해제 (`src/render/inventory.ts`)**: `pruneMissingSel()`을 `drawInventory()`와 `invPointerDown()` 시작부에 추가해, 다른 파티원이 같은 상자·시체에서 먼저 집어간 아이템을 선택·드래그 중이면 선택과 모바일 상세 팝업을 즉시 정리한다.

## 파일 목록
- 수정: src/sim/party.ts
- 수정: src/sim/sim.ts
- 수정: src/online/p2p.ts
- 수정: src/render/render.ts
- 수정: src/render/inventory.ts
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: README.md
- 수정: GEMINI.md
- 삭제: 없음

## 눌러 보는 법
- **관전 쓰러짐 표시 & 전역 상태 오염:** 2인 파티에서 한 명이 먼저 탈출해 관전하는 도중 남은 파티원이 쓰러질 때, 관전 화면에 정확한 남은 구조 시간과 부활 진행 바가 표시되고 관전 전환 시 엉뚱한 `무기 교체` 배너가 뜨지 않는지 확인한다. 남은 파티원도 끝나면 `관전하기` 버튼이 즉시 사라지는지 확인한다.
- **부활 진행 바 & 공유 알림 & 공동 루팅:** 쓰러진 파티원 옆에 가만히 섰을 때 내 화면 하단에 초록 부활 진행 바가 차오르는지, 한 명이 잠긴 문·보스방·네임드·고블린 상인을 열거나 발견할 때 상대 화면에도 알림 토스트가 뜨는지, 같은 상자를 동시에 열어 상대가 가져간 아이템의 상세 팝업이 바로 닫히는지 확인한다.
- **WebRTC 재연결:** 파티 구성 후 방장이 새로고침하거나 연결 중 다시 입장 버튼을 눌러 `relink()`했을 때 15초 타임아웃 없이 곧바로 재연결되는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과 (`src/sim/party.ts`, `src/sim/sim.ts` 결정론 점검 포함)**:
    - `src/sim/` 순수성: DOM·`Math.random`·`Date`·`Math.exp`/`pow` 미사용.
    - 난수 호출 순서·결정론 (`partyStep` 7번 수정 & `notifyMates`): `wasDead`·`anyActiveAfter` 및 `notifyMates()`는 `state.rng`·`state.lootRng`를 단 한 번도 호출하지 않으며 기존 난수 호출 순서를 바꾸지 않는다. 슬롯 처리는 결정적 인덱스 순서(`0..P.length-1`)로만 진행되고, 1인 플레이(`state.party === null`)는 `partyStep`과 `notifyMates`가 실행되지 않아 기존 솔로 `replay()`·`stateHash()`가 100% 동일하다.
    - 파티 동기화(`src/net/sync.ts`) 및 저장 형태(`src/profile.ts`)·`firestore.rules`: 미수정 (`p2p.ts`의 `deleteDoc`은 기존 `firestore.rules`의 `match /rtc/{uid}` `allow delete: if signedIn() && (me() == uid || me() == party().leader)` 규칙을 그대로 사용한다).
    - 성능·번들: `shadowBlur` 미사용, Firebase 동적 import 유지.
  - **정적 검증**: 수정 파일 9개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·괄호/문자열/템플릿 균형·import/export 심볼 일치·미사용 import/함수/변수 0건·클로저 내 nullable `let` 참조 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 2인 WebRTC 플레이는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- **시뮬레이션 (`src/sim/party.ts`, `src/sim/sim.ts`)**: `partyStep()`에서 동시 사망 시 `downIfDead()` 판정을 슬롯 루프 뒤로 모아 대칭화했고, `sim.ts`에서 파티 공유 이벤트 알림(`notifyMates`)을 추가했다. 두 변경 모두 난수(`rng`/`lootRng`)와 1인 플레이 경로를 전혀 건드리지 않으며 결정론을 유지한다.
- **저장 형태(`Profile`) / `firestore.rules` / `src/net/sync.ts` / 외부 의존성**: 변경 없음.

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.42` (2026-12-14) 항목 추가 (`VERSION = '0.42'`).
- `README.md`: `구현된 것` 맨 위에 `4.42단계 (v0.42 · Gemini NEON 021)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.42` 행 추가.
- `기획서.md`: 이번 작업은 멀티플레이 버그 수정·UX 개선이며 보스 기믹은 아이디어 제안 단계이므로 미수정.
