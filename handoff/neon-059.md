# neon-059 보고서

BASE: e4cd23c
요약: v0.80: 3차 렌더링·메모리 최적화(공통 UI 그라디언트·텍스처·WeakMap 캐시) & 거래/재료 아이콘 · 스탯창 보스제작/각인 요약 보완
날짜: 2026-12-17

## 한 일
- **3차 렌더링·메모리 최적화 (`src/render/theme.ts`, `src/render/inventory.ts`, `src/render/lobby.ts`, `src/render/render.ts`, `src/duel.ts`)**:
  - `src/render/theme.ts`: 정수 픽셀 양자화 그라디언트 캐시(`gradV` · `gradH3`, 상한 256/128 · `ctx` 변경 시 초기화)를 도입해 `panel` · `button` · `tabs` · `rowPlate` · `meter` · `divider` · `drawToasts`가 매 프레임 수십~백 개씩 생성하던 `CanvasGradient` GC 할당을 대폭 절감했다.
  - `src/render/inventory.ts`: `drawItemTile`의 아이템별 수직 그라디언트(`gradV`)와 등급별 바닥 빛(`tileGlowTex` 64×64 오프스크린 텍스처 캐시)을 캐시해 가방·장비창 렌더링 부하를 낮췄다.
  - `src/render/lobby.ts` · `src/render/render.ts`: 로비 상단 바 그라디언트(`gradV`), 로비 홈 영웅 발밑 빛(`homeHeroGlowCache` 128×128), 탐험 쓰러짐/저주의 안개 비네트(`downedVigCache`/`fogVigCache` 64×64)를 오프스크린 캐시로 전환했다.
  - `src/duel.ts`: `cardStats()`에 `WeakMap<object, Map<ClassId, CardStats>>` 빠른 경로를 추가해 결투장 화면에서 매 프레임 `JSON.stringify`가 반복되던 병목을 제거했다.
- **누락된 UI 표시 완성 (`src/render/trade.ts`, `src/render/hideout.ts`, `src/render/inventory.ts`)**:
  - **거래 탭 (`src/render/trade.ts`):** 그동안 텍스트만 나오던 경매장 목록(사기·팔기·내 물건), 경매장 상세 패널(좌측 대형 등급 테두리 쇼케이스 아이콘 프레임), 1:1 거래 창고·내 제안·상대 제안 목록 전체에 손그림 아이템 아이콘(`drawItemIcon(..., artifactId)`)과 `반짝이 별` 특성 각인 배지를 추가했다.
  - **은신처 재료 탭 (`src/render/hideout.ts`):** 13종 재료 현황판(`drawMaterialBoard`) 카드 좌측에 손그림 재료 아이콘을 추가해 보유(불투명)/미보유(반투명)를 직관적으로 구분할 수 있게 했다.
  - **스탯창 & 창고 목록 (`src/render/inventory.ts`):** `collectGearOptLines`와 `gearOpts` 요약 카드에 장착 중인 **보스 테마 제작 장비 전용 특성(`[보스 제작]`)**과 **대장간 `+3` 몬스터 재료 특성 각인(`[각인]`)**을 추가하고, 창고/상자 목록에서도 `반짝이 별` 각인 배지를 통일 표시했다.

## 파일 목록
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/duel.ts
- 수정: src/patchNotes.ts
- 수정: src/render/hideout.ts
- 수정: src/render/inventory.ts
- 수정: src/render/lobby.ts
- 수정: src/render/render.ts
- 수정: src/render/theme.ts
- 수정: src/render/trade.ts

## 눌러 보는 법
- **거래 탭 아이콘·쇼케이스 확인:** 로비 → **거래** 탭의 경매장(`사기`/`팔기`/`내 물건`)과 **1:1 거래**에서 각 줄의 손그림 아이템 아이콘, 각인 `반짝이 별` 배지, 우측 상세 패널의 대형 아이템 쇼케이스 프레임이 정상 표시되는지 확인한다.
- **은신처 재료 아이콘 확인:** 로비 → **은신처** → **`재료`** 탭에서 13종 재료 카드 좌측에 손그림 아이콘이 표시되는지 확인한다.
- **스탯창 보스 제작/각인 요약 확인:** 보스 테마 제작 장비나 `+3` 각인 장비를 장착한 뒤 **창고·장비** 탭 하단 스탯창의 특수 옵션 요약 카드에 `보스제작`/`각인` 배지와 호버/탭 상세 툴팁이 표시되는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` · `src/main.ts` · `Profile` 저장 키(`dungeonturn.profile.v1`)/`version: 3` · `src/net/sync.ts` · `firestore.rules`: 무변경.
    - 그리기/판정 쌍 일치(배치 좌표 무변경), `shadowBlur` 추가 0건, Firebase 동적 import 유지 확인.
  - **정적 검증**: 수정 파일 10개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 동일 기준(전체 변경 vs 공백 제외 변경 비율) 전 파일 통과·전체 `import`/`export` 심볼 교차 검증 오류 0건·TS 괄호/문자열/템플릿 균형·동일 블록 중복 선언 0건·미사용 import/매개변수 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 화면 프레임·아이콘 레이아웃 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## 위험 변경
- 없음 (`src/sim/`·`src/main.ts`·`Profile` 저장 형태·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.80` (2026-12-17) 항목 추가 (`VERSION = '0.80'`).
- `README.md`: `구현된 것` 맨 위에 `4.80단계 (v0.80 · Gemini NEON 059 · 3차 렌더링·메모리 최적화 & 거래/재료 아이콘·스탯창 보스제작/각인 요약 보완)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.80` 행 추가.
