"""로비 모험가 전신과 은신처 시설 그림의 밑그림 (제미나이에게 함께 보낸다).
python3 scripts/lobby/guide.py <내보낼 폴더>
칸 순서: 모험가는 faces.ts의 adv0~adv3, 시설은 hideout.ts의 FACILITY_IDS와 같다."""
import math, os, sys
import cv2, numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); A = os.path.join(ROOT, 'public', 'assets')


# ---- 모험가 전신: 초록 배경, 얼굴과 가슴은 지금 초상화 그대로, 아래는 자세만 보이는 사람 꼴 ----
def bust(n, wide=0.0):
    im = cv2.imread(os.path.join(A, 'portraits', n + '.webp')); h, w = im.shape[:2]
    m = np.full((h, w), cv2.GC_PR_BGD, np.uint8); m[:, :] = cv2.GC_BGD; cv2.ellipse(m, (w // 2, int(h * .27)), (int(w * (.2 + wide)), int(h * (.24 + wide))), 0, 0, 360, cv2.GC_PR_FGD, -1)
    cv2.ellipse(m, (w // 2, int(h * .86)), (int(w * .46), int(h * .46)), 0, 0, 360, cv2.GC_PR_FGD, -1); cv2.ellipse(m, (w // 2, int(h * (.33 if wide else .28))), (int(w * (.165 if wide else .1)), int(h * (.18 if wide else .14))), 0, 0, 360, cv2.GC_FGD, -1)
    if wide: m[:int(h * .045)] = cv2.GC_BGD; m[int(h * .62):, int(w * .25):int(w * .75)] = cv2.GC_FGD
    cv2.grabCut(im, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    a = cv2.GaussianBlur((((m == 1) | (m == 3)) * 255).astype(np.uint8), (0, 0), 1.2); return Image.fromarray(np.dstack([cv2.cvtColor(im, cv2.COLOR_BGR2RGB), a]), 'RGBA')


def limb(d, P, w, c):
    d.line(P, fill=c, width=w, joint='curve')
    for x, y in P: d.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=c)


def item(im, name, cx, cy, size, ang=0):
    t = Image.open(os.path.join(A, 'items', name + '.webp')).convert('RGBA'); t = t.crop(t.getbbox()); k = size / max(t.size); t = t.resize((max(1, round(t.width * k)), max(1, round(t.height * k))), Image.LANCZOS).rotate(-ang, expand=True, resample=Image.BICUBIC)
    im.paste(t, (round(cx - t.width / 2), round(cy - t.height / 2)), t)


def hero(i):
    W, H = 600, 1350; im = Image.new('RGB', (W, H), '#00ff00'); d = ImageDraw.Draw(im); cx = 300; top = 70; size = 430
    CLOTH, LEG, BOOT, SKIN = '#5a4a36', '#4a4034', '#3a2c20', '#c08a68'
    # 다리와 장화: 한쪽 다리에 무게를 싣는다
    limb(d, [(262, 720), (246, 930), (240, 1130)], 92, LEG); limb(d, [(344, 720), (372, 930), (392, 1120)], 90, LEG)
    limb(d, [(242, 1030), (238, 1210)], 96, BOOT); limb(d, [(384, 1030), (398, 1200)], 94, BOOT); d.ellipse((168, 1190, 292, 1270), fill=BOOT); d.ellipse((346, 1180, 480, 1260), fill=BOOT)
    # 몸통: 허리띠 아래로 내려오는 웃옷
    d.polygon([(190, 470), (410, 470), (430, 800), (372, 830), (300, 800), (232, 835), (170, 800)], fill=CLOTH); d.rectangle((186, 640, 416, 676), fill='#2e2016')
    b = bust(f'adv{i}').resize((size, size), Image.LANCZOS)
    arms = {0: [[(150, 420), (118, 560), (168, 660)], [(452, 420), (486, 570), (470, 720)]], 1: [[(158, 420), (116, 570), (176, 664)], [(440, 420), (480, 560), (424, 660)]], 2: [[(150, 420), (112, 560), (122, 720)], [(452, 420), (500, 540), (492, 650)]], 3: [[(158, 420), (120, 570), (136, 720)], [(442, 420), (480, 560), (396, 610)]]}[i]
    for P in arms: limb(d, P, 74, CLOTH); x, y = P[-1]; d.ellipse((x - 36, y - 32, x + 36, y + 40), fill=SKIN)
    im.paste(b, (cx - size // 2, top), b)
    if i == 2: item(im, 'handaxe', 496, 800, 400, 180); ImageDraw.Draw(im).ellipse((456, 622, 528, 694), fill=SKIN)
    if i == 3: item(im, 'grimoire', 372, 612, 150, -8)
    if i == 0: item(im, 'longsword', 128, 820, 470, 186)
    if i == 1: item(im, 'dagger', 192, 742, 210, 192)
    return im


def hero2(n):
    W, H = 480, 1350; im = Image.new('RGB', (W, H), '#00ff00'); d = ImageDraw.Draw(im); cx = 240
    CLOTH, LEG, BOOT, SKIN = {'warrior': ('#7d8187', '#6c7076', '#5a5e64', '#80848a'), 'barbarian': ('#6a4a30', '#4a3626', '#3a281a', '#c08a68'), 'rogue': ('#3e3344', '#2e2732', '#241e28', '#2a2230'), 'ranger': ('#4a5636', '#4a4030', '#3a2c1e', '#8a6a48'), 'mage': ('#28305a', '#222848', '#1c203a', '#d0a888')}[n]
    limb(d, [(206, 720), (192, 930), (188, 1130)], 84, LEG); limb(d, [(276, 720), (300, 930), (316, 1120)], 82, LEG); limb(d, [(188, 1030), (186, 1210)], 90, BOOT); limb(d, [(310, 1030), (322, 1200)], 88, BOOT); d.ellipse((122, 1190, 238, 1270), fill=BOOT); d.ellipse((274, 1180, 398, 1260), fill=BOOT)
    if n == 'mage': d.polygon([(150, 440), (330, 440), (392, 1230), (92, 1230)], fill=CLOTH)
    else: d.polygon([(142, 440), (338, 440), (352, 800), (300, 830), (240, 800), (182, 835), (126, 800)], fill=CLOTH)
    d.rectangle((140, 640, 344, 674), fill='#2e2016')
    arms = {'warrior': [[(112, 400), (82, 550), (104, 700)], [(368, 400), (398, 550), (392, 690)]], 'barbarian': [[(108, 400), (72, 550), (88, 710)], [(372, 400), (412, 530), (370, 650)]], 'rogue': [[(122, 400), (86, 550), (92, 690)], [(358, 400), (394, 550), (388, 690)]], 'ranger': [[(122, 400), (86, 550), (88, 700)], [(358, 400), (398, 530), (396, 620)]], 'mage': [[(122, 400), (84, 530), (72, 620)]]}[n]
    for P in arms: limb(d, P, 78 if n in ('warrior', 'barbarian') else 66, CLOTH); x, y = P[-1]; d.ellipse((x - 33, y - 30, x + 33, y + 38), fill=SKIN)
    if n == 'warrior': item(im, 'longsword', 400, 950, 540, 180); item(im, 'kiteShield', 96, 800, 330)
    if n == 'barbarian': item(im, 'greataxe', 366, 900, 560, 180)
    if n == 'rogue': item(im, 'dagger', 84, 800, 230, 186); item(im, 'dagger', 398, 800, 230, 174)
    if n == 'ranger': item(im, 'longbow', 404, 760, 860)
    if n == 'mage': item(im, 'staff', 66, 830, 840)
    d = ImageDraw.Draw(im)
    if n in ('barbarian', 'ranger', 'mage'): x, y = arms[0 if n == 'mage' else 1][-1]; d.ellipse((x - 33, y - 30, x + 33, y + 38), fill=SKIN)
    size = {'warrior': 330, 'barbarian': 330, 'rogue': 330, 'ranger': 340, 'mage': 410}[n]; b = bust(n, .08).resize((size, size), Image.LANCZOS); im.paste(b, (cx - size // 2, 110 if n != 'mage' else 90), b)
    return im


def heroes2(path):
    o = Image.new('RGB', (2400, 1350))
    for i, n in enumerate(('warrior', 'barbarian', 'rogue', 'ranger', 'mage')): o.paste(hero2(n), (i * 480, 0))
    d = ImageDraw.Draw(o)
    for i in range(1, 5): d.rectangle((i * 480 - 6, 0, i * 480 + 5, 1350), fill='#000')
    o.save(path)


def heroes(path):
    o = Image.new('RGB', (2400, 1350))
    for i in range(4): o.paste(hero(i), (i * 600, 0))
    d = ImageDraw.Draw(o)
    for i in range(1, 4): d.rectangle((i * 600 - 6, 0, i * 600 + 5, 1350), fill='#000')
    o.save(path)


# ---- 은신처 시설 12곳 ----
CW, CH = 600, 450
WOOD, DARK, IRON, STONE, PAPER, GOLD, FIRE, GREEN, BLUE, CLOTH = '#7a5532', '#4a3220', '#6d7076', '#6a6358', '#cdb98a', '#e0ae48', '#ff8a2c', '#5f9a3c', '#58a8ff', '#8a2c24'


class Room:
    def __init__(self, sky='#2c2620'):
        self.im = Image.new('RGB', (CW, CH), sky); self.d = ImageDraw.Draw(self.im); self.d.rectangle((0, 330, CW, CH), fill='#1e1914')

    def light(self, x, y, r, c):
        ly = Image.new('RGB', (CW, CH)); ImageDraw.Draw(ly).ellipse((x - r, y - r, x + r, y + r), fill=c); self.im = ImageChops.screen(self.im, ly.filter(ImageFilter.GaussianBlur(r * .5))); self.d = ImageDraw.Draw(self.im)

    def box(self, x, y, w, h, c): self.d.rectangle((x, y, x + w, y + h), fill=c)
    def oval(self, x, y, rx, ry, c): self.d.ellipse((x - rx, y - ry, x + rx, y + ry), fill=c)
    def poly(self, P, c): self.d.polygon(P, fill=c)
    def table(self, x, y, w, h=110): self.box(x, y, w, 24, WOOD); self.box(x + 14, y + 24, 22, h, DARK); self.box(x + w - 36, y + 24, 22, h, DARK)
    def candle(self, x, y): self.box(x - 7, y - 34, 14, 34, '#e6d8b0'); self.light(x, y - 48, 46, '#6a3a10'); self.oval(x, y - 46, 7, 13, '#ffd27a')
    def flame(self, x, y, s): self.light(x, y - s * .5, s * 1.5, '#7a3408'); self.poly([(x - s * .5, y), (x - s * .55, y - s * .6), (x - s * .2, y - s * .5), (x, y - s * 1.3), (x + s * .22, y - s * .6), (x + s * .55, y - s * .8), (x + s * .5, y)], FIRE); self.poly([(x - s * .24, y), (x, y - s * .75), (x + s * .24, y)], '#ffe0a0')


def rooms():
    R = [Room() for _ in range(12)]
    r = R[0]; r.box(90, 270, 400, 90, DARK); r.box(80, 200, 26, 190, WOOD); r.box(484, 250, 26, 140, WOOD); r.poly([(106, 262), (484, 262), (500, 330), (106, 330)], CLOTH); r.oval(160, 250, 52, 26, PAPER); r.table(520, 300, 70, 70); r.candle(554, 300)
    r = R[1]; r.box(60, 300, 480, 90, DARK); [(r.box(110 + i * 76, 210 - (i % 2) * 24, 8, 92 + (i % 2) * 24, GREEN), r.oval(114 + i * 76, 205 - (i % 2) * 24, 30, 24, GREEN), r.oval(114 + i * 76, 196 - (i % 2) * 24, 10, 10, '#d84434')) for i in range(6)]; r.light(300, 60, 150, '#24425e'); item(r.im, 'potion', 530, 270, 90)
    r = R[2]; r.table(70, 270, 460); item(r.im, 'oldMap', 300, 200, 300); r.candle(130, 270); r.candle(480, 270)
    r = R[3]; r.box(280, 130, 30, 230, WOOD); r.box(210, 190, 170, 24, WOOD); r.oval(295, 250, 62, 82, PAPER); r.oval(295, 130, 36, 36, PAPER); item(r.im, 'longsword', 470, 270, 270, 20); item(r.im, 'roundShield', 130, 320, 150)
    r = R[4]; r.flame(130, 250, 110); r.box(60, 250, 150, 110, STONE); r.poly([(270, 220), (530, 220), (560, 236), (480, 262), (460, 300), (500, 344), (320, 344), (360, 300), (340, 262), (270, 250)], IRON); r.box(330, 344, 160, 46, DARK); item(r.im, 'handaxe', 420, 170, 200, 70)
    r = R[5]; r.table(60, 270, 480); r.light(200, 200, 90, '#1c5a2a'); r.oval(200, 220, 56, 50, GREEN); r.box(188, 130, 24, 60, '#a8e0b0'); item(r.im, 'potion', 330, 215, 110); item(r.im, 'potion', 420, 225, 90); item(r.im, 'grimoire', 500, 240, 100); r.flame(200, 320, 30)
    r = R[6]; r.table(60, 280, 480); r.poly([(220, 120), (380, 120), (410, 190), (370, 270), (230, 270), (190, 190)], IRON); item(r.im, 'handsPlate', 480, 230, 130); item(r.im, 'handaxe', 120, 230, 160, 60)
    r = R[7]; r.poly([(190, 250), (410, 250), (370, 320), (230, 320)], IRON); r.box(286, 320, 28, 70, IRON); r.light(300, 160, 170, '#5a5010'); r.flame(300, 255, 120); item(r.im, 'holyPendant', 480, 180, 110)
    r = R[8]; r.table(60, 290, 480); r.box(292, 120, 14, 170, GOLD); r.box(190, 130, 220, 10, GOLD); r.oval(200, 220, 52, 16, GOLD); r.oval(400, 200, 52, 16, GOLD); item(r.im, 'silverRing', 200, 195, 60); [r.oval(470 + (i % 3) * 22, 278 - (i // 3) * 14, 14, 8, GOLD) for i in range(6)]; item(r.im, 'goldPouch', 110, 245, 110)
    r = R[9]; r.box(170, 90, 260, 280, IRON); r.oval(300, 230, 84, 84, '#8c9098'); r.oval(300, 230, 34, 34, DARK); [r.box(300 + int(math.cos(a) * 62) - 8, 230 + int(math.sin(a) * 62) - 8, 16, 16, GOLD) for a in [k * math.pi / 3 for k in range(6)]]; [r.oval(470 + (i % 3) * 26, 372 - (i // 3) * 16, 18, 10, GOLD) for i in range(6)]; item(r.im, 'key', 110, 300, 130)
    r = R[10]; r.box(60, 60, 200, 300, DARK); [r.box(74 + i * 28, 76 + j * 92, 20, 72, [CLOTH, WOOD, BLUE, GREEN][(i + j) % 4]) for j in range(3) for i in range(6)]; r.table(300, 280, 240); item(r.im, 'grimoire', 420, 230, 150); r.candle(510, 280)
    r = R[11]; r.im.paste('#1c2a40', (0, 0, CW, 330)); r.d = ImageDraw.Draw(r.im); r.light(470, 90, 90, '#8a9ab8'); r.oval(470, 90, 34, 34, '#e0e8f4'); r.box(210, 120, 180, 270, STONE); r.box(190, 90, 220, 46, DARK); [r.box(196 + i * 56, 62, 30, 30, STONE) for i in range(4)]; r.box(276, 190, 44, 60, '#ffcf70'); r.light(298, 220, 60, '#6a4210'); r.poly([(180, 92), (300, 10), (420, 92)], DARK)
    return R


def facilities(path):
    o = Image.new('RGB', (CW * 4, CH * 3))
    for i, r in enumerate(rooms()): o.paste(r.im, ((i % 4) * CW, (i // 4) * CH))
    d = ImageDraw.Draw(o)
    for i in range(1, 4): d.rectangle((i * CW - 6, 0, i * CW + 5, CH * 3), fill='#000')
    for i in range(1, 3): d.rectangle((0, i * CH - 6, CW * 4, i * CH + 5), fill='#000')
    o.save(path)


def faces(path, names, cols):
    rows = math.ceil(len(names) / cols); o = Image.new('RGB', (cols * 520, rows * 520))
    for i, n in enumerate(names): o.paste(Image.open(os.path.join(A, 'portraits', n + '.webp')).convert('RGB'), ((i % cols) * 520 + 4, (i // cols) * 520 + 4))
    o.save(path)


def style(path):
    o = Image.new('RGB', (1280, 1080)); t = Image.open(os.path.join(A, 'bg', 'lobby_tavern.webp')).convert('RGB').resize((1280, 720), Image.LANCZOS); o.paste(t.point(lambda v: min(255, int((v / 255) ** .62 * 255 * 1.12))), (0, 0))
    for i, n in enumerate(('dungeon', 'castle', 'inferno')):
        b = Image.open(os.path.join(A, 'bg', f'theme_{n}.webp')).convert('RGB'); k = max(424 / b.width, 352 / b.height); b = b.resize((round(b.width * k), round(b.height * k)), Image.LANCZOS); x = (b.width - 424) // 2; y = (b.height - 352) // 2; o.paste(b.crop((x, y, x + 424, y + 352)), (i * 428, 728))
    o.save(path)


if __name__ == '__main__':
    out = sys.argv[1]; P = lambda n: os.path.join(out, n + '.png')
    heroes(P('로비_1_자세')); faces(P('로비_2_얼굴'), ['adv0', 'adv1', 'adv2', 'adv3'], 2)
    heroes2(P('로비_3_자세')); faces(P('로비_4_얼굴'), ['warrior', 'barbarian', 'rogue', 'ranger', 'mage'], 3)
    facilities(P('은신처_1_칸')); style(P('은신처_2_그림체'))
