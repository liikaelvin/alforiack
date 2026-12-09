"""cosy.py —— CosyVoice2 零样本克隆的最小封装。

用法（被 synth.py 调用）：
    python cosy.py <参考音 wav> <参考音对应文字> <输出 wav> "<要合成的话>"
"""

import os
import sys

sys.path.insert(0, r"E:\dsh-tts\src\CosyVoice-main")
sys.path.insert(0, r"E:\dsh-tts\src\CosyVoice-main\third_party\Matcha-TTS")

MODEL_DIR = r"E:\dsh-tts\models\models\iic--CosyVoice2-0.5B\snapshots\master"


def load(fp16=True):   # 本机实测：fp16=False 会触发 BFloat16/Float 混用导致张量尺寸被算坏
    from cosyvoice.cli.cosyvoice import CosyVoice2
    return CosyVoice2(MODEL_DIR, load_jit=False, load_trt=False, fp16=fp16)


def synth(cosy, prompt_wav, prompt_text, text, out_path, stream=False):
    import soundfile as sf
    import numpy as np
    gen = cosy.inference_zero_shot(text, prompt_text, prompt_wav,
                                   stream=stream, speed=1.0)
    chunks = []
    for r in gen:
        chunks.append(r["tts_speech"])
    speech = chunks[0] if len(chunks) == 1 else __import__("torch").cat(chunks, dim=1)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    wav = speech.detach().cpu().numpy().squeeze()
    sf.write(out_path, wav, cosy.sample_rate)
    return out_path


if __name__ == "__main__":
    ref_wav, ref_text, out_wav, text = sys.argv[1:5]
    cosy = load()
    synth(cosy, ref_wav, ref_text, text, out_wav)
    print("DONE", out_wav)
