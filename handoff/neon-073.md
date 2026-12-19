# neon-073 보고서

BASE: 4577af5
요약: 리소스 사이클 — 모험가 스킬 아이콘 43종(v1.2 신규 40 + 기초 3) 추가 (claude-015용 1/2)
날짜: 2026-12-19

## 한 일
- **리소스 사이클 (GEMINI.md 4.9 · claude-015 리소스 요청서 1/2 — 모험가 스킬 아이콘 43종):**
  - 요청서의 두 묶음 분할 안내에 따라 이번 사이클(`neon-073`)에서는 모험가 스킬 아이콘 43종(검 8 · 도끼 8 · 단검 8 · 활 8 · 마법 무기 8 · 기초 스킬 3)을 우선 제작해 넣었다(공용 퍽 아이콘 40종은 다음 사이클 `neon-074`에서 별도 전달).
  - 기존 `public/assets/skills/*.webp` 아이콘과 동일한 다크 판타지 유화 손그림 화풍과 규격(`128×128` 불투명 RGB 카드 · WebP 품질 85 · 각 10KB 이하 · 총 151,508B / 147.96KB)으로 제작했고, 우하단 AI 반짝이 표시·구분선·글자·숫자·워터마크·마젠타 잔여를 모두 제거했다.
  - 요청서 지시에 따라 `src/` 코드·버전·패치노트·`기획서.md`·`README.md`·`GEMINI.md`는 일절 수정하지 않았다(코드 연결은 Claude가 진행).
- **이미지별 규격 및 검증 내역 (43종):**
  - `public/assets/skills/swParryStance.webp` · 128×128 · 2,948B (2.88KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/swOathMark.webp` · 128×128 · 4,608B (4.50KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/swSwordThrow.webp` · 128×128 · 2,424B (2.37KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/swDuel.webp` · 128×128 · 4,022B (3.93KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/swBlockEcho.webp` · 128×128 · 4,070B (3.97KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/swIssen.webp` · 128×128 · 1,788B (1.75KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/swVerdict.webp` · 128×128 · 3,420B (3.34KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/swKingReturn.webp` · 128×128 · 3,016B (2.95KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/axBloodOath.webp` · 128×128 · 3,576B (3.49KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/axWhirl.webp` · 128×128 · 4,182B (4.08KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/axRend.webp` · 128×128 · 3,164B (3.09KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/axRoar.webp` · 128×128 · 4,066B (3.97KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/axBoomerang.webp` · 128×128 · 2,090B (2.04KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/axStomp.webp` · 128×128 · 3,244B (3.17KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/axLastStand.webp` · 128×128 · 2,536B (2.48KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/axQuake.webp` · 128×128 · 3,748B (3.66KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/dgWeakSpot.webp` · 128×128 · 2,682B (2.62KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/dgVenomBurst.webp` · 128×128 · 4,074B (3.98KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/dgClone.webp` · 128×128 · 3,460B (3.38KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/dgSwitch.webp` · 128×128 · 3,226B (3.15KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/dgPickStrike.webp` · 128×128 · 3,178B (3.10KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/dgThroat.webp` · 128×128 · 1,688B (1.65KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/dgSmoke.webp` · 128×128 · 3,502B (3.42KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/dgDanse.webp` · 128×128 · 2,630B (2.57KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/bwFocus.webp` · 128×128 · 3,184B (3.11KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/bwTrap.webp` · 128×128 · 3,248B (3.17KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/bwRecover.webp` · 128×128 · 3,582B (3.50KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/bwLongShot.webp` · 128×128 · 2,706B (2.64KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/bwMarkPrey.webp` · 128×128 · 3,044B (2.97KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/bwScatter.webp` · 128×128 · 4,114B (4.02KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/bwHawkEye.webp` · 128×128 · 4,366B (4.26KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/bwSkyArrow.webp` · 128×128 · 2,556B (2.50KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/mgBrand.webp` · 128×128 · 3,968B (3.88KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/mgMirror.webp` · 128×128 · 3,260B (3.18KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/mgFrenzy.webp` · 128×128 · 4,926B (4.81KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/mgCurseShift.webp` · 128×128 · 2,156B (2.11KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/mgGravity.webp` · 128×128 · 4,232B (4.13KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/mgMine.webp` · 128×128 · 6,056B (5.91KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/mgRewind.webp` · 128×128 · 6,834B (6.67KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/mgDetonate.webp` · 128×128 · 5,944B (5.80KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/advStrike.webp` · 128×128 · 2,664B (2.60KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/advFirstAid.webp` · 128×128 · 4,072B (3.98KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/advPebble.webp` · 128×128 · 3,254B (3.18KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬 아이콘 규격 동일, RGB 카드)

## 파일 목록
- 새 파일: public/assets/skills/advFirstAid.webp
- 새 파일: public/assets/skills/advPebble.webp
- 새 파일: public/assets/skills/advStrike.webp
- 새 파일: public/assets/skills/axBloodOath.webp
- 새 파일: public/assets/skills/axBoomerang.webp
- 새 파일: public/assets/skills/axLastStand.webp
- 새 파일: public/assets/skills/axQuake.webp
- 새 파일: public/assets/skills/axRend.webp
- 새 파일: public/assets/skills/axRoar.webp
- 새 파일: public/assets/skills/axStomp.webp
- 새 파일: public/assets/skills/axWhirl.webp
- 새 파일: public/assets/skills/bwFocus.webp
- 새 파일: public/assets/skills/bwHawkEye.webp
- 새 파일: public/assets/skills/bwLongShot.webp
- 새 파일: public/assets/skills/bwMarkPrey.webp
- 새 파일: public/assets/skills/bwRecover.webp
- 새 파일: public/assets/skills/bwScatter.webp
- 새 파일: public/assets/skills/bwSkyArrow.webp
- 새 파일: public/assets/skills/bwTrap.webp
- 새 파일: public/assets/skills/dgClone.webp
- 새 파일: public/assets/skills/dgDanse.webp
- 새 파일: public/assets/skills/dgPickStrike.webp
- 새 파일: public/assets/skills/dgSmoke.webp
- 새 파일: public/assets/skills/dgSwitch.webp
- 새 파일: public/assets/skills/dgThroat.webp
- 새 파일: public/assets/skills/dgVenomBurst.webp
- 새 파일: public/assets/skills/dgWeakSpot.webp
- 새 파일: public/assets/skills/mgBrand.webp
- 새 파일: public/assets/skills/mgCurseShift.webp
- 새 파일: public/assets/skills/mgDetonate.webp
- 새 파일: public/assets/skills/mgFrenzy.webp
- 새 파일: public/assets/skills/mgGravity.webp
- 새 파일: public/assets/skills/mgMine.webp
- 새 파일: public/assets/skills/mgMirror.webp
- 새 파일: public/assets/skills/mgRewind.webp
- 새 파일: public/assets/skills/swBlockEcho.webp
- 새 파일: public/assets/skills/swDuel.webp
- 새 파일: public/assets/skills/swIssen.webp
- 새 파일: public/assets/skills/swKingReturn.webp
- 새 파일: public/assets/skills/swOathMark.webp
- 새 파일: public/assets/skills/swParryStance.webp
- 새 파일: public/assets/skills/swSwordThrow.webp
- 새 파일: public/assets/skills/swVerdict.webp

## 눌러 보는 법
- 이번 사이클은 리소스 파일만 추가했다(코드 연결은 Claude가 `src/render/skillIcons.ts` 등에 반영 예정).
- 연결 후 로비 → `모험가` 탭의 스킬/스크롤북 화면과 전투 하단 행동 버튼에서 신규 스킬 40종과 기초 스킬 3종(`advStrike` · `advFirstAid` · `advPebble`) 아이콘이 기존 스킬 아이콘과 이질감 없이 선명하게 표시되는지 PC와 `?ui=mobile`에서 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **수정 파일별 4가지 정적 검증 대조 (신규 WebP 43개 + 보고서 1개 전수 통과):** ① UTF-8(BOM 0)·LF(CR 0)·`U+FFFD` 0·이모지 및 장식 기호(`4.10` 범위) 0건·제어 문자 0건 ② 신규 WebP 43종 전수 유효 RIFF/WEBP·`128×128` RGB 불투명·용량 1,688~6,834B(총 151,508B / 147.96KB · 전 파일 10KB 이하)·우하단 AI 반짝이 역알파 복원 제거·구분선/외곽 검은 테두리 0·글자/숫자/워터마크/마젠타 잔여 0px 확인 ③ `main-4577af5.zip` 기준 `src/sim/data.ts` 스킬 ID 43종 1:1 일치 및 기존 미존재 신규 파일 43개 확인 ④ `## 파일 목록`(handoff 자체·`DELETE.txt` 제외 43개)↔ZIP 구성 1:1 일치 및 `README.md` 미포함 확인.
  - **4장 규칙 확인 결과:** 리소스 사이클 — `src/` 코드·`Profile`·`src/net/sync.ts`·`src/net/guestCmd.ts`·`firestore.rules`·`README.md`·`src/patchNotes.ts`·`기획서.md`·`GEMINI.md` 무변경(시뮬레이션 결정론·난수 순서·저장본 호환·메인 번들 코드 무영향).
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`(빌드 후 메인 번들 크기)·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 화면 확인은 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## 위험 변경
- 없음 (리소스 사이클 — 스킬 아이콘 WebP 43개만 추가, 코드·저장 형태·파티 동기화·firestore.rules·난수 호출 순서·의존성 무변경)

## 문서에 반영한 것
- 없음 (리소스 사이클 — GEMINI.md 4.9 및 요청서 지시에 따라 코드·버전·패치노트·기획서·README·GEMINI.md 무변경)
