# neon-060 보고서

BASE: 738c6a3
요약: v0.81: 3번째 던전 테마 「🔥 불타는 심연 (지옥)」 1/2 — 전용 타일 7종 & 지옥 몬스터 4종·네임드·보스 출시
날짜: 2026-12-17

## 한 일
- **3번째 던전 테마 「🔥 불타는 심연」 선택·동기화·게스트 정책 (`src/sim/data.ts`, `src/guestPolicy.ts`, `src/render/lobby.ts`, `src/main.ts`)**:
  - `DungeonTheme`에 `'inferno'`(`THEME_LABEL.inferno = '불타는 심연'`)를 추가하고 로비 홈 던전 테마 칩을 3종(`⛏ 지하미궁` · `🏰 저주받은 성` · `🔥 불타는 심연`)으로 확장했다.
  - 방장의 테마 선택이 파티원에게 `prep`/`diff` 메시지로 실시간 동기화되며, 비로그인 게스트는 지하미궁만 입장 가능하고 저주받은 성·불타는 심연 선택 시 Google 로그인 안내가 뜬다.
- **불타는 심연 전용 지형 타일 7종 제작 및 렌더링 (`public/assets/inferno/*.webp`, `src/render/infernoImages.ts`, `src/render/render.ts`)**:
  - 128×128 RGB WebP 타일 7종(`inferno_floor_0` 흑요석 바닥 · `inferno_floor_1` 용암 균열 바닥 · `inferno_floor_2` 그을린 현무암 변형 · `inferno_wall`/`inferno_wall_1` 철리벳 흑요석 성벽 · `inferno_wall_top` 어두운 벽 윗면 · `inferno_door` 사슬 지옥철 잠긴 문, 우측 하단 AI 표시 제거 완료)을 제작하고 전용 로더·시야 밖 어두운 타일 캐시와 탐험 화면 렌더링에 연결했다.
- **불타는 심연 전용 몬스터 6종 및 512×512 투명 일러스트 추가 (`public/assets/monsters/*.webp`, `src/sim/data.ts`, `src/sim/items.ts`, `src/render/monsterImages.ts`, `src/render/monsterArt.ts`)**:
  - 일반 4종(`hellImp` 지옥 임프 · `hellhound` 지옥 사냥개 · `magmaGolem` 화염 골렘 · `abyssDemon` 심연 악마), 네임드 1종(`ashExecutioner` 잿빛 처형자 · 고유 유니크 「잿빛 처형자의 심연 인장」 확정 드랍 · `NamedLoot['unique']['key']`에 `'crit'` 추가), 보스 1종(`lordMalok` 지옥군주 말로크)의 스탯·화상 특화 스킬·테마 풀(`monsterPoolFor`/`bossPoolFor`/`namedPoolFor`)·드랍 재료 매핑을 추가했다.
  - 6종 모두 512×512 투명 RGBA WebP(39.8~57.1 KB, 단일 연결 요소 · 몸과 떨어진 조각 0개 · AI 반짝이 0 · 마젠타 잔여 0px · 네 모서리 투명)로 제작·검증했고, 탐험 원형 머리 토큰(`HEAD_SPEC`)과 24×24 도트 폴백(`SPRITES`)까지 모두 반영했다.

## 파일 목록
- 새 파일: public/assets/inferno/inferno_door.webp
- 새 파일: public/assets/inferno/inferno_floor_0.webp
- 새 파일: public/assets/inferno/inferno_floor_1.webp
- 새 파일: public/assets/inferno/inferno_floor_2.webp
- 새 파일: public/assets/inferno/inferno_wall.webp
- 새 파일: public/assets/inferno/inferno_wall_1.webp
- 새 파일: public/assets/inferno/inferno_wall_top.webp
- 새 파일: public/assets/monsters/abyssDemon.webp
- 새 파일: public/assets/monsters/ashExecutioner.webp
- 새 파일: public/assets/monsters/hellImp.webp
- 새 파일: public/assets/monsters/hellhound.webp
- 새 파일: public/assets/monsters/lordMalok.webp
- 새 파일: public/assets/monsters/magmaGolem.webp
- 새 파일: src/render/infernoImages.ts
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/guestPolicy.ts
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/render/lobby.ts
- 수정: src/render/monsterArt.ts
- 수정: src/render/monsterImages.ts
- 수정: src/render/render.ts
- 수정: src/sim/data.ts
- 수정: src/sim/items.ts

## 눌러 보는 법
- 로비 홈 입장 버튼 위에서 3번째 테마 칩 **`🔥 불타는 심연`**을 선택하고(Google 로그인 상태) 던전에 입장한다.
- 탐험 화면에서 흑요석 바닥·용암 균열·흑요석 성벽·사슬 지옥철 잠긴 문 타일과 지옥 몬스터 원형 머리 토큰이 정상 표시되는지 확인한다.
- 일반 몬스터 4종·네임드(잿빛 처형자)·보스방(지옥군주 말로크)과 전투해 512×512 일러스트와 화상 중심 스킬 패턴을 PC와 `?ui=mobile`에서 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **TS2322 수정 확인:** `src/sim/data.ts` `NamedLoot.unique.key` 유니온에 `'crit'`을 추가해 `ashExecutioner.named.unique` 타입 일치 및 `OptionKey`/`OPTION_MAX`/`apply`/`cleanOption` 호환성 확인 완료.
  - **4장 규칙 확인 결과**:
    - `src/sim/` 결정론: DOM·`Math.random`·`Date`·`Math.exp`/`pow` 미사용, `populateDungeon`의 난수 호출 순서·횟수 무변경.
    - 저장 호환(`src/profile.ts`): `dungeonturn.profile.v1` / `version: 3` 무변경(테마 선택은 `dungeonturn.settings`에 저장).
    - `src/net/sync.ts` · `firestore.rules`: 무변경.
    - 에셋 검증: 몬스터 6종 전부 512×512 RGBA WebP(≤ 57.1 KB), 단일 연결 요소(몸과 떨어진 조각 없음), 네 모서리 투명(alpha=0), 마젠타 잔여 0px, AI 반짝이 제거 확인. 타일 7종 전부 128×128 RGB WebP(1.1~5.2 KB), AI 반짝이 제거 확인.
    - 그리기/판정 쌍 일치(`homeLayout().theme` 3칩 공유), `shadowBlur` 추가 0건, Firebase 동적 import 유지, `src/main.ts` 최상위 실행 경로 TDZ 0건 감사 완료.
  - **정적 검증**: 텍스트 파일 12개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 동일 기준 전 파일 통과·전체 `import`/`export` 심볼 및 `Record<MonsterKind, ...>` / `Record<DungeonTheme, ...>` 완전성·`NamedLoot` 리터럴 값 검증 오류 0건·TS 괄호/문자열/템플릿 균형·동일 블록 중복 선언 0건·미사용 import 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 지옥 던전 플레이 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`Profile` 저장 형태·`src/net/sync.ts`·`firestore.rules`·난수 호출 순서·외부 의존성 변경 없음; 신규 테마 `'inferno'` 및 몬스터 6종 추가만 포함).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.81` (2026-12-17) 항목 추가 (`VERSION = '0.81'`).
- `README.md`: `구현된 것` 맨 위에 `4.81단계 (v0.81 · Gemini NEON 060 · 3번째 던전 테마 「🔥 불타는 심연 (지옥)」 1/2: 전용 타일 7종 & 몬스터 6종)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.81` 행 추가.
