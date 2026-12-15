# neon-033 보고서

BASE: c44551d
요약: v0.54: 은신처 Lv 5 확장·버프 대폭 너프·신규 시설 3종(총 12종) & 훈련 스킬 만렙/수색 너프·신규 4종(총 10종)
날짜: 2026-12-15

## 한 일
- **은신처 만렙 Lv 5 확장 · 버프 대폭 너프 · 신규 시설 3종 추가 (총 12종) (`src/hideout.ts`, `src/profile.ts`, `src/sim/sim.ts`, `src/sim/phases.ts`, `src/render/overlays.ts`)**:
  - `FACILITY_MAX`를 `3 → 5`로 확장하고 기존 9종 시설의 만렙 버프를 대폭 하향 조정했다: 침상(체력 +5% · 스테미너 회복 +10%), 약초밭(판당 0.5~1.5개 · 최대 6개), 지도 탁자(5단계 세분화: Lv1 힌트 축소 → Lv2 가까운 방 1개 → Lv3 가까운 방 3개·오차 축소 → Lv4 잠긴 방 → Lv5 보스방·탈출구 정확 표시), 훈련장(훈련 경험치 +20%), 대장간 모루(피해 +5%), 연금술 작업대(물약 +15%), 보물 감정대(행운 +50 · 판매가 +15%), 대형 금고(창고 최대 150칸), 전술 서재(직업 경험치 +15%).
  - 신규 시설 3종(모두 Lv 0~5)을 추가해 총 12종으로 확장했다: **방구 수리대 (`workbench`, 받는 피해 추가 감소 +1~5%)** · **정화의 화로 (`brazier`, 받는 상태이상 지속 -3~15%)** · **정찰 망루 (`watchtower`, 탈출 충전 -2~10% · 후퇴 +1~5%p)**.
- **훈련 스킬 만렙 절반 너프 · 수색 대폭 너프 · 신규 훈련 스킬 4종 추가 (총 10종) (`src/sim/types.ts`, `src/sim/camp.ts`, `src/sim/inventory.ts`, `src/sim/combat.ts`, `src/sim/phases.ts`, `src/sim/sites.ts`)**:
  - `trainValue()`의 Lv 30 만렙 추가 보너스를 기존 `+20%(12/10)`에서 절반인 **`+10%(11/10)`** 로 너프했다.
  - **수색 (`search`)** 상자 추가 드랍 확률 기본치를 `30% → 10%`(Lv 30 기준 `+36% → +11%`)로 크게 하향했다.
  - 신규 훈련 스킬 4종을 추가하고 `CampBonus`·`recomputeHero`·전투/이벤트/탈출 경험치 적립(`addTrainXp`)에 모두 연동했다: **인내 (`fortitude`, 상태이상 지속 -13%)** · **약점 간파 (`precision`, 치명타 피해 +11%)** · **기민함 (`agilityTrain`, 후퇴 +8%p · 회피 +3%p)** · **생존 본능 (`survival`, 탈출 충전 -11%)**.
- **은신처 4탭 & 훈련 스킬 2페이지 UI 개편 (`src/render/hideout.ts`, `src/main.ts`)**:
  - 왼쪽 은신처 시설을 **[기본 시설 (4) | 전투 시설 (4) | 탐험·창고 (4) | 보유 재료]** 4개 탭(각 2×2 카드 · Lv 1~5 눈금 5칸 · 업그레이드 가능 수 배지)으로 정리하고, 오른쪽 훈련 스킬 10종은 상단 `[◀ 1/2 ▶]` 페이지 전환(페이지당 5종)으로 PC와 모바일(`?ui=mobile`) 모두 겹침 없이 표시되도록 구성했다.

## 파일 목록
- 수정: src/sim/types.ts
- 수정: src/sim/camp.ts
- 수정: src/sim/inventory.ts
- 수정: src/sim/combat.ts
- 수정: src/sim/sim.ts
- 수정: src/sim/phases.ts
- 수정: src/sim/sites.ts
- 수정: src/hideout.ts
- 수정: src/profile.ts
- 수정: src/render/hideout.ts
- 수정: src/render/overlays.ts
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: README.md
- 수정: GEMINI.md

## 눌러 보는 법
- **은신처 12종 & Lv 5 확인 (PC · `?ui=mobile`):** 로비 `은신처` 탭에서 상단 4개 탭(`[기본 시설 (4) | 전투 시설 (4) | 탐험·창고 (4) | 보유 재료]`)을 전환하며 신규 3종(`방구 수리대`·`정화의 화로`·`정찰 망루`)과 전 시설 5단계 눈금·너프된 수치·업그레이드를 확인한다.
- **훈련 스킬 10종 & 페이지 전환:** 은신처 오른쪽 훈련 스킬 패널 상단 `[◀ 1/2 ▶]` 버튼을 눌러 1페이지(지구력~수색, 수색 Lv30 +11%)와 2페이지(응급 처치 + 신규 `인내`·`약점 간파`·`기민함`·`생존 본능`)가 깔끔히 전환되고, 행 클릭 시 현재 적용 수치가 토스트로 뜨는지 확인한다.
- **신규 훈련 스킬 경험치 & 스탯 반영:** 던전에서 치명타 적중(`약점 간파`), 상태이상 피격(`인내`), 전투 중 물러나기/스왑/후퇴(`기민함`), 이벤트 해결·탈출(`생존 본능`) 후 판 종료 시 해당 훈련 스킬 경험치가 쌓이고, 은신처 시설·훈련 보너스가 인벤토리 스탯창(방어도·상태이상 저항·치명타·후퇴·회피·탈출)에 반영되는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` 순수성: DOM·`Math.random`·`Date`·`Math.exp`/`pow` 미사용, 난수 호출 순서 유지, 모듈 순환 참조 0건.
    - 저장 형태(`Profile`) 호환: `HideoutState` 신규 3종(`workbench`·`brazier`·`watchtower`)은 `migrate()`에서 누락 시 모두 `0`으로 초기화되고, `trainXp` 신규 4종은 `TRAIN_KEYS` 순회로 자동 호환(저장 키·`version: 3` 무변경).
    - 파티 동기화(`src/net/sync.ts`)·`firestore.rules`: 무변경. `CampBonus` 신규 6개 필드는 `cleanCamp()`에서 최대치 검증 완료.
    - 화면 규칙: `shadowBlur` 신규 추가 0건, Firebase 동적 import 유지, `drawHideout`·`hitHideout`가 `hideoutLayout` 공유, PC·모바일 배치 준수.
  - **정적 검증**: 수정 파일 15개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 기준 공백 오차 0건·괄호/문자열/템플릿 균형·TS2300 중복 선언 0건·미사용 import/변수 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 플레이 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- **저장 형태(`HideoutState` · `TrainKey`) 확장 (`src/hideout.ts`, `src/profile.ts`, `src/sim/types.ts`, `src/sim/camp.ts`)**: `HideoutState`에 3개 시설 레벨(`workbench`·`brazier`·`watchtower`)과 `TrainKey`에 4개 훈련 스킬(`fortitude`·`precision`·`agilityTrain`·`survival`)을 추가했으며 기존 v3 저장본 로드 시 `migrate()`가 누락 필드를 모두 `0`으로 안전 보정한다. 저장 키·`version: 3`·`firestore.rules`·기존 난수 호출 순서·외부 의존성 변경 없음.

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.54` (2026-12-15) 항목 추가 (`VERSION = '0.54'`).
- `README.md`: `구현된 것` 맨 위에 `4.54단계 (v0.54 · Gemini NEON 033 · 개편 1/3: 은신처 Lv 5·12종 & 훈련 스킬 10종·너프)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.54` 행 추가.
