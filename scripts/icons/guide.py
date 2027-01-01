"""전투 단추 그림의 밑그림 두 장과 그림체 본보기를 만든다 (제미나이에게 함께 보낸다).
python3 scripts/icons/guide.py <내보낼 폴더>
칸 순서는 scripts/icons/cells.py와 같다."""
import math, os, sys
from PIL import Image, ImageDraw, ImageFilter
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
A = os.path.join(ROOT, 'public', 'assets')
S = 600
BG = '#26231f'
WHITE, GOLD, RED, GREEN, BLUE, ICE, FIRE, VIOLET, GREY = '#f2ead8', '#f0b848', '#d84434', '#6ecb3c', '#58a8ff', '#a8e4ff', '#ff8a2c', '#a87cff', '#8a8278'


class Cell:
    def __init__(self):
        self.im = Image.new('RGB', (S, S), BG)

    def item(self, name, cx, cy, size, ang=0.0, flip=False, alpha=1.0, box=None):
        """ang: 시계 방향 각도. 무기 그림은 날이 위를 본다"""
        im = Image.open(os.path.join(A, 'items', name + '.webp')).convert('RGBA')
        if box: im = im.crop(box)
        im = im.crop(im.getbbox())
        if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
        k = size / max(im.size)
        im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS).rotate(-ang, expand=True, resample=Image.BICUBIC)
        if alpha < 1: im.putalpha(im.getchannel('A').point(lambda v: int(v * alpha)))
        self.im.paste(im, (round(cx - im.width / 2), round(cy - im.height / 2)), im)

    def soft(self, draw, blur):
        """번지는 빛 한 겹"""
        ly = Image.new('RGB', (S, S)); draw(ImageDraw.Draw(ly)); ly = ly.filter(ImageFilter.GaussianBlur(blur))
        from PIL import ImageChops
        self.im = ImageChops.screen(self.im, ly)

    def glow(self, x, y, r, color):
        self.soft(lambda d: d.ellipse((x - r, y - r, x + r, y + r), fill=color), r * 0.45)

    def swoosh(self, cx, cy, r, a0, a1, color, wide=46, ry=None, tip=True):
        """초승달 모양 궤적. 각도는 도(오른쪽 0, 시계 방향). 끝(a1)으로 갈수록 두껍다"""
        ry = r if ry is None else ry; n = 60; out, inn = [], []
        for i in range(n + 1):
            k = i / n; a = math.radians(a0 + (a1 - a0) * k); w = wide * k ** 0.8
            out.append((cx + math.cos(a) * (r + w / 2), cy + math.sin(a) * (ry + w / 2 * ry / r))); inn.append((cx + math.cos(a) * (r - w / 2), cy + math.sin(a) * (ry - w / 2 * ry / r)))
        self.soft(lambda d: d.polygon(out + inn[::-1], fill=color), 14)
        ImageDraw.Draw(self.im).polygon(out + inn[::-1], fill=color)

    def streak(self, x0, y0, x1, y1, color, w=20, glow=True):
        """뒤가 가늘고 앞이 굵은 직선 궤적"""
        L = math.hypot(x1 - x0, y1 - y0); nx, ny = -(y1 - y0) / L * w / 2, (x1 - x0) / L * w / 2
        P = [(x0, y0), (x1 + nx, y1 + ny), (x1 - nx, y1 - ny)]
        if glow: self.soft(lambda d: d.polygon(P, fill=color), 10)
        ImageDraw.Draw(self.im).polygon(P, fill=color)

    def burst(self, x, y, r, color, n=9, rot=0.0):
        P = []
        for i in range(n * 2):
            a = rot + math.pi * i / n; q = r if i % 2 == 0 else r * 0.36
            P.append((x + math.cos(a) * q, y + math.sin(a) * q))
        self.glow(x, y, r * 0.7, color); ImageDraw.Draw(self.im).polygon(P, fill=color)

    def shaft(self, x0, y0, x1, y1, tip=WHITE, wood='#a87848', w=11, feather='#c8bca0'):
        """화살 · 볼트 · 창"""
        d = ImageDraw.Draw(self.im); L = math.hypot(x1 - x0, y1 - y0); ux, uy = (x1 - x0) / L, (y1 - y0) / L; nx, ny = -uy, ux
        d.line((x0, y0, x1, y1), fill=wood, width=w); h = w * 4.6
        d.polygon([(x1 + ux * h * 0.5, y1 + uy * h * 0.5), (x1 - ux * h + nx * h * 0.42, y1 - uy * h + ny * h * 0.42), (x1 - ux * h * 0.7, y1 - uy * h * 0.7), (x1 - ux * h - nx * h * 0.42, y1 - uy * h - ny * h * 0.42)], fill=tip)
        if feather:
            for e in (1, -1):
                f = w * 2.1; g = w * 7
                d.polygon([(x0 + ux * g, y0 + uy * g), (x0 + ux * w * 2, y0 + uy * w * 2), (x0 - ux * w + nx * f * e, y0 - uy * w + ny * f * e), (x0 + ux * (g - w * 3) + nx * f * e, y0 + uy * (g - w * 3) + ny * f * e)], fill=feather)

    def body(self, x, y, h, color='#4c4640'):
        """맞는 쪽을 나타내는 검은 사람 그림자"""
        d = ImageDraw.Draw(self.im); r = h * 0.11
        d.ellipse((x - r, y - h / 2, x + r, y - h / 2 + r * 2), fill=color); d.rounded_rectangle((x - h * 0.17, y - h / 2 + r * 2.2, x + h * 0.17, y + h / 2), h * 0.1, fill=color)

    def bolt(self, P, color, w=14):
        import random
        rnd = random.Random(len(P) * 7 + int(P[0][0])); Q = [P[0]]
        for a, b in zip(P, P[1:]):
            n = 6
            for i in range(1, n + 1):
                k = i / n; j = 0 if i == n else 26
                Q.append((a[0] + (b[0] - a[0]) * k + rnd.uniform(-j, j), a[1] + (b[1] - a[1]) * k + rnd.uniform(-j, j)))
        self.soft(lambda d: d.line(Q, fill=color, width=w * 3, joint='curve'), 14); ImageDraw.Draw(self.im).line(Q, fill='#eaf4ff', width=w, joint='curve')

    def drops(self, pts, color):
        d = ImageDraw.Draw(self.im)
        for x, y, r in pts: d.ellipse((x - r, y - r, x + r, y + r), fill=color); d.polygon([(x - r * 0.8, y - r * 0.5), (x, y - r * 2.4), (x + r * 0.8, y - r * 0.5)], fill=color)

    def rocks(self, x, y, color='#6a6056', n=7, r=120):
        d = ImageDraw.Draw(self.im)
        for i in range(n):
            a = math.pi * (1.06 + 0.88 * i / (n - 1)); q = r * (0.75 + 0.35 * ((i * 5) % 3) / 2); s = 15 + (i * 7) % 15; u, v = x + math.cos(a) * q, y + math.sin(a) * q
            d.polygon([(u - s, v + s * 0.5), (u - s * 0.2, v - s), (u + s, v - s * 0.2), (u + s * 0.5, v + s)], fill=color)

    def cracks(self, x, y, r, color):
        d = ImageDraw.Draw(self.im)
        for a in (185, 212, 250, 290, 328, 355):
            t = math.radians(a + 180 if a > 360 else a); m = (x + math.cos(t) * r * 0.5 + 12, y - math.sin(t) * r * 0.16)
            d.line([(x, y), m, (x + math.cos(t) * r, y - math.sin(t) * r * 0.3)], fill=color, width=9)


def melee():
    C = [Cell() for _ in range(12)]
    c = C[0]; c.swoosh(300, 380, 245, 200, 352, WHITE, 74, 215); c.item('longsword', 360, 330, 470, 62); c.drops([(150, 420, 15), (225, 480, 11), (110, 350, 10)], RED)
    c = C[1]; c.streak(70, 130, 520, 400, WHITE, 40); c.streak(530, 130, 80, 400, GOLD, 40); c.item('shortsword', 320, 380, 400, 150)
    c = C[2]; c.swoosh(300, 340, 245, 20, 340, GOLD, 80, 120); c.item('greataxe', 300, 280, 520, 62)
    c = C[3]; c.streak(300, 30, 300, 470, WHITE, 120); c.item('zweihander', 300, 250, 500, 180); c.burst(300, 500, 120, GOLD); c.rocks(300, 520); c.cracks(300, 520, 240, GOLD)
    c = C[4]; c.swoosh(210, 330, 200, 215, 355, WHITE, 52); c.item('handaxe', 250, 290, 430, 52)
    d = ImageDraw.Draw(c.im); d.ellipse((330, 290, 540, 490), fill='#d8cdb0'); d.rounded_rectangle((375, 460, 495, 550), 18, fill='#d8cdb0'); d.ellipse((365, 380, 420, 440), fill='#1a1612'); d.ellipse((450, 380, 505, 440), fill='#1a1612'); d.line([(430, 292), (412, 330), (446, 352), (424, 384)], fill='#1a1612', width=10); c.burst(425, 285, 62, GOLD, 8)
    c = C[5]; [c.streak(40, y, 250, y, WHITE, 22) for y in (170, 300, 430)]; c.item('kiteShield', 300, 300, 430, 14); c.burst(470, 300, 110, GOLD, 10)
    c = C[6]
    for i, (y, a) in enumerate(((150, 78), (250, 84), (350, 92), (450, 100))): c.streak(40, y + 10 * (i - 1.5), 400, y, WHITE, 22); c.item('dagger', 400, y, 260, a, alpha=0.55 if i != 1 else 1)
    c = C[7]; c.streak(30, 400, 420, 250, WHITE, 42); c.item('rapier', 330, 285, 500, 69); c.burst(560, 200, 54, GOLD, 8); c.swoosh(230, 430, 150, 30, 168, BLUE, 34, 70)
    c = C[8]; c.item('stiletto', 300, 270, 430, 215); c.glow(205, 420, 110, '#3c8a1c'); c.drops([(165, 500, 24), (235, 525, 17), (120, 440, 14), (290, 470, 12)], GREEN)
    c = C[9]; [c.streak(60, y, 270, y - 30, WHITE, 24) for y in (230, 330, 430)]; c.item('feetPlate', 300, 300, 400, -82, flip=True, box=(20, 12, 136, 208)); c.burst(520, 280, 100, GOLD, 10)
    c = C[10]; c.item('longsword', 410, 180, 380, 228, alpha=0.75); c.item('kiteShield', 290, 340, 440); c.burst(370, 250, 80, GOLD, 9)
    c = C[11]; c.item('axe', 330, 190, 380, 190, alpha=0.7); c.item('longsword', 300, 370, 520, 78); c.burst(320, 330, 92, GOLD, 9)
    return C


def far():
    C = [Cell() for _ in range(12)]
    c = C[0]; c.body(250, 330, 330); c.body(420, 300, 270); c.streak(20, 360, 500, 300, GOLD, 34); c.shaft(60, 355, 530, 297); c.burst(250, 332, 46, RED, 8); c.burst(420, 311, 40, RED, 8)
    c = C[1]; c.swoosh(290, 470, 230, 190, 340, GOLD, 36, 360); d = ImageDraw.Draw(c.im); d.rectangle((230, 330, 330, 560), fill='#5c5348'); c.burst(510, 480, 115, FIRE, 10); c.shaft(430, 250, 500, 420); c.item('recurveBow', 85, 440, 240, 18)
    c = C[2]; c.glow(470, 300, 130, '#a07020'); c.item('longbow', 400, 300, 560); d = ImageDraw.Draw(c.im); d.line([(432, 30), (110, 300), (432, 570)], fill=WHITE, width=6); c.shaft(110, 300, 540, 300, GOLD, w=17)
    c = C[3]; [(c.streak(190, y + 40, 450, y, WHITE, 20), c.shaft(250, y + 30, 540, y - 15, w=14, feather='#8a2c20')) for y in (120, 250, 380)]; c.item('crossbow', 130, 440, 330, 62)
    c = C[4]; c.glow(380, 250, 190, '#3a2a8a'); c.burst(380, 250, 200, VIOLET, 11); c.burst(380, 250, 100, '#e4dcff', 11, 0.3); c.item('staff', 180, 400, 460, 38)
    c = C[5]
    for i, r in enumerate((150, 250, 350)): c.swoosh(200, 460, r, 275, 350, BLUE, 40 + i * 12); c.swoosh(200, 460, r, 350, 275, BLUE, 40 + i * 12)
    c.item('grimoire', 180, 430, 290)
    c = C[6]; c.body(150, 430, 220); c.body(310, 300, 220); c.body(480, 440, 220); c.bolt([(60, 60), (150, 360), (310, 230), (480, 370)], BLUE)
    c = C[7]; c.item('emberWand', 170, 430, 360, 48); c.streak(240, 370, 470, 180, FIRE, 90); c.glow(470, 180, 90, FIRE); ImageDraw.Draw(c.im).ellipse((420, 130, 520, 230), fill='#ffe0a0')
    c = C[8]; c.streak(40, 520, 420, 200, ICE, 60); d = ImageDraw.Draw(c.im); d.polygon([(560, 70), (470, 210), (190, 430), (130, 450), (150, 390), (400, 130)], fill='#c8f0ff'); d.polygon([(560, 70), (420, 190), (150, 430), (400, 130)], fill='#8accf0'); c.drops([(330, 480, 12), (470, 360, 10), (210, 270, 10)], ICE)
    c = C[9]; c.item('crossbow', 270, 330, 520, 0); c.shaft(470, 560, 290, 250, w=13, feather='#8a2c20'); c.swoosh(440, 330, 130, 80, -70, GOLD, 30)
    c = C[10]; c.item('grimoire', 300, 400, 300); c.glow(150, 190, 70, BLUE); c.glow(450, 190, 70, FIRE); d = ImageDraw.Draw(c.im); d.ellipse((105, 145, 195, 235), fill=BLUE); d.ellipse((405, 145, 495, 235), fill=FIRE); c.swoosh(300, 200, 140, 205, 335, WHITE, 26, 110); c.swoosh(300, 190, 140, 25, 155, WHITE, 26, 90)
    c = C[11]; c.body(470, 300, 520, '#3c3630'); c.item('handsPlate', 230, 300, 330, -90); [c.swoosh(230, 300, r, -42, 2, GOLD, 24) for r in (190, 250)]; [c.swoosh(230, 300, r, 42, -2, GOLD, 24) for r in (190, 250)]; [c.streak(20, y, 120, y, WHITE, 18) for y in (210, 300, 390)]
    return C


def sheet(cells, path):
    o = Image.new('RGB', (S * 4, S * 3))
    for i, c in enumerate(cells): o.paste(c.im, ((i % 4) * S, (i // 4) * S))
    d = ImageDraw.Draw(o)
    for i in range(1, 4): d.rectangle((i * S - 6, 0, i * S + 5, S * 3), fill='#000')
    for i in range(1, 3): d.rectangle((0, i * S - 6, S * 4, i * S + 5), fill='#000')
    o.save(path)


def style(path):
    N = ['savageStrike', 'shieldCharge', 'swVerdict', 'dgVenomBurst', 'axStomp', 'bwLongShot', 'rapidFire', 'fireball', 'frostNova', 'thunderbolt', 'arcaneShield', 'swKingReturn']
    o = Image.new('RGB', (4 * 300, 3 * 300))
    for i, n in enumerate(N): o.paste(Image.open(os.path.join(A, 'skills', n + '.webp')).convert('RGB').resize((292, 292), Image.LANCZOS), ((i % 4) * 300 + 4, (i // 4) * 300 + 4))
    o.save(path)


if __name__ == '__main__':
    out = sys.argv[1]
    sheet(melee(), os.path.join(out, '단추_1_근접.png')); sheet(far(), os.path.join(out, '단추_2_원거리.png')); style(os.path.join(out, '단추_3_그림체.png'))
