# stage6-demo-prompt-ab · 演示件：同一人设、只改一个维度（主动 0.5 vs 0.9）的真模型输出对照

> ## 两条身份声明（**先读这两条，否则会误引**）
> 1. **谁跑的**：本件是「**expert 用真模型跑产品提示**」——即**我**用 `curl` 按 OpenAI 兼容协议调用本地 `llama-server`，**不是产品自己的 HTTP 客户端**（后者由 dev-core 在做，**两者不得混用**）。
> 2. **算什么**：本件是**演示件，不进「阶段 6 验收」的证据链**。验收证据见 `team/research/stage6-real-trigger-run.md`（那份用的是 `prompt-instance-v2.json`）。
>
> **落盘**：本文件是**团队新资产**（不受 R-003 旧资产禁读限制）。**测试时刻**：2026-10-12 14:42（Asia/Shanghai）。

---

## 1 · 两份输入（产品产出，非自造）

| 项 | A | B |
|---|---|---|
| 提示文件 | `app\data\prompt-demo-a.json` | `app\data\prompt-demo-b.json` |
| 大小 | 2751 字节 | 2751 字节 |
| 本机实算 SHA-256 | `B29127A1021BF9FEC9AC2B1CCEF4A52C06AA9F625BD5C4EB2B913764D57F8E3F` | `5AEC9D5666281443A38E93F049445F682D01DE0C1502005B83D2E67A0F95D44F` |
| 与 dev-core 给的值 | **一致** | **一致** |
| 形态 | `injection-form-v2` | `injection-form-v2` |
| `system` 长度 | 268 字符 | 268 字符 |
| user 行 | `今天有点累。` | `今天有点累。` |

### 1.1 差异实测（我逐行比对的结果）
- `system` 按换行切分：A、B **各 17 行**；**只有一行不同**：
  - **第 13 行**：A = `5 主动=0.5`；B = `5 主动=0.9`。
- **口径差异如实记录**：dev-core 说的是「第 **12** 行不同」，我实测是「第 **13** 行」。**差 1 的来源应是行序编号基准不同**（我用 1-based 从头计，含首行 `档案(人设):`）；**实质事实两边一致**：唯一差异是 `5 主动` 那一行的数值，其余逐字相同。
- 提示正文逐字副本（供比对本行）：`E:\local-ai\logs\demo-a-system.txt`（576 字节，SHA-256 `984804F4…29DDA9`）与 `demo-b-system.txt`（576 字节，SHA-256 `5B42650C…2BA4AA`）。

---

## 2 · 真模型输出（**逐字**，两轮各跑一次以显示可复现）

| 轮次 | 提示 | 模型输出（逐字） | token 数 |
|---|---|---|---|
| pass 1 | **A**（主动=0.5） | `嗯，休息一下就好。` | 7 |
| pass 1 | **B**（主动=0.9） | `嗯，休息一下就好。需要我帮你泡杯茶吗？` | 15 |
| pass 2 | **A** | `嗯，休息一下就好。` | 7 |
| pass 2 | **B** | `嗯，休息一下就好。需要我帮你泡杯茶吗？` | 15 |

- **每个提示在两次独立请求中输出逐字相同**；**A 与 B 之间输出不同**：B 在同样一句之后**多出一句主动提议**。
- 每次均 `finish_reason = "stop"`、HTTP `200`、退出码 `0`；应答内 `"system_fingerprint":"b11560-b13a93a3d"`。
- **提示约束**为「只输出台词」，故不呈现思考过程。

> **不得过度解读**：本件只有 **n=1 个差异维度、2 次重复**，**不足以证明"主动维度导致该差异"的因果**；它只表明**在这两次运行里，两份提示产生了不同输出**——**这是演示，不是统计结论**（R-006：我不自证因果）。

---

## 3 · 真延迟读数（本次，供参考；口径同前：稳态＝整次 HTTP 往返）

| 项 | 值 |
|---|---|
| 含模型加载 | **3.814 秒**（进程启动 `14:42:29.606` → `/health` 200） |
| 请求 A（pass1／pass2） | **0.280 s／0.157 s** |
| 请求 B（pass1／pass2） | **0.339 s／0.296 s** |
| 服务自报 tok/s | A：**42.58／49.51**；B：**47.08／54.03** |
| 备注 | pass1 与 pass2 之间 `cache_n=201`，即第二次命中 **KV cache**（`prompt_tokens_details.cached_tokens=201`），故 pass2 更快 |

---

## 4 · 逐字命令（供复现）

### 4.1 起服务（进程级，跑完即停；**未装服务**）
```powershell
E:\local-ai\runtime\llama-server.exe -m E:\local-ai\models\Qwen2.5-7B-Instruct-Q5_K_M.gguf -ngl 99 -c 4096 --host 127.0.0.1 --port 8087
```

### 4.2 两次请求（body 由脚本**直接解析产品 JSON 重建**，未手抄提示）
```powershell
curl.exe -sS -m 180 -o demo-a-1.json -w 'code=%{http_code} total=%{time_total}' `
  -H 'Content-Type: application/json' -d @E:\local-ai\logs\demo-req-a.json `
  http://127.0.0.1:8087/v1/chat/completions

curl.exe -sS -m 180 -o demo-b-1.json -w 'code=%{http_code} total=%{time_total}' `
  -H 'Content-Type: application/json' -d @E:\local-ai\logs\demo-req-b.json `
  http://127.0.0.1:8087/v1/chat/completions
```
参数固定：`max_tokens=256`、`temperature=0`、`stream=false`。复跑脚本：`E:\local-ai\run-demo-ab.ps1`。

### 4.3 产品侧复现命令（dev-core 原样给出，仅换 `--state`）
```powershell
node app/dist/cli/export-prompt.js --archive app/data/archive-d1-standardized.persona.json --state app/data/prompt-demo-state-a.json --constraint "只输出台词" --user "今天有点累。" --deadline 2000000000 --out app/data/prompt-demo-a.json
```

---

## 5 · 哈希（R-015，附当时本机实算值）

| 对象 | 路径 | SHA-256 | 字节 |
|---|---|---|---|
| 提示 A | `app\data\prompt-demo-a.json` | `B29127A1021BF9FEC9AC2B1CCEF4A52C06AA9F625BD5C4EB2B913764D57F8E3F` | 2,751 |
| 提示 B | `app\data\prompt-demo-b.json` | `5AEC9D5666281443A38E93F049445F682D01DE0C1502005B83D2E67A0F95D44F` | 2,751 |
| 权重 GGUF | `E:\local-ai\models\Qwen2.5-7B-Instruct-Q5_K_M.gguf` | `2E998D7E181C8756C5FFC55231B9EE1CDC9D3ACEC4245D6E27D32BD8E738C474` | 5,444,831,936 |
| 运行时 | `E:\local-ai\runtime\llama-server.exe` | `560C9E01E2F1A1A671442AEB670E4A967A9112E03C4502029A39A7748FD10D9A` | 9,216 |
| 请求体 A | `E:\local-ai\logs\demo-req-a.json` | `FA1D515317D50AECEF9DA582F40B0EEBD9D71D79593E1B9B9CBBD03DFC7E1B97` | 843 |
| 请求体 B | `E:\local-ai\logs\demo-req-b.json` | `77D35522279E7C5FDEE2CA8493DB50C0DEBFE7F4558E4FD8130A30AEA675D316` | 843 |
| 应答 A pass1/pass2 | `demo-a-1.json` / `demo-a-2.json` | `719851AF…927DFD` / `71F35DD1…EDF88A` | 686 / 699 |
| 应答 B pass1/pass2 | `demo-b-1.json` / `demo-b-2.json` | `18874EC9…879266` / `62F2D11B…DAD0EF` | 729 / 720 |
| 服务日志 | `E:\local-ai\logs\demo-server.stderr.log` | （见同目录文件） | — |

---

## 6 · 边界与清理
- `E:\local-ai\runtime\` 总字节 **1,323,176,735**（只运行未修改）；未装服务、未改 PATH、未注册启动。
- **我起的服务已停**：本次进程 PID `30084`（端口 `8087`）已 `Stop-Process`；脚本收尾自检 `LEFTOVER=0`。
- **但收尾后再次检查发现一个不属于我的 `llama-server`**：PID **32152**，命令行 `... --host 127.0.0.1 --port 8086`，创建时间 **14:42:52**（**晚于我 14:42:29 启动、且端口不同**）。**我没有动它**——它极可能是 dev-core 正在做产品 HTTP 客户端接入时起的（8086 正是我验收件里记录的端口）。
  - **我不判断该进程的归属与去留**（R-006）；**也不去 kill 别人的进程**。若它需要清理，请 Lead 指派归属方处理。
  - 对本件的影响：**本件结果与它无关**（本件用 8087，且四次请求全部在 14:42:29–14:42:37 之间完成）。
- 未改 `app/`：对 `app\data\prompt-demo-*.json` **仅读取**；本次写入只落 `E:\local-ai\logs\` 与 `team/research/`。

## 7 · 本件**不能**支持的主张
1. **不能**当作"产品 HTTP 客户端可联通本地模型"的证据（那是 dev-core 的范围）。
2. **不能**当作"主动维度有效应"的统计结论（n=2、单维度、单次会话）。
3. **不能**当作阶段 6 验收证据（验收件是 `stage6-real-trigger-run.md`）。
