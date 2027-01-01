"""로비 모험가 전신: 제미나이가 그린 두 장(scripts/lobby/sheets/hero1.webp 네 명, hero2.webp 다섯 명, 초록 배경)을 잘라
public/assets/heroes/<초상화 이름>.webp로 낸다. 높이는 모두 같고, 발이 그림의 맨 아래에 닿는다.
python3 scripts/lobby/cut.py"""
import importlib.util, os
import cv2, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', '..', 'public', 'assets', 'heroes')
spec = importlib.util.spec_from_file_location('icons_cut', os.path.join(HERE, '..', 'icons', 'cut.py')); icons = importlib.util.module_from_spec(spec); spec.loader.exec_module(icons)
HIGH = 900    # 내보내는 높이
# 장마다: 이름들 · 서 있는 사람의 키(그림 높이에 견준 값, 발끝부터 가장 큰 사람의 머리끝까지)
SHEETS = {'hero1': (['adv0', 'adv1', 'adv2', 'adv3'], .942), 'hero2': (['warrior', 'barbarian', 'rogue', 'ranger', 'mage'], .776)}


def key(c):
    c = c.astype(np.float32); bg = np.median(c[:24].reshape(-1, 3), axis=0); r, g, b = c[..., 0], c[..., 1], c[..., 2]
    ex = g - np.maximum(r, b); full = bg[1] - max(bg[0], bg[2]); a = 1 - np.clip((ex - 26) / (full - 44), 0, 1); a = np.clip((a - .07) / .9, 0, 1)
    f = (c - (1 - a)[..., None] * bg) / np.maximum(a, .07)[..., None]; f = np.clip(f, 0, 255) / 255
    # 가장자리에 밴 초록만 걷는다 (옷의 이끼색은 둔다)
    edge = cv2.dilate((a < .97).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    f[..., 1] = np.where(edge, np.minimum(f[..., 1], (f[..., 0] + f[..., 2]) / 2 + .02), f[..., 1]); return f, a


def cut(sheet):
    names, tall = SHEETS[sheet]; im = icons.unstar(np.asarray(Image.open(os.path.join(HERE, 'sheets', sheet + '.webp')).convert('RGB')).astype(np.float32)); H, W = im.shape[:2]; n = len(names); k = HIGH / (H * tall)
    for i, name in enumerate(names):
        f, a = key(im[4:H - 4, W * i // n + 9:W * (i + 1) // n - 9])
        nb, lb, st, _ = cv2.connectedComponentsWithStats((a > .3).astype(np.uint8), connectivity=8); big = np.isin(lb, [j for j in range(1, nb) if st[j][4] > 260]).astype(np.uint8); a = a * cv2.dilate(big, np.ones((7, 7), np.uint8))
        p = np.dstack([f * a[..., None], a]).astype(np.float32); ys, xs = np.where(a > .2); p = p[:ys.max() + 2, xs.min():xs.max() + 1]
        p = cv2.resize(p, None, fx=k, fy=k, interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC); h = p.shape[0]; p = p[max(0, h - HIGH):] if h >= HIGH else cv2.copyMakeBorder(p, HIGH - h, 0, 0, 0, cv2.BORDER_CONSTANT)
        al = np.clip(p[..., 3:4], 0, 1); q = np.dstack([np.clip(p[..., :3] / np.maximum(al, 1e-3), 0, 1), al[..., 0]]); os.makedirs(OUT, exist_ok=True)
        Image.fromarray((q * 255 + .5).astype(np.uint8), 'RGBA').save(os.path.join(OUT, name + '.webp'), quality=84, method=6, alpha_quality=90); print(name, q.shape[1], q.shape[0], os.path.getsize(os.path.join(OUT, name + '.webp')) // 1024, 'KB')


if __name__ == '__main__':
    for s in SHEETS: cut(s)
