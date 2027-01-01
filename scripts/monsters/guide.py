"""몬스터 옆 · 뒤 · 공격 그림의 밑그림 (제미나이에게 함께 보낸다).
python3 scripts/monsters/guide.py <내보낼 폴더> [장 이름 …]
cells.py의 FOUR에 적힌 장은 한 장(<번호>_밑그림)으로 낸다: 맨 윗줄은 완성된 앞모습, 아래 세 줄은 자세만 보이는 몸.
자세 본은 scripts/monsters/poses/<몬스터>_<모습>.webp가 있으면 그것을 쓴다.
그 밖의 장은 <번호>_자세: 초록 칸에 자세만 보이는 단순한 몸 · <번호>_모습: 윗줄은 네 마리의 앞모습, 아랫줄은 이미 만든 고블린의 앞 · 옆 · 뒤 · 공격"""
import os, sys
import cv2, numpy as np
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from cells import BLUE_BG, DONE, FOUR, SHEETS, VIEWS
M = os.path.join(HERE, '..', '..', 'public', 'assets', 'monsters'); S = 600; GREEN = (0, 255, 0)
NAMES = {'castle1': '몬스터_성1', 'castle2': '몬스터_성2', 'inferno1': '몬스터_심연1', 'inferno2': '몬스터_심연2', 'boss1': '몬스터_보스1', 'boss2': '몬스터_보스2', 'named': '몬스터_이름난적', 'boss3': '몬스터_보스3'}


def load(n): return np.asarray(Image.open(os.path.join(M, n + '.webp')).convert('RGBA')).astype(np.float32) / 255


def tint(n):
    """그 몬스터의 대표 빛깔 (조금 밝게)"""
    p = load(n); m = p[..., 3] > .8; c = p[..., :3][m].mean(0); return np.clip(c / max(c.max(), .01) * .62, 0, 1)


def body(p, color, lo=.45, hi=1.25, steps=4):
    """세부를 지우고 몇 단계 명암만 남긴 몸"""
    a = p[..., 3]; g = cv2.GaussianBlur((p[..., :3].mean(2) * a), (0, 0), 7) / np.maximum(cv2.GaussianBlur(a, (0, 0), 7), .05)
    m = a > .5; l, h = np.percentile(g[m], (8, 92)); t = np.clip((g - l) / max(h - l, .01), 0, 1); t = np.round(t * (steps - 1)) / (steps - 1); t = cv2.GaussianBlur(t, (0, 0), 1.2)
    return np.dstack([np.clip(color[None, None] * (lo + (hi - lo) * t)[..., None], 0, 1), (a > .45).astype(np.float32)])


def flat(p, color):
    """뒤에서 본 윤곽: 앞모습의 거울, 안은 비운다"""
    a = (p[:, ::-1, 3] > .45).astype(np.float32); H = a.shape[0]; t = np.linspace(.95, .6, H)[:, None] * np.ones_like(a); edge = a - cv2.erode(a, np.ones((9, 9))); t = t * (1 - edge * .45)
    return np.dstack([np.clip(color[None, None] * t[..., None], 0, 1), a])


def pose(kind, view, base):
    c = tint(kind); own = load(kind)
    own_pose = os.path.join(HERE, 'poses', f'{kind}_{view}.webp')
    if os.path.exists(own_pose): return body(np.asarray(Image.open(own_pose).convert('RGBA')).astype(np.float32) / 255, c, lo=.74, hi=1.06, steps=3)
    if view == 'back': return flat(own, c)
    if base == '@':
        p = own
        if view == 'side': q = cv2.resize(p, (int(p.shape[1] * .55), p.shape[0]), interpolation=cv2.INTER_AREA); k = (p.shape[1] - q.shape[1]) // 2; z = np.zeros_like(p); z[:, k:k + q.shape[1]] = q; p = z
        return body(p, c)
    return body(load(f'{base}_{view}'), c)


def put(o, p, x, y, size):
    im = Image.fromarray((np.clip(p, 0, 1) * 255).astype(np.uint8), 'RGBA').resize((size, size), Image.LANCZOS); o.paste(im, (round(x), round(y)), im)


def four(name, out):
    """맨 윗줄에 완성된 앞모습, 아래로 옆 · 뒤 · 공격의 자세"""
    o = Image.new('RGB', (S * 4, S * 4), (0, 0, 255) if name in BLUE_BG else GREEN); d = ImageDraw.Draw(o)
    for i, (kind, side, atk) in enumerate(SHEETS[name]):
        put(o, load(kind), i * S + 24, 24, S - 48)
        for j, b in enumerate((side, '', atk)): put(o, load(f'{kind}_attack') if j == 2 and name in DONE else pose(kind, VIEWS[j], b), i * S + 24, (j + 1) * S + 24, S - 48)
    for i in range(1, 4): d.rectangle((i * S - 6, 0, i * S + 5, S * 4), fill='#000'); d.rectangle((0, i * S - 6, S * 4, i * S + 5), fill='#000')
    o.save(os.path.join(out, NAMES[name] + '_밑그림.png'))


def sheet(name, out):
    if name in FOUR: return four(name, out)
    cells = SHEETS[name]; o = Image.new('RGB', (S * 4, S * 3), GREEN)
    for i, (kind, side, atk) in enumerate(cells):
        for j, (v, b) in enumerate((('side', side), ('back', ''), ('attack', atk))): put(o, pose(kind, v, b), i * S + 24, j * S + 24, S - 48)
    d = ImageDraw.Draw(o)
    for i in range(1, 4): d.rectangle((i * S - 6, 0, i * S + 5, S * 3), fill='#000')
    for j in range(1, 3): d.rectangle((0, j * S - 6, S * 4, j * S + 5), fill='#000')
    o.save(os.path.join(out, NAMES[name] + '_자세.png'))
    r = Image.new('RGB', (2400, 1130), '#6c655b'); d = ImageDraw.Draw(r)
    for i, (kind, _, _) in enumerate(cells): put(r, load(kind), i * 600 + 10, 10, 580)
    d.rectangle((0, 604, 2400, 1130), fill='#3c3832'); d.rectangle((0, 600, 2400, 611), fill='#000')
    for i, n in enumerate(('goblin', 'goblin_side', 'goblin_back', 'goblin_attack')): put(r, load(n), i * 600 + 60, 636, 480)
    r.save(os.path.join(out, NAMES[name] + '_모습.png'))


if __name__ == '__main__':
    for n in sys.argv[2:] or SHEETS: sheet(n, sys.argv[1])
