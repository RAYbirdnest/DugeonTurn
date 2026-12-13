# neon-007 보고서

BASE: 4e66a17
요약: v0.28: 직업 4종·상인 3종 초상화 일러스트 · 현재 접속자 표시 · 몬스터 이미지 선로딩
날짜: 2026-12-13

## 한 일
- **직업 4종·상인 3종 다크 판타지 손그림 초상화 일러스트 제작 및 연결:**
  - 기존 몬스터 일러스트와 동일한 다크 판타지 화풍으로 직업 4종(`warrior.webp`, `barbarian.webp`, `rogue.webp`, `ranger.webp`)과 상인 3종(`npc_potion.webp`, `npc_weapon.webp`, `npc_armor.webp`)을 제작하고, 512×512 WebP(품질 82, 파일당 23.9~35.3 KB, 총 218.6 KB, 우측 하단 반짝이 워터마크 크롭 제거)로 `public/assets/portraits/`에 저장했다.
  - `src/render/portraitImages.ts` 로더를 신설하고 `src/render/portrait.ts`의 `drawHeroFace`·`drawNpcFace`에 연결했다. 영웅 초상화는 체력이 줄수록 짙어지는 핏빛 비네트(5단계), 피격 시 흔들림과 붉은 번쩍임, 회복 시 초록 물듦, 쓰러짐 시 흑백 처리를 일러스트 위에 겹쳐 표현한다.
- **현재 접속자 수 표시 (로비 상단 바 & 소셜 내 정보):**
  - `src/online/social.ts`에서 로그인 후 본인 접속 신호(`seen`) 기록 직후 및 60초 주기로 `players` 컬렉션의 최근 활동(`ONLINE_MS = 3분 30초` 이내) 문서 수를 `getCountFromServer`로 집계해 `SocialState.onlineCount`에 반영했다.
  - `src/render/lobby.ts`의 `drawLobbyChrome`에서 로비 홈·옵션 화면의 비어 있는 오른쪽 위 슬롯과 여유 공간이 있는 하위 탭 상단에 `● 접속 N명` 배지를 표시하고, `src/render/social.ts`의 내 정보 카드에도 전체 접속 인원 수를 함께 표시했다.
- **전투 조우 시 몬스터 도트 일시 표시(깜빡임) 버그 수정:**
  - `src/main.ts` 앱 시작 직후 `preloadMonsterImages()`와 `preloadPortraitImages()`를 즉시 호출해 로비에 머무는 동안 19종 몬스터와 7종 초상화 WebP를 미리 내려받도록 변경했다.
  - `src/render/monsterImages.ts`에서 `img.decode()` 완료 후 `'ready'`로 전환하고, 네트워크 로딩(`'loading'`) 중에는 도트 폴백으로 잠깐 그렸다가 바뀌는 깜빡임을 억제해 첫 전투 조우 순간부터 완성된 일러스트가 바로 나타나도록 수정했다.

## 파일 목록
- 새 파일: public/assets/portraits/barbarian.webp
- 새 파일: public/assets/portraits/npc_armor.webp
- 새 파일: public/assets/portraits/npc_potion.webp
- 새 파일: public/assets/portraits/npc_weapon.webp
- 새 파일: public/assets/portraits/ranger.webp
- 새 파일: public/assets/portraits/rogue.webp
- 새 파일: public/assets/portraits/warrior.webp
- 새 파일: src/render/portraitImages.ts
- 수정: GEMINI.md
- 수정: README.md
- 수정: 기획서.md
- 수정: src/main.ts
- 수정: src/online/social.ts
- 수정: src/online/socialTypes.ts
- 수정: src/patchNotes.ts
- 수정: src/render/lobby.ts
- 수정: src/render/monsterImages.ts
- 수정: src/render/portrait.ts
- 수정: src/render/social.ts
- 삭제: 없음

## 눌러 보는 법
- **초상화 일러스트 (직업 4종·상인 3종):**
  - 로비 홈 가운데 영웅 초상화, `직업·퍽·스킬` 탭의 전사·바바리안·도적 카드, `상인` 탭의 약초상 엘라·대장장이 브론·방어구상 하넬 카드 및 오른쪽 상인 소개 패널에서 새 일러스트를 확인한다.
  - 던전 탐험·전투 중 체력이 깎일 때 초상화 테두리에 핏빛 비네트가 짙어지고, 피격 시 붉은 번쩍임·회복 시 초록 번쩍임·사망 시 흑백으로 변하는지 확인한다.
- **현재 접속자 표시:**
  - Google 로그인 후 로비 홈·옵션 화면 오른쪽 위와 하위 탭 상단 골드 왼쪽(`● 접속 N명`), 그리고 `소셜` 탭 왼쪽 `내 정보` 카드의 `전체 접속 N명` 표시를 PC와 `?ui=mobile`에서 확인한다.
- **몬스터 도트 깜빡임 수정:**
  - 새로고침(`Ctrl+Shift+R`) 후 첫 던전에 들어가 첫 몬스터와 조우할 때 도트 그림이 잠깐 비치지 않고 즉시 몬스터 일러스트로 표시되는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과:**
    - `src/sim/` 미수정(시뮬레이션 결정론 및 기존 난수 호출 순서 영향 없음).
    - 파티 동기화(`GameState`·`Cmd`) 및 저장 형태(`Profile`, `dungeonturn.profile.v1`, `version: 3`) 미수정.
    - Firebase 동적 `import('./online/online')` 유지(`main.ts`에서 Firebase 직접 import 없음), `shadowBlur` 미사용.
    - 에셋 규격: 초상화 7종 모두 512×512 WebP, 파일당 23.9~35.3 KB(80 KB 이하), 네 모서리·외곽 영역 반짝이 워터마크 제거 확인.
  - 정적 검사: 수정·신설한 모든 텍스트 파일(12개) UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 무결성, `.ts` 8개 파일의 괄호/문자열/템플릿 리터럴 짝, 미사용 import/변수 0건, export/import 심볼 일치 점검 완료.
- 못 확인:
  - 이 환경에 Node/TypeScript가 없어 `npm run typecheck`, `npm run build`, `node scripts/check-diff.mjs` 및 실제 브라우저·Firebase 실시간 집계·모바일 화면 렌더링은 미확인 (GitHub Actions 자동 점검 예정).

## ⚠ 위험 변경
- 없음 (`src/sim/`, `Profile`, `src/net/sync.ts`, `firestore.rules`, 외부 의존성 미변경. 기존 `firestore.rules`의 `players/{uid}` 로그인 읽기 권한을 그대로 사용해 `getCountFromServer` 집계를 수행하므로 규칙 수정도 불필요)

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.28` (2026-12-13) 항목 추가 (`VERSION = '0.28'`).
- `기획서.md`: 3번째 줄 머리말(`v0.36`), 5.9절(포트레이트 일러스트 및 상태 오버레이), 6.1절(직업별 포트레이트 일러스트), 7.8절(상인 얼굴 일러스트), 10장 진행 상황(`4.28단계`) 반영.
- `README.md`: 로비 홈 설명(현재 접속자 수) 및 `구현된 것` 맨 위 `4.28단계 (v0.28)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.28` 추가 (`4e66a17` 기준 본문 전체 보존).
