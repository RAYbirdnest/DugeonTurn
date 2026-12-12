# neon-003 보고서

BASE: 4711603
요약: 나머지 전투 몬스터 17종 일러스트 추가 (goblin 포함, 총 19종 완성)
날짜: 2026-12-13

## 한 일
- `GEMINI.md` 4.7 이미지 에셋 규칙과 `neon-002` 보고서의 공통 화풍 접두 문구를 그대로 적용해, 기존 `skeletonWarrior`·`boneKing`을 제외한 나머지 몬스터 17종(`goblin` 재제작 포함)의 다크 판타지 손그림 일러스트를 제작했다.
- 17종 모두 단색 마젠타(`#FF00FF`) 배경에서 투명화·디프린지(분홍/보라 테두리 제거)를 적용하고, 512×512 캔버스에 정면 전신·가로 중앙 정렬·발바닥 아래 여백 약 3.9%·외곽 여백 6.1% 이상으로 정규화한 뒤 투명 WebP(품질 85, 파일당 80KB 이하)로 변환했다.
- 이미지마다 연결 요소(Connected Component) 분석을 거쳐 우측 하단 ✦ 반짝이 표시와 몸과 떨어진 모든 잔여 조각을 제거했고, 저장된 WebP를 다시 열어 17종 전부 **몸과 떨어진 조각 없음 · 네 모서리 투명 · 마젠타 잔여 0px**임을 확인했다.
- 코드는 일절 수정하지 않았다(`src/render/monsterImages.ts`가 `public/assets/monsters/<MonsterKind>.webp`를 자동으로 불러온다).

## 파일 목록
- 새 파일: public/assets/monsters/goblin.webp
- 새 파일: public/assets/monsters/skeletonArcher.webp
- 새 파일: public/assets/monsters/ghoul.webp
- 새 파일: public/assets/monsters/rat.webp
- 새 파일: public/assets/monsters/spider.webp
- 새 파일: public/assets/monsters/orc.webp
- 새 파일: public/assets/monsters/cultist.webp
- 새 파일: public/assets/monsters/wraith.webp
- 새 파일: public/assets/monsters/slime.webp
- 새 파일: public/assets/monsters/mimic.webp
- 새 파일: public/assets/monsters/fleshGolem.webp
- 새 파일: public/assets/monsters/namedGoblin.webp
- 새 파일: public/assets/monsters/namedGhoul.webp
- 새 파일: public/assets/monsters/namedWraith.webp
- 새 파일: public/assets/monsters/namedOrc.webp
- 새 파일: public/assets/monsters/stalker.webp
- 새 파일: public/assets/monsters/rival.webp

## 공통 프롬프트 접두 문구
> `Dark fantasy 2D RPG combat monster illustration, hand-painted gritty storybook ink and painterly shading style suited for a dimly lit stone dungeon, crisp dark ink outlines, muted desaturated earth and torchlit tones, single full-body creature standing centered horizontally facing directly forward toward the viewer, feet positioned near the bottom edge with about 4% bottom margin and 6% outer margins around the silhouette, no ground shadow, no pedestal, no floor, isolated on a completely flat uniform solid magenta (#FF00FF) background with zero gradients or lighting spill. The hex code is a color value only; do not render any text, letters, numbers, logos, signatures, or watermarks. Original fantasy design.`

## 이미지별 프롬프트
- **goblin**: `[공통 접두 문구 + skeletonWarrior·boneKing 화풍 참조] Subject: a hunched cunning green-skinned dungeon goblin with long pointed ears, fierce glowing amber-yellow eyes, sharp white fangs, wearing a tattered brown leather tunic, crude belt, and worn leather boots, gripping a notched iron dagger with a small brass hilt in a combat-ready stance, single continuous silhouette with no detached particles.`
- **skeletonArcher**: `[공통 접두 문구 + skeletonWarrior·boneKing 화풍 참조] Subject: an undead skeleton archer with aged ivory skull, glowing dim amber eye sockets, exposed ribcage and bony limbs, wearing a worn brown leather hood strap, tattered cloth waist wrap, leather quiver of arrows slung on its back, and battered boots, holding a weathered wooden recurve bow with a nocked steel-tipped arrow aimed forward, single continuous silhouette with no detached particles.`
- **ghoul**: `[공통 접두 문구 + skeletonWarrior·boneKing 화풍 참조] Subject: a hunched feral undead dungeon ghoul with gaunt pale ashen-grey rotting skin and subtle dark bruised slate shadows, glowing amber eyes, snarling mouth with sharp stained fangs, long gnarled blood-tipped claws outstretched in a predatory crouch, wearing filthy tattered dark charcoal-brown burial rags, single continuous silhouette with no detached particles.`
- **rat**: `[공통 접두 문구 + skeletonWarrior·boneKing 화풍 참조] Subject: a fierce oversized giant dungeon rat crouched facing directly forward on four clawed paws, matted coarse grey-brown fur with old battle scars, glowing crimson eyes, snarling muzzle with sharp yellowed incisors, muted dusty-tan ears and nose, and a thick scaly pale-brown tail curled tightly behind its body, single continuous silhouette with no detached particles.`
- **spider**: `[공통 접두 문구 + skeletonWarrior·boneKing 화풍 참조] Subject: a menacing giant dark-charcoal dungeon venom spider facing directly forward, eight bristled spiny dark-grey legs spread wide in a threatening stance, bulbous dark abdomen marked with sickly toxic lime-green patterns, cluster of glowing red eyes, and jagged dark fangs coated in green venom, single continuous silhouette with no detached droplets or particles.`
- **orc**: `[공통 접두 문구 + skeletonWarrior·boneKing 화풍 참조] Subject: a hulking muscular olive-green dungeon orc brute with prominent lower ivory tusks, fierce glowing amber eyes, scarred broad chest wearing crude leather shoulder straps, studded hide belt with tarnished brass buckle, tattered hide loincloth and heavy leather boots, gripping a massive notched iron battleaxe ready to strike, single continuous silhouette with no detached particles.`
- **cultist**: `[공통 접두 문구 + skeletonWarrior·boneKing 화풍 참조] Subject: an eerie hooded dungeon cultist wearing heavy tattered deep-crimson ceremonial robes trimmed with tarnished gold embroidery and dark leather sash, face completely shrouded in deep shadow beneath the pointed hood except for two glowing red eyes, gripping a gnarled wooden ritual staff crowned with a tarnished brass ring and a glowing crimson orb, single continuous silhouette with no detached particles.`
- **wraith**: `[공통 접두 문구 + skeletonWarrior·boneKing 화풍 참조] Subject: a haunting spectral dungeon wraith draped in tattered icy pale-blue and dark slate-blue hooded robes, hollow pitch-black face inside the hood with two piercing glowing pale-blue eyes, outstretched bony spectral hands, and a tapering ragged cloak tail reaching cleanly toward the bottom edge, painted as one solid continuous silhouette with zero detached wisps or floating particles.`
- **slime**: `[공통 접두 문구 + skeletonWarrior·boneKing 화풍 참조] Subject: a grotesque bulging dungeon acid slime monster, thick glistening toxic lime-green and deep-emerald gelatinous dome body with crisp dark ink outlines, bubbling viscous surface, an aged ivory human skull and crossed ribs clearly visible suspended inside its green ooze body, painted as one solid continuous silhouette with zero detached droplets or floating bubbles outside the body.`
- **mimic**: `[공통 접두 문구 + skeletonWarrior·boneKing 화풍 참조] Subject: a monstrous dungeon mimic shaped like a heavy weathered dark-oak treasure chest reinforced with tarnished brass bands and iron studs, its hinged lid gaping wide open like a maw lined with jagged yellowed teeth, two glowing red eyes peering from the pitch-black interior, a thick twisting dark blood-crimson fleshy tongue hanging out from the jaw, standing on short gnarled wooden clawed feet, single continuous silhouette with no detached droplets or particles.`
- **fleshGolem**: `[공통 접두 문구 + skeletonWarrior·boneKing 화풍 참조] Subject: a towering hulking dungeon Flesh Golem boss constructed of thick stitched patchwork scarred reddish-pale flesh bound with coarse dark iron sutures and staples, glowing crimson eyes set in a grim stitched-together brute face, heavy rusted iron shackles riveted onto massive forearms, weathered iron-plated loin belt, and huge stomping fists and feet, single continuous silhouette with no detached particles.`
- **namedGoblin**: `[공통 접두 문구 + skeletonWarrior·boneKing 화풍 참조] Subject: a sinister named dungeon Goblin King chieftain wearing a crooked jagged tarnished golden crown over long pointed green ears, fierce glowing amber eyes, dark crimson war-paint streak across his forehead, snaggletoothed grin, clad in studded dark leather armor with gold-trimmed belt and boots, gripping twin notched steel daggers coated in bright toxic green poison in both hands, single continuous silhouette with no detached droplets or particles.`
- **namedGhoul**: `[공통 접두 문구 + skeletonWarrior·boneKing 화풍 참조] Subject: a terrifying named elder dungeon Ghoul alpha crowned with a jagged circlet of splintered ivory bone shards fused to its skull, burning crimson eyes, roaring blood-stained fanged jaws, hunched emaciated ashen-grey rotting muscular frame draped in tattered dark-brown burial shrouds and dried crimson blood streaks across its chest, long razor-sharp blood-soaked bone claws outstretched forward, single continuous silhouette with no detached particles.`
- **namedWraith**: `[공통 접두 문구 + skeletonWarrior·boneKing 화풍 참조] Subject: a towering dread named Sovereign Wraith draped in heavy layered tattered frost-blue and deep slate-navy hooded spectral robes, crowned with a jagged frost-rimed dark iron circlet over the hood, hollow pitch-black face inside the cowl with piercing ice-white glowing eyes, ornate corroded iron shoulder mantle and heavy hanging shackles, skeletal spectral hands raised menacingly, tattered robe tail tapering cleanly toward the bottom edge, single solid continuous silhouette with zero detached wisps or floating particles.`
- **namedOrc**: `[공통 접두 문구 + skeletonWarrior·boneKing 화풍 참조] Subject: a massive named dungeon Orc Warlord with scarred dark olive-green skin, burning red eyes, heavy lower ivory tusks, bold crimson war-paint markings across chest and jaw, wearing thick battered dark-steel spiked pauldrons on both shoulders, iron bracers, heavy dark-steel greaves, and a crimson-trimmed war belt, wielding an enormous notched steel executioner battleaxe stained with dark blood, single continuous silhouette with no detached particles.`
- **stalker**: `[공통 접두 문구 + skeletonWarrior·boneKing 화풍 참조] Subject: a sinister dungeon Stalker shadow-assassin clad in pitch-dark charcoal tattered hooded cloak, dark leather armor straps, and a faded blood-crimson scarf wrapped around the lower face, hollow shadowed hood revealing two fierce glowing crimson eyes, crouched in a lethal forward hunting stance gripping twin curved notched steel assassin blades in both hands, single continuous silhouette with zero detached wisps or particles.`
- **rival**: `[공통 접두 문구 + skeletonWarrior·boneKing 화풍 참조] Subject: an eerie spectral Colosseum Rival phantom knight rendered in pale silver-blue and deep slate-indigo ghostly steel tones, wearing a weathered full knight helmet with pitch-dark visor slit and two glowing ice-white eyes, battered spectral plate armor and tattered deep-indigo tabard, holding a battered ghostly kite shield in one hand and a notched spectral steel longsword in the other in a poised duelist guard stance, single continuous silhouette with zero detached wisps or particles.`

## 이미지별 파일 크기 및 검증 표

| MonsterKind | 파일 경로 | 규격 / 품질 | 파일 크기 | 떨어진 조각·품질 검증 |
| :--- | :--- | :---: | ---: | :--- |
| `goblin` | `public/assets/monsters/goblin.webp` | 512×512 RGBA / q85 | 45,132 B (44.1 KB) | 몸과 떨어진 조각 없음 (단일 연결 요소 1개 · 모서리 α=0 · 마젠타 잔여 0px) |
| `skeletonArcher` | `public/assets/monsters/skeletonArcher.webp` | 512×512 RGBA / q85 | 39,718 B (38.8 KB) | 몸과 떨어진 조각 없음 (단일 연결 요소 1개 · 모서리 α=0 · 마젠타 잔여 0px) |
| `ghoul` | `public/assets/monsters/ghoul.webp` | 512×512 RGBA / q85 | 50,794 B (49.6 KB) | 몸과 떨어진 조각 없음 (단일 연결 요소 1개 · 모서리 α=0 · 마젠타 잔여 0px) |
| `rat` | `public/assets/monsters/rat.webp` | 512×512 RGBA / q85 | 58,198 B (56.8 KB) | 몸과 떨어진 조각 없음 (단일 연결 요소 1개 · 모서리 α=0 · 마젠타 잔여 0px) |
| `spider` | `public/assets/monsters/spider.webp` | 512×512 RGBA / q85 | 39,128 B (38.2 KB) | 몸과 떨어진 조각 없음 (단일 연결 요소 1개 · 모서리 α=0 · 마젠타 잔여 0px) |
| `orc` | `public/assets/monsters/orc.webp` | 512×512 RGBA / q85 | 45,990 B (44.9 KB) | 몸과 떨어진 조각 없음 (단일 연결 요소 1개 · 모서리 α=0 · 마젠타 잔여 0px) |
| `cultist` | `public/assets/monsters/cultist.webp` | 512×512 RGBA / q85 | 40,926 B (40.0 KB) | 몸과 떨어진 조각 없음 (단일 연결 요소 1개 · 모서리 α=0 · 마젠타 잔여 0px) |
| `wraith` | `public/assets/monsters/wraith.webp` | 512×512 RGBA / q85 | 49,976 B (48.8 KB) | 몸과 떨어진 조각 없음 (단일 연결 요소 1개 · 모서리 α=0 · 마젠타 잔여 0px) |
| `slime` | `public/assets/monsters/slime.webp` | 512×512 RGBA / q85 | 40,194 B (39.3 KB) | 몸과 떨어진 조각 없음 (단일 연결 요소 1개 · 모서리 α=0 · 마젠타 잔여 0px) |
| `mimic` | `public/assets/monsters/mimic.webp` | 512×512 RGBA / q85 | 59,260 B (57.9 KB) | 몸과 떨어진 조각 없음 (단일 연결 요소 1개 · 모서리 α=0 · 마젠타 잔여 0px) |
| `fleshGolem` | `public/assets/monsters/fleshGolem.webp` | 512×512 RGBA / q85 | 53,450 B (52.2 KB) | 몸과 떨어진 조각 없음 (단일 연결 요소 1개 · 모서리 α=0 · 마젠타 잔여 0px) |
| `namedGoblin` | `public/assets/monsters/namedGoblin.webp` | 512×512 RGBA / q85 | 46,420 B (45.3 KB) | 몸과 떨어진 조각 없음 (단일 연결 요소 1개 · 모서리 α=0 · 마젠타 잔여 0px) |
| `namedGhoul` | `public/assets/monsters/namedGhoul.webp` | 512×512 RGBA / q85 | 40,208 B (39.3 KB) | 몸과 떨어진 조각 없음 (단일 연결 요소 1개 · 모서리 α=0 · 마젠타 잔여 0px) |
| `namedWraith` | `public/assets/monsters/namedWraith.webp` | 512×512 RGBA / q85 | 47,338 B (46.2 KB) | 몸과 떨어진 조각 없음 (단일 연결 요소 1개 · 모서리 α=0 · 마젠타 잔여 0px) |
| `namedOrc` | `public/assets/monsters/namedOrc.webp` | 512×512 RGBA / q85 | 47,852 B (46.7 KB) | 몸과 떨어진 조각 없음 (단일 연결 요소 1개 · 모서리 α=0 · 마젠타 잔여 0px) |
| `stalker` | `public/assets/monsters/stalker.webp` | 512×512 RGBA / q85 | 37,206 B (36.3 KB) | 몸과 떨어진 조각 없음 (단일 연결 요소 1개 · 모서리 α=0 · 마젠타 잔여 0px) |
| `rival` | `public/assets/monsters/rival.webp` | 512×512 RGBA / q85 | 44,032 B (43.0 KB) | 몸과 떨어진 조각 없음 (단일 연결 요소 1개 · 모서리 α=0 · 마젠타 잔여 0px) |
| **이번 추가 합계 (17종)** | — | — | **785,822 B (767.4 KB)** | **17종 모두 몸과 떨어진 조각 없음 확인 완료** |
| **전체 누적 (기존 2종 포함 19종)** | — | — | **878,552 B (858.0 KB / 0.84 MB)** | 전체 2MB 한도 이내 |

## 눌러 보는 법
- 던전에 입장해 일반 몬스터 9종(`goblin`, `skeletonArcher`, `ghoul`, `rat`, `spider`, `orc`, `cultist`, `wraith`, `slime`)·보물상자 미믹(`mimic`)·보스방 살덩이 골렘(`fleshGolem`)·네임드 4종(`namedGoblin`, `namedGhoul`, `namedWraith`, `namedOrc`)·탈출 추격자(`stalker`)·소셜 결투장 고스트(`rival`)와 조우해 19종 전부가 일러스트로 나오는지 확인
- 무리 전투 후위 실루엣과 피격 시 흰 번쩍임이 몸 외곽에 맞춰 깨끗하게 뜨고, 주변에 ✦ 반짝이나 떠다니는 점·얼룩이 없는지 확인
- PC와 모바일(`?ui=mobile`) 모두에서 몬스터 발밑 그림자 위치와 크기가 `skeletonWarrior`·`boneKing`과 통일되는지 확인

## 확인한 것 / 못 확인한 것
- 확인: 17종 모두 파일명이 `src/sim/data.ts`의 `MonsterKind`와 100% 일치, 512×512 RGBA 투명 WebP(품질 85), 파일당 36.3~57.9KB(80KB 이하), 19종 누적 858.0KB(2MB 이하), 모든 이미지 네 모서리 12×12 영역 알파 0, 잔여 마젠타 0px, 연결 요소 검증(`α≥1`, `α≥8`, `α≥16` 모두 단일 본체 1개 — **몸과 떨어진 조각 없음**), `handoff/neon-003.md` UTF-8(BOM 없음)·LF 인코딩, 코드 파일 무변경
- 못 확인: 실제 브라우저·모바일 전투 화면에서의 시각적 크기감·배경 조화 및 `npm run build` 실행은 작업 환경에 Node.js가 없어 직접 확인하지 못함 (Claude 머지 검증 단계에서 확인 필요)

## ⚠ 위험 변경 (없으면 "없음")
- 없음 (코드·데이터·저장본·동기화·보안 규칙 무변경, `public/assets/monsters/*.webp` 정적 에셋만 추가)

## 문서에 반영할 것 (Claude용)
- 기획서 5.9절·10장: 전투 화면 몬스터 19종 전체의 다크 판타지 일러스트(`public/assets/monsters/*.webp`) 적용 완료 (도트 폴백 유지)
- 패치노트 문구 제안:
  - "전투 화면 나머지 몬스터 17종(고블린·해골 궁수·구울·쥐·거미·오크·광신도·망령·슬라임·미믹·살덩이 골렘·네임드 4종·추격자·결투장 고스트) 일러스트 추가 — 전체 19종 교체 완료"
