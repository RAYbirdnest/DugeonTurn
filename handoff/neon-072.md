# neon-072 보고서

BASE: fc76847
요약: 리소스 사이클 — 모험가 초상 상태별 그림 12종(공격·피격·쓰러짐) 추가 (claude-009용)
날짜: 2026-12-19

## 한 일
- **리소스 사이클 (GEMINI.md 4.9 · claude-009 리소스 요청서 처리):**
  - 기존 모험가 기본 초상화 4종(`adv0.webp`~`adv3.webp`)을 기준 그림으로 삼아 동일 인물·동일 얼굴·동일 복장·어두운 석조 아치 배경·유화풍을 유지하면서 공격(`_attack`) · 피격(`_hurt`) · 쓰러짐(`_dead`) 표정과 자세만 바꾼 상태별 초상화 12종을 `512×512` 불투명 RGB WebP(품질 85 · 각 80KB 이하)로 제작했다.
  - 인물별 공격 무기(adv0 검+어깨 활 유지 · adv1 단검 찌르기 · adv2 도끼 내려치기 · adv3 펼친 마도서 푸른 빛), 피격(움찔·이마/뺨 상처·적정 피), 쓰러짐(눈 감음·고개 떨굼·석조 벽 기댐·핏기 없음) 지시를 모두 반영했다.
  - 요청서 지시에 따라 `src/` 코드·버전·패치노트·`기획서.md`·`README.md`·`GEMINI.md`는 일절 수정하지 않았다(연결 코드는 `claude-009`에 이미 반영됨).
- **이미지별 규격 및 기준 그림 대비 동일 인물 확인 (12종):**
  - `public/assets/portraits/adv0_attack.webp` · 512×512 · 35,410B (34.58KB) · 동일 인물 확인: 짧은 갈색 머리·뺨 흉터·낡은 여행 망토·가죽 끈·어깨 활이 기준 그림(adv0.webp)과 동일하며 검을 앞으로 휘두르는 공격 자세만 자연스럽게 변화함
  - `public/assets/portraits/adv0_hurt.webp` · 512×512 · 37,134B (36.26KB) · 동일 인물 확인: 짧은 갈색 머리·얼굴형·복장·어깨 칼자루와 활이 기준 그림(adv0.webp)과 동일하며 이마·뺨 상처와 찡그린 피격 표정이 자연스럽게 일치함
  - `public/assets/portraits/adv0_dead.webp` · 512×512 · 42,796B (41.79KB) · 동일 인물 확인: 짧은 갈색 머리·얼굴 윤곽·복장·어깨 칼자루와 활이 기준 그림(adv0.webp)과 동일하며 눈을 감고 석조 벽에 기대어 쓰러진 모습으로 일관됨
  - `public/assets/portraits/adv1_attack.webp` · 512×512 · 33,902B (33.11KB) · 동일 인물 확인: 묶은 검은 머리·뒤로 넘긴 두건·목 뼈 부적·가죽 끈·얼굴 이목구비가 기준 그림(adv1.webp)과 동일하며 단검을 앞으로 찌르는 자세만 변화함
  - `public/assets/portraits/adv1_hurt.webp` · 512×512 · 32,562B (31.80KB) · 동일 인물 확인: 묶은 검은 머리·얼굴형·두건·목 부적·허리 단검이 기준 그림(adv1.webp)과 동일하며 뺨 상처와 움찔하는 피격 표정이 자연스럽게 일치함
  - `public/assets/portraits/adv1_dead.webp` · 512×512 · 34,402B (33.60KB) · 동일 인물 확인: 묶은 검은 머리·얼굴 윤곽·복장·목 부적·허리 단검이 기준 그림(adv1.webp)과 동일하며 눈을 감고 벽에 기대 고개를 떨군 모습으로 일관됨
  - `public/assets/portraits/adv2_attack.webp` · 512×512 · 37,722B (36.84KB) · 동일 인물 확인: 회색 섞인 수염·가죽 머리띠·주름진 얼굴·누더기 망토·주머니·뼈 부적이 기준 그림(adv2.webp)과 동일하며 도끼를 내려치는 공격 자세만 변화함
  - `public/assets/portraits/adv2_hurt.webp` · 512×512 · 39,276B (38.36KB) · 동일 인물 확인: 회색 섞인 수염·가죽 머리띠·얼굴형·망토·어깨 도끼 자루가 기준 그림(adv2.webp)과 동일하며 이마·뺨 상처와 찡그린 피격 표정이 자연스럽게 일치함
  - `public/assets/portraits/adv2_dead.webp` · 512×512 · 39,170B (38.25KB) · 동일 인물 확인: 회색 섞인 수염·가죽 머리띠·얼굴 윤곽·망토·어깨 도끼 자루가 기준 그림(adv2.webp)과 동일하며 눈을 감고 고개를 떨군 쓰러짐 모습으로 일관됨
  - `public/assets/portraits/adv3_attack.webp` · 512×512 · 39,072B (38.16KB) · 동일 인물 확인: 은빛 단발·왼쪽 눈가 룬 문신·얼굴형·어두운 망토·가죽 버클 끈이 기준 그림(adv3.webp)과 동일하며 펼친 마도서의 푸른 빛 공격 자세만 변화함
  - `public/assets/portraits/adv3_hurt.webp` · 512×512 · 32,920B (32.15KB) · 동일 인물 확인: 은빛 단발·눈가 룬 문신·얼굴형·망토·가죽 끈·마도서 모서리가 기준 그림(adv3.webp)과 동일하며 이마·뺨 상처와 찡그린 피격 표정이 자연스럽게 일치함
  - `public/assets/portraits/adv3_dead.webp` · 512×512 · 33,070B (32.29KB) · 동일 인물 확인: 은빛 단발·눈가 룬 문신·얼굴 윤곽·망토·가죽 끈·마도서가 기준 그림(adv3.webp)과 동일하며 눈을 감고 벽에 기대 고개를 떨군 모습으로 일관됨

## 파일 목록
- 새 파일: public/assets/portraits/adv0_attack.webp
- 새 파일: public/assets/portraits/adv0_dead.webp
- 새 파일: public/assets/portraits/adv0_hurt.webp
- 새 파일: public/assets/portraits/adv1_attack.webp
- 새 파일: public/assets/portraits/adv1_dead.webp
- 새 파일: public/assets/portraits/adv1_hurt.webp
- 새 파일: public/assets/portraits/adv2_attack.webp
- 새 파일: public/assets/portraits/adv2_dead.webp
- 새 파일: public/assets/portraits/adv2_hurt.webp
- 새 파일: public/assets/portraits/adv3_attack.webp
- 새 파일: public/assets/portraits/adv3_dead.webp
- 새 파일: public/assets/portraits/adv3_hurt.webp

## 눌러 보는 법
- `claude-009` 연결 코드가 반영된 빌드에서 로비 → `직업·퍽·스킬` → `[모험가]` 모드로 `adv0`~`adv3` 초상화를 고른 뒤 훈련장 또는 던전 전투에 입장한다.
- 전투 중 공격·스킬·반격 시 `_attack`, 피격 시 `_hurt`, 체력 0(사망·쓰러짐) 시 `_dead` 초상화가 기존 기본 초상화(`adv0`~`adv3.webp`)와 같은 인물로 자연스럽게 전환되는지 PC와 `?ui=mobile`에서 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **수정 파일별 4가지 정적 검증 대조 (신규 WebP 12개 + 보고서 1개 전수 통과):** ① UTF-8(BOM 0)·LF(CR 0)·`U+FFFD` 0·이모지 및 장식 기호(`4.10` 범위) 0건·제어 문자 0건 ② 신규 WebP 12종 전수 유효 RIFF/WEBP·`512×512` RGB 불투명·용량 32,562~42,796B(총 437,436B / 427.18KB · 각 80KB 이하)·우하단 AI 반짝이 표시 완전 제거 및 글자·로고·서명·워터마크 0 확인 ③ 기준 초상화 4종(`adv0`~`adv3`) 대비 인물 동일성(얼굴·헤어·흉터/룬/머리띠·복장·배경) 12종 전수 대조 완료 ④ `BASE=fc76847` 기준 기존 미존재 신규 파일 12개 확인 및 `## 파일 목록`(handoff 자체·`DELETE.txt` 제외 12개)↔ZIP 구성 1:1 일치 확인.
  - **4장 규칙 확인 결과:** 리소스 사이클 — `src/` 코드·`Profile`·`src/net/sync.ts`·`src/net/guestCmd.ts`·`firestore.rules`·`README.md`·`src/patchNotes.ts`·`기획서.md`·`GEMINI.md` 무변경(시뮬레이션 결정론·난수 순서·저장본 호환·메인 번들 코드 무영향).
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`(빌드 후 메인 번들 크기)·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 화면 확인은 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## 위험 변경
- 없음 (리소스 사이클 — 초상화 WebP 12개만 추가, 코드·저장 형태·파티 동기화·firestore.rules·난수 호출 순서·의존성 무변경)

## 문서에 반영한 것
- 없음 (리소스 사이클 — GEMINI.md 4.9 및 요청서 지시에 따라 코드·버전·패치노트·기획서·README·GEMINI.md 무변경)
