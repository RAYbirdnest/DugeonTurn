# neon-027 보고서

BASE: 52b3721
요약: v0.48: 직접 QA 반영(1/5) — PC 전체화면/마우스 좌표 수정 · 소셜 내 정보 UI 수정 · 일반 던전 등급 제한/드랍 수정 · 원거리/마법사 밸런스
날짜: 2026-12-15

## 한 일
- **QA 5 — PC 전체화면 잔상·화면 밀림·마우스 좌표 오차 수정 (`src/main.ts`)**:
  - `fullscreenchange`/`webkitfullscreenchange` 이벤트 리스너와 매 프레임 `syncCanvasSize()`를 도입해 전체화면 전환 애니메이션·창 크기 변경·소수점 DPR(125%/150%)에서도 캔버스 해상도와 CSS 크기를 즉시 일치시켰다.
  - 매 프레임 `frame(now)` 시작부에 `ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,canvas.width,canvas.height); ctx.setTransform(scaleX,0,0,scaleY,0,0);`를 강제 실행해 화면 끝 잔상과 누적 화면 밀림을 원천 차단했다.
  - 포인터 입력(`pointerdown`/`pointermove`/`pointerup`)을 실시간 `canvas.getBoundingClientRect()` 비율로 환산하는 `pointerPos(e)`로 통일해 스킬체크·전투 클릭 시 마우스 위치와 화면 위치 불일치를 제거했다.
- **QA 13 — 소셜 「내 정보」 카드 텍스트 넘침 수정 (`src/render/social.ts`)**:
  - `drawMe()`에 패널 내부 클리핑(`ctx.clip()`)과 모든 텍스트 줄 `fit()`·`maxPx`·동적 줄간격을 적용하고 패널 최대 높이를 `196 * s`로 확보해 어떤 해상도·글자 크기에서도 텍스트가 UI 밖으로 튀어나오지 않도록 수정했다.
- **QA 3 — 일반 던전 유물·유일한 드랍 차단 & 나이트메어 전용화 (`src/sim/items.ts`, `src/sim/populate.ts`, `src/sim/sites.ts`)**:
  - 일반 던전에서는 `artifact`(유물)·`unique`(유일한)가 일절 드랍되지 않고 최대 `legendary`(전설적, 기본 0.4% · 페이즈당 +0.2% · 행운 보너스)까지만 나오도록 상한(`capRarityForDifficulty`)을 적용했다. 숨겨진 상자·잠긴 방·보스·고블린 상인·제단·악마의 거래 모두 일반 던전은 최대 `legendary`, 나이트메어 던전은 최대 `artifact`까지 드랍한다.
- **QA 3-2 — 일반 던전 입장 장비 등급 제한 (`src/main.ts`)**:
  - `normalDungeonGearError()`를 추가해 일반 던전 입장 시 장착 장비·가방·안전 주머니에 `매우 희귀(rare)` 초과 장비(`전설적`·`유일한`·`네임드`·`유물`)가 하나라도 있으면 입장을 차단하고 해당 아이템 위치·이름을 토스트로 안내한다(솔로·방장 파티 입장·게스트 준비/입장 모두 검증).
- **QA 4 · 8 · 11 — 원거리/마법사 전투 밸런스 (`src/sim/constants.ts`, `src/sim/combat.ts`, `src/render/rangedDefense.ts`)**:
  - 물러나기 기본 쿨타임을 `4초 → 6.5초`(`BACKSTEP_CD_TICKS = 65`), 원거리 긴급 회피 쿨타임 배율을 `120% → 160%`(10.4초), 선제 회피 유예 창을 `1.2초 → 0.8초`로 너프했다.
  - 원거리 무기 기본 공격은 사거리 제한 없이 전 거리에서 발사되며 거리별 데미지 계수(80%/100%/90%)를 따른다는 점을 코드와 버튼 안내에 명시했다.
  - 마법사 방어(`rangedDefense.ts`)의 안전 지대 반경을 축소하고, 모든 패턴(`parry`/`swipe`/`swap`/`support`/`multi`)에서 안전 지대 원이 약 3배 빠른 속도로 고속 왕복 이동하도록 난이도를 상향했다.

## 파일 목록
- 수정: src/sim/constants.ts
- 수정: src/sim/items.ts
- 수정: src/sim/populate.ts
- 수정: src/sim/sites.ts
- 수정: src/sim/combat.ts
- 수정: src/render/rangedDefense.ts
- 수정: src/render/social.ts
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: README.md
- 수정: GEMINI.md
- 삭제: 없음

## 눌러 보는 법
- **PC 전체화면 & 마우스 좌표 (QA 5):** 우상단 전체화면 버튼(또는 F11)을 켜고 끄며 화면 끝 잔상이나 밀림이 없는지, 전투 스킬체크·조준 원·별자리·위험 구역 회피에서 마우스 커서 위치와 클릭 지점이 1:1 정확히 맞는지 확인한다.
- **소셜 내 정보 UI (QA 13):** 로비 `소셜` 탭 왼쪽 아래 `내 정보` 카드의 닉네임·코드·안내 문구·접속 친구·전체 접속자 텍스트가 테두리 밖으로 넘치지 않는지(글자 크기 `크게` 포함) 확인한다.
- **일반 던전 등급 제한 & 드랍 (QA 3 · 3-2):** 전설적 이상 장비를 장착하거나 가방에 넣은 채 일반 던전 입장을 시도하면 차단 토스트가 뜨는지 확인하고, 일반 던전 상자·보스·고블린 상인에서 유물/유일한이 나오지 않는지 확인한다.
- **원거리 쿨타임 & 마법사 방어 (QA 4 · 8 · 11):** 전투 중 물러나기 쿨타임이 6.5초(원거리 긴급 회피 10.4초)로 늘어났는지, 마법사로 전투 시 방어 안전 지대 원이 빠르게 왕복 이동하는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` 순수성: DOM·`Math.random`·`Date`·`Math.exp`/`pow` 미사용, 모듈 순환 참조 0건.
    - 저장 형태(`Profile`)·`src/net/sync.ts`·`firestore.rules`: 무변경.
    - `shadowBlur` 신규 추가 0건, Firebase 동적 import 유지, PC/모바일 배치 및 그리기/판정 공유 준수.
  - **정적 검증**: 수정 파일 11개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·괄호/문자열/템플릿 균형·import/export 심볼 일치·미사용 import/함수/변수 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 PC 전체화면 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- **일반 던전 드랍 테이블 & 입장 등급 검증 (`src/sim/items.ts`, `src/sim/populate.ts`, `src/sim/sites.ts`, `src/main.ts`)**: 일반 던전 최대 드랍을 `legendary`(극저확률)로 제한하고 일반 던전 입장 시 장착·가방·주머니 최대 `rare` 제한을 추가했다. 저장 형태(`Profile`)·파티 동기화·`firestore.rules`·외부 의존성 변경 없음.

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.48` (2026-12-15) 항목 추가 (`VERSION = '0.48'`).
- `README.md`: `구현된 것` 맨 위에 `4.48단계 (v0.48 · Gemini NEON 027 · 직접 QA 1/5)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.48` 행 추가.
