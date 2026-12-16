# neon-043 보고서

BASE: 419ff9d
요약: v0.64: 골드 공방(2/2) 완성 — 장비 옵션 재감정(최대 3회) · 출정 1판 축복(10판 중 2판 가능)
날짜: 2026-12-16

## 한 일
- **① 장비 옵션 재감정 (`src/sim/types.ts`, `src/sim/items.ts`, `src/profile.ts`, `src/goldSinks.ts`, `src/render/goldSinksUi.ts`, `src/main.ts`)**:
  - 랜덤 옵션이 1개 이상 붙은 장착·창고 장비(무기·방어구·장신구)를 **최대 3회**까지 재감정할 수 있도록 구현했다(`Item.rerollCount?: number`, `cloneItem`·`itemLines`·`cleanItem` 연동).
  - 비용은 **1회차 `500G` → 2회차 `1,000G` → 3회차 `2,000G`**로 증가하며, `rerollItemOptions`로 직전과 완전 동일한 결과를 방지하고 고유 스탯·유물 패시브·네임드·세트 효과는 유지한다. 보험 가입된 장착 장비를 재감정한 경우 보험 지문도 자동 갱신한다.
- **② 출정 1판 축복·연마 (`src/goldSinks.ts`, `src/sim/camp.ts`, `src/profile.ts`, `src/render/goldSinksUi.ts`, `src/main.ts`)**:
  - **5판당 1회 (10판 중 2판 가능):** 축복을 적용해 던전에 출정하면 즉시 소모되며 **4판 재충전 쿨타임(`BLESSING_COOLDOWN_RUNS = 4`)**이 걸린다. 이후 축복 없는 일반 던전(솔로·파티) 1판 완료마다 쿨타임이 1씩 감소해 4판 뒤 다시 받을 수 있다(훈련장·결투장 미소모).
  - 3종 중 택1: **무기 연마(`400G`: 피해 +12% · 치명타 피해 +12% · 판정 여유 +10ms)** · **성수의 가호(`400G`: 최대 체력 +12% · 받는 피해 -6% · 상태이상 지속 -15%)** · **황금의 축복(`500G`: 행운 +100 · 상자 드랍 +15%p · 탈출 충전 -10% · 경험치 +15%)**. 파티 모드에서도 축복 보너스가 잘리지 않도록 `cleanCamp` 상한을 확장했다.
- **골드 공방 4탭 UI 완성 (`src/render/goldSinksUi.ts`, `src/render/lobby.ts`, `src/main.ts`)**:
  - 로비 홈 **「💰 골드 공방」**(단축키 `G`) 모달을 4개 탭(`🎲 재감정 · 🛡 장비 보험 · ✨ 출정 축복 · 🎁 암시장 상자`)으로 통합하고, 홈 버튼 보조 요약에 보험·축복 활성 상태를 함께 표시한다.

## 파일 목록
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/goldSinks.ts
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/profile.ts
- 수정: src/render/goldSinksUi.ts
- 수정: src/render/lobby.ts
- 수정: src/sim/camp.ts
- 수정: src/sim/items.ts
- 수정: src/sim/types.ts

## 눌러 보는 법
- 로비 홈 영웅 초상화 오른쪽 **「💰 골드 공방」** 버튼(또는 키보드 `G`)을 눌러 모달을 연다.
  1. **🎲 재감정 탭:** 장착 또는 창고 장비를 선택하고 재감정 버튼을 눌러 `500G → 1,000G → 2,000G` 차감과 `3/3회` 한도 도달 차단, 아이템 상세창의 `옵션 재감정: N/3회` 표기를 확인한다.
  2. **✨ 출정 축복 탭:** 3종 중 1종을 구매한 뒤 로비 홈 버튼 요약과 영웅 스탯 반영을 확인하고, 던전 출정 시 축복 발동 토스트 및 종료 후 `4판 남음` 재충전 쿨타임(일반 던전 4판 완료 시 재개방)을 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` 결정론 유지 (`Math.random`/`Date`/`DOM` 미사용, 기존 난수 호출 순서 무변경).
    - 저장 데이터 호환: `dungeonturn.profile.v1` · `version: 3` 유지, `Item.rerollCount`는 선택 필드이며 `cleanItem`에서 0~3 범위로 안전 정제 (`firestore.rules` · `src/net/sync.ts` 무변경).
    - 화면 규칙: `drawGoldWorkshop`/`hitGoldWorkshop`이 `workshopLayout` 공유, `drawHome`/`hitHome`이 `homeLayout` 공유, `shadowBlur` 추가 0건, Firebase 동적 import 유지, PC·모바일 배치 준수.
  - **정적 검증**: 수정 파일 11개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 기준 공백 오차 0건·괄호/문자열/템플릿 균형·미사용 import/변수·모듈 간 export/import 전수 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 플레이 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- `Item` 선택 필드 `rerollCount?: number` 추가 (`cleanItem`에서 0~3 정수 검증, 기존 저장본 100% 호환 · 저장 키 및 `version: 3` · `firestore.rules` · `src/net/sync.ts` 무변경).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.64` (2026-12-16) 항목 추가 (`VERSION = '0.64'`).
- `README.md`: `구현된 것` 맨 위에 `4.64단계 (v0.64 · Gemini NEON 043 · 골드 공방 2/2 완성: 장비 옵션 재감정 · 출정 1판 축복)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.64` 행 추가.
