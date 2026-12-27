# neon-082 보고서

BASE: cb0d11f
요약: 리소스 요청서 합본(v6.0/v6.9/v7.0) 1차분 16종 제작 (신규 몬스터 6종 + 동료 5직업 front/back 10종, 코드 무수정)
날짜: 2026-12-27

## 만든 것
- 리소스요청서_모음.md의 1차 묶음 16종을 어두운 판타지 손그림(handoff/neon-002.md 공통 화풍, 또렷한 잉크 외곽선, 바닥 그림자 없음, 글자/로고 없음)으로 제작해 WebP 품질 85 투명 RGBA로 저장했다.
- 코드 연결이 이미 완료되어 있고 임시 파일로 검증된 상태이므로 src/ 코드, 버전, 패치노트, 기획서.md, README.md, GEMINI.md는 수정하지 않았다.
- 2차 묶음 20종(판단하는 방 소품 6종 + 층 목표 소품 4종 + 동료 side 5종 + 동료 down 5종)은 neon-083.zip으로 분리 전달 예정이다.

## 이미지별 검증 결과 (16종)
| 경로 | 설명 | 가로x세로 | 용량 | 떨어진 조각 / 모서리 투명 여부 |
| --- | --- | --- | --- | --- |
| public/assets/monsters/boneCaller.webp | 뼈 부름꾼 | 512x512 | 35,716B (34.88KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(발밑 3.9%) |
| public/assets/monsters/tunnelWorm.webp | 굴파기 벌레 | 512x512 | 34,472B (33.66KB) | 떨어진 조각 없음(CC=5) / 네 모서리 투명(발밑 3.9%) |
| public/assets/monsters/hollowArmor.webp | 빈 갑옷 | 512x512 | 30,304B (29.59KB) | 잡조각 없음(투구 부유 및 푸른 안개 유지, CC=8) / 네 모서리 투명(발밑 3.9%) |
| public/assets/monsters/bloodBat.webp | 핏빛 박쥐 | 512x512 | 26,062B (25.45KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(발밑 18.0%) |
| public/assets/monsters/ashHusk.webp | 재의 껍데기 | 512x512 | 37,248B (36.38KB) | 잡조각 없음(손끝 부스러지는 재 유지, CC=23) / 네 모서리 투명(발밑 3.9%) |
| public/assets/monsters/doomRinger.webp | 종말의 종지기 | 512x512 | 27,890B (27.24KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(발밑 3.9%) |
| public/assets/allies/warrior_front.webp | 전사 정면 | 600x840 | 67,686B (66.10KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(발밑 0.36%, 머리끝 5.00%) |
| public/assets/allies/warrior_back.webp | 전사 뒷모습 | 600x840 | 53,864B (52.60KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(발밑 0.36%, 머리끝 5.12%) |
| public/assets/allies/barbarian_front.webp | 바바리안 정면 | 600x840 | 80,868B (78.97KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(발밑 0.36%, 머리끝 5.00%) |
| public/assets/allies/barbarian_back.webp | 바바리안 뒷모습 | 600x840 | 76,204B (74.42KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(발밑 0.48%, 머리끝 5.00%) |
| public/assets/allies/rogue_front.webp | 도적 정면 | 600x840 | 41,968B (40.98KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(발밑 0.48%, 머리끝 5.00%) |
| public/assets/allies/rogue_back.webp | 도적 뒷모습 | 600x840 | 36,286B (35.44KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(발밑 0.48%, 머리끝 5.00%) |
| public/assets/allies/ranger_front.webp | 레인저 정면 | 600x840 | 67,450B (65.87KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(발밑 0.36%, 머리끝 5.00%) |
| public/assets/allies/ranger_back.webp | 레인저 뒷모습 | 600x840 | 61,290B (59.85KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(발밑 0.36%, 머리끝 5.00%) |
| public/assets/allies/mage_front.webp | 마법사 정면 | 600x840 | 55,110B (53.82KB) | 떨어진 조각 없음(CC=2) / 네 모서리 투명(발밑 0.36%, 머리끝 5.12%) |
| public/assets/allies/mage_back.webp | 마법사 뒷모습 | 600x840 | 46,068B (44.99KB) | 떨어진 조각 없음(CC=1) / 네 모서리 투명(발밑 0.36%, 머리끝 5.00%) |

## 동료 직업별 일관성 확인 (1차 front / back 비교)
- 5직업 모두 front를 기준 원본으로 삼아 back을 직접 참조 생성했으며, 같은 직업의 옷/갑옷/망토/무기 좌우 손 위치/체형이 일치하고 발밑 여백과 키(머리끝-발바닥)가 1px 이내로 정렬됨을 확인했다.
- warrior: 강철 투구/어깨 갑옷/검붉은 망토/오른손 장검/왼팔 붉은 방패 일치, front/back 키 차이 1px, 발밑 여백 0.36% / 0.36%, 머리끝 5.00% / 5.12%(검 끝 1.67%).
- barbarian: 붉은 갈색 머리/털가죽 어깨 및 치마/맨팔/두 손 도끼 일치, front/back 키 차이 1px, 발밑 여백 0.36% / 0.48%, 머리끝 5.00% / 5.00%.
- rogue: 짙은 보랏빛 두건 망토/가죽 방어구/양손 단검 일치, front/back 키 차이 0px, 발밑 여백 0.48% / 0.48%, 머리끝 5.00% / 5.00%.
- ranger: 짙은 초록 두건 망토/등 위 화살통/왼손 긴 활 일치, front/back 키 차이 0px, 발밑 여백 0.36% / 0.36%, 머리끝 5.00% / 5.00%.
- mage: 남색 금빛 옷단 두건 로브/오른손 푸른 수정 나무 지팡이 일치, front/back 키 차이 1px, 발밑 여백 0.36% / 0.36%, 머리끝 5.12% / 5.00%.
- 미제작(2차 neon-083.zip 예정): 동료 side 5종, 동료 down 5종, 판단하는 방 소품 6종, 층 목표 소품 4종.

## 파일 목록
- 새 파일:
  - public/assets/monsters/boneCaller.webp
  - public/assets/monsters/tunnelWorm.webp
  - public/assets/monsters/hollowArmor.webp
  - public/assets/monsters/bloodBat.webp
  - public/assets/monsters/ashHusk.webp
  - public/assets/monsters/doomRinger.webp
  - public/assets/allies/warrior_front.webp
  - public/assets/allies/warrior_back.webp
  - public/assets/allies/barbarian_front.webp
  - public/assets/allies/barbarian_back.webp
  - public/assets/allies/rogue_front.webp
  - public/assets/allies/rogue_back.webp
  - public/assets/allies/ranger_front.webp
  - public/assets/allies/ranger_back.webp
  - public/assets/allies/mage_front.webp
  - public/assets/allies/mage_back.webp
- 수정: 없음
- 삭제: 없음

## 4장 규칙 및 정적 검증 대조
- 4장 코드 규칙: src/sim, src/net/sync.ts, src/profile.ts, firestore.rules, src/main.ts 및 문서 무수정으로 결정론/저장 호환/번들 크기/그리기-판정 쌍 영향 없음.
- 수정 파일별 4가지 정적 검증 대조: 신규 WebP 16종 전부 유효 RIFF/WEBP, 지정 규격(512x512 6종 / 600x840 10종) RGBA 투명, 품질 85, 용량 상한 준수(몬스터 25.45~36.38KB <= 80KB, 동료 35.44~78.97KB <= 90KB), 네 모서리 알파 0, 마젠타 잔여 0px, 우하단 AI 생성 표시 완전 제거 확인; handoff/neon-082.md는 UTF-8(BOM 없음)/LF(CR 0)/U+FFFD 0/이모지 0건/파일 목록 16개와 ZIP 구성 1:1 일치 및 README.md 미포함 확인.

## 눌러 보는 법
1. 머지 후 던전 전투에서 신규 몬스터 6종(boneCaller, tunnelWorm, hollowArmor, bloodBat, ashHusk, doomRinger)이 발밑 여백(bloodBat은 공중 약 18%)과 투명 배경으로 자연스럽게 출력되는지 확인한다.
2. 투기장(front) 및 파티 던전(front/back)에서 5직업 동료가 방향 전환 시 키와 복장/무기가 흔들림 없이 이어지고 옆 칸을 가리지 않는지 PC와 ?ui=mobile에서 확인한다.

## 못 확인한 것
- 실행 환경에 Node/TypeScript가 없어 npm run typecheck, npm run build, 빌드 후 메인 번들 크기, node scripts/check-diff.mjs 및 실제 브라우저 렌더링 확인은 미확인 상태다(GitHub Actions 자동 점검으로 검증 예정).
