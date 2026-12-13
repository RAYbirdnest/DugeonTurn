# neon-010 보고서

BASE: dce0409
요약: v0.31: 두 번째 던전 테마 「저주받은 성」 · 고딕 타일 4종 및 성 전용 몬스터 4종·네임드·보스 추가
날짜: 2026-12-14

## 한 일
- **던전 테마 선택 UI 및 설정/파티 동기화 (`src/render/lobby.ts`, `src/main.ts`, `src/net/sync.ts`, `src/sim/types.ts`, `src/sim/sim.ts`):**
  - 로비 홈 입장 버튼·난이도 칩 위에 던전 테마 선택 칩(`⛏ 지하미궁` · `🏰 저주받은 성`)을 추가하고 브라우저 설정(`dungeonturn.settings.dungeonTheme`)에 저장한다.
  - 방장이 고른 테마를 파티원에게 동기화(`HostMsg.diff`/`prep`)해 파티 입장 시에도 같은 테마가 적용되게 했다.
- **저주받은 성 지형 타일 4종 제작 및 렌더링 (`public/assets/castle/*.webp`, `src/render/castleImages.ts`, `src/render/render.ts`):**
  - 고딕 석조 바닥(`castle_floor_0.webp`), 붉은 카펫 바닥(`castle_floor_1.webp`), 고딕 석벽(`castle_wall.webp`), 아치형 성문(`castle_door.webp`) 4종(128×128 WebP, 우측 하단 AI 표시 제거)을 제작하고, `castleImages.ts` 로더·시야 밖 어두운 타일 캐시(`getCastleImageDim`)와 `render.ts` 탐험 타일 분기에 연결했다.
- **저주받은 성 전용 몬스터 4종·네임드·보스 추가 (`public/assets/monsters/*.webp`, `src/sim/data.ts`, `src/sim/populate.ts`, `src/render/monsterImages.ts`, `src/render/monsterArt.ts`):**
  - 일반 4종(`cursedKnight` 저주받은 기사 · `gargoyle` 석상 가고일 · `vampireNoble` 흡혈귀 귀족 · `banshee` 원혼 밴시), 네임드 `lordValerian`(영주 발레리안 · 고유 유니크 `발레리안의 핏빛 석류석 반지`), 보스 `countVlad`(백작 블라드)의 스탯·스킬·테마별 배치(`monsterPoolFor`/`bossPoolFor`/`namedPoolFor`)를 추가했다.
  - 6종 모두 512×512 투명 WebP 일러스트(단일 연결 요소, 몸과 떨어진 조각 0개, 네 모서리 투명, 마젠타 잔여 0px, 28.6~51.8 KB)로 제작하고, `monsterImages.ts`의 `ALL_KINDS`·`HEAD_SPEC`과 `monsterArt.ts`의 24×24 도트 폴백(`SPRITES`)까지 모두 반영했다.

## 파일 목록
- 새 파일: public/assets/castle/castle_door.webp
- 새 파일: public/assets/castle/castle_floor_0.webp
- 새 파일: public/assets/castle/castle_floor_1.webp
- 새 파일: public/assets/castle/castle_wall.webp
- 새 파일: public/assets/monsters/banshee.webp
- 새 파일: public/assets/monsters/countVlad.webp
- 새 파일: public/assets/monsters/cursedKnight.webp
- 새 파일: public/assets/monsters/gargoyle.webp
- 새 파일: public/assets/monsters/lordValerian.webp
- 새 파일: public/assets/monsters/vampireNoble.webp
- 새 파일: src/render/castleImages.ts
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/main.ts
- 수정: src/net/sync.ts
- 수정: src/patchNotes.ts
- 수정: src/render/lobby.ts
- 수정: src/render/monsterArt.ts
- 수정: src/render/monsterImages.ts
- 수정: src/render/render.ts
- 수정: src/sim/data.ts
- 수정: src/sim/populate.ts
- 수정: src/sim/sim.ts
- 수정: src/sim/types.ts
- 수정: 기획서.md
- 삭제: 없음

## 눌러 보는 법
- 로비 홈 화면에서 입장 버튼 위 테마 칩(`⛏ 지하미궁` / `🏰 저주받은 성`)을 누른 뒤 던전에 입장한다.
- `저주받은 성` 입장 후 탐험 화면에서 고딕 석조·붉은 카펫 바닥, 고딕 석벽, 아치형 성문 타일과 성 몬스터 머리 원형 토큰을 확인한다.
- 성 몬스터·네임드·보스방(시작 방에서 가장 먼 방)과 조우해 512×512 전투 일러스트와 스킬 패턴을 PC와 `?ui=mobile`에서 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과:**
    - `src/sim/` 결정론: DOM·`Math.random`·`Date`·`Math.exp`/`pow` 미사용, `populateDungeon`의 기존 난수 호출 횟수·순서 완전 유지.
    - 파티 동기화(`GameState.dungeonTheme?`, `HostMsg.prep.dungeonTheme?`/`diff.theme?`): 선택 필드로 하위 호환 유지, `SKIP` 미등록으로 자동 동기화.
    - 저장 호환(`src/profile.ts`): 미수정 (`dungeonturn.profile.v1`, `version: 3` 유지; 테마는 기기 설정 `dungeonturn.settings`에 저장).
    - 번들·Firebase·그리기: Firebase 동적 import 유지, `shadowBlur` 미사용, `homeLayout().theme`을 `drawHome`·`hitHome`이 동일 좌표로 공유.
  - **에셋 10종 전수 검증:**
    - 성 타일 4종: 128×128 WebP, 2.6~4.9 KB, 우측 하단 AI 표시 제거 확인.
    - 성 몬스터 6종: 512×512 RGBA 투명 WebP, 28.6~51.8 KB(전부 80 KB 이하), 6종 모두 단일 연결 요소(몸과 떨어진 조각 없음)·네 모서리 알파 0·마젠타 잔여 0px·구도 정규화(하단 여백 3.9%, 상단/좌우 6.1% 이상) 확인.
  - **정적 검사:** 텍스트 파일 15개 + 보고서 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 무결성, `.ts` 11개 괄호/문자열/템플릿 짝·`Record<MonsterKind, ...>` 3곳(`data.ts`·`monsterImages.ts`·`monsterArt.ts`) 완전 일치·미사용 import/변수 0건 점검 완료.
- 못 확인:
  - 이 환경에 Node.js/TypeScript가 없어 `npm run typecheck`, `npm run build`, `node scripts/check-diff.mjs` 및 실제 브라우저·모바일 화면 렌더링은 미확인 (GitHub Actions 자동 점검 예정).

## ⚠ 위험 변경
- **파티 동기화(`GameState`·`HostMsg`):** `GameState.dungeonTheme?: DungeonTheme`, `HostMsg` `prep.dungeonTheme?` / `diff.theme?` 선택 필드 추가 (`src/net/sync.ts` 자동 동기화 대상, 하위 호환).
- **저장 형태(`Profile`) / `firestore.rules` / 난수 순서 / 외부 의존성:** 변경 없음.

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.31` (2026-12-14) 항목 추가 (`VERSION = '0.31'`).
- `기획서.md`: 3번째 줄 머리말(`v0.39`) 및 10장 진행 상황(`4.31단계`) 반영.
- `README.md`: 로비 홈 설명(던전 테마 선택 칩) 및 `구현된 것` 맨 위 `4.31단계 (v0.31)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.31` 추가 (`dce0409` 기준 본문 전체 보존).
