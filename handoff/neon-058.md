# neon-058 보고서

BASE: 0fc0967
요약: v0.79: 전반 안정화 패치 — 경매장·1:1 거래 유물/정련/각인 보존 및 보석 세공사·결투장·마법사 방어·GM 콘솔 버그 8건 수정
날짜: 2026-12-17

## 한 일
- **경매장·1:1 거래 아이템 속성 유실 수정 (`src/online/online.ts`, `src/profile.ts`)**:
  - 서버 전송용 `plainItem()`에 누락돼 있던 `name` · `artifactId` · `rerollCount` · `enhance` · `infusion` 5개 속성을 모두 보존하도록 수정해, 경매장 등록/구매/취소 및 1:1 거래 시 전용 유물이 삭제되거나 대장간 정련(`+1~+3`)·특성 각인·네임드 이름·재감정 횟수가 사라지던 치명적 버그를 해결했다.
  - `cleanItem`을 `src/profile.ts`에서 내보내 `toListing()` · `toTrade()` · `fetchListings()`에서 서버 아이템을 안전하게 정제·필터링하도록 보강했다.
- **보석 세공사 오린 `craftJewel()` 아이템 ID 중복 발급 수정 (`src/main.ts`)**:
  - `addToStash` 콜백에 얕은 복사본을 넘겨 `nextItemId`가 증가하지 않던 버그를 수정해, 장신구를 연속 제작해도 아이템 ID가 충돌하지 않도록 했다.
- **결투장 고스트 무기 정련·공격력 옵션 반영 (`src/duel.ts`)**:
  - `rivalDef()`의 무기 피해 계산에 `h.gear.atkMain` · `h.gear.atkSub`를 더해 대장간 정련(`+1~+3`)과 물리 공격력 옵션이 결투장 고스트에 정상 반영되도록 수정했다.
- **마법사 방어 「비전 방벽 궤도 회전」 클리핑 & 키보드 상태 검증 수정 (`src/render/rangedDefense.ts`, `src/main.ts`)**:
  - 훈련장·튜토리얼 창 모드(`!windowless`)에서 투사체와 붉은 예고 섹터가 아레나 프레임 바깥으로 삐져나오던 문제를 `playFieldRect` 클리핑과 `outerDist` 보정으로 해결했다.
  - 전투 키보드 입력(`ArrowLeft`/`A` · `ArrowRight`/`D` · `ArrowUp` · `ArrowDown`/`S`)에서도 `rangedDodge.startTick` 일치를 확인하도록 통일했다.
- **운영자 테스트 콘솔(GM) 버그 4건 수정 (`src/admin.ts`, `src/main.ts`)**:
  - `adminForceGroggy`: `groggyTotal` · `groggyHitsMax` · 도적 약점 원(`groggySpots`) 생성 및 진행 중 적 공격 체크 취소를 함께 처리하도록 보강했다.
  - `adminContext` / `instantEscape`: 훈련장·결투장·파티 게스트에서는 던전 전용 액션(`즉시 탈출`·`보스방 이동`·`지도 밝히기` 등)을 비활성화해 훈련장/결투장 상태 오염을 차단했다.
  - `enhanceWornMax`: 장착 장비 전체 `+3` 정련 시 출정 장비 보험 지문(`refreshInsuredAfterReroll`)을 갱신해 보험이 무효화되지 않도록 수정했다.
  - `adminUi.open` 상태일 때 로비 홈·소셜 채팅의 HTML 입력창(`placeChatInput`)을 숨겨 모달 위에 겹치지 않도록 수정했다.

## 파일 목록
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/admin.ts
- 수정: src/duel.ts
- 수정: src/main.ts
- 수정: src/online/online.ts
- 수정: src/patchNotes.ts
- 수정: src/profile.ts
- 수정: src/render/rangedDefense.ts

## 눌러 보는 법
- **경매장·1:1 거래 속성 보존 확인:** 대장간 정련(`+1~+3`)·특성 각인 장비나 전용 유물을 경매장에 올렸다가 취소하거나 1:1 거래로 주고받은 뒤, 정련·각인·유물 패시브·고유 이름이 그대로 유지되는지 확인한다.
- **보석 세공사 연속 제작 확인:** 상인 → **보석 세공사 오린**에서 장신구를 2개 이상 연속 제작한 뒤 창고에서 각각 개별 선택·장착·판매가 정상 동작하는지 확인한다.
- **마법사 궤도 방어 & GM 콘솔 확인:** 훈련장(창 모드)에서 마법사 방어 투사체가 프레임 안쪽에서 깔끔히 렌더링되는지 확인하고, 운영자 계정으로 `🛠 GM` 모달을 열었을 때 채팅 입력창이 겹치지 않는지·도적 `즉시 그로기` 시 약점 원이 뜨는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` · `Profile` 저장 키(`dungeonturn.profile.v1`)/`version: 3` · `src/net/sync.ts` · `firestore.rules`: 무변경.
    - 그리기/판정 쌍 일치 및 `shadowBlur` 추가 0건, Firebase 동적 import 유지, `src/main.ts` 최상위 실행 경로 TDZ 0건 감사 완료.
  - **정적 검증**: 수정 파일 9개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 동일 기준(전체 변경 vs 공백 제외 변경 비율) 전 파일 통과·전체 `import`/`export` 심볼 교차 검증 오류 0건·TS 괄호/문자열/템플릿 균형·동일 블록 중복 선언 0건·미사용 import/매개변수 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 경매장/거래/훈련장 클릭 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`src/sim/`·`Profile` 저장 형태·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.79` (2026-12-17) 항목 추가 (`VERSION = '0.79'`).
- `README.md`: `구현된 것` 맨 위에 `4.79단계 (v0.79 · Gemini NEON 058 · 전반 안정화 패치: 거래/경매장 유물·정련·각인 보존 & 보석 세공사·결투장·마법사 방어·GM 콘솔 버그 8건 수정)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.79` 행 추가.
