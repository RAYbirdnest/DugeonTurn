# neon-055 보고서

BASE: a3e2cda
요약: v0.76: 대장간·제작 1/2 — 은신처 「🔨 대장간」 탭 신설 · 장비 정련(+1~+3) & +3 몬스터 재료 특성 각인(7종)
날짜: 2026-12-16

## 한 일
- **순수 시뮬레이션 정련 & 각인 엔진 (`src/sim/forge.ts`, `src/sim/types.ts`, `src/sim/items.ts`, `src/sim/inventory.ts`)**:
  - `Item`에 선택 필드(`enhance?: number`, `infusion?: InfusionId`)를 추가하고, 순수 시뮬레이션 모듈 `src/sim/forge.ts`에 정련 비용·성공률·각인 정의를 구현했다(`DOM`/`Math.random`/`Date`/`Math.exp`/`Math.pow` 미사용).
  - **장비 정련 강화 (`+1 ~ +3` · 파괴/하락 없음)**:
    - 무기: 기본 피해 `+1 / +2 / +3` (물리·마법 무기 공통 적용)
    - 방어구(6부위): 받는 피해 감소 `+1% / +2% / +3%`
    - 장신구(반지·목걸이): 고유 스탯 `+1 / +2 / +3`
    - `+0 → +1`(150G · 기본 재료 2개)과 `+1 → +2`(350G · 기본 재료 4개 + 몬스터 재료 1개)는 100% 성공, `+2 → +3`(700G · 기본 재료 6개 + 몬스터 재료 2개)은 기본 55% + 은신처 「대장간 모루」 Lv당 +7%(Lv 5 시 90%)이며 실패 시에도 장비가 파괴되거나 하락하지 않는다.
  - **`+3` 몬스터 재료 특성 각인 (7종 · 100% 성공 · 교체 가능)**:
    - `+3` 정련 완료 장비 + 은신처 「대장간 모루」 Lv 1 이상에서 몬스터 재료 3개 + 골드(450~600G)로 7종 각인(톱니·백골·맹독·망령·송곳니·저주철·선혈) 중 1종을 부여할 수 있다.
- **저장 호환 · 게스트 정책 · 장비 보험 · 배지 연동 (`src/profile.ts`, `src/guestPolicy.ts`, `src/goldSinks.ts`, `src/hideout.ts`, `src/render/inventory.ts`)**:
  - `cleanItem`과 `cleanOneSavedItem`에 `enhance`/`infusion` 정제 로직을 추가해 기존 저장본(키 `dungeonturn.profile.v1` · `version: 3` · `firestore.rules`)과 100% 호환되며, 게스트는 `+2` 정련까지 체험할 수 있다.
  - 가방 격자와 장비 착용 칸에 `+1~+3` / `✦` 배지를 표시하고, 하넬의 출정 장비 보험 가입·갱신·사망 회수 시 정련·각인이 그대로 보존된다.
- **은신처 5번째 「🔨 대장간」 탭 UI (`src/render/hideout.ts`, `src/main.ts`)**:
  - 은신처 상단 탭을 `[기본 (4) | 전투 (4) | 탐험 (4) | 재료 | 🔨 대장간]` 5탭으로 확장하고, `🔨 대장간` 선택 시 PC·모바일 가로 모두 겹침 없는 전체 폭 정련·각인 작업대를 제공한다.

## 파일 목록
- 새 파일: src/sim/forge.ts
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/goldSinks.ts
- 수정: src/guestPolicy.ts
- 수정: src/hideout.ts
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/profile.ts
- 수정: src/render/hideout.ts
- 수정: src/render/inventory.ts
- 수정: src/sim/inventory.ts
- 수정: src/sim/items.ts
- 수정: src/sim/types.ts

## 눌러 보는 법
- **은신처 대장간 정련 확인:** 로비 → **은신처** → 오른쪽 끝 **`🔨 대장간`** 탭을 눌러 장착·창고 장비 중 하나를 선택하고 `+1` → `+2` → `+3` 정련을 실행해 스탯 상승과 가방/장비 칸 `+N` 배지·상세 설명 반영을 확인한다.
- **+3 몬스터 재료 각인 확인:** 은신처 전투 탭에서 **대장간 모루**를 Lv 1 이상으로 올린 뒤, `+3` 정련 장비에 7종 몬스터 재료 칩(`톱니`~`선혈`)을 눌러 특성 각인을 부여하고 창고·장비 스탯창에 반영되는지 확인한다.
- **게스트 & 보험 확인:** 비로그인 상태에서 `+2`까지 정련 가능하고 `+3`/각인 클릭 시 Google 로그인 안내가 뜨는지, 보험 가입 장비 정련 시 보험 상태가 유지되는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/forge.ts` 순수 시뮬레이션 규칙 준수(`DOM`·`Math.random`·`Date`·`Math.exp`/`Math.pow` 0건).
    - `Profile` 저장 키(`dungeonturn.profile.v1`)/`version: 3` · `src/net/sync.ts` · `firestore.rules`: 무변경.
    - 그리기/판정 쌍 일치: `drawHideout`/`hitHideout`(`hideoutLayout`·`forgeLayout`) 동일 레이아웃 좌표 공유 확인.
    - `shadowBlur` 추가 0건, Firebase 동적 import 유지, `src/main.ts` 최상위 실행 경로 TDZ 0건 감사 완료.
  - **정적 검증**: 새 파일 1개 + 수정 파일 13개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 동일 기준(전체 변경 vs 공백 제외 변경 비율) 전 파일 통과·TS 괄호/문자열/템플릿 균형·미사용/누락 import 및 매개변수 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 대장간 클릭 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`Profile` 저장 키·`version: 3`·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.76` (2026-12-16) 항목 추가 (`VERSION = '0.76'`).
- `README.md`: `구현된 것` 맨 위에 `4.76단계 (v0.76 · Gemini NEON 055 · 대장간·제작 1/2: 은신처 「🔨 대장간」 장비 정련(+1~+3) & +3 몬스터 재료 특성 각인 7종)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.76` 행 추가.
