"""밑그림의 자세 본 만들기: 이미 있는 몬스터의 자세에 그 몬스터의 왕관 · 두건 · 무기 윤곽을 얹는다 (밑그림에 없는 것은 그림에서도 빠지기 때문).
python3 scripts/monsters/poses.py → scripts/monsters/poses/<몬스터>_<모습>.webp. 자리는 모두 512 칸 기준이다."""
import math, os
import cv2, numpy as np
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); M = os.path.join(HERE, '..', '..', 'public', 'assets', 'monsters'); N = 512


def load(n):
    p = np.asarray(Image.open(os.path.join(M, n + '.webp')).convert('RGBA')).astype(np.float32) / 255; p[..., :3] *= p[..., 3:]; return p


def over(a, b): return b + a * (1 - b[..., 3:])
def warp(p, m): return np.clip(cv2.warpAffine(p, np.float32(m), (N, N), flags=cv2.INTER_LINEAR), 0, 1)
def small(p, k): return warp(p, [[k, 0, 256 * (1 - k)], [0, k, 491 * (1 - k)]])


def mask(p, poly, keep=True):
    m = np.zeros((N, N), np.uint8); cv2.fillPoly(m, [np.int32(poly)], 1); return p * (m if keep else 1 - m)[..., None]


def box(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def put(base, part, at, to, k=1., deg=0., flip=False, sx=1.):
    """part의 at 자리가 to에 오도록 k배 · deg도(시계 방향) 돌려 얹는다"""
    c, s = math.cos(math.radians(deg)) * k, math.sin(math.radians(deg)) * k; f = (-1 if flip else 1) * sx; a = [[c * f, -s], [s * f, c]]
    return over(base, warp(part, [[a[0][0], a[0][1], to[0] - a[0][0] * at[0] - a[0][1] * at[1]], [a[1][0], a[1][1], to[1] - a[1][0] * at[0] - a[1][1] * at[1]]]))


def save(n, p):
    a = np.clip(p[..., 3:], 0, 1); q = np.dstack([np.clip(p[..., :3] / np.maximum(a, 1e-3), 0, 1), a[..., 0]]); Image.fromarray((q * 255 + .5).astype(np.uint8), 'RGBA').resize((384, 384), Image.LANCZOS).save(os.path.join(HERE, 'poses', n + '.webp'), quality=70, method=6)


K = .9
def at(x, y, k=K): return 256 + (x - 256) * k, 491 - (491 - y) * k    # small()로 줄인 뒤의 자리


def draw(fn):
    Z = 3; im = Image.new('RGBA', (N * Z, N * Z)); d = ImageDraw.Draw(im); fn(lambda p, c: d.polygon([(x * Z, y * Z) for x, y in p], fill=(c, c, c, 255)), lambda b, c: d.ellipse([v * Z for v in b], fill=(c, c, c, 255)), lambda p, w, c: d.line([(x * Z, y * Z) for x, y in p], fill=(c, c, c, 255), width=w * Z, joint='curve'))
    p = np.asarray(im.resize((N, N), Image.LANCZOS)).astype(np.float32) / 255; p[..., :3] *= p[..., 3:]; return p


def main():
    hood = mask(load('cultist_side'), [(205, 48), (330, 48), (345, 100), (338, 150), (300, 165), (240, 160), (205, 120)])
    # 고블린 두목 그루크: 왕관과 칼 두 자루
    own = load('namedGoblin'); crown = mask(own, box(200, 26, 292, 100)); head = mask(own, box(166, 26, 332, 170)); blade = mask(own, [(352, 300), (380, 250), (420, 200), (440, 140), (462, 140), (456, 220), (420, 280), (385, 325), (355, 325)])
    p = put(small(load('goblin_side'), K), crown, (246, 97), at(350, 60), .95, 12, sx=.85); save('namedGoblin_side', put(p, blade, (365, 305), at(415, 290), .8, 40))
    p = put(small(load('goblin_attack'), K), head, (248, 165), at(266, 172), 1.18); save('namedGoblin_attack', put(p, blade, (365, 305), at(452, 275), .9, -42))
    # 식인귀 모르그 · 울부짖는 에델: 왕관
    own = load('namedGhoul'); crown = mask(own, box(212, 26, 302, 88)); head = mask(own, box(210, 26, 304, 165)); save('namedGhoul_side', put(small(load('ghoul_side'), K), crown, (258, 86), at(385, 55), .95, 14, sx=.85)); save('namedGhoul_attack', put(small(load('ghoul_attack'), .93), head, (258, 160), at(262, 158, .93), 1.05))
    own = load('namedWraith'); crown = mask(own, box(206, 26, 294, 96)); pad = mask(own, box(178, 105, 340, 190)); save('namedWraith_side', put(small(load('wraith_side'), K), crown, (250, 94), at(312, 62), .95, 8, sx=.85)); save('namedWraith_attack', put(small(load('wraith_attack'), K), crown, (250, 94), at(255, 78), .95))
    # 영주 발레리안: 도끼창과 왕관 투구
    own = load('lordValerian'); head = mask(own, box(258, 36, 334, 152)); crown = mask(own, box(258, 36, 334, 100)); axe = mask(own, [(78, 24), (175, 24), (215, 80), (205, 130), (190, 205), (196, 300), (174, 300), (165, 215), (110, 235), (100, 160), (78, 120)])
    p = mask(load('cultist_side'), box(350, 0, 511, 118), False); p = put(small(p, .86), axe, (186, 290), at(386, 215, .86), .86, 8, True); save('lordValerian_side', put(p, head, (296, 140), at(288, 140, .86), 1.0, 6, sx=.9))
    p = mask(load('orc_attack'), [(232, 0), (372, 0), (372, 120), (318, 128), (285, 96), (232, 90)], False); p = put(small(p, .84), axe, (186, 290), at(300, 88, .84), .8, 62); save('lordValerian_attack', put(p, head, (296, 150), at(262, 175, .84), 1.05))
    # 잿빛 처형자: 끝이 네모난 대검과 두건
    own = load('ashExecutioner'); sword = mask(own, [(72, 226), (100, 226), (160, 262), (176, 240), (200, 262), (250, 300), (430, 352), (446, 380), (425, 402), (408, 446), (385, 412), (190, 350), (152, 322), (150, 285), (78, 252)]); head = mask(own, box(214, 26, 304, 128))
    p = put(small(load('hollowArmor_side'), K), sword, (165, 290), at(190, 300), .92, -5); save('ashExecutioner_side', put(p, hood, (275, 155), at(280, 130), 1.0))
    p = mask(load('hollowArmor_attack'), [(150, 100), (165, 60), (420, 0), (430, 20), (200, 140)], False); p = put(small(p, .86), sword, (120, 255), at(112, 138, .86), .8, -63); save('ashExecutioner_attack', put(p, head, (258, 126), at(262, 205, .86), 1.0))
    # 추격자: 두건과 단검 두 자루
    own = load('stalker'); head = mask(own, box(190, 30, 326, 152)); knife = mask(own, [(360, 276), (385, 272), (480, 360), (480, 378), (430, 370), (385, 335), (362, 300)])
    p = mask(load('goblin_side'), [(225, 20), (420, 20), (420, 172), (330, 178), (300, 130), (225, 110)], False); p = put(small(p, K), hood, (280, 158), at(322, 140), 1.08); save('stalker_side', put(p, knife, (370, 286), at(412, 290), .9, -30))
    p = mask(load('goblin_attack'), [(130, 0), (400, 0), (400, 110), (330, 110), (318, 20), (212, 20), (205, 110), (130, 110)], False); p = put(small(p, K), head, (258, 150), at(266, 165), 1.25); save('stalker_attack', put(p, knife, (370, 286), at(452, 275), .95, -125))
    # 미믹: 옆 · 뒤 · 크게 벌린 입
    def side(P, E, L):
        P([(120, 285), (345, 300), (345, 448), (120, 448)], 120); P([(118, 288), (104, 190), (130, 120), (190, 80), (262, 72), (330, 98), (372, 150), (364, 188)], 160); P([(125, 284), (362, 178), (345, 300)], 40)
        for x in range(215, 350, 30): P([(x, 290 + (x - 215) * .06), (x + 22, 292 + (x - 215) * .06), (x + 13, 258)], 235); P([(x + 4, 244 - (x - 215) * .47), (x + 26, 234 - (x - 215) * .47), (x + 20, 272 - (x - 215) * .47)], 235)
        L([(230, 272), (330, 268), (400, 290), (430, 335), (412, 372)], 24, 200); L([(120, 330), (345, 336)], 10, 80); L([(180, 285), (180, 448)], 14, 80); L([(290, 296), (290, 448)], 14, 80)
        for x in (150, 320): P([(x - 22, 440), (x + 22, 440), (x + 42, 482), (x + 14, 474), (x + 4, 491), (x - 14, 474), (x - 42, 484)], 90)
    def back(P, E, L):
        P([(52, 225), (460, 225), (452, 448), (60, 448)], 110); P([(48, 218), (56, 100), (90, 52), (424, 52), (458, 100), (464, 218)], 150)
        for x in (110, 256, 402): L([(x, 52), (x, 448)], 20, 75); P([(x - 24, 200), (x + 24, 200), (x + 24, 246), (x - 24, 246)], 210)
        L([(50, 222), (462, 222)], 8, 40)
        for x in (90, 420): P([(x - 26, 440), (x + 26, 440), (x + 50, 482), (x + 16, 474), (x + 4, 491), (x - 16, 474), (x - 50, 484)], 90)
    save('mimic_side', draw(side)); save('mimic_back', draw(back))
    own = small(load('mimic'), .84); cutline = [(0, 0), (511, 0), (511, 232), (430, 232), (300, 214), (110, 214), (0, 205)]; lid = mask(own, cutline); low = mask(own, cutline, False)
    gap = draw(lambda P, E, L: P([(92, 130), (420, 130), (420, 320), (100, 320)], 35)); tongue = draw(lambda P, E, L: (L([(265, 270), (240, 330), (190, 380), (150, 440), (176, 478)], 52, 205), E((150, 452, 204, 500), 205)))
    save('mimic_attack', over(over(over(gap, put(np.zeros_like(own), lid, (256, 220), (256, 176), 1.06)), low), tongue))


if __name__ == '__main__': main()
