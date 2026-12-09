# -*- coding: utf-8 -*-
"""icon_v2.py —— 图标候选 v2：三个能过 16px 的方案，工艺修正版。

v1 的教训：
- A「框+点」读成停止键；
- B 用折线叠笔锋，接头处成了毛毛虫；
- C 同心弧从 45° 起笔，读成 WiFi；
- D 朱色块+白点弧，读成「人」。
v2 改用：沿路径逐个盖圆来做笔锋（平滑收尖），并统一到 16px 能认的剪影。
"""

import math
import os

from PIL import Image, ImageDraw, ImageFont

S = 2048          # 超采样
PAPER = (247, 244, 238)
PAPER2 = (240, 233, 221)
INK = (43, 38, 34)
ACC = (138, 106, 59)
BORDER = (227, 221, 210)


def bez(p0, p1, p2, t):
    x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0]
    y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]
    return x, y


def taper(d, p0, p1, p2, w0, w1, color, steps=420):
    """沿二次贝塞尔逐点盖圆：宽度从 w0 渐变到 w1，末端收成尖。"""
    for i in range(steps + 1):
        t = i / steps
        x, y = bez(p0, p1, p2, t)
        w = w0 + (w1 - w0) * (t ** 1.4)
        r = w / 2
        d.ellipse([x - r, y - r, x + r, y + r], fill=color)


def polyline(d, pts, w, color, steps=260):
    """折线也用盖圆画，保证转角不出现缺口。"""
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        for i in range(steps + 1):
            t = i / steps
            x, y = ax + (bx - ax) * t, ay + (by - ay) * t
            r = w / 2
            d.ellipse([x - r, y - r, x + r, y + r], fill=color)


def plate(d, fill=PAPER, edge=BORDER):
    r = int(S * 0.225)
    d.rounded_rectangle([0, 0, S - 1, S - 1], radius=r, fill=fill,
                        outline=edge, width=max(1, int(S * 0.0035)))


# ---------------- 方案一：方寸 · 未合 ----------------
def concept_unclosed(d):
    """三边入纸，上边一笔未收——「方寸」还在被写。"""
    plate(d)
    W = int(S * 0.082)                 # 笔画宽
    m = int(S * 0.245)                 # 内缩
    l, r_, t, b = m, S - m, m, S - m
    # 左 + 下 + 右，一气呵成
    polyline(d, [(l, t + int(S * 0.085)), (l, b), (r_, b), (r_, t + int(S * 0.150))], W, INK)
    # 上边：从左上起笔，微微上抬，在 74% 处收笔
    endx = l + (r_ - l) * 0.74
    taper(d, (l, t + int(S * 0.085)), ((l + endx) / 2, t - int(S * 0.020)),
          (endx, t + int(S * 0.010)), W, int(W * 0.18), INK)


# ---------------- 方案二：墨印 ----------------
def concept_seal(d):
    """实心墨块，内留纸色一点——剪影最硬，16px 最稳。"""
    plate(d)
    m = int(S * 0.205)
    d.rounded_rectangle([m, m, S - m, S - m], radius=int(S * 0.055), fill=INK)
    r = int(S * 0.072)
    cx, cy = S // 2, int(S * 0.470)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=PAPER)
    # 下方一道纸色短弧，读作「有东西在下面」而不是人头
    rr = int(S * 0.135)
    d.arc([cx - rr, cy - rr + int(S * 0.115), cx + rr, cy + rr + int(S * 0.115)],
          start=205, end=335, fill=PAPER, width=int(S * 0.062))


# ---------------- 方案三：叠页 ----------------
def concept_stack(d):
    """后页实心，前页纸色——昨天与今天叠在一起。"""
    plate(d)
    wd = int(S * 0.058)                # 页面描边
    # 后页：实心墨色，右上错位
    d.rounded_rectangle([int(S * 0.300), int(S * 0.175), int(S * 0.800), int(S * 0.720)],
                        radius=int(S * 0.030), fill=INK)
    # 前页：纸色 + 墨描边，左下错位
    x0, y0, x1, y1 = int(S * 0.205), int(S * 0.300), int(S * 0.705), int(S * 0.845)
    d.rounded_rectangle([x0, y0, x1, y1], radius=int(S * 0.030),
                        fill=PAPER, outline=INK, width=wd)
    # 页内两道横线：读作「写过的字」
    lw = int(S * 0.040)
    for k, fy in enumerate((0.455, 0.560)):
        ax = x0 + int(S * 0.075)
        bx = x1 - int(S * 0.075) - (0 if k == 0 else int(S * 0.075))
        polyline(d, [(ax, int(S * fy)), (bx, int(S * fy))], lw, ACC if k == 0 else INK)


CONCEPTS = [
    ("方寸·未合", concept_unclosed),
    ("墨印", concept_seal),
    ("叠页", concept_stack),
]


def render(fn, size):
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    fn(ImageDraw.Draw(img))
    return img.resize((size, size), Image.LANCZOS)


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    big = 240
    ladder = [64, 48, 32, 24, 16]
    pad, gap = 44, 24
    row_h = big + 110
    W = pad * 2 + big + gap * 2 + sum(ladder) + gap * len(ladder) + 40
    H = 96 + row_h * len(CONCEPTS) + 30
    sheet = Image.new("RGB", (W, H), (252, 252, 252))
    d = ImageDraw.Draw(sheet)
    h1 = ImageFont.truetype("C:/Windows/Fonts/msyhbd.ttc", 26)
    h2 = ImageFont.truetype("C:/Windows/Fonts/msyh.ttc", 16)

    d.text((pad, 26), "方寸心云 · 图标候选 v2", font=h1, fill=(35, 35, 35))
    d.text((pad, 62), "大图 256px；右侧为实际尺寸，上排浅底、下排深底（任务栏）",
           font=h2, fill=(120, 120, 120))

    for i, (name, fn) in enumerate(CONCEPTS):
        y = 100 + i * row_h
        d.text((pad, y + big + 14), name, font=h2, fill=(80, 80, 80))
        bimg = render(fn, big)
        sheet.paste(bimg, (pad, y), bimg)

        x = pad + big + gap * 2
        for s in ladder:
            ic = render(fn, s)
            sheet.paste(ic, (x, y + 12), ic)
            dark = Image.new("RGB", (s, s), (30, 30, 32))
            dark.paste(ic, (0, 0), ic)
            sheet.paste(dark, (x, y + 12 + big // 2 + 8))
            d.text((x, y + big - 4), f"{s}", font=h2, fill=(160, 160, 160))
            x += s + gap

    out = os.path.join(here, "icon-v2.png")
    sheet.save(out)
    print("saved", out, sheet.size)

    for name, fn in CONCEPTS:
        tag = {"方寸·未合": "unclosed", "墨印": "seal", "叠页": "stack"}[name]
        for s in (16, 24, 32, 48, 64, 128, 256):
            render(fn, s).save(os.path.join(here, f"ic_{tag}_{s}.png"))


if __name__ == "__main__":
    main()