# neon-061 보고서

BASE: 45db536
요약: v0.82: 3번째 던전 테마 「🔥 불타는 심연 (지옥)」 2/2 완성 — 말로크 보스 기믹·4상태 포즈 · 용암 균열 기믹 · 지옥 재료·대장간 연계
날짜: 2026-12-17

## 한 일
- **지옥군주 말로크 정식 보스전 기믹 & 2인 협동 레이드 편입 (`src/sim/boss.ts`, `src/sim/types.ts`, `src/sim/combat.ts`, `src/render/combat.ts`)**:
  - `isRealBoss`에 `'lordMalok'`을 편입해 2인 협동 레이드(체력·무력화·부위 공유 · 어그로 교대 · 개인 보상 분리)와 보스 전용 기믹 UI(`drawBossGimmickBar`)를 연결했다.
  - 파괴 부위 「흑요석 화염 갑각」(120 HP · 유지 시 피해 -25% · 스왑 패링/무력화/투척/시전 끊기로 파괴 시 과열 취약 +30% 5초 + 그로기), 화상 시 가속되는 「업화 게이지」(0~100 · 기본 공격/스킬 피격 시 누적 · Perfect -14 · 100 도달 시 8초 업화 폭주 + 발밑 용암 균열), HP 50% 이하 2페이즈 「심연 업화 대폭발」(5연타 `hellEruption` · 파훼 시 갑각 -45/과열 취약/업화 -30 · 마법사 궤도 회전 안내 분기)과 주기적 용암 분출을 구현했다.
  - 불타는 심연 전투 배경 캐시(`combatBgCache` 테마 분기)에 붉은 용암 화광·흑요석 분위기를 적용하고, 거리 트랙·상태 문구에 용암 균열 경고를 연동했다.
- **지옥군주 말로크 4상태 포즈 일러스트 완성 (`public/assets/monsters/lordMalok_{attack,hurt,dead}.webp`, `src/render/monsterImages.ts`)**:
  - 512×512 투명 RGBA WebP 3종(`lordMalok_attack` 43.4 KB · `lordMalok_hurt` 45.0 KB · `lordMalok_dead` 40.4 KB, 전부 단일 연결 요소 · 부유 조각 0 · 네 모서리 투명 · 마젠타 0px · AI 표시 0)을 추가하고 `POSE_KINDS.lordMalok = true`에 연결했다.
- **불타는 심연 탐험 「용암 균열」 환경 기믹 (`src/sim/sim.ts`, `src/render/render.ts`)**:
  - 좌표 해시 기반 완전 결정론 함수 `isInfernoLavaTile`(난수 미사용 · 시작 방·탈출구·상자·이벤트·고블린 상인 칸 제외)과 `applyInfernoLavaHazard`(진입 시 및 체류 2초마다 열기 피해 3% + 화상)를 추가하고, 탐험 화면에 맥박치는 붉은-주황 용암 균열 타일 시각 효과를 적용했다.
- **불타는 심연 전용 재료 2종 & 대장간 연계 (`public/assets/items/{infernoEmber,malokHeart}.webp`, `src/sim/items.ts`, `src/sim/forge.ts`, `src/sim/data.ts`, `src/render/itemImages.ts`, `src/render/hideout.ts`, `src/render/adminUi.ts`, `src/main.ts`)**:
  - 128×128 투명 RGBA WebP 아이콘과 함께 지옥 재료 2종(일반·네임드 드랍 「심연의 불씨」 `infernoEmber` 5.2 KB · 말로크 확정 드랍 「말로크의 용암 심장」 `malokHeart` 4.3 KB, 총 15종)을 추가하고 `MONSTER_MATERIAL`·`BOSS_MATERIAL_IDS`에 반영했다.
  - 대장간 `+3` 특성 각인 「업화 각인」(피해 +5% · 치명타 피해 +10%, 총 8종)과 모루 Lv 4 해금 지옥군주 테마 제작 3종(「심연군주의 화염 대검」 · 「말로크의 업화 지팡이」 · 「흑요석 용암 흉갑」, 총 11종)을 추가하고 대장간 탭 배지·운영자 테스트 콘솔 문구를 동적/최신 개수로 맞췄다.

## 파일 목록
- 새 파일: public/assets/items/infernoEmber.webp
- 새 파일: public/assets/items/malokHeart.webp
- 새 파일: public/assets/monsters/lordMalok_attack.webp
- 새 파일: public/assets/monsters/lordMalok_dead.webp
- 새 파일: public/assets/monsters/lordMalok_hurt.webp
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/render/adminUi.ts
- 수정: src/render/combat.ts
- 수정: src/render/hideout.ts
- 수정: src/render/itemImages.ts
- 수정: src/render/monsterImages.ts
- 수정: src/render/render.ts
- 수정: src/sim/boss.ts
- 수정: src/sim/combat.ts
- 수정: src/sim/data.ts
- 수정: src/sim/forge.ts
- 수정: src/sim/items.ts
- 수정: src/sim/sim.ts
- 수정: src/sim/types.ts

## 눌러 보는 법
- 로비 홈에서 **`🔥 불타는 심연`**을 선택해 입장한 뒤, 탐험 맵의 붉게 맥박치는 용암 균열 타일을 밟아 열기 피해·화상 발동 및 시작 방/상자/탈출구 안전 제외를 확인한다.
- 보스방에서 **지옥군주 말로크**와 전투해 불타는 심연 전투 배경, 4상태 포즈(`idle`/`attack`/`hurt`/`dead`), 「흑요석 화염 갑각」 파괴, 「업화 게이지」 폭주·용암 균열, HP 50% 이하 2페이즈 「심연 업화 대폭발」(5연타)을 PC와 `?ui=mobile`에서 확인한다.
- 지옥 몬스터/말로크 처치 후 「심연의 불씨」·「말로크의 용암 심장」 드랍과 은신처 → 재료 현황판(15종) · 🔨 대장간(+3 「업화 각인」 8종 / 모루 Lv 4 보스 제작 11종)을 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` 결정론: DOM·`Math.random`·`Date`·`Math.exp`/`pow` 미사용, `isInfernoLavaTile`은 순수 좌표 해시로 난수 스트림 무변경.
    - 저장 호환(`src/profile.ts`): `dungeonturn.profile.v1` / `version: 3` 무변경.
    - `src/net/sync.ts` · `firestore.rules`: 무변경.
    - 에셋 검증: 말로크 포즈 3종(512×512 RGBA WebP · 40.4~45.0 KB)과 지옥 재료 2종(128×128 RGBA WebP · 4.3~5.2 KB) 전부 단일 연결 요소(CC=1, `lordMalok_hurt` 부유 23px 정리 포함)·네 모서리 투명(`alpha=0`)·마젠타 잔여 0px·우하단 AI 표시 0 확인.
    - `shadowBlur` 추가 0건, 그리기/판정 쌍 유지(`hideout.ts` 동적 `FORGE_CRAFT_RECIPES.length` / `INFUSION_IDS.length`), Firebase 동적 import 유지.
  - **정적 검증**: 수정 파일 17개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 동일 기준 전 파일 통과(실패 0 / 주의 0)·`import`/`export` 및 미사용 import 0건·`WeaponId`/`WEAPONS`(32)·`InfusionId`/`INFUSIONS`(8)·`FORGE_CRAFT_RECIPES`(11)·`ItemIconKey`/`BASE_TO_ICON`·`POSE_KINDS`(4)·`MONSTER_MATERIAL`(30) 교차 참조 0건·TS 괄호 균형 0건 오류·`neon-061.zip` MUSE.md 2장 규칙 전항목 통과 확인.
  - **교차 검수 보완**: `src/sim/combat.ts` 일반 공격 피격 시 `onMalokDealDamage` 누락 수정, `src/render/combat.ts` `hellEruption` 마법사 안내 문구 분기 보완, `lordMalok_hurt.webp` 부유 픽셀 3개(23px) 제거.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 플레이 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`Profile` 저장 형태·`src/net/sync.ts`·`firestore.rules`·난수 호출 순서·외부 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.82` (2026-12-17) 항목 추가 (`VERSION = '0.82'`).
- `README.md`: `구현된 것` 맨 위에 `4.82단계 (v0.82 · Gemini NEON 061 · 3번째 던전 테마 「🔥 불타는 심연 (지옥)」 2/2 완성)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.82` 행 추가.
