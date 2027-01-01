// 미리 내려받기 (v9.3): 로비에서 다른 일을 하는 동안 던전에서 쓸 그림을 뒤에서 조금씩 받아 둔다.
// 지금 든 무기 · 고른 던전 것부터 받고, 나머지는 그 뒤에 받는다. 받은 것은 기기에 저장해서 다음에 켤 때는 다시 받지 않는다.
// 그림을 쓰는 쪽은 바뀌지 않는다: assetUrl이 받아 둔 것이 있으면 기기 안의 주소를 준다. 받지 못해도 예전처럼 쓸 때 인터넷에서 받는다.
import { bossPoolFor, monsterPoolFor, MONSTERS, type DungeonTheme, type MonsterKind } from '../sim/data';
import { allAssetPaths, isLocal, keepLocal, remoteUrl } from './assetUrl';

export interface PreloadPlan {
  /** 지금 든 무기의 그림 이름 */
  weapons: readonly string[];
  theme: DungeonTheme;
  /** 던전 안: 게임이 끊기지 않게 천천히 받는다 */
  busy: boolean;
  /** 든 무기 · 늘 쓰는 것 · 고른 던전의 그림을 모두 받았다 (한 번) */
  onBasics: () => void;
}

const STORE = 'abyss-assets';
/** 한꺼번에 받는 수: 로비 · 던전 안 */
const LANES = 4;
const LANES_BUSY = 1;
const TRIES = 3;
/** 어느 던전에서나 쓰는 것 */
const BASE = ['hands/', 'fps/', 'fx/', 'props/', 'decor/', 'fp/hand/', 'fp/chest/'];
/** 로비에서 필요할 때 바로 받는 것: 맨 뒤에 */
const LAST = ['bg/', 'portraits/', 'heroes/', 'hideout/', 'items/', 'perks/', 'skills/', 'ui/'];

let planOf: (() => PreloadPlan) | null = null;
let left: string[] = [];
let total = 0;
let lanes = 0;
let done = 0;
let store: Cache | null = null;
const fails = new Map<string, number>();
/** 데이터를 아끼는 기기: 이번 판에 꼭 필요한 것까지만 */
let lean = false;
/** 받고 있는 것 · 기본을 다 받았다고 알렸다 */
const flying = new Set<string>();
let told = false;

/** 어느 던전에나 나오는 몬스터: 이름난 적 · 미믹 · 추격자 */
const ANYWHERE = (Object.keys(MONSTERS) as MonsterKind[]).filter((k) => MONSTERS[k].named !== undefined || k === 'mimic' || k === 'stalker');
const kindsIn = (theme: DungeonTheme): ReadonlySet<string> => new Set<string>([...monsterPoolFor(theme), ...bossPoolFor(theme), ...ANYWHERE]);
const kindOf = (path: string): string => path.slice('monsters/'.length).replace(/(_\w+)?\.\w+$/, '');

/** 낮을수록 먼저: 0 든 무기 · 1 늘 쓰는 것 · 2 고른 던전 · 3 다른 무기 · 4 다른 던전 · 5 나머지 */
function rank(path: string, p: PreloadPlan, here: ReadonlySet<string>): number {
  if (p.weapons.some((w) => path.startsWith(`fp/${w}/`))) return 0;
  if (BASE.some((d) => path.startsWith(d))) return 1;
  if (path.startsWith(`${p.theme}/`)) return 1;
  if (path.startsWith('monsters/')) return here.has(kindOf(path)) ? 2 : 4;
  if (path.startsWith('fp/') || path.startsWith('held/')) return 3;
  if (LAST.some((d) => path.startsWith(d))) return 5;
  return 4;
}

function next(): string | null {
  if (planOf === null || left.length === 0) return null;
  const p = planOf();
  const here = kindsIn(p.theme);
  let best = -1;
  let low = 99;
  for (let i = 0; i < left.length; i++) {
    const r = rank(left[i], p, here);
    if (r < low) {
      low = r;
      best = i;
      if (r === 0) break;
    }
  }
  if (best < 0 || (lean && low > 2)) return null;
  return left.splice(best, 1)[0];
}

async function fetchOne(path: string): Promise<void> {
  const url = remoteUrl(path);
  let res = (await store?.match(url).catch(() => undefined)) ?? null;
  if (res === null) {
    res = await fetch(url, { priority: 'low' } as RequestInit);
    if (!res.ok) throw new Error(`${res.status}`);
    // 저장 공간이 모자라면 이번에만 쓴다
    await store?.put(url, res.clone()).catch(() => undefined);
  }
  const blob = await res.blob();
  if (blob.size === 0) throw new Error('empty');
  keepLocal(path, URL.createObjectURL(blob));
}

/** 기본이 다 모였는지 */
function tell(): void {
  if (told || planOf === null) return;
  const p = planOf();
  const here = kindsIn(p.theme);
  if (left.some((q) => rank(q, p, here) <= 2) || [...flying].some((q) => rank(q, p, here) <= 2)) return;
  told = true;
  p.onBasics();
}

function pump(): void {
  const cap = planOf?.().busy === true ? LANES_BUSY : LANES;
  while (lanes < cap) {
    const path = next();
    if (path === null) return;
    lanes++;
    flying.add(path);
    fetchOne(path)
      .then(
        () => void done++,
        () => {
          const n = (fails.get(path) ?? 0) + 1;
          fails.set(path, n);
          // 끊겼으면 잠시 뒤 다시 줄을 선다
          if (n < TRIES) setTimeout(() => (left.push(path), pump()), 4000 * n);
          else done++;
        },
      )
      .finally(() => {
        lanes--;
        flying.delete(path);
        tell();
        pump();
      });
  }
}

/** 로비가 뜬 뒤 한 번 부른다 */
export function startPreload(plan: () => PreloadPlan): void {
  if (planOf !== null || typeof fetch === 'undefined' || typeof URL.createObjectURL !== 'function') return;
  planOf = plan;
  lean = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;
  left = allAssetPaths().filter((p) => !isLocal(p));
  total = left.length;
  const begin = (): void => {
    // 차선이 비어 있게 되는 때(던전에서 나왔을 때 등)를 놓치지 않게 가끔 살핀다
    setInterval(pump, 2000);
    pump();
  };
  if (typeof caches === 'undefined') return begin();
  void caches
    .open(STORE)
    .then(async (c) => {
      store = c;
      // 바뀌거나 없어진 그림은 지운다
      const now = new Set(allAssetPaths().map((p) => new URL(remoteUrl(p), location.href).href));
      for (const q of await c.keys()) if (!now.has(q.url)) void c.delete(q);
    })
    .catch(() => undefined)
    .finally(begin);
}

/** 받은 비율 0~1 (다 받았거나 시작하지 않았으면 1) */
export const preloadShare = (): number => (total === 0 || left.length + lanes === 0 || (lean && lanes === 0) ? 1 : done / total);
