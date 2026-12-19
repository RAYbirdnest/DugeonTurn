# neon-071 보고서

BASE: 659773f
요약: 리소스 사이클 — 모험가 초상화 4종 및 퍽·스킬 서적 아이콘 2종 추가 (claude-008용)
날짜: 2026-12-19

## 한 일
- **리소스 사이클 (GEMINI.md 4.9 · claude-008 리소스 요청서 1·2 처리):**
  - 모험가 모드용 떠돌이 모험가 초상화 4종(`adv0` · `adv1` · `adv2` · `adv3`)을 기존 직업 초상화(`portraits/warrior.webp` 등)와 같은 다크 판타지 유화풍(가슴 위 정면 · 오른쪽 횃불 조명 · 낡은 여행 망토·가죽 끈·혼합 장비)으로 제작해 `512×512` 불투명 RGB WebP(품질 85 · 각 80KB 이하)로 저장했다.
  - 퍽 서적(`perkBook`)과 스킬 서적(`skillBook`) 아이템 아이콘 2종을 기존 아이템 아이콘(`items/ancientScroll.webp` · `items/grimoire.webp`)과 같은 손그림 화풍으로 제작해 `128×128` 투명 RGBA WebP(품질 85 · 각 80KB 이하 · 단일 본체 · 네 모서리 투명 · 마젠타 잔여 0px)로 저장했다.
  - 요청서 지시에 따라 코드·버전·패치노트·기획서·README·GEMINI.md는 일절 수정하지 않았다(코드 연결은 Claude가 진행).
- **이미지별 규격 및 검증 내역:**
  - `public/assets/portraits/adv0.webp` · 512×512 · 36,826B (35.96KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(초상화 규격 동일, RGB)
  - `public/assets/portraits/adv1.webp` · 512×512 · 30,408B (29.70KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(초상화 규격 동일, RGB)
  - `public/assets/portraits/adv2.webp` · 512×512 · 39,146B (38.23KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(초상화 규격 동일, RGB)
  - `public/assets/portraits/adv3.webp` · 512×512 · 31,862B (31.12KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(초상화 규격 동일, RGB)
  - `public/assets/items/perkBook.webp` · 128×128 · 4,528B (4.42KB) · 떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 투명(알파 0, RGBA)
  - `public/assets/items/skillBook.webp` · 128×128 · 4,232B (4.13KB) · 떨어진 조각 없음 · 모서리 투명 여부: 네 모서리 투명(알파 0, RGBA)

## 파일 목록
- 새 파일: public/assets/items/perkBook.webp
- 새 파일: public/assets/items/skillBook.webp
- 새 파일: public/assets/portraits/adv0.webp
- 새 파일: public/assets/portraits/adv1.webp
- 새 파일: public/assets/portraits/adv2.webp
- 새 파일: public/assets/portraits/adv3.webp

## 눌러 보는 법
- 이번 사이클은 리소스 파일만 추가했다(코드 연결은 Claude가 다음 단계에서 진행).
- 연결 후 로비 → `직업·퍽·스킬` → `[모험가]` 탭과 로비 홈에서 모험가 초상화 4종(`adv0`~`adv3`)이 기존 직업 초상화와 자연스럽게 어울리는지, 창고·가방·던전 루팅에서 퍽 서적(`perkBook`)과 스킬 서적(`skillBook`) 아이콘이 투명 배경으로 선명하게 표시되는지 PC와 `?ui=mobile`에서 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **리소스 정적 검증 (6종 전수 통과 · 총 147,002B / 143.56KB):**
    - 초상화 4종(`adv0`~`adv3`): 유효 RIFF/WEBP, `512×512` RGB 불투명, 용량 30,408~39,146B(각 80KB 이하), 우하단 AI 반짝이 표시 완전 제거 및 글자·로고·서명·워터마크 0 확인.
    - 서적 아이콘 2종(`perkBook`·`skillBook`): 유효 RIFF/WEBP, `128×128` RGBA 투명, 용량 4,232~4,528B(각 80KB 이하), 단일 연결 요소(CC=1 · 떨어진 조각 없음), 네 모서리 알파 0, 마젠타 잔여 0px, 우하단 AI 반짝이 표시·글자·워터마크 0 확인.
  - **BASE 대조 (`main-659773f.zip` 기준):** 6개 경로 모두 기존 저장소에 없는 신규 파일임을 확인.
  - **`check-diff.mjs` 동일 기준 텍스트 검증 (`handoff/neon-071.md`):** UTF-8(BOM 없음)·LF(CR 0)·깨진 글자(`U+FFFD`) 0·이모지 및 장식 기호(`4.10` 범위) 0건·제어 문자 0건·ZIP 구성과 `## 파일 목록`(handoff 제외 6개) 완전 일치 확인.
  - **4장 규칙 확인 결과:** 리소스 사이클 — `src/` 코드·`Profile`·`src/net/sync.ts`·`src/net/guestCmd.ts`·`firestore.rules`·`README.md`·`src/patchNotes.ts`·`기획서.md`·`GEMINI.md` 무변경(시뮬레이션 결정론·난수 순서·저장본 호환·메인 번들 코드 무영향).
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`(빌드 후 메인 번들 크기)·`node scripts/check-diff.mjs` 및 실브라우저 화면 확인은 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## 위험 변경
- 없음 (리소스 사이클 — 이미지 6개만 추가, 코드·저장 형태·파티 동기화·firestore.rules·난수 호출 순서·의존성 무변경)

## 문서에 반영한 것
- 없음 (리소스 사이클 — GEMINI.md 4.9 및 요청서 지시에 따라 코드·버전·패치노트·기획서·README·GEMINI.md 무변경)
