// 직업별 첫 전투 상세 튜토리얼(4단계 가이드) + 로비 훈련장(허수아비) 드로잉 및 실시간 딜 체킹 HUD (QA 2).
import { CLASSES, type ClassId } from '../sim/data';
import { combatLayout, fontPx, inRect, MIN_TOUCH, UI, type Rect } from './layout';
import { button, divider, fit, panel, roundRect, T, txt, wrap } from './theme';

export interface ClassTutorialState {
  classId: ClassId;
  page: number;
  paused: boolean;
}

interface TutorialPage {
  badge: string;
  title: string;
  points: readonly string[];
  tip: string;
}

const CLASS_TUTORIAL_PAGES: Record<ClassId, readonly TutorialPage[]> = {
  warrior: [
    {
      badge: '1/4 · 기본 공격 & 무기 스왑',
      title: '전사 — 공수 균형과 방패 전환',
      points: [
        '행동 게이지(파란 바)가 100% 차면 하단 행동 버튼이 황금빛으로 켜진다. 기본 공격(Q)과 스킬을 직접 고른다.',
        '주무기 한손검/양손검으로 공격하고, 보조무기 방패(R 스왑)를 들고 있으면 받는 피해가 15~20% 줄어든다.',
        '내 행동 게이지가 100% 찬 동안은 적의 행동 게이지 충전 속도가 45%로 느려져 여유 있게 판단할 수 있다.',
      ],
      tip: '팁: 적의 파란 스왑 공격(⇄)에 맞춰 무기를 바꾸면 피해를 0으로 막고 반격한다.',
    },
    {
      badge: '2/4 · 직업 스킬 & 무기 스킬',
      title: '무력화 누적과 시전 끊기',
      points: [
        '직업 1(W) 「분쇄 강타」는 적에게 5초 약화(-25% 피해)와 큰 무력화를 준다. 무기 스킬(E) 「베어 가르기」는 출혈을 남긴다.',
        '방패를 든 상태에서 무기 스킬(E) 「방패 밀치기」는 거리를 벌리고 4초 둔화를 건다.',
        '레벨이 오르면 로비 직업 탭에서 「방패 돌진(시전 끊기)」「전투 의지」「심판의 일격」 등 2개 스킬을 조합해 들고 갈 수 있다.',
      ],
      tip: '팁: 붉은 숫자 계수는 물리 피해, 노란 바가 0이 되면 적이 그로기에 빠진다.',
    },
    {
      badge: '3/4 · 방어 & 패턴 대응',
      title: '슬링 패링 & 진자 왕복 흘려내기',
      points: [
        '적의 강공·휩쓸기·스왑 공격 시 하단 노트가 중앙에 겹치는 순간, 화면 중앙 원을 목표 원으로 빠르게 드래그해 꽂는다.',
        '연속 공격(여러 번 연타)은 화면을 누른 채 중앙 가드를 빛나는 방향(◀ ↔ ▶)으로 좌우 왕복해 박자마다 흘려낸다.',
        'Perfect면 피해 0 + 강력한 반격! Great(-70%) · Good(-40%) · Bad(-20%)로 피해가 줄어든다.',
      ],
      tip: '팁: 방어 타이밍을 놓칠 것 같으면 물러나기(C/↓) 「긴급 회피」로 위기를 넘길 수 있다.',
    },
    {
      badge: '4/4 · 그로기 피니시 & 거리 조절',
      title: '승리의 일격 — 차징 후 대참격',
      points: [
        '적의 무력화 바(노란 바)를 0으로 만들면 그로기에 빠진다. 이때 모든 공격이 치명타로 들어가고 전용 피니시가 열린다.',
        '전사의 그로기 피니시 「승리의 일격」: 몬스터 위 황금 원을 꾹 눌러 차징(최대 100%)한 뒤 드래그(또는 SPACE 홀드→떼기)로 벤다!',
        '거리 트랙 양옆 ▲ 다가가기(Z/↑) · ▼ 물러나기(C/↓) 버튼(또는 마우스 휠)으로 언제든 전투 거리를 조절할 수 있다.',
      ],
      tip: '준비 완료! 훈련장에서 허수아비를 상대로 차징과 슬링 패링을 마음껏 연습해 보자.',
    },
  ],
  barbarian: [
    {
      badge: '1/4 · 기본 공격 & 묵직한 화력',
      title: '바바리안 — 압도적 한 방과 출혈',
      points: [
        '높은 힘과 활력을 바탕으로 양손 전투도끼·한손 도끼의 묵직한 한 방 피해를 꽂아 넣는다.',
        '행동 게이지가 100% 차면 하단 버튼(Q/W/E/F)으로 공격과 스킬을 직접 고른다. 적 사거리 밖이면 Q로 자동 접근한다.',
        '판금 장비는 방어도가 매우 높지만 부위당 민첩 -1·행동 속도 -3%가 적용되니 취향에 맞게 조합한다.',
      ],
      tip: '팁: 체력이 낮아질수록 강해지는 퍽(광전사·피의 갈증·고통 무시)과 궁합이 뛰어나다.',
    },
    {
      badge: '2/4 · 직업 스킬 & 무기 스킬',
      title: '야만의 일격 · 무력화 파괴',
      points: [
        '직업 1(W) 「야만의 일격」은 240% 물리 피해와 큰 무력화·출혈을 입히는 핵심 주력기다.',
        '양손 도끼 무기 스킬(E) 「회전 베기」는 후위 몬스터 전체를 휩쓸고, 한손 도끼 「두개골 깨기」는 무력화 피해가 매우 크다.',
        '「도약 내려찍기」는 원거리(거리 3)에서도 단숨에 근접해 붙으며, 「피의 포효」는 회복과 약화를 동시에 건다.',
      ],
      tip: '팁: 투척 손도끼(2번 키)는 행동 게이지를 쓰지 않고 원거리 견제·보스 기믹 차단에 유용하다.',
    },
    {
      badge: '3/4 · 방어 & 패턴 대응',
      title: '슬링 패링 & 진자 왕복 흘려내기',
      points: [
        '적이 강공·휩쓸기·스왑 공격을 쓰면 하단 노트가 중앙에 겹치는 순간, 중앙 원을 목표 원으로 빠르게 드래그해 넣는다.',
        '연속 공격(다단 타격)은 누른 채 좌 ↔ 우로 왕복하며 빛나는 방향(◀/▶)으로 박자마다 공격을 흘려낸다.',
        'Perfect면 피해 0 + 높은 무력화 반격이 들어가 적을 빠르게 그로기로 몰아넣을 수 있다.',
      ],
      tip: '팁: 위급할 때는 물러나기(C/↓) 「긴급 회피」로 적의 치명적인 패턴을 피하자.',
    },
    {
      badge: '4/4 · 그로기 피니시 & 거리 조절',
      title: '두개골 분쇄 — 수직 내려찍기',
      points: [
        '적의 무력화가 0이 되면 그로기에 빠진다. 그로기 시간 동안 전용 피니시 「두개골 분쇄」를 1~3회 몰아칠 수 있다.',
        '몬스터 위 붉은 세로 가이드 선을 따라 위에서 아래로 빠르게 드래그(또는 S/↓ 키)해 두개골을 내려찍는다!',
        '그로기 피니시는 행동 게이지를 소모하지 않으므로, 분쇄 후 바로 「야만의 일격」을 연계하면 폭발적인 피해가 터진다.',
      ],
      tip: '준비 완료! 허수아비에게 위→아래 수직 내려긋기 손맛을 먼저 익혀 보자.',
    },
  ],
  rogue: [
    {
      badge: '1/4 · 기본 공격 & 빠른 행동 속도',
      title: '도적 — 민첩·독 중첩·기본 회피 15%',
      points: [
        '전 직업 중 가장 빠른 행동 게이지 속도와 기본 회피 15%를 지닌 암살자다(천·가죽 방어구 착용).',
        '단검·스틸레토 기본 공격(Q)은 높은 확률로 독을 쌓아 1초마다 지속 피해를 준다(기본 3중첩, 퍽으로 5중첩).',
        '빠른 턴 회전으로 적보다 먼저 스킬을 꽂고, 치명타와 급소 공격으로 단시간에 처치한다.',
      ],
      tip: '팁: 투척 표창(2번 키)은 무력화 피해가 커서 적을 그로기로 만들기 좋다.',
    },
    {
      badge: '2/4 · 직업 스킬 & 무기 스킬',
      title: '방어 무시 찌르기와 은신 치명타',
      points: [
        '직업 1(W) 「그림자 찌르기」는 적의 막기(가드)를 무시하고 독을 2중첩 쌓는다.',
        '단검 무기 스킬(E) 「연속 찌르기」는 3연타, 레이피어 「찌르고 빠지기」는 출혈+가드 무시로 강력하다.',
        '「그림자 숨기」는 다음 공격을 확정 치명타로 만들고 게이지 60%를 돌려받으며, 「목 긋기」는 적 시전을 끊는다.',
      ],
      tip: '팁: 「그림자 숨기」 → 「그림자 찌르기」 연계로 확정 치명타 폭딜을 넣자.',
    },
    {
      badge: '3/4 · 방어 & 패턴 대응',
      title: '슬링 패링 & 진자 왕복 흘려내기',
      points: [
        '체력이 낮아 피격에 취약하므로 방어가 핵심이다. 노트가 중앙에 겹칠 때 중앙 원을 목표 원으로 빠르게 드래그한다.',
        '연속 공격은 누른 채 좌 ↔ 우로 왕복하며 빛나는 방향(◀/▶)으로 박자마다 흘려낸다.',
        'Perfect에 성공하면 피해 0 + 반격으로 독/치명타 흐름을 이어갈 수 있다.',
      ],
      tip: '팁: 파란 스왑 공격(⇄)은 Miss만 아니면 피해 0이므로 침착하게 대응하자.',
    },
    {
      badge: '4/4 · 그로기 피니시 & 거리 조절',
      title: '약점 찌르기 — 정중앙 정밀 타격',
      points: [
        '적이 그로기에 빠지면 몬스터 몸에 보라색 약점 표적 원(3~7곳)이 동시에 드러난다.',
        '약점 원의 정중앙 황금 코어를 정확히 클릭·터치할수록 추가 피해와 함께 「약점 급소!」 치명타가 터진다.',
        '약점을 모두 찌른 뒤에도 남은 그로기 시간 동안 스킬을 이어서 넣을 수 있다.',
      ],
      tip: '준비 완료! 훈련장 허수아비에서 「★ 즉시 그로기」를 눌러 약점 찌르기를 연습해 보자.',
    },
  ],
  ranger: [
    {
      badge: '1/4 · 활 필수 장착 & 조준 원 정밀 사격',
      title: '레인저 — 활 3계열 & 전 거리 사격',
      points: [
        '레인저는 활(단궁·곡궁·장궁)을 반드시 장착해야 던전·훈련장에 입장하고 공격·스킬을 쓸 수 있다.',
        '단궁(빠른 속도 +18%) · 곡궁(균형 · 곡사 화살) · 장궁(고화력 · 속도 -15%) 중 취향에 맞게 고른다.',
        '게이지가 100% 차면 몬스터 위 흔들리는 조준 원이 열린다! 중앙을 클릭하면 85~135% 정밀 사격, Q 버튼은 88% 빠른 속사(전 거리 가능 · 거리 2 최적 100%).',
      ],
      tip: '팁: 거리 1은 80%, 거리 2는 100%(최적), 거리 3은 90% 피해 계수가 적용된다.',
    },
    {
      badge: '2/4 · 직업 스킬 & 무기 스킬',
      title: '거리 유지와 표식 치명타',
      points: [
        '직업 1(W) 「백스텝 사격」은 공격과 동시에 거리 +1 물러나 근접 적에게서 안전하게 벗어난다.',
        '「속박 화살(5초 둔화)」「속사(3연발)」「사냥꾼의 표식(다음 공격 확정 치명타 + 조준 원 확대 + 게이지 50% 환급)」을 조합한다.',
        '무기 스킬(E): 단궁 「관통 사격」 · 곡궁 「곡사 화살」 · 장궁 「강사격(출혈+대무력화)」.',
      ],
      tip: '팁: 「사냥꾼의 표식」 직후 조준 원 정중앙을 노리면 거대한 치명타가 터진다.',
    },
    {
      badge: '3/4 · 방어 — 리듬게임 없는 순수 패턴 요격',
      title: '약점 표적 요격 (시간 내 사격)',
      points: [
        '레인저는 리듬게임·박자 타이밍이 전혀 없다! 적이 공격을 준비하면 중앙 조준 창에 약점 표적(1~4개)이 뜬다.',
        '제한 시간 안에 빛나는 표적을 모두 클릭·터치해 쏴 맞히면 즉시 완벽 요격(피해 0 + 요격 반격)이 발동한다!',
        '연속 공격은 번호 순서(1→2→3…)대로 쏘고, 파란 스왑 표적(⇄)은 클릭하거나 R 키로 즉시 완파한다.',
      ],
      tip: '팁: 박자를 기다릴 필요 없이 표적이 뜨자마자 빠르게 전부 쏘아 맞히면 된다.',
    },
    {
      badge: '4/4 · 그로기 피니시 & 긴급 회피',
      title: '심장 관통 & 전술 카이팅',
      points: [
        '적이 그로기에 빠지면 「심장 관통」 수축 저격 링이 나타난다. 링이 중앙 심장 원에 겹치는 순간 클릭(또는 SPACE)해 관통 저격을 날린다!',
        '거리 2(중거리 100%)를 유지하도록 ▲ 다가가기(Z/↑) · ▼ 물러나기(C/↓)와 「백스텝 사격」을 활용하자.',
        '적 패턴 직전·진행 중 물러나기는 「긴급 회피」로 발동하지만 쿨타임이 기니(10.4초) 꼭 필요할 때 아껴 쓴다.',
      ],
      tip: '준비 완료! 훈련장에서 조준 원 사격과 약점 표적 요격을 바로 연습해 보자.',
    },
  ],
  mage: [
    {
      badge: '1/4 · 별자리 노드 결속 (한 붓 잇기)',
      title: '마법사 — 주문력 & 마법진 시전',
      points: [
        '지능(주 주문력)과 의지(보조 주문력)로 강력한 마법 피해를 입히는 원거리 주문 직업이다(천 방어구 전용).',
        '행동 게이지가 100% 차면 화면 중앙 마법진에 스킬별 빛나는 별자리 노드(3~5개)가 전개된다.',
        '1번 별부터 마지막 별까지 한 붓으로 드래그해 이으면 마지막 별에 닿는 즉시 135% 과충전 시전! (버튼 1클릭=스킬 전환 · 재클릭/단축키=85% 즉시 시전)',
      ],
      tip: '팁: 원거리 기본 공격(비전탄)은 사거리 제한 없이 전 거리(80%/100%/90%)에서 발사된다.',
    },
    {
      badge: '2/4 · 직업 스킬 & 무기 스킬',
      title: '화상 · 서리 둔화 · 마력 보호막',
      points: [
        '직업 스킬(W/F): 「화염구(무리 전체+화상)」「서리 고리(거리 +1 + 전체 둔화)」「마력 보호막(최대 체력 25% 흡수 + 게이지 50% 환급)」.',
        '상위 스킬 「낙뢰(가드 무시+시전 끊기)」「운석 낙하(초대형 광역 화상)」로 전장을 제압한다.',
        '무기 스킬(E): 지팡이 「비전 폭발」 · 마도서 「마력 파동(거리+1·둔화)」 · 마법봉 「연쇄 번개(전체 연쇄)」.',
      ],
      tip: '팁: 별자리 한 붓 결속 완벽 시전 시 가드 무시와 강화된 대형 마법 연출이 발동한다.',
    },
    {
      badge: '3/4 · 방어 — 고속 위험 구역 회피',
      title: '움직이는 안전 지대 추적 회피',
      points: [
        '적 공격 시 하단 리듬 레인 대신 중앙 전술 아레나에 붉은 위험 구역과 빠르게 왕복 이동하는 청록 안전 지대가 나타난다.',
        '클릭(즉시 대시) · 드래그(연속 추적) · 방향키/WASD로 영웅 토큰을 안전 지대 안으로 옮겨 피한다!',
        '충돌 시점 정중앙 ★에 자리 잡거나 직전(0.38초 이내) 진입하면 완벽 회피(피해 0 + 비전 역장 반격)! 스왑(⇄)은 R 키로 즉시 회피한다.',
      ],
      tip: '팁: 마법사는 안전 지대가 빠르게 움직이므로 마우스 드래그로 원을 따라가면 안정적이다.',
    },
    {
      badge: '4/4 · 그로기 피니시 & 보호막 운영',
      title: '비전 붕괴 — 오망성(☆) 5별 결속',
      points: [
        '적이 그로기에 빠지면 마법진에 5개 별자리 오망성(☆)이 열린다. 1→2→3→4→5번 별을 한 붓으로 이어 「비전 붕괴」를 터뜨린다!',
        '체력이 낮으므로 「마력 보호막」과 거리 2~3 유지(서리 고리·마력 파동)로 안전하게 딜을 넣는 것이 핵심이다.',
      ],
      tip: '준비 완료! 훈련장에서 별자리 한 붓 잇기와 고속 위험 구역 회피를 익혀 보자.',
    },
  ],
};

export interface TutorialLayout {
  box: Rect;
  prev: Rect;
  next: Rect;
  skip: Rect;
  s: number;
}

export function tutorialLayout(w: number, h: number): TutorialLayout {
  const s = Math.max(0.72, Math.min(1.12, Math.min(w / 1000, h / 620)));
  const bw = Math.min(w - 28, UI.compact ? 560 : 620 * s);
  const bh = Math.min(h - 24, UI.compact ? 320 : 390 * s);
  const box = { x: (w - bw) / 2, y: (h - bh) / 2, w: bw, h: bh };
  const btnH = UI.compact ? Math.max(MIN_TOUCH, 42) : Math.max(36, 40 * s);
  const pad = 16 * s;
  const by = box.y + box.h - pad - btnH;
  const skipW = Math.max(76, 94 * s);
  const navW = Math.max(96, 126 * s);
  const skip = { x: box.x + pad, y: by, w: skipW, h: btnH };
  const next = { x: box.x + box.w - pad - navW, y: by, w: navW, h: btnH };
  const prev = { x: next.x - 8 * s - navW, y: by, w: navW, h: btnH };
  return { box, prev, next, skip, s };
}

export type TutorialHit = 'prev' | 'next' | 'skip' | 'inside' | null;

export function hitClassTutorial(w: number, h: number, tut: ClassTutorialState, x: number, y: number): TutorialHit {
  const L = tutorialLayout(w, h);
  if (inRect(L.skip, x, y)) return 'skip';
  if (inRect(L.next, x, y)) return 'next';
  if (tut.page > 0 && inRect(L.prev, x, y)) return 'prev';
  if (inRect(L.box, x, y)) return 'inside';
  return null;
}

export function tutorialPageCount(classId: ClassId): number {
  return CLASS_TUTORIAL_PAGES[classId].length;
}

export function drawClassTutorial(ctx: CanvasRenderingContext2D, w: number, h: number, tut: ClassTutorialState): void {
  const L = tutorialLayout(w, h);
  const s = L.s;
  const cls = CLASSES[tut.classId];
  const pages = CLASS_TUTORIAL_PAGES[tut.classId];
  const pIdx = Math.max(0, Math.min(pages.length - 1, tut.page));
  const pg = pages[pIdx];
  const last = pIdx >= pages.length - 1;

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.68)';
  ctx.fillRect(0, 0, w, h);

  panel(ctx, L.box, { tone: 'raised', accent: cls.color, glow: true, s });
  const pad = 18 * s;
  const ix = L.box.x + pad;
  const iw = L.box.w - pad * 2;
  let y = L.box.y + 14 * s;

  // 상단: 직업명 배지 + 페이지 점
  const headMax = Math.max(13, Math.floor(19 * s));
  txt(ctx, fit(ctx, `${cls.name} 전투 튜토리얼 · ${pg.badge}`, iw - 90 * s, 14 * s, true, false, headMax), ix, y, 14 * s, cls.color, { bold: true, maxPx: headMax });
  const dotGap = 14 * s;
  const dotX0 = L.box.x + L.box.w - pad - (pages.length - 1) * dotGap;
  for (let i = 0; i < pages.length; i++) {
    ctx.beginPath();
    ctx.arc(dotX0 + i * dotGap, y + 8 * s, i === pIdx ? 4.5 * s : 3.2 * s, 0, Math.PI * 2);
    ctx.fillStyle = i === pIdx ? cls.color : i < pIdx ? T.gold : 'rgba(200,185,150,0.28)';
    ctx.fill();
  }
  y += fontPx(14 * s, headMax) + 6 * s;

  const titleMax = Math.max(15, Math.floor(22 * s));
  txt(ctx, fit(ctx, pg.title, iw, 18 * s, true, true, titleMax), ix, y, 18 * s, T.goldHi, { bold: true, title: true, shadow: true, maxPx: titleMax });
  y += fontPx(18 * s, titleMax) + 8 * s;
  divider(ctx, ix, y, iw, cls.color);
  y += 12 * s;

  // 본문 항목 (클리핑으로 넘침 방지)
  const tipH = (UI.compact ? 30 : 34) * s;
  const bodyBot = L.next.y - 10 * s - tipH - 8 * s;
  const bodyFs = (UI.compact ? 12 : 13) * s;
  const bodyMax = Math.max(11, Math.floor(15 * s));
  const lh = fontPx(bodyFs, bodyMax) + 5 * s;

  ctx.save();
  ctx.beginPath();
  ctx.rect(ix - 2, y - 2, iw + 4, Math.max(20, bodyBot - y + 4));
  ctx.clip();
  for (const pt of pg.points) {
    const lines = wrap(ctx, `• ${pt}`, iw - 4, bodyFs, false, bodyMax);
    for (let li = 0; li < lines.length; li++) {
      if (y + lh > bodyBot + 4) break;
      txt(ctx, lines[li], li === 0 ? ix : ix + 10 * s, y, bodyFs, T.text, { maxPx: bodyMax });
      y += lh;
    }
    y += 5 * s;
  }
  ctx.restore();

  // 하단 팁 박스
  const tipBox = { x: ix, y: L.next.y - 8 * s - tipH, w: iw, h: tipH };
  panel(ctx, tipBox, { tone: 'inset', accent: 'rgba(224,183,90,0.45)', corners: false });
  const tipMax = Math.max(10, Math.floor(tipH * 0.45));
  txt(ctx, fit(ctx, pg.tip, tipBox.w - 16 * s, 11.5 * s, true, false, tipMax), tipBox.x + 8 * s, tipBox.y + tipBox.h / 2 + 0.5, 11.5 * s, '#ffe6a3', { bold: true, baseline: 'middle', maxPx: tipMax });

  // 버튼 3개
  button(ctx, L.skip, '건너뛰기', { s, kind: 'ghost', size: 12 });
  if (pIdx > 0) button(ctx, L.prev, '◀ 이전', { s, kind: 'normal', size: 13 });
  button(ctx, L.next, last ? '전투 시작 ▶' : '다음 ▶', { s, kind: 'primary', size: 13.5, title: true });

  ctx.restore();
}

// ---- 허수아비 전용 일러스트 (Canvas 2D) -----------------------------------------

export function drawTrainingDummy(
  ctx: CanvasRenderingContext2D,
  cx: number,
  ground: number,
  size: number,
  casting: boolean,
  flashAlpha = 0,
): void {
  const s = size / 180;
  ctx.save();
  // 바닥 그림자
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(cx, ground, size * 0.3, size * 0.055, 0, 0, Math.PI * 2);
  ctx.fill();

  if (casting) {
    ctx.fillStyle = 'rgba(255,190,74,0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, ground - size * 0.48, size * 0.34, size * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 나무 받침대 + 세로 기둥
  ctx.fillStyle = '#5a3a20';
  ctx.strokeStyle = '#24140a';
  ctx.lineWidth = Math.max(1.5, 2 * s);
  roundRect(ctx, cx - 34 * s, ground - 10 * s, 68 * s, 10 * s, 3 * s);
  ctx.fill();
  ctx.stroke();

  roundRect(ctx, cx - 7 * s, ground - 146 * s, 14 * s, 138 * s, 3 * s);
  ctx.fill();
  ctx.stroke();

  // 가로 팔 막대
  roundRect(ctx, cx - 54 * s, ground - 108 * s, 108 * s, 11 * s, 4 * s);
  ctx.fill();
  ctx.stroke();

  // 짚으로 채운 몸통 (자루 모양)
  ctx.fillStyle = '#c89e52';
  roundRect(ctx, cx - 26 * s, ground - 122 * s, 52 * s, 66 * s, 14 * s);
  ctx.fill();
  ctx.stroke();

  // 몸통 묶은 밧줄 2줄
  ctx.strokeStyle = '#6a441e';
  ctx.lineWidth = Math.max(2, 3 * s);
  ctx.beginPath();
  ctx.moveTo(cx - 25 * s, ground - 98 * s);
  ctx.lineTo(cx + 25 * s, ground - 98 * s);
  ctx.moveTo(cx - 25 * s, ground - 70 * s);
  ctx.lineTo(cx + 25 * s, ground - 70 * s);
  ctx.stroke();

  // 가슴 표적 과녁 (빨강-흰색-황금 불스아이)
  const ty = ground - 84 * s;
  const tr = 17 * s;
  ctx.fillStyle = '#f2e8d0';
  ctx.beginPath();
  ctx.arc(cx, ty, tr, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c83a32';
  ctx.lineWidth = Math.max(2, 3.6 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, ty, tr * 0.52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#e0b75a';
  ctx.beginPath();
  ctx.arc(cx, ty, tr * 0.24, 0, Math.PI * 2);
  ctx.fill();

  // 머리 (자루 머리 + X 눈 + 밀짚 삐침)
  const hy = ground - 144 * s;
  ctx.fillStyle = '#d4ad64';
  ctx.strokeStyle = '#24140a';
  ctx.lineWidth = Math.max(1.5, 2 * s);
  ctx.beginPath();
  ctx.arc(cx, hy, 18 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 뾰족 짚모자
  ctx.fillStyle = '#8a5d2a';
  ctx.beginPath();
  ctx.moveTo(cx - 26 * s, hy - 12 * s);
  ctx.lineTo(cx, hy - 34 * s);
  ctx.lineTo(cx + 26 * s, hy - 12 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 단추/꿰맨 눈
  ctx.strokeStyle = '#2a1a0e';
  ctx.lineWidth = Math.max(1.4, 2 * s);
  for (const dx of [-6 * s, 6 * s]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx - 3 * s, hy - 4 * s);
    ctx.lineTo(cx + dx + 3 * s, hy + 2 * s);
    ctx.moveTo(cx + dx + 3 * s, hy - 4 * s);
    ctx.lineTo(cx + dx - 3 * s, hy + 2 * s);
    ctx.stroke();
  }

  // 피격 직후 흰 번쩍임
  if (flashAlpha > 0.01) {
    ctx.globalAlpha = Math.min(0.65, flashAlpha * 0.7);
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, cx - 28 * s, ground - 166 * s, 56 * s, 118 * s, 16 * s);
    ctx.fill();
  }
  ctx.restore();
}

// ---- 로비 훈련장 HUD (실시간 DPS · 누적 피해 · 방어 숙련 · 연습 버튼 4개) ------

export interface TrainingStats {
  startedAt: number;
  firstHitAt: number;
  lastHitAt: number;
  totalDmg: number;
  hits: number;
  crits: number;
  maxHit: number;
  defTotal: number;
  defPerfect: number;
  passive: boolean;
}

export function createTrainingStats(now: number): TrainingStats {
  return { startedAt: now, firstHitAt: 0, lastHitAt: 0, totalDmg: 0, hits: 0, crits: 0, maxHit: 0, defTotal: 0, defPerfect: 0, passive: false };
}

export interface TrainingHudLayout {
  badge: Rect;
  panel: Rect;
  togglePassive: Rect;
  groggy: Rect;
  reset: Rect;
  guide: Rect;
  s: number;
}

export function trainingHudLayout(w: number, h: number): TrainingHudLayout {
  const L = combatLayout(w, h);
  const s = L.s;
  const badge = { x: 12 * s, y: L.topBar.y, w: Math.max(130, L.topBar.x - 24 * s), h: 30 * s };
  const px = L.info.x;
  const py = L.info.y;
  const pw = L.info.w;
  const maxBot = (UI.compact ? L.potion.y : L.retreat.y) - 8 * s;
  const ph = Math.max(132 * s, Math.min(204 * s, maxBot - py));
  const box = { x: px, y: py, w: pw, h: ph };
  const pad = 6 * s;
  const gap = 5 * s;
  const bh = Math.max(UI.compact ? 28 : 26 * s, Math.min(34 * s, (ph - 84 * s) / 2));
  const bw = (pw - pad * 2 - gap) / 2;
  const row2Y = box.y + box.h - pad - bh;
  const row1Y = row2Y - gap - bh;
  return {
    badge,
    panel: box,
    togglePassive: { x: box.x + pad, y: row1Y, w: bw, h: bh },
    groggy: { x: box.x + pad + bw + gap, y: row1Y, w: bw, h: bh },
    reset: { x: box.x + pad, y: row2Y, w: bw, h: bh },
    guide: { x: box.x + pad + bw + gap, y: row2Y, w: bw, h: bh },
    s,
  };
}

export type TrainingHudHit = 'togglePassive' | 'groggy' | 'reset' | 'guide' | null;

export function hitTrainingHud(w: number, h: number, x: number, y: number): TrainingHudHit {
  const H = trainingHudLayout(w, h);
  if (inRect(H.togglePassive, x, y)) return 'togglePassive';
  if (inRect(H.groggy, x, y)) return 'groggy';
  if (inRect(H.reset, x, y)) return 'reset';
  if (inRect(H.guide, x, y)) return 'guide';
  return null;
}

export function drawTrainingHud(ctx: CanvasRenderingContext2D, w: number, h: number, st: TrainingStats, now: number): void {
  const H = trainingHudLayout(w, h);
  const s = H.s;

  // 왼쪽 상단 훈련장 배지
  panel(ctx, H.badge, { corners: false, accent: '#6fe08a' });
  const bMax = Math.max(10, Math.floor(H.badge.h * 0.45));
  txt(ctx, fit(ctx, '🎯 훈련장 · 피해 0 연습', H.badge.w - 10, 11.5 * s, true, false, bMax), H.badge.x + H.badge.w / 2, H.badge.y + H.badge.h / 2 + 0.5, 11.5 * s, '#b8ffd0', { align: 'center', bold: true, baseline: 'middle', maxPx: bMax });

  // 오른쪽 상단 실시간 딜 미터기 + 연습 컨트롤
  panel(ctx, H.panel, { tone: 'raised', accent: 'rgba(111,224,138,0.68)', s });
  const pad = 8 * s;
  const ix = H.panel.x + pad;
  const iw = H.panel.w - pad * 2;
  const elapsedSec = st.firstHitAt > 0 ? Math.max(1, (now - st.firstHitAt) / 1000) : 0;
  const dps = elapsedSec > 0 ? st.totalDmg / elapsedSec : 0;

  let y = H.panel.y + 6 * s;
  const dpsMax = Math.max(13, Math.floor(18 * s));
  txt(ctx, 'DPS', ix, y + 3 * s, 10.5 * s, T.textDim, { bold: true, maxPx: 12 });
  txt(ctx, dps > 0 ? `${dps.toFixed(1)}` : '0.0', ix + iw, y, 16 * s, T.goldHi, { align: 'right', bold: true, shadow: true, maxPx: dpsMax });
  y += fontPx(16 * s, dpsMax) + 4 * s;

  const subMax = Math.max(9, Math.floor(11.5 * s));
  const rowH = fontPx(10.5 * s, subMax) + 4 * s;
  if (y + rowH <= H.togglePassive.y - 3 * s) {
    txt(ctx, fit(ctx, `누적 ${st.totalDmg.toLocaleString('ko-KR')} · ${st.hits}타 (치명 ${st.crits})`, iw, 10.5 * s, true, false, subMax), ix, y, 10.5 * s, T.text, { bold: true, maxPx: subMax });
    y += rowH;
  }
  if (y + rowH <= H.togglePassive.y - 3 * s) {
    txt(ctx, fit(ctx, `최고 1타 ${st.maxHit} · 방어 ${st.defPerfect}/${st.defTotal}`, iw, 10.5 * s, true, false, subMax), ix, y, 10.5 * s, '#c8e4ff', { bold: true, maxPx: subMax });
  }

  button(ctx, H.togglePassive, st.passive ? '딜체크 중' : '패턴 ON', { s, kind: st.passive ? 'normal' : 'ok', size: 10.5, active: !st.passive });
  button(ctx, H.groggy, '★ 그로기', { s, kind: 'primary', size: 10.5 });
  button(ctx, H.reset, '딜 초기화', { s, kind: 'ghost', size: 10.5 });
  button(ctx, H.guide, '📖 가이드', { s, kind: 'normal', size: 10.5 });
}
