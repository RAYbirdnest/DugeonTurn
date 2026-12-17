# neon-069 보고서

BASE: 25d1fe8
요약: v0.90: 출정 테마·난이도 선택 별도 창(테마 일러스트 3종) · 레인저 조준 원 개선 · PC 탐험 UI 정렬 · 탈출 10초 · 공방 겹침 최소화
날짜: 2026-12-18

## 한 일
- **출정 테마·난이도 선택 별도 창 & 테마 일러스트 3종 (`public/assets/bg/theme_{dungeon,castle,inferno}.webp` · 신규 `src/render/sortieModal.ts` · `src/render/lobby.ts` · `src/render/tutorial.ts` · `src/main.ts`):**
  - 3개 던전 테마(지하미궁 · 저주받은 성 · 불타는 심연) 전용 다크 판타지 유화풍 와이드 일러스트(`640×360` WebP · 총 124.9KB · AI 반짝이 표시·글자·워터마크 0)를 제작해 부팅 시 선로딩(`preloadThemeBanners`)했다.
  - 로비 홈 중앙의 테마 3칩·난이도 2칩을 제거해 중앙 영역을 깔끔하게 비우고, `던전 입장`(또는 상단바 입장·`Enter`·게스트 `혼자 입장`) 클릭 시 선택한 테마 일러스트·보스/등장 몬스터/특징 요약·게스트 잠금 및 파티 준비 현황이 표시되는 「출정 선택」 창을 열도록 개편했다(PC·`?ui=mobile` 가로 배치 지원 · `sortieLayout` 그리기/판정 공유).
- **레인저 조준 원 정중앙 점 수축 (`src/render/combat.ts`):**
  - 일반 조준 사격(`rangerAimTarget`·`drawRangerAimOverlay`)과 그로기 피니시(`rangerSnipeRing`)의 수축 링이 중간 반지름에서 끊기지 않고 정중앙 점(`2px`)까지 부드럽게 모이도록 수정하고, 스위트스팟~정중앙 구간의 집중 보너스·발광 점 표시를 일치시켰다.
- **PC 던전 이동 화면 UI 정렬 수정 (`src/render/layout.ts` · `src/render/render.ts` · `src/render/quests.ts`):**
  - 하단 단축 막대(`hotbarLayout`)의 전체 폭 계산 누락(`2×gap` 부족으로 가방 칸이 박스 오른쪽 밖으로 넘치고 전체가 치우치던 버그)을 수정하고, 주무기·보조무기 사이 교체 기호(`⇄`) 전용 간격(`swapGap`) 및 수직 중앙 정렬을 적용했다.
  - PC 탐험 우상단 `전체화면` 버튼을 오른쪽 위 구석(`w - 10 - size, y: 10`)으로 정렬하고, `의뢰 ▾ (J)` 칩을 그 바로 아래 오른쪽 끝에 맞춰 상단 `탈출구 N` 배지·`GM` 버튼과의 겹침을 해소했다.
  - 좌상단 `달리기` 버튼 클릭 영역과 실제 그려지는 폭(`152×28`)을 1:1 일치시키고, 하단 조작 안내·`상호작용(E/F)`·무기 교체 알림 간격을 정돈했다.
- **탈출 시간 10초 단축 (`src/sim/constants.ts` · `src/render/tutorial.ts` · `README.md`):**
  - `EXTRACT_TICKS`를 `150`(15초) → `100`(10초)으로 단축하고 안내 문구를 맞췄다.
- **공격 패턴 중 적 방어 패턴 겹침 최소화 (`src/sim/types.ts` · `src/sim/constants.ts` · `src/sim/combat.ts`):**
  - `Encounter.heroReadyTicks`·`HERO_ATTACK_HOLD_TICKS = 28`(2.8초)·`HERO_ACT_PAUSE_TICKS = 6`(0.6초)·`HERO_READY_ENEMY_SLOW_PCT = 30`을 도입했다. 플레이어 행동 게이지 100% 도달 후 2.8초간 적(선두·후위) 게이지가 `999`에서 대기해 공격 패턴 도중 적 방어 패턴이 갑자기 덮치는 상황을 막고, 공격 직후 0.6초의 전환 호흡을 두어 공방이 깔끔하게 분리되도록 개선했다(정수 틱 기반 결정론 유지 · 난수 순서 무변경).

## 파일 목록
- 새 파일: public/assets/bg/theme_castle.webp
- 새 파일: public/assets/bg/theme_dungeon.webp
- 새 파일: public/assets/bg/theme_inferno.webp
- 새 파일: src/render/sortieModal.ts
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/render/combat.ts
- 수정: src/render/layout.ts
- 수정: src/render/lobby.ts
- 수정: src/render/quests.ts
- 수정: src/render/render.ts
- 수정: src/render/tutorial.ts
- 수정: src/sim/combat.ts
- 수정: src/sim/constants.ts
- 수정: src/sim/types.ts

## 눌러 보는 법
- **출정 선택 별도 창 (PC & `?ui=mobile`):** 로비 홈 중앙에 테마·난이도 칩이 사라졌는지 확인하고, `던전 입장 ▶` 클릭 시 「출정 선택」 창에서 3개 테마를 번갈아 눌러 전용 일러스트·보스/몬스터 안내·난이도 선택 및 `출정하기 ▶`가 정상 동작하는지 확인한다.
- **PC 던전 이동 화면 UI 정렬:** PC 화면으로 던전에 입장해 하단 단축 막대 7칸(주무기·보조·물약·투척·열쇠·지도·가방)이 박스 안에 대칭으로 맞는지, 우상단 전체화면·의뢰 칩과 좌상단 달리기 버튼이 어긋나지 않는지 확인한다.
- **레인저 조준 원 · 탈출 10초 · 공방 겹침 최소화:** 레인저로 훈련장/던전 전투에서 조준 수축 원이 정중앙 점까지 모이는지, 모든 직업으로 공격 패턴 수행 중 적 방어 패턴이 갑자기 덮치지 않는지, 2페이즈 탈출구에서 10초 충전으로 탈출되는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **수정 파일별 4가지 정적 검증 대조 (25d1fe8 기준 신규 4개 + 수정 13개 전수 통과):** ① UTF-8(BOM 0)·LF(CR 0)·신규 `U+FFFD` 0·`src/` 수정/신규 12개 파일 이모지/장식 기호 0건(변이 선택자 `U+FE0F` 0 · 비-`src/` 문서 신규 이모지 추가 0) · 신규 테마 일러스트 WebP 3종 전수 `640×360`·유효 RIFF/WEBP·워터마크 0 확인 ② `scripts/check-diff.mjs` 동일 기준 공백/들여쓰기 비율 및 50줄 축소 경고 0건 ③ 전 TS 파일 괄호·문자열·템플릿 균형, `src/sim/` 순수 결정론(금지 API 0건) 및 `src/` `shadowBlur` 추가 0건 ④ 전 TS 파일 미사용 import·로컬 선언 0건, `sortieModal.ts`/`lobby.ts`/`main.ts`/`constants.ts`/`combat.ts` 교차 심볼 정합 및 `hotbarLayout` 4개 PC 해상도(`1024~1920px`) 픽셀 대칭 검증 완료.
  - **4장 규칙 확인 결과:** `src/sim/` 순수 정수 틱 결정론 유지·기존 난수 호출 순서/횟수 무변경, `Profile` 저장 키(`dungeonturn.profile.v1`)/`version: 3`·`src/net/sync.ts`·`firestore.rules`·Firebase 동적 import 무변경, `sortieLayout`/`homeLayout`/`exploreLayout`/`trackerLayout` 그리기·판정 좌표 공유 유지.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 화면 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`Profile` 저장 형태·`src/net/sync.ts`·`firestore.rules`·시뮬레이션 난수 호출 순서 무변경).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.90` (2026-12-18) 항목 추가 (`VERSION = '0.90'`).
- `README.md`: 탐험 안내 탈출 시간 `15초 → 10초` 반영 및 구현된 것 맨 위에 `4.90단계 (v0.90 · Gemini NEON 069)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.90` 행 추가.
