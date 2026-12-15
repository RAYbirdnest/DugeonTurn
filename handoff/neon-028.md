# neon-028 보고서

BASE: 18c97d5
요약: v0.49: 직접 QA 반영(2/5) — 장비 등급별 고유 스탯 · 활 3계열(단궁/곡궁/장궁) 및 행동 속도 · 레인저 활 필수 장착 · 레인저 리듬게임 삭제(약점 표적 요격)
날짜: 2026-12-15

## 한 일
- **QA 3-1 — 장비·장신구·무기별 등급 비례 고유 스탯 (`src/sim/items.ts`, `src/sim/inventory.ts`)**:
  - 추가 랜덤 옵션과 별개로 모든 방어구·망토·반지·목걸이·무기에 고유 스탯(`INNATE_STAT_BY_BASE`, `itemInnateStat`)을 부여했다(예: 천 바지→민첩, 판금 흉갑→활력, 마법사 모자→지능, 반지·목걸이별 특화 스탯).
  - 장비 등급(`plain` +0 ~ `artifact` +6)이 오를수록 고유 스탯 수치가 함께 상승하며, `recomputeHero`에 자동 합산되고 아이템 상세 정보에 `고유 스탯 · ○○ +N`으로 별도 표시된다(저장 스키마 변경 없이 기존 보유 장비 즉시 적용).
- **QA 10-1 — 활 3계열 다양화 & 무기별 행동 속도 (`src/sim/data.ts`, `src/sim/items.ts`, `src/sim/combat.ts`)**:
  - `WeaponDef.speedPct`를 도입해 `heroTurn()`에서 현재 손에 든 무기의 행동 속도가 실시간 반영되도록 했다(스왑 시 즉시 속도 변화).
  - **단궁(`shortbow`)**: 낮은 피해(11) · 빠른 행동 속도(`+18%`)
  - **곡궁(`recurveBow`, 신규)**: 보통 피해(14) · 보통 행동 속도(`0%`) · 전용 무기 스킬 **「곡사 화살」**(`curvedShot`, 165% 물리 피해 · 후위 관통 35%)
  - **장궁(`longbow`)**: 높은 피해(19) · 느린 행동 속도(`-15%`)
  - 상인·드랍 테이블·고블린 상인에 신규 곡궁이 자동 포함되며, 아이템 상세 줄에 무기 속도(`속도 +18%`/`속도 보통`/`속도 -15%`)가 표시된다.
- **QA 10 — 레인저 활 필수 장착 규칙 (`src/sim/data.ts`, `src/sim/inventory.ts`, `src/sim/combat.ts`, `src/render/inventory.ts`, `src/render/combat.ts`, `src/main.ts`)**:
  - `isBowWeapon`/`hasEquippedBow`/`rangerMissingBow`를 추가했다. 레인저가 주무기·보조무기 어디에도 활(단궁·곡궁·장궁)을 장착하지 않으면 솔로·파티 던전(방장 입장·게스트 준비/입장) 입장이 차단된다(추후 `neon-029` 훈련장도 동일 검증 공유).
  - 던전 안에서 레인저가 활을 해제하거나 근접 무기만으로 교체하면 전투 중 공격·직업 스킬·무기 스킬·조준 사격·그로기 피니시가 모두 잠기고 경고 배너가 표시되며, 가방에서 활을 다시 장착하면 즉시 해제된다.
- **QA 12 — 레인저 리듬게임 완전 삭제 & 순수 패턴 수행 「약점 표적 요격」 (`src/render/rangerDefense.ts`, `src/render/combat.ts`, `src/main.ts`)**:
  - 레인저는 주/보조 무기와 무관하게(`isRangerPatternDefense`) 하단 리듬 노트 레인·박자 타이밍·저스트 스텝을 완전히 제거했다.
  - 적이 패턴을 시전하면 중앙 전술 조준 오버레이에 약점 표적(1~4개, 연속 공격은 `1→2→3…` 순차, 스왑은 파란 `⇄` 표적 또는 `R` 키)이 나타나며, **타이밍 압박 없이 제한 시간 안에 표적을 모두 클릭·터치로 쏴 맞히면 즉시 `Perfect`(피해 0 + 반격)**가 발동한다(미완파 시 명중 비율에 따라 `Great`/`Good`/`Miss`). 마법사는 `neon-027`의 고속 위험 구역 회피를 유지한다.

## 파일 목록
- 새 파일: src/render/rangerDefense.ts
- 수정: src/sim/data.ts
- 수정: src/sim/items.ts
- 수정: src/sim/inventory.ts
- 수정: src/sim/combat.ts
- 수정: src/render/inventory.ts
- 수정: src/render/combat.ts
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: README.md
- 수정: GEMINI.md
- 삭제: 없음

## 눌러 보는 법
- **고유 스탯 확인 (QA 3-1):** 로비 `창고·장비`에서 천 바지·판금 갑옷·반지·목걸이·무기를 눌러 `고유 스탯 · ○○ +N` 줄이 추가 옵션과 별도로 표시되고, 등급이 높은 장비일수록 수치가 높으며 장착 시 스탯창에 합산되는지 확인한다.
- **활 3계열 & 속도 체감 (QA 10-1):** 단궁(11 · 속도 +18%)·곡궁(14 · 속도 보통 · 곡사 화살)·장궁(19 · 속도 -15%)을 교체하며 전투 행동 게이지 충전 속도 차이를 확인한다.
- **레인저 활 필수 장착 (QA 10):** 레인저에서 활을 해제하거나 단검·숏소드만 낀 채 던전 입장을 누르면 차단 토스트가 뜨는지 확인하고, 던전 안에서 활을 해제한 뒤 전투에 들어가 공격·스킬이 잠기고 활 재장착 시 풀리는지 확인한다.
- **레인저 표적 요격 (QA 12):** 레인저 전투 시 하단 리듬 레인이 전혀 보이지 않고, 적 스킬마다 약점 표적(단발 2~3개 · 연속 공격 번호순 · 스왑 파란 ⇄/R)을 시간 안에 클릭·터치해 모두 맞히면 즉시 완벽 요격 반격이 터지는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` 순수성: DOM·`Math.random`·`Date`·`Math.exp`/`pow` 미사용, 난수 호출 순서 유지, 모듈 순환 참조 0건.
    - 저장 형태(`Profile`)·`src/net/sync.ts`·`firestore.rules`: 무변경(고유 스탯은 `ItemBase` + `rarity`에서 결정적 계산되어 기존 저장본 100% 호환).
    - `shadowBlur` 신규 추가 0건, Firebase 동적 import 유지, PC·모바일 배치 및 그리기/판정 좌표 공유(`rangerInterceptArena`·`targetGeom`) 준수.
  - **정적 검증**: 새 파일 1개 + 수정 파일 10개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·괄호/문자열/템플릿 균형·전체 저장소 import/export 심볼 일치·미사용 import/함수/변수 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 플레이 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- **레인저 활 필수 장착 & 무기 해제 허용 (`src/sim/inventory.ts`, `src/sim/combat.ts`, `src/render/inventory.ts`, `src/main.ts`)**: 레인저(및 로비)에서 무기 슬롯 해제를 허용하고, 레인저가 활 미장착 시 던전 입장·전투 공격/스킬을 차단한다. 저장 형태(`Profile`)·파티 동기화·`firestore.rules`·난수 순서·외부 의존성 변경 없음.

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.49` (2026-12-15) 항목 추가 (`VERSION = '0.49'`).
- `README.md`: `구현된 것` 맨 위에 `4.49단계 (v0.49 · Gemini NEON 028 · 직접 QA 2/5)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.49` 행 추가.
