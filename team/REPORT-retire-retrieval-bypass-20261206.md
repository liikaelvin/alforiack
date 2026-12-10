# 报告 · 退掉检索旁路，工具-only（T2 收口）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-RETIRE-RETRIEVAL-BYPASS-20261206` |
| 日期 | 2026-12-06 |
| 执行者 | **lead**（本会话；署名＝实际执行者） |
| 提交 | `244081d refactor(retrieval): 退掉检索旁路，检索只经 memory.recall 工具（T2 收口）` |
| 结论 | **旁路退干净**：产品路径 0 处 `runRetrievalLoop`／`retrievalLoop`／结构化请求；检索只经 `memory.recall` 工具；找人／插队／判据段全部保留；`gate-fast` 29 步 PASS |

---

## 一 · B1 产品路径 0 命中（原始输出）

```
$ grep -n "runRetrievalLoop\|retrievalLoop" app/src/cli/serve.ts app/src/core/reply.ts app/src/adapters/ui-api*.ts
app/src/core/reply.ts:47:// 本件不再有「先问要不要查、再检索、再说话」的旁路相位（`runRetrievalLoop` 已删除）。
app/src/adapters/ui-api-turn-readings.ts:311:  // （旧 `readings.retrievalLoop` 已删：它记的是旁路的相位，旁路没了，留着就是死字段）。

$ grep -n "need:\|queries:\|why:" app/src/cli/serve.ts app/src/core/reply.ts app/src/adapters/ui-api-turn-*.ts
（只有 s3／s7／sediment／信念链等**与检索无关**的 `why` 字段；无结构化请求）
```

⇒ 两处命中都只是**历史说明注释**；可执行代码 0 命中。`core/retrieval-loop.ts`（877 行）整件删除。

## 二 · B2 检索只经工具（脚本化模型的调用／检索次数）

新仪器 `app/scripts/check-tool-retrieval.mjs`（28 项，仓根可复跑；模型口＝确定性桩）：

| 场景 | 模型调用 | 检索（库被取）次数 | 读数 |
|---|---|---|---|
| 调 `memory.recall` 一次 | 2（工具一跳＋台词） | **1** | `tools.calls=1 batches=1 receiptChars=116` |
| 不调工具 | 1 | **0** | `tools.calls=0 batches=0` |
| 直答（不带 tools） | 1 | **0** | 无 `tools` 格（缺席） |
| 同一轮伪造「工具已查＋旁路又查」 | — | — | **判红**（I3；见下） |

原始末行：`TOOL-RETRIEVAL PASS checks=28`。

## 三 · B3 提示词（`roundSystemPrompt` 前后）

- `roundSystemPrompt`／`retrievalAskSection`／`parseStructuredRequest` **随整件删除**；产品 system 里不再有
  「=== 这一轮先决定：要不要查记忆？查什么？ ===」这一段（`grep 这一轮先决定 app/src` = 0 命中）。
- **判据段保留**：`core/retrieval-judge.ts:judgeRulesSection()` 由 `core/reply.ts` 直接拼进两条出话路的 system
  （`check-handoff.mjs` ⑧「判据段两条路都在」两条 OK）。
- **工具清单只来自注册表**：`core/tools/product-registry.ts` 四条固定成员（无第五件；`memory.recall` 的描述里补了
  「时段键整段翻」这一句，教她能用这个参数值——不加参数、不加工具）。

## 四 · B4 找人（硬闸）原始输出

`node app/scripts/check-handoff.mjs`（78 项 OK，末行 `RESULT: ALL OK`）第 ⑧ 段改测**出话层唯一那条路**：

```
OK  送出去一条（同一个会话）
OK  台词里那行被剔掉，其余逐字保留｜今天有点累。
OK  读数 used 里带 handoff（这一轮真送了出去）｜s6,s7,s3,s11,s12,handoff
OK  给位置也送（abs path 当位置，不当字）
OK  送失败 ⇒ 如实记缺口、这一轮照旧（不 500）｜…,handoff:门铃拒收（HTTP 401）
OK  负控制：没给通道 ⇒ 不认那行（当普通台词，不静默丢内容）｜〔找人〕办一下
OK  通道在 ⇒ system 里教了「〔找人〕」怎么写
OK  负控制：通道不在 ⇒ 那一段一个字都没有
OK  判据段（推理 vs 编造）两条路都在（B3：judge 段保留）
```

回话那条路（门铃推回 → 作为一条 user 消息）在第 ④⑫ 段原地测着，未改口径、仍全绿。

## 五 · B5 预算与多跳（**这里有一项要所有者选**）

- **回执**：`TOOL_RECEIPT_BUDGET_CHARS = 3000`，仍是唯一一份常量（原 `MAX_RECEIPT_CHARS` 已随旁路删除）；
  超了明说「还有 N 条这次没展开」。
- **步数**：沿用 `TOOL_STEP_LIMIT = 3`（`core/tool-steps.ts`），读数 `tools.batches` 现算；
  **用尽不静默**：到顶还在要工具 ⇒ `gaps` 里 `toolSteps:exhausted：步数上限 3 跳已用尽，最后一跳还有 N 条…`
  ＋ 读数 `tools.exhaustedPending=N`；若这一跳一个字都没说出来，再**不带工具**要一次台词（记 `toolSteps:retry-without-tools`）。
- ⚠️ **多跳从 6 变 3**：旁路曾是 `MAX_RETRIEVAL_HOPS = 6`，工具路是 3 跳。**不静默**——请所有者三选一：
  1. 保持 3 跳（现状；多跳＝多次 `memory.recall` 调用）；
  2. 把 `TOOL_STEP_LIMIT` 调到 6（一处常量，改完跑门禁）；
  3. 工具内部批量（一次调用查多个关键词）——要改 schema，本单**没做**。
  在所有者拍板前，上面的用尽提示会让模型和读数都看得见「还有没查的」。

## 六 · B6 `/turn` 读数（前后）

| 前 | 后 |
|---|---|
| `readings.retrievalLoop = {decision, need, why, queries, hitIds, miss, receipt, outcome, modelCalls, prompts, …}` | `readings.toolPath = {calls, ok, failed, batches, receiptChars, exhaustedPending, items}` |
| — | `readings.memorySlice = {file, entries, note, gaps}` |

成品路径实测（`check-dataflow-fake.mjs`，假模型 × 真数据流，跑 `/turn`）：

```
ok  readings.toolPath 在（工具路读数）
ok  readings.memorySlice 在（工具的记忆切片）
ok  旧 readings.retrievalLoop 已删（不再引用死字段）
[工具路] calls=0 batches=0 receiptChars=0 exhausted=null｜记忆切片 entries=24
DATAFLOW-FAKE PASS：建档链、对话、落盘全部推进
```

## 七 · I1–I3 仪器

- **I1**：`r93`／`r97`（及其同族的 `r94-*`／`r95-*`／`r96-*`，共 **13 件**）**书面退役**，登记在
  `team/RETIRED-retrieval-loop-instruments-20261206.md`（逐件写「测什么／为什么退役／现在谁测」；**签字栏留空待所有者确认**）。
- **I2**：随退役一并失效（r97 已删）——原文「缺输入不许 TypeError」那条判据没有对象了。
  替代：新仪器全部**缺输入即报缺**（`check-tool-retrieval` 不依赖任何 `_tmp` 输入件；`check-memory-recall-round`
  在「没给 blockRecall」时走关键词路、不抛）。
- **I3**：新增「同一轮不双查」负控（`check-tool-retrieval.mjs` T4）：

```
OK  正控：只有一条工具检索 ⇒ 绿
OK  负控①：伪造「工具已查＋旁路又查」⇒ 红｜旁路又查了 1 次（旁路已退役，任何一次都是双查）
OK  负控②：同一轮工具查两次 ⇒ 红｜工具查了 2 次（同一轮应当只查一次）
```

## 八 · G1／G2／G3 门禁与边界

| # | 结果 | 证据 |
|---|---|---|
| G1 gate-fast | **PASS（29 步；91.0s）** | `GATE-FAST PASS（91.0s；29 步）` |
| G1 check-ui | **PASS** | `RESULT: UI CHECK PASS` |
| G1 code-health | 无新超线 | `① 越线=77;新超线=[];变长=[];陈旧登记=[]`；`② 债额=112`（**115 → 112**，删掉 3 条陈旧登记） |
| G1 app/data 0 diff | ✅ | `git diff --stat app/data \| wc -l` → `0` |
| G1 档案不动 | ✅ | `archives/**` 无改动（本次只改 `app/**` 与 `team/**`） |
| G1 成品 | 已重建 | `node app/scripts/build-product.mjs` ⇒ `product/` 已是当前镜像；冒烟见上（dataflow-fake） |
| G2 五件工具负控 | ✅ | `注册表仍是四件（没有第五件）`：`edit_cognition／memory.recall／cognition.read／diary.read` |
| G2 cognition.read／diary.read | 行为不变 | `check-tool-registry.mjs` T3／T4 全绿 |
| G3 不改数值／记忆／世界 | ✅ | `app/data` 0 diff；`core/retrieval-tools.ts`／`memory/**`／世界侧一字未改 |

其他自检：`check-tool-registry.mjs` ⇒ `TOOL-REGISTRY PASS`；`check-memory-recall-round.mjs` ⇒ `18/18 PASS`；
`check-memory-steer.mjs` ⇒ `18/18 PASS`；`check-handoff.mjs` ⇒ `ALL OK`（78 项）；`check-tool-retrieval.mjs` ⇒ `28/28`。

## 九 · `git show --stat` 与「动了哪些文件、为什么」

```
42 files changed, 801 insertions(+), 4991 deletions(-)
```

| 文件 | 为什么 |
|---|---|
| `core/retrieval-loop.ts`（**删 877 行**） | 旁路本体 |
| `core/reply.ts` | 删 `retrievalLoop` 选项／`runWiredRetrievalLoop`／检索读数；判据段直接拼进两条出话路；`steer` 注入点 |
| `core/tool-steps.ts` | 步数用尽显式出口（`ToolStepHooks.onExhausted`，不静默） |
| `core/tools/recall-tools.ts` | 回执预算唯一份；时段键整段翻（复用按块开窗）；无命中/空块回执点名 |
| `core/tools/registry.ts` | `RetrievalToolContext.blockRecall`（块键取料口） |
| `core/handoff-request.ts` | `handoffAskSection` 搬到这里（与解析规则同一件，不随旁路退役） |
| `core/handoff-line.ts`／`core/steer.ts`／`core/retrieval-round.ts` | 只改注释（指向新的唯一出处） |
| `cli/serve.ts` | 不再给 `retrievalLoop: {}` |
| `adapters/ui-api-{config,turn-layers,turn-reply,turn-readings,turn-handler}.ts` | 检索配置收掉；记忆切片改成「给工具备的切片」；读数换 `toolPath`／`memorySlice` |
| `adapters/tool-context.ts` | 工具上下文接 `blockRecall` |
| 仪器 6 改 13 删 1 增 | 见 §七 |
| `selfcheck/code-health-baseline.json` | 删 3 条陈旧登记（债额 115→112） |
| `team/RETIRED-retrieval-loop-instruments-20261206.md` | 退役登记（新增） |

## 十 · 残余风险

1. **多跳 6→3**（见 §五）——等所有者选。
2. **「忘了查」**：工具清单由注册表生成、判据段保留，但模型不调工具就真的不查（这是工具-only 的定义）。
   读数 `tools.calls=0` 可逐轮核；若实测发生「该查不查」，建议下一步是提示词层面加一句硬约束，不是把旁路加回来。
3. **R93–R97 族退役后，旁路相位的回归覆盖归零**——替代覆盖见退役登记第二节；需要重建的话，底座用
   `check-tool-retrieval.mjs` 的夹具即可。
4. `check-tool-registry.mjs` 的 E1/E2 判据是「`git diff HEAD` 不含 `tool-steps.ts`」——本单动了它，
   **提交前必然红、提交后绿**（已实测 `TOOL-REGISTRY PASS`）；后续若再改 `tool-steps.ts`，该判据语义要重议。
