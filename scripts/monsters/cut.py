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


def piece(im, i, j, kind, rows=3, blue=False):
    """통그림에서 한 칸을 떼어 배경을 걷는다"""
    H, W = im.shape[:2]; c = im[H * j // rows + MARGIN:H * (j + 1) // rows - MARGIN, W * i // 4 + MARGIN:W * (i + 1) // 4 - MARGIN]; f, a = lobby.key(c[..., [0, 2, 1]] if blue else c)
    # 파란 배경은 초록과 파랑을 바꿔서 같은 길로 걷는다
    f = f[..., [0, 2, 1]].copy() if blue else calm(f, kind)
    if blue: f[..., 2] = np.minimum(f[..., 2], np.minimum((f[..., 0] + f[..., 1]) / 2, f[..., 1] + .03) + .01)
    # 가장자리에서 초록을 걷고 남은 보랏빛
    edge = cv2.dilate((a < .97).astype(np.uint8), np.ones((7, 7), np.uint8)) > 0; over = np.maximum(np.minimum(f[..., 0], f[..., 2]) - f[..., 1], 0) * edge; f[..., 0] -= over; f[..., 2] -= over
    # 윤곽 바로 바깥의 반투명한 점은 안쪽 윤곽선의 색을 쓴다 (밝은 테가 남지 않게)
    s = (a > .96).astype(np.float32); near = cv2.GaussianBlur(s, (0, 0), 1.1); ink = cv2.GaussianBlur(f * s[..., None], (0, 0), 1.1) / np.maximum(near, 1e-3)[..., None]; t = (np.clip((.96 - a) / .1, 0, 1) * np.clip(near / .12, 0, 1))[..., None]; f = f * (1 - t) + np.minimum(f, ink) * t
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


def place(p, k, cx=None, foot=None, base=FOOT):
    """k배로 줄여 512 칸에 놓는다: cx는 조각에서 몸의 가운데, foot은 발바닥의 높이 (없으면 잰다), base는 발이 놓일 높이"""
    a = p[..., 3]; ys, xs = np.where(a > .35); cx = float(np.clip((a.sum(0) * np.arange(a.shape[1])).sum() / a.sum(), xs.max() - SIZE / 2 / k + 5, xs.min() + SIZE / 2 / k - 5)) if cx is None else cx; foot = ys.max() if foot is None else foot
    q = np.dstack([p[..., :3] * a[..., None], a]); m = np.float32([[k, 0, SIZE / 2 - cx * k], [0, k, base + .5 - (foot + .5) * k]])
    q = cv2.GaussianBlur(q, (0, 0), .35) if k < .97 else q; q = cv2.warpAffine(q, m, (SIZE, SIZE), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT); al = np.clip(q[..., 3:4], 0, 1)
    return np.dstack([np.clip(q[..., :3] / np.maximum(al, 1e-3), 0, 1), al[..., 0]])


def dusk(q, parts):
    """뒤쪽 다리와 꼬리가 옅은 잿빛으로 그려진 곳을 몸과 어울리게 어둡게 한다 (512 칸 안의 네모들)"""
    if not parts: return q
    m = np.zeros(q.shape[:2], np.float32)
    for x0, y0, x1, y1 in parts: m[y0:y1, x0:x1] = 1
    c = q[..., :3]; gray = np.clip((.12 - (c.max(2) - c.min(2))) / .05, 0, 1) * np.clip((c.mean(2) - .1) / .1, 0, 1); k = cv2.GaussianBlur(m * gray, (0, 0), 1.2)[..., None]
    q = q.copy(); q[..., :3] = c * (1 - k) + c * np.float32([.56, .5, .52]) * k; return q


def onehand(q):
    """재의 주술사의 공격: 소매 아래에 하나 더 그려진 손을 지우고 소매 끝을 잇는다. 지팡이의 연기는 잿빛으로 옅게 흩는다"""
    q = q.copy(); m = np.zeros(q.shape[:2], np.uint8); cv2.fillPoly(m, [np.int32([(371, 242), (377, 241), (385, 253), (396, 262), (413, 270), (427, 327), (385, 327), (387, 288), (381, 273), (375, 256)])], 1); q[..., 3] *= 1 - cv2.GaussianBlur(m.astype(np.float32), (0, 0), .5)
    line = np.zeros(q.shape[:2], np.uint8); cv2.polylines(line, [np.int32([(371, 242), (374, 255), (379, 271), (381, 283)]) * 8], False, 255, 2, cv2.LINE_AA, 3); k = line.astype(np.float32)[..., None] / 255; q[..., :3] = q[..., :3] * (1 - k) + .04 * k; q[..., 3] = np.maximum(q[..., 3], k[..., 0])
    yy, xx = np.mgrid[0:q.shape[0], 0:q.shape[1]]; solid = cv2.dilate((q[..., 3] > .85).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0; thin = ~solid
    q[..., 3] = np.where(thin, q[..., 3] * np.clip((q[..., 3] - .22) / .45, 0, 1), q[..., 3]); l = q[..., :3].mean(2); smoke = ((yy < 105) & (xx < 275) & (thin | (l > .5)))[..., None]; q[..., :3] = np.where(smoke, l[..., None] * np.float32([1.02, 1, .97]), q[..., :3]); return q


def behind(p, src, poly, move, k, top=0, dim=1., fire=False):
    """다른 칸(src)의 poly 안쪽을 k배로 옮겨(move: poly 첫 점이 갈 자리) 몸 뒤에 붙인다. top만큼 위를 넓힌다. fire면 불꽃만 옮긴다"""
    H, W = src.shape[:2]; m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [np.int32(poly)], 1); q = src.copy(); q[..., 3] *= cv2.GaussianBlur(m.astype(np.float32), (0, 0), .6)
    if fire: q[..., 3] *= cv2.GaussianBlur(np.clip((q[..., 0] - q[..., 2] - .3) / .15, 0, 1) * np.clip((q[..., 0] - .55) / .15, 0, 1), (0, 0), .7)
    q = np.dstack([q[..., :3] * q[..., 3:] * dim, q[..., 3]]); p = cv2.copyMakeBorder(p, top, 0, 0, 0, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0))
    q = np.clip(cv2.warpAffine(q, np.float32([[k, 0, move[0] - poly[0][0] * k], [0, k, move[1] + top - poly[0][1] * k]]), (W, H + top), flags=cv2.INTER_CUBIC), 0, 1); a = p[..., 3:]; c = p[..., :3] * a + q[..., :3] * (1 - a); oa = a + q[..., 3:] * (1 - a)
    return np.dstack([np.clip(c / np.maximum(oa, 1e-3), 0, 1), oa[..., 0]]).astype(np.float32)


# 통그림에서 빠진 것을 같은 몬스터의 뒷모습에서 가져온다: 불씨 도깨비의 머리 불꽃 · 대장군의 등짐
PATCH = {
    'emberWisp_attack': dict(poly=[(180, 186), (172, 60), (240, 25), (330, 60), (322, 186)], move=(192, 104), k=.98, top=90, fire=True),
    'warlordAskar_attack': dict(poly=[(164, 80), (204, 53), (257, 69), (273, 48), (352, 53), (386, 117), (378, 159), (347, 170), (343, 239), (309, 262), (246, 262), (209, 239), (204, 143), (170, 127)], move=(170, 148), k=1, dim=.8),
}


def dye(q, poly, rgb):
    """poly 안쪽(512 칸)의 초록 도는 천을 rgb 빛깔로 물들인다 (살갗과 같은 색으로 그려진 치마)"""
    m = np.zeros(q.shape[:2], np.uint8); cv2.fillPoly(m, [np.int32(poly)], 1); c = q[..., :3]; k = cv2.GaussianBlur(m * np.clip((c[..., 1] - c[..., 2] - .01) / .04, 0, 1).astype(np.float32), (0, 0), .7)[..., None]
    return np.dstack([np.clip(c * (1 - k) + c.mean(2, keepdims=True) * np.float32(rgb) * k, 0, 1), q[..., 3]])


def tone(q, t):
    """앞모습보다 밝고 붉게 그려진 살갗과 날개를 가라앉히고, 갑옷은 조금 누렇게 한다"""
    c = q[..., :3]; l = c.mean(2, keepdims=True)
    if 'all' in t: return np.dstack([np.clip((c * (1 - t['all'][0]) + l * t['all'][0]) * t['all'][1], 0, 1), q[..., 3]])
    r = np.clip((c[..., 0] - c[..., 1] - .05) / .08, 0, 1)[..., None]; a = (c * (1 - t['gray']) + l * t['gray']) * t['dark']; return np.dstack([np.clip(a * r + c * np.float32(t['warm']) * (1 - r), 0, 1), q[..., 3]])


def cut(sheet, out=OUT):
    im = icons.unstar(np.asarray(Image.open(os.path.join(HERE, 'sheets', sheet + '.webp')).convert('RGB')).astype(np.float32))
    four = int(sheet in C.FOUR)    # 맨 윗줄이 앞모습인 장
    for i, (kind, _, _) in enumerate(C.SHEETS[sheet]):
        for j, v in enumerate(C.VIEWS):
            if v == 'attack' and sheet in C.DONE: continue    # 이미 있는 그림
            fit = C.FIT.get(f'{kind}_{v}', {}); p = piece(im, i, j + four, kind, 3 + four, sheet in C.BLUE_BG); p = sabre(p, piece(im, i, 1, kind)) if f'{kind}_{v}' == 'vampireNoble_attack' else p; p = behind(p, piece(im, i, 1 + four, kind, 3 + four, sheet in C.BLUE_BG), **PATCH[f'{kind}_{v}']) if f'{kind}_{v}' in PATCH else p; q = dusk(place(p, **{'k': 1.087 if four else .966, **fit}), C.DUSK.get(f'{kind}_{v}', [])); q = dye(q, *C.DYE[f'{kind}_{v}']) if f'{kind}_{v}' in C.DYE else q; q = onehand(q) if f'{kind}_{v}' == 'ashShaman_attack' else q; t = C.TONE.get(f'{kind}_{v}', C.TONE.get(kind)); q = tone(q, t) if t else q; f = os.path.join(out, f'{kind}_{v}.webp')
            Image.fromarray((q * 255 + .5).astype(np.uint8), 'RGBA').save(f, quality=84, method=6, alpha_quality=90)


if __name__ == '__main__':
    for s in sys.argv[1:] or [n for n in C.SHEETS if os.path.exists(os.path.join(HERE, 'sheets', n + '.webp'))]: cut(s)
