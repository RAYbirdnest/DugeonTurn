# neon-042 보고서

BASE: be22d8a
요약: v0.63: 골드 공방(1/2) 신설 — 출정 장비 보험(사망 시 50% 회수) · 암시장 보급 상자 & 단계별 빛줄기 개봉 이펙트
날짜: 2026-12-16

## 한 일
- **로비 홈 「💰 골드 공방」(단축키 `G`) 신설 (`src/goldSinks.ts`, `src/render/goldSinksUi.ts`, `src/render/lobby.ts`, `src/main.ts`)**:
  - 로비 홈 영웅 초상화 오른쪽 여백에 전용 **「💰 골드 공방」** 버튼을 배치하고 2개 탭(출정 장비 보험 · 암시장 보급 상자) 모달을 구현했다(옵션 재감정·출정 1판 축복은 다음 사이클 `neon-043`에서 이어서 추가).
- **출정 장비 보험 (`src/goldSinks.ts`, `src/render/goldSinksUi.ts`, `src/main.ts`)**:
  - 현재 직업이 장착 중인 무기·방어구·장신구 11부위(배낭·골드 주머니 제외)를 부위별 개별 가입 또는 미가입 전체 일괄 가입(등급별 40G~2,000G)할 수 있다.
  - 가입 시 아이템 지문(`itemFingerprint`)을 기록해 출정 시점 실제 착용 중인 일치 장비만 유효 스냅샷으로 확정하며, 던전 사망 시 가입 장비 **각각 50% 확률**로 파괴되지 않고 창고로 귀환한다(정산 결과 토스트 표시 · 탈출 시 1판 보험 소멸).
- **암시장 미확인 보급 상자 3종 & 단계별 빛줄기 개봉 이펙트 (`src/goldSinks.ts`, `src/render/goldSinksUi.ts`, `src/main.ts`)**:
  - 일반 보급 상자(`350G`) · 암시장 고급 상자(`900G`, 유물 0.5%) · 심연의 밀수 상자(`2,200G`, 전용 유물 2.0%) 3종에 상자별 **최대 재고 3개 · 10분당 +1 자동 입고 타이머(`MM:SS` 실시간 표시)** 를 적용했다.
  - 개봉 시 상자가 흔들리며 **흔함(초록) → 희귀(파랑) → 매우 희귀(보라) → 전설적(주황) → 유일한(금빛) → 유물(진홍)** 순으로 최종 등급까지 빛줄기 개수·굵기·진동이 단계적으로 격상되다 순백 섬광과 함께 폭발하며 대형 손그림 아이콘·옵션을 공개하고 창고에 즉시 보관한다(클릭·Space 스킵 지원).

## 파일 목록
- 새 파일: src/goldSinks.ts
- 새 파일: src/render/goldSinksUi.ts
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/render/lobby.ts

## 눌러 보는 법
- 로비 홈 영웅 초상화 오른쪽 **「💰 골드 공방」** 버튼(또는 키보드 `G`)을 눌러 모달을 연다.
  1. **🛡 출정 장비 보험 탭:** 장착 중인 부위 클릭(또는 일괄 가입)으로 보험 가입 후 로비 홈 버튼 요약(`보험 N부위 · 암시장`)을 확인하고, 던전 출정 후 사망 시 부위별 50% 확률 창고 귀환 및 정산 토스트를 확인한다.
  2. **🎁 암시장 보급 상자 탭:** 3종 중 하나를 개봉해 흔함 → 최종 등급까지 빛줄기·진동이 단계적으로 강해지는 연출(클릭/Space 즉시 공개 스킵), 창고 즉시 지급, 재고 차감 및 10분 자동 입고 타이머(`MM:SS`)를 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` · `Profile`(`src/profile.ts`) · `src/net/sync.ts` · `firestore.rules`: 무변경 (결정론·기존 저장본·파티 동기화 100% 유지).
    - 화면 규칙: `drawGoldWorkshop`/`hitGoldWorkshop`이 `workshopLayout` 공유, `drawHome`/`hitHome`이 `homeLayout` 공유, `shadowBlur` 추가 0건, Firebase 동적 import 유지, PC·모바일 배치 준수.
  - **정적 검증**: 새 파일 2개 + 수정 파일 5개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 기준 공백 오차 0건·괄호/문자열/템플릿 균형·미사용 import/변수·모듈 간 export/import 전수 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 플레이 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`src/sim/`·`Profile`·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.63` (2026-12-16) 항목 추가 (`VERSION = '0.63'`).
- `README.md`: `구현된 것` 맨 위에 `4.63단계 (v0.63 · Gemini NEON 042 · 골드 공방 1/2: 출정 장비 보험 · 암시장 보급 상자 & 단계별 빛줄기 개봉)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.63` 행 추가.
