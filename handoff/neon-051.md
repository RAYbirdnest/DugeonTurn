# neon-051 보고서

BASE: de2f598
요약: v0.72: 개편 1/2 — 최초 시작 훈련장 온보딩 & 로비 상세 고스트 튜토리얼 · 튜토리얼 텍스트 잘림 수정 · 긋기 절단 피드백 강화
날짜: 2026-12-16

## 한 일
- **완전 최초 시작 시 훈련장 온보딩 & 로비 상세 고스트 튜토리얼 (`src/profile.ts`, `src/render/lobby.ts`, `src/render/tutorial.ts`, `src/main.ts`)**:
  - `hasSavedProfile()`과 `Settings.onboardingDone`으로 기존 저장본이 없는 완전 최초 실행 시 로비 대신 전사 허수아비 훈련장(`startTraining(true)`) + 4단계 실전 전투 튜토리얼에서 바로 시작하도록 구현했다(기존 저장본·로그인 복원 계정은 방해 없이 로비로 진입).
  - 훈련장 온보딩 튜토리얼을 완료하거나 나가면 자동으로 로비 홈으로 돌아오며, **6단계 로비 상세 고스트 튜토리얼**(`drawLobbyTutorial` · `hitLobbyTutorial` · `homeGuideRects`)이 시작되어 스포트라이트와 움직이는 고스트 탭으로 **① 무료 보급품 수령 → ② 창고·장비·안전 주머니 → ③ 직업·퍽·스킬 → ④ 상인·은신처 → ⑤ 던전 테마·난이도 → ⑥ 던전 입장** 흐름을 안내한다(보급품 수령·던전 입장 시 자동 진행/완료, 이전·다음·건너뛰기 지원).
- **실전 튜토리얼 텍스트 잘림 수정 (`src/render/tutorial.ts`)**:
  - `tutorialBarLayout`의 바 폭과 높이를 조정해 1행에 단계 칩 4개와 `[다음 ▸]`/`[종료]` 버튼을 배치하고, 2~3행 전체 폭에 `wrap()` 자동 줄바꿈을 적용해 긴 안내 문구가 PC·모바일·큰 글자 크기에서 잘리던 문제를 해소했다.
- **긋기 패턴 절단 피드백 강화 (`src/render/meleeDefense.ts`, `src/render/slash.ts`, `src/main.ts`)**:
  - 바바리안 정면 가로베기(`checkBarbarianCut`)에서 선 근처 스치기 조기 판정(`nearMid`)을 제거하고 `segmentIntersection` 기반 실제 선 교차 절단으로 손맛을 정밀화했다.
  - 절단 순간 `SlashCutFx`를 `slash.ts`의 독립 잔상 레이어(`spawnSlashCutFx` · `drawSlashCutFx`)로 전달해, 패턴 오버레이가 닫힌 뒤에도 **0.44초간 두 조각으로 갈라지는 붉은 선 · 연장 베기 섬광 · 교차점 충격파 링 · 비산 스파크 · `✂ 완벽 절단!` / `✂ 절단!` 탄성 팝업**이 명확히 표시되도록 구현했다(`applyMeleeDefenseResult`로 마우스·터치·키보드 5경로 통일).

## 파일 목록
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/profile.ts
- 수정: src/render/lobby.ts
- 수정: src/render/meleeDefense.ts
- 수정: src/render/slash.ts
- 수정: src/render/tutorial.ts

## 눌러 보는 법
- **최초 시작 온보딩 & 로비 고스트 튜토리얼:** 브라우저 시크릿 창(또는 `localStorage` 비운 뒤)에서 접속하면 허수아비 훈련장 4단계 실전 튜토리얼로 즉시 시작하며, 완료 후 로비 홈으로 돌아와 6단계 고스트 튜토리얼이 뜨는지 확인한다(기존 브라우저 기록이 있는 창에서는 바로 로비 진입 확인).
- **튜토리얼 텍스트 잘림 확인:** 훈련장 상단 튜토리얼 바와 로비 6단계 가이드 카드가 PC·`?ui=mobile`·글자 크기 `크게`에서 잘림 없이 2~3줄로 깔끔히 표시되는지 확인한다.
- **긋기 절단 피드백 확인:** 바바리안으로 훈련장(패턴 ON) 또는 던전에서 붉은 적 공격선을 가로질러 베면 선을 통과하는 순간 절단되며, 패턴이 닫힌 뒤에도 두 조각 분리·스파크·`✂ 절단!` 이펙트가 선명히 남는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` · `Profile` 저장 키(`dungeonturn.profile.v1`)/`version: 3` · `src/net/sync.ts` · `firestore.rules`: 무변경.
    - 그리기/판정 쌍 일치: `drawClassTutorial`/`hitClassTutorial`(`tutorialBarLayout`), `drawLobbyTutorial`/`hitLobbyTutorial`(`homeGuideRects`·`lobbyTutorialBarLayout`) 동일 레이아웃 공유 확인.
    - `shadowBlur` 추가 0건, Firebase 동적 import 유지, `src/main.ts` 최상위 실행 경로 TDZ 0건 감사 완료.
  - **정적 검증**: 수정 파일 9개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 동일 기준(전체 변경 vs 공백 제외 변경 비율) 전 파일 통과·TS 괄호/문자열/템플릿 균형·미사용/누락 import 및 매개변수 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 신규 접속·모바일 터치 긋기 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`src/sim/`·`Profile` 저장 형태·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.72` (2026-12-16) 항목 추가 (`VERSION = '0.72'`).
- `README.md`: `구현된 것` 맨 위에 `4.72단계 (v0.72 · Gemini NEON 051 · 개편 1/2: 최초 시작 훈련장 온보딩 & 로비 고스트 튜토리얼 · 튜토리얼 줄바꿈 · 긋기 절단 이펙트)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.72` 행 추가.
