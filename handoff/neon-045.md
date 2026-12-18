# neon-045 보고서

BASE: e54b550
요약: v0.66: 개편 1/6 — 유물 드랍처 3곳 한정(보스 1.5%·숨겨진 상자 1%·암시장 상자), 네임드 스폰 상향, 직업 화면 입장 버튼·전투 후 잔상 제거
날짜: 2026-12-16

## 한 일
- **전용 유물 드랍처 3곳 한정 (`src/sim/items.ts`, `src/sim/populate.ts`)**:
  - 나이트메어 보스 유물 드랍 확률을 **1.5%**(15/1,000), 나이트메어 숨겨진 상자를 **1%**로 맞추고, 일반 몬스터·일반 상자·잠긴 방 금고·암시장 고블린 상인·이벤트의 유물 드랍을 전부 **0%**로 차단했다.
- **암시장 보급 상자 3종 등급·유물 확률 재조정 (`src/goldSinks.ts`)**:
  - 가중치를 10만 분율(0.001% 단위)로 확장하고 상자 등급에 비례하도록 **일반 보급(350G) 유물 0.015% · 암시장 고급(900G) 유물 0.03% · 심연의 밀수 상자(2,200G) 유물 0.1%** 및 상자별 고등급 확률 표기를 정비했다.
- **네임드 몬스터 출현 확률 상향 (`src/sim/constants.ts`)**:
  - `NAMED_PCT`를 일반 던전 `6% → 10%`, 나이트메어 던전 `20% → 28%`로 소폭 상향했다.
- **직업 선택 화면 우측 상단 던전 입장 버튼 제거 (`src/render/lobby.ts`)**:
  - `drawLobbyChrome`과 `hitLobbyChrome`이 `showTopEnter()`를 공유하도록 통일해 `class` 탭 우측 상단 입장 버튼을 제거했다(로그인 시 해당 자리에 접속자 배지 표시).
- **전투 종료 후 탐험 화면 몬스터 쓰러짐 잔상 제거 (`src/main.ts`)**:
  - 몬스터 처치 후 전투가 끝나 탐험 화면으로 돌아갈 때 `defeatFx`가 탐험 맵 위에 남아 있지 않도록 즉시 정리하고, 후위 몬스터가 이어지는 다수 전투에서만 전투 화면 안에 재생되도록 수정했다.

## 파일 목록
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/goldSinks.ts
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/render/lobby.ts
- 수정: src/sim/constants.ts
- 수정: src/sim/items.ts
- 수정: src/sim/populate.ts

## 눌러 보는 법
- 로비 **직업·퍽·스킬** 탭에 들어갔을 때 우측 상단 던전 입장 버튼이 사라지고 클릭되지 않는지 확인한다(홈·창고·은신처·상인·거래·소셜은 기존과 동일).
- 로비 홈 **「골드 공방」 → 암시장 상자** 탭에서 3종 상자의 변경된 유물 확률 문구(`0.015%` · `0.03%` · `0.1%`)와 개봉 동작을 확인한다.
- 던전에서 몬스터를 처치해 전투가 끝난 직후 탐험 화면에 쓰러진 몬스터 잔상이 남지 않고 즉시 깔끔하게 전환되는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` 결정론: DOM·`Math.random`·`Date`·`Math.exp`/`pow` 미사용 유지. (단, 보스·잠긴 방 금고 유물 확률 규칙 변경에 따라 해당 상자/보스 전리품 롤이 변경됨 — 던전 지형 생성 시드·전투 난수에는 영향 없음.)
    - `Profile`(`src/profile.ts`) · `src/net/sync.ts` · `firestore.rules`: 무변경.
    - 화면 규칙: `drawLobbyChrome`/`hitLobbyChrome`이 `showTopEnter` 및 `lobbyLayout` 공유, `shadowBlur` 추가 0건, Firebase 동적 import 유지.
  - **정적 검증**: 수정 파일 9개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 기준 공백 오차 0건·괄호/문자열/템플릿 균형·미사용 import/변수·암시장 상자 가중치 합 `100,000` 일치 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 플레이 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## 위험 변경
- 없음 (`Profile`·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음; `src/sim/items.ts` 잠긴 방 금고 유물 롤 제거 및 보스 1.5% 천분율 조정은 기획 요구에 따른 전리품 테이블 변경).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.66` (2026-12-16) 항목 추가 (`VERSION = '0.66'`).
- `README.md`: `구현된 것` 맨 위에 `4.66단계 (v0.66 · Gemini NEON 045 · 개편 1/6: 유물 드랍처 3곳 한정 · 암시장 상자 확률 · 네임드 상향 · UI/잔상 정리)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.66` 행 추가.
