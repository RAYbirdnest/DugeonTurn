# neon-079 보고서

BASE: c0c2e03
요약: 리소스 사이클 — v5.0(몬스터 6·보스 2·물건 3·차는 발 1) + v5.1(던전 상호작용 물건 5) 총 17종 합본 추가
날짜: 2026-12-24

## 한 일
- **리소스 사이클 (GEMINI.md 4.9 · `리소스요청서_v5.0.md` 12종 + `리소스요청서_v5.1.md` 5종 = 총 17종 일괄 합본):**
  - `handoff/neon-002.md`의 어두운 판타지 손그림·또렷한 잉크 외곽선·채도 낮은 흙빛/좌상단 횃불빛 화풍 및 `public/assets/hands/torch_bracket.webp`의 검은 쇠·낡은 나무 질감에 맞춰 신규 몬스터·보스 8종, 던전 지형·상호작용 물건 8종(`public/assets/props/`), 1인칭 차는 오른발 1종(`public/assets/hands/kick.webp`) 총 17종을 모두 제작했다.
  - **v5.0 몬스터 6종 + 보스 2종 (`public/assets/monsters/*.webp` · `512×512`):** `boltGuard`(쇠뇌 파수병), `candleMaid`(촛불 시녀), `graveHound`(무덤 사냥개), `duchessIsolde`(망령 공작부인 이졸데 · 보스), `ashShaman`(재의 주술사), `chainWarden`(사슬 간수), `emberWisp`(불씨 도깨비), `warlordAskar`(화염 군단장 아스카르 · 보스) 모두 정면 전신·가로 가운데·발바닥 아래 3.9%·둘레 여백 약 6% 규격으로 정규화했고, 의도된 연기·재·불꽃 불티 외 잡조각과 우하단 AI 표시를 제거했다.
  - **v5.0 던전 물건 3종 + 차는 발 1종:** `barrel`(`512×512`, 불꽃 없는 짧은 심지 · 밑바닥 아래 여백 1.6%), `stairs`(`512×512`, 아래로 내려가는 돌 계단 · 밑면 아래 여백 10.0% · 우하단 AI 표시 인페인팅 제거), `relic`(`256×256`, 돌 받침 위 검은 왕관 성물과 보랏빛 보석), `kick`(`512×512`, 1인칭 걷어차는 오른발 · 장화 상단 60% 가운데 배치 · 아래 변 다리 여백 0 접촉).
  - **v5.1 손으로 다루는 던전 물건 5종 (`public/assets/props/*.webp`):**
    - `brazier` (`512×512`): 불꽃·불빛 없는 검은 숯이 담긴 세 발 쇠 화로(그릇 위 테두리 상단 36.9% · 가로 폭 77.0% · 다리 끝 아래 여백 1.4%).
    - `lever_up` / `lever_down` (`384×384`): 정면 검은 쇠판과 붉은 천 손잡이 벽 지렛대(쇠판 정중앙 `192×192`).
    - `bell` (`384×384`): 벽 받침대 없는 낡은 놋쇠 종과 짧은 당김줄(꼭대기 고리 상단 7.0% · 가로 50.0% 정렬).
    - `tablet` (`384×384`): 글자 없이 던전 방·복도 선만 얕게 새겨 푸른빛이 감도는 네모 돌판(둘레 여백 약 6.0~6.8% · 우하단 AI 표시 인페인팅 제거, delta `+58.6 -> 0.0`).
  - **`lever_up` / `lever_down` 겹침 일치 확인 결과:** `lever_up`을 원본으로 `lever_down`을 직접 편집(원본 좌측 정적 쇠판 IoU `0.99997`, 이동량 `0.04px` 미만)한 뒤 동일 크롭·배율(`384×384`, 쇠판 중심 `(192, 192)`)로 맞추고 손잡이 영역 바깥 쇠판을 원본 픽셀로 잠갔다. 인코딩 전 좌측 정적 쇠판(`x<181`) RGBA 최대 차이는 `0`이며, 최종 저장된 WebP(품질 85)를 다시 불러 대조한 결과 **실루엣 IoU = `1.00000`, 위상 상관 이동량 = `(+0.0019px, +0.0152px)`, 평균 RGB 차이 `2.43`(WebP 손실 양자화 범위 내)**으로 레버 전환 시 쇠판 어긋남이 전혀 없음을 확인했다.
  - 만들지 못한 항목: 없음 (v5.0 12종 + v5.1 5종 총 17종 전부 제작 완료).
  - 코드 연결이 이미 반영되어 있어 요청서 지시에 따라 `src/` 코드·버전·패치노트·`기획서.md`·`README.md`·`GEMINI.md`는 일절 수정하지 않았다.
- **이미지별 규격 및 검증 내역 (17종):**
  - `public/assets/monsters/boltGuard.webp` (쇠뇌 파수병 (v5.0)) · 512×512 · 32,018B (31.27KB) · 떨어진 조각 없음(단일 연결 요소 CC=1) · 모서리 투명 여부: 네 모서리 및 네 변 모두 투명(알파 0, RGBA · 발바닥 아래 여백 3.9%)
  - `public/assets/monsters/candleMaid.webp` (촛불 시녀 (v5.0)) · 512×512 · 36,048B (35.20KB) · 떨어진 잡조각 없음(의도된 연기·재·불꽃 불티만 유지) · 모서리 투명 여부: 네 모서리 및 네 변 모두 투명(알파 0, RGBA · 발바닥 아래 여백 3.9%)
  - `public/assets/monsters/graveHound.webp` (무덤 사냥개 (v5.0)) · 512×512 · 56,084B (54.77KB) · 떨어진 조각 없음(단일 연결 요소 CC=1) · 모서리 투명 여부: 네 모서리 및 네 변 모두 투명(알파 0, RGBA · 발바닥 아래 여백 3.9%)
  - `public/assets/monsters/duchessIsolde.webp` (망령 공작부인 이졸데 · 보스 (v5.0)) · 512×512 · 60,920B (59.49KB) · 떨어진 잡조각 없음(의도된 연기·재·불꽃 불티만 유지) · 모서리 투명 여부: 네 모서리 및 네 변 모두 투명(알파 0, RGBA · 발바닥 아래 여백 3.9%)
  - `public/assets/monsters/ashShaman.webp` (재의 주술사 (v5.0)) · 512×512 · 51,060B (49.86KB) · 떨어진 잡조각 없음(의도된 연기·재·불꽃 불티만 유지) · 모서리 투명 여부: 네 모서리 및 네 변 모두 투명(알파 0, RGBA · 발바닥 아래 여백 3.9%)
  - `public/assets/monsters/chainWarden.webp` (사슬 간수 (v5.0)) · 512×512 · 42,650B (41.65KB) · 떨어진 조각 없음(단일 연결 요소 CC=1) · 모서리 투명 여부: 네 모서리 및 네 변 모두 투명(알파 0, RGBA · 발바닥 아래 여백 3.9%)
  - `public/assets/monsters/emberWisp.webp` (불씨 도깨비 (v5.0)) · 512×512 · 44,646B (43.60KB) · 떨어진 잡조각 없음(의도된 연기·재·불꽃 불티만 유지) · 모서리 투명 여부: 네 모서리 및 네 변 모두 투명(알파 0, RGBA · 발바닥 아래 여백 3.9%)
  - `public/assets/monsters/warlordAskar.webp` (화염 군단장 아스카르 · 보스 (v5.0)) · 512×512 · 53,342B (52.09KB) · 떨어진 잡조각 없음(의도된 연기·재·불꽃 불티만 유지) · 모서리 투명 여부: 네 모서리 및 네 변 모두 투명(알파 0, RGBA · 발바닥 아래 여백 3.9%)
  - `public/assets/props/barrel.webp` (나무 폭발통 · 불꽃 없음 (v5.0)) · 512×512 · 35,968B (35.12KB) · 떨어진 조각 없음(단일 연결 요소 CC=1) · 모서리 투명 여부: 네 모서리 및 네 변 모두 투명(알파 0, RGBA · 밑바닥 아래 여백 1.6%)
  - `public/assets/props/stairs.webp` (돌 계단 입구 · 아래로 하강 (v5.0)) · 512×512 · 51,712B (50.50KB) · 떨어진 조각 없음(단일 연결 요소 CC=1) · 모서리 투명 여부: 네 모서리 및 네 변 모두 투명(알파 0, RGBA · 밑면 아래 여백 10.0%)
  - `public/assets/props/relic.webp` (저주받은 유물 (v5.0)) · 256×256 · 17,736B (17.32KB) · 떨어진 조각 없음(단일 연결 요소 CC=1) · 모서리 투명 여부: 네 모서리 및 네 변 모두 투명(알파 0, RGBA)
  - `public/assets/hands/kick.webp` (1인칭 걷어차는 오른발 (v5.0)) · 512×512 · 23,274B (22.73KB) · 떨어진 조각 없음(단일 연결 요소 CC=1) · 모서리 투명 여부: 네 모서리 투명(알파 0, RGBA) · 아래 변 다리 정상 접촉(여백 0), 위·좌·우 변 투명
  - `public/assets/props/brazier.webp` (세 발 쇠 화로 · 불꽃 없음 (v5.1)) · 512×512 · 29,950B (29.25KB) · 떨어진 조각 없음(단일 연결 요소 CC=1) · 모서리 투명 여부: 네 모서리 및 네 변 모두 투명(알파 0, RGBA · 그릇 테두리 상단 36.9%, 가로 77.0%, 다리 아래 여백 1.4%)
  - `public/assets/props/lever_up.webp` (벽 지렛대 · 위 (v5.1)) · 384×384 · 15,904B (15.53KB) · 떨어진 조각 없음(단일 연결 요소 CC=1) · 모서리 투명 여부: 네 모서리 및 네 변 모두 투명(알파 0, RGBA · 쇠판 중심 정중앙 192×192)
  - `public/assets/props/lever_down.webp` (벽 지렛대 · 아래 (v5.1)) · 384×384 · 15,714B (15.35KB) · 떨어진 조각 없음(단일 연결 요소 CC=1) · 모서리 투명 여부: 네 모서리 및 네 변 모두 투명(알파 0, RGBA · 쇠판 중심 정중앙 192×192)
  - `public/assets/props/bell.webp` (낡은 놋쇠 종 (v5.1)) · 384×384 · 12,332B (12.04KB) · 떨어진 조각 없음(단일 연결 요소 CC=1) · 모서리 투명 여부: 네 모서리 및 네 변 모두 투명(알파 0, RGBA · 꼭대기 고리 상단 7.0%, 가로 가운데)
  - `public/assets/props/tablet.webp` (푸른빛 던전 지도 돌판 (v5.1)) · 384×384 · 26,506B (25.88KB) · 떨어진 조각 없음(단일 연결 요소 CC=1) · 모서리 투명 여부: 네 모서리 및 네 변 모두 투명(알파 0, RGBA · 사방 여백 약 6.0~6.8%)

## 파일 목록
- 새 파일: public/assets/hands/kick.webp
- 새 파일: public/assets/monsters/ashShaman.webp
- 새 파일: public/assets/monsters/boltGuard.webp
- 새 파일: public/assets/monsters/candleMaid.webp
- 새 파일: public/assets/monsters/chainWarden.webp
- 새 파일: public/assets/monsters/duchessIsolde.webp
- 새 파일: public/assets/monsters/emberWisp.webp
- 새 파일: public/assets/monsters/graveHound.webp
- 새 파일: public/assets/monsters/warlordAskar.webp
- 새 파일: public/assets/props/barrel.webp
- 새 파일: public/assets/props/bell.webp
- 새 파일: public/assets/props/brazier.webp
- 새 파일: public/assets/props/lever_down.webp
- 새 파일: public/assets/props/lever_up.webp
- 새 파일: public/assets/props/relic.webp
- 새 파일: public/assets/props/stairs.webp
- 새 파일: public/assets/props/tablet.webp

## 눌러 보는 법
- 코드 연결이 이미 되어 있으므로 머지 후 바로 확인한다.
- **몬스터·보스 8종:** 1인칭 던전·전투에서 성 테마 신규 몬스터(`boltGuard` · `candleMaid` · `graveHound` · 보스 `duchessIsolde`)와 지옥/화염 계열 신규 몬스터(`ashShaman` · `chainWarden` · `emberWisp` · 보스 `warlordAskar`)가 512×512 손그림으로 바닥에 자연스럽게 서 있는지 확인한다.
- **던전 지형·상호작용 물건 8종:** 폭발통(`barrel`), 아래층 돌 계단(`stairs`), 저주받은 유물(`relic`), 불 없는 화로(`brazier`, 그릇 위 테두리 37% 부근에서 코드 불꽃이 올라오는지), 벽 지렛대(`lever_up` ↔ `lever_down` 전환 시 쇠판 흔들림 없음), 놋쇠 종(`bell`, 꼭대기 고리 7% 기준 흔들림), 푸른빛 지도 돌판(`tablet`)을 던전에서 확인한다.
- **차는 발 1종:** 1인칭 던전에서 발차기 동작 시 `kick.webp`가 아래 변에서 자연스럽게 올라오며 걷어차는 연출로 보이는지 PC와 `?ui=mobile`에서 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **수정 파일별 4가지 정적 검증 대조 (신규 WebP 17개 + 보고서 1개 전수 통과):** ① UTF-8(BOM 0)·LF(CR 0)·`U+FFFD` 0·이모지 및 장식 기호(`4.10` 범위) 0건·제어 문자 0건 ② 신규 WebP 17종 전수 유효 RIFF/WEBP·지정 해상도(`512×512`×12 · `384×384`×4 · `256×256`×1) RGBA 투명·품질 85·용량 12,332~60,920B(총 605,864B / 591.66KB · 전 파일 80KB 이하)·비이펙트 12종 단일 연결 요소(`CC=1`) 및 이펙트 포함 5종 잡조각 제거·전 파일 네 모서리 알파 0·지정 위치 여백 및 `lever_up`↔`lever_down` 쇠판 실루엣 IoU `1.00000`/이동량 `0.02px` 미만·AI 반짝이 완전 제거·마젠타 잔여 0px 확인 ③ `BASE=c0c2e03` (`v5.1` Drive 동기화 인덱스) 기준 미존재 신규 파일 17개 및 v5.0·v5.1 요청서 경로·이름 17종 1:1 일치 확인 ④ `## 파일 목록`(handoff 자체·`DELETE.txt` 제외 17개)↔ZIP 구성 1:1 일치 및 `README.md` 미포함 확인.
  - **4장 규칙 확인 결과:** 리소스 사이클 — `src/` 코드·`Profile`·`src/net/sync.ts`·`src/net/guestCmd.ts`·`firestore.rules`·`README.md`·`src/patchNotes.ts`·`기획서.md`·`GEMINI.md` 무변경(시뮬레이션 결정론·난수 순서·저장본 호환·메인 번들 코드 무영향).
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`(빌드 후 메인 번들 크기)·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 화면 확인은 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## 위험 변경
- 없음 (리소스 사이클 — 몬스터·보스·던전 물건·차는 발 WebP 17개만 추가, 코드·저장 형태·파티 동기화·firestore.rules·난수 호출 순서·의존성 무변경)

## 문서에 반영한 것
- 없음 (리소스 사이클 — GEMINI.md 4.9 및 요청서 지시에 따라 코드·버전·패치노트·기획서·README·GEMINI.md 무변경)
