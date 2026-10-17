# stage6-real-trigger-run · 阶段 6 真触发：真模型跑一轮（成功 + 受控失败）

**范围声明**：本文件是**团队新资产**（不受 R-003 旧资产禁读限制）。
**边界遵守**：未改 `E:\local-ai\runtime\`（只运行不修改；总字节测试前后均为 `1,323,176,735`）、未装服务、未改 PATH、未改 `app/`。
**测试时刻**：2026-10-12 14:35（通道探针）与 **14:38（产品提示真跑）**，Asia/Shanghai。
**结论先行**：**产品组装的提示已真实喂入本地模型并成功生成**；受控失败两例亦为真实运行留档。

---

## 1 · 提示来源（**产品产出**，非自造）

| 项 | 值 |
|---|---|
| 留档路径 | `app\data\prompt-instance-v2.json`（2762 字节） |
| 本机实算 SHA-256 | `44D1D0C60D31E394F8DB57B8A7E54E3EAF76EA5C91417037D48BFC406A0A6B00`（**与 dev-core 给的值一致**） |
| 注入形态版本 | `injection-form-v2`（**v2，非 v1**；v1 的 `1\|2\|3` 形态未被复用） |
| 提示本体 | `requestSentToModel.system`，**268 字符** |
| user 行 | `requestSentToModel.messages[0].content` ＝ `今天有点累。`（**调用方给的测试输入**） |
| 组装者 | 产品代码 `assembleInjection`（文件 `provenance.kind` 明写"**非手写**"；含 `injectionSections` 三段与 `excluded: ["emotion"]`） |
| 复现命令 | 见 §5.3（文件 `reproduce` 字段原样） |

### 1.1 提示本体（**逐字**，取自留档 `requestSentToModel.system`；`\n` 已还原为真实换行）

```
档案(人设):
蓝安安，蓝色鲸鱼娘女仆，外表17岁；生日 2026年10月9日（是 KaElvin 创造她的日子）

KaElvin，男，2006.10.27生，182cm/65kg，北航中法航空学院，天蝎座；游戏：原神/崩铁/绝区零/明日方舟/戴森球/地平线

她话不多，回应偏短；被夸时会先否认一句再接受；对重复的追问会显得不耐烦；提到"主人"以外的人时明显降温。

表达六维:
1 句长=[0.2, 0.4]
2 动作密度=0.4
3 比喻温度=0.6
4 自我暴露=0.3
5 主动=0.5
6 称呼=默认

约束:
只输出台词
```

> 我**未删改一行**；`constraint` 段是"只输出台词"，故下文的模型输出按该约束应当只有台词。

---

## 2 · 成功轮（产品提示，真实运行）

**做法**：脚本**直接解析** `prompt-instance-v2.json` 并用其 `system` 与 `messages[0].content` 重建请求体（**不手抄提示**），再经 `llama-server` 的 OpenAI 兼容端点调用本地模型。

### 2.1 模型输出（**逐字**，取自 `E:\local-ai\logs\product-resp-1.json`）

```
嗯，休息一下就好。
```

- **两次独立请求输出逐字相同**（`product-resp-1.json` 与 `product-resp-2.json` 的 `choices[0].message.content` 一致），`finish_reason = "stop"`。
- 应答元数据（逐字引自 resp-1）：`"system_fingerprint":"b11560-b13a93a3d"`、`usage: completion_tokens 7 / prompt_tokens 229`。

### 2.2 与"通道探针"的对照（**说明提示确实起作用**）
同一模型、同一参数，仅**提示不同**：
| 提示 | 输出 |
|---|---|
| 占位 system（`PLACEHOLDER-NON-PRODUCT`）＋ 同样 user 行 | `本地推理是指在数据处理或机器学习中，基于每个数据点的局部信息进行推理或建模的过程。` |
| **产品 system（v2，268 字符）** ＋ `今天有点累。` | **`嗯，休息一下就好。`** |
⇒ 说明**提示确实改变了输出**；**§2 的产品提示运行才是阶段 6 的成功轮证据**，占位那次只作通道探针（见 §3 第二组读数）。

---

## 3 · 真实延迟读数（两组，均为真实运行，分组不混用）

| 组 | 场景 | **含模型加载** | **稳态** | tok/s（服务自报） |
|---|---|---|---|---|
| **A（产品提示，14:38）** | `-c 4096`、`-ngl 99`、单请求串行 | **3.825 秒**（进程启动 `14:38:29.968` → `/health` 200） | **0.131 秒**（第二次请求 `time_total`；首次为 0.238 秒） | 首答 **51.89**；稳态 **55.32**（各 7 token） |
| B（占位提示，14:35，通道探针） | 同上 | **4.146 秒** | **0.456 秒**（首次 0.511 秒） | 首答 **54.42**；稳态 **57.58**（各 26 token） |

- **口径提醒**：上表的"稳态"是**整次 HTTP 往返**（含该次生成的全部 token），**不是每 token 延迟**；A 组每 token ≈ `1/55.32 s ≈ 18.1 ms`（**推断**）。
- **为何两组差约 3 倍**：A 只生成了 **7 token**（模型按"只输出台词"提前停下），B 生成了 **26 token**；**不是服务变快**（**推断**，非实测归因）。
- **与 task-72 对照**：`llama-cli` 墙钟 5.710 秒（含加载＋26 token）。

---

## 4 · 受控失败两轮（真实运行，错误原文逐字）

请求体与成功轮**同一份** `req-product.json`（843 字节，SHA-256 `ADCC8E7E93F51A1EF515221CFDC7F33D859D39BC57FD2B4E44F3ACCD4C7908A8`）。

### 4.1 失败 A · 极短截止（50 ms）⇒ **超时**（服务同时刻是热的、可达的）
**错误原文（逐字）**：
```
curl: (28) Operation timed out after 55 milliseconds with 0 bytes received
```
读数：`code=000`、`total=0.055166`、**退出码 28**。

### 4.2 失败 B · 无监听端口 ⇒ **端口 reject（连接被拒）**
**错误原文（逐字）**：
```
curl: (7) Failed to connect to 127.0.0.1:8099 after 2036 ms: Could not connect to server
```
读数：`code=000`、`total=2.036052`、**退出码 7**。
**对照**：同一时刻 `8086`（llama-server）返回 **200** ⇒ B 的失败来自**端口无监听**，不是网络中断。

> 14:35 的通道探针组也各跑过一次同类失败，原文为 `...after 52 milliseconds...`（exit 28）与 `...after 2024 ms...`（exit 7），留档见 `E:\local-ai\logs\fail-timeout.txt` / `fail-refused.txt`。

---

## 5 · 确切命令（逐字，供复现）

### 5.1 起服务（进程级；跑完即停，**未装服务**）
```powershell
E:\local-ai\runtime\llama-server.exe -m E:\local-ai\models\Qwen2.5-7B-Instruct-Q5_K_M.gguf -ngl 99 -c 4096 --host 127.0.0.1 --port 8086
```

### 5.2 发起真实调用（成功轮与失败轮共用同一 body）
```powershell
curl.exe -sS -m 180 -o product-resp-1.json -w 'code=%{http_code} total=%{time_total}' `
  -H 'Content-Type: application/json' -d @E:\local-ai\logs\req-product.json `
  http://127.0.0.1:8086/v1/chat/completions

# 受控失败 A（极短截止）
curl.exe -sS -m 0.05 -o product-fail-timeout-body.txt -w 'code=%{http_code} total=%{time_total}' `
  -H 'Content-Type: application/json' -d @E:\local-ai\logs\req-product.json `
  http://127.0.0.1:8086/v1/chat/completions

# 受控失败 B（无监听端口）
curl.exe -sS -m 5 -o product-fail-refused-body.txt -w 'code=%{http_code} total=%{time_total}' `
  -H 'Content-Type: application/json' -d @E:\local-ai\logs\req-product.json `
  http://127.0.0.1:8099/v1/chat/completions
```
`req-product.json` 由脚本**从产品留档解析后重建**（`max_tokens=256`、`temperature=0`、`stream=false`）；复跑脚本：`E:\local-ai\run-product-prompt.ps1`。

### 5.3 产品侧提示的复现命令（取自留档 `reproduce` 字段，原样）
```powershell
node app/dist/cli/export-prompt.js --archive app\data\archive-d1-standardized.persona.json --state app\selfcheck\fixtures\state-a.json --constraint 只输出台词 --user 今天有点累。 --deadline 2000000000 --out app\data\prompt-instance-v2.json
```

---

## 6 · 哈希（R-015，附当时本机实算值）

| 对象 | 路径 | 本机 SHA-256 | 字节 |
|---|---|---|---|
| **产品提示留档** | `app\data\prompt-instance-v2.json` | `44D1D0C60D31E394F8DB57B8A7E54E3EAF76EA5C91417037D48BFC406A0A6B00` | 2,762 |
| 权重 GGUF | `E:\local-ai\models\Qwen2.5-7B-Instruct-Q5_K_M.gguf` | `2E998D7E181C8756C5FFC55231B9EE1CDC9D3ACEC4245D6E27D32BD8E738C474` | 5,444,831,936 |
| 运行时（服务） | `E:\local-ai\runtime\llama-server.exe` | `560C9E01E2F1A1A671442AEB670E4A967A9112E03C4502029A39A7748FD10D9A` | 9,216 |
| 运行时自述指纹 | 应答内 `system_fingerprint` | `b11560-b13a93a3d` | — |
| 请求体（产品轮） | `E:\local-ai\logs\req-product.json` | `ADCC8E7E93F51A1EF515221CFDC7F33D859D39BC57FD2B4E44F3ACCD4C7908A8` | 843 |
| 提示本体副本 | `E:\local-ai\logs\product-system.txt` | `984804F484F234743356379FD393FAFF630C532284BF155B0F856B963329DDA9` | 576 |
| user 行副本 | `E:\local-ai\logs\product-user.txt` | `0CD14C60831C3C42729DA6A23F64FA3631C19363804AE44B399470F43CC223AB` | 18 |
| 应答 1（成功轮） | `E:\local-ai\logs\product-resp-1.json` | `92520ADCAF0029C6529E891225C0367DBBD7B16D74D6CF18F16F3A1D2CAC1FF1` | 698 |
| 应答 2（稳态） | `E:\local-ai\logs\product-resp-2.json` | `C51C78EFA77F87C1F2699B6CBF50E2E07EA49C9B03CB05E22A9E24B7EC8DAA3D` | 687 |
| 服务日志 | `E:\local-ai\logs\server-product.stderr.log` | `E337EDBC5BB65FCA887E561AE3FD2EF1FDD7219C86C629E094A6029546587BB6` | 3,655 |

> 注：`product-system.txt` 为 576 字节（UTF-8 下 268 字符），与"268 字符"不矛盾——**单位不同**。

---

## 7 · 边界与清理证据

| 项 | 证据 |
|---|---|
| 未改运行时目录 | `E:\local-ai\runtime\` 总字节 **1,323,176,735**（测试前后一致） |
| 未装服务 | 仅 `Start-Process` 起进程，跑完 `Stop-Process`；**残留 `llama-server`/`llama-cli` 进程 = 0** |
| 未改 PATH／未注册启动 | 全程未写入环境变量、未调用任何安装/服务/注册命令 |
| 未改 `app/` | 对 `app/data/*` 仅**读取**；本轮写入只落 `E:\local-ai\logs\` 与 `team/research/` |
| 未跑基准 | 成功轮共 2 次请求（首答＋稳态），失败轮 2 次；未做吞吐/显存曲线 |

---

## 8 · 待确认（不得当作已完成）

1. **未验证产品自身的 HTTP 客户端**（`adapters/model-remote.ts`）：本轮是我按其协议用 `curl` 调用；**产品代码真的能联通本地端点，尚未验证**（属 dev-core 接入范围）。
2. **未验证长上下文/并发**；本轮 `-c 4096`、单请求串行。
3. 服务日志含告警「no API key is set and CORS allows all origins」；监听限 `127.0.0.1`。**仅记录事实，我不自证安全**（R-006）——是否可接受**请 Lead 裁**。
4. 输出**只跑了一轮成功场景**（同参数两次请求），**未做多次稳定性统计**。
