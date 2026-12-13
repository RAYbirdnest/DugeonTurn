# neon-008 보고서

BASE: 1afa925
요약: v0.29: 탐험 던전 타일·오브젝트 14종 그래픽 리뉴얼 · 영웅/몬스터 원형 메달 토큰 통일
날짜: 2026-12-14

## 한 일
- **탐험 던전 지형·오브젝트 14종 다크 판타지 손그림 에셋 제작 및 적용 (`public/assets/dungeon/*.webp`, `src/render/dungeonImages.ts`, `src/render/render.ts`):**
  - 기존 몬스터·초상화 일러스트와 동일한 다크 판타지 손그림 화풍으로 지형 7종(`floor_0~2.webp`, `wall.webp`, `wall_top.webp`, `door.webp`, `portal.webp`)과 오브젝트 7종(`chest.webp`, `chest_vault.webp`, `chest_hidden.webp`, `chest_empty.webp`, `corpse.webp`, `pile.webp`, `site.webp`)을 128×128 WebP(총 67.1 KB)로 제작해 넣었다.
  - 바닥 타일은 좌표 해시로 3종을 자연스럽게 섞고, 남쪽 노출 벽면은 입체 석벽(`wall`)·벽 내부는 어두운 윗면(`wall_top`)·벽 바로 아래 바닥에는 얕은 벽 그림자를 그려 2.5D 탑다운 던전 깊이감을 살렸다. 시야 밖(탐험 완료) 타일은 1회 오프스크린 캐시(`getDungeonImageDim`)로 처리해 매 프레임 필터·`shadowBlur` 없이 가볍게 그린다.
  - 열린 탈출구는 `portal.webp`를 천천히 회전·맥박 연출로 표시하고, 잠긴 문·상자 4종·해골 유해·가죽 보따리·이벤트 제단(우측 상단 이벤트 심볼 뱃지 포함)을 모두 적용했다. 앱 시작 시 `preloadDungeonImages()`로 14종을 선로딩한다(`src/main.ts`).
- **영웅·파티원·몬스터 19종 원형 메달 토큰 통일 (`src/render/dungeonImages.ts`, `src/render/monsterImages.ts`, `src/render/render.ts`):**
  - 플레이어와 파티원은 사각형 여백이 없는 **원형 메달 토큰(`drawHeroToken`)**으로 통일해, 이미 선로딩된 직업 초상화 일러스트(`public/assets/portraits/*.webp`)를 원형 클립과 금속 테두리·바닥 그림자 안에 표시한다(달리기 금빛 테두리·스테미너 고리·쓰러짐 해골 유지).
  - 몬스터 19종은 이미 선로딩된 전투 일러스트(`public/assets/monsters/*.webp`)의 실제 본체 바운딩 박스를 1회 측정해 각 몬스터의 머리 부위만 정밀 크롭한 96×96 원형 메달 캐시(`drawMonsterHeadToken`)로 표시한다(추가 이미지 용량 0 KB, 엘리트·나이트메어·네임드 등급 고리 및 ♛/☠·재정비·이동 게이지 유지).

## 파일 목록
- 새 파일: public/assets/dungeon/chest.webp
- 새 파일: public/assets/dungeon/chest_empty.webp
- 새 파일: public/assets/dungeon/chest_hidden.webp
- 새 파일: public/assets/dungeon/chest_vault.webp
- 새 파일: public/assets/dungeon/corpse.webp
- 새 파일: public/assets/dungeon/door.webp
- 새 파일: public/assets/dungeon/floor_0.webp
- 새 파일: public/assets/dungeon/floor_1.webp
- 새 파일: public/assets/dungeon/floor_2.webp
- 새 파일: public/assets/dungeon/pile.webp
- 새 파일: public/assets/dungeon/portal.webp
- 새 파일: public/assets/dungeon/site.webp
- 새 파일: public/assets/dungeon/wall.webp
- 새 파일: public/assets/dungeon/wall_top.webp
- 새 파일: src/render/dungeonImages.ts
- 수정: GEMINI.md
- 수정: README.md
- 수정: 기획서.md
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/render/monsterImages.ts
- 수정: src/render/render.ts
- 삭제: 없음

## 눌러 보는 법
- **던전 지형·오브젝트:** 던전에 입장해 석조 바닥 3종·입체 석벽과 벽 그림자·시야 밖 어두운 타일·잠긴 문·보물상자(일반/잠긴 방 금고/숨겨진 황금 상자/열린 빈 상자)·몬스터 유해·버린 물건 보따리·이벤트 제단·2페이즈 회전 탈출 포탈(`?fast=1`로 빠르게 확인)을 확인한다.
- **영웅·파티원·몬스터 원형 토큰:**
  - 탐험 화면 중앙 플레이어가 고른 직업(전사·바바리안·도적)의 초상화 원형 메달 토큰으로 나오는지, 달리기(Shift)·숨참·스테미너 고리·파티원 하늘색 테두리가 깔끔히 맞는지 확인한다.
  - 방 안의 일반·엘리트·나이트메어·네임드·보스 몬스터가 각 몬스터 머리 아이콘 원형 메달 토큰과 등급 고리로 잘 구분되는지 PC와 `?ui=mobile`에서 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과:**
    - `src/sim/` 미수정(시뮬레이션 결정론 및 기존 난수 호출 순서 영향 없음).
    - `GameState`·`Cmd`·파티 동기화(`src/net/sync.ts`) 및 저장 형태(`Profile`, `dungeonturn.profile.v1`, `version: 3`) 미수정.
    - Firebase 동적 import 유지, `shadowBlur` 미사용, 시야 밖 어두운 타일과 몬스터 머리 원형 토큰 모두 1회 오프스크린 캐시 처리.
    - **에셋 14종 전수 검증:** 전부 128×128 WebP, 파일당 2.4~6.8 KB(총 67.1 KB), 우측 하단 AI 표시 제거 완료. 투명 오브젝트 7종(`chest`, `chest_vault`, `chest_hidden`, `chest_empty`, `corpse`, `pile`, `site`) 모두 단일 연결 요소 1개(몸과 떨어진 조각 없음)·네 모서리 알파 0·잔여 마젠타 0px 확인.
  - 정적 검사: 텍스트 파일 8개 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 무결성, `.ts` 4개 파일 괄호/문자열/템플릿 짝·중복 선언 0건·미사용 import/변수 0건·export/import 심볼 일치 점검 완료.
- 못 확인:
  - 이 환경에 Node.js/TypeScript가 없어 `npm run typecheck`, `npm run build`, `node scripts/check-diff.mjs` 및 실제 브라우저·모바일 가로 화면 렌더링은 미확인 (GitHub Actions 자동 점검 예정).

## ⚠ 위험 변경
- 없음 (`src/sim/`, `Profile`, `src/net/sync.ts`, `firestore.rules`, 외부 의존성 미변경)

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.29` (2026-12-14) 항목 추가 (`VERSION = '0.29'`).
- `기획서.md`: 3번째 줄 머리말(`v0.37`), 4.1절(탐험 화면 타일·오브젝트·원형 토큰), 10장 진행 상황(`4.29단계`) 반영.
- `README.md`: `구현된 것` 맨 위 `4.29단계 (v0.29)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.29` 추가 (`1afa925` 기준 본문 전체 보존).
