# -*- coding: utf-8 -*-
"""icon_concepts.py —— 图标候选：四个方案的对照板（含 16px 可辨性阶梯）。"""

import os
from PIL import Image, ImageDraw, ImageFont

S = 1024                     # 超采样画布
OUT = 256                    # 预览尺寸

PAPER = (247, 244, 238)
INK = (43, 38, 34)
DIM = (107, 99, 90)
ACC = (138, 106, 59)
LINE = (227, 221, 210)
SEAL = (156, 74, 60)


def plate(d, inset=0, fill=PAPER, edge=None):
    r = int(S * 0.225)
    d.rounded_rectangle([inset, inset, S - 1 - inset, S - 1 - inset], radius=r,
                        fill=fill, outline=edge, width=max(1, int(S * 0.006)))


def concept_a(d):
    """方寸·点：一个方框，里面一个小点。"""
    plate(d)
    m, w = int(S * 0.235), int(S * 0.075)
    d.rounded_rectangle([m, m, S - m, S - m], radius=int(S * 0.05),
                        outline=INK, width=w)
    r = int(S * 0.085)
    cx = cy = S // 2
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=ACC)


def concept_b(d):
    """方寸·未合：三边收笔，上边一笔还没画完。"""
    plate(d)
    m, w = int(S * 0.235), int(S * 0.075)
    l, r_, t, b = m, S - m, m, S - m
    # 左、下、右
    d.line([(l + w // 2, t + int(S * 0.10)), (l + w // 2, b - w // 2)], fill=INK, width=w)
    d.line([(l + w // 2, b - w // 2), (r_ - w // 2, b - w // 2)], fill=INK, width=w)
    d.line([(r_ - w // 2, b - w // 2), (r_ - w // 2, t + int(S * 0.16))], fill=INK, width=w)
    # 上边：从左边起笔，向上抬起，在 72% 处收住（笔锋）
    end_x = l + int((r_ - l) * 0.72)
    pts = []
    for i in range(121):
        k = i / 120
        x = l + (end_x - l) * k
        y = t + int(S * 0.10) - int(S * 0.045) * k ** 1.6
        pts.append((x, y))
    d.line(pts, fill=INK, width=w, joint="curve")
    # 收笔处稍粗一点，像顿了一下
    ex, ey = pts[-1]
    rr = w * 0.62
    d.ellipse([ex - rr, ey - rr, ex + rr, ey + rr], fill=INK)


def concept_c(d):
    """年轮：同心弧，最外一圈还没长满。"""
    plate(d)
    cx, cy = int(S * 0.30), int(S * 0.72)
    for i, (rad, col, wd, span) in enumerate([
            (int(S * 0.20), ACC, int(S * 0.055), (300, 360)),
            (int(S * 0.34), INK, int(S * 0.050), (285, 360)),
            (int(S * 0.48), INK, int(S * 0.045), (300, 345)),
    ]):
        d.arc([cx - rad, cy - rad, cx + rad, cy + rad], start=span[0], end=span[1],
              fill=col, width=wd)
    r = int(S * 0.045)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=INK)


def concept_d(d):
    """印章：朱色方印，阴文。"""
    plate(d)
    m = int(S * 0.215)
    d.rounded_rectangle([m, m, S - m, S - m], radius=int(S * 0.045), fill=SEAL)
    # 阴文：一个点 + 一道弧（"心"的抽象）
    r = int(S * 0.055)
    cx, cy = S // 2, int(S * 0.60)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=PAPER)
    rr = int(S * 0.135)
    d.arc([cx - rr, cy - rr - int(S * 0.055), cx + rr, cy + rr - int(S * 0.055)],
          start=200, end=340, fill=PAPER, width=int(S * 0.05))


CONCEPTS = [("A 方寸·点", concept_a), ("B 方寸·未合", concept_b),
            ("C 年轮", concept_c), ("D 印章", concept_d)]


def render(fn, size=OUT):
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    fn(ImageDraw.Draw(img))
    return img.resize((size, size), Image.LANCZOS)


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    big = 256
    pad, gap = 40, 26
    ladder = [16, 24, 32, 48, 64]
    row_h = big + 96
    W = pad * 2 + big + gap + sum(ladder) + gap * len(ladder)
    H = pad * 2 + row_h * len(CONCEPTS) + 60
    sheet = Image.new("RGB", (W, H), (250, 250, 250))
    d = ImageDraw.Draw(sheet)
    font = ImageFont.truetype("C:/Windows/Fonts/msyhbd.ttc", 22)
    small = ImageFont.truetype("C:/Windows/Fonts/msyh.ttc", 15)

    d.text((pad, 22), "方寸心云 · 图标候选（左：256px 预览；右：16–64px 实物尺寸，上浅底 / 下深底）",
           font=font, fill=(40, 40, 40))

    for i, (name, fn) in enumerate(CONCEPTS):
        y = 66 + i * row_h
        d.text((pad, y + big + 8), name, font=small, fill=(90, 90, 90))
        big_img = render(fn, big)
        sheet.paste(big_img, (pad, y), big_img)

        x = pad + big + gap
        for s in ladder:
            ic = render(fn, s)
            sheet.paste(ic, (x, y + 10), ic)                    # 浅底
            dark = Image.new("RGB", (s, s), (32, 32, 34))
            dark.paste(ic, (0, 0), ic)
            sheet.paste(dark, (x, y + 10 + big // 2 + 10))
            d.text((x, y + big - 14), f"{s}", font=small, fill=(150, 150, 150))
            x += s + gap

    out = os.path.join(here, "icon-concepts.png")
    sheet.save(out)
    print("saved", out, sheet.size)

    # 单独导出推荐方案的多尺寸 PNG，备用
    for s in (16, 24, 32, 48, 64, 128, 256):
        render(concept_b, s).save(os.path.join(here, f"icon_b_{s}.png"))


if __name__ == "__main__":
    main()