# 어비스 본 (Abyssborn)

다크 판타지 2D 던전 익스트랙션 RPG **어비스 본 (Abyssborn)** (구 프로젝트명 DungeonTurn)입니다. 기획 내용은 `기획서.md`를 참고하세요. 그림은 모두 임시입니다.

> **다른 AI(Gemini 등)와 병행 작업할 때는 먼저 [`GEMINI.md`](GEMINI.md)를 읽으세요.** 브랜치 규칙(`main` 배포용 · Gemini가 사이클마다 새로 따는 `neon-NNN` · Claude의 `claude-NNN`), 지켜야 할 코드 규칙, 현재 진행 상황이 정리돼 있습니다. 구글 드라이브로 결과물을 받아 올리는 담당(muse)용 명령은 [`MUSE.md`](MUSE.md)에 있습니다.

## 바로 플레이

https://raybirdnest.github.io/DugeonTurn/

`main` 브랜치에 올라갈 때마다 GitHub Actions가 빌드해서 위 주소에 자동으로 배포합니다 (`.github/workflows/deploy.yml`). 처음 한 번은 저장소 **Settings → Pages → Source**를 **GitHub Actions**로 설정해야 합니다.

## 로컬 실행

Node.js 20.19 이상 또는 22.12 이상이 필요합니다 (Vite 요구 사항).

```bash
npm install
npm run dev        # 개발 서버 (브라우저에서 표시된 주소 열기)
npm run build      # 타입 검사 + 빌드
npm run typecheck  # 타입 검사만
```

URL 파라미터:

- `?class=warrior` 또는 `?class=ranger`: 직업 선택을 건너뛰고 바로 준비 화면으로
- `?seed=12345`: 같은 던전 재현
- `?latency=40`: 입력 지연 보정(ms). 판정이 늘 늦게 나오면 값을 올린다
- `?fast=1`: 페이즈 시간을 1/4로 줄인다 (붕괴·탈출 흐름을 빨리 확인할 때)

가로 화면을 기준으로 배치했습니다.

## 조작

PC(키보드·마우스)와 휴대폰 가로 화면 모두 됩니다. 오른쪽 위 네 모서리 꺾쇠 버튼으로 **전체화면**을 켜고 끌 수 있고, 아이폰은 사파리에서 공유 → **홈 화면에 추가**로 열면 전체화면 앱처럼 뜹니다. 기기에 맞춰 화면이 자동으로 바뀌고, 주소 뒤에 `?ui=mobile` 또는 `?ui=pc`를 붙이면 강제할 수 있습니다. 휴대폰을 세로로 들면 안내가 뜨고 게임이 잠시 멈춥니다.

**휴대폰 (가로 화면)**

- 탐험: 왼쪽 아래 방향 패드를 누르고 있으면 이동, 그 위 `달리기` 버튼으로 2칸씩 달리기. 오른쪽 아래 지도·가방·물약·교체 버튼
- 전투: 아래 행동 버튼 4개(기본 공격·직업 스킬·무기 스킬·직업 스킬 2)를 게이지가 차면 누른다. 그 위에 후퇴. 화면 정중앙 판정 과녁으로 노트가 모여든다(받아치기·다단 히트·지원·스왑은 양쪽 끝에서 동시 등장, 좌/우 긋기는 해당 방향 한쪽에서만 등장). 겹치는 순간 중앙 과녁 탭(스왑 판정 때는 스왑 겸용) 또는 방향 긋기로 대응한다. 오른쪽 아래는 스왑·물약·투척(전사·바바리안 손도끼, 도적 표창)
- 인벤토리: 왼쪽 창고·상자, 오른쪽은 `가방`/`장비` 탭으로 전환. 아이템을 누르면 상세 팝업, 두 번 누르면 빠른 이동(상자·창고 ↔ 가방), 끌면 미리보기가 손가락 위에 뜬다. 끌면서 탭 위에 올리면 화면이 바뀐다
- 판정이 늦게 느껴지면 로비 ⚙ `옵션`의 `입력 지연 보정`을 올린다. 글자가 작으면 `옵션`의 `글자 크기`


**탐험**

- 이동: WASD 또는 방향키. 누르고 있으면 이동 게이지(탐지력)가 찰 때마다 한 칸씩 이동 (기본 0.45초)
- `Shift` 또는 왼쪽 위 상태 줄의 달리기 알약: 달리기 켜기/끄기. 켜 두면 한 번에 2칸씩 가고 스테미너를 쓴다 (민첩이 높을수록 스테미너가 많고 빨리 찬다). 달리는 중이면 영웅 뒤로 바람 줄기와 금빛 고리, 숨이 차면 주황 고리와 땀방울
- 터치/마우스: 화면을 누르고 있으면 화면 중앙(플레이어) 기준으로 누른 방향으로 이동
- `1` 물약, `R` 무기 교체, `M` 지도, `B`/`I` 인벤토리, `J` 오른쪽 상단 의뢰 펼치기 (화면 버튼으로도 가능)
- 상자·시체·이벤트 ◆ 자리 위에 서면 화면 아래(모바일은 오른쪽)에 상호작용 버튼이 뜬다. 버튼 또는 `E`/`F`/`Space`로 직접 열며, 미믹도 상호작용할 때 깨어난다. 이벤트 선택지는 PC 숫자 키로 고르고 `Esc`로 지나간다. 잠긴 문은 녹슨 열쇠를 가방에 넣고 문으로 걸어가면 열린다
- 물약·손도끼·표창·열쇠·재료는 가방 칸을 차지하는 아이템이다 (1×1, 소모품 3개·재료 10개까지 겹침). 같은 종류 위에 끌어다 놓으면 합쳐지고, 2개 이상 쌓인 아이템을 눌러 `나누기`로 원하는 개수만큼 나눌 수 있다
- 던전에서 사망하면 장비·가방을 모두 잃고 빈손으로 로비에 돌아오며, 로비 홈의 `기본 보급품 수령` 버튼으로 최초 시작·사망 후 1회 기본 장비와 소모품을 받을 수 있다
- 아이템은 끌어서 옮길 수 있다: 가방·주머니의 원하는 칸, 장비 칸, 왼쪽 칸(버리기). 안 들어가면 자동으로 돌려서 넣는다
- 한 판은 4페이즈 최대 14분 15초(4분 30초·4분·3분 15초·2분 30초). 페이즈가 진행될수록 원형 **저주의 안개**(자기장)가 좁혀 오며, 안개 밖에서는 초당 지속 피해를 받는다. 탈출구는 1페이즈에는 없고 2페이즈 초반(5분 42초)부터 저주의 안개 안쪽에서 열린다(고정 탈출구 제외). 열린 탈출구 위에 서서 10초를 버티면 탈출 (움직이면 취소)
- 후퇴로 떼어 낸 몬스터는 20초 동안 `재정비`(하늘색): 쫓아오지 않고 다시 싸울 수 없다

**로비** (게임을 켜면 여기서 시작, 판이 끝나면 돌아옴)

- 홈: 가운데 영웅(레벨·경험치)과 큰 `입장` 버튼(또는 `Enter`), 그 위 던전 테마 `⛏ 지하미궁 | 🏰 저주받은 성`과 난이도 `일반 | ☠ 나이트메어`, 왼쪽 카드 `직업·퍽·스킬` · `창고·장비` · `은신처`와 아래 **채팅 상자**(전체·파티, 바로 쓰기), 오른쪽 카드 `상인` · `거래` · `소셜·파티`와 아래 **공지·패치노트 상자**, 오른쪽 위 골드 · `의뢰`(완료할 수 있는 수 표시, `J`) · 📢 확성기 · ⚙ 옵션 · 전체화면 · 현재 접속자 수(`● 접속 N명`). 키보드 `1`~`6` 화면(카드 순서: 직업 · 창고 · 은신처 · 상인 · 거래 · 소셜), `0` 옵션, `Esc` 홈
- 직업·퍽·스킬: 왼쪽에서 직업(전사·바바리안·도적)을 고르고, 오른쪽 `퍽` 보기에서 퍽 10개를 눌러 퍽 칸(최대 4칸)에 끼우고 뺀다. `스킬` 보기에서 직업 스킬 5개 중 2개를 골라 들고 간다(계수·예상 피해 표시). 위쪽 스탯 칩을 누르면 그 스탯이 무엇을 올리는지 나온다. 퍽·칸·스킬은 직업 레벨이 오르면 열린다
- 은신처: 침상·약초밭·지도 탁자·훈련장을 골드와 재료로 Lv 3까지 올린다. 오른쪽은 훈련 스킬 6종(모든 직업 공통)
- 확성기: 공지와 처음부터 지금까지의 패치노트. 새 버전이 배포되면 여기서 `새로고침`
- 옵션: 진동 끄기, 입력 지연 보정, 글자 크기(작게·보통·크게·아주 크게), 로그인·로그아웃, **닉네임 설정·변경**(Google 본명·이메일 비공개), 직업 초기화(장비를 창고로), 모든 기록 초기화, 회원 탈퇴
- 파티 (Google 로그인 필요, 임시로 2명까지): 친구를 초대하면 초대한 사람이 방장. 파티원은 홈에서 `준비`, 방장이 `파티와 입장`을 누르면 함께 들어간다. 방장 기기가 판을 돌리므로 방장은 화면을 켜 두어야 한다
  - 쓰러진 파티원은 옆에서 5초 가만히 있으면 살린다(90초 안에). 살리는 사람은 체력 절반을 쓰고(최소 1), 살아난 사람은 이 던전에서 최대 체력이 20%씩 준다(최저 60%)
  - 내 판이 끝나도 파티원이 남아 있으면 `관전하기`. 방장이 나가면 미궁이 닫힌다(경고창으로 확인)
- 직업: 지금은 전사만. 원거리 직업(레인저)은 규칙이 정리될 때까지 임시로 뺐다
- 직업: 카드를 눌러 직업 변경. 창고·안전 주머니·골드는 같이 쓰고 장비는 직업마다 따로 저장
- 창고·장비: 왼쪽 창고에서 끌어서 가방·장비 칸에 놓거나, 가방 물건을 왼쪽으로 끌어 창고에 넣기
  - `모두 넣기`: 가방의 장비·보물·재료를 창고로 (소모품은 다음 판 준비물이라 남긴다)
  - `정렬` 창에서 등급별·무기별·가치순·추가 스탯을 켜고 끈다. 켠 기준은 정렬 버튼에 보이고, 새 물건이 들어와도 계속 정렬된다
  - 가방 위 `정리`(작은 화면은 `가방 정리`): 큰 것부터 빈틈없이 다시 놓기 (던전에서도 됨)
- 상인: 왼쪽에서 상인을 고른다. 약초상 엘라(물약·손도끼), 대장장이 브론(무기), 갑옷장이 하넬(방어구·장신구). 가운데 `사기`/`팔기`, 오른쪽 의뢰
  - 장비는 레어까지. 우호도 Lv1 커먼 → Lv2 언커먼 → Lv3 레어까지 들여놓는다. 입고는 판이 끝날 때마다 바뀐다
  - 우호도는 의뢰(잡템 가져오기 · 몬스터 처치)를 끝내면 오른다. 처치 수는 탈출해야 반영된다
- 거래 (Google 로그인 필요, 로그인하면 기록이 계정에 저장됨)
  - 경매장: `사기`(매물 고르고 구매) · `팔기`(창고 물건 골라 가격 정하고 등록, 팔리면 수수료 10% 떼고 받음) · `내 물건`(내리기·대금 받기)
  - 1:1 거래: 상대 코드로 신청 → 수락 → 서로 창고 물건·골드 제안 → `이 조건으로 확정`(물건이 거래에 맡겨짐) → 둘 다 확정하면 교환
- 소셜 (Google 로그인 필요): `친구` · `채팅` · `결투장` · `파티`
  - 친구: `+ 코드로 친구 추가` → 상대가 수락하면 친구. 친구를 누르면 귓속말·거래 신청·결투·파티 초대·친구 끊기
  - 채팅: 전체·파티·귓속말. 아래 칸에 쓰고 Enter (2초에 한 번). 이름을 누르면 귓속말·친구 추가·차단·신고. 휠이나 ▲▼로 지난 글
  - 결투장: `결투 카드 올리기`(지금 직업의 장비) → 상대를 골라 `도전`. 상대 장비로 만든 고스트와 싸운다. 소모품 없음, 아이템을 잃지 않음, 점수만 오간다. 항복은 두 번 누르기
  - 파티: 친구 목록에서 `파티 초대`(초대한 사람이 방장) → 상대가 수락 → 홈에서 준비·입장. 최대 4명
- 로비에서 바꾼 것은 바로 이 브라우저에 저장된다. ⚙ 옵션의 `모든 기록 초기화`로 지울 수 있다

**전투** (행동 게이지가 차면 행동을 직접 고른다. 미리 누르면 무시된다)

| 행동 | 키보드 |
| --- | --- |
| 기본 공격 (사거리 밖이면 다가가기) | `Q` |
| 직업 스킬 | `W` |
| 무기 스킬 | `E` |
| 이동 (근접 무기: 다가가기 / 원거리 무기: 물러나기) | `F` |

적 스킬 대응 (게이지와 상관없이)

| 적 스킬 | 대응 | 키보드 |
| --- | --- | --- |
| 단일 강타 | 양쪽 파란 노트가 중앙 과녁에 겹칠 때 스왑 (Miss만 아니면 피해 0) | `R` / 중앙 클릭 |
| 범위 공격 | 왼쪽·오른쪽에서 오는 노트에 맞춰 해당 방향 드래그 | `A`/`←`, `D`/`→` |
| 다단 히트 | 양쪽 노트가 중앙 과녁에 겹칠 때마다 터치 | `Space` / 중앙 클릭 |
| 차지·강공 | 양쪽 노트가 중앙 과녁에 겹칠 때 터치 (받아치기) | `Space` / 중앙 클릭 |
| 후위 지원 공격 | 양쪽 노트가 중앙 과녁에 겹칠 때 터치 (후위 피해는 절반) | `Space` / 중앙 클릭 |

그로기 피니시(직업별 · 그로기 시간 비례): **도적** 약점 원 정중앙 클릭·터치(찌르기) · **전사** 차징 원 꾹 누르기 후 긋기(`Space` 홀드→떼기, 승리의 일격) · **바바리안** 위→아래 수직 내려긋기(`↓`/`S`/`Space`, 두개골 분쇄).

판정 등급: Perfect(피해 0 + 반격) · Great(-70%) · Good(-40%) · Bad(-20%) · Miss(그대로). PC 전체화면에서는 ESC로 전체화면이 풀리지 않는다(나가려면 ESC 길게 또는 전체화면 버튼).

- `1` 물약, `2` 손도끼(전사), `X` 후퇴. 화면 오른쪽 아래 버튼으로도 가능
- 사망하거나 탈출하면 `R` 또는 화면 터치로 로비로 돌아간다

## 구현된 것

**1단계**

- 시드 기반 절차 생성 던전, 안개 시야와 탐험 기록, 방 진입 시 몬스터 활성화
- 입력 로그, `replay()`, `stateHash()` (서버 검증 준비)

**2단계**

- 직업 2종(전사, 레인저)과 스탯 커브(구간 표, 정수 계산)
- 탐험 이동도 행동 게이지: 탐지력이 충전 속도를 정하고, 몬스터는 각자의 이동 속도로 다가옴
- 조우: 보이는 몬스터가 3칸 안에 들어오면 그 칸 수가 전투 시작 거리. 안 보이던 몬스터가 갑자기 붙으면 기습(몬스터 선공)
- 전투: 민첩에 따른 행동 게이지, 예약 순서(직업 스킬 → 무기 스킬 → 기본 공격) 자동 사용
- 거리 1~3과 사거리: 근접은 다가가고, 활은 거리 1에서 피해 절반이라 물러나거나 스왑. 원거리 무기는 선공권
- 스킬체크 4종 + 후위 지원 공격, 판정 3단계(Perfect 70% / Good 35% / Miss 0% 경감, 받아쳐도 피해는 0이 아님), 판정 창 하한 보장
- Perfect 시 반격(받아치기는 더 강함), 체간이 바닥나면 그로기(3초 치명타)
- 몬스터의 방어 숙련도: 내 공격을 확률로 막음. 재주와 장비 코스트가 확률을 낮춤
- 무리 전투: 몹 수만큼 나뉜 체력 바, 선두가 쓰러지면 후위가 앞으로(거리 +1), 전투 중 다가온 몬스터는 증원으로 합류
- 수동 개입: 무기 스왑, 물약, 손도끼, 후퇴(탐지력·거리 기반 성공률)
- 블랙서바이벌식 전투 화면 배치 (임시 그림)

**3단계**

- 5페이즈 던전 붕괴: 4분·4분·3분·2분 30초·2분. 페이즈와 남은 시간은 탐험·전투 화면 모두에 항상 표시, 전투 중에도 시간이 흐름
- 페이즈가 넘어갈 때 바깥쪽 방부터 무너짐 (30초 전 경고, 다음에 무너질 방은 주황색). 무너진 곳은 들어갈 수 없고, 안에 있으면 1초마다 피해. 5페이즈가 끝날 때 던전에 남아 있으면 사망
- 페이즈마다 랜덤 위치에 탈출구 1~2개 (마지막 페이즈 2~3개), 그 페이즈 동안만 열림
- 탈출: 탈출구 위에서 15초 충전. 시작하면 소리가 퍼져 주변 몬스터가 깨어나고, 빠른 추격자가 등장 (처치 시 레어 이상 2개)
- 지도: 행동 게이지와 무관하게 열람, 현재 위치는 정확히, 지나간 길 표시, 탈출구는 실제 위치를 포함하는 원으로만 대략 표시
- 아이템: 장비 23종(부위·재질·무게), 등급 커먼·언커먼·레어·유니크, 등급별 랜덤 옵션(최대 5개 규칙 안), 유니크 전용 스탯. 페이즈가 오를수록 좋은 등급 확률 상승
- 드랍: 방마다 상자(밟으면 열림, 물약이 나오기도 함), 몬스터 처치 시 확률 드랍
- 가방: 12칸, 무게 10을 넘으면 맵 이동 속도 감소(후퇴 확률에도 반영). 사망하면 모두 잃고, 탈출하면 확보한 전리품 요약

**4단계**

- 루팅: 보물상자(2~4개)와 몬스터 시체를 열면 아이템이 하나씩 차례로 드러난다. 등급이 높을수록 오래 걸리고, 레어는 파란 불꽃, 유니크는 금빛 빛줄기와 화면 번쩍임
- 칸 인벤토리: 가방 6×5칸(장비의 가방 칸에 배낭을 끼우면 등급에 따라 40·45·50·60칸), 아이템마다 크기가 다름 (반지 1×1, 한손검 1×3, 갑옷 2×3 등). 보기·가져가기·모두 가져가기·버리기(발밑에 쌓임)·장착·교체
- 장비가 스탯에 반영: 랜덤 옵션, 방어도(받는 피해 감소), 장비 코스트(상대가 받아치기 어려움), 유니크 옵션(판정 창·반격 피해·후퇴 확률)
- 안전 주머니 3칸: 보물·반지·목걸이만, 죽어도 남는다
- 비싼 잡템(보물) 5종, 무게 시스템 제거
- 준비 화면과 창고: 탈출하면 장비 유지 + 가방은 창고로, 죽으면 안전 주머니만 남고 다음 판은 기본 장비

**4.5단계**

- 끌어다 놓기: 누르면 상세 보기, 8px 이상 움직이면 끌기. 놓기 전 초록·빨강 미리보기
- 자동 회전: 그대로 안 들어가면 돌려서(잡은 칸도 같이 회전), 그래도 안 되면 격자 안으로 밀어 넣거나 옆 칸을 찾는다. 회전 버튼 없음
- 로비: 직업·창고·장비·상점 탭, 골드(처음 100), 구매·판매, 장비 상자 개봉 연출

**4.6단계**

- 소모품 칸 아이템화: 물약·손도끼가 1×1 아이템(최대 3개 겹침). 루팅·창고에서 꺼낼 때와 끌어다 놓을 때 자동으로 합치고, 쓰면 가방에서 1개씩 줄어든다
- 안전 주머니에는 소모품을 넣을 수 없고, 사망하면 가방 속 소모품도 잃는다. 상점에서 산 소모품은 창고로 들어간다
- 예전 저장본의 소모품 개수는 창고 아이템으로 바뀐다. 읽을 수 없는 저장본은 백업 후 새로 시작

**4.7단계 (모바일 가로 화면)**

- `100dvh`·안전 영역·확대/선택 방지, 고해상도는 2배까지, 세로 화면 안내와 일시 정지
- 터치 영역 44px 이상·글자 12px 이상, 방향 패드와 엄지 버튼, 전투 버튼 엄지 배치·짧은 스와이프
- 2패널 인벤토리(가방/장비 전환), 상세 팝업, 더블탭 빠른 이동, 끌기 미리보기 56px 띄우기
- 작은 화면용 로비·상점, 입력 지연 보정 조절(로비 직업 탭, 브라우저에 저장)
- `shadowBlur` 빛 효과를 가벼운 테두리로 교체

**4.8단계**

- 전투 행동 직접 선택(기본 공격·직업 스킬·무기 스킬·이동, 예약 불가), 행동 버튼이 게이지와 함께 빛나고 쿨타임·사거리를 보여 준다
- 타격 연출: 기술 이름, 베기·화살 궤적, 피해 숫자(치명타·막힘), 맞은 상대 번쩍임·흔들림, 내가 맞으면 붉은 궤적·초상화 흔들림·화면 가장자리 붉은 테두리, 회피·회복 표시
- 이동 0.45초(남은 게이지 이월), 달리기 토글(2칸)과 민첩 스테미너, 몬스터 이동 속도도 같은 비율로
- 후퇴 후 재정비 20초 (쫓아오지 않고 재전투·증원 합류 불가)
- 4페이즈(6·5·4·3분), 첫 탈출구는 2페이즈 중반, 던전 96×64·방 22개·몬스터 약 40마리
- 상인 3명과 우호도·의뢰(잡템·처치), 판마다 입고, 장비는 레어까지. 장비 상자는 없앰
- 소셜 탭 자리, 저장본 v3 (예전 저장본 자동 변환)

**4.9단계**

- Firebase 연동: Google 로그인, 프로필(창고·골드·상인) 서버 저장, 보안 규칙 `firestore.rules`. Firebase SDK는 첫 화면 뒤에 따로 불러온다
- 경매장(즉시 구매가)과 1:1 거래(맡김 → 양쪽 확정 → 교환, 취소하면 환불)
- 둠 스타일 포트레이트: 체력이 줄수록 얼굴이 피범벅(5단계), 맞으면 찡그림, 평소 두리번, 쓰러지면 X 눈. 상인 얼굴 3종
- 전투 로그·상대 정보·능력치 글, 탐험 글 HUD와 실시간 알림을 없애고 얼굴·막대로 대신
- 전체화면 버튼, 홈 화면 설치(manifest·아이콘), 창고 정렬, 원거리 직업 임시 제외

**4.90단계 (v0.90 · Gemini NEON 069 — 출정 선택 별도 창·테마 일러스트 3종 · 레인저 조준 원 · PC 탐험 UI 정렬 · 탈출 10초 · 공방 겹침 최소화)**

- 출정 선택 모달 & 3종 테마 일러스트 (`public/assets/bg/theme_{dungeon,castle,inferno}.webp` 3종 · 신규 `src/render/sortieModal.ts` · `src/render/lobby.ts` · `src/render/tutorial.ts` · `src/main.ts`): 로비 홈의 테마·난이도 칩을 제거하고 던전 입장 시 전용 일러스트·보스/몬스터 요약·게스트/파티 연동이 포함된 「출정 선택」 창을 열도록 개편
- 전투·탐험 QA 패치 4종 (`src/render/combat.ts` · `src/render/layout.ts` · `src/render/render.ts` · `src/render/quests.ts` · `src/sim/constants.ts` · `src/sim/types.ts` · `src/sim/combat.ts`): ① 레인저 조준·그로기 수축 원 정중앙 점(`2px`)까지 수축 ② PC 탐험 하단 단축 막대 폭/중앙·무기 교체 기호·우상단 전체화면/의뢰·달리기/상호작용 정렬 수정 ③ 탈출 충전 시간 15초→10초(`EXTRACT_TICKS = 100`) 단축 ④ 플레이어 공격 패턴 수행 중 적 방어 패턴 2.8초 보류(`HERO_ATTACK_HOLD_TICKS`) 및 공격 직후 0.6초 전환 호흡(`HERO_ACT_PAUSE_TICKS`)으로 패턴 겹침 최소화 (`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules`·난수 호출 순서 무변경)

**4.89단계 (v0.89 · Gemini NEON 068 · QA 개편 7/7 — 전직업 퍽 50종 손그림 아이콘 제작 및 직업 탭·로비 홈 장착 표시)**

- 전직업 퍽 50종 손그림 아이콘 & 로비 홈 장착 스트립 (`public/assets/perks/*.webp` 50종 · 신규 `src/render/perkIcons.ts` · `src/render/lobby.ts` · `src/main.ts`): 5개 직업 × 10종 퍽 총 50종 전체를 다크 판타지 유화풍 `128×128` WebP 아이콘(총 ~213KB · 워터마크 0)으로 제작해 앱 시작 시 선로딩(`preloadPerkIcons`)하고, 로비 직업 탭 퍽 장착 칸/목록과 로비 홈 장착 스킬 2종+퍽 4종 미니 아이콘 스트립(PC 호버·모바일/PC 클릭 상세 툴팁 및 직업 탭 바로 이동)에 PC·모바일 공통 적용 (`src/sim/`·`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경)

**4.88단계 (v0.88 · Gemini NEON 067 · QA 개편 6/7 — 전직업 액티브 스킬 25종 손그림 아이콘 제작 및 UI 연동)**

- 전직업 액티브 스킬 25종 손그림 아이콘 (`public/assets/skills/*.webp` 25종 · 신규 `src/render/skillIcons.ts` · `src/render/lobby.ts` · `src/render/combat.ts` · `src/main.ts`): 5개 직업 액티브 스킬 25종 전체를 다크 판타지 유화풍 `128×128` WebP 아이콘(총 ~108KB · 워터마크 0)으로 제작해 앱 시작 시 선로딩(`preloadSkillIcons`)하고, 로비 직업 탭 스킬 장착 칸/목록과 전투 하단 행동 버튼 4칸(직업 스킬 1·2 전용 아이콘 + 기본 공격·무기 스킬 장착 무기 아이콘 + 가독성 스크림)에 PC·모바일 공통 적용 (`src/sim/`·`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경)

**4.87단계 (v0.87 · Gemini NEON 066 · QA 개편 5/7 — 연금술 작업대 「공허 주머니」 3종 제작 & 사망 시 봉인 아이템 보존)**

- 연금술 작업대 「공허 주머니」 3종 (`src/sim/voidPouch.ts` 신설 · `public/assets/items/voidPouch{S,M,L}.webp` 3종 · `src/sim/types.ts`·`items.ts`·`inventory.ts` · `src/profile.ts`·`online/online.ts`·`hideout.ts` · `src/render/itemImages.ts`·`hideout.ts`·`inventory.ts`·`render.ts` · `src/main.ts`): 은신처 6번째 `연금술` 탭에서 연금술 작업대 Lv 1/2/3 해금으로 소형(1×1 · 2칸 이하) · 중형(1×2 · 4칸 이하) · 대형(2×2 · 크기 무관) 공허 주머니를 제작한다. 던전 탐험 중 드래그&드롭 또는 상세창 `공허 봉인`으로 아이템 1개를 봉인할 수 있으며, 사망 시 주머니가 소멸하며 봉인 아이템을 창고로 자동 보존하고, 탈출 시에는 봉인 아이템을 창고로 보관하고 주머니를 빈 상태로 유지해 재사용한다 (`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules`·난수 호출 순서 무변경)

**4.86단계 (v0.86 · Gemini NEON 065 · QA 개편 4/7 — 근거리 3직업 공격 손맛 기믹 & PC·모바일 UI 정돈)**

- 근거리 3직업 공격 손맛 개선 A안 (`src/render/meleeAttack.ts` 신설 · `src/sim/types.ts` · `src/sim/combat.ts` · `src/render/combat.ts` · `src/main.ts`): 내 차례에 몬스터 위로 황금/공격 톤 기믹을 전개한다(전사 검기 수축 링 타이밍 탭 · 바바리안 차지 스위트스팟 떼기 · 도적 급소 마크 2곳 빠른 탭). 성공 시 피해 120% + 직업 고유 자원 추가(방패 각인 +1 · 분노 +15 · 약점 표식 +1), 일반 완수 100%, 행동 버튼 2탭 또는 단축키(Q/W/E/F) 재입력 시 90% 빠른 즉시 공격을 지원한다 (`src/sim/` 난수 호출 순서·저장 형태 무변경)
- PC·모바일 UI 정돈 (`src/render/lobby.ts` · `inventory.ts` · `hideout.ts` · `goldSinksUi.ts` · `social.ts` · `trade.ts`): PC 와이드 해상도 확대 상한(`1.08`) 및 중앙 스테이지 폭 상한(`1360~1420px`) 적용으로 좌우 과도한 공백을 해소하고, 로비 홈 카드 부제목 간결화 및 2줄 자동 줄바꿈, 모바일 상인 서비스·소셜 탭 폭 배분을 정돈했다 (모든 화면 그리기·판정 배치 함수 공유 유지)

**4.85단계 (v0.85 · Gemini NEON 064 · QA 개편 3/7 — 이모지 전면 제거 및 자동 점검 규칙 전환)**

- 게임 내 이모지·장식 기호 전면 제거 (`src/` 27개 파일 · 총 408개 제거): 전투·로비·인벤토리·은신처·상인·거래·소셜·튜토리얼·탐험·운영자 콘솔·패치노트 전체에서 이모지와 장식 기호(`U+1F000~U+1FAFF`, `U+2600~U+27BF`)를 전면 제거하고 한국어 라벨과 단색 기호(`◆`·`◈`·`◎`·`×`)로 통일했다. `drawLineBlock`(`theme.ts`)·`itemLines`(`items.ts`)·`collectGearOptLines`(`inventory.ts`)의 특수 효과 접두사를 `◆`/`◈`로 일치시켜 기존 자동 줄바꿈과 강조 색상을 유지했다
- 자동 점검 및 개발 규칙 전환 (`scripts/check-diff.mjs`, `GEMINI.md`): `check-diff.mjs`의 기존 '이모지 감소 경고'를 **이모지 추가 금지**(`src/` 수정·신규 파일 0개 강제, 기타 문서 신규 추가 금지)로 전환하고 `GEMINI.md` 0.3·4.5·9장에 이모지 금지 규칙을 명문화했다 (`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules`·시뮬레이션 난수/계산 로직 무변경)

**4.84단계 (v0.84 · Gemini NEON 063 · QA 개편 2/7 — 로비 화풍 아이콘 12종 전면 교체)**

- 로비 UI 다크 판타지 손그림 아이콘 12종 제작 및 적용 (`public/assets/ui/*.webp`, `src/render/uiIcons.ts`, `src/render/lobby.ts`, `src/main.ts`): 128×128 투명 RGBA WebP 12종(`helm` 직업 투구 · `chest` 창고 보물 상자 · `camp` 은신처 화로 모루 · `coin` 상인 금화 주머니 · `scale` 거래 황금 천칭 · `guild` 소셜 길드 인장 · `gear` 옵션 고딕 톱니 · `news` 공지 밀랍 두루마리 · `quest` 의뢰 봉인서 · `training` 훈련장 허수아비 · `dungeon` 던전 입구 아치 · `swords` 교차 대검)을 추가하고, 앱 시작 시 비동기 선로딩(`preloadUiIcons`) 및 로비 홈 6종 카드·상단바(옵션/공지/의뢰/입장)·홈 소식 헤더·던전 입장/훈련장 버튼에 전면 교체했다 (`src/sim/` · `Profile` · `sync.ts` · `firestore.rules` 무변경)

**4.83단계 (v0.83 · Gemini NEON 062 · QA 개편 1/7: 상세창 자동 줄바꿈 · 등급 중복 제거 · 전투 알림 분리 · 긋기 시인성 · 저주받은 성 좌우 벽 개선)**

- 아이템 상세 정보 잘림 해소 및 등급 중복 제거 (`src/render/theme.ts`, `src/render/inventory.ts`, `src/render/goldSinksUi.ts`, `src/render/hideout.ts`): `drawLineBlock`을 자동 줄바꿈·특수효과 전폭 배치·짧은 옵션 한정 2열 압축 구조로 개편하고 `inventory.ts` 긴 제목 자동 축소를 추가해 `...` 잘림을 제거했으며, 암시장 상자 개봉·재감정·대장간 상세의 `[등급]` 중복 표기를 수정했다
- 전투 시인성 개선 (`src/render/combat.ts`, `src/render/meleeDefense.ts`): 세트/유물/퍽/기믹 발동 알림(`drawPopups`)을 몬스터 영역 바깥(오른쪽 전용 슬롯, 협동 레이드 패널 회피 · PC/모바일 공통)의 스택형 카드로 분리해 겹침을 제거했고, 바바리안 가로베기·그로기 내려긋기·슬링 긋기 패턴에 암색 외곽 Halo·고대비 청록/황금 가이드·이중 이동 화살표를 적용해 붉은/화염 몬스터 위에서도 선명하게 보이도록 개선했다
- 저주받은 성 좌우 벽 타일 개선 (`public/assets/castle/castle_wall_top.webp`, `src/render/render.ts`): `castle_wall_top.webp`를 짙은 흑요석 석재 윗면으로 교체하고, 열린 방과 맞닿은 좌·우·하단 성벽 경계에 입체 석재 난간(코니스)·줄눈 및 인접 바닥 측벽 그림자를 추가해 바닥과 뚜렷이 분리했다 (`src/sim/` · `Profile` · `sync.ts` · `firestore.rules` 무변경)

**4.82단계 (v0.82 · Gemini NEON 061 · 3번째 던전 테마 「🔥 불타는 심연 (지옥)」 2/2 완성: 말로크 보스 기믹·4상태 포즈 · 용암 균열 기믹 · 지옥 재료 2종·대장간 연계)**

- 지옥군주 말로크 정식 보스전 기믹 & 2인 협동 레이드 편입 (`src/sim/boss.ts`, `src/sim/types.ts`, `src/sim/combat.ts`, `src/render/combat.ts`): 파괴 부위 「흑요석 화염 갑각」(피해 -25% · 스왑/무력화/투척 파괴 시 과열 취약 +30% + 그로기), 업화 게이지(화상 시 가속 · 100 도달 시 업화 폭주 + 용암 균열), HP 50% 이하 2페이즈 「심연 업화 대폭발」(5연타 · 파훼 시 갑각 대파손 + 과열 취약) 및 주기적 용암 분출 · 불타는 심연 전투 배경 테마 적용
- 지옥군주 말로크 4상태 포즈 일러스트 완성 (`public/assets/monsters/lordMalok_{attack,hurt,dead}.webp`, `src/render/monsterImages.ts`): 512×512 투명 RGBA WebP 3종 추가 및 `POSE_KINDS.lordMalok` 연동
- 불타는 심연 탐험 「용암 균열」 환경 기믹 (`src/sim/sim.ts`, `src/render/render.ts`): 결정론적 좌표 해시 기반 활화산 용암 균열 타일 시각화(주황-붉은 맥박 테두리) 및 진입/체류 시 열기 피해·화상(시작 방·상자·탈출구·이벤트·상인 칸 제외 · 난수 무변경)
- 불타는 심연 전용 재료 2종 & 대장간 연계 (`public/assets/items/{infernoEmber,malokHeart}.webp`, `src/sim/items.ts`, `src/sim/forge.ts`, `src/sim/data.ts`, `src/render/itemImages.ts`, `src/render/hideout.ts`, `src/render/adminUi.ts`, `src/main.ts`): 「심연의 불씨」·「말로크의 용암 심장」(총 15종), 대장간 `+3` 「업화 각인」(총 8종), 모루 Lv 4 지옥군주 제작 3종(심연군주의 화염 대검 · 말로크의 업화 지팡이 · 흑요석 용암 흉갑, 총 11종) 추가 (`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경)

**4.81단계 (v0.81 · Gemini NEON 060 · 3번째 던전 테마 「🔥 불타는 심연 (지옥)」 1/2: 전용 타일 7종 & 몬스터 6종)**

- 세 번째 던전 테마 「🔥 불타는 심연」 1/2 (`public/assets/inferno/*.webp` 7종 · `public/assets/monsters/{hellImp,hellhound,magmaGolem,abyssDemon,ashExecutioner,lordMalok}.webp` 6종 · 신규 `src/render/infernoImages.ts` · `src/sim/data.ts`·`items.ts`·`guestPolicy.ts`·`render/monsterImages.ts`·`monsterArt.ts`·`lobby.ts`·`render.ts`·`src/main.ts`): ① 로비 홈 테마 3종 선택(`⛏ 지하미궁` · `🏰 저주받은 성` · `🔥 불타는 심연`) 및 파티 동기화·게스트 잠금 정책 연동 ② 흑요석 바닥·용암 균열·흑요석 성벽·지옥철 잠긴 문 7종(128×128 WebP) ③ 지옥 일반 4종(`hellImp`·`hellhound`·`magmaGolem`·`abyssDemon`)·네임드 1종(`ashExecutioner` · 고유 유니크 `잿빛 처형자의 심연 인장`)·보스 1종(`lordMalok` 지옥군주 말로크) 512×512 투명 WebP 일러스트(단일 연결 요소·떨어진 조각 0·마젠타 0) 및 도트 폴백·탐험 머리 토큰 적용. `Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경

**4.80단계 (v0.80 · Gemini NEON 059 · 3차 렌더링·메모리 최적화 & 거래/재료 아이콘·스탯창 보스제작/각인 요약 보완)**

- 3차 최적화 & 누락 UI 보완 (`src/render/theme.ts`·`inventory.ts`·`lobby.ts`·`render.ts`·`trade.ts`·`hideout.ts`·`src/duel.ts`): ① **공통 UI 위젯 그라디언트 캐시**(`theme.ts` `gradV`/`gradH3` · `panel`/`button`/`tabs`/`rowPlate`/`meter`/`divider`/`drawToasts` 매 프레임 그라디언트 할당 제거) ② **타일·홈·탐험 오프스크린 텍스처 캐시 & 결투장 `WeakMap` 최적화**(`inventory.ts` `tileGlowTex` · `lobby.ts` `homeHeroGlowCache` · `render.ts` `downedVigCache`/`fogVigCache` · `duel.ts` `statRefCache`) ③ **누락 UI 완성**(`trade.ts` 경매장·1:1 거래 손그림 아이콘/대형 쇼케이스 프레임/각인 표기 · `hideout.ts` 재료 현황판 13종 아이콘 · `inventory.ts` 스탯창 `gearOpts` 보스 제작 특성/각인 요약 & 창고 목록 `✦` 각인 배지). `src/sim/`·`src/main.ts`·`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경

**4.79단계 (v0.79 · Gemini NEON 058 · 전반 안정화 패치: 거래/경매장 유물·정련·각인 보존 & 보석 세공사·결투장·마법사 방어·GM 콘솔 버그 8건 수정)**

- 안정화 버그 수정 (`src/online/online.ts`·`src/profile.ts`·`src/duel.ts`·`src/render/rangedDefense.ts`·`src/admin.ts`·`src/main.ts`): ① **경매장·1:1 거래 아이템 속성 보존**(`online.ts` `plainItem`에 `name`·`artifactId`·`rerollCount`·`enhance`·`infusion` 반영 + `toListing`/`toTrade`/`fetchListings` `cleanItem` 정제 적용) ② **보석 세공사 `craftJewel` 아이템 ID 중복 발급 수정**(`lctx.nextItemId` 동기화) ③ **결투장 고스트 무기 정련/공격력 옵션 반영**(`duel.ts` `atkMain`/`atkSub`) ④ **마법사 궤도 방어 창 클리핑 및 키보드 `startTick` 검증 수정**(`rangedDefense.ts`·`main.ts`) ⑤ **운영자 GM 콘솔 4건 수정**(도적 그로기 약점 원/체크 취소 · 훈련장/결투장/게스트 `inRun` 차단 · 장착 `+3` 정련 시 보험 지문 갱신 · 모달 오픈 시 HTML 채팅창 숨김). `src/sim/`·`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경

**4.78단계 (v0.78 · Gemini NEON 057 · 마법사 방어 「비전 방벽 궤도 회전」 개편 & 운영자 전용 테스트 콘솔)**

- 마법사 방어 개편 & 운영자 콘솔 (`src/render/rangedDefense.ts`·`combat.ts`·`tutorial.ts` · 신규 `src/admin.ts`·`src/render/adminUi.ts` · `src/main.ts`): ① **마법사 방어 A안 「비전 방벽 궤도 회전」** — 전사(박스 드래그)와 겹치던 안전 지대 이동을 폐기하고, 중앙 마법사 코어 둘레 원형 궤도의 청옥 방벽(Arc)을 360° 회전시켜 사방 투사체·곡선 강공·연속 웨이브를 정중앙 황금 ★ 코어로 반사(공격 주문 그리기 별자리 결속 유지) ② **운영자 전용 슈퍼계정(GM)** — Firestore `meta/status.allow` UID 인증 연동, 별도 `🛠 GM` 플로팅 버튼 + `F9` 3탭 테스트 콘솔(재화·성장 / 장비·재료 / 던전·전투 무적·원킬·보스방 이동·즉시 탈출), 삭제 용이하도록 `src/admin.ts`·`src/render/adminUi.ts` + `ADMIN_HOOK` 완전 격리. `src/sim/`·`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경

**4.77단계 (v0.77 · Gemini NEON 056 · 대장간·제작 2/2 완성: 은신처 「⚒ 보스 테마 제작」 8종 — 직업별 무기 5 · 공용 방어구 3)**

- 대장간·제작 2/2 완성 (`src/sim/forge.ts`·`data.ts`·`items.ts`·`inventory.ts`·`src/merchants.ts`·`goldSinks.ts`·`hideout.ts`·`render/itemImages.ts`·`render/hideout.ts`·`src/main.ts`): ① **보스 테마 전용 제작 8종**(`FORGE_CRAFT_RECIPES` · 일반 드랍/상인/암시장 상자 제외 · 제작 후 정련/각인/보험 적용 가능): 해골 왕 모루 Lv 1(`망자의 장검` 전사 · `군주의 판금 흉갑` 판금, 매우 희귀) · 살덩이 골렘 모루 Lv 2(`파쇄자의 대형 도끼` 바바리안 · `재생의 가죽 외투` 가죽, 전설적) · 백작 블라드 모루 Lv 3(`선혈의 쌍단검` 도적 · `적월의 장궁` 레인저 · `진홍빛 마도서` 마법사 · `적월의 비전 로브` 천, 전설적) ② **테마 전용 특성**(`recomputeHero` 중복 방지 반영 · `itemLines` 표기) ③ **은신처 대장간 2서브탭 UI**(`[🔨 장비 정련 · 각인 | ⚒ 보스 테마 제작 (8)]`, 제작 가능 개수 배지 연동). `Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경

**4.76단계 (v0.76 · Gemini NEON 055 · 대장간·제작 1/2: 은신처 「🔨 대장간」 장비 정련(+1~+3) & +3 몬스터 재료 특성 각인 7종)**

- 대장간·제작 1/2 (`src/sim/forge.ts` 신설 · `src/sim/types.ts`·`items.ts`·`inventory.ts`·`src/profile.ts`·`guestPolicy.ts`·`goldSinks.ts`·`hideout.ts`·`render/hideout.ts`·`inventory.ts`·`src/main.ts`): ① **장비 정련 강화(`+1~+3` · 파괴 없음)**(`Item.enhance` · 무기 기본 피해 +1~+3 / 방어구 피해 감소 +1~+3% / 장신구 고유 스탯 +1~+3 · +1/+2 100% 성공, +3 성공률 55%+모루 Lv×7% 최대 90% · 게스트 +2 상한) ② **+3 몬스터 재료 특성 각인 7종**(`Item.infusion` · 모루 Lv 1+ 해금 · 톱니/백골/맹독/망령/송곳니/저주철/선혈 각인 100% 부여·교체) ③ **은신처 5번째 「🔨 대장간」 탭** 및 가방/장비 칸 배지·출정 장비 보험 연동(`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경)

**4.75단계 (v0.75 · Gemini NEON 054 · 전투·초상화·배경·지도 렌더링 2차 최적화)**

- 렌더링 2차 최적화 (`src/render/combat.ts`·`portrait.ts`·`lobbyBg.ts`·`overlays.ts`·`theme.ts`): ① **전투 화면 캐시**(`combatBgCache` 정적 배경·기둥·바닥 원근선 오프스크린 합성 · `hurtVigCache` 피격 4면 비네트 캐시 · `panelGradCache` 패널 그라디언트 캐시 · `drawPortrait` FX 단일 순회) ② **초상화 비네트 캐시**(`bloodVignetteTex` 1~4단계 64×64 캐시 · `goblinBgTex` 64×64 캐시) ③ **로비 배경 캐시**(`lobbyBg.ts` `buildLobbyBgCache` cover 스케일+비네트 합성 캐시) ④ **지도 타일 레이어 캐시**(`overlays.ts` `mapTilesCanvas` 6,144타일 탐색량/문 해시 캐시) ⑤ **공통 위젯 캐시**(`theme.ts` `shadeCache` · `coinSprite` 48×48 스프라이트). `src/sim/`·`src/main.ts`·`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경

**4.74단계 (v0.74 · Gemini NEON 053 · 전반 안정화 & 렌더링·프레임 성능 최적화)**

- 안정화 & 최적화 (`src/render/render.ts`·`theme.ts`·`inventory.ts`·`lobby.ts`·`trade.ts`·`social.ts`·`src/guestPolicy.ts`·`src/main.ts`): ① **탐험 렌더링 4대 최적화**(시야 `Uint8Array` 프레임 캐시 · 북쪽 벽 그림자 1×H 오프스크린 스트립 캐시 · 저주받은 성 융단 맵 캐시 · 횃불 방사형 그라디언트 캐시) ② **UI/프레임 최적화**(`theme.ts` `fit` 이진 탐색+캐시 / `wrap` 캐시 / `smoothVals` 256 상한 · `main.ts` `syncCanvasSize` 불변 시 `getBoundingClientRect` 생략) ③ **안정화 버그 수정**(창고/상인/거래/친구 4대 화면 페이지네이션 그리기·클릭 불일치 및 `pages>1` 가드 일괄 수정 · 훈련장 `beforeunload` 경고 오작동 수정 · `window.blur` 전투/인벤토리 드래그 고착 해제 · 로비 고스트 튜토리얼 `Esc`/`←`/`→` 키 지원 · `골드 공방` 잔존 문구 정리). `src/sim/`·`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경

**4.73단계 (v0.73 · Gemini NEON 052 · 개편 2/2: 로비 「골드 공방」 해체 → 상인 NPC 4인 전용 「서비스」 탭 통합)**

- 개편 2/2 (`src/render/goldSinksUi.ts`·`src/render/lobby.ts`·`src/main.ts`): ① 로비 홈 「💰 골드 공방」 사이드 버튼 및 단독 모달을 제거하고, 상인 탭의 4인 NPC에게 전용 3번째 탭(`[사기 | 팔기 | 서비스]`)과 확장 서비스 패널(`serviceArea` · `drawMerchantService`/`hitMerchantService`)로 자연스럽게 분할 통합 ② **대장장이 브론**(`🎲 장비 옵션 재감정`) · **갑옷장이 하넬**(`🛡 출정 장비 보험`) · **마법 서적상 셀렌**(`✨ 출정 1판 축복`) · **암시장 중개인 마르코**(`🎁 암시장 미확인 보급 상자`) 배치 및 좌측 NPC 카드 서비스·활성 상태 배지 추가 ③ 마르코 상자 개봉 시 전체화면 단계별 빛줄기 연출(`drawCrateRevealOverlay`) 유지 및 로비 홈 활성 보험·축복 한 줄 요약 표시(`src/sim/`·`src/goldSinks.ts`·`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경)

**4.72단계 (v0.72 · Gemini NEON 051 · 개편 1/2: 최초 시작 훈련장 온보딩 & 로비 고스트 튜토리얼 · 튜토리얼 줄바꿈 · 긋기 절단 이펙트)**

- 개편 1/2 (`src/profile.ts`·`src/render/tutorial.ts`·`src/render/lobby.ts`·`src/render/meleeDefense.ts`·`src/render/slash.ts`·`src/main.ts`): ① **최초 시작 훈련장 온보딩 & 로비 상세 고스트 튜토리얼**(`hasSavedProfile` · `Settings.onboardingDone` · `startTraining(true)` → 완료 시 `finishTraining(true)` → `drawLobbyTutorial` 6단계 스포트라이트/고스트 탭 가이드: 보급품·창고/장비·직업/퍽/스킬·상인/은신처·테마/난이도·던전 입장 · 기존 유저/로그인 계정 무방해) ② **실전 튜토리얼 텍스트 잘림 수정**(`tutorialBarLayout` 폭 확장 및 1행 칩/버튼 + 2~3행 전체 폭 `wrap` 자동 줄바꿈) ③ **긋기 절단 피드백 강화**(`segmentIntersection` 정밀 교차 절단 + `spawnSlashCutFx` 0.44초 독립 잔상 레이어: 두 조각 분리·교차점 충격파/스파크·연장 베기 섬광·`✂ 완벽 절단!/절단!`). `src/sim/`·`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경

**4.71단계 (v0.71 · Gemini NEON 050 · 개편 6/6: 정식 명칭 「어비스 본 (Abyssborn)」 리브랜딩 및 전용 앱 아이콘 적용)**

- 개편 6/6 (`index.html`·`public/manifest.webmanifest`·`public/icon-512.png`·`public/icon-192.png`·`public/apple-touch-icon.png`·`src/render/lobby.ts`): ① 정식 게임명을 **어비스 본 (Abyssborn)**으로 리브랜딩(브라우저 `<title>` · PWA `name`/`short_name`/`description`/`theme_color` · `apple-mobile-web-app-title` · 모바일 세로 안내 · 로비 헤더 전체 반영, 기존 `localStorage` 저장 키 및 Firestore 구조 100% 무변경 보존) ② 1안 전용 앱 아이콘(어두운 흑요석 방패 프레임 + 황금 해골 왕관 & 교차 검 · 512/192/180 PNG · AI 워터마크/떨어진 조각 0) 제작·교체 ③ 로비 홈 좌상단 `drawBrandHeader`로 전용 엠블럼 + `ABYSSBORN / 어비스 본` 타이틀 리디자인(`src/sim/`·`Profile`·`sync.ts`·`firestore.rules` 무변경)

**4.70단계 (v0.70 · Gemini NEON 049 · 개편 5/6: 게스트 균형형 제한 및 Google 로그인 유도)**

- 개편 5/6 (`src/guestPolicy.ts` 신설 · `src/profile.ts`·`src/render/lobby.ts`·`hideout.ts`·`goldSinksUi.ts`·`render.ts`·`src/main.ts`): ① **게스트 균형형 제한**(`GUEST_MAX_LEVEL=5`·`GUEST_STASH_CAP=30`·`GUEST_FACILITY_MAX=1` · 일반/지하미궁만 입장, 저주받은 성/나이트메어 잠금 · 골드 공방은 일반 보급 상자 350G 체험만 허용, 재감정/장비 보험/출정 축복/고급·심연 상자는 로그인 전용 · 기존 보유 데이터 무손실 보존 및 로그인 즉시 해금) ② **Google 로그인 유도 UI**(로비 상단 우측 원클릭 `G Google 로그인` 버튼 · 로비 홈 기록 백업/해금 배너 · 던전 결과 화면 경고 및 원클릭 백업 버튼 · 잠긴 기능 클릭 시 혜택 안내 확인 창). `src/sim/`·`Profile` 저장 키/`version: 3`·`sync.ts`·`firestore.rules` 무변경

**4.69단계 (v0.69 · Gemini NEON 048 · 개편 4/6: 도적 「그림자 도약」 A안 개편 · 전직업 Perfect 난이도 개편)**

- 개편 4/6 (`src/render/meleeDefense.ts`·`rangerDefense.ts`·`rangedDefense.ts`·`combat.ts`·`tutorial.ts`·`src/main.ts`): ① **도적 패턴 A안**(`RogueAttackBand` · `drawRogueShadowLeap` · `drawDaggerGlyph`): 적의 붉은 공격선/위험 범위 예고 → 바깥 안전 지점 보라색 단검 잔영(정밀 코어 포함) + 도약 화살표(점선·화살촉·이동 셰브론) 클릭·터치 순간이동 회피 & 반격 ② **전직업 Perfect 난이도 개편**(`gradeMeleeComplete`·`gradeRangerComplete`·`evaluateRangedStep`·`finishRangedDodgeTap`): 시간 내 일반 완수는 `Great`/`Good`, 상단 황금 `P` 눈금 이내 신속 + 직업별 정밀 조건(가드 박스 중앙 · 가로베기 화살표 중앙 절단 · 단검 잔영 중앙 · 표적 불스아이 · 축소된 안전 지대 코어/저스트 스텝) + 무오조작 충족 시에만 `Perfect(피해 0 + 반격)`, 오조작 시 붉은 `✕` 표시 및 `Perfect` 상한 차단, 강적·나이트메어 스케일링 적용(`src/sim/`·`Profile`·`sync.ts`·`firestore.rules` 무변경)

**4.68단계 (v0.68 · Gemini NEON 047 · 개편 3/6: 실전 던전 방어 노-윈도우화 및 넓은 전장 영역 확장)**

- 개편 3/6 (`src/render/layout.ts`·`meleeDefense.ts`·`rangerDefense.ts`·`rangedDefense.ts`·`combat.ts`·`src/main.ts`): ① `combatDefenseBounds(w, h)` 신설로 상단 바 아래~하단 거리·행동·초상화 버튼 위·좌우 버튼 사이 넓은 무겹침 안전 영역을 PC·모바일 공통 산출 ② `isDefenseWindowless()`(`!state.training && classTutorial === null`) 기준으로 튜토리얼·훈련장은 기존 어두운 방어 창을 유지하고, 실전 던전에서는 전 직업(전사·바바리안·도적·레인저·마법사)의 어두운 배경 창·외곽 테두리·격자를 제거해 상단 플로팅 배지·시간 바와 함께 전장 위에 직접 패턴 전개 ③ `effMinDim`·`safeR` 상한으로 넓은 전장에서도 그리기와 입력 판정 크기·난이도 일치(`src/sim/`·`Profile`·`sync.ts`·`firestore.rules` 무변경)

**4.67단계 (v0.67 · Gemini NEON 046 · 개편 2/6: 암시장 상자·잠긴 방 금고 유물 확률 보정 · 전사 그로기 판정 수정 · 긋기 방향 화살표)**

- 개편 2/6 (`src/goldSinks.ts`·`src/sim/items.ts`·`src/render/meleeDefense.ts`·`src/render/combat.ts`·`src/render/tutorial.ts`·`src/main.ts`): ① 암시장 상자 유물 확률 A안 적용(`350G 0.05%` · `900G 0.15%` · `2,200G 0.3%`) 및 나이트메어 잠긴 방 금고 유물 `0.5%` 추가(일반 `0%`) ② 전사 그로기 「승리의 일격」 완료 체크 잔여 틱 클릭 먹힘 수정(`hasUnsentCheck`) · 차징 원 안전 좌표 클램프(`warriorChargeCircle`) · 차징 후 원 바깥(`exitR`) 이탈 시 즉시 발동(원 안 해제 시 취소) 및 이탈 경계선/테더/화살표 시각화 ③ 바바리안 「정면 가로베기」 및 긋기(`swipe`) 파훼선 위에 시작점·화살촉·이동 셰브론 방향 화살표 가이드 추가(`Profile`·`sync.ts`·`firestore.rules` 무변경)

**4.66단계 (v0.66 · Gemini NEON 045 · 개편 1/6: 유물 드랍처 3곳 한정 · 암시장 상자 확률 · 네임드 상향 · UI/잔상 정리)**

- 유물 드랍처 3곳 한정 및 1단계 정비(`src/sim/items.ts`·`populate.ts`·`constants.ts`·`src/goldSinks.ts`·`src/render/lobby.ts`·`src/main.ts`): ① 전용 유물 습득처를 나이트메어 보스(`1.5%`)·나이트메어 숨겨진 상자(`1%`)·암시장 상자 3곳으로 한정(일반 드랍·일반 상자·잠긴 방·고블린 상인·이벤트 0%) ② 암시장 상자 3종 유물 확률 재조정(`350G 0.015%` · `900G 0.03%` · `2,200G 0.1%`, 10만 분율 가중치) ③ 네임드 몬스터 출현 확률 상향(`NAMED_PCT` 일반 6→10% · 나이트메어 20→28%) ④ 직업 선택(`class`) 탭 우측 상단 던전 입장 버튼 제거(`showTopEnter`) ⑤ 전투 종료 후 탐험 화면 복귀 시 몬스터 쓰러짐 잔상(`defeatFx`) 즉시 정리(`Profile`·`sync.ts`·`firestore.rules` 무변경)

**4.65단계 (v0.65 · Gemini NEON 044 · 긴급 안정화 패치: 게임 시작 크래시 수정 및 골드 공방·파티·입력 버그 10건 수정)**

- 전체 코드 점검 및 버그 10건 수정(`src/main.ts`·`src/goldSinks.ts`·`src/render/goldSinksUi.ts`): ① `main.ts` `goldSinks` 초기화 순서(TDZ) 크래시 수정(게임 시작 무반응 복구) ② `doOpenCrate` 아이템 ID 중복 발급 버그 수정 ③ 게스트 파티 취소(`guestAbort`) 시 보험·축복·쿨타임 원복(`GuestRun.preGoldSinks`) ④ 던전 중단 재접속 시 잔류 `inRunInsurance`/`inRunBlessing` 자동 정산 ⑤ 재감정 `item.id` 기반 선택 유지 및 페이지 상한 클램프 ⑥ `openNews`/`openLobby`/`setLobbyTab`/`startTraining`/`startDuel`/의뢰 모달 전환 정리 및 `resetAll`/`withdraw` 시 `goldSinks` 초기화 ⑦ `window.blur` 포인터 고착(`primaryId`) 해제 ⑧ 암시장 상자 `isPlayableBase` 필터 및 보험 저장본 `OPTION_NAME`/`clampOption`/`isArtifactId` 검증 ⑨ 모바일 보험 행 클리핑·단일 줄 자동 전환(`src/sim/`·`Profile`·`sync.ts`·`firestore.rules` 무변경)

**4.64단계 (v0.64 · Gemini NEON 043 · 골드 공방 2/2 완성: 장비 옵션 재감정 · 출정 1판 축복)**

- 골드 공방 4탭 완전체 완성(`src/goldSinks.ts`·`src/render/goldSinksUi.ts`·`src/sim/types.ts`·`items.ts`·`camp.ts`·`src/profile.ts`·`src/render/lobby.ts`·`src/main.ts`): ① **장비 옵션 재감정**(`Item.rerollCount` · `rerollItemOptions`: 장착·창고 랜덤 옵션 장비 최대 3회 `500G → 1,000G → 2,000G`, 직전 중복 방지, 고유 스탯/유물 패시브/세트 유지, 장착 보험 지문 자동 갱신) ② **출정 1판 축복·연마**(축복 출정 후 일반 던전 4판 재충전 = 5판당 1회 / 10판 중 2판 가능 · 무기 연마 `400G` / 성수의 가호 `400G` / 황금의 축복 `500G` · 파티 `cleanCamp` 상한 확장 · 훈련장/결투장 미소모). 저장 키·`version: 3`·`src/net/sync.ts`·`firestore.rules` 무변경

**4.63단계 (v0.63 · Gemini NEON 042 · 골드 공방 1/2: 출정 장비 보험 · 암시장 보급 상자 & 단계별 빛줄기 개봉)**

- 골드 공방 1/2 「💰 골드 공방」(단축키 `G`) 신설(`src/goldSinks.ts`·`src/render/goldSinksUi.ts` 신설 · `src/render/lobby.ts`·`src/main.ts`): ① **출정 장비 보험**(장착 장비 11부위 개별/일괄 가입 · 등급별 40G~2,000G · 출정 전 교체 방지 지문 대조 · 던전 사망 시 부위별 `50%` 확률 창고 귀환 및 정산 토스트 · 탈출 시 1판 보험 소멸) ② **암시장 미확인 보급 상자 3종**(`350G` / `900G` / `2,200G`, 각 최대 재고 3개 · 10분당 +1 자동 입고 타이머 `MM:SS` · 흔함→최종 등급 단계별 빛줄기 승급·진동·폭발 개봉 연출 + 클릭/Space 스킵). `src/sim/`·`Profile`·`src/net/sync.ts`·`firestore.rules` 무변경

**4.62단계 (v0.62 · Gemini NEON 041 · QA 개편 3/4: 영웅 5직업·보스 3종 상태별 손그림 일러스트 & 일반 몬스터 역동 연출)**

- 영웅 5직업 초상화 4상태(평상시·공격·피격·사망) 및 보스 3종 4상태 손그림 일러스트 + 일반 몬스터 역동 연출(`public/assets/portraits/{warrior,barbarian,rogue,ranger,mage}[_{attack,hurt,dead}].webp` 20종 · `public/assets/monsters/{boneKing,fleshGolem,countVlad}[_{attack,hurt,dead}].webp` 12종 · `src/render/portraitImages.ts`·`portrait.ts`·`monsterImages.ts`·`monsterArt.ts`·`combat.ts`·`src/main.ts`): 영웅 공격·스킬·반격 시 공격 표정(`attackAge`), 피격 시 고통 표정, 사망 시 쓰러짐 표정으로 전환, 보스 3종 공격·피격·격파 전용 포즈 및 비차단 쓰러짐 소멸 연출(`drawDefeatFx`), 일반·네임드 몬스터 호흡·공격 돌진/안광·피격 뒤젖힘·그로기 비틀거림·처치 쓰러짐 소멸 연출 적용(`src/sim/`·`Profile`·`sync.ts`·`firestore.rules` 무변경)

**4.61단계 (v0.61 · Gemini NEON 040 · QA 개편 2/4: 전투 시각 타격감 강화 · 실전 상황형 인터랙티브 튜토리얼)**

- 전투 시각 타격감 전면 강화 및 실전 상황형 인터랙티브 튜토리얼 개편(`src/render/slash.ts`·`combat.ts`·`tutorial.ts`·`src/main.ts`): 적 피격 넉백·스쿼시/스트레치 탄성 반동·순백 섬광, 명중 이중 충격파 링·4각 십자 섬광·비산 스파크(`spawnHitImpact`), 카메라 순간 줌 펄스(`triggerHitZoom`)·방향성 킥·단계별 히트스톱(38/65/95ms)·이중 초승달 참격·탄성 피해 숫자 적용(오디오 추후 추가), 텍스트 4페이지 팝업을 제거하고 전투 중 실제 상황(공격→스킬→방어→그로기)에 맞춰 움직이는 고스트 드래그/클릭 시연을 보여 주는 실시간 인터랙티브 튜토리얼 및 훈련장 「🎓 튜토리얼」 상시 실습 구현(`src/sim/`·`Profile`·`sync.ts`·`firestore.rules` 무변경)

**4.60단계 (v0.60 · Gemini NEON 039 · QA 개편 1/4: 상세창 대형 아이콘 · 유물 12종 고유 일러스트 · 마법사 가죽 & 신규 지팡이/완드·유물)**

- 상세창 대형 아이템 아이콘 · 전용 유물 12종 고유 손그림 일러스트 · 마법사 가죽 착용 개방 & 신규 지팡이/완드 4종 + 마법사 유물 2종(`public/assets/items/{art_*,emberWand,frostWand,runicStaff,archmageStaff}.webp` 16종 · `src/sim/data.ts`·`items.ts`·`artifacts.ts`·`combat.ts` · `src/render/itemImages.ts`·`inventory.ts`·`lobby.ts`·`goblinShop.ts`): 인벤토리·상인·보석 세공사 상세 패널 왼쪽에 등급 오라 포함 대형 아이템 아이콘 프레임 추가, 전용 유물 12종 전체 `artifactId` 기반 고유 외형 렌더링, 마법사 `LEATHER` 가죽 방어구 착용 개방, 신규 마법 무기 4종(`화염의 완드`·`서리 마법봉`·`룬 긴 지팡이`·`대현자의 장지팡이`)·무기 스킬 2종(`화염 탄환`·`서리 창`) 및 신규 마법사 무기 유물 2종(`태양의 홀`·`영겁의 대지팡이`) 추가(`Profile`·`sync.ts`·`firestore.rules` 무변경)

**4.59단계 (v0.59 · Gemini NEON 038 · 개편 3/3: NPC 3명 손그림 초상화 & 칸 비율 맞춤형 아이템 일러스트 70종)**

- NPC 3명 손그림 초상화 일러스트 및 무기·장비·장신구·보물·재료 칸 비율별 아이템 일러스트 70종 적용(`public/assets/portraits/npc_{arcane,broker,jeweler}.webp` · `public/assets/items/*.webp` 70종 · `src/render/itemImages.ts` 신설 · `src/render/portraitImages.ts`·`portrait.ts`·`inventory.ts`·`lobby.ts`·`goblinShop.ts`): 마법 서적상 셀렌·암시장 중개인 마르코·보석 세공사 오린 512×512 손그림 초상화 연결(6명 전원 완성), 인게임 8가지 칸 형태(`1×1`~`2×4`, 칸당 128px)에 정확히 맞춘 투명 손그림 WebP 70종으로 158개 전체 아이템 매핑 및 회전·원본 비율(`contain`) 렌더링 적용(`Profile`·`src/sim/`·`sync.ts`·`firestore.rules` 무변경)

**4.58단계 (v0.58 · Gemini NEON 037 · 개편 2/3: 근거리 3직업 전용 수행형 방어 & 고유 전투 메커니즘 개편)**

- 근거리 3직업(전사·바바리안·도적) 리듬 타이밍 대기 제거 전용 수행형 방어(방향 2) 및 고유 전투 자원/콤보 시스템 도입(`src/render/meleeDefense.ts` 신설 · `src/sim/types.ts`·`combat.ts`·`src/render/combat.ts`·`main.ts`): **전사** 「방패 각도 막기(가드 박스 드래그 + 외곽 안전존)」 & 「방패 각인(0~3중첩: 피해감소 -4~12% · 스킬 폭발 피해+15%/무력화+20%×중첩 · 3중첩 방어무시)」, **바바리안** 「정면 가로베기(적 붉은 공격 궤적선 드래그 절단)」 & 「분노(0~100: 50+ 광폭화 피해+18%/무력화+15% · 100 스킬 폭주 +35%/출혈/게이지 +50% 환급)」, **도적** 「그림자 스텝(보라 사각지대 발판 밟기)」 & 「약점 표식(0~3중첩: 3중첩 직업스킬 확정 치명타+35%·독×2·다음 기본공격 자동 회피 연막 은신)」 및 초상화 상단 실시간 자원 바 적용(`Profile`·`sync.ts`·`firestore.rules` 무변경)

**4.57단계 (v0.57 · Gemini NEON 036 · 개편 1/3: 채팅 이력 정리 · 드랍/유물 1% 너프 · 탈출 경험치 너프 · 이벤트 10종 추가)**

- 접속 시 이전 채팅 비우기 · 특수 파밍처 드랍 너프(유물 1% 고정) · 탈출 경험치 너프 · 던전 이벤트 10종 추가(총 22종)(`src/online/social.ts`·`src/sim/constants.ts`·`perks.ts`·`types.ts`·`items.ts`·`inventory.ts`·`sites.ts`·`populate.ts`): 로그인 직후 초기 스냅샷 기준 이전 채팅(전체·파티·귓속말) 숨김, 나이트메어 보스·숨겨진 상자·잠긴 방·고블린 상인·일반 드랍의 유물 확률을 1%로 고정하고 유일한/전설적 확률 하향, 탈출 경험치 너프(`RUN_XP_SCALE_PCT=70`·`ESCAPE_XP_BONUS_PCT=5`), 신규 이벤트 10종(`피의 성배`·`무너진 연금술실`·`고대 석판`·`떠돌이 대장장이의 모루`·`속삭이는 우물`·`가시덩굴 제단`·`유령의 체스판`·`얼어붙은 성유물함`·`밀수꾼의 비밀 창고`·`전몰 기사의 묘비`) 및 `SITE_COUNT` 확대(일반 6·나이트메어 7) 적용(`Profile`·`sync.ts`·`firestore.rules` 무변경)

**4.56단계 (v0.56 · Gemini NEON 035 · 개편 3/3: 유물 전면 개편 — 구 유물 제거 & 고유 패시브 전용 유물 10종)**

- 기존 일반 유물 전부 제거 및 고유 이름·발동형 패시브 전용 유물 10종 전면 개편(`src/sim/artifacts.ts` 신설 · `src/sim/types.ts`·`items.ts`·`inventory.ts`·`combat.ts`·`profile.ts`·`render/inventory.ts`·`main.ts`): `cleanItem`에서 `artifactId`가 없는 구 유물 일괄 제거(환급 없음), 나이트메어 전용 10종 전용 유물(장신구 3: 수호자의 눈물·시간의 모래시계·탐욕의 심장 / 방어구 4: 불사조의 잿빛 망토·그림자 추적자의 장화·심연의 철갑·현자의 성좌관 / 무기 3: 처형자의 단두대·폭풍의 사냥꾼·별빛의 서) 추가 및 전투 발동·스탯창 표시 연동(저장 키·`version: 3`·`sync.ts`·`firestore.rules` 무변경)

**4.55단계 (v0.55 · Gemini NEON 034 · 개편 2/3: 신규 상인 2종 & 보석 세공사 매대 나열식 개편)**

- 신규 상인 2종 추가 & 보석 세공사 오린 매대 나열식 UI 개편(`src/merchants.ts`·`src/render/portraitImages.ts`·`src/render/portrait.ts`·`src/render/quests.ts`·`src/render/lobby.ts`·`src/main.ts`): `마법 서적상 셀렌`(마법 무기·활/석궁·천 방어구 6칸 · 전용 의뢰 4종 · `drawArcaneMerchantFace`)과 `암시장 중개인 마르코`(반지·목걸이·배낭 4칸 + 일반 제작 재료 2종 + 녹슨 열쇠 · 우호도별 보물 판매가 +5/12/20% · 전용 의뢰 4종 · `drawBrokerFace`) 추가(총 상인 5명 + 오린 6명, 기존 v3 저장본 자동 호환), 보석 세공사 오린 상단 4세트 토글 버튼을 제거하고 12종 전체 매대 나열식 목록으로 개편, 의뢰 빠른 보기 5상인 높이 보정

**4.54단계 (v0.54 · Gemini NEON 033 · 개편 1/3: 은신처 Lv 5·12종 & 훈련 스킬 10종·너프)**

- 은신처 Lv 5 확장·버프 대폭 너프·신규 시설 3종(총 12종) & 훈련 스킬 만렙 절반 너프·수색 대폭 너프·신규 4종(총 10종)(`src/hideout.ts`·`src/sim/camp.ts`·`src/sim/types.ts`·`src/sim/inventory.ts`·`src/sim/combat.ts`·`src/sim/sim.ts`·`src/sim/phases.ts`·`src/sim/sites.ts`·`src/profile.ts`·`src/render/hideout.ts`·`src/render/overlays.ts`·`src/main.ts`): `FACILITY_MAX = 5` 확장 및 전 시설 버프 너프, 신규 시설 `방구 수리대`(피해 감소)·`정화의 화로`(상태이상 지속 감소)·`정찰 망루`(탈출 단축·후퇴+) 추가 및 4탭 UI 적용, 훈련 스킬 Lv 30 추가 보너스 +20%→+10% 절반 너프 및 `수색` base 30→10(Lv30 +11%) 대폭 너프, 신규 훈련 스킬 4종(`인내`·`약점 간파`·`기민함`·`생존 본능`) 추가 및 2페이지 UI 연동(기존 v3 저장본 100% 멱등 호환)

**4.53단계 (v0.53 · Gemini NEON 032 · 패치 점검 버그 수정 & 밸런스/UX 개선)**

- v0.46~v0.52 전수 점검 버그 7건 수정 및 세트·방어·UX 개선(`src/sim/inventory.ts`·`src/sim/combat.ts`·`src/render/rangedDefense.ts`·`src/render/inventory.ts`·`src/main.ts`): 던전 내 레인저 마지막 활 해제/비활 덮어쓰기 차단(`wouldLoseLastBow`), 로비 창고+가방 재료·의뢰 물품 합산/소모(`lobbyInventoryItems`·`consumeLobbyItems`), 도트·안개·지면 균열·자해 피해 시 저체력 퍽·「불멸의 핵」 3세트 발동(`hurtHero`·`피의 대가`), 일반 던전 등급 제한에서 배낭 제외, 방장 난이도 변경 시 게스트 준비 자동 해제, 훈련장 일시정지 중 DPS 시간 동결, 마법사 다단 위험 구역 저스트 스텝(240ms) 및 이동 속도 조정, 「왕의 수호」 3세트 첫 피격 무효 시 디버프·보스 흡혈 동시 차단, 「진홍의 송곳니」 다단 히트 행동당 흡혈 상한(18%), 보석 세공사 중복 제작 경고·전체화면 `keyboard.unlock()`·스탯창 3세트 축약 표시 적용

**4.52단계 (v0.52 · Gemini NEON 031 · 직접 QA 5/5)**

- 장신구 제작 NPC 「보석 세공사 오린」 & 특수 제작 장신구 4대 세트(12종)(`src/sim/sets.ts` 신설 · `src/sim/types.ts`·`items.ts`·`inventory.ts`·`combat.ts`·`merchants.ts`·`render/portrait.ts`·`render/inventory.ts`·`render/lobby.ts`·`main.ts`): 상인 탭 4번째 NPC로 보석 세공사 오린(전용 초상화 `drawJewelerFace` · 4세트 탭 · 3세트 효과 배너 · 보유 재료 현황) 추가, 몬스터/보스 재료로 제작하는 전용 장신구 12종(4세트 × 고유 3부위: 왕의 수호 첫 피격 무효 · 불멸의 핵 저체력 회복+상태이상 해제 · 진홍의 송곳니 치명/반격 흡혈 · 황금의 손 행운+120/상자 +40%p) 및 장비 스탯창 3세트 활성화 표시 적용(`Profile`·`sync.ts`·`firestore.rules` 무변경)

**4.51단계 (v0.51 · Gemini NEON 030 · 직접 QA 4/5)**

- 골드 주머니 전용 장비 칸 · 몬스터 특색별 재료 10종 · 은신처 시설 5종 확장(`src/sim/types.ts`·`camp.ts`·`items.ts`·`sites.ts`·`inventory.ts`·`sim.ts`·`hideout.ts`·`profile.ts`·`render/hideout.ts`·`render/inventory.ts`·`render/lobby.ts`·`render/render.ts`·`main.ts`): `EquipSlot`에 `pouch` 전용 칸 추가(가방 칸 미차지 · 결투 카드 11칸 보안 규칙 유지), 일반·네임드 7종 + 보스 확정 3종 몬스터 특색 재료 10종(총 13종) 추가, 은신처 확장 시설 5종(대장간 모루·연금술 작업대·보물 감정대·대형 금고 160칸·전술 서재) 추가 및 2탭 UI·보유 재료 현황 카드 적용(기존 저장본 100% 멱등 호환)

**4.50단계 (v0.50 · Gemini NEON 029 · 직접 QA 3/5)**

- 직업별 첫 전투 상세 튜토리얼 & 로비 허수아비 훈련장(`src/render/tutorial.ts` 신설 · `src/sim/types.ts`·`sim.ts`·`combat.ts`·`render/lobby.ts`·`render/combat.ts`·`main.ts`): 전사·바바리안·도적·레인저·마법사 5직업별 4단계 상세 튜토리얼(공격·스킬·방어·그로기·긴급 회피, 첫 전투 시 일시정지 자동 표시 & `Settings.seenClassTutorials` 저장), 로비 홈 「🎯 훈련장」 허수아비 연습 모드(피해 0 · 무한 체력 · 4종 방어 패턴 연습 · 레인저 활 필수 장착 연동) 및 실시간 DPS·누적 피해·치명타·최고 1타·방어 숙련도 미터기와 4종 연습 컨트롤(패턴 ON/딜체크 · ★ 즉시 그로기 · 딜 초기화 · 📖 가이드) 구현

**4.49단계 (v0.49 · Gemini NEON 028 · 직접 QA 2/5)**

- 장비 등급별 고유 스탯 · 활 3계열 다양화 · 레인저 활 필수 장착 & 순수 패턴 수행 요격(`src/render/rangerDefense.ts` 신설 · `src/sim/data.ts`·`items.ts`·`inventory.ts`·`combat.ts`·`render/inventory.ts`·`render/combat.ts`·`main.ts`): 전 장비·반지·목걸이·무기에 등급(평범~유물) 비례 고유 스탯(`itemInnateStat`) 적용 및 상세창 명시, 활 3계열(단궁 피해 11/+18% · 신규 곡궁 피해 14/보통/「곡사 화살」 · 장궁 피해 19/-15%) 및 무기별 행동 속도 `heroTurn` 실시간 반영, 레인저 활 미장착 시 던전 입장 차단 및 전투 공격·스킬 잠금(`rangerMissingBow`), 레인저 리듬게임·박자 판정 완전 삭제 후 제한 시간 내 약점 표적 사격 요격(`drawRangerInterceptOverlay`) 구현

**4.48단계 (v0.48 · Gemini NEON 027 · 직접 QA 1/5)**

- 긴급 버그 수정 및 던전 등급·원거리 밸런스 조정(`src/main.ts`·`src/render/social.ts`·`src/render/rangedDefense.ts`·`src/sim/constants.ts`·`src/sim/items.ts`·`src/sim/populate.ts`·`src/sim/sites.ts`·`src/sim/combat.ts`): PC 전체화면 잔상/화면 밀림/마우스 좌표 오차 수정(`syncCanvasSize`·`fullscreenchange`·매 프레임 `setTransform`/`clearRect` 리셋·`pointerPos` 실시간 보정), 소셜 내 정보 카드 클리핑·`fit` 적용, 일반 던전 유물·유일한 드랍 차단(최대 전설적 매우 낮음 · 나이트메어 최대 유물), 일반 던전 입장 장비 등급 제한(장착·가방·주머니 최대 매우 희귀), 물러나기·원거리 긴급 회피 쿨타임 너프(6.5초 / 원거리 10.4초), 원거리 기본공격 전 거리 명시, 마법사 방어 안전 지대 고속 왕복 이동 난이도 상향

**4.47단계 (v0.47 · Gemini NEON 026 · QA 반영 2/2)**

- 원거리 무기 리듬게임 제거 & A안 위험 구역(탄도) 회피형 원거리 방어 개편(`src/render/rangedDefense.ts` 신설 · `src/render/combat.ts`·`src/main.ts`): 원거리 무기 장착 시 하단 리듬 노트 레인·슬링 패링·진자 왕복을 완전 제거하고, 붉은 위험 구역(탄도·충격파)과 안전 지대(Safe Pocket)를 클릭·드래그·방향키로 벗어나는 전술 회피 아레나 구현. 적 난이도·나이트메어에 비례한 안전 지대 축소·고난이도 강공 이동 안전 지대·연속 공격 다단 안전 지대 예고(2·3…)·정중앙(★) 또는 직전 진입 저스트 스텝 완벽 회피(피해 0 + 반격) 적용

**4.46단계 (v0.46 · Gemini NEON 025 · QA 반영 1/2)**

- 장비 8등급 개편 · 행운 스탯 · 신규 장비 46종 · 스탯창 개편 및 호버 설명 · 훈련 스킬 % 명시(`src/sim/types.ts`·`constants.ts`·`camp.ts`·`items.ts`·`inventory.ts`·`populate.ts`·`sites.ts`·`merchants.ts`·`profile.ts`·`render/inventory.ts`·`render/goblinShop.ts`·`render/lobby.ts`·`main.ts`): 평범(흰 0옵)~유물(빨강 5옵+고유)·네임드(보라 3옵+특수 오라) 8등급 확장 및 기존 저장본 멱등 호환, 행운 스탯(0~500 → 고등급 드랍 +0~5%) 전 장비 옵션·정렬 반영, 전 부위·장신구·배낭 신규 장비 46종 추가, 창고·인벤토리 카드형 스탯창 전면 개편 및 PC 호버/모바일 탭 상세 툴팁, 훈련 스킬 6종 레벨업당 % 및 현재/최대 버프 명시

**4.45단계 (v0.45 · Gemini NEON 024)**

- 보스전 3단계 완성 — 보스 협동 전용 기믹 & 3연속 슬링 패링(`src/sim/types.ts`·`src/sim/boss.ts`·`src/sim/combat.ts`·`src/render/combat.ts`·`src/main.ts`): 해골 왕 「왕의 3연 참격」(3방향 연속 이동 슬링 패링 + 예고 고스트 링 · Perfect 완파 시 초대형 그로기 +1.5초/대방패 파쇄), 백작 블라드 2인 협동 전용 「피의 낙인」(낙인 대상 거리 3 후퇴 + 동료 거리 1 타격 시선 분산 시 즉시 해제 · 대무력화 · 4.5초 실체화 취약), 살덩이 골렘 「협동 재생 차단」(2인 합공 차단 시 반동 14% · 초대형 그로기 · 전원 게이지 +50% 환급), 2인 협동 레이드 스케일링(HP +45% · 무력화 +35%) 및 협동 보너스 보상(+25G · 재료 1개)

**4.44단계 (v0.44 · Gemini NEON 023)**

- 보스전 2단계 개편 — 보스방 2인 협동 레이드(`src/sim/boss.ts`·`src/sim/types.ts`·`src/sim/combat.ts`·`src/sim/sim.ts`·`src/sim/party.ts`·`src/render/combat.ts`·`src/main.ts`): 파티 모드 보스 3종(해골 왕·살덩이 골렘·백작 블라드) 2인 합류 및 체력·무력화·부위·2페이즈 공유(틱당 1회 처리 보장 · 슬롯별 독립 거리/게이지/체크), 피해+근접(거리 1 ×1.4)+무력화 어그로 교대(15%+10 히스테리시스) 및 비타깃 견제 여파 패턴, 이탈·쓰러짐 시 잔여 파티원 레이드 유지, 2.B안 개인 보스 보상 분리 지급(각자 가방·골드 주머니 지급 및 넘침 발밑 개인 전리품), 전투 우상단 협동 레이드 미니 상태바(체력·거리·👑 어그로)

**4.43단계 (v0.43 · Gemini NEON 022)**

- 보스전 1단계 개편 — 조건 연동형 부위 파괴 · HP 50% 2페이즈 · 보스 3종 특수 기믹(`src/sim/boss.ts` 신설 · `src/sim/types.ts`·`src/sim/combat.ts`·`src/render/combat.ts`·`src/main.ts`): 해골 왕(왕의 대방패 스왑 패링·무력화 파괴 및 즉발 그로기 · 2페이즈 근위병 2기 소집 및 지원 패링 격파), 살덩이 골렘(대지 강타 지면 균열 위험 거리 칸 · 2페이즈 심장 재생 시전 및 무력화/끊기/투척 차단 반동 폭발), 백작 블라드(선혈 게이지·출혈 50% 흡혈·선혈 폭주 · 2페이즈 6연타 적월의 핏빛 파도 파훼 시 실체화 취약 +30%), 전투 상단 보스 기믹 바·지면 균열 바닥/거리 트랙 경고·적 회복 수치 시각화

**4.42단계 (v0.42 · Gemini NEON 021)**

- 파티 멀티플레이 버그 수정 및 협동 UX 개선(`src/sim/party.ts`·`src/sim/sim.ts`·`src/online/p2p.ts`·`src/render/render.ts`·`src/render/inventory.ts`·`src/main.ts`): `partyStep` 동시 사망 대칭 처리(난수·결정론 무영향), 게스트 관전 시 쓰러짐 `_slot` 시간/부활 바 표시 및 `unwatch` 즉시 스냅샷 동기화, 관전 중 탐험 전역 연출 상태(`trackFacing`/`noteWeaponSwap`) 오염 차단, WebRTC 방장 `relink` 시 지난 `answer` 문서 정리·`disconnected` 4초 유예 감지·연결 후 Firestore 리스너 즉시 해제, 잠긴 방·보스방·네임드·고블린 상인 파티 공유 알림, 부활 시 살리는 사람 화면 진행 바(`drawRevivingBar`), 공동 루팅 시 사라진 아이템 선택·팝업 자동 해제(`pruneMissingSel`)

**4.41단계 (v0.41 · Gemini NEON 020)**

- 로비·파티 입장 흐름 안정화 및 파티 탭 정비(`src/main.ts`·`src/render/lobby.ts`·`src/render/social.ts`): 로비 하위 탭 우상단 입장 버튼 `triggerLobbyEnter()` 통일 및 파티 상태 라벨 동기화, 파티 입장 중 합류 인원 0명 시 혼자 강제 입장 대신 대기 취소(나이트메어 200G 미차감), `guestPrep` 준비 해제 `socialUi.busy` 우회 및 `joining` 대기 중 입력·팝업 차단, 소셜 파티 탭 `PARTY_MAX` 슬롯 수정(4칸 오버스캔 해소) 및 역할별 버튼(`partyGo` 활성화) 정리

**4.40단계 (v0.40 · Gemini NEON 019)**

- 파티 UX 개선(`src/render/lobby.ts`·`src/render/render.ts`·`src/render/overlays.ts`): 파티원(게스트) 로비 홈에 방장 선택 던전 테마·난이도(나이트메어 200G) 배지 표시, 탐험 화면 가장자리 화면 밖 파티원 방향·거리 포인터(직업 토큰·전투 ⚔·쓰러짐 붉은 해골 카운트다운) 및 상단 긴급 구조 배지 추가, 지도(`M`) 쓰러진 파티원 맥박·남은 시간 및 전투 중 표기 보강

**4.39단계 (v0.39 · Gemini NEON 018)**

- 파티 멀티플레이 안정화 버그 8건 수정(`src/main.ts`·`src/net/sync.ts`·`src/online/p2p.ts`·`src/profile.ts`): 로비 `Enter` 키 파티 입장/준비 통일(`triggerLobbyEnter`), 게스트 `watchNewCheck` 호출 복구, 쓰러짐(`downed`) 상태 입력 차단·전투 UI/큐 정리, 관전 모드 전투 연출 이벤트(`watch.ev`)·`spawnCombatVfx`/`drawSlash` 연동, 전투 중 사망 시 `drawEndBar` 표시 복구, 방장 선택 던전 테마(`partyTheme`) 게스트 동기화, 게스트 가방·안전 주머니 `cleanItemList` 검증, WebRTC 청크 파싱 범위 검사·버퍼 상한 및 게스트 `acc` 음수 역행 방지

**4.38단계 (v0.38 · Gemini NEON 017)**

- 고블린 상인·골드 주머니·파티 안정화 버그 수정(`src/sim/types.ts`·`src/sim/inventory.ts`·`src/sim/sim.ts`·`src/sim/combat.ts`·`src/sim/party.ts`·`src/render/goblinShop.ts`·`src/render/inventory.ts`): 고블린 상인 구매 전 가방 전체 수용 검사(`canFitInBag`)로 부분 합치기 증발·전액 차감 차단, 배낭 교체·해제 시 골드 주머니 최우선 배치·드랍 차단, 파티 입장 시 게스트 `ensureGoldPouch` 넘침을 방장 창고 대신 게스트 발밑으로 분리, 영웅별 `Hero.goblinOpen` 분리 및 조우/쓰러짐 시 상점 닫기, `dungeonGold → goldPouch` 직접 드래그 합산 지원
- 전투 슬링 패링·진자 왕복 버그 수정 및 상태 초기화 단일화(`src/main.ts`·`src/render/combat.ts`): 슬링 패링 목표 원 직접 클릭 우회 차단(중앙 원 잡기 필수) 및 조기 투입 해제 대기(`타이밍에 놓기!`)로 판정 누락 방지, 연속 공격 진자 왕복 만료 박자 선행 정리(`flushExpiredMultiBeats`)·판정 창 안 소비로 위상 꼬임 해소, 6곳에 흩어진 전투 UI 초기화를 `resetCombatUiState`로 단일화

**4.37단계 (v0.37 · Gemini NEON 016)**

- 전투 슬링 패링 & 진자 왕복 연속 방어(`src/render/combat.ts`·`src/main.ts`): 단순 좌클릭 탭 패링을 제거하고 리듬 노트 타이밍에 맞춰 중앙 원(코어)을 목표 원(소켓)에 빠르게 꽂아 넣는 슬링 패링(받아치기·휩쓸기·스왑 막기·후위 지원 통일, 중앙 원 테두리 쐐기 ▲·목표 원 수축 링·일반 던전 점선 유도선)과 연속 공격 좌↔우 진자 왕복 흘려내기 구현(기본 공격은 하단 버튼 클릭 유지, 마우스 휠 위/아래 거리·긴급 회피 지원)
- 마법사 「별자리 노드 결속(한 붓 잇기)」 & 속성별 대형 스펠 VFX(`src/sim/types.ts`·`src/sim/combat.ts`·`src/render/spellCircle.ts`·`src/render/slash.ts`·`src/render/combat.ts`·`src/main.ts`): 스킬·속성별 빛나는 별자리 노드(3~5개, 그로기 오망성 5노드)를 순서대로 드래그 결속해 마지막 노드 도달 즉시 과충전(최대 135%) 발동, 화염구·운석 낙하·서리 고리·낙뢰/연쇄 번개·마력 보호막·호밍 비전 미사일 6종 대형 이펙트 및 착탄 화면 흔들림 적용

**4.36단계 (v0.36 · Gemini NEON 015)**

- 원거리 직업 방어 개성화 및 긴급 물러나기 회피(`src/sim/constants.ts`·`src/sim/types.ts`·`src/sim/combat.ts`·`src/render/combat.ts`·`src/render/slash.ts`·`src/main.ts`): 레인저 「약점 요격 사격」(에메랄드 조준 과녁·요격 반격) 및 마법사 「비전 역장 & 대항 룬」(육각 청옥 방벽·역장 반격) 연출 적용, 적 패턴 진행 중/직전 게이지 무관 긴급 물러나기 회피(일반 100%·보스 50%, 다음 쿨타임 근접 1.5배·원거리 1.2배) 추가
- 인게임 골드 주머니 및 던전 고블린 상인(`src/sim/items.ts`·`src/sim/inventory.ts`·`src/sim/populate.ts`·`src/sim/sim.ts`·`src/sim/party.ts`·`src/profile.ts`·`src/merchants.ts`·`src/render/goblinShop.ts`·`src/render/inventory.ts`·`src/render/overlays.ts`·`src/render/portrait.ts`·`src/render/render.ts`): 던전 입장 시 빈 골드 주머니(최대 500G) 지급·몬스터/상자 금화 파밍·탈출 시 보유 골드 합산, 던전 방 1곳에 암시장 고블린 상인 「그릭」 배치(소모품 + 레어 이상 장비·10% 유니크 즉시 거래)

**4.35단계 (v0.35 · Gemini NEON 014)**

- 다섯 번째 직업 「마법사」 및 주문력 시스템(`src/sim/stats.ts`·`src/sim/data.ts`·`src/sim/items.ts`·`src/sim/perks.ts`·`src/sim/inventory.ts`·`src/sim/combat.ts`·`src/duel.ts`·`src/profile.ts`): 지능(주 주문력)·의지(보조 주문력) 커브 연동, 천 방어구 전용 규칙, 마법 무기 5종(참나무 지팡이·비전 마도서·수정 지팡이·비전 마법봉·고대 마도서), 무기 스킬 3종(비전 폭발·마력 파동·연쇄 번개), 직업 스킬 5종(화염구·서리 고리·마력 보호막·낙뢰·운석 낙하), 특수 퍽 10종, 신규 지속 피해 `화상` 및 `마력 보호막` 흡수 구현
- C안 하이브리드 마법진 룬 시전 & 전용 초상화(`public/assets/portraits/mage.webp`·`src/render/spellCircle.ts`·`src/render/combat.ts`·`src/render/slash.ts`·`src/render/portraitImages.ts`·`src/render/portrait.ts`·`src/render/inventory.ts`·`src/main.ts`): 1탭 가이드 따라 그리기·숙련자 자유 그리기(70~135%)·같은 버튼 2탭/단축키 빠른 시전(85%) 및 그로기 피니시 오망성(`☆`) 「비전 붕괴」 적용

**4.34단계 (v0.34 · Gemini NEON 013)**

- 원거리 공통 규칙 및 레인저 정식 복귀(`src/sim/constants.ts`·`src/sim/data.ts`·`src/sim/items.ts`·`src/sim/perks.ts`·`src/sim/sim.ts`·`src/sim/combat.ts`·`src/profile.ts`): 원거리 무기 장착 시 3칸 조우 및 거리별 피해 배율(80%/100%/90%), 레인저 조준 원 1클릭 정밀 사격(85~135% · Q 88% 빠른 속사), 장궁·석궁, 직업 스킬 5종, 특수 퍽 10종, 그로기 피니시 「심장 관통」 구현
- 공통 거리 이동 버튼 및 전술 거리 시각화(`src/render/layout.ts`·`src/render/combat.ts`·`src/render/slash.ts`·`src/render/render.ts`·`src/main.ts`): 전 직업 공통 `다가가기(Z/↑)`·`물러나기(C/↓)` 별도 버튼 분리(4개 행동 칸 전부 스킬용), 3단 원근 바닥 구역선·0.22초 전진/후퇴 보간·전술 거리 트랙(내 배율 + 적 사거리 붉은 띠)·거리별 크기 대비 및 상태 배지 적용

**4.33단계 (v0.33 · Gemini NEON 012)**

- 전투 가독성 개선(`src/sim/constants.ts`·`src/sim/types.ts`·`src/sim/combat.ts`·`src/render/combat.ts`·`src/main.ts`): 스킬체크 중·직후 0.4초 게이지 정지 및 내 차례 선택 중 적 행동 게이지 45% 전술 감속, 선두 게이지 50%+ 다음 행동 예고 배지와 적 평타 0.25초 전방 돌진, 왼쪽 여백 미니 전투 행동 피드(3~4줄), 중앙 판정 레인 위 1.2초 직전 결과 배너, 70ms 히트스톱 및 디버프별 색상 베기 추가
- 저주받은 성 타일 6종 리뉴얼(`public/assets/castle/*.webp`·`src/render/castleImages.ts`·`src/render/render.ts`): 고딕 석조 바닥 3종·성벽 2종(기본/아치)·어두운 성벽 윗면 적용 및 보스방·큰 방 중앙 연속 금테 붉은 융단 배치

**4.32단계 (v0.32, 직접 QA 7차 · Gemini NEON 011)**

- 던전 상호작용 통일(`src/sim/sim.ts`·`src/render/layout.ts`·`src/render/render.ts`·`src/main.ts`): 상자·시체·이벤트·미믹이 밟는 즉시 열리거나 기습하지 않고 발밑에서 상호작용 버튼(`E`/`F`/`Space`·모바일 버튼)으로 직접 열도록 변경
- 바바리안 그로기 피니시(`두개골 분쇄`) 타수(1~3타, 기본 2타)·피해 배율 하향 및 선두 그로기 중 후위 지원 공격 취소·정지(`src/sim/constants.ts`·`src/sim/combat.ts`)
- 던전 이벤트 문턱 요구 스탯 상향(18~23) 및 나이트메어 난이도 차등(문턱 +5·확률 -15%p, `src/sim/sites.ts`)
- 가방·창고 겹친 소모품/재료 `나누기`(스택 분할) 기능 추가(`src/sim/inventory.ts`·`src/render/inventory.ts`·`src/main.ts`)
- 사망 시 자동 지급 제거(완전 빈손) 및 로비 홈 `기본 보급품 수령` 수동 버튼 추가(`src/profile.ts`·`src/sim/sim.ts`·`src/render/lobby.ts`·`src/main.ts`)

**4.31단계 (v0.31 · Gemini NEON 010)**

- 두 번째 던전 테마 「저주받은 성」 선택 칩(지하미궁 · 저주받은 성) 및 고딕 타일 4종(`public/assets/castle/*.webp`, `src/render/castleImages.ts`) 적용
- 저주받은 성 전용 몬스터 4종(`cursedKnight`·`gargoyle`·`vampireNoble`·`banshee`), 네임드 `lordValerian`, 보스 `countVlad` 데이터·배치·일러스트·도트 폴백 추가

**4.30단계 (v0.30 · Gemini NEON 009)**

- 탐험 화면 카메라 기본 1.5× 확대 및 로비 옵션 → 조작 `던전 확대` (1.0×~2.0×) 조절 추가(`src/render/layout.ts`, `src/render/render.ts`, `src/render/lobby.ts`, `src/main.ts`)
- 로비 배경을 흐릿하게 후처리한 다크 판타지 선술집 내부 일러스트로 교체(`public/assets/bg/lobby_tavern.webp`, `src/render/lobbyBg.ts`)
- 상인 탭 왼쪽 상인 카드 3장과 오른쪽 상인 소개·의뢰 패널의 상인 초상화 크기 확대(`src/render/lobby.ts`)

**4.29단계 (v0.29 · Gemini NEON 008)**

- 탐험 던전 지형·오브젝트 14종 다크 판타지 손그림 에셋 적용(`public/assets/dungeon/*.webp`, `src/render/dungeonImages.ts`, `src/render/render.ts`): 석조 바닥 3종(기본·균열·이끼), 입체 석벽·윗면·벽 그림자, 철제 자물쇠 잠긴 문, 회전 고대 룬 탈출 포탈, 보물상자 4종(일반·잠긴 방 금고·숨겨진 황금 상자·열린 빈 상자), 해골 유해, 가죽 보따리, 석조 이벤트 제단 (앱 시작 시 선로딩·시야 밖 어두운 타일 오프스크린 캐시)
- 탐험 맵 영웅·파티원을 직업 초상화 원형 메달 토큰(`drawHeroToken`)으로, 몬스터 19종을 전투 일러스트 머리 영역 정밀 크롭 원형 메달 토큰(`drawMonsterHeadToken`)으로 통일해 가독성과 화풍 일관성을 높였다

**4.28단계 (v0.28 · Gemini NEON 007)**

- 직업 4종(`warrior`·`barbarian`·`rogue`·`ranger`) 및 상인 3종(`npc_potion`·`npc_weapon`·`npc_armor`) 다크 판타지 손그림 초상화 일러스트 적용(`public/assets/portraits/*.webp`, `src/render/portraitImages.ts`·`src/render/portrait.ts`, 체력 감소에 따른 핏빛 비네트·피격/회복 번쩍임·쓰러짐 흑백 연출 유지)
- 로그인 시 현재 접속 중인 전체 인원 수를 `players` 접속 신호(`seen`) 기준으로 집계해 로비 상단 바(`● 접속 N명`)와 소셜 탭 내 정보 카드에 표시(`src/online/social.ts`·`src/render/lobby.ts`·`src/render/social.ts`)
- 몬스터 19종(`preloadMonsterImages`) 및 초상화 7종(`preloadPortraitImages`)을 게임 시작 시 즉시 선로딩·비동기 디코딩하고, 로딩 중 도트 폴백을 억제해 전투 조우 직후 도트 그림이 잠깐 비치던 깜빡임 현상 수정(`src/main.ts`·`src/render/monsterImages.ts`)

**4.27단계 (v0.27, 직접 QA 6차 · Gemini NEON 006)**

- 전투 판정 과녁 화면 정중앙 통일(`render/layout.ts`·`render/combat.ts`·`main.ts`): 일반·연속·지원·스왑 노트는 양쪽 끝에서 동시에 중앙으로 수렴, 좌/우 긋기 노트는 해당 방향 한쪽에서만 등장. 오른쪽 끝 탭 버튼·별도 퀵 스왑 버튼을 없애고 중앙 과녁이 탭·스왑을 겸용
- 전투 리듬 판정 창 전체 타이트화(`src/judge.ts`) 및 일반·엘리트·나이트메어 몬스터 전체 강화(`src/sim/monsters.ts`)
- 직업별 그로기 피니시 기믹 구현(`src/sim/combat.ts`·`render/combat.ts`·`render/slash.ts`·`main.ts`): 그로기 시간에 비례해 약점수·타격수·피해 결정 — 도적(약점 찌르기, 정중앙 정확도 추가 피해·관통 섬광), 전사(승리의 일격, 원 꾹 눌러 차징 후 긋기·황금 대참격), 바바리안(두개골 분쇄, 위→아래 수직 내려긋기·선혈 비산)
- 탐험 화면 의뢰(퀘스트 진행도) 추적기 칩을 오른쪽 상단으로 이동(`src/render/quests.ts`)

**4.26단계 (v0.26, 직접 QA 5차 · Gemini NEON 005)**

- 첫 전투·첫 패턴 Space 입력 씹힘 수정(`judge` 전투별 초기화·`startTick` 식별·설명 카드 해제 시 프레임 시각 정렬·이른 입력 Miss 잠금 방지·연속 공격 첫 박자 여유 보장)
- 방 단위 지형 붕괴 삭제 → 페이즈마다 좁혀 오는 원형 **저주의 안개**(자기장)로 대체(안개 밖 이동 가능 + 초당 지속 피해, 고정 탈출구 제외 랜덤 탈출구는 안개 안쪽에서만 생성, 탐험·지도·전투 표시)
- 던전 난이도 상향: 레어·유니크 드랍률 소폭 하향, 몬스터 체력·공격력·등급 비율 상향, 선두 몬스터 공격·패턴 빈도 1.3배(후방 공격 빈도 유지)
- 그로기 시 연속 드래그(난도질) 및 클릭·탭·Space 연타 추가: 그로기 시간 비례 2~6타, 타격당 물리 피해 70%(그로기 치명타, 행동 게이지 미소모로 남은 그로기 시간 기존 행동 가능)
- Google 로그인 본명·이메일 노출 금지(`모험가XXXX` 임시 이름 + 첫 로그인 닉네임 설정 팝업 + 옵션 `닉네임 변경`)

**4.25단계 (v0.25, 직접 QA 4차 · Gemini NEON 004)**

- 모바일·터치 전투 오른쪽 물약·투척 위 전용 `◎ 탭` 버튼 추가(`combatLayout`·`render/combat.ts`·`main.ts`), 받아치기·연속 터치·지원 쳐내기 시 강조(기존 화면 빈 곳 탭 유지)
- `fontPx(size, maxPx)` 상한·실제 픽셀 줄간격·영역 클리핑을 공통 위젯(`theme.ts`)과 모든 렌더러에 적용해 `글자 크기` 크게/아주 크게에서도 UI 넘침·겹침 해소
- 스탯 칩·장비 옵션·스킬 예상 피해·소모품 수·후퇴/막기 확률·의뢰 진행 등 중요 텍스트 볼드 강조

**4.24단계 (v0.24, 직접 QA 3차 · Claude 마지막 작업)**

- 리듬 노트 판정(`render/combat.ts drawCheckOverlay`), 5등급(`Grade`, `REDUCTION_PCT`, `judge.ts windowsFor`), 스왑 성공 피해 0(`SWAP_SUCCESS_PCT`), 후위 피해 절반(`FOLLOWER_DMG_PCT`)
- 키 Q W E F + 스왑 R, 모바일 몬스터 옆 스왑 버튼(`quickSwapRect`), 긋기 방향 실루엣(`drawSwipeGhost`), ESC 잠금(`lockEscape`)
- 판금 패널티(`PLATE_AGI_PENALTY`, `PLATE_SPEED_PENALTY_PCT`), 무기 옵션 물리 공격력(`atk`, `gear.atkMain/atkSub`), 난이도 살짝 너프
- 의뢰 빠른 보기(`render/quests.ts`), 파티 연결 상태·해산 알림(`linkTrouble`, `notePartyChange`), 창고 모두 넣기(`storeAllToStash`), 글자 크기(`UI.fontScale`, `FONT_SCALES`)

**4.23단계 (v0.23, 직접 QA 2차)**

- 옵션 최대치(`OPTION_MAX`, `clampOption`), 글 겹침 해결(`drawLineBlock`), 회복 너프, 이벤트 재조정·4종 추가(`sites.ts`), 나이트메어 강화(`TIER_WEIGHTS`, `TIER_SCALE`, `populate.ts`), 조우 거리 1칸(`ENCOUNTER_RANGE`)

**4.22단계 (v0.22, 직접 QA 반영)**

- 전투 판정 레인·큰 키·테두리 신호·처음 판정 설명 카드(`src/render/combat.ts`), PC 행동 버튼 가운데(`combatLayout`)
- PC 탐험 단축 막대(`exploreLayout().hotbar`, `render.ts drawHotbar`)
- 물리/마법 계수 색(`skillCoefParts`, `richText`), 체간→무력화 표기, 나이트메어 입장비(`NIGHTMARE_FEE`), 훈련 스킬 30레벨, 창고 100개·정렬 창(`SortSpec`), 스탯 15 기준

**4.21단계 (v0.21, Gemini NEON 003)**

- 전투 몬스터 19종 일러스트 완성 (`public/assets/monsters/*.webp`, 합계 약 0.86MB)
- 코드 묶음 생성 `npm run context` → `참고/neon-context-*.txt` (Gemini가 드라이브에서 읽는 용도, 머지 때마다 갱신)

**4.20단계 (v0.20, Gemini NEON 002)**

- 전투 몬스터 이미지 에셋(`public/assets/monsters/<MonsterKind>.webp`) 우선, 없으면 도트 (`src/render/monsterImages.ts`). 샘플: 해골 전사·해골 왕

**4.19단계 (v0.19, Gemini NEON 001)**

- 전투 몬스터 19종 24×24 픽셀 아트(`src/render/monsterArt.ts`), 직업별 포트레이트 4종(`src/render/portrait.ts`), 파티 탭 안내 문구 정리
- 결투 카드에서 배낭 칸 제외(보안 규칙 11칸 제한에 걸리던 문제), 로비 숫자 키 1~6 = 홈 카드 순서

**4.18단계 (v0.18)**

- 직업 스킬 5개씩(Lv 1·3·6·10·14 해금), 2개를 골라 전투 `직업 1`·`직업 2` 버튼으로. 스킬 목록·전투 버튼에 계수(%)와 예상 피해
- 스탯 칩을 누르면 그 스탯이 지금 무엇을 얼마나 올리는지 설명
- 은신처(`src/hideout.ts`, `src/render/hideout.ts`): 침상·약초밭·지도 탁자·훈련장 Lv 0~3, 훈련 스킬 6종(`src/sim/camp.ts`, 모든 직업 공통). 던전 재료 드랍

**4.17단계 (v0.17)**

- 광고 보상(테스트 모드, `src/ads.ts`): 결과 화면 경험치 2배, 상인 새로 들여오기(하루 3번), 로비 🎁 일일 보상(물약 2·재료 2·다음 판 경험치 +50%, 하루 3번)
- 재료 3종(철 조각·질긴 가죽·마력 가루)과 창고 `재료` 분류. 실제 광고는 `src/ads.ts`의 공급자만 바꾸면 된다

**4.16단계 (v0.16)**

- 퍽 30개를 모두 특수 효과로 교체 (처형·암살·방패 반사·광전사·야만의 포효·소매치기·연막탄 등), 퍽 발동 연출, 결투장에도 퍽 적용

**4.15단계 (v0.15)**

- 무기 6종·방어구 19종·장신구 5종·보물 13종 추가
- 장착 장비에만 등급별 랜덤 옵션 1~5개, 부위별 옵션 풀 (모든 스탯·피해 증가·피해 감소·행동 속도·체간·치명타·회피·디버프 지속 증감·탈출 충전·물약)
- 디버프 출혈·독·둔화·약화 (몬스터 스킬 Miss·Good 때 걸림, 내 무기·스킬도 건다), 의지 효과, 물약이 출혈·독을 멎게 함

**4.14단계 (v0.14)**

- 던전 난이도 일반·나이트메어, 몬스터 등급 일반·엘리트·나이트메어 (등급 고리·기운, 이름 앞 등급)
- 새 몬스터 7종(총 10종), 보스방(해골 왕·살덩이 골렘), 네임드 4종(고유 네임드 유니크 확정 드랍)
- 이벤트 선택지 8종(스탯 문턱·확률), 미믹, 모든 방을 정리하면 숨겨진 보물상자, 잠긴 방과 녹슨 열쇠
- 바바리안·도적 (무기 양손 전투도끼·한손 도끼·단검, 투척 표창), 직업 레벨 1~20과 직업별 퍽 10개·퍽 칸 4칸, 결과 화면 경험치

**4.13단계 (v0.13)**

- 확성기: 공지(Firebase 콘솔에서 씀)와 패치노트 창, 점검 화면, 업데이트 알림(새 버전으로 처음 켜면 패치노트, 하는 도중 새 버전이 나오면 새로고침 안내)
- 로비 홈 채팅 상자와 공지 상자, 옵션에 `내 계정 ID 복사`
- 경매장 등록 최대 3일 (지나면 판매자 창고로)
- 부활 대가, 관전, 방장 나가기 경고창, 사망 직후 입력 막기, 판 도중 창 닫기 확인
- 스테미너 회복 약 20% 감소, 고정 탈출구 0~2개(숨은 자리, 2페이즈부터), 파티 판 탈출구 +1~2, 파티 임시 2명

**4.12단계**

- 파티 플레이: 방장 기기가 서버(WebRTC 직접 연결, 연결 정보만 Firestore), 각자 1:1 전투, 쓰러짐·살리기·유해, 방장이 나가거나 끊기면 파티원 판 취소(들고 간 것 돌려받음)
- 로비 홈 화면(가운데 영웅 + 양옆 카드), 옵션 화면(진동·지연·계정·직업 초기화·전체 초기화·회원 탈퇴)
- 전투: 잡몹은 머리 옆 막대만, 보스만 위쪽 큰 체력바. PC 마우스 드래그(범위 공격 대응) 인식 개선
- 탐험: 상태 줄(달리기·숨참·안전·탈출·곧 무너짐)과 영웅 둘레 달리기·숨참 그림

**4.11단계**

- 장비 가방 칸 + 모험가 배낭(커먼 40 · 언커먼 45 · 레어 50 · 유니크 60칸, 능력치 없음). 갑옷장이 하넬이 늘 1개 들여놓는다
- 페이즈 단축(총 14분 15초), 첫 탈출구 5분 42초
- 전투: 상대 머리 옆 체력·행동 막대("곧 행동!"), 조우 알림, 긋는 경로의 베기 잔상, 스왑으로 막으면 방패 연출

**4.10단계**

- 다크 판타지 UI: 석벽 바탕·불씨, 청동 테두리 패널·버튼·탭·칩·막대, 명조 제목(Gowun Batang), 따뜻한 탐험·지도 색 (`src/render/theme.ts`)
- 조작 피드백: 호버 빛·손가락 커서, 누름·물결, 실패 시 흔들림, 탭 전환 표시줄·내용 떠오름, 골드 숫자 굴림·+N, 막대 잔상, 결과 알림(토스트), 안드로이드 진동
- 창고 종류별 보기·자동 정렬 유지·가방 정리
- 소셜: 친구·접속 표시·채팅(전체·파티·귓속말, 차단·신고, 도배 제한)·결투장(고스트, 엘로 점수)·파티 대기실
- 세로로 돌렸다가 가로로 돌아오면 화면이 멈추던 문제 수정

**Firebase 보안 규칙 적용** (4.13단계에서 점검·공지(`meta`, `notices`) 읽기와 경매장 3일 기한 규칙이 추가되어 **다시 게시해야 한다**): Firebase 콘솔 → Firestore Database → 규칙 탭에 `firestore.rules` 내용을 붙여 넣고 `게시`. (무료 요금제라 남의 데이터는 막지만, 조작된 클라이언트가 자기 골드·창고를 고치는 것은 못 막는다. 정식 서비스 전에 서버 함수로 옮길 예정)

아직 없는 것: 던전 진행·드랍의 서버 판정(지금은 클라이언트), 경매장·거래의 서버 함수 검증(지금은 드랍과 상점 상자를 클라이언트에서 굴리고 창고·골드는 브라우저에 저장).

## 운영: 점검 · 공지 · 패치노트

모두 Firebase 콘솔(https://console.firebase.google.com → 프로젝트 → Firestore Database → 데이터)에서 한다. 바꾸면 접속 중인 사람에게 바로 반영된다.

**점검 켜기/끄기**

1. 컬렉션 `meta` → 문서 ID `status`를 만든다 (처음 한 번)
2. 필드: `maintenance` (boolean), `title` (string, 비우면 "점검 중"), `message` (string, 안내 글), `until` (string, 예: `오후 3시`), `allow` (array of string, 점검 중에도 들어갈 계정 ID)
3. `maintenance`를 `true`로 바꾸면 점검 화면, `false`로 바꾸면 끝. 하던 판은 끝까지 할 수 있다
4. 내 계정 ID는 게임 ⚙ 옵션 → `내 계정 ID 복사`. `allow`에 넣으면 점검 중에도 확인할 수 있다 (점검 화면의 `운영자 로그인`)

**공지 쓰기**

1. 컬렉션 `notices` → 문서 추가 (자동 ID)
2. 필드: `title` (string), `body` (string, 줄바꿈 가능), `at` (timestamp, 지금 시각), `pinned` (boolean, 맨 위 고정)
3. 저장하면 접속 중인 사람에게 "새 공지" 알림과 확성기 빨간 점. 지우면 사라진다

**패치노트**: `src/patchNotes.ts` 맨 위에 항목을 더하고 배포한다. 맨 위 항목 번호가 게임 버전이다. 배포하면 하던 사람에게는 "새 업데이트" 알림이, 새로 켜는 사람에게는 패치노트 창이 뜬다.

## 구조

```
src/
  sim/         DOM과 Math.random, Date를 쓰지 않는 순수 시뮬레이션. 서버(Cloud Functions)에서 그대로 재사용한다.
    data.ts    직업·무기·스킬·몬스터 수치 (밸런스 조정은 여기서)
    stats.ts   스탯 커브와 파생 능력치
    sim.ts     탐험 진행, 조우 판정, 리플레이
    combat.ts  전투
    phases.ts  페이즈·붕괴·탈출구·탈출 충전·추격자
    populate.ts 입장할 때 던전 채우기: 몬스터 등급·보스·네임드·상자·미믹·잠긴 방·이벤트 자리
    monsters.ts 몬스터 정의 + 등급 배율
    sites.ts   던전 이벤트 선택지와 결과
    perks.ts   직업별 퍽 10개, 레벨·경험치, 퍽 칸
    items.ts   아이템 베이스·등급·랜덤 옵션·드랍
    inventory.ts 칸 인벤토리·장비·안전 주머니·컨테이너(상자·시체·더미·창고)
    world.ts   맵 위 몬스터 이동
  judge.ts     스킬체크 판정 (클라이언트 로컬 시계, 등급만 sim에 전달)
  render/      Canvas 렌더러 (탐험, 전투, 지도, 인벤토리·루팅·끌어다 놓기, 로비·상점, 배치)
  profile.ts   창고·장비·안전 주머니·골드·상인 저장 (localStorage + 로그인 시 Firebase)
  online/      Firebase 연동 (로그인·서버 저장·경매장·1:1 거래, social.ts: 친구·채팅·결투 카드·파티), 설정값
  duel.ts      결투장: 결투 카드 → 고스트 변환, 엘로 점수
  sim/party.ts 파티 판: 영웅별 칸, 한 틱에 모두 돌리기, 쓰러짐·살리기·유해
  net/sync.ts  파티 동기화: 파티원이 보는 판을 바뀐 부분만 보내고 덮어쓰기, 주고받는 말
  patchNotes.ts 패치노트 (게임 버전 = 맨 위 항목)
  ads.ts       보상형 광고 (지금은 테스트 광고 창, 공급자를 바꾸면 실제 광고)
  render/news.ts 확성기 창(공지·패치노트)과 점검 화면
  render/spectate.ts 관전 화면 띠와 판이 끝난 화면의 [관전하기 | 나가기]
  render/sitePrompt.ts 이벤트 선택지 창
  online/p2p.ts WebRTC 데이터 채널 + Firestore 연결 정보 주고받기
  merchants.ts 상인·우호도·의뢰
  ui/prompt.ts 코드·가격 입력 창 (HTML)
  ui/chatInput.ts 채팅 입력칸 (캔버스 위에 겹친 HTML input)
  main.ts      입력, 고정 틱 루프(100ms)
```

## 다음 단계

남은 목록은 `기획서.md` 10장 "아직 반영되지 않은 것"에 정리했다. 큰 것: 강화·제작, 나머지 직업(워록·마법사·바드·치유술사)과 도트, 유물, 던전 결과·드랍·거래·결투 점수의 서버 검증(Cloud Functions), 파티 함께 싸우기, 최종 그림.
