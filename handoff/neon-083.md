# neon-083 보고서

BASE: cb0d11f
요약: 리소스 요청서 합본(v6.0/v6.9/v7.0) 2차분 20종 완료 (판단하는 방 소품 6종 + 층 목표 소품 4종 + 동료 5직업 side/down 10종, 코드 무수정)
날짜: 2026-12-28

## 만든 것
- 리소스요청서_모음.md의 2차 묶음 20종을 어두운 판타지 손그림(handoff/neon-002.md 공통 화풍, 또렷한 잉크 외곽선, 고른 평면 조명, 바닥 그림자/번지는 빛무리/글자/로고 없음)으로 제작해 WebP 품질 85 투명 RGBA로 저장했다. 이로써 요청서 합본 총 36장(1차 neon-082 16장 + 2차 neon-083 20장) 제작이 전부 완료됐다.
- 1차 neon-082.zip의 16개 파일과 경로가 겹치지 않는 순수 신규 리소스 20개만 담았으며, 코드 연결이 이미 반영되어 있어 src/ 코드, 버전, 패치노트, 기획서.md, README.md, GEMINI.md는 수정하지 않았다.
- seal_stone과 seal_broken은 동일 크롭/배율로 정합해 둥근 돌받침 실루엣 IoU 0.99919(어긋남 없음)와 깨진 봉인석 높이 37.7%(40% 이내)를 확인했다.
- cage는 창살 사이 내부가 완전히 비어 투명(알파 0)하게 뚫려 있어 뒤에 갇힌 캐릭터가 정상적으로 비치도록 확인했다.
- room_furnace 우하단 발판의 48x48 AI 생성 표시는 Porter-Duff 역합성으로 원본 쇠 질감 손상 없이 제거했다(delta +62.2 -> +0.8).
- 만들지 못한 항목: 없음 (2차 20종 및 합본 36종 전체 제작 완료).

## 이미지별 검증 결과 (20종)
| 경로 | 설명 | 가로x세로 | 용량 | 떨어진 조각 / 모서리 투명 여부 |
| --- | --- | --- | --- | --- |
| public/assets/props/room_hoard.webp | 무너지는 보물 더미 | 512x512 | 44,668B (43.62KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(바닥 여백 0.0%) |
| public/assets/props/room_liars.webp | 거짓말하는 세 상자 | 512x512 | 23,042B (22.50KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(바닥 여백 0.0%) |
| public/assets/props/room_arena.webp | 영혼 투기장 | 512x512 | 43,614B (42.59KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(바닥 여백 0.0%) |
| public/assets/props/room_furnace.webp | 영혼의 용광로 | 512x512 | 46,658B (45.56KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(바닥 여백 0.0%) |
| public/assets/props/room_twins.webp | 두 갈래 유산 | 512x512 | 47,486B (46.37KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(바닥 여백 0.0%) |
| public/assets/props/room_hourglass.webp | 거꾸로 흐르는 모래시계 | 512x512 | 42,024B (41.04KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(바닥 여백 0.0%) |
| public/assets/props/seal_stone.webp | 봉인석 (보랏빛 눈 문양) | 512x512 | 28,172B (27.51KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(바닥 여백 0.0%) |
| public/assets/props/seal_broken.webp | 깨진 봉인석 (밑동) | 512x512 | 13,940B (13.61KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(바닥 여백 0.0%, 높이 37.7%) |
| public/assets/props/cage.webp | 쇠창살 우리 (내부 투명) | 512x512 | 47,772B (46.65KB) | 떨어진 조각 없음(CC=1) / 네 모서리 및 창살 내부 투명(바닥 여백 0.0%) |
| public/assets/props/goal_altar.webp | 푸른 회색 돌 제단 | 512x512 | 33,272B (32.49KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(바닥 여백 0.0%) |
| public/assets/allies/warrior_side.webp | 전사 옆모습 (우향) | 600x840 | 62,368B (60.91KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(발밑 0.36%, 머리끝 4.52%, 검 끝 1.79%) |
| public/assets/allies/barbarian_side.webp | 바바리안 옆모습 (우향) | 600x840 | 66,820B (65.25KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(발밑 0.36%, 머리끝 5.00%) |
| public/assets/allies/rogue_side.webp | 도적 옆모습 (우향) | 600x840 | 38,600B (37.70KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(발밑 0.36%, 머리끝 5.00%) |
| public/assets/allies/ranger_side.webp | 레인저 옆모습 (우향) | 600x840 | 70,182B (68.54KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(발밑 0.36%, 머리끝 5.00%) |
| public/assets/allies/mage_side.webp | 마법사 옆모습 (우향) | 600x840 | 48,132B (47.00KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(발밑 0.36%, 머리끝 5.00%) |
| public/assets/allies/warrior_down.webp | 전사 쓰러짐 (머리 좌향) | 840x420 | 52,428B (51.20KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(아래 여백 0.95%, 가로 폭 90.0%) |
| public/assets/allies/barbarian_down.webp | 바바리안 쓰러짐 (머리 좌향) | 840x420 | 60,930B (59.50KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(아래 여백 0.95%, 가로 폭 90.0%) |
| public/assets/allies/rogue_down.webp | 도적 쓰러짐 (머리 좌향) | 840x420 | 33,834B (33.04KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(아래 여백 0.95%, 가로 폭 90.0%) |
| public/assets/allies/ranger_down.webp | 레인저 쓰러짐 (머리 좌향) | 840x420 | 52,362B (51.13KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(아래 여백 0.95%, 가로 폭 90.0%) |
| public/assets/allies/mage_down.webp | 마법사 쓰러짐 (머리 좌향) | 840x420 | 40,452B (39.50KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(아래 여백 0.95%, 가로 폭 90.0%) |

## 동료 직업별 4종(front / back / side / down) 일관성 확인
- 5직업 모두 1차(neon-082)의 front/back과 이번 2차(neon-083)의 side(오른쪽 방향)/down(머리 왼쪽) 4장을 한 화면에 나란히 배치해 옷/갑옷/망토/무기/체형/키 일치를 시각 및 수치로 대조했다.
- warrior: 강철 투구/어깨 갑옷/검붉은 망토/장검/붉은 방패 4종 일치. 선 자세 키(머리끝-발바닥) front 795px / back 794px / side 799px(발밑 여백 0.36% / 0.36% / 0.36%, side 검 끝 1.79%). down 아래 여백 0.95%, 가로 90.0%.
- barbarian: 붉은 갈색 머리와 수염/털가죽 어깨 및 치마/맨팔/두 손 도끼 4종 일치. 선 자세 키 front 795px / back 794px / side 795px(발밑 여백 0.36% / 0.48% / 0.36%). down 아래 여백 0.95%, 가로 90.0%.
- rogue: 짙은 보랏빛 두건 망토/입 가리개 천/가죽 방어구/양손 단검 4종 일치. 선 자세 키 front 794px / back 794px / side 795px(발밑 여백 0.48% / 0.48% / 0.36%). down 아래 여백 0.95%, 가로 90.0%.
- ranger: 짙은 초록 두건 망토/등 위 화살통/가죽 조끼/긴 활 4종 일치. 선 자세 키 front 795px / back 795px / side 795px(발밑 여백 0.36% / 0.36% / 0.36%). down 아래 여백 0.95%, 가로 90.0%.
- mage: 금빛 옷단 남색 두건 로브/허리 주머니/푸른 수정 나무 지팡이 4종 일치. 선 자세 키 front 794px / back 795px / side 795px(발밑 여백 0.36% / 0.36% / 0.36%). down 아래 여백 0.95%, 가로 90.0%.

## 파일 목록
- 새 파일:
  - public/assets/allies/barbarian_down.webp
  - public/assets/allies/barbarian_side.webp
  - public/assets/allies/mage_down.webp
  - public/assets/allies/mage_side.webp
  - public/assets/allies/ranger_down.webp
  - public/assets/allies/ranger_side.webp
  - public/assets/allies/rogue_down.webp
  - public/assets/allies/rogue_side.webp
  - public/assets/allies/warrior_down.webp
  - public/assets/allies/warrior_side.webp
  - public/assets/props/cage.webp
  - public/assets/props/goal_altar.webp
  - public/assets/props/room_arena.webp
  - public/assets/props/room_furnace.webp
  - public/assets/props/room_hoard.webp
  - public/assets/props/room_hourglass.webp
  - public/assets/props/room_liars.webp
  - public/assets/props/room_twins.webp
  - public/assets/props/seal_broken.webp
  - public/assets/props/seal_stone.webp
- 수정: 없음
- 삭제: 없음

## 4장 규칙 및 정적 검증 대조
- 4장 코드 규칙: src/sim, src/net/sync.ts, src/profile.ts, firestore.rules, src/main.ts 및 문서 무수정으로 결정론/저장 호환/번들 크기/그리기-판정 쌍 영향 없음.
- 수정 파일별 4가지 정적 검증 대조: 신규 WebP 20종 전수 유효 RIFF/WEBP, 지정 규격(소품 10종 512x512 / 동료 side 5종 600x840 / 동료 down 5종 840x420) RGBA 투명, 품질 85, 용량 상한 준수(소품 13.61~46.65KB <= 80KB, 동료 33.04~68.54KB <= 90KB, 총 896,756B / 875.74KB), 전 파일 단일 연결 요소(CC=1, 떨어진 조각 0), 네 모서리 알파 0, 마젠타 잔여 0px, AI 반짝이 완전 제거 확인; handoff/neon-083.md는 UTF-8(BOM 없음)/LF(CR 0)/U+FFFD 0/이모지 0건/파일 목록 20개와 ZIP 구성 1:1 일치 및 README.md 미포함 확인.

## 눌러 보는 법
1. 머지 후 1인칭 던전에서 층 목표 소품 4종(봉인석 seal_stone -> 깨진 봉인석 seal_broken 전환 시 받침 흔들림 없음, 구출 우리 cage 창살 사이로 갇힌 동료 보임, 푸른 돌 제단 goal_altar)과 판단하는 방 소품 6종(보물 더미, 세 상자, 영혼 투기장, 영혼의 용광로, 두 갈래 유산, 거꾸로 흐르는 모래시계)이 바닥에 딱 붙어 출력되는지 확인한다.
2. 파티 던전에서 5직업 동료가 옆을 돌아볼 때(side, 좌우 반전 포함) 키/복장/무기가 자연스럽게 이어지는지, 쓰러졌을 때(down) 바닥에 누워 표시되는지 PC와 ?ui=mobile에서 확인한다.

## 못 확인한 것
- 실행 환경에 Node/TypeScript가 없어 npm run typecheck, npm run build, 빌드 후 메인 번들 크기, node scripts/check-diff.mjs 및 실제 브라우저 렌더링 확인은 미확인 상태다(GitHub Actions 자동 점검으로 검증 예정).
