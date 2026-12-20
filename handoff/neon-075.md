# neon-075 보고서

BASE: 6827cf2
요약: 리소스 사이클 — 전투 이펙트 1/2 (타격·무기 궤적·원소 15종, 1024×128 투명 8프레임 시트) 추가 (claude-019용)
날짜: 2026-12-20

## 한 일
- **리소스 사이클 (GEMINI.md 4.9 · claude-019 이펙트 요청서 1/2 — 타격·무기 궤적·원소 15종):**
  - 요청서의 두 묶음 분할 안내에 따라 이번 사이클(`neon-075`)에서는 타격 6종(`fx_hit_phys` · `fx_hit_magic` · `fx_crit` · `fx_block` · `fx_perfect` · `fx_groggy`), 무기 궤적 5종(`fx_trail_sword` · `fx_trail_axe` · `fx_trail_dagger` · `fx_trail_arrow` · `fx_trail_magic`), 원소·폭발 4종(`fx_fire` · `fx_ice` · `fx_bolt` · `fx_explode`) 총 15종을 먼저 제작했다(2/2 상태·회복·던전 13종은 다음 사이클 `neon-076`에서 전달).
  - 전 파일 다크 판타지 손그림 화풍의 8프레임 가로 스프라이트 시트(`1024×128`, 칸당 `128×128`, 완전 투명 RGBA WebP · 품질 85 · 각 60KB 이하 · 총 721,130B / 704.23KB)로 제작했다.
  - 모든 시트에서 8칸 경계 계곡을 정밀 분리해 칸 밖 넘침을 0px로 정리했고, 8번째 칸의 AI 반짝이 워터마크를 역합성(Porter-Duff inverse)으로 흔적 없이 제거했다. 글자·숫자·캐릭터·무기 본체·검은 배경·사각 테두리·마젠타 잔여가 전혀 없음을 확인했다.
  - 요청서 지시에 따라 `src/` 코드·버전·패치노트·`기획서.md`·`README.md`·`GEMINI.md`는 일절 수정하지 않았다(코드 연결은 Claude가 진행).
- **이미지별 규격 및 검증 내역 (15종):**
  - `public/assets/fx/fx_hit_phys.webp` (물리 타격 · 1회) · 1024×128 (8칸×128×128) · 41,878B (40.90KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_hit_magic.webp` (마법 타격 · 1회) · 1024×128 (8칸×128×128) · 58,882B (57.50KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_crit.webp` (치명타 · 1회) · 1024×128 (8칸×128×128) · 54,022B (52.76KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_block.webp` (막기 · 1회) · 1024×128 (8칸×128×128) · 48,184B (47.05KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_perfect.webp` (Perfect 반격 · 1회) · 1024×128 (8칸×128×128) · 51,908B (50.69KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_groggy.webp` (그로기 별 · 반복) · 1024×128 (8칸×128×128) · 48,492B (47.36KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_trail_sword.webp` (검 베기 · 1회) · 1024×128 (8칸×128×128) · 39,732B (38.80KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_trail_axe.webp` (도끼 내려찍기 · 1회) · 1024×128 (8칸×128×128) · 41,602B (40.63KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_trail_dagger.webp` (단검 연타 · 1회) · 1024×128 (8칸×128×128) · 49,782B (48.62KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_trail_arrow.webp` (화살 꼬리 · 1회) · 1024×128 (8칸×128×128) · 36,994B (36.13KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_trail_magic.webp` (마법 탄 · 1회) · 1024×128 (8칸×128×128) · 41,074B (40.11KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_fire.webp` (불꽃 · 1회) · 1024×128 (8칸×128×128) · 45,264B (44.20KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_ice.webp` (얼음 · 1회) · 1024×128 (8칸×128×128) · 60,642B (59.22KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_bolt.webp` (번개 · 1회) · 1024×128 (8칸×128×128) · 49,536B (48.38KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)
  - `public/assets/fx/fx_explode.webp` (폭발 · 1회) · 1024×128 (8칸×128×128) · 53,138B (51.89KB) · 칸 넘침·떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 및 전 칸 모서리 투명(알파 0, RGBA)

## 파일 목록
- 새 파일: public/assets/fx/fx_block.webp
- 새 파일: public/assets/fx/fx_bolt.webp
- 새 파일: public/assets/fx/fx_crit.webp
- 새 파일: public/assets/fx/fx_explode.webp
- 새 파일: public/assets/fx/fx_fire.webp
- 새 파일: public/assets/fx/fx_groggy.webp
- 새 파일: public/assets/fx/fx_hit_magic.webp
- 새 파일: public/assets/fx/fx_hit_phys.webp
- 새 파일: public/assets/fx/fx_ice.webp
- 새 파일: public/assets/fx/fx_perfect.webp
- 새 파일: public/assets/fx/fx_trail_arrow.webp
- 새 파일: public/assets/fx/fx_trail_axe.webp
- 새 파일: public/assets/fx/fx_trail_dagger.webp
- 새 파일: public/assets/fx/fx_trail_magic.webp
- 새 파일: public/assets/fx/fx_trail_sword.webp

## 눌러 보는 법
- 이번 사이클은 리소스 파일만 추가했다(코드 연결은 Claude가 `claude-019`에서 진행 예정).
- 연결 후 훈련장·던전 전투에서 물리·마법 타격, 치명타, 막기, Perfect 반격, 그로기 별 반복, 검·도끼·단검·활·마법 궤적, 불·얼음·번개·폭발 이펙트가 검은 배경이나 칸 넘침 없이 투명하게 8프레임 재생되는지 PC와 `?ui=mobile`에서 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **수정 파일별 4가지 정적 검증 대조 (신규 WebP 15개 + 보고서 1개 전수 통과):** ① UTF-8(BOM 0)·LF(CR 0)·`U+FFFD` 0·이모지 및 장식 기호(`4.10` 범위) 0건·제어 문자 0건 ② 신규 WebP 15종 전수 유효 RIFF/WEBP·`1024×128`(8칸×`128×128`) RGBA 투명·용량 36,994~60,642B(총 721,130B / 704.23KB · 전 파일 60KB 이하)·전 칸 좌우 경계 알파 0(칸 넘침 0px)·전 32개 칸 모서리 알파 0·AI 반짝이 역알파 복원 제거·글자/숫자/무기 본체/마젠타 잔여 0px 확인 ③ `main-6827cf2.zip` 기준 `public/assets/fx/` 미존재 신규 파일 15개 및 요청서 이름 15종 1:1 일치 확인 ④ `## 파일 목록`(handoff 자체·`DELETE.txt` 제외 15개)↔ZIP 구성 1:1 일치 및 `README.md` 미포함 확인.
  - **4장 규칙 확인 결과:** 리소스 사이클 — `src/` 코드·`Profile`·`src/net/sync.ts`·`src/net/guestCmd.ts`·`firestore.rules`·`README.md`·`src/patchNotes.ts`·`기획서.md`·`GEMINI.md` 무변경(시뮬레이션 결정론·난수 순서·저장본 호환·메인 번들 코드 무영향).
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`(빌드 후 메인 번들 크기)·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 화면 확인은 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## 위험 변경
- 없음 (리소스 사이클 — 전투 이펙트 WebP 15개만 추가, 코드·저장 형태·파티 동기화·firestore.rules·난수 호출 순서·의존성 무변경)

## 문서에 반영한 것
- 없음 (리소스 사이클 — GEMINI.md 4.9 및 요청서 지시에 따라 코드·버전·패치노트·기획서·README·GEMINI.md 무변경)
