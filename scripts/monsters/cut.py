"""몬스터의 옆 · 뒤 · 공격 그림: 제미나이가 그린 통그림(scripts/monsters/sheets/<장>.webp, 초록 배경, 순서는 cells.py)을 오려
public/assets/monsters/<몬스터>_side · _back · _attack.webp로 낸다. 512 칸, 발은 y=491, 몸의 가운데는 x=256, 키는 앞모습과 같다.
python3 scripts/monsters/cut.py [장 이름 …]"""
import importlib.util, os, sys
import cv2, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', '..', 'public', 'assets', 'monsters')


def tool(name):
    spec = importlib.util.spec_from_file_location(name + '_cut', os.path.join(HERE, '..', name, 'cut.py')); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m


def cells():
    spec = importlib.util.spec_from_file_location('monster_cells', os.path.join(HERE, 'cells.py')); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m


C = cells(); icons = tool('icons'); lobby = tool('lobby')
SIZE, FOOT, MARGIN = 512, 491, 9


def calm(f, kind):
    """배경의 초록이 옅은 그늘과 먼 다리에 밴 것을 걷는다. 푸른 몬스터의 하늘빛과 이끼 낀 가죽의 누런 초록은 둔다"""
    r, g, b = f[..., 0], f[..., 1], f[..., 2]; top = np.maximum(r, b) + .02
    if kind not in C.BLUE: top = np.where(b >= r * .97, (r + b) / 2 + .01, top)
    f = f.copy(); f[..., 1] = np.minimum(g, top); return f


def piece(im, i, j, kind, rows=3):
    """통그림에서 한 칸을 떼어 배경을 걷는다"""
    H, W = im.shape[:2]; c = im[H * j // rows + MARGIN:H * (j + 1) // rows - MARGIN, W * i // 4 + MARGIN:W * (i + 1) // 4 - MARGIN]; f, a = lobby.key(c)
    f = calm(f, kind)
    # 가장자리에서 초록을 걷고 남은 보랏빛
    edge = cv2.dilate((a < .97).astype(np.uint8), np.ones((7, 7), np.uint8)) > 0; over = np.maximum(np.minimum(f[..., 0], f[..., 2]) - f[..., 1], 0) * edge; f[..., 0] -= over; f[..., 2] -= over
    if kind in C.GLOW:
        # 촛불 둘레의 번진 빛은 은은하게 사라지게 한다
        flame = ((f[..., 0] > .8) & (f[..., 0] - f[..., 2] > .35) & (a > .8)).astype(np.float32); near = np.clip(cv2.GaussianBlur(flame, (0, 0), 11) * 5, 0, 1); soft = a < .8
        solid = cv2.dilate((a > .8).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0; a = np.where(soft & ~solid, a * near * .8, a)
        return np.dstack([f, a]).astype(np.float32)
    nb, lb, st, _ = cv2.connectedComponentsWithStats((a > .3).astype(np.uint8), connectivity=8); big = np.isin(lb, [k for k in range(1, nb) if st[k][4] > 60]).astype(np.uint8)
    return np.dstack([f, a * cv2.dilate(big, np.ones((7, 7), np.uint8))]).astype(np.float32)


def sabre(p, back):
    """흡혈귀 귀족의 공격: 넓은 단검처럼 그려진 칼날을 뒷모습의 가는 곡도 날로 바꾼다. 금빛 날밑도 은빛으로 맞춘다"""
    p = p.copy(); H, W = p.shape[:2]; yy, xx = np.mgrid[0:H, 0:W]
    old = np.zeros((H, W), np.uint8); cv2.fillPoly(old, [np.int32([(10, 50), (100, 78), (160, 125), (164, 131), (177, 132), (172, 166), (164, 159), (152, 162), (10, 115)])], 1); p[..., 3] *= 1 - cv2.GaussianBlur(old.astype(np.float32), (0, 0), .6)
    gold = (p[..., 0] - p[..., 2] > .12) & (xx < 192) & (yy > 100) & (yy < 204); l = p[..., :3].mean(2); steel = np.dstack([l * 1.12, l * 1.11, l * 1.08]); g = cv2.GaussianBlur(gold.astype(np.float32), (0, 0), .7)[..., None] * .9; p[..., :3] = p[..., :3] * (1 - g) + np.clip(steel, 0, 1) * g
    m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [np.int32([(391, 352), (407, 338), (470, 425), (525, 490), (500, 490), (461, 447), (452, 438)])], 1); blade = back.copy(); blade[..., 3] *= m
    b0, t0 = np.float32((400, 346)), np.float32((509, 480)); b1, t1 = np.float32((182, 151)), np.float32((26, 74)); u0 = (t0 - b0) / np.linalg.norm(t0 - b0); u1 = (t1 - b1) / np.linalg.norm(t1 - b1); n0 = np.float32((-u0[1], u0[0])); n1 = np.float32((u1[1], -u1[0]))
    M = cv2.getAffineTransform(np.float32([b0, t0, b0 + n0 * 50]), np.float32([b1, t1, b1 + n1 * 50 * 1.35])); q = np.dstack([blade[..., :3] * blade[..., 3:], blade[..., 3]]); q = cv2.warpAffine(q, M, (W, H), flags=cv2.INTER_CUBIC); qa = np.clip(q[..., 3:], 0, 1)
    a = p[..., 3:]; c = p[..., :3] * a + q[..., :3] * (1 - a); oa = a + qa * (1 - a); return np.dstack([np.clip(c / np.maximum(oa, 1e-3), 0, 1), oa[..., 0]]).astype(np.float32)


def place(p, k, cx=None, foot=None):
    """k배로 줄여 512 칸에 놓는다: cx는 조각에서 몸의 가운데, foot은 발바닥의 높이 (없으면 잰다)"""
    a = p[..., 3]; ys, xs = np.where(a > .35); cx = float(np.clip((a.sum(0) * np.arange(a.shape[1])).sum() / a.sum(), xs.max() - SIZE / 2 / k + 5, xs.min() + SIZE / 2 / k - 5)) if cx is None else cx; foot = ys.max() if foot is None else foot
    q = np.dstack([p[..., :3] * a[..., None], a]); m = np.float32([[k, 0, SIZE / 2 - cx * k], [0, k, FOOT + .5 - (foot + .5) * k]])
    q = cv2.GaussianBlur(q, (0, 0), .35) if k < .97 else q; q = cv2.warpAffine(q, m, (SIZE, SIZE), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT); al = np.clip(q[..., 3:4], 0, 1)
    return np.dstack([np.clip(q[..., :3] / np.maximum(al, 1e-3), 0, 1), al[..., 0]])


def dusk(q, parts):
    """뒤쪽 다리와 꼬리가 옅은 잿빛으로 그려진 곳을 몸과 어울리게 어둡게 한다 (512 칸 안의 네모들)"""
    if not parts: return q
    m = np.zeros(q.shape[:2], np.float32)
    for x0, y0, x1, y1 in parts: m[y0:y1, x0:x1] = 1
    c = q[..., :3]; gray = np.clip((.12 - (c.max(2) - c.min(2))) / .05, 0, 1) * np.clip((c.mean(2) - .1) / .1, 0, 1); k = cv2.GaussianBlur(m * gray, (0, 0), 1.2)[..., None]
    q = q.copy(); q[..., :3] = c * (1 - k) + c * np.float32([.56, .5, .52]) * k; return q


def cut(sheet, out=OUT):
    im = icons.unstar(np.asarray(Image.open(os.path.join(HERE, 'sheets', sheet + '.webp')).convert('RGB')).astype(np.float32))
    four = int(sheet in C.FOUR)    # 맨 윗줄이 앞모습인 장
    for i, (kind, _, _) in enumerate(C.SHEETS[sheet]):
        for j, v in enumerate(C.VIEWS):
            fit = C.FIT.get(f'{kind}_{v}', {}); p = piece(im, i, j + four, kind, 3 + four); p = sabre(p, piece(im, i, 1, kind)) if f'{kind}_{v}' == 'vampireNoble_attack' else p; q = dusk(place(p, **{'k': .966, **fit}), C.DUSK.get(f'{kind}_{v}', [])); f = os.path.join(out, f'{kind}_{v}.webp')
            Image.fromarray((q * 255 + .5).astype(np.uint8), 'RGBA').save(f, quality=84, method=6, alpha_quality=90)


if __name__ == '__main__':
    for s in sys.argv[1:] or [n for n in C.SHEETS if os.path.exists(os.path.join(HERE, 'sheets', n + '.webp'))]: cut(s)
