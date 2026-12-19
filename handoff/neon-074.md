# neon-074 보고서

BASE: fa5d597
요약: 리소스 사이클 — 모험가 공용 퍽 아이콘 40종(v1.3) 추가 (claude-015용 2/2)
날짜: 2026-12-20

## 한 일
- **리소스 사이클 (GEMINI.md 4.9 · claude-015 리소스 요청서 2/2 — 모험가 공용 퍽 아이콘 40종):**
  - `neon-073`(스킬 아이콘 43종)에 이어 두 번째 묶음인 v1.3 모험가 공용 퍽 아이콘 40종(전환 8 · 대가 8 · 쌓기 8 · 던전 8 · 조합 8)을 완성해 넣었다.
  - 기존 `public/assets/perks/*.webp` 아이콘과 동일한 다크 판타지 유화 손그림 화풍과 규격(`128×128` 불투명 RGB 카드 · WebP 품질 85 · 각 10KB 이하 · 총 151,172B / 147.63KB)으로 제작했고, 우하단 AI 반짝이 표시·구분선·글자·숫자·워터마크·마젠타 잔여를 모두 제거했다.
  - `src/render/perkIcons.ts`에 40종 ID가 이미 연결되어 있어 파일 배치만으로 즉시 표시된다. 요청서 지시에 따라 `src/` 코드·버전·패치노트·`기획서.md`·`README.md`·`GEMINI.md`는 일절 수정하지 않았다.
- **이미지별 규격 및 검증 내역 (40종):**
  - `public/assets/perks/ap_hand_swap.webp` · 128×128 · 3,484B (3.40KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_flow.webp` · 128×128 · 3,904B (3.81KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_gap_swap.webp` · 128×128 · 3,852B (3.76KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_improv.webp` · 128×128 · 2,886B (2.82KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_dual_mastery.webp` · 128×128 · 3,614B (3.53KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_collector.webp` · 128×128 · 4,264B (4.16KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_family_cycle.webp` · 128×128 · 3,230B (3.15KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_allround.webp` · 128×128 · 4,478B (4.37KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_glass_cannon.webp` · 128×128 · 4,512B (4.41KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_blood_pact.webp` · 128×128 · 3,776B (3.69KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_light_body.webp` · 128×128 · 3,328B (3.25KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_greed.webp` · 128×128 · 3,506B (3.42KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_zeal.webp` · 128×128 · 4,876B (4.76KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_lone_wolf.webp` · 128×128 · 2,728B (2.66KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_cursed_luck.webp` · 128×128 · 4,242B (4.14KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_last_stand.webp` · 128×128 · 3,210B (3.13KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_wound_collector.webp` · 128×128 · 4,696B (4.59KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_grudge.webp` · 128×128 · 3,592B (3.51KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_hunt_heat.webp` · 128×128 · 3,444B (3.36KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_chain_kill.webp` · 128×128 · 2,782B (2.72KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_perfectionist.webp` · 128×128 · 3,988B (3.89KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_finisher.webp` · 128×128 · 3,668B (3.58KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_poison_cycle.webp` · 128×128 · 4,114B (4.02KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_blood_drink.webp` · 128×128 · 2,242B (2.19KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_cartographer.webp` · 128×128 · 5,066B (4.95KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_grave_robber.webp` · 128×128 · 4,784B (4.67KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_last_escape.webp` · 128×128 · 5,268B (5.14KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_collapse_dash.webp` · 128×128 · 5,208B (5.09KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_quiet_step.webp` · 128×128 · 2,432B (2.38KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_treasure_sense.webp` · 128×128 · 3,142B (3.07KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_corpse_loot.webp` · 128×128 · 3,872B (3.78KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_return_charm.webp` · 128×128 · 3,624B (3.54KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_spellblade.webp` · 128×128 · 3,050B (2.98KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_hunter_warrior.webp` · 128×128 · 2,698B (2.63KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_venom_archer.webp` · 128×128 · 3,652B (3.57KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_paladin.webp` · 128×128 · 3,544B (3.46KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_shadow_mage.webp` · 128×128 · 3,908B (3.82KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_general.webp` · 128×128 · 2,816B (2.75KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_blood_magic.webp` · 128×128 · 4,920B (4.80KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/ap_five_paths.webp` · 128×128 · 4,772B (4.66KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 퍽 아이콘 규격 동일, RGB 카드)

## 파일 목록
- 새 파일: public/assets/perks/ap_allround.webp
- 새 파일: public/assets/perks/ap_blood_drink.webp
- 새 파일: public/assets/perks/ap_blood_magic.webp
- 새 파일: public/assets/perks/ap_blood_pact.webp
- 새 파일: public/assets/perks/ap_cartographer.webp
- 새 파일: public/assets/perks/ap_chain_kill.webp
- 새 파일: public/assets/perks/ap_collapse_dash.webp
- 새 파일: public/assets/perks/ap_collector.webp
- 새 파일: public/assets/perks/ap_corpse_loot.webp
- 새 파일: public/assets/perks/ap_cursed_luck.webp
- 새 파일: public/assets/perks/ap_dual_mastery.webp
- 새 파일: public/assets/perks/ap_family_cycle.webp
- 새 파일: public/assets/perks/ap_finisher.webp
- 새 파일: public/assets/perks/ap_five_paths.webp
- 새 파일: public/assets/perks/ap_flow.webp
- 새 파일: public/assets/perks/ap_gap_swap.webp
- 새 파일: public/assets/perks/ap_general.webp
- 새 파일: public/assets/perks/ap_glass_cannon.webp
- 새 파일: public/assets/perks/ap_grave_robber.webp
- 새 파일: public/assets/perks/ap_greed.webp
- 새 파일: public/assets/perks/ap_grudge.webp
- 새 파일: public/assets/perks/ap_hand_swap.webp
- 새 파일: public/assets/perks/ap_hunt_heat.webp
- 새 파일: public/assets/perks/ap_hunter_warrior.webp
- 새 파일: public/assets/perks/ap_improv.webp
- 새 파일: public/assets/perks/ap_last_escape.webp
- 새 파일: public/assets/perks/ap_last_stand.webp
- 새 파일: public/assets/perks/ap_light_body.webp
- 새 파일: public/assets/perks/ap_lone_wolf.webp
- 새 파일: public/assets/perks/ap_paladin.webp
- 새 파일: public/assets/perks/ap_perfectionist.webp
- 새 파일: public/assets/perks/ap_poison_cycle.webp
- 새 파일: public/assets/perks/ap_quiet_step.webp
- 새 파일: public/assets/perks/ap_return_charm.webp
- 새 파일: public/assets/perks/ap_shadow_mage.webp
- 새 파일: public/assets/perks/ap_spellblade.webp
- 새 파일: public/assets/perks/ap_treasure_sense.webp
- 새 파일: public/assets/perks/ap_venom_archer.webp
- 새 파일: public/assets/perks/ap_wound_collector.webp
- 새 파일: public/assets/perks/ap_zeal.webp

## 눌러 보는 법
- 로비 → `모험가` 탭 → `퍽` 보기에서 공용 퍽 40종(전환 · 대가 · 쌓기 · 던전 · 조합 갈래) 아이콘이 기존 퍽 아이콘과 자연스럽게 어울리며 선명하게 표시되는지 PC와 `?ui=mobile`에서 확인한다.
- 공용 퍽을 장착한 뒤 로비 홈 중앙 장착 아이콘 스트립과 상세 툴팁에서도 아이콘이 정상 표시되는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **수정 파일별 4가지 정적 검증 대조 (신규 WebP 40개 + 보고서 1개 전수 통과):** ① UTF-8(BOM 0)·LF(CR 0)·`U+FFFD` 0·이모지 및 장식 기호(`4.10` 범위) 0건·제어 문자 0건 ② 신규 WebP 40종 전수 유효 RIFF/WEBP·`128×128` RGB 불투명·용량 2,242~5,268B(총 151,172B / 147.63KB · 전 파일 10KB 이하)·우하단 AI 반짝이 역알파 복원 제거·구분선/외곽 검은 테두리 0·글자/숫자/워터마크/마젠타 잔여 0px 확인 ③ `main-fa5d597.zip` 기준 `src/render/perkIcons.ts`·`src/sim/perks.ts`의 공용 퍽 ID 40종과 1:1 일치 및 기존 미존재 신규 파일 40개 확인 ④ `## 파일 목록`(handoff 자체·`DELETE.txt` 제외 40개)↔ZIP 구성 1:1 일치 및 `README.md` 미포함 확인.
  - **4장 규칙 확인 결과:** 리소스 사이클 — `src/` 코드·`Profile`·`src/net/sync.ts`·`src/net/guestCmd.ts`·`firestore.rules`·`README.md`·`src/patchNotes.ts`·`기획서.md`·`GEMINI.md` 무변경(시뮬레이션 결정론·난수 순서·저장본 호환·메인 번들 코드 무영향).
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`(빌드 후 메인 번들 크기)·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 화면 확인은 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## 위험 변경
- 없음 (리소스 사이클 — 공용 퍽 아이콘 WebP 40개만 추가, 코드·저장 형태·파티 동기화·firestore.rules·난수 호출 순서·의존성 무변경)

## 문서에 반영한 것
- 없음 (리소스 사이클 — GEMINI.md 4.9 및 요청서 지시에 따라 코드·버전·패치노트·기획서·README·GEMINI.md 무변경)
