# neon-012 보고서

BASE: 504715b
요약: v0.33: 전투 가독성 개선(공방 호흡 분리·적 예고/돌진·미니 피드·결과 배너·히트스톱) · 저주받은 성 타일 6종 리뉴얼
날짜: 2026-12-14

## 한 일
- **전투 가독성 A안 · 공방 호흡 분리 (`src/sim/constants.ts`, `src/sim/types.ts`, `src/sim/combat.ts`, `src/render/combat.ts`):**
  - 적 패턴(스킬체크) 진행 중과 판정 직후 `0.4초`(`CHECK_AFTER_PAUSE_TICKS = 4`) 동안 나와 적의 행동 게이지 충전을 일시 정지해 "방어 집중 → 결과 확인 → 내 행동" 리듬을 분리했다.
  - 내 행동 게이지가 100% 도달한 상태에서 스킬을 고르는 동안(적 패턴이 없을 때) 적 행동 게이지 충전 속도를 `45%`(`HERO_READY_ENEMY_SLOW_PCT = 45`)로 감속하고 초상화·적 게이지에 `내 차례 · 적 감속` / `호흡 정지` 상태를 표시했다.
- **전투 가독성 B안 · 적 다음 행동 예고 및 평타 돌진 모션 (`src/sim/types.ts`, `src/sim/combat.ts`, `src/render/combat.ts`):**
  - 선두 몬스터의 행동 게이지가 50% 이상일 때 `nextMonsterIntent`로 다음 행동(스킬 유형·이름 / 기본 공격 / 이동)을 예측해 일반 몹은 머리 옆 판 위쪽, 보스·네임드는 상단 체력바 아래에 예고 배지(`🛡 받아치기` · `⇄ 스왑` · `↔ 긋기` · `◎ 연타` · `⚔ 기본 공격 예정`)를 띄운다.
  - 적이 기본 공격을 할 때 `CombatFx.basicAttack`을 기록해 몬스터가 `0.25초` 동안 앞으로 쑥 커지며 돌진(붉은 임팩트 아크 포함)해 평타 피격·회피를 즉각 인지할 수 있게 했다.
- **전투 가독성 C안 · 미니 전투 행동 피드 (`src/render/combat.ts`, `src/main.ts`):**
  - 비어 있는 왼쪽 여백(`L.log`)에 최근 공방 3~4건(내 스킬·공격, 적 패턴 판정·반격, 적 평타, 회복, 그로기, 퍽, 교체)을 아이콘·색상 타임라인으로 표시한다.
- **전투 가독성 D안 · 중앙 레인 위 "방금 결과" 배너 · 70ms 히트스톱 · 효과별 색상 베기 (`src/sim/types.ts`, `src/sim/combat.ts`, `src/render/combat.ts`, `src/main.ts`):**
  - 시선이 머무는 중앙 판정 레인 바로 위에 직전 공방·판정 결과를 `1.2초`간 한 줄 배너(예: `야만의 일격 48 · 출혈!`, `PERFECT! 반격!`)로 요약 표시한다.
  - 스킬·무기 적중 시 `CombatFx.debuff`에 맞춰 출혈(빨강)·독(초록)·둔화(파랑)·약화(보라) 색상 베기를 그리고, 스킬·치명타·반격 적중 시 리듬 판정 시계와 파티 동기화에는 영향을 주지 않는 `70ms` 비주얼 히트스톱(`CombatView.fxMs`)을 적용했다.
- **저주받은 성 타일 6종 리뉴얼 및 보스방/큰 방 중앙 금테 붉은 융단 (`public/assets/castle/*.webp`, `src/render/castleImages.ts`, `src/render/render.ts`):**
  - 기존 랜덤 빨간 카펫 조각 타일을 제거하고, 다크 판타지 손그림 고딕 석조 바닥 3종(`castle_floor_0` 기본 · `castle_floor_1` 균열 · `castle_floor_2` 고딕 문양)과 성벽 3종(`castle_wall` 기본 · `castle_wall_1` 고딕 아치 · `castle_wall_top` 어두운 벽 윗면)을 128×128 WebP(우측 하단 AI 표시 제거·이음새 블렌딩·시인성 명도 보정)로 제작해 연결했다.
  - 붉은 카펫은 보스방과 큰 방(`7×6` 이상) 중앙 영역에만 이음새 없이 이어지는 금실 이중 테두리 붉은 융단으로 렌더링해 성채 분위기를 살렸다.

## 파일 목록
- 새 파일: public/assets/castle/castle_floor_2.webp
- 새 파일: public/assets/castle/castle_wall_1.webp
- 새 파일: public/assets/castle/castle_wall_top.webp
- 수정: GEMINI.md
- 수정: README.md
- 수정: public/assets/castle/castle_floor_0.webp
- 수정: public/assets/castle/castle_floor_1.webp
- 수정: public/assets/castle/castle_wall.webp
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/render/castleImages.ts
- 수정: src/render/combat.ts
- 수정: src/render/render.ts
- 수정: src/sim/combat.ts
- 수정: src/sim/constants.ts
- 수정: src/sim/types.ts
- 수정: 기획서.md
- 삭제: 없음

## 눌러 보는 법
- **전투 가독성 (A+B+C+D):**
  - 던전(또는 결투장)에서 몬스터와 조우해 적 패턴(스킬체크) 중과 직후 0.4초 동안 나와 적의 행동 게이지가 멈추는지, 내 행동 게이지가 100% 찼을 때 `내 차례 · 적 감속` 표시와 함께 적 게이지가 느려지는지 확인한다.
  - 적 게이지가 50%를 넘기면 머리 옆(보스는 상단 체력바 아래)에 다음 행동 예고 배지가 뜨고, 적 평타 시 0.25초 전방 돌진 모션이 나오는지 확인한다.
  - 왼쪽 여백의 최근 공방 3~4줄 미니 피드와 중앙 판정 레인 위 1.2초 직전 결과 배너, 출혈·독·둔화·약화 스킬 사용 시 색상 베기와 70ms 타격 정지를 PC와 `?ui=mobile`에서 확인한다.
- **저주받은 성 타일 리뉴얼:**
  - 로비 홈에서 `🏰 저주받은 성` 테마를 고르고 입장해 고딕 석조 바닥 3종 자연 혼합, 입체 성벽 2종(기본/아치)과 어두운 벽 윗면 구분, 보스방·큰 방 중앙의 연속 금테 붉은 융단을 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과:**
    - `src/sim/` 결정론: DOM·`Math.random`·`Date`·`Math.exp`/`pow` 미사용, `nextMonsterIntent`는 난수 호출 없이 `monsterAct`와 동일 분기로 계산, 기존 `rng`·`lootRng` 호출 순서 완전 유지.
    - 파티 동기화(`Encounter.pauseTicks?`·`CombatFx.basicAttack?`·`CombatFx.debuff?`): 모두 선택 필드로 하위 호환 유지, `Encounter.pauseTicks`는 작은 정수(0~4)라 통신 부하 미미.
    - 저장 호환(`src/profile.ts`): 미수정 (`dungeonturn.profile.v1` · `version: 3` 유지).
    - 번들·Firebase·그리기: Firebase 동적 import 유지, `shadowBlur` 미사용, 기존 입력 판정 영역(`combatLayout`·`L.tap` 등) 미변경, 히트스톱(70ms)은 비주얼 시각(`fxMs`)만 고정해 리듬 판정 타이밍 무영향.
  - **에셋 6종 전수 검증:** `public/assets/castle/` 6종 모두 128×128 WebP(1.8~4.9 KB, 합계 20.3 KB), 우측 하단 AI 표시 제거 및 시인성 명도 보정 확인.
  - **정적 검사:** 수정된 텍스트 파일 11개 + `handoff/neon-012.md` 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 무결성, `.ts` 8개 파일 괄호/문자열/템플릿 짝·미사용 import/로컬/파라미터 0건·export/import 심볼 일치 점검 완료.
- 못 확인:
  - 이 환경에 Node.js/TypeScript가 없어 `npm run typecheck`, `npm run build`, `node scripts/check-diff.mjs` 및 실제 브라우저·모바일 화면 렌더링은 미확인 (GitHub Actions 자동 점검 예정).

## ⚠ 위험 변경
- **파티 동기화(`Encounter`·`CombatFx`):** `Encounter.pauseTicks?: number`, `CombatFx.basicAttack?: boolean`, `CombatFx.debuff?: DebuffKind` 선택 필드 추가 (`src/net/sync.ts` 자동 동기화 대상, 하위 호환).
- **저장 형태(`Profile`) / `firestore.rules` / 난수 순서 / 외부 의존성:** 변경 없음.

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.33` (2026-12-14) 항목 추가 (`VERSION = '0.33'`).
- `기획서.md`: 3번째 줄 머리말(`v0.41`) 및 10장 진행 상황(`4.33단계`) 반영.
- `README.md`: `구현된 것` 맨 위 `4.33단계 (v0.33)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.33` 추가 (`504715b` 기준 본문 전체 보존).
