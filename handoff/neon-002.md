# neon-002 보고서

BASE: 61f9926
요약: 전투 몬스터 이미지 에셋 로더 신설 및 샘플 3종(goblin·skeletonWarrior·boneKing) 적용
날짜: 2026-12-12

## 한 일
- 전투 화면 몬스터를 24×24 도트에서 이미지 에셋(`public/assets/monsters/<MonsterKind>.webp`)으로 전환할 수 있도록 `src/render/monsterImages.ts`를 새로 만들었다.
- `drawMonsterArt`가 처음 호출될 때 19종 이미지를 `${import.meta.env.BASE_URL}assets/monsters/${kind}.webp?v=${__BUILD_ID__}` URL로 미리 불러오며, 로딩 전이거나 파일이 없는 종류는 기존 24×24 도트로 그대로 그린다(`src/main.ts`와 `src/render/combat.ts`는 건드리지 않음).
- 후위 실루엣·피격 흰 번쩍임·등급 테두리는 원본 이미지 1장에서 오프스크린 캔버스(`globalCompositeOperation = 'source-in'`)로 런타임 생성해 종류별로 캐시한다(`imageSmoothingEnabled = true`, `shadowBlur` 미사용).
- 다크 판타지 손그림 화풍의 샘플 몬스터 3종(`goblin`, `skeletonWarrior`, `boneKing`)을 마젠타 배경 투명화·디프린지·512×512 구도 정규화(가로 가운데, 발바닥 아래 4%, 가장자리 6%) 후 투명 WebP(품질 85)로 변환해 넣었다.

## 파일 목록
- 새 파일: src/render/monsterImages.ts
- 새 파일: public/assets/monsters/goblin.webp
- 새 파일: public/assets/monsters/skeletonWarrior.webp
- 새 파일: public/assets/monsters/boneKing.webp
- 수정: src/render/monsterArt.ts

## 공통 프롬프트 접두 문구
> `Dark fantasy 2D RPG combat monster illustration, hand-painted gritty storybook ink and painterly shading style suited for a dimly lit stone dungeon, crisp dark ink outlines, muted desaturated earth and torchlit tones, single full-body creature standing centered horizontally facing directly forward toward the viewer, feet positioned near the bottom edge with about 4% bottom margin and 6% outer margins around the silhouette, no ground shadow, no pedestal, no floor, isolated on a completely flat uniform solid magenta (#FF00FF) background with zero gradients or lighting spill. The hex code is a color value only; do not render any text, letters, numbers, logos, signatures, or watermarks. Original fantasy design.`

## 이미지별 프롬프트
- **goblin**: `[공통 접두 문구] Subject: a hunched cunning green-skinned dungeon goblin with long pointed ears, fierce glowing amber-yellow eyes, sharp white fangs, wearing a tattered brown leather tunic and worn leather boots, gripping a notched iron dagger with a small brass hilt in a combat-ready stance.`
- **skeletonWarrior**: `[공통 접두 문구 + goblin 화풍 참조] Subject: an undead skeleton warrior with aged ivory skull and bony limbs, wearing a dented weathered steel helmet, rusted iron pauldrons, battered chestplate and iron greaves, holding a round steel shield with a tarnished gold rim in one hand and a notched steel longsword in the other, standing in a battle-ready guard stance.`
- **boneKing**: `[공통 접두 문구 + goblin·skeletonWarrior 화풍 참조] Subject: a towering ancient skeletal Bone King dungeon boss wearing a jagged tarnished golden crown set with a glowing ruby gem, burning crimson eyes deep in an aged ivory skull, adorned in ornate rusted dark iron kingly armor with spiked pauldrons and a tattered deep crimson royal cloak hanging behind his bony frame, gripping a massive notched dark-iron greatsword with a gold-trimmed crossguard in an imposing regal combat stance.`

## 이미지별 파일 크기 표

| MonsterKind | 파일 경로 | 규격 / 형식 | 품질 | 파일 크기 |
| :--- | :--- | :---: | :---: | ---: |
| `goblin` | `public/assets/monsters/goblin.webp` | 512×512 투명 WebP (RGBA) | 85 | 43,540 bytes (42.5 KB) |
| `skeletonWarrior` | `public/assets/monsters/skeletonWarrior.webp` | 512×512 투명 WebP (RGBA) | 85 | 45,766 bytes (44.7 KB) |
| `boneKing` | `public/assets/monsters/boneKing.webp` | 512×512 투명 WebP (RGBA) | 85 | 46,964 bytes (45.9 KB) |
| **합계 (3종)** | — | — | — | **136,270 bytes (133.1 KB)** |

## 눌러 보는 법
- 던전에 입장해 고블린(`goblin`)·해골 전사(`skeletonWarrior`)·보스방 해골 왕(`boneKing`)과 조우해 전투 화면에서 512×512 투명 WebP 일러스트가 발밑 그림자 위치에 맞춰 나오는지 확인
- 고블린·해골 전사가 무리 전투 후위에 있을 때 어두운 실루엣+색상 테두리로 나오고, 공격 적중 시 흰 번쩍임이 실루엣 모양대로 뜨는지 확인
- 이미지가 아직 없는 나머지 16종(쥐·거미·구울 등)은 기존 24×24 도트로 오류 없이 그대로 그려지는지 확인
- PC와 모바일(`?ui=mobile`) 모두에서 몬스터 크기와 발밑 위치가 기존과 같은지 확인

## 확인한 것 / 못 확인한 것
- 확인: 3종 이미지 모두 512×512 RGBA 투명 WebP·파일당 80KB 이하(42.5~45.9KB)·발바닥 아래 여백 3.9%·상단 여백 6.1%·가로 중앙 정렬·마젠타 테두리 제거(잔여 강마젠타 0px), `src/render/monsterImages.ts`·`src/render/monsterArt.ts` UTF-8(BOM 없음)·LF 인코딩, `shadowBlur`·정적 이미지 `import`·Firebase `import` 미사용, `src/main.ts`·`src/render/combat.ts` 무변경
- 못 확인: 작업 환경에 Node.js/TypeScript가 없어 `npm run typecheck`·`npm run build` 및 실제 브라우저·모바일 렌더링은 직접 실행하지 못함 (Claude 검증 단계에서 `/// <reference types="vite/client" />` 포함 타입 체크 및 빌드·화면 확인 필요)

## ⚠ 위험 변경 (없으면 "없음")
- 없음 (`src/sim`, `Profile`, `net/sync.ts`, `firestore.rules`, `src/main.ts`, `src/render/combat.ts` 미수정)

## 문서에 반영할 것 (Claude용)
- 기획서 5.9절: 전투 화면 몬스터가 이미지 에셋(`public/assets/monsters/<MonsterKind>.webp`) 우선·도트 폴백 구조로 전환됨 (샘플 3종 `goblin`, `skeletonWarrior`, `boneKing` 적용, 나머지 16종은 다음 사이클)
- 패치노트 문구 제안:
  - "전투 화면 몬스터 이미지 에셋 로더 적용 및 샘플 3종(고블린·해골 전사·해골 왕) 다크 판타지 일러스트 교체"
