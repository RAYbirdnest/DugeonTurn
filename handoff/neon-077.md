# neon-077 보고서

BASE: db6515e
요약: 리소스 사이클 — v1.8 개선 이펙트 7종 및 조력자 5명·고블린 상인 초상화 6종 일괄 추가 (claude-021용 완료)
날짜: 2026-12-20

## 한 일
- **리소스 사이클 (GEMINI.md 4.9 · claude-021 요청서 1/2·2/2 일괄 처리 — 총 13종):**
  - **v1.8 개선 이펙트 7종 (`public/assets/fx/*.webp`):** 사용자 피드백을 반영해 깔끔한 단선 검기(`fx_sword_qi`), 불꽃·폭발 없는 잔혹한 뼈·검붉은 핏방울 두개골 분쇄(`fx_skull_crush`), 작은 한 점 집중 보라·흰 별빛 X자 찌르기(`fx_stab_point`), 금빛 방패 문장 막기(`fx_shield_raise`), 녹색 이중 과녁 수축 명중(`fx_target_lock`), 보랏빛 그림자 잔상 순간이동(`fx_shadow_leap`), 정면 화살촉 꽂힘 파편·충격 고리(`fx_arrow_pierce`) 7종을 `1024×128`(칸당 `128×128`, 8칸 가로 시트) 완전 투명 RGBA WebP(품질 85 · 각 60KB 이하)로 제작했다.
  - **조력자 5명 + 고블린 상인 초상화 6종 (`public/assets/portraits/*.webp`):** 기존 상인 초상화(`npc_weapon.webp` 등)와 같은 다크 판타지 유화풍(가슴 위 상반신 · 가운데 구도 · 어두운 배경 · 오른쪽 횃불/촛불 조명)으로 새 인물 6종(`npc_sage` · `npc_trader` · `npc_drill` · `npc_scout` · `npc_arena` · `npc_goblin`)을 제작해 우하단 AI 반짝이 표시 완전 제거 후 `512×512` 불투명 RGB WebP(품질 85 · 각 80KB 이하)로 저장했다.
  - `src/render/fxSprites.ts` · `src/render/companions.ts` · `src/render/portraitImages.ts` · `src/render/portrait.ts`에 연결 코드가 이미 반영되어 있어 파일 추가만으로 즉시 적용된다. 요청서 지시에 따라 `src/` 코드·버전·패치노트·`기획서.md`·`README.md`·`GEMINI.md`는 일절 수정하지 않았다.
- **이미지별 규격 및 검증 내역 — 이펙트 7종:**
  - `public/assets/fx/fx_sword_qi.webp` (검기 · 1회) · 1024×128 (8칸×128×128) · 13,954B (13.63KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_skull_crush.webp` (두개골 부수기 · 1회) · 1024×128 (8칸×128×128) · 52,674B (51.44KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_stab_point.webp` (급소 찌르기 · 1회) · 1024×128 (8칸×128×128) · 16,248B (15.87KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_shield_raise.webp` (방패 막기 · 1회) · 1024×128 (8칸×128×128) · 59,328B (57.94KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_target_lock.webp` (과녁 명중 · 1회) · 1024×128 (8칸×128×128) · 55,104B (53.81KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_shadow_leap.webp` (그림자 도약 · 1회) · 1024×128 (8칸×128×128) · 34,894B (34.08KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_arrow_pierce.webp` (화살 꽂힘 · 1회) · 1024×128 (8칸×128×128) · 47,274B (46.17KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
- **이미지별 규격 및 검증 내역 — 조력자·고블린 상인 초상화 6종:**
  - `public/assets/portraits/npc_sage.webp` (이소 · 서적 해독가) · 512×512 · 45,876B (44.80KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 상인 초상 규격 동일, RGB)
  - `public/assets/portraits/npc_trader.webp` (렌 · 서적 교환상) · 512×512 · 39,936B (39.00KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 상인 초상 규격 동일, RGB)
  - `public/assets/portraits/npc_drill.webp` (브란 · 교관) · 512×512 · 52,254B (51.03KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 상인 초상 규격 동일, RGB)
  - `public/assets/portraits/npc_scout.webp` (시엔 · 정찰대장) · 512×512 · 44,866B (43.81KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 상인 초상 규격 동일, RGB)
  - `public/assets/portraits/npc_arena.webp` (고룸 · 투기장지기) · 512×512 · 55,636B (54.33KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 상인 초상 규격 동일, RGB)
  - `public/assets/portraits/npc_goblin.webp` (던전 고블린 상인) · 512×512 · 55,188B (53.89KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 상인 초상 규격 동일, RGB)

## 파일 목록
- 새 파일: public/assets/fx/fx_arrow_pierce.webp
- 새 파일: public/assets/fx/fx_shadow_leap.webp
- 새 파일: public/assets/fx/fx_shield_raise.webp
- 새 파일: public/assets/fx/fx_skull_crush.webp
- 새 파일: public/assets/fx/fx_stab_point.webp
- 새 파일: public/assets/fx/fx_sword_qi.webp
- 새 파일: public/assets/fx/fx_target_lock.webp
- 새 파일: public/assets/portraits/npc_arena.webp
- 새 파일: public/assets/portraits/npc_drill.webp
- 새 파일: public/assets/portraits/npc_goblin.webp
- 새 파일: public/assets/portraits/npc_sage.webp
- 새 파일: public/assets/portraits/npc_scout.webp
- 새 파일: public/assets/portraits/npc_trader.webp

## 눌러 보는 법
- **이펙트 7종 (`claude-021` 연결 코드 자동 적용):** 훈련장·던전 전투에서 검기(`fx_sword_qi`), 도끼 두개골 분쇄(`fx_skull_crush`), 단검 급소 찌르기(`fx_stab_point`), 방패 막기(`fx_shield_raise`), 활 과녁 명중(`fx_target_lock`)·화살 꽂힘(`fx_arrow_pierce`), 그림자 도약(`fx_shadow_leap`)이 검은 배경·칸 넘침 없이 투명하게 재생되는지 PC와 `?ui=mobile`에서 확인한다.
- **조력자·고블린 상인 초상화 6종:** 로비 → `상인` 탭의 조력자 목록(`이소`·`렌`·`브란`·`시엔`·`고룸`)과 던전 고블린 상인 조우 화면에서 예전 직업 초상·도트 대신 새 유화 초상화 6종이 표시되는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **수정 파일별 4가지 정적 검증 대조 (신규 WebP 13개 + 보고서 1개 전수 통과):** ① UTF-8(BOM 0)·LF(CR 0)·`U+FFFD` 0·이모지 및 장식 기호(`4.10` 범위) 0건·제어 문자 0건 ② 이펙트 7종 전수 유효 RIFF/WEBP·`1024×128`(8칸×`128×128`) RGBA 투명·용량 13,954~59,328B(각 60KB 이하)·전 칸 좌우 경계 알파 0(칸 넘침 0px)·전 32개 칸 모서리 알파 0·AI 반짝이 역알파 복원 제거·마젠타 잔여 0px, 초상화 6종 전수 유효 RIFF/WEBP·`512×512` RGB 불투명·용량 39,936~55,636B(각 80KB 이하)·우하단 AI 반짝이 인페인팅 제거·글자/숫자/워터마크 0 확인 ③ `main-db6515e.zip` 기준 `fxSprites.ts`·`companions.ts`·`portrait.ts` 키 13종 1:1 일치 및 기존 미존재 신규 파일 13개 확인 ④ `## 파일 목록`(handoff 자체·`DELETE.txt` 제외 13개)↔ZIP 구성 1:1 일치 및 `README.md` 미포함 확인.
  - **4장 규칙 확인 결과:** 리소스 사이클 — `src/` 코드·`Profile`·`src/net/sync.ts`·`src/net/guestCmd.ts`·`firestore.rules`·`README.md`·`src/patchNotes.ts`·`기획서.md`·`GEMINI.md` 무변경(시뮬레이션 결정론·난수 순서·저장본 호환·메인 번들 코드 무영향).
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`(빌드 후 메인 번들 크기)·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 화면 확인은 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## 위험 변경
- 없음 (리소스 사이클 — 이펙트 WebP 7개 + 초상화 WebP 6개만 추가, 코드·저장 형태·파티 동기화·firestore.rules·난수 호출 순서·의존성 무변경)

## 문서에 반영한 것
- 없음 (리소스 사이클 — GEMINI.md 4.9 및 요청서 지시에 따라 코드·버전·패치노트·기획서·README·GEMINI.md 무변경)
