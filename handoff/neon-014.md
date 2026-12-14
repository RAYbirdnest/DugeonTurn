# neon-014 보고서

BASE: 18e13e2
요약: v0.35: 다섯 번째 직업 「마법사」 출시 · 주문력(지능·의지) · 마법진 룬 시전(C안) · 화상/보호막 · 오망성 「비전 붕괴」
날짜: 2026-12-14

## 한 일

- **다섯 번째 직업 「마법사」 및 전용 초상화 (`public/assets/portraits/mage.webp`, `src/render/portraitImages.ts`, `src/render/portrait.ts`, `src/sim/data.ts`, `src/profile.ts`):**
  - `PLAYABLE_CLASSES`·`CLASS_IDS`에 `mage`(지능 23 · 의지 20 · 탐지력 16 · 재주 14 · 민첩 13 · 활력 10 · 힘 9, 합 105 · 회피 5%)를 정식 등록했다.
  - 다크 판타지 손그림 마법사 초상화(`public/assets/portraits/mage.webp`, 512×512 WebP, 우측 하단 표시 제거)와 로딩 실패 시 24×24 도트 폴백(`mageBase()`)을 연결해 로비·전투·던전 원형 토큰에 일괄 적용했다.
  - `src/profile.ts`에 `supplyReady.mage: true`를 추가하고 기존 v0.34 저장본을 불러올 때 `supplyReady`에 없는 직업은 장비가 비어 있으면 `true`로 보정하도록 하위 호환을 유지했다.
- **주문력(지능·의지) 커브 · 마법 무기/스킬/퍽 · 화상 & 마력 보호막 (`src/sim/stats.ts`, `src/sim/inventory.ts`, `src/sim/items.ts`, `src/sim/perks.ts`, `src/sim/types.ts`, `src/sim/combat.ts`, `src/duel.ts`, `src/render/inventory.ts`):**
  - `CURVES.magicPower`(지능 주 주문력)와 `CURVES.wilMagicPower`(의지 보조 주문력)를 `Derived.magicPowerPct`로 연결해 마법 무기·마법 스킬·장비 스탯 창·결투장 고스트(`src/duel.ts`)에 반영했다.
  - 천 방어구 전용 규칙(`LEATHER` 직업 제한 적용), 마법 무기 5종(`참나무 지팡이`·`비전 마도서`·`수정 지팡이`·`비전 마법봉`·`고대 마도서`), 무기 스킬 3종(`비전 폭발`·`마력 파동`·`연쇄 번개`), 직업 스킬 5종(`화염구`·`서리 고리`·`마력 보호막`·`낙뢰`·`운석 낙하`), 특수 효과 퍽 10종(`룬 각인`·`마력 장막`·`원소 공명`·`마력 회류`·`고대의 통찰`·`비전 관통`·`비전 역류`·`점멸 탈출`·`비전 붕괴 강화`·`대마법사의 유산`)을 추가했다.
  - 신규 지속 피해 `화상(burn)`(초당 피해 · 물약 해제 대상 포함)과 `마력 보호막(Hero.shield)`(전투 중 받는 피해 우선 흡수 · 전투 종료 시 초기화 · 초상화 체력바 상단 청옥 바 표시)을 구현했다.
  - `src/sim/types.ts`의 `HeroAction` 유니온에 v0.34에서 추가된 `'approach' | 'retreatStep'` 멤버가 누락되지 않도록 유지·검증했다.
- **C안 하이브리드 마법진 룬 시전 & 그로기 「비전 붕괴」 (`src/render/spellCircle.ts`, `src/render/combat.ts`, `src/render/slash.ts`, `src/main.ts`):**
  - 마법사가 마법 무기를 들고 행동 게이지가 100% 차면(방어 판정 중 제외) 화면 중앙에 반투명 마법진이 열리며, 하단 4개 행동 버튼에 룬 기호(`─` 비전탄 · `△` 직업 1 · `Z` 무기 · `○` 직업 2)를 표시한다.
  - **초보자 가이드 모드:** 하단 버튼 1탭 시 마법진 위에 해당 룬 점선과 안내 불빛이 나타나고, 따라 그리면 정확도에 따라 **70% / 100% / 135%** 위력으로 시전된다(완벽 시전 시 방어 무시).
  - **숙련자 자유 그리기 & 빠른 시전:** 버튼을 누르지 않고 마법진 안에 바로 4종 룬을 그려 시전할 수 있으며, 같은 버튼 2회 탭 또는 PC 단축키(`Q`/`W`/`E`/`F`)로 **85% 즉시 시전**도 병행된다.
  - **그로기 피니시 「비전 붕괴」:** 선두 그로기 시 황금 마법진에 오망성(`☆`) 가이드가 표시되며, 별을 그리거나(클릭·`Space` 폴백 지원) 시전하면 `160%~335%` + 그로기 시간 비례 마법 피해와 전용 오망성 폭발 이펙트(`spawnMageSpell`)가 발동한다.

## 파일 목록

- 새 파일: public/assets/portraits/mage.webp
- 새 파일: src/render/spellCircle.ts
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/duel.ts
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/profile.ts
- 수정: src/render/combat.ts
- 수정: src/render/inventory.ts
- 수정: src/render/portrait.ts
- 수정: src/render/portraitImages.ts
- 수정: src/render/slash.ts
- 수정: src/sim/combat.ts
- 수정: src/sim/constants.ts
- 수정: src/sim/data.ts
- 수정: src/sim/inventory.ts
- 수정: src/sim/items.ts
- 수정: src/sim/perks.ts
- 수정: src/sim/stats.ts
- 수정: src/sim/types.ts
- 수정: 기획서.md
- 삭제: 없음

## 눌러 보는 법

- **마법사 선택 · 초상화 · 보급품 · 천 장비 제한:** 로비 `직업·퍽·스킬` 탭에서 `마법사`를 고르고 초상화·스킬 5종·퍽 10종·지능/의지 주문력 설명을 확인한 뒤, 로비 홈 `기본 보급품 수령`으로 `참나무 지팡이`·`비전 마도서`·천 기본 장비를 받아 입장한다(가죽·판금 방어구는 마법사 착용 불가 확인).
- **C안 마법진 룬 시전 (3가지 입력 방식):** 전투에서 행동 게이지가 100% 차면 ① 하단 버튼 1탭 후 점선을 따라 그려 100~135% 시전, ② 버튼 없이 마법진 안에 `─`/`△`/`Z`/`○` 자유 그리기로 즉시 인식 시전, ③ 같은 버튼 재탭 또는 `Q`/`W`/`E`/`F`로 85% 빠른 시전을 PC와 `?ui=mobile`에서 모두 확인한다.
- **화상 · 마력 보호막 · 그로기 「비전 붕괴」:** `화염구`/`운석 낙하`로 화상 칩과 초당 피해를, `마력 보호막` 스킬 또는 `마력 장막` 퍽으로 초상화 상단 청옥 보호막 바와 피해 흡수를, 몬스터 그로기 시 오망성(`☆`) 그리기(또는 클릭/`Space`)로 「비전 붕괴」 연출과 피해를 확인한다.

## 확인한 것 / 못 확인한 것

- 확인:
  - **4장 규칙 확인 결과:**
    - `src/sim/` 결정론: DOM·`Math.random`·`Date`·`Math.exp`/`pow` 미사용, 기존 `rng`·`lootRng` 호출 순서 유지. 마법진 룬 인식과 정확도 계산은 클라이언트(`src/render/spellCircle.ts`)에서 수행하고 `Cmd.act.runeScore` 정수만 `sim`에 전달한다.
    - 파티 동기화(`Cmd.act.runeScore?` · `Hero.shield?` · `CombatFx.magic`/`runeGrade`/`runeShape`/`'mageCollapse'`): 모두 선택 필드/유니온 확장으로 하위 호환 유지.
    - 저장 호환(`src/profile.ts`): 저장 키(`dungeonturn.profile.v1`)·`version: 3` 유지. 기존 v0.34 저장본에 `supplyReady.mage`가 없을 때 `loadouts.mage`가 비어 있으면 `true`로 보정.
    - 번들·Firebase·그리기: Firebase 동적 import 유지, 신규 `spellCircle.ts` 내 `shadowBlur` 0건(다중 레이어 광채로 구현), `spellCircleGeom()` 그리기와 포인터 판정이 동일 함수 공유.
  - **정적 검사 및 타입 점검 보완:** 새 파일 2개 + 수정 파일 20개 + `handoff/neon-014.md` 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·WebP 규격(512×512 RGB), `.ts` 18개 파일 괄호/문자열/템플릿 짝·export/import 심볼 정합성·미사용 import 점검 완료. `src/sim/types.ts`의 `HeroAction` 유니온(`'approach' | 'retreatStep'` 포함)과 `Cmd.act`(`aimScore?`, `runeScore?`), `Hero.shield?`, `Encounter.pauseTicks?`, `CombatFx` 확장 필드 전부 반영 확인.
- 못 확인:
  - 이 환경에 Node.js/TypeScript가 없어 `npm run typecheck`, `npm run build`, `node scripts/check-diff.mjs` 및 실제 브라우저·모바일·파티 플레이 동작은 미확인 (GitHub Actions 자동 점검 예정).

## ⚠ 위험 변경

- **저장 형태(`src/profile.ts`):** `dungeonturn.profile.v1`·`version: 3` 유지. `emptyProfile()`에 `supplyReady.mage: true` 추가 및 `migrate()`에서 미존재 직업 키를 구 저장본 호환 보정.
- **파티 동기화(`Cmd`·`Hero`·`CombatFx`):** `Cmd.act`에 선택 필드 `runeScore?: number`, `Hero`에 선택 필드 `shield?: number`, `CombatFx`에 `magic?`/`runeGrade?`/`runeShape?`/`'mageCollapse'` 추가.
- **`firestore.rules` / 난수 순서 / 외부 의존성:** 변경 없음.

## 문서에 반영한 것

- `src/patchNotes.ts`: 맨 위에 `v0.35` (2026-12-14) 항목 추가 (`VERSION = '0.35'`).
- `기획서.md`: 3번째 줄 머리말(`v0.43`) 및 10장 진행 상황(`4.35단계`) 반영.
- `README.md`: `구현된 것` 맨 위 `4.35단계 (v0.35)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.35` 추가 (`18e13e2` 기준 본문 전체 보존).
