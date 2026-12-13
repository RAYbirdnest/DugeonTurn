/// <reference types="vite/client" />
// 로비 선술집 배경 일러스트 로더·렌더러 (public/assets/bg/lobby_tavern.webp).
// 앱 시작 시 미리 불러와 cover 비율로 화면을 채우고, 위로 떠오르는 따뜻한 불씨를 얹는다.
// 아직 불러오는 중이거나 실패하면 false를 돌려 기존 석벽 배경(drawBackdrop)을 그리게 한다.

let status: 'idle' | 'loading' | 'ready' | 'error' = 'idle';
let img: HTMLImageElement | null = null;

/** GitHub Pages 하위 경로와 캐시 무효화를 반영한 로비 배경 주소 */
export function lobbyBgUrl(): string {
  return `${import.meta.env.BASE_URL}assets/bg/lobby_tavern.webp?v=${__BUILD_ID__}`;
}

/** 로비 선술집 배경 이미지를 미리 불러온다 (한 번만 실행) */
export function preloadLobbyBg(): void {
  if (status !== 'idle' || typeof Image === 'undefined') return;
  status = 'loading';
  const el = new Image();
  el.decoding = 'async';
  img = el;
  const markReady = (): void => {
    status = el.naturalWidth > 0 && el.naturalHeight > 0 ? 'ready' : 'error';
  };
  el.onload = () => {
    if (typeof el.decode === 'function') {
      void el.decode().then(markReady, markReady);
    } else {
      markReady();
    }
  };
  el.onerror = () => {
    status = 'error';
  };
  el.src = lobbyBgUrl();
}

/**
 * 흐릿하게 후처리된 다크 판타지 선술집 배경을 화면 전체에 cover 비율로 그린다.
 * 준비되지 않았으면 false를 돌려 기존 drawBackdrop 폴백을 쓰게 한다.
 */
export function drawLobbyBg(ctx: CanvasRenderingContext2D, w: number, h: number, now: number, embers = true): boolean {
  if (status === 'idle') preloadLobbyBg();
  if (status !== 'ready' || img === null) return false;

  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const scale = Math.max(w / iw, h / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = (w - dw) / 2;
  const dy = (h - dh) / 2;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(img, dx, dy, dw, dh);
  // 로비 UI 가독성을 위해 상단·가장자리에 은은한 어둠을 한 번 더 깐다
  const vig = ctx.createRadialGradient(w * 0.45, h * 0.48, Math.min(w, h) * 0.22, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  vig.addColorStop(0, 'rgba(10,7,4,0.10)');
  vig.addColorStop(1, 'rgba(6,4,3,0.48)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  if (embers) {
    ctx.save();
    for (let i = 0; i < 22; i++) {
      const speed = 14 + ((i * 7) % 11) * 3;
      const span = h + 60;
      const y = h + 20 - (((now / 1000) * speed + i * 97) % span);
      const x = ((i * 0.618 * 977) % 1) * w + Math.sin(now / 1400 + i) * 14;
      const life = 1 - (h + 20 - y) / span;
      ctx.globalAlpha = Math.max(0, 0.55 * life);
      ctx.fillStyle = i % 3 === 0 ? '#ffb060' : '#ff7a30';
      const sz = 1 + (i % 3) * 0.6;
      ctx.fillRect(x, y, sz, sz);
    }
    ctx.restore();
  }
  return true;
}
