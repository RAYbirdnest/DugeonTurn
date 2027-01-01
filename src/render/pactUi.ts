// 맹약 그림 (v9.1): 모은 맹약의 작은 동그라미 줄과 고르는 카드 · 목록 창에 쓰는 그림. 그림은 이미 있는 퍽과 스킬 것을 쓴다.
import type { SkillIconId } from './skillIcons';
import { drawSkillIcon, skillIconUrl } from './skillIcons';
import { drawPerkIcon, perkIconUrl } from './perkIcons';
import { fullPact, PACT_FULL, PACT_KINDS, pactCount, PACTS, type PactId, type PactKind } from '../sim/pacts';
import type { Hero } from '../sim/types';
import { inRect, UI, type Rect } from './layout';
import { roundRect, txt } from './theme';

type Art = { skill: SkillIconId } | { perk: string };
const ART: Readonly<Record<PactId, Art>> = {
  boil: { skill: 'bloodRoar' },
  rekindle: { skill: 'emberBolt' },
  spill: { perk: 'b2_frenzy' },
  light: { perk: 'ap_hand_swap' },
  peak: { skill: 'actParry' },
  ghost: { skill: 'dgClone' },
  brace: { skill: 'actShove' },
  breath: { perk: 'w2_second_wind' },
  boots: { skill: 'actKick' },
  fuse: { skill: 'mgMine' },
  target: { skill: 'hunterMark' },
  ash: { perk: 'mg_mana_veil' },
  quiet: { perk: 'ap_quiet_step' },
  night: { perk: 'r2_shadow' },
  seam: { skill: 'dgWeakSpot' },
  vanish: { skill: 'vanish' },
  fang: { perk: 'r2_venom' },
  wildfire: { skill: 'fireball' },
  freeze: { skill: 'frostLance' },
  rupture: { skill: 'dgVenomBurst' },
  heart: { perk: 'b_undying' },
  cup: { perk: 'ap_blood_drink' },
  feast: { perk: 'ap_hunt_heat' },
  ward: { perk: 'w2_steadfast' },
  glass: { perk: 'b_bloodlust' },
  hunger: { perk: 'ap_blood_magic' },
  greed: { perk: 'ap_greed' },
  haste: { skill: 'timeWarp' },
};
export const pactArtUrl = (id: PactId): string => {
  const a = ART[id];
  return 'skill' in a ? skillIconUrl(a.skill) : perkIconUrl(a.perk);
};

/** 도감과 결과 화면의 그림 한 칸 */
export function drawPactIcon(ctx: CanvasRenderingContext2D, id: PactId, r: Rect, radius: number): void {
  const a = ART[id];
  if ('skill' in a) drawSkillIcon(ctx, a.skill, r, radius);
  else drawPerkIcon(ctx, a.perk, r, radius);
}

const ORDER = Object.keys(PACT_KINDS) as PactKind[];
/** 같은 갈래끼리 나란히 */
export const pactOrder = (h: Hero): PactId[] => [...(h.pacts ?? [])].sort((a, b) => ORDER.indexOf(PACTS[a].kind) - ORDER.indexOf(PACTS[b].kind));

/** 카드와 목록에 적는 갈래의 진행: 「기세 2/3」 */
export const pactStep = (h: Hero, kind: PactKind, add = 0): string => (kind === 'peril' ? '위험한 맹약' : `${PACT_KINDS[kind].name} ${Math.min(PACT_FULL, pactCount(h, kind) + add)}/${PACT_FULL}`);

/** 마지막으로 그린 자리 (누르면 목록이 열린다) */
let box: Rect | null = null;
export const hitPacts = (x: number, y: number): boolean => box !== null && inRect(box, x, y);

/** 상태 줄 아래에 모은 맹약을 그린다. 쓴 높이를 돌려준다 */
export function drawPacts(ctx: CanvasRenderingContext2D, h: Hero, x0: number, y: number, maxW: number): number {
  const list = pactOrder(h);
  const due = h.pactDue ?? 0;
  box = null;
  if (list.length === 0 && due === 0) return 0;
  const d = UI.compact ? 24 : 28;
  const gap = 4;
  const per = Math.max(3, Math.floor((maxW + gap) / (d + gap)));
  const n = list.length + (due > 0 ? 1 : 0);
  let k = 0;
  const spot = (): Rect => {
    const r = { x: x0 + (k % per) * (d + gap), y: y + Math.floor(k / per) * (d + gap), w: d, h: d };
    k++;
    return r;
  };
  for (const id of list) {
    const r = spot();
    const kind = PACTS[id].kind;
    const a = ART[id];
    const color = PACT_KINDS[kind].color;
    const full = fullPact(h, kind);
    ctx.fillStyle = 'rgba(10,8,6,0.85)';
    roundRect(ctx, r.x - 1, r.y - 1, d + 2, d + 2, d / 2 + 1);
    ctx.fill();
    // 한 번뿐인 것은 쓰고 나면 흐려진다
    const spent = id === 'heart' && h.pactFx?.revived === true;
    if (spent) ctx.globalAlpha = 0.35;
    if ('skill' in a) drawSkillIcon(ctx, a.skill, r, d / 2);
    else drawPerkIcon(ctx, a.perk, r, d / 2);
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(r.x + d / 2, r.y + d / 2, d / 2, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = full ? 2.4 : 1.4;
    ctx.stroke();
    if (full) {
      // 완성한 갈래는 테가 두 겹
      ctx.beginPath();
      ctx.arc(r.x + d / 2, r.y + d / 2, d / 2 + 2.4, 0, Math.PI * 2);
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  if (due > 0) {
    // 미뤄 둔 고르기
    const r = spot();
    ctx.beginPath();
    ctx.arc(r.x + d / 2, r.y + d / 2, d / 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(64,42,14,0.92)';
    ctx.fill();
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 2;
    ctx.stroke();
    txt(ctx, `+${due}`, r.x + d / 2, r.y + d / 2 + 0.5, 12, '#ffe2a0', { bold: true, align: 'center', baseline: 'middle', maxPx: d - 8 });
  }
  const rows = Math.ceil(n / per);
  box = { x: x0 - 4, y: y - 4, w: Math.min(per, n) * (d + gap) + 8, h: rows * (d + gap) + 6 };
  return rows * (d + gap) + 4;
}
