// 「조력자」 (v1.1, v1.1.1부터 상인 탭): 서적 해독 · 서적 교환 · 스탯 재분배 · 대리 던전 · 훈련장을 맡는 NPC 다섯.
// 마법사 해독가(봉인된 서적 해독·합치기) · 도적 교환상(서적 3권 → 새 서적) · 전사 교관(스탯 재분배)
// · 레인저 정찰대장(대리 던전 파견) · 바바리안 투기장지기(훈련장 안내).
// 퍽·스킬을 직접 팔지는 않는다 (던전 서적으로만 연다).
import type { ClassId, Difficulty } from '../sim/data';
import type { BookRarity } from '../sim/books';
import type { AdvGrade } from '../dispatch';
import { inRect, MIN_TOUCH, UI, type Rect } from './layout';
import { drawFaceFrame, drawHeroFace } from './portrait';
import { button, fit, panel, T, txt, wrap } from './theme';

export type CompanionId = 'mage' | 'rogue' | 'warrior' | 'ranger' | 'barbarian';
export const COMPANION_IDS: readonly CompanionId[] = ['mage', 'rogue', 'warrior', 'ranger', 'barbarian'];

export const COMPANIONS: Record<CompanionId, { name: string; title: string; line: string; cls: ClassId }> = {
  mage: { name: '이소', title: '서적 해독가', line: '봉인된 서적을 가져오면 무엇이 적혔는지 읽어 주지. 같은 등급 두 권이면 하나로 묶어 더 깊은 책으로 만들 수도 있다.', cls: 'mage' },
  rogue: { name: '렌', title: '서적 교환상', line: '이미 아는 책은 짐일 뿐이야. 같은 종류 세 권을 주면 아직 모르는 걸로 바꿔 주지.', cls: 'rogue' },
  warrior: { name: '브란', title: '교관', line: '몸은 다시 단련할 수 있다. 골드를 내면 나눈 스탯을 처음부터 다시 나누게 해 주마.', cls: 'warrior' },
  ranger: { name: '시엔', title: '정찰대장', line: '네가 가기 어려우면 모험가를 대신 보내라. 등급이 높을수록 좋은 걸 가져오고 덜 죽는다.', cls: 'ranger' },
  barbarian: { name: '고룸', title: '투기장지기', line: '주먹이 근질거리면 허수아비부터 패라. 맞아 보면서 막는 법을 익히는 거다.', cls: 'barbarian' },
};

export interface DispatchSlotView {
  name: string;
  state: 'idle' | 'away' | 'back';
  remainMs: number;
  diff: Difficulty;
  grade: AdvGrade;
  sel: boolean;
}

export interface CompanionsInfo {
  now: number;
  sel: CompanionId;
  gold: number;
  /** 지금 고른 모험가 (없으면 null) */
  adv: { name: string; level: number } | null;
  sealed: Record<BookRarity, number>;
  decipherFee: Record<BookRarity, number>;
  mergeFee: Record<'uncommon' | 'rare', number>;
  exchange: { perk: number; skill: number; knownPerk: number; knownSkill: number; need: number; fee: number };
  respec: { cost: number; used: number } | null;
  dispatch: {
    grade: AdvGrade | null;
    score: number;
    next: { grade: AdvGrade; need: number } | null;
    death: Record<Difficulty, number>;
    minutes: Record<Difficulty, number>;
    nightmareFee: number;
    slots: (DispatchSlotView | null)[];
  };
}

export type CompanionHit =
  | { kind: 'npc'; id: CompanionId }
  | { kind: 'decipher'; rarity: BookRarity }
  | { kind: 'merge'; rarity: 'uncommon' | 'rare' }
  | { kind: 'exchange'; book: 'perk' | 'skill' }
  | { kind: 'respec' }
  | { kind: 'dispatch'; diff: Difficulty }
  | { kind: 'claim'; slot: number }
  | { kind: 'training' }
  | null;

interface Row {
  label: string;
  sub: string;
  btn: string | null;
  enabled: boolean;
  hit: Exclude<CompanionHit, null | { kind: 'npc' }> | null;
  tone?: 'ok' | 'warn';
}

const RLABEL: Record<BookRarity, string> = { uncommon: '고급', rare: '희귀', legendary: '전설' };
const RLEVEL: Record<BookRarity, string> = { uncommon: 'Lv 1~5', rare: 'Lv 6~12', legendary: 'Lv 13~20' };

function mmss(ms: number): string {
  const t = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = t % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}

function rowsFor(info: CompanionsInfo): Row[] {
  switch (info.sel) {
    case 'mage': {
      const out: Row[] = (['uncommon', 'rare', 'legendary'] as const).map((r) => ({
        label: `봉인된 서적 · ${RLABEL[r]} ${info.sealed[r]}권`,
        sub: `해독 ${info.decipherFee[r]}골드 → 퍽 또는 스킬 서적 (${RLEVEL[r]})`,
        btn: '해독',
        enabled: info.sealed[r] > 0 && info.gold >= info.decipherFee[r],
        hit: { kind: 'decipher', rarity: r },
      }));
      for (const r of ['uncommon', 'rare'] as const) {
        const up = r === 'uncommon' ? 'rare' : 'legendary';
        out.push({ label: `${RLABEL[r]} 2권 → ${RLABEL[up]} 1권`, sub: `봉인된 채로 합친다 · ${info.mergeFee[r]}골드`, btn: '합치기', enabled: info.sealed[r] >= 2 && info.gold >= info.mergeFee[r], hit: { kind: 'merge', rarity: r } });
      }
      return out;
    }
    case 'rogue': {
      const E = info.exchange;
      return (['perk', 'skill'] as const).map((k) => {
        const n = k === 'perk' ? E.perk : E.skill;
        const known = k === 'perk' ? E.knownPerk : E.knownSkill;
        const name = k === 'perk' ? '퍽 서적' : '스킬 서적';
        return {
          label: `${name} ${n}권 (이 모험가가 아는 것 ${known}권)`,
          sub: `${E.need}권 + ${E.fee}골드 → 아직 모르는 ${name} 1권 · 아는 것 · 낮은 등급부터 쓴다`,
          btn: '교환',
          enabled: info.adv !== null && n >= E.need && info.gold >= E.fee,
          hit: { kind: 'exchange', book: k },
        };
      });
    }
    case 'warrior': {
      if (info.adv === null || info.respec === null) return [{ label: '모험가가 없다', sub: '모험가 탭에서 먼저 모험가를 만드세요', btn: null, enabled: false, hit: null }];
      return [
        {
          label: `${info.adv.name}의 스탯 재분배 (배분한 ${info.respec.used}포인트)`,
          sub: `${info.respec.cost}골드 (레벨 × 100) · 배분을 모두 되돌리고 스탯 분배 창이 열린다`,
          btn: '재분배',
          enabled: info.respec.used > 0 && info.gold >= info.respec.cost,
          hit: { kind: 'respec' },
        },
      ];
    }
    case 'ranger': {
      const D = info.dispatch;
      const out: Row[] = [];
      if (info.adv !== null && D.grade !== null) {
        for (const diff of ['normal', 'nightmare'] as const) {
          const fee = diff === 'nightmare' ? ` · 길잡이 ${D.nightmareFee}골드` : '';
          out.push({
            label: `${diff === 'nightmare' ? '나이트메어' : '일반'} 던전 파견 · ${info.adv.name} (${D.grade}등급)`,
            sub: `${D.minutes[diff]}분 · 죽을 확률 ${D.death[diff]}%${fee}${D.next !== null ? ` · ${D.next.grade}등급까지 ${D.next.need}점` : ''}`,
            btn: '보내기',
            enabled: diff === 'normal' || info.gold >= D.nightmareFee,
            hit: { kind: 'dispatch', diff },
          });
        }
      } else out.push({ label: '보낼 모험가가 없다', sub: '파견 중이 아닌 모험가를 모험가 탭에서 고르세요', btn: null, enabled: false, hit: null });
      D.slots.forEach((v, i) => {
        if (v === null || v.state === 'idle') return;
        out.push({
          label: `${v.name} · ${v.diff === 'nightmare' ? '나이트메어' : '일반'} 파견 (${v.grade})`,
          sub: v.state === 'back' ? '돌아왔다 · 결과를 받으세요' : `돌아오기까지 ${mmss(v.remainMs)}`,
          btn: v.state === 'back' ? '결과 받기' : null,
          enabled: v.state === 'back',
          hit: { kind: 'claim', slot: i },
          tone: v.state === 'back' ? 'ok' : undefined,
        });
      });
      return out;
    }
    case 'barbarian':
      return [
        { label: '훈련장', sub: '허수아비와 연습한다 · 아이템·골드·기록은 바뀌지 않는다', btn: '들어가기', enabled: true, hit: { kind: 'training' } },
      ];
  }
}

interface CompanionLayout {
  s: number;
  list: Rect[];
  detail: Rect;
  head: Rect;
  rows: { r: Rect; btn: Rect }[];
}

function companionLayout(area: Rect, s0: number, nRows: number, withList = true): CompanionLayout {
  const s = UI.compact ? 1 : s0;
  const gap = UI.compact ? 5 : 8 * s;
  const listW = withList ? (UI.compact ? Math.max(150, Math.min(200, area.w * 0.27)) : Math.min(280 * s, area.w * 0.26)) : 0;
  const lh = (area.h - gap * 4) / 5;
  const list = withList ? COMPANION_IDS.map((_, i) => ({ x: area.x, y: area.y + i * (lh + gap), w: listW, h: lh })) : [];
  const dx = withList ? area.x + listW + gap * 1.5 : area.x;
  const detail = { x: dx, y: area.y, w: area.x + area.w - dx, h: area.h };
  const inner = UI.compact ? 8 : 14 * s;
  const headH = UI.compact ? 46 : 92 * s;
  const head = { x: detail.x + inner, y: detail.y + inner * 0.6, w: detail.w - inner * 2, h: headH };
  const top = head.y + headH + (UI.compact ? 4 : 10 * s);
  const avail = detail.y + detail.h - inner * 0.6 - top;
  const cols = UI.compact && nRows > 3 ? 2 : 1;
  const per = Math.ceil(nRows / cols);
  const rh = Math.min(UI.compact ? 70 : 66 * s, Math.max(UI.compact ? 46 : 44, (avail - gap * (Math.max(1, per) - 1)) / Math.max(1, per)));
  const cw = (head.w - gap * (cols - 1)) / cols;
  const bw = UI.compact ? 76 : 118 * s;
  const bh = Math.min(rh - (UI.compact ? 8 : 14 * s), UI.compact ? MIN_TOUCH - 4 : 38 * s);
  const rows: { r: Rect; btn: Rect }[] = [];
  for (let i = 0; i < nRows; i++) {
    const c = Math.floor(i / per);
    const k = i % per;
    const r = { x: head.x + c * (cw + gap), y: top + k * (rh + gap), w: cw, h: rh };
    rows.push({ r, btn: { x: r.x + r.w - bw - (UI.compact ? 5 : 10 * s), y: r.y + (r.h - bh) / 2, w: bw, h: bh } });
  }
  return { s, list, detail, head, rows };
}

/** withList=false: 상인 탭에서 동료 한 명을 연 화면 (왼쪽 목록 없이 오른쪽 내용만) */
/** v1.8 조력자 전용 일러스트 (portraits/<키>.webp · 없으면 예전 직업 초상) */
export const COMPANION_ART: Record<CompanionId, string> = {
  mage: 'npc_sage',
  rogue: 'npc_trader',
  warrior: 'npc_drill',
  ranger: 'npc_scout',
  barbarian: 'npc_arena',
};

export function drawCompanions(ctx: CanvasRenderingContext2D, area: Rect, s0: number, info: CompanionsInfo, withList = true): void {
  const rows = rowsFor(info);
  const C = companionLayout(area, s0, rows.length, withList);
  const s = C.s;
  // 왼쪽: 동료 다섯
  COMPANION_IDS.forEach((id, i) => {
    const r = C.list[i];
    if (r === undefined) return;
    const d = COMPANIONS[id];
    const on = id === info.sel;
    panel(ctx, r, { tone: on ? 'raised' : 'base', accent: on ? T.goldHi : undefined, glow: on, corners: false });
    const fs = Math.min(r.h - 8, UI.compact ? 36 : 60 * s);
    const fr = { x: r.x + 6 * s, y: r.y + (r.h - fs) / 2, w: fs, h: fs };
    drawFaceFrame(ctx, fr, 1, 1, info.now + i * 700);
    drawHeroFace(ctx, fr, { hp: 1, maxHp: 1, hurtAge: 9999, healAge: 9999, now: info.now + i * 700, classId: d.cls, npcKey: COMPANION_ART[id] });
    const tx = fr.x + fs + 8 * s;
    const tw = r.x + r.w - tx - 6 * s;
    txt(ctx, fit(ctx, d.name, tw, (UI.compact ? 13 : 15) * s, true, true), tx, r.y + r.h / 2 - 8 * s, (UI.compact ? 13 : 15) * s, on ? T.goldHi : T.text, { bold: true, title: true, baseline: 'middle' });
    txt(ctx, fit(ctx, d.title, tw, 10.5 * s), tx, r.y + r.h / 2 + 10 * s, 10.5 * s, T.textSub, { baseline: 'middle' });
  });
  // 오른쪽: 고른 동료
  const d = COMPANIONS[info.sel];
  panel(ctx, C.detail, { tone: 'base', accent: T.gold });
  const H = C.head;
  txt(ctx, `${d.title} ${d.name}`, H.x, H.y, (UI.compact ? 15 : 20) * s, T.goldHi, { bold: true, title: true, shadow: true });
  const ly = H.y + (UI.compact ? 20 : 30 * s);
  const lines = wrap(ctx, `「${d.line}」`, H.w, 11.5 * s);
  const maxLines = UI.compact ? 1 : 3;
  lines.slice(0, maxLines).forEach((ln, i) => txt(ctx, i === maxLines - 1 && lines.length > maxLines ? fit(ctx, `${ln}…`, H.w, 11.5 * s) : ln, H.x, ly + i * 17 * s, 11.5 * s, T.textSub, {}));
  rows.forEach((row, i) => {
    const R = C.rows[i];
    if (R === undefined) return;
    panel(ctx, R.r, { tone: 'inset', accent: row.tone === 'ok' ? '#7fc866' : undefined, corners: false });
    const tw = (row.btn !== null ? R.btn.x : R.r.x + R.r.w) - R.r.x - (UI.compact ? 10 : 18 * s);
    txt(ctx, fit(ctx, row.label, tw, (UI.compact ? 12 : 13.5) * s, true), R.r.x + (UI.compact ? 7 : 12 * s), R.r.y + R.r.h * 0.34, (UI.compact ? 12 : 13.5) * s, row.tone === 'ok' ? '#c8f5b0' : T.text, { bold: true, baseline: 'middle' });
    txt(ctx, fit(ctx, row.sub, tw, (UI.compact ? 9.5 : 10.5) * s), R.r.x + (UI.compact ? 7 : 12 * s), R.r.y + R.r.h * 0.7, (UI.compact ? 9.5 : 10.5) * s, T.textSub, { baseline: 'middle' });
    if (row.btn !== null) button(ctx, R.btn, row.btn, { s, size: UI.compact ? 12 : 13, kind: row.enabled ? (row.tone === 'ok' ? 'ok' : 'primary') : 'normal', disabled: !row.enabled });
  });
}

export function hitCompanions(area: Rect, s0: number, info: CompanionsInfo, x: number, y: number, withList = true): CompanionHit {
  const rows = rowsFor(info);
  const C = companionLayout(area, s0, rows.length, withList);
  for (let i = 0; i < C.list.length; i++) if (inRect(C.list[i], x, y)) return { kind: 'npc', id: COMPANION_IDS[i] };
  for (let i = 0; i < rows.length; i++) {
    const R = C.rows[i];
    if (R !== undefined && rows[i].btn !== null && rows[i].hit !== null && inRect(R.btn, x, y)) return rows[i].hit;
  }
  return null;
}

/** 배치 검사용 */
export function companionRects(area: Rect, s0: number, info: CompanionsInfo, withList = true): CompanionLayout {
  return companionLayout(area, s0, rowsFor(info).length, withList);
}
