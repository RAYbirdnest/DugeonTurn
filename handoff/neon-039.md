# neon-039 보고서

BASE: 1863ecb
요약: v0.60: 상세창 대형 아이템 아이콘 · 유물 12종 고유 손그림 일러스트 · 마법사 가죽 착용 & 신규 지팡이/완드 4종 + 마법사 유물 2종
날짜: 2026-12-15

## 한 일
- **상세창 대형 아이템 아이콘 추가 (`src/render/inventory.ts`, `src/render/lobby.ts`)**:
  - 창고·가방·장비(`drawDetail`, PC 패널 및 모바일 팝업 모두)와 로비 상인·보석 세공사 상세 패널 왼쪽에 등급 오라·테두리가 들어간 대형 손그림 아이템 아이콘 쇼케이스 프레임을 추가했다(원본 비율 `contain` 유지).
- **전용 유물 12종 고유 손그림 일러스트 제작 및 적용 (`public/assets/items/art_*.webp`, `src/render/itemImages.ts`, `inventory.ts`, `lobby.ts`, `goblinShop.ts`)**:
  - 기존 10종 + 신규 마법사 유물 2종 = **총 12종 유물 전체**에 이름에 걸맞은 전용 손그림 투명 RGBA WebP 일러스트를 제작했다(칸 비율 `1×1`~`2×4`, 칸당 128px, 4모서리 투명, 워터마크 0%).
  - `itemIconKey(baseId, artifactId)`가 `item.artifactId`를 최우선 조회해 가방·장비·창고·상세창·상점·고블린 매대 어디서든 유물 고유 외형으로 표시되도록 연결했다.
- **마법사 가죽 착용 개방 & 신규 마법 지팡이·완드 4종 추가 (`src/sim/items.ts`, `src/sim/data.ts`, `public/assets/items/{emberWand,frostWand,runicStaff,archmageStaff}.webp`)**:
  - `LEATHER` 착용 가능 직업에 `'mage'`를 추가해 레인저와 마법사 모두 천·가죽 방어구 전체를 입을 수 있도록 개방했다.
  - 신규 마법 무기 4종과 전용 손그림 아이콘, 무기 스킬 2종을 추가했다(던전 드랍·마법 서적상 셀렌·대장장이 브론 자동 반영):
    - **화염의 완드 (`emberWand`, `1×2`)**: 마법 피해 12 · 빠른 속도 +15% · 적중 시 화상 · 무기 스킬 「화염 탄환」(2연발 + 화상)
    - **서리 마법봉 (`frostWand`, `1×3`)**: 마법 피해 15 · 속도 +8% · 적중 시 둔화 · 무기 스킬 「서리 창」(방어 관통 + 후위 45% + 둔화)
    - **룬 긴 지팡이 (`runicStaff`, `1×4`)**: 마법 피해 18 · 속도 -8% · 무기 스킬 「비전 폭발」
    - **대현자의 장지팡이 (`archmageStaff`, `1×4`)**: 마법 피해 21 · 속도 -12% · 무기 스킬 「연쇄 번개」
- **마법사 전용 무기 유물 2종 추가 (`src/sim/artifacts.ts`, `src/sim/combat.ts`)**:
  - **태양의 홀 (`solarScepter`, `emberWand` `1×2`)**: 화상 대상 적중 시 추가 화염 폭발(+30%) · 2회 마법 시전마다 행동 게이지 +25%.
  - **영겁의 대지팡이 (`eternalStaff`, `archmageStaff` `1×4`)**: 마법진 완벽 시전 피해 +30% · 마법 시전 시 최대 체력 8% 보호막 생성.

## 파일 목록
- 새 파일: public/assets/items/archmageStaff.webp
- 새 파일: public/assets/items/art_abyssalPlate.webp
- 새 파일: public/assets/items/art_chronosHourglass.webp
- 새 파일: public/assets/items/art_eternalStaff.webp
- 새 파일: public/assets/items/art_executionerGuillotine.webp
- 새 파일: public/assets/items/art_guardianTear.webp
- 새 파일: public/assets/items/art_heartOfGreed.webp
- 새 파일: public/assets/items/art_phoenixAshCloak.webp
- 새 파일: public/assets/items/art_sageCrown.webp
- 새 파일: public/assets/items/art_shadowStriderBoots.webp
- 새 파일: public/assets/items/art_solarScepter.webp
- 새 파일: public/assets/items/art_starlightTome.webp
- 새 파일: public/assets/items/art_stormHunterBow.webp
- 새 파일: public/assets/items/emberWand.webp
- 새 파일: public/assets/items/frostWand.webp
- 새 파일: public/assets/items/runicStaff.webp
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/patchNotes.ts
- 수정: src/render/goblinShop.ts
- 수정: src/render/inventory.ts
- 수정: src/render/itemImages.ts
- 수정: src/render/lobby.ts
- 수정: src/sim/artifacts.ts
- 수정: src/sim/combat.ts
- 수정: src/sim/data.ts
- 수정: src/sim/items.ts

## 눌러 보는 법
- **상세창 대형 아이템 아이콘 확인:** 창고·가방·장비에서 아무 아이템이나 클릭해 상세창 왼쪽에 큰 손그림 아이콘 프레임(등급 광택 포함)이 선명하게 표시되는지 확인하고, 로비 상인·보석 세공사 매대에서도 상세창 대형 아이콘을 확인한다.
- **마법사 가죽 착용 & 신규 지팡이·완드 확인:** 마법사로 전환해 창고/상인의 가죽 방어구를 장착할 수 있는지 확인하고, 마법 서적상 셀렌 매대나 던전에서 **화염의 완드 · 서리 마법봉 · 룬 긴 지팡이 · 대현자의 장지팡이**와 신규 스킬(화염 탄환·서리 창)을 확인한다.
- **유물 12종 고유 일러스트 확인:** 나이트메어 던전이나 유물 보유 시 12종 유물(기존 10종 + **태양의 홀 · 영겁의 대지팡이**)이 일반 장비가 아닌 고유 손그림 외형으로 가방·장비·상세창에 표시되는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` 순수성: DOM·`Math.random`·`Date`·`Math.exp`/`pow` 미사용, 정수 연산(`pct`·`clamp`), 모듈 순환 참조 0건.
    - 저장 형태(`Profile`)·`src/net/sync.ts`·`firestore.rules`: 무변경.
    - 에셋 규칙(4.7): 신규 투명 RGBA WebP 16종(총 ~150KB, 4모서리 투명, 몸과 떨어진 조각 정리 완료, 워터마크 0%, 칸당 128px 비율 100% 일치).
    - 화면 규칙: `shadowBlur` 추가 0건, Firebase 동적 import 유지, PC·모바일 배치 준수.
  - **정적 검증**: 수정 파일 11개 + 새 WebP 에셋 16개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 기준 공백 오차 0건·괄호/문자열/템플릿 균형·미사용 import/변수 0건·162개 아이템 & 12종 유물 아이콘 비율 100% 일치 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 플레이 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`Profile`·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.60` (2026-12-15) 항목 추가 (`VERSION = '0.60'`).
- `README.md`: `구현된 것` 맨 위에 `4.60단계 (v0.60 · Gemini NEON 039 · QA 개편 1/4: 상세창 대형 아이콘 · 유물 12종 고유 일러스트 · 마법사 가죽 & 신규 지팡이/완드·유물)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.60` 행 추가.
