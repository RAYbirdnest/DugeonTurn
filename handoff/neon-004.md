# neon-004 보고서

BASE: ba6572a
요약: QA 4차(v0.25): 모바일 전투 전용 탭 버튼 · 글자 크기 넘침/겹침 수정 · 주요 텍스트 볼드
날짜: 2026-12-13

## 한 일
- **모바일·터치 전투 전용 `◎ 탭` 버튼 추가:** 전투 화면 오른쪽 물약·투척 위 고정 자리(태블릿 등 큰 터치 화면은 후퇴 위)에 전용 `◎ 탭` 버튼을 배치해 받아치기·연속 공격·후위 지원 공격 시 공격 색으로 강조되고 누르면 즉시 판정(`onTap()`)이 들어가게 했다. 기존처럼 버튼 밖 화면 빈 곳을 탭하는 방식도 그대로 유지하고, 처음 보는 공격 설명 카드의 터치 안내 문구도 맞췄다.
- **모든 화면의 글자 넘침·겹침 해소 (`글자 크기` 크게·아주 크게 대응):** `fontPx(size, maxPx?)`에 칸 높이 상한을 추가하고 `theme.ts` 공통 위젯(`font`·`txt`·`fit`·`wrap`·`richText`·`drawLineBlock`·`panel`·`button`·`tabs`·`chip`·`drawToasts`)과 모든 렌더러(`combat`·`inventory`·`hideout`·`lobby`·`render`·`quests`·`sitePrompt`·`news`·`overlays`·`social`·`trade`·`spectate`)에 실제 픽셀 기준 줄간격·상한·영역 클리핑을 적용했다. `render.ts`와 `social.ts`에 남아 있던 `fontPx`를 거치지 않는 직접 `ctx.font` 지정도 정리했다.
- **중요 텍스트 볼드 강조:** 직업 스탯 칩·스탯 설명·스킬 예상 피해·장비 상세 옵션 및 합계·전투 버튼 수치(계수/예상 피해·소모품 수·후퇴 확률·막기 확률)·탐험 HUD 체력/상태 줄·의뢰 진행 및 보상·은신처 효과·거래 가격/상태 등 핵심 수치와 라벨을 굵은 글씨로 강조해 가독성을 높였다.

## 파일 목록
- 새 파일: 없음
- 수정: GEMINI.md
- 수정: README.md
- 수정: 기획서.md
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/render/combat.ts
- 수정: src/render/hideout.ts
- 수정: src/render/inventory.ts
- 수정: src/render/layout.ts
- 수정: src/render/lobby.ts
- 수정: src/render/news.ts
- 수정: src/render/overlays.ts
- 수정: src/render/quests.ts
- 수정: src/render/render.ts
- 수정: src/render/sitePrompt.ts
- 수정: src/render/social.ts
- 수정: src/render/spectate.ts
- 수정: src/render/theme.ts
- 수정: src/render/trade.ts
- 삭제: 없음

## 눌러 보는 법
- **모바일 탭 버튼:** `?ui=mobile` 또는 휴대폰 가로 화면으로 던전에 들어가 전투를 시작하면 오른쪽 물약·투척 위에 `◎ 탭` 버튼이 보인다. 받아치기·연속 공격·후위 지원 공격 노트가 과녁에 겹칠 때 `◎ 탭` 버튼(또는 화면 빈 곳)을 눌러 판정을 확인한다.
- **글자 크기 넘침·겹침:** 로비 오른쪽 위 ⚙ `옵션`에서 `글자 크기`를 `크게`·`아주 크게`로 바꾼 뒤, 로비 홈·직업/퍽/스킬(스탯 칩 팝업 포함)·창고/장비·은신처·상인·거래·소셜(채팅·결투장)·확성기(패치노트)·의뢰 창·탐험(단축 막대·의뢰 펼침·이벤트 창·지도·결과 화면)·전투 화면을 PC와 `?ui=mobile`에서 둘러보며 글자가 칸을 넘치거나 겹치지 않는지 확인한다.
- **중요 텍스트 볼드:** 직업 탭 스탯 칩·스킬 예상 피해, 인벤토리 능력치·장비 상세 옵션, 전투 버튼 수치·상대 막기 확률, 상인·의뢰·결투장 카드의 핵심 수치가 굵게 보이는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과:** `src/sim/` 미수정(결정론·난수 순서·파티 동기화 영향 없음), `src/profile.ts`·저장 구조 미수정, Firebase 동적 import 유지, `shadowBlur` 미사용, `combatLayout().tap`을 `drawButtons`(그리기)와 `main.ts pointerdown`(판정)이 동일 좌표로 공유.
  - 정적 검사: 수정한 `.ts` 16개 전체의 괄호/문자열/템플릿 짝, 미사용 import 및 신규 지역 변수, `strict` null narrowing(`tapCheck`), raw `ctx.font` 제거, UTF-8(BOM 없음)·LF·이모지 무결성 점검 완료.
  - 모바일 가로 해상도(640×360 ~ 915×412)에서 `tap` 버튼과 `topBar`·`fullscreenButton`·`potion` 좌표가 겹치지 않음을 수치 검증.
- 못 확인:
  - 이 환경에 Node/TypeScript가 없어 `npm run typecheck`, `npm run build` 및 실제 브라우저·휴대폰 플레이 테스트는 미확인 (muse가 `typecheck`·`build` 검증 예정).

## ⚠ 위험 변경
- 없음 (화면 배치·렌더링·문서와 `main.ts`의 `L.tap` 클릭 연결 1줄만 변경. 저장 형태·파티 동기화·`firestore.rules`·난수 순서·의존성 미변경)

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.25` (2026-12-13) QA 4차 항목 추가 (`VERSION = '0.25'`).
- `기획서.md`: 3번째 줄 머리말(`v0.33`), 5.9절 모바일 전용 탭 버튼, 7.14절 글자 크기 넘침 수정·볼드, 10장 진행 상황(`4.25단계`·`4.24단계`) 반영.
- `README.md`: 휴대폰 전투 조작에 `◎ 탭` 버튼 추가, `구현된 것` 맨 위에 `4.25단계 (v0.25)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.25` 추가 (`ba6572a` 기준 0.2 패치/무결성 규칙 2줄 보존).
