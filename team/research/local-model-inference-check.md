# local-model-inference-check · 本地模型推理可行性验证（阶段 6 硬前置，task-72）

**范围声明**：本文件是**团队新资产**（不受 R-003 旧资产禁读限制）。
**边界遵守**：未做产品接线、**未改 `app/`**、**未改 `E:\local-ai\runtime\`（只运行不修改）**、未装服务、未改 PATH、未注册开机启动、未读工作区资产。
**测试时刻**：2026-10-12 14:26（Asia/Shanghai）。
**结论先行**：**能生成。** 一次真实文本生成成功，退出码 `0`。

---

## 1 · 能否生成

**能。** `llama-cli` 退出码 `0`，输出含完整回答并以 `Exiting...` 正常收尾。

## 2 · 生成的原文（**逐字**，未规范化、未改写）

命令与输出均来自 `E:\local-ai\logs\infer-stdout.txt`（该文件本机 SHA-256：`B8149D0272DEF0E6015B089C0562606501FB5113226C48530D6D845A31E44528`，1160 字节）。

提示与回答（**原样三行**）：

```
> 用一句话说明什么是本地推理。
本地推理是指在数据不离开设备的情况下，在设备本地进行模型推理，以保护隐私并减少延迟。

[ Prompt: 700.7 t/s | Generation: 51.8 t/s ]
```

运行时自述头部（**原样**）：

```
build      : b11560-b13a93a3d
model      : E:\local-ai\models\Qwen2.5-7B-Instruct-Q5_K_M.gguf
ftype      : Q5_K - Medium
```

## 3 · 耗时（墙钟）

| 量 | 值 |
|---|---|
| 墙钟（含模型加载，`Stopwatch` 实测） | **5.710 秒**（报告口径：`WALL_SECONDS=5.71`） |
| 其中生成速率（运行时自报） | Prompt **700.7 t/s**、Generation **51.8 t/s** |
| 退出码 | `0` |
| `stdout` 字节 | 1160；`stderr` 字节 | 0（**无报错输出**） |

## 4 · tok/s

**51.8 t/s**（**运行时自报**的 generation 速率，见 §2 末行）。**不是**我用墙钟反推的值——墙钟含模型加载，不可直接除。

## 5 · 显存占用峰值（**本机采样实测，非估算**）

采样方式：后台每 500 ms 一次 `nvidia-smi --query-gpu=memory.used,utilization.gpu`，原始数据 `E:\local-ai\logs\vram-samples.csv`。

| 量 | 值（MiB） | 时刻（+08:00） |
|---|---|---|
| 基线（采样首个样本） | **852** | 14:26:17.79 |
| **峰值** | **6148** | 14:26:28.26 |
| **增量（峰值 − 基线）** | **5296** | — |
| 采样结束后回落 | 865（末样本 14:26:39.21） | — |

- **读法**：增量 **5296 MiB ≈ 5.17 GiB**，与权重文件 **5.07 GiB（5,444,831,936 字节）** 同量级（差值为 CUDA 上下文与计算缓冲）。
- **推断（非原文）**：该增量说明 `-ngl 99` **确实把层放到了 GPU**；旁证是 **51.8 t/s**（纯 CPU 跑 7B Q5 远达不到该量级）。
- **诚实标注**：**我未捕获运行时自己的「offloaded N/N layers to GPU」那一行**（本 build 的默认输出里没有它）；因此"GPU 生效"是**实测显存 + 速率**支撑的**推断**，不是被逐字打印的原文。**未取到**精确的"层数 offload 计数"这一读数。

## 6 · 确切命令（**逐字**，供复现）

```powershell
E:\local-ai\runtime\llama-cli.exe -m E:\local-ai\models\Qwen2.5-7B-Instruct-Q5_K_M.gguf -ngl 99 -c 4096 -n 128 -s 42 --temp 0 -st -p "用一句话说明什么是本地推理。"
```

- 参数含义：`-ngl 99` ＝ 全部层放 GPU；`-c 4096` ＝ 上下文 4096；`-n 128` ＝ 最多生成 128 token（本次到 EOS 提前结束）；`-s 42` 固定种子；`--temp 0` 贪心；`-st` ＝ 会话仅一轮。
- 采集方式：stdout/stderr 分别重定向到 `E:\local-ai\logs\infer-stdout.txt` / `infer-stderr.txt`；墙钟由 PowerShell `Stopwatch` 包裹。

## 7 · 模型与运行时的哈希（R-015：附**当时** SHA-256，本机实算）

| 对象 | 路径 | 本机实算 SHA-256 | 大小（字节） |
|---|---|---|---|
| **权重（GGUF）** | `E:\local-ai\models\Qwen2.5-7B-Instruct-Q5_K_M.gguf` | `2E998D7E181C8756C5FFC55231B9EE1CDC9D3ACEC4245D6E27D32BD8E738C474` | 5,444,831,936 |
| 运行时入口 | `E:\local-ai\runtime\llama-cli.exe` | `FFB9E27467E347E08D47076585B3F085796FBB029E2EFC6C0E2FA2C6B9CC4E7E` | 9,216 |
| CUDA 后端 | `E:\local-ai\runtime\ggml-cuda.dll` | `0E67428EFDD7C8F92391D44ADC85B676CF04E36F451B8455A518060C90FCAF0E` | 148,120,064 |
| CUDA 运行库 | `E:\local-ai\runtime\cudart64_13.dll` | `05BFAFCB97BD53B0089568A96E1E5BD6921637BD0853FF7F5342BD31A6A16890` | 551,024 |
| 证据文件 | `E:\local-ai\logs\infer-stdout.txt` | `B8149D0272DEF0E6015B089C0562606501FB5113226C48530D6D845A31E44528` | 1,160 |

**运行时来源**（承 task-55 凭据 `E:\local-ai\PROVENANCE.md`）：llama.cpp 发布 `b11560`（target_commitish `b13a93a3d5fa44b57899d86467a4de463e7415a7`），`llama-b11560-bin-win-cuda-13.4-x64.zip` 本机 SHA-256 `20648CFF…FA4A8CF3`（**与 GitHub asset digest 全串相等**）。
**权重来源**：HF 仓库 `bartowski/Qwen2.5-7B-Instruct-GGUF`，revision `8911e8a47f92bac19d6f5c64a2e2095bd2f7d031`，远端 etag 与本机实算值**全串相等**。

## 8 · 边界遵守的证据（本机核对）

| 项 | 证据 |
|---|---|
| 未改运行时目录 | `E:\local-ai\runtime\` 文件总字节 **1,323,176,735**，**测试前后一致**；`llama-cli.exe` 修改时间仍为 `2026-10-12T03:50:26`（解压时间，未变） |
| 未装服务／未改 PATH／未注册启动 | 本次只执行了 `llama-cli.exe` 一条命令与只读的 `nvidia-smi` 采样；**未调用任何安装/服务/环境变量写入操作** |
| 未改 `app/` | 未写入工作区任何路径（本次仅写 `E:\local-ai\logs\` 与 `team/research/`） |
| 未跑基准 | 只跑 **1 次**生成；`llama-bench` 等未执行 |

## 9 · 待确认 / 未取到（不得当作已完成）

1. **层数 offload 计数**：**未取到**（运行时未打印）。
2. **长上下文下的稳定性**：本次 `-c 4096` 仅覆盖短上下文；更长上下文是否 OOM **未验证**。
3. **多次运行的确定性**：只跑了一次；`--temp 0 -s 42` 名义上确定，但**未做两次对照**（不跑基准的命令边界所致）。
4. 本报告只证明"**在本机能生成**"，**不证明**质量、延迟或可产品化程度（R-006：不自证）。
