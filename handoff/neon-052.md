# neon-052 보고서

BASE: 0c2cc0e
요약: v0.73: 개편 2/2 — 로비 「골드 공방」 해체 → 상인 NPC 4인 분할 및 전용 「서비스」 탭 UI 통합
날짜: 2026-12-16

## 한 일
- **로비 홈 「골드 공방」 사이드 버튼·단독 모달 제거 (`src/render/lobby.ts`, `src/main.ts`)**:
  - 로비 홈 영웅 초상화 옆에 따로 떠 있던 「💰 골드 공방」 버튼과 단독 팝업 모달(`openGoldWorkshop`/`KeyG`)을 제거해 홈 화면을 자연스럽게 정리했다.
  - 출정 장비 보험이나 출정 축복이 적용 중일 때는 로비 홈 영웅 정보 아래 한 줄 요약(`✦ 출정 적용: ...`)과 상인 카드 보조 문구로 자연스럽게 확인할 수 있게 했다.
- **상인 NPC 4인별 골드 소모처 분할 및 전용 「서비스」 탭 UI 신설 (`src/render/goldSinksUi.ts`, `src/render/lobby.ts`, `src/main.ts`)**:
  - 각 골드 소모처를 역할에 어울리는 상인 NPC 4명에게 분할 배치했다(`MERCHANT_SERVICES` · `merchantServiceOf`):
    - **대장장이 브론 (무기 상인)** → **🎲 장비 옵션 재감정**
    - **갑옷장이 하넬 (방어구 상인)** → **🛡 출정 장비 보험**
    - **마법 서적상 셀렌 (마법·원거리 상인)** → **✨ 출정 1판 축복**
    - **암시장 중개인 마르코 (장신구·재료 중개인)** → **🎁 암시장 미확인 보급 상자**
  - 해당 4명의 상인 화면에 **`[ 사기 | 팔기 | 서비스 ]`** 3번째 탭과 좌측 NPC 카드 서비스 배지(하넬 보험 가입 부위 수 · 셀렌 축복 적용 `✓` 실시간 표시)를 추가했다.
  - `서비스` 탭을 선택하면 가운데~오른쪽 영역이 하나의 넓은 전용 서비스 패널(`serviceArea`)로 확장되고 상단에 NPC 서비스 타이틀 배너가 표시되며, 왼쪽 NPC 목록은 그대로 유지되어 브론 → 하넬 → 셀렌 → 마르코를 1클릭으로 오가며 모든 서비스를 쾌적하게 이용할 수 있다(PC · 모바일 가로 모두 겹침 없음).
  - 마르코 서비스 탭에서 암시장 상자를 개봉할 때의 전체화면 단계별 빛줄기 연출(`drawCrateRevealOverlay`, 클릭·Space 스킵/닫기)과 게스트 로그인 유도 정책은 그대로 유지된다.

## 파일 목록
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/render/goldSinksUi.ts
- 수정: src/render/lobby.ts

## 눌러 보는 법
- **로비 홈 정리 확인:** 로비 홈 영웅 초상화 옆의 「💰 골드 공방」 버튼이 사라지고 화면이 깔끔해졌는지 확인한다(보험·축복 가입 후 로비 홈으로 돌아오면 영웅 정보 아래 한 줄 요약 표시 확인).
- **상인 NPC 4인 서비스 탭 확인:** 로비 → **상인** 탭에서 왼쪽 6명 카드 중 브론(`🎲 재감정`) · 하넬(`🛡 보험`) · 셀렌(`✨ 축복`) · 마르코(`🎁 상자`)에 서비스 배지가 뜨는지 확인하고, 각 NPC를 눌러 **`[ 사기 | 팔기 | 서비스 ]`** 중 3번째 **`서비스`** 탭을 눌러 재감정·보험·축복·암시장 상자 개봉(빛줄기 연출 포함)이 정상 동작하는지 PC와 `?ui=mobile`에서 확인한다.
- **기존 NPC 확인:** 약초상 엘라는 기존 `[사기 | 팔기]` 2탭 유지, 보석 세공사 오린은 기존 12종 세트 매대 유지 확인.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` · `src/goldSinks.ts` · `Profile` 저장 키(`dungeonturn.profile.v1`)/`version: 3` · `src/net/sync.ts` · `firestore.rules`: 무변경.
    - 그리기/판정 쌍 일치: `drawMerchantTab`/`hitMerchant`(`merchLayout`·`serviceInnerRect`), `drawMerchantService`/`hitMerchantService`(`serviceBodyLayout`) 동일 레이아웃 공유 확인.
    - `shadowBlur` 추가 0건, Firebase 동적 import 유지, `src/main.ts` 최상위 실행 경로 TDZ 0건 감사 완료.
  - **정적 검증**: 수정 파일 6개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 동일 기준(전체 변경 vs 공백 제외 변경 비율) 전 파일 통과·TS 괄호/문자열/템플릿 균형·미사용/누락 import 및 매개변수 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 상인 서비스 탭 클릭 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`src/sim/`·`src/goldSinks.ts`·`Profile` 저장 형태·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.73` (2026-12-16) 항목 추가 (`VERSION = '0.73'`).
- `README.md`: `구현된 것` 맨 위에 `4.73단계 (v0.73 · Gemini NEON 052 · 개편 2/2: 로비 「골드 공방」 해체 → 상인 NPC 4인 전용 「서비스」 탭 통합)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.73` 행 추가.
