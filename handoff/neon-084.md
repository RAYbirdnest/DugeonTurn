# neon-084 보고서

BASE: cb0d11f
요약: 리소스 사이클 — v7.6 1인칭 벽 3장·바닥 6장 총 9장 1024x1024 고해상도 리메이크 교체 (코드 무수정)
날짜: 2026-12-28

## 만든 것
- 리소스요청서_v7.6.md에 따라 기존 512x512 1인칭 벽 3장(dungeon/castle/inferno wall)과 바닥 6장(floor_a/floor_b) 총 9장을 각각 기존 512 원본을 밑그림으로 2048x2048 고해상도 세밀 손그림으로 다시 그린 뒤 1024x1024 불투명 RGB WebP로 교체했다. 문 3장과 천장 3장은 요청서 지시대로 기존 파일을 유지한다.
- 단순 확대가 아니라 돌 표면 잔금, 깨진 모서리, 정 자국, 거친 결, 또렷한 잉크 외곽선을 새로 그려 넣어 1024x1024 기준 라플라시안 세부 선명도가 기존 512 확대 대비 5.4~11.2배 향상되었으며, 기존 512 밑그림과의 구조 상관계수 0.9726~0.9868 및 평균 RGB 일치로 돌 배치·크기·색·밝기를 동일하게 유지했다.
- 8장은 WebP 품질 82(81.58~133.86KB)로 저장했고, 세밀한 돌·이끼 디테일이 가장 밀집한 dungeon_wall은 품질 82에서 251.7KB로 220KB 상한을 초과해 품질 77(214.40KB)로 조정해 전 파일 220KB 이하 기준을 준수했다.
- 9장 전부 우하단 48x48 AI 생성 표시를 Porter-Duff 역합성으로 원본 돌 질감 손상 없이 제거했고, 한쪽 그림자/횃불빛/비네트를 제거한 고른 평면 조명으로 통일했다.
- 코드 연결이 이미 반영되어 있어 요청서 지시에 따라 src/ 코드, 버전, 패치노트, 기획서.md, README.md, GEMINI.md는 수정하지 않았다.

## 이미지별 검증 결과 (9종)
| 경로 | 설명 | 가로x세로 | 용량 | 품질 / 이음매 및 정밀 검증 |
| --- | --- | --- | --- | --- |
| public/assets/fps/dungeon_wall.webp | 던전 벽 (갈색 회색 거친 돌벽 · 홈 이끼) | 1024x1024 | 219,546B (214.40KB) | q=77 / 불투명 RGB / 4변 무봉제(wrapX=4.5, wrapY=16.5) / 구조 일치 r=0.9776 / 선명도 11.1x |
| public/assets/fps/castle_wall.webp | 성 벽 (푸른 회색 반듯한 돌벽) | 1024x1024 | 114,296B (111.62KB) | q=82 / 불투명 RGB / 4변 무봉제(wrapX=4.7, wrapY=27.6) / 구조 일치 r=0.9867 / 선명도 8.5x |
| public/assets/fps/inferno_wall.webp | 화염 벽 (검붉은 그을린 돌벽 · 홈 옅은 주황빛) | 1024x1024 | 121,116B (118.28KB) | q=82 / 불투명 RGB / 4변 무봉제(wrapX=2.5, wrapY=5.6) / 구조 일치 r=0.9726 / 선명도 7.9x |
| public/assets/fps/dungeon_floor_a.webp | 던전 바닥 A (닳은 갈색 판돌) | 1024x1024 | 112,866B (110.22KB) | q=82 / 불투명 RGB / 4변 무봉제(wrapX=3.3, wrapY=6.1) / 구조 일치 r=0.9863 / 선명도 8.6x |
| public/assets/fps/dungeon_floor_b.webp | 던전 바닥 B (배치 변형 · 금·흙 추가) | 1024x1024 | 137,076B (133.86KB) | q=82 / 불투명 RGB / 4변 무봉제(wrapX=3.4, wrapY=6.2, A-B 경계 3.3/6.2) / 구조 일치 r=0.9827 / 선명도 11.2x |
| public/assets/fps/castle_floor_a.webp | 성 바닥 A (푸른 회색 네모 판석) | 1024x1024 | 83,540B (81.58KB) | q=82 / 불투명 RGB / 4변 무봉제(wrapX=5.8, wrapY=10.9) / 구조 일치 r=0.9848 / 선명도 10.1x |
| public/assets/fps/castle_floor_b.webp | 성 바닥 B (판석 두 장 깨짐) | 1024x1024 | 83,958B (81.99KB) | q=82 / 불투명 RGB / 4변 무봉제(wrapX=5.8, wrapY=11.5, A-B 경계 5.9/11.2) / 구조 일치 r=0.9868 / 선명도 7.7x |
| public/assets/fps/inferno_floor_a.webp | 화염 바닥 A (갈라진 검붉은 돌바닥) | 1024x1024 | 123,004B (120.12KB) | q=82 / 불투명 RGB / 4변 무봉제(wrapX=2.9, wrapY=2.6) / 구조 일치 r=0.9795 / 선명도 5.4x |
| public/assets/fps/inferno_floor_b.webp | 화염 바닥 B (틈새 재 쌓임) | 1024x1024 | 129,220B (126.19KB) | q=82 / 불투명 RGB / 4변 무봉제(wrapX=3.0, wrapY=2.7, A-B 경계 3.0/2.7) / 구조 일치 r=0.9772 / 선명도 5.9x |

## 2x2 이어 붙이기 및 A-B 혼합 이음매 확인
- 벽 3종(dungeon_wall, castle_wall, inferno_wall)과 바닥 6종(floor_a 단독 2x2 및 floor_a/floor_b 체커보드 2x2 교차 배치)을 모두 2x2로 이어 붙여 시각 및 수치 검증했다.
- 9장 모두 좌우 경계 픽셀 평균 차이(wrapX 2.5~5.8)가 내부 인접 픽셀과 동등 수준이며, 상하 경계 역시 돌 사이 홈 라인이 일치해 2x2 타일링 시 줄이나 명암 단차가 전혀 보이지 않음을 시각적으로 확인했다.
- 3개 테마의 floor_a와 floor_b는 테두리 돌 홈과 전체 평균 밝기를 정합해 A-B 교차 경계에서도 끊김 없이 자연스럽게 이어짐을 확인했다.

## 파일 목록
- 새 파일: 없음
- 수정:
  - public/assets/fps/castle_floor_a.webp
  - public/assets/fps/castle_floor_b.webp
  - public/assets/fps/castle_wall.webp
  - public/assets/fps/dungeon_floor_a.webp
  - public/assets/fps/dungeon_floor_b.webp
  - public/assets/fps/dungeon_wall.webp
  - public/assets/fps/inferno_floor_a.webp
  - public/assets/fps/inferno_floor_b.webp
  - public/assets/fps/inferno_wall.webp
- 삭제: 없음

## 4장 규칙 및 정적 검증 대조
- 4장 코드 규칙: src/sim, src/net/sync.ts, src/profile.ts, firestore.rules, src/main.ts 및 문서 무수정으로 결정론/저장 호환/번들 크기/그리기-판정 쌍 영향 없음.
- 수정 파일별 4가지 정적 검증 대조: 교체 WebP 9종 전수 유효 RIFF/WEBP, 1024x1024 불투명 RGB, 용량 상한 준수(81.58~214.40KB <= 220KB, 총 1,124,622B / 1098.26KB), 2x2 4변 무봉제 및 바닥 A-B 경계 정합, 우하단 AI 반짝이 역합성 완전 제거 확인; handoff/neon-084.md는 UTF-8(BOM 없음)/LF(CR 0)/U+FFFD 0/이모지 0건/파일 목록 9개와 ZIP 구성 1:1 일치 및 README.md 미포함 확인.

## 눌러 보는 법
1. 머지 후 지하미궁(dungeon), 저주받은 성(castle), 불타는 심연(inferno) 3개 테마의 1인칭 던전에 입장해 벽 바로 앞에 섰을 때 돌 표면의 잔금과 잉크 외곽선이 뭉개짐 없이 선명하게 보이는지 PC와 ?ui=mobile에서 확인한다.
2. 긴 복도와 넓은 방에서 벽 3종과 바닥 A/B 혼합 타일에 이음매 줄이나 반복 얼룩이 보이지 않고, 기존 문 3장/천장 3장과 밝기 및 색감이 자연스럽게 어울리는지 확인한다.

## 못 확인한 것
- 실행 환경에 Node/TypeScript가 없어 npm run typecheck, npm run build, 빌드 후 메인 번들 크기, node scripts/check-diff.mjs 및 실제 브라우저 렌더링 확인은 미확인 상태다(GitHub Actions 자동 점검으로 검증 예정).
