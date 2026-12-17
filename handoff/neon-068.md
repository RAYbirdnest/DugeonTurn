# neon-068 보고서

BASE: 1302d82
요약: v0.89: QA 개편 7/7 — 전직업 퍽 50종 다크 판타지 손그림 아이콘 제작 및 직업 탭·로비 홈 장착 스킬·퍽 표시
날짜: 2026-12-18

## 한 일
- **전직업 퍽 50종 다크 판타지 손그림 아이콘 제작 (`public/assets/perks/*.webp` 50종):**
  - 5개 직업(전사·바바리안·도적·레인저·마법사) × 10종 특수 효과 퍽 총 50종 전체를 `128×128` 유화풍 WebP(총 212.6KB)로 제작·정제했다(AI 반짝이 표시·분할선·글자·워터마크 0).
- **퍽 아이콘 로더 신설 및 부팅 선로딩 (`src/render/perkIcons.ts` 신설 · `src/main.ts`):**
  - `CLASS_PERK_ICON_IDS`(50종)·`perkIconUrl`·`preloadPerkIcons`·`lookupPerkIcon`·`drawPerkIcon`을 구현하고 앱 시작 시 비동기 선로딩을 연결했다(미로드 시 기존 스타일 폴백 유지).
- **로비 직업 탭 `퍽` 보기 UI 연동 (`src/render/lobby.ts`):**
  - `직업·퍽·스킬` → `퍽` 보기 상단 장착 퍽 칸(최대 4칸)과 하단 10종 퍽 목록 왼쪽에 정사각 퍽 아이콘 프레임을 배치했다(장착 시 직업색 테두리 · 미해금 시 어둡게 표시 · 배치 사각형 불변으로 `hitClassTab` 일치 유지).
- **로비 홈 장착 스킬·퍽 미니 아이콘 스트립 & 상세 툴팁 (`src/render/lobby.ts` · `src/main.ts`):**
  - 로비 홈 중앙 영웅 아래(`H.loadout`)에 장착 중인 직업 스킬 2종과 퍽 최대 4종을 한눈에 보는 미니 아이콘 스트립을 배치했다(PC·`?ui=mobile` 공통 · `drawHome`/`hitHome` 배치 공유).
  - PC 마우스 호버 또는 모바일/PC 1회 클릭 시 아이콘 스트립 위로 상세 설명 툴팁이 표시되며, 빈 칸 클릭 또는 장착 칸 2회 클릭 시 `직업·퍽·스킬` 탭의 해당 보기(`skill`/`perk`)로 바로 이동한다.

## 파일 목록
- 새 파일: public/assets/perks/b2_berserk.webp
- 새 파일: public/assets/perks/b2_blood_price.webp
- 새 파일: public/assets/perks/b2_challenger.webp
- 새 파일: public/assets/perks/b2_frenzy.webp
- 새 파일: public/assets/perks/b2_pain.webp
- 새 파일: public/assets/perks/b2_rend.webp
- 새 파일: public/assets/perks/b2_roar.webp
- 새 파일: public/assets/perks/b2_shatter.webp
- 새 파일: public/assets/perks/b_bloodlust.webp
- 새 파일: public/assets/perks/b_undying.webp
- 새 파일: public/assets/perks/mg_archmage.webp
- 새 파일: public/assets/perks/mg_blink.webp
- 새 파일: public/assets/perks/mg_collapse.webp
- 새 파일: public/assets/perks/mg_counter_cd.webp
- 새 파일: public/assets/perks/mg_elemental.webp
- 새 파일: public/assets/perks/mg_flow.webp
- 새 파일: public/assets/perks/mg_insight.webp
- 새 파일: public/assets/perks/mg_mana_veil.webp
- 새 파일: public/assets/perks/mg_pierce.webp
- 새 파일: public/assets/perks/mg_rune_etch.webp
- 새 파일: public/assets/perks/r2_assassin.webp
- 새 파일: public/assets/perks/r2_dodge.webp
- 새 파일: public/assets/perks/r2_pickpocket.webp
- 새 파일: public/assets/perks/r2_shadow.webp
- 새 파일: public/assets/perks/r2_smoke.webp
- 새 파일: public/assets/perks/r2_venom.webp
- 새 파일: public/assets/perks/r2_vital.webp
- 새 파일: public/assets/perks/r_eye.webp
- 새 파일: public/assets/perks/r_initiative.webp
- 새 파일: public/assets/perks/r_lockpick.webp
- 새 파일: public/assets/perks/rg_deadeye.webp
- 새 파일: public/assets/perks/rg_eagle_eye.webp
- 새 파일: public/assets/perks/rg_evasive_shot.webp
- 새 파일: public/assets/perks/rg_first_arrow.webp
- 새 파일: public/assets/perks/rg_giant_slayer.webp
- 새 파일: public/assets/perks/rg_kill_rush.webp
- 새 파일: public/assets/perks/rg_point_blank.webp
- 새 파일: public/assets/perks/rg_shadow_step.webp
- 새 파일: public/assets/perks/rg_smoke_escape.webp
- 새 파일: public/assets/perks/rg_swift_retreat.webp
- 새 파일: public/assets/perks/w2_axe.webp
- 새 파일: public/assets/perks/w2_chain.webp
- 새 파일: public/assets/perks/w2_execute.webp
- 새 파일: public/assets/perks/w2_iron_riposte.webp
- 새 파일: public/assets/perks/w2_oath.webp
- 새 파일: public/assets/perks/w2_reflect.webp
- 새 파일: public/assets/perks/w2_second_wind.webp
- 새 파일: public/assets/perks/w2_steadfast.webp
- 새 파일: public/assets/perks/w2_war_cry.webp
- 새 파일: public/assets/perks/w2_warlord.webp
- 새 파일: src/render/perkIcons.ts
- 수정: GEMINI.md
- 수정: README.md
- 수정: src/main.ts
- 수정: src/patchNotes.ts
- 수정: src/render/lobby.ts

## 눌러 보는 법
- **로비 직업 탭 퍽 보기 (PC & `?ui=mobile`):**
  - 로비 → `직업·퍽·스킬` → 5개 직업을 차례로 누르고 `퍽` 탭을 열어 상단 장착 칸 4곳과 하단 10종 퍽 목록 전체에 50종 손그림 아이콘이 선명하게 표시되고 텍스트와 겹치지 않는지 확인한다.
- **로비 홈 장착 스킬·퍽 스트립 & 상세 툴팁:**
  - 로비 홈 중앙 영웅 아래 스킬 2칸 · 퍽 4칸 아이콘 스트립을 확인하고, PC 마우스 호버 및 모바일/PC 클릭으로 상세 툴팁 표시와 2회 클릭(또는 빈 칸 클릭) 시 직업 탭 바로 이동을 확인한다.

## 확인한 것 / 못 확인한 것
- 확인:
  - **수정 파일별 4가지 정적 검증 대조 (1302d82 기준 신규 51개 + 수정 5개 전수 통과):** ① UTF-8(BOM 0)·LF(CR 0)·신규 `U+FFFD` 0·`src/` 수정/신규 4개 파일 이모지/장식 기호 0건(변이 선택자 `U+FE0F` 0 · 비-`src/` 문서 신규 이모지 추가 0) · 신규 WebP 50종 전수 `128×128`·유효 RIFF/WEBP·워터마크/분할선 0 확인 ② `scripts/check-diff.mjs` 동일 기준 공백/들여쓰기 비율 및 50줄 축소 경고 0건 ③ 전 TS 파일 괄호·문자열·템플릿 균형 및 `src/` `shadowBlur` 추가 0건 ④ 전 TS 파일 미사용 import·로컬 선언 0건, TypeScript CFA(`for` 루프 기반 툴팁 narrowing) 검증, `CLASS_PERKS`(50종)=`CLASS_PERK_ICON_IDS`(50종)=WebP 50종 1:1 일치 및 `perkIcons.ts`/`lobby.ts`/`main.ts` 교차 심볼 정합 확인 완료.
  - **4장 규칙 확인 결과:** `src/sim/` 무변경(결정론·난수 순서 무영향), `Profile` 저장 키(`dungeonturn.profile.v1`)/`version: 3`·`src/net/sync.ts`·`firestore.rules`·Firebase 동적 import 무변경, `homeLayout`/`classLayout` 그리기·판정 좌표 공유 유지.
- 못 확인:
  - 실행 환경에 Node/TypeScript가 없어 `npm run typecheck`·`npm run build`·`node scripts/check-diff.mjs` 및 실브라우저 PC/모바일 화면 테스트는 미확인 (GitHub Actions 자동 점검으로 검증 예정).

## ⚠ 위험 변경
- 없음 (`src/sim/`·`Profile`·`src/net/sync.ts`·`firestore.rules` 무변경).

## 문서에 반영한 것
- `src/patchNotes.ts`: 맨 위에 `v0.89` (2026-12-18) 항목 추가 (`VERSION = '0.89'`).
- `README.md`: 구현된 것 맨 위에 `4.89단계 (v0.89 · Gemini NEON 068 · QA 개편 7/7 — 전직업 퍽 50종 손그림 아이콘 제작 및 직업 탭·로비 홈 장착 표시)` 추가.
- `GEMINI.md`: 6.2 최근 버전 이력 표 맨 위에 `v0.89` 행 추가.
