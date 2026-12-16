# neon-047 보고서

BASE: b4742e9
요약: v0.68: 개편 3/6 — 실전 던전 방어 패턴 노-윈도우화 및 넓은 전장 영역 확장(튜토리얼·훈련장 기존 창 유지)
날짜: 2026-12-16

## 한 일
- **실전 던전 무겹침 넓은 방어 영역 신설 (`src/render/layout.ts`)**:
  - `combatDefenseBounds(w, h)`를 추가해 PC·모바일 모두 상단 보스/상태 바 아래부터 하단 거리·행동·초상화 버튼 위, 좌우 전투 버튼 사이까지 겹침 없이 넓게 펼치는 공통 안전 영역을 정의했다(PC 대형 화면 세로 과확장 상한 적용).
- **전 직업 방어 패턴 실전 노-윈도우화 (`src/render/meleeDefense.ts`, `src/render/rangerDefense.ts`, `src/render/rangedDefense.ts`, `src/render/combat.ts`, `src/main.ts`)**:
  - `isDefenseWindowless()`(`state.training !== true && classTutorial === null`)를 그리기(`CombatView.defenseWindowless`)와 모든 포인터·키보드 입력 판정에 동일하게 연결했다.
  - **튜토리얼 · 훈련장**: 기존 어두운 방어 창을 그대로 유지해 고스트 시연과 연습 시인성을 보존했다.
  - **실전 던전**: 어두운 방어 창·외곽 패널·격자를 제거하고 상단 콤팩트 플로팅 배지와 남은 시간 바만 표시해, 몬스터와 전장을 가리지 않고 넓은 영역에 방패 가드 박스·가로베기 궤적선·그림자 스텝 발판·레인저 약점 표적·마법사 반투명 위험 구역과 안전 지대가 직접 전개되도록 개편했다.
  - 넓은 영역에서도 박스·발판·안전 지대 원 반경이 과도하게 커지지 않도록 그리기와 판정이 공유하는 단축 기준 상한(`effMinDim` · `rangedSafeZone` `minDim` 상한)을 적용했고, 연속 공격 진행 점은 상단 배지 바로 아래에 배치해 하단 UI 겹침을 원천 차단했다.

## 파일 목록
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/render/combat.ts
- 수정: src/render/layout.ts
- 수정: src/render/meleeDefense.ts
- 수정: src/render/rangedDefense.ts
- 수정: src/render/rangerDefense.ts

## 눌러 보는 법
- **훈련장(또는 첫 전투 튜토리얼):** 기존처럼 어두운 방어 창 안에서 패턴과 고스트 시연이 그대로 표시되는지 확인한다.
- **실전 던전 (전사 · 바바리안 · 도적 · 레인저 · 마법사):** 몬스터와 교전해 적 공격 패턴이 나올 때 어두운 방어 창 없이 몬스터가 그대로 보이고, 상단 바~하단 버튼 사이 넓은 영역에 방어 패턴이 전개되며 버튼·HUD와 겹치지 않는지(PC · `?ui=mobile` 모두) 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` · `Profile`(`src/profile.ts`) · `src/net/sync.ts` · `firestore.rules`: 무변경.
    - 그리기/판정 쌍 일치: `meleeDefenseArena` · `rangerInterceptArena` · `rangedArenaRect`의 `windowless` 인자 및 `effMinDim`·`rangedSafeZone`이 그리기와 입력 판정에 100% 동일하게 전달됨을 전수 검증.
    - PC(1920×1080·1280×720·1024×600) 및 모바일(932×430·844×390·667×375) 6개 해상도에서 `combatDefenseBounds`와 모든 전투 버튼·상단 바·초상화·거리 트랙 간 겹침 `0건` 수식 검증 완료.
    - `shadowBlur` 추가 0건, Firebase 동적 import 유지.
  - **정적 검증**: 수정 파일 9개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 동일 기준(전체 변경 vs 공백 제외 변경 비율) 손상 점검 전 파일 통과(기존 코드 재들여쓰기 제거)·괄호/문자열/템플릿 균형·미사용/누락 import 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 플레이 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`src/sim/`·`Profile`·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.68` (2026-12-16) 항목 추가 (`VERSION = '0.68'`).
- `README.md`: `구현된 것` 맨 위에 `4.68단계 (v0.68 · Gemini NEON 047 · 개편 3/6: 실전 던전 방어 노-윈도우화 및 넓은 전장 영역 확장)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.68` 행 추가.
