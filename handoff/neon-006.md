# neon-006 보고서

BASE: 11a0a74
요약: QA 6차(v0.27): 중앙 양쪽·방향별 노트 판정 · 판정 창 축소 · 몬스터 강화 · 직업별 그로기 피니시 · 탐험 의뢰 우측 이동
날짜: 2026-12-13

## 한 일
- **전투 판정 과녁 화면 정중앙 통일 및 양쪽/방향별 노트 구현:** 오른쪽 끝 전용 `◎ 탭` 버튼과 몬스터 옆 별도 퀵 스왑 버튼을 제거하고, PC·모바일 공통으로 화면 정중앙 대칭 판정 레인(`combatLayout().lane`)과 중앙 과녁(`combatLayout().tap`)을 배치했다. 일반 받아치기·연속 공격·후위 지원·스왑 노트는 좌우 양쪽 끝에서 동시에 등장해 정중앙으로 수렴하고, 좌/우 긋기 노트는 왼쪽 긋기는 왼쪽에서만·오른쪽 긋기는 오른쪽에서만 등장한다. 중앙 과녁을 누르면 스왑 판정 때는 스왑, 그 외 판정 때는 탭으로 동작하며 오른쪽 여백은 물약·추후 특수능력 자리로 비워 두었다.
- **리듬 판정 창 전체 타이트화:** `src/judge.ts`의 `windowsFor`를 `Perfect ±30~44ms`, `Great ±66~90ms`, `Good ±104~138ms`, `Bad ±145~188ms`(후위 지원 `45/90/140/195ms`)로 좁히고 `EARLY_IGNORE_MS`(450ms)·`BEAT_EARLY_IGNORE_MS`(240ms)도 맞춰 조정했다.
- **몬스터 전체 강화:** `src/sim/monsters.ts`의 `TIER_SCALE`을 상향해 일반(`hp 150% · dmg 145% · poise 135% · speed +6% · guard +8 · diff +10`), 엘리트(`hp 250% · dmg 180% · poise 190% · speed +15% · guard +12 · diff +22`), 나이트메어(`hp 400% · dmg 230% · poise 270% · speed +28% · guard +18 · diff +38`) 전체 난이도를 끌어올렸다.
- **직업별 그로기 피니시 기믹 및 전용 이펙트 추가:** 공통 난도질을 직업 특색 피니시로 교체했다(모두 그로기 지속 시간에 비례해 약점수·타격수·피해 결정, 행동 게이지 미소모, 기존 `rng` 순서를 건드리지 않는 결정적 약점 좌표 생성).
  - **도적 (약점 찌르기):** 몬스터 몸에 3~7개 약점 원이 나타나며, 클릭·터치 위치가 원 정중앙에 가까울수록 추가 피해(`score` 0~100 → 물리 60~125% + 그로기 시간 보너스)와 단검 관통 섬광(`spawnRogueStab`)이 터진다.
  - **전사 (승리의 일격):** 중앙 차징 원을 꾹 눌러(에너지 흡입 입자 + 차징 아크) 원하는 만큼 차징한 뒤 그어서(또는 PC `Space` 홀드→떼기) 발동하는 1~2회 강타(물리 140~340% + 그로기 시간 비례 추가 피해) + 황금 대참격(`spawnWarriorStrike`). 그로기 종료 직전까지 누르고 있으면 자동 발동된다.
  - **바바리안 (두개골 분쇄):** 상단→하단 수직 긋기(다시 위로 올리면 연속 내려찍기, PC는 `↓`/`S`/`Space`)로 2~5타를 꽂아 넣으며(타당 물리 105~130% + 그로기 시간 보너스), 매 타격마다 수직 도끼 참격과 사방으로 선혈이 튀는 파티클(`spawnBarbarianCrush`)이 연출된다.
- **탐험 화면 의뢰(퀘스트 진행도) 오른쪽 상단 이동:** `src/render/quests.ts`의 `trackerLayout`을 왼쪽에서 오른쪽 상단(모바일은 전체화면 버튼 바로 아래, PC는 오른쪽 위 끝)으로 이동해 왼쪽 상태 줄·파티원 HUD와 분리했다.

## 파일 목록
- 새 파일: 없음
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/judge.ts
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/render/combat.ts
- 수정: src/render/layout.ts
- 수정: src/render/quests.ts
- 수정: src/render/slash.ts
- 수정: src/sim/combat.ts
- 수정: src/sim/constants.ts
- 수정: src/sim/monsters.ts
- 수정: src/sim/types.ts
- 수정: 기획서.md
- 삭제: 없음

## 눌러 보는 법
- **중앙 과녁 & 양쪽/방향별 노트:** 전투에서 적의 받아치기·연속·지원·스왑 공격이 올 때 좌우 양쪽 끝에서 노트가 동시에 중앙 과녁으로 모여드는지, 좌/우 긋기 공격 때는 왼쪽/오른쪽 해당 방향 한쪽에서만 노트가 오는지 확인한다. 모바일/PC 모두 중앙 과녁 클릭·터치로 탭과 스왑(`⇄`)이 동작하는지 확인한다.
- **타이트한 판정 & 몬스터 강화:** 기존보다 좁아진 `Perfect`/`Great`/`Good`/`Bad` 띠와 판정 감각, 그리고 강화된 일반·엘리트·나이트메어 몬스터 체력·피해·무력화를 확인한다.
- **직업별 그로기 피니시:**
  - **도적:** 몬스터를 그로기시킨 뒤 몸 위에 뜬 약점 원 5곳(기본 3초 기준)의 정중앙과 외곽을 각각 눌러 피해 차이와 단검 관통 섬광 이펙트를 확인한다.
  - **전사:** 그로기 시 차징 원을 꾹 눌러 0~100% 에너지가 모이는 연출을 본 뒤 옆으로 그어(또는 `Space` 홀드→떼기) '승리의 일격' 황금 대참격과 차징률 비례 피해를 확인한다.
  - **바바리안:** 그로기 시 위에서 아래로 수직 내려긋기(또는 `↓`/`S`/`Space`)를 3회 반복해 '두개골 분쇄' 수직 참격과 선혈 비산 이펙트를 확인한다.
- **의뢰 우측 상단 이동:** 던전 탐험 화면에서 오른쪽 상단의 `의뢰 ▾` 칩을 눌러(또는 `J`) 펼침 목록이 화면 오른쪽에 깔끔하게 열리는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과:**
    - `src/sim/` 결정론: `DOM`·`Math.random`·`Date`·`Math.exp`·`Math.pow` 미사용. 도적 약점 좌표(`makeGroggySpots`)는 `state.seed`/`monsterId`/`tick` 기반 별도 정수 해시로 계산해 기존 전투·드랍 `rng` 호출 순서를 전혀 바꾸지 않았다.
    - 파티 동기화(`GameState`/`Cmd`): `Monster`의 선택 필드(`groggyTotal`·`groggySpots`)는 기존 `SKIP` 목록에 없어 자동 동기화되며, `Cmd` `groggyHit`의 `score?`·`spot?`은 선택 필드로 하위 호환된다.
    - 저장 호환(`src/profile.ts`): 변경 없음 (`dungeonturn.profile.v1`, `version: 3` 유지).
    - 번들·Firebase·그리기: `src/main.ts`의 동적 `import('./online/online')` 유지, `shadowBlur` 미사용, `L.tap`·`rogueGroggySpots`·`warriorChargeCircle`·`barbarianCrushZone`·`trackerLayout` 모두 그리기와 입력 판정이 동일 함수를 공유.
  - 정적 검사: 수정한 14개 파일 + `handoff/neon-006.md` 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(``) 0건, `.ts` 11개 괄호/문자열/템플릿 짝, 미사용 import 0건, export/import 심볼 정합성 점검 완료.
- 못 확인:
  - 이 환경에 Node/TypeScript가 없어 `npm run typecheck`, `npm run build`, `node scripts/check-diff.mjs` 및 실제 브라우저·모바일 터치·파티 플레이 테스트는 미확인 (GitHub Actions 자동 점검 예정).

## ⚠ 위험 변경
- **파티 동기화(`GameState`·`Cmd`):** `Monster`에 선택 필드 `groggyTotal?`·`groggySpots?`, `CombatFx`에 `finisher?`·`score?`, `Cmd` `groggyHit`에 선택 필드 `score?`·`spot?` 추가 (`src/net/sync.ts` 자동 필드 동기화 대상).
- **저장 형태(`Profile`) / `firestore.rules`:** 변경 없음.

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.27` (2026-12-13) QA 6차 항목 추가 (`VERSION = '0.27'`).
- `기획서.md`: 3번째 줄 머리말(`v0.35`), 5.4절(직업별 그로기 피니시), 5.6절(중앙 과녁·양쪽/방향별 노트·타이트한 판정 창·모바일 통합), 10장 진행 상황(`4.27단계`) 반영.
- `README.md`: 모바일 전투·탐험 조작·전투 대응 표·직업별 그로기 피니시 및 `구현된 것` 맨 위 `4.27단계 (v0.27)` 반영.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.27` 추가 (`11a0a74` 기준 본문 전체 보존).
