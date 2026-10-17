# 精化后的计划 · 新 Lead 接手轮（新插件规范成文 + 台账登记 + 独立核验）

- 计划件（本文件，相对工作区根）：`PLAN-run-mv7ukoml-d5wq.md`
- 工作区根：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace`
- 捆绑 Node（不在 PATH）：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`
- 本文件性质：计划与验收口径。**不含实现代码**；执行者按本文件动盘，核验者按本文件独立复核。
- 取数时点（本文件全部读数）：**2026-10-14 16:30:32 +08:00**（`Get-Date -Format 'yyyy-MM-dd HH:mm:ss zzz'` 实测）。

## 0 · 结论先行

提案的**骨架成立**：三个任务串行、写域可切干净、依赖关系真实、目标件确实不存在（`team/dsh/` 目录本身不存在，已实测）。
提案的**事实层有 2 处必须改**（§2-A、§2-C），另有 7 处口径需要收紧或补充（§2-B、§2-D 至 §2-H），否则核验者会撞上"无法判定"。
提案中我一度判错的一条是「后台常驻卡片名单」——**复核后确认提案正确**，我只补了「谁没有该键」（§2-B）。

## 1 · 我对提案假设的逐条对盘结果（本人实测，非转述）

| 提案假设 | 实测结果 | 三态 |
|---|---|---|
| `team/dsh/` 目录不存在，`plugin-ops.md` 是净新增 | `Test-Path team\dsh` ＝ `False`；INDEX §1 全文 grep `plugin-ops`／`team/dsh` ＝ 0 命中 | 通过 |
| 台账末条＝`T-334`，故新号为 `T-335` | `theory-ledger.md` L5645 ＝ `## T-334 …`；`^## T-` 标题数 ＝ **331**；首条 ＝ L9 `## T-001` | 通过 |
| 大账三件存在 | `team/theory-ledger.md` 834202 B／5716 行；`team/INDEX.md` 127859 B／694 行；`team/write-log.md` 668163 B／664 行 | 通过 |
| 基线 420 条、须 `MANIFEST_DIFFS=0` | `_tmp\verify-manifest.mjs` 实跑：`MANIFEST_ENTRIES=420` / `MANIFEST_SUM_BYTES=4832549` / `MANIFEST_MISSING=0` / **`MANIFEST_DIFFS=0`** / `EXIT=0` | 通过 |
| `_tmp\verify-manifest.mjs` 已存在 | 存在，2117 B，2026/10/14 16:26:20，只读仪器（`readFileSync` + `createHash`，无写盘） | 通过 |
| swarm 角色表＝9 个 | `C:\Users\lenovo\.dsh\storages\swarm\duty-table.json`（13003 B）`roles` 键数 ＝ **9**：architect/dev-core/verifier/archivist/expert/integrator/wordsmith/builder/reviewer | 通过 |
| 8 个＝`deepseek-official/deepseek-flash`，wordsmith＝`local-dsh/Qwen3-8B-Q4_K_M.gguf` | 逐角色实测一致；wordsmith 是唯一无 `reasoningEffort` 键的角色（`effort=undefined`） | 通过 |
| 9 角色各带 10 项 `toolFilter.deny` | 逐角色实测 `deny` 长度 ＝ 10，且**九个数组逐字相同** | 通过 |
| 子代理卡 7 张 | `C:\Users\lenovo\.dsh\agents\*.md` ＝ 7 个：auditor/builder/reviewer/runner/scribe/vision/wordsmith | 通过 |
| `ledger-index.mjs --check` 打印「写盘后段内容不变（已幂等）」 | 实跑 `EXIT=0`，原样行：`CHECK only（未写盘）；写盘后段内容不变（已幂等）`；并给 `STAT ledgerHeadings=501 rows=501 noStatus=3 … T=331 …` / `BLOCK lines=554 chars=40752` | 通过 |
| 七个外部引用文件存在 | `~\.dsh\dsh-admin\团队分工.md`(290 行)／`team\NEXT-LEAD-PROMPT.md`／捆绑 node／`E:\local-ai\dsh-llm-lazy.mjs`／`E:\local-ai\lazy-config.json` 全部 `True` | 通过 |
| `lazy-config.json`：`stripTools:true`；Qwen3-8B `contextWindow=16384`；Qwen2.5-7B `32768` | 实测一致（顶层 `contextWindow:32768` 是**默认值**，非 Qwen2.5 专值——提案措辞易误读，见 §2-E） | 通过（措辞须改） |
| `spec-ui.md` §3 冻结文本 | **真身 ＝ `team\spec-ui.md`**（非工作区根）；`team\spec-ui.md` 已实测存在 | 通过（路径须写全） |

## 2 · 与提案的显式偏差（必须照改）

### A. 「builder 卡＝flash/low」是错的 —— 改前提案第 4 节
提案第 4 节写子代理卡「builder＝flash/high」。**实测** `C:\Users\lenovo\.dsh\agents\builder.md`：L5 `model: deepseek-official/deepseek-flash`、**L7 `thinking: high`**、L8 `deep: 0`。
→ 规范件与台账**必须**写 `builder＝deepseek-official/deepseek-flash / high`。写 low 即不通过。

### B. 后台常驻卡片名单：「提案是对的，但须写全『谁没有』」 —— 补充提案第 5 节
提案第 5 节列 4 张支持 `background:true`。**实测复核结果：提案这一条成立**（下表逐卡实测）。首次核验时我一度误判 `builder` 有该键，二次逐行复核已纠正 —— 此处以二次复核为准。

| 卡 | `background` | `thinking` | `deep` | frontmatter 收尾行 | frontmatter 文件 |
|---|---|---|---|---|---|
| auditor | `true` | high | 0 | L9 | `agents\auditor.md` |
| runner | `true` | low | 0 | L9 | `agents\runner.md` |
| scribe | `true` | medium | 0 | L9 | `agents\scribe.md` |
| wordsmith | `true` | **（无该键）** | 0 | L11 | `agents\wordsmith.md` |
| **builder** | **（无该键）** | **high** | 0 | L9 | `agents\builder.md` |
| reviewer | **（无该键）** | high | 0 | L12 | `agents\reviewer.md` |
| vision | **（无该键）** | **（无该键）** | 0 | L12 | `agents\vision.md` |

→ 规范件必须写「后台常驻 ＝ 恰 4 张：`auditor`／`runner`／`scribe`／`wordsmith`」，**并显式点名 `builder`／`reviewer`／`vision` 三张没有该键**。
- `reviewer`／`vision`／`builder` **不得**写成支持 `background`；措辞用「**字段未写**」而非「不支持」——缺省语义本轮未实测，写成「不支持」即越出证据。
- 附注：`builder.md` 的 frontmatter（L1–L9）**内含 2 行注释行**（L6、L7 起，注释以 `#` 开头），`name` 在第 2 行；解析 frontmatter 时不得假定「第 5 行必是 model」。

### C. 第 7 节第②条把「转述」写成了「实测」
提案第 7 节②写「本机有 87 个工具 / 104,594 B ≈ 26,149 token …… 实测来源＝代理 TOOLS 日志行」。
**实测**该串出现在 `C:\Users\lenovo\.dsh\dsh-admin\团队分工.md` **L219**（同一文件另有 `.bak-demo-*` 副本同文）。
→ 该数字本轮**未由执行者复现**（代理 `TOOLS` 日志行不在本轮可读路径内）。**必须归入第 2 节「转述」**，出处写 `团队分工.md L219`；**不得**写成「本轮实测」。写成实测即违反铁律 3 与 7。

### D. 「行数」口径有三种，不钉死必判「无法判定」 —— 改前提案未定口径
同一文件实测三值：`theory-ledger.md` ＝ `split('\n').length` **5717** ／ `Get-Content .Count` **5716** ／ 末个非空行号 **5659**（文件以 **58 个连续空行**收尾，`lastByteIsNewline=True`）。
→ **口径钉死**：本 DAG 全部「行数」一律 ＝ `Get-Content -LiteralPath <f> | Measure-Object -Line`（等价 `Get-Content .Count`），**即 theory-ledger 基线 5716 / INDEX 694 / write-log 664**；报告须同时给「bytes ＝ `(Get-Item).Length`」与「SHA-256 前 16 位」。任何参与者改用 `split('\n')` 计数即为不通过（不是无法判定，是口径违规）。

### E. 「Qwen2.5-7B 为 32768」措辞要改
`lazy-config.json` 顶层 `contextWindow: 32768` 是**默认值**；`models["Qwen2.5-7B-Instruct-Q5_K_M.gguf"].contextWindow` 也是 `32768`（两者同值，但语义不同）。
→ 写「默认 `32768`；`Qwen2.5-7B` 未单独覆盖（亦为 32768）」。
另注：`wordsmith.md` 正文自述「Qwen2.5-7B」，而该卡 `model:` 实为 `Qwen3-8B-Q4_K_M.gguf` —— **以 `model:` 字段为准**，规范件须点明这处卡内自述与配置不一致。

### F. 时间列格式钉死
提案 task-ledger 第 1 步写「用 date/Get-Date 取真实时钟」，未定格式。既有末行 `write-log.md` L664 ＝ `| B-378 | **2026-10-14 16:16:35**（时钟：`date` 实测；…` 。
→ 新行沿用 `**YYYY-MM-DD HH:mm:ss**（时钟：\`Get-Date\` 实测…）`，**须与 B-378 同族**。

### G. 核验者的临时件必须避让既有 `_tmp` 仪器
`_tmp/` 现存 `verify-manifest.mjs`（2117 B）**是核验项 4 的依赖**，不得覆盖。
→ 核验者新脚本命名 `_tmp/verify-plugin-ops-<非ceiling名>.mjs`；报告正文回 Lead，**不落 `team/**`、不落 `app/**`**。

### H. 工具计数只能记「我已见列表」
本人当前可见工具列表（**2026-10-14 16:30 时点**）＝第三方 MCP `wincu` 的 24 个 `windows_computer_use_*` ＋ 非 `wincu` 的约 63 个（`ops_*` 5、`taskboard_*` 未挂载、含 `swarm_report`／`swarm_status`／`render_ui` 系等）。
→ 「87」只作**转述**引 `团队分工.md L219`；**不得**声称本轮点过 87。规范件若写工具数，一律附「转述」标签。

## 3 · 任务 DAG（三个任务串行，写域互不重叠）

```
A  task-docs    (archivist)  writes: team/dsh/**, team/write-log.md
        |
        v  blockedBy: [task-docs]
B  task-ledger  (archivist)  writes: team/theory-ledger.md, team/INDEX.md, team/write-log.md
        |
        v  blockedBy: [task-ledger]
C  task-verify  (verifier)   writes: (none in team/**, not in app/**; scratch受限 _tmp/)
```

- **A→B 依赖为真**：B 必须登记 A 产出的 SHA-256／行数／字节，A 未落盘则 B 无输入（实测 A 的产出件当前不存在）。
- **B→C 依赖为真**：C 核验项 1／6 要把盘上指纹与**台账 T-335 里写的**指纹对照，B 未落盘则无对照物。
- **并行安全**：本 DAG 内**无并行**（0 个并发写者），故不存在共享文件并发写风险。`team/write-log.md` 被 A 与 B **先后**写，非同时写 —— 这正是必须串行而非并行的理由（R-007 + 17a/17b 单一写者制）。
- **不得**把三条切成三个 run：同一个 run 一个 DAG，三轮共用一个 write-log 序号序列，跨 run 切分会撞号。

### 写域边界（越界即不通过）

| 任务 | 允许写 | 明确禁止写 |
|---|---|---|
| task-docs | `team/dsh/plugin-ops.md`（含建 `team/dsh/`）、`team/write-log.md` **行尾追加 1 行** | `team/theory-ledger.md`、`team/INDEX.md`、`team/tools/**`、`app/**`、`_tmp/**`、任何旧资产 |
| task-ledger | `team/theory-ledger.md` **追加**、`team/INDEX.md`（§1 加 1 行 ＋ §2 机器段重建）、`team/write-log.md` **行尾追加 1 行** | `team/dsh/**`（A 的产出，只读核对）、`team/tools/**`、`app/**`、任何旧资产 |
| task-verify | 仅 `_tmp/verify-plugin-ops-*.mjs`（+ 只读一切） | `team/**` **全部**、`app/**`、被测文件、旧资产 |

**旧资产（铁律 1）＝工作区根 `*.md`、`归档/**`、`_备份/**`、`_tools/**`、`_杂项/**`、`lan-anan-plugin/**`、`harness/**`：三个任务**一律只读**。** 注意 `team/spec-ui.md` 不在旧资产定义内，但其 §3 冻结文本（铁律 6）**一字不许动** —— 本 DAG 三个任务都**不需要**读它，故写「未触碰」。

## 4 · 逐任务验收标准

### 4.1 task-docs — 写 `team/dsh/plugin-ops.md`

**产出**：`team/dsh/plugin-ops.md`（新建；工作区**原本没有**此文件与 `team/dsh/` 目录 —— 已实测）。

**必含七节**（每节须有可定位的标题行；核验者按标题 grep 出行号）：
1. 元信息：标题／状态「团队构造 · 文档未载」／落盘日期 2026-10-15／撰写者会话 id `session-ea013003-56ab-49a2-8506-d2102608915f`／声明退出或修改时须记 SHA-256＋行数＋字节。
2. 事实来源与置信度：**分「实测」与「转述」两栏**；转述必附来源路径（`C:\Users\lenovo\.dsh\dsh-admin\团队分工.md`、`team/NEXT-LEAD-PROMPT.md` §7）。
3. 三套 agent 机制区别：swarm 编排器（角色表 `C:\Users\lenovo\.dsh\storages\swarm\duty-table.json`）／子代理注册表（`C:\Users\lenovo\.dsh\agents\*.md`）／官方 Agent Teams（已停用 —— **须标「转述」**，本轮未实测其停用状态）。
4. 角色档位现状表：**9 个 swarm 角色**（逐角色 model／provider／reasoningEffort）＋**7 张卡**（逐卡 model／thinking／deep／background）。数值以 §1 表为准。
5. 派发操作：`use_agent`（prompt 必须自包含）vs 派发 swarm run（一 run 一 DAG、chat 内同时只许一个 run）；后台常驻按 §2-B 实测名单。
6. 路由与回退：`E:\local-ai\dsh-llm-lazy.mjs` 按 model id 切模型；`lazy-config.json` `stripTools:true` ⇒ 本地模型无工具、产出只能文本、落盘须由有工具代理代劳；contextWindow 按 §2-E 措辞。
7. 纪律与坑（五条，**每条写清后果**）：① deny 含未知工具名 ⇒ 整任务 refuse 启动；`deny:[]` 同样拒启（**后果须写明是「启动失败」不是「跳过」**）。② §2-C／§2-H 口径的工具开销（标「转述」）＋本轮 deny 十项实清单。③ 本地模型任务不挂 `reviewBy`（小模型回显 JSON 信封）—— **须标「转述」**，出处 `团队分工.md` §8.3（L275）。④ 本地模型卡不写 `thinking`（直连 llama.cpp 不支持推理档 ⇒ 派发直接失败）—— **此条有卡内注释实证**：`vision.md` L9、`wordsmith.md` L6–L8。⑤ frontmatter 硬规矩（name＝文件名／deep 非负整数／thinking ∈ off/low/medium/high/max／background ∈ true/false／maxRounds 正整数；未知键静默忽略）—— 出处 `团队分工.md` L86 起。

**硬性要求**
- 全中文；**不得复制任何资产正文**；不得声称读过自己没读过的文件。
- 每条「实测」必须附可复核读数或路径；凡团队构造内容一律带「团队构造 · 文档未载」标记。
- 写完后在 `team/write-log.md` **行尾追加** 1 行（B-379），格式对齐 B-378；写入前读盘取末号，写后**回读**确认。

**验收命令（执行者自跑＋核验者复跑）**
```powershell
$r='C:\Users\lenovo\Documents\deepseek-harness\default-workspace'
Test-Path -LiteralPath "$r\team\dsh\plugin-ops.md"                     # 期望 True
Get-Content -LiteralPath "$r\team\dsh\plugin-ops.md" | Measure-Object -Line   # 记录 Lines
(Get-Item -LiteralPath "$r\team\dsh\plugin-ops.md").Length             # 记录 bytes
(Get-FileHash -LiteralPath "$r\team\dsh\plugin-ops.md" -Algorithm SHA256).Hash.Substring(0,16)
```
**验收判据**：三态。以上四读数全部取到且与台账 T-335 一致 ⇒ 通过；任一不一致 ⇒ 不通过；取不到 ⇒ 无法判定。
**额外判据（防抄资产）**：规范件中**不存在**与 `团队分工.md` 或 `team/NEXT-LEAD-PROMPT.md` §7 **逐字相同且长度 ≥ 30 字符**的连续片段。命中 ≥ 1 ⇒ 不通过。

### 4.2 task-ledger — 登记入账

**写盘前基线（本文件实测，2026-10-14 16:30:32）**

| 文件 | SHA-256 前 16 | bytes | 行数（§2-D 口径） |
|---|---|---|---|
| `team/theory-ledger.md` | `f968eed9919a2f2b` | 834202 | 5716 |
| `team/INDEX.md` | `f2f88b14ce81efd1` | 127859 | 694 |
| `team/write-log.md` | `30b7e071b381dc88` | 668163 | 664 |

**步骤与判据**
1. 读 `team/write-log.md` **末号**（实测 L664 ＝ `B-378`）⇒ 本单新号 `B-379`，**不得猜**；写入后回读确认。时间列按 §2-F。
2. `team/theory-ledger.md` **末尾追加** `## T-335 …`：设 A 产出件指纹为 `H`。标题数 331 → **332**（核验：`( Select-String -Pattern '^## T-' ).Count`）。
   - **锚点纪律**：`theory-ledger.md` 末尾有 **58 个连续空行**（末非空行 ＝ L5659）。**必须**用「读全文 → 追加 `\n## T-335 …\n`」的方式，**不得**整篇重写；写出后须复读确认 L5659 之前**逐字节未变**（比对新旧前 5659 行字节）。**不得**把新条塞进空行区中间。
   - 条目正文须含五要素：① 产出件路径；② `H` 前 16 位 ＋ 行数 ＋ 字节（改后回读值）；③ 改前→改后（R-031 口径：新增 ⇒ 写「新增，无改前」）；④ 事件编号与影响任务链；⑤ 一行「审批状态：已登记」。
3. `team/INDEX.md`：§1 表（L15 表头、末数据行 L98、L99 为「资产」行）**新增 1 行** `team/dsh/plugin-ops.md` ＝ 团队构造 · 插件操作规范，出处 `T-335`／`B-379`。**插在 L98 与 L99 之间**，列数须与表头一致（**5 列**）。
   - ⚠️ **上报项**：INDEX L5 自述纪律「本文件不复制会变的东西（**计数**、条目数一律写『见某文件』）」，而 §2 机器段标题实际写着 `### T · 过程与查证记录（331）`（数值内嵌），B-378 也是这么落盘的。**`plugin-ops.md` 行的「出处」措辞与 §1 是否允许出现数值，口径冲突由 Lead／所有者拍板**；执行者在 `T-335` 或 write-log 行内**明确记下这一冲突**，**不得**擅自改成别的格式。
4. 重建机器段（**幂等**）：
   ```powershell
   $n='C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
   cd 'C:\Users\lenovo\Documents\deepseek-harness\default-workspace'
   & $n 'team\tools\ledger-index.mjs'          # 写盘
   & $n 'team\tools\ledger-index.mjs' --check  # 必须打印「写盘后段内容不变（已幂等）」
   ```
   基线读数（本文件实测）：`STAT ledgerHeadings=501 rows=501 noStatus=3 … groups=…,T=331,…` / `BLOCK lines=554 chars=40752`。
   **改后期望**：`ledgerHeadings=502` / `rows=502` / `T=332`（**不得**自行断言；以实跑原样行为准，若不符则照实记并判「不通过」）。
   **两次读数须一致**；把两次读数原样记入 write-log 行。
5. 交回三文件改后 SHA-256 前 16 ＋ 行数 ＋ 字节，并声明本轮未触碰旧资产（须附 `MANIFEST_DIFFS=0` 实跑）。

### 4.3 task-verify — 独立核验

**纪律**：不采信被核方自述；**另写脚本**；每项给三态；**核不到 ⇒ 无法判定**，不得写「通过」。
**写域**：仅 `_tmp/verify-plugin-ops-*.mjs`；**不写 `team/**`、不写 `app/**`、不改被测文件**；报告正文回 Lead。

| # | 核验项 | 判「通过」的最低证据 | 判「不通过」条件 |
|---|---|---|---|
| 1 | 规范件在盘且指纹与台账一致 | 文件存在 + 行/字节/SHA-256 前 16 与 `T-335` 所写**逐字相同** | 任一不等 |
| 2 | 七节齐 | 逐节给出**命中行号** | 任一节缺 ⇒ 不通过（该节存在但内容为空 ⇒ 无法判定） |
| 3 | 档位事实与盘上一致 | 逐角色比对 `duty-table.json` 的 model／provider／reasoningEffort；逐卡比对 `agents\*.md` 的 model／thinking／deep／background | 任一不等 ⇒ **不通过**（此项**禁止**用「无法判定」脱身，数据在盘上） |
| 4 | 旧资产零改动 | `_tmp\verify-manifest.mjs` 实跑，原样行含 `MANIFEST_DIFFS=0` | `DIFFS≠0` 或 `MISSING≠0` ⇒ **不通过并立即上报** |
| 5 | INDEX 机器段幂等 | `ledger-index.mjs --check` 原样行（headings/rows/noStatus/lines/chars） | 不打印「已幂等」或读数与写盘前不一致 |
| 6 | `T-335` 五要素 + INDEX 行 | 台账内 grep 到①②③④⑤；INDEX §1 grep 到 `plugin-ops.md` 行（给行号） | 缺任一要素 |
| 7 | 负控制（**必须真报错**） | ① 查 `team/dsh/plugin-ops-NOPE.md` ⇒ 脚本输出「不通过／不存在」；② 期望行数门槛抬到 100000 ⇒ 脚本输出「不通过」。**两条命中原样行须贴出** | 负控制**未报错** ⇒ 该项判「**无效**」（不是通过） |

**核验项 3 的关键实测值（核验者须独立复算，不得引用本表当证据）**：architect/dev-core/verifier/archivist/expert/integrator/builder/reviewer ＝ `deepseek-official` / `deepseek-flash`，effort 依次 `high/low/high/low/high/high/high/high`；wordsmith ＝ `local-dsh` / `E:\local-ai\models\Qwen3-8B-Q4_K_M.gguf` / 无 effort。九角色 deny 长度均 10。卡 7 张：auditor(flash,high,bg=true)、builder(flash,**high**)、reviewer(**deepseek-v4-pro**,high,**无 background**)、runner(flash,low,bg=true)、scribe(flash,medium,bg=true)、vision(本地 VL,**无 thinking**,**无 background**)、wordsmith(本地 Qwen3-8B,bg=true,**无 thinking**)。

**允许读**：`team/dsh/plugin-ops.md`、`team/theory-ledger.md`、`team/INDEX.md`、`team/write-log.md`、`team/asset-manifest.md`、`team/tools/ledger-index.mjs`、`_tmp/verify-manifest.mjs`、`C:\Users\lenovo\.dsh\storages\swarm\duty-table.json`、`C:\Users\lenovo\.dsh\agents\*.md`、`E:\local-ai\lazy-config.json`。**不读旧资产正文。**

## 5 · 风险与上报项

| 风险 | 触发信号 | 处置 |
|---|---|---|
| 旧资产被改 | `MANIFEST_DIFFS≠0` 或 `MISSING≠0` | **立即停手**，不继续 B/C，上报 Lead（铁律 1） |
| 末尾空行区被整篇重写 | `theory-ledger.md` 前 5659 行字节变化 | 判不通过；从 `.bak` 恢复（结构改动前先备份 `.bak`，铁律 4） |
| 撞号 | `B-379` 已存在，或 `T-335` 已被占用 | 停手，重读末号，找 Lead 确认 |
| INDEX `--check` 不幂等 | 第二次读数 ≠ 第一次 | 判不通过；不得为变绿改判据 |
| INDEX §1 数值口径冲突 | 见 §4.2 步骤 3 ⚠️ | **上报 Lead／所有者**；我无裁定权 |
| 提案「87 工具」被写成实测 | 规范件第 2／7 节出现无「转述」标签的 87 | 判不通过（铁律 3／7） |
| 行数口径漂移 | 出现 5717（`split('\n')`） | 判不通过（口径违规，§2-D） |
| 核验者写了 `team/**` | 报告落在 `team/**` | 判不通过（写域违规） |

**需 Lead／所有者拍板（我不裁定）**：① INDEX §1「不写数值」纪律 vs §2 机器段内嵌计数（§4.2 步骤 3）；② `T-335` 的「审批状态」用词应否与既有条目「已登记（交件＝待复核；非验收通过）」同族，还是本单直接写「已登记」；③ 规范件落盘日期写 2026-10-15 而实测时钟为 2026-10-14 —— 是否改按实测日期。**这三项已按提案原样保留执行前提，执行者碰到即停手上报，不得自行改口径。**

## 6 · 整合顺序（收口）

1. A 落盘 → A 自跑 §4.1 验收命令 → 取指纹。
2. B 落盘（先读 write-log 末号）→ 跑 §4.2 步骤 4 两条命令 → 取三文件改后指纹。
3. C 独立核验 → 七项三态 ＋ 负控制原样行 → 报告回 Lead。
4. Lead 汇总：**A 的自述不得替代 C 的结论**；C 判「无法判定」的项须原样保留，不得升格为「通过」。
