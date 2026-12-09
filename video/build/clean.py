"""clean.py —— 参考音检测报告：信噪比、频响、静音间隔是否够切句。"""

import glob
import wave

import numpy as np


def load(path):
    with wave.open(path, "rb") as w:
        sr, ch, n = w.getframerate(), w.getnchannels(), w.getnframes()
        raw = w.readframes(n)
    x = np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768.0
    if ch > 1:
        L, R = x[0::2], x[1::2]
        corr = float(np.corrcoef(L[: sr * 5], R[: sr * 5])[0, 1])
        x = (L + R) / 2
    else:
        corr = 1.0
    return x, sr, corr


def report(path):
    x, sr, corr = load(path)
    hop = sr // 100
    frames = len(x) // hop
    e = np.array([np.sqrt(np.mean(x[k * hop:(k + 1) * hop] ** 2)) for k in range(frames)])
    db = 20 * np.log10(np.maximum(e, 1e-9))
    noise = float(np.percentile(db, 10))
    speech = float(np.percentile(db, 90))
    dup = float(np.mean(np.diff(np.round(db, 1)) == 0)) * 100  # 平台化：值为0说明有强降噪
    thr = noise + 12
    active = db > thr
    # 停顿：连续静音 ≥ 0.6s 的段数
    pauses, run = 0, 0
    for v in active:
        if not v:
            run += 1
        else:
            if run >= 60:
                pauses += 1
            run = 0
    if run >= 60:
        pauses += 1
    # 频段
    seg = x[sr * 2:sr * 12]
    win = np.hanning(len(seg))
    sp = np.abs(np.fft.rfft(seg * win)) ** 2
    fr = np.fft.rfftfreq(len(seg), 1 / sr)
    tot = sp.sum()
    bands = {name: float(sp[(fr >= lo) & (fr < hi)].sum() / tot * 100)
             for name, lo, hi in [("低频<120", 0, 120), ("120-300", 120, 300),
                                  ("300-3k", 300, 3000), ("3k-8k", 3000, 8000),
                                  ("8k-14k", 8000, 14000), (">14k", 14000, sr / 2)]}
    return dict(name=path.split("/")[-1], dur=len(x) / sr, corr=corr,
                noise=noise, speech=speech, snr=speech - noise,
                flat=dup, pauses=pauses, bands=bands,
                peak=float(np.max(np.abs(x))))


for p in sorted(glob.glob("video/voice/raw/ref-*.wav")):
    r = report(p)
    print(f"\n{r['name']}  {r['dur']:.1f}s  L/R相关={r['corr']:+.3f}  峰值={r['peak']:.3f}")
    print(f"  底噪={r['noise']:.1f} 语音={r['speech']:.1f} SNR≈{r['snr']:.1f}dB  平台化={r['flat']:.0f}%  停顿(≥0.6s)={r['pauses']}")
    print("  频段%:", {k: round(v, 1) for k, v in r["bands"].items()})