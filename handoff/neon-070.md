# neon-070 보고서

BASE: 5b7db7a
요약: 리소스 사이클 — 마법사 스크롤북 새 주문 3종 및 새 퍽 1종 아이콘 추가 (claude-007용)
날짜: 2026-12-19

## 한 일
- **리소스 사이클 (GEMINI.md 4.9 · claude-007 리소스 요청서 처리):**
  - 마법사 스크롤북 새 주문 3종(`arcaneBarrage` · `manaDrain` · `timeWarp`)과 새 퍽 1종(`mg_spell_compress`)의 다크 판타지 손그림 아이콘 총 4종을 기존 스킬·퍽 아이콘(`skills/fireball.webp` · `perks/mg_flow.webp`)과 동일한 규격(`128×128` RGB 불투명 카드 · WebP 품질 85 · 각 10KB 이하)으로 제작해 넣었다.
  - `src/render/skillIcons.ts`와 `src/render/perkIcons.ts`에 이미 연결된 경로·ID 그대로 배치했으며, 코드·버전·패치노트·README·문서는 일절 수정하지 않았다.
- **이미지별 규격 및 검증 내역:**
  - `public/assets/skills/arcaneBarrage.webp` · 128×128 · 3,346B (3.27KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬·퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/manaDrain.webp` · 128×128 · 3,582B (3.50KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬·퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/skills/timeWarp.webp` · 128×128 · 4,120B (4.02KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬·퍽 아이콘 규격 동일, RGB 카드)
  - `public/assets/perks/mg_spell_compress.webp` · 128×128 · 3,350B (3.27KB) · 떨어진 조각 없음 · 모서리 투명 여부: 불투명(기존 스킬·퍽 아이콘 규격 동일, RGB 카드)

## 파일 목록
- 새 파일: public/assets/perks/mg_spell_compress.webp
- 새 파일: public/assets/skills/arcaneBarrage.webp
- 새 파일: public/assets/skills/manaDrain.webp
- 새 파일: public/assets/skills/timeWarp.webp

## 눌러 보는 법
- 로비 → `직업·퍽·스킬` → **마법사** 선택 후 `스킬` 보기에서 새 주문 3종(`비전 연사` · `마력 흡수` · `시간 왜곡`) 아이콘이 정상 표시되는지 확인한다.
- 같은 화면 `퍽` 보기에서 `주문 압축`(`mg_spell_compress`) 아이콘과 로비 홈 장착 아이콘 스트립 표시를 확인한다.
- 훈련장 또는 던전 전투에서 마법사로 Q·E 길게 누르기(또는 모바일 `스크롤북` 버튼)로 주문 휠을 열어 새 주문 3종 아이콘이 선명하게 보이는지 PC와 `?ui=mobile`에서 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **리소스 정적 검증 (4종 전수 통과):** 4개 WebP 모두 유효 RIFF/WEBP, `128×128` RGB(기존 `skills/fireball.webp`·`perks/mg_flow.webp` 동일), 용량 3,346~4,120B(총 14,398B · 각 10KB 이하), 우하단 AI 반짝이 워터마크 제거 완료, 글자·서명·떨어진 조각·마젠타 잔여 0px 확인.
  - **코드 ID·경로 대조 (`main-5b7db7a.zip` 기준):** `src/render/skillIcons.ts`의 `'arcaneBarrage'`·`'manaDrain'`·`'timeWarp'` 및 `src/render/perkIcons.ts`의 `'mg_spell_compress'`와 파일명 1:1 일치 및 기존 저장소 미존재(신규 4개) 확인.
  - **`check-diff.mjs` 동일 기준 텍스트 검증 (`handoff/neon-070.md`):** UTF-8(BOM 없음)·LF(CR 0)·깨진 글자(`U+FFFD`) 0·이모지 및 장식 기호(`4.10` 범위) 0건·제어 문자 0건·ZIP 구성과 `## 파일 목록`(handoff 제외 4개) 완전 일치 확인.
  - **4장 규칙 확인 결과:** 리소스 사이클 — `src/sim/`·`src/main.ts`·`Profile`·`src/net/sync.ts`·`src/net/guestCmd.ts`·`firestore.rules`·`README.md`·`src/patchNotes.ts`·`기획서.md`·`GEMINI.md` 무변경(시뮬레이션 결정론·난수 순서·저장본 호환·번들 코드 무영향).
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`(빌드 후 메인 번들 크기)·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 화면 확인은 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## 위험 변경
- 없음 (리소스 사이클 — 이미지 4개만 추가, 코드·저장 형태·파티 동기화·firestore.rules·난수 호출 순서·의존성 무변경)

## 문서에 반영한 것
- 없음 (리소스 사이클 — GEMINI.md 4.9 및 요청서 지시에 따라 코드·버전·패치노트·기획서·README·GEMINI.md 무변경)
