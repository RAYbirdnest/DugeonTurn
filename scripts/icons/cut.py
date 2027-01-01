"""전투 단추 그림: 제미나이가 그린 열두 칸 두 장(scripts/icons/sheets/melee.webp, far.webp)을 잘라 public/assets/skills/<이름>.webp로 낸다.
칸 순서는 cells.py. 오른쪽 아래의 반투명한 별 표시는 star.png(잰 투명도)로 걷어 낸다.
python3 scripts/icons/cut.py"""
import os, sys
import cv2, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from cells import FAR, MELEE
OUT = os.path.join(HERE, '..', '..', 'public', 'assets', 'skills'); SIZE = 192
STAR = np.asarray(Image.open(os.path.join(HERE, 'star.png')).convert('L')).astype(np.float32) / 255


def unstar(im):
    """별은 흰빛이 반쯤 섞인 것이다: 섞인 만큼 되돌린다. 자리는 가장 매끈해지는 곳으로 맞춘다"""
    H, W = im.shape[:2]; n = STAR.shape[0]; best = None
    for dy in range(-3, 4):
        for dx in range(-3, 4):
            y, x = H - 112 - n // 2 + dy, W - 112 - n // 2 + dx; a = STAR[..., None]; p = im[y:y + n, x:x + n]; q = np.clip((p - 255 * a) / (1 - a), 0, 255)
            g = cv2.GaussianBlur(q, (0, 0), 1); e = np.abs(np.diff(g, axis=0)).sum() + np.abs(np.diff(g, axis=1)).sum()
            if best is None or e < best[0]: best = (e, y, x, q)
    _, y, x, q = best; im = im.copy(); edge = ((cv2.dilate(STAR, np.ones((5, 5))) - cv2.erode(STAR, np.ones((5, 5)))) > .12).astype(np.uint8) * 255
    im[y:y + n, x:x + n] = cv2.inpaint(q.astype(np.uint8), edge, 4, cv2.INPAINT_TELEA); return im


def cut(name, cells):
    im = unstar(np.asarray(Image.open(os.path.join(HERE, 'sheets', name + '.webp')).convert('RGB')).astype(np.float32)); H, W = im.shape[:2]
    for i, c in enumerate(cells):
        x0, x1 = W * (i % 4) // 4, W * (i % 4 + 1) // 4; y0, y1 = H * (i // 4) // 3, H * (i // 4 + 1) // 3; m = 9
        p = im[y0 + m:y1 - m, x0 + m:x1 - m]; p = cv2.resize(p, (SIZE, SIZE), interpolation=cv2.INTER_AREA)
        # 작게 보이므로 윤곽을 조금 또렷하게
        p = np.clip(p + (p - cv2.GaussianBlur(p, (0, 0), 1.1)) * .45, 0, 255)
        Image.fromarray((p + .5).clip(0, 255).astype(np.uint8)).save(os.path.join(OUT, c + '.webp'), quality=84, method=6)


if __name__ == '__main__':
    cut('melee', MELEE); cut('far', FAR)
