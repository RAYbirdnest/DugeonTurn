# neon-057 보고서

BASE: d8673b4
요약: v0.78: 마법사 방어 「비전 방벽 궤도 회전」 개편(공격 주문 그리기 유지) & 운영자 전용 슈퍼계정 테스트 콘솔(GM)
날짜: 2026-12-16

## 한 일
- **마법사(및 비-활 원거리 무기) 방어 패턴 개편 — A안 「비전 방벽 궤도 회전」 (`src/render/rangedDefense.ts`, `src/render/combat.ts`, `src/render/tutorial.ts`)**:
  - 전사의 방패 박스 드래그와 감각이 겹치던 기존 '이동형 안전 지대'를 폐기하고, 화면 중앙 마법사 코어 둘레 원형 궤도의 **청옥 비전 방벽(Arc)**을 클릭·드래그(또는 방향키)로 **360° 회전**시켜 사방에서 날아오는 적 투사체를 받아내는 방위 회전형 방어로 전면 개편했다.
  - 방벽 정중앙 황금 코어(`★`) 정면 포착 또는 충돌 직전 저스트 턴(0.38초 이내 정렬) 시 `Perfect`(피해 0 + 비전 반격)가 발동하며, 연속 공격(`multi`)은 다음 투사체 진입 각도(`2·3…`) 예고, 강공(`parry`)은 곡선 탄도 추적, 스왑(`swap`)은 `R`/스왑 버튼 즉시 정렬을 지원한다.
  - 마법사 공격 시 **별자리 노드 결속(주문 그리기 · 과충전 시전)** (`src/render/spellCircle.ts`)은 그대로 유지했다.
- **운영자 전용 슈퍼계정 & 별도 테스트 콘솔 (`src/admin.ts`, `src/render/adminUi.ts`, `src/main.ts`)**:
  - 기존 Firestore `meta/status` 문서의 `allow` UID 배열에 등록된 운영자 계정으로 로그인할 때만 활성화된다(일반 유저에게는 버튼·단축키·기능 완전 비노출, `firestore.rules` 무변경).
  - 로비·탐험·전투 어느 화면에서나 기존 버튼과 겹치지 않는 전용 **`🛠 GM`** 플로팅 버튼과 **`F9`** 단축키로 3탭 테스트 콘솔을 열 수 있다:
    - **재화·성장:** `+100,000G` / `골드 0` · 현재/전 직업 `Lv 20` / `Lv 1` · 훈련 스킬 10종 `Lv 30` · 은신처 12종 `Lv 5` / `Lv 0` · 상인 5인 우호도 `Lv 3` · 상인 재입고/상자 `3/3` · 축복 쿨타임 `0` · 튜토리얼/온보딩 초기화
    - **장비·재료:** 전체 재료 13종 ×20 · 소모품 세트 · 현재 직업 유일한/매우희귀 풀세트 · 전용 유물 12종 · 보스 제작 8종 · 장신구 4세트(12종) · 유일한 원정대 배낭 · 장착 장비 전체 `+3` 정련 · 창고 비우기
    - **던전·전투:** 무적 모드 ON/OFF · 원킬 모드 ON/OFF(정상 시뮬레이션 처치·드랍·경험치 루트 유지) · HP 100%/디버프 해제 · 게이지 100%/쿨타임 0 · 선두 적 즉시 그로기 · 선두 적 HP 1 · 보스방 앞 즉시 이동 · 던전 지도 전체 밝히기 · 골드 주머니 500G · 즉시 탈출 성공
  - **추후 삭제 방법:** `src/admin.ts`와 `src/render/adminUi.ts` 2개 파일을 삭제하고, `src/main.ts`에서 `ADMIN_HOOK` 주석이 붙은 블록(7곳)만 제거하면 깔끔히 분리된다.

## 파일 목록
- 새 파일: src/admin.ts
- 새 파일: src/render/adminUi.ts
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/render/combat.ts
- 수정: src/render/rangedDefense.ts
- 수정: src/render/tutorial.ts

## 눌러 보는 법
- **마법사 방어 & 주문 그리기 확인:** 로비 → 직업 **마법사** 선택 → 훈련장(또는 던전) 입장 후, ① 행동 게이지 100%에서 중앙 별자리 노드 결속(주문 그리기)이 정상 동작하는지 확인 ② 적 공격 시 중앙 궤도의 청옥 비전 방벽을 마우스/터치 드래그·클릭(또는 방향키)으로 360° 돌려 붉은 투사체를 정중앙 `★`로 반사하는지 확인한다.
- **운영자 슈퍼계정 확인:** Firebase 콘솔 `meta/status` 문서의 `allow` 배열에 운영자 계정 UID(`⚙ 옵션 → 내 계정 ID 복사`)를 넣고 Google 로그인하면, 로비·탐험·전투 화면에 **`🛠 GM`** 버튼이 표시되고 클릭 또는 `F9`로 3탭 테스트 콘솔이 열리는지 확인한다(비등록 계정·게스트에게는 미표시).

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` · `Profile` 저장 키(`dungeonturn.profile.v1`)/`version: 3` · `src/net/sync.ts` · `firestore.rules`: 무변경.
    - 그리기/판정 쌍 일치: `rangedDefense.ts`(`rangedArenaRect`·`orbitGeom`·`rangedSafeZone`) 및 `adminUi.ts`(`adminButtonRect`·`modalLayout`) 동일 좌표 함수 공유 확인.
    - `shadowBlur` 추가 0건, Firebase 동적 import 유지, `src/main.ts` 최상위 실행 경로 TDZ 0건 감사 완료.
  - **정적 검증**: 새 파일 2개 + 수정 파일 7개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 동일 기준(전체 변경 vs 공백 제외 변경 비율) 전 파일 통과·TS 괄호/문자열/템플릿 균형·동일 블록 중복 선언 0건·미사용/누락 import 및 매개변수 0건·`CLASS_KIT_BASES` 전 항목 `ITEM_BASES` 일치 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 궤도 회전 조작·운영자 콘솔 클릭 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`src/sim/`·`Profile` 저장 형태·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.78` (2026-12-16) 항목 추가 (`VERSION = '0.78'`).
- `README.md`: `구현된 것` 맨 위에 `4.78단계 (v0.78 · Gemini NEON 057 · 마법사 방어 「비전 방벽 궤도 회전」 개편 & 운영자 전용 테스트 콘솔)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.78` 행 추가.
