# neon-064 보고서

BASE: 4f0e195
요약: v0.85: QA 개편 3/7 — src/ 전체 이모지 408개 전면 제거 · 다크 판타지 기호/라벨 통일 & check-diff 이모지 추가 금지 전환
날짜: 2026-12-17

## 한 일
- **`src/` 27개 파일 이모지·장식 기호 408개 전면 제거 (잔여 0건):**
  - 전투(`render/combat.ts`·`meleeDefense.ts`·`rangedDefense.ts`·`rangerDefense.ts`·`spellCircle.ts`·`slash.ts`), 로비·상인·은신처·인벤토리·거래·소셜·공지·의뢰·튜토리얼·탐험·지도·운영자 콘솔(`render/lobby.ts`·`goldSinksUi.ts`·`hideout.ts`·`inventory.ts`·`trade.ts`·`social.ts`·`news.ts`·`quests.ts`·`tutorial.ts`·`render.ts`·`overlays.ts`·`adminUi.ts`·`theme.ts`), 핵심·시뮬레이션·패치노트(`main.ts`·`goldSinks.ts`·`guestPolicy.ts`·`patchNotes.ts`·`sim/boss.ts`·`sim/constants.ts`·`sim/items.ts`·`sim/sim.ts`) 전체에서 유니코드 이모지 및 딩뱃 장식 기호(`U+1F000~U+1FAFF`, `U+2600~U+27BF`, 변이 선택자 `U+FE0F`)를 0개로 정리했다.
  - 의미를 담고 있던 표시는 다크 판타지 분위기에 어울리는 한국어 라벨(`[잠금]`·`[주의]`·`[어그로]`·`[낙인]`·`[레이드]`·`[고정]`·`[방장]`·`[선택]`·`[전투]` 등)과 단색 기호(`◆`·`◈`·`◎`·`×`·`⇄`)로 일관되게 치환했다.
  - `src/render/theme.ts`(`drawLineBlock`)의 특수 효과 판별(`◆`·`◈`·`※`)과 `src/sim/items.ts`(`itemLines`)·`src/render/inventory.ts`(`collectGearOptLines` 보스 제작/각인 집계)의 접두사를 맞춰 기존 자동 줄바꿈·강조 색상·요약 집계가 동일하게 동작하도록 유지했다.
- **자동 점검 규칙 전환 (`scripts/check-diff.mjs`) 및 규칙 명문화 (`GEMINI.md`):**
  - `scripts/check-diff.mjs`의 기존 '이모지 감소 주의'를 **이모지 추가 금지** 점검으로 전환했다(`src/` 수정·신규 파일에 `emojiRe` 매치 1개 이상 시 실패, 비-`src/` 수정 파일에 신규 이모지 추가 시 실패).
  - `GEMINI.md` 0.3·4.5·9장에 코드 내 이모지 전면 금지 규칙을 명문화했다.

## 파일 목록
- 수정: GEMINI.md
- 수정: README.md
- 수정: scripts/check-diff.mjs
- 수정: src/goldSinks.ts
- 수정: src/guestPolicy.ts
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/render/adminUi.ts
- 수정: src/render/combat.ts
- 수정: src/render/goldSinksUi.ts
- 수정: src/render/hideout.ts
- 수정: src/render/inventory.ts
- 수정: src/render/lobby.ts
- 수정: src/render/meleeDefense.ts
- 수정: src/render/news.ts
- 수정: src/render/overlays.ts
- 수정: src/render/quests.ts
- 수정: src/render/rangedDefense.ts
- 수정: src/render/rangerDefense.ts
- 수정: src/render/render.ts
- 수정: src/render/slash.ts
- 수정: src/render/social.ts
- 수정: src/render/spellCircle.ts
- 수정: src/render/theme.ts
- 수정: src/render/trade.ts
- 수정: src/render/tutorial.ts
- 수정: src/sim/boss.ts
- 수정: src/sim/constants.ts
- 수정: src/sim/items.ts
- 수정: src/sim/sim.ts

## 눌러 보는 법
- **로비·상인·은신처·인벤토리·거래·소셜·공지·패치노트:** PC와 `?ui=mobile`에서 버튼·탭·카드·스탯창·상세창·토스트·패치노트에 컬러 이모지 없이 깔끔한 한국어 라벨과 단색 기호(`◆`·`◈`·`◎`·`×`)로 표시되는지 확인한다.
- **아이템 상세 & 스탯창 요약:** 유물·세트·보스 제작·각인 장비를 눌러 상세창 특수 효과가 금색 전폭 줄바꿈으로 정상 강조되는지, 스탯창 하단 특수 옵션 요약 배지가 정상 집계되는지 확인한다.
- **탐험·지도 & 전투:** 탐험 맵 숨겨진 상자(`◈`), 지도 범례, 전투 중 적 예고 배지·보스 기믹 바·근거리/레인저/마법사 방어 패턴(`◎` 코어)·전투 피드가 깨짐 없이 표시되는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **수정 파일별 4가지 정적 검증 대조 (4f0e195 기준 수정 30개 파일 전수 통과):** ① UTF-8(BOM 0)·LF(CR 0)·신규 `U+FFFD` 0·`src/` 전체 77개 파일 이모지/장식 기호 `408 → 0`(변이 선택자 `U+FE0F` 0 · 비-`src/` 파일 신규 이모지 추가 0) ② 신규 `scripts/check-diff.mjs` 동일 기준 공백/들여쓰기 비율 및 50줄 축소 경고 0건 ③ TypeScript/ESM 28개 파일 괄호·문자열·템플릿 균형 및 `shadowBlur` 추가 0건 ④ 전 수정 TS 파일 미사용 import/심볼 변경 0건 및 `theme.ts`/`items.ts`/`inventory.ts` 특수 효과 접두사(`◆`/`◈`)·`overlays.ts`/`sim.ts` 지도 표기(`◈`) 교차 일치 확인 완료.
  - **4장 규칙 확인 결과:** `src/sim/`(`boss.ts`·`constants.ts`·`items.ts`·`sim.ts`)은 표시 문구·주석만 변경해 결정론·난수 호출 순서/횟수·계산 로직 무변경, `Profile` 저장 키(`dungeonturn.profile.v1`)/`version: 3`·`src/net/sync.ts`·`firestore.rules`·Firebase 동적 import·레이아웃/눌림 판정 좌표 전부 무변경 확인.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 화면 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`src/sim/` 로직·난수·`Profile` 저장 형태·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음. `scripts/check-diff.mjs` 점검 규칙만 이모지 추가 금지로 전환).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.85` (2026-12-17) 항목 추가 및 과거 항목 이모지 38개 정리 (`VERSION = '0.85'`).
- `README.md`: 구현된 것 맨 위에 `4.85단계 (v0.85 · Gemini NEON 064 · QA 개편 3/7 — 이모지 전면 제거 및 자동 점검 규칙 전환)` 추가.
- `GEMINI.md`: 0.3·4.5·9장 이모지 금지 규칙 명문화 및 6.2 최근 버전 이력 표 맨 위에 `v0.85` 행 추가.
