# neon-009 보고서

BASE: 6cb0dbb
요약: v0.30: 탐험 카메라 1.5× 기본 확대(옵션 조절) · 선술집 로비 배경 · 상인 초상화 확대
날짜: 2026-12-14

## 한 일
- **탐험 화면 카메라 확대 및 옵션 조절 (`src/render/layout.ts`, `src/render/render.ts`, `src/render/lobby.ts`, `src/main.ts`):**
  - 기존 32px 고정 타일을 `UI.mapZoom` 기반 카메라 확대(기본 `1.5×`, 타일 48px)로 변경해 PC와 모바일 모두에서 영웅·몬스터 원형 토큰과 오브젝트를 선명하게 식별할 수 있게 했다(HUD·버튼·배지는 화면 좌표 고정 유지).
  - `옵션 → 조작` 패널에 `던전 확대` (`1.0× · 1.25× · 1.5× · 1.75× · 2.0×`) 조절 버튼을 추가하고 브라우저 설정(`dungeonturn.settings`)에 저장한다.
- **다크 판타지 선술집 로비 배경 적용 (`public/assets/bg/lobby_tavern.webp`, `src/render/lobbyBg.ts`, `src/render/lobby.ts`, `src/main.ts`):**
  - 다크 판타지 선술집 내부 일러스트(1280×720, 17.5 KB WebP, AI 표시 제거·부드러운 흐림·어두운 비네트 후처리)를 제작해 앱 시작 시 선로딩하고, 로비 모든 화면에 cover 비율과 불씨 연출로 표시한다(미로드·오류 시 기존 석벽 배경 폴백).
- **상인 초상화 확대 (`src/render/lobby.ts`):**
  - 상인 탭 왼쪽 상인 카드 3장의 초상화를 카드 높이에 맞춰 약 1.7~2배 확대하고 우호도·게이지를 초상화 오른쪽으로 재배치했으며, 오른쪽 상인 소개·의뢰 패널의 초상화도 PC 최대 112px·모바일 최대 80px로 키웠다.

## 파일 목록
- 새 파일: public/assets/bg/lobby_tavern.webp
- 새 파일: src/render/lobbyBg.ts
- 수정: GEMINI.md
- 수정: README.md
- 수정: 기획서.md
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/render/layout.ts
- 수정: src/render/lobby.ts
- 수정: src/render/render.ts
- 삭제: 없음

## 눌러 보는 법
- **선술집 로비 배경:** 게임을 켜면 로비 홈과 각 탭 뒤에 흐릿한 선술집 벽난로·샹들리에 배경과 떠오르는 불씨가 자연스럽게 깔리는지 확인한다.
- **던전 카메라 확대 + 옵션 조절:**
  - 바로 던전에 입장해 기본 1.5× 확대 상태에서 영웅·몬스터 원형 토큰·상자·문·포탈이 또렷하게 보이는지 확인한다.
  - 로비 `⚙ 옵션 → 조작` 맨 아래 `던전 확대`의 `−`/`+` 버튼으로 `1.0×`~`2.0×`를 바꾸고 던전에 들어가 배율이 즉시 반영되고 새로고침 후에도 유지되는지 PC와 `?ui=mobile`에서 확인한다.
- **상인 초상화 확대:** 로비 `상인` 탭에서 왼쪽 상인 카드 3장과 오른쪽 상인 소개·의뢰 패널의 상인 초상화가 겹침 없이 크게 표시되는지 PC와 `?ui=mobile`에서 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과:**
    - `src/sim/` 미수정(시뮬레이션 결정론·난수 순서 영향 없음).
    - `GameState`·`Cmd`·파티 동기화(`src/net/sync.ts`) 및 저장 형태(`Profile`, `dungeonturn.profile.v1`, `version: 3`) 미수정(`mapZoom`은 기기 설정 `dungeonturn.settings`에만 저장).
    - Firebase 동적 import 유지, `shadowBlur` 미사용, `optionsLayout`·`drawOptions`·`hitOptions` 및 `merchLayout`·`drawMerchantTab`·`hitMerchant` 배치 함수 공유 확인.
    - 에셋 `public/assets/bg/lobby_tavern.webp`: 1280×720 WebP, 17.5 KB, 우측 하단 AI 표시 제거·흐림·어두운 비네트 검증 완료.
  - 정적 검사: 텍스트 파일 10개 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건), `.ts` 6개 파일 괄호/문자열/템플릿 짝·블록 스코프 중복 선언 0건·미사용 import/변수 0건·export/import 심볼 일치 점검 완료.
- 못 확인:
  - 이 환경에 Node.js/TypeScript가 없어 `npm run typecheck`, `npm run build`, `node scripts/check-diff.mjs` 및 실제 브라우저·모바일 가로 화면 렌더링은 미확인 (GitHub Actions 자동 점검 예정).

## ⚠ 위험 변경
- 없음 (`src/sim/`, `Profile`, `src/net/sync.ts`, `firestore.rules`, 외부 의존성 미변경)

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.30` (2026-12-14) 항목 추가 (`VERSION = '0.30'`).
- `기획서.md`: 3번째 줄 머리말(`v0.38`) 및 10장 진행 상황(`4.30단계`) 반영.
- `README.md`: `구현된 것` 맨 위 `4.30단계 (v0.30)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.30` 추가.
