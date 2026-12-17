# neon-066 보고서

BASE: fd95aaf
요약: v0.87: QA 개편 5/7 — 연금술 작업대 「공허 주머니」 3종 제작 & 사망 시 봉인 아이템 창고 보존
날짜: 2026-12-18

## 한 일
- **연금술 작업대 「공허 주머니」 3종 및 전용 손그림 아이콘 3종 (`src/sim/voidPouch.ts` 신설 · `public/assets/items/voidPouch{S,M,L}.webp` · `src/sim/items.ts` · `src/render/itemImages.ts` · `src/hideout.ts` · `src/render/hideout.ts` · `src/main.ts`):**
  - 은신처에 6번째 **`연금술`** 제작 탭을 신설하고, `연금술 작업대` 레벨(`Lv 1/2/3`)에 따라 해금되는 등급별 공허 주머니 3종을 추가했다.
    - **소형 공허 주머니** (`voidPouchS` · 가방 `1×1` · 연금 Lv 1 · `350G + 마력 가루 3 + 독샘 2`): 최대 2칸 이하(`1×1`·`1×2`·`2×1`) 1개 봉인
    - **중형 공허 주머니** (`voidPouchM` · 가방 `1×2` · 연금 Lv 2 · `750G + 마력 가루 5 + 망령의 정수 3 + 질긴 가죽 3`): 최대 4칸 이하(`2×2`·`1×3`·`1×4` 포함) 1개 봉인
    - **대형 공허 주머니** (`voidPouchL` · 가방 `2×2` · 연금 Lv 3 · `1,400G + 마력 가루 7 + 망령의 정수 4 + 살덩이 핵 1`): 크기 무관 모든 장비·유물 1개 봉인
  - 3종 전용 손그림 투명 RGBA WebP 아이콘(`128×128` · `128×256` · `256×256`, 단일 연결 요소 `CC=1`, 네 모서리 완전 투명, 워터마크 0)을 제작·매핑했다.
- **던전 내 봉인/꺼내기 · 사망 보존 · 탈출 유지 · 안전 가드 (`src/sim/types.ts` · `src/sim/inventory.ts` · `src/profile.ts` · `src/online/online.ts` · `src/render/inventory.ts` · `src/render/render.ts` · `src/main.ts`):**
  - `Item.sealed?: Item | null` 선택 필드 및 `sealVoid`/`unsealVoid` 명령을 추가했다(`cleanItem`·`plainItem` 1단 깊이 전용 내부 헬퍼 래핑으로 중첩 봉인 차단 및 `Array.map(cleanItem)` 호환 보장).
  - 던전 탐험 중 가방·상자·시체 아이템을 가방 속 공허 주머니 위로 **드래그 & 드롭**하거나 상세창 **`공허 봉인`** 버튼으로 1개를 봉인할 수 있고, **`봉인 꺼내기`**로 언제든 꺼내 교체할 수 있다(보라빛 타일 + 상단 `봉인` 배지 + 내부 아이템 짧은 이름·등급색 표시).
  - **던전 사망 시:** 봉인된 공허 주머니는 소멸하면서 내부 봉인 아이템을 창고로 자동 보존한다(빈 주머니는 일반 가방 물품과 동일하게 소실). 결과 화면 요약 및 토스트 알림으로 보존 내역을 안내한다.
  - **던전 탈출 시:** 봉인 아이템은 창고로 자동 보관되고, 공허 주머니도 빈 상태로 창고에 유지되어 다음 판에 재사용할 수 있다.
  - 파티 사망 유해(`createRemains`)에서 봉인된 공허 주머니를 제외해 복제·탈취를 막았고, 상인 판매·경매장 등록·1:1 거래 제안 시 봉인 상태 주머니를 먼저 개봉하도록 가드를 추가했다.

## 파일 목록
- 새 파일: public/assets/items/voidPouchL.webp
- 새 파일: public/assets/items/voidPouchM.webp
- 새 파일: public/assets/items/voidPouchS.webp
- 새 파일: src/sim/voidPouch.ts
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/hideout.ts
- 수정: src/main.ts
- 수정: src/online/online.ts
- 수정: src/patchNotes.ts
- 수정: src/profile.ts
- 수정: src/render/hideout.ts
- 수정: src/render/inventory.ts
- 수정: src/render/itemImages.ts
- 수정: src/render/render.ts
- 수정: src/sim/inventory.ts
- 수정: src/sim/items.ts
- 수정: src/sim/types.ts

## 눌러 보는 법
- **은신처 「연금술」 탭 제작 확인:**
  - 은신처 → `전투 (4)`에서 `연금술 작업대` 레벨별 해금 문구를 확인하고, 6번째 `연금술` 탭에서 소형/중형/대형 공허 주머니 3종 목록·규칙·제작 비용·전용 아이콘을 확인한 뒤 제작한다(게스트는 Lv 1 소형까지 제작 가능, Lv 2+는 로그인 유도).
- **던전 봉인 · 사망 보존 · 탈출 유지 확인 (PC & `?ui=mobile`):**
  - 로비 창고에서 공허 주머니를 가방에 챙겨 던전에 입장한다(3종 모두 `slot: 'pouch'`로 일반 던전 등급 제한 없이 입장 가능).
  - 탐험 중 상자·시체·가방 아이템을 공허 주머니 위로 드래그하거나 상세창 `공허 봉인`으로 봉인해 보라 `봉인` 배지·상세 정보·`봉인 꺼내기`가 정상 동작하는지 확인한다.
  - 봉인한 채 **사망** 시 주머니가 소멸하고 봉인 아이템이 창고로 보존되는지(결과 화면·토스트 포함), **탈출** 시 봉인 아이템이 창고로 들어가고 주머니는 빈 상태로 남아 재사용 가능한지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **수정 파일별 4가지 정적 검증 대조 (fd95aaf 기준 신규 4개 + 수정 14개 전수 통과):** ① UTF-8(BOM 0)·LF(CR 0)·신규 `U+FFFD` 0·`src/` 수정/신규 13개 파일 이모지/장식 기호 0건(변이 선택자 `U+FE0F` 0 · 비-`src/` 문서 신규 이모지 추가 0) · 신규 WebP 3종 단일 연결 요소(`CC=1`)·네 모서리 완전 투명(`alpha=0`) 확인 ② `scripts/check-diff.mjs` 동일 기준 공백/들여쓰기 비율 및 50줄 축소 경고 0건 ③ 전 TS 파일 괄호·문자열·템플릿 균형 및 `shadowBlur` 추가 0건 ④ 전 TS 파일 미사용 import·로컬 선언·매개변수 0건 및 `voidPouch.ts`/`sim/types.ts`/`sim/items.ts`/`sim/inventory.ts`/`profile.ts`/`online.ts`/`render/hideout.ts`/`render/inventory.ts`/`render/render.ts`/`main.ts` 교차 심볼·`cleanItem`/`plainItem` 1-인자 시그니처 일치 확인 완료.
  - **4장 규칙 확인 결과:** `src/sim/`(`voidPouch.ts`·`types.ts`·`items.ts`·`inventory.ts`)에 DOM·`Math.random`·`Date`·`Math.exp/pow` 미사용 및 기존 난수 호출 순서·횟수 무변경, `Profile` 저장 키(`dungeonturn.profile.v1`)/`version: 3`·`src/net/sync.ts`·`firestore.rules`·Firebase 동적 import 무변경, 은신처 `alchemyLayout` 그리기(`drawAlchemyPanel`)/판정(`hitHideout`) 공유 일치 확인.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 화면 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- **저장 형태 선택 필드 추가 (사전 동의 완료):** `Item` 인터페이스(`src/sim/types.ts`)에 선택 필드 `sealed?: Item | null` 1개를 추가했다. 기존 `Profile` 저장 키(`dungeonturn.profile.v1`)·`version: 3`·`src/net/sync.ts`·`firestore.rules`는 변경하지 않았으며 `cleanItem` 1단 깊이 검증으로 기존 저장본과 100% 멱등 호환된다.

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.87` (2026-12-18) 항목 추가 (`VERSION = '0.87'`).
- `README.md`: 구현된 것 맨 위에 `4.87단계 (v0.87 · Gemini NEON 066 · QA 개편 5/7 — 연금술 작업대 「공허 주머니」 3종 제작 & 사망 시 봉인 아이템 보존)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.87` 행 추가.
