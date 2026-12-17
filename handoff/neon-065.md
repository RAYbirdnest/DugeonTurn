# neon-065 보고서

BASE: 18e9ded
요약: v0.86: QA 개편 4/7 — 근거리 3직업 공격 손맛 기믹 A안 & PC·모바일 UI 비율·여백 정돈
날짜: 2026-12-17

## 한 일
- **근거리 3직업 공격 손맛 개선 A안 (`src/render/meleeAttack.ts` 신설 · `src/sim/types.ts` · `src/sim/combat.ts` · `src/render/combat.ts` · `src/main.ts`):**
  - 전사·바바리안·도적의 내 차례 공격 시 몬스터 위에 황금/공격 톤 전용 기믹을 전개하도록 구현했다(버프 전용·이동 스킬은 기존처럼 즉시 발동 유지).
  - **전사** 「검기 수축 링 타이밍 탭」(외곽 황금 링이 목표 원과 겹칠 때 탭), **바바리안** 「차지 스위트스팟 떼기」(홀드 후 황금 구간 `66~88%`에서 떼기), **도적** 「급소 마크 2곳 빠른 탭」(황금 급소 2곳을 `0.85초` 이내 연속 탭)으로 차별화했다.
  - 기믹 성공 시 피해 **120%** 및 직업 고유 자원 추가(전사 방패 각인 `+1` · 바바리안 분노 `+15` · 도적 약점 표식 `+1`), 일반 완수 시 **100%**, 행동 버튼 1클릭=기믹 대상 전환, 같은 버튼 2탭 또는 키보드 단축키(`Q`/`W`/`E`/`F`) 입력 시 **90% 빠른 즉시 공격**으로 기존 템포를 유지했다.
- **PC · 모바일 UI 비율·여백 및 잘림 정돈 (`src/render/lobby.ts` · `inventory.ts` · `hideout.ts` · `goldSinksUi.ts` · `social.ts` · `trade.ts`):**
  - PC 와이드 해상도에서 `scaleOf` 확대 상한을 `1.15 → 1.08`(상자 개봉 연출 `1.25 → 1.12`)로 정돈하고, 로비 홈·직업·상인(`stageBounds`)·창고·은신처·거래·소셜 화면에 중앙 정렬 스테이지 폭 상한(`1360~1420px`)을 적용해 좌우 끝으로 과도하게 벌어지던 비율과 공백을 해소했다.
  - 로비 홈 카드 부제목(`상인`·게스트 `창고`)의 긴 문구를 간결화하고 `drawCard`에 최대 2줄 자동 줄바꿈(`wrap`)을 적용해 `...` 잘림을 줄였으며, 모바일 상인 서비스 탭 폭과 소셜 상단 탭·코드 여백 배분을 정돈했다(모든 화면 그리기·눌림 판정 배치 함수 공유 유지).

## 파일 목록
- 새 파일: src/render/meleeAttack.ts
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/render/combat.ts
- 수정: src/render/goldSinksUi.ts
- 수정: src/render/hideout.ts
- 수정: src/render/inventory.ts
- 수정: src/render/lobby.ts
- 수정: src/render/social.ts
- 수정: src/render/trade.ts
- 수정: src/sim/combat.ts
- 수정: src/sim/types.ts

## 눌러 보는 법
- **근거리 3직업 공격 기믹 확인 (훈련장 또는 던전 전투 · PC & `?ui=mobile`):**
  - 전사·바바리안·도적으로 전투에 들어가 내 행동 게이지가 100% 찼을 때 몬스터 위에 황금/공격 톤 기믹이 뜨는지 확인한다(전사 검기 수축 링 탭 · 바바리안 홀드 후 황금 구간 떼기 · 도적 급소 2곳 빠른 탭).
  - 기믹 성공 시 피해 120%와 초상화 상단 고유 자원(방패 각인·분노·약점 표식) 추가 축적을 확인하고, 하단 행동 버튼 1클릭으로 공격 스킬 대상 전환, 같은 버튼 재클릭 또는 `Q`/`W`/`E`/`F` 키로 90% 빠른 즉시 공격이 동작하는지 확인한다.
- **PC · 모바일 UI 정돈 확인:**
  - PC 와이드 창에서 로비 홈·직업·창고·은신처·상인·거래·소셜 탭이 중앙 스테이지 비율로 균형 있게 정렬되고 클릭 판정이 보이는 위치와 일치하는지 확인한다.
  - 로비 홈 6종 카드 부제목이 `...` 잘림 없이 깔끔하게 표시되는지, `?ui=mobile`에서 상인 서비스 탭과 소셜 상단 탭이 겹치지 않는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **수정 파일별 4가지 정적 검증 대조 (18e9ded 기준 신규 1개 + 수정 13개 전수 통과):** ① UTF-8(BOM 0)·LF(CR 0)·신규 `U+FFFD` 0·`src/` 수정/신규 12개 파일 이모지/장식 기호 0건(변이 선택자 `U+FE0F` 0 · 비-`src/` 문서 신규 이모지 추가 0) ② `scripts/check-diff.mjs` 동일 기준 공백/들여쓰기 비율 및 50줄 축소 경고 0건 ③ 전 TS 파일 괄호·문자열·템플릿 균형 및 `shadowBlur` 추가 0건 ④ 전 TS 파일 미사용 import·로컬 선언·매개변수 0건 및 `meleeAttack.ts`/`sim/types.ts`/`sim/combat.ts`/`render/combat.ts`/`main.ts` 교차 심볼 일치 확인 완료.
  - **4장 규칙 확인 결과:** `src/sim/`(`types.ts`·`combat.ts`)에 DOM·`Math.random`·`Date`·`Math.exp/pow` 미사용 및 기존 난수 호출 순서·횟수 무변경, `Profile` 저장 키(`dungeonturn.profile.v1`)/`version: 3`·`src/net/sync.ts`·`firestore.rules`·Firebase 동적 import 무변경, 전 UI 화면 그리기(`drawXxx`)/판정(`hitXxx`) 배치 함수 공유 일치 확인.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 화면 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`Profile` 저장 형태·`src/net/sync.ts`·`firestore.rules`·난수 호출 순서·외부 의존성 변경 없음; `Cmd` `'act'`에 선택 필드 `meleeScore?: number` 추가만 포함).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.86` (2026-12-17) 항목 추가 (`VERSION = '0.86'`).
- `README.md`: 구현된 것 맨 위에 `4.86단계 (v0.86 · Gemini NEON 065 · QA 개편 4/7 — 근거리 3직업 공격 손맛 기믹 & PC·모바일 UI 정돈)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.86` 행 추가.
