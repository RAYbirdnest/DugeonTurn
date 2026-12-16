# neon-048 보고서

BASE: bca688c
요약: v0.69: 개편 4/6 — 도적 「그림자 도약」 A안 직관화 및 전직업 Perfect 방어 난이도 개편
날짜: 2026-12-16

## 한 일
- **도적 방어 패턴 A안 「그림자 도약」 개편 (`src/render/meleeDefense.ts`, `src/render/combat.ts`, `src/render/tutorial.ts`)**:
  - 기존 모호한 중앙 위험 타원·단순 원형 발판을 제거하고, 패턴별로 **적의 붉은 공격선/위험 범위(`RogueAttackBand`)**를 예고한 뒤 그 바깥 안전 지점에 **보라색 단검 잔영(`drawDaggerGlyph` + 정밀 코어 원)**과 **현재 위치→안전 지점 도약 화살표(점선·화살촉·이동 셰브론)**를 표시하도록 개편했다.
  - 보라 단검 잔영을 클릭·터치하면 잔상을 남기며 안전 지점으로 순간이동 회피 후 반격하며, 튜토리얼·패턴 설명 카드 문구도 통일했다.
- **전직업 `Perfect` 방어 난이도 개편 (`src/render/meleeDefense.ts`, `src/render/rangerDefense.ts`, `src/render/rangedDefense.ts`, `src/main.ts`)**:
  - 기존 "제한 시간 내 완수 = 무조건 `Perfect`" 구조를 제거하고, **시간 내 일반 완수는 `Great`/`Good`**, **신속(상단 시간 바 황금 `P` 눈금 이내) + 정밀 + 무오조작**을 모두 충족할 때만 **`Perfect`(피해 0 + 반격)**가 발동하도록 개편했다.
  - **직업별 정밀 조건:** 전사(황금 가드 박스 안쪽 점선 코어 안착) · 바바리안(붉은 공격선 화살표 중앙 절단 구간 베기) · 도적(보라 단검 잔영 정중앙 코어 클릭) · 레인저(표적 황금 불스아이 명중) · 마법사(강적 스케일링으로 축소된 황금 ★ 코어 또는 단축된 저스트 스텝).
  - **오조작 차단:** 헛클릭·헛긋기·위험 구역 오클릭·잘못된 방향 입력 시 붉은 `✕` 피드백과 상단 `✕ 오조작` 표시와 함께 해당 패턴의 `Perfect` 상한이 차단된다(키보드 보조 입력도 `Great` 상한).
  - **강적 스케일링:** 적 `difficulty`와 나이트메어 난이도에 따라 `Perfect` 신속 기준선과 정밀 코어·저스트 스텝 창이 더 타이트해지며, 장비 `판정 여유(judgeMs)` 옵션으로 소폭 완화된다.

## 파일 목록
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/render/combat.ts
- 수정: src/render/meleeDefense.ts
- 수정: src/render/rangedDefense.ts
- 수정: src/render/rangerDefense.ts
- 수정: src/render/tutorial.ts

## 눌러 보는 법
- **도적 (훈련장 · 실전 던전):** 적 패턴 등장 시 붉은 공격 범위와 바깥 보라색 단검 잔영·도약 화살표가 선명히 표시되고, 잔영 중앙을 빠르게 클릭하면 `Perfect`, 느리거나 위험 구역을 잘못 클릭하면 `✕ 오조작`과 함께 `Great`/`Good`이 뜨는지 확인한다.
- **전사 · 바바리안 · 레인저 · 마법사:** 상단 시간 바의 황금 `P` 눈금 이전에 정밀 코어/중앙/불스아이로 오조작 없이 완수하면 `Perfect(피해 0 + 반격)`, 눈금 이후 완수하거나 헛클릭·외곽 완수 시 `Great`/`Good`으로 판정되는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` · `Profile`(`src/profile.ts`) · `src/net/sync.ts` · `firestore.rules`: 무변경.
    - `shadowBlur` 추가 0건, Firebase 동적 import 유지, PC·모바일 배치 및 실전 노-윈도우/훈련장 창 모드 모두 일치.
  - **정적 검증**: 수정 파일 9개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 동일 기준(전체 변경 vs 공백 제외 변경 비율) 전 파일 통과·괄호/문자열/템플릿 균형·미사용/누락 import 및 매개변수 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 플레이 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`src/sim/`·`Profile`·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.69` (2026-12-16) 항목 추가 (`VERSION = '0.69'`).
- `README.md`: `구현된 것` 맨 위에 `4.69단계 (v0.69 · Gemini NEON 048 · 개편 4/6: 도적 「그림자 도약」 A안 개편 · 전직업 Perfect 난이도 개편)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.69` 행 추가.
