# neon-062 보고서

BASE: d036d6f
요약: v0.83: QA 개편 1/7 — 아이템 상세 줄바꿈 · 등급 중복 제거 · 전투 효과 알림 분리 · 긋기 패턴 시인성 · 저주받은 성 좌우 벽 개선
날짜: 2026-12-17

## 한 일
- **아이템 상세 정보 `...` 잘림 해소 (`src/render/theme.ts`, `src/render/inventory.ts`)**:
  - `drawLineBlock`을 자동 줄바꿈(`wrap`) + 특수 효과(`별`/`반짝이 별`/`※`)·긴 설명 전폭 배치 + 연속된 짧은 옵션 한정 2열 압축 + 폰트 크기 자동 맞춤(`startPx`~`8px`) 구조로 개편해 가방·창고·상인·경매장·골드 공방·대장간 상세창에서 긴 설명이 `...`으로 잘리지 않도록 개선했다(`wrapCache` 상한 `512`로 확장).
  - `inventory.ts` `drawDetail`에서 긴 아이템 제목이 폭을 넘으면 단계적으로 폰트를 축소(`15→13→11.5`)해 제목 잘림을 방지했다.
- **암시장 상자 개봉 · 재감정 · 대장간 상세 등급 중복 표기 제거 (`src/render/goldSinksUi.ts`, `src/render/hideout.ts`)**:
  - `itemTitle(it)`이 이미 `[등급]` 접두사를 포함하는데 바깥에서 `[${RARITY_LABEL[it.rarity]}]`를 한 번 더 붙이던 3곳(암시장 상자 개봉 결과 · 재감정 상세 · 대장간 정련/각인 상세)을 `itemTitle(it)` 단독 표기로 수정했다.
- **전투 중 세트·유물·퍽·기믹 발동 알림 몬스터 겹침 제거 (`src/render/combat.ts`)**:
  - 몬스터 정중앙 위에 36px 대형 글씨를 겹쳐 그리던 `drawPopups`를 몬스터 오른쪽 빈 공간(`L.info` 기준 · 협동 레이드 패널이 있을 때는 그 아래 · PC/모바일 공통)의 스택형 알림 카드(최대 3장 · 어두운 반투명 판 + 왼쪽 색상 띠 + 자동 줄바꿈 2줄 + 슬라이드 인/페이드 아웃)로 개편해 몬스터를 가리지 않고 가독성을 확보했다.
- **긋기 패턴 시인성 강화 (`src/render/meleeDefense.ts`, `src/render/combat.ts`)**:
  - 바바리안 「정면 가로베기」 적 궤적선과 수직 절단 가이드에 두꺼운 암색 외곽 Halo(`rgba(6,4,10,0.92)`/`0.88`), 고대비 청록/황금 절단선, 교차 중심 링, 암색 테두리 시작점·화살촉·이중 이동 셰브론, 플레이어 긋기 궤적 암색 외곽을 적용해 붉은/화염 몬스터 위에서도 그을 위치가 뚜렷하게 보이도록 개선했다.
  - 바바리안 그로기 「두개골 분쇄」 수직 긋기 트랙과 슬링 긋기(`swipe`) 가이드에도 암색 외곽 띠와 고대비 점선·이중 셰브론을 적용했다.
- **저주받은 성 좌우 벽 타일 개선 (`public/assets/castle/castle_wall_top.webp`, `src/render/render.ts`)**:
  - `castle_wall_top.webp`를 바닥 석판과 뚜렷이 구별되는 짙은 흑요석 석재 벽 윗면(128×128 RGB WebP · 586B)으로 교체했다.
  - `render.ts`에서 저주받은 성의 열린 방과 맞닿은 좌·우·하단 벽 경계에 입체 석재 난간(코니스)·하이라이트·줄눈을 그리고, 좌·우 벽에 인접한 바닥에 측벽 그림자를 추가해 벽과 바닥을 명확히 분리했다.

## 파일 목록
- 수정: GEMINI.md
- 수정: README.md
- 수정: public/assets/castle/castle_wall_top.webp
- 수정: src/patchNotes.ts
- 수정: src/render/combat.ts
- 수정: src/render/goldSinksUi.ts
- 수정: src/render/hideout.ts
- 수정: src/render/inventory.ts
- 수정: src/render/meleeDefense.ts
- 수정: src/render/render.ts
- 수정: src/render/theme.ts

## 눌러 보는 법
- **상세창 줄바꿈 확인:** 창고·가방·상인·골드 공방·대장간에서 세트/유물/보스 제작 장비를 클릭해 옵션과 긴 특수 효과가 `...`으로 잘리지 않고 자동 줄바꿈되어 전부 보이는지 확인한다.
- **등급 중복 수정 확인:** 골드 공방 → 암시장 상자 개봉 결과, 재감정 상세, 은신처 대장간 정련 상세에서 `[등급]`이 한 번만 표기되는지 확인한다.
- **전투 알림 & 긋기 시인성 확인:** 세트/유물/퍽을 장착한 바바리안으로 불타는 심연(또는 훈련장) 전투에 들어가 ① 효과 발동 알림이 몬스터를 가리지 않고 오른쪽에 깔끔한 카드로 쌓이는지, ② 가로베기·그로기 내려긋기·슬링 긋기 안내선이 몬스터 색과 무관하게 선명하게 보이는지 PC와 `?ui=mobile`에서 확인한다.
- **저주받은 성 좌우 벽 확인:** 로비에서 저주받은 성에 입장해 방 좌우·하단 벽이 바닥과 확실히 구분되는 입체 석재 성벽으로 보이는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **수정 파일별 4가지 정적 검증 대조 (`d036d6f` 기준 11개 수정 파일 전수 통과):** ① UTF-8(BOM 0)·LF(CR 0)·`U+FFFD` 0·이모지 증감 0(신규 이모지 추가 0건) ② `check-diff.mjs` 동일 기준 공백/들여쓰기 비율 및 줄 수 감소 경고 0건 ③ TypeScript 괄호·문자열·템플릿 균형 및 `shadowBlur` 추가 0건 ④ 전 수정 TS 파일 미사용 `import`/매개변수(`drawPopups`) 0건 및 에셋(`castle_wall_top.webp` 128×128 RGB WebP) 검증 완료.
  - **4장 규칙 확인 결과:** `src/sim/`·`Profile` 저장 키(`dungeonturn.profile.v1`)/`version: 3`·`src/net/sync.ts`·`firestore.rules`·Firebase 동적 import 무변경, 기존 그리기/판정 좌표 무변경 확인.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 화면 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## 위험 변경
- 없음 (`src/sim/`·`Profile` 저장 형태·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.83` (2026-12-17) 항목 추가 (`VERSION = '0.83'`).
- `README.md`: `구현된 것` 맨 위에 `4.83단계 (v0.83 · Gemini NEON 062 · QA 개편 1/7)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.83` 행 추가.
