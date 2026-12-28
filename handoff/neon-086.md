# neon-086 보고서

BASE: fc64470
요약: 리소스 사이클 — v7.9.1 던전 몬스터 12종 옆모습·뒷모습·공격 자세 33장 추가 (1차분, 코드 및 기존 앞모습 무수정)
날짜: 2026-12-28

## 만든 것
- 리소스요청서_v7.9.1_몬스터.md 및 몬스터밑그림_v7.9.1.zip(b1_dungeon/ 앞모습 12장)을 기준으로 1차 던전 몬스터 12종의 공격(_attack), 우향 옆모습(_side), 뒷모습(_back) 총 33장을 제작해 public/assets/monsters/에 저장했다.
- 33장 모두 앞모습 밑그림을 직접 참조해 얼굴·갑옷·옷·무기·색·선 굵기를 통일했고, 발바닥 높이(y=491, 상단 기준 약 492px, 떠 있는 망령도 앞모습 높이 동일)와 키·가로 중심(x=256 부근)을 앞모습과 맞춰 나란히 대조 검증했다.
- 모든 옆모습(_side 11장)은 화면 오른쪽을 보도록 제작했고, 모든 뒷모습(_back 10장)은 얼굴이 보이지 않게 하고 앞모습 기준 좌우 무기 손 위치를 정확히 반전해 배치했다.
- 우하단 48x48 AI 생성 표시(겹친 6종은 Porter-Duff 역합성, 나머지 27종은 완전 소거)와 동굴 거미 공격 시안의 배경 여분 다리 1쌍을 정밀 제거해 33장 전수 단일 연결 요소(CC=1)·네 모서리 투명(알파 0)·마젠타/흰 테두리 잔여 0을 확인했다.
- 코드 연결이 이미 되어 있어 기존 앞모습 12종과 src/ 코드, 버전, 패치노트, 기획서.md, README.md, GEMINI.md는 일절 수정하지 않았다.

## 이미지별 검증 결과 (33종)
| 경로 | 설명 | 가로x세로 | 용량 | 품질 / 키·발 높이 / 투명·조각 검증 |
| --- | --- | --- | --- | --- |
| public/assets/monsters/goblin_attack.webp | 고블린 공격 | 512x512 | 38,828B (37.92KB) | q=85 / CC=1 / 네 모서리 투명 / y=31~491(높이 461px, 앞모습 461px) / 중심 x=241.5 |
| public/assets/monsters/goblin_side.webp | 고블린 옆모습(우향) | 512x512 | 34,162B (33.36KB) | q=85 / CC=1 / 네 모서리 투명 / y=31~491(높이 461px, 앞모습 461px) / 중심 x=269.0 |
| public/assets/monsters/goblin_back.webp | 고블린 뒷모습 | 512x512 | 36,930B (36.06KB) | q=85 / CC=1 / 네 모서리 투명 / y=31~491(높이 461px, 앞모습 461px) / 중심 x=291.0 |
| public/assets/monsters/rat_attack.webp | 거대 쥐 공격 | 512x512 | 54,388B (53.11KB) | q=85 / CC=1 / 네 모서리 투명 / y=46~491(높이 446px, 앞모습 447px) / 중심 x=252.5 |
| public/assets/monsters/rat_side.webp | 거대 쥐 옆모습(우향) | 512x512 | 40,890B (39.93KB) | q=85 / CC=1 / 네 모서리 투명 / y=124~491(높이 368px, 앞모습 447px) / 중심 x=261.5 |
| public/assets/monsters/rat_back.webp | 거대 쥐 뒷모습 | 512x512 | 41,318B (40.35KB) | q=85 / CC=1 / 네 모서리 투명 / y=45~491(높이 447px, 앞모습 447px) / 중심 x=258.5 |
| public/assets/monsters/skeletonWarrior_attack.webp | 해골 전사 공격 | 512x512 | 37,078B (36.21KB) | q=85 / CC=1 / 네 모서리 투명 / y=21~491(높이 471px, 앞모습 461px) / 중심 x=241.5 |
| public/assets/monsters/skeletonWarrior_side.webp | 해골 전사 옆모습(우향) | 512x512 | 33,828B (33.04KB) | q=85 / CC=1 / 네 모서리 투명 / y=31~491(높이 461px, 앞모습 461px) / 중심 x=255.0 |
| public/assets/monsters/skeletonWarrior_back.webp | 해골 전사 뒷모습 | 512x512 | 42,244B (41.25KB) | q=85 / CC=1 / 네 모서리 투명 / y=31~491(높이 461px, 앞모습 461px) / 중심 x=293.5 |
| public/assets/monsters/skeletonArcher_attack.webp | 해골 궁수 공격 | 512x512 | 36,578B (35.72KB) | q=85 / CC=1 / 네 모서리 투명 / y=31~491(높이 461px, 앞모습 461px) / 중심 x=254.5 |
| public/assets/monsters/skeletonArcher_side.webp | 해골 궁수 옆모습(우향) | 512x512 | 36,928B (36.06KB) | q=85 / CC=1 / 네 모서리 투명 / y=31~491(높이 461px, 앞모습 461px) / 중심 x=277.0 |
| public/assets/monsters/skeletonArcher_back.webp | 해골 궁수 뒷모습 | 512x512 | 39,192B (38.27KB) | q=85 / CC=1 / 네 모서리 투명 / y=31~491(높이 461px, 앞모습 461px) / 중심 x=238.0 |
| public/assets/monsters/orc_attack.webp | 오크 도끼병 공격 | 512x512 | 34,780B (33.96KB) | q=85 / CC=1 / 네 모서리 투명 / y=21~491(높이 471px, 앞모습 461px) / 중심 x=252.0 |
| public/assets/monsters/orc_side.webp | 오크 도끼병 옆모습(우향) | 512x512 | 37,500B (36.62KB) | q=85 / CC=1 / 네 모서리 투명 / y=31~491(높이 461px, 앞모습 461px) / 중심 x=298.5 |
| public/assets/monsters/orc_back.webp | 오크 도끼병 뒷모습 | 512x512 | 38,488B (37.59KB) | q=85 / CC=1 / 네 모서리 투명 / y=31~491(높이 461px, 앞모습 461px) / 중심 x=294.5 |
| public/assets/monsters/cultist_attack.webp | 광신도 공격 | 512x512 | 38,284B (37.39KB) | q=85 / CC=1 / 네 모서리 투명 / y=21~491(높이 471px, 앞모습 461px) / 중심 x=218.0 |
| public/assets/monsters/cultist_side.webp | 광신도 옆모습(우향) | 512x512 | 34,872B (34.05KB) | q=85 / CC=1 / 네 모서리 투명 / y=31~491(높이 461px, 앞모습 461px) / 중심 x=273.5 |
| public/assets/monsters/cultist_back.webp | 광신도 뒷모습 | 512x512 | 36,688B (35.83KB) | q=85 / CC=1 / 네 모서리 투명 / y=31~491(높이 461px, 앞모습 461px) / 중심 x=277.0 |
| public/assets/monsters/spider_attack.webp | 동굴 거미 공격 | 512x512 | 46,380B (45.29KB) | q=85 / CC=1 / 네 모서리 투명 / y=41~491(높이 451px, 앞모습 347px) / 중심 x=256.5 |
| public/assets/monsters/spider_side.webp | 동굴 거미 옆모습(우향) | 512x512 | 26,822B (26.19KB) | q=85 / CC=1 / 네 모서리 투명 / y=231~491(높이 261px, 앞모습 347px) / 중심 x=261.5 |
| public/assets/monsters/spider_back.webp | 동굴 거미 뒷모습 | 512x512 | 28,064B (27.41KB) | q=85 / CC=1 / 네 모서리 투명 / y=185~491(높이 307px, 앞모습 347px) / 중심 x=256.5 |
| public/assets/monsters/wraith_attack.webp | 망령 공격 | 512x512 | 51,200B (50.00KB) | q=85 / CC=1 / 네 모서리 투명 / y=31~491(높이 461px, 앞모습 461px) / 중심 x=270.5 |
| public/assets/monsters/wraith_side.webp | 망령 옆모습(우향) | 512x512 | 34,784B (33.97KB) | q=85 / CC=1 / 네 모서리 투명 / y=31~491(높이 461px, 앞모습 461px) / 중심 x=259.5 |
| public/assets/monsters/wraith_back.webp | 망령 뒷모습 | 512x512 | 44,672B (43.62KB) | q=85 / CC=1 / 네 모서리 투명 / y=31~491(높이 461px, 앞모습 461px) / 중심 x=241.5 |
| public/assets/monsters/ghoul_attack.webp | 구울 공격 | 512x512 | 43,404B (42.39KB) | q=85 / CC=1 / 네 모서리 투명 / y=39~491(높이 453px, 앞모습 461px) / 중심 x=263.5 |
| public/assets/monsters/ghoul_side.webp | 구울 옆모습(우향) | 512x512 | 42,172B (41.18KB) | q=85 / CC=1 / 네 모서리 투명 / y=31~491(높이 461px, 앞모습 461px) / 중심 x=282.5 |
| public/assets/monsters/ghoul_back.webp | 구울 뒷모습 | 512x512 | 43,092B (42.08KB) | q=85 / CC=1 / 네 모서리 투명 / y=31~491(높이 461px, 앞모습 461px) / 중심 x=250.0 |
| public/assets/monsters/slime_attack.webp | 산성 점액 공격 | 512x512 | 54,956B (53.67KB) | q=85 / CC=1 / 네 모서리 투명 / y=52~491(높이 440px, 앞모습 394px) / 중심 x=255.0 |
| public/assets/monsters/boneCaller_attack.webp | 뼈 부름꾼 공격 | 512x512 | 52,180B (50.96KB) | q=85 / CC=1 / 네 모서리 투명 / y=21~491(높이 471px, 앞모습 461px) / 중심 x=259.0 |
| public/assets/monsters/boneCaller_side.webp | 뼈 부름꾼 옆모습(우향) | 512x512 | 32,810B (32.04KB) | q=85 / CC=1 / 네 모서리 투명 / y=31~491(높이 461px, 앞모습 461px) / 중심 x=285.5 |
| public/assets/monsters/boneCaller_back.webp | 뼈 부름꾼 뒷모습 | 512x512 | 34,430B (33.62KB) | q=85 / CC=1 / 네 모서리 투명 / y=31~491(높이 461px, 앞모습 461px) / 중심 x=274.0 |
| public/assets/monsters/tunnelWorm_attack.webp | 굴파기 벌레 공격 | 512x512 | 41,136B (40.17KB) | q=85 / CC=1 / 네 모서리 투명 / y=31~491(높이 461px, 앞모습 461px) / 중심 x=244.5 |
| public/assets/monsters/tunnelWorm_side.webp | 굴파기 벌레 옆모습(우향) | 512x512 | 39,512B (38.59KB) | q=85 / CC=1 / 네 모서리 투명 / y=31~491(높이 461px, 앞모습 461px) / 중심 x=271.0 |

## 내기 전 3가지 확인 결과
1. 앞모습 나란히 비교(키·발 높이): 12종 전부 어두운 체크무늬 배경 시트에서 앞모습과 공격·옆·뒷모습을 한 줄에 배치해 발바닥 기준선(y=491, 하단 여백 20px)과 캐릭터 크기가 일치함을 확인했다.
2. 옆모습 방향 확인: 11종(_side 전체: goblin, rat, skeletonWarrior, skeletonArcher, orc, cultist, spider, wraith, ghoul, boneCaller, tunnelWorm) 모두 화면 오른쪽을 향함을 확인했다.
3. 어두운 배경 투명 경계 확인: 33장 전부 프리멀티플라이드 알파 축소 및 외곽 정제로 흰 테두리·번진 색·마젠타·AI 반짝이·떨어진 조각이 없음을 확인했다.

## 파일 목록
- 새 파일:
  - public/assets/monsters/boneCaller_attack.webp
  - public/assets/monsters/boneCaller_back.webp
  - public/assets/monsters/boneCaller_side.webp
  - public/assets/monsters/cultist_attack.webp
  - public/assets/monsters/cultist_back.webp
  - public/assets/monsters/cultist_side.webp
  - public/assets/monsters/ghoul_attack.webp
  - public/assets/monsters/ghoul_back.webp
  - public/assets/monsters/ghoul_side.webp
  - public/assets/monsters/goblin_attack.webp
  - public/assets/monsters/goblin_back.webp
  - public/assets/monsters/goblin_side.webp
  - public/assets/monsters/orc_attack.webp
  - public/assets/monsters/orc_back.webp
  - public/assets/monsters/orc_side.webp
  - public/assets/monsters/rat_attack.webp
  - public/assets/monsters/rat_back.webp
  - public/assets/monsters/rat_side.webp
  - public/assets/monsters/skeletonArcher_attack.webp
  - public/assets/monsters/skeletonArcher_back.webp
  - public/assets/monsters/skeletonArcher_side.webp
  - public/assets/monsters/skeletonWarrior_attack.webp
  - public/assets/monsters/skeletonWarrior_back.webp
  - public/assets/monsters/skeletonWarrior_side.webp
  - public/assets/monsters/slime_attack.webp
  - public/assets/monsters/spider_attack.webp
  - public/assets/monsters/spider_back.webp
  - public/assets/monsters/spider_side.webp
  - public/assets/monsters/tunnelWorm_attack.webp
  - public/assets/monsters/tunnelWorm_side.webp
  - public/assets/monsters/wraith_attack.webp
  - public/assets/monsters/wraith_back.webp
  - public/assets/monsters/wraith_side.webp
- 수정: 없음
- 삭제: 없음

## 4장 규칙 및 정적 검증 대조
- 4장 코드 규칙: src/sim, src/net/sync.ts, src/profile.ts, firestore.rules, src/main.ts, 기존 앞모습 WebP 및 문서 무수정으로 결정론/저장 호환/번들 크기/그리기-판정 쌍 영향 없음.
- 수정 파일별 4가지 정적 검증 대조: 신규 WebP 33종 전수 유효 RIFF/WEBP, 512x512 RGBA 투명, 품질 85(전원 q=85), 용량 상한 준수(26.19~53.67KB <= 70KB, 총 1,308,590B / 1277.92KB), 전 파일 단일 연결 요소(CC=1)·네 모서리 알파 0·마젠타/AI 반짝이 0 확인; handoff/neon-086.md는 UTF-8(BOM 없음)/LF(CR 0)/U+FFFD 0/이모지 0건/파일 목록 33개와 ZIP 구성 1:1 일치 및 README.md 미포함 확인.

## 눌러 보는 법
1. 머지 후 지하미궁(던전) 1인칭 탐험에서 고블린·거대 쥐·해골 전사·해골 궁수·오크·광신도·동굴 거미·망령·구울·산성 점액·뼈 부름꾼·굴파기 벌레가 돌아다니거나 등을 돌렸을 때 옆모습(좌우 반전 포함)과 뒷모습이 자연스럽게 전환되는지 PC와 ?ui=mobile에서 확인한다.
2. 전투 중 몬스터 공격 순간에 공격 자세(_attack)로 전환될 때 키와 발 높이가 튀지 않고 앞모습과 같은 캐릭터로 보이는지 확인한다.

## 못 확인한 것
- 실행 환경에 Node/TypeScript가 없어 npm run typecheck, npm run build, 빌드 후 메인 번들 크기, node scripts/check-diff.mjs 및 실제 브라우저 렌더링 확인은 미확인 상태다(GitHub Actions 자동 점검으로 검증 예정).
