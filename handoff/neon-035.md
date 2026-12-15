# neon-035 보고서

BASE: f6ef1b0
요약: v0.56: 유물 전면 개편 — 기존 일반 유물 전부 제거 및 고유 이름·발동형 패시브 전용 유물 10종 추가
날짜: 2026-12-15

## 한 일
- **전용 유물 10종 데이터 모듈 신설 (`src/sim/artifacts.ts`, `src/sim/types.ts`)**:
  - `Item.artifactId`, `GearBonus.artifacts`, `Hero.artCounters`를 추가하고, 고유 이름과 고유 발동형 패시브를 지닌 전용 유물 10종을 정의했다(무기 유물 3종은 현재 손에 든 활성 무기일 때만 발동).
  - **장신구 3종:** **수호자의 눈물**(`guardianTear`, 매 전투 첫 3회 피격 피해 -35%) · **시간의 모래시계**(`chronosHourglass`, 매 전투 첫 2회 스킬 쿨타임 -30%) · **탐욕의 심장**(`heartOfGreed`, 처치 시 +15G · 최대 체력 4% 회복).
  - **방어구 4종:** **불사조의 잿빛 망토**(`phoenixAshCloak`, 체력 25% 이하 1회 최대 체력 20% 보호막 + 적 화상) · **그림자 추적자의 장화**(`shadowStriderBoots`, 첫 2회 회피율 +25%p · 회피 시 게이지 +30%) · **심연의 철갑**(`abyssalPlate`, 피격 3회마다 받은 피해 40% 반사 + 무력화 15) · **현자의 성좌관**(`sageCrown`, 매 3번째 행동 피해/주문력 +35% · 10% 보호막).
  - **무기 3종:** **처형자의 단두대**(`executionerGuillotine`, 적 체력 40% 이하 피해 +35% · 그로기 추가 참격 50%) · **폭풍의 사냥꾼**(`stormHunterBow`, 매 3번째 행동 방어 무시 번개 화살 +45%) · **별빛의 서**(`starlightTome`, 마법 적중 25% 둔화+화상 · 2회 시전마다 전체 스킬 쿨 -1.0초).
- **기존 일반 유물 전부 제거 & 드랍 전환 (`src/profile.ts`, `src/sim/items.ts`)**:
  - `profile.ts`의 `cleanItem()`에서 `rarity === 'artifact'`이면서 유효한 `artifactId`가 없는 기존 구 유물 아이템을 창고·장비·주머니·결투 카드·파티 페이로드에서 전부 제거하도록 처리했다(골드 환급 없음).
  - `items.ts`에 `makeArtifactItem()`을 추가해 나이트메어 던전(일반 드랍·숨겨진 상자·보스·암시장 고블린 상인)에서 유물 등급이 뜨면 일반 장비 대신 전용 유물 10종 중 하나가 고유 이름·5옵션·고유 패시브와 함께 드랍되도록 전환했고, 보물/배낭이 유물로 굴려지지 않게 차단했다.
- **전투 패시브 발동 & UI 표기 연동 (`src/sim/inventory.ts`, `src/sim/combat.ts`, `src/render/inventory.ts`, `src/main.ts`)**:
  - `combat.ts`에서 10종 유물 패시브 전부 전투 로그(`perk`)·보호막·반사·쿨타임·회피·그로기 추가 참격·골드 주머니에 연동하고 조우/전투 종료 시 `artCounters`를 초기화했다.
  - 가방 칸·장비 칸·아이템 상세창·스탯창 특수 옵션 바(`★ 유물 N종`)·일반 던전 입장 제한 메시지에 전용 유물의 고유 이름과 패시브를 표시하도록 반영했다.

## 파일 목록
- 새 파일: src/sim/artifacts.ts
- 수정: src/sim/types.ts
- 수정: src/sim/items.ts
- 수정: src/sim/inventory.ts
- 수정: src/sim/combat.ts
- 수정: src/profile.ts
- 수정: src/render/inventory.ts
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: README.md
- 수정: GEMINI.md

## 눌러 보는 법
- **구 유물 자동 정리 확인:** 기존 저장본에 구 유물 아이템(일반 장비 베이스의 빨간 유물)이 있던 계정으로 접속하면 로드 즉시 창고·장비·안전 주머니에서 모두 깔끔하게 제거되는지 확인한다.
- **전용 유물 드랍 & 표시 확인:** 나이트메어 던전의 보스·숨겨진 상자·고블린 상인·드랍에서 유물이 등장할 때 `[유물] 수호자의 눈물`처럼 고유 이름과 `★ 유물 패시브 (...)`가 표시되고, 가방·장비 칸·스탯창(`★ 유물 N종`)에도 고유 이름과 패시브가 정상 출력되는지 확인한다.
- **유물 패시브 전투 발동 확인:** 전용 유물을 장착한 상태로 로비 **🎯 훈련장** 또는 던전 전투에 들어가 패시브 발동 로그(예: `수호자의 눈물! 받는 피해 -35% (1/3)`, `시간의 모래시계! 쿨타임 -30%`, `현자의 성좌관!`, `처형자의 단두대!`, `폭풍의 사냥꾼!`, `별빛의 서!`)와 실제 효과가 정상 작동하는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` 순수성: `artifacts.ts` 포함 전 `src/sim/` 파일에 DOM·`Math.random`·`Date`·`Math.exp`/`pow` 미사용, 비유물 전투 난수 호출 순서 유지, 모듈 순환 참조 0건.
    - 저장 형태(`Profile`·`Item`) 호환: `Item.artifactId?` 선택 필드 추가, `cleanItem()`에서 구 유물(`artifactId` 없음) 일괄 제거 및 신규 전용 유물 검증 완료(저장 키·`version: 3`·`src/net/sync.ts`·`firestore.rules` 무변경).
    - 화면 규칙: `shadowBlur` 신규 추가 0건, Firebase 동적 import 유지, PC·모바일 인벤토리/스탯창 레이아웃 준수.
  - **정적 검증**: 새 파일 1개 + 수정 파일 10개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 기준 공백 오차 0건·괄호/문자열/템플릿 균형·TS2300 중복 선언 0건·미사용 import/변수 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 플레이 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- **저장 데이터 정리(`Item.artifactId` 추가 · 구 유물 일괄 제거, `src/sim/types.ts`, `src/profile.ts`)**: `Item`에 선택 필드 `artifactId?: ArtifactId`를 추가하고, 기존 저장본의 구 유물 아이템(`rarity === 'artifact'`이면서 `artifactId`가 없는 항목)을 `cleanItem()` 로드 시 골드 환급 없이 일괄 삭제한다(사용자 사전 확인 완료). 저장 키·`version: 3`·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음.

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.56` (2026-12-15) 항목 추가 (`VERSION = '0.56'`).
- `README.md`: `구현된 것` 맨 위에 `4.56단계 (v0.56 · Gemini NEON 035 · 개편 3/3: 유물 전면 개편 — 구 유물 제거 & 고유 패시브 전용 유물 10종)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.56` 행 추가.
