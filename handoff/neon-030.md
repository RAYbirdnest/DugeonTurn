# neon-030 보고서

BASE: 5e2aa2c
요약: v0.51: 직접 QA 반영(4/5) — 골드 주머니 전용 장비 칸 분리 · 몬스터 특색별 재료 10종 추가 · 은신처 시설 5종 확장(총 9종)
날짜: 2026-12-15

## 한 일
- **QA 9 — 골드 주머니 장비 전용 칸 분리 (`src/sim/types.ts`, `src/sim/inventory.ts`, `src/sim/sim.ts`, `src/profile.ts`, `src/render/inventory.ts`, `src/render/render.ts`, `src/main.ts`)**:
  - `EquipSlot`에 `'pouch'`(골드 주머니) 전용 칸을 추가하고 `ensureGoldPouch()`가 가방 대신 `state.equipment.pouch`에 지급하도록 변경해 가방 1칸을 더 이상 차지하지 않게 했다(기존 저장본·중간 스냅샷 호환 fallback 유지).
  - 인벤토리 장비창에 전용 골드 주머니 바(PC: 장비 2×6 하단 전체 폭 · 모바일: 장비 탭 우측 상단)를 배치해 현재 보유 금화와 진행 바(`0/500G`)를 표시하고, 던전 금화를 주머니 칸 위로 드래그해 바로 합산할 수 있게 했다.
  - `myCardData()`·`equipmentOf()`·`cleanLoadout()`·`resetClass()`·`drawEndOverlay()`에서 `'pouch'`를 제외해 Firestore 결투 카드 보안 규칙(`loadout.size() <= 11`)과 기존 프로필 호환을 완벽히 유지했다.
- **QA 1 — 몬스터 특색별 드랍 재료 10종 추가 (`src/sim/items.ts`, `src/sim/sites.ts`, `src/main.ts`)**:
  - 기존 기본 재료 3종(`철 조각`·`질긴 가죽`·`마력 가루`) 외에 몬스터 특색별 재료 10종(총 13종)을 추가했다:
    - 일반·네임드 7종: `고블린 톱니` · `부패한 뼈` · `독샘` · `망령의 정수` · `오크 송곳니` · `저주받은 철편` · `핏빛 결정`
    - 보스 3종 확정 드랍(일반 1개 · 나이트메어 2개): `왕관의 파편`(해골 왕) · `살덩이 핵`(살덩이 골렘) · `진홍의 성배 조각`(백작 블라드)
  - 보물상자·일일 보상·유품 이벤트는 기본/일반 재료(`BASE_MATERIAL_IDS`/`COMMON_MATERIAL_IDS`)를 사용해 보스 전용 재료가 보스 처치로만 획득되도록 분리했다.
- **QA 7 — 은신처 시설 5종 추가(총 9종) & 2탭 UI (`src/hideout.ts`, `src/sim/camp.ts`, `src/profile.ts`, `src/render/hideout.ts`, `src/render/lobby.ts`, `src/main.ts`)**:
  - 기존 4종(`침상`·`약초밭`·`지도 탁자`·`훈련장`)에 확장 시설 5종(모두 Lv 0~3)을 추가했다:
    - **대장간 모루 (`anvil`)**: 주는 피해(물리·마법) `+3% / +6% / +10%`
    - **연금술 작업대 (`alchemy`)**: 회복 물약 회복량 `+10% / +20% / +35%`
    - **보물 감정대 (`appraiser`)**: 행운 `+30 / +70 / +120` · 상인 판매가 `+8% / +16% / +25%`
    - **대형 금고 (`vault`)**: 창고 최대 칸 수 `100 → 120 → 140 → 160칸`
    - **전술 서재 (`study`)**: 판 종료 시 직업 경험치 `+10% / +20% / +30%`
  - 은신처 UI를 **`[기본 시설 (4) | 확장 시설 (5)]`** 2개 탭(업그레이드 가능 수 배지 포함)으로 구성하고, 확장 시설 탭 우하단에 창고 내 13종 재료 보유량을 한눈에 확인하는 **「보유 재료 (창고)」** 카드를 추가했다.
- **TS2300 수정 (`src/sim/inventory.ts`)**: `stashHasRoom()` 매개변수 이름(`max`)이 함수 내부 지역 변수 `const max = itemBase(item).stack;`과 중복되던 문제를 `cap = STASH_MAX`로 수정했다.

## 파일 목록
- 수정: src/sim/types.ts
- 수정: src/sim/camp.ts
- 수정: src/sim/items.ts
- 수정: src/sim/sites.ts
- 수정: src/sim/inventory.ts
- 수정: src/sim/sim.ts
- 수정: src/hideout.ts
- 수정: src/profile.ts
- 수정: src/render/hideout.ts
- 수정: src/render/inventory.ts
- 수정: src/render/lobby.ts
- 수정: src/render/render.ts
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: README.md
- 수정: GEMINI.md
- 삭제: 없음

## 눌러 보는 법
- **골드 주머니 전용 칸 (QA 9):** 로비 `창고·장비`와 던전 인벤토리(`B`/`I`)에서 장비창 아래(모바일은 `장비` 탭 우측 상단)에 **`🪙 골드 주머니`** 전용 칸이 표시되고, 던전 입장 시 가방 칸을 차지하지 않으며 금화를 줍거나 주머니 칸으로 드래그할 때 `0/500G`가 올라가는지 확인한다.
- **몬스터 특색별 재료 (QA 1):** 던전에서 고블린·해골·거미·오크·망령·저주받은 성 몬스터·보스를 처치했을 때 각 몬스터 특색에 맞는 재료가 드랍되는지 확인한다.
- **은신처 확장 시설 5종 (QA 7):** 로비 `은신처` 탭에서 상단 **`[기본 시설 (4) | 확장 시설 (5)]`** 탭을 전환해 신규 5종 시설과 우하단 `보유 재료 (창고)` 현황 카드가 잘 표시되는지, `대형 금고` 업그레이드 시 창고 한도가 `120/140/160`으로 늘어나고 `보물 감정대` 업그레이드 시 상인 판매가와 스탯창 행운이 오르는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **TS2300 중복 선언 점검**: `src/sim/inventory.ts` `stashHasRoom(c, item, cap = STASH_MAX)` 수정 및 전체 수정 `.ts` 파일의 최상위 함수 매개변수-지역 변수 중복 선언(TS2300) 전수 검사 0건 확인.
  - **4장 규칙 확인 결과**:
    - `src/sim/` 순수성: DOM·`Math.random`·`Date`·`Math.exp`/`pow` 미사용, 모듈 순환 참조 0건.
    - 저장 형태(`Profile`) 호환: `HideoutState`에 선택 추가된 5개 시설 필드는 `migrate()`에서 누락 시 모두 `0`으로 초기화되며 저장 키·`version: 3` 무변경. `EquipSlot` `'pouch'`는 `equipmentOf`/`cleanLoadout`/`myCardData`에서 제외되어 기존 저장본 및 `firestore.rules`(`duel.loadout.size() <= 11`) 100% 호환.
    - `src/net/sync.ts`·`firestore.rules`: 무변경. `CampBonus.luck`은 `cleanCamp`에서 0~120 범위 검증 완료.
    - `shadowBlur` 신규 추가 0건, Firebase 동적 import 유지, PC·모바일 배치 및 그리기/판정 좌표 공유(`hideoutLayout`·`invLayout`/`compactLayout`) 준수.
  - **정적 검증**: 수정 파일 16개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·괄호/문자열/템플릿 균형·전체 저장소 import/export 심볼 일치·미사용 import/함수/변수 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 플레이 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- **저장 형태(`HideoutState`) 확장 & `EquipSlot` `'pouch'` 추가 (`src/hideout.ts`, `src/profile.ts`, `src/sim/types.ts`, `src/sim/inventory.ts`)**:
  - `HideoutState`에 5개 시설 레벨(`anvil`·`alchemy`·`appraiser`·`vault`·`study`)을 추가했으며 기존 v3 저장본 로드 시 `migrate()`가 모두 `0`으로 안전 보정한다.
  - `EquipSlot`에 `'pouch'`를 추가하되 로비 저장(`equipmentOf`)·결투 카드(`myCardData`)·검증(`cleanLoadout`)에서 제외해 `firestore.rules` 11칸 제한과 기존 저장본을 완벽히 보존한다. `firestore.rules`·외부 의존성 변경 없음.

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.51` (2026-12-15) 항목 추가 (`VERSION = '0.51'`).
- `README.md`: `구현된 것` 맨 위에 `4.51단계 (v0.51 · Gemini NEON 030 · 직접 QA 4/5)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.51` 행 추가.
