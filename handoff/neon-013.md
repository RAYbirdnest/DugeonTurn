# neon-013 보고서

BASE: e822b9b
요약: v0.34: 원거리 공통 규칙 · 레인저 복귀(조준 원 정밀 사격) · 공통 다가가기/물러나기 버튼 및 전술 거리 시각화
날짜: 2026-12-14

## 한 일
- **원거리 공통 규칙 확정 (`src/sim/constants.ts`, `src/sim/sim.ts`, `src/sim/combat.ts`, `src/render/render.ts`):**
  - 탐험 중 원거리 무기를 들고 있으면 시야가 통하는 **3칸 이내(`RANGED_ENCOUNTER_RANGE = 3`)**에서 조우하고(근접 무기는 기존 1칸 유지), 탐험 맵 경고 링도 동일하게 반영했다.
  - 원거리 무기 공격·스킬에 거리별 피해 배율 **거리 1: 80% · 거리 2: 100%(최적) · 거리 3: 90%**(`rangedDistPct`)를 적용했다.
- **레인저 정식 복귀 & 조준 원 정밀 사격 (`src/sim/data.ts`, `src/sim/items.ts`, `src/sim/perks.ts`, `src/sim/combat.ts`, `src/profile.ts`, `src/render/combat.ts`, `src/render/slash.ts`, `src/main.ts`):**
  - `PLAYABLE_CLASSES`에 `ranger`를 정식 복귀시키고, 원거리 무기 3종(`단궁`·`장궁`·`석궁`), 직업 스킬 5종(`백스텝 사격`·`속박 화살`·`속사`·`사냥꾼의 표식`·`관통 저격`), 무기 스킬 2종(`강사격`·`볼트 연사`), 특수 효과 퍽 10종(`매의 눈`·`기선 제압`·`가벼운 발걸음`·`숲의 경계`·`영거리 사격`·`바람 회피`·`거인 사냥꾼`·`사냥꾼의 연막`·`명사수의 집중`·`연쇄 사냥`)을 완성했다.
  - 레인저가 원거리 무기를 들고 행동 게이지가 100% 차면(방어 판정·그로기 피니시 중 제외) 몬스터 위에 **살짝 흔들리며 조여드는 조준 원**이 자동 활성화된다. 과녁을 1클릭/터치하면 정중앙 정확도+초점 링 보너스에 따라 **85% / 110% / 135%** 정밀 사격을 날리고, 하단 기본 공격(`Q`) 버튼은 **88% 빠른 속사**로 즉시 발사한다.
  - 레인저 그로기 피니시 **「심장 관통」**을 구현했다(기본 3초 1발, 명사수의 집중 퍽 등 4.4초+ 2발 · 빠르게 수축하는 저격 링이 심장에 겹칠 때 클릭·터치·`Space`로 `155%~320%` 관통 저격 + 전용 이펙트).
- **전 직업 공통 `다가가기` / `물러나기` 별도 버튼 (`src/sim/types.ts`, `src/sim/combat.ts`, `src/render/layout.ts`, `src/render/combat.ts`, `src/main.ts`):**
  - 행동 게이지 100% 시 1행동으로 사용하는 `approach`(다가가기 · `Z`/`↑`)와 `retreatStep`(물러나기 · `C`/`↓`, 쿨타임 4초)을 전술 거리 트랙 양옆(모바일은 트랙 바로 위)에 별도 버튼으로 분리해, 전 직업이 4개 행동 칸(`기본·직업 1·무기·직업 2`)을 온전히 쓰도록 정리했다.
- **사거리 직관성 시각화 A+B+C (`src/render/combat.ts`):**
  - **A안:** 전장 바닥에 3단 원근 구역선과 현재 무기 사거리 상태별 발판 글로우(최적=초록/금 · 패널티=주황 · 불가=회색 점선)를 추가하고, 거리가 바뀔 때 0.22초 동안 부드럽게 전진·후퇴(발밑 먼지·속도선 포함)하도록 보간했다.
  - **B안:** 전술 거리 트랙 각 칸에 내 무기의 실제 거리별 딜 배율(`100%★` / `80%` / `90%` / `불가`)과 상단 **적 공격 사거리 붉은 띠**를 함께 표시했다.
  - **C안:** 거리별 몬스터 크기 원근 대비(`1.06× / 0.80× / 0.54×` + 거리 3 원근 안개)를 키우고 트랙 위 상태 배지(`★ 최적 사거리 100%` · `⚠ 근접 패널티 80%` · `⚔ 적 사거리 안/밖`)를 추가했다.

## 파일 목록
- 새 파일: 없음
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/profile.ts
- 수정: src/render/combat.ts
- 수정: src/render/layout.ts
- 수정: src/render/render.ts
- 수정: src/render/slash.ts
- 수정: src/sim/combat.ts
- 수정: src/sim/constants.ts
- 수정: src/sim/data.ts
- 수정: src/sim/items.ts
- 수정: src/sim/perks.ts
- 수정: src/sim/sim.ts
- 수정: src/sim/types.ts
- 수정: 기획서.md
- 삭제: 없음

## 눌러 보는 법
- **레인저 선택·보급품·장비:** 로비 `직업·퍽·스킬` 탭에서 `레인저`를 선택하고(스킬 5종·퍽 10종 확인), 로비 홈 `기본 보급품 수령`으로 단궁·숏소드·기본 장비를 받은 뒤 던전에 입장한다.
- **원거리 3칸 조우 & 조준 사격:** 단궁을 든 채 몬스터에게 3칸 안으로 다가가 원거리 조우·선공권을 확인하고, 몬스터 위에 자동으로 뜬 흔들리는 조준 원의 정중앙을 1클릭해 `급소 조준!(135%)`가 들어가는지, `Q` 버튼으로 `빠른 속사(88%)`가 나가는지 확인한다.
- **공통 이동 & 사거리 시각화:** 전사·바바리안·도적·레인저 모두에서 거리 트랙 양옆(모바일은 트랙 위) `▲ 다가가기(Z/↑)` · `▼ 물러나기(C/↓)`를 눌러 0.22초 부드러운 전진/후퇴, 3단 원근 바닥 구역선, 트랙 내 딜 배율(80%/100%★/90%)과 상단 적 사거리 붉은 띠를 PC와 `?ui=mobile`에서 확인한다.
- **레인저 그로기 「심장 관통」:** 몬스터를 그로기시킨 뒤 수축하는 저격 링이 심장에 겹칠 때 클릭/탭/`Space`를 눌러 관통 저격 연출과 피해를 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과:**
    - `src/sim/` 결정론: DOM·`Math.random`·`Date`·`Math.exp`/`pow` 미사용, 기존 `rng`·`lootRng` 호출 순서 유지. 조준 원 좌표·점수는 클라이언트 화면에서 계산해 `Cmd.act.aimScore` 정수만 sim에 전달한다.
    - 파티 동기화(`Cmd.act.aimScore?` · `HeroAction` `approach`/`retreatStep` · `CombatFx.finisher`/`aimGrade`): 모두 선택 필드/유니온 확장으로 하위 호환 유지, `GameState` 스키마 변경 없음.
    - 저장 호환(`src/profile.ts`): 저장 키(`dungeonturn.profile.v1`)·`version: 3` 유지. 기존 v0.33 저장본에 `supplyReady.ranger`가 없을 때 `loadouts.ranger`가 비어 있으면 `true`로 보정해 즉시 레인저 기본 보급품을 받을 수 있게 했다.
    - 번들·Firebase·그리기: Firebase 동적 import 유지, `shadowBlur` 미사용, `combatLayout().approach`/`retreatStep`, `rangerAimTarget()`, `rangerSnipeRing()` 모두 그리기와 입력 판정이 동일 함수를 공유.
  - **정적 검사:** 수정 파일 17개 + `handoff/neon-013.md` 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 무결성, `.ts` 13개 파일 괄호/문자열/템플릿 짝·미사용 import/로컬/파라미터 점검·export/import 심볼 정합성 점검 완료.
- 못 확인:
  - 이 환경에 Node.js/TypeScript가 없어 `npm run typecheck`, `npm run build`, `node scripts/check-diff.mjs` 및 실제 브라우저·모바일·파티 플레이 동작은 미확인 (GitHub Actions 자동 점검 예정).

## ⚠ 위험 변경
- **저장 형태(`src/profile.ts`):** `dungeonturn.profile.v1`·`version: 3` 유지. `emptyProfile()`에 `supplyReady.ranger: true` 추가 및 `migrate()`에서 미존재 직업 키를 구 저장본 호환 보정.
- **파티 동기화(`Cmd`·`HeroAction`·`CombatFx`):** `Cmd.act`에 선택 필드 `aimScore?: number`, `HeroAction`에 `'approach' | 'retreatStep'`, `CombatFx`에 `'rangerSnipe'`·`aimGrade?` 추가 (`GameState` 스키마 변경 없음).
- **`firestore.rules` / 난수 순서 / 외부 의존성:** 변경 없음.

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.34` (2026-12-14) 항목 추가 (`VERSION = '0.34'`).
- `기획서.md`: 3번째 줄 머리말(`v0.42`) 및 10장 진행 상황(`4.34단계`) 반영.
- `README.md`: `구현된 것` 맨 위 `4.34단계 (v0.34)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.34` 추가 (`e822b9b` 기준 본문 전체 보존).
