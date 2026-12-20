# neon-076 보고서

BASE: ed22587
요약: 리소스 사이클 — 전투·던전 이펙트 2/2 (상태·회복·던전 13종, 1024×128 투명 8프레임 시트) 추가 (claude-019용 완료)
날짜: 2026-12-20

## 한 일
- **리소스 사이클 (GEMINI.md 4.9 · claude-019 이펙트 요청서 2/2 — 상태·회복·던전 13종):**
  - `neon-075`(타격·무기 궤적·원소 15종)에 이어 두 번째 묶음인 상태 이상 5종(`fx_bleed` · `fx_poison` · `fx_burn` · `fx_slow` · `fx_weak`), 회복·강화 4종(`fx_heal` · `fx_shield` · `fx_levelup` · `fx_buff`), 던전·연출 4종(`fx_chest` · `fx_drop_beam` · `fx_extract` · `fx_collapse_dust`) 총 13종을 완성해 이펙트 요청서 28종 전체를 마무리했다.
  - 전 파일 다크 판타지 손그림 화풍의 8프레임 가로 스프라이트 시트(`1024×128`, 칸당 `128×128`, 완전 투명 RGBA WebP · 품질 85 · 각 60KB 이하 · 총 534,628B / 522.10KB)로 제작했다.
  - 특히 `fx_drop_beam`은 코드가 등급 색으로 물들일 수 있도록 순백·은백 무채색 투명 RGBA로 정제했고, 모든 시트에서 8칸 경계 계곡을 정밀 분리해 칸 밖 넘침을 0px로 정리했으며 8번째 칸의 AI 반짝이 워터마크를 역합성(Porter-Duff inverse)으로 제거했다.
  - 요청서 지시에 따라 `src/` 코드·버전·패치노트·`기획서.md`·`README.md`·`GEMINI.md`는 일절 수정하지 않았다(코드 연결은 Claude가 진행).
- **이미지별 규격 및 검증 내역 (13종):**
  - `public/assets/fx/fx_bleed.webp` (출혈 · 반복) · 1024×128 (8칸×128×128) · 14,244B (13.91KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_poison.webp` (독 · 반복) · 1024×128 (8칸×128×128) · 41,104B (40.14KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_burn.webp` (화상 · 반복) · 1024×128 (8칸×128×128) · 38,242B (37.35KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_slow.webp` (둔화 · 반복) · 1024×128 (8칸×128×128) · 56,856B (55.52KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_weak.webp` (약화 · 반복) · 1024×128 (8칸×128×128) · 47,238B (46.13KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_heal.webp` (회복 · 1회) · 1024×128 (8칸×128×128) · 39,060B (38.14KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_shield.webp` (보호막 · 1회) · 1024×128 (8칸×128×128) · 60,020B (58.61KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_levelup.webp` (레벨업 · 1회) · 1024×128 (8칸×128×128) · 45,100B (44.04KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_buff.webp` (버프 · 1회) · 1024×128 (8칸×128×128) · 43,944B (42.91KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_chest.webp` (상자 열기 빛 · 1회) · 1024×128 (8칸×128×128) · 50,342B (49.16KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_drop_beam.webp` (드랍 빛기둥 · 반복) · 1024×128 (8칸×128×128) · 19,088B (18.64KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_extract.webp` (탈출 · 1회) · 1024×128 (8칸×128×128) · 42,648B (41.65KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_collapse_dust.webp` (붕괴 먼지 · 1회) · 1024×128 (8칸×128×128) · 36,742B (35.88KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)

## 파일 목록
- 새 파일: public/assets/fx/fx_bleed.webp
- 새 파일: public/assets/fx/fx_buff.webp
- 새 파일: public/assets/fx/fx_burn.webp
- 새 파일: public/assets/fx/fx_chest.webp
- 새 파일: public/assets/fx/fx_collapse_dust.webp
- 새 파일: public/assets/fx/fx_drop_beam.webp
- 새 파일: public/assets/fx/fx_extract.webp
- 새 파일: public/assets/fx/fx_heal.webp
- 새 파일: public/assets/fx/fx_levelup.webp
- 새 파일: public/assets/fx/fx_poison.webp
- 새 파일: public/assets/fx/fx_shield.webp
- 새 파일: public/assets/fx/fx_slow.webp
- 새 파일: public/assets/fx/fx_weak.webp

## 눌러 보는 법
- 이번 사이클은 리소스 파일만 추가했다(코드 연결은 Claude가 `claude-019`에서 진행 예정).
- 연결 후 전투에서 출혈·독·화상·둔화·약화 반복 이펙트와 회복·보호막·레벨업·버프 이펙트, 던전에서 상자 열기 빛·드랍 빛기둥(등급 색상 물들임)·탈출 포탈 소용돌이·붕괴 먼지 이펙트가 검은 배경이나 칸 넘침 없이 투명하게 8프레임 재생되는지 PC와 `?ui=mobile`에서 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **수정 파일별 4가지 정적 검증 대조 (신규 WebP 13개 + 보고서 1개 전수 통과):** ① UTF-8(BOM 0)·LF(CR 0)·`U+FFFD` 0·이모지 및 장식 기호(`4.10` 범위) 0건·제어 문자 0건 ② 신규 WebP 13종 전수 유효 RIFF/WEBP·`1024×128`(8칸×`128×128`) RGBA 투명·용량 14,244~60,020B(총 534,628B / 522.10KB · 전 파일 60KB 이하)·전 칸 좌우 경계 알파 0(칸 넘침 0px)·전 32개 칸 모서리 알파 0·AI 반짝이 역알파 복원 제거·글자/숫자/캐릭터/상자 본체/마젠타 잔여 0px 확인 ③ `BASE=ed22587` 기준 `neon-075`(15종)와 중복 없는 신규 파일 13개 및 요청서 이름 13종 1:1 일치 확인 ④ `## 파일 목록`(handoff 자체·`DELETE.txt` 제외 13개)↔ZIP 구성 1:1 일치 및 `README.md` 미포함 확인.
  - **4장 규칙 확인 결과:** 리소스 사이클 — `src/` 코드·`Profile`·`src/net/sync.ts`·`src/net/guestCmd.ts`·`firestore.rules`·`README.md`·`src/patchNotes.ts`·`기획서.md`·`GEMINI.md` 무변경(시뮬레이션 결정론·난수 순서·저장본 호환·메인 번들 코드 무영향).
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`(빌드 후 메인 번들 크기)·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 화면 확인은 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## 위험 변경
- 없음 (리소스 사이클 — 전투·던전 이펙트 WebP 13개만 추가, 코드·저장 형태·파티 동기화·firestore.rules·난수 호출 순서·의존성 무변경)

## 문서에 반영한 것
- 없음 (리소스 사이클 — GEMINI.md 4.9 및 요청서 지시에 따라 코드·버전·패치노트·기획서·README·GEMINI.md 무변경)
