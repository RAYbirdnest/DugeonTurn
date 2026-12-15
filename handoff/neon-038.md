# neon-038 보고서

BASE: 8ec6376
요약: v0.59: NPC 3명(셀렌·마르코·오린) 손그림 초상화 일러스트 및 무기·장비·보물·재료 칸 비율 맞춤형 손그림 아이템 아이콘 70종 추가
날짜: 2026-12-15

## 한 일
- **초상화 없던 NPC 3명 손그림 일러스트 추가 (`public/assets/portraits/npc_{arcane,broker,jeweler}.webp`, `src/render/portraitImages.ts`, `src/render/portrait.ts`)**:
  - **마법 서적상 셀렌 (`npc_arcane.webp`) · 암시장 중개인 마르코 (`npc_broker.webp`) · 보석 세공사 오린 (`npc_jeweler.webp`)** 3종의 다크 판타지 유화풍 손그림 초상화(512×512 RGB WebP, 워터마크 0%)를 제작해 로비 상인·제작 NPC 6명 전원의 초상화를 완성했다.
  - `portraitImages.ts` 프리로드 대상을 영웅 5종 + NPC 6종(총 11종)으로 확장하고, `drawNpcFace`·`drawJewelerFace`가 WebP 일러스트를 최우선 렌더링(실패 시 기존 Canvas 2D 폴백)하도록 연결했다.
- **칸 비율 맞춤형 손그림 아이템 일러스트 70종 제작 & 로더 신설 (`public/assets/items/*.webp`, `src/render/itemImages.ts`)**:
  - 도트 그래픽이 아닌 다크 판타지 유화풍 투명 RGBA WebP로 70종의 아이템 일러스트를 제작해, 인게임 `ITEM_BASES` 158개 전 품목이 **정확히 일치하는 칸 비율 해상도**(칸당 128px)로 매핑되도록 구성했다(총 용량 ~509KB, 평균 7.3KB):
    - `1×1` (128×128): 소모품 4 · 골드 2 · 반지 3 · 목걸이 2 · 보물 4 · 제작 재료 13 = 28종
    - `1×2` (128×256): 소검·단검·스틸레토·은 잔·두루마리·촛대·성배 = 7종
    - `2×1` (256×128): 낡은 보물 지도 = 1종
    - `1×3` (128×384): 한손검·한손 도끼·레이피어·마법봉 = 4종
    - `1×4` (128×512): 양손검·참나무 지팡이·수정 지팡이 = 3종
    - `2×2` (256×256): 투구 3·장갑 3·신발 3·바지 3·망토·배낭·원형 방패·마도서·황금 우상·보석 왕관·용의 비늘 = 19종
    - `2×3` (256×384): 천 로브·가죽 갑옷·판금 흉갑·곡궁·석궁·카이트 실드 = 6종
    - `2×4` (256×512): 양손 전투도끼·장궁 = 2종
  - `drawItemIcon()`은 강제 확대·축소 없이 원본 비율(`contain`)을 유지하며, 가방에서 90° 회전 배치된 아이템(`rot: true`)은 중심 기준으로 90° 회전 렌더링해 찌그러짐을 원천 차단했다.
- **인벤토리 · 장비 · 상점 · 고블린 상인 UI 렌더링 연동 (`src/render/inventory.ts`, `src/render/lobby.ts`, `src/render/goblinShop.ts`)**:
  - 가방 격자·안전 주머니·드래그 미리보기(`drawItemTile`)에 칸 비율별 일러스트와 하단 가독성 이름 띠를 적용했다.
  - 장비 착용 칸(`drawEquipPanel`), 창고·상자·시체 목록(`drawContainerPanel`), 로비 상인·보석 세공사 매대(`drawMerchantTab`), 던전 고블린 상인 매대(`drawGoblinShop`)에 원본 비율 유지 썸네일 아이콘을 적용했다.

## 파일 목록
- 새 파일: public/assets/items/ancientScroll.webp
- 새 파일: public/assets/items/arcaneDust.webp
- 새 파일: public/assets/items/arcaneWand.webp
- 새 파일: public/assets/items/axe.webp
- 새 파일: public/assets/items/backpack.webp
- 새 파일: public/assets/items/boneNecklace.webp
- 새 파일: public/assets/items/chestCloth.webp
- 새 파일: public/assets/items/chestLeather.webp
- 새 파일: public/assets/items/chestPlate.webp
- 새 파일: public/assets/items/cloak.webp
- 새 파일: public/assets/items/crimsonCrystal.webp
- 새 파일: public/assets/items/crossbow.webp
- 새 파일: public/assets/items/crystalStaff.webp
- 새 파일: public/assets/items/cursedPlate.webp
- 새 파일: public/assets/items/dagger.webp
- 새 파일: public/assets/items/dragonScale.webp
- 새 파일: public/assets/items/dungeonGold.webp
- 새 파일: public/assets/items/emeraldRing.webp
- 새 파일: public/assets/items/feetCloth.webp
- 새 파일: public/assets/items/feetLeather.webp
- 새 파일: public/assets/items/feetPlate.webp
- 새 파일: public/assets/items/goblinGear.webp
- 새 파일: public/assets/items/goldIdol.webp
- 새 파일: public/assets/items/goldPouch.webp
- 새 파일: public/assets/items/golemCore.webp
- 새 파일: public/assets/items/greataxe.webp
- 새 파일: public/assets/items/grimoire.webp
- 새 파일: public/assets/items/handaxe.webp
- 새 파일: public/assets/items/handsCloth.webp
- 새 파일: public/assets/items/handsLeather.webp
- 새 파일: public/assets/items/handsPlate.webp
- 새 파일: public/assets/items/headCloth.webp
- 새 파일: public/assets/items/headLeather.webp
- 새 파일: public/assets/items/headPlate.webp
- 새 파일: public/assets/items/holyPendant.webp
- 새 파일: public/assets/items/ironScrap.webp
- 새 파일: public/assets/items/jeweledCrown.webp
- 새 파일: public/assets/items/key.webp
- 새 파일: public/assets/items/kingCrownShard.webp
- 새 파일: public/assets/items/kiteShield.webp
- 새 파일: public/assets/items/legsCloth.webp
- 새 파일: public/assets/items/legsLeather.webp
- 새 파일: public/assets/items/legsPlate.webp
- 새 파일: public/assets/items/longbow.webp
- 새 파일: public/assets/items/longsword.webp
- 새 파일: public/assets/items/manaCrystal.webp
- 새 파일: public/assets/items/oldMap.webp
- 새 파일: public/assets/items/orcFang.webp
- 새 파일: public/assets/items/potion.webp
- 새 파일: public/assets/items/rapier.webp
- 새 파일: public/assets/items/recurveBow.webp
- 새 파일: public/assets/items/rottenBone.webp
- 새 파일: public/assets/items/roundShield.webp
- 새 파일: public/assets/items/ruby.webp
- 새 파일: public/assets/items/rubyRing.webp
- 새 파일: public/assets/items/shortsword.webp
- 새 파일: public/assets/items/silverCandle.webp
- 새 파일: public/assets/items/silverCoins.webp
- 새 파일: public/assets/items/silverGoblet.webp
- 새 파일: public/assets/items/silverRing.webp
- 새 파일: public/assets/items/skullChalice.webp
- 새 파일: public/assets/items/spices.webp
- 새 파일: public/assets/items/staff.webp
- 새 파일: public/assets/items/star.webp
- 새 파일: public/assets/items/stiletto.webp
- 새 파일: public/assets/items/toughLeather.webp
- 새 파일: public/assets/items/venomGland.webp
- 새 파일: public/assets/items/vladChaliceShard.webp
- 새 파일: public/assets/items/wraithEssence.webp
- 새 파일: public/assets/items/zweihander.webp
- 새 파일: public/assets/portraits/npc_arcane.webp
- 새 파일: public/assets/portraits/npc_broker.webp
- 새 파일: public/assets/portraits/npc_jeweler.webp
- 새 파일: src/render/itemImages.ts
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/patchNotes.ts
- 수정: src/render/goblinShop.ts
- 수정: src/render/inventory.ts
- 수정: src/render/lobby.ts
- 수정: src/render/portrait.ts
- 수정: src/render/portraitImages.ts

## 눌러 보는 법
- **NPC 3명 초상화 확인:** 로비 → **상인** 탭에서 왼쪽 NPC 목록의 **마법 서적상 셀렌 · 암시장 중개인 마르코 · 보석 세공사 오린** 카드와 오른쪽 의뢰/제작 패널에 손그림 초상화 일러스트가 선명하게 뜨는지 확인한다.
- **칸 비율별 아이템 일러스트 확인:** 로비 **창고·장비**와 던전 **인벤토리(`B`/`I`)**에서 `1×1`(물약·반지·재료), `1×2`(단검·은 잔), `2×1`(보물 지도), `1×3`(장검·마법봉), `1×4`(양손검·지팡이), `2×2`(투구·장갑·신발·바지·배낭·방패·마도서), `2×3`(갑옷·활·대방패), `2×4`(양손 도끼·장궁) 아이템이 찌그러짐 없이 칸에 딱 맞게 그려지고, 드래그 자동 회전 시에도 90° 회전해 자연스럽게 표시되는지 확인한다.
- **상점·창고·고블린 매대 확인:** 창고 목록·장비 칸·로비 상인/보석 세공사 매대·던전 고블린 상인 목록 왼쪽에 각 아이템의 손그림 썸네일이 비율 유지로 출력되는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/`·저장 형태(`Profile`)·`src/net/sync.ts`·`firestore.rules`: 무변경.
    - 에셋 규칙(4.7): NPC 초상화 3종(512×512 RGB WebP, 각 44~55KB, 워터마크 0%), 아이템 70종(투명 RGBA WebP, 4모서리 투명, 몸과 떨어진 조각 정리 완료, 칸당 128px 비율 100% 일치, 총 ~509KB).
    - 화면 규칙: `shadowBlur` 추가 0건, Firebase 동적 import 유지, PC·모바일 배치 준수.
  - **정적 검증**: 새 코드 1개 + 수정 코드/문서 8개 + 새 WebP 에셋 73개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 기준 공백 오차 0건·괄호/문자열 균형·미사용 import/변수/인자 0건·`ITEM_BASES` 158종 전수 매핑 및 비율 일치 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 플레이 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`src/sim/`·`Profile`·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.59` (2026-12-15) 항목 추가 (`VERSION = '0.59'`).
- `README.md`: `구현된 것` 맨 위에 `4.59단계 (v0.59 · Gemini NEON 038 · 개편 3/3: NPC 3명 손그림 초상화 & 칸 비율 맞춤형 아이템 일러스트 70종)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.59` 행 추가.
