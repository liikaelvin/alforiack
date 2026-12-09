# -*- coding: utf-8 -*-
"""make_icon.py —— 把立绘处理成 Windows 图标。

流程：裁切（二游图标构图）→ 抠白底（连通域，保留围裙/头饰的白色）
      → 三版（纸底 / 透明 / 深蓝底）→ 多尺寸（16px 单独加强）
      → 手写 ICO（PNG 内嵌，不依赖 PIL 的自动缩放）
"""

import os
import struct

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

SRC = r"C:\Users\lenovo\.dsh\attachments\v1\objects\44\44937a5d7ed7aa5f90e84e21625e57af8fb00529650b20a049d4f720546e6bf2"
HERE = os.path.dirname(os.path.abspath(__file__))

PAPER = (247, 244, 238)
NAVY = (30, 36, 56)

# 构图：眼睛落在画布高度的 44%，脸居中
EYE_Y = 0.40
CROP_SIDE = 1080
FACE_CX = 770
EYE_PY = 570


def load():
    im = Image.open(SRC).convert("RGB")
    return im


def crop_square(im):
    top = int(EYE_PY - EYE_Y * CROP_SIDE)
    left = int(FACE_CX - CROP_SIDE / 2)
    top = max(0, min(top, im.height - CROP_SIDE))
    left = max(0, min(left, im.width - CROP_SIDE))
    return im.crop((left, top, left + CROP_SIDE, top + CROP_SIDE))


def matte(im):
    """白底抠图：只在「连到画布边缘的近白区域」上做透明，围裙/头饰的白保留。"""
    from scipy import ndimage

    a = np.asarray(im).astype(np.float32) / 255.0
    mn = a.min(axis=2)                     # 白底 min≈0.97；围裙≈0.84；皮肤更低

    # 1) 只认「足够白」的：阈值取 0.955，实测背景 0.969–0.976、围裙 p90 只有 0.953
    bright = mn > 0.955

    # 2) 再分两类：连到画布边缘的（外侧背景），和又亮又平的死白块（头发缝里的底）
    gray = a @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
    mean = ndimage.uniform_filter(gray, 5)
    sq = ndimage.uniform_filter(gray * gray, 5)
    std = np.sqrt(np.maximum(sq - mean * mean, 0))
    flat = std < 0.010                      # 蕾丝有褶皱，std 明显更大

    lab, n = ndimage.label(bright)
    border = set()
    for arr in (lab[0, :], lab[-1, :], lab[:, 0], lab[:, -1]):
        border.update(np.unique(arr).tolist())
    border.discard(0)

    bg = np.isin(lab, list(border)) | (bright & flat)
    bg = np.isin(lab, list(border))
    alpha = np.where(bg, 0.0, 1.0).astype(np.float32)

    # 边缘柔化一点点，避免硬锯
    alpha = np.asarray(Image.fromarray((alpha * 255).astype(np.uint8))
                       .filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32) / 255.0
    # 闭合小洞：白蕾丝的褶皱缝隙会被抠穿，补上（只补小于核的空洞，不碰大片背景）
    solid = ndimage.binary_closing(alpha > 0.5, ndimage.generate_binary_structure(2, 2),
                                   iterations=5, border_value=0)
    alpha = ndimage.gaussian_filter(solid.astype(np.float32), 0.7)

    # 收边：白底抠像会在边缘留一圈白毛，收掉约 1px 再补软
    a_img = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))
    a_img = a_img.filter(ImageFilter.GaussianBlur(0.6))
    alpha = np.asarray(a_img).astype(np.float32) / 255.0
    out = np.dstack([np.asarray(im).astype(np.float32) / 255.0, alpha])
    return Image.fromarray((out * 255).astype(np.uint8), mode="RGBA")


def fade_bottom(rgba, frac=0.10):
    """底部按比例淡出，人物融进底色。"""
    S = rgba.size[0]
    a = np.asarray(rgba.getchannel("A")).astype(np.float32) / 255.0
    y = np.arange(S, dtype=np.float32)[:, None] / S
    start = 1.0 - frac
    k = np.clip((y - start) / frac, 0, 1)
    k = 1.0 - (k ** 1.6) * 0.96          # 底部最低保留 4%，不留硬切
    a = a * k
    out = rgba.copy()
    out.putalpha(Image.fromarray((a * 255).astype(np.uint8)))
    return out


def bottom_shade(img, frac=0.24, strength=0.58):
    """底部压暗：不是淡出，是打光，避免白色衣物在深底上炸开。"""
    S = img.size[0]
    shade = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(shade)
    for i in range(int(S * frac)):
        k = i / max(1, int(S * frac))
        a = int(255 * strength * (k ** 1.8))
        y = S - int(S * frac) + i
        d.line([(0, y), (S, y)], fill=(8, 10, 20, a))
    out = img.copy()
    out.alpha_composite(shade)
    return out


def radial_glow(size, cx, cy, radius, color=(255, 255, 255), alpha=0.55):
    """头部后方的一团柔光，让底板不平。"""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    d = np.sqrt((xx - cx * size) ** 2 + (yy - cy * size) ** 2) / (radius * size)
    k = np.clip(1.0 - d, 0, 1) ** 2.0 * alpha
    layer = np.zeros((size, size, 4), dtype=np.uint8)
    layer[..., 0], layer[..., 1], layer[..., 2] = color
    layer[..., 3] = (k * 255).astype(np.uint8)
    return Image.fromarray(layer, mode="RGBA")


def vignette(size, strength=0.16):
    """四角轻微压暗：只在背景露出来的地方起作用。"""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size
    d = np.sqrt((xx - 0.5) ** 2 + (yy - 0.5) ** 2) / 0.7071
    k = np.clip(d - 0.45, 0, 1) ** 1.5 * strength
    layer = np.zeros((size, size, 4), dtype=np.uint8)
    layer[..., 3] = (k * 255).astype(np.uint8)
    return Image.fromarray(layer, mode="RGBA")


def vgrad_plate(size, stops, radius_ratio=0.225):
    """三点纵向渐变底板：stops = [(位置0-1, (r,g,b)), ...]。"""
    ys = np.linspace(0.0, 1.0, size, dtype=np.float32)
    pos = np.array([s[0] for s in stops], dtype=np.float32)
    cols = np.array([s[1] for s in stops], dtype=np.float32)
    line = np.stack([np.interp(ys, pos, cols[:, c]) for c in range(3)], axis=1)  # (S,3)
    arr = np.repeat(line[:, None, :], size, axis=1).astype(np.uint8)            # (S,S,3)
    plate = Image.fromarray(arr, mode="RGB").convert("RGBA")
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1],
                                           radius=int(size * radius_ratio), fill=255)
    plate.putalpha(mask)
    return plate


def on_plate(rgba, color, radius_ratio=0.225, margin=0.0):
    """铺一层圆角底。margin 为内缩比例。"""
    S = rgba.width
    plate = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(plate)
    d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * radius_ratio), fill=color + (255,))
    if margin > 0:
        inner = int(S * margin)
        art = rgba.resize((S - inner * 2, S - inner * 2), Image.LANCZOS)
        plate.alpha_composite(art, (inner, inner))
    else:
        plate.alpha_composite(rgba, (0, 0))
    # 关键：人物是方形的，贴上去会盖掉底板的圆角，必须按底板形状再裁一刀
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1],
                                           radius=int(S * radius_ratio), fill=255)
    out = plate.copy()
    out.putalpha(Image.composite(plate.getchannel("A"), Image.new("L", (S, S), 0), mask))
    return out


def tight_crop(img, k):
    """以眼睛为锚点再放大 k 倍：小尺寸只留脸。"""
    S = img.size[0]
    n = int(S / k)
    cx, cy = int(S * 0.50), int(S * 0.415)
    left = max(0, min(S - n, cx - n // 2))
    top = max(0, min(S - n, cy - int(n * 0.44)))
    return img.crop((left, top, left + n, top + n))


def downsample(img, size, boost=True, tight=False):
    """降采样。小尺寸可再收紧构图（只对透明版，板类收紧会把圆角裁掉）。"""
    if tight:
        if size <= 24:
            img = tight_crop(img, 1.40)
        elif size <= 32:
            img = tight_crop(img, 1.22)
        elif size <= 64:
            img = tight_crop(img, 1.18)
    out = img.resize((size, size), Image.LANCZOS)
    if boost and size <= 48:
        out = ImageEnhance.Contrast(out).enhance(1.12)
        out = out.filter(ImageFilter.UnsharpMask(radius=0.6, percent=130, threshold=0))
    if size <= 24:
        out = ImageEnhance.Color(out).enhance(1.10)
    return out


def light_rim(img, px=1, color=(255, 255, 255, 210)):
    """给透明版加一圈亮边，避免深色任务栏上发色沉底。"""
    S = img.size[0]
    mask = img.getchannel("A").point(lambda v: 255 if v > 12 else 0)
    grown = mask.filter(ImageFilter.MaxFilter(px * 2 + 1))
    rim = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    rim.paste(Image.new("RGBA", (S, S), color), (0, 0), grown)
    rim.alpha_composite(img)
    return rim


def write_ico(path, imgs):
    """手写 ICO：每个尺寸塞一张 PNG（Vista 起支持）。"""
    blobs = []
    for im in imgs:
        tmp = os.path.join(HERE, "_tmp_ico.png")
        im.save(tmp, format="PNG")
        with open(tmp, "rb") as f:
            blobs.append(f.read())
    os.remove(tmp)

    n = len(imgs)
    header = struct.pack("<HHH", 0, 1, n)
    offset = 6 + 16 * n
    entries, data = b"", b""
    for im, blob in zip(imgs, blobs):
        s = im.size[0]
        w = 0 if s >= 256 else s
        entries += struct.pack("<BBBBHHII", w, w, 0, 0, 1, 32, len(blob), offset)
        offset += len(blob)
        data += blob
    with open(path, "wb") as f:
        f.write(header + entries + data)


def main():
    im = crop_square(load())
    art = matte(im)
    art.save(os.path.join(HERE, "icon_art.png"))

    S = art.size[0]
    grad = vgrad_plate(S, [(0.0, (206, 188, 160)), (0.46, (240, 231, 213)), (1.0, (255, 253, 247))])
    grad.alpha_composite(radial_glow(S, 0.50, 0.66, 0.62, (255, 255, 255), 0.40))
    grad.alpha_composite(vignette(S, 0.14))
    grad.alpha_composite(art, (0, 0))
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.225), fill=255)
    graded = grad.copy()
    graded.putalpha(Image.composite(grad.getchannel("A"), Image.new("L", (S, S), 0), mask))
    # 上深下浅之后，底边在浅色桌面上会「消失」；补一道内描边把轮廓收住
    rim = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(rim).rounded_rectangle([1, 1, S - 2, S - 2], radius=int(S * 0.225),
                                          outline=(206, 196, 178, 150), width=max(2, int(S * 0.004)))
    graded.alpha_composite(rim)

    versions = {
        "paper": on_plate(art, PAPER),
        "paper3": graded,
        "clear": art,
    }
    for name, v in versions.items():
        v.save(os.path.join(HERE, f"icon_{name}_1024.png"))

    sizes = [256, 128, 64, 48, 32, 24, 16]
    for name, v in versions.items():
        small = []
        for s in sizes:
            img = downsample(v, s, tight=(name == "clear"))
            if name == "clear":
                img = light_rim(img, px=max(1, s // 64))
            small.append(img)
            img.save(os.path.join(HERE, f"icon_{name}_{s}.png"))
        write_ico(os.path.join(HERE, f"fangcun-{name}.ico"), small)
        print("wrote ico:", f"fangcun-{name}.ico")

    # 对照板
    big = 220
    pad, gap = 34, 18
    ladder = [64, 48, 32, 24, 16]
    W = pad * 2 + big + gap * 2 + sum(ladder) + gap * len(ladder) + 20
    H = 92 + (big + 74) * len(versions) + 16
    sheet = Image.new("RGB", (W, H), (252, 252, 252))
    d = ImageDraw.Draw(sheet)
    f1 = __import__("PIL.ImageFont", fromlist=["x"]).truetype("C:/Windows/Fonts/msyhbd.ttc", 24)
    f2 = __import__("PIL.ImageFont", fromlist=["x"]).truetype("C:/Windows/Fonts/msyh.ttc", 15)
    d.text((pad, 24), "大肥鱼 · 图标处理结果", font=f1, fill=(35, 35, 35))
    d.text((pad, 56), "左：256px；右：实际尺寸，上排浅底、下排深色任务栏", font=f2, fill=(120, 120, 120))

    labels = {"paper": "纸底 · 平涂", "paper3": "纸底 · 三点渐变（上深下浅）",
              "clear": "透明底（任务栏）"}
    for i, (name, v) in enumerate(versions.items()):
        y = 92 + i * (big + 74)
        d.text((pad, y + big + 10), labels[name], font=f2, fill=(80, 80, 80))
        b = v.resize((big, big), Image.LANCZOS)
        sheet.paste(b, (pad, y), b)
        x = pad + big + gap * 2
        for s in ladder:
            img = downsample(v, s, tight=(name == "clear"))
            if name == "clear":
                img = light_rim(img, px=max(1, s // 64))
            sheet.paste(img, (x, y + 8), img)
            dark = Image.new("RGB", (s, s), (30, 30, 32))
            dark.paste(img, (0, 0), img)
            sheet.paste(dark, (x, y + 8 + big // 2 + 6))
            d.text((x, y + big - 2), str(s), font=f2, fill=(165, 165, 165))
            x += s + gap

    sheet.save(os.path.join(HERE, "icon-result.png"))
    print("saved icon-result.png", sheet.size)


if __name__ == "__main__":
    main()