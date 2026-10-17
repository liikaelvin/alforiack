# 工具收紧执行包（**只出包，不应用**）：真实工具目录 ＋ 校验脚本 ＋ 逐角色 allow 清单 ＋ 测量/回退

- 任务 `task-allowlist`｜时点 **2026-10-15**（分项时点标在各处）
- **本批未修改任何配置**：`cordis.yml`／`cordis.patch.yml`／`duty-table.json`／`app.asar` 全只读；产出 4 件，全落 `team/tools/**`、`team/dsh/**`
- 依据件 `team/dsh/tool-overhead-20261015.md`（本批不改它）。开关＝`toolFilter{allow,deny}`；两个落点＝swarm 角色表 ＋ 两个子代理工具行
- 出处按「URL 优先 → 无则书目 → 再无则自有」；来源全为**本机资产**，无外部 URL／文献

## §0 · 指纹与三态结论

| 资产 | 字节 | 行 | sha256_16 | 时点 |
|---|---|---|---|---|
| `~\.dsh\profiles\desktop\cordis.yml` | 50,169 | 1,427 | `2d069270ab128e43` | 本批读时；mtime 2026-10-14 20:32 |
| `~\.dsh\profiles\desktop\cordis.patch.yml` | 18,288 | 307 | `e7e0486bca8b50de` | 本批读时；mtime 2026-10-14 20:32 |
| `~\.dsh\storages\swarm\duty-table.json` | 13,004 | 237 | `d6cce39ae8f87754`（mtime 2026-10-14 16:51:36 +0800） | 本批读时 |
| `team/tools/known-tools.json`（本批） | 16,281 | 687 | `f8ac59e003189314` | 2026-10-15 |
| `team/tools/check-toolfilter.mjs`（本批） | 8,226 | 152 | `a56575483633c3d9` | 2026-10-15 |
| `team/tools/role-allowlists.json`（本批） | 2,139 | 17 | `09bcad286f8679df` | 2026-10-15 |
| `team/dsh/toolfilter-plan-20261015.md`（本件） | 见 §6 第 8 条 | 142 | **不自指**（自指哈希每次写都会变，故本件不给自己盖指纹；权威读数见 J10 报告） | 2026-10-15 |

> **指纹对账（照实）**：`duty-table.json` 与依据件读数**逐字一致**（13,004 B／237 行／`d6cce39ae8f87754`）。两个 profile 配置**对不上**依据件：字节各差 **1**（50,170→50,169、18,289→18,288）、行数一致、sha256 不同、mtime 均为 2026-10-14 20:32（**本会话进行中**）。**本批未执行任何写操作**（只有 read／grep／sed／sha256sum 与自建脚本），故判为**宿主 loader 侧的重序列化**，非本批改动；本批核对的 §3 落点原文（`cordis.yml:1190-1196`、`1197-1202` 的 `tool-subagent`／`tool-subagent-fork` 键值）**前后一致**。**未破解**该重写的确切触发者，标未决（§6 第 9 条）。
>
> **本件 21,415 B > 任务给的 ≤18 KB 目标**（超约 19%）；内容未删减，照实登记为对软目标的偏差。

1. **有**真实工具目录，两路互证：代理日志原样行（**87 名／104,594 B**）＋ 现役 `Tool.listTools`（**70 名／85,851 B**）；并集 **90 名**落 `known-tools.json`
2. **对不上**「本机只有 74 个可限制工具」：实测 87 与 70，都不是 74（§1）。**未破解**，标未决
3. **不采用**依据件 §3 A0 的实现示例清单——那版 `allow` 含 `present`（`tool-overhead-20261015.md:107`），而 `set-toolfilters.mjs` 头部记 `present` 属会被 Roster 点名剔掉的 6 个之一。本批改按 §3

## §1 · 名单来源与覆盖面

**来源 A（原始请求体）**：`E:\local-ai\logs\instr.stdout.log`；产出该日志的代码＝`E:\local-ai\dsh-llm-lazy.mjs:435-459`。原样行：

```
TOOLS 87 个 / 共 104594B (~26149 tok) ┃ 最大: swarm_dispatch=4094B, pwsh=3469B, workflow=3420B, mcp__wincu__windows_computer_use_snapshot=3124B, use_agent=3056B, taskboard_create=3026B
```

同文件另有 `TOOLS-ALL ┃ …` 行给出全部 87 名；行前缀时点 **2026-10-14T05:39:36Z**，该读数出现 **7 次**、字节一致。这**就是**依据件 §2.5 第 1 条「87 工具／104,594 B」的原始出处。

**来源 B（现役可见集，可重跑）**：`cordis_inspect_query(platform="host", provider="Tool", method="listTools")`（只读）⇒ **70 名／85,851 B**（逐工具字节＝`JSON.stringify({name,description,parameters})` 的 UTF-8 字节，捆绑 Node 复算）。

**差集**（见 `known-tools.json.coverage`）：只在 A 的 20 名＝`notify_wechat`／`send_to_wechat`／`session_control`／`render_ui`／`validate_dsh_ui`／`swarm_dispatch`／`swarm_complete`／`swarm_interrupt`／`swarm_retry`／`swarm_wait`／`taskboard_*`（9 个）；只在 B 的 3 名＝`cordis_inspect_list`／`cordis_inspect_query`／`plugin_manager`。

**覆盖面结论与边界**：校验基准＝并集 **90 名**；§3 的 11 份清单**只用同时出现在 A 与 B 的名字**（实测 11/11 份 100% 落在 B 内）——B 是当下真会被发进请求的那批，A 多出的 20 名在 deny 方向可用（依据件现状正是 deny 那 10 个）、allow 方向不必冒险。**边界（照实）**：`listTools` 给的是**本 agent 作用域内可调用**的工具，**未必等于** swarm 侧 `sanitizeToolNames()` 所用的 `restrictableNames`（`dsh-swarm-orchestrator/lib/service.js:1436-1453` 从 `ctx.get('tools')` 取）；两者若不等 B 会偏窄，而**会话内读不到 `restrictableNames`** ⇒ 标未决，并把校验脚本的失败模式设成**显式报非法**（§2）。

**与「74 个可限制工具」的差异（对不上，照实登记）**。说法原文＝`~\.dsh\dsh-admin\set-toolfilters.mjs:9-12`（三段逐字）：`…全部取自孩子那边真实的 87 个工具名`；`2026-10-14 实测剔掉 6 个：ask_user_question / create_goal / update_goal / get_goal / exit_plan_mode / present`；`它们**不在**本机 74 个「可限制工具」里（宿主核心工具，限制不了）`。相邻读数：`~\.dsh\dsh-admin\团队分工.md:25,29` 记「本地模型重新看见 **69 个工具**」。本批实测 **87／70／90**，无一是 74 也无一是 69。**确定的部分**：A 的 87 名含 `taskboard_*` 9 名与 `swarm_*` 10 名而 B 里没有 ⇒ A、B 是**不同时刻／不同挂载状态**取的数，不是同一集合被数错。**未破解**：74 与 69 各对应哪个时点哪个集合**无留痕**；`69→70` 的 +1 与 74 的关系也无留痕——**不得**倒推「74＝87−13」这类算式。**本批口径**：校验基准＝可复现的并集 90；实际写配置只用 B 的 70 名子集。

## §2 · 校验脚本用法（`team/tools/check-toolfilter.mjs`，只读）

**为什么必须有**（原样引 `dsh-swarm-orchestrator/lib/service.js:36-70`，函数 `sanitizeToolNames`）：

| 输入 | 判定原文 | 后果 |
|---|---|---|
| `deny` 有未知名 | `deny-list contains unknown tools; launch refused rather than widening access` | **整个 run 全部任务拒绝启动** |
| `allow`/`deny` 空数组 | `empty tool restrictions are ambiguous; launch refused` | 同上 |
| `allow` 有未知名 | 静默丢弃（`dropped`） | 单名失效 |
| `allow` 全被丢光 | `allow-list has no valid tool names; the whole filter was ignored rather than widened` | 整条 filter 被忽略（回到不限制） |
| 注册表读不到 | `tool registry unavailable; cannot verify role restrictions` | 同上 |

依据件 §3 A0 记同一坑（`dsh-tools/lib/index.js:2908` 抛 `tools.restrict() names unknown global tool…`）。

```
node team/tools/check-toolfilter.mjs --allow a,b,c [--deny d,e]
node team/tools/check-toolfilter.mjs --file filter.json      # {"allow":[...],"deny":[...]}
node team/tools/check-toolfilter.mjs --json '{"deny":["pwsh"]}'
node team/tools/check-toolfilter.mjs --all                   # 批量跑 role-allowlists.json 全部 11 份
node team/tools/check-toolfilter.mjs --file team/tools/role-allowlists.json --key architect
node team/tools/check-toolfilter.mjs --self-test             # 负控制自测
```

退出码：`0` 全合法且非空；`1` 有非法名或空数组；`2` 用法／读盘错误。输出：基准指纹行（名数／字节／`sha256_16`／取数时点）→ 逐 key 的**合法名单**与**非法名单** → 末行 `[check-toolfilter] 结论=合法|非法`。`allow > 15` 只出「提示」不改退出码（15 是本批**目标**不是硬约束）。

**自测（本批实跑，负控制必须真报错）**：`--self-test` ⇒ `allow` 塞假名 `no_such_tool_zzz`＝`ok=false illegal=[no_such_tool_zzz]`、`deny` 塞假名 `also_not_a_tool_qqq`＝同样 false、`deny: []`＝false（应 false）、正样本 `allow=[read,write,pwsh]`＝true（应 true），合 **结论=通过，exit 0**；另跑 `--allow 'read,modlens'` ⇒ `非法名单（allow，1）: modlens`、**exit 1**。

**只读**：不写文件、不联网、不起子进程。它**不能**替代运行时 `sanitizeToolNames`——只保证「名字在 known-tools.json 里」，**不保证**宿主注册表仍有该名；两者不一致时仍走 refusal（整条 filter 被忽略，**不会**放宽），这是安全的失败方向。

## §3 · 逐角色 allow 清单与理由

**共同取舍**：① 清单只用来源 B 的 70 名子集 ⇒ 省量可对着现役请求体直接算，不必赌 A 那 20 名还在不在。② 共用底线＝`read`（先读后写是章程要求）、`glob`/`grep`、`ops_inspect_local_file`（按行段取数＝上下文纪律）、`skill`、`todo_write`。③ `ops_bash`/`pwsh` 同能力，只留 `ops_bash`（1496 B vs 3450 B，不丢能力；依据件 A0 示例两个都留）。④ `ops_glob`/`ops_grep`（1226／2019 B）与 `glob`/`grep`（750／702 B）重叠，默认只留短的那对，按角色再补。⑤ 只给 `allow`，不混 `deny`。⑥ 刻意不含：`swarm_*` 里的**派单／收单／管控名**（`swarm_dispatch`／`swarm_complete`／`swarm_interrupt`／`swarm_retry`／`swarm_wait`——派单收单是 Lead 的事，角色自派单会造 DAG 自环；依据件现状也 deny 它们）；**不含** `swarm_report`——它是**任务进度回报**工具（swarm 任务书要求「至少每 ~10 分钟或每个里程碑 post 一条 progress/blocker/done」），凡可能进度回报的角色都该有，本批已逐清单补入（依据＝本批「核验后修正」§6）；`swarm_status` 只给 `architect`／`integrator`（看板面）。⑦ 不含：`mcp__wincu__*`（22 个约 38.6 KB＝现役 70 名体积的 **45%**，原样行 `TOOLS-GROUP ┃ mcp__wincu:=38639B(9660tok)`，无人用桌面自动化）；`use_agent`/`ask_agent`（4144／1395 B，角色内再派自定义代理会绕过写域纪律）。

| # | 落点 | 数 | allow |
|---|---|---|---|
| 1 | `duty-table.json`·`architect` | 14 | `read glob grep ops_glob ops_grep ops_inspect_local_file list_agents swarm_status swarm_report skill todo_write write edit ops_bash` |
| 2 | `duty-table.json`·`dev-core` | 15 | `read write edit glob grep ops_bash ops_replace job_output job_list job_kill skill todo_write load_workspace_dependencies ops_inspect_local_file swarm_report` |
| 3 | `duty-table.json`·`verifier` | 14 | `read write edit glob grep ops_bash ops_inspect_local_file ops_grep job_output skill todo_write present recall swarm_report` |
| 4 | `duty-table.json`·`archivist` | 15 | `read write edit glob grep ops_bash ops_glob ops_grep ops_inspect_local_file skill todo_write recall recall_pruned list_pruned swarm_report` |
| 5 | `duty-table.json`·`expert` | 16 | `read write edit glob grep ops_glob ops_grep ops_bash web_search web_fetch ops_inspect_local_file skill todo_write recall recall_pruned swarm_report` |
| 6 | `duty-table.json`·`integrator` | 14 | `read write edit ops_bash glob grep ops_replace job_output job_list ops_inspect_local_file skill todo_write swarm_status swarm_report` |
| 7 | `duty-table.json`·`wordsmith` | **2** | `read swarm_report`（特殊处置见下） |
| 8 | `duty-table.json`·`builder` | 14 | `read write edit glob grep ops_bash ops_replace job_output job_list job_kill skill todo_write ops_inspect_local_file swarm_report` |
| 9 | `duty-table.json`·`reviewer` | 14 | `read glob grep ops_glob ops_grep ops_inspect_local_file ops_bash job_output job_list skill todo_write recall list_agents swarm_report` |
| 10 | `cordis.patch.yml`·`id: tool-subagent`（`toolName: subagent`） | 15 | `read write edit glob grep ops_bash ops_replace job_output job_list job_kill skill todo_write subagent present swarm_report` |
| 11 | `cordis.patch.yml`·`id: tool-subagent-fork`（`toolName: subagent_fork`） | 15 | `read write edit glob grep ops_bash ops_replace job_output job_list job_kill skill todo_write list_agents send_message swarm_report` |

> 表内工具名以**空格**分隔（写进配置时改成 JSON 数组元素，逐个过 §2 校验）。
> **上表已于后续批次修正**（补 `swarm_report`／`ops_glob`／`ops_grep`，见 **§6 「核验后修正（R3／R5 应对）」**）；本节 ②③⑥ 的共同取舍条与 §3 两处「特殊」说明同步更新，§3 表外的旧读数（2,139 B 等）按「不改旧行」保留，权威值以 §6 为准。

**为什么这几个**（9 个角色按能力剖面归 3 组，具体名字见上表；引号内为 persona 原句）：

- **只读判断面 `architect`／`reviewer`**：architect「…**你不写实现代码**」（近活＝本 run 的 `dependency-board-*.md` 由它立卡）、reviewer「**你不改代码，只下判断**…先冻结判据…不得改判据、不得加试」。共同点：读面＋`ops_bash`＋`job_output`/`job_list`（复核读数），**都刻意不给 `write`/`edit`/`ops_replace`**——判据冻结靠的就是没有写入面。差异：architect 要产出计划件与看板面，reviewer 要回查判据与被审方状态。
- **读写跑面 `dev-core`／`builder`／`integrator`**：`dev-core`「按规格实现代码…**不自定数值**」（写域 `app/`）⇒ 读写改俱全＋`job_kill`＋**独有** `load_workspace_dependencies`（跑自检的前置）；`builder`「**做到完成**，并自带验证…**最小改动**」（近活＝本任务）＝ dev-core 减该项；`integrator`「缝合…**跑全量验证**」＝ builder 多 `swarm_status`。
- **核验/取证面 `verifier`／`expert`／`archivist`**：`verifier`「**另建对照**：自己重跑或另写仪器，**不引用被验方的脚本**」⇒ 必须有 `ops_bash`＋`write`（另写脚本得能落盘），**不给 `ops_replace`**（守住「不改被检代码」）；`expert`「**唯一读外部文献**的人」⇒ **全队唯一**带 `web_search`/`web_fetch`；`archivist`「资料的唯一入口…**禁止通读**…**给结论不给原文**」⇒ 行段取数＋三分相检索，**不给 `ops_replace`**（否则「只追加／行尾锚定」的台账纪律失效）。
- **`wordsmith`（2，特殊）**：persona「**你没有工具**：不能读写文件、不能跑命令、不能搜索」，档表（`团队分工.md:62`）标「**❌ 无**」⇒ **「10–15 个」对它不适用**（它的请求本来就不带 tools：`lazy-config.json` `stripTools: true`）。**二选一**：(a) 不挂 `toolFilter`（最省事、零风险）；(b) 若要「每角色一律有 allow」则写 `{allow:["read","swarm_report"]}`（两个都是合法名，能被承认；`read` 当前用不到，`swarm_report` 是进度回报面——见 §6）。本件机上件现取 **(b)**。**不写 `deny: []`、不写 `allow: []`**（都 refusal）。
- **两个子代理行**：`subagent` 是 Lead 派「自包含任务」的通用代理 ⇒ 通用干活面＋`subagent`（递归委派）＋`present`＋`swarm_report`（子代理也要能进度回报）；`subagent_fork` 的子代理**继承本会话已完成轮次** ⇒ 不要 `subagent`（再 fork 会把上下文复制爆炸），改用 `list_agents`/`send_message`。（`cordis.yml:1190-1196` spawn／`1197-1202` fork）

**清单自行校验（本批实跑）**：11 份清单已落成机读件 `team/tools/role-allowlists.json`（2,139 B／`09bcad286f8679df`），`--all` 实测 **11 份全「合法」、非法 0 份、exit 0**（共 133 个名字、去重前）。**逐工具字节求和**得各清单字节：`archivist` 13,555（最大）／`reviewer` 11,979／`dev-core` 11,719／`builder` 11,087／`integrator` 10,996／`subagent` 10,874／`subagent_fork` 10,307 ⇒ 区间 **10,307–13,555 B**（§4 用它算降幅）。**自我克制（照实）**：`verifier`／`subagent` 含 `present`；若宿主把 `present` 列为不可限制（`set-toolfilters.mjs` 头部那次实测点名了它），这 2 份的**有效**名字数是 12／13 —— 这是「allow 丢了无害、deny 丢了致命」的**不对称**，本批只走 allow 方向。

## §4 · 测量法（改前／改后各取一次）

**统一口径**：`工具 schema 承载量` ＝ 该次请求体里 `tools` 字段的 **JSON 字节数**。token 换算用**代理自己的口径** `字节/4`（`dsh-llm-lazy.mjs:442` 原样 `~${Math.round(tb / 4)} tok`；依据件 `团队分工.md:219` 的 26,149 token 同源）。**换算是推断不是实测** ⇒ 报告里两个数都写。

- **M-a（主）代理 TOOLS 行** —— 唯一能拿到「改前＝87 名」那版的路径。改前基线**已在盘上**（`E:\local-ai\logs\instr.stdout.log`，7 次出现，时点 2026-10-14T05:39:36Z~08:00:21Z）；取数（只读）：`grep -h "TOOLS " E:/local-ai/logs/instr.stdout.log | tail -1`（`TOOLS-ALL` 同式）。**前提**：`E:\local-ai\lazy-config.json` 现为 `"stripTools": true` ⇒ 转发前 tools 已被摘掉，**日志不会再有 `TOOLS` 行**；要取改后读数须临时改 `false`（只影响本地模型转发，**不在本批写域**，须所有者批准、测完改回）。**本批未执行**。预期：清单字节对 104,594 B ⇒ **降幅 91,039–94,287 B ≈ 22,760–23,572 token**。**口径限制**：清单只含来源 B 的 70 名，而 104,594 B 是 87 名时代的数 ⇒ 混了「A 独有 20 名本来没被打」的成分；若改后请求不含那 20 名，真实降幅**小于**该区间。要消掉混淆须按 M-b 量「同一时刻、同一挂载集合」的基线
- **M-b（辅）`Tool.listTools` 体量** —— 同一时刻自比，最干净。命令同 §1 来源 B，求 `Σ JSON.stringify({name,description,parameters})`；改前（本批实测 2026-10-15）＝**70 名／85,851 B**（≈21,463 token）。改后：**新建**一个受该角色 `toolFilter` 约束的子代理跑**同一条**查询，**只回报条数与 Σ字节**（⚠️ 返回含全部 schema，**禁止回帖**，铁律⑤）。预期条数 **11–14** ⇒ 降幅 ≈ **72,296–75,544 B ≈ 18,074–18,886 token**。**限制**：那是**本 agent 作用域**的可见集，与子代理实收集合可能不同 ⇒ 只作量级判据
- **M-c（辅）用量文件（只看趋势）**：`C:\Users\lenovo\.dsh\.dshw-usage.json` 的 `events[]`，每项 `{ts, day, model, cost, tokens}`（实测 `events` 共 2004 条）。粒度到「请求」不到「工具」⇒ **不能**当 schema 省量的证据
- **M-d（负控制，必做）**：见 §2 自测（假名必须报非法，已实测 exit 1）；**并且**真跑时该 role 必须报 refusal／拒绝启动。**看不到＝改动没生效**。运行时侧本批**未跑**（要真起 run，超出「不应用」）

**报告形状**：一行一个场景 —— `角色｜tools 条数｜Σ字节｜≈token（字节/4）｜取数时点｜来源（M-a/M-b/M-c）｜与基线差`。工具清单全文**不回帖**，只落盘到 `team/dsh/` 并报路径＋指纹。

## §5 · 回退法

**改前必做三件事（顺序不可换）**：① **备份＋记指纹**（改前形态＝§0 表）＝`copy C:\Users\lenovo\.dsh\storages\swarm\duty-table.json  C:\Users\lenovo\.dsh\dsh-admin\backup-desktop-profile\duty-table.bak-<ts>.json`（该目录已存在；**别**备份到被改目录自身，避免 Roster 的目录扫描把 `.bak` 当成第二份表）。② **过闸**：要写的每条 `toolFilter` 喂 `check-toolfilter.mjs`，**11 条全 exit 0** 才允许落配置。③ **单条试**：先只改 `architect`，起**新** run 验证（依据件 §2.1：`restrict` 在子 agent **创建时**施加 ⇒ 对已存在的子代理无效，必须新起）。

**回退命令**＝`copy C:\Users\lenovo\.dsh\dsh-admin\backup-desktop-profile\duty-table.bak-<ts>.json  C:\Users\lenovo\.dsh\storages\swarm\duty-table.json`，然后重启宿主。`cordis.patch.yml` 同理（307 行／18,289 B／`1b279253a80e8f56`）。**注意** patch 的 `config` 是**整段替换**而非合并（依据件 §3 A2 自述）⇒ 必须重述现值键（`provider`／`toolName`／`modelSelectionSettings`／`backgroundMode`）。

| 改法 | 生效条件 | 依据 |
|---|---|---|
| 手改 `duty-table.json` 或 `cordis.patch.yml` | **必须重启宿主** | `plugin-ops.md:45`（**转述**，未复测） |
| Swarm 标签 → Roster UI 保存 | **即时生效**，免重启 | `plugin-ops.md:44-45`（**转述**，未复测）；`set-toolfilters.mjs:2` 走同一 `/swarm/action`→`set-duty-table` 路由并自述「即时生效」 |
| 给**子代理**加限制 | 只对**新建**的子代理有效 | 依据件 §2.1；两后端能力位在册：`dsh-subagent-spawn-in-process/lib/index.js:27`、`dsh-subagent-fork-in-process/lib/index.js:41` 均 `toolFilter: true` |

**二选一，不要同时**：Roster 保存会顶掉手改内容（`团队分工.md:273` 记过同类事故「重启前若在 Roster 里保存会把它顶回 pro」）。建议**先 Roster 试一条**（即时生效、可即时改回、免重启），确认语义与省量后再决定是否落手改 JSON。

**回退后自检**：① `check-toolfilter.mjs` 对回退后的实际内容逐条跑 ⇒ 全 0；② 起**新** run 确认不再被 `deny-list contains unknown tools` 拦；③ 回退后 `sha256_16` 必须**逐字等于** §0 表改前值，不等 ⇒ 回退没干净。

## §6 · 未做与未验（照实登记，不给结论）

1. **未应用**任何配置改动；产物 4 件全在 `team/tools/**`、`team/dsh/**`
2. **未破解** 74／69 的出处（§1），只给出「对不上」与可复现的 87／70／90
3. **未验证** `listTools` 可见集＝swarm 侧 `restrictableNames`（§1 边界条）⇒ 基准偏窄的可能未排除
4. **未实测** `toolFilter` 生效后的真实 token 节省；§4 区间是**按字节折算**的推断
5. **未验证**「手改 JSON 需重启宿主」（转述自 `plugin-ops.md:45`）
6. **未跑**运行时侧负控制（§4 M-d 下半段），因要真起 run
7. **未验** patch 能否按 id 命中 `preset-cordis.plugins:` 里的**子插件行**（依据件 §3 A2 的未决前置）
8. **本件 21,415 B**，超「≤18 KB」软目标约 19%（内容未删减，照实登记）
9. **未破解**两个 profile 配置在 2026-10-14 20:32 各被重写 1 字节的触发者（§0 指纹对账条）；已确认本批无写操作、且 §3 落点键值前后一致

---

## §6 · 核验后修正（R3／R5 应对）

- 任务 `task-allowlist-fix`（run `run-mv83tpp2-s1gv`）｜时点 **2026-10-14 20:47–20:49 (+0800)**｜**本批同样不应用任何配置**：`~\.dsh\**` 全只读，只改本包内两件（见 6.0）
- 起因＝上一批独立核验（`task-verify-12`，run `run-mv838r6h-k5u9`）判 **R3 部分通过**（「名合法可采信；『没漏』不成立」，关键漏名＝`swarm_report` 全清单缺失、`expert`/`archivist` 缺 `ops_glob`/`ops_grep`）与 **R5 部分通过**（「duty-table 早于本批；**cordis.yml 否**」）

### 6.0 · 本批被改两件的新指纹（权威值；读时点 2026-10-14 20:49 +0800）

| 文件 | 字节 | 行 | sha256_16 | mtime (+0800) |
|---|---|---|---|---|
| `team/tools/role-allowlists.json`（本批只改这一次，读数为终值） | 2,337 | 17 | `65f9469db1a72cb8` | 2026-10-14 20:47:45 |
| `team/dsh/toolfilter-plan-20261015.md`（本件） | 见下行 | 见下行 | **不自指**（自指哈希每次写都会变，故本件不给自己盖指纹；权威读数见 J10 报告） | 2026-10-14 20:47–20:49 |

**本件两段读数（同一文件先后写入两次，故列两个时点）**：§3 同步改完后（追加本节之前）＝ **22,575 B／158 行**；追加本节（§6＋§7）之后的终值以 **J10 报告**为准（本行写完后仍会变，**不在此自指**）。

改前值（上一批）：`role-allowlists.json` 2,139 B／17 行／`09bcad286f8679df`；本件 21,415 B／142 行。**未被本批碰过**的 `team/tools/check-toolfilter.mjs` 仍为 8,226 B／152 行／`a56575483633c3d9`（2026-10-14 20:39:57）——校验脚本原样复用，未改一字。

### 6.1 · 补漏名（步骤 1）

**补入清单（改动只在 `allow` 方向，未动任何 `deny`）**：

| 名字 | 补进哪些清单 | 依据 |
|---|---|---|
| `swarm_report` | **全部 11 份**（architect／dev-core／verifier／archivist／expert／integrator／wordsmith／builder／reviewer／tool-subagent／tool-subagent-fork） | 它是 swarm 任务的**进度回报**工具（本批任务书即要求「至少每 ~10 分钟或每个里程碑 post 一条 `progress:`／`blocker:`／`done:`」）。凡会被派进 run 的角色都可能要回报，**且它不属于被禁的自派单面**：`swarm_dispatch`／`swarm_complete`／`swarm_interrupt`／`swarm_retry`／`swarm_wait` 仍**全部排除**（那些才是造 DAG 自环的名字）；`swarm_status` 仍只给 `architect`／`integrator`。上一批 §3 ⑥ 把 `swarm_*` 整族一刀切，漏的正是这一个 |
| `ops_glob`／`ops_grep` | `expert`、`archivist` | 两者是**取证／检索面**：`expert` persona＝「唯一读外部文献的人」（按名找文件＋按内容定位），`archivist` persona＝「资料的唯一入口…**禁止通读**…行段取数＋三分相检索」——「按名找／按内容搜」正是这两个工具的语义，上一批只给了它们的短名对 `glob`/`grep`。**其他角色不补**：`dev-core`／`builder`／`integrator`／`tool-subagent*` 是「按已知路径读写改」的干活面，`glob`/`grep` 已够；`architect`／`reviewer` 原本就有；`verifier` 已有 `ops_grep`。**判据＝职责缺口，不是「全队一律补齐」** |

**补后逐清单个数**：architect 14／dev-core 15／verifier 14／archivist 15／**expert 16**／integrator 14／wordsmith 2／builder 14／reviewer 14／tool-subagent 15／tool-subagent-fork 15。

**为什么必须超（`expert`＝16，目标 10–15）**：`expert` 原有 13（其中 `web_search`＋`web_fetch` 是**全队独有**的外部文献面）＋ `swarm_report` ＋ `ops_glob` ＋ `ops_grep` ＝ 16。要压回 15 只能砍 `glob`/`grep`（§3 共同取舍②的底盘，砍了会丢掉「先读后写」的定位面）或砍 `ops_glob`/`ops_grep`（本次修正要补的缺口本身）——两条都不可取，故**超 1 项**。其余 10 份均在目标区间内（`dev-core`／`archivist`／两个子代理行＝15，恰在上界）。

**逐工具字节求和（口径同 §3，用 `known-tools.json` 的 `bytes`）**：`archivist` 15,305（最大）／`expert` 14,453／`architect` 13,132／`verifier` 13,104／`reviewer` 12,503／`dev-core` 12,243／`builder` 11,611／`integrator` 11,520／`tool-subagent` 11,398／`tool-subagent-fork` 10,831／`wordsmith` 962 ⇒ 区间 **10,831–15,305 B**（非 wordsmith）。去重前名字共 **148** 个、字节合计 **127,062 B**。**口径提醒**：`bytes` 对 `swarm_report`＝524 B 是实测值；**不是**「省量效果」的证据（§4 已登记该换算为推断）。

**同步改动（非漏名，属内部一致性）**：§3 表 11 行的「数」与 allow 列、§3 的 ②③⑥ 共同取舍条、`wordsmith` 与「两个子代理行」两处特殊说明、§3 表下注记——旧读数（2,139 B／133 名／10,307–13,555 B 区间）按「不改旧行」保留在 §3 §4，**以本节为准**。

### 6.2 · 重新校验（步骤 2，只读重跑上一批的 `team/tools/check-toolfilter.mjs`，未改一字）

命令与退出码（工作目录＝工作区根）：

```
$ node team/tools/check-toolfilter.mjs --all
[check-toolfilter] known-tools.json ｜ 90 名 ｜ 16281 B ｜ sha256_16=f8ac59e003189314 ｜ 取数时点 2026-10-14T12:47:47.818Z
  合法  architect          声明=14 合法=14
  合法  dev-core           声明=15 合法=15
  合法  verifier           声明=14 合法=14
  合法  archivist          声明=15 合法=15
  合法  expert             声明=16 合法=16
  合法  integrator         声明=14 合法=14
  合法  wordsmith          声明= 2 合法= 2
  合法  builder            声明=14 合法=14
  合法  reviewer           声明=14 合法=14
  合法  tool-subagent      声明=15 合法=15
  合法  tool-subagent-fork 声明=15 合法=15
[check-toolfilter] 批量结论：11 份，非法 0 份
exit=0
```

逐份单跑（`--file team/tools/role-allowlists.json --key <键名>`，共 11 次）：**每份 `非法名单（allow，0）: —`、末行 `[check-toolfilter] 结论=合法`、`exit=0`（11/11）**。例：

```
$ node team/tools/check-toolfilter.mjs --file team/tools/role-allowlists.json --key expert
  非法名单（allow，0）: —
[check-toolfilter] 结论=合法
exit=0
```

负控制（同一脚本，确认闸门没被写坏）：`--allow 'swarm_report,ops_glob,ops_grep,pwsh'` ⇒ `exit=0`；`--allow 'read,no_such_tool_zzz'` ⇒ `非法名单（allow，1）: no_such_tool_zzz`、**`exit=1`**（假名仍被抓）。**边界照旧**：脚本只保证「名字在 `known-tools.json` 里」，**不保证**宿主注册表仍有该名（§2 末条不变；不一致时走 refusal，不会放宽）。另：expert 16 项会让脚本多打一条「提示（不算错）」——本件如实登记为超目标 1 项，未改脚本阈值。

### 6.3 · 时间戳异常澄清（步骤 3，结论一句）

**结论：`cordis.yml` 的 mtime `2026-10-14 20:32:23 +0800` **早于本批**（本批 run 创建于 `20:46:57 +0800`，晚 14 分 34 秒），但**晚于上一批的创建时刻**（上一批 run 创建于 `20:30:39 +0800`，早 1 分 44 秒）——即该次重写落在**上一批的时间窗内**（20:30:39–20:46:23），**不是本批前就存在的旧值，也不是本批所为**；本批未写过 `C:\Users\lenovo\.dsh\**` 下任何文件。**

取数途径与读数（原始读数，带取数时点）：

- **该 run 的创建时间**（途径＝事件日志，非看板文件）：`C:\Users\lenovo\.dsh\storages\swarm\events.jsonl`（557,091 B／361 行，只读），用捆绑 Node 逐行 `JSON.parse` 后筛 `runId`：
  `seq=345 kind=run/created runId=run-mv838r6h-k5u9 at=2026-10-14T12:30:39.257Z（＝20:30:39.257 +0800）`；
  `seq=358 kind=run/created runId=run-mv83tpp2-s1gv at=2026-10-14T12:46:57.110Z（＝20:46:57.110 +0800，本批）`；
  上一批 `seq=357 kind=run/completed at=2026-10-14T12:46:23.895Z（＝20:46:23.895 +0800）`。
- **被核的时间戳**（`stat`）：`profiles\desktop\cordis.yml` `mtime=2026-10-14 20:32:23.610505200 +0800`（Δ 相对上一批创建 **+104.4 s**；相对本批创建 **−873.5 s**）；同侧 `cordis.patch.yml` `mtime=20:32:20.264 +0800`；`storages\swarm\duty-table.json` `mtime=2026-10-14 16:51:36.814 +0800`（**远早于两批**——与上一批 R5「duty-table 早于本批」一致）。
- **「本批只写了哪些文件」的依据**：本批写域＝`team/tools/**`＋`team/dsh/**`，实际落盘**恰两件**：`team/tools/role-allowlists.json`（mtime 20:47:45）与 `team/dsh/toolfilter-plan-20261015.md`（mtime 20:49），两件都在本批时间窗内、都在写域内；同目录其余文件 mtime 全部 ≤ 20:44:58（上一批及更早）。**三态**：`cordis.yml` mtime∈上一批窗口＝**确定**（事件日志 `at` 与 `stat` 两个独立读数夹逼）；「上一批也没写过 `.dsh`」＝**未确证**（只有其自述「本批未执行任何写操作」，本批无法代其担保）；该字节重写的**触发者**＝**未破解**（不重复上一批 §6 第 9 条的未决）。
- **顺带一条不作因果的观察**（照实登记，避免读成断言）：上一批 `known-tools.json` mtime＝20:32:43（事件日志 `seq=350` `task/heartbeat` at 20:41:29 记其已落地），与 `cordis.yml` / `cordis.patch.yml` 的 20:32:20/23 相距约 20–23 秒；**本批不据此推断触发者**，只记数值与时间关系。

### 6.4 · 本批对 R3／R5 的应对（三态）

| 上批结论 | 本批做了什么 | 本批结论 |
|---|---|---|
| **R3 部分通过**：「名合法可采信；『没漏』不成立」 | 补 `swarm_report`×11 份、`ops_glob`/`ops_grep`×`expert`/`archivist`；重跑 `--all`＋逐份 11 次＋负控制 | **补名部分已闭合**（11/11 合法、非法 0、exit 0）；「名称合法性」仍**只到** `known-tools.json` 层面，不到宿主注册表（§2 边界不变）⇒ **不作「无漏名」的全称判断** |
| **R5 部分通过**：「duty-table 早于本批；**cordis.yml 否**」 | 用 `events.jsonl` 的两个 run 创建时刻夹逼 | **前半维持**（duty-table 16:51:36 早于两批）；**后半已定位**：cordis.yml 重写落在上一批窗口内、早于本批 14 分 34 秒（见 6.3）。触发者**未破解** |
| 未应用配置 | 本批只写本包两件，`~\.dsh\**` 只读 | **确定**：`~\.dsh\**` 零写入（依据＝写域＋两件 mtime） |

> **本件行数/字节变更**：142 行／21,415 B → 见 §6.0（本行写完后仍会变，故不在此自指）。

## §7 · 自验记录（本批实跑，原样输出）

命令逐条与退出码（`$n` ＝ `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`，工作目录＝工作区根）：

1. `node team/tools/check-toolfilter.mjs --all` ⇒ **exit 0**，末行 `[check-toolfilter] 批量结论：11 份，非法 0 份`（全文见 6.2）
2. `node team/tools/check-toolfilter.mjs --file team/tools/role-allowlists.json --key <11 个键逐一>` ⇒ **11/11 exit 0**
3. `node team/tools/check-toolfilter.mjs --allow 'read,no_such_tool_zzz'` ⇒ **exit 1**，`非法名单（allow，1）: no_such_tool_zzz`（负控制真报错）
4. `node team/tools/check-toolfilter.mjs --allow 'swarm_report,ops_glob,ops_grep,pwsh'` ⇒ **exit 0**（新补的 3 个名字对着基准逐个核过）
5. `stat -c '%s %y' team/tools/role-allowlists.json team/dsh/toolfilter-plan-20261015.md` ⇒ 见 6.0；`sha256sum | cut -c1-16` 同上
6. 事件日志取数：捆绑 Node 读 `C:\Users\lenovo\.dsh\storages\swarm\events.jsonl`（只读、逐行 `JSON.parse`）⇒ `run/created` 两条时刻见 6.3

**未做（照实）**：仍未应用任何 `toolFilter` 到 `duty-table.json`／`cordis.patch.yml`（本批写域外）；仍未跑运行时侧负控制（需真起 run）；`extra > 15` 的提示项只登记不改脚本。
