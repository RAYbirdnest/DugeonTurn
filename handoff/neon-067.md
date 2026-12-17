# neon-067 보고서

BASE: 2d75541
요약: v0.88: QA 개편 6/7 — 전직업 액티브 스킬 25종 다크 판타지 손그림 아이콘 제작 및 직업 탭·전투 버튼 연동
날짜: 2026-12-18

## 한 일
- **전직업 액티브 스킬 25종 다크 판타지 손그림 아이콘 제작 (`public/assets/skills/*.webp` 25종):**
  - 5개 직업(전사·바바리안·도적·레인저·마법사) × 5종 액티브 스킬 총 25종 전체를 `128×128` 유화풍 WebP(총 107.7KB)로 제작·정제했다(AI 반짝이 표시·분할선·글자·워터마크 0).
  - 전사(`crushingBlow`·`shieldCharge`·`rally`·`sweep`·`judgment`), 바바리안(`savageStrike`·`leapSmash`·`bloodRoar`·`frenzyBlows`·`decapitate`), 도적(`shadowStab`·`poisonDart`·`vanish`·`throatCut`·`deathDance`), 레인저(`backstepShot`·`snareArrow`·`rapidFire`·`hunterMark`·`piercingSnipe`), 마법사(`fireball`·`frostNova`·`arcaneShield`·`thunderbolt`·`meteor`).
- **스킬 아이콘 로더 신설 및 부팅 선로딩 (`src/render/skillIcons.ts` 신설 · `src/main.ts`):**
  - `CLASS_SKILL_ICON_IDS`·`skillIconUrl`·`preloadSkillIcons`·`lookupSkillIcon`·`drawSkillIcon`을 구현하고 앱 시작 시 비동기 선로딩을 연결했다(미로드 시 기존 스타일 폴백 유지).
- **로비 직업 탭 & 전투 행동 버튼 UI 연동 (`src/render/lobby.ts` · `src/render/combat.ts`):**
  - `직업·퍽·스킬` → `스킬` 보기 상단 장착 칸 2곳과 하단 5종 스킬 목록 왼쪽에 정사각 스킬 아이콘 프레임을 배치했다(장착 시 직업색 테두리 · 미해금 시 어둡게 표시 · 배치 사각형 불변으로 `hitClassTab` 일치 유지).
  - 전투 하단 행동 버튼 4칸(`drawActions`, PC·모바일 가로 공통)에 직업 스킬 1·2는 장착 스킬 전용 일러스트를, 기본 공격·무기 스킬은 현재 장착 무기 손그림 아이콘(`drawItemIcon`)을 어두운 가독성 스크림·단색 1px 그림자 텍스트와 함께 적용했다(`shadowBlur` 0).

## 파일 목록
- 새 파일: public/assets/skills/arcaneShield.webp
- 새 파일: public/assets/skills/backstepShot.webp
- 새 파일: public/assets/skills/bloodRoar.webp
- 새 파일: public/assets/skills/crushingBlow.webp
- 새 파일: public/assets/skills/deathDance.webp
- 새 파일: public/assets/skills/decapitate.webp
- 새 파일: public/assets/skills/fireball.webp
- 새 파일: public/assets/skills/frenzyBlows.webp
- 새 파일: public/assets/skills/frostNova.webp
- 새 파일: public/assets/skills/hunterMark.webp
- 새 파일: public/assets/skills/judgment.webp
- 새 파일: public/assets/skills/leapSmash.webp
- 새 파일: public/assets/skills/meteor.webp
- 새 파일: public/assets/skills/piercingSnipe.webp
- 새 파일: public/assets/skills/poisonDart.webp
- 새 파일: public/assets/skills/rally.webp
- 새 파일: public/assets/skills/rapidFire.webp
- 새 파일: public/assets/skills/savageStrike.webp
- 새 파일: public/assets/skills/shadowStab.webp
- 새 파일: public/assets/skills/shieldCharge.webp
- 새 파일: public/assets/skills/snareArrow.webp
- 새 파일: public/assets/skills/sweep.webp
- 새 파일: public/assets/skills/throatCut.webp
- 새 파일: public/assets/skills/thunderbolt.webp
- 새 파일: public/assets/skills/vanish.webp
- 새 파일: src/render/skillIcons.ts
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/render/combat.ts
- 수정: src/render/lobby.ts

## 눌러 보는 법
- **로비 직업 탭 스킬 보기 (PC & `?ui=mobile`):**
  - 로비 → `직업·퍽·스킬` → 5개 직업을 차례로 누르고 `스킬` 탭을 열어 상단 장착 스킬 칸 2곳과 하단 5종 스킬 목록 전체에 25종 손그림 아이콘이 선명하게 표시되고 텍스트와 겹치지 않는지 확인한다.
- **전투 화면 하단 행동 버튼 4칸 (훈련장 · 던전 전투):**
  - 로비 `훈련장` 또는 던전 전투에 들어가 하단 행동 버튼 4칸(기본 공격·직업 1·무기 스킬·직업 2)에 장착 무기·장착 스킬 일러스트가 어두운 가독성 스크림과 함께 깔끔하게 표시되고 쿨타임·게이지·단축키가 잘 보이는지 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **수정 파일별 4가지 정적 검증 대조 (2d75541 기준 신규 26개 + 수정 6개 전수 통과):** ① UTF-8(BOM 0)·LF(CR 0)·신규 `U+FFFD` 0·`src/` 수정/신규 5개 파일 이모지/장식 기호 0건(변이 선택자 `U+FE0F` 0 · 비-`src/` 문서 신규 이모지 추가 0) · 신규 WebP 25종 전수 `128×128`·유효 RIFF/WEBP·워터마크/분할선 0 확인 ② `scripts/check-diff.mjs` 동일 기준 공백/들여쓰기 비율 및 50줄 축소 경고 0건 ③ 전 TS 파일 괄호·문자열·템플릿 균형 및 `src/` `shadowBlur` 추가 0건 ④ 전 TS 파일 미사용 import·로컬 선언 0건 및 `CLASS_SKILLS`(25종)=`CLASS_SKILL_ICON_IDS`(25종)=WebP 25종 1:1 일치·`skillIcons.ts`/`main.ts`/`lobby.ts`/`combat.ts` 교차 심볼 및 `h.weapons[h.weaponIdx]` 타입 정합 확인 완료.
  - **4장 규칙 확인 결과:** `src/sim/` 무변경(결정론·난수 순서 무영향), `Profile` 저장 키(`dungeonturn.profile.v1`)/`version: 3`·`src/net/sync.ts`·`firestore.rules`·Firebase 동적 import 무변경, `classLayout`/`combatLayout` 그리기·판정 좌표 공유 유지.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 화면 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`src/sim/`·`Profile`·`src/net/sync.ts`·`firestore.rules` 무변경).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.88` (2026-12-18) 항목 추가 (`VERSION = '0.88'`).
- `README.md`: 구현된 것 맨 위에 `4.88단계 (v0.88 · Gemini NEON 067 · QA 개편 6/7 — 전직업 액티브 스킬 25종 손그림 아이콘 제작 및 UI 연동)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.88` 행 추가.
