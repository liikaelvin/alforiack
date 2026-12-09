"""mix.py —— 把逐句配音按时间轴拼成一条主音轨。"""

import os
import wave

import numpy as np


def read_wav(path):
    """读 16bit PCM wav，返回 (单声道 float32 -1..1, 采样率)。"""
    with wave.open(path, "rb") as w:
        ch = w.getnchannels()
        sw = w.getsampwidth()
        sr = w.getframerate()
        raw = w.readframes(w.getnframes())
    if sw != 2:
        raise ValueError("只支持 16bit：" + path)
    data = np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768.0
    if ch > 1:
        data = data.reshape(-1, ch).mean(axis=1)
    return data, sr


def resample(x, sr_from, sr_to):
    if sr_from == sr_to:
        return x
    n = int(round(len(x) * sr_to / sr_from))
    idx = np.linspace(0, len(x) - 1, n)
    return np.interp(idx, np.arange(len(x)), x).astype(np.float32)


def build(segments, out_wav, sr=44100, tail=1.2):
    """segments = [(wav 路径, 起始秒, 增益)...] -> 主音轨 wav，返回总时长秒。"""
    parts = []
    end = 0.0
    for path, start, gain in segments:
        x, src_sr = read_wav(path)
        x = resample(x, src_sr, sr) * gain
        parts.append((int(round(start * sr)), x))
        end = max(end, start + len(x) / sr)
    total = end + tail
    buf = np.zeros(int(round(total * sr)) + 1, dtype=np.float32)
    for off, x in parts:
        buf[off:off + len(x)] += x
    peak = float(np.max(np.abs(buf))) or 1.0
    buf = buf / peak * 0.89
    os.makedirs(os.path.dirname(out_wav), exist_ok=True)
    with wave.open(out_wav, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((buf * 32767).astype("<i2").tobytes())
    return total