# 报告 · agent 工具注册表 ＋ 四件固定工具

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-AGENT-TOOLS-20261206` |
| 执行者 | `tool-registry` |
| 日期 | 2026-12-06 |
| 结论 | R／T／P／E／C 交付；**第 6 步（旁路退役）未做**，影响面见 §8 |
| 验证 | tsc／code-health／gate-fast 29 步／model-reasoning／build-product 冒烟／check-ui／check-tool-registry 全绿；r97 缺输入路径已修 |

---

## 1. 提交（按组）

| 组 | hash | 内容 |
|---|---|---|
| R | `193e6bf` | `core/tools/registry.ts`（ToolDefinition／createToolRegistry／toolStepExecutorOf）＋ `ToolResult.content`（可选） |
| T | `748e512` | 产品注册表四条固定成员；`recall-tools.ts`（三件只读）；adapter 接线（tool-context／diary-read／reply／handler／action） |
| P | `ca594ca` | L0／kinds／prompt-layers-wire 的清单与示例改为注册表来源；`spec-her-tools.md` 改四件＋交接 |
| E | `bf99de0` | `app/scripts/check-tool-registry.mjs`（E1／E2＋T 读数） |
| C | `3d8ace2` | `r97-turn-context-check.mjs` 缺 `abc-raw.json` 明说缺输入，不抛 TypeError |

`tool-steps.ts` **本次零改动**（见 §5 E2 的 `git diff` 证据）；R 组只加注册表与其执行器适配。

---

## 2. R1–R4：注册表源码面与 tool-steps 接法

### R1 一条 = id／schema／permission／failure／promptLine／execute

`app/src/core/tools/registry.ts`：

```ts
export interface ToolDefinition {
  readonly id: string;
  readonly schema: LlmToolSpec;
  readonly permission: ToolPermission;   // 'read' | 'write'
  readonly failure: string;
  readonly promptLine: string;
  readonly promptOrder?: number;
  readonly execute: (call, context) => ToolResult;
}
```

`createToolRegistry(defs)` 返回 `{ specs(), promptLines(), has(), ids(), executeOne(), executeMany() }`；
**没有 `enabled`、没有 unload**。`promptLines()` 只按 `promptOrder` 排序，不另存一份数组。

### R2 tool-steps 只认注册表

`core/tool-steps.ts` 仍只接受注入的 `ToolStepExecutor`；注册表用 `toolStepExecutorOf(registry, context)`
产生 `specs`（逐字 `registry.specs()`）与 `execute`（解析参数 → `registry.executeOne` 按 id 分派）。
循环里**没有**任何工具名、参数名或权限判断（文件未改，行为逐字不变）。

### R3 四条固定

`app/src/core/tools/product-registry.ts`：

```ts
export const PRODUCT_TOOL_DEFINITIONS = Object.freeze([
  editCognitionDefinition,   // edit_cognition
  memoryRecallDefinition,    // memory.recall
  cognitionReadDefinition,   // cognition.read
  diaryReadDefinition,       // diary.read
]);
export const PRODUCT_TOOL_REGISTRY = createToolRegistry(PRODUCT_TOOL_DEFINITIONS);
```

`ids()` 实测：`edit_cognition,memory.recall,cognition.read,diary.read`。
`edit_cognition` 的 schema 逐字搬自 `adapters/tool-turn.ts`，执行仍委托 `model-tools.ts:executeTool`
⇒ function calling 与 `[[tool]]` 文本块共用同一执行器。`tool-turn.ts` 现只做兼容转出。

### R4 加工具只加条目

E1 实测：只加一条定义（schema＋promptLine＋execute）⇒ `specs()`／`promptLines()` 出现、`executeOne` 可跑；
不改 `tool-steps.ts`、不改任何提示词文件。见 §5。

---

## 3. T1–T4：四件工具的正／负向（原文）

探针：`node app/scripts/check-tool-registry.mjs`（完整输出末尾为 `TOOL-REGISTRY PASS`）。

| # | 判据 | 读数（原文摘要） |
|---|---|---|
| T5 | 未注册工具拒并点名 | `不认识这个工具「note.write」（已注册：edit_cognition／memory.recall／cognition.read／diary.read）；未注册的工具不执行，也不拿别的工具顶替` |
| T1 | `edit_cognition` 行为不变 | `ok T1 edit_cognition 经注册表执行（便签落盘）`；`ok T1 edit_cognition 权限表未变：memory 不在可改范围`（`type=memory` ⇒ `记忆不在其中`） |
| T2 | `memory.recall` 正向 | keyword=`下雨` ⇒ hit `m1`，回执含 `那天下雨，他来看我。`；回执 ≤3000 字 |
| T2 | `memory.recall` 负向 | keyword=`完全不存在的词` ⇒ `没有相关内容（查过：完全不存在的词；原因：检索词「完全不存在的词」在 2 条候选里 0 条命中（不按「最近条目」补位））` |
| T2 | 回执预算 | `ok T2 回执不超 3000 字`（`TOOL_RECEIPT_BUDGET_CHARS === MAX_RECEIPT_CHARS === 3000`） |
| T3 | `cognition.read` part=self | 只回 `self:'我叫蓝安安'`；`aboutHim`／`notes` 不出现 |
| T3 | 省略 part＝全部 | `{self:'我叫蓝安安', aboutHim:'他常熬夜', notes:[…]}` |
| T3 | 无 `work` | `ok T3 cognition.read 不返回 work（#81 已删）`（view 里无该键、回执无 `"work"`） |
| T3 | 非法 part | `part='work'` ⇒ `[cognition] part 只认 self／about-him／notes（读到 "work"）；不给＝整份` |
| T4 | `diary.read` from／to | `from=2026-12-01,to=2026-12-31` ⇒ 1 条（`2026-12-01`） |
| T4 | `diary.read` keyword | keyword=`医院` ⇒ `2026-12-01`，回执含 `医院走廊很冷` |
| T4 | 无命中 | keyword=`不存在的日记词` ⇒ `empty:true` ＋ `没有相关内容（查过：…；原因：…）` |

> 多跳：`memory.recall` 单次只查一次；连续查＝多次 `tool_calls`，步限仍是 `TOOL_STEP_LIMIT=3`（未改）。
> `cognition.read` 的 `part` 同时支持单值与数组；数组按块合并，不返回 `work`。
> `diary.read` 的 `from`／`to` 是闭区间（`YYYY-MM-DD` 字典序），关键词走既有 `searchDiary`。

---

## 4. P1/P2：只有一份清单

### P1 L0 生成来源

`app/src/core/prompt/l0.ts`：

```ts
PRODUCT_TOOL_REGISTRY.promptLines().join('\n\n')
```

`RULES_AND_TOOLS` 常量已删；`rulesAndTools()` 只拼「你要做的」＋注册表 `promptLines()`＋「找人」块。
`app/src/adapters/prompt-layers-wire.ts` 的稳定层 `TOOLS_TEXT` 同样用
`PRODUCT_TOOL_REGISTRY.promptLines()`。

全仓搜「查心云」：提示词里的工具条目只剩注册表来源（`core/tools/recall-tools.ts` 的 schema/说明与
`promptLine`）；其余命中是 `idle/materials.ts`／`idle-wire.ts` 的旧注释，不是工具清单。

```
app/src/core/tools/recall-tools.ts:237:  '查心云',
```

工具块示例也只一处：

```
app/src/core/tools/product-registry.ts:22:export const TOOL_BLOCK_EXAMPLE = '[[tool]]{"tool":"edit_cognition",...}[[/tool]]';
```

`core/prompt/kinds.ts` 与 `prompt-layers-wire.ts` 都 import 这个常量。

### P2 不再承诺未注册工具

- L0／稳定层的四件与 `PRODUCT_TOOL_REGISTRY` 完全一致；`cognition.read`／`diary.read` 已是真工具；
- 「找人」保留为**交接文本**（`l0.ts:HANDOFF_BLOCK`、`retrieval-loop.ts:handoffAskSection`），不在注册表；
- `tool-action.ts` 的短提示词也从 `registry.ids()`／`promptLines()` 生成，不再写「工具只有 edit_cognition」。

### P3 规格 diff

`team/spec-her-tools.md` 从「六件」改为「四件＋交接」：
`memory.recall`／`cognition.read`（无 work）／`diary.read`／`edit_cognition`；
明写 `note.write` 并入 `edit_cognition`、`hand.dispatch`／`hand.status` 删除、交接不是工具。
（提交 `ca594ca`；`git show ca594ca -- team/spec-her-tools.md` 可看逐行 diff。）

---

## 5. E1／E2：两次读数

探针 `app/scripts/check-tool-registry.mjs`（`bf99de0`）原文：

```
[1] 产品注册表
  ok  产品注册表恰四件
  ok  四条都是固定成员（定义里没有 enabled／unload 字段）
  ok  specs() 与条目一一对应（4 条，id 与 schema.name 一致）
  ok  promptLines() 四块（读／写／意思各三行）
  ok  注册表没有启用/停用开关（对象只有查询与执行方法）
  ok  回执预算与检索循环同一口径（3000）
[2] E1 加测试工具（循环与提示词 0 改动）
  ok  E1 specs() 含测试工具
  ok  E1 promptLines() 含测试工具
  ok  E1 executeOne 能跑
  ok  E1 循环执行了测试工具（第二次调用前有 tool 回执）
  ok  E1 结果回灌进消息流（role=tool，内容＝工具回执）
[3] E2 删测试工具
  ok  E2 specs() 不含测试工具
  ok  E2 promptLines() 不含测试工具
  ok  E2 其余四件原样（ids 未变）
[4] 循环与提示词代码 0 改动
  ok  E1/E2 未改 tool-steps.ts／提示词文件（git diff 为空）
```

E1 的做法：`createToolRegistry([...PRODUCT_TOOL_DEFINITIONS, echo.test])`，用假 `Llm` 第一次回
`tool_calls`、第二次回台词；断言第二次消息流里有 `role:'tool'`、`toolCallId:'call-1'`、内容＝测试工具回执。
E2 只去掉该条目，schema 与 promptLines 同步消失。
`git diff HEAD -- app/src/core/tool-steps.ts app/src/core/prompt app/src/adapters/prompt-layers-wire.ts app/src/adapters/tool-action.ts`
为空 ⇒ 循环与提示词代码 0 改动。

---

## 6. C1：r97 缺输入

修复前：`_tmp/r97/abc-raw.json` 不在时，`abc.md` 生成处 `raw.sentence` 抛
`TypeError: Cannot read properties of null (reading 'sentence')`；成本段另有一处
`String(dBefore.callCount)` 空引用（`String(dBefore?.callCount)` vs `String(dBefore.callCount)`）。

修复后（`3d8ace2`）实跑（缺 `abc-raw.json`、缺 cost 采集件）：

```
EXIT=1
PASS_COUNT=23
TYPEERROR_COUNT=0
FAIL ⑤ 真模型三组都在、都 200
FAIL ⑤ B 组（两帧）…
FAIL ⑤ C 组（forced-off）…
FAIL ⑤ C2 组（0 命中）…
FAIL ⑤ B 组台词判据…
FAIL ⑤ 三组台词都非空…
FAIL ③ 成本采集件在（改前／改后各一份）
```

⑤ 的明细原文第一行：

```
缺输入：_tmp/r97/abc-raw.json 不在 ⇒ 先跑 node app/scripts/r97-real-model.mjs
```

①–④ 全部 PASS（23 条）；无 TypeError。③ 另红是因为 `cost-before.json`／`cost-after.json` 也缺
（独立输入，不属 C1），现按缺值渲染，不再炸。

---

## 7. 验证原文（最终 HEAD）

```text
node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
（无输出，exit 0）

node app/selfcheck/check-code-health.mjs --json _tmp/ch-tools.json
PASS  ① 单文件 ≤ 400 行 … 越线=78;新超线=[];变长=[];陈旧登记=[]
PASS  ② 单函数 ≤ 80 行 ＋ 棘轮 … 函数=6262;债额=115;新超线=[];变长=[];陈旧登记=[]
PASS  ③④⑤⑥⑦⑧

node app/scripts/gate-fast.mjs
GATE-FAST PASS（93.8s；29 步）

node app/scripts/check-model-reasoning.mjs
MODEL-REASONING PASS

node app/scripts/build-product.mjs
[10/10] 冒烟通过（三步：/health 200 → /v1/models 200 → /app/open 200）；服务已杀；日志 _tmp\b10\smoke-2026-12-06T14-22-13-622Z.log
[build-product] 完成：product/ 已是当前 dist＋data＋ui＋prompts 的镜像。

node app/scripts/check-ui.mjs
RESULT: UI CHECK PASS

node app/scripts/check-tool-registry.mjs
TOOL-REGISTRY PASS
```

`app/data/**`：build-product 会写 `app/data/source-lines.json`，验证后已 `git checkout` 恢复；
`git diff --stat -- app/data` 为空（0 件）。`product/**` 仅由 `build-product`（未加 `--fresh`）生成，
未手改。

### `git show --stat`

```text
193e6bf feat(tools): 新增工具注册表（固定成员，无启停）
 app/src/core/tools/model-tools.ts |  12 ++-
 app/src/core/tools/registry.ts    | 149 ++++++++++++++++++++++++++++++++++++++
 2 files changed, 160 insertions(+), 1 deletion(-)

748e512 feat(tools): 产品注册表四件固定成员，补齐 cognition.read／diary.read
 app/scripts/check-model-tools.mjs       |   4 +-
 app/src/adapters/cognition-read.ts      |  20 +++
 app/src/adapters/diary-read.ts          |  52 ++++++
 app/src/adapters/tool-action.ts         |  28 ++--
 app/src/adapters/tool-context.ts        |  55 ++++++
 app/src/adapters/tool-turn.ts           |  36 +---
 app/src/adapters/ui-api-turn-handler.ts |  27 ++-
 app/src/adapters/ui-api-turn-reply.ts   |  47 ++----
 app/src/core/tools/product-registry.ts  |  74 +++++++++
 app/src/core/tools/recall-tools.ts      | 286 ++++++++++++++++++++++++++++++++
 10 files changed, 547 insertions(+), 82 deletions(-)

ca594ca docs(prompt): 工具清单单一来源（注册表 promptLines），规格改为四件＋交接
 app/src/adapters/prompt-layers-wire.ts |  18 +++---
 app/src/core/prompt/kinds.ts           |   4 +-
 app/src/core/prompt/l0.ts              |  58 ++++++++---------
 team/spec-her-tools.md                 | 115 ++++++++++++++++-----------------
 4 files changed, 94 insertions(+), 101 deletions(-)

bf99de0 test(tools): 注册表探针（E1 加测试工具／E2 删测试工具／T 组读数）
 app/scripts/check-tool-registry.mjs | 177 ++++++++++++++++++++++++++++++++++++
 1 file changed, 177 insertions(+)

3d8ace2 fix(instruments): r97 缺 abc-raw.json 时明说缺输入，不再 TypeError
 app/scripts/r97-turn-context-check.mjs | 11 +++++++----
 1 file changed, 7 insertions(+), 4 deletions(-)
```

---

## 8. 没做到／有疑虑（逐条）

### 8.1 第 6 步「旁路退役」未做（主要未完成项）

**现状**：`cli/serve.ts` 仍设 `retrievalLoop: {}`，`core/reply.ts:1023` 仍调 `runRetrievalLoop`；
`need/queries/why` 相位还在，`memory.recall` 工具与这条旁路**并存**。

**为什么停手**：按派单第 6 步的止损条件，退掉它会改变「四件工具行为不变」以外的说话行为：

1. **每轮提示词变**：`roundSystemPrompt = fixed + judgeRulesSection + retrievalAskSection`
   （`retrieval-loop.ts:169`）会整段消失；system 字数、前缀缓存、judge 口径都变；
2. **调用次数变**：现在 need=true 是「① 请求 → ② 检索 → ③ 台词」两次模型调用；
   退成工具后只剩一次带 tools 的出话（或行动步骤＋出话），本轮成本读数（`readings.retrievalLoop.modelCalls`、
   `_tmp/r93` 轮档）全部失真；
3. **「找人」会断**：`handoffAskSection()` 与 `deliverHandoffOf` 挂在检索循环入参上；退掉后需要把门铃
   重接到工具路径，否则派单要求的「找人交接保留」不再生效（代码注释里已有「产品现状没开循环」的旧坑）；
4. **回执预算／多跳口径变**：现在 3000 字 / 6 跳 / 每跳 3 查询由循环管；退成工具后受 `TOOL_STEP_LIMIT=3`
   管，语义不同；
5. 以上都超出 T1–T4「工具行为不变」的范围 ⇒ 按指示**优先交付 R/T/P/E/C，第 6 步标未做**。

**当前风险**：两套检索路径并存。模型既可以用 `memory.recall` 工具，也可能被 `retrievalAskSection`
要求写 `{need,queries,why}`。这不是数值变化，但可能出现「同一轮既请求检索又调工具」的重复检索。
建议下一步单独开一张单决定：先退旁路还是先给旁路加「已由工具检索过」的去重闸。

### 8.2 `MODEL_TOOL_NAMES` 仍在

`core/tools/model-tools.ts:MODEL_TOOL_NAMES` 仍是 `['edit_cognition']`，但它是 **edit 执行器自己的守卫**，
不是产品清单；产品清单只有 `PRODUCT_TOOL_REGISTRY`。`check-model-tools.mjs` 已同时断言：
注册表恰四件 ＋ edit 执行器只认 `edit_cognition`。若验收要求「仓库里只能出现一次工具名」，这里需要再裁。

### 8.3 diary 数据源与封存

`diary.read` 的产品料由新 `adapters/diary-read.ts` 读 `app/runtime/diary/<YYYY-MM-DD>.md`；
**封存日没有产品落点**，所以 `sealedDates: []`（不假装有）。若以后有封存表，需要给这个读口接上。

### 8.4 工具名带点

`memory.recall`／`cognition.read`／`diary.read` 按规格用点号。本地端点原样透传、不做校验；
若某天真接 OpenAI 兼容端点且该端点拒绝 `name` 里的点，需要改成下划线（这会改规格里的机读名）。

### 8.5 文本块路径也支持了四件

`ui-api-turn-handler.ts` 的 `[[tool]]` 路径现在也走同一注册表（不只 `edit_cognition`）。
这是「同一执行器」的自然结果，但属于行为扩展：旧模型若在文本块里写 `memory.recall` 现在会真的检索，
不再按未知工具拒绝。已在探针 T5 里验证未注册工具仍被拒。

### 8.6 未跑

- `gate-fast` 29 步已过；全量 `gate.mjs` 未跑（派单只要求 fast）；
- `r97` 的 ③／⑤ 需要 `_tmp/r97/cost-before.json`、`cost-after.json`、`abc-raw.json` 才能全绿；
  本次只验证「缺输入不 TypeError、①–④ 可独立跑」；
- 真模型多跳未跑（T2 的 3000 字预算用夹具验证）。

---

## 9. 一句话

四件固定工具已在注册表里；加/删工具只动注册表条目，循环与提示词代码 0 改动；
旧 `edit_cognition` 行为逐字未动，`app/data` 0 diff；旁路退役按要求停手并登记影响面。


---

## 10. Lead 独立验收（2026-12-06）

**探针（我自写，不复用 `check-tool-registry`）：12/12 PASS**

```
PASS 四条固定成员（顺序无关）｜["edit_cognition","memory.recall","cognition.read","diary.read"]
PASS specs 与 ids 一一对应
PASS promptLines 四条且提到四件｜["查心云","查认知层","查日记","贴便签"]
PASS 未注册工具被拒且点名已注册｜hand.dispatch
PASS edit_cognition list 便签
PASS edit_cognition 拒绝 type=memory（记忆不在可改范围）
PASS memory.recall 未注入 ⇒ 空（不编）
PASS memory.recall 无命中 ⇒ 空 + 原因
PASS cognition.read self 空 ⇒ 如实空
PASS cognition.read part=work 不返回（#81）
PASS diary.read 无命中 ⇒ 空 + 没找到
PASS 执行器抛异常 ⇒ 收成失败结果（不关本轮）
LEAD-TOOLS PASS
```

**我自己发现并修的一处**：`diary.read` 无命中时回执只有「没有相关内容（…）」，不合 T4「空＋一句**没找到**」
⇒ 已改（空命中统一前缀「没找到。」），提交 `0788067`。

**全量验证（Lead 实跑）**：

```
check-code-health ① 文件=1032;越线=78;新超线=[];变长=[];陈旧登记=[]  → PASS
check-code-health ② 函数=6262;债额=115;新超线=[];变长=[];陈旧登记=[] → PASS
check-tool-registry  → TOOL-REGISTRY PASS
gate-fast            → GATE-FAST PASS（100.0s；29 步）
check-model-reasoning→ MODEL-REASONING PASS
build-product        → 冒烟通过（/health 200 → /v1/models 200 → /app/open 200）
check-ui             → RESULT: UI CHECK PASS
app/data             → 0 diff
```

**第 6 步（旁路退役）的结论：接受停手，不硬改。** 报告 §8 的影响面我逐条核过（`roundSystemPrompt` 整段消失、调用次数与
`readings.retrievalLoop.modelCalls` 失真、「找人」挂在循环入参上、3000 字／6 跳预算换成 3 步、超出 T1–T4）。
现在 `memory.recall` 工具与检索旁路**并存**：同一轮可能既请求检索又调工具——这必须由单独一单先定"先退旁路还是先加去重闸"。

**另外两条要点**：

- §8.5 的「文本块路径也支持四件」是**行为扩展**（旧模型在 `[[tool]]` 里写 `memory.recall` 会真的检索），已如实登记；不是本单 T1–T4 要求，属于注册表接线的自然结果。
- `diary.read` 的封存日目前没有产品落点（`sealedDates: []`）；接封存日要另单。
