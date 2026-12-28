# neon-085 보고서

BASE: fc64470
요약: 리소스 사이클 — v7.9 1인칭 손에 든 무기 21장 4배 고해상도 세밀 리메이크 추가 (public/assets/held/, 코드 및 items/ 무수정)
날짜: 2026-12-28

## 만든 것
- 리소스요청서_v7.9.md 및 무기밑그림_v7.9.zip(README.txt · guide_png_x4/)을 기준으로 1인칭 손에 든 무기·방패·마도서 21종을 기존 4배 해상도의 세밀 손그림으로 새로 제작해 public/assets/held/<같은 이름>.webp에 저장했다.
- 단순 확대가 아니라 날의 홈과 이 빠진 자국, 가죽끈 감은 손잡이, 나뭇결, 쇠의 긁힘과 리벳, 또렷한 잉크 외곽선을 새로 그려 넣어 기존 4배 확대 밑그림(guide_png_x4) 대비 라플라시안 선명도가 23.8~62.4배 향상됐다.
- 21종 모두 투명 배경 RGBA, WebP 품질 86, 파일당 160KB 이하(19.7~127.7KB, 합계 1,116,550B / 1090.38KB), 단일 연결 요소(CC=1, 떨어진 조각 및 우하단 AI 반짝이 0), 네 모서리 투명(알파 0), 마젠타·흰 테두리 잔여 0으로 정제했다.
- 코드 연결이 이미 되어 있어 요청서 지시대로 public/assets/items/ 원본 21종과 src/ 코드, 버전, 패치노트, 기획서.md, README.md, GEMINI.md는 일절 수정하지 않았다.

## guide_png_x4 겹침 및 손 높이 정밀 검증 (21종)
- 21종 중 18종(무기·활·석궁·지팡이·마법봉·마도서·방패)은 전체 알파 기준 그림 범위 오차가 README.txt 대비 0~5px 안쪽으로 일치한다.
- runicStaff, arcaneWand, emberWand 3종은 원본 밑그림의 수정 주변 옅은 번짐·미세 점을 요청서 조건(번진 색·떨어진 조각 제거)에 맞춰 깔끔히 정리하면서 수정 주변 가로 외곽만 11~16px 안쪽으로 정돈됐으며, 본체 상하 끝(0~1px)과 자루/손잡이 위치(dx -0.5~-1.0px)는 밑그림과 정확히 일치한다.
- 손으로 쥐는 무기 18종 전부 README.txt의 손 높이(y)에서 손잡이(활 줌통, 석궁 몸통) 중심 오차가 0.0~1.0px(폭 오차 0~2px)로 일치하며, 손이 쥐지 않는 3종(grimoire, roundShield, kiteShield)도 중앙 정렬 오차 0.0~0.5px 이내로 맞췄다.

| 경로 | 설명 | 가로x세로 | 용량 | 품질 / 범위 오차(dx0,dx1,dy0,dy1) / 손 높이 검증 |
| --- | --- | --- | --- | --- |
| public/assets/held/longsword.webp | 한손검 | 512x1536 | 25,600B (25.00KB) | q=86 / CC=1 / 네 모서리 투명 / 범위(+0,-1,-1,-2)px / y=1213 (dx=-0.5px, 폭 62/63px) / 선명도 34.2x |
| public/assets/held/shortsword.webp | 짧은 검 | 512x1024 | 21,330B (20.83KB) | q=86 / CC=1 / 네 모서리 투명 / 범위(+0,-1,-1,-2)px / y=809 (dx=+0.0px, 폭 56/56px) / 선명도 44.8x |
| public/assets/held/zweihander.webp | 두 손 대검 | 512x2048 | 49,096B (47.95KB) | q=86 / CC=1 / 네 모서리 투명 / 범위(-1,-1,-2,-1)px / y=1516 (dx=+0.0px, 폭 63/63px) / 선명도 44.4x |
| public/assets/held/rapier.webp | 레이피어 | 512x1536 | 35,596B (34.76KB) | q=86 / CC=1 / 네 모서리 투명 / 범위(+0,-1,-1,-1)px / y=1290 (dx=-0.5px, 폭 152/153px) / 선명도 30.7x |
| public/assets/held/greataxe.webp | 대형 도끼 | 1024x2048 | 81,030B (79.13KB) | q=86 / CC=1 / 네 모서리 투명 / 범위(+0,-2,+0,-1)px / y=1311 (dx=+0.0px, 폭 95/95px) / 선명도 23.8x |
| public/assets/held/handaxe.webp | 손도끼 | 512x1536 | 43,018B (42.01KB) | q=86 / CC=1 / 네 모서리 투명 / 범위(+0,-1,+0,-1)px / y=1229 (dx=-0.5px, 폭 87/86px) / 선명도 27.8x |
| public/assets/held/dagger.webp | 단검 | 512x1024 | 24,790B (24.21KB) | q=86 / CC=1 / 네 모서리 투명 / 범위(+0,-1,-1,-2)px / y=778 (dx=+0.0px, 폭 86/86px) / 선명도 34.8x |
| public/assets/held/stiletto.webp | 송곳단검 | 512x1024 | 20,168B (19.70KB) | q=86 / CC=1 / 네 모서리 투명 / 범위(-1,-1,-4,+0)px / y=778 (dx=-0.5px, 폭 58/57px) / 선명도 37.4x |
| public/assets/held/recurveBow.webp | 짧은 활 | 1024x1536 | 38,902B (37.99KB) | q=86 / CC=1 / 네 모서리 투명 / 범위(+0,-1,+0,-1)px / y=768 (dx=+0.0px, 폭 233/231px) / 선명도 27.8x |
| public/assets/held/longbow.webp | 긴 활 | 1024x2048 | 48,650B (47.51KB) | q=86 / CC=1 / 네 모서리 투명 / 범위(-1,-1,+0,-2)px / y=1024 (dx=+0.0px, 폭 224/222px) / 선명도 30.4x |
| public/assets/held/crossbow.webp | 석궁 | 1024x1536 | 63,334B (61.85KB) | q=86 / CC=1 / 네 모서리 투명 / 범위(+0,-1,+0,+0)px / y=1137 (dx=-1.0px, 폭 90/90px) / 선명도 27.2x |
| public/assets/held/staff.webp | 참나무 지팡이 | 512x2048 | 62,566B (61.10KB) | q=86 / CC=1 / 네 모서리 투명 / 범위(-2,+1,-5,-1)px / y=1147 (dx=-0.5px, 폭 69/68px) / 선명도 35.0x |
| public/assets/held/crystalStaff.webp | 수정 지팡이 | 512x2048 | 53,446B (52.19KB) | q=86 / CC=1 / 네 모서리 투명 / 범위(+0,-1,-1,-1)px / y=1147 (dx=+0.0px, 폭 51/51px) / 선명도 33.8x |
| public/assets/held/runicStaff.webp | 룬 지팡이 | 512x2048 | 52,110B (50.89KB) | q=86 / CC=1 / 네 모서리 투명 / 범위(+11,-2,+0,-1)px / y=1147 (dx=-1.0px, 폭 66/66px) / 선명도 37.4x |
| public/assets/held/archmageStaff.webp | 대현자의 지팡이 | 512x2048 | 75,400B (73.63KB) | q=86 / CC=1 / 네 모서리 투명 / 범위(-2,+1,-2,+0)px / y=1147 (dx=-0.5px, 폭 46/45px) / 선명도 52.4x |
| public/assets/held/arcaneWand.webp | 비전 마법봉 | 512x1536 | 30,990B (30.26KB) | q=86 / CC=1 / 네 모서리 투명 / 범위(+16,-15,+0,-1)px / y=1229 (dx=-0.5px, 폭 56/55px) / 선명도 30.8x |
| public/assets/held/emberWand.webp | 화염의 완드 | 512x1024 | 20,220B (19.75KB) | q=86 / CC=1 / 네 모서리 투명 / 범위(+12,-15,-1,-1)px / y=819 (dx=-0.5px, 폭 51/50px) / 선명도 35.9x |
| public/assets/held/frostWand.webp | 서리 마법봉 | 512x1536 | 36,722B (35.86KB) | q=86 / CC=1 / 네 모서리 투명 / 범위(+1,-1,-1,-1)px / y=1229 (dx=-0.5px, 폭 47/48px) / 선명도 37.4x |
| public/assets/held/grimoire.webp | 마도서 | 1024x1024 | 130,724B (127.66KB) | q=86 / CC=1 / 네 모서리 투명 / 범위(+0,-1,+1,-1)px / 중앙 정렬 (dx=-0.5px, dy=+0.0px) / 선명도 62.4x |
| public/assets/held/roundShield.webp | 둥근 방패 | 1024x1024 | 90,928B (88.80KB) | q=86 / CC=1 / 네 모서리 투명 / 범위(+0,-1,+0,-1)px / 중앙 정렬 (dx=-0.5px, dy=-0.5px) / 선명도 35.9x |
| public/assets/held/kiteShield.webp | 연 방패 | 1024x1536 | 111,930B (109.31KB) | q=86 / CC=1 / 네 모서리 투명 / 범위(+0,-2,+0,-1)px / 중앙 정렬 (dx=-1.0px, dy=-0.5px) / 선명도 37.4x |

## 파일 목록
- 새 파일:
  - public/assets/held/arcaneWand.webp
  - public/assets/held/archmageStaff.webp
  - public/assets/held/crossbow.webp
  - public/assets/held/crystalStaff.webp
  - public/assets/held/dagger.webp
  - public/assets/held/emberWand.webp
  - public/assets/held/frostWand.webp
  - public/assets/held/greataxe.webp
  - public/assets/held/grimoire.webp
  - public/assets/held/handaxe.webp
  - public/assets/held/kiteShield.webp
  - public/assets/held/longbow.webp
  - public/assets/held/longsword.webp
  - public/assets/held/rapier.webp
  - public/assets/held/recurveBow.webp
  - public/assets/held/roundShield.webp
  - public/assets/held/runicStaff.webp
  - public/assets/held/shortsword.webp
  - public/assets/held/staff.webp
  - public/assets/held/stiletto.webp
  - public/assets/held/zweihander.webp
- 수정: 없음
- 삭제: 없음

## 4장 규칙 및 정적 검증 대조
- 4장 코드 규칙: src/sim, src/net/sync.ts, src/profile.ts, firestore.rules, src/main.ts, public/assets/items/ 및 문서 무수정으로 결정론/저장 호환/번들 크기/그리기-판정 쌍 영향 없음.
- 수정 파일별 4가지 정적 검증 대조: 신규 WebP 21종 전수 유효 RIFF/WEBP, 지정 규격(512x1024/512x1536/512x2048/1024x1024/1024x1536/1024x2048) RGBA 투명, 품질 86, 용량 상한 준수(19.70~127.66KB <= 160KB, 총 1,116,550B / 1090.38KB), 전 파일 단일 연결 요소(CC=1)·네 모서리 알파 0·마젠타/AI 반짝이 0·guide_png_x4 겹침 및 손잡이 높이 일치 확인; handoff/neon-085.md는 UTF-8(BOM 없음)/LF(CR 0)/U+FFFD 0/이모지 0건/파일 목록 21개와 ZIP 구성 1:1 일치 및 README.md 미포함 확인.

## 눌러 보는 법
1. 머지 후 1인칭 던전과 전투에서 검·단검·도끼·활·석궁·지팡이·마법봉·마도서·방패 21종을 차례로 장착해 휘둘러 보며 화면 가득 커진 무기의 잉크 외곽선과 금속/나무/가죽 질감이 선명한지 PC와 ?ui=mobile에서 확인한다.
2. 무기별 1인칭 손이 허공을 쥐지 않고 손잡이(활은 줌통, 석궁은 몸통)에 정확히 감겨 있는지, 방패/마도서 위치가 어긋나지 않는지 확인한다.

## 못 확인한 것
- 실행 환경에 Node/TypeScript가 없어 npm run typecheck, npm run build, 빌드 후 메인 번들 크기, node scripts/check-diff.mjs 및 실제 브라우저 렌더링 확인은 미확인 상태다(GitHub Actions 자동 점검으로 검증 예정).
