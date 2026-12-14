# neon-023 보고서

BASE: de89efc
요약: v0.44: 보스전 2단계 개편 — 보스방 2인 협동 레이드 (체력·무력화·부위 공유 · 어그로 교대 · 2.B안 개인 보상 분리 지급 · 레이드 미니 상태바)
날짜: 2026-12-14

## 한 일
- **보스방 2인 협동 레이드 합류 & 단일 틱 처리 (`src/sim/boss.ts`, `src/sim/sim.ts`, `src/sim/combat.ts`, `src/sim/types.ts`, `src/sim/party.ts`)**:
  - 파티 모드에서 보스 3종(`boneKing`·`fleshGolem`·`countVlad`)이 이미 다른 파티원과 교전 중이어도 시야 내 3칸 이내로 접근하면 기습 없이 협동 레이드에 합류한다(`joinBossRaid`). 합류 시 진행 중인 보스 게이지·시전·디버프·부위 파괴 상태를 초기화하지 않으며, 슬롯별 `nextCheckId`(`state.me * 10000 + 1`)로 판정 ID 충돌을 원천 차단했다.
  - 두 영웅이 같은 보스를 공유할 때 보스의 쿨타임·디버프·그로기(`lastCdTick`), 기믹·2페이즈(`lastTick`), 행동 게이지·소환수(`lastActTick`)가 틱당 정확히 1회만 실행되도록 단일 틱 권한을 적용했다.
  - 그로기 진입 시 참가자 중 도적이 있으면 약점 원(`groggySpots`)을 생성하고 모든 참가자의 진행 중 체크를 정리·알림한다.
- **어그로 교대 & 주 타깃/비타깃 패턴 분기 (`src/sim/boss.ts`, `src/sim/combat.ts`)**:
  - 피해량에 거리 가중치(거리 1 `×1.4` · 거리 2 `×1.0` · 거리 3 `×0.75`)와 무력화 가중치(`×1.5`), 초당 근접 어그로 유지(`+3`)·자연 감쇠(`×97%`)를 반영해 실시간 어그로를 계산한다. 현재 주 타깃 대비 `15% + 10` 이상 앞서면 어그로가 교대되며 레이드 배너로 알린다.
  - 보스 행동 게이지가 차면 어그로 1순위 주 타깃에게 본 패턴(`monsterAct`)을 시전하고, 비타깃 파티원에게는 견제 `여파 공격`(`support` 체크)을 보내 두 사람 모두 능동적으로 전투에 참여하게 했다.
  - 한 명이 후퇴·쓰러짐·사망·연결 끊김으로 이탈해도 다른 파티원이 남아 있으면 `leaveBossRaid()`가 보스 디버프·소환수·페이즈를 유지하고 어그로를 즉시 인계한다(후퇴 시 보스 재정비·기절 미적용).
- **2.B안 개인 보상 분리 지급 (`src/sim/boss.ts`, `src/sim/combat.ts`, `src/main.ts`)**:
  - 2명 이상이 참여·기여한 보스 처치 시 공용 시체 대신 `distributeRaidBossRewards()`가 참가자 전원(생존·쓰러짐 포함, 이탈/사망 제외)에게 처치 수·경험치와 개인 보스 전리품을 각자 가방·골드 주머니로 지급하고, 가방이 부족해 넘친 아이템은 본인 발밑의 `${이름}의 보스 전리품`으로 분리 배치한다.
- **전투 상단 협동 레이드 미니 상태바 (`src/render/combat.ts`, `src/main.ts`)**:
  - 2인 협동 보스전 중 오른쪽 상단 여유 공간(`L.info`)에 `drawBossRaidPanel`을 추가해 참가자별 직업 색상·이름·`(나)`·거리·실시간 HP 막대·`👑 어그로` 왕관을 표시하고, 상단 보스 바에 `[협동 보스]` / `[협동 보스 · 2P]` 태그를 표기한다(`Monster.boss.raid.allies`를 통해 `sync.ts` 자동 동기화).
- **typecheck 오류 수정 (`src/sim/boss.ts`)**: `isRealBoss(m: Monster | undefined)`의 반환 타입이 타입 가드(`m is Monster`)여서 `Monster` 타입에 `isRealBoss(m) || m.bossSummon === true`를 썼을 때 우항이 `never`로 좁혀지던 `TS2339` 3건을 `boolean` 반환 + `m === undefined` 명시 검사로 수정했다.

## 파일 목록
- 수정: src/sim/types.ts
- 수정: src/sim/boss.ts
- 수정: src/sim/combat.ts
- 수정: src/sim/sim.ts
- 수정: src/sim/party.ts
- 수정: src/render/combat.ts
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: README.md
- 수정: GEMINI.md
- 삭제: 없음

## 눌러 보는 법
- **2인 보스 협동 합류 & 미니 상태바:** 2인 파티로 지하미궁 또는 저주받은 성 보스방에 들어가 방장이 먼저 보스와 조우한 뒤, 파티원이 보스 3칸 이내로 다가가면 기습 없이 레이드에 합류하는지 확인한다. 양쪽 화면 우상단에 `⚔ 협동 레이드 (2명)` 패널(거리·체력·`👑 어그로`)이 뜨는지 PC와 `?ui=mobile`에서 확인한다.
- **어그로 교대 & 견제 여파:** 근접 거리(1)에서 무력화·딜을 넣는 쪽으로 `👑 어그로`가 넘어가는지, 보스 본 패턴 시 비타깃 파티원에게 `여파 공격 (견제)`이 들어오는지 확인한다.
- **이탈 유지 & 2.B안 개인 보상:** 한 명이 후퇴하거나 쓰러져도 남은 파티원이 보스전을 계속할 수 있는지, 보스 처치 시 두 사람 모두에게 경험치·처치 카운트와 `보스 개인 보상` 알림 및 각자 가방(넘침은 발밑 전리품)으로 보상이 지급되는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` 순수성: DOM·`Math.random`·`Date`·`Math.exp`/`pow` 미사용, 모듈 간 순환 참조 0건(`withPartySlot`으로 `party.ts` 역참조 제거).
    - 결정론·난수 순서: 1인 플레이(`state.party === null`) 및 1인 보스 처치는 신규 레이드 경로와 `distributeRaidBossRewards()`를 전혀 타지 않아 기존 `replay()`·`stateHash()`·난수 호출 순서가 100% 동일하다. 2인 레이드의 참가자 보상 굴림·소환수 타깃·슬롯 처리는 오름차순 슬롯 인덱스와 `state.tick` 기준 결정적 순서로 동작한다.
    - 파티 동기화(`src/net/sync.ts`): `Monster.boss.raid`가 `LISTS`(`monsters`)에 포함되어 별도 프로토콜 변경 없이 게스트에게 자동 동기화된다.
    - 저장 형태(`Profile`)·`firestore.rules`: 미수정. `shadowBlur` 신규 추가 0건, Firebase 동적 import 유지.
  - **정적 검증**: 수정 파일 10개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·괄호/문자열/템플릿 균형·import/export 심볼 일치·미사용 import/함수/변수 0건·`isRealBoss` 모든 호출 지점 타입 좁힘 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 2인 WebRTC 보스 레이드 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- **멀티플레이 보스 전투 시뮬레이션 (`src/sim/boss.ts`, `src/sim/combat.ts`, `src/sim/sim.ts`, `src/sim/party.ts`, `src/sim/types.ts`)**: 파티 보스 3종에 2인 공유 레이드·어그로 교대·개인 보상 분리 지급을 추가했다. 1인 플레이 경로·난수 순서·저장 형태(`Profile`)·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음.

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.44` (2026-12-14) 항목 추가 (`VERSION = '0.44'`).
- `README.md`: `구현된 것` 맨 위에 `4.44단계 (v0.44 · Gemini NEON 023)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.44` 행 추가.
- `기획서.md`: 3단계(보스 협동 전용 기믹 & 3연속 슬링 패링) 완료 후 보스전 장 전체를 일괄 갱신 예정.
