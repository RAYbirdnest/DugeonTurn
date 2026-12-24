# neon-078 보고서

BASE: ff471dc
요약: 리소스 사이클 — 1인칭 붕대 감는 팔·붕대 뭉치·물약 마시는 오른손·벽 횃불 받침 5종 추가 (claude-029용)
날짜: 2026-12-24

## 한 일
- **리소스 사이클 (GEMINI.md 4.9 · `리소스요청서_claude-029.md` 5종 전부 제작 — 필수 4개 + 선택 1개):**
  - 새 폴더 `public/assets/hands/`에 1인칭 화면용 투명 손그림 에셋 5종(`arm_wound` · `arm_bandaged` · `bandage_roll` · `hand_potion` · `torch_bracket`)을 `handoff/neon-002.md`의 어두운 판타지 손그림·잉크 외곽선·채도 낮은 흙빛/좌상단 횃불빛 화풍으로 제작해 넣었다.
  - 5종 모두 우하단 AI 생성 표시(48×48 네 갈래 반짝이)를 Porter-Duff 역합성 및 단일 연결 요소 정제로 완전 제거하고, 지정 해상도·투명 RGBA WebP(품질 85 · 전 파일 80KB 이하 · 총 120,596B / 117.77KB)로 변환했다.
  - **`arm_wound` / `arm_bandaged` 겹침 일치 확인 결과:** `arm_wound`를 원본으로 편집해 `arm_bandaged`를 제작한 뒤 동일 크롭·배율(`768×320`)로 맞추고, 붕대 영역(`x=230..464`, 가로 약 30~60%) 바깥의 왼쪽 가죽 소매(`x<224`)와 오른쪽 손목·주먹(`x>=471`)을 원본 픽셀로 잠가 겹침 오차를 0으로 만들었다. 인코딩 전 비붕대 구간 RGBA 최대 차이는 0이며, 최종 저장된 WebP(품질 85)를 다시 불러 대조한 결과 좌·우 비붕대 영역 모두 **실루엣 IoU = 1.00000**, 주먹 위상 상관 이동량 `0.01px` 미만, 평균 RGB 차이 `1.67 / 1.93`(WebP 손실 양자화 범위 내)로 겹쳐 드러낼 때 팔 흔들림이 전혀 없음을 확인했다.
  - **`hand_potion` (`512×640`):** `public/assets/items/potion.webp`와 같은 붉은 액체·은빛 세공·목끈 모양에 코르크 마개를 뽑은 똑바로 선 물약 병을 오른손(다섯 손가락 구분 · 아래 변 가죽 소매 0% 밀착 · 병 주둥이 가로 50%, 위 여백 5%)이 쥔 구도로 정제했다.
  - **`torch_bracket` (`256×384`, 선택 항목 포함):** 불꽃·벽돌 없는 정면 벽 횃불 받침(검은 쇠판 · 수직 나무 자루 · 그을린 쇠 바구니)으로 제작해 불꽃이 나오는 바구니 위 끝 가운데를 정확히 **가로 50% (`x=128`), 세로 12% (`y=46`)**에 배치했다.
  - 만들지 못한 항목: 없음 (필수 4개 + 선택 1개 총 5종 전부 제작 완료).
  - 요청서 지시에 따라 `src/` 코드·버전·패치노트·`기획서.md`·`README.md`·`GEMINI.md`는 일절 수정하지 않았다(코드 연결은 Claude가 진행).
- **이미지별 규격 및 검증 내역 (5종):**
  - `public/assets/hands/arm_wound.webp` (상처 난 왼팔 (필수)) · 768×320 · 30,324B (29.61KB) · 떨어진 조각 없음(단일 연결 요소 CC=1) · 모서리 투명 여부: 네 모서리 투명(알파 0, RGBA) · 왼쪽 변 소매 정상 접촉(여백 0), 위·아래·오른쪽 변 투명
  - `public/assets/hands/arm_bandaged.webp` (붕대 감은 왼팔 (필수)) · 768×320 · 34,276B (33.47KB) · 떨어진 조각 없음(단일 연결 요소 CC=1) · 모서리 투명 여부: 네 모서리 투명(알파 0, RGBA) · 왼쪽 변 소매 정상 접촉(여백 0), 위·아래·오른쪽 변 투명
  - `public/assets/hands/bandage_roll.webp` (감고 남은 붕대 뭉치 (필수)) · 128×128 · 4,736B (4.62KB) · 떨어진 조각 없음(단일 연결 요소 CC=1) · 모서리 투명 여부: 네 모서리 및 네 변 모두 투명(알파 0, RGBA)
  - `public/assets/hands/hand_potion.webp` (물약 병 쥔 오른손 (필수)) · 512×640 · 37,668B (36.79KB) · 떨어진 조각 없음(단일 연결 요소 CC=1) · 모서리 투명 여부: 네 모서리 투명(알파 0, RGBA) · 아래 변 소매 정상 접촉(여백 0), 위·좌·우 변 투명
  - `public/assets/hands/torch_bracket.webp` (벽 횃불 받침 · 불꽃 없음 (선택)) · 256×384 · 13,592B (13.27KB) · 떨어진 조각 없음(단일 연결 요소 CC=1) · 모서리 투명 여부: 네 모서리 및 네 변 모두 투명(알파 0, RGBA)

## 파일 목록
- 새 파일: public/assets/hands/arm_bandaged.webp
- 새 파일: public/assets/hands/arm_wound.webp
- 새 파일: public/assets/hands/bandage_roll.webp
- 새 파일: public/assets/hands/hand_potion.webp
- 새 파일: public/assets/hands/torch_bracket.webp

## 눌러 보는 법
- 이번 사이클은 리소스 파일만 추가했다(코드 연결은 Claude가 `claude-029`에서 진행 예정).
- 연결 후 1인칭 던전(`src/render/fps.ts`)에서 ① 붕대 감기 동작 시 `arm_wound` 위에 `arm_bandaged`가 왼쪽부터 겹쳐 드러날 때 팔·주먹이 흔들리지 않고 `bandage_roll`이 자연스럽게 감기는지, ② 물약 마시기 동작 시 `hand_potion`이 기울어지며 자연스럽게 표시되는지, ③ 벽 횃불(`src/render/torches.ts`)의 움직이는 불꽃이 `torch_bracket` 바구니 위 끝 가운데(50%, 12%)에서 정확히 올라오는지 PC와 `?ui=mobile`에서 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **수정 파일별 4가지 정적 검증 대조 (신규 WebP 5개 + 보고서 1개 전수 통과):** ① UTF-8(BOM 0)·LF(CR 0)·`U+FFFD` 0·이모지 및 장식 기호(`4.10` 범위) 0건·제어 문자 0건 ② 신규 WebP 5종 전수 유효 RIFF/WEBP·지정 해상도(`768×320`×2 · `128×128` · `512×640` · `256×384`) RGBA 투명·품질 85·용량 4,736~37,668B(총 120,596B / 117.77KB · 전 파일 80KB 이하)·전 5종 단일 연결 요소(`CC=1`, 떨어진 조각 0)·네 모서리 알파 0·지정 변 소매 접촉(`arm_wound`/`arm_bandaged` 왼쪽 변, `hand_potion` 아래 변)·`arm_wound`↔`arm_bandaged` 인코딩 전 비붕대 RGBA 차이 `0` · WebP 재로드 실루엣 IoU `1.00000`(좌·우)·AI 반짝이 제거·마젠타 잔여 0px 확인 ③ `main-ff471dc.zip` 기준 `public/assets/hands/` 미존재 신규 파일 5개 및 요청서 이름 5종 1:1 일치 확인 ④ `## 파일 목록`(handoff 자체·`DELETE.txt` 제외 5개)↔ZIP 구성 1:1 일치 및 `README.md` 미포함 확인.
  - **4장 규칙 확인 결과:** 리소스 사이클 — `src/` 코드·`Profile`·`src/net/sync.ts`·`src/net/guestCmd.ts`·`firestore.rules`·`README.md`·`src/patchNotes.ts`·`기획서.md`·`GEMINI.md` 무변경(시뮬레이션 결정론·난수 순서·저장본 호환·메인 번들 코드 무영향).
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`(빌드 후 메인 번들 크기)·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 화면 확인은 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## 위험 변경
- 없음 (리소스 사이클 — 1인칭 손/팔/횃불 받침 WebP 5개만 추가, 코드·저장 형태·파티 동기화·firestore.rules·난수 호출 순서·의존성 무변경)

## 문서에 반영한 것
- 없음 (리소스 사이클 — GEMINI.md 4.9 및 요청서 지시에 따라 코드·버전·패치노트·기획서·README·GEMINI.md 무변경)
