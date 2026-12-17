"""Compose the physician's orthographic reference sheet from four RGBA renders."""

import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parent
FONTS = Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts"
VIEWS = (("front", "正面"), ("left", "左侧"), ("back", "背面"), ("right", "右侧"))
GUIDES = ((2.0, "髻顶"), (1.477, "眼位"), (0.755, "腰带"), (0.0, "足底"))


def compose():
    views = []
    for key, label in VIEWS:
        with Image.open(ROOT / "renders" / (key + ".png")) as source:
            image = source.convert("RGBA")
        if views and image.size != views[0][0].size:
            raise ValueError("All four renders must use the same canvas and scale.")
        bounds = image.getchannel("A").getbbox()
        if not bounds:
            raise ValueError(f"Empty render: {key}")
        views.append((image, bounds, label))

    w, h = views[0][0].size

    def px(value):
        return max(1, round(value * h / 2048))

    def font(name, size):
        return ImageFont.truetype(str(FONTS / name), px(size))

    # Keep the camera axis intact, including the offset of each profile's nose.
    # The mirrored pairs share a column width, with less space for the profiles.
    radii = [max(w // 2 - b[0], b[2] - w // 2) for _, b, _ in views]
    full = max(radii[0], radii[2])
    side = max(radii[1], radii[3])
    gap, left, right = px(154), px(245), px(126)
    centers = [left + full + i * (full + side + gap) for i in range(4)]
    width = centers[-1] + side + right
    top = px(118)
    sheet = Image.new("RGB", (width, h + top + px(76)), "#eeefea")
    draw = ImageDraw.Draw(sheet)
    ink = "#1e4742"
    inset = px(86)
    header = px(102)
    title = font("simkai.ttf", 88)
    role = font("msyhbd.ttc", 57)
    kind = font("msyh.ttc", 44)
    guide = font("msyh.ttc", 36)
    caption = font("msyhbd.ttc", 54)
    draw.text((inset, header), "回春堂", ink, font=title, anchor="lm")
    bar = inset + px(305)
    draw.line((bar, header - px(29), bar, header + px(29)), "#b66844", px(5))
    draw.text((bar + px(45), header), "坐堂郎中", ink, font=role, anchor="lm")
    draw.text((width - inset, header), "人物建模参考　·　正交四视图",
              "#506761", font=kind, anchor="rm")

    for z, name in GUIDES:
        y = top + round(h * (0.5 + (1 - z) / 2.24))
        draw.text((inset, y), name, "#687c74", font=guide, anchor="lm")
        end = width - inset
        for x in range(inset + px(109), end, px(32)):
            draw.line((x, y, min(x + px(18), end), y), "#becac1", px(2))

    for center, (image, bounds, label) in zip(centers, views):
        cutout = image.crop(bounds)
        sheet.paste(cutout, (center - w // 2 + bounds[0], top + bounds[1]), cutout)
        draw.text((center, sheet.height - px(98)), label, ink, font=caption, anchor="mm")
    return sheet


if __name__ == "__main__":
    page = compose()
    page.save(ROOT / "sheet.png")
    size = (1600, round(1600 * page.height / page.width))
    preview = page.resize(size, getattr(Image, "Resampling", Image).LANCZOS)
    preview.save(ROOT / "preview.jpg", quality=95, subsampling=0)
