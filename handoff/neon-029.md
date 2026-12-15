# neon-029 보고서

BASE: 1d9509e
요약: v0.50: 직접 QA 반영(3/5) — 직업별 첫 전투 상세 튜토리얼(4단계) 및 로비 허수아비 훈련장(무피해 패턴 연습 · 실시간 DPS 측정)
날짜: 2026-12-15

## 한 일
- **QA 2-A — 직업별 첫 전투 4단계 상세 튜토리얼 (`src/render/tutorial.ts`, `src/main.ts`)**:
  - 전사·바바리안·도적·레인저·마법사 5개 직업마다 최신 전투 메커니즘을 반영한 **4단계 인터랙티브 튜토리얼 카드**(`① 기본 공격·핵심 메커니즘 · ② 직업/무기 스킬 · ③ 방어·패턴 대응 · ④ 그로기 피니시·거리/긴급 회피`)를 구현했다.
  - 각 직업으로 첫 전투에 진입할 때(솔로·훈련장은 시간 일시정지) 최초 1회 자동 표시되며(`Settings.seenClassTutorials` 저장, 기존 `Profile` 저장 형태 무변경), 키보드(`←`/`→`/`Space`/`Enter`/`Esc`)와 마우스·터치 버튼(`[이전]`/`[다음]`/`[건너뛰기]`)을 모두 지원한다.
- **QA 2-B — 로비 튜토리얼 연습 「🎯 훈련장 (허수아비)」 (`src/render/tutorial.ts`, `src/sim/types.ts`, `src/sim/sim.ts`, `src/sim/combat.ts`, `src/render/lobby.ts`, `src/render/combat.ts`, `src/main.ts`)**:
  - 로비 홈 하단 입장 버튼 옆에 **`🎯 훈련장 (허수아비 연습)`** 버튼을 추가했다(QA 10 규칙에 따라 레인저는 활 미장착 시 훈련장 입장도 차단).
  - 현재 착용 장비·스킬·퍽·은신처 보너스가 그대로 반영되는 전용 허수아비(`trainingDummyDef`, 전용 캔버스 일러스트 `drawTrainingDummy`)와 전투하며, **받는 피해 0 · 무한 체력 · 경험치/아이템 무변동**으로 안전하게 연습할 수 있다.
  - 우상단 **실시간 딜 미터기 & 연습 컨트롤 HUD (`drawTrainingHud`)**를 추가했다: 실시간 **DPS** · 누적 피해 · 타격 수 · 치명타 수 · 최고 1타 · 방어 숙련도(`Perfect/총 시도`)를 실시간 표시하고, **`패턴 ON / 딜체크 중`** 토글 · **`★ 그로기`**(즉시 그로기 피니시 연습) · **`딜 초기화`** · **`📖 가이드`**(직업 튜토리얼 다시 보기) 버튼과 즉시 로비 복귀(`나가기(X)` / `Esc`)를 제공한다.

## 파일 목록
- 새 파일: src/render/tutorial.ts
- 수정: src/sim/types.ts
- 수정: src/sim/sim.ts
- 수정: src/sim/combat.ts
- 수정: src/render/lobby.ts
- 수정: src/render/combat.ts
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: README.md
- 수정: GEMINI.md
- 삭제: 없음

## 눌러 보는 법
- **로비 훈련장 입장 (PC · `?ui=mobile`):** 로비 홈 하단 입장 버튼 옆 **`🎯 훈련장`**을 누르면 허수아비 전투에 입장하며, 처음 선택한 직업이면 4단계 상세 튜토리얼 카드가 자동으로 뜬다(레인저에서 활을 빼면 입장 차단 확인).
- **패턴 연습 & 딜 체킹:** 허수아비의 4종 패턴(`parry`/`swipe`/`multi`/`swap`)을 맞거나 막아도 체력 피해가 0인지 확인하고, 우상단 HUD에서 실시간 DPS·누적 피해·최고 1타·방어 Perfect 카운트가 올라가는지 확인한다.
- **연습 컨트롤 4종:** `패턴 ON / 딜체크 중` 토글(허수아비 공격 정지), `★ 그로기`(직업별 그로기 피니시 즉시 연습), `딜 초기화`, `📖 가이드`(4단계 튜토리얼 재열람), `나가기(X)`/`Esc`(로비 복귀 및 아이템·체력 무손실)를 확인한다.
- **직업별 첫 전투 튜토리얼:** 다른 직업으로 바꾼 뒤 던전 첫 전투(또는 훈련장)에 들어가면 해당 직업 전용 4단계 튜토리얼이 1회 뜨고, 두 번째 전투부터는 자동으로 다시 뜨지 않는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` 순수성: DOM·`Math.random`·`Date`·`Math.exp`/`pow` 미사용, 난수 호출 순서 유지, 모듈 순환 참조 0건.
    - 저장 형태(`Profile`)·`src/net/sync.ts`·`firestore.rules`: 무변경(튜토리얼 시청 여부는 브라우저 `Settings`에 저장, `GameState.training`은 솔로 훈련장 전용).
    - `shadowBlur` 신규 추가 0건, Firebase 동적 import 유지, PC·모바일 배치 및 그리기/판정 좌표 공유(`tutorialLayout`·`trainingHudLayout`·`homeLayout`) 준수.
  - **정적 검증**: 새 파일 1개 + 수정 파일 9개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·괄호/문자열/템플릿 균형·전체 저장소 import/export 심볼 일치·미사용 import/함수/변수 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 플레이 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`src/sim/types.ts`·`sim.ts`·`combat.ts`에 훈련장 전용 선택 필드 및 무피해 분기를 추가했으나 일반·파티 던전 및 `Profile` 저장 형태·`src/net/sync.ts`·`firestore.rules`·난수 순서·외부 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.50` (2026-12-15) 항목 추가 (`VERSION = '0.50'`).
- `README.md`: `구현된 것` 맨 위에 `4.50단계 (v0.50 · Gemini NEON 029 · 직접 QA 3/5)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.50` 행 추가.
