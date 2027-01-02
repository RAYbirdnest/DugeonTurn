// 1인칭 던전 화면 (v4.0). 벽과 바닥은 낮은 해상도 버퍼에 광선으로 그리고, 몬스터와 물건은 원본 그림을 세워 그린다.
// 게임 규칙은 모른다: state를 읽어 그리고, 한 턴의 결과(noteFps)를 시간 순서대로 풀어 보여 준다.
import { isDrill } from '../sim/lessons';
import { isRealBoss } from '../sim/boss';
import { kickPath, PUSH_TO, shovePath } from '../sim/shove';
import { pushable } from '../sim/terrain';
import { glDraw, glReady } from './fpsGl';
import { isRoomKind } from '../sim/rooms';
import { roleOf } from '../sim/roles';
import { mastKey } from '../sim/mastery';
import { inStance, isUnder } from '../sim/tricks';
import { drawGoal } from './goalArt';
import { shieldUp } from '../sim/combat';
import { FAR_SHOT, wideShield } from '../sim/reach';
import { isBlockingTile, TILE_CRACK, TILE_DOOR, TILE_WALL, TURN_TICKS } from '../sim/constants';
import { SKILLS, WEAPONS, type WeaponId } from '../sim/data';
import { RARITIES, RARITY_COLOR } from '../sim/items';
import { drawFire } from './fireArt';
import { drawEyes } from './eyes';
import { clearAt, drawMotes, drawRim, lampBody, lampFloor, lampWall, setLamp, type Mood, MOODS, softShadow } from './fpsMood';
import { drawTorch, fineAt, type FineLight, lightAtPos, torchGlow, torchLight, torchLightFine } from './torches';
import { torchesOf, torchOut } from '../sim/torch';
import { decorItem, decorOf, type DecorView } from './decor';
import { clearBossCard, drawBossAura, drawBossCard, drawPillar, noteBoss } from './bossArt';
import { burning, G_BARREL, G_BRAZIER, G_BRAZIER_LIT, G_OIL, G_PILLAR, G_PIT, G_SPIKE, G_STAIRS, groundAt, spikesNext, spikesUp } from '../sim/ground';
import { seesMe } from '../sim/stealth';
import { drawBarrel, drawBell, drawBoot, drawBrazier, drawLever, drawTablet, drawTaper, drawSpike, drawStairs, propImage, propPending } from './props';
import { defOf } from '../sim/monsters';
import { isInFog, ticksToExit } from '../sim/phases';
import { isInfernoLavaTile } from '../sim/sim';
import { SITE_INFO } from '../sim/sites';
import { DIR_VEC, finishable, turnSkillId } from '../sim/turn';
import { mateViews } from '../sim/party';
import type { Cmd, Dir, GameState, MateView, Monster, TurnHit, Hero } from '../sim/types';
import { hasLineOfSight, isVisible } from '../sim/vision';
import { addCast, addSprung, castCam, castDone, castHitAt, castHoldsView, castImpacts, castItems, castMoving, clearCasts, drawCastFloor, drawCastFront, stepCasts, type CastView } from './fpsCast';
import { knownPlace } from '../walk';
import type { Forecast } from '../sim/forecast';
import { TRAITS, type TraitId } from '../sim/squads';
import { aimBasic, type Aim, shapeOf, WEAPON_SHAPES } from '../sim/shapes';
import { ALLY_H, ALLY_W, allyImage, type AllyView } from './allyArt';
import { getCastleImage, type CastleAssetKey } from './castleImages';
import { getDungeonImage, type DungeonAssetKey } from './dungeonImages';
import { guardPose } from './fpsGuard';
import { type GuardRes, patternActive, type PatDir, patternDir, patternKind } from './fpsPattern';
import { type Blow, blowDone, cutAngle, cutKind, cutPush, drawHeld, glowOf, moveAlong, moveOf, type Move, muzzleAt, poseOf } from './fpsArms';
import { clipsOf, clipsPending, drawClip, drawReach, drawScene, drawShieldClip, keepClips, sceneMs, twoHands } from './fpsClips';
import { addCut, addMark, armOf, burst, chips, clearImpact, drawCuts, drawMarks, drawSparks, HIT_SOUND, materialOf, spray, stepMarks, type SwingKind, WEIGHT } from './impact';
import { getInfernoImage, type InfernoAssetKey } from './infernoImages';
import { itemIconKey, lookupItemImage } from './itemImages';
import { exploreLayout, type Rect, UI } from './layout';
import { monsterImage, standInTint } from './monsterImages';
import { hasView, monsterLook, warmViews } from './monsterViews';
import { sfx } from './sfx';
import { haptic, roundRect, txt } from './theme';

export const DIR_ORDER: readonly Dir[] = ['up', 'right', 'down', 'left'];
export const dirIndex = (d: Dir): number => DIR_ORDER.indexOf(d);
/** 보는 방향 기준 상대 방향 (0 앞 · 1 오른쪽 · 2 뒤 · 3 왼쪽) → 실제 방향 */
export const relDir = (facing: Dir, rel: number): Dir => DIR_ORDER[(dirIndex(facing) + rel) % 4];

const TEX = 256;
/** 보는 폭 (넓을수록 옆이 더 보인다) · 밝기: 옵션에서 고른다 (v6.8) */
let FOV = 0.9;
let GAIN = 1;
export function setFpsView(fov: number, gain: number): void {
  FOV = fov;
  GAIN = gain;
}
/** 화면 폭에 견준 벽 한 칸 높이 (폭이 넓어지면 함께 작아져 비례가 유지된다) */
const tall = (): number => 0.3852 / FOV;
/** 지평선 높이: 휴대폰은 아래쪽 버튼에 적이 가리지 않게 조금 올린다 */
const horK = (): number => (UI.touch ? 0.42 : 0.47);
const BACK = 0.45;

interface Ent {
  x: number;
  y: number;
  hp: number;
  flash: number;
  kb: number;
  lunge: number;
  /** 쓰러지기 시작한 때 (0이면 살아 있음) */
  dead: number;
  /** 이 시각 뒤에 움직이기 시작한다 */
  hold: number;
  /** 맞은 쪽 (-1 왼쪽으로 밀림 · 1 오른쪽) */
  dir: number;
  /** 뒤늦게 따라 줄어드는 체력 (방금 깎인 만큼이 밝게 남는다) */
  ghost: number;
  ghostAt: number;
  /** 때리는 몸짓: 물기 · 후려치기 · 내려찍기 */
  move: 'bite' | 'swipe' | 'slam';
  /** 베여 쓰러진 각도 (없으면 그냥 무너진다) */
  cut: number | null;
  /** 몸이 향한 쪽 (라디안, 세상 기준). 아직 정하지 않았으면 NaN */
  yaw: number;
}
interface Num {
  id: number;
  text: string;
  color: string;
  size: number;
  t: number;
  lane: number;
}
interface Shot {
  t: number;
  id: number;
  magic: boolean;
  /** 몬스터가 나에게 쏜 것 */
  foe?: boolean;
  color?: string;
  /** 던진 물건 그림 */
  item?: string;
  /** 동료가 쏜 것 (동료의 uid) */
  pal?: string;
  /** 떠난 자리 (화면 비율): 내 무기 끝 */
  from?: { x: number; y: number };
}
/** 함께 있는 동료의 몸 */
interface Pal {
  x: number;
  y: number;
  hp: number;
  /** 휘두른 뒤 지난 ms (안 휘두르면 -1) */
  swing: number;
  /** 화면에 보여 준 행동 횟수 */
  acts: number;
  flash: number;
  kb: number;
  /** 화면에서 휘두르는 쪽 */
  side: 1 | -1;
}
/** 공격이 아닌 동작: 물약 마시기 · 붕대 감기 · 함성 · 기운 두르기 */
interface Act {
  kind: 'drink' | 'bandage' | 'roar' | 'aura' | 'kick' | 'light' | 'use' | 'load' | 'chest';
  t: number;
  color: string;
}
const ACT_MS: Record<Act['kind'], number> = { drink: 1050, bandage: 1250, roar: 700, aura: 800, kick: 420, light: 640, use: 460, load: 900, chest: sceneMs('chest') };
type Swing = Blow & { kind: SwingKind };

let owner: GameState | null = null;
let ownFloor = 0;
let ft = 0;
let last = 0;
let stop = 0;
let view = { x: 0, y: 0, a: 0, idx: 0, target: 0 };
let ents = new Map<number, Ent>();
let pals = new Map<string, Pal>();
let queue: { at: number; run: () => void }[] = [];
let nums: Num[] = [];
let shots: Shot[] = [];
let swing: Swing | null = null;
/** 손에 든 무기 (몸짓이 이어질 때 앞 자세를 알아야 한다) */
let heldId: WeaponId = 'longsword';
/** 새 몸짓을 시작한다: 앞 몸짓이 덜 끝났으면 그 자리에서 이어 간다 */
function strike(kind: SwingKind, mv: Move, hit: number, big: boolean): void {
  swing = { kind, mv, t: 0, hit: Math.max(70, hit), big, from: swing === null ? null : poseOf(heldId, swing) };
}
let act: Act | null = null;
/** 몬스터 몸통 가운데의 화면 자리 (상처와 불꽃이 뜨는 곳) · 이번에 때리는 몬스터들 · 날이 지나갈 타격 지점 */
const torso = new Map<number, readonly [number, number]>();
let prey: readonly number[] = [];
let aim: readonly [number, number] = [0, -0.04];
/** 맞기 전까지는 몬스터를 따라가고, 맞은 뒤에는 그 자리를 지나간다 */
function aimNow(): readonly [number, number] {
  if (swing !== null && swing.t > swing.hit) return aim;
  // 여럿을 때리면 화면 가운데에 가장 가까운 몬스터를 겨눈다
  let best: readonly [number, number] | null = null;
  for (const id of prey) {
    const q = torso.get(id);
    if (q !== undefined && (best === null || Math.abs(q[0] - sw / 2) < Math.abs(best[0] - sw / 2))) best = q;
  }
  const lim = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
  aim = best === null ? [0, UI.touch ? -0.08 : -0.03] : [lim((best[0] - sw / 2) / sh, -0.34, 0.3), lim(best[1] / sh - 0.5, -0.2, 0.12)];
  return aim;
}
/** 화면 효과 약하게 (옵션): 흔들림과 번쩍임을 끈다 */
let soft = false;
export function setFpsSoft(v: boolean): void {
  soft = v;
}
/** 옵션의 「효과 약하게」 */
export const fpsSoft = (): boolean => soft;
/** 지금 공격하면 닳을 체력 (몬스터 번호 → 피해, v6.8) */
let foresee: Forecast = new Map();
export function setForecast(v: Forecast): void {
  foresee = v;
}
let cues: { r: Rect; turn: -1 | 1 | 2 }[] = [];
let shake = 0;
let fade = 0;
/** 장치를 만진 시각 (지렛대 · 종이 움직인다) */
let usedAt = -9999;
let hurt = 0;
let kick = 0;
/** 보스를 밀어붙이는 중: 보스와 내가 함께 미끄러져 가서 부딪힌다 */
let rush: { id: number; t0: number; t1: number; bx: number; by: number; hx: number; hy: number } | null = null;
/** 눈의 밀림: 때리고 맞는 방향으로 한 번 밀렸다가 돌아온다 (떨림이 아니다) */
let camX = 0;
let camY = 0;
let punch = 0;
/** 느려지는 시간 (쓰러뜨린 순간) */
let slow = 0;
/** 이어서 벤 횟수와 마지막으로 벤 때 */
let combo = -1;
/** 막기 패턴에서 이미 부딪혔다: 결과 연출을 되풀이하지 않는다 */
let clashAt = -9999;
let hurtX = 0;
let hurtY = 0;
let guardUp = 0;
let guardUntil = 0;
let banner: { text: string; color: string; t: number } | null = null;
let rects: { id: number; r: Rect; z: number }[] = [];
let sw = 1;
let sh = 1;

function own(state: GameState): void {
  if (owner === state && ownFloor === (state.floor ?? 0)) return;
  owner = state;
  ownFloor = state.floor ?? 0;
  // 층을 옮기면 눈앞이 서서히 밝아진다
  fade = 1;
  const idx = dirIndex(state.turn?.facing ?? 'down');
  view = { x: state.hero.x + 0.5, y: state.hero.y + 0.5, a: (idx * Math.PI) / 2, idx, target: idx };
  ents = new Map();
  pals = new Map();
  queue = [];
  clearImpact();
  clearCasts();
  clearBossCard();
  nums = [];
  shots = [];
  swing = null;
  act = null;
  camX = camY = punch = slow = combo = 0;
  clashAt = -9999;
  shake = hurt = kick = guardUp = guardUntil = stop = 0;
  rush = null;
  banner = null;
  rects = [];
}

function entOf(m: Monster): Ent {
  let e = ents.get(m.id);
  if (e === undefined) {
    e = { x: m.x + 0.5, y: m.y + 0.5, hp: m.hp, flash: 0, kb: 0, lunge: 0, dead: 0, hold: 0, dir: 1, ghost: m.hp, ghostAt: 0, move: 'bite', cut: null, yaw: NaN };
    ents.set(m.id, e);
  }
  return e;
}

/** 조준 중인 스킬 (main.ts가 매 프레임 알려 준다) */
export interface AimView {
  aim: Aim;
  name: string;
  /** 놓으면 취소된다 */
  cancel: boolean;
  /** 버튼 위에 올려만 두었다 */
  hover: boolean;
}
let aiming: AimView | null = null;
export function setAimView(v: AimView | null): void {
  aiming = v;
}

/** 바닥에 놓은 것이 준 피해의 이름 → 종류 */
const SPRUNG: Record<string, true> = { 잔상: true, 뇌관: true, '넘치는 힘': true, '번지는 불길': true, '터지는 상처': true, [SKILLS.bwTrap.name]: true, [SKILLS.mgMine.name]: true, [SKILLS.bwSkyArrow.name]: true };

function palOf(m: MateView): Pal {
  let p = pals.get(m.uid);
  if (p === undefined) {
    p = { x: m.x + 0.5, y: m.y + 0.5, hp: m.hp, swing: -1, acts: m.acts, flash: 0, kb: 0, side: 1 };
    pals.set(m.uid, p);
  }
  return p;
}
/** 동료 머리 위 숫자의 번호 */
const PAL_ID = -100;

const cl = (x: number): number => Math.max(0, Math.min(1, x));
const ease = (x: number): number => 1 - (1 - x) * (1 - x);

/** 눈을 한 번 민다 (화면 높이의 비율) */
function shove(x: number, y: number, k: number): void {
  if (soft) return;
  camX = Math.max(-0.03, Math.min(0.03, camX + x));
  camY = Math.max(-0.03, Math.min(0.03, camY + y));
  punch = Math.min(1.4, Math.max(punch, k));
}
/** 나를 때린 몬스터가 있는 쪽 (보는 방향 기준: x 오른쪽 · y 뒤) */
function sideFrom(state: GameState, m: Monster): { x: number; y: number } {
  const dx = m.x - state.hero.x;
  const dy = m.y - state.hero.y;
  const a = (dirIndex(state.turn?.facing ?? 'up') * Math.PI) / 2;
  const n = Math.max(1, Math.hypot(dx, dy));
  return { x: (dx * Math.cos(a) + dy * Math.sin(a)) / n, y: (dy * Math.cos(a) - dx * Math.sin(a)) / n };
}

const SWING: Record<string, SwingKind> = { warrior: 'slash', barbarian: 'chop', rogue: 'thrust', ranger: 'shot', mage: 'cast' };
/** 내 공격이 닿는 때 · 몬스터의 공격이 닿는 때 (ms) */
const MY_HIT = 170;
/** 쏘는 무기는 당기거나 모으는 만큼 늦게 닿는다 · 날아가는 시간 */
const DRAW_LAG = 100;
/** 활은 시위를 당기는 모습이 보이게 조금 더 걸린다 */
const BOW_LAG = 190;
const FLY = 120;
/** 연달아 때리는 무기의 간격 */
const BEAT_GAP = 160;
const WEAPON_SWING: Partial<Record<WeaponId, SwingKind>> = { rapier: 'thrust', greataxe: 'slash', bossGolemAxe: 'slash' };
const FOE_HIT = 330;

/** 한 턴의 결과를 시간 순서로 푼다: 내 공격 → 맞음 → 몬스터 차례 */
export function noteFps(state: GameState, cmd: Cmd): void {
  const t = state.turn;
  if (t === undefined) return;
  own(state);
  const base = t.acted ? MY_HIT : 0;
  // 동료가 방금 휘둘렀으면 그 몸짓부터 보여 준다
  const mates = mateViews(state);
  for (const m of mates) {
    const p = palOf(m);
    if (m.acts > p.acts) {
      p.swing = 0;
      p.side = p.side === 1 ? -1 : 1;
      if (m.cast !== undefined) addCast(m.cast, false);
      if (m.phase !== 'downed' && !t.hits.some((x) => x.ally === true && !x.hero)) sfx(WEIGHT[SWING[m.classId] ?? 'slash'].sound, 0);
    }
    p.acts = m.acts;
  }
  // 파티에서는 행동과 적의 차례가 따로 온다: 방금 시작한 공격이 닿은 뒤에 적이 때린다
  const lately = Math.min(swing === null ? 999 : swing.t, ...[...pals.values()].map((p) => (p.swing < 0 ? 999 : p.swing)));
  const wait = state.squadTurn !== undefined && !t.acted && lately < 300 ? FOE_HIT + 90 - lately : 0;
  const W = state.width;
  const cast = t.acted ? t.cast : undefined;
  const beatOf = (k: number): number => MY_HIT + k * BEAT_GAP;
  // 활과 마법은 당기고 모으는 만큼 늦게 닿는다 (뛰거나 달리는 스킬은 그대로)
  const far = SWING[state.hero.classId] === 'shot' || SWING[state.hero.classId] === 'cast';
  const lag = t.acted && far && (cast === undefined || cast.land === cast.from) ? (SWING[state.hero.classId] === 'shot' && WEAPON_SHAPES[state.hero.weapons[state.hero.weaponIdx]].load !== true ? BOW_LAG : DRAW_LAG) : 0;
  const twice = t.acted && t.cast === undefined && cmd?.kind === 'tact' && cmd.action === 'basic' ? (WEAPON_SHAPES[state.hero.weapons[state.hero.weaponIdx]].hits ?? 1) : 1;
  const done = cast === undefined ? (twice > 1 ? beatOf(twice - 1) : lag > 0 ? MY_HIT + lag : 0) : castDone(cast, W) + lag;
  // 보스를 밀어붙이면 부딪히는 때까지 걸린다
  const slamAt = t.rush === undefined ? 0 : 190 + 72 * t.rush.n;
  if (cast !== undefined) {
    if (lag > 0) queue.push({ at: ft + lag, run: () => addCast(cast, true) });
    else addCast(cast, true);
  }
  const foe = slamAt > 0 ? slamAt + 330 : t.acted ? Math.max(FOE_HIT + 90, done + 150) : ft - clashAt < 700 ? 30 : Math.max(110, wait);
  // 덫 · 지뢰 · 화살비 · 돌아온 도끼
  const springAt = t.acted ? done + 230 : 90;
  for (const s of t.sprung ?? []) queue.push({ at: ft + springAt, run: () => addSprung(s) });
  const basic = cmd?.kind === 'tact' && cmd.action === 'basic';
  const wid = state.hero.weapons[state.hero.weaponIdx];
  // 무기 모양대로 휘두른다: 레이피어는 찌르고, 큰 도끼는 옆으로 휩쓴다
  const kind = (basic ? WEAPON_SWING[wid] : undefined) ?? SWING[state.hero.classId] ?? 'slash';
  const w = WEIGHT[SWING[state.hero.classId] === 'chop' ? 'chop' : kind];
  const skill = cmd?.kind === 'tact' && cmd.action !== 'basic' && cmd.action !== 'kick';
  // 몸짓: 스킬마다 제 동작, 기본 공격은 무기마다 정해진 차례로 바뀐다
  heldId = wid;
  const shielded = WEAPONS[wid].guardPct > 0 && WEAPONS[wid].dmgType !== 'magic';
  const hasShield = shielded || state.hero.weapons.some((x) => WEAPONS[x].guardPct > 0 && WEAPONS[x].dmgType !== 'magic');
  const sid0 = skill && cmd?.kind === 'tact' ? turnSkillId(state, cmd.action) : undefined;
  const mover = (k: number): Move => {
    const m = shielded ? 'bash' : moveOf(wid, sid0, combo, k);
    return m === 'bash' && !hasShield ? 'slashL' : m;
  };
  if (t.acted) {
    combo++;
    prey = t.hits.filter((x) => !x.hero && x.ally !== true).map((x) => x.id ?? state.monsters.findIndex((m) => m.x === x.x && m.y === x.y)).filter((x) => x >= 0);
    strike(kind, mover(0), MY_HIT + lag, skill || t.hits.some((x) => x.crit));
  }
  // 막기 패턴에서 이미 부딪혔으면 결과만 이어서 보여 준다
  const clash = ft - clashAt < 700;
  // 공격이 아닌 동작
  const healed = /체력 \+(\d+)/.exec(state.events.find((e) => e.type === 'item' || e.type === 'heroAct' || e.type === 'perk' ? /체력 \+\d+/.test(e.text) : false)?.text ?? '')?.[1];
  if (cmd?.kind === 'item' && state.events.some((e) => e.type === 'item' && e.text.startsWith('회복 물약:'))) act = { kind: 'drink', t: 0, color: '#6fe08a' };
  else if (cmd?.kind === 'item' && t.hits.some((x) => !x.hero)) {
    const foe = state.monsters.find((m) => t.hits.some((x) => !x.hero && x.x === m.x && x.y === m.y));
    if (foe !== undefined) shots.push({ t: 0, id: foe.id, magic: false, item: cmd.item });
  } else if (t.used !== undefined) {
    act = { kind: t.used === 'light' || t.used === 'load' ? t.used : 'use', t: 0, color: '#ffb060' };
    if (t.used !== 'load') usedAt = ft;
  } else if (cmd?.kind === 'tact' && cmd.action === 'kick') {
    swing = null;
    if ((t.kickCd ?? 0) > 0 && state.events.some((e) => e.text.includes('걷어찼다') || e.text.includes('걷어차') || e.text.includes('무너졌다'))) {
      act = { kind: 'kick', t: 0, color: '#ffd66e' };
      queue.push({ at: ft + 130, run: () => ((shake = 5), (stop = 50)) });
      const boss = t.rush === undefined ? undefined : state.monsters[t.rush.id];
      if (t.rush !== undefined && boss !== undefined) {
        const e = entOf(boss);
        const end = t.rush.at;
        rush = { id: boss.id, t0: ft + 130, t1: ft + slamAt, bx: e.x, by: e.y, hx: view.x, hy: view.y };
        if (t.rush.n > 0) queue.push({ at: ft + 150, run: () => sfx('thump', 40) });
        if (end >= 0)
          queue.push({
            at: ft + slamAt,
            run: () => {
              // 쿵: 한 번 크게 멈췄다가 먼지와 불티가 튄다
              e.flash = soft ? 0.5 : 1;
              e.kb = 1.2;
              e.dir = boss.id % 2 ? 1 : -1;
              stop = Math.max(stop, 150);
              if (!soft) shake = Math.max(shake, 12);
              shove(0, 0.022, 1.5);
              const hot = state.events.some((q) => q.text.includes('불길에 휩싸였다'));
              spray(0.5, 0.52, -Math.PI / 2, 1.5, 30, hot ? '#ffb04a' : '#cdb89a', hot ? '#ff5a1a' : '#7a6650', 1.35);
              chips('stone', 0.5, 0.62, -Math.PI / 2, 22);
              sfx('thump');
              sfx('shatter', 40);
              haptic('crit');
            },
          });
      }
    }
  } else if (cmd?.kind === 'tact' && cmd.action !== 'basic' && t.acted) {
    const sid = turnSkillId(state, cmd.action);
    if (sid !== undefined && SKILLS[sid].noHit === true) {
      swing = null;
      act = sid === 'advFirstAid' ? { kind: 'bandage', t: 0, color: '#8fe0a0' } : sid === 'axRoar' || sid === 'bloodRoar' ? { kind: 'roar', t: 0, color: '#ff6a4a' } : { kind: 'aura', t: 0, color: SKILLS[sid].dmgType === 'magic' || state.hero.classId === 'mage' ? '#8fb8ff' : state.hero.classId === 'rogue' ? '#b08aff' : '#ffd66e' };
    }
  }
  if (act !== null && act.t === 0 && healed !== undefined && cmd !== null) queue.push({ at: ft + (act.kind === 'bandage' ? 700 : 560), run: () => nums.push({ id: -2, text: `+${healed}`, color: '#7ff09a', size: 1.15, t: 0, lane: 1 }) });
  if (t.guard !== '') guardUntil = ft + 620;
  for (const m of state.monsters) if (ents.has(m.id) || m.active) entOf(m).hold = Math.max(entOf(m).hold, ft + (t.acted ? Math.max(260, done + 40) : Math.max(40, wait - 160)));
  let lane = 0;
  let mineLane = 0;
  // 지난 턴에 받은 피해 숫자는 치운다 (겹쳐 보이지 않게)
  nums = nums.filter((n) => n.id !== -1);
  const idAt = (x: number, y: number): number => {
    let best = -1;
    for (const m of state.monsters) if (m.x === x && m.y === y && (m.alive || best < 0)) best = m.id;
    return best;
  };
  let palLane = 0;
  const lands = new Map<number, number>();
  /** 내 무기가 닿는 때 (여러 번 때리면 그때마다 한 동작) */
  const beats: { id: number; at: number }[] = [];
  for (const hit of t.hits) {
    if (hit.ally === true) {
      palHit(state, mates, hit, foe, palLane++, hit.id ?? idAt(hit.x, hit.y));
      continue;
    }
    if (hit.hero) {
      const by = hit.by;
      const guard = t.guard !== '';
      const great = t.guard === 'great';
      if (by !== undefined) {
        const m = state.monsters[by];
        // 멀리서 맞았으면 날아오는 것을 보여 준다
        if (Math.max(Math.abs(m.x - state.hero.x), Math.abs(m.y - state.hero.y)) > 1) queue.push({ at: ft + foe - 190, run: () => shots.push({ t: 0, id: by, magic: m.kind === 'rival' ? state.duel?.foe.cls !== 'ranger' : m.kind !== 'skeletonArcher', foe: true, color: defOf(state, m).color }) });
        else if (!clash) queue.push({ at: ft + foe - 110, run: () => foeSwing(entOf(m), m) });
      }
      queue.push({
        at: ft + foe,
        run: () => {
          const m = by === undefined ? undefined : state.monsters[by];
          const from = m === undefined ? { x: 0, y: -1 } : sideFrom(state, m);
          if (guard) {
            if (!clash) {
              kick = 0.8;
              stop = 50;
              shove(-from.x * 0.012, 0.012, 0.35);
              spray(0.45, 0.55, -Math.PI / 2, 1.2, 14, '#fff3b0', '#8fe8ff');
              sfx('block');
              haptic('guard');
            }
            if (great) banner = { text: '잘 막았다!', color: '#8fe8ff', t: 0 };
          } else {
            const heavy = hit.amount * 100 >= state.hero.maxHp * 18;
            hurt = heavy ? 1.15 : 0.85;
            hurtX = from.x;
            hurtY = from.y;
            shake = heavy ? 6 : 3;
            stop = heavy ? 70 : 36;
            shove(-from.x * 0.024, from.y > 0.5 ? -0.02 : 0.018, heavy ? 0.9 : 0.5);
            if (m !== undefined && from.y < 0.5) addCut(armOf(m.kind, Math.max(Math.abs(m.x - state.hero.x), Math.abs(m.y - state.hero.y)) > 1), from.x < -0.5 ? -1 : from.x > 0.5 ? 1 : 0, soft);
            sfx('hurt');
            if (heavy) sfx('thump');
            haptic('err');
          }
          nums.push({ id: -1, text: `-${hit.amount}`, color: '#ff7a66', size: 1, t: 0, lane: mineLane++ % 3 });
        },
      });
      continue;
    }
    const id = hit.id ?? idAt(hit.x, hit.y);
    const sprung = SPRUNG[hit.label] === true || (hit.label === SKILLS.axBoomerang.name && cast?.id !== 'axBoomerang');
    // 스킬은 모양마다 닿는 때가 다르다 (연쇄는 차례로, 폭발은 한꺼번에)
    const nth = cast === undefined ? -1 : cast.hits.indexOf(hit.y * W + hit.x);
    const again = lands.get(id) ?? 0;
    lands.set(id, again + 1);
    const counter = hit.label === '반격' || hit.label === '방패 반사';
    // 걷어차여 부딪힌 피해: 무기가 닿은 것이 아니다
    const bump = !t.acted && !counter;
    const at = ft + (bump && slamAt > 0 ? slamAt : counter ? foe + (clash ? 210 : 260) : sprung ? springAt + 130 : cast !== undefined && nth >= 0 ? castHitAt(cast, nth, W) + lag + again * (shapeOf(cast.id).kind === 'spread' ? 95 * Math.max(1, cast.hits.length) : 80) : twice > 1 ? beatOf(Math.min(twice - 1, lane)) : base + lag + (lane % 5) * 70);
    if (!counter && !sprung && t.acted) beats.push({ id, at: at - ft });
    if (counter)
      queue.push({
        at: at - MY_HIT,
        run: () => {
          combo++;
          strike(kind, shielded ? 'bash' : moveOf(wid, undefined, combo, 0), MY_HIT, true);
          sfx(w.sound);
        },
      });
    const lastOf = t.hits.filter((x) => !x.hero && (x.id ?? idAt(x.x, x.y)) === id).at(-1) === hit;
    const mine = lane++;
    // 제 연출이 있는 스킬은 따로 쏘는 것을 그리지 않는다
    const own1 = cast !== undefined && !(shapeOf(cast.id).kind === 'one' && cast.id !== 'thunderbolt');
    if ((kind === 'shot' || kind === 'cast') && id >= 0 && !own1 && !sprung && !bump) queue.push({ at: at - FLY, run: () => shots.push({ t: 0, id, magic: kind === 'cast', from: muzzleAt() }) });
    queue.push({
      at,
      run: () => {
        const m = state.monsters[id];
        const heavy = (hit.crit ? 1.45 : 1) * (skill || counter ? 1.2 : 1);
        // 상처와 밀리는 쪽은 방금 휘두른 몸짓을 따른다
        const mv = swing?.mv ?? mover(0);
        const wound = bump ? 'thrust' : cutKind(mv, SWING[state.hero.classId] ?? 'slash');
        const cut = wound === 'slash' || wound === 'chop';
        const ang = cut ? cutAngle(mv) + (mine % 3) * 0.24 : -0.5;
        const push = cutPush(mv) || (mine % 2 ? 1 : -1);
        const down = cut && Math.abs(Math.sin(ang)) > 0.85;
        const dead = m !== undefined && !m.alive && lastOf;
        if (m !== undefined) {
          const e = entOf(m);
          const mat = hit.blocked ? 'metal' : materialOf(m.kind);
          e.flash = hit.blocked ? 0.35 : 0.85;
          e.kb = Math.min(1.2, w.kb * heavy * (hit.blocked ? 0.4 : 1));
          e.dir = push;
          if (e.ghost < e.hp || ft > e.ghostAt) e.ghost = e.hp;
          e.ghostAt = ft + 340;
          e.hp = Math.max(0, e.hp - hit.amount);
          if (dead) e.cut = cut ? ang : null;
          addMark(id, wound, ang, hit.crit || skill || dead, hit.blocked ? '#9fd0ff' : kind === 'cast' ? '#8fb8ff' : hit.crit ? '#ffc23a' : '#ffb070');
          const q = rects.find((x) => x.id === id)?.r;
          if (q !== undefined) chips(mat, (q.x + q.w / 2) / sw, (q.y + q.h * 0.45) / sh, cut ? ang : -Math.PI / 2, Math.round((hit.crit ? 22 : 12) * (0.7 + w.push * 0.5)));
          sfx(HIT_SOUND[mat]);
          if (dead) sfx(mat === 'bone' || mat === 'stone' ? 'shatter' : 'kill', 60);
        }
        if (hit.crit) sfx('crit');
        if (hit.crit || w === WEIGHT.chop || skill) sfx('thump');
        haptic(hit.crit || dead ? 'crit' : 'hit');
        stop = Math.max(stop, Math.min(190, w.stop * heavy * (dead ? 1.3 : 1)) * (mine > 0 && !hit.crit ? 0.5 : 1));
        shove(push * 0.01 * w.push * heavy * (down ? 0.2 : 1), down ? 0.016 * heavy * w.push : kind === 'shot' || kind === 'cast' ? -0.006 : 0.004, w.push * heavy);
        if (hit.crit) shake = Math.max(shake, 4);
        // 쓰러뜨린 순간만 잠깐 느려진다 (마지막 적이면 조금 더)
        if (dead && !soft) slow = Math.max(slow, state.monsters.some((x) => x.alive && x.active) ? 170 : 330);
        nums.push({ id, text: hit.crit ? `${hit.amount}!` : `${hit.amount}`, color: hit.crit ? '#ffd24a' : hit.blocked ? '#b8c4d4' : '#ffffff', size: hit.crit ? 1.35 : 1, t: 0, lane: mine % 3 });
      },
    });
  }
  // 몸짓의 닿는 때를 맞추고, 여러 번 때리면 이어지는 동작을 건다
  if (swing !== null && swing.t === 0 && t.acted) {
    const multi = cast === undefined || shapeOf(cast.id).kind === 'spread' ? beats : beats.filter((b) => b.id === beats[0].id);
    const chain = cast !== undefined && shapeOf(cast.id).kind === 'chain' ? [] : multi;
    const at = [...new Set(chain.map((b) => b.at))].sort((p, q) => p - q);
    for (let k = at.length; k < twice; k++) at.push(beatOf(k));
    const lands1 = (k: number): number => at[k] ?? (beats.length > 0 ? Math.min(...beats.map((b) => b.at)) : MY_HIT + lag);
    // 화살은 손을 떠난 뒤에 날아가 닿고, 제 연출이 있는 마법은 연출이 시작될 때 손을 떠난다
    const own1 = cast !== undefined && !(shapeOf(cast.id).kind === 'one' && cast.id !== 'thunderbolt');
    const leave = (k: number): number => (lag === 0 ? lands1(k) : own1 && k === 0 ? lag + 30 : lands1(k) - FLY) * (kind === 'shot' ? 170 / 150 : 1);
    swing.hit = Math.max(90, leave(0));
    let prev = swing.hit;
    for (let k = 1; k < at.length; k++) {
      const hitAt = leave(k);
      if (hitAt - prev < 58) continue;
      const start = Math.max(prev + 16, hitAt - 130);
      prev = hitAt;
      queue.push({ at: ft + start, run: () => strike(kind, mover(k), hitAt - start, false) });
    }
  }
  // 동료의 마지막 한 방에 쓰러지는 것도 아래에서 함께 챙긴다
  const tail = queue.reduce((a, q) => Math.max(a, q.at), ft);
  for (const m of state.monsters) {
    if (m.alive) continue;
    const e = ents.get(m.id);
    if (e !== undefined && e.dead === 0) {
      e.dead = -1;
      const struck = t.hits.some((x) => !x.hero && (x.id === m.id || (x.x === m.x && x.y === m.y)));
      queue.push({
        at: Math.max(tail, ft + base) + 30,
        run: () => {
          e.dead = 1;
          if (!struck) sfx('kill');
        },
      });
    }
  }
  for (const ev of state.events) {
    if (ev.type === 'checkResolved') {
      const perfect = ev.text.includes('완벽한 막기');
      queue.push({
        at: ft + foe - 20,
        run: () => {
          banner = { text: perfect ? '완벽한 막기!' : '회피!', color: '#8fe8ff', t: 0 };
          const n = t.parry ?? 0;
          if (perfect && n > 1) banner.text = `완벽한 막기! ${n}연속`;
          if (!perfect) sfx('dodge');
          else if (!clash) {
            kick = 1;
            stop = 100;
            shove(0, 0.014, 0.8);
            burst(0.45, 0.5, '#fff3b0', '#8fe8ff', 26);
            sfx('parry');
          }
        },
      });
    } else if (ev.type === 'warn' && ev.text.includes('터졌다')) {
      queue.push({ at: ft + foe, run: () => { shake = 9; stop = 60; shove(0, 0.02, 1.1); burst(0.5, 0.6, '#ff9a3a', '#ffe08a', 34); } });
    }
  }
  if (t.finish !== undefined) banner = null;
  // 보스가 나타나거나 단계가 바뀌었다
  const st = noteBoss(state);
  if (st > 0)
    queue.push({
      at: ft + Math.max(420, foe),
      run: () => {
        sfx('roar');
        if (st > 1) {
          sfx('thump', 120);
          shake = Math.max(shake, soft ? 3 : 9);
          shove(0, 0.014, 0.7);
          haptic('crit');
        }
      },
    });
}

/** 동료가 때리거나 맞은 것: 내 화면은 흔들지 않고, 맞은 쪽만 또렷하게 보여 준다 */
function palHit(state: GameState, mates: readonly MateView[], hit: TurnHit, foe: number, lane: number, id: number): void {
  if (hit.hero) {
    const at = mates.findIndex((m) => m.x === hit.x && m.y === hit.y);
    const i = at < 0 ? 0 : at;
    const m = mates[i];
    if (m === undefined) return;
    const by = hit.by === undefined ? undefined : state.monsters[hit.by];
    if (by !== undefined) {
      if (Math.max(Math.abs(by.x - m.x), Math.abs(by.y - m.y)) > 1) queue.push({ at: ft + foe - 190, run: () => shots.push({ t: 0, id: by.id, magic: by.kind !== 'skeletonArcher', foe: true, color: defOf(state, by).color, pal: m.uid }) });
      else queue.push({ at: ft + foe - 110, run: () => foeSwing(entOf(by), by) });
    }
    queue.push({
      at: ft + foe,
      run: () => {
        const p = palOf(m);
        p.flash = 1;
        p.kb = 1;
        p.hp = Math.max(0, p.hp - hit.amount);
        sfx('thump');
        nums.push({ id: PAL_ID - i, text: `-${hit.amount}`, color: '#ffb09a', size: 0.8, t: 0, lane: lane % 3 });
      },
    });
    return;
  }
  const m = mates[0];
  if (m === undefined || id < 0) return;
  const kind = SWING[m.classId] ?? 'slash';
  const p = palOf(m);
  const nth = m.cast === undefined ? -1 : m.cast.hits.indexOf(hit.y * state.width + hit.x);
  const at = ft + (m.cast !== undefined && nth >= 0 && p.swing >= 0 && p.swing < 60 ? castHitAt(m.cast, nth, state.width) : (p.swing >= 0 && p.swing < 300 ? MY_HIT : 60) + (lane % 5) * 70);
  if ((kind === 'shot' || kind === 'cast') && (m.cast === undefined || shapeOf(m.cast.id).kind === 'one')) queue.push({ at: at - 120, run: () => shots.push({ t: 0, id, magic: kind === 'cast', pal: m.uid }) });
  queue.push({
    at,
    run: () => {
      const q = state.monsters[id];
      if (q === undefined) return;
      const e = entOf(q);
      const ang = kind === 'slash' ? (p.side > 0 ? 2.5 : 0.45) : kind === 'chop' ? 1.75 : -0.5;
      const mat = hit.blocked ? 'metal' : materialOf(q.kind);
      e.flash = hit.blocked ? 0.3 : 0.7;
      e.kb = Math.min(1, WEIGHT[kind].kb * (hit.crit ? 1.2 : 0.85));
      e.dir = p.side;
      if (e.ghost < e.hp || ft > e.ghostAt) e.ghost = e.hp;
      e.ghostAt = ft + 340;
      e.hp = Math.max(0, e.hp - hit.amount);
      if (!q.alive && (kind === 'slash' || kind === 'chop')) e.cut = ang;
      addMark(id, kind, ang, hit.crit, '#9fe0ff');
      const r = rects.find((x) => x.id === id)?.r;
      if (r !== undefined) chips(mat, (r.x + r.w / 2) / sw, (r.y + r.h * 0.45) / sh, ang, hit.crit ? 12 : 7);
      sfx(HIT_SOUND[mat]);
      nums.push({ id, text: hit.crit ? `${hit.amount}!` : `${hit.amount}`, color: '#a8e4ff', size: hit.crit ? 1.05 : 0.82, t: 0, lane: lane % 3 });
    },
  });
}

/** 몬스터의 평범한 공격: 발톱은 후려치고, 큰 것은 내려찍고, 나머지는 달려든다 */
function foeSwing(e: Ent, m: Monster): void {
  e.lunge = 1;
  e.dir = m.id % 2 ? 1 : -1;
  const arm = armOf(m.kind, false);
  e.move = arm === 'claw' ? 'swipe' : arm === 'blade' ? 'slam' : 'bite';
}

/** 막기 패턴에서 공격이 닿는 순간 (at은 화면 비율) */
export function fpsGuardBeat(res: GuardRes, dir: PatDir | null, at: { x: number; y: number }): void {
  clashAt = ft;
  guardUntil = ft + 620;
  const px = dir === 0 ? 1 : dir === 2 ? -1 : 0;
  const py = dir === 1 ? 1 : dir === 3 ? -1 : dir === null ? 0.7 : 0;
  const ang = Math.atan2(at.y - 0.46, at.x - 0.5);
  if (res === 2) {
    kick = 1;
    stop = 90;
    shove(px * 0.016, py * 0.016, 0.9);
    spray(at.x, at.y, ang, 1.1, 26, '#fff6cc', '#ffc23a', 1.25);
    sfx('parry');
    haptic('parry');
  } else if (res === 1) {
    kick = 0.75;
    stop = 55;
    shove(px * 0.022, py * 0.022, 0.55);
    spray(at.x, at.y, ang + Math.PI, 0.9, 12, '#c8f4ff', '#fff3b0', 0.8);
    sfx('block');
    haptic('guard');
  } else {
    stop = 30;
    shove(px * 0.026, py * 0.026, 0.5);
    sfx('thump');
  }
}

/** 마무리 패턴에서 하나를 해냈다: 몬스터가 그 자리에서 움찔한다 */
export function fpsFinishBeat(state: GameState, id: number, ang: number, at: { x: number; y: number } | null): void {
  const m = state.monsters[id];
  if (m === undefined) return;
  const e = entOf(m);
  const kind = SWING[state.hero.classId] ?? 'slash';
  e.flash = 0.5;
  e.kb = 0.4;
  e.dir = Math.cos(ang) < 0 ? -1 : 1;
  addMark(id, kind, ang, false, '#ffc23a');
  // 그은 방향대로 무기가 따라간다
  if (kind !== 'shot' && kind !== 'cast') {
    strike(kind, moveAlong(ang), 60, false);
    if (swing !== null) swing.t = 44;
  }
  const q = rects.find((x) => x.id === id)?.r;
  const x = at !== null ? at.x / sw : q !== undefined ? (q.x + q.w / 2) / sw : 0.5;
  const y = at !== null ? at.y / sh : q !== undefined ? (q.y + q.h * 0.45) / sh : 0.45;
  chips(materialOf(m.kind), x, y, ang, 9);
  stop = 34;
  shove(Math.cos(ang) * 0.008, Math.sin(ang) * 0.008, 0.35);
  sfx(HIT_SOUND[materialOf(m.kind)]);
  haptic('hit');
}

/** 뒤늦게 줄어드는 체력 (보스 막대도 쓴다) */
export function fpsHp(m: Monster): { hp: number; ghost: number } {
  const e = ents.get(m.id);
  return e === undefined ? { hp: m.hp, ghost: m.hp } : { hp: Math.max(0, e.hp), ghost: Math.max(e.hp, e.ghost) };
}

/** 마무리 성공을 크게 알린다 */
export function fpsBanner(text: string, color: string): void {
  banner = { text, color, t: 0 };
}

/** 상자를 여는 장면을 시작한다. 걸리는 때(ms)를 돌려주고, 그림이 없으면 0 */
export function fpsOpenChest(): number {
  if (clipsOf('chest') === null) return 0;
  swing = null;
  act = { kind: 'chest', t: 0, color: '#ffd66e' };
  return ACT_MS.chest;
}
/** 상자를 여는 그림이 준비됐다 */
export const fpsChestReady = (): boolean => clipsOf('chest') !== null;
/** 상자를 여는 중이다 */
export const fpsOpening = (): boolean => act?.kind === 'chest';
/** 상자를 여는 장면을 그만둔다 */
export function fpsStopChest(): void {
  if (act?.kind === 'chest') act = null;
}

/** 공격 연출이 끝나지 않았다 (다음 공격을 잠깐 늦춘다) */
/** 방금 시작한 특별한 동작 (소리용) */
export const fpsAct = (): Act['kind'] | null => (act !== null && act.t === 0 ? act.kind : null);

/** 지금 보는 방향 (라디안, 북쪽 0) */
export const fpsAngle = (): number => view.a;
export const fpsBusy = (): boolean => (swing !== null && swing.t < (swing.kind === 'shot' || swing.kind === 'cast' ? 300 : 240)) || (act !== null && act.t < 450) || rush !== null;

// ---- 텍스처 -----------------------------------------------------------------

/** 멀리 있는 면은 작은 그림을 쓴다 (걸을 때 자글자글 깜빡이지 않게) */
type Tex = Uint8ClampedArray[];
const MIPS = 6;
const texData = new Map<string, Tex>();
function texture(key: string, img: CanvasImageSource | null, flat: readonly [number, number, number], plain = false): Tex {
  const hit = texData.get(key);
  if (hit !== undefined) return hit;
  const out: Tex = [];
  let prev: HTMLCanvasElement | null = null;
  for (let lv = 0; lv < MIPS; lv++) {
    const n = TEX >> lv;
    const c = document.createElement('canvas');
    c.width = c.height = n;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (g === null) return [new Uint8ClampedArray(TEX * TEX * 4)];
    g.imageSmoothingQuality = 'high';
    const src: CanvasImageSource | null = prev ?? img;
    if (lv === 0 && !plain && img instanceof HTMLImageElement && !key.includes('door')) {
      // 원본 가장자리의 밝은 줄은 잘라 낸다 (이어 붙이면 세로줄로 보인다)
      const e = img.naturalWidth * 0.018;
      g.drawImage(img, e, e, img.naturalWidth - e * 2, img.naturalHeight - e * 2, 0, 0, n, n);
    } else if (src !== null && img !== null) g.drawImage(src, 0, 0, n, n);
    else {
      g.fillStyle = `rgb(${flat.join(',')})`;
      g.fillRect(0, 0, n, n);
    }
    if (lv === 0 && !plain && img !== null) sharpen(c, g, n, key.includes('door') ? 0 : key.endsWith('wall') ? 1 : 2);
    out.push(g.getImageData(0, 0, n, n).data);
    prev = c;
  }
  // 그림이 아직 안 왔으면 다음 프레임에 다시 시도한다
  if (img !== null) texData.set(key, out);
  return out;
}
/** 이어 붙여도 티가 나지 않는 돌결 (0~1) */
let grain: Float32Array | null = null;
function grainOf(): Float32Array {
  if (grain !== null) return grain;
  grain = new Float32Array(TEX * TEX);
  const rnd = (x: number, y: number, k: number): number => {
    let q = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(k, 974711);
    q = Math.imul(q ^ (q >>> 13), 1274126177);
    return ((q ^ (q >>> 16)) >>> 0) / 4294967296;
  };
  for (const [cell, amp] of [[2, 0.42], [6.4, 0.34], [21.33, 0.24]] as const) {
    const N = Math.round(TEX / cell);
    for (let y = 0; y < TEX; y++) {
      const fy = (y * N) / TEX;
      const iy = Math.floor(fy);
      const v = fy - iy;
      for (let x = 0; x < TEX; x++) {
        const fx = (x * N) / TEX;
        const ix = Math.floor(fx);
        const u = fx - ix;
        const a = rnd(ix, iy, N) * (1 - u) + rnd((ix + 1) % N, iy, N) * u;
        const b = rnd(ix, (iy + 1) % N, N) * (1 - u) + rnd((ix + 1) % N, (iy + 1) % N, N) * u;
        grain[y * TEX + x] += (a * (1 - v) + b * v) * amp;
      }
    }
  }
  return grain;
}
/** 작은 그림을 키운 면: 윤곽을 다시 세우고 돌결을 얹어 가까이서도 뭉개져 보이지 않게 한다 */
/** level: 0 그대로 · 1 가로 밝기만 고르게(벽: 위아래 명암은 남긴다) · 2 가로세로 모두(바닥 · 천장) */
function sharpen(c: HTMLCanvasElement, g: CanvasRenderingContext2D, n: number, level: 0 | 1 | 2): void {
  const soft = document.createElement('canvas');
  // 가장자리는 이어지는 옆 칸까지 함께 흐려야 이음매가 밝아지지 않는다
  const S = n >> 3;
  soft.width = soft.height = S + 8;
  const q = soft.getContext('2d');
  if (q === null) return;
  q.imageSmoothingQuality = 'high';
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) q.drawImage(c, 4 + x * S, 4 + y * S, S, S);
  const full = document.createElement('canvas');
  full.width = full.height = n;
  const p = full.getContext('2d', { willReadFrequently: true });
  if (p === null) return;
  p.imageSmoothingQuality = 'high';
  p.drawImage(soft, 4, 4, S, S, 0, 0, n, n);
  const blur = p.getImageData(0, 0, n, n).data;
  const image = g.getImageData(0, 0, n, n);
  const d = image.data;
  const G = grainOf();
  const lum = (a: Uint8ClampedArray, o: number): number => a[o] * 0.35 + a[o + 1] * 0.5 + a[o + 2] * 0.15 + 0.5;
  // 칸마다 가장자리가 어두운 그림이라 그대로 이어 붙이면 격자가 보인다: 줄마다 평균 밝기를 맞춘다
  const col = new Float32Array(n);
  const row = new Float32Array(n);
  let all = 0;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const v = lum(blur, (y * n + x) << 2) / n;
      col[x] += v;
      row[y] += v;
      all += v / n;
    }
  const gain = (m: number): number => Math.max(0.75, Math.min(1.6, all / Math.max(1, m))) ** 0.85;
  for (let y = 0; y < n; y++) {
    const gy = level === 2 ? gain(row[y]) : 1;
    for (let x = 0; x < n; x++) {
      const o = (y * n + x) << 2;
      const l = lum(d, o);
      const lb = lum(blur, o);
      const to = Math.max(0, (l + (l - lb) * 0.5) * (0.84 + 0.32 * G[y * n + x]) * gy * (level > 0 ? gain(col[x]) : 1));
      // 색은 흐린 쪽을 섞어 얼룩을 없애고, 밝기만 또렷하게
      for (let k = 0; k < 3; k++) d[o + k] = to * ((d[o + k] / l) * 0.4 + (blur[o + k] / lb) * 0.6);
    }
  }
  g.putImageData(image, 0, 0);
}
const mipOf = (texels: number): number => (texels <= 1.1 ? 0 : Math.min(MIPS - 1, Math.round(Math.log2(texels))));

interface Theme {
  floor: Tex[];
  wall: Tex;
  door: Tex;
  top: Tex;
}
/** 1인칭 전용 면 그림 (assets/fps/<테마>_<면>.webp, 512px). 있으면 예전 타일 그림 대신 쓴다. 밝기는 예전 그림에 맞춘다 */
const FACE_LUM = { wall: 42, door: 42, floor_a: 42, floor_b: 42, ceil: 26 } as const;
/** 화염 던전은 붉은 돌이라 같은 밝기로 올리면 횃불 아래에서 분홍빛으로 뜬다 */
const THEME_LUM = { dungeon: 1, castle: 1, inferno: 0.62 } as const;
function face(theme: 'dungeon' | 'castle' | 'inferno', part: keyof typeof FACE_LUM, old: () => Tex): Tex {
  const path = `fps/${theme}_${part}.webp`;
  const hit = texData.get(path);
  if (hit !== undefined) return hit;
  const img = propImage(path);
  if (img === null) return old();
  const out = texture(path, img, [40, 36, 30], true);
  let sum = 0;
  const d = out[0];
  for (let i = 0; i < d.length; i += 4) sum += d[i] * 0.35 + d[i + 1] * 0.5 + d[i + 2] * 0.15;
  const k = Math.max(0.35, Math.min(2.5, (FACE_LUM[part] * THEME_LUM[theme]) / Math.max(1, sum / (d.length / 4))));
  for (const lv of out) for (let i = 0; i < lv.length; i++) if (i % 4 !== 3) lv[i] = lv[i] * k;
  return out;
}
function themeOf(state: GameState): Theme {
  if (state.dungeonTheme === 'castle') {
    const g = (k: CastleAssetKey, f: readonly [number, number, number]): Tex => texture(k, getCastleImage(k), f);
    return { floor: [face('castle', 'floor_a', () => g('castle_floor_0', [40, 44, 52])), face('castle', 'floor_b', () => g('castle_floor_1', [40, 44, 52])), face('castle', 'floor_b', () => g('castle_floor_2', [40, 44, 52]))], wall: face('castle', 'wall', () => g('castle_wall', [70, 76, 88])), door: face('castle', 'door', () => g('castle_door', [96, 66, 38])), top: face('castle', 'ceil', () => g('castle_wall_top', [24, 27, 34])) };
  }
  if (state.dungeonTheme === 'inferno') {
    const g = (k: InfernoAssetKey, f: readonly [number, number, number]): Tex => texture(k, getInfernoImage(k), f);
    return { floor: [face('inferno', 'floor_a', () => g('inferno_floor_0', [40, 30, 28])), face('inferno', 'floor_b', () => g('inferno_floor_1', [40, 30, 28])), face('inferno', 'floor_b', () => g('inferno_floor_2', [40, 30, 28]))], wall: face('inferno', 'wall', () => g('inferno_wall', [66, 46, 40])), door: face('inferno', 'door', () => g('inferno_door', [96, 50, 30])), top: face('inferno', 'ceil', () => g('inferno_wall_top', [30, 20, 18])) };
  }
  const g = (k: DungeonAssetKey, f: readonly [number, number, number]): Tex => texture(k, getDungeonImage(k), f);
  return { floor: [face('dungeon', 'floor_a', () => g('floor_0', [43, 36, 28])), face('dungeon', 'floor_b', () => g('floor_1', [43, 36, 28])), face('dungeon', 'floor_b', () => g('floor_2', [43, 36, 28]))], wall: face('dungeon', 'wall', () => g('wall', [70, 58, 44])), door: face('dungeon', 'door', () => g('door', [96, 66, 38])), top: face('dungeon', 'ceil', () => g('wall_top', [34, 28, 22])) };
}

const tint = new Map<string, HTMLCanvasElement>();
/** 그림 아래쪽의 빈 여백 (그림 높이에 견준 값). 발이 바닥에 닿게 그만큼 내려 그린다 */
const pads = new Map<string, number>();
function footPad(img: HTMLImageElement | HTMLCanvasElement): number {
  if (!(img instanceof HTMLImageElement) || img.src === '') return 0;
  const hit = pads.get(img.src);
  if (hit !== undefined) return hit;
  let pad = 0;
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 96;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (g !== null) {
    g.drawImage(img, 0, 0, 32, 96);
    const d = g.getImageData(0, 0, 32, 96).data;
    let y = 95;
    for (; y > 60; y--) {
      let n = 0;
      for (let x = 0; x < 32; x++) if (d[(y * 32 + x) * 4 + 3] > 110) n++;
      if (n >= 2) break;
    }
    pad = (95 - y) / 96;
  }
  pads.set(img.src, pad);
  return pad;
}
/** 떠다니는 몬스터는 그림자와 떨어져 있는 것이 맞다 */
const FLOATS: ReadonlySet<string> = new Set(['bloodBat', 'banshee', 'wraith', 'namedWraith', 'emberWisp']);
function silhouette(key: string, img: HTMLImageElement | HTMLCanvasElement, color: string): HTMLCanvasElement {
  const k = `${key}:${color}`;
  const hit = tint.get(k);
  if (hit !== undefined) {
    tint.delete(k);
    tint.set(k, hit);
    return hit;
  }
  const c = document.createElement('canvas');
  const iw = 'naturalWidth' in img ? img.naturalWidth : img.width;
  const ih = 'naturalWidth' in img ? img.naturalHeight : img.height;
  c.width = Math.min(256, iw);
  c.height = Math.round((c.width * ih) / iw);
  const g = c.getContext('2d');
  if (g !== null) {
    g.drawImage(img, 0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
  }
  tint.set(k, c);
  // 몬스터의 여러 모습까지 더하면 많아진다: 오래된 것부터 버린다
  if (tint.size > 110) tint.delete(tint.keys().next().value as string);
  return c;
}

// ---- 벽 · 바닥 ----------------------------------------------------------------

let buf: HTMLCanvasElement | null = null;
let bctx: CanvasRenderingContext2D | null = null;
let image: ImageData | null = null;
let zbuf = new Float32Array(1);
let flags = new Uint8Array(1);
let marked: number[] = [];

/** 바닥 표시: 1 곧 맞음 · 2 폭발 · 3 거미줄 · 4 용암 · 5 균열 · 6 안개 · 7 한 턴 뒤 · 8 걸어갈 길 · 9~11 조준 · 12 핏빛 웅덩이 · 13 안전한 칸 · 14 밀려날 칸 · 15 독 웅덩이 · 16 따라다니는 표식 */
function markFloor(state: GameState, path: readonly number[]): void {
  const n = state.width * state.height;
  if (flags.length !== n) {
    flags = new Uint8Array(n);
    marked = [];
  }
  for (const i of marked) flags[i] = 0;
  marked = [];
  const put = (i: number, v: number): void => {
    flags[i] = v;
    marked.push(i);
  };
  const h = state.hero;
  for (let y = Math.max(0, h.y - 8); y <= Math.min(state.height - 1, h.y + 8); y++) {
    for (let x = Math.max(0, h.x - 8); x <= Math.min(state.width - 1, h.x + 8); x++) {
      if (isInfernoLavaTile(state, x, y)) put(y * state.width + x, 4);
      else if (isInFog(state, x, y)) put(y * state.width + x, 6);
    }
  }
  for (const i of path) put(i, 8);
  const t = state.turn;
  if (t === undefined) return;
  const showAim = (): void => {
    if (aiming === null) return;
    const A = aiming.aim;
    if (!aiming.cancel) for (const i of A.tiles) if (i !== h.y * state.width + h.x) put(i, A.ok ? 9 : 11);
    if (!aiming.cancel && A.ok && A.land !== undefined) put(A.land, 10);
  };
  for (const z of t.zones) for (const i of z.tiles) put(i, z.web === true ? 3 : z.poison === true ? 15 : z.blood === true ? 12 : (z.soon ?? 0) > 0 ? 7 : z.lava ? 4 : 5);
  for (const w of t.winds) if (w.delay === 1 || (w.ult === true && w.delay > 1)) for (const i of w.tiles) put(i, 7);
  for (const w of t.winds) if (w.follow === true && w.delay > 0) for (const i of w.tiles) put(i, 16);
  for (const b of t.bombs) for (const i of b.tiles) put(i, 2);
  for (const w of t.winds) if (w.delay <= 0) for (const i of w.tiles) put(i, 1);
  // 그대로 맞으면 밀려날 칸 (v7.8). 빨간 칸은 덮지 않는다
  for (const w of t.winds) {
    const P = shovePath(state, w);
    if (P === null) continue;
    for (const i of [...P.tiles, ...(P.end === 'pit' ? [P.at] : [])]) if (flags[i] !== 1) put(i, 14);
  }
  // 휘청이는 보스를 차면 밀려갈 칸 (v8.0)
  const K = kickPath(state);
  if (K !== null && isRealBoss(K.foe) && (t.kickCd ?? 0) === 0) for (const i of [...K.path.tiles, ...(K.path.end === 'pit' ? [K.path.at] : [])]) if (flags[i] !== 1) put(i, 14);
  // 방 전체를 치는 기술에서 살 수 있는 칸
  const hot = new Set(t.winds.filter((w) => w.delay <= 0).flatMap((w) => w.tiles));
  for (const w of t.winds) for (const i of w.safe ?? []) if (!hot.has(i)) put(i, 13);
  showAim();
}

/** 벽과 맞닿은 바닥 칸: 비트 1 위 · 2 오른쪽 · 4 아래 · 8 왼쪽 · 16~128 모서리 (구석의 그늘) */
let walls = new Uint8Array(1);
function markWalls(state: GameState): void {
  const W = state.width;
  const H = state.height;
  if (walls.length !== W * H) walls = new Uint8Array(W * H);
  const wall = (x: number, y: number): boolean => x < 0 || y < 0 || x >= W || y >= H || isBlockingTile(state.tiles[y * W + x]);
  const hx = Math.floor(view.x);
  const hy = Math.floor(view.y);
  for (let y = Math.max(0, hy - 8); y <= Math.min(H - 1, hy + 8); y++) {
    for (let x = Math.max(0, hx - 8); x <= Math.min(W - 1, hx + 8); x++) {
      const n = wall(x, y - 1);
      const e = wall(x + 1, y);
      const s = wall(x, y + 1);
      const w = wall(x - 1, y);
      walls[y * W + x] = (n ? 1 : 0) | (e ? 2 : 0) | (s ? 4 : 0) | (w ? 8 : 0) | (!n && !w && wall(x - 1, y - 1) ? 16 : 0) | (!n && !e && wall(x + 1, y - 1) ? 32 : 0) | (!s && !e && wall(x + 1, y + 1) ? 64 : 0) | (!s && !w && wall(x - 1, y + 1) ? 128 : 0);
    }
  }
}
/** 벽까지의 거리로 구석을 어둡게 (0.3칸 안쪽) */
const SHADE = 0.3;
function cornerShade(m: number, fx: number, fy: number): number {
  let e = SHADE;
  if (m & 1 && fy < e) e = fy;
  if (m & 2 && 1 - fx < e) e = 1 - fx;
  if (m & 4 && 1 - fy < e) e = 1 - fy;
  if (m & 8 && fx < e) e = fx;
  if (m & 240) {
    if (m & 16) e = Math.min(e, Math.sqrt(fx * fx + fy * fy));
    if (m & 32) e = Math.min(e, Math.sqrt((1 - fx) * (1 - fx) + fy * fy));
    if (m & 64) e = Math.min(e, Math.sqrt((1 - fx) * (1 - fx) + (1 - fy) * (1 - fy)));
    if (m & 128) e = Math.min(e, Math.sqrt(fx * fx + (1 - fy) * (1 - fy)));
  }
  const q = 1 - e / SHADE;
  return 1 - 0.5 * q * q;
}

interface Cam {
  ca: number;
  sa: number;
  px: number;
  py: number;
  x: number;
  y: number;
  /** 버퍼 크기 · 지평선 · 벽 높이 배율 */
  rw: number;
  rh: number;
  hor: number;
  ph: number;
}

/** 버퍼 가로 크기: 느린 기기에서는 스스로 낮춘다 */
let res = 0;
let cost = 0;
let costN = 0;
const bufWidth = (): number => (res === 0 ? (UI.touch ? 440 : 560) : res);
/** 넉넉한 기기에서는 스스로 더 또렷하게 올린다. 한 번이라도 버거웠으면 다시 올리지 않는다 */
let roof = 9999;

/** 그래픽 칩으로 그릴 때의 가로 점 수: 화면 그대로 (최대 1920). 버거우면 몇 단계 낮춘다 */
// 작은 휴대폰 화면은 1440점이면 충분히 또렷하다 (빛과 요철을 셈하느라 점마다 드는 품이 늘었다)
const glMax = (): number => (UI.touch ? 1440 : 1920);
let glScale = 1;
let glLast = 0;
let glSum = 0;
let glN = 0;
/** 낮추기 전의 한 장 간격 (낮춰도 빨라지지 않으면 벽 탓이 아니므로 되돌리고 그만둔다) */
let glWas = 0;
let glDone = false;
const glWidth = (canvasW: number): number => Math.max(480, Math.round(Math.min(glMax(), canvasW) * glScale));
function tuneGl(now: number): void {
  const gap = now - glLast;
  glLast = now;
  // 서 있다가 다시 그린 것은 빼고, 잇달아 그린 장들의 간격만 잰다
  if (glDone || gap > 120 || gap <= 0) return;
  glSum += gap;
  if (++glN < 60) return;
  const avg = glSum / glN;
  glSum = glN = 0;
  if (glWas > 0) {
    if (avg > glWas * 0.92) {
      glScale = Math.min(1, glScale / 0.75);
      glDone = true;
      return;
    }
    glWas = 0;
  }
  if (avg > 24 && glScale > 0.45) {
    glWas = avg;
    glScale *= 0.75;
  }
}

let warm = 0;
function tuneRes(ms: number): void {
  // 처음 몇 프레임은 그림을 만드느라 느리므로 재지 않는다
  if (++warm < 40) return;
  cost += ms;
  if (++costN < 45) return;
  const avg = cost / costN;
  cost = costN = 0;
  const now = bufWidth();
  const best = Math.min(roof, UI.touch ? 620 : 860);
  if (avg > 9 && now > 260) {
    res = Math.max(260, now - 60);
    roof = res;
  } else if (avg < 3.6 && now < best) res = Math.min(best, now + 60);
}

/** 지난번에 그린 벽·바닥: 서 있으면 다시 쓴다 (휴대폰 발열과 배터리, v7.5) */
let shot: { cam: Cam; at: number; a: number; sum: number; tiles: Uint8Array; light: Float32Array; live: boolean; gl: boolean } | null = null;
/** 붉은 칸이 숨 쉬는 동안은 초당 20번, 움직이는 것이 없으면 초당 5번 */
const LIVE_MS = 48;
const STILL_MS = 200;
/** 빛이 일렁이는 바닥 표시 (빨간 칸 · 주황 칸 · 불 · 웅덩이) */
const LIVE_FLAG = new Set([1, 2, 4, 12]);

/** 화면에 나올 만한 둘레의 벽 · 바닥 · 표시가 그대로인지 보는 합 */
function sceneSum(state: GameState): { sum: number; live: boolean } {
  const W = state.width;
  const H = state.height;
  const hx = Math.floor(view.x);
  const hy = Math.floor(view.y);
  const G = state.ground;
  let sum = (spikesUp(state) ? 1 : 0) + (spikesNext(state) ? 2 : 0) + (soft ? 4 : 0);
  let live = false;
  for (let y = Math.max(0, hy - 12); y <= Math.min(H - 1, hy + 12); y++) {
    for (let x = Math.max(0, hx - 12); x <= Math.min(W - 1, hx + 12); x++) {
      const i = y * W + x;
      const f = flags[i] ?? 0;
      if (f !== 0 && LIVE_FLAG.has(f)) live = true;
      sum = (Math.imul(sum, 31) + state.tiles[i] + (G === undefined ? 0 : G[i]) * 17 + f * 257) | 0;
    }
  }
  return { sum, live };
}

/** 지금 화면에 붙일 벽 · 바닥 그림 */
let surf: HTMLCanvasElement | null = null;
const lumOf = (theme: 'dungeon' | 'castle' | 'inferno') => (part: keyof typeof FACE_LUM): number => FACE_LUM[part] * THEME_LUM[theme];

function drawRays(state: GameState, now: number, w: number, h: number, canvasW: number): Cam | null {
  const { sum, live } = sceneSum(state);
  const theme = state.dungeonTheme ?? 'dungeon';
  const gl = glReady(theme, lumOf(theme));
  const rw = gl ? glWidth(canvasW) : bufWidth();
  const light = torchLight(state);
  if (
    shot !== null && surf !== null && shot.sum === sum && shot.tiles === state.tiles && shot.light === light && now >= shot.at && now - shot.at < (live ? LIVE_MS : STILL_MS)
    && shot.gl === gl && shot.cam.rw === rw && shot.cam.rh === Math.max(120, Math.round((rw * h) / w)) && Math.abs(shot.a - view.a) < 0.0008
    && Math.hypot(shot.cam.x + shot.cam.ca * BACK - view.x, shot.cam.y + shot.cam.sa * BACK - view.y) < 0.0008
  ) return shot.cam;
  if (gl) tuneGl(now);
  const cam = (gl ? castGl(state, now, rw, w, h) : null) ?? castRays(state, now, w, h);
  shot = cam === null ? null : { cam, at: now, a: view.a, sum, tiles: state.tiles, light, live, gl };
  return cam;
}

function camOf(rw: number, rh: number): Cam {
  const ca = Math.sin(view.a);
  const sa = -Math.cos(view.a);
  return { ca, sa, px: -sa * FOV, py: ca * FOV, x: view.x - ca * BACK, y: view.y - sa * BACK, rw, rh, hor: rh * horK(), ph: rw * tall() };
}

/** 세로줄 하나가 만난 벽: 거리 · 벽 안의 가로 자리 · 벽 종류 · 밝기 · 횃불 빛 · 구석 그늘 · 가로 자리가 한 줄에 변하는 만큼 */
const col = { d: 0, u: 0, tile: TILE_WALL as number, l: 0, L: 0, cs: 1, du: 0, s: 0 };
function castColumn(state: GameState, c: Cam, LM: FineLight, near: number, x: number): void {
  const W = state.width;
  const H = state.height;
  const { x: cx, y: cy } = c;
  const q = (2 * x) / c.rw - 1;
  const rx = c.ca + c.px * q || 1e-6;
  const ry = c.sa + c.py * q || 1e-6;
  let mx = Math.floor(cx);
  let my = Math.floor(cy);
  const ax = Math.abs(1 / rx);
  const ay = Math.abs(1 / ry);
  const qx = rx < 0 ? -1 : 1;
  const qy = ry < 0 ? -1 : 1;
  let sx = (rx < 0 ? cx - mx : mx + 1 - cx) * ax;
  let sy = (ry < 0 ? cy - my : my + 1 - cy) * ay;
  let side = 0;
  let tile = TILE_WALL;
  for (let i = 0; i < 40; i++) {
    if (sx < sy) {
      sx += ax;
      mx += qx;
      side = 0;
    } else {
      sy += ay;
      my += qy;
      side = 1;
    }
    tile = mx < 0 || my < 0 || mx >= W || my >= H ? TILE_WALL : state.tiles[my * W + mx];
    if (isBlockingTile(tile)) break;
  }
  const d = Math.max(0.05, side === 1 ? sy - ay : sx - ax);
  let u = side === 1 ? cx + d * rx : cy + d * ry;
  // 벽을 따라 잰 자리: 마주 보는 벽끼리 얼룩이 같지 않게 벽마다 어긋난다
  col.s = u + (side === 1 ? my * 7.31 + (ry < 0 ? 3.7 : 0) : mx * 5.17 + 53 + (rx < 0 ? 2.9 : 0));
  u -= Math.floor(u);
  col.d = d;
  col.u = u;
  col.tile = tile;
  // 벽면 바로 앞 칸의 횃불 빛
  col.L = fineAt(LM, cx + (d - 0.1) * rx, cy + (d - 0.1) * ry) * near * GAIN * Math.min(1, 0.5 + d * 0.18);
  col.l = lampWall(d) * (side === 1 ? 1 : 0.72) * GAIN;
  // 두 벽이 만나는 안쪽 구석은 어둡다
  const ox = side === 0 ? mx - qx : mx;
  const oy = side === 1 ? my - qy : my;
  const e0 = side === 1 ? isBlockingTile(state.tiles[oy * W + ox - 1]) : isBlockingTile(state.tiles[(oy - 1) * W + ox]);
  const e1 = side === 1 ? isBlockingTile(state.tiles[oy * W + ox + 1]) : isBlockingTile(state.tiles[(oy + 1) * W + ox]);
  const cq = Math.max(e0 ? 1 - u / 0.26 : 0, e1 ? 1 - (1 - u) / 0.26 : 0, 0);
  col.cs = 1 - 0.42 * cq * cq;
  const w = 2 / c.rw;
  col.du = side === 1 ? (d * w * (c.px * ry - rx * c.py)) / ry : (d * w * (c.py * rx - ry * c.px)) / rx;
}

let cols = new Float32Array(8);
/** 그래픽 칩으로 그린다: 세로줄 셈만 여기서 하고 나머지는 fpsGl.ts */
function castGl(state: GameState, now: number, rw: number, w: number, h: number): Cam | null {
  const rh = Math.max(120, Math.round((rw * h) / w));
  if (zbuf.length !== rw) zbuf = new Float32Array(rw);
  if (cols.length !== rw * 8) cols = new Float32Array(rw * 8);
  markWalls(state);
  const c = camOf(rw, rh);
  const LM = torchLightFine(state);
  const near = state.dungeonTheme === 'castle' ? 0.75 : 1;
  for (let x = 0; x < rw; x++) {
    castColumn(state, c, LM, near, x + 0.5);
    zbuf[x] = col.d;
    const i = x * 4;
    const j = (rw + x) * 4;
    cols[i] = col.d;
    cols[i + 1] = col.u;
    cols[i + 2] = col.tile === TILE_DOOR ? 1 : col.tile === TILE_CRACK ? 2 : 0;
    cols[i + 3] = col.l;
    cols[j] = col.L;
    cols[j + 1] = col.cs;
    cols[j + 2] = col.du;
    cols[j + 3] = col.s;
  }
  const out = glDraw({
    ...c, W: state.width, H: state.height, gain: GAIN, pulse: 0.32 + (soft ? 0 : 0.07) * Math.sin(now / 330), now, hot: spikesUp(state) || spikesNext(state),
    flags, ground: state.ground, walls, light: LM, cols, fine: glScale > 0.6,
  });
  if (out === null) return null;
  surf = out;
  return c;
}

function castRays(state: GameState, now: number, w: number, h: number): Cam | null {
  const began = performance.now();
  const rw = bufWidth();
  const rh = Math.max(120, Math.round((rw * h) / w));
  if (buf === null) {
    buf = document.createElement('canvas');
    bctx = buf.getContext('2d');
  }
  if (bctx === null) return null;
  if (image === null || buf.width !== rw || buf.height !== rh) {
    buf.width = rw;
    buf.height = rh;
    image = bctx.createImageData(rw, rh);
  }
  if (zbuf.length !== rw) zbuf = new Float32Array(rw);
  markWalls(state);
  const D = image.data;
  const T = themeOf(state);
  const W = state.width;
  const H = state.height;
  const cam = camOf(rw, rh);
  const { ca, sa, px, py, x: cx, y: cy, hor, ph } = cam;
  // 밝기는 흔들지 않는다 (화면 전체가 깜빡여 보인다). 빨간 칸만 천천히 숨 쉰다
  const pulse = 0.32 + (soft ? 0 : 0.07) * Math.sin(now / 330);
  const LM = torchLight(state);
  const LF = torchLightFine(state);
  const STEP = 8;
  const G = state.ground;
  const up = spikesUp(state);
  const soon = spikesNext(state);
  // 성은 벽돌이 밝아서 불빛을 덜 받는다
  const near = state.dungeonTheme === 'castle' ? 0.75 : 1;
  const mood = MOODS[state.dungeonTheme ?? 'dungeon'];
  const { amb, fire, fog } = mood;
  for (let y = 0; y < rh; y++) {
    const dy = y - hor;
    const floor = dy > 0;
    const d = (ph * 0.5) / Math.max(0.5, Math.abs(dy));
    const l = lampFloor(d);
    const k = (floor ? l * 1.3 : l * 0.62) * GAIN;
    const lk = (floor ? 1.05 : 0.6) * GAIN;
    const see = clearAt(mood, d);
    let wx = cx + (ca - px) * d;
    let wy = cy + (sa - py) * d;
    const sx = (px * 2 * d) / rw;
    const sy = (py * 2 * d) / rw;
    const lv = mipOf(Math.max((TEX * 2 * FOV * d) / rw, ((TEX * d) / Math.max(1, Math.abs(dy))) * 0.6));
    const n = TEX >> lv;
    const fl0 = T.floor[0][lv];
    const fl1 = T.floor[1][lv];
    const fl2 = T.floor[2][lv];
    const top = T.top[lv];
    let o = y * rw * 4;
    let L = lightAtPos(LM, W, H, wx, wy) * lk;
    let dL = 0;
    for (let x = 0; x < rw; x++, wx += sx, wy += sy, o += 4, L += dL) {
      if (x % STEP === 0) dL = (lightAtPos(LM, W, H, wx + sx * STEP, wy + sy * STEP) * lk - L) / STEP;
      const ix = Math.floor(wx);
      const iy = Math.floor(wy);
      const fx = wx - ix;
      const fy = wy - iy;
      const mod = (((ix * 73856093) ^ (iy * 19349663)) >>> 0) % 20;
      const t = floor ? (mod < 12 ? fl0 : mod < 17 ? fl1 : fl2) : top;
      const u = (((fy * n) | 0) * n + ((fx * n) | 0)) << 2;
      let r = t[u] * (k * 0.97 * amb[0] + L * 1.15 * fire[0]);
      let g = t[u + 1] * (k * 0.97 * amb[1] + L * 1.15 * fire[1]);
      let b = t[u + 2] * (k * 0.97 * amb[2] + L * 1.15 * fire[2]);
      const near8 = ix >= 0 && iy >= 0 && ix < W && iy < H ? walls[iy * W + ix] : 0;
      if (near8 !== 0 && d < 7) {
        const q = cornerShade(near8, fx, fy);
        r *= q;
        g *= q;
        b *= q;
      }
      r = r * see + (fog[0] + fire[0] * L * 15) * (1 - see);
      g = g * see + (fog[1] + fire[1] * L * 15) * (1 - see);
      b = b * see + (fog[2] + fire[2] * L * 15) * (1 - see);
      if (floor && ix >= 0 && iy >= 0 && ix < W && iy < H) {
        const gv = G === undefined ? 0 : G[iy * W + ix];
        if (gv === G_PIT) {
          // 구덩이: 이웃 칸이 구덩이가 아니면 무너진 가장자리가 보인다
          const i = iy * W + ix;
          const rim = Math.min(G![i - 1] === G_PIT ? 1 : fx, G![i + 1] === G_PIT ? 1 : 1 - fx, G![i - W] === G_PIT ? 1 : fy, G![i + W] === G_PIT ? 1 : 1 - fy) + 0.025 * Math.sin(fx * 31 + fy * 27);
          const q = rim < 0.09 ? 0.75 : rim < 0.2 ? 0.28 * (1 - (rim - 0.09) / 0.11) : 0;
          r = r * q + 3;
          g = g * q + 2;
          b = b * q + 4;
        } else if (gv === G_OIL) {
          const s = Math.sin(wx * 5.1 + Math.sin(wy * 3.7) * 1.6);
          r = r * 0.36 + 10 + s * 7;
          g = g * 0.32 + 7 + s * 5;
          b = b * 0.3 + 6 + s * 3;
        } else if (gv === G_SPIKE) {
          // 구멍 뚫린 철판. 솟기 직전에는 구멍이 붉게 달아오른다
          const hx = fx * 3 - Math.floor(fx * 3) - 0.5;
          const hy = fy * 3 - Math.floor(fy * 3) - 0.5;
          const q = hx * hx + hy * hy;
          const line = fx < 0.04 || fx > 0.96 || fy < 0.04 || fy > 0.96;
          const m = (r + g + b) * 0.24;
          r = m;
          g = m * 0.98;
          b = m * 1.06;
          if (q < 0.045 || line) {
            r *= 0.2;
            g *= 0.2;
            b *= 0.2;
            if ((soon || up) && !line) r += 150;
          }
        }
        const f = flags[iy * W + ix];
        if (f !== 0) {
          const edge = fx < 0.05 || fx > 0.95 || fy < 0.05 || fy > 0.95;
          let a = 0;
          let cr = 0;
          let cg = 0;
          let cb = 0;
          if (f === 1) {
            a = edge ? 0.92 : pulse;
            cr = 255; cg = 52; cb = 30;
          } else if (f === 2) {
            a = edge ? 0.9 : pulse * 0.85;
            cr = 255; cg = 150; cb = 30;
          } else if (f === 3) {
            const ax = Math.abs(fx - 0.5);
            const ay = Math.abs(fy - 0.5);
            const ring = Math.max(ax, ay);
            a = ax < 0.015 || ay < 0.015 || Math.abs(ax - ay) < 0.015 || Math.abs(ring - 0.22) < 0.012 || Math.abs(ring - 0.4) < 0.012 ? 0.75 : 0.06;
            cr = cg = 220; cb = 230;
          } else if (f === 4) {
            a = 0.36 + 0.08 * Math.sin(now / 480 + ix + iy);
            cr = 255; cg = 96; cb = 24;
          } else if (f === 5) {
            a = edge ? 0.7 : 0.35;
            cr = 170; cg = 110; cb = 60;
          } else if (f === 6) {
            a = 0.42;
            cr = 120; cg = 26; cb = 110;
          } else if (f === 7) {
            a = edge ? 0.75 : 0.12;
            cr = 255; cg = 214; cb = 90;
          } else if (f === 9) {
            // 내 스킬이 맞는 칸
            a = edge ? 0.95 : 0.34;
            cr = 90; cg = 214; cb = 255;
          } else if (f === 10) {
            // 내가 내려설 칸
            const q = (fx - 0.5) * (fx - 0.5) + (fy - 0.5) * (fy - 0.5);
            a = edge ? 0.95 : q > 0.07 && q < 0.11 ? 0.95 : 0.3;
            cr = 130; cg = 255; cb = 150;
          } else if (f === 11) {
            a = edge ? 0.55 : 0.08;
            cr = 150; cg = 170; cb = 190;
          } else if (f === 12) {
            // 가장자리가 울퉁불퉁한 웅덩이에 빛이 어린다
            const ax = fx - 0.5;
            const ay = fy - 0.5;
            const q = Math.sqrt(ax * ax + ay * ay) + 0.045 * Math.sin(Math.atan2(ay, ax) * 5 + ix * 3 + iy) + 0.02 * Math.sin(Math.atan2(ay, ax) * 11);
            const shine = Math.sin(wx * 9 + Math.sin(wy * 6 + now / 900) * 1.5) > 0.86 ? 60 : 0;
            a = q < 0.4 ? 0.9 : q < 0.44 ? 0.6 : 0;
            cr = 122 + shine; cg = 6 + shine * 0.4; cb = 16 + shine * 0.4;
          } else if (f === 13) {
            // 숨을 수 있는 칸
            a = edge ? 0.85 : 0.2;
            cr = 110; cg = 240; cb = 190;
          } else if (f === 14) {
            // 밀려날 칸
            const q = (fx - 0.5) * (fx - 0.5) + (fy - 0.5) * (fy - 0.5);
            a = edge ? 0.9 : q > 0.05 && q < 0.085 ? 0.9 : 0.16;
            cr = 255; cg = 176; cb = 60;
          } else if (f === 15) {
            // 독 웅덩이
            const ax = fx - 0.5;
            const ay = fy - 0.5;
            const q = Math.sqrt(ax * ax + ay * ay) + 0.05 * Math.sin(Math.atan2(ay, ax) * 4 + ix * 2 + iy * 3);
            const bub = Math.sin(wx * 11 + now / 700) * Math.sin(wy * 13 - now / 900) > 0.8 ? 70 : 0;
            a = q < 0.42 ? 0.8 : q < 0.46 ? 0.5 : 0;
            cr = 58 + bub; cg = 112 + bub; cb = 22 + bub * 0.4;
          } else if (f === 16) {
            // 나를 따라다니는 표식
            const q = (fx - 0.5) * (fx - 0.5) + (fy - 0.5) * (fy - 0.5);
            a = edge || (q > 0.1 && q < 0.13) ? 0.9 : 0.2;
            cr = 190; cg = 90; cb = 255;
          } else {
            const q = (fx - 0.5) * (fx - 0.5) + (fy - 0.5) * (fy - 0.5);
            a = q < 0.012 ? 0.85 : 0;
            cr = 255; cg = 226; cb = 150;
          }
          r += (cr - r) * a;
          g += (cg - g) * a;
          b += (cb - b) * a;
        }
      }
      D[o] = r;
      D[o + 1] = g;
      D[o + 2] = b;
      D[o + 3] = 255;
    }
  }
  for (let x = 0; x < rw; x++) {
    castColumn(state, cam, LF, near, x);
    const { d, u, tile, l, L, cs } = col;
    zbuf[x] = d;
    const hh = ph / d;
    const y0 = hor - hh / 2;
    const lv = mipOf(TEX / hh);
    const n = TEX >> lv;
    const t = (tile === TILE_DOOR ? T.door : T.wall)[lv];
    const tu = (u * n) | 0;
    const crack = tile === TILE_CRACK;
    const see = clearAt(mood, d);
    const dim = l * 1.22 * cs * see;
    const warm = 1.45 * cs * see;
    const inv = L > 0.001 ? 1 / L : 0;
    for (let y = Math.max(0, Math.ceil(y0)); y < Math.min(rh, y0 + hh); y++) {
      const o = (y * rw + x) * 4;
      const vq = (y - y0) / hh;
      const v = (((vq * n) | 0) * n + tu) << 2;
      // 천장과 바닥에 닿는 곳의 그늘
      const af = vq > 0.8 ? (vq - 0.8) / 0.2 : vq < 0.16 ? (0.16 - vq) / 0.2 : 0;
      let m = 1 - 0.46 * af * af;
      // 불꽃 높이에서 위아래로 둥글게 번진다 (fpsGl.ts와 같다)
      const up = vq - 0.42;
      const Lq = inv === 0 ? 0 : 1 / (inv + 2.9 * up * up);
      if (crack) {
        // 벽을 가르는 금: 위에서 아래로 꺾이며 내려온다
        const q = (y - y0) / hh;
        const zig = 0.5 + 0.13 * Math.sin(q * 9.4) + 0.06 * Math.sin(q * 27 + 1);
        const wide = 0.018 + 0.03 * Math.abs(Math.sin(q * 5));
        const side = q > 0.35 && q < 0.8 ? Math.abs(u - (zig + (q - 0.35) * 0.55)) : 1;
        const left = q > 0.2 && q < 0.6 ? Math.abs(u - (zig - (q - 0.2) * 0.6)) : 1;
        m *= Math.abs(u - zig) < wide || side < 0.012 || left < 0.01 ? 0.08 : Math.abs(u - zig) < wide + 0.03 ? 0.7 : 1;
      }
      const haze = (1 - see) * (1 + Lq * 0.5);
      D[o] = t[v] * m * (amb[0] * dim + fire[0] * Lq * warm) + fog[0] * haze;
      D[o + 1] = t[v + 1] * m * (amb[1] * dim + fire[1] * Lq * warm) + fog[1] * haze;
      D[o + 2] = t[v + 2] * m * (amb[2] * dim + fire[2] * Lq * warm) + fog[2] * haze;
    }
  }
  bctx.putImageData(image, 0, 0);
  tuneRes(performance.now() - began);
  surf = buf;
  return cam;
}

// ---- 세워 그리기 ---------------------------------------------------------------

/** 지도 좌표 → 화면 (z: 앞쪽 거리, x: 가운데 기준 픽셀) */
function project(c: Cam, x: number, y: number, near = 0.22): { x: number; z: number; foot: number; unit: number } | null {
  const dx = x - c.x;
  const dy = y - c.y;
  const det = c.px * c.sa - c.ca * c.py;
  const tx = (c.sa * dx - c.ca * dy) / det;
  const z = (-c.py * dx + c.px * dy) / det;
  if (z < near) return null;
  const S = sw / c.rw;
  return { x: (sw / 2) * (1 + tx / z), z, foot: (c.hor + (c.ph / z) * 0.47) * S, unit: (c.ph / z) * S };
}

/** 벽에 가려지지 않은 세로 띠만 그린다 */
function occluded(ctx: CanvasRenderingContext2D, c: Cam, x0: number, x1: number, z: number, draw: () => void): boolean {
  const S = sw / c.rw;
  const a = Math.max(0, Math.floor(x0 / S));
  const b = Math.min(c.rw, Math.ceil(x1 / S));
  let run = -1;
  let any = false;
  for (let i = a; i <= b; i++) {
    const open = i < b && zbuf[i] > z;
    if (open && run < 0) run = i;
    if (!open && run >= 0) {
      any = true;
      ctx.save();
      ctx.beginPath();
      ctx.rect(run * S, -sh, (i - run) * S, sh * 3);
      ctx.clip();
      draw();
      ctx.restore();
      run = -1;
    }
  }
  return any;
}

const lightAt = (z: number): number => cl(lampBody(z) * GAIN);
/** 아직 나를 모르는(또는 다치지 않은) 적이 어둠 속 세 칸 밖에 있다: 이름표와 작은 지도에 나오지 않는다 (v9.8) */
function hidden(state: GameState, m: Monster): boolean {
  if (state.duel !== undefined || state.training === true || state.lesson === true || m.hp < m.maxHp || m.boss !== undefined) return false;
  if (Math.max(Math.abs(m.x - state.hero.x), Math.abs(m.y - state.hero.y)) <= (mastKey(state.hero, 'exLamp') ? 4 : 3)) return false;
  return lightAtPos(torchLight(state), state.width, state.height, m.x + 0.5, m.y + 0.5) < 0.3;
}

/** 작은 몬스터 · 큰 몬스터 */
const SIZE: Partial<Record<string, number>> = { rat: 0.56, slime: 0.66, spider: 0.66, goblin: 0.78, hellImp: 0.78, mimic: 0.7, graveHound: 0.7, emberWisp: 0.66, boneCaller: 0.9, tunnelWorm: 0.72, hollowArmor: 1, bloodBat: 0.6, ashHusk: 0.9, doomRinger: 0.96, chainWarden: 1.02, skeletonArcher: 0.88, orc: 0.96, magmaGolem: 1.0, stalker: 1.04 };
/** 정예 특성마다 발밑 고리와 이름 색 */
const TRAIT_COLOR: Readonly<Record<TraitId, string>> = { chief: '#ffd24a', swift: '#7fe0ff', spite: '#ff9a4a', blood: '#ff6a80' };

function sizeOf(state: GameState, m: Monster): number {
  const def = defOf(state, m);
  return (SIZE[m.kind] ?? (def.boss === true ? 1.12 : def.named !== undefined ? 1.04 : 0.88)) * (m.echo === true && roleOf(m.kind) === 'split' ? 0.68 : 1);
}

/** 땅속으로 들어간 자리의 흙더미 */
function drawMound(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, now: number): void {
  const g = ctx.createLinearGradient(0, y - h * 0.2, 0, y);
  g.addColorStop(0, '#7a5a3a');
  g.addColorStop(1, '#2e2014');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - h * 0.36, y);
  ctx.quadraticCurveTo(x - h * 0.24, y - h * 0.16, x - h * 0.08, y - h * 0.18);
  ctx.quadraticCurveTo(x + h * 0.02, y - h * (0.24 + 0.012 * Math.sin(now / 160)), x + h * 0.12, y - h * 0.16);
  ctx.quadraticCurveTo(x + h * 0.28, y - h * 0.12, x + h * 0.36, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8f6e4a';
  for (const [dx, dy, r] of [[-0.2, 0.05, 0.03], [0.06, 0.13, 0.035], [0.22, 0.04, 0.026], [-0.06, 0.07, 0.022]]) {
    ctx.beginPath();
    ctx.ellipse(x + h * dx, y - h * dy, h * r, h * r * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** 반격 자세: 발밑에서 몸을 감싸는 금빛 고리 */
function drawStance(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, now: number): void {
  ctx.save();
  ctx.strokeStyle = '#ffd24a';
  for (const k of [0, 1]) {
    ctx.globalAlpha = 0.75 - k * 0.35;
    ctx.lineWidth = Math.max(2, h * (0.014 - k * 0.004));
    ctx.beginPath();
    ctx.ellipse(x, y - h * (0.02 + k * 0.42), h * (0.36 + 0.01 * Math.sin(now / 420 + k)), h * 0.075, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** 밀어붙이는 동안 얼마나 나아갔나 (0~1) */
const rushAt = (r: { t0: number; t1: number }): number => cl((ft - r.t0) / (r.t1 - r.t0)) ** 1.5;
/** 코앞의 휘청이는 보스를 지금 걷어차면 어디로 밀어붙이나 */
function rushHint(state: GameState, m: Monster): string {
  if (!isRealBoss(m) || (state.turn?.kickCd ?? 0) > 0) return '';
  const K = kickPath(state);
  if (K === null || K.foe !== m) return '';
  return K.path.end === undefined || K.path.end === 'mate' ? ' · 차면 밀어붙이기' : ` · 차면 ${PUSH_TO[K.path.end]} 밀어붙이기`;
}

/** 쓰러지는 데 걸리는 시간 (쓰러진 그림이 있으면 잠시 누워 있다) */
const lifeOf = (m: Monster): number => (m.kind !== 'rival' && hasView(m.kind, 'dead') ? 1500 : 520);
const norm = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** 이 몬스터의 몸이 향할 쪽: 모르는 동안은 보던 쪽, 달아나거나 옮겨 갈 때는 가는 쪽, 싸울 때는 노리는 상대 쪽 */
function aimYaw(state: GameState, m: Monster, e: Ent): number {
  const me = Math.atan2(view.y - e.y, view.x - e.x);
  if (state.duel !== undefined || e.dead > 0) return me;
  const along = (d: Dir): number => Math.atan2(DIR_VEC[d][1], DIR_VEC[d][0]);
  if (!m.active && m.mood !== undefined) return along(m.look ?? 'down');
  const mx = m.x + 0.5 - e.x;
  const my = m.y + 0.5 - e.y;
  const going = Math.hypot(mx, my) > 0.12;
  if (m.flee !== undefined) return going ? Math.atan2(my, mx) : Math.atan2(m.flee.y - m.y, m.flee.x - m.x);
  const who = state.turn?.winds.find((w) => w.monsterId === m.id)?.who;
  if (who !== undefined && who !== state.me) {
    const p = (state.squad?.[who] ?? null) !== null ? state.squad![who].hero : null;
    const pal = p ?? mateViews(state)[0];
    if (pal !== undefined) return Math.atan2(pal.y + 0.5 - e.y, pal.x + 0.5 - e.x);
  }
  if (shieldUp(state, m) && m.face !== undefined) return along(m.face);
  if (going && (m.regroup > 0 || Math.hypot(view.x - e.x, view.y - e.y) > 1.7)) return Math.atan2(my, mx);
  return m.regroup > 0 && !Number.isNaN(e.yaw) ? e.yaw : me;
}

function drawMonster(ctx: CanvasRenderingContext2D, c: Cam, state: GameState, m: Monster, e: Ent, now: number, sel: boolean): void {
  const p = project(c, e.x, e.y);
  if (p === null) return;
  const def = defOf(state, m);
  // 투기장의 상대는 모험가의 모습으로 (전용 그림이 없으면 임시 모습)
  const rival = m.kind === 'rival' && state.duel !== undefined ? allyImage(state.duel.foe.cls, 'front') : null;
  const front = rival ?? monsterImage(m.kind);
  const name = rival !== null ? `duel_${'naturalWidth' in rival ? 'f' : 'd'}_${state.duel?.foe.cls ?? ''}` : m.kind;
  const slim = rival !== null ? ('naturalWidth' in rival ? rival.naturalWidth / rival.naturalHeight : ALLY_W / ALLY_H) : 1;
  const lying = e.dead > 0 && lifeOf(m) > 600;
  const die = e.dead > 0 ? cl(e.dead / lifeOf(m)) : 0;
  const winding = state.turn?.winds.some((w) => w.monsterId === m.id) === true;
  // 막기 패턴 중에는 공격과 함께 몸을 젖혔다가 덮친다
  const pose = guardPose(now);
  const po = pose !== null && pose.foe === m.id ? pose : null;
  const back = Math.sin(Math.PI * Math.min(1, e.kb));
  const lean = Math.sin(Math.PI * e.lunge);
  const z = Math.max(0.45, p.z + back * 0.32 - lean * 0.42 + (po === null ? 0 : po.wind * 0.14 - po.strike * Math.min(0.55, p.z * 0.3) * (po.res === 2 ? 0.4 : 1)));
  const unit = (p.unit * p.z) / z;
  const hh = unit * sizeOf(state, m);
  const S = sw / c.rw;
  const gy = (c.hor + ((c.ph / z) * 0.47)) * S;
  const X = sw / 2 + ((p.x - sw / 2) * p.z) / z + hh * (e.dir * back * 0.05 + (e.move === 'swipe' ? e.dir * Math.cos(Math.PI * e.lunge) * lean * 0.12 : 0) + (po === null ? 0 : po.side * (po.wind * 0.1 - po.strike * 0.06)));
  const down = m.groggy > 0 || m.stun > 0;
  const bob = 1 + 0.012 * Math.sin(now / 380 + m.id * 2) + (winding ? 0.02 * Math.sin(now / 150) : 0);
  const cutDie = die > 0 && (e.cut !== null || lying);
  // 몸이 향한 쪽 (화면 기준, 오른쪽이 양수)과 때리고 맞으며 비트는 정도
  const rel = norm(e.yaw - Math.atan2(c.y - e.y, c.x - e.x));
  const right = Math.cos(e.yaw) * Math.cos(view.a) + Math.sin(e.yaw) * Math.sin(view.a);
  const deg = Number.isNaN(rel) ? 0 : (Math.abs(rel) * 180 * (right < 0 ? -1 : 1)) / Math.PI;
  const strike = po !== null ? po.strike : e.lunge > 0.12 && e.lunge < 0.82 ? lean : 0;
  const twist = (po === null ? 0 : (po.side || 1) * (po.wind * 40 - po.strike * 34)) + (po === null && e.lunge > 0 ? e.dir * (e.lunge > 0.6 ? 34 : -30) * lean : 0) + e.dir * back * 26;
  const look = front === null ? null : monsterLook(rival === null ? m.kind : null, front, name, deg, twist, lying ? (e.dead < 170 ? 'hurt' : 'dead') : strike > 0.3 ? 'attack' : back > 0.35 ? 'hurt' : null);
  const img = look?.img ?? null;
  const tag = look?.tag ?? name;
  const slam = e.move === 'slam' ? lean : 0;
  const tall = hh * (look?.scale ?? 1) * bob * (cutDie ? 1 : 1 - die * 0.8) * (m.groggy > 0 ? 0.93 : 1) * (1 - back * 0.05 + (po === null ? 0 : po.wind * 0.05 - po.strike * 0.07) - slam * 0.06);
  const wide = hh * (look?.scale ?? 1) * (look?.squash ?? 1) * slim * (1 + back * 0.05 + slam * 0.05);
  const big0 = m.boss !== undefined && die === 0;
  const tier = def.named !== undefined ? '#ff8ad8' : m.trait !== undefined ? TRAIT_COLOR[m.trait] : m.tier === 'nightmare' ? '#ff4a3a' : m.tier === 'elite' ? '#ffd24a' : null;
  const seen = occluded(ctx, c, X - hh * 0.62, X + hh * 0.62, z, () => {
    ctx.globalAlpha = 1 - die * die;
    softShadow(ctx, X, gy, hh * 0.3, hh * 0.062, 0.78);
    if (tier !== null) {
      ctx.beginPath();
      ctx.ellipse(X, gy, hh * 0.26, hh * 0.055, 0, 0, Math.PI * 2);
      ctx.strokeStyle = tier;
      ctx.lineWidth = Math.max(1.5, hh * 0.012);
      ctx.stroke();
    }
    if (big0) drawBossAura(ctx, m, X, gy, hh, now, soft);
    if (die === 0 && isUnder(m)) return drawMound(ctx, X, gy, hh, now);
    if (die === 0 && inStance(m)) drawStance(ctx, X, gy, hh, now);
    ctx.translate(X, gy + (img === null || FLOATS.has(m.kind) ? 0 : tall * footPad(img)));
    ctx.rotate(back * 0.13 * e.dir + (e.move === 'swipe' ? lean * 0.16 * e.dir : 0) + (po === null ? 0 : po.side * (po.wind * 0.1 - po.strike * 0.16)) + (cutDie ? 0 : die * 0.5 * e.dir) + (m.groggy > 0 ? Math.sin(now / 260) * 0.05 : 0));
    if (img === null) {
      ctx.fillStyle = def.color;
      ctx.fillRect(-hh * 0.25, -tall, hh * 0.5, tall);
      return;
    }
    const body = (): void => {
      if (look?.flip === -1) ctx.scale(-1, 1);
      ctx.drawImage(img, -wide / 2, -tall, wide, tall);
      const tone = standInTint(m.kind);
      if (tone !== null) {
        ctx.globalAlpha = (1 - die * die) * 0.42;
        ctx.drawImage(silhouette(tag, img, tone), -wide / 2, -tall, wide, tall);
      }
      const mood = MOODS[state.dungeonTheme ?? 'dungeon'];
      const l = Math.min(1, lightAt(z) + lightAtPos(torchLight(state), state.width, state.height, e.x, e.y) * 0.7) * (0.35 + 0.65 * clearAt(mood, z));
      if (l < 0.97) {
        ctx.globalAlpha = (1 - die * die) * (1 - l);
        ctx.drawImage(silhouette(tag, img, mood.shade), -wide / 2, -tall, wide, tall);
        // 어둠 속에서는 나를 보는 눈만 빛난다 (앞모습일 때, 잠들지 않았을 때)
        const spun = tag === m.kind ? 0 : tag.startsWith(`${m.kind}|`) ? Number(tag.slice(m.kind.length + 1)) : NaN;
        if (Math.abs(spun) <= 45 && m.mood !== 'sleep' && m.groggy <= 0 && m.stun <= 0) {
          ctx.globalAlpha = 1 - die * die;
          drawEyes(ctx, m.kind, wide, tall, cl((0.82 - l) * 1.7), spun);
        }
      }
      const glow = e.flash > 0 ? e.flash * (soft ? 0.25 : 0.6) : winding ? 0.24 + (soft ? 0 : 0.06) * Math.sin(now / 260) : down ? 0.16 : 0;
      if (glow > 0) {
        ctx.globalAlpha = glow;
        ctx.drawImage(silhouette(tag, img, e.flash > 0 ? '#fff4e0' : winding ? '#ff3018' : '#ffd24a'), -wide / 2, -tall, wide, tall);
      }
      ctx.globalAlpha = 1 - die * die;
      if (look?.flip === -1) ctx.scale(-1, 1);
    };
    if (e.cut !== null && die > 0 && !lying) {
      // 베인 선을 따라 두 쪽이 미끄러진다
      const go = ease(die);
      for (const k of [-1, 1]) {
        ctx.save();
        ctx.translate(0, -tall * 0.48);
        ctx.rotate(e.cut);
        ctx.translate(k * hh * 0.07 * go, k * hh * 0.15 * go);
        ctx.rotate(k * 0.14 * go);
        ctx.beginPath();
        ctx.rect(-hh * 1.5, k < 0 ? -hh * 1.5 : 0, hh * 3, hh * 1.5);
        ctx.clip();
        ctx.rotate(-e.cut);
        ctx.translate(0, tall * 0.48 + (k < 0 ? 0.02 : 0.1) * hh * go * go);
        body();
        ctx.restore();
      }
    } else body();
    ctx.translate(0, -tall * 0.5);
    drawMarks(ctx, m.id, hh, 1 - die * die);
    torso.set(m.id, [X, gy - tall * 0.5]);
  });
  ctx.globalAlpha = 1;
  if (!seen || die > 0) return;
  rects.push({ id: m.id, r: { x: X - hh * 0.32, y: gy - hh, w: hh * 0.64, h: hh }, z });
  // 막는 동안에는 공격만 보이게 이름표를 치운다
  if (po !== null && po.res === -1) return;
  const calm = !m.active && m.mood !== undefined;
  // 어둠 속에 있으면 이름표가 자리를 일러 주지 않는다 (v9.8)
  if (hidden(state, m) && !sel && state.turn?.winds.some((q) => q.monsterId === m.id) !== true) return;
  if (state.duel !== undefined) return; // 투기장은 위쪽 판이 이름과 체력을 보여 준다
  if (!m.active && m.hp >= m.maxHp && !sel && !calm) return;
  // 이름 · 체력 · 상태 (화면 위로 넘치면 안쪽으로 당긴다)
  const big = def.boss === true;
  const bw = Math.max(46, Math.min(150, hh * 0.44));
  // 휴대폰: 왼쪽 위 내 상태판과 오른쪽 위 지도에 가리지 않는 자리로 당긴다
  const map = radarRect(sw, sh, isDrill(state));
  const LX = UI.touch || (X > map.x - bw / 2 - 12 && X < sw + hh * 0.2 && gy - hh - 16 < map.y + map.h) ? Math.max(bw / 2 + 8, Math.min(map.x - bw / 2 - 12, X)) : X;
  const size = Math.max(12, Math.min(19, hh * 0.06));
  // 위쪽 가운데에 체력 막대가 있는 보스는 글을 그 막대(방 전체 기술을 알릴 때는 그 줄까지) 아래로 내린다
  const barred = m.boss !== undefined && m.active && !isDrill(state);
  const under = barred ? (state.turn?.winds.some((q) => q.monsterId === m.id && q.ult === true) === true ? 112 : 88) + size * 1.25 + 4 : 0;
  const by = Math.max(under, UI.touch ? (LX - bw / 2 < 214 || isDrill(state) ? 132 : state.goal !== undefined ? 92 : 74) : 104, gy - hh - 16);
  if (!big && !calm) {
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.fillRect(LX - bw / 2 - 1, by - 1, bw + 2, 9);
    ctx.fillStyle = '#e0503a';
    ctx.fillRect(LX - bw / 2, by, (bw * Math.max(0, e.hp)) / m.maxHp, 7);
    if (e.ghost > e.hp) {
      ctx.fillStyle = '#ffe2b0';
      ctx.fillRect(LX - bw / 2 + (bw * Math.max(0, e.hp)) / m.maxHp, by, (bw * (e.ghost - Math.max(0, e.hp))) / m.maxHp, 7);
    } else if (foresee.has(m.id) && e.hp > 0) {
      // 지금 때리면 닳을 만큼. 쓰러뜨릴 수 있으면 막대 전체가 금빛이다
      const [lo, hi] = foresee.get(m.id) ?? [0, 0];
      const cut = Math.min(e.hp, hi);
      const kill = lo >= e.hp;
      ctx.fillStyle = kill ? '#ffd24a' : '#ffa07a';
      ctx.fillRect(LX - bw / 2 + (bw * (e.hp - cut)) / m.maxHp, by, Math.max(2, (bw * cut) / m.maxHp), 7);
const left = LX + bw / 2 + 70 > map.x && by < map.y + map.h;
      txt(ctx, kill ? '처치' : lo < hi ? `-${lo}~${hi}` : `-${hi}`, left ? LX - bw / 2 - 5 : LX + bw / 2 + 5, by + 4, Math.max(11, Math.min(14, hh * 0.05)), kill ? '#ffd24a' : '#ffc0a0', { bold: true, shadow: true, baseline: 'middle', align: left ? 'right' : 'left' });
    }
  }
  if (sel) {
    ctx.strokeStyle = '#ffe296';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(LX - bw / 2 - 3, by - 3, bw + 6, 13);
  }
  const wind = state.turn?.winds.find((w) => w.monsterId === m.id);
  let label = '';
  let color = '#ffffff';
  if (wind !== undefined) {
    // 파티: 누구를 노리는지
    const toPal = wind.who !== undefined && wind.who !== state.me;
    label = `! ${wind.name}${toPal ? ' → 동료' : ''}${wind.delay > 0 ? ` (${wind.delay + 1}턴)` : ''}`;
    if (wind.chant !== undefined) label += ' · 때려서 끊기';
    else if (wind.follow === true && !toPal) label += ' · 나를 따라온다';
    else if (m.shell === true) label += ' · 때려도 단단하다';
    color = toPal ? '#a8dcff' : wind.chant !== undefined ? '#ffd24a' : '#ffb090';
    const P = toPal ? null : shovePath(state, wind);
    if (P !== null) {
      const bad = P.end === 'pit' || P.end === 'fire' || P.end === 'barrel';
      label += ` · ${P.end === undefined ? '' : `${PUSH_TO[P.end]} `}밀려난다`;
      if (bad) color = '#ffd24a';
    }
  } else if ((m.doom ?? 0) > 0) {
    label = `종말까지 ${m.doom}턴 · 때려서 끊기`;
    color = '#ff9a7a';
  } else if (inStance(m)) {
    label = '반격 자세 · 치면 되받아친다';
    color = '#ffd24a';
  } else if (m.raise !== undefined) {
    label = '쓰러진 자를 부르는 중';
    color = '#d8c8ff';
  } else if (calm) {
    const see = m.mood !== 'sleep' && seesMe(state, m);
    label = m.mood === 'sleep' ? '잠듦 · 기습할 수 있다' : see ? '이쪽을 보고 있다' : '등을 돌렸다 · 기습할 수 있다';
    color = m.mood === 'sleep' ? '#a8c8ff' : see ? '#ffd24a' : '#8ff0a8';
  } else if (m.groggy > 0) {
    label = (finishable(m) ? '무력화! 공격하면 마무리' : `무력화 ${Math.ceil(m.groggy / TURN_TICKS)}턴`) + rushHint(state, m);
    color = '#ffd24a';
  } else if (m.stun > 0) {
    label = isRealBoss(m) ? `휘청임 ${Math.ceil(m.stun / TURN_TICKS)}턴${rushHint(state, m)}` : '기절';
    color = isRealBoss(m) ? '#fff2c8' : '#d0d0d0';
  } else if (isRealBoss(m) && pushable(m)) {
    label = `빈틈!${rushHint(state, m)}`;
    color = '#ffd24a';
  } else if (m.winded === true) {
    label = '숨 고르는 중 · 지금 때리자';
    color = '#8ff0a8';
  } else if (m.regroup > 0) {
    label = '나를 놓침';
    color = '#7fd8ff';
  } else if (m.flee !== undefined) {
    label = '달아난다!';
    color = '#8ff0a8';
  } else if (m.duck !== undefined && m.duck >= (state.turn?.n ?? 0) && state.hero.classId === 'ranger') {
    label = '웅크림 · 화살 피해 절반';
    color = '#9fd0ff';
  } else if (state.hero.classId === 'ranger' && Math.max(Math.abs(m.x - state.hero.x), Math.abs(m.y - state.hero.y)) >= FAR_SHOT && state.duel === undefined && wideShield(m, state.hero)) {
    label = '큰 방패 · 화살 피해 절반';
    color = '#9fd0ff';
  } else if ((m.rage ?? 0) > 0) {
    label = `격노 ${m.rage}턴 · 더 아프게 때린다`;
    color = '#ff8a5a';
  } else if ((m.veil ?? 0) > 0) {
    label = `장막 ${m.veil}턴 · 피해가 덜 들어간다`;
    color = '#b8a8e8';
  } else if (shieldUp(state, m)) {
    label = '방패 (정면 막음)';
    color = '#9fd0ff';
  } else if (m.mark !== undefined) {
    label = `${m.mark} · ${m.trait !== undefined ? `${TRAITS[m.trait].name} ` : ''}${def.name}`;
    color = '#7af0c0';
  } else if (!barred && z < (m.trait !== undefined ? 6.5 : 2.6)) {
    label = m.trait !== undefined ? `${TRAITS[m.trait].name} ${def.name}` : def.name;
    color = tier ?? '#e6d8b8';
  }
  if (label !== '') txt(ctx, label, LX, by - size * 0.75 - 2, size, color, { align: 'center', bold: true, shadow: true, baseline: 'middle' });
}

/** 함께 있는 동료: 보는 쪽에 따라 앞 · 뒤 · 옆모습 */
function drawAlly(ctx: CanvasRenderingContext2D, c: Cam, state: GameState, m: MateView, a: Pal, i: number, now: number): void {
  const p = project(c, a.x, a.y);
  if (p === null) return;
  const downed = m.phase === 'downed';
  const [fx, fy] = DIR_VEC[m.facing];
  const dx = c.x - a.x;
  const dy = c.y - a.y;
  const n = Math.max(0.001, Math.hypot(dx, dy));
  const toMe = (dx * fx + dy * fy) / n;
  const right = fx * Math.cos(view.a) + fy * Math.sin(view.a);
  const look: AllyView = downed ? 'down' : toMe > 0.6 ? 'front' : toMe < -0.6 ? 'back' : 'side';
  const flip = look === 'side' && right < 0 ? -1 : 1;
  const img = allyImage(m.classId, look);
  if (img === null) return;
  const kind = SWING[m.classId] ?? 'slash';
  const s = a.swing < 0 ? 0 : cl(a.swing / 420);
  const reach = a.swing < 0 ? 0 : Math.sin(Math.PI * Math.min(1, s * 1.25));
  const back = Math.sin(Math.PI * Math.min(1, a.kb));
  const z = Math.max(0.5, p.z + (look === 'back' ? reach * 0.22 : look === 'front' ? -reach * 0.22 : 0));
  const unit = (p.unit * p.z) / z;
  const S = sw / c.rw;
  const gy = (c.hor + (c.ph / z) * 0.47) * S;
  const hh = unit * 0.84;
  const file = 'naturalWidth' in img;
  // 전용 그림은 그림의 비율대로. 누운 모습은 가로로 긴 그림이다
  const tall = file && downed ? hh * 0.5 : hh;
  const ww = file ? (tall * img.naturalWidth) / img.naturalHeight : (hh * ALLY_W) / ALLY_H;
  const X = sw / 2 + ((p.x - sw / 2) * p.z) / z + (look === 'side' ? flip * reach * hh * 0.14 : 0) - flip * back * hh * 0.05;
  const moving = Math.min(1, Math.hypot(m.x + 0.5 - a.x, m.y + 0.5 - a.y) * 2);
  const bob = moving * Math.abs(Math.sin(now / 95)) * hh * 0.025 + Math.sin(now / 620 + i) * hh * 0.004;
  // 눈앞을 가로막으면 조금 비쳐 보인다
  const thin = !downed && p.z < 1.8 && Math.abs(p.x - sw / 2) < p.unit * 0.42 && state.monsters.some((q) => q.alive && q.active && isVisible(state, q.x, q.y)) ? 0.72 : 1;
  const key = `ally_${file ? 'f' : 'd'}_${m.classId}_${look}`;
  const seen = occluded(ctx, c, X - hh * 0.62, X + hh * 0.62, z, () => {
    ctx.globalAlpha = thin;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(X, gy, hh * (downed ? 0.4 : 0.22), hh * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(X, gy - (downed ? 0 : bob));
    ctx.scale(flip, 1);
    ctx.rotate(reach * 0.1 - back * 0.12);
    ctx.drawImage(img, -ww / 2, -tall, ww, tall);
    const l = Math.min(1, lightAt(z) + lightAtPos(torchLight(state), state.width, state.height, a.x, a.y) * 0.7);
    if (l < 0.97) {
      ctx.globalAlpha = (1 - l) * thin;
      ctx.drawImage(silhouette(key, img, '#0a0705'), -ww / 2, -tall, ww, tall);
    }
    if (a.flash > 0) {
      ctx.globalAlpha = a.flash * (soft ? 0.2 : 0.5);
      ctx.drawImage(silhouette(key, img, '#ff5a40'), -ww / 2, -tall, ww, tall);
    }
    ctx.globalAlpha = 1;
    if (a.swing >= 0 && s < 0.75 && (kind === 'slash' || kind === 'chop')) {
      // 휘두른 자국: 몸 앞쪽에 한 번 스치는 호
      const k = cl(s / 0.5);
      ctx.globalAlpha = (1 - cl((s - 0.35) / 0.4)) * 0.85;
      ctx.strokeStyle = '#e8f4ff';
      ctx.lineCap = 'round';
      // 동료도 칠 때마다 다르게 벤다: 오른쪽 · 왼쪽 · 올려 베기 · 내려찍기
      const [from, span] = (kind === 'chop' ? [[-2.4, 2.6], [-0.7, -2.6], [-2.4, 2.6], [-2.9, 3.4]] : [[-2.2, 2.8], [0.9, -2.8], [1.3, -2.4], [-2.6, 3.1]])[a.acts % 4];
      for (const [w, o] of [[0.05, 0.35], [0.018, 1]] as const) {
        ctx.globalAlpha *= o;
        ctx.lineWidth = Math.max(1.5, hh * w);
        ctx.beginPath();
        ctx.arc(hh * 0.08, -hh * 0.52, hh * 0.44, from + span * Math.max(0, k - 0.6), from + span * k, span < 0);
        ctx.stroke();
      }
    } else if (a.swing >= 0 && s < 0.6 && (kind === 'cast' || kind === 'shot')) {
      const r = hh * 0.2 * (1 - s);
      const g = ctx.createRadialGradient(ww * 0.22, -hh * 0.6, 1, ww * 0.22, -hh * 0.6, r);
      g.addColorStop(0, kind === 'cast' ? 'rgba(190,226,255,0.9)' : 'rgba(255,236,190,0.7)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(ww * 0.22 - r, -hh * 0.6 - r, r * 2, r * 2);
    }
  });
  ctx.globalAlpha = 1;
  if (!seen) return;
  rects.push({ id: PAL_ID - i, r: { x: X - hh * 0.3, y: gy - hh, w: hh * 0.6, h: hh }, z });
  if (guardPose(now) !== null) return;
  const bw = Math.max(44, Math.min(130, hh * 0.4));
  const by = Math.max(UI.touch ? 74 : 104, gy - hh * (downed ? 0.52 : 1) - 12);
  if (!downed) {
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(X - bw / 2 - 1, by - 1, bw + 2, 7);
    ctx.fillStyle = a.hp / Math.max(1, m.maxHp) > 0.3 ? '#5fbf5a' : '#e0503a';
    ctx.fillRect(X - bw / 2, by, (bw * Math.max(0, a.hp)) / Math.max(1, m.maxHp), 5);
  }
  const size = Math.max(12, Math.min(17, hh * 0.055));
  txt(ctx, downed ? `${m.name} · 쓰러짐 ${m.downTicks}턴` : m.guard && m.acted ? `${m.name} · 막기` : m.name, X, by - size * 0.75 - 2, size, downed ? '#ffb09a' : '#a8e0ff', { align: 'center', bold: true, shadow: true, baseline: 'middle' });
}

/** 물건 · 상자 · 탈출구처럼 바닥에 서 있는 그림 */
/** 이번 장면의 횃불 빛과 분위기 (물건을 그릴 때 본다) */
const sceneLight: { map: Float32Array; w: number; h: number; mood: Mood } = { map: new Float32Array(1), w: 1, h: 1, mood: MOODS.dungeon };
function drawThing(ctx: CanvasRenderingContext2D, c: Cam, x: number, y: number, size: number, img: CanvasImageSource | null, o: { alpha?: number; glow?: string; label?: string; labelColor?: string; spin?: number; lift?: number; now: number }): void {
  const p = project(c, x + 0.5, y + 0.5);
  if (p === null) return;
  const s = p.unit * size;
  const gy = p.foot - (o.lift ?? 0) * p.unit;
  const seen = occluded(ctx, c, p.x - s * 0.7, p.x + s * 0.7, p.z, () => {
    if (o.glow !== undefined) {
      const g = ctx.createRadialGradient(p.x, gy - s * 0.4, 1, p.x, gy - s * 0.4, s * 0.8);
      g.addColorStop(0, o.glow);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.5 + 0.06 * Math.sin(o.now / 520);
      ctx.fillStyle = g;
      ctx.fillRect(p.x - s, gy - s * 1.3, s * 2, s * 1.8);
    }
    const a = o.alpha ?? 1;
    // 물건은 비치지 않고, 어두운 곳에서는 어둡게 보인다
    const lit = cl(0.06 + 0.9 * lightAt(p.z) + lightAtPos(sceneLight.map, sceneLight.w, sceneLight.h, x + 0.5, y + 0.5) * 0.6) * (0.4 + 0.6 * clearAt(sceneLight.mood, p.z));
    if (o.spin === undefined) {
      ctx.globalAlpha = a;
      softShadow(ctx, p.x, gy - s * 0.03, s * 0.42, s * 0.085, 0.7);
    }
    ctx.globalAlpha = a;
    if (img !== null) {
      ctx.translate(p.x, gy - s / 2 + (o.spin === undefined && img instanceof HTMLImageElement ? s * footPad(img) : 0));
      if (o.spin !== undefined) ctx.rotate(o.spin);
      ctx.drawImage(img, -s / 2, -s / 2, s, s);
      if (lit < 0.97 && img instanceof HTMLImageElement) {
        ctx.globalAlpha = a * (1 - lit);
        ctx.drawImage(silhouette(img.src, img, sceneLight.mood.shade), -s / 2, -s / 2, s, s);
      }
    }
  });
  ctx.globalAlpha = 1;
  if (seen && o.label !== undefined && p.z < 4.2) txt(ctx, o.label, p.x, gy - s * 1.08 - 6, Math.max(11, Math.min(15, p.unit * 0.06)), o.labelColor ?? '#ffe9a8', { align: 'center', bold: true, shadow: true, baseline: 'middle' });
}

// ---- 손에 든 무기와 방패 ----------------------------------------------------------

let holdX = 0;
let holdY = 0;
/** 손에 든 큰 그림이 있으면 그것을, 없거나 아직 받는 중이면 아이템 그림을 쓴다 (비율과 놓인 자리는 같다) */
function heldImage(id: WeaponId): HTMLImageElement | null {
  const icon = itemIconKey(id);
  return (icon === null ? null : propImage(`held/${icon}.webp`)) ?? lookupItemImage(id);
}

function drawHands(ctx: CanvasRenderingContext2D, state: GameState, now: number, walk: number): void {
  const h = state.hero;
  const w = sw;
  const H = sh;
  const id = h.weapons[h.weaponIdx];
  const shieldId = h.weapons.find((x) => WEAPONS[x].guardPct > 0 && WEAPONS[x].dmgType !== 'magic');
  const sway = Math.sin(now / 520) * H * 0.006 + Math.sin(walk * Math.PI) * H * 0.035;
  // 막은 쪽으로 방패(무기)를 내민다
  const pd = patternDir(now);
  holdX += ((pd === 0 ? -0.13 : pd === 2 ? 0.13 : 0) - holdX) * 0.35;
  holdY += ((pd === 1 ? -0.13 : pd === 3 ? 0.05 : 0) - holdY) * 0.35;
  const pushX = holdX;
  const pushY = holdY;
  const holdingShield = id === shieldId;
  // 손과 무기를 한 장에 그린 그림: 든 것과 바꿔 들 것만 받아 둔다
  warmArms(h);
  // 상자를 여는 동안에는 두 손을 쓴다: 든 것을 내린다
  const free = act?.kind === 'chest' ? ease(cl(Math.min(act.t / 130, (ACT_MS.chest - act.t) / 60))) : 0;
  const shieldKey = shieldId === undefined ? null : itemIconKey(shieldId);
  const jabT = swing?.mv === 'bash' ? (swing.t <= swing.hit ? (swing.t / swing.hit) * 170 : swing.t - swing.hit + 170) : -1;
  const jab0 = jabT < 0 ? 0 : jabT < 100 ? -0.4 * ease(jabT / 100) : jabT < 170 ? -0.4 + 1.4 * ((jabT - 100) / 70) ** 2 : 1 - ease(cl((jabT - 215) / 290));
  // 활 · 석궁 · 책은 두 손으로 든다: 방패는 등에 메고 있다가 막거나 밀 때만 나온다
  const idKey = itemIconKey(id);
  const both = !holdingShield && shieldId !== undefined && idKey !== null && twoHands(idKey);
  const shieldUp = both ? ease(cl(Math.max(guardUp * 1.4, jabT < 0 ? 0 : Math.min(jabT / 90, (520 - jabT) / 130)))) : 1;
  const drawn = shieldKey !== null && drawShieldClip(ctx, w, H, shieldKey, { guard: Math.max(guardUp, holdingShield ? 0.35 : 0), gx: pushX * guardUp * 1.4, gy: pushY * guardUp, dy: sway / H + free * 1.5 + (1 - shieldUp), jab: jab0, kick }, silhouette);
  if (shieldId !== undefined && !drawn && (shieldKey === null || !clipsPending(shieldKey))) {
    const si = heldImage(shieldId);
    if (si !== null) {
      // 방패로 밀 때: 몸 쪽으로 당겼다가 앞으로 내지른다
      const jab = jab0;
      const g = Math.max(guardUp, holdingShield ? 0.35 : 0) + jab * 0.75;
      const s = H * (0.5 + 0.3 * g);
      const sx = w * (0.1 + 0.3 * g + pushX * guardUp);
      const sy = H * (0.95 - 0.33 * g + pushY * guardUp + free * 0.9) + sway + kick * H * 0.07;
      const r = si.naturalWidth / si.naturalHeight;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-0.3 + 0.28 * g + kick * 0.08 + jab * 0.12);
      ctx.scale(1 + kick * 0.12 + jab * 0.16, 1 + kick * 0.12 + jab * 0.16);
      ctx.drawImage(si, (-s * r) / 2, -s / 2, s * r, s);
      if (kick > 0) {
        ctx.globalAlpha = kick * 0.7;
        ctx.drawImage(silhouette(shieldId, si, '#c8f4ff'), (-s * r) / 2, -s / 2, s * r, s);
      }
      ctx.restore();
    }
  }
  drawAct(ctx);
  if (act?.kind === 'use') drawReach(ctx, w, H, cl(act.t / ACT_MS.use));
  if (act?.kind === 'light') drawTaper(ctx, w, H, Math.sin(Math.PI * cl(act.t / ACT_MS.light)), act.t);
  if (act?.kind === 'kick') drawBoot(ctx, w, H, Math.sin(Math.PI * cl(act.t / ACT_MS.kick)) ** 0.7);
  if (holdingShield) return;
  heldId = id;
  let dx = Math.sin(walk * Math.PI * 2) * 0.006;
  let dy = sway / H + (both ? shieldUp * 0.55 : 0);
  let da = Math.sin(now / 900) * 1.1;
  // 물약을 마시거나 붕대를 감는 동안에는 무기를 내린다 · 기운을 두를 때는 들어 올린다
  if (act?.kind === 'chest') {
    dy += 1.6 * free;
  } else if (act !== null) {
    const p = act.t / ACT_MS[act.kind];
    const k = Math.min(1, Math.min(p, 1 - p) * 6);
    if (act.kind === 'drink' || act.kind === 'bandage' || act.kind === 'light' || act.kind === 'use') {
      dy += (act.kind === 'use' ? 1.3 : 0.62) * k;
      dx += 0.08 * k;
    } else if (act.kind === 'load' && idKey !== null && twoHands(idKey)) {
      // 크랭크를 감고 볼트를 얹는 그림이 따로 있다 (fpsBow.ts)
    } else if (act.kind === 'load') {
      // 석궁을 내려 시위를 당긴다: 두 번 덜컥인다
      dy += (0.08 + 0.03 * Math.abs(Math.sin(p * Math.PI * 4))) * k;
      da += (14 + 4 * Math.sin(p * Math.PI * 4)) * k;
      dx -= 0.1 * k;
    } else {
      dy -= 0.16 * k;
      da -= 14 * k;
      dx -= 0.05 * k;
    }
  }
  // 방패가 없으면 무기를 가로로 들어 막는다
  const own = shieldId === undefined;
  const key = idKey;
  const focus = state.turn?.focus === true;
  if (
    key !== null &&
    drawClip(
      ctx,
      w,
      H,
      key,
      {
        blow: swing,
        aim: swing !== null && swing.kind === 'cast' ? null : aimNow(),
        dx: (dx * w) / H + (own ? 0 : guardUp * 0.12),
        dy: dy + (own ? 0 : guardUp * 0.1),
        rot: da * (Math.PI / 180) * 0.6,
        guard: own ? guardUp : 0,
        gx: pushX * 1.4,
        gy: pushY + kick * 0.05,
        glow: glowOf(id),
        soft,
        empty: state.turn?.empty === true,
        load: act?.kind === 'load' ? cl(act.t / ACT_MS.load) : -1,
        now,
        tint: own && guardUp > 0.4 && kick > 0 ? { color: '#c8f4ff', alpha: kick * 0.7 } : focus ? { color: '#8fe8ff', alpha: 0.24 + 0.05 * Math.sin(now / 380) } : null,
      },
      silhouette,
    )
  )
    return;
  // 동작 그림이 아직 없는 무기: 무기 그림을 공간에서 돌려 그린다. 바꿔 들 무기까지 미리 받아 둔다
  for (const x of h.weapons) if (x !== id && clipsOf(itemIconKey(x) ?? '') === null) heldImage(x);
  const img = heldImage(id);
  if (img === null || (key !== null && clipsPending(key))) return;
  drawHeld(ctx, w, H, {
    id,
    img,
    blow: swing,
    dx: dx + (own ? 0 : guardUp * 0.06),
    dy: dy + (own ? 0 : guardUp * 0.05),
    da,
    bar: own ? guardUp : 0,
    barX: pushX,
    barY: pushY + kick * 0.05,
    soft,
    tint: own && guardUp > 0.4 && kick > 0 ? { img: silhouette(id, img, '#c8f4ff'), alpha: kick * 0.8 } : state.turn?.focus === true ? { img: silhouette(id, img, '#8fe8ff'), alpha: 0.26 + 0.05 * Math.sin(now / 380) } : null,
  });
}

/** 물약 마시기 · 붕대 감기 · 함성 · 기운 */
function drawAct(ctx: CanvasRenderingContext2D): void {
  if (act === null || act.kind === 'kick' || act.kind === 'light' || act.kind === 'use' || act.kind === 'load' || act.kind === 'chest') return;
  const w = sw;
  const H = sh;
  const p = cl(act.t / ACT_MS[act.kind]);
  const u = Math.min(w, H);
  ctx.save();
  if (act.kind === 'drink' ? propPending('hands/hand_potion.webp') : act.kind === 'bandage' && ['arm_wound', 'arm_bandaged'].some((k) => propPending(`hands/${k}.webp`))) {
    // 그림이 아직 오는 중이면 빛만 보여 준다 (예전 도형으로 바뀌어 보이지 않게)
  } else if (act.kind === 'drink') {
    // 병을 들어 올려 입가로 기울인다
    const up = ease(cl(p / 0.28)) * (1 - ease(cl((p - 0.8) / 0.2)));
    const tilt = ease(cl((p - 0.22) / 0.2)) * (1 - cl((p - 0.78) / 0.12));
    const hand = propImage('hands/hand_potion.webp');
    const img = hand ?? lookupItemImage('potion');
    const s = H * (hand !== null ? 0.86 : 0.46);
    const gulp = tilt > 0.9 ? Math.sin(act.t / 70) * H * 0.006 : 0;
    if (hand !== null) {
      // 손과 소매가 이어진 그림: 소매 끝이 화면 밖에 있도록 뒤집지 않고, 입가로 당겨 크게 기울인다
      const near = 1 + 0.55 * tilt;
      ctx.translate(w * (0.55 - 0.04 * tilt), H * (1.5 - 0.85 * up + 0.16 * tilt) + gulp * 2);
      ctx.rotate(0.12 - 0.55 * tilt);
      ctx.scale(near, near);
    } else {
      ctx.translate(w * (0.42 + 0.05 * tilt), H * (1.25 - 0.62 * up + 0.02 * tilt) + gulp);
      ctx.rotate(-0.15 + 2.45 * tilt);
    }
    if (img !== null) {
      const r = img.naturalWidth / img.naturalHeight;
      // 손 그림은 병이 위쪽에 있다
      ctx.drawImage(img, (-s * r) / 2, hand !== null ? -s * 0.3 : -s / 2, s * r, s);
    } else {
      ctx.fillStyle = '#b8323a';
      ctx.fillRect(-s * 0.15, -s * 0.3, s * 0.3, s * 0.6);
    }
  } else if (act.kind === 'bandage') {
    // 왼팔을 들어 붕대를 한 바퀴씩 감는다
    const up = ease(cl(p / 0.2)) * (1 - ease(cl((p - 0.86) / 0.14)));
    ctx.translate(w * 0.47, H * (1.32 - 0.62 * up));
    ctx.rotate(-1.12);
    const L = u * 0.95;
    const T2 = u * 0.17;
    const bare = propImage('hands/arm_wound.webp');
    const done = propImage('hands/arm_bandaged.webp');
    if (bare !== null && done !== null) {
      // 두 그림을 겹쳐 놓고 붕대를 왼쪽부터 드러낸다
      const W2 = L * 1.35;
      const H2 = (W2 * bare.naturalHeight) / bare.naturalWidth;
      const x0 = -W2 * 0.46;
      ctx.drawImage(bare, x0, -H2 / 2, W2, H2);
      const at = 0.3 + 0.4 * cl((p - 0.18) / 0.62);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, -H2, W2 * at, H2 * 2);
      ctx.clip();
      ctx.drawImage(done, x0, -H2 / 2, W2, H2);
      ctx.restore();
      const roll = propImage('hands/bandage_roll.webp');
      if (roll !== null && at < 0.6) ctx.drawImage(roll, x0 + W2 * at - H2 * 0.18, Math.cos(((p - 0.18) / 0.62) * Math.PI * 10) * H2 * 0.3 - H2 * 0.18, H2 * 0.36, H2 * 0.36);
      ctx.restore();
      healGlow(ctx, p, act);
      return;
    }
    // 소매와 팔뚝, 주먹
    const g = ctx.createLinearGradient(0, -T2 / 2, 0, T2 / 2);
    g.addColorStop(0, '#c99772');
    g.addColorStop(0.55, '#a87350');
    g.addColorStop(1, '#6b442d');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-L * 0.5, -T2 * 0.62);
    ctx.quadraticCurveTo(0, -T2 * 0.6, L * 0.34, -T2 * 0.36);
    ctx.lineTo(L * 0.34, T2 * 0.36);
    ctx.quadraticCurveTo(0, T2 * 0.6, -L * 0.5, T2 * 0.62);
    ctx.fill();
    // 쥔 주먹: 손등 · 손가락 넷 · 엄지
    ctx.fillStyle = '#b07c58';
    roundRect(ctx, L * 0.31, -T2 * 0.47, T2 * 0.72, T2 * 0.94, T2 * 0.24);
    ctx.fill();
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = k % 2 ? '#a8734f' : '#b9855f';
      roundRect(ctx, L * 0.31 + T2 * 0.56, -T2 * 0.48 + k * T2 * 0.24, T2 * 0.42, T2 * 0.23, T2 * 0.1);
      ctx.fill();
      ctx.strokeStyle = 'rgba(60,34,20,0.75)';
      ctx.lineWidth = Math.max(1.2, u * 0.003);
      ctx.stroke();
    }
    ctx.fillStyle = '#c08c66';
    ctx.save();
    ctx.translate(L * 0.33 + T2 * 0.3, T2 * 0.4);
    ctx.rotate(0.28);
    roundRect(ctx, 0, -T2 * 0.13, T2 * 0.6, T2 * 0.27, T2 * 0.12);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#4a3324';
    ctx.fillRect(-L * 0.5, -T2 * 0.68, L * 0.3, T2 * 1.36);
    // 상처 → 붕대로 덮인다
    ctx.strokeStyle = '#9c1f1f';
    ctx.lineWidth = u * 0.012;
    ctx.beginPath();
    ctx.moveTo(-L * 0.03, -T2 * 0.2);
    ctx.lineTo(L * 0.12, T2 * 0.12);
    ctx.stroke();
    const turns = 5;
    const wound = cl((p - 0.18) / 0.62) * turns;
    for (let k = 0; k < turns; k++) {
      const q = cl(wound - k);
      if (q <= 0) break;
      const x = -L * 0.09 + k * L * 0.062;
      const half = T2 * (0.6 - k * 0.028);
      ctx.fillStyle = k % 2 ? '#e8dfc8' : '#f4ecd8';
      ctx.beginPath();
      ctx.moveTo(x, -half);
      ctx.lineTo(x + L * 0.075, -half * 0.97);
      ctx.lineTo(x + L * 0.09, -half + 2 * half * q);
      ctx.lineTo(x + L * 0.015, -half + 2 * half * q);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,104,80,0.55)';
      ctx.lineWidth = Math.max(1, u * 0.0025);
      ctx.stroke();
    }
    if (wound < turns) {
      // 돌아가는 붕대 뭉치
      const k = Math.floor(wound);
      const q = wound - k;
      ctx.fillStyle = '#f4ecd8';
      ctx.beginPath();
      ctx.arc(-L * 0.03 + k * L * 0.062, Math.cos(q * Math.PI) * -T2 * 0.75, T2 * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b8a888';
      ctx.stroke();
    }
  } else if (act.kind === 'roar') {
    for (let k = 0; k < 3; k++) {
      const q = cl(p * 1.5 - k * 0.2);
      if (q <= 0 || q >= 1) continue;
      ctx.globalAlpha = (1 - q) * 0.6;
      ctx.strokeStyle = act.color;
      ctx.lineWidth = u * 0.03 * (1 - q);
      ctx.beginPath();
      ctx.ellipse(w / 2, H * 0.55, u * (0.15 + 0.8 * q), u * (0.1 + 0.55 * q), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
  healGlow(ctx, p, act);
}

/** 몸을 감싸는 빛: 가장자리에서 은은하게 (번쩍이지 않는다) */
function healGlow(ctx: CanvasRenderingContext2D, p: number, act: Act): void {
  const w = sw;
  const H = sh;
  const u = Math.min(w, H);
  const io = Math.min(1, Math.min(p, 1 - p) * 6);
  const glow = act.kind === 'drink' ? cl((p - 0.45) * 3) * (1 - cl((p - 0.85) / 0.15)) : act.kind === 'bandage' ? cl((p - 0.5) * 3) * (1 - cl((p - 0.88) / 0.12)) : io;
  if (glow <= 0) return;
  ctx.save();
  ctx.globalAlpha = glow * 0.3;
  const g = ctx.createRadialGradient(w / 2, H * 0.55, u * 0.35, w / 2, H * 0.55, Math.max(w, H) * 0.62);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, act.color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, H);
  ctx.globalAlpha = glow * 0.85;
  ctx.fillStyle = act.color;
  for (let k = 0; k < 14; k++) {
    // 떠오르는 빛 알갱이
    const q = (p * 1.4 + k * 0.137) % 1;
    const x = w * (0.18 + 0.64 * ((k * 0.381) % 1)) + Math.sin(q * 6 + k) * u * 0.02;
    const s = u * 0.008 * (1 - q) + 1;
    ctx.fillRect(x, H * (1 - q * 0.62), s, s);
  }
  ctx.restore();
  }

// ---- 둘레 레이더 · 경고 -----------------------------------------------------------

export function radarRect(w: number, h: number, low = false): Rect {
  const top = (UI.touch ? 100 : 96) + (low ? 82 : 0);
  // 터치: 오른쪽 아래 버튼 줄에 닿지 않을 만큼만
  const s = UI.touch ? Math.min(112, Math.max(72, exploreLayout(w, h).turn.wait.y - top - 32)) : Math.min(168, h * 0.24);
  return { x: w - s - 10, y: top, w: s, h: s };
}

/** 바닥 지형 색 (작은 지도 · 큰 지도) */
/** 화로의 크기 (한 층 높이의 몇 배). 그림 위쪽 1/3은 비어 있다: 폭발통과 키가 비슷해야 같은 거리로 보인다 (v9.6.1) */
const BRAZIER_SIZE = 0.72;

export const GROUND_COLOR: Readonly<Record<number, string>> = { [G_SPIKE]: '#8a8a94', [G_PIT]: '#0c0a10', [G_OIL]: '#3a3448', [G_BARREL]: '#c0482a', [G_STAIRS]: '#ffd98a', [G_BRAZIER]: '#6a5a4a', [G_BRAZIER_LIT]: '#ff9a3a', [G_PILLAR]: '#d8ccaa' };

/** 보는 방향이 늘 위쪽인 작은 지도. 발밑과 등 뒤의 위험을 여기서 본다 */
export function drawRadar(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState): void {
  // 훈련장에서는 오른쪽 위 버튼 아래로 내린다
  const r = radarRect(w, h, isDrill(state));
  const R = 4;
  const u = r.w / (R * 2 + 1);
  const hero = state.hero;
  ctx.save();
  ctx.fillStyle = 'rgba(8,6,4,0.72)';
  roundRect(ctx, r.x, r.y, r.w, r.h, 6);
  ctx.fill();
  ctx.clip();
  ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
  ctx.rotate(-view.a);
  const ox = view.x - hero.x - 0.5;
  const oy = view.y - hero.y - 0.5;
  ctx.translate(-ox * u, -oy * u);
  for (let dy = -R - 2; dy <= R + 2; dy++) {
    for (let dx = -R - 2; dx <= R + 2; dx++) {
      const x = hero.x + dx;
      const y = hero.y + dy;
      if (x < 0 || y < 0 || x >= state.width || y >= state.height) continue;
      const i = y * state.width + x;
      if (state.explored[i] === 0 || state.tiles[i] === TILE_WALL) continue;
      const f = flags[i];
      ctx.fillStyle = state.tiles[i] === TILE_CRACK ? '#8a7a5a' : state.tiles[i] === TILE_DOOR ? '#a8742a' : f === 1 ? '#ff4a30' : f === 2 ? '#ff9a30' : f === 9 ? '#4ac8f0' : f === 10 ? '#7aea90' : f === 11 ? '#6a7682' : f === 12 ? '#a01828' : f === 15 ? '#4a7a1c' : f === 16 ? '#9a4ad0' : f === 13 ? '#58c89a' : f === 7 ? '#8a7434' : f === 4 ? '#a84a1c' : f === 5 ? '#7a5530' : f === 6 ? '#5a2450' : f === 3 ? '#8a94a0' : GROUND_COLOR[state.ground?.[i] ?? 0] ?? '#4e4335';
      ctx.fillRect(dx * u - u / 2, dy * u - u / 2, u - 1, u - 1);
    }
  }
  const dot = (x: number, y: number, c: string, k = 0.3): void => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc((x - hero.x) * u, (y - hero.y) * u, u * k, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const c of state.containers) if (c.kind !== 'stash' && state.explored[c.y * state.width + c.x] !== 0 && (c.items.length > 0 || (c.kind === 'chest' && !c.generated))) dot(c.x, c.y, '#ffd66e', 0.22);
  for (const s of state.sites) if (!s.used && state.explored[s.y * state.width + s.x] !== 0) dot(s.x, s.y, '#8fe0b0', 0.22);
  for (const d of state.devices ?? []) if (!(d.used && (d.kind === 'gate' || d.kind === 'tablet')) && state.explored[d.fy * state.width + d.fx] !== 0) dot(d.fx, d.fy, '#8fe8ff', 0.18);
  for (const e of state.exits) if (e.open && isVisible(state, e.x, e.y)) dot(e.x, e.y, '#b98aff', 0.34);
  for (const m of state.monsters) if (m.alive && isVisible(state, m.x, m.y) && !hidden(state, m)) {
    dot(m.x, m.y, m.active ? '#ff5a4a' : m.mood === 'sleep' ? '#8aa8e0' : '#e0c060', 0.34);
    if (!m.active && m.mood !== undefined && m.mood !== 'sleep' && m.look !== undefined) {
      // 보는 쪽
      const [lx, ly] = DIR_VEC[m.look];
      ctx.fillStyle = 'rgba(224,192,96,0.28)';
      ctx.beginPath();
      ctx.moveTo((m.x - hero.x) * u, (m.y - hero.y) * u);
      ctx.lineTo((m.x - hero.x + lx * 2.6 - ly * 1.5) * u, (m.y - hero.y + ly * 2.6 - lx * 1.5) * u);
      ctx.lineTo((m.x - hero.x + lx * 2.6 + ly * 1.5) * u, (m.y - hero.y + ly * 2.6 + lx * 1.5) * u);
      ctx.fill();
    }
  }
  // 그대로 맞으면 밀려날 쪽 (v7.8) · 휘청이는 보스를 차면 밀려갈 쪽 (v8.0)
  const K = (state.turn?.kickCd ?? 0) > 0 ? null : kickPath(state);
  const ways = [...(state.turn?.winds ?? []).map((w) => shovePath(state, w)), K !== null && isRealBoss(K.foe) ? K.path : null];
  for (const P of ways) {
    if (P === null || (P.end === undefined && P.tiles.length === 0)) continue;
    const end = P.end === undefined ? P.tiles[P.tiles.length - 1] : P.at;
    const ex = ((end % state.width) - hero.x) * u;
    const ey = (Math.floor(end / state.width) - hero.y) * u;
    ctx.save();
    ctx.rotate(Math.atan2(ey, ex));
    const len = Math.hypot(ex, ey);
    ctx.strokeStyle = ctx.fillStyle = '#ffd24a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(u * 0.35, 0);
    ctx.lineTo(len - u * 0.1, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(len + u * 0.4, 0);
    ctx.lineTo(len - u * 0.2, -u * 0.42);
    ctx.lineTo(len - u * 0.2, u * 0.42);
    ctx.fill();
    ctx.restore();
  }
  // 아는 계단과 열린 탈출구: 멀리 있으면 가장자리에 붙여 어느 쪽인지 알려 준다
  for (const [p, c] of [[knownPlace(state, 'stairs'), '#ffd98a'], [knownPlace(state, 'exit'), '#b98aff'], [knownPlace(state, 'goal'), '#7af0c0']] as const) {
    if (p === null) continue;
    const dx = p.x - hero.x;
    const dy = p.y - hero.y;
    const far = Math.max(Math.abs(dx), Math.abs(dy));
    if (far <= R) continue;
    const k = (R - 0.1) / far;
    ctx.save();
    ctx.translate(dx * k * u, dy * k * u);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(u * 0.5, 0);
    ctx.lineTo(-u * 0.35, -u * 0.42);
    ctx.lineTo(-u * 0.35, u * 0.42);
    ctx.fill();
    ctx.restore();
  }
  // 동료: 멀리 있으면 가장자리에 붙여 어느 쪽인지 알려 준다
  for (const m of mateViews(state)) {
    if (m.gone || m.phase === 'dead' || m.phase === 'escaped') continue;
    const dx = m.x - hero.x;
    const dy = m.y - hero.y;
    const k = Math.min(1, (R + 0.1) / Math.max(1, Math.abs(dx), Math.abs(dy)));
    dot(hero.x + dx * k, hero.y + dy * k, '#0c1a24', 0.44);
    dot(hero.x + dx * k, hero.y + dy * k, m.phase === 'downed' ? '#ff6a4a' : '#5ac8ff', 0.34);
  }
  ctx.restore();
  ctx.save();
  ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
  ctx.fillStyle = '#8fe8ff';
  ctx.beginPath();
  ctx.moveTo(0, -u * 0.55);
  ctx.lineTo(u * 0.4, u * 0.42);
  ctx.lineTo(-u * 0.4, u * 0.42);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(168,131,76,0.6)';
  ctx.lineWidth = 1;
  roundRect(ctx, r.x, r.y, r.w, r.h, 6);
  ctx.stroke();
}

/** 조준: 맞을 적을 꺾쇠로 감싼다 (주 대상은 금빛) */
function drawAimMarks(ctx: CanvasRenderingContext2D, now: number): void {
  if (aiming === null || aiming.cancel || !aiming.aim.ok) return;
  aiming.aim.hits.forEach((m, k) => {
    const r = rects.find((q) => q.id === m.id)?.r;
    if (r === undefined) return;
    const x = Math.max(6, r.x);
    const y = Math.max(6, r.y);
    const x1 = Math.min(sw - 6, r.x + r.w);
    const y1 = Math.min(sh * 0.86, r.y + r.h);
    const L = Math.max(8, Math.min(26, (x1 - x) * 0.2));
    const o = 2 + 2 * Math.sin(now / 260);
    ctx.strokeStyle = k === 0 ? '#ffd24a' : '#7ae0ff';
    ctx.lineWidth = k === 0 ? 3 : 2;
    ctx.beginPath();
    for (const [cx, cy, sx, sy] of [[x - o, y - o, 1, 1], [x1 + o, y - o, -1, 1], [x - o, y1 + o, 1, -1], [x1 + o, y1 + o, -1, -1]] as const) {
      ctx.moveTo(cx + sx * L, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + sy * L);
    }
    ctx.stroke();
  });
}
/** 조준 중인 스킬의 이름과 안내 */
function drawAimText(ctx: CanvasRenderingContext2D): void {
  if (aiming === null || aiming.hover) return;
  const A = aiming.aim;
  const sub = aiming.cancel ? '놓으면 취소' : !A.ok ? A.why : `${A.hits.length > 0 ? `적 ${A.hits.length}마리` : A.land !== undefined ? '자리 옮기기' : '바닥에 놓기'} · 놓으면 사용${UI.touch ? ' · 버튼으로 되돌리면 취소' : ' · Esc 취소'}`;
  const y = UI.touch ? 58 : 92;
  const size = UI.touch ? 15 : 18;
  ctx.fillStyle = 'rgba(8,12,18,0.78)';
  const bw = Math.min(sw * 0.56, Math.max(aiming.name.length * size, sub.length * size * 0.62) + 36);
  ctx.fillRect(sw / 2 - bw / 2, y - size, bw, size * 2.9);
  txt(ctx, aiming.name, sw / 2, y, size, aiming.cancel || !A.ok ? '#b8b0a4' : '#bdeeff', { align: 'center', bold: true, baseline: 'middle' });
  txt(ctx, sub, sw / 2, y + size * 1.2, size * 0.78, aiming.cancel || !A.ok ? '#ff9a80' : '#e8dcc0', { align: 'center', baseline: 'middle' });
}

/** 화면 밖(옆 · 뒤)의 적과 발밑의 위험을 알린다 */
function drawAlerts(ctx: CanvasRenderingContext2D, state: GameState, now: number): void {
  const h = state.hero;
  const t = state.turn;
  if (t === undefined) return;
  const [fx, fy] = DIR_VEC[t.facing];
  const near: { left: Monster[]; right: Monster[]; back: Monster[] } = { left: [], right: [], back: [] };
  for (const m of state.monsters) {
    if (!m.alive || !m.active || m.regroup > 0) continue;
    const dx = m.x - h.x;
    const dy = m.y - h.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 5 || !hasLineOfSight(state, h.x, h.y, m.x, m.y)) continue;
    const fwd = dx * fx + dy * fy;
    const side = dx * -fy + dy * fx;
    if (fwd > 0 && Math.abs(side) <= fwd * 0.8 + 0.2) continue;
    // 몸이 화면에 보이면 이름표가 따로 있으니 화살표를 겹쳐 띄우지 않는다
    const body = rects.find((q) => q.id === m.id)?.r;
    if (body !== undefined && body.x + body.w * 0.5 > sw * 0.03 && body.x + body.w * 0.5 < sw * 0.97) continue;
    if (fwd < 0 && Math.abs(side) <= -fwd) near.back.push(m);
    else if (side > 0) near.right.push(m);
    else near.left.push(m);
  }
  cues = [];
  const cue = (list: Monster[], x: number, y: number, rot: number): void => {
    if (list.length === 0) return;
    cues.push({ r: { x: x - 44, y: y - 34, w: 88, h: 68 }, turn: rot === 0 ? 1 : rot === Math.PI ? -1 : 2 });
    const danger = list.some((m) => t.winds.some((q) => q.monsterId === m.id));
    const close = list.some((m) => Math.max(Math.abs(m.x - h.x), Math.abs(m.y - h.y)) <= 1);
    const s = Math.min(sw, sh) * (close ? 0.05 : 0.036);
    ctx.save();
    ctx.globalAlpha = danger || close ? 0.88 + (soft ? 0 : 0.1) * Math.sin(now / 280) : 0.6;
    ctx.fillStyle = danger ? '#ff4a30' : close ? '#ff8a4a' : '#d8b070';
    ctx.translate(x, y);
    ctx.save();
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(s, 0);
    ctx.lineTo(-s * 0.7, -s);
    ctx.lineTo(-s * 0.25, 0);
    ctx.lineTo(-s * 0.7, s);
    ctx.fill();
    ctx.restore();
    ctx.restore();
    const name = defOf(state, list[0]).name + (list.length > 1 ? ` 외 ${list.length - 1}` : '');
    txt(ctx, name, x + (rot === 0 ? -s * 1.2 : rot === Math.PI ? s * 1.2 : 0), y + (rot === Math.PI / 2 ? -s * 1.7 : s * 1.8), 12, danger ? '#ffb090' : '#e6d8b8', { align: rot === 0 ? 'right' : rot === Math.PI ? 'left' : 'center', bold: true, shadow: true, baseline: 'middle' });
  };
  const midY = sh * (UI.touch ? 0.4 : 0.44);
  cue(near.left, UI.touch ? sw * 0.3 : 40, midY, Math.PI);
  cue(near.right, UI.touch ? sw * 0.7 : sw - 120, midY, 0);
  cue(near.back, sw / 2, sh * (UI.touch ? 0.86 : 0.79), Math.PI / 2);
  const f = flags[h.y * state.width + h.x];
  if (f === 1 || f === 2) {
    // 지금 선 칸이 맞는 자리다
    const g = ctx.createLinearGradient(0, sh, 0, sh * 0.62);
    g.addColorStop(0, `rgba(255,50,25,${0.27 + (soft ? 0 : 0.05) * Math.sin(now / 330)})`);
    g.addColorStop(1, 'rgba(255,50,25,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, sh * 0.62, sw, sh * 0.38);
    const safe: string[] = [];
    const names = ['앞', '오른쪽', '뒤', '왼쪽'];
    for (let k = 0; k < 4; k++) {
      const v: readonly [number, number] = DIR_VEC[relDir(t.facing, k)];
      const x: number = h.x + v[0];
      const y: number = h.y + v[1];
      const i = y * state.width + x;
      if (x < 0 || y < 0 || x >= state.width || y >= state.height || isBlockingTile(state.tiles[i])) continue;
      if (flags[i] === 1 || flags[i] === 2 || flags[i] === 4 || state.monsters.some((m) => m.alive && m.x === x && m.y === y)) continue;
      // 구덩이로 피하면 아래층으로 떨어진다 · 화로와 기둥은 막혀 있다
      const g = groundAt(state, x, y);
      if (g === G_PIT || g === G_BRAZIER || g === G_BRAZIER_LIT || g === G_PILLAR) continue;
      safe.push(names[k]);
    }
    if (!patternActive() && aiming === null) txt(ctx, safe.length > 0 ? `맞는 자리! 피할 곳: ${safe.join(' · ')}` : '맞는 자리! 막으세요', sw / 2, sh * (UI.touch ? 0.54 : 0.7), UI.touch ? 14 : 18, '#ffd0c0', { align: 'center', bold: true, shadow: true, baseline: 'middle' });
    // 밀려날 자리는 내 등 뒤라 보이지 않으므로 글로 알려 준다 (v7.8)
    const P = patternActive() || aiming !== null ? null : (t.winds.map((q) => shovePath(state, q)).find((q) => q !== null) ?? null);
    if (P !== null) {
      const bad = P.end === 'pit' || P.end === 'fire' || P.end === 'barrel';
      txt(ctx, `맞으면 ${P.end === undefined ? '' : `${PUSH_TO[P.end]} `}밀려난다 · 막으면 버틴다`, sw / 2, sh * (UI.touch ? 0.54 : 0.7) + (UI.touch ? 20 : 25), UI.touch ? 13 : 16, bad ? '#ffd24a' : '#e6d8b8', { align: 'center', bold: true, shadow: true, baseline: 'middle' });
    }
  }
}

// ---- 한 프레임 ----------------------------------------------------------------

export function drawFps(ctx: CanvasRenderingContext2D, w: number, h: number, state: GameState, now: number, path: readonly number[], selected: number): void {
  own(state);
  setLamp(mastKey(state.hero, 'exLamp'));
  sw = w;
  sh = h;
  const raw = Math.min(50, now - (last || now));
  last = now;
  let dt = raw;
  if (stop > 0) {
    stop -= raw;
    dt = 0;
  } else if (slow > 0) {
    slow -= raw;
    dt = raw * 0.35;
  }
  ft += dt;
  for (const q of queue.filter((x) => x.at <= ft)) q.run();
  queue = queue.filter((x) => x.at > ft);
  // 눈의 자리와 방향
  const idx = dirIndex(state.turn?.facing ?? 'down');
  if (idx !== view.idx && !castHoldsView()) {
    let d = (idx - view.idx + 4) % 4;
    if (d === 3) d = -1;
    view.target += d;
    view.idx = idx;
  }
  const k = 1 - Math.pow(0.0009, raw / 160);
  if (rush !== null && ft >= rush.t1) rush = null;
  if (rush === null) {
    view.x += (state.hero.x + 0.5 - view.x) * k;
    view.y += (state.hero.y + 0.5 - view.y) * k;
  } else {
    // 점점 빨라지다가 부딪히는 순간 멈춘다
    const u = rushAt(rush);
    view.x = rush.hx + (state.hero.x + 0.5 - rush.hx) * u;
    view.y = rush.hy + (state.hero.y + 0.5 - rush.hy) * u;
  }
  view.a += ((view.target * Math.PI) / 2 - view.a) * k;
  const walk = Math.min(1, Math.hypot(state.hero.x + 0.5 - view.x, state.hero.y + 0.5 - view.y));
  if (Math.hypot(state.hero.x + 0.5 - view.x, state.hero.y + 0.5 - view.y) > (castMoving() || rush !== null ? 9 : 3)) {
    view.x = state.hero.x + 0.5;
    view.y = state.hero.y + 0.5;
  }
  guardUp += ((ft < guardUntil || patternKind() === 'guard' ? 1 : 0) - guardUp) * (1 - Math.pow(0.001, raw / 140));
  kick = Math.max(0, kick - dt / 260);
  if (act !== null) {
    act.t += dt;
    if (act.t >= ACT_MS[act.kind]) act = null;
  }
  if (swing !== null) {
    swing.t += dt;
    if (blowDone(swing)) swing = null;
  }
  markFloor(state, path);
  const c = drawRays(state, now, w, h, ctx.canvas.width);
  if (c === null || surf === null) return;
  ctx.save();
  // 흔들림은 부드럽게 출렁인다 (프레임마다 튀지 않게)
  if (shake > 0.4 && !soft) ctx.translate(Math.sin(now / 23) * shake * 0.5, Math.cos(now / 29) * shake * 0.5);
  shake *= Math.pow(0.87, raw / 16);
  // 맞부딪힌 방향으로 밀렸다가 돌아온다
  const cam = Math.pow(0.9, raw / 16);
  camX *= cam;
  camY *= cam;
  punch *= cam;
  // 도약하면 눈높이가 떴다가 내려앉고, 달리면 앞이 확 다가온다
  const cc = castCam();
  const up = cc.lift * (soft ? 0.02 : 0.05);
  const z = 1.025 + punch * 0.022 + (Math.abs(camX) + Math.abs(camY) + up) * 2 + cc.rush * (soft ? 0.02 : 0.07);
  ctx.translate(w / 2 + camX * h, h / 2 + (camY + up) * h);
  ctx.scale(z, z);
  ctx.translate(-w / 2, -h / 2);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(surf, 0, 0, w, h);
  rects = [];
  sceneLight.map = torchLight(state);
  sceneLight.w = state.width;
  sceneLight.h = state.height;
  sceneLight.mood = MOODS[state.dungeonTheme ?? 'dungeon'];
  // 먼 것부터 그린다
  const items: { z: number; draw: () => void }[] = [];
  const add = (x: number, y: number, draw: () => void): void => {
    const p = project(c, x, y);
    if (p !== null && p.z < 12) items.push({ z: p.z, draw });
  };
  const lit = (x: number, y: number): boolean => Math.abs(x - state.hero.x) <= 7 && Math.abs(y - state.hero.y) <= 7 && state.explored[y * state.width + x] !== 0;
  for (const b of state.containers) {
    // 두 손으로 여는 동안에는 눈앞의 큰 상자만 보인다
    if (act?.kind === 'chest' && b.x === state.hero.x && b.y === state.hero.y) continue;
    if (b.kind === 'stash' || !lit(b.x, b.y)) continue;
    const full = (b.kind === 'chest' && !b.generated) || b.items.length > 0;
    add(b.x + 0.5, b.y + 0.5, () => {
      if (b.kind === 'chest') {
        const key: DungeonAssetKey = !full ? 'chest_empty' : b.tier === 'hidden' ? 'chest_hidden' : b.tier === 'vault' ? 'chest_vault' : 'chest';
        const mimic = b.mimic === true && !b.generated && (state.hero.mods?.mimicSense ?? 0) > 0;
        drawThing(ctx, c, b.x, b.y, 0.5, getDungeonImage(key), { now, ...(full && b.tier === 'hidden' ? { glow: '#ffe27a' } : full && b.tier === 'vault' ? { glow: '#8ac8ff' } : {}), ...(mimic ? { label: '미믹?', labelColor: '#ff7a6a' } : {}) });
      } else {
        let best = -1;
        for (const it of b.items) best = Math.max(best, RARITIES.indexOf(it.rarity));
        const body = getDungeonImage(b.kind === 'corpse' ? 'corpse' : 'pile');
        // 한자리에 여럿이 쓰러졌으면 뒤에 비켜 누운 시체도 보인다 (v9.6.1)
        const n = full && b.kind === 'corpse' ? (b.bodies ?? 1) : 1;
        const [fx, fy] = DIR_VEC[state.turn?.facing ?? 'down'];
        if (n > 2) drawThing(ctx, c, b.x - fy * 0.24 + fx * 0.16, b.y + fx * 0.24 + fy * 0.16, 0.37, body, { now });
        if (n > 1) drawThing(ctx, c, b.x + fy * 0.24 + fx * 0.12, b.y - fx * 0.24 + fy * 0.12, 0.37, body, { now });
        drawThing(ctx, c, b.x, b.y, 0.4, body, {
          now, alpha: full ? 1 : 0.4,
          // 장식으로 놓인 뼈 더미와 헷갈리지 않게: 뒤질 것이 남았으면 은은히 빛나고 이름이 보인다
          ...(best >= RARITIES.indexOf('rare') ? { glow: RARITY_COLOR[RARITIES[best]] } : full ? { glow: '#b89a5e' } : {}),
          ...(full && b.kind === 'corpse' ? { label: n > 1 ? `시체 ${n}구` : '시체', labelColor: '#f0dfb4' } : {}),
        });
      }
    });
  }
  for (const s of state.sites) {
    if (!lit(s.x, s.y)) continue;
    const si = SITE_INFO[s.kind];
    add(s.x + 0.5, s.y + 0.5, () => drawThing(ctx, c, s.x, s.y, 0.62, (isRoomKind(s.kind) ? propImage(`props/room_${s.kind}.webp`) : null) ?? getDungeonImage('site'), { now, alpha: s.used ? 0.35 : 1, ...(s.used ? {} : { glow: si.color, label: si.name, labelColor: si.color }) }));
  }
  for (const e of state.exits) {
    if ((!e.open && !e.fixed) || !isVisible(state, e.x, e.y)) continue;
    add(e.x + 0.5, e.y + 0.5, () => drawThing(ctx, c, e.x, e.y, 0.95, getDungeonImage('portal'), { now, lift: 0.02, alpha: e.open ? 1 : 0.35, ...(e.open ? { spin: now / 2400, glow: '#9a6aff' } : {}), label: e.open ? '탈출구' : `봉인된 탈출구 · ${Math.ceil(ticksToExit(state) / TURN_TICKS)}턴 뒤에 열린다`, labelColor: e.open ? '#d8c8ff' : '#c8c0d8' }));
  }
  const gm = state.goblinMerchant ?? null;
  if (gm !== null && lit(gm.x, gm.y)) add(gm.x + 0.5, gm.y + 0.5, () => drawThing(ctx, c, gm.x, gm.y, 0.8, monsterImage('namedGoblin'), { now, label: '고블린 상인' }));
  for (const m of state.monsters) {
    const known = ents.get(m.id);
    if (m.alive && m.kind !== 'rival') warmViews(m.kind);
    if (!m.alive && (known === undefined || known.dead > lifeOf(m))) continue;
    if (m.alive && !isVisible(state, m.x, m.y)) {
      if (known !== undefined) {
        known.x = m.x + 0.5;
        known.y = m.y + 0.5;
        known.hp = m.hp;
      }
      continue;
    }
    const e = entOf(m);
    if (e.dead > 0) e.dead += dt;
    if (rush !== null && rush.id === m.id) {
      const u = rushAt(rush);
      e.x = rush.bx + (m.x + 0.5 - rush.bx) * u;
      e.y = rush.by + (m.y + 0.5 - rush.by) * u;
    } else if (ft >= e.hold) {
      e.x += (m.x + 0.5 - e.x) * k;
      e.y += (m.y + 0.5 - e.y) * k;
    }
    const want = aimYaw(state, m, e);
    e.yaw = Number.isNaN(e.yaw) ? want : e.yaw + norm(want - e.yaw) * (1 - Math.exp(-dt / 95));
    e.flash = Math.max(0, e.flash - dt / 150);
    e.kb = Math.max(0, e.kb - dt / 300);
    e.lunge = Math.max(0, e.lunge - dt / 300);
    if (queue.length === 0) e.hp = m.hp;
    if (e.ghost > e.hp && ft > e.ghostAt) e.ghost = Math.max(e.hp, e.ghost - (m.maxHp * dt) / 900);
    else if (e.ghost < e.hp) e.ghost = e.hp;
    add(e.x, e.y, () => drawMonster(ctx, c, state, m, e, now, m.id === selected));
  }
  mateViews(state).forEach((m, i) => {
    const a = palOf(m);
    if (a.swing >= 0) {
      a.swing += dt;
      if (a.swing > 420) a.swing = -1;
    }
    a.flash = Math.max(0, a.flash - dt / 240);
    a.kb = Math.max(0, a.kb - dt / 300);
    if (queue.length === 0) a.hp = m.hp;
    const far = Math.hypot(m.x + 0.5 - a.x, m.y + 0.5 - a.y) > 3;
    a.x += (m.x + 0.5 - a.x) * (far ? 1 : k);
    a.y += (m.y + 0.5 - a.y) * (far ? 1 : k);
    if (m.gone || m.phase === 'dead' || m.phase === 'escaped') return;
    if (Math.hypot(a.x - view.x, a.y - view.y) < 0.3) return;
    add(a.x, a.y, () => drawAlly(ctx, c, state, m, a, i, now));
  });
  // 구석에 놓인 것과 벽에 걸린 것 (보이기만 한다)
  const dv: DecorView = {
    project: (x, y, near) => project(c, x, y, near),
    z: zbuf, step: sw / c.rw, now, soft, shade: sceneLight.mood.shade,
    lit: (x, y, z) => cl(0.03 + 0.8 * lightAt(z) + lightAtPos(sceneLight.map, sceneLight.w, sceneLight.h, x, y) * 0.55) * (0.36 + 0.64 * clearAt(sceneLight.mood, z)),
  };
  for (const d of decorOf(state)) {
    if (Math.abs(d.tx - view.x) > 9 || Math.abs(d.ty - view.y) > 9) continue;
    const it = decorItem(ctx, d, dv, w);
    if (it !== null) items.push(it);
  }
  const hell = state.dungeonTheme === 'inferno';
  torchesOf(state).forEach((t, i) => {
    if (Math.abs(t.x - view.x) > 9 || Math.abs(t.y - view.y) > 9) return;
    const p = project(c, t.x, t.y);
    if (p === null || p.z > 9.5 || p.x < -p.unit || p.x > w + p.unit) return;
    const out = torchOut(state, i);
    items.push({
      z: p.z,
      draw: () => {
        const k = Math.max(0, Math.min(zbuf.length - 1, Math.floor((p.x / w) * zbuf.length)));
        if (!out && zbuf[k] > p.z - 0.35) torchGlow(ctx, p.x, p.foot - p.unit * 0.56, p.unit, hell);
        occluded(ctx, c, p.x - p.unit * 0.5, p.x + p.unit * 0.5, p.z, () => {
          // 꺼진 횃불은 스스로 빛나지 않으니 둘레만큼 어둡다
          if (out) ctx.globalAlpha = cl(0.04 + lightAt(p.z) * 0.95 + lightAtPos(sceneLight.map, sceneLight.w, sceneLight.h, t.fx + 0.5, t.fy + 0.5) * 0.6);
          drawTorch(ctx, p.x, p.foot - p.unit * 0.56, p.unit, now, i * 1.7, hell, out);
        });
        ctx.globalAlpha = 1;
      },
    });
  });
  for (const d of state.devices ?? []) {
    if (Math.abs(d.fx - view.x) > 8 || Math.abs(d.fy - view.y) > 8 || !lit(d.fx, d.fy)) continue;
    const [dx, dy] = DIR_VEC[d.side];
    const p = project(c, d.fx + 0.5 + dx * 0.43, d.fy + 0.5 + dy * 0.43);
    if (p === null || p.z > 8 || p.x < -p.unit || p.x > w + p.unit) continue;
    const l = cl(lightAt(p.z) + lightAtPos(torchLight(state), state.width, state.height, d.fx + 0.5, d.fy + 0.5) * 0.7);
    // 바로 앞에서는 화면을 다 덮지 않을 만큼만 커진다
    const size = Math.min(p.unit, h * 1.15);
    const mine = d.fx === state.hero.x && d.fy === state.hero.y && d.side === state.turn?.facing;
    const since = ft - usedAt;
    items.push({
      z: p.z,
      draw: () => {
        const y = p.foot - p.unit * 0.5;
        const seen = occluded(ctx, c, p.x - p.unit * 0.3, p.x + p.unit * 0.3, p.z, () => {
          if (d.kind === 'bell') drawBell(ctx, p.x, y, size, mine && since < 1800 ? Math.sin(since / 110) * 0.5 * (1 - since / 1800) : 0, l);
          else if (d.kind === 'tablet') drawTablet(ctx, p.x, y, size, l, d.used);
          else {
            const to = d.kind === 'spikes' ? state.spikesOff === true : d.used;
            const k = mine ? cl((since - 120) / 160) : 1;
            drawLever(ctx, p.x, y, size, to ? k : 1 - k, l);
          }
        });
        if (seen && p.z < 3.4 && p.z > 1.2) txt(ctx, d.kind === 'bell' ? '종' : d.kind === 'tablet' ? '새긴 지도' : '지렛대', p.x, y - p.unit * 0.3, Math.max(11, Math.min(15, p.unit * 0.05)), '#cfe6f0', { align: 'center', bold: true, shadow: true, baseline: 'middle' });
      },
    });
  }
  if (state.ground !== undefined) {
    const h0 = state.hero;
    const upNow = spikesUp(state);
    const upSoon = spikesNext(state);
    for (let y = Math.max(0, h0.y - 7); y <= Math.min(state.height - 1, h0.y + 7); y++) {
      for (let x = Math.max(0, h0.x - 7); x <= Math.min(state.width - 1, h0.x + 7); x++) {
        const g = groundAt(state, x, y);
        const hot = burning(state, y * state.width + x);
        if ((g === 0 && !hot) || g === G_PIT || g === G_OIL || !lit(x, y)) continue;
        if (x === h0.x && y === h0.y) continue;
        if (g === G_SPIKE && !upNow && !upSoon && !hot) continue;
        const p = project(c, x + 0.5, y + 0.5);
        if (p === null || p.z > 9) continue;
        const dim = cl(1 - lightAt(p.z) - lightAtPos(torchLight(state), state.width, state.height, x + 0.5, y + 0.5) * 0.7) * 0.8;
        const near = p.z < 3.4;
        const fused = state.turn?.bombs.some((b) => b.at === y * state.width + x) === true;
        items.push({
          z: p.z,
          draw: () => {
            // 불 켜진 화로는 불빛이 옆으로 더 번진다
            const half = p.unit * (g === G_BRAZIER_LIT ? BRAZIER_SIZE * 1.15 : 0.6);
            const seen = occluded(ctx, c, p.x - half, p.x + half, p.z, () => {
              if (hot) for (const [dx, k] of [[-0.28, 0], [0.05, 1], [0.32, 2]] as const) drawFire(ctx, p.x + dx * p.unit, p.foot + p.unit * 0.03, p.unit * (0.3 + 0.08 * ((x * 3 + y + k) % 3)), now, x * 7 + y * 3 + k);
              if (g === G_BARREL) drawBarrel(ctx, p.x, p.foot, p.unit * 0.5, now, fused, dim);
              else if (g === G_SPIKE) {
                // 바닥의 아홉 구멍에서 하나씩, 먼 것부터
                const holes = [1, 3, 5].flatMap((a) => [1, 3, 5].map((b) => project(c, x + a / 6, y + b / 6))).filter((q) => q !== null && q.z > 0.35) as { x: number; z: number; foot: number; unit: number }[];
                for (const q of holes.sort((a, b) => b.z - a.z)) drawSpike(ctx, q.x, q.foot, q.unit, upNow ? 1 : 0.2, dim);
              }
              else if (g === G_PILLAR) drawPillar(ctx, p.x, p.foot, p.unit * 0.92, dim);
              else if (g === G_STAIRS) drawStairs(ctx, p.x, p.foot, p.unit * 1.05);
              else if (g === G_BRAZIER || g === G_BRAZIER_LIT) drawBrazier(ctx, p.x, p.foot, p.unit * BRAZIER_SIZE, now, g === G_BRAZIER_LIT, x * 3 + y, 1 - dim);
            });
            const label = g === G_BARREL ? (fused ? '' : '폭발통') : g === G_BRAZIER ? '꺼진 화로' : g === G_STAIRS ? `${(state.floor ?? 1) + 1}층으로 내려가는 계단` : '';
            if (seen && near && label !== '' && !(g === G_BRAZIER && p.z < 1.7)) txt(ctx, label, p.x, Math.max(h * 0.2, p.foot - p.unit * (g === G_BARREL ? 0.58 : g === G_BRAZIER ? BRAZIER_SIZE * 0.9 : 1.03)), Math.max(11, Math.min(15, p.unit * 0.05)), g === G_BARREL ? '#ffb08a' : '#ffe2a0', { align: 'center', bold: true, shadow: true, baseline: 'middle' });
          },
        });
      }
    }
  }
  if (state.goal !== undefined) {
    const G = state.goal;
    const [fx, fy] = DIR_VEC[state.turn?.facing ?? 'down'];
    for (const s of G.spots) {
      if (!lit(s.x, s.y) || (s.x === state.hero.x && s.y === state.hero.y) || (G.id === 'captive' && s.done)) continue;
      add(s.x + 0.5, s.y + 0.5, () => {
        const p = project(c, s.x + 0.5, s.y + 0.5);
        if (p === null) return;
        const near = occluded(ctx, c, p.x - p.unit, p.x + p.unit, p.z, () => drawGoal(ctx, G, s.done, p.x, p.foot, p.unit, now, 0.4 + 0.6 * lightAt(p.z), fx * 3 + fy));
        const name = { seals: s.done ? '' : '봉인석', captive: '갇힌 모험가', altar: s.done ? '' : '제단', beacons: s.done ? '' : '꺼진 봉화', hunt: '' }[G.id];
        if (near && p.z < 6 && name !== '') txt(ctx, name, p.x, Math.max(h * 0.2, p.foot - p.unit * 0.8), Math.max(12, Math.min(16, p.unit * 0.06)), '#a8ffdc', { align: 'center', bold: true, shadow: true, baseline: 'middle' });
      });
    }
  }
  const rel = state.run?.relic;
  if (rel !== undefined && lit(rel.x, rel.y)) add(rel.x + 0.5, rel.y + 0.5, () => drawThing(ctx, c, rel.x, rel.y, 0.5, propImage('props/relic.webp') ?? getDungeonImage('chest_vault'), { now, glow: '#c04aff', label: '저주받은 유물', labelColor: '#e0b0ff' }));
  const cv: CastView = { w, h, at: (x, y) => project(c, x, y), clip: (q, x0, x1, z0, draw) => occluded(q, c, x0, x1, z0, draw), eye: { x: view.x, y: view.y }, width: state.width };
  stepCasts(dt);
  drawCastFloor(ctx, cv, (state.turn?.sets ?? []).filter((s) => lit(s.at % state.width, Math.floor(s.at / state.width))), now);
  for (const q of castItems(cv, now)) items.push({ z: q.z, draw: () => q.draw(ctx) });
  const jolt = castImpacts(cv);
  if (jolt > 0) {
    shake = Math.max(shake, jolt);
    sfx(jolt >= 4 ? 'boom' : 'thump');
  }
  items.sort((a, b) => b.z - a.z);
  for (const i of items) i.draw();
  const air = torchLightFine(state);
  drawMotes(ctx, {
    theme: state.dungeonTheme ?? 'dungeon', x: view.x, y: view.y, now, soft, w, h,
    at: (x, y) => {
      const p = project(c, x, y);
      if (p === null) return null;
      const i = Math.floor((p.x / w) * zbuf.length);
      return i >= 0 && i < zbuf.length && zbuf[i] < p.z ? null : p;
    },
    light: (x, y) => fineAt(air, x, y),
  });
  drawRim(ctx, w, h);
  drawAimMarks(ctx, now);
  drawCastFront(ctx, cv, soft, now);
  // 날아가는 화살과 마법
  shots = shots.filter((s) => s.t < (s.foe === true ? 195 : 150));
  for (const s of shots) {
    s.t += dt;
    const m = state.monsters[s.id];
    const e = m === undefined ? undefined : ents.get(m.id);
    const p = e === undefined ? null : project(c, e.x, e.y);
    const pal = s.pal === undefined ? undefined : pals.get(s.pal);
    const pp = pal === undefined ? null : project(c, pal.x, pal.y);
    if (s.pal !== undefined && pp === null) continue; // 화면 밖의 동료가 쏜 것
    const q = s.foe === true ? cl(s.t / 185) ** 1.6 : ease(cl(s.t / 130));
    const hx = pp !== null ? pp.x : s.foe === true ? w * 0.5 : w * (s.from?.x ?? 0.66);
    const hy = pp !== null ? pp.foot - pp.unit * 0.5 : s.foe === true ? h * 0.7 : h * (s.from?.y ?? 0.72);
    const mx = p?.x ?? w / 2;
    const my = p === null ? h * 0.45 : p.foot - p.unit * 0.45;
    const x0 = s.foe === true ? mx : hx;
    const y0 = s.foe === true ? my : hy;
    const x1 = s.foe === true ? hx : mx;
    const y1 = s.foe === true ? hy : my;
    const x = x0 + (x1 - x0) * q;
    const y = y0 + (y1 - y0) * q;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const thrown = s.item === undefined ? null : lookupItemImage(s.item);
    if (thrown !== null) {
      const r = h * 0.2 * (1 - q * 0.6);
      ctx.globalCompositeOperation = 'source-over';
      ctx.translate(x, y);
      ctx.rotate(s.t / 28);
      ctx.drawImage(thrown, -r / 2, -r / 2, r, r);
    } else if (s.magic) {
      const r = h * (s.foe === true ? 0.02 + 0.1 * q : 0.07 * (1 - q * 0.5));
      const g = ctx.createRadialGradient(x, y, 1, x, y, r * 1.8);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, s.color ?? '#9ad0ff');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
    } else if (s.foe === true) {
      // 나를 향해 날아오는 화살: 가까울수록 커진다
      const len = h * (0.05 + 0.2 * q);
      const a = Math.atan2(y1 - y0, x1 - x0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.strokeStyle = '#8a6238';
      ctx.lineWidth = 2 + 5 * q;
      ctx.beginPath();
      ctx.moveTo(-len, 0);
      ctx.lineTo(0, 0);
      ctx.stroke();
      ctx.fillStyle = '#e8ecf0';
      ctx.beginPath();
      ctx.moveTo(len * 0.3, 0);
      ctx.lineTo(-len * 0.02, -len * 0.13);
      ctx.lineTo(-len * 0.02, len * 0.13);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#ffe9b8';
      ctx.lineWidth = 5 * (1 - q * 0.6);
      ctx.beginPath();
      ctx.moveTo(x0 + (x1 - x0) * Math.max(0, q - 0.35), y0 + (y1 - y0) * Math.max(0, q - 0.35));
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.restore();
  }
  drawHands(ctx, state, now, walk);
  if (act?.kind === 'chest') drawScene(ctx, w, h, 'chest', act.t, 0);
  stepMarks(dt);
  drawSparks(ctx, w, h, dt);
  for (const n of nums) {
    n.t += dt;
    const u = n.t / 850;
    const r = rects.find((q) => q.id === n.id)?.r;
    const size = Math.min(w, h) * 0.075 * n.size * (n.t < 110 ? 1.6 - (0.6 * n.t) / 110 : 1);
    // 내가 받은 피해는 아래쪽에 세로로, 적이 받은 피해는 몸통 옆에
    const mine = n.id < 0 && n.id > PAL_ID;
    if (n.id <= PAL_ID && r === undefined) continue;
    const x = n.id === -2 ? w * 0.5 : mine ? w * 0.5 : (r !== undefined ? r.x + r.w / 2 : w * 0.54) + (n.lane - 1) * size * 1.15 + size * 0.9;
    const y = n.id === -2 ? h * 0.36 : mine ? h * 0.56 - n.lane * size * 1.02 : r !== undefined ? Math.max(h * (UI.touch ? 0.47 : 0.38), r.y + r.h * 0.34) : h * 0.4;
    ctx.globalAlpha = cl((1 - u) * 3);
    txt(ctx, n.text, x, y - h * 0.11 * ease(cl(u * 1.6)), size, n.color, { align: 'center', bold: true, shadow: true, baseline: 'middle' });
    ctx.globalAlpha = 1;
  }
  nums = nums.filter((n) => n.t < 850);
  ctx.restore();
  if (hurt > 0) {
    hurt -= raw / 420;
    // 맞은 쪽이 더 붉다
    const cx = w / 2 - hurtX * w * 0.26;
    const cy = h / 2 - (hurtY > 0.5 ? h * 0.34 : 0);
    const g = ctx.createRadialGradient(cx, cy, h * 0.3, cx, cy, w * (Math.abs(hurtX) > 0.5 ? 0.78 : 0.62));
    g.addColorStop(0, 'rgba(255,0,0,0)');
    g.addColorStop(1, `rgba(215,15,8,${cl(hurt) * (soft ? 0.25 : 0.45)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  drawCuts(ctx, w, h, raw);
  const low = state.hero.hp / state.hero.maxHp;
  if (low < 0.3 && low > 0) {
    // 위험: 가장자리가 붉게 머문다 (깜빡이지 않는다)
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.62);
    g.addColorStop(0, 'rgba(120,0,0,0)');
    g.addColorStop(1, `rgba(150,8,4,${0.2 + (0.3 - low) * 0.8})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  if (isInFog(state, state.hero.x, state.hero.y)) {
    ctx.fillStyle = `rgba(110,20,100,${0.2 + 0.03 * Math.sin(now / 500)})`;
    ctx.fillRect(0, 0, w, h);
  }
  if (fade > 0) {
    ctx.fillStyle = `rgba(0,0,0,${cl(fade)})`;
    ctx.fillRect(0, 0, w, h);
    fade -= raw / 700;
  }
  drawAlerts(ctx, state, now);
  drawAimText(ctx);
  drawBossCard(ctx, w, h, raw);
  if (banner !== null) {
    banner.t += raw;
    const u = banner.t / 900;
    if (u >= 1) banner = null;
    else {
      ctx.globalAlpha = cl((1 - u) * 3);
      const s = Math.min(w, h) * 0.085 * (banner.t < 120 ? 1.5 - banner.t / 240 : 1);
      txt(ctx, banner.text, w / 2, h * 0.27, s, banner.color, { align: 'center', bold: true, shadow: true, baseline: 'middle' });
      ctx.globalAlpha = 1;
    }
  }
}

/** 화면 밖 적 화살표를 눌렀다: 그쪽으로 돌 방향 (-1 왼쪽 · 1 오른쪽 · 2 뒤) */
export function fpsCueAt(x: number, y: number): -1 | 1 | 2 | null {
  return cues.find((q) => x >= q.r.x && y >= q.r.y && x < q.r.x + q.r.w && y < q.r.y + q.r.h)?.turn ?? null;
}

/** 화면을 누른 곳에 있는 몬스터 (가장 가까운 것) */
export function fpsMonsterAt(x: number, y: number): number | null {
  let best: { id: number; z: number } | null = null;
  for (const q of rects) if (q.id >= 0 && x >= q.r.x && x < q.r.x + q.r.w && y >= q.r.y && y < q.r.y + q.r.h && (best === null || q.z < best.z)) best = q;
  return best?.id ?? null;
}

/** 화면을 누른 곳의 바닥 칸 (하늘이나 벽 뒤면 null) */
export function fpsTileAt(state: GameState, x: number, y: number): { x: number; y: number } | null {
  const rw = shot?.cam.rw ?? bufWidth();
  const S = sw / rw;
  const dy = y / S - (sh / S) * horK();
  if (dy < 4) return null;
  const d = (rw * tall() * 0.5) / dy;
  const q = (2 * x) / sw - 1;
  const ca = Math.sin(view.a);
  const sa = -Math.cos(view.a);
  if (zbuf[Math.max(0, Math.min(zbuf.length - 1, Math.floor(x / S)))] < d) return null;
  const tx = Math.floor(view.x - ca * BACK + (ca - sa * FOV * q) * d);
  const ty = Math.floor(view.y - sa * BACK + (sa + ca * FOV * q) * d);
  return tx < 0 || ty < 0 || tx >= state.width || ty >= state.height ? null : { x: tx, y: ty };
}

/** 든 무기마다 쓰는 손 그림의 이름 (상자 · 맨손 포함) */
export const armsNames = (h: Hero): string[] => [...new Set(['chest', 'hand', ...h.weapons.map((x) => itemIconKey(x)).filter((x) => x !== null)])] as string[];
/** 손 그림을 미리 펼쳐 둔다 (로비에서 다 받은 뒤) */
export function warmArms(h: Hero): void {
  const names = armsNames(h);
  keepClips(names);
  for (const n of names) clipsOf(n);
}

/** 기본 공격이 마무리가 되는 상대 (앞쪽, 무기가 닿는 거리) */
export function finishTarget(state: GameState): Monster | null {
  const t = state.turn;
  if (t === undefined || t.empty === true) return null;
  const h = state.hero;
  const [fx, fy] = DIR_VEC[t.facing];
  for (const m of state.monsters) {
    if (!finishable(m) || !isVisible(state, m.x, m.y) || (m.x - h.x) * fx + (m.y - h.y) * fy <= 0) continue;
    // 지금 든 무기의 공격이 닿아야 한다
    if (aimBasic(state, { target: m.id }).hits.includes(m)) return m;
  }
  return null;
}
