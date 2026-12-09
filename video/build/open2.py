# -*- coding: utf-8 -*-
"""open2.py —— 开场：三周的对话在屏幕里放完，然后被整段抬走，只剩初次见面的问候。

要点（上一版为什么难看）：
1. 上一版是"幻灯片 + 淡入"，画面死了 10 秒；这一版对话是**在播**的，一直在动。
2. 上一版靠一行字幕解释"三周"；这一版让三周真的过去——日期条自己在跳。
3. 擦除是**整段被抬走**，不是逐条消失；抬走之后留白，再出现那句问候。
"""

import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mix
import stage
import tts

W, H, FPS = 1920, 1080, 30

PAPER = (247, 244, 238)
PANEL = (253, 251, 247)
INK = (43, 38, 34)
DIM = (107, 99, 90)
ACC = (138, 106, 59)
LINE = (227, 221, 210)
HIS = (241, 234, 223)

D1, D2, D3 = "11月12日 · 周三", "11月19日 · 周三", "11月26日 · 周三"
DATE_AFTER = "12月03日 · 周三"
GREET = "你好呀，今天想聊点什么？"

CONVO = [
    (D1, "his", "今天加班到九点，刚到家。", "21:02"),
    (None, "her", "那……吃饭了吗。", "21:03"),
    (None, "his", "吃了，泡面。", "21:03"),
    (None, "her", "泡面不算吃饭。", "21:04"),
    (None, "his", "那你给我做啊。", "21:05"),
    (D2, "her", "下次。", "21:05"),
    (None, "his", "你说的下次，都是不存在的下次。", "21:07"),
    (None, "her", "存在。", "21:08"),
    (None, "his", "那我等着。", "21:09"),
    (None, "her", "嗯。", "21:10"),
    (D3, "his", "我今天不太舒服。", "22:41"),
    (None, "her", "怎么了。", "22:41"),
    (None, "his", "没什么，就是有点累。", "22:43"),
    (None, "her", "那早点睡。", "22:44"),
    (None, "his", "好。", "22:45"),
]

PX0, PY0, PX1, PY1 = 240, 100, 1680, 856
PAD = 40
HEAD = 62
CW = (PX1 - PX0) - PAD * 2
CH = (PY1 - PY0) - HEAD - PAD * 2
INNER = 52
MSG = 33
BPX, BPY = 24, 18
GAP = 20
DIV_H = 62

A0, STEP = 0.35, 0.46      # 第一句出现的时间、之后每句间隔
ENTER = 0.16               # 单句入场时长


def F(size, bold=False):
    path = "C:/Windows/Fonts/msyhbd.ttc" if bold else "C:/Windows/Fonts/msyh.ttc"
    return ImageFont.truetype(path, size)


def blend(bg, fg, a):
    if a >= 0.999:
        return fg
    return tuple(int(round(bg[i] * (1 - a) + fg[i] * a)) for i in range(3))


def ease_out(t):
    t = max(0.0, min(1.0, t))
    return 1 - (1 - t) ** 3


def c01(x):
    return max(0.0, min(1.0, x))


_rng = np.random.default_rng(20261208)
GRAIN = _rng.normal(0, 1.8, (H, W, 3)).astype(np.float32)


def camera(img, zoom=1.0, cx=W / 2, cy=H / 2):
    if abs(zoom - 1.0) < 1e-4:
        return img
    w, h = int(round(W * zoom)), int(round(H * zoom))
    big = img.resize((w, h), Image.LANCZOS)
    left, top = int(round(cx * zoom - W / 2)), int(round(cy * zoom - H / 2))
    left = max(0, min(w - W, left))
    top = max(0, min(h - H, top))
    return big.crop((left, top, left + W, top + H))


def finish(img):
    a = np.asarray(img).astype(np.float32) + GRAIN
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def text(d, xy, s, size, color, bg, alpha=1.0, bold=False, anchor="lm"):
    if alpha <= 0.004:
        return
    d.text(xy, s, font=F(size, bold), fill=blend(bg, color, alpha), anchor=anchor)


def rich(d, xy, parts, size, bg, alpha=1.0):
    if alpha <= 0.004:
        return
    x = xy[0]
    for s, color, bold in parts:
        f = F(size, bold)
        d.text((x, xy[1]), s, font=f, fill=blend(bg, color, alpha), anchor="lm")
        x += f.getlength(s)


def text_w(s, size, bold=False):
    b = F(size, bold).getbbox(s)
    return b[2] - b[0]


def bubble_geom(s):
    return int(text_w(s, MSG)) + BPX * 2, int(MSG * 1.45) + BPY * 2


def appear(i):
    return A0 + i * STEP


def blocks_at(t):
    """生成 t 时刻可见的块序列：[(kind, payload, 出现进度)]，自上而下。"""
    out = []
    for i, (date, side, s, tm) in enumerate(CONVO):
        if t < appear(i) - 0.001:
            break
        p = c01((t - appear(i)) / ENTER)
        if date:
            out.append(("div", date, p))
        out.append(("msg", (side, s, tm), p))
    return out


def draw_chat(t, reset_at):
    im = Image.new("RGB", (CW, CH), PANEL)
    d = ImageDraw.Draw(im)
    bg = PANEL

    blocks = blocks_at(t)
    e = c01((t - reset_at) / 0.8)          # 抬走进度

    # 先量高度，再自下而上定位（真聊天窗口的行为：新的在底下，旧的被顶上去）
    heights = []
    for kind, payload, _ in blocks:
        heights.append(DIV_H if kind == "div" else bubble_geom(payload[1])[1] + GAP)
    total = sum(heights)
    y = (CH - PAD) - total if total > CH - PAD * 2 else CH - PAD - total

    for k, (kind, payload, p) in enumerate(blocks):
        h = heights[k]
        if kind == "div":
            cy = int(y + DIV_H / 2)
            a = p
            if e > 0:
                a *= 1 - e
                cy -= int(46 * e)
            if a > 0.004:
                f = F(21)
                tw = f.getlength(payload)
                col = blend(bg, LINE, a)
                d.line([(INNER, cy), (CW / 2 - tw / 2 - 20, cy)], fill=col, width=1)
                d.line([(CW / 2 + tw / 2 + 20, cy), (CW - INNER, cy)], fill=col, width=1)
                text(d, (CW / 2, cy), payload, 21, DIM, bg, a * 0.9, anchor="mm")
            y += h
            continue

        side, s, tm = payload
        bw, bh = bubble_geom(s)
        a = p
        yy = y + int(10 * (1 - p))
        if e > 0:
            a *= 1 - c01(e * 1.15)
            yy -= int(52 * e)
        if a <= 0.004:
            y += h
            continue
        x = INNER if side == "her" else CW - INNER - bw
        fill = blend(bg, PANEL if side == "her" else HIS, a)
        if side == "her":
            d.rounded_rectangle([x, yy, x + bw, yy + bh], radius=3, fill=fill,
                                outline=blend(bg, LINE, a), width=1)
        else:
            d.rounded_rectangle([x, yy, x + bw, yy + bh], radius=3, fill=fill)
        text(d, (x + BPX, yy + bh // 2), s, MSG, INK, fill, a)
        if side == "her":
            text(d, (x + bw + 14, yy + bh // 2), tm, 16, DIM, bg, a * 0.8)
        else:
            text(d, (x - 14, yy + bh // 2), tm, 16, DIM, bg, a * 0.8, anchor="rm")
        y += h

    # 重置之后：新日期、输入中、问候
    a_div = c01((t - reset_at - 0.75) / 0.4)
    if a_div > 0.01:
        cy = 58
        f = F(21)
        tw = f.getlength(DATE_AFTER)
        col = blend(bg, LINE, a_div)
        d.line([(INNER, cy), (CW / 2 - tw / 2 - 20, cy)], fill=col, width=1)
        d.line([(CW / 2 + tw / 2 + 20, cy), (CW - INNER, cy)], fill=col, width=1)
        text(d, (CW / 2, cy), DATE_AFTER, 21, DIM, bg, a_div * 0.9, anchor="mm")

    ta = c01((t - reset_at - 1.25) / 0.25) * (1 - c01((t - reset_at - 2.05) / 0.2))
    if ta > 0.01:
        y0, x, bw, bh = 128, INNER, 112, 58
        d.rounded_rectangle([x, y0, x + bw, y0 + bh], radius=3,
                            fill=blend(bg, PANEL, ta), outline=blend(bg, LINE, ta), width=1)
        for k in range(3):
            ph = math.sin(t * 3.6 - k * 0.85)
            r = 5.4 + 1.3 * max(0.0, ph)
            cx, cy = x + 32 + k * 24, y0 + bh / 2
            d.ellipse([cx - r, cy - r, cx + r, cy + r],
                      fill=blend(bg, DIM, ta * (0.5 + 0.5 * max(0.0, ph))))

    if t > reset_at + 2.05:
        p = ease_out((t - reset_at - 2.05) / 0.5)
        bw, bh = bubble_geom(GREET)
        x, yy = INNER, 128 - int(8 * (1 - p))
        fill = blend(bg, PANEL, p)
        d.rounded_rectangle([x, yy, x + bw, yy + bh], radius=3, fill=fill,
                            outline=blend(bg, ACC, p), width=1)
        text(d, (x + BPX, yy + bh // 2), GREET, MSG, INK, fill, p)

    return im


def header_date(t, reset_at):
    # 顶栏日期跟着清空动作走：全部抬走之后才换成新日期
    if c01((t - reset_at) / 0.8) > 0.92:
        return DATE_AFTER
    blocks = blocks_at(t)
    for kind, payload, _ in reversed(blocks):
        if kind == "div":
            return payload
    return D1


_shadow = None


def panel_shadow():
    global _shadow
    if _shadow is None:
        m = Image.new("L", (W, H), 0)
        ImageDraw.Draw(m).rounded_rectangle([PX0, PY0 + 12, PX1, PY1 + 12], radius=5, fill=24)
        _shadow = m.filter(ImageFilter.GaussianBlur(24))
    return _shadow


def draw_panel(t, reset_at):
    im = Image.new("RGB", (W, H), PAPER)
    im.paste(Image.new("RGB", (W, H), (32, 28, 24)), (0, 0), panel_shadow())
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([PX0, PY0, PX1, PY1], radius=5, fill=PANEL, outline=LINE, width=1)
    d.line([(PX0, PY0 + HEAD), (PX1, PY0 + HEAD)], fill=LINE, width=1)

    text(d, (PX0 + 32, PY0 + HEAD / 2), "方寸", 23, INK, PANEL, 1.0, bold=True)
    x2 = PX0 + 32 + text_w("方寸", 23, True) + 13
    text(d, (x2, PY0 + HEAD / 2), "· 本地档案", 21, DIM, PANEL)
    text(d, (PX1 - 32, PY0 + HEAD / 2), header_date(t, reset_at), 20, DIM, PANEL, 0.9, anchor="rm")

    chat = draw_chat(t, reset_at)
    FH = 40
    grad = Image.new("L", (1, FH))
    for yy in range(FH):
        grad.putpixel((0, yy), int(255 * (1 - yy / FH) ** 1.7))
    grad = grad.resize((CW, FH))
    chat.paste(Image.new("RGB", (CW, FH), PANEL), (0, 0), grad)
    im.paste(chat, (PX0 + PAD, PY0 + HEAD + PAD))
    return im


def build_timeline():
    lines = [
        ("o2_l1", "和一个角色连续聊了三周。"),
        ("o2_l2", "某天你重新进来，她还是会用第一次见面的口气问：「你好呀，今天想聊点什么？」"),
        ("o2_l3", "三周的往来，一句话就清零了。"),
    ]
    T, cur = {}, 0.6
    for key, s in lines:
        wav, dur = tts.synth(s, key)
        T[key] = (cur, dur, wav)
        cur += dur + 0.45
    return T, cur, lines


def frame_at(t, reset_at, cap_at):
    im = draw_panel(t, reset_at)
    if t <= reset_at:
        z = 1.0 + 0.04 * (t / max(0.1, reset_at))
    else:
        z = 1.04 + 0.05 * ease_out((t - reset_at) / 3.0)
    cy = 545
    if t > reset_at + 1.8:
        cy = 545 - 210 * ease_out((t - reset_at - 1.8) / 2.6)
    im = camera(im, z, W / 2, cy)

    a = c01((t - cap_at) / 0.5)
    if a > 0.01:
        d = ImageDraw.Draw(im)
        y = 986 - int(12 * (1 - a))
        rich(d, (PX0 + 6, y),
             [("三周的往来，一句话就", INK, True), ("清零", ACC, True), ("了。", INK, True)],
             44, PAPER, a)
    return finish(im)


def main():
    T, end, lines = build_timeline()
    d2 = T["o2_l2"][1]
    # 台词说到"某天你重新进来"之后再抬走
    reset_at = T["o2_l2"][0] + 0.50 * d2
    cap_at = T["o2_l3"][0]
    total = end + 1.2
    print("时长 %.2f  重置 %.2f  字幕 %.2f  最后一句出现 %.2f"
          % (total, reset_at, cap_at, appear(len(CONVO) - 1)))

    segs = [(T[k][2], T[k][0], 1.0) for k, *_ in lines]
    master = os.path.join(stage.ROOT, "audio", "open2_master.wav")
    mix.build(segs, master, tail=1.2)

    n = int(round(total * FPS))
    frames = (frame_at(i / FPS, reset_at, cap_at) for i in range(n))
    out = os.path.join(stage.ROOT, "out", "open2.mp4")
    cnt, path = stage.encode(frames, out, master, fps=FPS)
    print("输出:", path, cnt, "帧", round(os.path.getsize(path) / 1e6, 2), "MB")


if __name__ == "__main__":
    main()