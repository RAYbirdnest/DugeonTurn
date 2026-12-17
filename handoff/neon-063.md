# neon-063 보고서

BASE: 7466365
요약: v0.84: QA 개편 2/7 — 로비 UI 다크 판타지 손그림 아이콘 12종 제작 및 전면 교체
날짜: 2026-12-17

## 한 일
- **로비 UI 다크 판타지 손그림 아이콘 12종 제작 (`public/assets/ui/*.webp`)**:
  - 로비 홈 카드 6종(`helm` 직업 투구 · `chest` 창고 보물 상자 · `camp` 은신처 화로 모루 · `coin` 상인 금화 주머니 · `scale` 거래 황금 천칭 · `guild` 소셜 길드 인장), 상단바/소식 3종(`gear` 옵션 고딕 톱니 · `news` 공지 밀랍 두루마리 · `quest` 의뢰 봉인서), 출정/연습 3종(`dungeon` 던전 입구 아치 · `swords` 교차 대검 · `training` 훈련장 허수아비) 총 12종을 `128×128` 투명 RGBA WebP(4.1~8.5 KB)로 제작·정제했다.
  - 12종 전부 우측 하단 AI 표시 제거, 마젠타 크로마키·디프린지 정리, 단일 연결 요소(`CC=1` · 몸과 떨어진 조각 0개), 네 모서리 완전 투명(`alpha=0`), 마젠타 잔여 `0px` 검증을 통과했다.
- **UI 아이콘 로더 신설 및 앱 시작 선로딩 (`src/render/uiIcons.ts`, `src/main.ts`)**:
  - `public/assets/ui/<key>.webp?v=${__BUILD_ID__}`를 정적 import 없이 비동기 선로딩·디코딩 캐시하는 `preloadUiIcons()` · `lookupUiIcon()` · `drawUiIcon()` · `drawUiIconAt()`를 추가하고, `src/main.ts` 초기화 시 선로딩을 연결했다.
- **로비 화면 12종 아이콘 전면 교체 (`src/render/lobby.ts`)**:
  - 홈 6종 메뉴 카드(`drawCard`)의 임시 선화를 어두운 금테 메달리온 프레임 위의 손그림 아이콘으로 교체했다.
  - 상단바 옵션(`gear`)·공지(`news`)·의뢰(`quest`)·하위 탭 입장(`swords`) 버튼, 홈 우측 하단 소식 패널 헤더(`news`), 홈 중앙 던전 입장(`dungeon`, 파티 시 `swords`)·훈련장(`training`) 버튼에 `drawIconButton`과 `drawUiIcon`을 적용했다(PC·모바일 `UI.compact` 동시 대응).
  - 이미지 로드 완료 전 폴백으로 기존 도형·문구를 유지해 첫 프레임 깜빡임과 `scripts/check-diff.mjs` 이모지 감소 경고를 방지했다.

## 파일 목록
- 새 파일: public/assets/ui/camp.webp
- 새 파일: public/assets/ui/chest.webp
- 새 파일: public/assets/ui/coin.webp
- 새 파일: public/assets/ui/dungeon.webp
- 새 파일: public/assets/ui/gear.webp
- 새 파일: public/assets/ui/guild.webp
- 새 파일: public/assets/ui/helm.webp
- 새 파일: public/assets/ui/news.webp
- 새 파일: public/assets/ui/quest.webp
- 새 파일: public/assets/ui/scale.webp
- 새 파일: public/assets/ui/swords.webp
- 새 파일: public/assets/ui/training.webp
- 새 파일: src/render/uiIcons.ts
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/render/lobby.ts

## 눌러 보는 법
- **로비 홈 카드 & 소식 헤더 확인:** 로비 홈에서 좌우 6종 카드(직업·창고·은신처·상인·거래·소셜)와 우측 하단 소식 패널 헤더에 다크 판타지 손그림 아이콘이 선명하게 표시되는지 PC와 `?ui=mobile`에서 확인한다.
- **상단바 아이콘 확인:** 로비 상단바의 의뢰(봉인서)·공지(밀랍 두루마리)·옵션(고딕 톱니) 버튼과 하위 탭(예: 창고·상인) 우측 상단 입장 버튼(교차 대검)을 확인한다.
- **던전 입장 & 훈련장 버튼 확인:** 로비 홈 하단 중앙의 던전 입장(던전 입구 아치 · 파티 구성 시 교차 대검)과 훈련장(허수아비) 버튼이 아이콘·제목·부제 겹침 없이 깔끔하게 표시되고 정상 클릭되는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **수정 파일별 4가지 정적 검증 대조 (7466365 기준 수정 5개 + 신규 TS 1개 + WebP 12개 전수 통과):** ① UTF-8(BOM 0)·LF(CR 0)·U+FFFD 0·이모지 증감 0(신규 이모지 추가 0건 · 감소 0건) ② `check-diff.mjs` 동일 기준 공백/들여쓰기 비율 및 줄 수 감소 경고 0건 ③ TypeScript 괄호·문자열·템플릿 균형 및 `shadowBlur` 추가 0건 ④ 전 수정/신규 TS 파일 미사용 import·심볼·매개변수 0건 및 에셋 12종(`128×128` RGBA WebP · 4.1~8.5 KB · `CC=1` · 몸과 떨어진 조각 0 · 네 모서리 투명 `alpha=0` · 마젠타 잔여 0px · AI 반짝이 0) 검증 완료.
  - **4장 규칙 확인 결과:** `src/sim/`·`Profile` 저장 키(`dungeonturn.profile.v1`)/`version: 3`·`src/net/sync.ts`·`firestore.rules`·Firebase 동적 import 무변경, 기존 버튼/카드 배치 및 눌림 판정 좌표(`lobbyLayout`/`homeLayout`/`hitHome`) 무변경 확인.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 화면 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`src/sim/`·`Profile` 저장 형태·`src/net/sync.ts`·`firestore.rules`·난수 호출 순서·외부 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.84` (2026-12-17) 항목 추가 (`VERSION = '0.84'`).
- `README.md`: 구현된 것 맨 위에 `4.84단계 (v0.84 · Gemini NEON 063 · QA 개편 2/7 — 로비 화풍 아이콘 12종 전면 교체)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.84` 행 추가.
