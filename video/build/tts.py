"""tts.py —— 占位配音（Windows SAPI 中文音色），并给出真实时长用于对齐。

正式配音到位后，只需把 synth() 换成读现成 wav，时间轴逻辑不变。
"""

import os
import subprocess
import wave

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # -> video/
VOICE = "Microsoft Huihui Desktop"
RATE = 0  # -10..10，0 为正常速度

PS_TEMPLATE = r"""
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
try { $s.SelectVoice("__VOICE__") } catch { }
$s.Rate = __RATE__
$text = Get-Content -Raw -Encoding UTF8 "__TXT__"
$s.SetOutputToWaveFile("__WAV__")
$s.Speak($text)
$s.Dispose()
"""


def synth(text, name, voice=VOICE, rate=RATE, force=False):
    """合成一句，返回 (wav 路径, 时长秒)。同名缓存。"""
    audio_dir = os.path.join(ROOT, "audio")
    tmp_dir = os.path.join(ROOT, "tmp")
    os.makedirs(audio_dir, exist_ok=True)
    os.makedirs(tmp_dir, exist_ok=True)
    wav = os.path.join(audio_dir, name + ".wav")
    if os.path.exists(wav) and not force:
        return wav, wav_duration(wav)

    txt = os.path.join(tmp_dir, name + ".txt")
    ps1 = os.path.join(tmp_dir, name + ".ps1")
    with open(txt, "w", encoding="utf-8") as f:
        f.write(text)
    script = (PS_TEMPLATE
              .replace("__VOICE__", voice)
              .replace("__RATE__", str(rate))
              .replace("__TXT__", txt.replace("\\", "\\\\"))
              .replace("__WAV__", wav.replace("\\", "\\\\")))
    with open(ps1, "w", encoding="ascii") as f:
        f.write(script)
    subprocess.run(["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ps1],
                   stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, check=True)
    return wav, wav_duration(wav)


def wav_params(path):
    with wave.open(path, "rb") as w:
        return w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes()


def wav_duration(path):
    ch, sw, sr, n = wav_params(path)
    return n / float(sr)