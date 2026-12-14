# neon-025 보고서

BASE: e21e862
요약: v0.46: QA 반영(1/2) — 장비 8등급 개편 · 행운 스탯(0~500) · 신규 장비 46종 · 스탯창 UI 개편 및 호버 설명 · 훈련 스킬 % 명시
날짜: 2026-12-15

## 한 일
- **장비 8등급 체계 개편 & 네임드 특수 이펙트 (`src/sim/types.ts`, `src/sim/constants.ts`, `src/sim/items.ts`, `src/sim/populate.ts`, `src/sim/sites.ts`, `src/merchants.ts`, `src/profile.ts`, `src/render/inventory.ts`, `src/render/goblinShop.ts`, `src/render/lobby.ts`)**:
  - 장비 등급을 **평범**(흰색 · 0옵) · **흔함**(초록 · 1옵) · **희귀**(파랑 · 2옵) · **매우 희귀**(보라 · 3옵) · **전설적**(주황 · 4옵) · **유일한**(금색 · 5옵) · **유물**(빨강 · 5옵 + 고유 옵션) · **네임드**(보라 · 3옵 + 고유 옵션 + 이중 보라 오라/맥박/별빛 `drawNamedAura` 특수 이펙트) 8단계로 개편했다.
  - 기존 4등급 저장본의 키(`common`/`uncommon`/`rare`/`unique`)를 그대로 유지해 멱등 호환(흔함→희귀→매우 희귀→유일한, 기존 네임드는 `named`로 자동 전환, 소모품/재료는 `plain`)을 보장하고, 배낭 크기(`BAG_DIMS`: 35~72칸)·상인·고블린 상인·보스/숨겨진 상자 드랍·루팅 개봉 시간 및 파티클 연출을 모두 8등급에 맞춰 확장했다.
- **신규 스탯 「행운」 (`src/sim/types.ts`, `src/sim/constants.ts`, `src/sim/items.ts`, `src/sim/inventory.ts`)**:
  - 모든 캐릭터는 기본 `0`으로 시작하며 모든 무기·방어구·장신구의 랜덤 옵션으로 `행운(luck)`이 붙어 최대 `500`(`LUCK_MAX`)까지 누적된다.
  - `rollRarity()` 1000분위 분포에 연동해 행운 `0~500`에 비례하여 고등급(매우 희귀 이상) 장비 드랍 확률을 `+0.00% ~ +5.00%` 높이며, 창고 정렬(`SORT_STATS`)에도 `행운`을 추가했다.
- **신규 장비 46종 대거 추가 (`src/sim/items.ts`, `src/merchants.ts`)**:
  - 머리·가슴·다리·신발·손(각 천/가죽/판금 2종씩 30종) · 망토 4종 · 반지 5종 · 목걸이 5종 · 배낭 2종(`scoutPack`·`expeditionPack`) 총 46종을 추가해 모든 8등급에서 파밍 폭을 크게 넓혔다.
- **창고·인벤토리 스탯창 전면 개편 & 마우스 호버/탭 툴팁 (`src/render/inventory.ts`)**:
  - 장비 아래 스탯 영역의 공간과 디자인을 다크 판타지 카드형 시트로 전면 개편했다: 직업 배지 헤더 · 핵심 전투 수치 4카드(체력 미니 게이지·방어도·물리 피해/주문력·장비 코스트) · 8대 스탯 2×4 미니 카드(민첩·탐지·재주·힘·지능·활력·의지·🍀 행운) · 장비 특수 옵션 요약 바.
  - 그리기와 판정이 `statsCardRects()`를 공유하며, PC에서 마우스를 올리거나 모바일에서 카드를 탭하면 최상단에 `drawStatTooltip()`이 열려 해당 스탯이 올려주는 정확한 효과와 수치를 보여 준다.
- **훈련 스킬 레벨업 % 버프 명시 (`src/sim/camp.ts`, `src/main.ts`)**:
  - `TRAIN_INFO[k].per`에 6종 훈련 스킬 각각의 레벨업당 % 버프와 Lv30 최대 버프를 명시했고, `trainCurrentText()`를 추가해 판 종료 레벨업 알림 및 은신처 행 클릭 토스트에서도 현재 적용 중인 정확한 % 수치를 표시한다.
- *(다음 사이클 `neon-026`에서 QA 1·1-1 원거리 리듬게임 제거 및 A안 위험 구역 회피형 원거리 방어 시스템을 구현 예정)*

## 파일 목록
- 수정: src/sim/types.ts
- 수정: src/sim/constants.ts
- 수정: src/sim/camp.ts
- 수정: src/sim/items.ts
- 수정: src/sim/inventory.ts
- 수정: src/sim/populate.ts
- 수정: src/sim/sites.ts
- 수정: src/merchants.ts
- 수정: src/profile.ts
- 수정: src/render/inventory.ts
- 수정: src/render/goblinShop.ts
- 수정: src/render/lobby.ts
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: README.md
- 수정: GEMINI.md
- 삭제: 없음

## 눌러 보는 법
- **스탯창 개편 & 마우스 호버 설명 (QA 2·2-2):** 로비 `창고·장비` 탭(또는 던전 인벤토리)에서 장비 아래 카드형 스탯창의 핵심 4카드·8대 스탯(민첩~의지·🍀 행운)·하단 옵션 바에 마우스를 올려 상세 설명 툴팁이 뜨는지 확인한다(`?ui=mobile`은 장비 탭에서 카드 탭).
- **훈련 스킬 % 명시 (QA 3):** 로비 `은신처` 탭 오른쪽 훈련 스킬 6종 카드에서 레벨업당 % 버프와 Lv30 최대치가 표시되는지 확인하고, 카드를 눌러 현재 적용 중인 % 토스트를 확인한다.
- **행운 스탯 · 8등급 · 신규 장비 46종 (QA 4·5·6):** `상인` 탭·던전 상자·고블린 상인·보스/네임드 처치에서 평범(흰 0옵)~유물(빨강 5옵+고유)·네임드(보라 특수 이펙트) 8등급 색상·옵션 개수·신규 장비와 `행운` 옵션이 나오는지, 행운 장비 착용 시 스탯창 `🍀 행운`과 드랍률 보너스(+0~5%)가 반영되는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` 순수성: DOM·`Math.random`·`Date`·`Math.exp`/`pow` 미사용, 모듈 순환 참조 0건(`constants.ts`는 `import type { Rarity }`만 추가).
    - 결정론·난수 순서: `rollRarity()`는 기존과 동일한 1회 `lootInt(state, 0, 999)`만 사용하며 행운 보너스는 정수 `Math.floor((luck * 50) / LUCK_MAX)`로 결정적 계산.
    - 저장 형태(`Profile`): 저장 키(`dungeonturn.profile.v1`)·`version: 3` 무변경. `cleanItem()`이 8등급과 신규 `'luck'` 옵션을 안전 검증하고 기존 4등급 및 네임드 아이템을 무손실 호환.
    - 화면 규칙: `shadowBlur` 신규 추가 0건, `drawStats`와 `hitStatsCard`가 `statsCardRects()` 공유, Firebase 동적 import 유지.
  - **정적 검증**: 수정 파일 16개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·괄호/문자열/템플릿 균형·import/export 심볼 일치·미사용 import/함수/변수 0건·`Record<Rarity, ...>` 8등급 전수 일치 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 확인은 미확인 (GitHub Actions 자동 점검으로 검증 예정).
  - `src/render/hideout.ts`·`기획서.md`: 로컬 기준본이 `main` 최신본과 줄 수 차이가 있어 0.2절 규칙에 따라 이번 ZIP에서는 수정하지 않았다(`hideout.ts`는 `camp.ts`의 `TRAIN_INFO[k].per`를 그대로 렌더링하므로 % 표기는 즉시 반영됨).

## ⚠ 위험 변경
- **아이템 등급(`Rarity` 4→8등급) 및 옵션(`OptionKey` `'luck'` 추가) 확장 (`src/sim/types.ts`, `src/sim/items.ts`, `src/profile.ts`)**: 기존 저장본의 `common`/`uncommon`/`rare`/`unique` 키를 유지해 멱등 호환되도록 설계했으며(`name` 있는 기존 네임드는 `named`로 자동 전환), 저장 키와 `version: 3`·`firestore.rules`·외부 의존성은 변경 없음.

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.46` (2026-12-15) 항목 추가 (`VERSION = '0.46'`).
- `README.md`: `구현된 것` 맨 위에 `4.46단계 (v0.46 · Gemini NEON 025 · QA 반영 1/2)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.46` 행 추가.
