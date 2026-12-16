# neon-054 보고서

BASE: 79af35e
요약: v0.75: 전투·초상화·로비 배경·지도(M)·공통 위젯 렌더링 2차 캐시 최적화
날짜: 2026-12-16

## 한 일
- **전투 화면 오프스크린·그라디언트 캐시 (`src/render/combat.ts`)**:
  - `drawBackground`에서 매 프레임 새로 생성하던 전체 화면 방사형 그라디언트·기둥 6개·바닥 선형 그라디언트·원근 바닥선 6줄을 `(w, h, dpr, cx, topY, botY)` 기준 오프스크린 캔버스(`combatBgCache`)로 1회 합성 후 `drawImage` 1회로 대체했다.
  - `drawHurtVignette`의 피격 붉은 4면 그라디언트를 정규화 오프스크린 캐시(`hurtVigCache`) + `globalAlpha` 1회 `drawImage`로 교체했다.
  - 전투 패널 `panel()`의 그라디언트를 경량 캐시(`panelGradCache`, 최대 48)로 재사용하고, `drawPortrait`의 `view.fx` 3회 반복 순회를 단일 역방향 루프로 합쳤다.
- **초상화 비네트 & 고블린 배경 캐시 (`src/render/portrait.ts`)**:
  - 영웅 체력 손상 단계(1~4) 핏빛 비네트를 `64×64` 단계별 오프스크린 텍스처(`bloodVignetteTex`)로, 고블린 상인 배경 그라디언트를 `64×64` 캐시(`goblinBgTex`)로 교체해 매 프레임 `createRadialGradient` 호출을 제거했다.
- **로비 선술집 배경 합성 캐시 (`src/render/lobbyBg.ts`)**:
  - `drawLobbyBg`에서 매 프레임 실행하던 `lobby_tavern.webp` `cover` 리샘플링과 방사형 어둠 비네트를 `(w, h, dpr)` 기준 오프스크린 캔버스(`buildLobbyBgCache`)에 1회 합성해 로비 전 탭의 렌더링 비용을 대폭 줄였다.
- **지도(M) 타일 레이어 오프스크린 캐시 (`src/render/overlays.ts`)**:
  - 지도를 열어 둔 동안 매 프레임 `96×64 = 6,144` 타일 전체를 `fillRect`로 다시 그리던 구조를 `(seed, width, height, ts, exploredCount, doorHash)` 기준 오프스크린 레이어(`mapTilesCanvas`) 캐시로 전환해 탐색 변화가 없을 때 `drawImage` 1회로 렌더링한다.
- **공통 UI 위젯 미세 최적화 (`src/render/theme.ts`)**:
  - `shade(hex)` 결과를 `shadeCache`(최대 128)에 캐시해 매 프레임 정규식·파싱을 제거하고, `coin()` 금화 아이콘을 `48×48` 오프스크린 스프라이트(`coinSprite`)로 캐시해 상인·거래·로비 상단의 다수 금화 렌더링을 가속했다.

## 파일 목록
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/patchNotes.ts
- 수정: src/render/combat.ts
- 수정: src/render/lobbyBg.ts
- 수정: src/render/overlays.ts
- 수정: src/render/portrait.ts
- 수정: src/render/theme.ts

## 눌러 보는 법
- **전투 화면:** 훈련장 또는 던전 전투에서 배경·바닥 원근선·피격 시 붉은 테두리·체력 저하 시 초상화 핏빛 비네트가 기존과 동일하게 표시되면서 프레임이 부드러운지 확인한다(PC 리사이즈·모바일 가로 전환 포함).
- **로비 & 상인:** 로비 홈·상인·거래 탭에서 선술집 배경 비네트와 다수의 금화 아이콘이 선명하게 표시되는지 확인한다.
- **지도(M):** 탐험 중 `M`으로 지도를 연 채 이동·잠긴 문 열기 시 새로 밝혀진 타일과 문이 즉시 갱신되는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` · `src/main.ts` · `Profile` 저장 키(`dungeonturn.profile.v1`)/`version: 3` · `src/net/sync.ts` · `firestore.rules`: 무변경.
    - 그리기/판정 쌍 일치: 레이아웃 좌표 변경 0건, 모든 기존 히트 판정과 100% 일치.
    - `shadowBlur` 추가 0건, Firebase 동적 import 유지.
  - **정적 검증**: 수정 파일 8개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 동일 기준(전체 변경 vs 공백 제외 변경 비율) 전 파일 통과·TS 괄호/문자열/템플릿 균형·미사용/누락 import 및 매개변수 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 프로파일링 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`src/sim/`·`src/main.ts`·`Profile` 저장 형태·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.75` (2026-12-16) 항목 추가 (`VERSION = '0.75'`).
- `README.md`: `구현된 것` 맨 위에 `4.75단계 (v0.75 · Gemini NEON 054 · 전투·초상화·배경·지도 렌더링 2차 최적화)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.75` 행 추가.
