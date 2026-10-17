# 评估：运行期读模型自述（`/v1/models` 等）以补强「跑的是哪个权重」（`task-62`）

**任务性质**：**只评估、不写实现** —— **未改 `app/src/**`**、**未改任何判据**；**只读** `E:\local-ai\`；起停服务按 `task-57` 方式（单进程、跑完**残留 0**）。
**起因（照登）**：verifier 在 **task-59 的 E6** 判「**无法判定**」并指出——`app/src/cli/extract-real.ts` **L182–183 把 `revision`／`weightsSha256` 硬编码在源码里**（不是运行期从端点读）⇒ **"凭据一致"只证"当时抄对了"，不证"跑的就是那个权重"**。
**标注纪律（DF-010）**：本文件逐处标 **【实跑】**（本轮真起服务、真发请求）／**【实读】**（读盘上文件）／**【推读】**（未跑，由事实推出）。
**引用（R-012）**：给文件＋行号。

---

## 1 · 可行性实测：端点到底自述什么（**只读**；【实跑】）

**起停（与 `task-57` 同法）**：`llama-server.exe -m <GGUF> -ngl 99 -c 4096 --host 127.0.0.1 --port 8085` ⇒ `STARTED_PID=33604`、`HEALTH_200_AFTER_S=4.1`；**停服务** ⇒ `BEFORE_STOP=1 → AFTER_STOP=0`、8085 复查**不可达** ⇒ **残留进程 0**。【实跑】

| 端点 | HTTP | 字节 | 顶层字段（**原样键名**） |
|---|---|---|---|
| **`/v1/models`** | **200** | 840 | `models`／`object`／`data`；`models[0]` 内见 `name`／`model`／`modified_at`／`size`／`digest`／`type`／`description`／`tags` |
| **`/props`** | **200** | 4521 | `default_generation_settings`／`total_slots`／`model_alias`／**`model_ftype`**／**`model_path`**／`modalities`／`media_marker`／`endpoint_slots`／`endpoint_props`／`endpoint_metrics`／`ui`／`ui_settings`／`chat_template`／`chat_template_caps`／`bos_token`／`eos_token`／**`build_info`**／`is_sleeping`／`cors_proxy_enabled` |
| `/v1/props` | **404** | 74 | 不存在（`{"error":{"message":"File Not Found",…}}`）⇒ **正确端点是 `/props`（无 `/v1` 前缀）** |

**原样输出行（截断到 220 字符；不贴大段正文）**：
- `/v1/models`：`{"models":[{"name":"E:\\local-ai\\models\\Qwen2.5-7B-Instruct-Q5_K_M.gguf","model":"…","modified_at":"","size":"","digest":"","type":"model","description":"","tags":["…`
- `/props`：`{"default_generation_settings":{"params":{"seed":4294967295,"temperature":0.800000011920929,…`

**观察（只描述，不引申）**：
- `/v1/models` 里的 `digest`／`size`／`modified_at` **都是空串**（本端点上）= **没有可用的权重指纹**；`name`／`model` 给的是**本机文件路径**。
- `/props` 给 **`model_path`**、**`model_ftype`**、**`build_info`**（构建号）；**`/props` 的响应里未见权重 SHA-256 或 commit revision 字段**（口径＝该响应 4521 字节内逐字段清点；**正样本**＝`/props` 顶层确实列出了 `model_path`／`model_ftype`／`build_info` 等 18 个字段 ⇒ 不是"解析失败导致的空"）。【实跑】
- 需要另说的一句：**`build_info` 是"运行时构建"，不是"权重"**——两者别混读。

---

## 2 · 三问

### Q1 运行期能不能拿到「模型自述」？——**部分能**【实跑】

- **能**：**模型名／本机路径**（`/v1/models.name`、`/props.model_path`）、**量化档**（`/props.model_ftype`）、**运行时构建号**（`/props.build_info`）。
- **不能**：**权重文件的密码学指纹**（`/v1/models.digest` 在本端点＝**空串**）；**commit revision**（该端点**不提供**）。
- 结论口径：**"自述"覆盖"叫什么、在哪、什么量化、哪个运行时"，不覆盖"这份权重本身是不是那一份"**。

### Q2 它能不能替代 `PROVENANCE.md` 的文件层凭据？——**部分能**（**分两类**）【实跑＋实读】

| 对什么 | 能不能替代 | 依据 |
|---|---|---|
| **"跑的是哪个模型／哪种量化／哪个运行时"** | **能作旁证（增强）** | `/props.model_path`＋`model_ftype`＋`build_info` 是**运行期**给出的；比"源码里抄的常量"强【实跑】 |
| **"跑的就是那份 SHA-256 的权重"** | **不能替代** | 该端点**不吐权重指纹**（`digest` 为空）⇒ 只能靠**文件层**：`PROVENANCE.md` 的**本机实算 SHA-256** `2E998D7E…`／**5,444,831,936 B**（`E:\local-ai\PROVENANCE.md` §1–§2）【实读】 |
| **"这份权重从哪来（revision／来源 URL）"** | **不能替代** | 端点不给 revision；那一段只有 `PROVENANCE.md` 有（commit `8911e8a4…`）【实读】 |

### Q3 能不能把「自述 vs 文件指纹」的差异做成一条可机检断言？——**部分能**（**判据草稿，不写实现**）

**能做的**：断言**"自述里的路径／量化档，与文件层凭据所记的那一份对得上"**（**路径级**一致，**不是哈希级**）。
**做不到的**：断言**"运行期这份权重 ＝ 某个 SHA-256"**（端点不提供该值 ⇒ 无比较对象）。

**判据草稿（团队构造 · 文档未载；不写实现）**

| 编号 | 判据 | 口径（可机检） |
|---|---|---|
| **A1** | **自述路径与文件层凭据一致** | `GET /props` → `model_path` 与 `PROVENANCE.md` 记的路径**逐字相同**（大小写按 Windows 惯例归一） |
| **A2** | **量化档一致** | `/props.model_ftype` 与 `PROVENANCE.md` 记的 `Q5_K_M` 一致 |
| **A3** | **构建号被记录** | `/props.build_info` 非空且**原样写进留档**（它是运行时凭据，**不冒充权重指纹**） |
| **A4** | **自述拿不到权重指纹时，必须显式标"不可得"** | 若 `/v1/models.digest` 为空 ⇒ 留档写 `weightsAttestedAtRuntime: null` ＋ 说明「端点不提供」；**不得**用文件层 SHA 冒充运行期自述 |
| **A5** | **负控制（必须报出）** | 把 `model_path` 改成一个不存在的路径 ⇒ **A1 必须 FAIL**；不报 ⇒ 该检查无效 |

> **注意（防误读）**：A1 是**路径级**断言。**路径相同 ≠ 权重相同**（同路径可被替换文件）——**这条边界必须与结论同写**。

---

## 3 · 两条硬边界（照实写）

1. **`PROVENANCE.md` 只覆盖文件层完整性**：其 **§5 自述当时未启动 `llama-server`**（即：它的 SHA-256 是**对文件算的**，不证明**某个进程当时加载的就是这份文件**）。⇒ **文件层凭据与运行期自述是两层，不能互相顶替**。【实读】
2. **本轮只有一次运行** ⇒ **不得声称"抽取稳定"**：`G-010`（取样次数 N 与一致率阈值）**未载** ⇒ **S-1／S-3 仍不判**。**一次跑通只证明"这条路走得通"，不证明"每次都一样"。**【实跑＋实读】

---

## 4 · 建议（**【自有】**；**不替所有者选**）

**若采用运行期自述，留档应新增哪些字段**（建议最小集）：
- `runtimeAttestation`: `{ endpoint, modelPath, modelAlias, modelFtype, buildInfo, digest, fetchedAt, weightsAttestedAtRuntime }` —— **`digest` 为空时必须显式写 `null` ＋「端点不提供」**（照 A4）。
- 与既有 `extractor.*`（文件层凭据）**并列**，**不合并**：一层是"文件是谁"，一层是"这次进程加载的是谁"。

**旧留档要不要回填（两种做法的代价）**

| 做法 | 代价 |
|---|---|
| **不回填**（只对新留档生效） | **代价＝历史那一份永远只有"文件层"证据**（`task-57` 的 `extraction.real-local-20261012T213624.json` 保持原样）⇒ 判读时需要**同时说明"它的运行期自述缺失"**；好处＝**不动已复核产物**（`task-59` 的复核结论不作废） |
| **回填** | **代价＝改已复核过的产物** ⇒ 按 **R-020** 得**重跑复核**；且**回填出来的"自述"是事后取的**，**不是当时那次运行取到的** ⇒ 严格说是**另一时刻的观测**，**必须写明取数时刻**，否则等于把"事后比对"写成"当时证据"；好处＝字段齐 |

**两条我都不推荐**（**不替所有者选**）：这只是把**代价**摆出来。

---

## 5 · 顺手项：行号订正（R-031；**值不变**）

- **改前**：我此前写「端口赋值在 `run-real-trigger-probe.ps1` **L6**」。
- **改后**：**行号订正（L6 → L5）、值不变（端口 8085）**。**回读证据（带行号）**：【实读】
  - **L4** `$logd  = 'E:\local-ai\logs'`
  - **L5** `$port  = 8085` ← **端口赋值在这里**
  - **L6** `$srvout = Join-Path $logd 'server.stdout.log'`
- **防误读声明**：**这不是"端口错了"，端口值一直是 8085**；错的只是我引用的行号。修正落点：`team/spec-extract-realpath.md` §6 ＋ write-log 的本单行（另在我上一条 `B-267` 上**加行尾订正注**）。
- **旁证**：archivist 在 `team/sync/stage6-trigger-history.md` §1.1.1（`B-268`）记的也是 **L5** ⇒ 两处实读一致。【实读】
