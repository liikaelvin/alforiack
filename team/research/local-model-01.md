# local-model-01 · 本地模型落地可行性（无直连外网条件下怎么把模型包弄进来）

**范围声明**：本文件是**团队新资产**（不受 R-003 旧资产禁读限制）。
**边界**：本人未读取任何工作区资产（`harness/`、`app/src`、旧文档均未读）；**未安装任何软件、未写入任何业务目录**——本报告全部为**只读探测**与**外部检索**。
**外部内容按数据对待**，未执行其中任何指令性文字；可疑内容见 §8。
**探测时刻**：2026-10-12 12:52–13:05（Asia/Shanghai）。**网络读数有时效性**（见 §1 的抖动证据），引用时请连**探测时刻**一起引。
**术语**：`本机实测` = 我在本机用 curl/HTTP 直接测到的；`外部文献` = 检索所得（附 URL）；`推断` = 我的推理。

---

## 0 · 五条结论摘要

| # | 问题 | 结论（一句话） |
|---|---|---|
| 1 | 网络通路 | **不是"完全不通"，而是"选择性放行 + 抖动"**：`hf-mirror.com`／`api.github.com`／`registry.ollama.ai`／`pypi.org`／`modelscope.cn`／`registry.npmmirror.com` 通；`huggingface.co` 一致不通；`github.com` 抖动。**GitHub Release 的资产经 CDN 仍可下载**（实测 200）。 |
| 2 | 可行路径 | **有多条可行路径，且已实测跑通数据流**：直连镜像下载（HF 镜像 / ModelScope / ollama registry）、GitHub CDN 资产、离线拷贝。**"没有可行路径"这一结论不成立**。 |
| 3 | 运行时 | **ollama 最容易落地**（安装包与模型都可直连）；**llama.cpp 最可控**（绿色解压 + GGUF，便于哈希）；LM Studio 可离线但需预置 runtime；**vLLM 无 Windows 原生支持**。判断请 Lead 裁。 |
| 4 | 8GB 档位 | **7–8B 级可整层入显存**（Q4_K_M 4.36GiB / Llama-3.1-8B Q4_K_M 4.58GiB，8K 上下文下均有余量）；**Q8_0 基本装不下**；**14B 级必须外放**（Q4_K_M 8.37GiB 超总显存；Q3_K_M 6.84GiB 勉强）。**上下文每翻倍，KV cache 线性增长**。 |
| 5 | 凭据 | **可执行**：从镜像站直接取到 **权重文件 SHA-256（LFS oid，实测与 etag 全串相等）＋ 仓库 commit（不可变 revision）**，再加 GGUF 头元数据与 ollama manifest digest，即可组成"版本 + 哈希"凭据。字段清单见 §5。 |

---

## 1 · 网络通路到底怎样（**本机实测**）

### 1.1 三次重复探测（HTTP，curl，8 秒超时；`code@耗时秒`）

| 主机 | 第1次 | 第2次 | 第3次 | 判定 |
|---|---|---|---|---|
| `api.github.com` | 200@0.33 | 200@0.28 | 200@0.31 | **稳定可用** |
| `hf-mirror.com` | 200@0.26 | 200@0.31 | 200@0.28 | **稳定可用** |
| `www.modelscope.cn` | 302@0.33 | 302@0.18 | 302@0.22 | **稳定可用** |
| `registry.ollama.ai/v2/` | 404@1.08 | 404@1.02 | 404@0.94 | **可用**（404 = API 根的正常响应） |
| `registry.npmjs.org` | 200@1.19 | 200@1.35 | 200@1.31 | 可用（**前一轮曾超时**，见抖动） |
| `github.com` | 000@8.00 | 000@8.01 | 200@8.00 | **抖动／多数失败** |
| `pypi.org/simple/` | 200@8.00 | 200@6.74 | 200@6.58 | 可用但**极慢** |
| `huggingface.co` | 000@8.01 | 000@8.00 | 000@8.01 | **一致不通** |

### 1.2 结论
- **判定：选择性放行 + 抖动。** 不是完全不通，也不是"互联网正常"。
- **一致不通**：`huggingface.co`、`cdn-lfs.huggingface.co`、`raw.githubusercontent.com`、`example.com`（各次均超时）。
- **抖动**：`github.com` 时通时不通；`registry.npmjs.org` 前一轮全失败、后一轮 3/3 成功。**同一台机器、同一时刻的不同域名，行为不同** ⇒ 不能按"能不能上网"一刀切，必须**按域名逐条测**。
- **代理**：`netsh winhttp show proxy` = `Direct access (no proxy server)`；注册表 `ProxyEnable = 0`、`ProxyServer` 为空。⇒ **本机没有配置任何代理**（本机实测）。这解释了"部分域名被静默丢弃"的现象（超时而非 407/403）。
- **关键：被墙的域名，其内容仍可能通过镜像域名拿到**——例如 `huggingface.co` 不通，但 `hf-mirror.com` 通，且实测取到了真实权重字节（§2.1）。
- **局限**：以上是**一个时点的快照**；域名可达性会随网络策略变化。**判据应是"每次动手前重测"，而不是引用本表。** 重测命令见 §7。

---

## 2 · 把模型包弄进来的可行路径（逐条给前提）

### 2.1 直连镜像下载（HF 镜像）——**可行（已实测跑通字节流）**
- **实测**：`curl -L -r 0-4194303 https://hf-mirror.com/bartowski/Qwen2.5-7B-Instruct-GGUF/resolve/main/Qwen2.5-7B-Instruct-Q4_K_M.gguf` ⇒ **HTTP 206，4,194,304 字节**，文件前 4 字节为 `GGUF`，速度 ≈ **3.5 MB/s**；实际 URL 最终落到 `cas-bridge.xethub.hf.co`（Xet CDN）。
- **前提**：`hf-mirror.com` 在探测时刻可达（本机实测 3/3 成功）；目标仓库是 HF 上的 GGUF 仓库。
- **代价**：4.36 GiB 的 Q4_K_M 在 3.5 MB/s 下约 **21 分钟**（按实测速度线性外推，**推断**）。
- **出处**：本机实测（2026-10-12 13:00 前后）；HF 的 LFS/Xet 语义见 [Xet 兼容 LFS 指针](https://huggingface.co/docs/hub/xet/legacy-git-lfs)。

### 2.2 直连 ollama 官方 registry——**可行（已实测跑通字节流）**
- **实测**：`https://registry.ollama.ai/v2/library/llama3.2/manifests/latest` ⇒ 200，返回真实 manifest（含每层 `digest: sha256:…` 与 `size`）；其模型层 blob 加 `-L` 后 **HTTP 206，1,048,576 字节**实收。
- **前提**：`registry.ollama.ai` 可达（本机实测 3/3）；本机已有 ollama（**当前没有**，需先装）。
- **出处**：本机实测；ollama 默认 registry 域名见 [ollama PR #2483](https://github.com/ollama/ollama/pull/2483)；离线导入 GGUF 的官方做法见 [Ollama《Importing a Model》](https://docs.ollama.com/import)。

### 2.3 GitHub Release 资产（经 CDN）——**可行（已实测 200）**
- **实测**：`https://ollama.com/download/OllamaSetup.exe` ⇒ `307` → `https://github.com/ollama/ollama/releases/latest/download/OllamaSetup.exe` → 最终落到 **`release-assets.githubusercontent.com` 并返回 200**（我因 `--max-filesize` 主动中止，非连接失败）。
- **含义**：**`github.com` 本身抖动，但其 Release 资产的最终 CDN（`release-assets.githubusercontent.com`）是通的** ⇒ 二进制**下载可行**，但**要容忍重试**。
- **前提**：能拿到正确的 release URL；下载过程可能需多次重试（github.com 抖动）。
- **出处**：本机实测；llama.cpp 的 Windows 资产名见 [b11560 release API](https://api.github.com/repos/ggml-org/llama.cpp/releases/tags/b11560)（本机实测读到的资产清单，见 §3.1）。

### 2.4 离线包拷贝（U 盘／另一台机器／手机）——**可行（前提在机器之外）**
- **前提**：有一台**能联网**的机器与物理介质（或共享目录）。
- **本机事实**：E: 608 GB 空闲，装得下任意档模型。
- **校验**：拷进来后必须**自算 SHA-256** 与来源比对（§5）；这是唯一不依赖网络可信度的路径。

### 2.5 内网镜像／私有 registry——**未查到（不是"不存在"）**
- **结论**：本机**未发现**任何内网镜像或私有 registry 的配置证据（无代理配置、无 pip/npm 镜像配置文件被我读到——**我只做了连通性探测，未系统性翻配置**）。
- **诚实标注**：**"本机未观察到"≠"不存在"**。若单位有内网 artifact 库，那是另一条路径，需要人来确认（我查不到）。

### 2.6 配置代理——**当前不可行（无代理可用）**
- **本机事实**：WinHTTP 与 IE 代理均为空／直连。
- **前提**：需要**外部提供**一个可达的代理端点；本机自身无法凭空获得。
- **判断**：在没人提供代理地址之前，这条路径**不可行**。

### 2.7 "没有可行路径"——**该结论不成立**
- 因为 §2.1／§2.2／§2.3 都已**实测跑通数据流**（不只是端口通，而是**拿到了真实字节**）。

---

## 3 · 选哪个运行时

### 3.1 事实（含本机实测的资产名）
- **llama.cpp**：官方 Windows 预编译包**确实存在**且**解压即用、运行不需联网**。本机实测读到 [b11560](https://api.github.com/repos/ggml-org/llama.cpp/releases/tags/b11560) 的资产名包括 `llama-b11560-bin-win-cuda-12.4-x64.zip`、`llama-b11560-bin-win-cuda-13.4-x64.zip`（另有 `cudart-llama-bin-win-cuda-*.zip` 单独提供 CUDA 运行库）、`...-win-cpu-x64.zip`、`...-win-vulkan-x64.zip`。
  - **sm_120 需要 CUDA ≥ 12.8 工具链** ⇒ 应选 **cuda-13.4** 包（12.4 包对 Blackwell 只能靠 PTX JIT，性能与稳定性存疑）。出处：[NVIDIA CUDA 12.8 Release Notes](https://docs.nvidia.com/cuda/archive/12.8.0/cuda-toolkit-release-notes/index.html)：「This release adds compiler support for … SM_100, SM_101, SM_120」。
- **ollama**：Windows 原生安装包存在（`OllamaSetup.exe`，下载链实测可达）；模型默认走 `registry.ollama.ai`（实测可达）；**离线导入**官方做法＝`Modelfile` 里 `FROM <file>.gguf` + `ollama create`。出处：[Ollama《Importing a Model》](https://docs.ollama.com/import)、[《Windows》](https://docs.ollama.com/windows)。
- **LM Studio**：官方声明**可完全离线运行**；模型目录 `~/.lmstudio/models/<publisher>/<model>/*.gguf`；有 CLI（`lms import`／`lms server start`）。出处：[Offline Operation](https://lmstudio.ai/docs/app/offline)、[Import Models](https://lmstudio.ai/docs/app/advanced/import-model)、[lms CLI](https://lmstudio.ai/docs/cli)。
- **vLLM**：官方安装文档只列 **Linux / Docker**（另见 vLLM-Metal），**无 Windows 原生支持**；安装依赖 pip 在线拉 wheel；显存按 `gpu_memory_utilization` 预占。出处：[vLLM《GPU installation》](https://docs.vllm.ai/en/latest/getting_started/installation/gpu/)。

### 3.2 对比与判断
| 运行时 | 需联网才能装？ | 需联网才能跑？ | 适合 8GB？ | 溯源便利度 |
|---|---|---|---|---|
| **llama.cpp** | 一次性下 zip（走 CDN，实测可达） | **否** | 好（可精细控 `-ngl`、量化档） | **最好**（单文件 GGUF，可自算哈希） |
| **ollama** | 装安装包 + 拉模型（两条链实测可达） | 否（拉完即离线） | 好 | 好（manifest 有每层 sha256） |
| **LM Studio** | 需装应用，runtime 官方列为需联网预置 | 否 | 好（GUI 友好） | 中（需读其 manifest） |
| **vLLM** | 是（pip） | 否 | **差**（无 Win 原生、8GB 偏小） | 中 |

**我的判断是**（R-006：不自证）：若目标是**"尽快跑起来 + 可溯源"**，**ollama 最省事**（安装包与模型两条链都已实测可达）；若目标是**"最小依赖 + 最强可控与可溯源"**，**llama.cpp 明显更优**（绿色解压、单文件 GGUF、`gguf_dump` 可读元数据、哈希自算）。**两者取舍请 Lead 裁**，我不替团队定性。
**出处（取舍依据）**：上表各行 URL；**"适合 8GB" 一列由 §4 的实测数值支撑**。

---

## 4 · 8GB 显存能跑到哪一档

### 4.1 可用显存
- 本机：`nvidia-smi` 实测 **8151 MiB**，驱动 **596.49**，计算能力 **12.0**（Blackwell）。
- **可用预算**：扣掉驱动/显示/上下文缓冲后约 **7.4–7.6 GiB**（**推断**；`8151 MiB ÷ 1024 = 7.96 GiB` 是纯数值换算，非实测可用值）。

### 4.2 权重档位（**本机实测**的 `Content-Length`，非二手引用）
| 模型（GGUF） | 量化档 | 字节数（实测） | = GiB | 能否整层入显存（推断） |
|---|---|---|---|---|
| Qwen2.5-7B-Instruct | Q4_K_M | 4,683,074,240 | **4.36** | **能**（留 8K 上下文仍有余） |
| Qwen2.5-7B-Instruct | Q5_K_M | 5,444,831,936 | **5.07** | **能**（8K 下约 5.5GiB） |
| Qwen2.5-7B-Instruct | Q8_0 | 8,098,525,888 | **7.54** | **不能**（已近/超可用预算） |
| Meta-Llama-3.1-8B-Instruct | Q4_K_M | 4,920,739,232 | **4.58** | **能**（但 KV 更贵，见 4.3） |
| Qwen2.5-14B-Instruct | Q4_K_M | 8,988,110,976 | **8.37** | **不能**（已超总显存，必须外放） |
| Qwen2.5-14B-Instruct | Q3_K_M | 7,339,204,736 | **6.84** | 勉强（几乎无 KV 空间，须小上下文） |
| Qwen3-4B | Q4_K_M | 2,497,281,312 | **2.33** | **能**（可配长上下文或高量化） |
| Qwen3-4B | Q8_0 | 4,280,405,792 | **3.99** | **能**（8GB 上的"高保真"档） |
| Qwen3-30B-A3B（MoE） | Q4_K_M | 18,556,686,912 | **17.28** | **不能整层**（虽只激活 3B，权重仍远超 8GB） |
- **出处**：全部为**本机实测 HEAD**（`hf-mirror.com` 的 `resolve/main` 路径返回的 `content-length`），2026-10-12。
- **交叉验证**：ollama 的 `qwen2.5:7b` manifest 中模型层 `size = 4,683,073,952`，与上表 Q4_K_M 的 `4,683,074,240` **相差 288 字节**（同源权重的两种打包）——**本机实测**。
- **局限**：上表**不含** KV cache、CUDA 上下文（约数百 MiB）与计算缓冲；"能否整层"是**我的推断**，**未经本机实跑验证**（本机尚无任何推理程序）。

### 4.3 上下文长度的代价（KV cache）
- **公式**（外部文献原文）：`kv_cache_bytes_per_token = 2 × num_layers × num_kv_heads × head_dim × bytes_per_value`（FP16 时 `bytes_per_value = 2`）。出处：[KV Cache Quantization（AWS Neuron 文档）](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/_sources/vllm-neuron/docs/design/vllm/kv-cache-quantization.md)。
- **参数**（本机实测自 `config.json`）与**按公式计算**（**推断**）：

| 模型 | layers | KV heads | head_dim | 每 token（KiB） | 4K | 8K | 32K |
|---|---|---|---|---|---|---|---|
| Qwen2.5-7B | 28 | 4 | 128 | **56** | 224 MiB | 448 MiB | 1.75 GiB |
| Meta-Llama-3.1-8B | 32 | 8 | 128 | **128** | 512 MiB | 1.0 GiB | 4.0 GiB |
| Qwen2.5-14B | 48 | 8 | 128 | **192** | 768 MiB | 1.5 GiB | 6.0 GiB |

- **读法**：**7B + Q4_K_M + 8K ≈ 4.36 + 0.44 ≈ 4.8 GiB**（余量充足，可上到 32K）；**Llama-3.1-8B + Q4_K_M + 32K ≈ 4.58 + 4.0 ≈ 8.6 GiB**（**超预算**，须降到 8K 或做 KV 量化）。
- **可减半手段**：KV cache 量化（Q8→Q4 等），出处同上；**代价是精度**（**推断**）。
- **局限**：公式不含批处理与对齐开销；实际占用以实跑为准。

---

## 5 · 怎么把「模型版本 ＋ 权重哈希」记成可追溯凭据（**最关键的一条**）

### 5.1 可获取字段（**本机实测**，不是理论）
| 字段 | 从哪拿 | 实测证据 |
|---|---|---|
| **权重文件 SHA-256** | HF/镜像的 **LFS oid**；同时镜像的 `x-linked-etag` 响应头与之**全串相等** | 本机实测：`etag = oid = f6f851777709861056efcdad3af01da38b31223a3ba26e61a4f8bf3a2195813a`（Qwen3-4B-Q4_K_M.gguf），**字符串完全相等** |
| **不可变 revision** | `/api/models/{repo}` 的 `sha`（40 位 commit）；`x-repo-commit` 响应头 | 实测 `sha = 22c9fc8a8c7700b76a1789366280a6a5a1ad1120`，与该文件 HEAD 的 `x-repo-commit = 22c9fc8a8c77` **前缀一致** |
| **文件大小** | `content-length` / 仓库 tree API 的 `size` | 实测（§4.2 全表） |
| **量化档 + GGUF 内部元数据** | GGUF 头：`general.architecture`、`general.file_type`、`general.quantization_version`、`general.name`、`general.uuid`；工具 `gguf_dump.py`（`pip install gguf`） | 外部文献：[GGUF 规范](https://github.com/ggml-org/ggml/blob/master/docs/gguf.md)、[llama.cpp gguf-py](https://github.com/ggml-org/llama.cpp/blob/master/gguf-py/README.md) |
| **ollama 分片 digest** | manifest 每层 `digest(sha256)`+`size`；模型级 digest 见 `/api/tags`、`/api/ps` | 本机实测 manifest 全文（§7 命令）；外部文献：[ollama manifest 包文档](https://pkg.go.dev/github.com/ollama/ollama/server/internal/manifest) |
| **ModelScope 版本与校验** | `--revision` 锁版 + `ms-hub cache verify`（官方客户端声明 SHA256 校验） | 外部文献：[modelscope_hub](https://github.com/modelscope/modelscope_hub) |
| **签名/来源证明（可选）** | Sigstore `model-signing`（DSSE + in-toto statement，predicate type `https://model_signing/signature/v1.0`） | 外部文献：[model-signing on PyPI](https://pypi.org/project/model-signing/)；**局限：主流权重多未签名** |

### 5.2 最小可执行记录格式（**我的设计，推断**；字段可机检）
```json
{
  "schema_version": "1",
  "model_family": "Qwen2.5-7B-Instruct",
  "model_version": "<写全更细版本号，禁止只写 7B>",
  "variant": "chat",
  "quant_format": "GGUF", "quant_level": "Q4_K_M", "quantization_version": "<gguf 头>",
  "source": {"hub": "hf-mirror", "repo_id": "bartowski/Qwen2.5-7B-Instruct-GGUF",
             "revision": "<40 位 commit>", "url": "https://hf-mirror.com/.../resolve/<commit>/<file>.gguf"},
  "files": [{"path": "Qwen2.5-7B-Instruct-Q4_K_M.gguf", "size": 4683074240,
             "sha256": "<LFS oid>", "sha256_source": "lfs_oid|local_sha256sum"}],
  "gguf": {"architecture": "qwen2", "file_type": "<枚举>", "uuid": "<general.uuid>"},
  "runtime": {"name": "llama.cpp", "version": "b11560", "cuda": "13.4"},
  "signature": {"type": "none", "bundle_uri": null},
  "fetched_at": "2026-10-12T13:05+08:00", "tool": "curl/8.x"
}
```
- **可执行的三步**：(1) 用 `--revision <commit>` 或直接拼 `resolve/<commit>/` 下载；(2) **本地自算 `sha256sum`** 并与 `lfs oid` 比对（**这是唯一不依赖网络信任的校验**）；(3) 用 `gguf_dump.py` 读出 `general.*` 元数据一并记录。
- **为什么这能消掉"模型更细版本号不可见"**：**revision（commit）+ 文件 SHA-256 + 量化档**三者同时固定后，任何后来者都能**唯一复现**该权重；单写"7B"或"Q4"都不足以复现（**推断**）。
- **局限**：镜像站的 `etag` 与 LFS oid 相等是我在**本机实测**了一个文件后得出的（**单例验证**）；不同镜像/不同 CDN 可能行为不同，**落地时须逐文件重验**。签名路径对主流权重基本不可用。

---

## 6 · 未确认 / 未查到（不得当成结论）

1. **内网镜像／私有 registry 是否存在**：未查到（本机未观察，不等于不存在）。
2. **本机 8GB 实跑 tok/s**：未查到（本机无推理程序，我也未安装——按任务要求只查不装）。
3. **ModelScope 上具体 GGUF 仓库路径**：我试的 `Qwen/Qwen2.5-7B-Instruct-GGUF` 返回 **404**（本机实测），说明**该路径不存在**；我**未穷举** ModelScope 上的可用 GGUF 仓库（其搜索 API 我试的端点返回 404）。**ModelScope 域名可达（实测），但具体模型路径待确认。**
4. **github.com 抖动的成因**：未查到（不猜）。
5. **llama.cpp cuda-13.4 包在本机的实际可下载性**：**未验证**——我尝试该资产下载时 github.com 正处抖动，连接失败；**结论只能到"资产存在 + CDN 可达（以 ollama 安装包为证）"**，不能到"该 zip 一定下得下来"。
6. **`release-assets.githubusercontent.com` 对 llama.cpp 资产的最终可达性**：仅以 OllamaSetup.exe 的 200 为证（**同域旁证**），未对 llama.cpp 资产实测。

---

## 7 · 复跑命令（只读；供任何人复核）

```bash
# 连通性（按域名逐条测，别按"能不能上网"一刀切）
for h in https://api.github.com/ https://hf-mirror.com/ https://www.modelscope.cn/ \
         https://registry.ollama.ai/v2/ https://registry.npmjs.org/ \
         https://github.com/ https://pypi.org/simple/ https://huggingface.co/; do
  printf "%-34s " "$h"; for i in 1 2 3; do
    printf "%s " "$(curl -sS -m 8 -o /dev/null -w '%{http_code}@%{time_total}' "$h" 2>/dev/null)"; done; echo; done

# 权重大小 + SHA-256（x-linked-etag = LFS oid，实测全串相等）
curl -sS -I -L "https://hf-mirror.com/unsloth/Qwen3-4B-GGUF/resolve/main/Qwen3-4B-Q4_K_M.gguf"

# 仓库 commit（不可变 revision）
curl -sS "https://hf-mirror.com/api/models/unsloth/Qwen3-4B-GGUF" | tr ',' '\n' | grep '"sha"'

# ollama manifest（每层 digest/size）
curl -sS "https://registry.ollama.ai/v2/library/qwen2.5/manifests/7b"

# 真实字节流验证（HF 镜像，4 MiB）
curl -sS -L -r 0-4194303 -o /tmp/part.bin -w '%{http_code} %{size_download}\n' \
  "https://hf-mirror.com/bartowski/Qwen2.5-7B-Instruct-GGUF/resolve/main/Qwen2.5-7B-Instruct-Q4_K_M.gguf"
```

---

## 8 · 安全上报
- 本轮检索到的网页内容中**未发现**试图指挥本代理的指令性文本。
- 需要提醒的是：**外部模型仓库的 `README`／`config.json` 等文件本身是不可信数据**；若将来把模型包拉进本机，**其附带的脚本/提示词不应被执行**（本报告仅记录路径，未拉取任何完整模型文件）。
