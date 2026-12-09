"""stage.py —— 页面化渲染的合成引擎。

思路：
1. 每个视觉元素用 HTML 渲染成一张**带透明通道**的 PNG（Edge headless，一次一张，带缓存）；
2. 每帧用 PIL 按时间曲线合成：透明度、位移、从左/中/右展开；
3. 帧序列 + 占位音频一起编进 MP4（av / libx264 + aac）。

这样排版用 CSS，动画在 Python 里算，改字只重渲那一层。
"""

import os
import subprocess
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # -> video/
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
W, H = 1920, 1080

# 产品设计令牌（纸感皮肤），与 product/ui/design-tokens.css 一致
PAPER = (247, 244, 238)
INK = (43, 38, 34)
DIM = (107, 99, 90)
ACC = (138, 106, 59)
LINE = (227, 221, 210)

BASE_CSS = """
:root{--paper:#f7f4ee;--ink:#2b2622;--dim:#6b635a;--acc:#8a6a3b;--line:#e3ddd2;--panel:#fdfbf7}
body{font-family:"Microsoft YaHei UI","Microsoft YaHei",sans-serif;color:var(--ink);
     -webkit-font-smoothing:antialiased;letter-spacing:.5px}
.dim{color:var(--dim)} .acc{color:var(--acc)} .b{font-weight:600}
"""


# ---------- 缓动 ----------
def ease_out(t):
    return 1 - (1 - t) ** 3


def ease_in_out(t):
    return t * t * (3 - 2 * t)


def linear(t):
    return t


# ---------- 时间轴 ----------
def track(t, pts, ease=ease_out):
    """pts = [(时间, 值), ...]，按时间线性插值并套缓动。"""
    if t <= pts[0][0]:
        return pts[0][1]
    for (t0, v0), (t1, v1) in zip(pts, pts[1:]):
        if t <= t1:
            k = 0.0 if t1 == t0 else (t - t0) / (t1 - t0)
            return v0 + (v1 - v0) * ease(k)
    return pts[-1][1]


# ---------- 层渲染 ----------
def layer_png(name, body, css="", force=False):
    """把一段 HTML 渲染成 1920x1080 的透明 PNG，带缓存。"""
    out_dir = os.path.join(ROOT, "frames", "layers")
    tmp_dir = os.path.join(ROOT, "tmp")
    os.makedirs(out_dir, exist_ok=True)
    os.makedirs(tmp_dir, exist_ok=True)
    png = os.path.join(out_dir, name + ".png")
    html = os.path.join(tmp_dir, name + ".html")
    if os.path.exists(png) and not force:
        return png
    doc = f"""<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
html,body{{margin:0;width:{W}px;height:{H}px;background:transparent;overflow:hidden}}
*{{box-sizing:border-box;margin:0;padding:0}}
{BASE_CSS}
{css}</style></head><body>{body}</body></html>"""
    with open(html, "w", encoding="utf-8") as f:
        f.write(doc)
    cmd = [
        EDGE, "--headless=new", "--disable-gpu", "--hide-scrollbars",
        "--default-background-color=00000000", "--force-device-scale-factor=1",
        "--run-all-compositor-stages-before-draw",
        f"--screenshot={png}", f"--window-size={W},{H}",
        "file:///" + html.replace("\\", "/"),
    ]
    subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
    if not os.path.exists(png):
        raise RuntimeError("渲染失败：" + name)
    return png


class Layer:
    """一个视觉层：一张 PNG + 若干条随时间变化的曲线。"""

    def __init__(self, name, body=None, css="", png=None, z=0,
                 alpha=None, x=None, y=None, reveal=None, reveal_dir="left",
                 force=False):
        self.name = name
        self.path = png or layer_png(name, body, css, force=force)
        self.z = z
        self.alpha = alpha          # [(t, 0..1)]
        self.x = x                  # [(t, 像素)]
        self.y = y
        self.reveal = reveal        # [(t, 0..1)] 展开比例
        self.reveal_dir = reveal_dir
        self._img = None

    @property
    def img(self):
        if self._img is None:
            self._img = Image.open(self.path).convert("RGBA")
        return self._img


def _alpha_table(a):
    return [int(round(v * a)) for v in range(256)]


def compose(t, layers, bg=PAPER):
    """合成 t 秒时的一帧。"""
    canvas = Image.new("RGB", (W, H), bg)
    for L in sorted(layers, key=lambda z: z.z):
        a = track(t, L.alpha, linear) if L.alpha else 1.0
        if a <= 0.002:
            continue
        im = L.img
        if a < 0.999:
            im = im.copy()
            im.putalpha(im.getchannel("A").point(_alpha_table(a)))
        f = track(t, L.reveal, ease_out) if L.reveal else 1.0
        if f <= 0.002:
            continue
        ox, oy = 0, 0
        if f < 0.999:
            w = max(1, int(im.width * f))
            if L.reveal_dir == "left":
                im = im.crop((0, 0, w, im.height))
            elif L.reveal_dir == "right":
                im = im.crop((im.width - w, 0, im.width, im.height))
                ox = im.width - w if False else 0
            else:  # center
                left = (im.width - w) // 2
                im = im.crop((left, 0, left + w, im.height))
                ox = left
        dx = int(track(t, L.x, ease_out)) if L.x else 0
        dy = int(track(t, L.y, ease_out)) if L.y else 0
        canvas.paste(im, (dx + ox, dy), im)
    return canvas


# ---------- 编码 ----------
def encode(frames, out_mp4, wav_path=None, fps=30, crf=18):
    """frames: 可迭代的 PIL.Image(RGB)。wav_path 为空则输出无声视频。"""
    import av
    os.makedirs(os.path.dirname(out_mp4), exist_ok=True)
    container = av.open(out_mp4, mode="w")
    # 两条流必须在写入任何包之前建好：mp4 头一旦写出，就不能再添流
    src = av.open(wav_path) if wav_path else None
    astream_in = src.streams.audio[0] if src else None
    aus = None
    if astream_in is not None:
        aus = container.add_stream("aac", rate=astream_in.rate)
        aus.layout = "mono" if astream_in.channels == 1 else "stereo"
    vs = container.add_stream("libx264", rate=fps)
    vs.width, vs.height, vs.pix_fmt = W, H, "yuv420p"
    vs.options = {"crf": str(crf), "preset": "medium"}
    n = 0
    for img in frames:
        frame = av.VideoFrame.from_ndarray(_np(img), format="rgb24")
        frame.pts = n
        for pkt in vs.encode(frame):
            container.mux(pkt)
        n += 1
    for pkt in vs.encode():
        container.mux(pkt)
    if astream_in is not None:
        for af in src.decode(astream_in):
            af.pts = None
            for pkt in aus.encode(af):
                container.mux(pkt)
        for pkt in aus.encode():
            container.mux(pkt)
        src.close()
    container.close()
    return n, out_mp4


def _np(img):
    import numpy as np
    return np.asarray(img.convert("RGB"))