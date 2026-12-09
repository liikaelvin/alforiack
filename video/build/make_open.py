"""make_open.py —— 开场（第一章前半）样片。

产出：video/out/open.mp4（占位配音 + 字幕 SRT）
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import mix
import stage
import tts

FPS = 30
LEAD = 0.9
GAP = 0.55

LINES = [
    ("l1", "和一个角色连续聊了三周之后，某天你重新进来，她还是会用第一次见面的口气问："
           "「你好呀，今天想聊点什么？」"),
    ("l2", "三周的往来，一句话就清零了。"),
    ("l3", "这不是她的错。"),
    ("l4", "她的「你是谁」从来没有被存下来过，每一轮都是现场从聊天记录里重新猜的。"),
]


def build_timeline():
    T = {}
    cursor = LEAD
    for key, text in LINES:
        wav, dur = tts.synth(text, key)
        T[key] = (cursor, dur, wav)
        cursor += dur + GAP
    return T, cursor


def make_layers(T):
    t1, d1, _ = T["l1"]
    t2, d2, _ = T["l2"]
    t3, d3, _ = T["l3"]
    t4, d4, _ = T["l4"]

    brand = stage.Layer(
        "o_brand", z=1,
        body='<div class="brand">方寸 <span class="dim">· 本地档案</span></div><div class="rule"></div>',
        css=".brand{position:absolute;left:170px;top:92px;font-size:22px;letter-spacing:3px}"
            ".rule{position:absolute;left:170px;top:148px;width:1580px;height:1px;background:var(--line)}",
        alpha=[(0.15, 0), (0.75, 1)],
    )

    her = stage.Layer(
        "o_her", z=2,
        body='<div class="her">她</div>',
        css=".her{position:absolute;left:170px;top:302px;font-size:22px;letter-spacing:3px;color:var(--dim)}",
        alpha=[(t1 + 0.25, 0), (t1 + 0.65, 1), (t2 - 0.1, 1), (t2 + 0.5, 0.35),
               (t3 - 0.1, 0.35), (t3 + 0.4, 0)],
    )

    bubble = stage.Layer(
        "o_bubble", z=2,
        body='<div class="bubble">你好呀，今天想聊点什么？</div>',
        css=".bubble{position:absolute;left:170px;top:348px;width:1180px;padding:38px 46px;"
            "background:var(--panel);border:1px solid var(--line);font-size:48px;line-height:1.5}",
        reveal=[(t1 + 0.55, 0.02), (t1 + 4.05, 1)],
        alpha=[(t1 + 0.2, 0), (t1 + 0.6, 1), (t2 - 0.1, 1), (t2 + 0.5, 0.35),
               (t3 - 0.1, 0.35), (t3 + 0.4, 0)],
    )

    stmt = stage.Layer(
        "o_stmt", z=3,
        body='<div class="s">三周的往来，一句话就<span class="acc">清零</span>了。</div>',
        css=".s{position:absolute;left:170px;top:646px;font-size:66px;line-height:1.42;font-weight:600}",
        reveal=[(t2 + 0.15, 0.02), (t2 + 1.45, 1)],
        y=[(t2, 26), (t2 + 0.65, 0)],
        alpha=[(t2 - 0.1, 0), (t2 + 0.55, 1), (t3 - 0.1, 1), (t3 + 0.4, 0)],
    )

    r1 = stage.Layer(
        "o_r1", z=3,
        body='<div class="r1">这不是她的错。</div>',
        css=".r1{position:absolute;left:170px;top:430px;font-size:46px;color:var(--dim)}",
        alpha=[(t3 + 0.15, 0), (t3 + 0.65, 1)],
        reveal=[(t3 + 0.2, 0.05), (t3 + 1.1, 1)],
    )

    b1 = stage.Layer(
        "o_b1", z=3,
        body='<div class="b1">她的「你是谁」</div>',
        css=".b1{position:absolute;left:170px;top:520px;font-size:76px;line-height:1.4;font-weight:600}",
        y=[(t4 + 0.1, 22), (t4 + 0.8, 0)],
        alpha=[(t4 + 0.1, 0), (t4 + 0.7, 1)],
    )

    b2 = stage.Layer(
        "o_b2", z=3,
        body='<div class="b2">从来<span class="acc">没有存下来</span>过</div>',
        css=".b2{position:absolute;left:170px;top:646px;font-size:76px;line-height:1.4;font-weight:600}",
        y=[(t4 + 0.35 * d4, 22), (t4 + 0.35 * d4 + 0.7, 0)],
        alpha=[(t4 + 0.35 * d4, 0), (t4 + 0.35 * d4 + 0.6, 1)],
    )

    small = stage.Layer(
        "o_small", z=3,
        body='<div class="sm">每一轮都是现场，从聊天记录里重新猜的</div>',
        css=".sm{position:absolute;left:170px;top:800px;font-size:34px;color:var(--dim);letter-spacing:1px}",
        alpha=[(t4 + 0.66 * d4, 0), (t4 + 0.66 * d4 + 0.7, 1)],
        reveal=[(t4 + 0.66 * d4, 0.15), (t4 + 0.66 * d4 + 0.9, 1)],
    )

    return [brand, her, bubble, stmt, r1, b1, b2, small]


def write_srt(T, path):
    def ts(x):
        h = int(x // 3600)
        m = int(x % 3600 // 60)
        s = int(x % 60)
        ms = int(round((x - int(x)) * 1000))
        return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"

    out = []
    for i, (key, text) in enumerate(LINES, 1):
        start, dur, _ = T[key]
        out.append(f"{i}\n{ts(start)} --> {ts(start + dur + 0.2)}\n{text}\n")
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(out))


def main():
    T, end = build_timeline()
    print("时长（含尾）:", round(end + 1.2, 2), "秒")
    for k, (s, d, _) in T.items():
        print(f"  {k}: {s:6.2f} + {d:5.2f}")

    layers = make_layers(T)

    segs = [(T[k][2], T[k][0], 1.0) for k, _ in LINES]
    master = os.path.join(stage.ROOT, "audio", "open_master.wav")
    total = mix.build(segs, master, tail=1.2)
    print("主音轨:", round(total, 2), "秒")

    n_frames = int(round(total * FPS))
    frames = (stage.compose(i / FPS, layers) for i in range(n_frames))
    out = os.path.join(stage.ROOT, "out", "open.mp4")
    n, path = stage.encode(frames, out, master, fps=FPS)
    print("输出:", path, n, "帧", round(os.path.getsize(path) / 1e6, 2), "MB")

    write_srt(T, os.path.join(stage.ROOT, "out", "open.srt"))
    print("字幕: out/open.srt")


if __name__ == "__main__":
    main()