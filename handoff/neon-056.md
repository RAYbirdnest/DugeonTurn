# neon-056 보고서

BASE: eb289d2
요약: v0.77: 대장간·제작 2/2 완성 — 은신처 「⚒ 보스 테마 제작」 8종 (직업별 무기 5 · 공용 방어구 3 · 모루 Lv 1~3 해금)
날짜: 2026-12-16

## 한 일
- **보스·몬스터 테마 전용 제작 8종 & 전용 특성 (`src/sim/forge.ts`, `src/sim/data.ts`, `src/sim/items.ts`, `src/sim/inventory.ts`)**:
  - **해골 왕 테마 (은신처 대장간 모루 Lv 1 해금 · 매우 희귀 3옵션 · 일반 던전 착용 가능)**:
    - `망자의 장검` (전사 · 피해 17 · 무력화+12% · 받는 피해-2% · 적중 30% 약화)
    - `군주의 판금 흉갑` (전사·바바리안 · 방어도 15 · 받는 피해-3% · 최대 체력+18)
  - **살덩이 골렘 테마 (대장간 모루 Lv 2 해금 · 전설적 4옵션)**:
    - `파쇄자의 대형 도끼` (바바리안 · 피해 23 · 무력화+15% · 그로기 치명타+12% · 적중 35% 둔화)
    - `재생의 가죽 외투` (전직업 가죽 · 방어도 11 · 물약 회복+15% · 상태이상 지속-15%)
  - **백작 블라드 테마 (대장간 모루 Lv 3 해금 · 전설적 4옵션)**:
    - `선혈의 쌍단검` (도적 · 피해 13 · 속도+8% · 치명타+12% · 처치 회복+2% · 적중 55% 출혈)
    - `적월의 장궁` (레인저 · 피해 21 · 활 · 주는 피해+6% · 치명타+10% · 적중 40% 출혈)
    - `진홍빛 마도서` (마법사 · 마법 피해 17 · 방어 15% · 쿨감+6% · 디버프 지속+15% · 적중 40% 화상)
    - `적월의 비전 로브` (전직업 천 · 방어도 6 · 주는 피해+5% · 쿨감+5% · 회피+3%p)
  - `recomputeHero`에 동일 베이스 중복 적용 방지(`seenCraft`)와 함께 전용 특성을 반영하고, `itemLines`에 `★ 보스 제작` 설명을 표시한다.
- **제작 전용 풀 격리 & 아이콘 매핑 (`src/sim/items.ts`, `src/merchants.ts`, `src/goldSinks.ts`, `src/render/itemImages.ts`)**:
  - 일반 던전 드랍(`DROP_IDS`), 로비 상인 5인 입고 풀(`merchants.ts`), 암시장 보급 상자(`CRATE_EQUIP_IDS`)에서 8종 보스 제작 장비를 제외해 대장간 제작 전용 가치를 유지했다.
  - 8종 모두 가방 칸 비율과 1:1 일치하는 손그림 아이템 아이콘(`BASE_TO_ICON`)을 매핑했다.
- **은신처 대장간 2서브탭 UI & 제작 흐름 (`src/hideout.ts`, `src/render/hideout.ts`, `src/main.ts`)**:
  - 은신처 `🔨 대장간` 탭 내부에 `[🔨 장비 정련 · 각인 | ⚒ 보스 테마 제작 (8)]` 서브탭과 제작 가능 개수 배지를 추가하고, 대장간 모루 Lv 1~3 해금·재료/골드 검증·창고 여유 확인·중복 보유 경고·확인 팝업 후 창고 지급(`doForgeCraft`)까지 연결했다.

## 파일 목록
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/goldSinks.ts
- 수정: src/hideout.ts
- 수정: src/main.ts
- 수정: src/merchants.ts
- 수정: src/patchNotes.ts
- 수정: src/render/hideout.ts
- 수정: src/render/itemImages.ts
- 수정: src/sim/data.ts
- 수정: src/sim/forge.ts
- 수정: src/sim/inventory.ts
- 수정: src/sim/items.ts

## 눌러 보는 법
- **보스 테마 제작 확인:** 로비 → **은신처** → **`🔨 대장간`** → 상단 **`⚒ 보스 테마 제작 (8)`** 서브탭을 눌러 8종 레시피 목록, 대장간 모루 해금 조건(Lv 1~3), 전용 특성 및 보유 재료/골드 현황을 확인한다.
- **제작 → 정련·각인 연계 확인:** 모루 Lv 1 이상에서 재료·골드를 모아 장비를 제작한 뒤, 창고 지급 및 상세창의 `★ 보스 제작` 표기·장착 시 스탯 반영을 확인하고 `🔨 장비 정련 · 각인` 서브탭에서 `+1~+3` 정련·각인이 그대로 이어지는지 확인한다.
- **게스트 제한 확인:** 비로그인 상태에서 모루 Lv 2~3 레시피 제작 버튼 클릭 시 Google 로그인 안내 창이 뜨는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/forge.ts`·`data.ts`·`items.ts`·`inventory.ts` 순수 시뮬레이션 규칙 준수(`DOM`·`Math.random`·`Date`·`Math.exp`/`Math.pow` 0건).
    - `Profile` 저장 키(`dungeonturn.profile.v1`)/`version: 3` · `src/net/sync.ts` · `firestore.rules`: 무변경.
    - 그리기/판정 쌍 일치: `drawHideout`/`hitHideout`(`forgeSubLayout`·`forgeCraftLayout`·`forgeLayout`) 동일 레이아웃 좌표 공유 확인.
    - `shadowBlur` 추가 0건, Firebase 동적 import 유지, `src/main.ts` 최상위 실행 경로 TDZ 0건 감사 완료.
  - **정적 검증**: 수정 파일 13개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 동일 기준(전체 변경 vs 공백 제외 변경 비율) 전 파일 통과·TS 괄호/문자열/템플릿 균형·동일 블록 중복 선언 0건·미사용/누락 import 및 매개변수 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 제작 UI 클릭 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`Profile` 저장 키·`version: 3`·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.77` (2026-12-16) 항목 추가 (`VERSION = '0.77'`).
- `README.md`: `구현된 것` 맨 위에 `4.77단계 (v0.77 · Gemini NEON 056 · 대장간·제작 2/2 완성: 은신처 「⚒ 보스 테마 제작」 8종 — 직업별 무기 5 · 공용 방어구 3)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.77` 행 추가.
