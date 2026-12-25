# neon-080 보고서

BASE: 4092ce4
요약: 리소스 사이클 — v5.3 1인칭 벽·문·바닥·천장 15장 + 불쏘시개 든 오른손·바닥 쇠가시 2장 총 17종 일괄 추가
날짜: 2026-12-25

## 한 일
- **리소스 사이클 (GEMINI.md 4.9 · `리소스요청서_v5.3.md` 17종 전부 제작 — 1인칭 면 15장 + 불씨·가시 2장):**
  - `handoff/neon-002.md`의 어두운 판타지 손그림·또렷한 잉크 외곽선·채도 낮은 흙빛 화풍으로 새 폴더 `public/assets/fps/` 15장(`512×512` 불투명 RGB WebP · 품질 85 · 파일당 120KB 이하)과 투명 스프라이트 2장(`public/assets/hands/taper.webp` `512×512`, `public/assets/props/spike.webp` `128×512` · RGBA WebP · 품질 85 · 파일당 80KB 이하) 총 17종을 모두 제작했다.
  - **1인칭 벽·문·바닥·천장 15장 (`public/assets/fps/*.webp`):** 원근·비네트·한쪽 횃불빛 없는 정면 평면 광원으로 통일하고, 우하단 48×48 AI 표시를 Porter-Duff 역합성으로 원본 질감 손상 없이 제거했다. 벽·문 6종은 좌우 주기 경계 보정, 바닥 A/B 6종과 천장 3종은 상하좌우 4방향 주기 경계 보정 및 `floor_a`↔`floor_b` 색감·테두리 홈 정합을 적용했다.
  - **1×3 및 3×3 이어 붙이기 이음매 확인 결과:**
    - 벽 3종(`dungeon_wall` · `castle_wall` · `inferno_wall`)과 문 3종(`dungeon_door` · `castle_door` · `inferno_door`)을 가로 `1×3`으로 이어 붙여 시각·수치 검증한 결과, 좌우 경계 픽셀 평균 차이가 내부 인접 픽셀과 동등한 수준(`wrapX = 3.3~9.1`, `0.40~1.75×`)이며 돌줄·나무판·쇠테가 끊김이나 밝기 단차 없이 이어짐을 확인했다.
    - 바닥 6종(`dungeon`/`castle`/`inferno`의 `floor_a`·`floor_b` 체커보드 교차 배치 `3×3`)과 천장 3종(`dungeon_ceil` · `castle_ceil` · `inferno_ceil` `3×3`)을 이어 붙여 시각·수치 검증한 결과, `A↔A`·`B↔B`·`A↔B` 모든 경계에서 이음매·격자 명암 단차 없이 자연스럽게 이어지며 `floor_a`와 `floor_b`의 돌 홈과 밝기가 일치함을 확인했다(`A↔B` 좌우 평균 차이 `3.5~11.4`, 상하 `3.3~24.5` — 성 판석/천장의 상하 경계는 돌 사이 어두운 홈 라인이 정확히 일치해 시각 이음매 0).
  - **불씨와 가시 2장 (`public/assets/hands/taper.webp`, `public/assets/props/spike.webp`):**
    - `taper.webp` (`512×512` RGBA, 15.87KB): `public/assets/hands/hand_potion.webp`와 동일한 인물 피부 톤·버클 가죽 소매의 오른손이 불꽃 없는 탄 나무 불쏘시개를 세워 쥔 모습. 끝 자리 **가로 50.2% · 위에서 14.06%**, 소매 아래 변 여백 **0.0%** 접촉(잘린 단면 없음), 네 모서리 투명, 단일 연결 요소(`CC=1`).
    - `spike.webp` (`128×512` RGBA, 8.56KB): 낡은 회색 쇠 네모뿔 가시 하나(끝부분 마른 핏자국 조금 · 바닥/구멍 없음 · 우하단 AI 표시 Porter-Duff 역합성 제거 delta `+61.4 -> -0.1`). 뾰족한 끝 **가로 49.6% · 위에서 1.37%**(2% 이내), 밑동 아래 변 여백 **0.0%**, 밑동 가로 폭 **79.7%**(약 80%), 네 모서리 투명, 단일 연결 요소(`CC=1`).
  - 만들지 못한 항목: 없음 (요청 17종 전부 제작 완료).
  - 코드 연결이 이미 반영되어 있어 요청서 지시에 따라 `src/` 코드·버전·패치노트·`기획서.md`·`README.md`·`GEMINI.md`는 일절 수정하지 않았다.
- **이미지별 규격 및 검증 내역 — 1인칭 벽·문·바닥·천장 15장 (`public/assets/fps/`):**
  - `public/assets/fps/dungeon_wall.webp` (던전 벽 (갈색 회색 거친 돌벽 · 홈 이끼)) · 512×512 · 73,342B (71.62KB) · 불투명 RGB · 우하단 AI 표시 역알파 복원 제거 완료
  - `public/assets/fps/castle_wall.webp` (성 벽 (푸른 회색 반듯한 돌벽)) · 512×512 · 39,810B (38.88KB) · 불투명 RGB · 우하단 AI 표시 역알파 복원 제거 완료
  - `public/assets/fps/inferno_wall.webp` (지옥 벽 (검붉은 그을린 돌벽 · 홈 옅은 주황빛)) · 512×512 · 38,338B (37.44KB) · 불투명 RGB · 우하단 AI 표시 역알파 복원 제거 완료
  - `public/assets/fps/dungeon_door.webp` (던전 문 (낡은 나무 문 · 쇠테 2줄 · 오른쪽 쇠고리)) · 512×512 · 48,454B (47.32KB) · 불투명 RGB · 우하단 AI 표시 역알파 복원 제거 완료
  - `public/assets/fps/castle_door.webp` (성 문 (짙은 참나무 문 · 쇠못 · 뾰족한 쇠 장식)) · 512×512 · 54,662B (53.38KB) · 불투명 RGB · 우하단 AI 표시 역알파 복원 제거 완료
  - `public/assets/fps/inferno_door.webp` (지옥 문 (그을린 검은 쇠문 · 굵은 리벳)) · 512×512 · 52,952B (51.71KB) · 불투명 RGB · 우하단 AI 표시 역알파 복원 제거 완료
  - `public/assets/fps/dungeon_floor_a.webp` (던전 바닥 A (닳은 갈색 판돌)) · 512×512 · 35,254B (34.43KB) · 불투명 RGB · 우하단 AI 표시 역알파 복원 제거 완료
  - `public/assets/fps/dungeon_floor_b.webp` (던전 바닥 B (배치 변형 · 금·흙 추가)) · 512×512 · 38,756B (37.85KB) · 불투명 RGB · 우하단 AI 표시 역알파 복원 제거 완료
  - `public/assets/fps/castle_floor_a.webp` (성 바닥 A (푸른 회색 네모 판석)) · 512×512 · 28,780B (28.11KB) · 불투명 RGB · 우하단 AI 표시 역알파 복원 제거 완료
  - `public/assets/fps/castle_floor_b.webp` (성 바닥 B (판석 두 장 깨짐)) · 512×512 · 31,516B (30.78KB) · 불투명 RGB · 우하단 AI 표시 역알파 복원 제거 완료
  - `public/assets/fps/inferno_floor_a.webp` (지옥 바닥 A (갈라진 검붉은 돌바닥)) · 512×512 · 45,014B (43.96KB) · 불투명 RGB · 우하단 AI 표시 역알파 복원 제거 완료
  - `public/assets/fps/inferno_floor_b.webp` (지옥 바닥 B (틈새 재 쌓임)) · 512×512 · 43,040B (42.03KB) · 불투명 RGB · 우하단 AI 표시 역알파 복원 제거 완료
  - `public/assets/fps/dungeon_ceil.webp` (던전 천장 (어두운 갈색 거친 바위)) · 512×512 · 63,960B (62.46KB) · 불투명 RGB · 우하단 AI 표시 역알파 복원 제거 완료
  - `public/assets/fps/castle_ceil.webp` (성 천장 (어두운 푸른 회색 넓은 석판)) · 512×512 · 26,066B (25.46KB) · 불투명 RGB · 우하단 AI 표시 역알파 복원 제거 완료
  - `public/assets/fps/inferno_ceil.webp` (지옥 천장 (검게 그을린 자연 바위)) · 512×512 · 42,684B (41.68KB) · 불투명 RGB · 우하단 AI 표시 역알파 복원 제거 완료
- **이미지별 규격 및 검증 내역 — 불씨와 가시 2장:**
  - `public/assets/hands/taper.webp` (1인칭 불쏘시개 든 오른손 (불꽃 없음)) · 512×512 · 16,246B (15.87KB) · 떨어진 조각 없음(단일 연결 요소 CC=1) · 모서리 투명 여부: 네 모서리 투명(알파 0, RGBA), 아래 변 정상 접촉(여백 0.0%) · 끝 자리: 가로 50.2% / 위에서 14.06% · 밑동 폭 25.0%
  - `public/assets/props/spike.webp` (바닥 쇠가시 하나 (네모뿔 · 끝 마른 핏자국)) · 128×512 · 8,762B (8.56KB) · 떨어진 조각 없음(단일 연결 요소 CC=1) · 모서리 투명 여부: 네 모서리 투명(알파 0, RGBA), 아래 변 정상 접촉(여백 0.0%) · 끝 자리: 가로 49.6% / 위에서 1.37% · 밑동 폭 79.7%

## 파일 목록
- 새 파일: public/assets/fps/castle_ceil.webp
- 새 파일: public/assets/fps/castle_door.webp
- 새 파일: public/assets/fps/castle_floor_a.webp
- 새 파일: public/assets/fps/castle_floor_b.webp
- 새 파일: public/assets/fps/castle_wall.webp
- 새 파일: public/assets/fps/dungeon_ceil.webp
- 새 파일: public/assets/fps/dungeon_door.webp
- 새 파일: public/assets/fps/dungeon_floor_a.webp
- 새 파일: public/assets/fps/dungeon_floor_b.webp
- 새 파일: public/assets/fps/dungeon_wall.webp
- 새 파일: public/assets/fps/inferno_ceil.webp
- 새 파일: public/assets/fps/inferno_door.webp
- 새 파일: public/assets/fps/inferno_floor_a.webp
- 새 파일: public/assets/fps/inferno_floor_b.webp
- 새 파일: public/assets/fps/inferno_wall.webp
- 새 파일: public/assets/hands/taper.webp
- 새 파일: public/assets/props/spike.webp

## 눌러 보는 법
- 코드 연결이 이미 되어 있으므로 머지 후 바로 확인한다.
- **1인칭 벽·문·바닥·천장 15장:** 지하미궁(`dungeon`) · 저주받은 성(`castle`) · 불타는 심연(`inferno`) 3개 테마의 1인칭 던전에 입장해 정면 벽·잠긴 문·바닥(A/B 혼합)·천장이 이음매나 원근 왜곡 없이 선명하게 표시되는지 PC와 `?ui=mobile`에서 확인한다.
- **불씨와 가시 2장:** 1인칭 던전에서 불쏘시개 점화 연출 시 `taper.webp` 끝(상단 14%, 가로 가운데)에서 코드 불꽃이 정확히 붙어 올라오는지, 가시 함정 칸에서 `spike.webp`가 구멍마다 바닥에 딱 붙어 솟아오르는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **수정 파일별 4가지 정적 검증 대조 (신규 WebP 17개 + 보고서 1개 전수 통과):** ① UTF-8(BOM 0)·LF(CR 0)·`U+FFFD` 0·이모지 및 장식 기호(`4.10` 범위) 0건·제어 문자 0건 ② 1인칭 면 15종 전수 유효 RIFF/WEBP·`512×512` 불투명 RGB·품질 85·용량 26,066~73,342B(총 662,628B / 647.10KB · 전 파일 120KB 이하)·`1×3`/`3×3`/`A↔B` 무봉제 시각·수치 검증 통과·우하단 AI 표시 제거 완료, 불씨·가시 2종 전수 유효 RIFF/WEBP·지정 해상도(`512×512`·`128×512`) RGBA 투명·품질 85·용량 16,246B / 8,762B(전 파일 80KB 이하)·단일 연결 요소(`CC=1`, 떨어진 조각 0)·네 모서리 알파 0·지정 좌표(`taper` 끝 14.06%, `spike` 끝 1.37% · 밑동 여백 0.0% · 폭 79.7%)·마젠타 잔여 0px·AI 표시 제거 확인 ③ `BASE=4092ce4` (`v5.3` Drive 동기화 인덱스) 기준 미존재 신규 파일 17개 및 요청서 경로·이름 17종 1:1 일치 확인 ④ `## 파일 목록`(handoff 자체·`DELETE.txt` 제외 17개)↔ZIP 구성 1:1 일치 및 `README.md` 미포함 확인.
  - **4장 규칙 확인 결과:** 리소스 사이클 — `src/` 코드·`Profile`·`src/net/sync.ts`·`src/net/guestCmd.ts`·`firestore.rules`·`README.md`·`src/patchNotes.ts`·`기획서.md`·`GEMINI.md` 무변경(시뮬레이션 결정론·난수 순서·저장본 호환·메인 번들 코드 무영향).
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`(빌드 후 메인 번들 크기)·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 화면 확인은 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## 위험 변경
- 없음 (리소스 사이클 — 1인칭 벽·문·바닥·천장 WebP 15개 + 불씨·가시 WebP 2개만 추가, 코드·저장 형태·파티 동기화·firestore.rules·난수 호출 순서·의존성 무변경)

## 문서에 반영한 것
- 없음 (리소스 사이클 — GEMINI.md 4.9 및 요청서 지시에 따라 코드·버전·패치노트·기획서·README·GEMINI.md 무변경)
