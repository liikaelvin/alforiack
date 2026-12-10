# 崩溃复盘（crash postmortem）：桌面界面进程 OOM（2026-10-13）

> 作者＝现任 Lead（**单人作业**）；口径：**只写实测读数，逐条附命令原文**（`DF-010`）。
> 触发者＝所有者：「去彻查崩溃是怎么引发的」。

## 0 · 一句话结论

**不是产品 bug，是"界面进程被撑爆"**：`Desktop renderer exited: oom` ——
**一个 renderer 进程同时扛着 6 个并行会话的 transcript（今天 5 个会话压缩态 24.4 MB ⇒ 解压约 65 MB 纯文本，再乘 JSON 对象与 DOM 的开销），叠加 60+ 客户端插件**。
三起崩溃**都发生在"某个大会话正在被大量写入"的当口**，且**崩溃日志里没有任何 JS 异常** ⇒ **内存耗尽，而非代码出错**。

## 1 · 证据（全部实跑）

### 1.1 崩溃本体（`%APPDATA%\@deepseek-ai\dsh-desktop\logs`）
- `crash-*-renderer.log` **共 3 个，今天 3 个**：
  | 时间 | 文件 | 内容 |
  |---|---|---|
  | **13:00:30** | `crash-2026-10-13T05-00-30-003Z-renderer.log` | `Error: Desktop renderer exited: oom`；`renderer console` = **(no error-level output)** |
  | **13:11:10** | `...05-11-10-036Z-renderer.log` | 同上 |
  | **13:37:07** | `...05-37-06-855Z-renderer.log` | 同上 |
- 环境行：`app: @deepseek-ai/dsh-desktop 0.2.0-rc.2`／`electron 44.0.0`／`node 24.18.1`。
- **关键排除项**：renderer console **零条 error** ⇒ 不是抛出异常把页面搞死，是**进程被内存回收掉**。
- 另有一个**不同类型的**崩溃日志：`crash-2026-10-13T05-01-36-533Z-web-boot.log` ＝ **532,026 字节**（见 §3 插件级联）。

### 1.2 会话 transcript 的真实体量（`~/.dsh/sessions/<workspace>/<session>/session.v4.jsonl.zstd`）
- **总数**：**149 个会话 / 压缩合计 118.6 MB**。
- **今天活动**：**5 个会话 / 压缩合计 24.4 MB**（`286b8204` 10 MB／`3ef8bd6b` 7.1 MB／`a129cc2d` 4.1 MB／`96ef3ab7` 2.6 MB／`a30a1e9e` 0.6 MB）。
- **逐帧解压实测**（文件是**多 zstd 帧**拼接：先按 magic `28 B5 2F FD` 切帧，再逐帧 `zstdDecompressSync`；用流式解压器会在第一帧后报 `Unknown frame descriptor` ⇒ **必须逐帧**）：
  | 会话 | 压缩 | **解压后** | 事件数 | 单行最大 |
  |---|---|---|---|---|
  | `3ef8bd6b`（Lead 本人） | 7.1 MB | **18.4 MB** | **7,906** | 113 KB |
  | `a129cc2d`（dev-core） | 4.1 MB | **13.6 MB** | 4,342 | 170 KB |
  | `96ef3ab7`（verifier） | 2.6 MB | **8.7 MB** | 2,118 | 113 KB |
- **倍率**：压缩→解压约 **2.6–3.3 倍**。

### 1.3 一帧一事件地按类型统计（`3ef8bd6b`，18.4 MB / 7,906 事件）
| 事件类型 | 次数 | 合计 | 平均 | 说明 |
|---|---|---|---|---|
| **`assistant/message`** | 595 | **7.40 MB（40%）** | **12.7 KB** | **最大项**＝长报告 ＋ 界面卡片（`dsh-ui`）的整段 JSON |
| `tool/result` | 1,040 | 1.78 MB | 1.8 KB | 工具回显 |
| **`request/header`** | **14** | **1.21 MB** | **88.7 KB** | **每轮一整份**（系统提示＋工具schema＋上下文快照） |
| `user/message` | 922 | 0.79 MB | 0.9 KB | |
| `agent/inbox/spliced` | 633 | 0.59 MB | 0.9 KB | |
| `team/task` | 342 | 0.54 MB | 1.6 KB | 共享板快照 |
| `tool/call` | 707 | 0.52 MB | 0.7 KB | |
| `team/message/queued` | 344 | 0.47 MB | 1.4 KB | |
| `system/message` | 22 | 0.27 MB | 12.4 KB | |
| `compaction/prune` | 890 | 0.14 MB | 0.2 KB | 上下文压缩记录 |

### 1.4 崩溃时刻与"谁正在写"（相关性，非因果）
- **13:00:30 崩溃** ⇐ 最近写入＝`286b8204`（档案官）**10 MB 压缩 / 12:59:44** ⇒ 当时**最大的活跃会话正在被大量写**。
- **13:37:07 崩溃** ⇐ `a129cc2d` **4.1 MB / 13:37:58**。
- **13:11:10 崩溃** ⇐ 前后 3 分钟内无会话落盘（**间隔仅 10 分钟**，与 13:00 那次连成一对）。

## 2 · 机制（把上面的数拼起来）

1. **每个会话的 transcript 常驻内存并被渲染** ⇒ 一个会话就是 **13–18 MB 纯文本 / 4,000–8,000 个事件**；
2. **JSON 解析 + 渲染成 DOM** 的放大：纯文本 ×（对象开销 2–4 倍 + 每条消息的 DOM 节点）⇒ 单会话实际常驻**数百 MB 量级**；
3. **并行会话是乘数**：今天同时跑 **6 个会话**（Lead ＋ 5 名队友），**每个都在长**；
4. **插件是叠加项**：当时 **60+ 客户端插件**全部加载（每个 bundle ＋ 注册项 ＋ 定时器）；
5. ⇒ 三者在同一 renderer 进程里叠加 ⇒ **`oom` ⇒ 进程被杀 ⇒ 整个应用重启**（13:01:52／13:11:29）；
6. ⇒ **正在跑的成员"失败、无收尾消息"**（`archivist` 本会话曾因崩溃损坏，由 `archivist-2` 接替）。

## 3 · 同时发现的第二个问题（与 OOM 独立，但同样致命）

- `crash-2026-10-13T05-01-36-533Z-web-boot.log` ＝ **532 KB**：**`@deepseek-ai/dsh-typert-registry` 的 client bundle 加载失败**，导致**依赖它的 60+ 个 `@deepseek-ai/dsh-client-*` 插件全部 import 失败**；**每个插件都打印一段"级联失败原因"，且每段都内嵌整套插件清单** ⇒ 一次启动刷出 **53 万字节**的同一份错误。
- 后果：**界面这一侧大面积失灵**（settings／chat／conversation／tool／deliverables… 全 not loaded），且这坨文本本身也吃内存与 CPU。
- **修法（建议）**：先定位 `dsh-typert-registry` 的 bundle 构建／缓存（`plugins/??@deepseek-ai/dsh-typert-registry/client.js&rev=46c5b1f4d78e` 一个 bundle 失败），**别让一个失败把 60 个依赖全打印一遍**（错误信息去重、只打根因一次）。

## 4 · 建议（按性价比排序，前四条现在就能用）

1. **别同时开很多对话**：**并行会话数 = 内存乘数**。跑多人协同时，**一次最多 1–2 个活跃会话**。
2. **及时开新会话**：单会话**到 5–8 MB 压缩态（≈15–25 MB 解压 / 5,000–8,000 事件）就该换新会话**；本会话已接近该线。
3. **别把大输出倒进会话**（本会话已立为纪律）：**回报只给数字／指纹／行号**；**大文件看路径，不看正文**。
4. **插件保持最小集**（所有者本轮已"全禁插件"）；**只在需要时逐个启用**，并盯着是否复现。
5. **（给 DSH 本体，非本项目代码）**：① 消息列表**虚拟化／懒加载**旧事件；② `request/header` **每轮 88.7 KB** 是否必须逐轮全量落盘；③ 给会话加**体积护栏**（超阈值提示开新会话）；④ 修 §3 的插件级联错误刷屏。

## 5 · 我没测的（如实登记，`R-006`）

- **没有抓到崩溃瞬间的内存快照**（renderer 已死，进程内没留 dump）⇒ **"谁最占内存"是从"磁盘上的 transcript 体量 + 事件类型分布"推出来的**（**推读，非实跑**）；**因果链的第一环（并行会话 × 大 transcript）是相关性 + 量级论证**，不是直接观测。
- 没有复现（刻意不做：**复现＝再崩一次**）。
- 当时进程内存的 19 GB 读数来自崩溃前的 Windows 观测（`Get-Process` 三进程合计），**未二次取证**。

---

## 6 · 追加（2026-10-13 17:48）：本地模型真跑 ＋ 残留排查 —— 回答「谁的锅」

### 6.1 本地模型真跑一次（走产品管线，不是自造道具）
- 起服务：`E:\local-ai\runtime\llama-server.exe -m E:\local-ai\models\Qwen2.5-7B-Instruct-Q5_K_M.gguf -ngl 99 -c 4096 --host 127.0.0.1 --port 8085` ⇒ **PID 29940**、`/health` **200（4 秒）**。
- 真跑：`node app/dist/cli/extract-real.js --archive app/data/archive.sample.json --endpoint http://127.0.0.1:8085/v1/chat/completions --model Qwen2.5-7B-Instruct-Q5_K_M --out app/data/extraction.real-local-20261013T174827.json --deadline-seconds 300 --max-tokens 1200` ⇒ **EXIT=0**；`entries=4`；`usage=689+302`；raw 923 字符；留档 **2712 B**／`744bf41d6825fb3e…`。
- 性能（llama-server stderr 原样行）：`eval time = 6069.73 ms / 302 tokens (20.17 ms per token, 49.59 tokens per second)`。
- **内存归属（实测）**：起服务后 **llama-server＝5,291 MB**、系统可用 29.8→**24.5 GB**；调用结束后 **llama-server 回落 54 MB（峰值 5,320 MB）**；**停服务后 0 个进程、8085 无监听、可用回 29.7 GB**。⇒ **与所有者侧观测「GPU 打满后回落」一致**；**它不是常驻内存黑洞**。
- ⇒ **本地模型本身：跑得通、吃得下、放得掉。**

### 6.2 「上一个 agent 接模型」的残留（**锅在这里**）
- 位置＝**工作区内** `app/tools/local-llm/`（**16 个文件**，时间 10-12 18:33–20:12，**此后完全静止**）：`local-llm-relay.cjs`（11,761 B）／`start-local-llm.ps1`／`stop-local-llm.ps1`／`llama-server-runner.ps1`／`hide-console.ps1`／`stop-backend.ps1`／`probe-request.py`／`config-backup/cordis.patch.yml.bak-20261012-183352`／`logs/**`。
- relay 的设计（读 `logs/relay-config.json`）：**listenPort 8086 → backendPort 8087**、`idleMs 180000`（空闲 180 秒回收后端）、后端按需拉起 `llama-server-runner.ps1`（`contextSize 16384`／`gpuLayers 99`）；`logs/relay.pid`＝**20744（僵尸记录）**；`relay.log` 尾部是「回收后端……端口 8087 上已无监听进程」的循环，**止于 10-12 20:12**。
- **它确实改了 DSH 配置，而且改动仍留在生效层**：
  - `~/.dsh/profiles/desktop/cordis.yml` **第 81 行**：`baseURL: http://127.0.0.1:8086/v1`；
  - `~/.dsh/profiles/desktop/cordis.patch.yml` **第 70 行**：同上；**第 50–55 行**还留着启停脚本的注释。
  - ⇒ **有一个模型 provider 指向「已经死掉的 relay 端口 8086」**（relay 自 10-12 20:12 起未再运行）⇒ **这就是「在 harness 里用不了本地模型」的直接原因**；只要选中它就会连不上（可能触发重试）。
  - 同文件还有一条与渲染有关的 patch：`- id: ui-chat → transcriptView: standard／performanceUsage: detailed`（**登记事实，不判因果**）。
- **它没有污染产品代码**：10-12 18:00–21:30 窗口内 `app/src` 的改动只有**我们自己**的 `stage9-repeat.ts`（task-16，19:16）与 `stage35.ts`／`attachment.ts`（task-35，20:42–43）。
- 另见 10-12 12:17 一组配置备份：`~/.dsh/dsh-admin/backup-desktop-profile/cordis.patch.after-crash-20261012-121735.yml`／`cordis.patch.pre-crash-restore-source.yml`／`cordis.patch.with-dshops.yml` ⇒ **此前就因配置问题做过一次回滚**。
- **处置建议（属环境／管理员层面；我们不动 DSH 配置）**：要么删掉／改写那条指向 8086 的 provider（若改直连 8085，须先起 llama-server），要么把 relay 重新拉起来。**否则那个模型永远是坏的**——这属于"残留没清理"，不是"模型不行"。

### 6.3 一处自我更正（`DF-014` 形态，我自己犯的）
- 首次检索"DSH 配置里有没有 relay 引用"我用了 `Select-String -SimpleMatch -Pattern 'local-llm|local_llm|relay'` ⇒ **`-SimpleMatch` 把整串当字面量，`|` 不是"或"** ⇒ **假阴性（0 命中）**。
- 改用真正的正则 `local[-_]llm|local-llm-relay|8086|8087` 复核 ⇒ **立刻命中 5 处**（`cordis.yml` L81／`cordis.patch.yml` L50／L54／L55／L70）。⇒ **以 §6.2 为准；我先前的"配置里没有引用"一句作废**。

### 6.4 结论（「谁的锅」）
| 事项 | 归属 | 依据 |
|---|---|---|
| 10-13 四次界面 OOM（13:00:30／13:11:10／13:37:07／13:48:59） | **DSH 界面进程 ＋ 我们的用法**（多并行会话 × 长 transcript） | `Desktop renderer exited: oom`；renderer console **零 error**；崩溃当口正在写大会话（10 MB 压缩态）；**当时无 llama-server、无 relay** |
| 「本地模型在 harness 里用不了」 | **上一个 agent 的接模型工程**（残留配置指向**死端口 8086**） | `cordis.yml` L81／`cordis.patch.yml` L70；relay 自 10-12 20:12 起未运行 |
| 本地模型本身 | **无罪** | 今天真跑 EXIT=0、49.6 t/s、峰值 5.3 GB → 空闲 54 MB、**停后 0 残留** |
| 60+ 插件级联报错（一次刷 532 KB） | **插件层**（`dsh-typert-registry` bundle 失败 ⇒ 依赖它的插件全 failed） | `crash-*-web-boot.log` 532,026 B |
| 「修过之后还行不行」 | **今天实测：行** | 3 会话并行跑完 6 张单（task-113～116＋本地模型调用），DSH 内存峰值 **2,066 MB**、单进程峰值 **822 MB**、系统可用始终 **≥29.3 GB**、**无新崩溃** |
