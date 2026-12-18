# -*- coding: utf-8 -*-
"""Bake the nine-slice UI skins for HuiChunTang (2x, Pillow only).

Every texture is drawn at 2x logical size and sliced with the same border on
all four sides (see INSETS). Corners keep their radius and ornament, edges
stretch along one axis, the centre stretches on both.

Outputs:
  assets/resources/ui/panel-wood.png   224x224  inset 64
  assets/resources/ui/header-jade.png  192x112  inset 36
  assets/resources/ui/row-paper.png    144x96   inset 30
  assets/resources/ui/btn-jade.png     192x112  inset 34
  assets/resources/ui/btn-red.png      192x112  inset 34
  assets/resources/ui/btn-tea.png      192x112  inset 34
  assets/resources/ui/tile-paper.png   128x128  seamless noise overlay
  design/UI优化示意/05-九宫格-伸缩演示.png
"""
import math
import random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets/resources/ui'
DEMO = ROOT / 'design/UI优化示意'
K = 2  # 2x logical

JADE = (23, 63, 56, 255)
JADE_BTN = (28, 90, 75, 255)
RED_BTN = (181, 67, 42, 255)
TEA_BTN = (125, 80, 49, 255)
GOLD = (242, 201, 124, 255)
GOLD_LINE = (201, 151, 79, 255)
PAPER = (248, 233, 203, 255)
PAPER_HI = (253, 244, 222, 255)
PAPER_EDGE = (226, 197, 147, 255)
WOOD = (91, 56, 35, 255)
WOOD_D = (42, 24, 17, 255)


def rr(d, box, r, fill=None, outline=None, width=1.0):
    x0, y0, x1, y1 = [v * K for v in box]
    d.rounded_rectangle((x0, y0, x1, y1), radius=r * K, fill=fill, outline=outline,
                        width=max(1, int(round(width * K))) if outline else 0)


def soft_shadow(img, box, r, color=(24, 14, 6, 120), blur=2.6, dy=2.4):
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    x0, y0, x1, y1 = [v * K for v in box]
    ld.rounded_rectangle((x0, y0 + dy * K, x1, y1 + dy * K), radius=r * K, fill=color)
    layer = layer.filter(ImageFilter.GaussianBlur(blur * K))
    img.alpha_composite(layer)


def grain(img, box, r, seed=11, n=26):
    """Horizontal wood grain, only inside the frame band (not the paper)."""
    x0, y0, x1, y1 = box
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    gd = ImageDraw.Draw(layer)
    rnd = random.Random(seed)
    for i in range(n):
        yy = y0 + 2 + (y1 - y0 - 4) * i / max(1, n - 1)
        pts = []
        x = x0 + 2
        while x <= x1 - 2:
            pts.append((x * K, (yy + math.sin(x * 0.28 + i * 1.7) * 0.55) * K))
            x += 3
        a = rnd.randint(10, 22)
        gd.line(pts, fill=(34, 18, 10, a) if i % 2 else (156, 108, 70, a), width=max(1, int(K * 0.9)))
    mask = Image.new('L', img.size, 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle((x0 * K, y0 * K, x1 * K, y1 * K), radius=r * K, fill=255)
    md.rounded_rectangle(((x0 + 10) * K, (y0 + 10) * K, (x1 - 10) * K, (y1 - 10) * K), radius=max(0, (r - 10) * K), fill=0)
    img.paste(layer, (0, 0), Image.composite(layer.split()[3], Image.new('L', img.size, 0), mask))


def panel_wood():
    W = H = 112
    img = Image.new('RGBA', (W * K, H * K), (0, 0, 0, 0))
    soft_shadow(img, (5, 5, 107, 107), 26, (20, 12, 6, 130), 2.8, 3)
    d = ImageDraw.Draw(img)
    rr(d, (3.5, 3.5, 108.5, 108.5), 28, WOOD_D)
    rr(d, (7, 7, 105, 105), 25.5, WOOD)
    grain(img, (7, 7, 105, 105), 25.5)
    d = ImageDraw.Draw(img)
    rr(d, (12.5, 12.5, 99.5, 99.5), 20.5, None, GOLD_LINE, 1.5)
    rr(d, (17, 17, 95, 95), 17, PAPER)
    rr(d, (18.6, 18.6, 93.4, 93.4), 15.6, None, (122, 82, 46, 44), 4.2)
    rr(d, (22.5, 22.5, 89.5, 89.5), 12.5, None, (216, 180, 122, 130), 1.0)
    for sx in (0, 1):
        for sy in (0, 1):
            cx = 6.4 if sx == 0 else 105.6
            cy = 6.4 if sy == 0 else 105.6
            dx = 1 if sx == 0 else -1
            dy = 1 if sy == 0 else -1
            d.line([((cx + dx * 2.4) * K, (cy + dy * 6.4) * K), ((cx + dx * 2.4) * K, (cy + dy * 2.4) * K),
                    ((cx + dx * 6.4) * K, (cy + dy * 2.4) * K)], fill=(232, 192, 122, 190), width=max(1, int(K * 1.2)))
    return img, 32  # logical inset


def bar(w, h, r, fill, gloss=True, gloss_a=30, hair=(217, 180, 106, 110), shadow_a=120):
    img = Image.new('RGBA', (w * K, h * K), (0, 0, 0, 0))
    soft_shadow(img, (4, 4, w - 4, h - 4), r, (14, 26, 22, shadow_a), 2.0, 2.2)
    d = ImageDraw.Draw(img)
    rr(d, (4, 4, w - 4, h - 4), r, fill)
    if gloss:
        rr(d, (8, 7.5, w - 8, 7.5 + max(6, h * 0.2)), max(2, r - 5), (255, 240, 208, gloss_a))
    rr(d, (7.5, 7.5, w - 7.5, h - 7.5), max(2, r - 3), None, hair, 1.1)
    return img


def row_paper():
    img = Image.new('RGBA', (72 * K, 48 * K), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    rr(d, (4, 4, 68, 44), 11, PAPER_HI, PAPER_EDGE, 1.15)
    rr(d, (7, 6.4, 65, 10.2), 3, (255, 252, 240, 165))
    rr(d, (5.6, 24, 66.4, 42.4), 9.6, None, (150, 108, 66, 26), 2.4)
    return img, 15


def tile_paper():
    n = 128
    img = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    rnd = random.Random(29)
    for _ in range(300):
        x, y = rnd.uniform(0, n), rnd.uniform(0, n)
        ln = rnd.uniform(4, 15)
        a = rnd.randint(8, 18)
        c = (150, 112, 72, a) if rnd.random() < 0.55 else (255, 250, 236, a + 8)
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                if -20 < x + ox < n + 20 and -4 < y + oy < n + 4:
                    d.line([(x + ox, y + oy), (x + ox + ln, y + oy + rnd.uniform(-0.7, 0.7))], fill=c, width=1)
    return img


def nine_stretch(tex, w, h, inset):
    """Reference stretch: corners fixed, edges 1-axis, centre both."""
    sw, sh = tex.size
    i = inset
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    xs = [(0, i, 0, i), (i, sw - i, i, w - i), (sw - i, sw, w - i, w)]
    ys = [(0, i, 0, i), (i, sh - i, i, h - i), (sh - i, sh, h - i, h)]
    for sx0, sx1, dx0, dx1 in xs:
        for sy0, sy1, dy0, dy1 in ys:
            piece = tex.crop((sx0, sy0, sx1, sy1))
            out.alpha_composite(piece.resize((max(1, dx1 - dx0), max(1, dy1 - dy0)), Image.Resampling.BICUBIC), (dx0, dy0))
    return out


def demo(panel, header, row, tile, insets):
    from PIL import ImageFont
    W, H = 1400, 1014
    c = Image.new('RGBA', (W, H), (241, 236, 225, 255))
    d = ImageDraw.Draw(c)
    fb = ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc', 26)
    fl = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 16)
    fs = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 13)
    d.text((40, 28), '九宫格（9-slice）伸缩演示', font=fb, fill=(70, 44, 28))
    d.text((40, 66), '同一张 224×224 贴图拉成三种尺寸：四角保持原样，边只沿一个方向拉伸，中间双向拉伸', font=fl, fill=(140, 116, 88))
    raw = panel.resize((224, 224), Image.Resampling.LANCZOS)
    c.alpha_composite(raw, (40, 118))
    ins = insets['panel']
    for v in (ins, 224 - ins):
        d.line([(40 + v, 118), (40 + v, 342)], fill=(214, 74, 46, 190), width=2)
        d.line([(40, 118 + v), (264, 118 + v)], fill=(214, 74, 46, 190), width=2)
    for i, line in enumerate(['panel-wood.png  224×224  inset 64px（红线为切片线）',
                              '四角：圆角 + 金线 + 木纹角饰，永不缩放',
                              '四边：纸面内阴影，只沿一个方向拉长',
                              '中心：纯纸色，再叠一层 tile-paper 平铺纸纹']):
        d.text((40, 362 + i * 22), line, font=fs, fill=(140, 116, 88))
    specs = [(320, 280, 330, 118), (640, 430, 690, 118), (460, 320, 40, 470)]
    names = ['白芍', '陈皮', '茯苓', '甘草', '红枣', '山药']
    vals = ['15 文', '12 文', '12 文', '9 文', '12 文', '15 文']
    for pw, ph, px, py in specs:
        c.alpha_composite(nine_stretch(panel, pw, ph, ins), (px, py))
        t = tile.resize((pw, ph), Image.Resampling.BICUBIC)
        mask = Image.new('L', (pw, ph), 0)
        ImageDraw.Draw(mask).rounded_rectangle((30, 30, pw - 30, ph - 30), radius=30, fill=255)
        c.paste(t, (px, py), Image.composite(t.split()[3], Image.new('L', (pw, ph), 0), mask))
        c.alpha_composite(nine_stretch(header, pw - 68, 56, insets['header']), (px + 34, py + 36))
        d.text((px + 58, py + 36 + 27), '药 材 簿', font=ImageFont.truetype('C:/Windows/Fonts/simkai.ttf', 28),
               fill=(251, 236, 203), anchor='lm')
        rows = max(0, int((ph - 104 - 86) / 52))
        for r in range(rows):
            ry = py + 104 + r * 52
            c.alpha_composite(nine_stretch(row, pw - 68, 46, insets['row']), (px + 34, ry))
            d.text((px + 56, ry + 22), names[r % 6], font=ImageFont.truetype('C:/Windows/Fonts/simkai.ttf', 22),
                   fill=(70, 44, 28), anchor='lm')
            d.text((px + pw - 56, ry + 22), vals[r % 6], font=ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc', 19),
                   fill=(23, 63, 56), anchor='rm')
        if rows:
            c.alpha_composite(nine_stretch(btn_jade, 128, 42, insets['btn']), (px + pw - 162, py + ph - 78))
            d.text((px + pw - 98, py + ph - 57), '回药铺', font=ImageFont.truetype('C:/Windows/Fonts/simkai.ttf', 20),
                   fill=(251, 236, 203), anchor='mm')
        d.text((px + 36, py + ph + 6), '%d × %d' % (pw, ph), font=fs, fill=(150, 126, 98))
    d.text((40, 836), '其它切片贴图（同规则）', font=fl, fill=(70, 44, 28))
    for i, (name, tex, key) in enumerate([('header-jade', header, 'header'), ('row-paper', row, 'row'),
                                          ('btn-jade', btn_jade, 'btn'), ('btn-red', btn_red, 'btn'), ('btn-tea', btn_tea, 'btn')]):
        sx = 40 + i * 210
        c.alpha_composite(tex.resize((tex.width * 2 // 3, tex.height * 2 // 3), Image.Resampling.LANCZOS), (sx, 868))
        d.text((sx, 950), '%s.png' % name, font=fs, fill=(140, 116, 88))
        d.text((sx, 970), '%d×%d  inset %d' % (tex.width, tex.height, insets[key]), font=fs, fill=(170, 150, 126))
    c.convert('RGB').save(DEMO / '05-九宫格-伸缩演示.png')
    print('saved', DEMO / '05-九宫格-伸缩演示.png', c.size)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    DEMO.mkdir(parents=True, exist_ok=True)
    panel, p_ins = panel_wood()
    header = bar(96, 56, 14, JADE, gloss_a=24)
    row, r_ins = row_paper()
    btn_jade = bar(96, 56, 13, JADE_BTN)
    btn_red = bar(96, 56, 13, RED_BTN)
    btn_tea = bar(96, 56, 13, TEA_BTN)
    tile = tile_paper()
    insets = {'panel': p_ins * K, 'header': 18 * K, 'row': r_ins * K, 'btn': 17 * K}
    for name, tex in [('panel-wood', panel), ('header-jade', header), ('row-paper', row),
                      ('btn-jade', btn_jade), ('btn-red', btn_red), ('btn-tea', btn_tea), ('tile-paper', tile)]:
        tex.save(OUT / (name + '.png'))
        print('%-12s %dx%d' % (name, tex.width, tex.height))
    print('insets(px @2x):', insets)
    demo(panel, header, row, tile, insets)
