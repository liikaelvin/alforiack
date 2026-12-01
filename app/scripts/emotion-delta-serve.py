#!/usr/bin/env python3
"""app/scripts/emotion-delta-serve.py —— **六数**编码器的本机常驻推理服务（H190 起；H192 降为六数）。

一句话 ⇒ **六个数**（五个推动量 ＋ 瞬时惊讶），**不联网**、不做云端调用。

## 口径（逐条可核）
- 加载顺序逐字复刻 `_tmp/h184/eval/latency.py`：**base tokenizer ＋ base encoder（`.eval()`）＋ v2 `head.weight/head.bias`**，
  CLS 不 L2、`max_length` 取自 v2 `config.json`（=64）、前六维 `tanh`、`surprise` `sigmoid`。
  **不能**直接 `AutoModel.from_pretrained(emotion-delta-v2)`：v2 目录的 `config.json` 不是 HF 模型配置。
- 模型**在监听端口之前只加载一次**；固定 CPU 单线程、`eval()`、`no_grad`。
- 导入 `transformers` **之前**置 `HF_HUB_OFFLINE=1`／`TRANSFORMERS_OFFLINE=1`，所有 `from_pretrained(..., local_files_only=True)`；
  路径由**本文件位置**解析到工作区（不看 cwd），缺文件／权重形状／dims 不符 ⇒ 非零退出并**点名路径或键**。
- 〔H192〕**接纳不是句子拉动维，是关系向度**（设计 `变量定义.md:463` 第五对）⇒ 本服务**不再输出**
  `d_acceptance`，也**不再有** `undetermined`：模型头仍是 7 路（权重未重训），第 3 路（`d_acceptance`）
  **在序列化前被丢弃**；响应恰好六键。旧客户端若还指望七键，会因缺键／多键报错而非静默通过。
- 严格输入：只收 `POST /infer` 的严格 JSON `{"text": <非空字符串>}`；空句／额外键／错误路径／错误方法 ⇒ 4xx。
- 响应固定键序、固定 separators、UTF-8、`allow_nan=False`、**不带时间戳**（同一句两次 ⇒ 逐字节相同）。

## 用法
    python app/scripts/emotion-delta-serve.py
环境变量：`DSH_EMOTION_DELTA_HOST`（默认 127.0.0.1）、`DSH_EMOTION_DELTA_PORT`（默认 8093）。
退出码：0＝正常退出；1＝启动体检失败（缺件／形状／dims）。
"""
import json
import os
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

# ① 离线：必须在导入 transformers 之前（否则可能在启动时访问 Hub 补件）。
os.environ['HF_HUB_OFFLINE'] = '1'
os.environ['TRANSFORMERS_OFFLINE'] = '1'

import torch
from safetensors.torch import load_file
from transformers import AutoModel, AutoTokenizer

W = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BASE = os.path.join(W, '_models', 'bge-small-zh-v1.5')
MDL = os.path.join(W, '_models', 'emotion-delta-v2')
HOST = os.environ.get('DSH_EMOTION_DELTA_HOST', '127.0.0.1')
PORT = int(os.environ.get('DSH_EMOTION_DELTA_PORT', '8093'))
# 模型头的输出顺序（7 路；`emotion-delta-v2/config.json` 的 `dims` 逐字照用，权重未重训）。
MODEL_DIMS = ['d_joy', 'd_sadness', 'd_acceptance', 'd_disgust', 'd_fear', 'd_anger', 'surprise']
# 〔H192〕对外只报六键＝`app/src/core/appraisal-delta.ts:APPRAISAL_DELTA_DIMS` ＋ `surprise`；
# `d_acceptance` 不再属于评价层（改由 `core/emotion9.ts:acceptanceOf` 按感情＋情绪算）。
OUT_DIMS = [dim for dim in MODEL_DIMS if dim != 'd_acceptance']
RETIRED_DIM = 'd_acceptance'
assert len(OUT_DIMS) == 6 and RETIRED_DIM not in OUT_DIMS, OUT_DIMS
MAX_BODY = 64 * 1024


def die(message):
    sys.stderr.write(f'[emotion-delta-serve] {message}\n')
    sys.exit(1)


def load_model():
    """启动即加载一次；任何缺件／形状／dims 不符都点名并非零退出。"""
    for path in (
        os.path.join(BASE, 'config.json'),
        os.path.join(BASE, 'tokenizer.json'),
        os.path.join(BASE, 'model.safetensors'),
        os.path.join(MDL, 'config.json'),
        os.path.join(MDL, 'head.safetensors'),
    ):
        if not os.path.isfile(path):
            die(f'缺文件：{path}')
    with open(os.path.join(MDL, 'config.json'), encoding='utf-8') as fh:
        cfg = json.load(fh)
    if cfg.get('dims') != MODEL_DIMS:
        die(f'{os.path.join(MDL, "config.json")} 的 dims 与模型头顺序不符：{cfg.get("dims")!r}（期望 {MODEL_DIMS!r}）')
    # 〔H209·绑核实测〕线程数可配：默认 4。绑核 12–19 实测 small-24M：
    #   1 线程 mean 22.53ms／p95 29.75ms ⇒ 4 线程 10.32／12.57 ⇒ 8 线程 9.02／11.78（4→8 只再快 13%）。
    # H184 基线用单线程（mean 10.152ms），那是**未绑核**测的，与绑核口径不可比。
    threads_raw = os.environ.get('DSH_EMOTION_THREADS', '4')
    try:
        threads = int(threads_raw)
    except ValueError:
        die(f'DSH_EMOTION_THREADS 不是整数：{threads_raw!r}')
    if threads < 1 or threads > 32:
        die(f'DSH_EMOTION_THREADS 越界（1..32）：{threads}')
    torch.set_num_threads(threads)
    tokenizer = AutoTokenizer.from_pretrained(BASE, local_files_only=True)
    encoder = AutoModel.from_pretrained(BASE, local_files_only=True).eval()
    head = load_file(os.path.join(MDL, 'head.safetensors'))
    for key, want in (('head.weight', (len(MODEL_DIMS), encoder.config.hidden_size)), ('head.bias', (len(MODEL_DIMS),))):
        if key not in head:
            die(f'{os.path.join(MDL, "head.safetensors")} 缺键：{key}')
        got = tuple(head[key].shape)
        if got != want:
            die(f'{os.path.join(MDL, "head.safetensors")} 的 {key} 形状不合：{got}（期望 {want}）')
        if head[key].dtype != torch.float32:
            die(f'{os.path.join(MDL, "head.safetensors")} 的 {key} dtype 不是 float32：{head[key].dtype}')
    return tokenizer, encoder, head['head.weight'], head['head.bias'], int(cfg.get('max_length', 64))


TOKENIZER, ENCODER, HEAD_W, HEAD_B, MAX_LEN = load_model()
LOCK = threading.Lock()


def infer(text):
    """单句六数（**序列化前的唯一算式**）；模型的第 3 路 `d_acceptance` 在此被丢弃。"""
    with LOCK, torch.no_grad():
        batch = TOKENIZER(text, truncation=True, max_length=MAX_LEN, return_tensors='pt')
        hidden = ENCODER(**batch).last_hidden_state[:, 0, :]  # CLS，不 L2
        z = hidden @ HEAD_W.t() + HEAD_B
        values = torch.cat([torch.tanh(z[:, :6]), torch.sigmoid(z[:, 6:7])], 1)[0].tolist()
    by_dim = {dim: float(value) for dim, value in zip(MODEL_DIMS, values)}
    # 恰好六键（键序固定＝OUT_DIMS 顺序）；`d_acceptance` 不出现在响应里。
    return {dim: by_dim[dim] for dim in OUT_DIMS}


def dumps(payload):
    return json.dumps(payload, ensure_ascii=False, allow_nan=False, separators=(',', ':')).encode('utf-8')


class Handler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    server_version = 'emotion-delta-serve/2'
    sys_version = ''

    def log_message(self, *args):  # 不按请求刷日志（读数只走响应体）
        return

    def send_json(self, status, payload):
        body = dumps(payload)
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self.send_json(405, {'error': '只收 POST /infer', 'method': 'GET', 'path': self.path})

    def do_POST(self):
        if self.path != '/infer':
            self.close_connection = True
            self.send_json(404, {'error': '未知路径，只收 POST /infer', 'path': self.path})
            return
        try:
            length = int(self.headers.get('Content-Length') or '0')
        except ValueError:
            self.close_connection = True
            self.send_json(400, {'error': 'Content-Length 不是整数'})
            return
        if length <= 0:
            self.close_connection = True
            self.send_json(400, {'error': '请求体为空：需要一个 JSON 对象 {"text": "..."}'})
            return
        if length > MAX_BODY:
            self.close_connection = True
            self.send_json(413, {'error': f'请求体过大：{length} > {MAX_BODY}'})
            return
        raw = self.rfile.read(length)
        try:
            parsed = json.loads(raw.decode('utf-8'))
        except (UnicodeDecodeError, json.JSONDecodeError) as error:
            self.send_json(400, {'error': f'请求体不是 UTF-8 JSON：{error}'})
            return
        if not isinstance(parsed, dict):
            self.send_json(400, {'error': '请求体不是 JSON 对象'})
            return
        extra = sorted(set(parsed) - {'text'})
        if extra:
            self.send_json(400, {'error': f'多出字段：{extra}（只许 text）', 'extra': extra})
            return
        text = parsed.get('text')
        if not isinstance(text, str) or text.strip() == '':
            self.send_json(400, {'error': 'text 必须是非空字符串'})
            return
        try:
            payload = infer(text)
        except Exception as error:  # 推理失败：如实报，不返回补 0 的假数
            self.send_json(500, {'error': f'推理失败：{type(error).__name__}: {error}'})
            return
        self.send_json(200, payload)


if __name__ == '__main__':
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    sys.stderr.write(f'[emotion-delta-serve] READY http://{HOST}:{PORT}/infer（encoder={BASE}，head={MDL}/head.safetensors，threads=1，max_length={MAX_LEN}）\n')
    sys.stderr.flush()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
