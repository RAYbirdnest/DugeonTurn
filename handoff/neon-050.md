# neon-050 보고서

BASE: ce68e80
요약: v0.71: 개편 6/6 — 정식 명칭 「어비스 본 (Abyssborn)」 리브랜딩 · 전용 앱 아이콘 3종 & 로비 타이틀 리디자인
날짜: 2026-12-16

## 한 일
- **정식 게임명 「어비스 본 (Abyssborn)」 리브랜딩 (`index.html`, `public/manifest.webmanifest`, `src/render/lobby.ts`)**:
  - 임시 명칭 「던전턴 (DungeonTurn)」을 정식 명칭 **어비스 본 (Abyssborn)**으로 교체했다.
  - 브라우저 `<title>`, iOS 홈 화면 앱 이름(`apple-mobile-web-app-title`), 모바일 세로 화면 안내 문구, PWA 매니페스트(`name` · `short_name` · `description` · `theme_color`/`background_color: #0b0907`)를 모두 통일했다.
  - 기존 플레이어 데이터를 보호하기 위해 `localStorage` 저장 키(`dungeonturn.profile.v1` 등)와 `Profile` 구조·Firestore 경로는 변경하지 않았다.
- **PC · 모바일 설치용 전용 앱 아이콘 1안 제작 및 교체 (`public/icon-512.png`, `public/icon-192.png`, `public/apple-touch-icon.png`)**:
  - 다크 판타지 유화풍의 **어두운 흑요석 방패 프레임 + 황금 해골 왕관 & 교차 검** 아이콘을 제작하고, 우측 하단 AI 반짝이 표시(반짝이 별)를 픽셀 단위로 완전 제거한 뒤 `512×512` · `192×192` · `180×180` PNG 3종으로 최적화해 교체했다(글자·워터마크·떨어진 조각 0건 확인).
- **로비 홈 타이틀 엠블럼 리디자인 (`src/render/lobby.ts`)**:
  - 로비 홈 좌상단 헤더에 신규 앱 아이콘 엠블럼(청동/금빛 테두리 프레임 · 비동기 로드 + 폴백)과 `ABYSSBORN` / `어비스 본` 공식 타이틀을 조합한 `drawBrandHeader`를 적용해 PC·모바일 모두 골드·접속자 배지와 겹치지 않게 배치했다.

## 파일 목록
- 수정: GEMINI.md
- 수정: README.md
- 수정: index.html
- 수정: public/apple-touch-icon.png
- 수정: public/icon-192.png
- 수정: public/icon-512.png
- 수정: public/manifest.webmanifest
- 수정: src/patchNotes.ts
- 수정: src/render/lobby.ts

## 눌러 보는 법
- **브라우저 탭 & 로비 홈:** 탭 제목이 `어비스 본 — Abyssborn` 및 새 파비콘으로 표시되고, 로비 홈 좌상단에 흑요석 방패·황금 해골 왕관 엠블럼과 `ABYSSBORN / 어비스 본` 타이틀이 선명히 뜨는지(PC · `?ui=mobile`) 확인한다.
- **PC / 모바일 홈 화면 설치(PWA):** 브라우저 주소창 설치 버튼 또는 모바일 `홈 화면에 추가` 시 앱 이름이 `어비스 본`으로, 아이콘이 새 황금 해골 왕관 & 교차 검 이미지로 표시되는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/` · `Profile` 저장 키(`dungeonturn.profile.v1`)/`version: 3` · `src/net/sync.ts` · `firestore.rules`: 무변경.
    - 앱 아이콘 3종(`512×512` · `192×192` · `180×180` PNG): 우측 하단 AI 반짝이(반짝이 별) 완전 제거(배경 밝기 일치), 글자·워터마크 없음 검증 완료.
    - `shadowBlur` 추가 0건, Firebase 동적 import 유지.
  - **정적 검증**: 수정 텍스트 파일 6개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 동일 기준(전체 변경 vs 공백 제외 변경 비율) 전 파일 통과·`manifest.webmanifest` JSON 파싱 통과·TS 괄호/문자열/템플릿 균형 및 미사용 import/매개변수 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실기기 PWA 설치 아이콘 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## 위험 변경
- 없음 (`src/sim/`·`Profile` 저장 키·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.71` (2026-12-16) 항목 추가 (`VERSION = '0.71'`).
- `README.md`: 제목을 `# 어비스 본 (Abyssborn)`으로 갱신하고 `구현된 것` 맨 위에 `4.71단계 (v0.71 · Gemini NEON 050 · 개편 6/6: 정식 명칭 「어비스 본 (Abyssborn)」 리브랜딩 및 전용 앱 아이콘 적용)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.71` 행 추가.
