# neon-053 보고서

BASE: 7c185a5
요약: v0.74: 전반 안정화(페이지네이션·포커스·훈련장 경고·잔존 문구) 및 렌더링·프레임 성능 최적화
날짜: 2026-12-16

## 한 일
- **탐험 화면 4대 렌더링 캐시 최적화 (`src/render/render.ts`)**:
  - 매 프레임 수백 회 반복되던 타일·오브젝트·몬스터 시야 검사(`isVisible`)를 영웅 좌표·문 상태 기준 `Uint8Array` 캐시(`exploreVisibleFn`)로 1회 계산 후 O(1) 조회로 최적화했다(`src/sim/vision.ts` 무변경, 결정론 100% 유지).
  - 북쪽 벽 아래 바닥 타일마다 매 프레임 생성하던 `createLinearGradient`를 `1×H` 오프스크린 스트립 캐시(`wallShadowStrip`)로 교체하고, 저주받은 성 융단 맵(`castleCarpetMap`)과 횃불 방사형 그라디언트(`torchGradCache`)도 캐시했다.
- **공통 UI 텍스트 측정 & 프레임 루프 최적화 (`src/render/theme.ts`, `src/main.ts`)**:
  - `fit()`의 선형 1글자 축소를 이진 탐색 + 경량 캐시(최대 512)로, `wrap()`에 경량 캐시(최대 256)를 적용해 프레임당 `measureText` 호출을 크게 줄였고, `smoothVals` Map 상한(256)으로 장시간 플레이 시 메모리 누적을 차단했다.
  - `main.ts` `syncCanvasSize()`에서 창 크기·DPR이 변하지 않은 평상시 프레임에는 `canvas.getBoundingClientRect()` DOM 강제 리플로우를 생략하도록 최적화했다(전체화면 잔상 방지 `setTransform`/`clearRect` 및 `resize`/`fullscreenchange` 강제 동기화는 유지).
- **4대 화면 페이지네이션 그리기·클릭 불일치 일괄 수정 (`src/render/inventory.ts`, `src/render/lobby.ts`, `src/render/trade.ts`, `src/render/social.ts`)**:
  - 창고/상자, 상인·보석 세공사 매대, 경매장·1:1 거래, 소셜 친구 목록 4개 화면 모두 클릭 판정에 `page = Math.max(0, Math.min(ui.page, pages - 1))` 클램프와 `pages > 1` 버튼 가드를 통일해, 목록이 줄어 마지막 페이지가 사라진 직후 클릭이 먹통이 되거나 페이지가 상한을 넘어 증가하던 버그를 수정했다.
- **안정화 버그 수정 & 잔존 문구 정리 (`src/main.ts`, `src/guestPolicy.ts`)**:
  - `beforeunload`에 `trainingCtx === null`을 추가해 훈련장(최초 온보딩 포함)에서 창을 닫을 때 불필요한 던전 이탈 경고가 뜨던 버그를 수정했다.
  - `window.blur`(탭 전환·알림창 등) 시 전투·인벤토리 진행 중 드래그 상태(`meleeDefense`, `rangedDodge`, `parryDrag`, `pendulum`, `spellDraw`, `warriorCharge`, `swipe`, `inv.drag`)를 안전하게 해제해 포커스 복귀 후 입력 고착을 방지했다.
  - 로비 고스트 튜토리얼의 `Esc`(건너뛰기)·`←`/`→`(이전/다음) 키보드 조작을 추가하고, 옛 `골드 공방` 안내 문구와 죽은 `workshopUi.open` 분기를 `상인 서비스` 기준으로 정리했다.

## 파일 목록
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/guestPolicy.ts
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/render/inventory.ts
- 수정: src/render/lobby.ts
- 수정: src/render/render.ts
- 수정: src/render/social.ts
- 수정: src/render/theme.ts
- 수정: src/render/trade.ts

## 눌러 보는 법
- **탐험 프레임 성능:** 지하미궁·저주받은 성에서 이동·달리기·잠긴 문 열기 시 시야·벽 그림자·융단·횃불이 기존과 동일하게 보이면서 프레임이 더 부드러워졌는지 확인한다.
- **페이지네이션 수정 확인:** 창고·상인 팔기 탭에서 마지막 페이지의 마지막 아이템을 꺼내거나 팔아 총 페이지 수가 줄어든 직후, 화면에 보이는 줄이 정확히 클릭되는지 확인한다.
- **안정화 확인:** 훈련장에서 새로고침 시 이탈 경고가 뜨지 않는지, 전투 드래그 중 브라우저 밖을 클릭했다가 돌아와도 입력이 고착되지 않는지, 로비 고스트 튜토리얼에서 `Esc`/`←`/`→` 키가 동작하는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` · `Profile` 저장 키(`dungeonturn.profile.v1`)/`version: 3` · `src/net/sync.ts` · `firestore.rules`: 무변경.
    - 그리기/판정 쌍 일치: `inventory.ts`, `lobby.ts`, `trade.ts`, `social.ts` 4개 화면 모두 그리기와 클릭의 페이지 클램프 및 버튼 가드 완전 일치 확인.
    - `shadowBlur` 추가 0건, Firebase 동적 import 유지, `src/main.ts` 최상위 실행 경로 TDZ 0건 감사 완료.
  - **정적 검증**: 수정 파일 11개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 동일 기준(전체 변경 vs 공백 제외 변경 비율) 전 파일 통과·TS 괄호/문자열/템플릿 균형·미사용/누락 import 및 매개변수 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 프로파일링 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`src/sim/`·`Profile` 저장 형태·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.74` (2026-12-16) 항목 추가 (`VERSION = '0.74'`).
- `README.md`: `구현된 것` 맨 위에 `4.74단계 (v0.74 · Gemini NEON 053 · 전반 안정화 & 렌더링·프레임 성능 최적화)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.74` 행 추가.
