# GEMINI.md — Gemini(NEON)가 이 저장소에서 작업할 때 읽는 문서

> 이 문서는 **작업을 시작하기 전에 처음부터 끝까지 읽는다.** 규칙(3~5장)을 어기면 배포된 게임이나 사용자의 저장 데이터가 깨질 수 있다.
> 작성: Claude, 2026-12-13 (v0.24). **2026-12-18 개정: Gemini·Claude 공동 개발, 리소스 요청서(4.9), 겹침 규칙(3.1)** — 기준 버전 v0.90. 사용자는 한국어를 쓰므로 **대화·주석·게임 안 글자·커밋 메시지는 모두 한국어**로 쓴다.
>
> **함께 읽을 것: `참고/코드_참고서.md`** — 파일마다 무엇이 있는지, 데이터가 어떻게 흐르는지, 수치는 어디서 바꾸는지, 새 이벤트·스킬·몬스터를 넣는 순서, 실제로 났던 버그와 함정. 코드를 고치기 전에 해당 장을 읽는다.

---

## 2026-12-18부터: Gemini·Claude 공동 개발

- **개발은 너(Gemini)와 Claude가 번갈아 한다.** 사용자가 일을 나눠 준다. Claude는 코드 작업(브랜치 `claude-NNN`)과 **검증**(네 `neon-NNN` PR을 머지 전에 검토)을 한다. Claude는 그림을 잘 못 만들어서, **그림·아이콘·배경 같은 리소스는 Claude가 "리소스 요청서"(4.9)로 너에게 맡긴다.** 요청서가 오면 그 규격 그대로 만든다.
- **한 번에 한 쪽만 `main`을 바꾼다.** Claude가 `main`에 합치면 BASE가 바뀐다. 사용자가 새 BASE를 알려 주면, 진행 중이던 일은 **새 BASE의 파일로 다시 맞춘 뒤** ZIP을 만든다. 옛 BASE로 만든 ZIP은 muse가 멈춘다(겹치지 않는 경우만 예외, 3.1).
- 예전에 "Claude와 충돌 주의"로 묶어 둔 큰 파일(`main.ts`·`types.ts`·`data.ts`·`combat.ts`·`lobby.ts`·`inventory.ts`·`profile.ts`·`sync.ts` 등)도 고쳐도 된다. 다만 크고 여러 기능이 얽혀 있다. **고칠 때는 반드시 BASE 시점의 최신 파일 전체를 기준으로** 고치고(옛 파일로 고치면 이미 반영된 수정이 되돌아간다), 관련 없는 줄은 건드리지 않는다.
- 사용자가 직접 QA를 하고 목록을 준다. **QA 목록이 오면 그게 1순위**다. 항목이 모호하면 짧게 한두 개만 물어본다.
- **버전·패치노트·`기획서.md`·이 문서의 6.2 표는 네가 ZIP 안에서 직접 고친다**(3.3). `참고/neon-context-*.txt`는 만들지 않는다(점검 봇이 만든다).
- **`README.md`는 게임 소개만 둔다. 고치지 않는다(추가 금지).** 바뀐 점·구현 목록은 **게임 안 패치노트(`src/patchNotes.ts`)에만** 쓴다. 사용자가 직접 시킬 때만 고친다. 자동 점검이 README가 길어지면 실패시킨다.
- **이모지·장식 기호 전면 금지.** 게임 코드(`src/`)뿐 아니라 **서로 공유하는 모든 글**(이 문서·`MUSE.md`·`기획서.md`·`참고/`·`handoff` 보고서·패치노트·커밋 메시지·사용자에게 보내는 보고)에도 쓰지 않는다. 표시가 필요하면 글자로 쓴다(예: '주의:', '높음', '완료'). 화살표(→)와 도형 기호(▶ ◆ ● ■ ▲)는 괜찮다. 자동 점검이 모든 텍스트 파일에서 실패시킨다(4.10).
- **사용자가 정한 것을 되돌리지 않는다.** v0.24 이후 정해진 규칙(판정 5등급·노트 UI·키 배치·판금 패널티·무기 물리 공격력·의뢰 보기·글자 크기·이모지 전면 금지 등)은 4.5·4.6의 규칙과 6.2 표에 있다.

---

## 0. 작업 흐름 (한 사이클) — 먼저 읽기

너(Gemini)는 **git을 직접 쓰지 못할 수 있다.** 그래서 결과물은 **zip 하나**로 만들어 구글 드라이브에 올리고, 올리는 일(깃 푸시)과 검사·배포는 **muse**가 대신한다. Claude는 사용자가 시키면 머지 전에 네 PR을 검증한다(0.3).

```
① 너: 이 문서와 최신 코드를 읽는다
② 너: 코딩한다
③ 너: 결과물 zip(neon-NNN.zip)을 구글 드라이브 폴더에 올린다
④ muse: 드라이브에서 받아 새 브랜치 neon-NNN에 올린다 (MUSE.md)
⑤ GitHub Actions "점검": typecheck·build·손상 점검을 자동으로 돌리고, 통과하면 코드 묶음을 갱신한다 (실패하면 muse가 오류를 보고하고 멈춘다)
⑥ muse: 점검이 통과하면 neon-NNN → main PR을 머지해 자동 배포하고, 배포 결과와 새 BASE 해시를 알려 준다 (사용자가 "보류"라고 하면 PR까지만) → 다음 사이클
```

### 0.1 ① 시작할 때

- 사용자가 사이클을 시작하며 **`BASE`(= `main`의 최신 커밋 해시)와 사이클 번호 NNN**을 알려 준다. 모르면 먼저 물어본다. 사이클 번호는 001부터 1씩 오른다.
- **반드시 `BASE` 시점의 최신 코드로 작업한다.** 이전 사이클에 받아 둔 옛 코드를 쓰면, 이미 반영된 내용을 되돌리는 결과물이 나온다.
- **구글 드라이브는 `.ts` 파일을 동영상(MPEG-TS)으로 인식해서 내용을 못 읽는다.** 그래서 코드는 **저장소 `참고/` 폴더의 `.txt` 묶음**(`참고/neon-context-00-index.txt`, `01-sim`, `02-render`, `03-main`, `04-rest`)으로도 준다. 배포할 때마다 muse가 `npm run context`로 새로 만들어 덮어쓰므로 **늘 최신**이다. `00-index` 파일에 파일 목록·줄 수·`export` 목록·이미지 에셋 목록과 **코드 기준 커밋**이 있다. 묶음을 넣는 커밋은 `참고/`만 바꾸므로, BASE가 그 커밋이고 묶음의 코드 기준 커밋이 바로 앞 커밋이어도 정상이다. 읽을 수 없는 파일이 있으면 추측하지 말고 사용자에게 **파일 이름을 짚어서** 올려 달라고 한다.
- 최신 코드 받는 법 (공개 저장소, 로그인 불필요):
  - 브라우저: https://github.com/RAYbirdnest/DugeonTurn/tree/main
  - zip: https://github.com/RAYbirdnest/DugeonTurn/archive/refs/heads/main.zip
  - 파일 하나씩: https://raw.githubusercontent.com/RAYbirdnest/DugeonTurn/main/<경로> (들여쓰기·특수 기호가 깨지지 않는 가장 정확한 방법)
  - 접속이 안 되면 사용자에게 zip을 올려 달라고 한다. 옛 코드로 추측하며 진행하지 않는다.
- 받은 코드의 최신 커밋이 `BASE`와 다르면 **작업 전에 사용자에게 알린다.**
- 처음이거나 오랜만이면 `참고/코드_참고서.md`의 1~4장(구조·루프·상태·입력 흐름)과 이번 일에 해당하는 장을 먼저 읽는다.

### 0.2 ③ 결과물 zip 만드는 법 (muse가 기계적으로 처리하므로 형식을 정확히)

- 파일 이름: **`neon-NNN.zip`** (예: `neon-001.zip`). 드라이브 폴더 하나에 쌓는다. 한 사이클에 zip은 하나.
- zip의 **루트 = 저장소 루트**다. 그 안에 **바뀌었거나 새로 만든 파일만** 저장소 상대 경로 그대로 넣는다. (예: `src/render/hideout.ts`) 안 바뀐 파일을 같이 넣지 않는다(다른 곳의 수정을 덮어쓸 수 있다).
- 지운 파일은 zip 루트의 **`DELETE.txt`**에 저장소 상대 경로를 한 줄에 하나씩 적는다. 없으면 파일을 만들지 않는다.
- **필수: `handoff/neon-NNN.md`** (보고서, 12장 형식). 이 파일도 zip 안 `handoff/` 폴더에 넣는다.
- **들여쓰기·글자가 깨져 보이는 파일은 전체를 다시 쓰지 않는다.** 구글 드라이브 읽기 도구가 들여쓰기를 1칸으로 뭉개고 특수 기호·문서 끝을 망가뜨리는 일이 있다. 그런 내용으로 파일을 다시 쓰면 자동 점검(`scripts/check-diff.mjs`)이 "공백 변경 과다·깨진 글자"로 실패시킨다. GitHub 원본(`raw.githubusercontent.com/RAYbirdnest/DugeonTurn/main/<경로>`)이나 사용자가 준 파일을 기준으로 하고, 못 받았으면 그 파일은 고치지 않고 보고서에 적는다.
- 넣으면 안 되는 것: `.git/`, `.github/`, `node_modules/`, `dist/`, `.env*`, 비밀 값, 절대 경로, `..`가 든 경로, **`참고/neon-context-*.txt`**(코드 묶음은 muse가 만든다. 묶음 파일을 고쳐도 코드는 바뀌지 않는다. 코드를 고칠 때는 원래 경로 `src/…`의 `.ts` 파일로 넣는다). (muse가 이런 zip은 올리지 않고 돌려보낸다.)
- 파일 형식: **UTF-8(BOM 없음), 줄바꿈 LF.** 한글이 깨지지 않게 한다. 기존 파일의 들여쓰기·따옴표 스타일을 그대로 따른다.
- 파일을 통째로 다시 쓸 때는 **기존 내용 중 관련 없는 부분을 임의로 바꾸지 않는다**(공백·순서·주석 포함). 작은 변경이면 그 파일의 해당 부분만 고친 전체 파일을 넣는다.
- 구글 드라이브에 올렸으면 사용자에게 **"neon-NNN.zip 업로드 완료, BASE=xxxxxxx"** 라고 알린다.

### 0.3 ⑤⑥ 점검과 배포 (2026-12-13 간소화)

muse는 git·npm 명령을 못 쓴다. 그래서 **점검은 GitHub Actions("점검" 워크플로우, `.github/workflows/check.yml`)가 대신** 한다.

1. muse가 `neon-NNN` 브랜치(= 그 시점 `main`에서 새로 만든 브랜치)에 ZIP 내용을 올린다. 올리기 전에 BASE가 `main` 최신과 같은지, `handoff` 파일 목록이 ZIP과 같은지 확인한다 (`MUSE.md`).
2. 올리면 **자동 점검**이 돈다: `npm run typecheck` → `npm run build` → `node scripts/check-diff.mjs`(공백만 뭉개진 파일·깨진 글자·줄 끝 문자·제어 문자·이모지(모든 텍스트 파일과 커밋 메시지)·README 길어짐 점검; 50줄 넘게 짧아진 파일은 경고) → 통과하면 `npm run context`로 `참고/neon-context-*.txt`를 만들어 같은 브랜치에 봇이 커밋한다. 하나라도 실패하면 muse가 오류를 그대로 사용자에게 보고하고 멈춘다. **너는 ZIP을 올리기 전에 가능하면 같은 명령으로 먼저 확인한다.** 못 했으면 보고서에 "미확인"이라고 적는다.
3. 통과하면 muse가 `neon-NNN` → `main` PR을 **머지 커밋**으로 합친다(기본 자동 배포). 사용자가 "보류"라고 했거나 경고가 있거나 `firestore.rules`가 들어 있으면 합치지 않고 기다린다. **보류한 PR은 사용자가 Claude에게 검증을 맡길 수 있다.** Claude가 문제를 찾으면 사용자가 너에게 다음 사이클로 돌려보낸다(Claude는 네 브랜치를 고치지 않는다).
4. muse가 배포(GitHub Pages) 결과와 **새 BASE(= `main` 최신 커밋 7자리)**를 알려 준다 → 다음 사이클은 그 BASE로 시작한다. **브랜치를 맞추는(fast-forward) 일은 없다** — 다음 사이클은 또 `main`에서 새 브랜치를 딴다.
5. sim 결정론·저장본 호환·번들 크기·그리기/판정 쌍(4장) 같은 **규칙 점검은 자동 점검이 하지 않는다.** 네가 보고서에 "4장 규칙 확인 결과"를 적고, 사용자가 플레이로 확인한다(Claude가 검증할 때는 결정론 재실행·규칙 점검도 한다). 그만큼 4장을 스스로 더 엄격하게 지킨다.
6. `src/` 코드에 **제어 문자(NUL·`\x01` 등)를 날것으로 넣지 않는다.** 꼭 필요하면 `\u0001`처럼 이스케이프로 쓴다. 날것으로 들어가면 git이 파일을 바이너리로 보고 비교·점검을 통째로 건너뛴다(v0.90까지 `profile.ts`가 그랬다). 자동 점검이 실패시킨다.

---

## 1. 프로젝트 한눈에 보기

- **DungeonTurn(던전턴)**: 2D 던전 익스트랙션 RPG의 웹 프로토타입. 영웅 1명이 던전에 들어가 몬스터와 싸우고 전리품을 모아 **탈출**하면 가져가고, **죽으면 잃는다.** 전투 몬스터 19종은 손그림 일러스트(WebP), 나머지 그림(탐험 타일·영웅 얼굴·아이템 칸)은 아직 임시(도형·도트·글자)다.
- 전투는 **행동 게이지** 방식이다: 게이지가 차면 기본 공격·직업 스킬·무기 스킬·이동 중 직접 고르고, 상대 공격에는 **스킬체크**(받아치기·다단 히트·범위 대응 등, 판정 Perfect/Good/Miss)로 대응한다.
- 플랫폼: **PC(마우스·키보드) + 휴대폰 가로 화면(터치)**. 두 입력을 모두 지원한다. 기기에 맞춰 `UI.compact`(모바일 배치)가 자동으로 켜진다.
- 스택: **TypeScript(strict) + Vite + Canvas 2D**, 백엔드는 **Firebase**(Google 로그인·Firestore). 별도 서버 없음(무료 요금제). 파티는 방장 브라우저가 서버 역할(WebRTC).
- 라이브: https://raybirdnest.github.io/DugeonTurn/ (`main`에 푸시될 때만 GitHub Actions가 자동 배포)
- 저장소: `RAYbirdnest/DugeonTurn` (공개). 푸시할 때 "repository moved" 안내가 나오는데 **무시해도 된다.**
- 기획의 **단일 기준 문서는 `기획서.md`** 다(약 1000줄). 새 기능을 만들기 전에 관련 장을 읽는다: 4장 던전, 5장 전투, 6장 직업·퍽·스킬, 7장 장비·옵션·광고·은신처, 9장 기술 설계, 10장 진행 상황·남은 일, 11장 미결 사항. `README.md`는 조작·구조 안내이고 일부(로비 카드 이름 등)는 최신이 아닐 수 있다. 서로 다르면 `기획서.md`와 코드를 따른다.

---

## 2. 작업 환경과 명령

- Node.js 20.19+ 또는 22.12+ (Vite 요구). 처음 한 번 `npm install`.

| 명령 | 용도 |
| --- | --- |
| `npm run dev` | 개발 서버 (표시된 주소를 브라우저로) |
| `npm run typecheck` | 타입 검사만 (`tsc --noEmit`). 가장 빠른 확인 |
| `npm run build` | 타입 검사 + 배포용 빌드 (`dist/`). **작업을 마칠 때 반드시 통과** |

- URL 파라미터: `?class=warrior|barbarian|rogue`, `?seed=12345`(같은 던전 재현), `?fast=1`(페이즈 1/4 시간), `?latency=40`, `?ui=mobile|pc`.
- `tsconfig.json`은 `strict`, **`noUnusedLocals`, `noUnusedParameters`가 켜져 있다.** 쓰지 않는 import·변수·인자가 있으면 **빌드가 실패한다.**
- **자동 테스트 스위트는 없다.** 확인은 `typecheck` + `build` + 브라우저에서 직접 플레이다.
- **테스트는 가볍게 한다** (사용자 선호): 매번 전체 시나리오를 돌리거나, 스크린샷을 많이 찍거나, 긴 로그를 쏟거나, CI를 기다리는 일은 하지 않는다. 컴파일 검사와 빌드, 바꾼 기능 하나를 직접 눌러 보는 정도로 끝낸다. 사용자가 시키지 않았으면 단위 테스트 코드를 새로 만들지 않는다.

---

## 3. 브랜치와 협업 규칙 (가장 중요)

### 3.1 브랜치

| 브랜치 | 주인 | 용도 |
| --- | --- | --- |
| `main` | 사용자 | **배포용.** 푸시하면 즉시 사이트에 올라간다. |
| `claude-NNN` | **Claude** | Claude가 사이클마다 `main`에서 새로 따는 브랜치. Claude가 직접 올리고, 사용자 허락을 받아 PR로 합친다. **너와 muse는 건드리지 않는다** |
| `claude/dev` | (사용 안 함) | Claude의 옛 작업 브랜치. 건드리지 않는다 |
| `neon-NNN` | **Gemini (너)** | **사이클마다 muse가 `main`에서 새로 따는 브랜치.** 네가 만든 ZIP이 여기에 올라간다. 직접 만들 필요 없다. 옛 `gemini/neon`은 더 이상 쓰지 않는다 |

- BASE는 **`main` 최신 커밋**이다. 사용자(또는 muse 보고)가 알려 준다. 사이클마다 `neon-NNN`이 새로 만들어지고 머지되므로 브랜치를 맞출 일이 없다.
- **`main`에 직접 푸시하지 않는다. `claude/dev`도 건드리지 않는다. force push(`--force`)와 이력 고치기(`rebase`로 이미 푸시한 커밋 바꾸기, `reset --hard` 후 푸시)는 하지 않는다.**
- 머지는 muse가 자동 점검 통과 뒤에 한다(0.3, 사용자가 "보류"라고 하면 PR까지만). 너는 **결과물 zip(0.2)만 만든다.** 브랜치 만들기·커밋·푸시는 muse가 `neon-NNN`에 한다. git을 직접 쓸 수 있는 환경이어도 `main`에는 직접 푸시하지 않고 `neon-NNN` 브랜치로만 올리며, `handoff` 보고서는 똑같이 쓴다.
- 한 사이클은 **작게** 끝낸다(한 기능 또는 한 화면). 사이클이 커질수록 검증·머지가 어려워진다.
- **BASE가 어긋났을 때(Claude가 그사이 `main`을 바꾼 경우):** muse가 BASE와 `main` 최신 사이에 바뀐 파일 목록을 보고, **ZIP의 파일과 하나도 겹치지 않으면** 그대로 올린다(파일 단위로 합쳐도 안전하고, 컴파일이 깨지면 자동 점검이 잡는다). **하나라도 겹치면 멈춘다** → 사용자가 새 BASE를 알려 주면 그 파일만 새 BASE 기준으로 다시 고쳐 ZIP을 만든다. `src/patchNotes.ts`·`README.md`·이 문서는 거의 매번 겹치므로, Claude 작업과 시기를 나누는 게 가장 편하다.

### 3.2 큰 공유 파일 (고쳐도 되지만 조심)

예전에는 Claude와 동시에 고치면 충돌하는 파일이라 최소한으로만 고치게 했다. **지금은 고쳐도 된다**(Claude와는 시기를 나눈다, 3.1). 아래 표는 '크고 얽혀 있어서 조심할 파일' 목록으로 본다.

| 파일 | 줄 수 | 왜 위험한가 |
| --- | --- | --- |
| `src/main.ts` | 약 3500 | 입력·루프·모든 화면 연결·로비 로직이 한 파일에 있음 |
| `src/sim/types.ts` | 약 540 | 모든 타입 (GameState·Hero·Cmd·EventType …) |
| `src/sim/data.ts` | 약 760 | 직업·무기·스킬·몬스터 수치 |
| `src/sim/combat.ts` | 약 1030 | 전투 전체 |
| `src/render/lobby.ts` | 약 1300 | 로비 홈·직업 탭·상인 |
| `src/render/inventory.ts` | 약 1260 | 인벤토리·루팅 |
| `src/profile.ts` | 약 350 | 저장 데이터 형태 |
| `src/net/sync.ts` | 약 180 | 파티 동기화 |
| `src/net/guestCmd.ts` | 약 140 | 파티원 입력 검사 (v0.94) |
| `src/patchNotes.ts` | | 맨 위 항목이 곧 게임 버전 |
| `기획서.md` | | 3번째 줄 머리말이 매번 바뀜 |
| `firestore.rules` | | 서버 보안 규칙 (3.4 참고) |

큰 파일을 다루는 방법:
1. 새 기능은 되도록 **새 파일**로 만들고, 큰 파일에는 연결하는 몇 줄만 넣는다 (예: `src/hideout.ts`·`src/render/hideout.ts`를 새로 만들고 `main.ts`에는 호출만 추가한 방식). 검증할 때 무엇이 바뀌었는지 보기 쉽다.
2. zip에는 **고친 파일 전체**가 들어가므로, 반드시 **BASE 시점의 최신 파일**을 받아 그 위에 고친다 (`참고/neon-context-*.txt`의 코드는 BASE와 같다).
3. 파일 전체를 포맷터로 다시 정렬하거나 이름을 일괄 변경하지 않는다. **관련 없는 줄은 건드리지 않는다** (neon-001 때 띄어쓰기 정리가 섞여 들어와 검증이 길어졌다).
4. 큰 이동·분할(예: `main.ts`를 여러 파일로 쪼개기)은 먼저 사용자에게 물어본다. 하게 되면 그 사이클에는 **분할만** 한다(기능 변경과 섞지 않는다).

### 3.3 버전·패치노트·문서 (2026-12-13부터 네가 직접 한다)

- 사이클마다 ZIP 안에서 직접 고친다: `src/patchNotes.ts` 맨 위에 새 항목(버전 +0.01, 날짜, 제목, 사용자가 읽을 쉬운 문장 3~7개), `기획서.md`의 머리말 상태 줄(게임 버전)과 1-1장 '지금 게임 한눈에'의 해당 항목, 바뀐 시스템이면 `참고/코드_참고서.md`의 해당 장·19장 표, 이 문서의 6.2 표. 기획서에는 버전별 변경 기록을 쓰지 않는다(패치노트에만). (`README.md`는 고치지 않는다) 숫자 비밀(훈련 스킬 수치)은 패치노트에 쓰지 않는다.
- `기획서.md`의 **기존 문장은 사용자가 정한 내용**이다. 이번 일과 관련 있는 부분만 고치고, 사용자가 정한 규칙(판정 5등급·키 배치 등)을 바꾸는 기획 변경은 먼저 사용자에게 묻는다.
- `handoff/neon-NNN.md` 보고서(12장)는 그대로 필수다. 문서에 반영한 내용도 보고서에 적는다.
- 기획서 문서 태그 관례: `[확정]` 사용자가 정함 / `[제안]` Claude 제안(시작값) / `[구현]` 코드에 있음. 수치는 모두 "시작값"이고 플레이로 조정한다.

### 3.4 서버·보안 (사용자만 할 수 있는 것)

- **`firestore.rules`를 고쳐도 서버에는 반영되지 않는다.** Firebase 콘솔 → Firestore → 규칙에 **사용자가 직접 붙여 넣고 게시**해야 한다. 규칙이 필요한 변경(새 컬렉션·새 필드)을 했으면 보고서에 "사용자에게: 규칙 게시 필요"라고 크게 적는다.
- `src/online/config.ts`의 Firebase 웹 설정(apiKey 등)은 **웹에 공개되는 값이라 정상이다**(보안은 규칙이 담당). **그 외의 비밀 값(서비스 계정 키, 토큰, 비밀번호, `.env`)은 절대 커밋하지 않는다.** 새로 만들지도 않는다.
- 새 외부 라이브러리·CDN·광고 SDK·분석 도구는 **사용자 허락 없이 추가하지 않는다.** (의존성은 지금 `firebase` 하나뿐이다.)
- 사용자 데이터(프로필·채팅)를 외부로 보내는 코드를 만들지 않는다.
- 지금은 **서버 검증이 없다**(클라이언트가 자기 프로필을 고칠 수 있음). 이건 알려진 한계이고 정식 서비스 전에 Cloud Functions로 옮길 계획이다. 이 한계를 "고치려고" 규칙·구조를 임의로 바꾸지 않는다.

---

## 4. 코드 규칙 (어기면 게임이 깨지는 것)

### 4.1 `src/sim`은 순수 시뮬레이션이다

- `src/sim` 안에서는 **DOM, `Math.random`, `Date`, `Math.exp`, `Math.pow`를 쓰지 않는다.** 같은 시드와 같은 입력이면 같은 결과가 나와야 한다(서버 검증·리플레이·파티 동기화의 전제).
- 난수는 `state.rng`(전투·페이즈), `state.lootRng`(드랍), 던전 채우기 전용 rng를 **용도별로** 쓴다. **기존 난수 호출의 순서와 횟수를 바꾸지 않는다**(바꾸면 같은 시드의 던전·드랍이 달라진다). 새 난수가 필요하면 기존 흐름 끝에 더하거나 별도 rng를 만든다.
- 시간은 **고정 틱**이다: `TICK_MS = 100`, 쿨타임·지속시간은 **정수 틱**으로 센다. 행동 게이지는 `GAUGE_MAX = 1000`.
- sim은 화면을 모른다. 화면에 보일 일은 `state.events`에 이벤트로 남기고(`log(...)`), `main.ts`가 소비해서 토스트·진동·효과로 보여 준다.

### 4.2 `GameState`와 파티 동기화

- 파티에서는 방장이 sim을 돌리고 파티원은 "보이는 판"을 받아서 덮어쓴다(`src/net/sync.ts`). `GameState`의 필드는 **`SKIP`에 없으면 자동으로 동기화된다.** `monsters`·`containers`·`rooms`는 원소별 비교(`LISTS`), `tiles`·`roomOf`·`explored`·`collapsed`는 칸별 비교(`ARRS`)다.
- 새 `GameState` 필드를 만들면: ① `types.ts` 타입 ② `createGame`(`sim.ts`) 초기값 ③ 크거나 파티원이 볼 필요 없으면 `SKIP`, 큰 **배열·목록**이면 `LISTS`/`ARRS` 등록 여부를 확인한다. 큰 값을 매 틱 바꾸면 파티 통신이 느려진다.
- 새 `Cmd`(입력 명령)를 만들면 `sim.ts`의 처리뿐 아니라 **`party.ts`(영웅 여러 명 처리)와 `main.ts`(입력)** 도 같이 본다.
- 파티원이 방장에게 보내는 `join` 메시지(`net/sync.ts`)는 **방장이 검증해서 받는다**(`cleanLoadout`·`cleanClassSkills`·`cleanCamp` 등). 클라이언트가 보낸 값은 믿지 말고 범위를 자른다.

### 4.3 저장 데이터(프로필) 호환

- 프로필은 `localStorage`(`dungeonturn.profile.v1`, 백업 `dungeonturn.profile.backup`)와, 로그인하면 Firestore `users/{uid}`에 **통째로** 저장된다. **저장 키 이름과 `version: 3`은 바꾸지 않는다.**
- `Profile`에 필드를 더하면: ① `profile.ts`의 타입 ② `emptyProfile()` 기본값 ③ **`loadProfile`의 검증 코드**(없는 필드·이상한 값이면 기본값으로)를 모두 고친다. 예전 저장본을 불러와도 깨지지 않아야 한다.
- 아이템은 `cleanItem`을 거쳐 읽는다. 아이템 모양(`Item`)을 바꾸면 여기와 `inventory.ts`의 칸 계산도 확인한다.
- 사용자의 실제 저장본이 날아가면 큰일이다. **저장·로드 코드를 건드릴 때는 가장 보수적으로** 하고, 보고서에 적는다.
- **서버 `users/{uid}`는 `online.ts`의 `flush`·`profileTx`(안에서 `readProfile` → `writeProfile`)로만 쓴다 (v0.94~).** 서버 기록에 수정 번호(`rev`)와 쓴 화면 표시(`writer`)를 붙여, 다른 기기·탭이 바꾼 뒤에는 이 화면이 더 쓰지 않는다(덮어쓰기·물건 복사 방지). `setDoc(userRef …)`로 바로 쓰면 번호가 어긋나 모두가 '다른 곳에서 바뀜'으로 멈춘다. 프로필을 바꾸는 새 서버 작업(새 거래 등)은 `profileTx`로 감싼다.
- 기기 저장(localStorage) 실패는 삼키지 않는다: 게임 진행을 저장하는 곳은 실패 시 `reportSaveFail(e)`를 부른다 (v0.94~, 한 번 알림 창).

### 4.4 번들 크기와 Firebase

- **메인 번들(`dist/assets/index-*.js`, v0.94 기준 약 990kB · gzip 337kB — 휴대폰 첫 로딩이 느려지는 크기다)에 Firebase를 넣지 않는다.** Firebase는 `src/online/` 안에서만 import하고, `main.ts`는 `import('./online/online')`로 **첫 화면이 뜬 뒤** 동적으로 불러온다. `npm run build` 후 메인 번들에 `initializeApp`이 없어야 한다.
- 이미지·폰트·라이브러리를 새로 넣으면 번들이 커진다. 큰 에셋은 먼저 사용자에게 알린다. **처음 화면에 필요 없는 큰 모듈(패치노트 전문·튜토리얼·관리자 화면 등)은 `import()`로 나중에 불러오는 쪽을 먼저 생각한다.** 보고서에 빌드 후 메인 번들 크기를 적는다.

### 4.5 화면(Canvas) 규칙

- 화면은 **그리기 함수(`drawXxx`)와 눌림 판정 함수(`hitXxx`)가 같은 배치 함수(`xxxLayout`)를 공유**한다. 버튼 위치를 바꾸면 **그리기와 판정을 같은 배치 함수에서 함께** 바꾼다. 한쪽만 고치면 "보이는 곳과 눌리는 곳이 다른" 버그가 생긴다.
- 모든 화면은 **PC와 모바일 가로 두 가지 배치**에서 확인한다. `UI.compact`(모바일)일 때 글자·버튼 크기가 다르다. 터치 버튼은 손가락이 닿는 크기를 지킨다.
- 공통 위젯과 색은 `src/render/theme.ts`(`panel`, `button`, `chip`, `tabs`, `meter`, `txt`, `fit`, 색 `T`)를 쓴다. 새 화면을 만들 때 임의로 색·테두리를 다시 만들지 말고 이걸 쓴다(다크 판타지 톤 통일).
- 글자가 칸을 넘치지 않게 `fit(ctx, 글, 너비, 크기)`로 자른다. 모바일에서 긴 글이 잘리는 일이 잦다.
- **여러 줄(아이템 옵션 등)은 고정 간격으로 그리지 말고 `drawLineBlock`(theme.ts)을 쓴다.** 줄이 많으면 여러 열·작은 글자로 자동 배치한다 (v0.23 QA의 '글 겹침' 원인이었다). 색이 다른 조각 한 줄은 `richText`.
- **글자 크기는 `fontPx()`가 정한다**(layout.ts): 옵션 '글자 크기' 배율(`UI.fontScale`)과 PC 작은 글씨 보정이 여기서 들어간다. `ctx.font`를 직접 쓸 때도 `fontPx()`/`font()`를 거친다(그래야 옵션이 먹는다). 글자가 커져도 넘치지 않게 `fit`·`drawLineBlock`을 쓴다.
- **회색 글씨는 `T.textDim`·`T.textFaint`만** 쓴다(QA 3차에 밝게 바꿈). 새 회색을 만들지 않는다. 숫자·값은 밝은 `T.text`, 이름표는 `T.textDim`.
- **줄을 늘리기보다 옆으로 나열한다** (QA 3차 9-2: "줄바꿈 말고 UI 안에서 옆쪽에도"). 능력치 창(`render/inventory.ts drawStats`)처럼 칸으로 나눈다.
- `shadowBlur`는 쓰지 않는다(모바일 성능).
- 판정 시각 신호는 소리 없이도 보이게 한다(접근성 원칙).
- **이모지·장식 기호 전면 금지 (v0.85~, 2026-12-18부터 문서·보고서·커밋 메시지까지, 4.10):** `src/` 코드(UI 문구·토스트·피드·버튼·패치노트·주석 포함)에 유니코드 이모지 및 딩뱃 장식 기호(`U+1F000~U+1FAFF`, `U+2600~U+27BF`)를 넣지 않는다. 아이콘이 필요하면 `public/assets/ui/*.webp` 손그림 아이콘을 사용하고, 텍스트 구분에는 한국어 라벨 또는 단색 기호(`◆`·`◈`·`◎`·`×`·`⇄`·`·`)만 쓴다. `scripts/check-diff.mjs`가 자동 차단한다.

- **오류를 조용히 삼키지 않는다 (v0.91~).** `try { … } catch {}`로 게임 로직 오류를 숨기지 않는다. 프레임 루프 오류는 `crashGuard.ts`가 잡아 기록·알림하고 루프를 이어 가므로, 각 화면 코드에서 따로 감쌀 필요가 없다. 예외: 브라우저 기능이 없을 수 있는 곳(localStorage·클립보드·전체화면·포인터 캡처)과 네트워크 호출의 실패 처리.
- `frame()`은 `frameBody()`를 감싸는 껍데기다. **`frameBody()` 안에서 `requestAnimationFrame`을 부르지 않는다**(껍데기가 항상 한 번만 예약한다).
- **마법사 스킬 (v0.95~):** 버튼에 나가는 직업 스킬은 `classSkills[0]`을 바로 쓰지 말고 `equippedClassSkill(h, 0|1)`로 얻는다(마법사는 스크롤북에서 고른 주문). 해금 레벨은 `classSkillLevel(cls, i)`, 장착 칸 수는 `classSkillSlots(cls)`. 마법사 Q·E는 길게 누르면 스크롤북 휠이므로 다른 기능에 쓰지 않는다.
- **v1.0부터 캐릭터는 모험가뿐이다.** 직업 캐릭터 코드(`profile.loadouts` · `progress` 등)는 남아 있지만 로비에서 닿지 않는다. 저장 형식을 크게 바꾸거나 전체 초기화가 필요하면 `profile.ts WIPE_GEN`을 올린다(사용자 허락 필수).
- **모험가 (v0.96~):** 모험가 영웅은 `hero.adv`가 있고, `hero.classId`는 **지금 든 무기 계열**(`WEAPON_FAMILY`)이다(스왑하면 바뀜). 그래서 "이 영웅의 직업"을 물을 때 `classId`는 전투 방식일 뿐이다. 직업 전용 특성·제한·직업 경험치를 다룰 때는 `h.adv === undefined`인지 먼저 본다. 이름을 보일 때는 `h.adv?.name ?? CLASSES[classId].name`. 새 무기를 만들면 `WEAPON_FAMILY`에 계열을 넣는다(빠지면 타입 오류). 새 스킬을 만들면 `SKILLS`와 함께 `SKILL_IDS`에도 넣는다(빠지면 쿨타임이 줄지 않는다). 모험가 기초 스킬은 `ADV_BASIC_SKILLS`(v0.97).
- **파티 (v0.94~):** ① 새 `Cmd` 종류나 `ItemId`·`HeroAction`·`Dir`·`EquipSlot`·`Grade` 값을 더하면 `src/net/guestCmd.ts`의 표와 `cleanGuestCmd`에도 넣는다(표가 `Record<타입, true>`라 빠지면 타입 오류가 난다. 안 넣으면 파티원 입력만 버려진다). 방장은 파티원 `cmd`·`dir`을 이 검사 없이 큐에 넣지 않는다. ② 다른 칸을 `loadSlot`한 뒤에는 `try { … } finally { loadSlot(state, 원래 칸) }`으로 반드시 되돌린다(오류 한 번에 방장 화면·조작이 파티원 영웅으로 넘어간 적이 있다). ③ 파티원 연결 끊김 규칙: 내 쪽(오프라인·앱 내리기·통신망 바뀜)이면 사망, 방장 쪽이면 돌려받기 — `main.ts guestLinkLost`. 바꾸려면 사용자에게 먼저 묻는다.
- **화면 갱신은 초당 60번까지다 (v0.93~, `FPS_CAP`).** 고주사율 화면에서는 `frame()`이 일부 프레임을 건너뛴다. 애니메이션·연출은 프레임 수가 아니라 시각(`now`·`realMs`)으로 움직여야 한다(프레임마다 고정량을 더하면 화면 주사율에 따라 속도가 달라진다). 시험할 때 주소에 `?fps=0`(상한 없음)·`?fps=30`.
- 그리기 성능 측정(v0.93, 가짜 캔버스): 탐험 약 0.3ms·호출 660~880회, 전투 약 0.45ms·호출 1,180회로 JS 쪽은 가볍다. 무거운 건 화면 전체 채우기(GPU)다 — 화면 전체를 덮는 그라디언트·반투명 겹치기를 늘리지 않는다.

### 4.6 수치와 데이터

- 밸런스 수치는 **데이터 파일에** 둔다: `src/sim/data.ts`(직업·무기·스킬·몬스터), `stats.ts`(스탯 커브), `items.ts`(아이템·옵션·드랍), `constants.ts`(상수), `perks.ts`(퍽), `src/hideout.ts`·`src/sim/camp.ts`(은신처·훈련). 코드 중간에 매직 넘버를 박지 않는다.
- 게임에 보이는 글자는 한국어다. 용어를 맞춘다: 영웅/직업/퍽/스킬/쿨타임/**무력화**(예전 '체간', 화면에는 쓰지 않는다)/그로기/받아치기/탈출/나이트메어/엘리트/네임드/은신처/창고/안전 주머니/훈련 스킬.
- **사용자 QA로 정해진 화면 글자 규칙** (어기면 QA에서 다시 지적된다):
  - 피해 계수는 **'물리 240%'(붉은색 `DMG_COLOR.phys`) · '마법 …%'(파란색 `DMG_COLOR.magic`)**, 회복은 초록(`HEAL_COLOR`). 계수는 `skillCoefParts()`로 만든다.
  - **훈련 스킬의 정확한 수치는 화면에 쓰지 않는다** ("주는 피해가 늘어난다"처럼만).
  - **난이도 안내에 잠긴 방·이벤트 수를 쓰지 않는다** (들어가서 만나는 기대감).
  - 설명은 쉬운 말로, 짧은 명사 나열("체간 큰 피해")보다 문장("무력화 피해가 크다"). 처음 보는 사람이 알 수 있게 효과를 풀어 쓴다(예: "약화: 상대가 주는 피해 -25%").
- **사용자 QA로 정해진 수치 규칙**:
  - 장비 옵션 최대치: 스탯 1종 +3 · 모든 스탯 +2 · %로 오르는 옵션 15% (`items.ts OPTION_MAX`).
  - 회복은 **물약이 중심**. 스킬·퍽·옵션·이벤트의 회복량을 크게 올리지 않는다.
  - 스탯 기준은 **15**(효과 0). 전사는 모두 15, 다른 직업은 합 105 안에서 특색.
  - **판정 5등급**: Perfect 피해 0(+반격) · Great -70% · Good -40% · Bad -20% · Miss 그대로 (`constants.ts REDUCTION_PCT`). Perfect 창은 좁게. 이름 순서는 Perfect > Great > Good > Bad > Miss (사용자 확인).
  - **스왑 대응은 Miss만 아니면 피해 0** (`SWAP_SUCCESS_PCT`) · **후위 몬스터 피해 50%** (`FOLLOWER_DMG_PCT`).
  - **판금 부위마다 민첩 -1 · 행동 속도 -3%** (`PLATE_AGI_PENALTY`, `PLATE_SPEED_PENALTY_PCT`).
  - **무기에는 '모든 스탯' 옵션이 붙지 않는다.** 대신 '물리 공격력 +1~3'(`atk`). 방어구·장신구는 그대로.
  - **키**: 행동 Q W E F, 무기 스왑 R (탐험·전투 같음), 의뢰 J. 모바일 스왑 판정은 몬스터 옆 큰 버튼.
  - 일반 던전(모바일)만 긋기 방향 실루엣, 나이트메어는 없음.
  - **광고 자리**: 결과 화면 경험치 2배 광고와 로비 위 선물 아이콘은 사용자가 지웠다(거슬림). 광고를 새로 넣을 때는 눈에 띄는 알림·배지를 붙이지 말고 사용자에게 먼저 물어본다.
  - 아이템 설명에 **차지하는 칸 수를 쓰지 않는다.** 보물은 이름 옆 '(보물)'.

### 4.7 이미지 에셋

- 코드에서 import하지 않고 URL(`public/assets/...`)로 불러온다. **주소는 반드시 `assetUrl('폴더/이름.webp')`(`src/render/assetUrl.ts`)로 만든다** (v0.92~). 파일 내용이 바뀔 때만 주소 번호가 바뀌어, 배포해도 그대로인 그림은 다시 받지 않는다. `?v=${__BUILD_ID__}`를 직접 붙이지 않는다.
- 시작할 때 미리 받는 그림은 `main.ts` 끝의 preload 묶음에서 정한다: 로비에 보이는 것은 바로, 던전 전용 큰 그림은 `preloadDungeonAssets()`로 늦게(던전에 들어가면 바로). 파일이 없거나 못 읽으면 각 로더가 도형·도트로 대신 그린다(`render/*Images.ts`·`*Icons.ts`).
- **폴더별 규격 (v0.90 실제 파일 기준).** 모두 WebP(품질 약 85), 파일당 80KB 이하.

| 폴더 | 크기 | 배경 | 내용 |
| --- | --- | --- | --- |
| `monsters/<MonsterKind>[_attack\|_dead].webp` | 512×512 | 투명 | 정면 전신 한 마리, 가로 가운데, 발바닥이 아래에서 약 4%, 가장자리 여백 약 6% |
| `items/<itemKey>.webp` | 가로 128 × 세로 128·256·384·512 (가방 칸 비율) | 투명 | 아이템 하나 |
| `ui/<key>.webp` | 128×128 | 투명 | UI 아이콘 |
| `perks/<perkId>.webp`·`skills/<skillId>.webp` | 128×128 | 불투명(테두리 포함 카드) | 퍽·스킬 아이콘 |
| `portraits/<key>.webp` | 512×512 | 불투명 | 직업·NPC 초상 |
| `dungeon`·`castle`·`inferno/<key>.webp` | 128×128 | 불투명(타일) | 맵 타일. 이어 붙여도 경계가 안 보여야 한다 |
| `bg/theme_<theme>.webp` | 1280×720 (작은 판 640×360) | 불투명 | 테마 배경·일러스트 |

- 이름은 코드의 id와 글자 하나까지 같게(`src/sim/data.ts`의 `MonsterKind`, 아이템 키, 퍽·스킬 id).
- 화풍은 neon-002 보고서의 **공통 프롬프트 접두 문구**를 그대로 쓴다(다크 판타지 손그림).
- **글자·로고·서명·워터마크 금지. AI 생성 표시(제미나이 로고 같은 네 갈래 반짝이 등)도 남기면 안 된다.** 투명 배경 그림은 몸과 떨어진 작은 조각(반짝이·얼룩·잔여 배경)이 없어야 하고(일부러 그린 불꽃·뼛조각은 괜찮다), 마젠타 잔여 0, 네 모서리 투명.
- 보고서에 이미지마다 크기·용량·"떨어진 조각 없음"을 적는다.
- 이미지는 바이너리라 UTF-8·LF 규칙의 예외. zip 안에 같은 경로로 넣는다.

### 4.8 "새 것을 추가할 때" 같이 고칠 곳

가장 확실한 방법은 **같은 종류의 기존 항목 하나를 `grep`으로 찾아서 나오는 모든 위치를 따라가는 것**이다 (예: 새 무기를 만들 때 `falchion`을 검색). 대략의 지도는 다음과 같다.

| 추가하는 것 | 보통 고치는 곳 |
| --- | --- |
| 무기·방어구·장신구·잡템 | `items.ts`(베이스·드랍 풀·옵션 풀), `data.ts`(무기 수치·직업 사용 가능 목록), `merchants.ts`(상인 품목), `render/inventory.ts`(표시) |
| 몬스터 | `data.ts`(수치), `monsters.ts`, `populate.ts`(배치), `items.ts`(`monsterLoot`) |
| 직업 스킬 | `data.ts`(`SkillId`·`SKILLS`·`CLASS_SKILLS`·`skillCoef`), 특수 효과면 `combat.ts`(`useHeroSkill`·`skillAfter`) |
| 퍽 | `perks.ts`(`PerkMods`·`CLASS_PERKS`), 발동은 `combat.ts`/`inventory.ts`(`recomputeHero`). 모험가 서적 대상에 자동으로 들어간다(`sim/books.ts`) |
| 새 직업 | `data.ts`(`ClassId`·`CLASSES`·`PLAYABLE_CLASSES`), `perks.ts`, 스킬·무기·투척품, `render/lobby.ts`·`portrait.ts` |
| 던전 이벤트 | `sites.ts`, `populate.ts`, `render/sitePrompt.ts` |
| 로비 탭 | `render/lobby.ts`(`LobbyTab`·`LOBBY_TABS`·`TAB_TITLE`·홈 카드), `main.ts`(클릭·그리기·키보드 `1~6`) |
| 프로필 필드 | `profile.ts`(타입·기본값·로드 검증), 4.3 참고 |
| `GameState` 필드 | `types.ts`, `sim.ts`(`createGame`), `net/sync.ts`(4.2 참고) |
| `Cmd`·`EventType` | `types.ts`, `sim.ts`, `party.ts`, `main.ts` |

---

### 4.9 Claude의 리소스 요청서 처리

Claude가 코드를 짜다가 그림이 필요하면, 사용자가 아래 형식의 **리소스 요청서**를 너에게 전한다. 요청서가 오면:

1. **그 사이클은 리소스만** 만든다(요청서에 "코드도"라고 적혀 있지 않으면 코드는 건드리지 않는다). 사이클 번호·BASE·ZIP·`handoff` 형식은 평소와 같다.
2. 요청서의 **경로·파일 이름·크기·배경·개수**를 글자 하나까지 그대로 따른다. 규격이 4.7 표와 다르면 요청서를 따른다.
3. 버전·패치노트는 리소스만 넣은 사이클이면 올리지 않는다(보고서에 "리소스 사이클"이라고 적는다). 화면에 바로 보이게 되면 올린다.
4. 보고서에 이미지마다 `경로 · 가로×세로 · 용량 · 떨어진 조각 없음 · 모서리 투명 여부`를 적는다. 만들지 못한 것은 이유와 함께 적는다.

요청서 형식 (Claude가 쓴다):

```
[리소스 요청서] claude-NNN용 — <무엇에 쓰는지 한 줄>
- 개수: N개
- 경로: public/assets/<폴더>/<이름>.webp   (이름 목록: a, b, c …)
- 크기·배경: 128×128 투명 / WebP 품질 85 / 80KB 이하
- 화풍: 공통 프롬프트 접두 문구 + <추가 지시>
- 각 그림 설명: a = … / b = … / c = …
- 금지: 글자·워터마크·떨어진 조각·마젠타 잔여
- 코드 연결: Claude가 한다 (너는 파일만)
```

### 4.10 이모지 금지 (자동 점검)

- 금지 범위: `U+1F000~U+1FAFF`(그림 문자), `U+2600~U+27BF`(별·칼·톱니바퀴 같은 장식 기호 포함), 시계·모래시계·재생 버튼류(`U+231A~231B`, `U+23E9~23F3`, `U+23F8~23FA`), `U+2B05~2B07`·`U+2B1B~2B1C`·`U+2B50`·`U+2B55`, 이모지 변형 선택자 `U+FE0F`.
- 대상: 저장소의 **모든 텍스트 파일**(코드·문서·보고서). 새로 만들거나 고친 파일에 하나라도 있으면 `scripts/check-diff.mjs`가 실패시킨다.
- 허용: 화살표(`→ ← ↔`), 도형(`▶ ◆ ● ■ ▲ ○`), 상자 선(`─ │ └`), 한글·영문 글자.

## 5. 코드 지도

> 파일마다의 자세한 설명·데이터 흐름·수치 위치·추가 레시피는 **`참고/코드_참고서.md`** 에 있다. 아래는 한눈 요약.

```
src/
  main.ts            입력·고정 틱 루프(100ms)·모든 화면 연결·로비 동작 (가장 큼, 충돌 주의)
  profile.ts         저장 데이터(창고·장비·골드·직업 진행·광고·은신처) 로드/저장
  hideout.ts         은신처 시설 정의·비용·약초밭·훈련 보너스 계산 (v0.18)
  merchants.ts       상인 3명·우호도·의뢰
  duel.ts            투기장 1:1 (v7.2): 동시에 고르고 한꺼번에 부딪힌다 · duelAi.ts 검투사의 버릇
  ads.ts             보상형 광고 (지금은 5초 테스트 창)
  patchNotes.ts      패치노트 (맨 위 항목 = 게임 버전). 순수 데이터만(import 금지): vite.config.ts가 맨 위 항목만 첫 화면에 넣고(__PATCH_LATEST__), 전문은 소식 창을 열 때 import()로 불러온다. 개발 서버에서는 맨 위 항목을 바꾸면 서버를 다시 켜야 반영된다
  crashGuard.ts      전역 오류 보호: 프레임 오류를 잡아 루프를 이어 가고, 계속되면 오류 화면 (v0.91). 시작 전 실패는 index.html의 #bootfail
  sim/               (핵심) 순수 시뮬레이션 (4.1 규칙)
    sim.ts           탐험 진행·조우·로비 명령·createGame/enterDungeon·방/문
    combat.ts        피해 계산 (스킬·디버프·퍽 발동·사망) · turn.ts 턴 진행
    phases.ts        4페이즈 붕괴·탈출구·탈출 충전·추격자
    populate.ts      입장 시 던전 채우기 (몬스터 등급·보스·네임드·상자·미믹·잠긴 방·이벤트)
    dungeon.ts       맵 생성 (방·복도) / world.ts 몬스터 이동 / vision.ts 안개 시야
    data.ts          직업·무기·스킬·몬스터 수치 (밸런스는 여기서)
    stats.ts         스탯 커브·파생 능력치·스탯 설명 / monsters.ts 몬스터 정의·등급 배율
    items.ts         아이템 베이스·등급·랜덤 옵션·드랍 / inventory.ts 칸 인벤토리·장비·컨테이너
    perks.ts         직업별 퍽 10개·레벨·경험치 / sites.ts 이벤트 선택지
    camp.ts          훈련 스킬 6종·은신처 보너스 타입 / party.ts 파티 판 (영웅 2명의 차례·쓰러짐·함께 내려가기) / heroes.ts 칸 불러오기·저장 (v6.0)
    shapes.ts        스킬과 무기의 모양 표, 맞는 칸 계산 (v6.1 · v6.2)
    deeds.ts         한 판에서 한 일 세기 (`deed`·`deedAll`, 도감과 업적의 재료) (v6.4)
    squads.ts        일반 던전의 짜인 무리와 정예 특성 / tactics.ts 함께 싸우는 행동 (v6.6)
    bossStage.ts     보스 세 단계 규칙: 단계별 이름·도움말, 단계마다 바뀌는 바닥과 큰 기술 (v6.3)
    constants.ts     상수 / rng.ts 시드 난수 / types.ts 모든 타입 / util.ts
  render/            Canvas 렌더러 (theme.ts가 공통 위젯)
    render.ts 위에서 본 화면·결과 화면 / fps.ts · fpsGl.ts · fpsCast.ts 1인칭 화면 / overlays.ts 지도 등
    inventory.ts 가방·루팅·끌어다 놓기 / lobby.ts 로비 홈·직업 탭·상인
    hideout.ts 은신처 탭 / social.ts·trade.ts·news.ts 소셜·거래·확성기 / portrait.ts 얼굴
    codexUi.ts 도감·업적 화면 (v6.4) / faceUi.ts 초상화 창 (v6.5) / bossArt.ts 보스 단계 장면 (v6.3)
    layout.ts 화면 배치 공통(fontPx·글자 크기 배율) / sitePrompt.ts 이벤트 창 / spectate.ts 관전
    quests.ts 의뢰 빠른 보기 (탐험 칩·로비 창, v0.24)
  online/            Firebase (로그인·저장·경매장·거래·친구·채팅·결투·파티 연결) + p2p.ts(WebRTC)
  net/sync.ts        파티 동기화 (바뀐 부분만 전송)
  net/guestCmd.ts    파티원 입력 검사 (방장이 큐에 넣기 전에)
  render/scrollbook.ts 마법사 스크롤북 휠·쿨타임 줄 (v0.95)
  render/statAlloc.ts 모험가 스탯 분배 창 (v0.98)
  render/allyArt.ts  1인칭 화면의 동료 모습: 전용 그림이 없을 때 쓰는 임시 그림 (v6.0)
  render/fpsCast.ts  스킬 1인칭 연출 (폭발 · 번개 · 돌진 · 바닥 설치물) / shapeIcon.ts 스킬이 닿는 칸 그림 (v6.1)
  render/companions.ts 은신처 동료들 (v1.1)
  dispatch.ts        대리 던전 파견 등급·결과 (v1.1)
  adventurer.ts      모험가 저장 (3칸·스탯 배분·해금 퍽/스킬·장비) (v0.96)
  sim/books.ts       모험가 퍽·스킬 서적 (드랍 가중치·읽기) (v0.96)
  ui/                HTML 입력 창 (prompt.ts, chatInput.ts)
public/              아이콘·manifest      참고/   참고용 화면 이미지(전투·탐험)
firestore.rules      Firestore 보안 규칙 (콘솔에 직접 게시)
.github/workflows/deploy.yml   main 푸시 시 GitHub Pages 배포
```

---

## 6. 현재 진행 상황 (6.2 표는 v0.90까지, 6.1은 v0.24 요약)

### 6.1 만들어진 것 (요약, 자세한 건 `기획서.md` 10장·게임 안 패치노트)

- **탐험**: 행동 게이지 이동(0.45초/칸), 달리기(스테미너), 안개 시야, 지도, 던전 96×64·방 22개, **4페이즈 붕괴**(4분 30초·4분·3분 15초·2분 30초), 페이즈별 랜덤 탈출구 + 고정 탈출구, 탈출 충전 15초, 소음·추격자.
- **던전 콘텐츠(v0.14~)**: 난이도 **일반 / 나이트메어**(입장비 200G, v0.23에 강화), 몬스터 등급(일반·엘리트·나이트메어), 몬스터 10종 + 보스방 2종 + 네임드 4종(일러스트 19종), 미믹, 숨겨진 상자(모든 방 정리 시), 잠긴 방과 녹슨 열쇠, **이벤트 선택지 12종**(스탯 조건·확률). 조우는 **바로 옆 칸**(v0.23).
- **전투**: 직접 행동 선택, 스킬체크 4유형(받아치기·다단·범위·후위 지원)과 **판정 5단계·리듬 노트 UI(v0.24)**, 무력화(체간)·그로기, 무리 전투(칸 체력·선두 교체·증원), 스왑·물약·투척·후퇴(재정비 20초), **디버프 4종**(출혈·독·둔화·약화).
- **직업**: 전사·바바리안·도적(레인저는 거리·선공권 규칙 정리 전까지 임시 제외, 코드는 남김). 직업별 **레벨 1~20**, **퍽 10개**(전부 발동형 특수 효과)·퍽 칸 4칸(레벨로 해금). **직업 스킬 5개씩, 2개 장착(v0.18)**, 스킬 계수·예상 피해 표시. 훈련 스킬 6종(모든 직업 공통).
- **아이템**: 무기·방어구·장신구·보물·재료, 등급 5단계(커먼~네임드), **장착 장비에만 랜덤 옵션 1~5개**, 칸 인벤토리(회전·끌어다 놓기·자동 합치기), 안전 주머니 3칸, 모험가 배낭, 소모품(물약·손도끼·표창·열쇠)과 재료(철 조각·질긴 가죽·마력 가루).
- **로비**: 홈(가운데 영웅·양옆 카드·큰 입장 버튼·난이도 선택·채팅·공지), 직업·퍽·스킬 탭(스탯 칩 설명), 창고·장비, **은신처(v0.18)**, 상인(우호도·의뢰·광고 입고), 거래(경매장·1:1), 소셜(친구·채팅·결투장·파티), 옵션, 확성기(공지·패치노트), 점검 화면.
- **온라인**: Google 로그인, 프로필 서버 저장, 경매장(수수료 10%·3일), 1:1 거래, 친구·채팅·차단·신고, 결투장 고스트와 엘로, **파티 플레이**(방장 서버·WebRTC·2명·쓰러짐·살리기·관전).
- **수익 모델**: 보상형 광고 **테스트 모드**(상인 새로 들여오기·일일 보상·초상화 열기(v6.5), 둘 다 상인 탭 아래 버튼. 결과 화면 경험치 2배는 v0.24에 삭제). 실제 광고 SDK는 아직 연결 안 함(`src/ads.ts`의 공급자만 바꾸면 됨).

### 6.2 최근 버전 이력

| 버전 | 내용 |
| --- | --- |
| v7.0 | **claude-046 (Claude, 새 몬스터 · 방)**: 새 몬스터 `boneCaller · tunnelWorm · hollowArmor · bloodBat · ashHusk · doomRinger`(역할 `raiser · burrow · riposte · flit · split · doom`, 행동은 `sim/tricks.ts`, 그림이 없으면 `STAND_IN` 색 입힌 그림) · 판단하는 방 `sim/rooms.ts`(`ROOM_KINDS` 여섯, 그림은 `props/room_<이름>.webp`가 있으면 쓴다) |
| v7.1 | **claude-047 (Claude, 다듬기)**: 도감 `HALLS`(층 목표 5 · 판단하는 방 6, 본 기록은 `h:<이름>`, 그림은 `props/`에 있으면 쓴다) · 업적 7 · 첫 안내(`tour · goal · hall · 정예 특성`) · 쉴 때 회복은 `restHeal`(`sim/turn.ts`) · 심연 1층 방의 적 최대 2 |
| v7.2 | **claude-048 (Claude, 투기장)**: 1:1 대결 `sim/duel.ts`(판 두 개를 나란히 두고 상대는 그림자 몬스터 `rival`, 한 차례마다 맞춘다) · 검투사 머리 `sim/duelAi.ts` · 명단과 빌린 장비 `duelists.ts` · 화면 `render/duelUi.ts` · 파티 연결로 겨루기(`dask · dwish · dyes · dstart · dsnap · dcmd · dbye`, `net/sync.ts`) · 상대 모습은 `allies/<직업>_front.webp`를 쓴다 |
| v7.3 | **claude-049 (Claude, 칭호와 투기장 다듬기)**: 칭호는 업적 id로만 주고받는다(`face.w` · `DuelGear.title` · 채팅 문서의 `w`), 글자는 `codex.ts`의 `titleText` · **`firestore.rules` 바뀜(채팅에 `w` 허용, 사용자가 게시)**, 게시 전에는 칭호 없이 보낸다 · 결투 「한 번 더」(`dagain`) · 낮은 레벨 무기 보정 `EARLY_PCT`(`sim/duel.ts`) · 검투사별 `power`(`duelists.ts`) |
| v7.4 | **claude-050 (Claude, 경기장 다섯)**: 경기장 모양과 이름 `sim/arenas.ts`(글자로 적은 7×7, 180도 대칭) · 지형 규칙은 `sim/duel.ts`만 다룬다(`bare`로 던전 지형 규칙을 끄고 `pushTo · harm`으로 밀기와 피해) · 검투사별 `arena`(`duelists.ts`) · 새 그림은 쓰지 않는다 |
| v7.5 | **claude-051 (Claude, 최적화)**: 확성기 창은 보는 곳까지만 줄을 나눈다(`render/news.ts` `linesFor`) · 파티 통신은 `hero`와 `turn`을 안쪽 칸마다 비교한다(`net/sync.ts` `SUBS`, `ViewDelta.o`) · 서 있을 때 벽·바닥은 지난 그림을 다시 쓴다(`render/fps.ts` `drawRays` · `sceneSum`: **바닥 표시나 벽 그림에 새로 움직이는 것을 넣으면 `LIVE_FLAG`에도 넣는다**) · 채팅은 접속 뒤의 말만 듣는다(`online/social.ts` `listenNew`). 규칙 파일과 그림은 그대로 |
| v7.5.1 | **claude-052 (Claude, 그림 반영)**: neon-082(몬스터 6 · 동료 front/back 10)와 neon-083(방 6 · 층 목표 4 · 동료 side/down 10)을 그대로 넣었다. 코드는 바뀌지 않았다. 밀린 그림 요청은 없다 |
| v7.6 | **claude-053 (Claude, 벽과 바닥 해상도)**: 벽 · 바닥 · 천장을 WebGL2로 그린다(`render/fpsGl.ts`: 점마다의 색, `render/fps.ts` `castGl` · `castColumn`: 세로줄마다의 벽 거리). 쓸 수 없는 기기는 예전 `castRays`로 그린다. **바닥 표시나 벽 모습을 바꿀 때는 `castRays`와 `fpsGl.ts`의 그림 규칙을 함께 고친다.** `assets/fps` 그림은 1024px까지 그대로 쓴다 · 시험용 주소 `?gl=0`(예전 방식) `?gl=1`(느린 흉내라도 새 방식) |
| v7.7 | **claude-054 (Claude, 옛 전투 코드 정리)**: 실시간 전투의 화면과 입력을 모두 지웠다(`judge.ts` · `render/`의 `combat · slash · meleeDefense · meleeAttack · rangedDefense · rangerDefense · spellCircle · monsterArt · affix`). 피해 · 퍽 계산은 `sim/combat.ts`에 남아 턴제가 쓴다(`turnFight`) · `state.party`(옛 파티)는 늘 null이고 파티는 `state.squad`다 · 초상화는 처음 보일 때 받는다 · 효과 그림은 `fxSprites.ts`의 `ALL_FX`에 적은 것만 받는다. **안 받는 그림 파일(효과 26장, 보스 자세 12장)은 저장소에 남아 있다** |
| v7.7.1 | **claude-055 (Claude, 그림 반영)**: neon-084(벽 3 · 바닥 6, 1024px)를 그대로 넣었다 · `fpsGl.ts`는 평균 밝기를 줄인 그림에서 잰다. 문 3장과 천장 3장은 512px 그대로다. 밀린 그림 요청은 없다 |
| v7.8 | **claude-056 (Claude, 던전 자리싸움)**: 미는 규칙과 미리 보기는 `sim/shove.ts`(`pushPath` 하나를 규칙과 화면이 함께 쓴다) · 미는 몬스터는 `roles.ts` `SHOVERS`, 예고는 `TurnWind.shove`(돌진은 늘 2칸) · 방에 놓는 구덩이와 화로는 `terrain.ts` · 바닥 표시 14번(밀려날 칸)을 `castRays`와 `fpsGl.ts`에 함께 넣었다 · 지연 보정 옵션 삭제 |
| v7.9 | **claude-057 (Claude, 무기 몸짓과 던전 메뉴)**: 손에 든 무기는 새 파일 `render/fpsArms.ts`가 그린다(몸짓 시간표 `MOVES`, 무기마다 쥐는 법과 차례 `HOLDS`, 스킬마다 몸짓 `SKILL_MOVES`, 닿는 때는 늘 170ms 자리) · 새 무기나 스킬을 더하면 여기에도 한 줄 넣는다 · 손에 든 큰 그림은 `public/assets/held/<아이템 그림 이름>.webp`가 있으면 그것을 쓰고 없으면 아이템 그림을 쓴다 · 던전 메뉴는 `render/dungeonMenu.ts`, 포기하고 나가기는 `sim/combat.ts` `giveUpRun`과 `sim/party.ts` `giveUpMember` |
| v7.9.1 | **claude-058 (Claude, 손 자리와 몬스터 방향)**: 손을 두는 자리는 `fpsArms.ts`의 `ON_PHONE` · `ON_PC`가 정한다 · 몬스터의 모습은 새 파일 `render/monsterViews.ts`가 고른다. `public/assets/monsters/<종류>_side`(오른쪽을 본다) · `_back` · `_attack` · `_hurt` · `_dead`.webp가 있으면 그 그림을, 없으면 앞모습을 돌려서 쓴다. 파일만 넣으면 된다 |
| v8.0 | **claude-059 (Claude, 보스 밀어붙이기)**: 휘청이는 보스를 미는 규칙은 `sim/terrain.ts` `pushable` · `pushBoss` · `kickFar`, 미리 보기는 `shove.ts` `kickPath` · 보스 방에 놓는 것은 `BOSS_PROPS`, 보스가 나를 미는 기술은 `roles.ts` `BOSS_SHOVES`(기술 이름으로 찾는다) · 화면은 `fps.ts`의 `rush`(보스와 시점이 함께 움직인다) · 단계 문턱에 막힌 피해는 `boss.carry`로 이어진다 |
| v8.0.1 | **claude-060 (Claude, 또렷해진 무기)**: `neon-085`의 `public/assets/held/` 21장을 확인하고 넣었다. 1인칭 손에 든 그림은 주무기 · 방패 모두 `render/fps.ts` `heldImage`가 고른다 (`held/<아이콘 이름>.webp`가 있으면 그것, 없으면 `items/`). 잡는 자리는 `render/fpsArms.ts` `HOLDS`의 `at`이라, 그림을 바꿀 때는 손잡이 높이를 지킨다. |
| v8.0.2 | **claude-061 (Claude, 가리지 않는 안내)**: 던전 안의 알림은 `render/theme.ts` `drawNotice`가 맨 위 층 · 안개 표시 자리에 한 장씩 그린다(높이 40px, 두 줄까지, 더 길면 장을 넘긴다. 자리는 `main.ts` `noticeArea`). 로비와 창이 열린 화면은 전처럼 `drawToasts`. 처음 만난 것을 알리는 글은 `toast` 대신 `tipToast`를 쓴다. 체력 막대가 있는 보스의 머리 위 글은 `fps.ts`의 `barred`가 막대 아래로 내린다. |
| v8.0.3 | **claude-062 (Claude, 움직이는 던전 몬스터)**: `neon-086`의 던전 몬스터 12종 공격 · 옆 · 뒤 33장을 확인하고 넣었다. 무기를 머리 위로 들어 몸이 작게 그려진 공격 그림은 `render/monsterViews.ts` `GROW`에서 키운다. 손과 무기를 한 장에 그린 동작 그림을 넘기는 틀 `render/fpsClips.ts`도 함께 들어갔다: `public/assets/fp/<이름>/<동작>.webp`(1280×1024)가 있으면 저절로 쓰고, 없으면 `fpsArms.ts`가 예전처럼 그린다. |
| v8.1.0 | **claude-063 (Claude, 무기를 쥔 두 손)**: 합격한 한손검 그림 7장에서 손만 떼어, 이미 있는 `held/` 무기 그림을 원근에 맞춰 쥐여 준 동작 그림을 넣었다 (`public/assets/fp/<이름>/<동작>.webp`, 32종 무기 전부). 되베기 `l1~3`과 내려치기 `o1~3`은 다른 장을 돌려 쓴다(`render/fpsClips.ts` `TURNED`). 두 손 무기(활 · 석궁 · 책)는 `b1~3`, 방패는 `idle/guard/bash`, 상자는 `chest/1~3`, 맨손은 `hand/reach`. 다시 만들기: `python3 scripts/fp/build.py <이름>`. **새 무기는 `held/<이름>.webp`와 `scripts/fp/weap.json` 한 줄만 있으면 되고, 손을 함께 그린 그림은 따로 요청하지 않는다** |
| v8.1.1 | **claude-064 (Claude, 제자리를 맞히는 칼날)**: 한 손 무기는 장마다 옮기는 값을 적지 않고 "쥔 곳 · 날의 기울기 · 크기"로 놓는다 (`render/fpsClips.ts` `Stand`, `SWINGS`). 맞는 순간(170) 날의 가운데가 몬스터 몸통(`fps.ts` `torso`, 상처가 뜨는 곳)을 지나도록 손의 자리를 거꾸로 셈하고, 지나가는 쪽은 상처의 방향(`cutAngle`)과 같다. 궤적도 같은 셈으로 그린다. 동작 그림은 빈 곳을 미리 잘라 저장하고 자리는 `render/fpsSpots.ts`에 적는다(`scripts/fp/build.py`가 만든다: 손으로 고치지 않는다). `HOLD`는 `scripts/fp/poses.json`과 같아야 한다 |
| v8.1.2 | **claude-065 (Claude, 활시위를 당기는 손)**: 활은 통그림 대신 조각을 매 순간 맞춰 그린다(`render/fpsBow.ts`): `fp/<활>/bow`(시위 없는 활), `fp/hand/hold`(활을 쥔 왼손), `hand/pull`과 `hand/palm`(시위를 건 오른손), `hand/arrow`(옆에서 본 화살). 화살이 타격 지점을 가리키도록 활의 자리를 거꾸로 셈한다. 조각은 `scripts/fp/archer.py`가 만들고 자리는 쥔 곳에서 잰다. 활에 걸리는 때는 `fps.ts` `BOW_LAG`. `setMuzzle`은 화면 비율(0~1)을 받는다. **활 · 화살 · 손 그림은 따로 요청하지 않는다** |
| v8.1.3 | **claude-066 (제미나이 그림 + Claude 연결, 새로 그린 활)**: 손과 활을 함께 그린 여섯 칸 한 장(`scripts/fp/sheets/longbow.webp`, 초록 배경)을 `scripts/fp/bowsheet.py`가 잘라 `public/assets/fp/longbow/a1~a6.webp`로 만든다. a1 들기 · a2 화살 걸기 · a3 반 당기기 · a4 다 당기기 · a5 쏜 직후 · a6 막기. 넘기는 코드는 `render/fpsBow.ts` `drawBowSheet`. 곡궁도 같다(`sheets/recurveBow.webp`). 단궁은 곡궁, 적월의 장궁은 장궁 그림을 쓴다. **새 활은 같은 칸 배치로 한 장만 받아** `sheets/<이름>.webp`에 두고 `python3 scripts/fp/build.py <이름>`을 돌린다. v8.1.2의 조각 맞춤 활(`hand/hold · pull · palm · arrow`)은 지웠다. 자세 밑그림은 `scripts/fp/guide/bow.js` |
| v8.1.4 | **claude-067 (제미나이 그림 + Claude 연결, 손으로 감는 석궁)**: 여섯 칸 한 장(`scripts/fp/sheets/crossbow.webp`)을 `bowsheet.py`가 잘라 `public/assets/fp/crossbow/a1~a6.webp`로 만든다. a1 들기 · a2 겨누기 · a3 쏜 직후(빈 석궁) · a4 크랭크 감기 · a5 볼트 얹기 · a6 막기. 넘기는 코드는 `render/fpsBow.ts` `drawXbowSheet`, 장전 동작은 `loading`. 자세 밑그림은 `scripts/fp/guide/xbow.js`(3D 손은 `guide/kit.js` 공통). 예전 `b1~3`과 `xbow.py`는 지웠다. 이제 `b1~3`은 책만 쓴다 |
| v8.1.5 | **claude-068 (제미나이 그림 + Claude 연결, 펼쳐 든 마법책)**: 여섯 칸 한 장(`scripts/fp/sheets/grimoire.webp`)을 `bowsheet.py`가 잘라 `public/assets/fp/grimoire/a1~a6.webp`로 만든다. a1 들기 · a2 책장 넘기기 · a3 기운 모으기 · a4 손바닥으로 쏘기 · a5 들어 올리기(`lift` 주문) · a6 막기. 넘기는 코드는 `render/fpsBook.ts`. **그림에는 빛을 넣지 않는다**: 책마다 다른 빛깔(`glowOf`)은 코드가 그린다. 칸 끝에서 잘린 팔은 `reach`(뻗은 방향으로 잇기)와 `sleeve`(a5 소매 옮겨 붙이기)가 잇는다. 밑그림은 `scripts/fp/guide/book.js`. 예전 `b1~3`, `drawBoth`, `book.py`는 지웠다. 비전 · 고대 · 진홍빛 마도서가 같은 그림을 쓴다 |
| v8.1.6 | **claude-069 (안내 글의 조사)**: `src/sim/josa.ts`에 `josa(낱말, 받침 있을 때, 없을 때)`와 `fixJosa(글)`를 모았다(예전에는 `turn.ts`와 `sim.ts`에 따로 있었다). 닫는 괄호와 따옴표, 숫자, 영문 이름, ㄹ 받침 뒤의 「로」까지 처리한다. `toast` · `askConfirm` · `askText` · `askChoice` · `showNotice` · 던전 기록은 저절로 `fixJosa`를 거치므로 **글을 쓸 때는 `을(를)` · `이(가)` · `은(는)` · `과(와)` · `(으)로`라고만 적으면 된다**. 캔버스에 바로 그리는 글만 직접 감싼다 |
| v10.3.0 | **claude-093 (깊은 악몽과 파티 보스 수치)**: 단계마다 오르는 피해는 던전마다 다르다(`deep.ts` `STEP_DMG` · `LAST_DMG`, 미궁 3% · 15%, 성과 심연 2% · 10%). 쫓는 자는 `HUNT_FLOOR`(2층)부터, 늘 정예 등급. 파티의 보스는 체력 `heroes.ts` `SQUAD_BOSS_HP`(+120), 피해 `floors.ts` `SQUAD_BOSS_DMG`(130, 레벨 12까지 조금씩). 새 그림 없음 |
| v10.2.0 | **claude-092 (파티 난이도)**: 파티의 적 수는 `heroes.ts` `matesOf`(1층은 `RunInfo.mates`)와 `populate.ts`의 `extra`, 체력은 `squadHpPct(state, boss)`(적 150 · 보스 160). 깊은 악몽은 파티도 간다: 방장의 단계는 `HostMsg` `diff` · `prep`의 `deep`으로 알리고, 파티원이 받아들인 단계는 `main.ts` `readyDeep`. 못 연 단계를 함께 해내면 `deepAfter`가 한 단계만 올린다. 혼자 하는 던전은 그대로. 새 그림 없음 |
| v10.1.0 | **claude-091 (깊은 악몽)**: 규칙과 수치는 모두 `sim/deep.ts`(`DEEP_RULES` 열 가지 · `deepOf` 지금 단계 · `deepRule(state, n)` n단계 규칙이 걸렸나 · 입장비 `deepFee` · 보상 `deepGainPct` `deepLoot` `deepRelic` `deepPrize`). 단계는 `RunInfo.deep`, 3층 보스를 쓰러뜨린 표시는 `RunInfo.throne`. 열린 단계는 `records.d.deep_<던전>`에 적는다(1 = 1단계 열림, n+1 = n단계 해냄). 쫓는 자는 `Monster.huntAt`과 `stealth.ts` `hunt`, 다시 일어나는 보스는 `combat.ts` `bossRises`. 출정 창의 칸은 `sortieModal.ts` `drawDeep`. 파티 출정에는 걸리지 않는다. 새 그림 없음 |
| v10.0.0 | **claude-090 (마스터리 그물망)**: 표와 규칙은 모두 `sim/mastery.ts`(길 `WAYS` · 작은 칸 `SMALL` · 핵심 칸 `KEYS` · 이음 `LINKS` · 찍기 `invest` · 검사 `cleanMastery`). 힘은 0.1% 단위 정수. 저장은 `AdventurerSave.mastery`, 판 안에서는 `hero.mast`(`recomputeHero`가 지금 든 무기에 맞춰 만든다)와 `hero.mk`(이 판의 기억). 피해는 `combat.ts` `masteryDamage` · `masteryTaken`. 레벨은 `levelOf`가 500까지 세고, 스탯 포인트와 비용은 30에서 멈춘다. 창은 `render/masteryUi.ts`, 이음은 `main.ts` `onMasteryHit`. 투기장(`duel.ts`)은 마스터리를 뗀다 |
| v9.9.0 | **claude-089 (저마다 다른 이빨)**: 추가 기술은 모두 `sim/moves.ts`의 `MOVES` 표에 있다(일반 몬스터 하나, 보스 둘). 모양은 칸 묶음의 목록이고 차례대로 한 턴씩 떨어진다. 고르기는 `moveTurn`(일반, 레벨에 따라 `MOVE_CHANCE`)과 `bossMove`(단계 · `every` · `at`), 떨어진 뒤의 일은 `moveLanded`, 주문은 `endChant` · `breakChant`, 나를 따라다니는 표식은 `followWinds`. 새 바닥 표시는 15 독 웅덩이 · 16 표식(`fps.ts`, `fpsGl.ts`). 처음 두 번의 안내는 `main.ts` `terrainTips`, 도감은 `movesOf`. 동시에 예고하는 수는 `windCount`(몬스터 수)로 센다 |
| v9.8.0 | **claude-088 (어둠이 짙어진다)**: 어둠은 `render/fpsMood.ts`(안개와 등불 `lampFloor`·`lampWall`·`lampBody`), 눈빛은 `render/eyes.ts`(몬스터마다 눈 자리 표), 꺼진 벽 횃불은 `sim/torch.ts` `dimTorches`. 적의 세기는 `sim/floors.ts` `THEME_FOE`(던전마다)와 `grownPct`(레벨 12까지 조금씩), 첫 두 출정은 `RunInfo.ease`. 활과 마법은 `sim/reach.ts` `MELEE_PCT`·`DARK_SHOT_PCT`·`FRAIL_PCT`. 스킬은 네 칸(`data.ts` `SKILL_SLOTS`, 단추는 `layout.ts` `TurnButtons.skills`), 주문 고르기(`scrollbook.ts`)는 없앴다. 설명 판과 퍽 무기 이름표는 `render/loadoutTip.ts` 하나로 로비와 던전이 같이 쓴다(누르고 있는 동안은 `main.ts` `tipHold`·`aimHold`). 장비 옵션 `extract`·`potion`은 더 나오지 않고 `items.ts` `swapGone`이 바꾼다 |
| v9.7.0 | **claude-087 (첫 출정)**: 위쪽 표시의 남은 턴은 `phases.ts` `ticksToExit`가 센다(0: 아는 탈출구가 열림, -1: 더 안 열림, 숨은 고정 탈출구는 본 뒤에만). 화면 글에는 「페이즈」를 쓰지 않고 「안개 N단계」나 턴으로 적는다. 튜토리얼 「피하기」는 `state.trainingDodge`가 켜진 동안 `canStepOut`인 공격만 한다. 처음 두 판(`main.ts` `gentleRun`)은 `GENTLE_MUTATORS`와 쉬운 임무만 나온다. 계열별 시작 장비는 `adventurer.ts` `ADV_STARTER_EXTRA`, 보급은 빈 자리에만 입힌다(`grantStarterSupplies`). 로비 가이드의 단계는 `tutorial.ts` `lobbyGuideStep`이 실제 상태를 보고 정하고, 앞으로 단추는 `guideNext`가 그 일을 바로 한다. |
| v9.6.1 | **claude-086 (겹친 시체와 화로)**: 한 칸에 컨테이너가 여럿이면 `accessibleContainer`가 꺼낼 것이 남은 것부터 고른다. 시체끼리는 `layBody`가 하나로 모으고(`bodies`), 상자 위의 시체나 짐은 열 때 `gatherHere`가 모은다. 계단 · 유적 · 목표 · 유물 위의 시체는 `bodySpot`이 옆 칸으로 옮긴다. 새 물건을 바닥에 놓을 때 `newContainer`로 `corpse`를 직접 만들지 말고 `layBody`를 쓴다. 화로 크기는 `fps.ts` `BRAZIER_SIZE` 한 곳에서 정한다(그림 위쪽 1/3이 비어 있어 폭발통 0.5와 키가 같으려면 0.72). |
| v9.6.0 | **claude-085 (수련과 맹약 도감)**: 수련은 `sim/lessons.ts`가 진짜 던전 한 층을 9×9 방 하나로 바꿔 차리고(`setLesson`), 행동 앞뒤로 `beforeLesson` · `afterLesson`이 마쳤는지 본다. `state.lesson`이 켜진 판은 `trainingCtx` 안에서만 돌아 저장 데이터를 건드리지 않는다(처음 마친 기록과 40골드만 `watchLesson`이 적는다). 기록의 이름: `les_<수련>`, 도감 `p:<맹약>` · `q:<완성한 갈래>`. 맹약 그림은 `pactUi.ts` `drawPactIcon` 하나로 그리므로 전용 그림이 오면 그 안의 `ART`만 바꾸면 된다. 새 그림은 필요 없다 |
| v9.5.0 | **claude-084 (준비와 빈틈)**: 준비 스킬은 `momentum.ts` `QUICK`에 적힌 것만 시간이 흐르지 않는다(`isQuick`, `turnCmd`가 'bonus'를 돌려준다. 한 턴에 한 번은 `turn.quickAt`). 투기장은 `hasMomentum`이 거짓이라 예전 그대로다. 보스의 큰 기술을 모두가 피하거나 막으면 `monster.winded`가 켜지고 다음 한 턴을 쉰다(`worldTurn` · `everyoneAnswered`). 보스 `poise`를 낮춰 단계마다 다시 차도 한 번쯤 무력화된다. 화면 글자는 「즉시」(단추)와 「숨 고르는 중」(보스). 새 그림은 필요 없다 |
| v9.4.0 | **claude-083 (이어하기)**: 혼자 하는 판만 `runSave.ts`가 한 턴마다 `localStorage` `abyss.run`에 적는다(`tickOnce` 끝의 `keepNow`). 프로필 `openRun.id`와 같은 판만 잇고, 끝나면 `finalizeRun`이 `openRun: null`로 바꾼 뒤 저장을 지운다. **`GameState`에 새 칸을 더할 때는 JSON으로 남는 값만 쓴다**(글자·숫자·배열·객체. 큰 칸 배열은 판의 맨 위 칸에 `Uint8Array`·`Int16Array`·`Int32Array`로). `Map`·`Set`·`WeakMap`에 판의 값을 따로 두면 이어할 때 사라진다. 예전 저장을 못 읽게 바꾸면 `RUN_FORM`을 하나 올린다(들고 간 것을 돌려준다). 한 기기에서는 한 창만 잡는다(Web Locks `abyss-run`) |
| v9.3.0 | **claude-082 (바라보는 쪽)**: 조준은 `shapes.ts` `aimFacing`이 바라보는 90도 안만 본다(`inFrontOf`). 앞에서 못 맞히고 돌아서면 닿을 때 `Aim.turn`에 그쪽을 적고, `turn.ts` `lookAround`가 시간 없이 돌아선다. 투기장은 예전처럼 어느 쪽이든. 심연 용암은 방 안쪽에만 깔리고(`isInfernoLavaTile`), 길을 막는 칸은 `coolPaths`가 `state.cooled`에 적어 식힌다. 그림 미리 받기는 `render/preload.ts`: `public/assets`의 모든 그림을 로비에서 차례로 받아 기기에 저장한다. **새 그림은 `public/assets`에 넣기만 하면 저절로 포함**되고, 받는 순서는 `rank` |
| v9.2.0 | **claude-081 (활과 칼)**: 활과 근접의 균형 규칙과 숫자는 `sim/reach.ts` 한 곳. 달려들기 `rushesBow`(`turn.ts` `monsterTurn`의 걸음), 숨기 `farShot` → `hideTurn`(`Monster.shy` · `hid` · `duck`), 큰 방패 `wideShield`, 걷어 내기 `tossSpot`(`combat.ts` `leaveBomb`), 맞붙은 승리 `closeKill`, 근접 피해 `MELEE_PCT`. 활로 쏘는 동안만 `turn.shot`이 켜진다. 새 몬스터가 사수 · 치유사 · 되살리는 자 · 방패병 역할이면 저절로 따른다. 투기장과 훈련장에서는 쓰지 않는다(근접 피해만 훈련장에도) |
| v9.1.0 | **claude-080 (맹약)**: 목록 · 고르기 · 완성 효과 글은 `sim/pacts.ts` 한 곳 (`PACTS`, `PACT_KINDS`, `offerPact` · `offerAll` · `takePact`). `hero.pacts`에 쌓이고 `has(h, id)` · `fullPact(h, 갈래)`로 본다. 효과의 자리: 처치 `combat.ts` `pactOnKill`, 막기 `turn.ts` `pactGuard`, 피해 더하기 `pactPower`, 터지는 것은 `pactBlast`로 미뤄 두었다가 `turn.ts` `flushPacts`가 차례로 터뜨린다. 카드의 세 장은 `state.seed`와 뽑은 횟수로 정해진다. 그림은 `render/pactUi.ts` `ART`에서 퍽 · 스킬 그림을 빌려 쓴다 (전용 그림을 그리면 여기만 바꾼다). 창은 `ui/pactBook.ts`. 투기장과 훈련장에는 나오지 않는다 |
| v9.0.0 | **claude-079 (기세)**: 규칙은 `sim/momentum.ts` 한 곳에 모았다 (`skillCost` 스킬 값, `BASIC_PCT` 기본 공격 피해, `MOMENTUM_WAYS` 계열마다 빨리 쌓는 법과 폭발). `hero.momentum` 0~5, 싸움은 2에서 시작한다. 쌓는 곳: `turn.ts` `basicGain`, `combat.ts` `defenseResource` · `perkOnKill`, `terrain.ts` `kick`. 쓰는 곳: `combat.ts` `payMomentum` · `useHeroSkill`. 스킬을 새로 만들면 값은 재사용 시간에서 저절로 정해지고, 어긋나면 `COST`에 적는다. 투기장(`state.duel`)은 기세를 쓰지 않고 옛 `shieldMarks` · `rage` · `comboMarks`를 그대로 쓴다. 화면은 `render/momentumUi.ts` |
| v8.8.2 | **claude-078 (왕들의 뒷모습)**: 이름난 적 넷과 발레리안 · 처형자 · 추격자 · 미믹의 옆 · 뒤 · 공격. 몬스터 그림은 이제 점액(앞뒤 없음)과 굴파기 벌레의 뒷모습만 앞모습으로 대신한다. 밑그림에 왕관 · 무기 윤곽을 얹는 도구는 `scripts/monsters/poses.py` (밑그림에 없는 것은 받은 그림에서도 빠진다). `cells.py`의 `DYE`는 천 물들이기 |
| v8.8.1 | **claude-077 (돌아선 종지기)**: 심연 몬스터 여섯(핏빛 박쥐 포함)과 보스 여섯의 옆 · 뒤 · 공격. 이 장부터는 맨 윗줄에 완성된 앞모습을 넣은 네 줄짜리 한 장으로 주고받는다 (`scripts/monsters/cells.py`의 `FOUR`). `cells.py`의 `TONE`은 앞모습과 색 맞추기, `DUSK`는 옅게 그려진 먼 다리 어둡게. `PATCH`(cut.py)는 빠진 불꽃과 등짐을 뒷모습에서 가져와 붙인 자리, `BLUE_BG`는 파란 배경으로 받은 장. `boss2`(발레리안 · 처형자 · 추격자 · 미믹)와 `named`(이름난 적 넷)는 밑그림을 보내고 기다리는 중 |
| v8.8.0 | **claude-076 (등 돌린 기사, 성 · 심연 몬스터의 옆 · 뒤 · 공격)**: 통그림 `scripts/monsters/sheets/<장>.webp`를 `scripts/monsters/cut.py`가 잘라 `public/assets/monsters/<몬스터>_side · _back · _attack.webp`(512 칸, 발 y=491, 키는 앞모습과 같게)로 낸다. 순서와 칸마다 맞춘 크기는 `scripts/monsters/cells.py`, 제미나이에게 보내는 밑그림은 `scripts/monsters/guide.py`. 재의 주술사 · 사슬 간수 · 종말의 종지기 · 심연 악마와 보스 · 이름난 적은 그림을 기다리는 중 (없으면 앞모습을 돌려서 보여 준다) |
| v8.7.0 | **claude-075 (불 켜진 은신처, 퀄리티 5단계 마무리)**: 시설 카드의 바탕은 `render/facilityArt.ts`의 `facilityBack`(잿빛 ↔ 색, 지을 때의 빛), 대장간 · 연금술 탭의 은은한 그림은 `facilityMood`. 그림은 통그림 `scripts/hideout/sheets/facilities.webp`를 `scripts/hideout/cut.py`가 잘라 `public/assets/hideout/<시설 id>.webp`(600×450)로 낸다. 훈련 스킬 그림은 `hideout.ts` `TRAIN_ART`(기존 스킬 · 퍽 그림) |
| v8.6.0 | **claude-074 (벽난로 앞에 선 모험가, 퀄리티 5단계 앞부분)**: 로비 가운데는 `render/heroStand.ts`의 `drawHeroStand`(전신)와 `render/lobby.ts`의 `drawHomeSheet`(이름 · 능력치 · 낀 장비)로 그린다. 전신 그림은 통그림 `scripts/lobby/sheets/hero{1,2}.webp`를 `scripts/lobby/cut.py`가 잘라 `public/assets/heroes/<초상화 이름>.webp`(높이 900, 발이 맨 아래)로 낸다. 로비 배경은 불빛 방향을 맞추려고 좌우로 뒤집어 그린다. 은신처 시설 그림은 기다리는 중 |
| v8.5.0 | **claude-073 (손에 익는 단추, 퀄리티 4단계)**: 전투 단추는 모두 `render/actButton.ts`의 `actButton`으로 그린다 (그림 `pic`: `skill` · `weapon` · `item`, 쿨타임은 `coolView`). 그림은 통그림 `scripts/icons/sheets/{melee,far}.webp`를 `scripts/icons/cut.py`가 `cells.py` 순서대로 잘라 `public/assets/skills/<이름>.webp`(192px)로 낸다. 스킬이 아닌 단추 그림은 `act*` (`skillIcons.ts` `ActIconId`) |
| v8.4.0 | **claude-072 (사연이 깃든 방, 퀄리티 2단계)**: 소품은 `render/decor.ts` 한 곳에 있다: `decorOf`가 칸 자리만으로 놓을 곳을 정하고(늘 같은 자리, 규칙과 무관), `decorItem`이 그린다. 벽에 거는 것(9~12번)은 세로 띠로 나눠 벽과 함께 기울인다. 그림은 통그림 `scripts/decor/sheets/<던전>.webp`를 `scripts/decor/cut.py`가 잘라 `public/assets/decor/<던전>_<1~12>.webp`로 낸다. 크기와 높이는 `SPECS`. 단추 그림의 밑그림은 `scripts/icons/guide.py` |
| v8.3.0 | **claude-071 (전리품을 펼쳐 보이다, 퀄리티 3단계)**: 결과 화면은 `render/runEnd.ts` 한 곳에 있다 (`drawRunEnd` · `planOf`가 나오는 순서와 때를 정하고 `spots`/`grid`가 자리를 잡는다). 나오는 중의 누르기는 `main.ts` `skipEnding`이 건너뛰기로 쓴다. 층 목표 보상은 `askChoice`의 `cards: true`(`ui/prompt.ts` `cardRow`)와 `main.ts` `BOON_LOOK`. 새 그림은 없다 (2단계 소품 그림은 기다리는 중) |
| v8.2.0 | **claude-070 (빛이 스미는 던전, 퀄리티 1단계)**: `render/fpsMood.ts`에 던전마다의 빛깔 · 안개 · 먼지 · 부드러운 그림자 · 화면 가장자리를 모았다. `torches.ts`의 `torchLightFine`은 한 칸을 3×3으로 나눈 빛 지도(벽에 막히는 그늘 포함)이고 `fpsGl.ts`가 이것으로 점마다 빛을 정한다: 불꽃 높이에서 위아래로도 번지는 벽, 요철(`slope` · `relief`), 얼룩과 이끼, 성의 때, 심연의 돌 틈 불씨(`seam`), 둥근 기름 웅덩이, 안개(`mist`). 위험한 칸 표시는 안개보다 나중에 칠한다. 잡티는 셈하지 않고 256칸 그림(`uNoise`)에서 읽는다. 그래픽 칩이 없으면 `castRays`가 빛깔 · 안개 · 번짐까지만 같게 그린다. 휴대폰은 가로 1440점까지만 그린다 |
| v6.9 | **claude-045 (Claude, 층 목표)**: `sim/goals.ts`(목표 다섯 `GOALS` · 놓기 `placeGoal` · 진행 `stepGoal` · 보상 `BOONS`/`takeBoon`, `GameState.goal` · `Hero.boons`/`blessPct` · `Monster.mark`) · `render/goalArt.ts`(모습: `props/seal_stone · seal_broken · cage · goal_altar.webp`가 있으면 그것을 쓴다) |
| v6.8 | **claude-044 (Claude, 시야·지도·편의)**: `src/walk.ts`(길 찾기·자동 탐험·아는 곳) · `sim/forecast.ts`(예상 피해: 판을 베껴 셈, 진짜 난수는 안 씀) · `overlays.ts` `mapView`(지도 배치·확대·단추) · `fps.ts` `setFpsView`(시야 폭·밝기) · `main.ts` `stepFollow`(적 따라보기)·`stepCloser`(다가가기)·`lookDrag`(밀어 돌기). 전투 규칙은 그대로 |
| v6.7 | **claude-043 (Claude, 나이트메어 무리)**: v6.6의 무리·협동 행동·순찰대·정예 특성을 나이트메어에도 적용 — `squads.ts` `ROOM_FOES_NM`(층별 적 수)·`TRAIT_PCT_NM`(특성 확률), `tactics.ts` `teamwork`가 난이도를 가리지 않는다 |
| v6.6 | **claude-042 (Claude, 일반 난이도)**: 일반 던전 층 탐험에만 적용(나이트메어·결투·훈련장은 그대로) — `sim/squads.ts`(던전마다 짜인 무리 `SQUADS` · 층별 적 수 `ROOM_FOES` · 정예 확률 · 정예 특성 `TRAITS`) · `sim/tactics.ts`(둘러싸기·방패병 엄호·달아나 깨우기·몰아치기 확률) · `stealth.ts` `nextRound`(순찰대, `Monster.tour`) · 처음 만난 편성은 `GameEvent.squad`로 한 번 알림. 새 몬스터를 더하면 `SQUADS`에도 넣는다 |
| v6.5 | **claude-041 (Claude, 초상화)**: `src/faces.ts`의 `FACES`(번호 · 그림 이름 · 여는 방법: 기본 / 광고 횟수 / 업적)와 `Profile.faces`(연 것 · 본 광고 수, 전체 초기화에도 남김) · 창은 `render/faceUi.ts` · 광고 자리 `face`(하루 10번, `src/ads.ts`) · 파티 로비는 `GuestMsg`·`HostMsg`의 `face`로 번호를 주고받는다. **번호는 바꾸거나 지우지 않고** 새 초상화는 맨 뒤에 더한다(그림 4장: `portraits/<이름>.webp`·`_attack`·`_hurt`·`_dead`, 512×512) |
| v6.4.1 | **claude-040 (Claude)**: neon-081의 `props/bone_pillar.webp`를 확인하고 합침 (코드 변경 없음) |
| v6.4 | **claude-039 (Claude, 도감과 업적)**: `sim/deeds.ts`의 `deed(state, id)`가 `hero.deeds`에 한 일을 센다 · `src/codex.ts`(업적 표 `FEATS` · 도감 목록 · `Profile.records` 저장과 정리) · `render/codexUi.ts`(로비 화면, 탭 `codex`) · 판 끝에 `settleRecords`로 옮긴다. 새 몬스터 · 무기 · 유물은 표에 넣으면 도감에 저절로 나오고, 새 지형과 장치는 `SITES`에, 새 업적은 `FEATS`에 한 줄 넣는다. 책 버튼 그림은 `ui/codex.webp`가 있으면 쓴다 |
| v6.3 | **claude-038 (Claude, 보스 단계 전투)**: `sim/bossStage.ts`의 `BOSS_STAGES`·`STAGE_AT`(체력 70% · 40%)와 `stepStage`(단계 바꾸기)·`stageTurn`(보스의 큰 기술)·`stageUpkeep`(웅덩이 · 용암 · 장송곡) · 체력은 `combat.ts` `damageMonster`에서 단계의 문턱에 한 번 멈춘다 · 방 전체를 치는 기술은 `TurnWind.ult`·`safe`(초록 칸) · 보스방은 `Room.arena`(11×9) · 뼈 기둥 `G_PILLAR` · 화면은 `render/bossArt.ts`(단계 장면 · 발밑 기운 · 기둥)와 `turnMap.ts` `drawTurnBoss`. 새 보스는 `BOSS_STAGES`에 세 단계를 함께 넣는다 |
| v6.2 | **claude-037 (Claude, 무기마다 다른 기본 공격)**: `sim/shapes.ts`의 `WEAPON_SHAPES`(무기 31종의 모양 · 피해 % · 특징 `tag`)와 `aimBasic`·`basicPct` · `turn.ts` `basicAttack`(`TurnState.part`·`sunder`·`empty`) · 여러 칸에 닿는 공격은 `TurnCast.id`에 무기 id를 넣어 `fpsCast.ts` 연출을 함께 쓴다(`shapeOf`) · 활 스킬 피해 상향 · 퍽 붕괴 질주는 `sim.ts` `turnCmd`에서 세 걸음마다 턴을 쓰지 않는다. 새 무기는 `WEAPONS`와 `WEAPON_SHAPES`에 함께 넣는다 |
| v6.1 | **claude-036 (Claude, 칸 위에서 쓰는 스킬)**: `sim/shapes.ts`의 `SHAPES`(스킬 89개의 모양)와 `aimSkill`(맞는 칸 · 옮길 자리 · 볼 쪽)을 규칙과 조준 화면이 함께 쓴다 · `turn.ts` `castSkill`·`stepOnSets`·`dropSets`(덫 · 지뢰 · 하늘 화살은 `TurnState.sets`) · `render/fpsCast.ts` 스킬별 1인칭 연출(`addCast`·`castHitAt` 맞는 때·`castCam`) · `render/shapeIcon.ts` 목록의 칸 그림 · `main.ts` `pressSkill`/`stepAim`/`releaseAim` 길게 눌러 조준 · `fxSprites.ts` `drawFxAt`. 새 스킬은 `SKILLS`와 `SHAPES`에 함께 넣는다 |
| v6.0 | **claude-035 (Claude, 파티 던전 다시 열기)**: 칸(`state.squad: PartySlot[]`)을 한 명씩 불러와 혼자 규칙을 그대로 돌린다 — `sim/heroes.ts`(`loadSlot`·`asSlot`·`eachHero`) · `sim/party.ts`(명령 `partyCmd`·막기 차례 `openGuards`·세상 한 턴 `partyEndTurn`·쓰러짐·함께 내려가기) · `main.ts` `hostFrame`/`pumpTurn`(기다리는 시간)·`broadcast`·`showParty`·`stepParty` · `net/sync.ts` `_slot`에 차례와 남은 시간 · `render/allyArt.ts` 동료 모습(`assets/allies/<직업>_<front\|back\|side\|down>.webp`가 있으면 사용)·`fps.ts` `drawAlly`/`palHit`. 예전 `state.party`(합동 보스전 코드)는 쓰지 않는다 |
| v5.3 | **claude-034 (Claude, 1인칭 화면 완성도)**: `fps.ts` 면 256px·`sharpen`(이음매·밝기 고르게)·`markWalls`/`cornerShade`(구석 그늘)·`face`(`assets/fps/<테마>_<면>.webp`가 있으면 사용)·`tuneRes` 자동 선명도, `fireArt.ts`(불꽃 그림), `props.ts` `drawSpike`·`hands/taper.webp`·`props/spike.webp` 연결, 휴대폰 지평선·이름표 자리 |
| v5.2.1 | **claude-033 (Claude, 손 그림 미리 받기 · neon-079 그림 17종 맞춤)**: `props.ts` `shaded`(밝기에 따라 그림을 어둡게) · `props.ts` `preloadPropImages`(hands·props 폴더 전부)·`propPending`·실패하면 다시 받기, `assetUrl.ts` `assetPaths` |
| v5.2 | **claude-032 (Claude, 막기 · 타격감)**: `render/fpsGuard.ts`(막기: 공격 모양 heavy·sweep·flurry·shot, 닿는 때 판정, `guardPose` 몬스터 몸짓)·`patternDraw.ts`(공용 그리기)·`impact.ts`(재질·파편·칼자국·화면 상처·무기 무게), `fpsPattern.ts`는 마무리만 · `PatternGrade` 'great' · `TurnState.guard` 'great'·`parry` 연속 · 때리는 소리는 `fps.ts`가 닿는 순간에 낸다 |
| v5.1 | **claude-031 (Claude, 상호작용)**: `sim/devices.ts`(횃불 켜기·화로·기름 점화·지렛대·종·새긴 지도, `frontTarget`/`useFront`) · 바닥 번호 6·7 화로 · `Monster.lure` 종소리 · `props.ts` 그림 자리 `props/brazier·lever_up·lever_down·bell·tablet.webp` · 효과음 ignite·douse·lever·bell |
| v5.0.1 | **claude-030 (Claude, neon-078 그림 맞춤)**: `fps.ts` 물약 동작(소매가 화면 밖에 있도록 당겨 기울임)·붕대 뭉치 자리, `torches.ts` 불꽃을 받침 바구니 안으로 |
| v5.0 | **claude-029 (Claude, 살아 있는 던전)**: `sim/ground.ts`(바닥 지형 번호)·`terrain.ts`(지형 놓기·폭발·밀기·차기)·`torch.ts`·`stealth.ts`(잠듦·지킴·순찰·기습)·`floors.ts`(층 배율)·`run.ts`(변수·임무)·`boss2.ts`(이졸데·아스카르) · 새 몬스터 6종·보스 2종(그림이 없으면 `data.ts STAND_IN`의 닮은 그림) · `render/props.ts`(그림이 `public/assets/props`·`hands`에 들어오면 저절로 바뀜) · `Cmd` 'descend', `TurnAction` 'kick' |
| v4.2 | **claude-028 (Claude, 깜빡임 제거·횃불)**: `render/torches.ts`(벽 횃불 자리·빛 지도·그리기) · fps.ts(밝기 고정, 거리별 작은 그림, 물약·붕대·함성 동작 `drawAct`, 적 투사체, `setFpsSoft`) · layout.ts `DPad.turnL/turnR` · combat.ts `soloFirstAid` · 옵션 「효과 약하게」 |
| v4.1 | **claude-027 (Claude, 무기별 패턴)**: `render/fpsPattern.ts` 다시 작성(계열별 `MODES`: dir·ring·hold·gap·points·shoot·aim·ward·stars, 보스 변형 double·feint) · main.ts `beginGuard`/`stepGuardChain`(보스 연속 막기) · 튜토리얼 마무리 단계 |
| v4.0 | **claude-026 (Claude, 1인칭 던전)**: `render/fps.ts`(벽·바닥 광선, 세워 그리는 몬스터·물건, 손에 든 무기, 레이더, `noteFps` 연출) · `render/fpsPattern.ts`(막기·마무리 패턴) · `Cmd` face/move keep/wait grade/tact finish · turn.ts `finishable` · 혼자 하는 던전·훈련장은 fps, 파티·관전은 `drawMapWorld` |
| v3.1 | **claude-025 (Claude, 몬스터 역할)**: `sim/roles.ts`(종류별 역할·설명) · turn.ts `roleTurn`/`runCharge`/`stepBombs` · combat.ts `shieldUp`/`turnBlast` · `render/sfx.ts`(코드로 만드는 효과음, 파일 없음) · turnMap.ts 몬스터 정보 칸 · main.ts `tapTile`/`travelCmd` |
| v3.0 | **claude-024 (Claude, 턴제 던전)**: 혼자 하는 던전·훈련장을 턴제로 전환. `sim/turn.ts`(턴 진행·예고 칸·보스 무늬) · `state.turn` · combat.ts 끝부분 `turnFight`/`turnMonsterHit`/`turnDodge`/`bossTick` · `render/turnMap.ts`(버튼·칸·숫자·기록·보스 막대·훈련장). 카드 전투 시험 제거, 파티 던전 입장 잠시 닫음(`PARTY_CLOSED`) |
| v2.1 | **claude-023 (Claude, 카드 전투 시험)**: 훈련장 전용. `sim/cards.ts`(카드·덱) · `state.cards` · combat.ts `playCard` · sim.ts `createCardTrial` · `render/cardHand.ts` · `UI.cards` 배치. 본 게임 전투는 그대로 |
| v1.4 | **claude-017 (Claude, QA)**: 결투장 제거(`src/duel.ts` 삭제, 소셜 탭 결투 보기·`publishDuel`·`fetchDuelists` 삭제, `profile.duel`은 저장본에만 남음) · 안전 주머니 제거(`pocketAllowed` 늘 false, 화면에서 숨김, `migrate`가 `pocket`을 창고로) · 정련 늘 성공(`enhanceSuccessChance` 100, 재료 2배) · 「조력자」 · 스탯 분배 창 `fitText` |
| v1.3 | **claude-015 (Claude, 공용 퍽 40종)**: `perks.ts ADV_PERKS`(`classId` null, `group`) · `ADV_COMBO_FAMILIES` · `advPerkMods`(계열 퍽 거름 · 이중 숙련 · 조합) · 전투 상태 `hero.pk`(`PerkFx`) · 판 상태 `hero.pkRun`(`PerkRunFx`) · combat.ts 「v1.3 모험가 퍽」 · `state.deathKept` · `judge.ts windowsFor` 3번째 인자(Perfect 2배) |
| v1.2 | **claude-014 (Claude, 스킬 40종)**: `SKILLS`에 `special` 고유 규칙 40종(계열마다 8, `CLASS_SKILLS` 끝에 붙임) · 해금 레벨 `ADV_SKILL_LEVELS` · 전투 상태 `hero.sk`(`SkillFx`) · combat.ts `skillSpecialNoHit/Pre/Post` · `skillFxDefense` · `skillFxTick` · `skillFxStrikeBonus` |
| v1.1.1 | **claude-013 (Claude, QA)**: 상인 탭 목록 화면(`drawMerchantGallery`, `MerchUi.open` · `companion`) · 동료들을 상인 탭으로 이동(`merchCompanionArea`) · 던전 인벤토리 E/Esc 닫기 |
| v1.1 | **claude-012 (Claude, 은신처 동료들)**: 「동료들」(`render/companions.ts`, 옛 직업 초상화 재사용) · 봉인된 서적 `sealedBook`(`sim/books.ts` 해독·합치기·교환) · 대리 던전 파견(`src/dispatch.ts`, `AdventurerSave.dispatch`) |
| v1.0 | **claude-011 (Claude, 모험가 중심 전환)**: 직업 제거(로비 직업 목록·전환 탭 없음, 탭 이름 모험가) · 전체 초기화 `WIPE_GEN`(저장·골드 공방·경매·거래·결투 카드) · 모험가 만들기 이름+처음 무기(`ADV_FAMILY_CHOICES`, `advStarterKit`) · 모험가 파티·결투·보험 · `askChoice`(ui/prompt.ts) |
| v0.98 | **claude-010 (Claude, 스탯 분배 창 · QA)**: 모험가 스탯 분배 전용 창(`render/statAlloc.ts`) · 홈 카드 알림 · 마법 비전 방벽 궤도 확대(`rangedDefense.ts orbitGeom` · `orbitScale`) · 튜토리얼 문구 갱신 |
| v0.96 | **claude-008 (Claude, 모험가 모드 1단계)**: 직업 없는 모험가 3칸(`profile.adventurers`·`lastAdv`, `src/adventurer.ts`) · 전투 방식 = 든 무기 계열(`data.ts WEAPON_FAMILY`, `inventory.ts applyAdventurerStyle`, 스왑 시 `recomputeHero`) · 스탯 8 시작 + 레벨 포인트 자유 분배(최대 25) · 퍽/스킬 서적 아이템(`perkBook`·`skillBook`, `item.book`, `sim/books.ts`, 드랍 일반 2.5% · 나이트메어 4%) · 직업 탭 [직업 | 모험가] 전환(`drawAdvTab`) · 모험가는 파티·결투장·출정 보험 막음(다음 단계) |
| v0.95 | **claude-007 (Claude, 마법사 스크롤북)**: 마법사 직업 스킬 2칸 → 스크롤북 6칸(`SCROLLBOOK_SLOTS`) · 주문 8종(새 주문 `arcaneBarrage`·`manaDrain`·`timeWarp`, 해금 `MAGE_SPELL_LEVELS`) · `hero.spellSel`과 `Cmd selectSpell` · 버튼에 나가는 스킬은 `equippedClassSkill()` · Q·E 누르고 있기/휴대폰 '스크롤북' 버튼 → 주문 휠(`render/scrollbook.ts`) · 장비칸 위 쿨타임 줄 · 퍽 `mg_insight` → `mg_spell_compress`(`spellCdrPct`) · 아이콘 로더가 빌드에 있는 파일만 받음(`hasAsset`) |
| v0.94 | **claude-006 (Claude, 안정화 2차)**: 파티원 입력 검사 `src/net/guestCmd.ts`(잘못된 입력 하나에 방장 화면·조작이 파티원 영웅으로 넘어가던 문제) · `partyStep`·관전·화면 전송의 보는 칸 되돌리기(try/finally) · `prep`/`join` 빌드 번호 비교 / 파티원 끊김 규칙(사용자 선택): 내 쪽이면 사망, 방장 쪽·방장 45초 무응답·방장 창 닫기(`pagehide` → `end`)면 돌려받기 / 여러 기기·탭 덮어쓰기 막기: `online.ts` 수정 번호 `rev`·`writer`, `profileTx`, 자기 문서 구독, `main.ts showAccountStale` / 기기 저장 실패 알림 `reportSaveFail` |
| (v0.93 문서) | **claude-005 (Claude, 문서 정리)**: `기획서.md` 새 제목(어비스 본) · 머리말 간소화(변경 기록은 패치노트에만) · 1-1장 '지금 게임 한눈에' 신설 · 2장 확정 사항에 지금 상태 표기 · 10장 미반영 목록 · 11장 미결 사항 갱신 / `참고/코드_참고서.md` v0.93 기준 재정리(구조·루프·직업별 방어·직업·아이템 등급·몬스터·이벤트·로비·그림 주소, 19장 새 시스템 지도, 20장 파일 목록 자동 생성) |
| v0.93 | **claude-004 (Claude, 최적화 2차)**: 화면 갱신 상한 60(`main.ts` `FPS_CAP`, 고르게 나누기 — 90·120·144Hz에서 60, `?fps=` 시험용) / 그리기 측정 결과 JS는 가벼움(탐험 0.3ms·전투 0.45ms), 캐시 누수 없음 확인 |
| v0.92 | **claude-003 (Claude, 최적화 1차)**: 그림 주소를 파일 내용 번호로(`render/assetUrl.ts` + `vite.config.ts` `__ASSET_HASH__`) — 배포마다 그림 약 4MB를 다시 받던 문제 해결 / 시작 그림 받기 순서: 로비용 먼저, 몬스터·타일은 2.5초 뒤(던전 입장·훈련·파티 합류 때는 즉시) / 패치노트 전문을 소식 창 열 때 불러오기(`__PATCH_LATEST__`) — 메인 번들 1,073→983kB(gzip 366→335kB) / 소식 창 줄 나누기 캐시 |
| v0.91 | **claude-002 (Claude, 안정화 1차)**: `src/crashGuard.ts` 신설 — 프레임 오류가 나도 루프 유지(예전엔 오류 한 번이면 화면이 굳음), 위쪽 오류 알림 띠, 1.5초 넘게 이어지면 오류 화면(새로고침·다시 시도·오류 복사), window error·unhandledrejection 기록 / `index.html` 시작 실패 안내(#bootfail, 스크립트 내려받기 실패 포함) / 저장본·파티 데이터 방어: `in` 대신 자기 키 검사(`constructor`·`__proto__` 통과 막음 — profile·goldSinks·artifacts·data), 옵션 이름·NaN·무한대 걸러냄, 소모품 개수 NaN 수정 / `p2p.ts` 메시지 처리 오류를 삼키지 않음 / 예전 파티 버그 8건(neon-020 목록) 현재 코드에서 모두 고쳐진 것 확인 |
| (v0.90 정비) | **claude-001 (Claude, 버전 그대로)**: 공동 개발 규칙(3.1 겹침 규칙·4.9 리소스 요청서) / `profile.ts`·`theme.ts`의 날것 제어 문자를 이스케이프로 바꿈(동작 같음, `profile.ts`를 git이 바이너리로 봐서 점검·비교가 안 되던 문제) / 점검을 `claude-*` 브랜치에도 / `check-diff.mjs` 제어 문자 점검 추가 |
| v0.90 | **neon-069 (출정 선택 별도 창·테마 일러스트 3종 · 레인저 조준 원 · PC 탐험 UI 정렬 · 탈출 10초 · 공방 겹침 최소화)**: ① `public/assets/bg/theme_{dungeon,castle,inferno}.webp`(640×360 WebP · 워터마크 0) + 신규 `src/render/sortieModal.ts` + `render/lobby.ts`·`tutorial.ts`·`main.ts` 로비 홈 테마/난이도 칩 분리 및 「출정 선택」 모달 구현 ② `render/combat.ts` 레인저 `rangerAimTarget`/`rangerSnipeRing` 정중앙 점(`2px`) 수축 ③ `render/layout.ts`·`render.ts`·`quests.ts` PC 탐험 하단 단축 막대 폭/중앙·`⇄` 간격·우상단 전체화면/의뢰·달리기/상호작용 정렬 수정 ④ `sim/constants.ts` `EXTRACT_TICKS` 150→100(10초) 단축 ⑤ `sim/types.ts`·`constants.ts`·`combat.ts` `HERO_ATTACK_HOLD_TICKS`(28)·`HERO_ACT_PAUSE_TICKS`(6)·`Encounter.heroReadyTicks`로 플레이어 공격 패턴 중 적 방어 패턴 겹침 최소화(결정론 유지 · 난수 순서/`Profile`/`sync.ts`/`firestore.rules` 무변경) |
| v0.89 | **neon-068 (QA 개편 7/7 — 전직업 퍽 50종 손그림 아이콘 & 직업 탭·로비 홈 장착 스킬·퍽 표시)**: ① `public/assets/perks/*.webp` 50종(`128×128` 유화풍 WebP · 총 ~213KB · 워터마크 0 · 분할선 0) 제작 ② 신규 `src/render/perkIcons.ts`(`CLASS_PERK_ICON_IDS`·`preloadPerkIcons`·`lookupPerkIcon`·`drawPerkIcon`) 및 `src/main.ts` 부팅 선로딩 연결 ③ `src/render/lobby.ts` `drawPerkView` 상단 장착 칸 4곳·하단 10종 퍽 목록 프레임 아이콘 적용 ④ `src/render/lobby.ts`·`src/main.ts` 로비 홈 중앙 장착 스킬 2종+퍽 4종 미니 아이콘 스트립(`H.loadout`) 및 PC 호버/모바일·PC 클릭 상세 툴팁(`loadoutSel`·2회 클릭 시 직업 탭 직행) 적용. `src/sim/`·`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경 |
| v0.88 | **neon-067 (QA 개편 6/7 — 전직업 액티브 스킬 25종 손그림 아이콘 & 직업 탭·전투 버튼 연동)**: ① `public/assets/skills/*.webp` 25종(`128×128` 유화풍 WebP · 총 ~108KB · 워터마크 0 · 분할선 0) 제작 ② 신규 `src/render/skillIcons.ts`(`CLASS_SKILL_ICON_IDS`·`preloadSkillIcons`·`lookupSkillIcon`·`drawSkillIcon`) 및 `src/main.ts` 부팅 선로딩 연결 ③ `src/render/lobby.ts` `drawSkillView` 상단 장착 칸 2곳·하단 5종 스킬 목록 프레임 아이콘 적용 ④ `src/render/combat.ts` `drawActions` 4칸 버튼에 직업 스킬 1·2 전용 아이콘 + 기본/무기 스킬 장착 무기 아이콘(`drawItemIcon`)·가독성 스크림 적용(PC·모바일 공통 · `shadowBlur` 0). `src/sim/`·`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경 |
| v0.87 | **neon-066 (QA 개편 5/7 — 연금술 작업대 「공허 주머니」 3종 & 사망 시 봉인 아이템 창고 보존)**: ① `src/sim/voidPouch.ts` 신설(`VOID_POUCH_RECIPES` 소형 `1×1`·중형 `1×2`·대형 `2×2` · `canSealInVoidPouch` · `canCraftVoidPouch` · `settleVoidPouchesOnEnd`) 및 `public/assets/items/voidPouch{S,M,L}.webp`(128×128·128×256·256×256 투명 WebP · 단일 CC · 워터마크 0) 추가 ② `sim/types.ts` `Item.sealed?: Item \| null`·`Cmd` `'sealVoid'`/`'unsealVoid'` + `sim/items.ts`·`inventory.ts`·`profile.ts`·`online/online.ts`: 던전 탐험 중 아이템 1개 봉인/꺼내기, 사망 시 주머니 소멸+봉인 아이템 창고 자동 보존, 탈출 시 주머니 유지, 파티 유해 복제 차단, `cleanItem`/`plainItem` 1단 깊이 검증 ③ `hideout.ts`·`render/hideout.ts`·`render/inventory.ts`·`render/render.ts`·`render/itemImages.ts`·`main.ts`: 은신처 6번째 `연금술` 제작 탭, 가방 드래그/버튼 봉인·보라 봉인 타일 시각화, 결과 화면 보존 요약, 봉인 주머니 판매/거래 차단. `Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules`·난수 순서 무변경 |
| v0.86 | **neon-065 (QA 개편 4/7 — 근거리 3직업 공격 손맛 기믹 A안 & PC·모바일 UI 정돈)**: ① 신규 `src/render/meleeAttack.ts` + `sim/types.ts`·`sim/combat.ts`·`render/combat.ts`·`main.ts` 내 차례 황금/공격 톤 기믹 구현(전사 검기 수축 링 타이밍 탭 · 바바리안 차지 스위트스팟 떼기 · 도적 급소 마크 2곳 빠른 탭 · 성공 시 피해 120% + 방패 각인 +1/분노 +15/약점 표식 +1 · 일반 100% · 버튼 2탭/단축키 90% 즉시 공격 · 버프/이동 스킬 즉시 유지) ② `render/lobby.ts`·`inventory.ts`·`hideout.ts`·`goldSinksUi.ts`·`social.ts`·`trade.ts` PC 와이드 확대 상한(`1.08`)·중앙 스테이지 정렬·홈 카드 부제목 2줄 줄바꿈/간결화·모바일 탭 폭 정돈(그리기/판정 배치 공유 유지). `Profile`·`sync.ts`·`firestore.rules`·시뮬레이션 난수 호출 순서 무변경 |
| v0.85 | **neon-064 (QA 개편 3/7 — 이모지 전면 제거 & 이모지 추가 금지 규칙 전환)**: ① `src/` 27개 파일의 이모지·장식 기호 408개 전면 제거(잔여 0건 · 한국어 라벨 및 단색 기호 `◆`·`◈`·`◎`·`×` 통일 · `theme.ts` `drawLineBlock`/`items.ts`/`inventory.ts` 특수 효과 접두사 `◆`/`◈` 일치) ② `scripts/check-diff.mjs` 기존 '이모지 감소 주의'를 '이모지 추가 금지'(`src/` 수정·신규 파일 0개 강제 · 비-`src/` 추가 금지)로 전환 ③ `GEMINI.md` 0.3·4.5·9장에 이모지 금지 규칙 명문화. `Profile`·`sync.ts`·`firestore.rules`·시뮬레이션 난수/계산 무변경 |
| v0.84 | **neon-063 (QA 개편 2/7 — 로비 화풍 아이콘 12종 전면 교체)**: ① `public/assets/ui/*.webp` 12종(128×128 투명 RGBA WebP · 단일 연결 요소 · 떨어진 조각 0 · 마젠타 0 · AI 반짝이 0: `helm`·`chest`·`camp`·`coin`·`scale`·`guild`·`gear`·`news`·`quest`·`training`·`dungeon`·`swords`) 추가 ② 신규 `src/render/uiIcons.ts` 비동기 선로딩·contain 렌더링 로더 및 `src/main.ts` `preloadUiIcons()` 연결 ③ `src/render/lobby.ts` 홈 6종 카드 메달리온·상단바(옵션/공지/의뢰/입장)·홈 소식 헤더·던전 입장/훈련장 버튼 아이콘 전면 교체(로딩 전 기존 도형/표기 폴백 유지 · 이모지 감소 0건). `src/sim/`·`Profile`·`sync.ts`·`firestore.rules` 무변경 |
| v0.83 | **neon-062 (QA 개편 1/7 — 상세창 줄바꿈 · 등급 중복 수정 · 전투 알림 분리 · 긋기 시인성 · 저주받은 성 좌우 벽 개선)**: ① `render/theme.ts` `drawLineBlock` 자동 줄바꿈·특수효과 전폭·짧은 옵션 2열 압축 + `render/inventory.ts` 긴 제목 축소 맞춤(`...` 잘림 해소) ② `render/goldSinksUi.ts`·`hideout.ts` 암시장 상자 개봉·재감정·대장간 `[등급]` 중복 제거 ③ `render/combat.ts` `drawPopups`를 몬스터 바깥 오른쪽 전용 알림 카드 스택(최대 3장·자동 줄바꿈·레이드 패널 회피)으로 개편 ④ `render/meleeDefense.ts`·`combat.ts` 바바리안 가로베기·그로기 내려긋기·슬링 긋기 패턴 암색 외곽 Halo + 고대비 가이드·이중 화살표 적용 ⑤ `public/assets/castle/castle_wall_top.webp` 흑요석 벽 윗면 리뉴얼 + `render/render.ts` 저주받은 성 좌·우·하단 입체 석재 난간·측벽 그림자 추가. `src/sim/`·`Profile`·`sync.ts`·`firestore.rules` 무변경 |
| v0.82 | **neon-061 (3번째 던전 테마 「불타는 심연」 2/2 완성 — 말로크 보스 기믹·4상태 포즈 · 용암 균열 환경 기믹 · 지옥 재료·대장간 연계)**: ① `sim/boss.ts`·`types.ts`·`combat.ts`·`render/combat.ts` `lordMalok` 정식 레이드 보스 편입(흑요석 화염 갑각 파괴·업화 게이지/폭주·HP 50% 2페이즈 「심연 업화 대폭발」 5연타·용암 균열 위험 거리·지옥 전투 배경 캐시) ② `public/assets/monsters/lordMalok_{attack,hurt,dead}.webp`(512×512 투명 WebP · 단일 연결 요소 · 떨어진 조각 0 · 마젠타 0) + `render/monsterImages.ts` `POSE_KINDS.lordMalok` 연동 ③ `sim/sim.ts` `isInfernoLavaTile`·`applyInfernoLavaHazard` + `render/render.ts` 탐험 활화산 용암 균열 타일 시각화·열기 피해/화상(완전 결정론 · 난수 미사용) ④ `public/assets/items/{infernoEmber,malokHeart}.webp`(128×128 투명 WebP) + `sim/items.ts`·`forge.ts`·`data.ts`·`render/itemImages.ts`·`hideout.ts`·`adminUi.ts`·`main.ts` 전용 재료 2종(총 15종)·「업화 각인」(총 8종)·모루 Lv 4 말로크 제작 3종(총 11종) 추가. `Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경 |
| v0.81 | **neon-060 (3번째 던전 테마 「불타는 심연」 1/2 — 전용 타일 7종 & 몬스터 6종)**: ① `sim/data.ts`·`items.ts`·`guestPolicy.ts`·`render/lobby.ts`·`main.ts` `DungeonTheme` `'inferno'` 추가(로비 3종 선택 칩·파티 테마 동기화·게스트 잠금 연동) 및 `INFERNO_MONSTER_KIND_LIST`/`INFERNO_BOSS_KINDS`/`INFERNO_NAMED_KINDS` 풀 연동 ② `public/assets/inferno/*.webp` 7종(128×128) + 신규 `render/infernoImages.ts` + `render/render.ts` 흑요석/용암 바닥·벽·지옥철 문 렌더링 ③ `public/assets/monsters/*.webp` 6종(512×512 투명 WebP · 단일 연결 요소 · 떨어진 조각 0 · 마젠타 0: `hellImp`·`hellhound`·`magmaGolem`·`abyssDemon`·`ashExecutioner`·`lordMalok`) 및 `monsterImages.ts`(`ALL_KINDS`·`HEAD_SPEC`)·`monsterArt.ts` 24×24 도트 폴백 추가. `Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경 |
| v0.80 | **neon-059 (3차 렌더링·메모리 최적화 & 거래·재료 아이콘·스탯창 보스제작/각인 요약 보완)**: ① `render/theme.ts` `gradV`/`gradH3` 캐시로 `panel`·`button`·`tabs`·`rowPlate`·`meter`·`divider`·`drawToasts` 매 프레임 그라디언트 할당 제거 ② `render/inventory.ts`(`tileGlowTex` 64×64 캐시)·`lobby.ts`(`homeHeroGlowCache` 128×128 캐시)·`render.ts`(`downedVigCache`/`fogVigCache` 64×64 캐시)·`duel.ts`(`statRefCache` WeakMap 빠른 경로) 3차 최적화 ③ `render/trade.ts` 경매장 목록/상세 대형 쇼케이스 프레임/1:1 거래 목록 손그림 아이콘 & 각인 배지 추가 ④ `render/hideout.ts` 재료 현황판 13종 손그림 아이콘 추가 ⑤ `render/inventory.ts` `collectGearOptLines`/`gearOpts` 보스 테마 제작 특성·대장간 각인 요약 및 창고 목록 `반짝이 별` 배지 보완. `src/sim/`·`src/main.ts`·`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경 |
| v0.79 | **neon-058 (전반 안정화 — 거래/경매장 유물·정련·각인 보존 & 버그 8건 수정)**: ① `online/online.ts`·`profile.ts` `plainItem()`에 `name`·`artifactId`·`rerollCount`·`enhance`·`infusion` 누락 수정(유물 삭제·정련/각인 증발 방지) 및 `toListing`/`toTrade`/`fetchListings` `cleanItem` 정제 ② `main.ts` `craftJewel` `nextItemId` 중복 발급 수정 ③ `duel.ts` `rivalDef` 무기 정련·물리 공격력(`atkMain`/`atkSub`) 반영 ④ `render/rangedDefense.ts`·`main.ts` 훈련장/튜토리얼 창 모드 클리핑·`outerDist` 보정 및 키보드 `startTick` 검증 통일 ⑤ `admin.ts`·`main.ts` `adminForceGroggy`(도적 약점 원·`groggyHitsMax`·체크 취소)·`adminContext`(훈련장/결투장/게스트 `inRun` 제외)·`enhanceWornMax` 보험 지문 갱신·모달 오픈 시 채팅 입력창 숨김. `src/sim/`·`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경 |
| v0.78 | **neon-057 (마법사 방어 「비전 방벽 궤도 회전」 개편 & 운영자 전용 슈퍼계정 테스트 콘솔)**: ① `render/rangedDefense.ts`·`combat.ts`·`tutorial.ts` 마법사(비-활 원거리) 방어를 360° 원형 궤도 청옥 비전 방벽 회전(사방 투사체·곡선 강공·연속 예고·정중앙 코어/저스트 턴 Perfect 반사)으로 개편(전사 박스 드래그와 차별화 · 마법사 공격 주문 그리기 별자리 결속 유지) ② 신규 `src/admin.ts`·`src/render/adminUi.ts` + `main.ts`(`ADMIN_HOOK` 격리) Firestore `meta/status.allow` UID 연동 운영자 슈퍼계정 전용 `GM` 버튼·`F9` 3탭 콘솔(재화·성장 / 장비·재료 / 던전·전투 무적·원킬·그로기·보스방 이동·즉시 탈출) 구현. `src/sim/`·`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경 |
| v0.77 | **neon-056 (대장간·제작 2/2 완성 — 은신처 「보스 테마 제작」 8종: 직업별 무기 5 · 공용 방어구 3)**: ① `src/sim/forge.ts` `ForgeCraftRecipe`·`FORGE_CRAFT_RECIPES` 8종·`FORGE_CRAFT_BY_BASE`·`forgeCraftOfBase`·`isForgeCraftBase`·`canCraftForgeRecipe` 추가 ② `sim/data.ts`·`items.ts`·`inventory.ts`·`render/itemImages.ts` 5직업 테마 무기(`bossKingSword`·`bossGolemAxe`·`bossVladDagger`·`bossVladBow`·`bossVladTome`) + 3종 공용 방어구(`bossKingPlate`·`bossGolemCoat`·`bossVladRobe`) 추가, `DROP_IDS`/`merchants.ts`/`goldSinks.ts` 제외, `recomputeHero` 전용 특성(중복 방지) & `itemLines` 반영 ③ `hideout.ts`·`render/hideout.ts`·`main.ts` 모루 Lv 1~3 해금 연동 및 대장간 2서브탭(`[정련·각인 | 보스 테마 제작]`)·`doForgeCraft` 완성. `Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경 |
| v0.76 | **neon-055 (대장간·제작 1/2 — 은신처 「대장간」 탭 · 장비 정련 +1~+3 & +3 몬스터 재료 특성 각인 7종)**: ① `src/sim/forge.ts` 신설(`ENHANCE_MAX=3`·`InfusionId`·`INFUSIONS` 7종·`enhanceStepCost`·`enhanceSuccessChance`·`infusionOf`·`enhanceLevelOf`) ② `sim/types.ts`·`items.ts`·`inventory.ts` `Item.enhance`/`Item.infusion` 추가 및 `recomputeHero`·`itemInnateStat`·`itemTitle`·`itemLines`·`itemValue`·`cloneItem` 반영(무기 기본피해+1~3 · 방어구 피해감소+1~3% · 장신구 고유스탯+1~3 · 각인 7종 스탯) ③ `profile.ts`·`guestPolicy.ts`·`goldSinks.ts`·`hideout.ts` `cleanItem` 검증·게스트 +2 상한·보험 지문/비용/복원·모루 효과 연동 ④ `render/hideout.ts`·`render/inventory.ts`·`main.ts` 은신처 5번째 「대장간」 탭 UI 및 가방/장비 칸 `+1~+3`/`반짝이 별` 배지 구현. `Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경 |
| v0.75 | **neon-054 (전투·초상화·배경·지도 렌더링 2차 최적화)**: ① `render/combat.ts` 정적 배경·기둥·바닥 오프스크린 캐시(`combatBgCache`) · 피격 4면 비네트 캐시(`hurtVigCache`) · 패널 그라디언트 캐시(`panelGradCache`) · `drawPortrait` FX 단일 순회 ② `render/portrait.ts` 체력 1~4단계 핏빛 비네트 64×64 캐시(`bloodVignetteTex`) · 고블린 상인 배경 64×64 캐시(`goblinBgTex`) ③ `render/lobbyBg.ts` 선술집 배경+비네트 합성 오프스크린 캐시(`buildLobbyBgCache`) ④ `render/overlays.ts` 지도(M) 6,144타일 오프스크린 레이어 캐시(`mapTilesCanvas`) ⑤ `render/theme.ts` `shadeCache` · `coinSprite` 48×48 캐시. `src/sim/`·`src/main.ts`·`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경 |
| v0.74 | **neon-053 (전반 안정화 & 렌더링·프레임 성능 최적화)**: ① `render/render.ts` 탐험 4대 캐시 최적화(`exploreVisibleFn` 시야 `Uint8Array` 캐시 · `wallShadowStrip` 1×H 오프스크린 벽 그림자 캐시 · `castleCarpetMap` 시드 캐시 · `torchGradCache`) ② `render/theme.ts` `fit()` 이진 탐색+캐시(512)·`wrap()` 캐시(256)·`smoothVals` 상한(256) ③ `main.ts` `syncCanvasSize` 크기 불변 시 `getBoundingClientRect()` 생략(리플로우 제거)·`beforeunload` `trainingCtx === null` 보강·`window.blur` 전투/인벤토리 드래그 해제·로비 튜토리얼 `Esc`/`←`/`→` 키 지원·죽은 `workshopUi.open` 정리 ④ `render/inventory.ts`·`lobby.ts`·`trade.ts`·`social.ts` 4대 화면 페이지네이션 그리기/클릭 불일치 및 `pages > 1` 가드 일괄 수정 + `guestPolicy.ts`/`main.ts` 옛 `골드 공방` 문구 통일. `src/sim/`·`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경 |
| v0.73 | **neon-052 (개편 2/2 — 로비 「골드 공방」 해체 → 상인 NPC 4인 전용 「서비스」 탭 분할 통합)**: ① `render/goldSinksUi.ts` `MERCHANT_SERVICES`·`merchantServiceOf`·`serviceBodyLayout`·`drawMerchantService`·`hitMerchantService`·`drawCrateRevealOverlay` 개편(대장장이 브론=옵션 재감정 · 갑옷장이 하넬=출정 장비 보험 · 마법 서적상 셀렌=출정 1판 축복 · 암시장 중개인 마르코=암시장 보급 상자) ② `render/lobby.ts` 로비 홈 「골드 공방」 사이드 버튼 제거(활성 보험/축복은 영웅 정보 아래 한 줄·상인 카드 보조 문구로 정리) + 상인 좌측 카드 서비스/활성 배지 + `[사기 | 팔기 | 서비스]` 3탭 및 확장 서비스 패널(`serviceArea`) 구현 ③ `main.ts` 단독 모달·`KeyG` 제거 및 상인 `service` 탭·전체화면 상자 개봉 연출 연동. `src/sim/`·`goldSinks.ts`·`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경 |
| v0.72 | **neon-051 (개편 1/2 — 최초 시작 훈련장 온보딩 & 로비 고스트 튜토리얼 · 튜토리얼 텍스트 잘림 수정 · 긋기 절단 피드백 강화)**: ① `profile.ts` `hasSavedProfile()` · `main.ts` `Settings.onboardingDone` + `startTraining(true)`/`finishTraining(true)`: 완전 최초 접속 시 훈련장 4단계 실전 튜토리얼로 시작해 완료 후 로비 홈 자동 복귀 + 6단계 로비 상세 고스트 튜토리얼(`tutorial.ts` `drawLobbyTutorial`/`hitLobbyTutorial` · `lobby.ts` `homeGuideRects`) 연동 ② `tutorial.ts` `tutorialBarLayout`·`drawClassTutorial` 1행(칩+버튼)/2~3행(전체 폭 `wrap` 자동 줄바꿈)으로 텍스트 잘림 완전 해소 ③ `meleeDefense.ts` `segmentIntersection` 정밀 교차 절단·`SlashCutFx` 반환 + `slash.ts` `spawnSlashCutFx`/`drawSlashCutFx`(0.44초 두 조각 분리·충격파·스파크·`절단!` 독립 잔상) + `main.ts` `applyMeleeDefenseResult` 통합. `src/sim/`·`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경 |
| v0.71 | **neon-050 (개편 6/6 — 정식 명칭 「어비스 본 (Abyssborn)」 리브랜딩 & 전용 앱 아이콘 1안 적용)**: ① `public/icon-512.png`(512×512)·`icon-192.png`(192×192)·`apple-touch-icon.png`(180×180) 흑요석 방패+황금 해골 왕관&교차 검 다크 판타지 손그림 아이콘 교체(AI 제거 확인) ② `index.html`·`public/manifest.webmanifest` 정식 타이틀 `어비스 본 (Abyssborn)` 및 `apple-mobile-web-app-title` 반영 ③ `render/lobby.ts` `drawBrandHeader`로 로비 홈 좌상단 전용 엠블럼+`ABYSSBORN / 어비스 본` 리디자인. 저장 키·`src/sim/`·`Profile`·`sync.ts`·`firestore.rules` 무변경 |
| v0.70 | **neon-049 (개편 5/6 — 게스트 균형형 제한 & Google 로그인 유도)**: ① `src/guestPolicy.ts` 신설(`GUEST_MAX_LEVEL=5`·`GUEST_STASH_CAP=30`·`GUEST_FACILITY_MAX=1`·`capGuestXpGain`·`effectiveStashMax`·`effectiveFacilityMax`·테마/난이도/상자 정책) ② `profile.ts`·`render/lobby.ts`·`hideout.ts`·`goldSinksUi.ts`·`render.ts`·`main.ts` 연동: 게스트는 일반/지하미궁·일반 보급 상자(350G)·Lv 5·창고 30칸·은신처 Lv 1까지 이용 가능(기존 기록 무손실), 저주받은 성·나이트메어·은신처 Lv 2+·골드 공방(재감정/보험/축복/고급·심연 상자) 잠금 + 로비 상단/홈 배너/결과 화면 원클릭 Google 로그인 유도. `src/sim/`·`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경 |
| v0.69 | **neon-048 (개편 4/6 — 도적 「그림자 도약」 A안 · 전직업 Perfect 난이도 개편)**: ① `render/meleeDefense.ts`·`combat.ts`·`tutorial.ts` 도적 방어 A안 적용(`RogueAttackBand` 붉은 적 공격선/위험 범위 + 바깥 보라 단검 잔영 `drawDaggerGlyph` + 도약 화살표 클릭·터치 순간이동 회피) ② `meleeDefense.ts`·`rangerDefense.ts`·`rangedDefense.ts`·`main.ts` 전직업 `Perfect` 난이도 개편(`gradeMeleeComplete`·`gradeRangerComplete`·`finishRangedDodgeTap`): 시간 내 일반 완수=`Great`/`Good`, 황금 `P` 눈금 신속 + 정밀(박스 중앙·화살표 중앙 절단·단검 중앙·불스아이·축소 코어/저스트) + 무오조작 시에만 `Perfect`, 오조작 시 붉은 `X` & `Perfect` 상한 차단, 강적·나이트메어 스케일링 적용. `src/sim/`·`Profile`·`sync.ts`·`firestore.rules` 무변경 |
| v0.68 | **neon-047 (개편 3/6 — 실전 던전 방어 노-윈도우화 및 넓은 전장 영역 확장)**: ① `render/layout.ts` `combatDefenseBounds(w, h)` 추가(PC·모바일 상단 바~하단 버튼 사이 무겹침 넓은 영역) ② `render/meleeDefense.ts`·`rangerDefense.ts`·`rangedDefense.ts`·`combat.ts`·`main.ts` `isDefenseWindowless()`(`!state.training && classTutorial === null`)로 튜토리얼·훈련장은 기존 창 유지, 실전 던전에서는 어두운 방어 창·격자 제거 후 상단 플로팅 배지·시간 바와 함께 전장 위에 직접 패턴 전개(모든 그리기·입력 판정 좌표 및 `effMinDim`/`safeR` 상한 일치). `src/sim/`·`Profile`·`sync.ts`·`firestore.rules` 무변경 |
| v0.67 | **neon-046 (개편 2/6 — 암시장 상자·잠긴 방 금고 유물 확률 보정 · 전사 그로기 원 밖 이탈 발동 · 긋기 방향 화살표)**: ① `goldSinks.ts` 암시장 상자 3종 유물 확률 A안 적용(`350G 0.05%` · `900G 0.15%` · `2,200G 0.3%`) ② `sim/items.ts` 나이트메어 잠긴 방 금고(`vault`) 유물 `0.5%` 드랍 추가(일반 `0%`, 그 외 일반 드랍처 `0%` 유지) ③ `render/combat.ts`·`main.ts`·`tutorial.ts` 전사 그로기 `hasUnsentCheck`로 완료 체크 잔여 틱 클릭 먹힘 수정, `warriorChargeCircle` 안전 클램프·`exitR` 공유, 원 안 차징 후 원 바깥 이탈 시 즉시 발동(원 안 해제 취소)·경계 점선/테더 시각화 ④ `render/meleeDefense.ts`·`combat.ts` 바바리안 정면 가로베기 및 `swipe` 파훼선 수직 절단 방향 화살표(시작점·화살촉·이동 셰브론) 추가. `Profile`·`sync.ts`·`firestore.rules` 무변경 |
| v0.66 | **neon-045 (개편 1/6 — 유물 드랍처 3곳 한정 · 암시장 상자 확률 · 네임드 상향 · UI/잔상 정리)**: ① `sim/items.ts`·`populate.ts` 전용 유물 드랍처를 나이트메어 보스(`1.5%`)·나이트메어 숨겨진 상자(`1%`)·암시장 상자 3곳으로 한정(일반 드랍/상자/잠긴 방/고블린 상인/이벤트 0%) ② `goldSinks.ts` 암시장 상자 3종 10만 분율 확률 재조정(`350G 0.015%` · `900G 0.03%` · `2,200G 0.1%`) ③ `sim/constants.ts` `NAMED_PCT` 상향(일반 6→10% · 나이트메어 20→28%) ④ `render/lobby.ts` `showTopEnter`로 `class` 탭 우상단 던전 입장 버튼 제거 ⑤ `main.ts` 전투 종료 → 탐험 화면 복귀 시 `defeatFx` 잔상 즉시 제거. `Profile`·`sync.ts`·`firestore.rules` 무변경 |
| v0.65 | **neon-044 (긴급 안정화 — 게임 시작 무반응 크래시 수정 & 골드 공방·파티·입력 버그 10건 수정)**: ① `main.ts` `goldSinks`/`workshopUi` 선언을 `createLobbyState` 앞으로 이동해 부팅 TDZ 크래시 수정 ② `doOpenCrate` `addToStash` 콜백 내 `c.nextItemId` 갱신으로 아이템 ID 중복 충돌 수정 ③ `GuestRun.preGoldSinks` 보관·`guestAbort` 원복 ④ 로비 기동 시 `hasPendingInRunGoldSinks` 잔류 출정 보험·축복 자동 정산 ⑤ `WorkshopUi.selId` 기반 재감정 선택 유지·페이지 상한 클램프 ⑥ 모달 전환(`closeGoldWorkshop`) 및 `resetAll`/`withdraw` `goldSinks` 초기화 ⑦ `window.blur` `primaryId` 고착 방어 ⑧ `goldSinks.ts` `isPlayableBase`·`cleanSavedOption`/`OPTION_NAME`/`clampOption`/`isArtifactId` 검증 및 모바일 보험 행 클리핑 보강. `src/sim/`·`Profile`·`sync.ts`·`firestore.rules` 무변경 |
| v0.64 | **neon-043 (골드 공방 2/2 완성 — 옵션 재감정 · 출정 1판 축복)**: ① 장비 옵션 재감정(`types.ts` `Item.rerollCount` · `items.ts` `rerollItemOptions`/`cloneItem`/`itemLines` · `profile.ts` `cleanItem` 0~3 정제: 최대 3회 `500G→1,000G→2,000G` · 직전 중복 방지 · 고유 스탯/유물/세트 유지 · 보험 장착 지문 자동 갱신) ② 출정 1판 축복(`goldSinks.ts` `BLESSINGS`/`applyBlessingToCamp`/`commitRunGoldSinks`/`settleRunGoldSinks` · `camp.ts` `cleanCamp` 상한 확장 · `profile.ts` `runXpGain`/`onEnd` `extraXpPct`: 축복 출정 후 4판 재충전 = 5판당 1회 / 10판 중 2판 가능 · 무기 연마 `400G`/성수의 가호 `400G`/황금의 축복 `500G`) ③ `render/goldSinksUi.ts` 4탭(`재감정·장비 보험·출정 축복·암시장 상자`) 완성 및 홈 `workshopActive` 배지 연동. 저장 키·`version: 3`·`sync.ts`·`firestore.rules` 무변경 |
| v0.63 | **neon-042 (골드 공방 1/2 — 출정 장비 보험 · 암시장 보급 상자 & 단계별 빛줄기 개봉)**: ① `src/goldSinks.ts`·`src/render/goldSinksUi.ts` 신설(`localStorage` `dungeonturn.goldSinks.v1` 보관 · `Profile`/`firestore.rules` 무변경) ② 출정 장비 보험(`commitRunInsurance` 지문 대조 · `settleRunInsurance` 사망 시 부위별 `50%` 확률 창고 귀환 · 11부위 개별/일괄 가입) ③ 암시장 보급 상자 3종(`350G`/`900G`/`2,200G` · 최대 3개 · 10분당 +1 자동 입고 `MM:SS` · 흔함→최종 등급 단계별 빛줄기 승급/폭발 개봉 연출 + 클릭/Space 스킵) ④ 로비 홈 「골드 공방」(단축키 `G`) 연동. `src/sim/`·`Profile`·`sync.ts`·`firestore.rules` 무변경 |
| v0.62 | **neon-041 (QA 개편 3/4 — 영웅 5직업·보스 3종 상태별 일러스트 & 일반 몬스터 역동 연출)**: ① 영웅 5직업 4상태 초상화 WebP 20종(5종 갱신 + `_{attack,hurt,dead}.webp` 15종) 및 `portraitImages.ts`(`HeroPortraitState`)·`portrait.ts`(`HeroFaceState.attackAge`)·`combat.ts` 연동 ② 보스 3종(`boneKing`·`fleshGolem`·`countVlad`) 4상태 투명 WebP 12종(3종 갱신 + `_{attack,hurt,dead}.webp` 9종 · 마젠타 잔여 0 · 떨어진 조각 0) 및 `monsterImages.ts`(`MonsterPose`·`hasMonsterPose`)·`monsterArt.ts`·`combat.ts` 연동 ③ 일반·네임드 몬스터 호흡·공격 돌진/안광·피격 뒤젖힘·그로기 비틀거림 + 전 몬스터/보스 처치 비차단 쓰러짐 소멸 연출(`drawDefeatFx` · `main.ts` `defeatFx`). `src/sim/`·`Profile`·`sync.ts`·`firestore.rules` 무변경 |
| v0.61 | **neon-040 (QA 개편 2/4 — 전투 시각 타격감 강화 · 실전 상황형 인터랙티브 튜토리얼)**: ① `render/slash.ts` `spawnHitImpact`(이중 충격파 링·4각 십자 섬광·참격 균열선·비산 파편 스파크)·`triggerHitZoom`/`getHitZoom`·방향성 킥 추가 ② `render/combat.ts` 카메라 줌 펄스·적 피격 물리 넉백/스쿼시&스트레치/강도별 백색 섬광·이중 초승달 베기·탄성 오버슈트 피해 숫자·초상화 피격 킥 강화 ③ `render/tutorial.ts`·`main.ts` 텍스트 4페이지 팝업 제거 → 전투 상황별(공격·스킬·방어·그로기) 실시간 스포트라이트 & 움직이는 고스트 시연 인터랙티브 튜토리얼 전면 개편 + 훈련장 「튜토리얼」 상시 실습 자동 유도. `src/sim/`·`Profile`·`sync.ts`·`firestore.rules` 무변경 |
| v0.60 | **neon-039 (QA 개편 1/4 — 상세창 대형 아이콘 · 유물 12종 고유 일러스트 · 마법사 가죽 & 지팡이/완드·유물 확장)**: ① `public/assets/items/art_*.webp`(유물 12종 고유 손그림) + `emberWand`/`frostWand`/`runicStaff`/`archmageStaff.webp`(총 16종 · ~150KB) 추가 및 `itemImages.ts` `ARTIFACT_TO_ICON`·`artifactId` 우선 조회 적용 ② `render/inventory.ts`·`lobby.ts`·`goblinShop.ts` 상세창 대형 아이콘 쇼케이스 프레임(PC·모바일 팝업·상인·보석 세공사) 및 전 화면 유물 고유 외형 전달 ③ `sim/items.ts`·`data.ts` 마법사 가죽(`LEATHER`) 착용 개방 + 신규 마법 무기 4종(`emberWand` 1×2·`frostWand` 1×3·`runicStaff` 1×4·`archmageStaff` 1×4) & 무기 스킬 2종(`emberBolt`·`frostLance`) 추가 ④ `sim/artifacts.ts`·`combat.ts` 신규 마법사 무기 유물 2종(`solarScepter` 태양의 홀 · `eternalStaff` 영겁의 대지팡이, 총 12종) 패시브 구현. `Profile`·`sync.ts`·`firestore.rules` 무변경 |
| v0.59 | **neon-038 (개편 3/3 — NPC 3명 손그림 초상화 & 칸 비율별 아이템 일러스트 70종)**: ① `public/assets/portraits/npc_{arcane,broker,jeweler}.webp`(512×512 손그림 유화풍 · 워터마크 0%) 추가 및 `portraitImages.ts`·`portrait.ts` 연동(11종 전원 WebP 프리로드) ② `public/assets/items/*.webp` 70종(칸 비율 8종 `1×1` 128×128 ~ `2×4` 256×512 투명 WebP · 총 ~509KB) 제작 및 `src/render/itemImages.ts` 신설(158개 `ITEM_BASES` 100% 정확한 칸 비율 매핑 · `drawItemIcon` 비율 유지 `contain` + 가방 회전 90° 렌더링) ③ `render/inventory.ts`·`lobby.ts`·`goblinShop.ts` 가방·주머니·드래그·장비칸·창고/상자·상인/세공사/고블린 매대에 일러스트 적용. `src/sim/`·`Profile`·`sync.ts`·`firestore.rules` 무변경 |
| v0.58 | **neon-037 (개편 2/3 — 근거리 3직업 전용 수행형 방어 & 고유 전투 메커니즘)**: ① `src/render/meleeDefense.ts` 신설(`isMeleePatternDefense`·`drawMeleeDefenseOverlay` — 리듬 타이밍 대기 제거, 전사 방패 각도 막기 가드 박스+외곽 안전존 / 바바리안 정면 가로베기 2D 선분 교차 절단 / 도적 그림자 스텝 사각지대 발판 밟기 + 키보드 방향키/Space/R 보조) ② `src/sim/types.ts`·`combat.ts` 근거리 3직업 고유 자원(`shieldMarks` 전사 방패 각인 0~3 · `rage` 바바리안 분노 0~100 광폭화/폭주 게이지 50% 환급 · `comboMarks`/`rogueEvade` 도적 약점 표식 0~3 폭발+독×2+연막 은신 회피) ③ `src/render/combat.ts`·`main.ts` 초상화 상단 `drawMeleeResourceBar` · 방어 오버레이 · 직업별 `drawCheckIntro` 연동. `Profile`·`sync.ts`·`firestore.rules` 무변경 |
| v0.57 | **neon-036 (개편 1/3 — 채팅 이력 정리 · 드랍/유물 1% 고정 · 탈출 경험치 너프 · 이벤트 22종)**: ① `src/online/social.ts` 접속 초기 스냅샷 기준 이전 전체·파티·귓속말 이력 숨김(시계 오차 방어) ② `src/sim/items.ts`·`populate.ts`·`sites.ts` 특수 파밍처(보스·숨겨진 상자·잠긴 방·고블린 상인·제단) 고등급 드랍 너프 및 나이트메어 유물 드랍 확률 `1%` 고정(`noArtifact` 중복 유물 롤 차단) ③ `src/sim/constants.ts`·`perks.ts` 탈출 경험치 너프(`RUN_XP_SCALE_PCT=70`·`ESCAPE_XP_BONUS_PCT=5`·`DEATH_XP_PCT=45`) ④ `src/sim/types.ts`·`sites.ts`·`inventory.ts`·`populate.ts` 신규 던전 이벤트 10종(총 22종, `SITE_COUNT` 일반 6/나이트메어 7, 이 판 쿨감·방어·상태이상 저항·행운·치명타 이벤트 버프 + 골드 주머니 비용 선택지). `Profile`·`sync.ts`·`firestore.rules` 무변경 |
| v0.56 | **neon-035 (개편 3/3 — 유물 전면 개편: 구 유물 제거 & 고유 패시브 전용 유물 10종)**: ① `src/sim/artifacts.ts` 신설(`ArtifactId`·`ARTIFACTS` 10종: 수호자의 눈물·시간의 모래시계·탐욕의 심장·불사조의 잿빛 망토·그림자 추적자의 장화·심연의 철갑·현자의 성좌관·처형자의 단두대·폭풍의 사냥꾼·별빛의 서) ② `profile.ts` `cleanItem`에서 `artifactId` 없는 구 유물 전부 삭제(환급 없음) ③ `items.ts` `makeArtifactItem`·`rollItem`/`rollItemOf` 일반 장비·보물 유물화 원천 차단 및 전용 유물 드랍·상세창 패시브 표기 ④ `inventory.ts`·`combat.ts` `GearBonus.artifacts`·`Hero.artCounters`·`hasActiveArtifact`로 10종 발동형 패시브 구현(무기 유물은 활성 손일 때만 발동) ⑤ `render/inventory.ts`·`main.ts` 가방·장비칸·스탯창·입장 제한 고유 유물 이름/패시브 표기. 저장 키·`version: 3`·`sync.ts`·`firestore.rules` 무변경 |
| v0.55 | **neon-034 (개편 2/3 — 신규 상인 2종 & 보석 세공사 매대 나열식)**: ① `src/merchants.ts` 신규 상인 2종 추가(`arcane` 마법 서적상 셀렌: 원거리·마법 무기·천 방어구 6칸/의뢰 4종 · `broker` 암시장 중개인 마르코: 장신구·배낭 4칸 + 일반 재료 2종 + 녹슨 열쇠/의뢰 4종/`brokerValuableBonusPct` 보물 판매가 +5/12/20%, `cleanMerchants` 자동 호환) ② `render/portrait.ts`·`portraitImages.ts` 전용 Canvas 2D 초상화(`drawArcaneMerchantFace`·`drawBrokerFace`, 404 WebP 요청 방지) ③ `render/lobby.ts`·`main.ts` 좌측 6인 NPC 카드 + 보석 세공사 오린 4세트 토글 버튼 제거 및 12종 매대 나열식 목록 개편 + 상인 탭 의뢰에 로비 가방 아이템 반영 ④ `render/quests.ts` 5상인 동적 높이. `Profile` 저장 키·`version: 3`·`sync.ts`·`firestore.rules` 무변경 |
| v0.54 | **neon-033 (개편 1/3 — 은신처 Lv 5·12종 & 훈련 스킬 10종·너프)**: ① `src/hideout.ts` `FACILITY_MAX=5` 확장·전 시설 버프 대폭 너프(침상 +5%/+10% · 모루 +5% · 연금술 +15% · 감정대 행운+50/판매+15% · 금고 150칸 · 서재 +15% · 훈련장 +20% · 지도 탁자 5단계) + 신규 시설 3종(`workbench` 방구 수리대 · `brazier` 정화의 화로 · `watchtower` 정찰 망루, 총 12종) ② `src/sim/camp.ts` Lv 30 추가 버프 절반 너프(120%→110%) · `search`(수색) base 30→10(Lv30 +11%) 대폭 너프 + 신규 훈련 스킬 4종(`fortitude` 인내 · `precision` 약점 간파 · `agilityTrain` 기민함 · `survival` 생존 본능, 총 10종) ③ `types.ts`·`inventory.ts`·`combat.ts`·`sim.ts`·`phases.ts`·`sites.ts`·`overlays.ts`·`profile.ts` 연동 ④ `render/hideout.ts`·`main.ts` 4탭(`[기본|전투|탐험|재료]`) + 훈련 스킬 2페이지 UI. 저장 키·`version: 3`·`sync.ts`·`firestore.rules` 무변경 |
| v0.53 | **neon-032 (패치 점검 안정화 & 밸런스/UX 개선)**: ① 레인저 던전 내 마지막 활 해제/비활 교체 차단(`inventory.ts` `wouldLoseLastBow`) ② 로비 창고+가방 재료·의뢰 물품 합산/소모(`main.ts` `lobbyInventoryItems`·`consumeLobbyItems`) ③ 도트·안개·지면 균열·자해 시 저체력 퍽·「불멸의 핵」 3세트 발동(`combat.ts` `hurtHero`·`피의 대가`) ④ 일반 던전 등급 제한에서 배낭(`bag`) 제외(`normalDungeonGearError`) ⑤ 방장 난이도 변경 시 게스트 준비 자동 해제(`case 'diff'`) ⑥ 훈련장 일시정지 중 DPS 경과 시간 동결(`frame` `rawDt`) ⑦ 마법사 다단(`multi`) 위험 구역 저스트 스텝 240ms·속도 보정(`rangedDefense.ts`) ⑧ 「왕의 수호」 3세트 첫 피격 무효 시 디버프·흡혈 동시 차단(`takeHit` 반환값) ⑨ 「진홍의 송곳니」 다단 히트 행동당 흡혈 18% 상한(`vampCap`) ⑩ 보석 세공사 중복 제작 경고·전체화면 `unlockEscape()`·스탯창 3세트 요약 축약(`render/inventory.ts`). `Profile`·`sync.ts`·`firestore.rules` 무변경 |
| v0.52 | **neon-031 (직접 QA 5/5)**: 장신구 제작 NPC 「보석 세공사 오린」 & 특수 제작 장신구 4대 세트(12종) — `src/sim/sets.ts` 신설(`JEWEL_SETS`·`JEWEL_RECIPES`·`activeJewelSet`·`equippedSetCount`·`canCraftRecipe`), `items.ts` 12종 전용 장신구(일반 드랍·갑옷상인 제외 · 상세창 세트 효과 표기), `inventory.ts`(`GearBonus.activeSet` · 황금의 손 행운+120/상자 +40%p), `combat.ts`(왕의 수호 첫 피격 무효 · 불멸의 핵 35% 이하 18% 회복+출혈/독/화상 해제 · 진홍의 송곳니 치명/완벽 반격 25% 흡혈), `render/portrait.ts`(`drawJewelerFace`), `render/lobby.ts`(상인 탭 4번째 카드 오린·4세트 탭·제작 UI), `render/inventory.ts`(스탯창 3세트 발동 표시), `main.ts`(`craftJewel`). `Profile`·`sync.ts`·`firestore.rules` 무변경 |
| v0.51 | **neon-030 (직접 QA 4/5)**: ① 골드 주머니 장비 전용 칸 분리(`EquipSlot` `'pouch'` 추가 · `ensureGoldPouch` 가방 미차지 · `render/inventory.ts` PC/모바일 전용 골드 바 · `myCardData` `bag`/`pouch` 제외로 Firestore 11칸 보안 규칙 유지) ② 몬스터 특색별 재료 10종 추가(`items.ts` `MONSTER_MATERIAL`·`BASE_MATERIAL_IDS`·`BOSS_MATERIAL_IDS`·`COMMON_MATERIAL_IDS`: 일반·네임드 7종 + 보스 확정 3종, 총 13종) ③ 은신처 시설 5종 추가(총 9종 · `hideout.ts`·`profile.ts`·`render/hideout.ts` 2탭+재료 현황 카드: 대장간 모루 피해+10% · 연금술 물약+35% · 보물 감정대 행운+120/판매가+25% · 대형 금고 창고 160칸 · 전술 서재 직업 경험치+30%, 기존 저장본 멱등 호환) |
| v0.50 | **neon-029 (직접 QA 3/5)**: ① 직업별 첫 전투 4단계 상세 튜토리얼(`src/render/tutorial.ts` 신설 · `main.ts` `openClassTutorial`/`Settings.seenClassTutorials`: 5직업 공격·스킬·방어·그로기·긴급 회피 가이드, 솔로 일시정지) ② 로비 허수아비 훈련장(`sim.ts` `trainingDummyDef`/`createTraining` · `combat.ts` 무피해/무한 체력/`forceTrainingGroggy` · `lobby.ts` 홈 「훈련장」 버튼 · `render/combat.ts` `drawTrainingDummy` · `tutorial.ts` 실시간 DPS/누적 피해/방어 숙련 HUD & 패턴 ON/딜체크·즉시 그로기·딜 초기화·가이드 버튼, 레인저 활 필수 장착 연동). `Profile`·파티 동기화 무변경 |
| v0.49 | **neon-028 (직접 QA 2/5)**: ① 장비·장신구·무기별 등급(평범~유물) 비례 고유 스탯(`items.ts` `itemInnateStat`·`inventory.ts` `recomputeHero`, 기존 보유 장비 자동 반영) ② 활 3계열 다양화 & 무기별 행동 속도(`data.ts`·`items.ts`·`combat.ts`: 단궁 11/+18% · 신규 곡궁 `recurveBow` 14/보통/「곡사 화살」 `curvedShot` · 장궁 19/-15%) ③ 레인저 활 필수 장착(`isBowWeapon`·`hasEquippedBow`·`rangerMissingBow`: 미장착 시 솔로·파티 입장 차단 및 던전 내 공격·스킬·조준 잠금) ④ 레인저 리듬게임 완전 삭제 → 순수 패턴 수행 「약점 표적 요격」(`src/render/rangerDefense.ts` 신설 · `render/combat.ts`·`main.ts`: 시간 내 표적 1~4개 사격 완파 시 즉시 Perfect 반격) |
| v0.48 | **neon-027 (직접 QA 1/5)**: ① PC 전체화면 잔상·화면 밀림·마우스 좌표 불일치 수정(`syncCanvasSize`·`fullscreenchange`·매 프레임 `setTransform`/`clearRect` 리셋·`pointerPos` 실시간 비율 매핑) ② 소셜 `내 정보` 카드 텍스트 넘침 수정(`social.ts` `drawMe` 클리핑·`fit`·동적 줄간격) ③ 일반 던전 유물/유일한 드랍 차단(`items.ts`·`populate.ts`·`sites.ts` 일반 최대 `legendary` 극저확률 · 나이트메어 최대 `artifact`) ④ 일반 던전 입장 등급 제한(`normalDungeonGearError` 장착·가방·주머니 최대 `rare`, 솔로·파티 공통) ⑤ 물러나기/원거리 긴급 회피 쿨타임 너프(`BACKSTEP_CD_TICKS=65`, 원거리 160%) ⑥ 원거리 기본공격 전 거리 명시(`combat.ts`) ⑦ 마법사 방어 안전 지대 고속 왕복 이동 난이도 상향(`rangedDefense.ts`) |
| v0.47 | **neon-026 (QA 2/2)**: 원거리 리듬게임 제거 + A안 위험 구역(탄도) 회피형 원거리 방어(`src/render/rangedDefense.ts` 신설 · `render/combat.ts`·`main.ts`) — 원거리 무기 장착 시 하단 리듬 노트 레인·슬링 패링·진자 왕복 완전 제거, 붉은 위험 구역(탄도/광역/연속 포격)과 안전 지대(Safe Pocket) 전술 회피 아레나 구현(클릭 대시·드래그·방향키/A·D·스왑 R). 적 난이도·나이트메어 비례 안전 지대 축소 + 고난이도 강공 이동 안전 지대 + 정중앙(별)/직전 저스트 스텝 Perfect 반격. sim 결정론·파티 동기화 무변경 |
| v0.46 | **neon-025 (QA 1/2)**: ① 장비 8등급 개편(`plain` 평범/흰/0옵 · `common` 흔함/초록/1옵 · `uncommon` 희귀/파랑/2옵 · `rare` 매우 희귀/보라/3옵 · `legendary` 전설적/주황/4옵 · `unique` 유일한/금/5옵 · `artifact` 유물/빨강/5옵+고유 · `named` 네임드/보라/3옵+특수 보라 오라 `drawNamedAura`, 기존 저장본 멱등 호환) ② 행운 스탯(`luck` 0~500 → 고등급 드랍 +0~5%, 전 장비·장신구 옵션 및 창고 정렬 추가) ③ 전 부위·장신구·배낭 신규 장비 46종 추가(`items.ts`) ④ 창고/인벤토리 카드형 스탯창 전면 개편(`drawStats`) + PC 마우스 호버/모바일 탭 상세 툴팁(`drawStatTooltip`) ⑤ 훈련 스킬 레벨업당 %·현재/최대 버프 명시(`camp.ts`·`main.ts`) |
| v0.45 | **neon-024**: 보스전 3단계 완성(협동 전용 기믹 & 3연속 슬링 패링) — ① 해골 왕 「왕의 3연 참격」(`bossTag: 'tripleSlash'`, 3방향 연속 이동 슬링 패링 + 예고 고스트 링, Perfect 완파 초대형 그로기 +1.5초/대방패 파쇄) ② 백작 블라드 2인 협동 「피의 낙인」(`BossBloodMark`, 낙인 거리 3 후퇴 + 동료 거리 1 타격 시선 분산 → 대무력화·4.5초 실체화 취약) ③ 살덩이 골렘 「협동 재생 차단」(2인 목표 65 · 합공 차단 시 반동 14%·초대형 그로기·전원 게이지 +50%) ④ 2인 레이드 스케일링(HP +45%·무력화 +35%) & 협동 보너스(+25G·재료 1개) (`boss.ts`·`combat.ts`·`render/combat.ts`·`main.ts`) |
| v0.44 | **neon-023**: 보스전 2단계 개편(2인 협동 레이드 · 2.B안 개인 보상 분리 지급) — `BossRaidState`/`BossRaidAlly` 추가(`types.ts`), 보스 합류(`sim.ts`·`combat.ts` `joinBossRaid`), 공유 보스/소환수 중복 틱 차단(`lastTick`/`lastCdTick`/`lastActTick`), 어그로 시스템(거리 1 ×1.4·무력화 가중·히스테리시스 교대 · 주 타깃 본 패턴 + 비타깃 견제 여파), 이탈/쓰러짐 시 레이드 유지(`leaveBossRaid`), 처치 시 참가자별 개인 전리품·경험치 분리 지급(`distributeRaidBossRewards`), 전투 우상단 `drawBossRaidPanel`(체력·거리·어그로) (`render/combat.ts`·`main.ts`) |
| v0.43 | **neon-022**: 보스전 1단계 개편(1.A안 조건 연동형) — `src/sim/boss.ts` 신설 + `BossState`·`hazardDist` 추가. 해골 왕(왕의 대방패 스왑 패링/무력화 파괴→그로기 · 2P 근위병 2기 소집 피해 -40%/지원 패링 격파), 살덩이 골렘(대지 강타 지면 균열 위험 거리 · 2P 심장 재생 무력화/끊기/투척 차단→반동 폭발·그로기), 백작 블라드(선혈 게이지·출혈 50% 흡혈·선혈 폭주 · 2P 6연타 적월의 핏빛 파도 파훼→실체화 취약 +30%). 전투 상단 보스 기믹 바·균열 바닥/트랙 경고·적 회복 수치 표시 (`render/combat.ts`·`main.ts`) |
| v0.42 | **neon-021**: 파티 멀티플레이 2차 안정화 & 협동 UX 개선 — ① 관전 중 쓰러진 파티원 `_slot` 시간·부활 바 복구 & `unwatch` 즉시 `sendView` 동기화 ② WebRTC `relink` 시 지난 `answer` 삭제 재협상·`disconnected` 4초 유예·`dc.onopen` 리스너 해제(`p2p.ts`) ③ `partyStep` 동시 사망 대칭 처리(`party.ts`, 난수·결정론 무영향) ④ 관전 탐험 전역 상태 오염 차단(`spectating`) ⑤ 잠긴 방·보스방·네임드·고블린 상인 파티 공유 알림(`sim.ts`) ⑥ 부활 진행 바(`drawRevivingBar`) ⑦ 공동 루팅 선택·팝업 자동 해제(`pruneMissingSel`) |
| v0.41 | **neon-020**: 로비·파티 입장 흐름 안정화 & 파티 탭 정비 — ① 하위 탭 우상단 입장 버튼 `triggerLobbyEnter()` 통일 및 파티 상태 동기화(`lobby.ts`·`main.ts`) ② 파티 합류 인원 0명 시 혼자 강제 입장 대신 대기 취소(나이트메어 200G 미차감) ③ `guestPrep` 준비 해제 `socialUi.busy` 우회 및 `joining` 대기 입력/팝업 차단 ④ 파티 탭 `PARTY_MAX` 슬롯 수정(4칸 오버스캔 버그 해소) 및 역할별 버튼 정리(`social.ts` `partyGo` 연결) |
| v0.40 | **neon-019**: 파티 UX 개선 (B-1 · B-2) — 게스트 로비 홈 방장 선택 테마·난이도(나이트메어 200G) 배지(`lobby.ts`), 탐험 화면 밖 파티원 방향·거리 포인터 & 쓰러짐 붉은 해골 긴급 구조 포인터/상단 배지(`render.ts`), 지도(`M`) 쓰러짐 맥박·남은 시간·전투 중 표기(`overlays.ts`). (`src/render/social.ts` 파티 탭 4칸 오버스캔·버튼 정리는 최신본 확보 후 반영 예정) |
| v0.39 | **neon-018**: 파티 멀티플레이 안정화 버그 8건 수정 — ① 로비 `Enter` 키 파티 입장/준비 통일(`triggerLobbyEnter`) ② 게스트 `watchNewCheck` 복구 ③ 쓰러짐(`downed`) 입력 차단·전투 UI/큐 정리 ④ 관전 모드 전투 연출(`watch.ev`·`spawnCombatVfx`·`drawSlash`) ⑤ 전투 중 사망 `drawEndBar` 복구 ⑥ 방장 던전 테마(`partyTheme`) 게스트 동기화 ⑦ 게스트 가방·주머니 `cleanItemList` 검증 ⑧ WebRTC 청크 파싱 방어 및 게스트 `acc` 시계 음수 역행 방지 (`src/render/social.ts` 파티 탭 4칸 오버스캔은 최신 기준본 확보 후 B 개선점과 함께 반영) |
| v0.38 | **neon-017**: 안정화 버그 7건 수정 + `resetCombatUiState` 단일화 — ① 고블린 상인 구매 `canFitInBag` 사전 검사(부분 합치기 증발·전액 차감 차단) ② 배낭 교체·해제 시 `goldPouch` 최우선 배치·바닥 드랍 차단 ③ 파티 게스트 `ensureGoldPouch` 넘침 방장 창고 오염 차단 ④ 슬링 패링 목표 원 직접 클릭 우회 차단 & 조기 투입 타이밍 해제 대기(`inSocket`) ⑤ 연속 공격 진자 왕복 `flushExpiredMultiBeats` 선행 정리·위상 꼬임 해소 ⑥ `Hero.goblinOpen` 영웅별 분리 & 조우/쓰러짐 시 닫기 ⑦ `dungeonGold → goldPouch` 직접 드래그 합산 + `resetCombatUiState` 단일화 |
| v0.37 | **neon-016**: 전투 슬링 패링 & 진자 왕복 연속 방어(좌클릭 탭 패링 제거 · 받아치기/휩쓸기/스왑/지원은 중앙 원→목표 원 넣기 + 테두리 쐐기·수축 링·일반 던전 점선 유도선 / 연속 공격은 좌↔우 진자 왕복 흘려내기 / 기본 공격 버튼 클릭 유지 · 휠↑↓ 거리·긴급 회피) / 마법사 「별자리 노드 결속(한 붓 잇기)」 마법진 개편(`spellCircle.ts`) / 속성별 대형 스펠 VFX 6종(`slash.ts`: 화염구·운석·서리·낙뢰·보호막·호밍 비전 미사일 + 화면 흔들림) |
| v0.36 | **neon-015**: 원거리 방어 개성화(레인저 「약점 요격 사격」·마법사 「비전 역장 & 대항 룬」·직업별 베기 잔상) / 적 패턴 중·직전 게이지 무관 「긴급 물러나기 회피」(일반 100%·보스 50%, 쿨타임 근접 1.5배·원거리 1.2배) / 인게임 골드 주머니(최대 500G·입장 전 충전 불가·탈출 합산·사망 소실) & 던전 금화 파밍 / 던전 내 암시장 고블린 상인 「그릭」(`goblinShop.ts`, 소모품+레어 이상·10% 유니크 거래) |
| v0.35 | **neon-014**: 다섯 번째 직업 「마법사」 정식 출시(`public/assets/portraits/mage.webp`, 지능 23·의지 20, 천 방어구 전용) / 주문력(지능+의지 `magicPowerPct`)·신규 디버프 `화상(burn)`·`마력 보호막(Hero.shield)` 흡수 시스템 가동 / C안 하이브리드 마법진 룬 시전(`spellCircle.ts`: 1탭 가이드 따라 그리기·숙련자 자유 그리기 70~135%·2탭/단축키 85% 즉시 시전, 룬 `─ △ Z ○`) / 마법 무기 5종·무기 스킬 3종·직업 스킬 5종·특수 퍽 10종·그로기 오망성(`별`) 「비전 붕괴」 추가 |
| v0.34 | **neon-013**: 원거리 공통 규칙(원거리 조우 3칸 · 거리 1=80% / 2=100% / 3=90%) / 레인저 정식 복귀(게이지 100% 시 흔들리며 조여드는 자동 조준 원 1클릭 85~135% · Q 88% 속사 · 단궁/장궁/석궁 · 직업 스킬 5종 · 특수 퍽 10종 · 그로기 `심장 관통`) / 전 직업 공통 `다가가기(Z/↑)`·`물러나기(C/↓)` 별도 버튼 분리(4개 행동 칸 온전 사용) / 사거리 시각화 A+B+C(3단 원근 바닥 구역선·0.22초 거리 보간·전술 거리 트랙 내 딜 배율+적 사거리 띠·거리별 깊이 대비/상태 배지) |
| v0.33 | **neon-012**: 전투 가독성 A+B+C+D 구현(판정 중·직후 0.4초 게이지 정지·내 차례 적 45% 전술 감속 / 선두 게이지 50%+ 다음 행동 예고 배지·적 평타 0.25초 돌진 / 왼쪽 `L.log` 미니 전투 피드 3~4줄 / 중앙 레인 위 1.2초 직전 결과 배너·70ms 히트스톱·디버프별 색상 베기) / 저주받은 성 고딕 타일 6종(`castle_floor_0~2`·`castle_wall`·`castle_wall_1`·`castle_wall_top`) 리뉴얼 및 보스방·큰 방 중앙 연속 금테 붉은 융단 적용 |
| v0.32 | **neon-011 (QA 7차)**: 던전 상자·시체·이벤트·미믹 직접 상호작용 통일(`interact` 명령·PC `E`/`F`/`Space`·모바일 버튼) / 바바리안 그로기 `두개골 분쇄` 너프(1~3타, 기본 2타·45~65%) / 선두 그로기 중 후위 지원 공격 취소·차단 / 이벤트 문턱 요구 스탯 상향(18~23) 및 나이트메어 차등(+5·-15%p) / 가방·창고 스택 아이템 `나누기`(`split` 명령) / 사망 시 자동 지급 제거(빈손) 및 로비 홈 `기본 보급품 수령` 수동 버튼(`Profile.supplyReady`) |
| v0.31 | **neon-010**: 두 번째 던전 테마 「저주받은 성」(`dungeonTheme`, 고딕 바닥/붉은 카펫/벽/문 4종 · `castleImages.ts`) 및 성 전용 몬스터 4종·네임드 영주 발레리안·보스 백작 블라드 추가 |
| v0.30 | **neon-009**: 탐험 화면 카메라 기본 1.5× 확대 및 옵션 `던전 확대`(1.0×~2.0×) 조절 추가(`layout.ts`, `render.ts`, `lobby.ts`, `main.ts`) / 로비 다크 판타지 선술집 배경 적용(`public/assets/bg/lobby_tavern.webp`, `lobbyBg.ts`) / 상인 탭 카드·의뢰 패널 초상화 확대(`lobby.ts`) |
| v0.29 | **neon-008**: 탐험 맵 던전 지형·오브젝트 14종 다크 판타지 손그림 에셋 적용(`public/assets/dungeon/*.webp`, `dungeonImages.ts`, `render.ts` — 석조 바닥 3종·입체 석벽/윗면·벽 그림자·잠긴 문·회전 포탈·상자 4종·유해·보따리·제단) / 영웅·파티원 직업 초상화 원형 메달 토큰 및 몬스터 19종 머리 아이콘 원형 메달 토큰(`monsterImages.ts drawMonsterHeadToken`) 통일 |
| v0.28 | **neon-007**: 직업 4종·상인 3종 다크 판타지 손그림 초상화 일러스트(`public/assets/portraits/*.webp`, `portraitImages.ts`, 체력 5단계 핏빛 비네트·피격/회복 번쩍임·쓰러짐 흑백) / 로그인 시 현재 접속 중인 전체 인원 수 집계(`getCountFromServer`) 및 로비 상단 바(`● 접속 N명`)·소셜 내 정보 카드 표시 / 몬스터 19종 앱 시작 시 선로딩·비동기 디코딩(`decode()`)으로 전투 조우 직후 도트 깜빡임 수정 |
| v0.27 | **neon-006 (QA 6차)**: 전투 판정 과녁 화면 정중앙 통일(일반·연속·지원·스왑 양쪽 동시 수렴, 좌/우 긋기 방향별 한쪽 등장, 오른쪽 끝 탭·별도 퀵스왑 제거 후 중앙 과녁 겸용) / 리듬 판정 창 전체 타이트화(`judge.ts`) / 일반·엘리트·나이트메어 몬스터 전체 강화(`monsters.ts`) / 직업별 그로기 피니시 기믹(그로기 시간 비례: 도적 약점 찌르기·전사 차징 승리의 일격·바바리안 수직 내려긋기 두개골 분쇄 + 전용 이펙트) / 탐험 의뢰 추적기 오른쪽 상단 이동(`render/quests.ts`) |
| v0.26 | **neon-005 (QA 5차)**: 첫 전투·첫 패턴 Space 씹힘 수정(`judge` 초기화·`startTick`·카드 해제 시각 정렬·이른 입력 잠금 방지·연속 공격 첫 박자 보장) / 붕괴 지형 삭제→원형 **저주의 안개**(자기장, 랜덤 탈출구 안개 안쪽 생성) / 던전 난이도 상향(고등급 드랍 소폭 너프·몬스터 강화·선두 패턴 빈도 1.3배·후방 유지) / 그로기 난도질(연속 드래그·연타, 타당 물리 70%×2~6타, 남은 시간 다른 행동 가능) / Google 본명·이메일 비노출 및 닉네임 설정·변경 시스템 |
| v0.25 | **neon-004 (QA 4차)**: 모바일·터치 전투 전용 `◎ 탭` 버튼 추가(받아치기·연속·지원, 화면 빈 곳 탭 유지) / `fontPx(size, maxPx)` 상한·실제 픽셀 줄간격·영역 클리핑으로 모든 화면의 텍스트 넘침·겹침 해소(`render.ts`·`social.ts` raw `ctx.font` 정리 포함) / 주요 수치·스탯·옵션·예상 피해 볼드 처리 |
| v0.24 | **QA 3차 (Claude 마지막 작업)**: 리듬 노트 판정 + 5등급(Perfect 0·Great -70·Good -40·Bad -20) / 스왑 성공 피해 0 · 후위 피해 50% / 키 Q W E F + 스왑 R · 모바일 몬스터 옆 스왑 버튼 · 일반 던전 긋기 방향 실루엣 / 판금 패널티 / 무기 '모든 스탯' → '물리 공격력' / 난이도 살짝 너프 / 의뢰 빠른 보기(탐험 J·로비 버튼, `render/quests.ts`) / 파티 연결 상태·해산 알림 / 창고 모두 넣기·종류 칩 삭제 / 결과 화면 광고·선물 아이콘 삭제(일일 보상은 상인 탭) / 글자 크기 옵션·PC 글씨 키움·능력치 칸 나열 / 보물 표기·칸 수 삭제 / PC 전체화면 ESC 잠금 |
| v0.23 | **QA 2차 (Claude)**: 옵션 최대치(스탯 3·모든 스탯 2·% 15, 예전 아이템도 불러올 때 잘림) / 글 겹침 해결 `drawLineBlock` / 회복 너프(물약 중심) / 이벤트 조건 재조정 + 4종(성소·쓰러진 모험가·보급 창고·검은 거울) / 나이트메어 강화 / 조우 거리 1칸 · 그림자 걸음 퍽 변경. **이후 Gemini 단독 개발** |
| v0.22 | **QA 반영 (Claude)**: 판정 레인·PC 행동 버튼 가운데·PC 탐험 단축 막대·처음 판정 설명 카드 / 체간→**무력화** 표기 / 물리·마법 계수 색 / 나이트메어 입장비 200G / 훈련 30레벨 / 창고 100개·정렬 창 / 스탯 15 기준. **화면 문구 규칙: '체간' 대신 '무력화', 피해 계수는 '물리 240%'(붉은색)·'마법 …%'(파란색), 훈련 스킬 수치는 화면에 쓰지 않는다** |
| v0.21 | **neon-003 머지**: 몬스터 일러스트 17종 추가 → 19종 완성 (전부 검증 통과: 떨어진 조각·마젠타 0) / Claude: 코드 묶음 스크립트 `npm run context` |
| v0.20 | **neon-002 머지**: 몬스터 이미지 에셋 로더(`monsterImages.ts`, 이미지 우선·도트 대체) + 해골 전사·해골 왕. 고블린은 AI 반짝이 표시가 남아 빼고 도트 유지 |
| v0.19 | **neon-001 머지**: 몬스터 19종 픽셀 아트(`monsterArt.ts`), 직업별 포트레이트 4종, 파티 탭 문구 / Claude: 결투 카드 배낭 칸 제외, 로비 숫자 키 1~6 = 카드 순서 |
| v0.18 | 직업 스킬 5개씩·2개 장착·계수 표시 / 스탯 설명(칩 탭) / **은신처**(침상·약초밭·지도 탁자·훈련장 Lv0~3) + 훈련 스킬 6종 / 던전 재료 드랍 / 로비 홈 파티 카드를 소셜 카드로 합침 |
| v0.17 | 보상형 광고(테스트)·일일 보상·재료 3종 |
| v0.16 | 퍽 30개를 전부 특수 효과로 교체, 퍽 발동 연출 |
| v0.15 | 아이템 종류 확장, 등급별 랜덤 옵션, 디버프 |
| v0.14 | 난이도·몬스터 등급·보스·네임드·미믹·잠긴 방·이벤트 선택지, 바바리안·도적, 직업 레벨 |
| v0.13 | 확성기·점검 화면·업데이트 알림, 경매장 3일, 부활 대가, 스테미너 조정, 파티 2명 |

### 6.3 알려진 한계·빚 (일부러 남겨 둔 것과 확인 못 한 것)

- `기획서.md`(1-1장 '지금 게임 한눈에')와 `참고/코드_참고서.md`는 **v0.93 기준으로 다시 맞췄고**(2026-12-18, claude-005), **v0.94~v0.96 변경까지 더했다**(claude-006~008). 앞으로 기능을 더하거나 바꾸면 3.3대로 두 문서의 해당 부분도 같이 고친다.
- **서버 검증 없음**: 던전 결과·드랍·거래·결투 점수는 모두 클라이언트가 계산한다(조작 가능). 정식 서비스 전에 Cloud Functions 필요. 지금은 친구끼리 쓰는 프로토타입 전제.
- **광고는 테스트 창**이다. 광고 수익은 아직 없다.
- **PC 폴더 동기화 안 됨**: 사용자 PC(`C:\Users\123\Desktop\DugeonTurn`)는 v0.13 상태이고, 최신은 GitHub에만 있다(Claude는 PC 연결이 안 됐다). 사용자는 `git pull`로 받으면 된다.
- 퍽 중 **그림자 회피·도끼 회수·연막탄**과 훈련 스킬 **지구력**(달리기)은 자동 플레이로 발동을 확인하지 못했다. 직접 해 보면 버그가 있을 수 있다.
- **파티 입장(QA 3차 3번)**: 코드상 원인은 '준비는 했지만 기기끼리 WebRTC 연결이 안 열림'이었다(방장 화면이 '준비한 파티원이 없다'로 보였다). v0.24는 연결 상태를 정확히 보여 주고, 실패 이유를 알리고, 다시 잇기만 했다. **TURN 서버가 없어서 통신사 데이터망끼리는 여전히 안 될 수 있다.** 고치려면 TURN 서비스(외부 서비스 = 사용자 허락 필요)가 있어야 한다. 또 `firestore.rules`가 콘솔에 게시돼 있어야 한다(거부되면 화면에 '서버 규칙' 이유가 뜬다).
- **v0.24 변경은 타입 검사·빌드·가짜 캔버스 그리기 검사(156화면)만 했다.** 실제 손 맛(노트 판정 창 넓이, 글자 크기 '아주 크게'에서 넘치는 곳, 모바일 스왑 버튼 위치)은 사용자 QA로 확인한다.
- **v0.22·v0.23 변경은 빌드만 확인했다.** 사용자가 직접 QA한다. 스탯 15 기준 + 회복 너프 + 나이트메어 강화가 겹쳐 **난이도가 크게 올랐을 수 있다** (전사 체력 133→108). QA에서 "너무 어렵다"가 오면 몬스터 수치(`MONSTERS`·`TIER_SCALE`)부터 본다.
- 조우 거리가 1칸이 되어 원거리 몬스터(해골 궁수·광신도)가 거리 이점을 잃었다. 원거리 직업을 다시 넣을 때 함께 다시 정한다.
- 실제 **휴대폰 플레이 확인**이 부족하다(레이아웃은 PC에서 모바일 배치로만 확인).
- 수치(비용·확률·계수·경험치)는 전부 **시작값**이라 플레이 테스트로 조정해야 한다.
- 장비 **제작·강화는 다음 챕터**로 미뤘다(재료만 먼저 도입됨).
- 오래된 채팅·귓속말을 지울 방법이 없다(서버 함수가 없어서). 화면은 최근 것만 읽는다.

### 6.4 남은 일 후보 (`기획서.md` 10장 "아직 반영되지 않은 것"의 요약)

- **게임 내용**: 직업 4종(워록·마법사·바드·치유술사)·마법·저주 도트 / 유물과 발동형 고유 효과 / 맵 테마·심층 하강·보험 / 지능·의지의 전투 효과 / 탐지력의 함정·숨겨진 방 / 처형 연출 / **강화·제작** / 안전 주머니 확장 / 상인 이야기·반복 의뢰 / 나이트메어 입장 조건 / 퍽 프리셋
- **소셜**: 파티 함께 싸우기·방장 넘기기·TURN 서버 / 콜로세움 체급 리그·판돈전 / 신고 처리
- **서버·보안**: Cloud Functions(리플레이 검증·드랍 서버 판정·세션 잠금·거래·점수) / 경매장 시세·검색
- **화면·그림**: 탐험 픽셀 아트·전투 일러스트·배경·최종 포트레이트 · **실제 휴대폰 플레이 확인**
- **결정 필요(사용자와 상의)**: 원거리 직업의 거리·선공권 규칙 / 파티 함께 싸우기 규칙

---

## 7. 일의 위험도

Claude와 번갈아 개발하지만 같은 시기에 같은 파일을 만지지 않으므로(3.1), '충돌'보다는 **'게임·저장 데이터를 깨뜨릴 위험'**으로 나눈다. 위험도 '높음'인 일은 사용자가 Claude 검증을 붙일 수 있다.

| 구분 | 예 | 하는 법 |
| --- | --- | --- |
| 낮음 | 문구 고치기, 수치 조정(15장 표), 새 이벤트·몬스터·아이템·스킬 추가, 그림 에셋, 한 화면 안의 UI 개선 | 바로 한다. 보고서에 바꾼 수치·문구를 적는다 |
| 보통 | 여러 화면에 걸친 UI 개편, 전투 규칙 변경(판정·게이지·피해 공식), 새 로비 탭, `main.ts` 입력 처리 변경 | 시작 전에 무엇을 바꿀지 한두 줄로 사용자에게 알리고 한다. 한 사이클에 하나만 |
| 높음 | **저장 형태(Profile·Item) 변경**, 파티 메시지·동기화 변경, `firestore.rules`, 난수 순서, 새 외부 라이브러리·광고 SDK, 파일 대규모 분할 | **먼저 사용자에게 물어본다.** 보고서 '위험 변경' 칸에 꼭 적는다 |

---

## 8. 사이클 체크리스트

**시작할 때**
1. 사용자에게서 **BASE 해시와 사이클 번호 NNN**을 받는다 (0.1). 최신 코드를 받아 BASE와 맞는지 확인
2. 이 문서와 관련된 `기획서.md` 장 읽기
3. 시킨 일이 모호하거나 위험도 '높음'(7장)이면 **먼저 한두 가지만 짧게 질문**한다 (한꺼번에 여러 개 묻지 않기)

**작업 중**
4. 한 번에 한 기능. 관련 없는 정리·리팩터링·포맷 변경 금지
5. 가능하면 타입 오류를 스스로 점검한다(미사용 import·변수, 타입 불일치, `noUnusedLocals`). 실행 환경이 있으면 `npm run typecheck`
6. 버튼·화면을 바꿨으면 **PC와 모바일 배치**를 모두 생각한다

**끝낼 때**
7. 바꾼 파일 목록을 정리한다 (새 파일·수정 파일·삭제 파일)
8. 저장 형태·파티 동기화·`firestore.rules`·난수 순서를 건드렸다면 보고서 '위험 변경' 칸에 적는다
9. `neon-NNN.zip`(0.2)과 `handoff/neon-NNN.md`(12장)를 만들어 드라이브에 올린다
10. 사용자에게 한국어로 **"neon-NNN.zip 업로드 완료, BASE=xxxxxxx"**, 무엇을 만들었는지, 어떻게 눌러 보는지, 아직 못 확인한 것을 짧게 보고

---

## 9. 하지 말 것 (요약)

- `main`·`claude/dev`·`claude-NNN`에 푸시, force push, 이미 푸시한 이력 수정 (muse도 마찬가지)
- BASE를 모른 채, 또는 옛 코드로 작업해서 zip을 만드는 것
- zip에 안 바뀐 파일을 넣는 것, `handoff` 보고서 없이 올리는 것
- 3.3을 건너뛰는 것 (버전·패치노트·`기획서.md`·6.2 표는 네가 고친다. 예전의 "고치지 마라" 문장은 폐기)
- `README.md`에 내용을 더하는 것 (게임 소개만, 사용자가 시킬 때만 고친다)
- 공유하는 글(문서·보고서·커밋 메시지·보고)이나 코드에 이모지·장식 기호를 쓰는 것
- `src/sim`에서 `Math.random`·`Date`·`Math.exp/pow`·DOM 사용, 기존 난수 호출 순서 변경
- 저장 키(`dungeonturn.profile.v1`)·`version: 3` 변경, 검증 없이 `Profile`에 필드 추가
- 메인 번들에 Firebase import, 사용자 허락 없는 의존성·SDK·외부 스크립트 추가
- 비밀 값 커밋, 사용자 데이터 외부 전송
- 큰 파일 일괄 포맷·이름 변경, `main.ts` 등 대형 파일 구조 개편(미리 상의 없이)
- 그리기만 고치고 눌림 판정(`hitXxx`)을 안 고치는 것
- 사용자가 시키지 않은 테스트 코드 작성, 시간 많이 드는 전체 테스트·스크린샷·긴 로그
- 한국어가 아닌 UI 글자·주석·커밋 메시지
- `src/` 코드에 제어 문자(NUL·`\x01` 등)를 날것으로 넣는 것 (`\u0001`처럼 이스케이프로 쓴다, 실패 대상)
- 리소스 요청서(4.9)의 경로·이름·크기를 마음대로 바꾸는 것

---

## 10. 배포할 때 (muse와 자동 점검이 하는 일 — 알아 두기만)

1. muse가 `neon-NNN` 브랜치에 올리면 GitHub Actions "점검"이 typecheck·build·손상 점검을 돌리고, 통과하면 코드 묶음을 갱신해 같은 브랜치에 커밋한다.
2. 통과하면 muse가 PR을 머지해 `main`에 합치고 자동 배포가 시작된다. 사용자가 "보류"라고 했으면 PR까지만 만들고 기다린다(이때 Claude가 검증할 수 있다).
3. muse가 배포 결과(success·failure)와 새 BASE를 알린다. 실패하면 오류 전문이 사용자에게 가고, 네가 다음 사이클에서 고친다.
4. 그래서 너는 보고서를 **정확하게** 써야 한다. 사용자가 무엇을 확인해야 하는지가 보고서에 있다.

## 11. 용어 사전

| 용어 | 뜻 |
| --- | --- |
| 익스트랙션 | 들어가서 모아 **탈출**해야 가져가는 방식. 죽으면 장비·전리품을 잃고 안전 주머니만 남는다 |
| 창고(Stash) | 로비에 보관하는 아이템. 판에 가져갈 건 가방·장비로 옮긴다 |
| 안전 주머니 | 죽어도 잃지 않는 3칸 (보물·반지·목걸이만) |
| 행동 게이지 | 차면 행동하는 전투 방식. 민첩이 빠르게 채움 |
| 체간 / 그로기 | 막기·받아치기로 쌓는 상대 균형 수치 / 0이 되면 무방비 상태 |
| 스킬체크 | 상대 공격에 맞춰 누르는 판정 (Perfect/Good/Miss) |
| 퍽 | 직업 레벨로 해금하는 특수 효과 패시브 (칸 최대 4개) |
| 훈련 스킬 | 모든 직업 공통 패시브, 해당 행동을 할수록 오르고 죽어도 유지 |
| 은신처 | 골드·재료로 시설을 올려 던전에서 상시 이점을 얻는 곳 |
| 페이즈 / 붕괴 | 던전이 바깥 방부터 무너지는 시간 제한 (4페이즈) |
| 네임드 | 낮은 확률로 나오는 특수 몬스터 (엘리트 이상, 전용 유니크 드랍) |
| 나이트메어 | 더 어려운 던전 난이도 (몬스터 등급 전부 등장) |

---

## 12. 핸드오프 보고서 (`handoff/neon-NNN.md`)

사이클마다 **새 파일 하나**를 만든다(기존 파일은 고치지 않는다 → 충돌 없음). zip 안 `handoff/neon-NNN.md`에 넣는다. 아래 틀을 그대로 쓴다.

```markdown
# neon-NNN 보고서

BASE: <main 최신 커밋 해시 7자리 이상>
요약: <한 줄. muse가 커밋 메시지에 그대로 쓴다>
날짜: YYYY-MM-DD

## 한 일
- (기능 단위로 2~6줄. 사용자가 읽는다고 생각하고 쉽게)

## 파일 목록
- 새 파일: src/…
- 수정: src/…
- 삭제: src/…   (DELETE.txt와 같게)

## 눌러 보는 법
- (어느 화면에서 무엇을 누르면 되는지)

## 확인한 것 / 못 확인한 것
- 확인: …
- 못 확인: …

## 위험 변경 (없으면 "없음")
- 저장 형태(Profile) / 파티 동기화 / firestore.rules(사용자 게시 필요) / 난수 호출 순서 / 새 의존성 / main.ts 대형 수정

## 문서에 반영한 것
- 이번에 고친 문서(패치노트·버전·기획서 몇 장·6.2 표)를 적는다
```

`파일 목록`은 **zip 내용과 정확히 같아야** 한다. muse가 이 목록과 실제 변경을 대조해서 다르면 올리지 않는다.
