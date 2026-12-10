# 报告 · 单轮回执累计闸（稳定性补丁）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-RECEIPT-TURN-CAP-20261206` |
| 日期 | 2026-12-06 |
| 执行者 | **lead**（本会话；署名＝实际执行者） |
| 提交 | `e2ccbd4 fix(tools): 单轮回执累计闸 3000（跨 memory.recall 调用共享；按轮重置）` |
| 结论 | 累计闸已上；单次 3000、3 跳都没动；用尽**明说**（回执＋gap＋读数）；`gate-fast` 29 步 PASS |

---

## 一 · C1／C2 三次调用的累计与每跳剩余（原始输出）

`node app/scripts/check-tool-retrieval.mjs`（T8，3 跳全用 `memory.recall`，夹具＝120 条短条目）：

```
T8 单轮累计闸（3 跳共享 3000）
  OK  三次调用都在（读数 items 三条）｜[2922,72,21]
  OK  ③ 累计内容回执 ≤3000｜content=2994 notice=21
  OK  ③b 用尽状态句不超过 3×24 字（很短，不反过来撑爆预算）｜notice=21
  OK  ① 第一次可用满（>2500 字）｜first=2922
  OK  ② 用尽后那一跳是短回执（≤80 字）｜[72,21]
  OK  用尽时明说"这一段没查"（走的是用尽路）｜exhaustedCalls=1
  OK  用尽回执就是那一句（短句，不占内容预算）｜{"tool":"memory.recall","ok":true,"chars":21,"exhausted":true}
  OK  读数 budgetRemainingChars 已低于「值得再查」的线｜6
  OK  用尽记进 gaps（不静默）｜["toolBudget:exhausted：本轮回执累计已到 3000 字上限，「memory.recall」这一段这次没查（不静默）"]
  OK  台词照常（用量尽那几跳之后仍说完）｜嗯。
```

| 跳 | 拿到多少字 | 剩余（跳后） | 说明 |
|---|---|---|---|
| 1 | 2922 | 78 | 按「先装满、再退行装下截断提示」装到单次上限内 |
| 2 | 72 | 6 | 可用＝剩余 78；装不下正文行 ⇒ 只有表头＋「还有 N 条没展开」 |
| 3 | 21（用尽句） | 6 | 剩余 6 < `MIN_USEFUL_RECEIPT_CHARS=32` ⇒ 不查，只回那一句 |

- **用尽回执原文**：`（本轮回执字数已到上限：这一段这次没查。）`（21 字，刻意短）
- **gap 原文**：`toolBudget:exhausted：本轮回执累计已到 3000 字上限，「memory.recall」这一段这次没查（不静默）`

T9 再从工具层直测「预算已花光 ⇒ 不查」：

```
T9 预算已用光（工具层直测）
  OK  预算用光 ⇒ 回执就是那一句｜{"tool":"memory.recall","ok":true,"chars":21,"exhausted":true}
  OK  预算用光 ⇒ 不再检索（库一次都没再取）｜libraryReads=0
  OK  预算用光 ⇒ 记一条 gap｜["toolBudget:exhausted：…"]
  OK  预算用光 ⇒ 读数 budgetExhaustedCalls=1｜1
  OK  预算用光 ⇒ 台词照常（这一轮不被工具打断）｜好。
```

**口径说明（要如实记）**：「累计 ≤3000」按**内容回执**算（2994）。用尽后会多一句 21 字的状态句，
它**不占内容预算**（否则永远无法「明说」）；单条上限、3 跳、`TOOL_RECEIPT_BUDGET_CHARS=3000` 都没变。
若要求「含状态句也 ≤3000」，需要把预算预留 3×21 字（改一个常量，本单没做——裁决是「只打累计闸」）。

## 二 · C3 预算按轮重置（不跨轮泄漏）

```
C3 预算按轮重置
  OK  第一轮用光 ⇒ remaining=0｜remaining=0
  OK  下一轮（新上下文）重新 3000｜remaining=3000
  OK  两轮的预算互不影响（第一轮不泄漏）
```

闸的位置：`adapters/tool-context.ts:createReceiptBudget`——**每次装配工具上下文＝新的一轮**；
同一轮里 action 步骤与出话工具步共用同一份预算对象（`ui-api-turn-reply.ts` 只装配一次）。

## 三 · C4 不变的部分

- 不调工具／直答：读数 `tools.calls=0 / batches=0`，0 回执（T2／T3 仍绿）；
- 找人：`check-handoff.mjs` ⇒ `RESULT: ALL OK`（78 项，含 ⑧ 送出／剔行／缺口／提示词）；
- `TOOL_STEP_LIMIT=3`、`TOOL_RECEIPT_BUDGET_CHARS=3000`、注册表四件：T6／T7 仍绿。

## 四 · C5 测试（新增／保持）

`check-tool-retrieval.mjs` 从 28 项增到 **46 项**：新增 T8（累计）、T9（用尽路）、C3（按轮重置）；
原 T6（单次 3000）保持；`check-tool-registry.mjs` ⇒ `TOOL-REGISTRY PASS`（T2 的 3000 口径不变）。

```
RESULT: ALL OK｜checks=46
TOOL-RETRIEVAL PASS checks=46
```

## 五 · C6 门禁与边界

| 项 | 结果 |
|---|---|
| `gate-fast` | **PASS（29 步；89.1s）** |
| `check-ui` | **PASS** |
| `check-code-health` | 无新超线：`① 越线=77;新超线=[];变长=[]`；`② 债额=112;新超线=[];变长=[]` |
| `app/data` 0 diff | ✅（`git diff --stat app/data \| wc -l` → `0`） |
| 档案不动 | ✅（只改 `app/**` 与 `team/**`） |
| 成品 | `build-product.mjs` 已重建；假模型 × 真数据流冒烟：`readings.toolPath`／`memorySlice` 在、`toolPath` 增 `budgetRemainingChars`／`budgetExhaustedCalls`、旧 `retrievalLoop` 仍无 |

`check-memory-recall-round` 18/18、`check-memory-steer` 18/18 仍绿（回执文本改动没有破坏按块开窗与插队）。

## 六 · 动了哪些文件、为什么（`git show --stat`）

```
8 files changed, 342 insertions(+), 86 deletions(-)
```

| 文件 | 为什么 |
|---|---|
| `core/tools/receipts.ts`（**新增 143 行**） | 回执字数口径（单次 3000＋单轮累计）从 `recall-tools.ts` 抽出——后者被本单改到 421 行，超 400 行线；常量从这里转出，调用方 import 不变 |
| `core/tools/recall-tools.ts` | 用预算口：每跳可用＝min(3000, 剩余)；剩余 < 32 走用尽路；按实际字数扣 |
| `core/tools/registry.ts` | 新增 `ReceiptBudget` 类型入 `RetrievalToolContext`；执行器暴露 `budget()`、给结果打 `budgetExhausted` 标记 |
| `core/tool-steps.ts` | `ToolStepResult.budgetExhausted`、`ToolStepExecutor.budget`（读数用） |
| `core/reply.ts` | 工具路读数增 `budgetRemainingChars`／`budgetExhaustedCalls`；撞闸记 gap；包工具的 helper 抽到模块级（把 `composeReplyFromReadings` 压回登记线内） |
| `adapters/tool-context.ts` | 每轮新建预算（缺省 3000），注入工具上下文 |
| `app/scripts/check-tool-retrieval.mjs` | T8／T9／C3 共 18 项新断言 |
| `team/RETIRED-…md` | 所有者已签字（退役登记生效） |

## 七 · 残余风险

1. **本地档 1600 装不下 3000 的单轮总量**——派单已列为已知残留，本单不修（动态／档位感知留到以后）。
2. 「用尽状态句」不占内容预算（见 §一末说明）；要严格含提示 ≤3000 需预留 3×21 字。
3. 文本块（`[[tool]]`）那条路另建一份工具上下文 ⇒ 与 function calling 共享同一轮预算只在
   action＋出话这两步之间成立；两种调用混在同一轮属罕见路径，未额外接线。
