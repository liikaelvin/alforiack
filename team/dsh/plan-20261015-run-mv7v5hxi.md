# 性质说明（2026-10-15 档案官补记，本段为新增；以下正文一字未改）

> **本文件不属资产，只是一份过程件。**
> 它**不是第一团队原文**，不属于 `team/asset-manifest.md` 的资产范围；它是构架者（architect）在 run-mv7v5hxh-1o2e 期间**误写在工作区根目录**的计划件（原路径 `PLAN-run-mv7v5hxh-1o2e.md`），2026-10-15 由档案官按本轮所有者授权的归档批次**收进 `team/dsh/`**。
> 改名：`PLAN-run-mv7v5hxh-1o2e.md`（工作区根）→ `team/dsh/plan-20261015-run-mv7v5hxi.md`；**正文逐字节未改**（只新增本段说明）。
> 引用口径：**只能当"过程件／历史计划"用，不可当资产级依据**；如与盘上实测冲突，**以盘为准**。

---
# PLAN · run-mv7v5hxh-1o2e —— 插件操作规范（拆两段）＋登记＋独立核验

- 角色：架构 · 规划（architect-review，只定边界与验收，不写实现）
- 制定时间：2026-10-14 16:45（本机时钟，`Get-Date -Format "yyyy-MM-dd HH:mm:ss K"` 实测）
- 工作区根：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace`
- 捆绑 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（实测存在，93,580,104 B）
- 结论态：**提案可执行，但有 9 处必须改的口径**（见 §5）。凡本文件断言的文件状态，均已读盘核对，行号照录。

---

## 1 · 已核实的提案前提（逐条带读数）

| # | 提案假设 | 核实结果 | 读数（原样） |
|---|---|---|---|
| 1 | 上轮掐断，盘上 `team/dsh/` 仍为空 | **成立** | `(Get-Item team/dsh).GetFileSystemInfos().Count` → `0`（目录存在，0 项） |
| 2 | 上下文纪律：总账/写日志 >32K，禁整份读 | **成立** | `node _tmp/ctx-probe.mjs --big` → `team/theory-ledger.md 834202 5717 … BAN`；`team/write-log.md 668163 665 … BAN`；`team/INDEX.md 127859 695 … BAN`；`team/asset-manifest.md 60684 432 … SEG` |
| 3 | 写日志现算下号（不得猜） | **成立**，末号 = **B-378**（B-379 起可用） | `Get-Content team/write-log.md -Tail 12` 末行 = `\| B-378 \| **2026-10-14 16:16:35**…` |
| 4 | 台账现末号 = T-334，T-335 空号 | **成立** | `Select-String -Pattern '^## T-33[0-9]'` 末条 = `5645: ## T-334 收口归档＋暂停交接…`；台账尾 6 行全空行；`plugin-ops` 在 `INDEX.md`/`theory-ledger.md`/`write-log.md` 命中 **0** |
| 5 | swarm 9 角色表 | **成立**，`duty-table.json` → `roles` 为对象，`N=9` | architect/dev-core/verifier/archivist/expert/integrator/wordsmith/builder/reviewer |
| 6 | 9 角色各带 10 项 `toolFilter.deny`，内容同一 | **成立**，`DISTINCT_DENYSETS=1` | `["notify_wechat","send_to_wechat","session_control","render_ui","validate_dsh_ui","swarm_dispatch","swarm_complete","swarm_interrupt","swarm_retry","swarm_wait"]` |
| 7 | 角色档位（provider/model/推理档） | **成立**（注意字段名是 `reasoningEffort`，不是 `thinking`） | architect `high`／dev-core `low`／verifier `high`／archivist `low`／expert `high`／integrator `high`／builder `high`／reviewer `high`；wordsmith `local-dsh`＋模型路径且 **无 `reasoningEffort` 键** |
| 8 | 子代理 7 张卡 | **成立**（另有 `wordsmith.md.bak-model-*`、两个 `.backup-*` 目录，**不计入**） | auditor `deepseek-flash` high；builder `flash` high；reviewer `deepseek-v4-pro` high；runner `flash` low；scribe `flash` medium；vision `local-dsh/…Qwen2.5-VL-3B-Instruct-Q4_K_M.gguf`（无 thinking）；wordsmith `local-dsh/…Qwen3-8B-Q4_K_M.gguf`（无 thinking） |
| 9 | 后台常驻卡 = auditor/runner/scribe/wordsmith | **成立** | 四张卡 frontmatter 实测含 `background: true`；外部转述 `团队分工.md:79` 同口径 |
| 10 | 本机路由按请求 model id 切模型、`stripTools:true` | **成立** | `lazy-config.json` → `"stripTools": true`，`models` 登记 `Qwen3-8B-Q4_K_M.gguf: 16384`、`Qwen2.5-7B-Instruct-Q5_K_M.gguf: 32768`；`dsh-llm-lazy.mjs` L485 `log(\`SWITCH model ${CURRENT_MODEL} -> ${want.key}…\`)`、L488 `stopBackend('model switch')`；L76-77 注释「stripTools true = 转发前摘掉 tools（推荐）」 |
| 11 | 87 工具 / 104,594 B ≈ 26,149 tok | **成立且可溯源**（但**不是最新值**，见 §5-D2） | `lazy-proxy.log` 5 行命中，末条 `557: 2026-10-14T07:46:44.031Z … TOOLS 87 个 / 共 104594B (~26149 tok)`；`团队分工.md:219` 同数字 |
| 12 | 纪律①（deny 未知名 / `deny: []` 均拒绝启动） | **成立**（转述） | `团队分工.md` L110/L117/L118：`deny` 里有不认识的名字 ⇒ **拒绝启动整个任务**；`deny: []` ⇒ **也拒绝启动**（原话 `empty tool restrictions are ambiguous`）；来源 `lib/service.js` 的 `sanitizeToolNames()` |
| 13 | frontmatter 硬规矩 | **成立**（转述） | `团队分工.md` L88-91：`name` 必填＝文件名；`deep` 非负整数；`thinking` `off/low/medium/high/max`（大小写敏感）；`background` 严格 `true/false`；`maxRounds` 正整数；未知键静默忽略 |
| 14 | 旧资产零改动可判 | **成立**，当前基线干净 | `node _tmp/verify-manifest.mjs` → `MANIFEST_ENTRIES=420`／`MANIFEST_SUM_BYTES=4832549`／`MANIFEST_MISSING=0`／`MANIFEST_DIFFS=0`，exit 0 |
| 15 | 机器段幂等工具可用 | **成立** | `node team/tools/ledger-index.mjs --check` → `STAT ledgerHeadings=501 rows=501 noStatus=3 … T=331 …`／`BLOCK lines=554 chars=40752`／`CHECK only（未写盘）；写盘后段内容不变（已幂等）`，exit 0 |

**未核实 / 无法核实（本规划不得当成已读）**：`app/**` 内容、`spec-ui.md` §3 冻结文本逐字范围（只读判据：该节在 `team/spec-ui.md`，本轮无人写它）、`%TEMP%` 下的历史登记材料。

**基线指纹（规划时取数，供比对；改动后必然变化）**：`theory-ledger.md sha256_16=f968eed9919a2f2b`；`write-log.md sha256_16=30b7e071b381dc88`；`INDEX.md sha256_16=f2f88b14ce81efd1`。

---

## 2 · 任务 DAG（单一串行链，无并行分支）

```
docs-a ──► docs-b ──► ledger ──► verify
```

- **依赖是真实的，不是形式上的**：`docs-b` 必须在 `docs-a` 之后（同一文件末尾锚定追加，且要报全文指纹）；`ledger` 必须在 `docs-b` 之后（要登记 `plugin-ops.md` 的**最终**字节/行数/指纹）；`verify` 必须在 `ledger` 之后（要拿台账写的读数与盘上比对）。
- **并行化被判为不安全**：`docs-a`／`docs-b` 写同一文件 `team/dsh/plugin-ops.md`；`docs-a`／`docs-b`／`ledger` 三者都会追加 `team/write-log.md`（该文件是**单一写者制**，`团队分工.md` 与本库 `write-log` 口径均为「读盘→写入→回读」三步）。若拆到不同 run 并行，会造成写日志串号与追加覆盖。故**本计划不拆 run，四单同一条链**。
- 提案没有并列的并行工作流可合并（原提案即为四单串行），此点无需调整。

---

## 3 · 逐任务计划（写域 / 步骤 / 验收）

### task-docs-a · 写前三节（archivist）

- **写域（唯一）**：`team/dsh/plugin-ops.md`（**新建**）、`team/write-log.md`（**仅一次末尾追加 B-379**）
- **禁止写**：除上列两项外的一切路径；尤其 `team/theory-ledger.md`、`team/INDEX.md`（属 ledger 单）
- **硬上限**：`team/dsh/plugin-ops.md` ≤ **6,144 B**；write-log 新行 ≤ **1,500 B**
- **步骤**
  1. `Test-Path team/dsh` 确认为真、条目数 0（已核，执行时复读一次）
  2. 写 `team/dsh/plugin-ops.md`，只含前三节（元信息／事实来源与置信度／三套 agent 机制）
  3. **落盘日期写实测值**：先 `Get-Date -Format "yyyy-MM-dd"`，把该值写进去（见 §5-D1）
  4. `Get-Content team/write-log.md -Tail 3` 现算下号（期望 `B-379`）→ 末尾追加一行 → `-Tail 2` 回读确认
  5. 回读 `plugin-ops.md` 全文，报 `sha256 前 16 位／行数／字节`
- **验收（可机械判）**
  - A1 `Test-Path team/dsh/plugin-ops.md` 为真，且 `Length -le 6144`
  - A2 文件含且仅含 3 个二级标题（`Select-String -Pattern '^## '` 计数 == 3）
  - A3 文件含 `团队构造 · 文档未载` 字样 ≥1 次（状态行）
  - A4 write-log 末行为 `B-379`，且该行含 `plugin-ops`
  - A5 报出的 sha256 前 16 位／行数／字节与复算一致

### task-docs-b · 追加后四节（archivist）

- **写域（唯一）**：`team/dsh/plugin-ops.md`（**仅末尾追加**）、`team/write-log.md`（**仅一次末尾追加 B-380**）
- **硬上限**：本次**新增**内容 ≤ **8,192 B**（判据：追加后 `(Get-Item).Length − 追加前 Length ≤ 8192`）；write-log 新行 ≤ 1,500 B
- **步骤**
  1. 读 `Length`/`sha256_16`/行数作为**改前读数**
  2. `Get-Content -Tail 3` 现算 write-log 下号（期望 `B-380`）
  3. 以 `Edit`（old_string 取文件**最后 2-3 行**作锚点）追加后四节；**不得重写前三节**
  4. 回读全文，报改后 `sha256 前 16 位／行数／字节` 与**新增字节数**
- **验收**
  - B1 改前 sha256_16 与 A5 报的一致（证明没被重写）
  - B2 追加后二级标题数 == **7**
  - B3 新增字节 ≤ 8192 且 ≥ 1024（下限防「只写标题的空壳」）
  - B4 前四节（前三节）逐字节未变：`(Get-Content -TotalCount <A5 行数>) -join` 的 sha256_16 与 A5 的**前 N 行指纹**一致
  - B5 write-log 末行为 `B-380`
  - B6 档位表下面有「两份档位表不一致时以盘上文件为准」一句（`Select-String '以盘上文件为准'` ≥1）
  - B7 纪律第 ⑦ 条含「max-tokens／输出上限」字样（防漏写本轮实测教训）

### task-ledger · 登记（archivist）

- **写域（唯一）**：`team/theory-ledger.md`（末尾追加 T-335）、`team/INDEX.md`（§1 表格**插入一行**）、`team/write-log.md`（末尾追加 B-381）、`team/INDEX.md` 的 `<!-- LEDGER-INDEX:BEGIN/END -->` 之间（由脚本写）
- **硬上限**：T-335 条目 ≤ **4,096 B**；INDEX 新行**单行**；write-log 新行 ≤ 1,500 B
- **步骤**
  1. `-Tail 5` 读 write-log 现算下号（期望 `B-381`）
  2. 末尾追加 `## T-335 …`，含五要素：产出件路径／改后 sha256 前 16 位＋行数＋字节／「新增，无改前」／事件与影响链／`审批状态：已登记`
     - 五要素形状照 **T-334**（`5645:` 起）的 `## 标题 + ① ② ③…` 逐条式，不发明新格式
  3. `INDEX.md` §1：在 **L99 与空行 L100 之间**用 `Edit` 插入一行（锚点 = L99 全行，含其中 `~~…~~` 删除线段），5 列齐全
  4. 机器段：`node team/tools/ledger-index.mjs --check` → 记读数 → 去掉 `--check` 写盘 → 再 `--check` 记读数；两次读数写进 write-log 行
  5. 回报三文件改后 `sha256 前 16 位／行数／字节`；声明未碰旧资产
- **验收**
  - C1 `Select-String '^## T-335'` 命中 1 行，且该条含 `审批状态` 行
  - C2 `Select-String 'plugin-ops' team/INDEX.md` 命中 ≥1 行；该行 `^|` 起、列分隔 `|` 计数 == 6（5 列 + 首尾）
  - C3 `node team/tools/ledger-index.mjs --check` → `rows` 数值 == 台账 `^## ` 标题数，且 `ledgerHeadings` == `rows`
  - C4 第二次 `--check` 的 `STAT` 行与第一次**逐字符相同**（幂等）
  - C5 write-log 末行为 `B-381`，且该行含两次 `--check` 读数
  - C6 `node _tmp/verify-manifest.mjs` 仍 `MANIFEST_DIFFS=0`（ledger 不写旧资产）

### task-verify · 独立核验（verifier）

- **写域**：**无**（只读）。报告**不写进 `team/**`**，落在 `app/reports/` 或任务回报
- **约束**：不采信被核对方自述；核不到写「无法判定」；三态齐全
- **七项核验 + 两条负控制**（编号与提案一致）
  1. 规范件在盘且与 T-335 读数一致 —— 自己复算 `sha256 前 16 位／行数／字节`
  2. 七节齐 —— 逐节给命中**行号**
  3. 档位事实 —— 读 `duty-table.json` 逐角色比 `provider/model/reasoningEffort`；读 `C:\Users\lenovo\.dsh\agents\reviewer.md`、`vision.md` 比模型
  4. 旧资产零改动 —— `node _tmp/verify-manifest.mjs`，期望 `MANIFEST_DIFFS=0`，贴原样读数行
  5. 机器段幂等 —— `node team/tools/ledger-index.mjs --check` 原样 `STAT`／`BLOCK` 行
  6. 台账 T-335 五要素齐 + INDEX 有 `plugin-ops` 行
  7. **负控制（必须真报错，否则该项判「无效」）**
     - ① 不存在的路径（`team/dsh/plugin-ops-NOPE.md`）→ 检查脚本必须报「不存在」
     - ② 行数门槛抬到 `100000` → 必须报「不通过」
     - 两条贴命中原样行
- **验收**：每项给出三态＋证据（文件、行号、原样命令输出行、指纹）＋一句「是否可采信」；负控制两条均有「真报错」的原样行

---

## 4 · 全链门禁（谁都不许破）

| 规矩 | 判据（可机械跑） |
|---|---|
| 旧资产一个字节不许改 | 任一步写盘前后跑 `node _tmp/verify-manifest.mjs`，`MANIFEST_DIFFS=0`、`MANIFEST_MISSING=0` |
| 不碰 `app/**` | 除 `verify` 的报告可落 `app/reports/` 外，全链无 `app/**` 写入 |
| 不碰 `team/spec-ui.md` §3 冻结文本 | 全链写域含 `team/spec-ui.md` = 否；`ledger` 跑 `Get-FileHash team/spec-ui.md` 前后各一次，须相同 |
| 大账只追加 / 行尾锚定 | `theory-ledger.md`、`write-log.md` 用末尾锚点 `Edit` 追加；`INDEX.md` 用单行插入 `Edit`，**禁止整份重写** |
| 禁整份读 >32K | 四个执行体只允许 `--last N`／`Select-String`／offset-limit；`verify` 读 `asset-manifest.md` 须逐行流式，不得把 60KB 全文灌进上下文 |
| 三态 / 指纹 / 回报格式 | 结论只用 通过／不通过／无法判定；读数带 sha256 前 16 位；回报每项 ≤3 行 |
| 团队自造须标注 | `plugin-ops.md` 中凡文档未载的内容一律带 `团队构造 · 文档未载` |

---

## 5 · 相对提案的偏差（必须改的 9 处）

**D1 · 落盘日期（事实冲突，口径不确定 ⇒ 按盘上时钟写，并把冲突记进 write-log）**
提案要求元信息写 `落盘日期 2026-10-15`；本机 `Get-Date` 实测 **2026-10-14 16:45:40 +08:00**。本库既有口径是「时钟：`date` 实测」（见 write-log B-378 行首）。**改法**：写 `Get-Date` 的实测值，并在同一行注明「提案原文写 2026-10-15，与盘上时钟不符，按盘上时钟记」——**不复述为已核实事实**。若 Lead 坚持写 10-15，须由 Lead 明示，档案官不得自行改。

**D2 · 87 工具 / 104,594 B 的时点（读数会变）**
该数字**可溯源**：`lazy-proxy.log:557`（`2026-10-14T07:46:44.031Z`）与 `团队分工.md:219` 一致；但**同日更晚**的日志（`:585`／`:597`／`:607`）已是 `77 个 / 共 91893B`。**改法**：条文写成「**取数时点 2026-10-14T07:46Z 实测 87 个 / 104,594 B（≈26,149 tok）；同日 08:00Z 再测为 77 个 / 91,893 B，说明该数随启用工具集变化，用时现测**」。只写 87 会立刻过期，违反 `INDEX.md` §3 的既存教训（「不写会变的数值」）。

**D3 · `team/write-log.md` 的追加方式（最危险的歧义）**
该文件 668,163 B／580 行，若被理解成「整篇重写」＝一次性 33 万 token，必然重演上轮掐断。**改法**：四单里凡写 write-log **只用末尾锚点 `Edit` 追加一行**，并在各单任务书里显式写死；`INDEX.md`（127,859 B）同理，**只插一行**。

**D4 · 第二段「不得超 8KB」的判据歧义**
提案原文「本次新增内容不得超 8KB」既可读成「文件总长 ≤8KB」也可读成「增量 ≤8KB」。**改法**：判据写死为**增量**：`追加后 Length − 追加前 Length ≤ 8192`（验收 B3），并另设 ≥1024 的下限。

**D5 · 每单都要给「自己那步」的写入上限**
提案只给两段正文上限，没给日记行与台账条目上限。**改法**：write-log 新行 ≤1,500 B、T-335 ≤4,096 B（§3 各单硬上限）。理由是 write-log 现有行普遍冗长（单行 200+ 字），三行不留神就是 1 万 token。

**D6 · INDEX §1 的列结构（提案只给三项，表要五列）**
`INDEX.md` §1 表头实测 = `| 文件 | 它是什么 | 权威性 | 最后更新依据 | 过期风险 |`（L15）。**改法**：新行按五列写，权威性/过期风险二列**照邻近行取值**（可参照 `theory-ledger.md` 行的「正典／低」），只行尾锚定插入。插入锚点 = **L99**（§1 数据行末行，其后 L100 为真空白行、L103 为 `## 2`），已核对。

**D7 · 台账 T-335 的格式与 `approval` 字段**
`ledger-index.mjs` 机械抽 `## ` 标题与各条「审批状态/状态」行，且 `--check` 现报 `noStatus=3`（已有 3 条无状态行）。**改法**：T-335 必须**自带** `审批状态：已登记` 行（否则 `noStatus` 从 3 升到 4，属可检出的回归）；`--check` 的 `rows` 必须从 501 → **502**，`ledgerHeadings` 同步。**台账写完前不得跑写盘版**（先 `--check` 记数）。

**D8 · 第七项「精确到可复现」**
提案只说「逐节给命中行号」。**改法**：核验脚本必须硬编码两件事——每节的判据正则、以及行数门槛（正常门槛 = B2 的实测行数；负控制改 `100000`）。否则「负控制②」无从构造，第 7 项会变成无效项。

**D9 · 铁律⑥的表述**
提案写「不碰 `team/spec-ui.md` §3 冻结文本」（§3 属**章节号**，不是行号；文件 32,214 B）。同时提案写「不碰 app/**」，却在 `verify` 里把报告落点留空。**改法**：⑥写成「全链写域不含 `team/spec-ui.md`；`ledger` 单前后各取一次 `Get-FileHash team/spec-ui.md` 比对须相同」；`verify` 报告落 `app/reports/`（**只新增报告文件，不改既有产物**）——若该目录不存在，则只回交文本，不落盘。

---

## 6 · 风险与现状限制

| 风险 | 判据/触发 | 处置 |
|---|---|---|
| **掐断复发**（上轮失败根因） | 单次产出 > 上限；`plugin-ops.md` 一次写 7 节 | 已拆两段并给 6KB/8KB 硬上限；ledger 单再拆 5 步、台账条目 ≤4KB |
| **`team/dsh/` 目录竞态** | 若与其它并行 run 同写此目录 | 现状该目录 0 项；本链全程串行；发现非空即停并报 Lead（`团队分工.md` 第 20/25 条同口径） |
| **`INDEX.md` 被误整篇重写** | 文件 127,859 B；`Edit` 失败退回 `write` 即毁库 | 任务书写死「只插一行」；ledger 回报须含改后 sha256/行数/字节，行数增量须 == 1 |
| **写日志串号** | 三单各追加一行，若某单先写盘再报号 | 每单开工**先读末 3 行现算**下号（-379/-380/-381），写完 `-Tail 2` 回读 |
| **机器段回归** | `noStatus` 3→4、`rows` 501→502 不符 | ledger 与 verify 双向核 `STAT` 行；第二次 `--check` 须与第一次逐字符相同 |
| **外部路径权限** | 本会话为 workspace-write，审批关闭 | 写域全部在工作区内（`team/**`、`app/reports/`）；外部路径（`C:\Users\lenovo\.dsh\**`、`E:\local-ai\**`）**只读**，只读已被本轮实测可用 |
| **提案外的历史账实不符** | `INDEX.md` §1 只收 `team/` 顶层文件，`team/dsh/` 是子目录 | 新增行按 `team/dsh/plugin-ops.md` 全相对路径写；此属**索引口径的一次扩展**，须在 T-335 的「事件与影响链」里写明（团队构造 · 文档未载） |

**本规划未决、需 Lead 裁定的两处**（架构只上报，不代裁）：
1. **D1 日期**：写实测 `2026-10-14`，还是照提案原文写 `2026-10-15`？两者必得分叉，档案官不得自决。
2. **INDEX §1 是否纳入子目录文件**：`team/INDEX.md` §1 现行口径是「`team/` 下全部文件」，历史上似无子目录行（L95 有一条含 `team/` 子路径的自检清单引用，非 §1 数据行）。要么新行写全路径并接受口径扩展，要么由 Lead 指定另一处登记。

---

## 7 · 交付与证据（本单）

- 本文件 `PLAN-run-mv7v5hxh-1o2e.md` = 本单唯一产出，位于工作区根
- 不写任何 `team/**`、不写任何 `app/**`、不碰旧资产（规划期只跑只读命令；`_tmp/*.mjs` 与 `team/tools/ledger-index.mjs --check` 均只读）
- 规划期实测命令：`Get-Date`、`Get-ChildItem`、`node _tmp/ctx-probe.mjs --big`、`node _tmp/verify-manifest.mjs`、`node team/tools/ledger-index.mjs --check`、`Select-String`（INDEX/台账/write-log/外部转述）、`Get-FileHash`
- 三态声明：提案**可执行**（通过，附 9 处必改偏差）；两处口径冲突 **无法判定**，上报 Lead
