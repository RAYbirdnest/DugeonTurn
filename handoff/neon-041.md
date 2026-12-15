# neon-041 보고서

BASE: 656e24e
요약: v0.62: 영웅 5직업 상태별 초상화 · 보스 3종 상태별 손그림 일러스트 & 일반 몬스터 역동 연출
날짜: 2026-12-15

## 한 일
- **영웅 5직업 상태별 초상화 일러스트 (평상시 · 공격 · 피격 · 사망, 총 20종)**:
  - 전사·바바리안·도적·레인저·마법사 5직업 모두 동일한 얼굴·갑옷·조명으로 통일된 4상태 손그림 초상화(`512×512` WebP · 워터마크/✦ 0%)를 제작해 기본 5종을 갱신하고 `_attack`/`_hurt`/`_dead` 15종을 추가했다.
  - `src/render/portraitImages.ts`·`portrait.ts`·`combat.ts`를 연동해 공격·스킬·반격 시 공격 표정(550ms + 순간 줌 펀치), 피격 시 고통 표정(420ms), 체력 0 시 쓰러진 표정으로 즉시 전환된다.
- **보스 3종 상태별 손그림 일러스트 (평상시 · 공격 · 피격 · 사망, 총 12종)**:
  - 해골 왕(`boneKing`) · 살덩이 골렘(`fleshGolem`) · 백작 블라드(`countVlad`) 3종 모두 4상태 투명 WebP(`512×512` RGBA · 파일당 24~53KB · 마젠타 잔여 0 · 네 모서리 투명 · 몸과 떨어진 조각 없음 확인 완료)로 제작해 기본 3종을 갱신하고 `_attack`/`_hurt`/`_dead` 9종을 추가했다.
  - `src/render/monsterImages.ts`·`monsterArt.ts`·`combat.ts`를 연동해 패턴 시전·돌진 시 공격 포즈, 피격 시 경직 포즈, 격파 시 전용 사망 포즈로 전환된다.
- **일반·네임드 몬스터 역동 연출 & 처치 쓰러짐 연출 (`src/render/combat.ts`, `src/main.ts`)**:
  - 전용 포즈가 없는 일반·네임드 몬스터에 미세 호흡, 공격 시전 시 전방 돌진·기울기·붉은 안광 예고, 피격 시 물리 뒤젖힘, 그로기 비틀거림을 추가했다.
  - 몬스터·보스 처치 시 비차단 쓰러짐 소멸 연출(`drawDefeatFx`)을 추가해 단독/보스 처치 직후에도 보스의 전용 사망 일러스트가 무너지며 불씨와 함께 소멸하는 장면을 온전히 볼 수 있다.

## 파일 목록
- 새 파일: public/assets/monsters/boneKing_attack.webp
- 새 파일: public/assets/monsters/boneKing_dead.webp
- 새 파일: public/assets/monsters/boneKing_hurt.webp
- 새 파일: public/assets/monsters/countVlad_attack.webp
- 새 파일: public/assets/monsters/countVlad_dead.webp
- 새 파일: public/assets/monsters/countVlad_hurt.webp
- 새 파일: public/assets/monsters/fleshGolem_attack.webp
- 새 파일: public/assets/monsters/fleshGolem_dead.webp
- 새 파일: public/assets/monsters/fleshGolem_hurt.webp
- 새 파일: public/assets/portraits/barbarian_attack.webp
- 새 파일: public/assets/portraits/barbarian_dead.webp
- 새 파일: public/assets/portraits/barbarian_hurt.webp
- 새 파일: public/assets/portraits/mage_attack.webp
- 새 파일: public/assets/portraits/mage_dead.webp
- 새 파일: public/assets/portraits/mage_hurt.webp
- 새 파일: public/assets/portraits/ranger_attack.webp
- 새 파일: public/assets/portraits/ranger_dead.webp
- 새 파일: public/assets/portraits/ranger_hurt.webp
- 새 파일: public/assets/portraits/rogue_attack.webp
- 새 파일: public/assets/portraits/rogue_dead.webp
- 새 파일: public/assets/portraits/rogue_hurt.webp
- 새 파일: public/assets/portraits/warrior_attack.webp
- 새 파일: public/assets/portraits/warrior_dead.webp
- 새 파일: public/assets/portraits/warrior_hurt.webp
- 수정: GEMINI.md
- 수정: README.md
- 수정: public/assets/monsters/boneKing.webp
- 수정: public/assets/monsters/countVlad.webp
- 수정: public/assets/monsters/fleshGolem.webp
- 수정: public/assets/portraits/barbarian.webp
- 수정: public/assets/portraits/mage.webp
- 수정: public/assets/portraits/ranger.webp
- 수정: public/assets/portraits/rogue.webp
- 수정: public/assets/portraits/warrior.webp
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/render/combat.ts
- 수정: src/render/monsterArt.ts
- 수정: src/render/monsterImages.ts
- 수정: src/render/portrait.ts
- 수정: src/render/portraitImages.ts

## 눌러 보는 법
- **영웅 5직업 초상화 상태 확인:** 로비 홈에서 **훈련장**에 들어가 기본 공격/스킬을 시전할 때 좌하단 초상화가 **공격 표정**으로 바뀌는지 확인하고, 던전에서 적에게 피격 시 **피격 표정**, 체력 0 시 **사망 표정**으로 전환되는지 확인한다.
- **일반 몬스터 & 보스 3종 상태 연출 확인:** 던전 전투에서 일반 몬스터의 미세 호흡·공격 시전 붉은 안광·피격 뒤젖힘·처치 시 쓰러짐 소멸을 확인하고, 보스방(해골 왕·살덩이 골렘·백작 블라드)에서 패턴 시전 시 **공격 포즈**, 타격 시 **피격 포즈**, 처치 시 **전용 사망 일러스트 격파 연출**을 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **4장 규칙 확인 결과**:
    - `src/sim/`·저장 형태(`Profile`)·`src/net/sync.ts`·`firestore.rules`: 무변경 (결정론·저장본 100% 유지).
    - 이미지 에셋 32종(영웅 초상화 20종 + 보스 스프라이트 12종): 모두 `512×512` WebP, 파일당 20~53KB(80KB 이하), 보스 12종 마젠타 잔여 0·네 모서리 투명·몸과 떨어진 조각 없음·워터마크/✦ 반짝이 0건 확인 완료.
    - 화면 규칙: `shadowBlur` 추가 0건, Firebase 동적 import 유지, PC·모바일 배치 준수.
  - **정적 검증**: 수정 텍스트 파일 9개 + 보고서 1개 전체 UTF-8(BOM 없음)·LF(CR 0건)·깨진 글자(`U+FFFD` 0건)·이모지 감소 0건·파일 축소 경고 0건·`check-diff.mjs` 기준 공백 오차 0건·괄호/문자열/템플릿 균형·미사용 import/변수 0건 검증 완료.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 플레이 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`src/sim/`·`Profile`·`src/net/sync.ts`·`firestore.rules`·외부 의존성 변경 없음).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.62` (2026-12-15) 항목 추가 (`VERSION = '0.62'`).
- `README.md`: `구현된 것` 맨 위에 `4.62단계 (v0.62 · Gemini NEON 041 · QA 개편 3/4: 영웅 5직업·보스 3종 상태별 손그림 일러스트 & 일반 몬스터 역동 연출)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.62` 행 추가.
