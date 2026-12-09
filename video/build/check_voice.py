"""check_voice.py —— 参考音质检：底噪、信噪比、频响、停顿间隔、可切句数。"""

import numpy as np
import wave


def load(path):
    with wave.open(path, "rb") as w:
        sr, ch, n = w.getframerate(), w.getnchannels(), w.getnframes()
        x = np.frombuffer(w.readframes(n), dtype="<i2").astype(np.float32) / 32768.0
    if ch > 1:
        x = x.reshape(-1, ch).mean(axis=1)
    return x, sr


def analyze(path):
    x, sr = load(path)
    hop = sr // 100
    k = len(x) // hop
    e = np.array([np.sqrt(np.mean(x[i * hop:(i + 1) * hop] ** 2)) for i in range(k)])
    db = 20 * np.log10(np.maximum(e, 1e-9))
    noise = float(np.percentile(db, 10))
    speech = float(np.percentile(db, 90))
    snr = speech - noise
    clip = float(np.mean(np.abs(x) > 0.98) * 100)
    peak = float(np.max(np.abs(x)))

    # 静音跨段：低于 阈值（底噪+10dB）连续 ≥0.35s 的段数，代表可切的句间停顿
    thr = noise + 10
    sil = db < thr
    runs, cur = [], 0
    for v in sil:
        if v:
            cur += 1
        else:
            if cur >= 35:
                runs.append(cur)
            cur = 0
    if cur >= 35:
        runs.append(cur)

    # 频响
    seg = x[len(x)//8:len(x)//8 + sr * 8] if len(x) > sr * 16 else x
    win = np.hanning(len(seg))
    sp = np.abs(np.fft.rfft(seg * win)) ** 2
    fr = np.fft.rfftfreq(len(seg), 1 / sr)
    tot = sp.sum()
    bands = {n: float(sp[(fr >= lo) & (fr < hi)].sum() / tot * 100)
             for n, lo, hi in [("<120", 0, 120), ("120-300", 120, 300), ("300-3k", 300, 3000),
                               ("3k-8k", 3000, 8000), ("8k-14k", 8000, 14000), (">14k", 14000, sr / 2)]}
    voice_time = float(np.mean(db > thr)) * len(x) / sr
    return dict(dur=len(x) / sr, peak=peak, clip=clip, snr=snr, noise=noise,
                speech=speech, pauses=runs, bands=bands, voice_time=voice_time)


def report(path, label=""):
    r = analyze(path)
    print(f"\n{label or path}")
    print(f"  时长 {r['dur']:.2f}s   峰值 {r['peak']:.3f}   削波 {r['clip']:.2f}%")
    print(f"  底噪 {r['noise']:.1f} dBFS   语音 {r['speech']:.1f} dBFS   SNR≈{r['snr']:.1f} dB")
    print(f"  有声时长(粗估) {r['voice_time']:.1f}s   句间停顿 ≥0.35s 共 {len(r['pauses'])} 处")
    print("  频段占比%:", {k: round(v, 1) for k, v in r['bands'].items()})
    verdict = "合格" if r["snr"] >= 25 else ("勉强" if r["snr"] >= 20 else "不合格")
    print(f"  判定：{verdict}（SNR ≥25dB 合格，20–25 勉强，<20 重录）")
    return r