// 광고 (지금은 테스트 모드). 보상형 광고만 쓴다: 플레이어가 버튼을 눌러 직접 고르고, 다 보면 보상을 받는다.
// 실제 광고로 바꿀 때는 아래 provider만 갈아 끼운다 (구글 H5 Games Ads의 adBreak({type:'reward'}) 또는 포털 SDK).
// 규칙: 전투 중·판 도중에는 띄우지 않는다 (로비·결과 화면에서만). 광고가 떠 있어도 방장 판은 멈추지 않는다.

export type AdPlacement = 'xpDouble' | 'restock' | 'daily' | 'face';

export interface AdProvider {
  name: string;
  /** 보상형 광고: 끝까지 보면 true, 닫거나 못 띄우면 false */
  rewarded(placement: AdPlacement, label: string): Promise<boolean>;
}

/** 테스트 광고: 화면을 덮는 창에서 몇 초를 세고, 끝까지 기다리면 보상 */
const TEST_SECONDS = 5;

function testProvider(): AdProvider {
  return {
    name: 'test',
    rewarded(_placement, label) {
      return new Promise((resolve) => {
        const wrap = document.createElement('div');
        wrap.style.cssText =
          'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(6,4,2,0.88);font-family:sans-serif;touch-action:none';
        const box = document.createElement('div');
        box.style.cssText =
          'width:min(420px,86vw);padding:20px 22px;border:1px solid #a8834c;border-radius:6px;background:linear-gradient(#2e261c,#1b1611);color:#ecdfbe;text-align:center;box-shadow:0 8px 30px rgba(0,0,0,0.6)';
        const tag = document.createElement('div');
        tag.textContent = '테스트 광고';
        tag.style.cssText = 'font-size:11px;letter-spacing:2px;color:#c9a052;margin-bottom:6px';
        const title = document.createElement('div');
        title.textContent = '여기에 실제 광고가 나온다';
        title.style.cssText = 'font-size:18px;font-weight:bold;color:#f6d88e;margin-bottom:6px';
        const sub = document.createElement('div');
        sub.textContent = `보상: ${label}`;
        sub.style.cssText = 'font-size:13px;color:#cdbf9e;margin-bottom:14px';
        const barBg = document.createElement('div');
        barBg.style.cssText = 'height:8px;background:#0c0906;border-radius:4px;overflow:hidden;margin-bottom:12px';
        const bar = document.createElement('div');
        bar.style.cssText = 'height:100%;width:0%;background:linear-gradient(90deg,#8a6a2c,#f6d88e)';
        barBg.appendChild(bar);
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:10px;justify-content:center';
        const close = document.createElement('button');
        close.textContent = '닫기 (보상 없음)';
        const claim = document.createElement('button');
        claim.textContent = `${TEST_SECONDS}초…`;
        claim.disabled = true;
        for (const b of [close, claim]) b.style.cssText = 'min-height:44px;padding:0 16px;border-radius:5px;border:1px solid #6b5337;background:#3b3125;color:#ecdfbe;font-size:14px;cursor:pointer';
        claim.style.borderColor = '#c9a052';
        row.append(close, claim);
        box.append(tag, title, sub, barBg, row);
        wrap.appendChild(box);
        document.body.appendChild(wrap);
        // 캔버스로 입력이 새지 않게 막는다
        const stop = (e: Event): void => e.stopPropagation();
        wrap.addEventListener('pointerdown', stop);
        const start = performance.now();
        let done = false;
        const timer = window.setInterval(() => {
          const t = (performance.now() - start) / 1000;
          bar.style.width = `${Math.min(100, (t / TEST_SECONDS) * 100)}%`;
          if (t >= TEST_SECONDS && !done) {
            done = true;
            claim.disabled = false;
            claim.textContent = '보상 받기';
            claim.style.background = '#7d5c22';
          } else if (!done) claim.textContent = `${Math.ceil(TEST_SECONDS - t)}초…`;
        }, 100);
        const finish = (ok: boolean): void => {
          window.clearInterval(timer);
          wrap.remove();
          adOpen = false;
          resolve(ok);
        };
        close.onclick = () => finish(false);
        claim.onclick = () => {
          if (done) finish(true);
        };
      });
    },
  };
}

let provider: AdProvider = testProvider();
let adOpen = false;

/** 광고 창이 떠 있는 동안 게임 키 입력을 막는다 */
export function isAdOpen(): boolean {
  return adOpen;
}

export function adProviderName(): string {
  return provider.name;
}

/** 실제 광고 공급자로 바꾼다 (승인 후) */
export function setAdProvider(p: AdProvider): void {
  provider = p;
}

/** 보상형 광고를 띄운다. 이미 떠 있으면 false */
export async function showRewarded(placement: AdPlacement, label: string): Promise<boolean> {
  if (adOpen) return false;
  adOpen = true;
  try {
    return await provider.rewarded(placement, label);
  } catch {
    return false;
  } finally {
    adOpen = false;
  }
}

// ---- 하루 횟수 ------------------------------------------------------------------

/** 하루에 볼 수 있는 횟수 */
export const AD_DAILY_LIMIT: Readonly<Record<AdPlacement, number>> = { xpDouble: 99, restock: 3, daily: 3, face: 10 };

/** 오늘 날짜 (기기 시간대) */
export function todayKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
