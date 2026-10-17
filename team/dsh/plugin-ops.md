# DSH 插件操作规范

## 1 · 元信息

- 标题：DSH 插件操作规范（蓝安安角色系统工程 · `team/dsh/`）
- 状态：**团队构造 · 文档未载**（DSH 官方文档无此件，由本团队按实测与转述整理）
- 落盘日期：2026-10-15
- 撰写会话：`session-ea013003-56ab-49a2-8506-d2102608915f`
- 本件分两段写：**此处为第 1–3 节**；后四节见 `task-docs-b`（同目录继写）。
- 边界：旧资产只读，本件不搬其正文；不覆盖 `app/**`，不碰 `team/spec-ui.md` §3 冻结文本。
- 凡团队自造、官方文档未载者，一律标「团队构造 · 文档未载」。

## 2 · 事实来源与置信度

全文只用两级标注：

- **实测**：写者当场跑的命令或读的文件，给出路径／命令与读数（含指纹）。可复核。
- **转述**：出自 `C:\Users\lenovo\.dsh\dsh-admin\团队分工.md`、`team/NEXT-LEAD-PROMPT.md` §7 的既有记载；本件不重跑，只作口径引用。

### 2.1 已核实读数（实测）

| 项 | 读数 |
|---|---|
| `team/dsh/` 条目数 | 0（本件写入前，命令 `Get-ChildItem team\dsh`） |
| `~\.dsh\storages\swarm\duty-table.json` | 13,003 B／sha256 `33e41b8bb5ad5db9…`／`roles` 计 **9** |
| 9 个角色 id | architect / dev-core / verifier / archivist / expert / integrator / wordsmith / builder / reviewer |
| `~\.dsh\agents\*.md` | **7** 张卡：auditor / builder / reviewer / runner / scribe / vision / wordsmith |
| `~\.dsh\profiles\desktop\cordis.patch.yml` | 18,289 B／sha256 `1b279253a80e8f56…`；agent-team、tool-agent-team、ui-agent-team 三处 **`disabled: true`** |
| `team/write-log.md` | 668,163 B／664 行／末号 `B-378` |

### 2.2 转述与实测不符处（照实记，不作裁定）

- `团队分工.md` §1 分层表与 §4 对照表都写「**7 个角色**」，而同一文件 §6.1 写「swarm **9 个角色**」。
- 本件以盘上实数为准：**9**。该不一致仅记数，解释权在所有者。

## 3 · 三套 agent 机制

三套**并存、互不相通**，角色名还有重叠（如 builder / reviewer / wordsmith 两边都有），最容易看错。

### 3.1 swarm 编排器（在役）

- 谁定义角色：职责表 `duty-table.json`（默认路径 `C:\Users\lenovo\.dsh\storages\swarm\duty-table.json`），**9 个角色**（实测）。
- 怎么派：会话里说「派一个 swarm…」或 `/swarm …`，由 `swarm_dispatch` 建并行任务 DAG。
- 界面上在哪改：**Swarm 标签 → Roster**，或 **设置 → AI Swarm**（转述）。
- 生效条件：**Roster UI 改即时生效**；**手改 JSON 必须重启宿主**（转述）。
- 单角色可配：模型（provider 下拉）、fallback 链、effort 阶梯、并发上限、per-role 工具过滤、persona（转述）。

### 3.2 子代理注册表（在役）

- 谁定义角色：`C:\Users\lenovo\.dsh\agents\*.md`，**7 张卡**（实测）。frontmatter 硬规矩：`name` 必填且＝文件名；`deep` 非负整数；`thinking` 取值大小写敏感；未知键静默忽略（转述）。
- 怎么派：`use_agent(agent="<名字>", prompt="<自包含>")`；后台常驻加 `background: true`，可用 `ask_agent` 追问；中断的 run 再次 `use_agent` 会自动续跑，`fresh: true` 强制重开（转述）。
- 界面上在哪改：**不在任何卡片区**，靠 `use_agent` 名册（转述）。
- 生效条件：改 `.md` 正文即时生效；**新增卡要重启 DSH** 才进名册（转述）。
- 并发／深度：由官方 `dsh-subagent` 服务托管（`maxActiveSubagents` 默认 8、`maxDepth` 默认 1）（转述）。

### 3.3 官方 Agent Teams（已停用）

- 状态：**已停用、不卸载**；三件套 `agent-team`／`tool-agent-team`／`ui-agent-team` 全部以 `disabled: true` 覆盖（实测）。
- 时点与理由（转述）：2026-10-13 所有者判「局限太大」；与子代理注册表、swarm 功能重叠。
- 怎么恢复（转述）：删掉那三条 disabled 覆盖，再重启宿主。
- 界面：停用后无可用入口；改的是配置文件 `C:\Users\lenovo\.dsh\profiles\desktop\cordis.patch.yml`。

## 4 · 角色档位现状表（2026-10-15 读盘）

### 4.1 swarm 职责表 9 角色（实测）

来源：`C:\Users\lenovo\.dsh\storages\swarm\duty-table.json`，本次读盘 **13,004 B**／sha256 前 16 位 `D6CCE39AE8F87754`（与 §2.1 记的 13,003 B／`33e41b8b…` 不同，照实并列，不作裁定）。下表逐角色取自该文件 `roles` 段。

| 角色 | provider | model | 推理档 | maxTokens |
|---|---|---|---|---|
| architect | deepseek-official | deepseek-flash | high | 8000 |
| dev-core | deepseek-official | deepseek-flash | low | 16000 |
| verifier | deepseek-official | deepseek-flash | high | 9216 |
| archivist | deepseek-official | deepseek-flash | low | 12288 |
| expert | deepseek-official | deepseek-flash | high | 9216 |
| integrator | deepseek-official | deepseek-flash | high | 8000 |
| builder | deepseek-official | deepseek-flash | high | 16000 |
| reviewer | deepseek-official | deepseek-flash | high | 9216 |
| wordsmith | local-dsh | E:\local-ai\models\Qwen3-8B-Q4_K_M.gguf | 无该键（本机模型不写推理档） | 4096 |

9 个角色**各带 10 项 `toolFilter.deny`**，九份数组逐字相同（实测 `denyCount=10`／`allNineSameDeny=True`）：`notify_wechat`、`send_to_wechat`、`session_control`、`render_ui`、`validate_dsh_ui`、`swarm_dispatch`、`swarm_complete`、`swarm_interrupt`、`swarm_retry`、`swarm_wait`。

### 4.2 子代理 7 张卡（实测）

来源：`C:\Users\lenovo\.dsh\agents\*.md` 的 frontmatter，共 7 张。

| 卡 | model | thinking | background |
|---|---|---|---|
| auditor | deepseek-official/deepseek-flash | high | true |
| builder | deepseek-official/deepseek-flash | high | 未写 |
| reviewer | deepseek-official/deepseek-v4-pro | high | 未写 |
| runner | deepseek-official/deepseek-flash | low | true |
| scribe | deepseek-official/deepseek-flash | medium | true |
| vision | local-dsh/E:\local-ai\models\Qwen2.5-VL-3B-Instruct-Q4_K_M.gguf | 未写 | 未写 |
| wordsmith | local-dsh/E:\local-ai\models\Qwen3-8B-Q4_K_M.gguf | 未写 | true |

**两份档位表不一致时，以盘上文件为准**（本表只是读盘快照，不具裁定效力）。另注意 §4.1 的 `reviewer` 角色＝flash、§4.2 的 `reviewer` 卡＝v4-pro：同名不同源，不要混读。

## 5 · 派发操作

- **`use_agent`（子代理）**：按卡名派一张卡、一次一个任务。`prompt` **必须自包含** —— 子代理看不到派发它的会话上下文，缺什么就在 prompt 里给全。
- **`swarm_dispatch`（编排器）**：按 `duty-table.json` 的 9 角色建立 **一个 run 一个 DAG**，可带依赖（blockedBy）与写域划分；DAG 内任务彼此独立、可并行。
- 两者**不互通**：即便名字一样（builder／reviewer／wordsmith 两边都有），也是两套注册表、两套档位（见 §3）。
- **后台常驻**：`auditor`／`runner`／`scribe`／`wordsmith` 四张卡的 frontmatter 带 `background: true`（实测，见 §4.2），即支持 `background: true` 派发；派完用 `ask_agent` 追问，不必阻塞等待。
- **先规划**：派发时加 `architectReview` 会把提案先做成 `PLAN.md`（转述：`团队分工.md` §8 演示参数写了 `architectReview: false`；旁证：本轮 architect 任务产出 `PLAN-run-mv7v5hxh-1o2e.md`，实测 19,908 B／sha256 前 16 位 `DFD477B98C897EF3`）。

## 6 · 路由与回退

- 本机代理 `E:\local-ai\dsh-llm-lazy.mjs`（实测 29,544 B／608 行／sha256 前 16 位 `44C11FCAB12F4D10`）**按请求里的 model id 切模型**：DSH 发给它什么 model id，它就查哪一张表（源码注释原话：为什么用文件名做键 —— DSH 发给本代理的 model id 就是 patch 里配的那个字符串）。
- `E:\local-ai\lazy-config.json`（实测 494 B／sha256 前 16 位 `F29239DFD455789C`）：`stripTools: true` ⇒ 转发前摘掉 tools，**本地模型无工具、产出只能是文本**；要落盘须由有工具的代理代劳。
- 上下文窗口（实测，配置两处一致）：`Qwen3-8B-Q4_K_M.gguf`＝**16384**、`Qwen2.5-7B-Instruct-Q5_K_M.gguf`＝**32768**；文件级默认 `contextWindow`＝32768，须与 patch 中同项一致。
- `Qwen3-8B` 那档另带 `disableThinking: true`（实测）。
- **回退与喂料纪律**：本地模型**不给它看原件**，只喂预先消化好的材料 —— 它没有工具，翻不了文件，喂原件只烧上下文、换不来核验。

## 7 · 纪律与坑（触发 → 后果）

1. `toolFilter.deny` 里出现**不认识的名字** → **整个任务拒绝启动**（不是忽略、不是降级）；`deny: []`（**空数组**）**同样拒绝启动**（原话 `empty tool restrictions are ambiguous`）。`allow` 里有假名字才是降级（丢该项＋警告）。来源：`团队分工.md`「教训一」（转述，其中含实测事件行）。
2. 每次请求都付**工具 schema 固定开销** → 实测 87 个工具／104,594 B／约 26,149 token（来源＝代理日志行 `E:\local-ai\logs\lazy-proxy.log` 第 332 行，原文 `TOOLS 87 个 / 共 104594B (~26149 tok)`）。触发＝任何一次派发；后果＝与简报无关的固定成本。
3. 本地模型任务挂 `reviewBy` → 被打回时提示里带任务报告的 JSON 信封，小模型**回显信封、不干活**（转述：`团队分工.md` §8.3；修法：不挂，或在简报里明写「不要输出 JSON」）。
4. 本地模型卡写 `thinking` → llama.cpp 直连**不支持推理档**，写了**派发直接失败**（转述：`团队分工.md` L105 记 wordsmith 原写 `thinking: low`，理由「本地模型不支持推理档，写了会让派发直接失败」；`team/NEXT-LEAD-PROMPT.md` §7 ④ 同载。实测旁证：`vision.md`／`wordsmith.md` 均无该键）。
5. **frontmatter 硬规矩**（写错＝**整文件丢弃**，不是降级）：`name` 必填且＝文件名；`deep` 非负整数；`thinking` 必须小写 `off/low/medium/high/max`（大小写敏感）；`background` 严格 `true`/`false`；`maxRounds` 正整数；**未知键静默忽略**（转述：`团队分工.md` L86–91）。
6. **本轮补记（团队构造 · 文档未载）**：单张单的要求写得太长 → 被**输出上限（max-tokens）**当场掐断，盘上产出为空。后果：大件必须拆段写，每段给硬字节上限、写完即回读。
