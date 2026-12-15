# neon-036 보고서

BASE: 38e7062
요약: v0.57: 접속 시 이전 채팅 이력 숨김 · 특수 파밍처 드랍 너프(유물 1% 고정) · 탈출 경험치 너프 · 던전 이벤트 10종 추가(총 22종)
날짜: 2026-12-15

## 한 일
- **접속 시 이전 채팅 이력 비우기 (`src/online/social.ts`)**:
  - 로그인·접속 직후(`start()`) 각 채팅 채널(전체·파티·귓속말)의 첫 스냅샷에 들어 있던 기존 메시지 ID를 기록해 화면에 표시하지 않고, 접속 이후 새로 올라오는 메시지만 실시간으로 표시하도록 수정했다(DB·보안 규칙·타 유저 채팅 흐름 무영향, 시계 오차 방어 포함).
- **특수 파밍처 고등급 장비 드랍률 너프 & 유물 드랍 1% 고정 (`src/sim/items.ts`, `src/sim/populate.ts`, `src/sim/sites.ts`)**:
  - 나이트메어 던전의 **보스 몬스터 · 숨겨진 보물상자 · 잠긴 방 금고 · 암시장 고블린 상인 · 일반 드랍** 모두 유물 드랍 확률을 **정확히 1%로 고정**했다(`noArtifact` 플래그로 보스·상자의 보조 슬롯에서 유물이 중복 롤링되지 않게 차단).
  - 보스(유일한 17%+행운 · 전설적 27%), 숨겨진 보물상자(유일한 21%+행운 · 전설적 나머지 · 보조 3칸 `uncommon` 이상), 잠긴 방 금고(승급 확률 20%→10%, 일반 8%→4%), 고블린 상인(나이트메어 유물 1%·유일한 10%·전설적 20% / 일반 전설적 4%), 피의 제단(승급 확률 하향)의 고등급 드랍률을 전반적으로 하향 조정했다.
- **던전 탈출 성공 시 경험치 너프 (`src/sim/constants.ts`, `src/sim/perks.ts`)**:
  - `RUN_XP_SCALE_PCT = 70`, `ESCAPE_XP_BONUS_PCT = 5`(기존 20%), `DEATH_XP_PCT = 45`(기존 50%)로 조정해 탈출 성공 시 획득 경험치를 기존 대비 약 38% 하향했다.
- **신규 던전 이벤트 10종 추가 — 총 22종 (`src/sim/types.ts`, `src/sim/sites.ts`, `src/sim/inventory.ts`, `src/sim/populate.ts`, `src/sim/constants.ts`)**:
  - **피의 성배 · 무너진 연금술실 · 고대 석판 · 떠돌이 대장장이의 모루 · 속삭이는 우물 · 가시덩굴 제단 · 유령의 체스판 · 얼어붙은 성유물함 · 밀수꾼의 비밀 창고 · 전몰 기사의 묘비** 10종을 추가하고, `SITE_COUNT`를 일반 6곳 · 나이트메어 7곳으로 확대했다.
  - 이벤트 전용 임시 버프(`buffCdrPct` · `buffArmorPct` · `buffDebuffResPct` · `buffCritPct` · `buffLuck`)와 골드 주머니 비용 선택지(`goldCost`)를 `recomputeHero`·`siteOptions`에 연동했다.

## 파일 목록
- 수정: src/online/social.ts
- 수정: src/sim/constants.ts
- 수정: src/sim/perks.ts
- 수정: src/sim/types.ts
- 수정: src/sim/items.ts
- 수정: src/sim/inventory.ts
- 수정: src/sim/sites.ts
- 수정: src/sim/populate.ts
- 수정: src/patchNotes.ts
- 수정: README.md
- 수정: GEMINI.md

## 눌러 보는 법
- **채팅 이력 정리 확인:** Google 로그인으로 로비에 접속했을 때 왼쪽 아래 채팅 상자(전체·파티)와 소셜 → 채팅/귓속말에 이전 대화 기록이 비어 있고, 접속 이후 새로 입력한 메시지만 즉시 표시되는지 확인한다.
- **신규 던전 이벤트 10종 확인:** 던전에 입장해 탐험하며 다이아몬드(◆) 이벤트 자리와 상호작용(`E`/`F`/`Space`)해 신규 10종(피의 성배·연금술실·고대 석판·야전 모루·속삭이는 우물·가시덩굴 제단·유령의 체스판·성유물함·밀수꾼 창고·전몰 기사의 묘비)이 등장하고 스탯 조건·골드 비용·버프가 정상 작동하는지 확인한다.
- **드랍·경험치 너프 확인:** 보스·숨겨진 상자·잠긴 방·고블린 상인에서 고등급 장비 빈도가 내려갔는지, 탈출 성공 결과 화면에서 획득 경험치가 기존보다 완만하게 오르는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` 순수성: DOM·`Math.random`·`Date`·`Math.exp`/`pow` 미사용, 모듈 순환 참조 0건.
    - 저장 형태(`Profile`)·`src/net/sync.ts`·`firestore.rules`: 무변경(신규 이벤트 버프는 판 내 임시 선택 필드로 저장 데이터 무영향).
    - 화면 규칙: `shadowBlur` 추가 0건, Firebase 동적 import 유지.
  - **정적 검증**: 수정 파일 11개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 기준 공백 오차 0건·괄호/문자열/템플릿 균형·TS2300 중복 선언 0건·미사용 import/변수 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 플레이 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`Profile` 저장 형태·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.57` (2026-12-15) 항목 추가 (`VERSION = '0.57'`).
- `README.md`: `구현된 것` 맨 위에 `4.57단계 (v0.57 · Gemini NEON 036 · 개편 1/3: 채팅 이력 정리 · 드랍/유물 1% 너프 · 탈출 경험치 너프 · 이벤트 10종 추가)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.57` 행 추가.
