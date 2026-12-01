# 记忆相关自检现状（2026-12-01 实测）

> **为什么要有这一页**：记忆这条线的老自检（`h277`／`h311`／`h312`／`r70`／`h324`／`h107`／`h105`／`r93`）
> **都不在 gate 里**（gate 只跑 S1–S13）。换句话说：它们红了也不会有人知道，而 v2 已经改了记忆链的几处。
> 所以这一轮把它们**全部跑了一遍**，逐条记结果与归因。
>
> 运行方式：`node app/scripts/<名字>.mjs`（`node` 用产品自带 runtime：
> `./product/desktop/runtime/node.exe`）。前置：`tsc -p app/tsconfig.build.json` 已跑过。

## 一、结果总表

| 自检 | 结果 | 结论 |
|---|---|---|
| `h311-topic-store-check` | **44/44 PASS** | 话题库持久化／往返／坏文件语义 绿 |
| `h308-tidy-vote-check` | **50/50 PASS** | tidy-vote 参数件与常量逐项一致 绿 |
| `r70-forget-ddl-check` | **31 PASS / 0 FAIL** | 四档定档＋扫描＋接线点 绿 |
| `h324-idempotent-check` | **25/25 PASS** | 同段重跑去重 绿 |
| `h107-thinking-memory-check` | **PASS checks=23** | thinking 不进记忆的旧口径 绿 |
| `r93-retrieval-loop-check` | **19/19 PASS** | 检索循环断言 绿 —— **本轮修好的**（见下） |
| `h312-forget-ddl-check` | **29/29 PASS**（T5 显式 SKIP） | 缺夹具 `_tmp/h302/pegs.jsonl` ⇒ 改成**打印 SKIP、不崩**；T6 随投票机退役改成单跑口径 |
| `h105-retrieval-context-check` | **4 条 FAIL**（B1-b／B1-c／B2／C1-c） | **夹具与现装配契约脱节**（不是产品回归，见 §二·七 的证据）＋ 已立卡 `t-mx47n303-dsqotd` |
| `h277-daypart-close-check` | **59/59 PASS** | 2026-12-01 把陈旧判据对齐所有者 2026-11 裁定（删 idleMs／minTurns 两条门控） |

## 二、归因（哪条是我改的，哪条本来就是红的）

**本轮修的（真·绿了）**

- `r93`：脚本末段一次写六份读数，但 `_tmp/r93/` 目录**从没建过** ⇒ 19 条断言全 PASS 之后才崩在
  `writeFileSync` 上（`ENOENT`），读数全丢、退出码非 0。已加一行 `fs.mkdirSync(OUT, { recursive: true })`。
  修后 **19/19 PASS**，`_tmp/r93/{loop,miss,infer,lazy,cap,archive}.md` 六份读数齐。

**不是我改的（有据）**

- `h277`：脚本只 import `core/memory/daypart-close-tidy.js` 与 `spec…token-dictionary.js`，
  而 `daypart-close-tidy.ts` 的 import 面只有一行 `daypart.js` ——
  **我的改动（ui-api／reply／stream／sse／record／blockchain／log-block／handoff-wire／scribe-wire）一条都到不了它**。
  红的 9 条全是同一形状：判据返回「已跨时段＋该段有内容」而不看 `minTurns`／`idleMs`。
  **而且这不是 bug**：`daypart-close-tidy.ts:206-214` 的 JSDoc 逐字写着
  「改前是三条（跨时段 ＋ 空闲 ≥ `idleMs` ＋ 轮数 ≥ `minTurns`）。所有者口径：**整理与对话异步 ⇒「等空闲」没有意义**，
  那两条门控删掉；「有内容」由 `daypartTurns >= 1` 判（没有可配置的下限，也不再看数据件的 `minTurns`／`idleMs`）。」
  ⇒ **产品行为是有意的；旧的是 h277 那 9 条断言**。所以它该改判据或作废，不是修产品代码。
- `h312`：崩溃点是 T5 要读 `_tmp/h302/pegs.jsonl`，文件不存在（`_tmp/` 是临时产物目录，早被清过）。
- `h105`：红的 3 条都在**提示词装配面**（`core/cycle-context.ts` 的断面六段、检索材料进上下文），
  我这轮对 `core/reply.ts` 的改动**只在流式调用那一处**（多传一个可选回调），不参与提示词组装。

**唯一不能 100% 排除的一条**：`h105`／`r93` 都 import `core/reply.js`，而我在 `reply.ts` 加了
`ReplyOptions.onReasoning` 与 `llm.stream` 的第三个实参（`undefined` 时行为与改前逐字相同）。
判断依据是失败项与流式无关；复核办法：拿到**干净基线**（同一批文件未被前几轮改动过）时跑一次 `h105`，
若仍红即与本轮无关。

## 二·五、**真端到端**：冒烟真跑一轮 `/turn`，剧本确实落盘

gate 的 S4（`smoke-chain.mjs`）会用桩模型真跑一轮 `/turn`，运行目录在 `_tmp/g4/*-run/`。
2026-12-01 去翻那些目录，`app/runtime/records/<day>.md` **真的写出来了**：

```text
用户：今天有点累，想你了
角色[分析]（缺）
角色：累什么？是干活累，还是心里累？

想我就想呗，我又不会跑。
角色[工作：memory.tidy]
角色[工作：propose_entry]
角色[工作：propose_revision]
角色[工作：propose_revision]
```

逐条对上 §9.1：

- `用户：` ＝ 他说的话（来源 chat-log 的 `who:'user'`）；
- `角色[分析]（缺）` ＝ 桩模型没有 `reasoning_content`，**按 §9.3 如实写「缺」**（不编）；
- `角色：…` ＝ 她说出口的话，**多段照原样分行**（连发拆出来的几条各占一段）；
- `角色[工作：memory.tidy]` ＝ 后台整理真的跑了（`emitToolBlockAndRecord` 落的）；
- `角色[工作：propose_entry]`／`propose_revision` ＝ 抄写子智能体真落库了（`scribe-wire` 落的）。

这一份读数说明：**A1（行式剧本）不是只活在自检里，真一轮对话就走通了**。

> 修过的一个噪声：同一批抄写十次 `propose_entry` 曾落成 **10 行一模一样**的
> `角色[工作：propose_entry]`（`_tmp/g4/route-run` 的旧产物）。§9.1 的「行」是**一条记忆**的粒度，
> 不是「一次子请求」的粒度 ⇒ 改成**一批一次、按工具去重**（`tryRecordToolLines`）。
> 修后同一次冒烟：`propose_entry` **1 行**、`propose_revision` **2 行**（那是两批，各自一行）。
> 自检 T13 覆盖（十条同工具＋一条另一个 ⇒ 只写两行；批里有坏标识 ⇒ 整批不写）。

## 二·六、已修的一个 gate flake（2026-12-01）

**现象**：同一条 `gate.mjs` 命令，第一次红在 **S4c「atoms 未下降（2 → 2）」**，立刻重跑就绿。
`S4c` 是压缩执行层：播种两轮 → 三轮各前推 601s → 断言「末态 atoms < 起点 atoms 且 entries 增」。

**定性**：压缩的**到期-落账**与心跳/结算相位有关，偶发晚一拍 ⇒ 判据对相位太敏感（不是产品错，也不是我改坏的）。

**处置**：判据**不变**，只加**有界重试**——若末态 atoms 没降，最多再推两次到期档重测；重试次数进读数
（`[S4c 4] …｜重试=N`），仍不降就照旧红。宁可重试两次，也不要让门禁时红时绿。

**验证**：加固后连续三次 gate 全 PASS（`_tmp/gate-v2-r25{,b,c}.log`），三次都是 `重试=0`（说明正常路径本来就没问题）。

## 二·七、`h105` 的四条 FAIL：夹具脱节，不是产品回归（2026-12-01 查）

**现象**：`B1-b`（第一轮记忆段正文没写「（本轮无）」）、`B1-c`（断面六段里档案／情绪／感情／感受／世界都缺，只有「说话方式」）、
`B2`（检索后条目原文没进上下文）、`C1-c`（出话请求里没有检索到的条目原文）。

**关键证据**：同一台机器上**真机冒烟**留下的提示词里六段是齐的——
`_tmp/g4/smoke-run/app/runtime/cache/turn.json` 里 `=== 六 她记得的事 ===` 命中 3 处
（`route-run`、`smoke-run-compress` 两份副本同样命中）。
⇒ **装配面（`renderPrompt`＋六段材料）在生产路径上是好的**；红的是 `h105` 自己的夹具。

**为什么不改夹具就修**：`h105` 走的是 `options.prompts`（`reply.ts:725` 那一段）——材料按八段给、由 `renderPrompt` 拼。
它给的 `PROMPT_ENV`／`readingsFixture` 是**旧契约**（那之后材料口改过 `firstRoundMaterials`／`afterRetrievalMaterials`、
加了 `selfView`／`log`／`now` 等格）。要修就得照现契约重写它的夹具，那是**重立基线**，不是改一行。

**结论与下一步**：归因＝**夹具欠账**（与我这批改动无关：我没有动 `renderPrompt`／材料口，只动了 `log-block` 的窗口切法）。
下一单：照 `reply.ts:725-800` 的现契约重写 `h105` 的夹具，并把「六段齐全＋第一轮记忆段「（本轮无）」」写成断言；
若重写期间发现装配面确实缺段，那就是产品问题，届时另立卡。

**2026-12-01 第二轮探针（把根因又推进一层，仍未修）**
- 探针 1 `_tmp/probe-h105.mjs`：同一夹具直接调 `composeReplyFromReadings` ⇒ 抛 `组话缺状态断面：s11 无读数`，
  尽管夹具给了 `s11:{status:'produced',value:{profile:NEUTRAL_EXPRESSION_BASELINE}}`（`expression-derivation.ts:105` 确有此常量）。
- 探针 2 `_tmp/probe-h105b.mjs`：用 **Proxy 记录 readings 的取值** ⇒ 不再抛错，但
  **六段标题一个都没有**、system 只有 456 字；取值顺序 `s15,s14,s6,s7,s3,s11,s12,s5`
  ⇒ **六段材料都被读了，最终 prompt 却不是 `renderPrompt` 拼的那份**。
- ⇒ `h105` 断言的是「`options.prompts` ⇒ `renderPrompt` 六段」这条老装配路；现函数对该夹具走的是**另一条路**，
  所以它的 B 段断言**测不到它以为在测的东西**。这不是"差不多"，是"测错对象"。
- 已立卡 **`t-mx47n303-dsqotd`**（含两条探针读数与 A/B 两种改法）。卡上写死了红线：
  **不许为了让文件变绿而放宽断言**。

## 三、建议（给所有者，不用现在答）

- `h312`：要么把 `_tmp/h302/pegs.jsonl` 重新生成（需跑 h302 的取样），要么让 T5 在缺夹具时**跳**并记读数
  （不是判绿，是明确写「没有夹具，T5 未验」）。我倾向前者——但它是历史产物，需要确认还能不能重建。
- `h277`：它是 H277 旧链的判据；R3（整理改口径）落地时这条链要么一起作废，要么把判据改到新口径。
- `h105`：装配面数据漂移，属于「老自检 vs 新形状」的欠账，建议随 R9-part2（检索接进往返）一起重立基线。
