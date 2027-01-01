"""던전 소품: 제미나이가 그린 열두 칸 한 장(scripts/decor/sheets/<던전>.webp, 초록 배경)을 잘라 public/assets/decor/<던전>_<번호>.webp로 낸다.
칸 1~8은 바닥에 놓는 것, 9~12는 벽과 천장에 거는 것. 놓는 자리와 크기는 src/render/decor.ts
python3 scripts/decor/cut.py"""
import os
import cv2, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', '..', 'public', 'assets', 'decor')
LONG = 352   # 긴 변의 픽셀
WEB = ('dungeon', 10)
# 던전마다의 빛깔 (fpsMood.ts의 amb에 맞춘다) · 바닥 흙의 빛깔
TINT = {'dungeon': (1.03, 1.0, .94), 'castle': (.96, 1.0, 1.07), 'inferno': (1.08, .9, .84)}; DIRT = {'dungeon': (.30, .245, .18), 'castle': (.2, .21, .25), 'inferno': (.30, .135, .1)}

# 흙바닥이 넓게 그려진 칸
SOIL = {('inferno', 3), ('inferno', 8), ('inferno', 1)}


def key(c, dirt):
    """초록 배경을 빼고 번진 초록빛을 걷는다. 돌려주는 값은 0~1의 (색, 투명도)"""
    c = c.astype(np.float32); r, g, b = c[..., 0], c[..., 1], c[..., 2]
    ex = g - np.maximum(r, b); a = 1 - np.clip((ex - 16) / 186, 0, 1); a = np.clip((a - .08) / .88, 0, 1)
    f = (c - (1 - a)[..., None] * np.array([24, 239, 12])) / np.maximum(a, .06)[..., None]
    top = np.maximum(f[..., 0], f[..., 2]); f[..., 1] = np.minimum(f[..., 1], top + 3); f = np.clip(f, 0, 255) / 255
    mixed = cv2.dilate(((ex > 16) & (a > .02)).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    f[..., 1] = np.where(mixed, np.minimum(f[..., 1], (f[..., 0] + f[..., 2]) / 2 + .015), f[..., 1])
    # 배경에 얇게 번진 흙과 그림자: 초록이 섞여 나온 빛깔을 그 던전의 바닥빛으로 바꾼다 (촛불은 그대로)
    k = np.clip((ex - 3) / 30, 0, 1) * np.clip((.82 - f[..., 0]) / .12, 0, 1); k = cv2.GaussianBlur(k.astype(np.float32), (0, 0), 1.5); lum = f.mean(2)
    f = f + (np.clip(lum / .3, .5, 1.25)[..., None] * np.array(dirt, np.float32) - f) * k[..., None]
    return f, a


def star(h, w, H, W):
    """오른쪽 아래 구석의 별 표시 자리 (그림 전체 크기에서 잰 비율)"""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); cx, cy, R = W * .9549, H * .9325, W * .0225
    return lambda ox, oy: ((np.abs(x + ox - cx) / R) ** .62 + (np.abs(y + oy - cy) / R) ** .62) < 1.1


def cut(theme):
    im = np.asarray(Image.open(os.path.join(HERE, 'sheets', theme + '.webp')).convert('RGB')); H, W = im.shape[:2]; m = round(W * .0035)
    for i in range(12):
        x0, x1 = W * (i % 4) // 4 + m, W * (i % 4 + 1) // 4 - m; y0, y1 = H * (i // 4) // 3 + m, H * (i // 4 + 1) // 3 - m
        f, a = key(im[y0:y1, x0:x1], DIRT[theme]); n = i + 1
        if n == 12: a = np.where(star(y1 - y0, x1 - x0, H, W)(x0, y0), 0, a)
        if (theme, n) == WEB:
            lum = np.clip(f.mean(2, keepdims=True) * 1.15 + .12, 0, 1); f = lum * np.array([.93, .95, .92], np.float32); a = np.clip(a * 1.25, 0, 1)
        if n <= 8:
            # 바닥 흙: 아래쪽의 흐린 갈빛을 그 던전의 바닥빛 쪽으로 옮긴다
            hh, ww = a.shape; hsv = cv2.cvtColor(f.astype(np.float32), cv2.COLOR_RGB2HSV); y = np.mgrid[0:hh, 0:ww][0] / hh
            d = ((hsv[..., 0] > 8) & (hsv[..., 0] < 46) & (hsv[..., 1] > .14) & (hsv[..., 1] < .52) & (hsv[..., 2] > .2) & (hsv[..., 2] < .56) & (y > .7)).astype(np.float32); d = cv2.GaussianBlur(d, (0, 0), 3) * (.8 if (theme, n) in SOIL else 0)
            f = f + (np.clip(f.mean(2) / .3, .25, 1.5)[..., None] * np.array(DIRT[theme], np.float32) - f) * d[..., None]
        f = np.clip(f * np.array(TINT[theme], np.float32), 0, 1)
        # 본체와 떨어진 먼지 점은 지운다
        nb, lb, st, _ = cv2.connectedComponentsWithStats((a > .35).astype(np.uint8), connectivity=8)
        keep = np.isin(lb, [k for k in range(1, nb) if st[k][4] > a.size * .00022]).astype(np.uint8); a = a * cv2.dilate(keep, np.ones((5, 5), np.uint8))
        p = np.dstack([f * a[..., None], a]).astype(np.float32); ys, xs = np.where(a > .04); p = p[max(0, ys.min() - 2):ys.max() + 3, max(0, xs.min() - 2):xs.max() + 3]
        k = LONG / max(p.shape[:2]); p = cv2.resize(p, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
        if n > 8 and (theme, n) != WEB:
            # 벽에 지는 그림자: 오른쪽 아래로 조금 번진다
            e = 12; p = cv2.copyMakeBorder(p, 0 if n in (11, 12) and theme != 'castle' else 4, e, 4, e, cv2.BORDER_CONSTANT); s = cv2.GaussianBlur(cv2.warpAffine(p[..., 3], np.float32([[1, 0, 5], [0, 1, 7]]), (p.shape[1], p.shape[0])), (0, 0), 3.4) * .6
            p[..., 3] = p[..., 3] + s * (1 - p[..., 3])
        al = p[..., 3:4]; q = np.dstack([np.clip(p[..., :3] / np.maximum(al, 1e-3), 0, 1), al[..., 0]]); os.makedirs(OUT, exist_ok=True)
        Image.fromarray((np.clip(q, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(os.path.join(OUT, f'{theme}_{n}.webp'), quality=84, method=6, alpha_quality=90)


if __name__ == '__main__':
    for t in ('dungeon', 'castle', 'inferno'): cut(t)
