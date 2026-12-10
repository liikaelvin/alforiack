# 砍 26k 工具说明书：正规开关查明（只出方案，未执行任何改动）

- 任务 task-toolshed｜取数时点 **2026-10-14T20:13:58+0800**（下述读数同一时点）
- **本单未修改任何配置**：`cordis.yml`／`cordis.patch.yml`／`duty-table.json`／`app.asar` 全只读；产出仅本文件（写前不存在，故无 `.bak`）。
- 落库格式：出处按「URL 优先 → 无则书目 → 再无则自有」。全部来源为内部资产（工作区文档／本机实现／本机配置），**无外部 URL、无外部文献**；**实现检查包是唯一权威判据**。

## 读数指纹（sha256 前 16 ＋ 行数 ＋ 字节）

| 资产 | 字节 | 行 | sha256_16 |
|---|---|---|---|
| `~\.dsh\profiles\desktop\cordis.yml` | 50,170 | 1,427 | `971dde1ff8d3eddd` |
| `~\.dsh\profiles\desktop\cordis.patch.yml` | 18,289 | 307 | `1b279253a80e8f56` |
| `~\.dsh\storages\swarm\duty-table.json` | 13,004 | 237 | `d6cce39ae8f87754` |
| `~\.dsh\dsh-admin\团队分工.md` | 20,695 | 290 | `9ea5e77c827fae6a` |
| `E:\AI\resources\app.asar` | 121,348,951 | — | `983ca71114e6dfd3` |
| `…\dsh-swarm-orchestrator\lib\service.js` | 137,043 | — | `59323dd2d8037f43` |

---

## §1 · 检索面与结果

**1a 工作区 DSH 文档**（`dsh-docs/**` 12 份）：`packages.md:151,154`、`skill-d.md:12,14`、`practices.md:10,17`（**隐藏工具的标准手段就是 `ctx.tools.restrict()`**）。→ 确认机制存在，但**没有**「关掉 26k」的现成条目；`team/dsh/` 27 份资产中亦无（新件）。

**1b 实现检查包 `E:\AI\resources\app.asar`**：只读解析 asar 头（`fs.readSync`，未解包、未落盘、未改包），遍历 `dsh/node_modules/@deepseek-ai` 共 **2,117 个成员文件**（`.js/.cjs/.json/.md`，跳过 `.map` 与 >900 KB）。

| 检索词 | 结果 |
|---|---|
| `toolFilter`／`ToolFilter`／`tools.restrict` | **有**（`dsh-subagent`、`dsh-tool-subagent`、`dsh-session-format-v0-to-v1`、`dsh-tools`） |
| `DSH_TOOLS_MODE` | 4 处，均为呈现模式，非过滤 |
| `skipTools`／`disableTools`／`disabledTools`／`allowedTools`／`excludeTools`／`stripTools`／`toolsMode`／`filterTools`／`toolAllowlist`／`tool_filter` | **全部 0** |

**正样本对照**：`stripTools` 0 命中（它是**本机代理侧**自造键，见 `plugin-ops.md:110`），而 `toolFilter` 多命中——同批文件、同套方法，证明检索有效而非读空。

**1c 本机 profile**：`cordis.yml:401-404` `- id: tools / '@deepseek-ai/dsh-tools' / config: mode: !!js process.env.DSH_TOOLS_MODE` —— 部署级**呈现模式**（`native`｜`ptc`｜`both`），**不是**工具过滤。`cordis.yml:1080-1257` `preset-cordis` 的工具行 **20 条**（1096–1254；`tool-subagent` 1190、`tool-subagent-fork` 1197）；`1000` `preset-minimal`、`1375` `preset-local-chat` 是**只挂 persona、零工具的现成范例**。`cordis.patch.yml` **无**任何工具集字段。

**1d 面外新命中（本单自有）**：`duty-table.json` 9 个角色**每份都带 `toolFilter`**，取值 `{"deny":[10 项]}`，九份逐字相同；`dsh-swarm-orchestrator/lib/types/domain/types.d.ts:21-25` 原话「**Optional tool restriction applied to this role's task agents (J1; spawn provider toolFilter capability)**」；`lib/service.js:2105-2107,2289-2291,2340` 把 `toolFilter` 传进子 agent 创建。

---

## §2 · 三态结论＋原样证据

> **结论：有正规开关。** 不是「只能靠插件」，不是「确无」。且**开关已接好、正在用**，只是当前只挂 10 条 `deny`，没削掉 104,594 B 的大头。

### 2.1 开关 A（推荐）· `toolFilter` 声明式字段，形态 `{allow?, deny?}`，至少给一个

| 落点 | 位置 | 现状 |
|---|---|---|
| A1 swarm 角色 | `duty-table.json` `roles.*.toolFilter`，行 **15／41／66／92／117／142／166／191／216** | `deny` 10 项 |
| A2 子代理工具行 | `cordis.yml:1190-1196`(`subagent`)、`1197-1202`(`subagent_fork`) 的 `config.toolFilter` | **未设** |

原样证据：
- `dsh-tool-subagent/README.zh.md` 字段表：``| `toolFilter` | — | 每个子 agent 独立的全局工具限制；要求提供方具备 `toolFilter` 能力 |``
- `dsh-subagent/lib/index.js:522`：`if (composition.toolFilter !== void 0) childCtx.tools.restrict(composition.toolFilter);`
- 同文件 `1352-1362` `parseToolFilter`：`` "…toolFilter must declare allow and/or deny" ``，键集仅 `allow`／`deny`。
- `dsh-tools/README.zh.md`：**「模型会看到每个获准工具声明的名称、描述与参数 schema；按 agent 设置的限制可缩小该可见集合。」** ← 省 token 的**唯一文档依据**。
- `dsh-docs/practices.md:17`：**「Hiding tools from one agent is `ctx.tools.restrict()` on that agent's context; it keeps schema presentation, lookup, and execution aligned.」**
- 提供方能力（决定挂载会不会失败）：`dsh-subagent-spawn-in-process/lib/index.js:27` `toolFilter: true`；`dsh-subagent-fork-in-process/lib/index.js:41` `toolFilter: true` —— **现役两个后端都在册**（`cordis.yml:1193` spawn、`1200` fork）。

- **生效条件（文档载）**：`restrict` 在**子 agent 创建时**施加、dispose 时解除 ⇒ 对**已存在**的子代理无效，须新起。`duty-table.json` 手改后需**重启宿主**（`plugin-ops.md:45`，**转述**）。
- **预计省多少（推断｜团队构造 · 文档未载）**：87 工具／104,594 B ⇒ 均值 **1,202 B/工具**。`allow` 收到约 15 个 ⇒ 每请求省 ≈72×1,202 B ≈ **86.5 KB ≈ 21.6k token**。现状 `deny` 10 项里最大一项已是 `swarm_dispatch` 4,094 B（`团队分工.md:221` 开销前六），其余多为小工具 ⇒ 现状只削几 KB，**大头仍在每轮支付**。
- **落点**：`团队分工.md` §6.5「要砍就得找会话级关工具的正规手段」改为指向本件并写明 `toolFilter`；§7 表行「26k 工具固定开销怎么砍」由「仅量出数字，正规手段待查」改为「已查明，见本件」（**待所有者批后由书记改，本件只作依据**）；`plugin-ops.md` §3.1 第 46 行「per-role 工具过滤」补 `allow/deny` 语义与行号；`state-snapshot` 记待办。

### 2.2 开关 B · preset 的 `plugins:` 列表 = 会话自身的工具集

原样证据：`dsh-agent-preset/README.zh.md` 概述**「声明会提前加载，修改只影响之后创建的 Agent」**；`cordis.patch.yml:70-78` 团队自述**「一个 preset 的 `plugins:` 列表就是该 agent 拿到的全部」**；`dsh-docs/skill-d.md:14` 字段表。
**省多少**：工具行删到 0 ⇒ 省满 **104,594 B ≈ 26,149 token**，代价是能力同删。**落点**：`团队分工.md` §6.5 记一行「会话自身的唯一正规杠杆」。本件不改 `preset-cordis`。

### 2.3 开关 C · `mode: ptc`（半效，不建议当主方案）

`@deepseek-ai/dsh-agent-tool-presentation`（preset 级，`config.mode` 必填）或 `@deepseek-ai/dsh-tools`（部署级，`cordis.yml:403-404`）。
原样证据：`dsh-tools/lib/index.js:1765-1770`：**「Under `mode: 'ptc'` the native tool schemas are omitted from the request, so this generated SDK is the model's ONLY source for each tool's argument names, required fields, types, descriptions, and canonical output shapes」**。
**局限（必须澄清）**：同句说明 SDK 仍承载 argument names／types／**descriptions** ⇒ **描述没消失，只换了形态**。省的是 JSON 信封开销，**不是** 26,149 token 的大头；未实测，**不得当承诺**。**落点**：`团队分工.md` §6.5 加一条「`ptc` 不是砍 26k 的答案」的否决记录。

### 2.4 排除项（记为「只能靠插件」）

`ctx.tools.restrict(filter)` 是官方 Service API（`dsh-tools/README.zh.md`「按 agent 限制工具」整节；`dsh-tool-cordis/lib/types/api-catalog.js:3214`），但**必须拿到作用域上下文**——`dsh-tools/lib/index.js:2897` 原文 `` "tools.restrict() requires a scoped context (agent.ctx): a context-global restriction would mask every agent …" `` ⇒ **无法用 profile YAML 表达**。因 A／B 已覆盖同一目标，**降级为「需要时再写本地插件」**，本单不建议。

### 2.5 两条分栏：证据等级 ／ 与既有结论的关系

| # | 条目 | 证据等级 | 与既有结论的关系 |
|---|---|---|---|
| 1 | 87 工具／104,594 B ≈ 26,149 token，每轮都付 | 文档载（`团队分工.md:219`，核对逐字一致） | **采纳**（原样引用，未复测） |
| 2 | `toolFilter{allow,deny}` 是官方声明式字段，两个现役后端都声明能力 | 本机实现载（README＋源码＋类型声明＋能力位，四处互证） | **升华**（理由见下） |
| 3 | `ptc` 不是砍 26k 的解 | 本机实现载（`index.js:1765-1770` 原句） | **纠错**（纠正「换个 mode 就砍掉 26k」的直觉） |
| 4 | preset `plugins` 列表即会话工具集 | 文档载（本机 README）＋团队自述 | **采纳**（补行号落点） |
| 5 | duty-table 9 角色已有 `toolFilter`，但只 deny 10 项 | 自有（本单首次读盘实测） | **自有** |

**升华理由（第 2 条）**：既有结论只到「正规手段待查（已立卡）」（`团队分工.md:241`），是**待办占位**。本单把它改造成**可执行结论**——不是新发现开关，而是补上（i）字段名与取值形态、（ii）两个精确落点与行号、（iii）提供方能力已具备的**反面证据**（挂载不会失败）、（iv）以「`ctx.tools.schemas(scope)` 返回可见 schema」为因果链的省 token 依据。改的是**可执行度**，不是事实口径。
**未采信项**：`plugin-ops.md:46`「单角色可配…per-role 工具过滤」属**转述**；本单用 `duty-table.json` 实测＋`types.d.ts` 源码升为**实现载**，但「手改 JSON 须重启宿主」仍标**转述**未验。

---

## §3 · 可执行方案＋验证＋回退（**均未执行**）

### 方案 A0（首选，最小改动）· 改 `duty-table.json` 为 `allow` 白名单

- **文件**：`C:\Users\lenovo\.dsh\storages\swarm\duty-table.json`（13,004 B／237 行／`d6cce39ae8f87754`）
- **行**：9 处 `toolFilter` 块起始行 **15／41／66／92／117／142／166／191／216**（块内 `deny` 数组 5 行）
- **改前 → 改后**（以 `architect`，行 15 起为例）：

```jsonc
// 改前 (15-28)
"toolFilter": { "deny": ["notify_wechat","send_to_wechat","session_control","render_ui",
  "validate_dsh_ui","swarm_dispatch","swarm_complete","swarm_interrupt","swarm_retry","swarm_wait"] }
// 改后
"toolFilter": { "allow": ["read","write","edit","glob","grep","ops_bash","job_output",
  "job_list","job_kill","skill","todo_write","ask_user_question","present"] }
```

> 示例**不是建议值**；每角色取哪些须所有者定。取值必须是**本机已有的全局工具名**，否则 `dsh-tools/lib/index.js:2908` 抛 `` tools.restrict() names unknown global tool… ``（swarm 侧 `service.js:1041-1064` 的 J15 校验会先拦一道）。

- **为什么改这里**：9 张角色卡是本 run 及后续 swarm 子代理的请求主体；`deny` 10 项只削几 KB，`allow` 才削得动 104,594 B 的大头。
- **验证**（择一，**报告只回数字不贴正文**）：
  - **V-a（主）用量对比**：`cordis.patch.yml:14-18` 已设 `ui-chat.performanceUsage: detailed`。改前跑一次同样提示、记 input token；重启宿主、改后再跑同样提示比对。差值应≈被移除工具 schema 字节数／≈4 B/token。
  - **V-b（辅）可见集体积**：派一个**被 allow 到的**子代理，令其调 `cordis_inspect_query(platform="host", provider="Tool", method="listTools")`，**只回报工具条数与返回字节数**。⚠️ 该调用返回全量 schema，禁止把正文回帖到会话（铁律⑤）。
  - **V-c（仅本地路由）**：走 `local-dsh` 的请求可在 `E:\local-ai\dsh-llm-lazy.mjs` 的 `TOOLS` 日志行看字节数（104,594 B 的原始出处）；**云端 `deepseek-official` 不经该代理，V-c 不适用**。
  - **负控制**：故意在 `allow` 里写一个不存在的工具名，必须看到 J15 报错／失败；看不到即说明改动没生效。
- **生效条件**：**新建**子代理才带新限制；手改 JSON 后需**重启宿主**（转述）。
- **回退**：改前 `cp duty-table.json duty-table.json.bak-<ts>`；回退＝还原 `.bak`＋重启宿主；或改用 Roster UI 改回（UI 改动即时生效；与手改 JSON 二者择一）。

### 方案 A2 · 给 `@deepseek-ai/dsh-tool-subagent` 两行加 `toolFilter`（覆盖非 swarm 的 `use_agent` 路径）

- **文件**：`cordis.patch.yml`（18,289 B／307 行／`1b279253a80e8f56`），追加两条 **id 定向覆盖**：`id: tool-subagent`、`id: tool-subagent-fork`。
- **改前 → 改后**：

```yaml
- id: tool-subagent
  name: "@deepseek-ai/dsh-tool-subagent"
  config:                          # config 是整段替换：现役每个键都必须重述
    provider: spawn                # cordis.yml:1193
    toolName: subagent             # 1194
    modelSelectionSettings: true   # 1195
    backgroundMode: continuable    # 1196
    toolFilter:                    # ← 新增
      allow: ["read","write","edit","glob","grep","ops_bash","job_output","skill"]
```

- **必须重述的理由（文档载）**：`cordis.patch.yml:104-105` 团队自述**「patch 的 config 是『整段替换』而非合并，所以必须重述 bundle 里的键」**（ARGP 踩过的同一个坑）。
- **风险／未定项（未验证，改前必须先 dry check）**：`tool-subagent` 是**嵌在 `preset-cordis.plugins:` 里的子插件行**。`dsh-agent-preset/README.zh.md`「理解实现」说**「子插件可省略行 ID，由 Loader 分配」**，暗示子行可寻址；但 profile patch 能否**按 id 命中 preset 内嵌子行**，本单**未实测**。dry check：备份 → 加一条**无害**覆盖（重述现值）→ 重启 → `cordis_inspect_query(provider="Config", method="listConfigs")` 看该行 `status` 是否 `active`（本次实测两条均 `inactive`，因 preset 行需会话选择才激活）。**不通过即退回 A0。**
- **回退**：`.bak` 还原＋重启宿主。

### 方案 C · 若日后仍要压「会话自身」的 26k

在 `preset-cordis.plugins:` 增 `@deepseek-ai/dsh-agent-tool-presentation`（`mode` 必填；`ptc`/`both` 需已组装 `ctx.ptcRuntime`，本 profile `cordis.yml:331` 已挂 `ptc-runtime`、`1219` 已用 `workflow-ptc`，条件具备）。**先量再上**——见 §2.3 局限：描述会随 SDK 回来。

---

## §4 · 未做与未验

1. **未实测**任何 `toolFilter` 生效后的真实 token 节省；§2.1 的 21.6k 是**推断**。
2. **未验证** profile patch 能否按 id 命中 preset 内嵌子行（A2 的前置）。
3. **未确认**「只影响之后创建的 Agent」是否含「同一会话下一轮」。
4. **未读**包内 `docs/config-catalog.zh.md`——该路径在出货包中**不存在**（包内顶层仅 `dsh`／`node_modules`／`lib`／`package.json`／`renderer`；README 里的 `../../../docs/` 是 monorepo 相对路径）。故本件以**包内 README ＋ `lib/*.js` 源码**为准。
