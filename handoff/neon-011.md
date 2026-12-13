# neon-011 보고서

BASE: 14be4a7
요약: QA 7차(v0.32): 던전 직접 상호작용 · 바바리안 그로기 너프 · 이벤트 스탯/난이도 차등 · 그로기 중 후위 차단 · 스택 나누기 · 보급품 수동 수령
날짜: 2026-12-14

## 한 일
- **던전 상호작용 통일 (`src/sim/types.ts`, `src/sim/sim.ts`, `src/render/layout.ts`, `src/render/render.ts`, `src/main.ts`):**
  - 보물상자·시체·더미·이벤트·미믹을 밟거나 다가갈 때 자동으로 열리거나 기습하던 동작을 제거하고, 달리기 2칸 이동도 상자·이벤트에서 끊기지 않게 정리했다.
  - 발밑에 상호작용 가능한 대상(`interactTarget`)이 있을 때 화면에 상호작용 버튼(PC 핫바 위 중앙 · 모바일 우측 엄지 버튼 위)을 띄우고, 버튼 또는 PC `E`/`F`/`Space` 키로 `{ kind: 'interact' }` 명령을 보내 직접 열도록 통일했다(미믹도 상호작용 시 기습 발동).
- **바바리안 그로기 피니시 너프 (`src/sim/constants.ts`, `src/sim/combat.ts`):**
  - 바바리안 `두개골 분쇄`의 타수를 `1~3타`(기본 3초 기준 2타, 기존 2~5타·3타)로 줄이고, 타당 기본 배율을 `45%~65% + 그로기 시간/6`(기존 `105%~130% + 그로기 시간/3`)으로 하향 조정했다.
- **던전 이벤트 요구 스탯 상향 및 나이트메어 차등 (`src/sim/sites.ts`):**
  - 장비 없이 기본 스탯만으로 쉽게 통과하던 문턱형 선택지 요구치를 `18~23`(기존 `14~18`)으로 올리고 확률형 기본 확률을 `-10%p` 조정했다.
  - 나이트메어 던전에서는 문턱 요구 스탯 `+5` · 확률형 성공률 `-15%p`의 난이도 차등을 적용했다.
- **선두 그로기 중 후위 몬스터 공격 차단 (`src/sim/combat.ts`):**
  - 선두 몬스터가 그로기에 들어가면 후위 몬스터의 진행 중인 지원 공격 체크를 즉시 취소하고, 선두 그로기 동안 `followersTurn`의 후위 게이지 충전·발동 및 `resolveChecks`의 후위/지원 공격 처리를 모두 차단했다.
- **겹친 소모품·재료 나누기(스택 분할) (`src/sim/types.ts`, `src/sim/inventory.ts`, `src/render/inventory.ts`, `src/main.ts`):**
  - `{ kind: 'split'; itemId: number; count: number }` 명령과 인벤토리 상세 `나누기` 버튼을 추가했다.
  - 가방·창고·컨테이너에서 2개 쌓인 소모품·재료는 즉시 1/1로 분할되고, 3개 이상은 숫자 입력 창(`1 ~ N-1`)으로 원하는 개수만큼 떼어 낼 수 있다(가방 빈칸·창고 상한 100개 검사 포함).
- **사망 시 완전 빈손 복귀 및 로비 무료 보급품 수동 수령 (`src/profile.ts`, `src/sim/sim.ts`, `src/render/lobby.ts`, `src/main.ts`):**
  - `equipLoadout`에서 기본 장비·소모품 자동 지급을 제거해 던전 사망 시 알몸(빈손) 상태로 로비에 돌아오도록 수정했다.
  - `Profile.supplyReady` 플래그(최초 시작 · 던전 사망 시 `true`, 수령 · 탈출 시 `false`)와 `grantStarterSupplies`를 추가하고, 로비 홈에 `📦 기본 보급품 수령 (무료)` 버튼을 배치했다. 사망 후 로비로 돌아오면 홈 화면을 열어 바로 수령할 수 있게 했으며, 옵션의 `직업 초기화`는 착용 장비만 창고로 옮겨 무한 보급 악용을 막았다.

## 파일 목록
- 새 파일: 없음
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/profile.ts
- 수정: src/render/inventory.ts
- 수정: src/render/layout.ts
- 수정: src/render/lobby.ts
- 수정: src/render/render.ts
- 수정: src/sim/combat.ts
- 수정: src/sim/constants.ts
- 수정: src/sim/inventory.ts
- 수정: src/sim/sim.ts
- 수정: src/sim/sites.ts
- 수정: src/sim/types.ts
- 수정: 기획서.md
- 삭제: 없음

## 눌러 보는 법
- **던전 상호작용:** 던전에 들어가 보물상자·시체·이벤트(◆) 위를 걸어 지나갈 때 창이 자동으로 안 열리는지 확인하고, 위에서 멈춰 화면의 `상호작용` 버튼 또는 PC `E`/`F`/`Space`를 눌러 열리는지(미믹은 상호작용 시 기습하는지) PC와 `?ui=mobile`에서 확인한다.
- **바바리안 그로기 너프 & 그로기 중 후위 차단:** 바바리안으로 무리 전투에 들어가 선두를 그로기시켰을 때 두개골 분쇄 타수(기본 2타)와 피해가 줄어들었는지, 그로기 지속 시간 동안 후위 몬스터의 지원 공격이 끊기고 나오지 않는지 확인한다.
- **이벤트 요구 스탯 & 나이트메어 차등:** 일반 던전과 나이트메어 던전에서 이벤트(◆)와 상호작용해 요구 스탯(일반 18~23, 나이트메어 +5)과 성공률 차등을 확인한다.
- **스택 나누기:** 로비 창고·가방 또는 던전 가방에서 2개 이상 겹친 물약·투척품·재료를 누른 뒤 `나누기`를 눌러 2개는 즉시 1/1 분할, 3개 이상은 원하는 개수로 나뉘는지 확인한다.
- **사망 알몸 & 보급품 수동 수령:** 새 프로필 또는 던전 사망 후 로비 홈으로 돌아왔을 때 장비가 비어 있는지 확인하고, 로비 홈의 `📦 기본 보급품 수령 (무료)` 버튼을 눌러 1회 지급된 뒤 버튼이 사라지는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과:**
    - `src/sim/` 결정론: DOM·`Math.random`·`Date`·`Math.exp`/`pow` 미사용, 기존 `rng`·`lootRng` 호출 순서 유지.
    - 파티 동기화(`Cmd`): 새 명령 `{ kind: 'interact' }`·`{ kind: 'split'; itemId: number; count: number }`는 `exploreCmd`가 처리해 `party.ts` 파티 판(방장·파티원)에서도 동일하게 동작한다. `GameState` 필드 변경 없음.
    - 저장 호환(`src/profile.ts`): 저장 키(`dungeonturn.profile.v1`)와 `version: 3` 유지. 선택 필드 `Profile.supplyReady?: Partial<Record<ClassId, boolean>>`을 추가하고 `emptyProfile()`과 `migrate()`에서 구 저장본 호환 검증(미존재 시 해당 직업 `loadouts`가 비어 있으면 `true`)을 구현했다.
    - 번들·Firebase·그리기: Firebase 동적 import 유지, `shadowBlur` 미사용, `exploreLayout().interact`와 `homeLayout().supply`를 그리기(`drawExplore`·`drawHome`)와 판정(`main.ts`·`hitHome`)이 동일 좌표로 공유.
  - **정적 검사:** 수정된 16개 파일 및 `handoff/neon-011.md` 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 무결성, `.ts` 13개 괄호/문자열/템플릿 짝·미사용 import/매개변수 0건·타입 참조 정합성 점검 완료.
- 못 확인:
  - 이 환경에 Node.js/TypeScript가 없어 `npm run typecheck`, `npm run build`, `node scripts/check-diff.mjs` 및 실제 브라우저·모바일·파티 플레이 동작은 미확인 (GitHub Actions 자동 점검 예정).

## ⚠ 위험 변경
- **저장 형태(`Profile`):** `Profile`에 선택 필드 `supplyReady?: Partial<Record<ClassId, boolean>>` 추가 (`dungeonturn.profile.v1` · `version: 3` 유지, `migrate()` 구 저장본 호환 검증 포함).
- **파티 동기화(`Cmd`):** `Cmd`에 `{ kind: 'interact' }`, `{ kind: 'split'; itemId: number; count: number }` 추가 (`exploreCmd`에서 처리해 1인·파티 공통 지원, `GameState` 스키마 변경 없음).
- **`firestore.rules` / 난수 순서 / 외부 의존성:** 변경 없음.

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.32` (2026-12-14) QA 7차 항목 추가 (`VERSION = '0.32'`).
- `기획서.md`: 3번째 줄 머리말(`v0.40`) 및 10장 진행 상황(`4.32단계`) 반영.
- `README.md`: 탐험/인벤토리/보급품 조작 안내 및 `구현된 것` 맨 위 `4.32단계 (v0.32)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.32` 추가 (`14be4a7` 기준 본문 전체 보존).
