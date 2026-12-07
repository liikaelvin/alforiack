# 任务派发单 · 退掉检索旁路，工具-only（T2 收口）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-RETIRE-RETRIEVAL-BYPASS-20261206` |
| 日期 | 2026-12-06 |
| 派单 | Lead |
| 验收 | Lead（独立验收） |
| 裁决 | 所有者 2026-12-06 选 **A**：退旁路，只留 `memory.recall` 工具；接受说话流程/调用数/找人接线变化 |
| 性质 | **行为变化（已批）**；不改数值、不加工具 |

---

## 一 · 问题

`TASK-AGENT-TOOLS` 已把 `memory.recall` 做成工具，但旧旁路仍在：

- `cli/serve.ts:306` 仍 `retrievalLoop: {}`；
- `core/reply.ts:794` 仍 `runRetrievalLoop`；
- `core/retrieval-loop.ts` 的 `need/queries/why` 相位还在。

⇒ 模型同时看到“结构化检索请求”和工具清单，可能**重复检索**；T2“不再有特殊相位”未达。本单把它退干净。

---

## 二 · 验收

### B. 产品路径只剩工具

| # | 判据 |
|---|---|
| B1 | 产品说话路径不再构造/调用 `runRetrievalLoop`：`serve.ts` 无 `retrievalLoop: {}`、`reply.ts` 无 `runRetrievalLoop`；`need/queries/why` 在产品路径上 0 命中（注释/历史档不算） |
| B2 | 检索只经 `memory.recall` 工具：脚本化模型调该工具 ⇒ 检索**恰一次**；不调 ⇒ 不检索；直答 ⇒ 一次出话、零检索；无“工具＋旁路”双查 |
| B3 | 提示词：`roundSystemPrompt` 不再拼 `retrievalAskSection`；“要不要查记忆/查什么”那段整体消失；工具清单只来自注册表；judge 段保留 |
| B4 | **找人（handoff）不断**：`handoffAskSection`／`deliverHandoffOf` 重接到工具/出话路径；模型留一句“我找人帮帮忙”后，门铃仍能把事转述、回话仍作为一条 user 消息回来；有测试 |
| B5 | 预算/多跳写死并可见：回执 3000 字；多跳＝多次工具调用，步数上限**显式写清**（沿用 `TOOL_STEP_LIMIT=3` 或按所有者批的更高值）；预算用尽明说，不静默 |
| B6 | 读数：`readings.retrievalLoop` 删除或替换成工具路读数；`/turn` 报告不再引用旧字段；调用数/回执字数可核 |
| B7 | 旧件处理：`retrieval-loop.ts` 删除，或只保留 `memory.recall` 执行器所需的纯函数；`runRetrievalLoop` 不再被产品调用；无死代码 |

### I. 仪器

| # | 判据 |
|---|---|
| I1 | `r93`／`r97` 改为测**工具路**（工具调用→回执→台词、无重复、找人），或书面退役（所有者签字）；不许静默删 |
| I2 | `r97` 缺输入时仍明确报缺输入，不抛 TypeError；①–④ 可独立跑 |
| I3 | 新增/更新一条“同一轮不双查”的负控：伪造“工具已查＋旁路又查” ⇒ 必须红 |

### G. 门禁与边界

| # | 判据 |
|---|---|
| G1 | `gate-fast` 29 步 PASS；`check-ui` PASS；`check-code-health` 无新超线；`app/data` 0 diff；档案不动；成品冒烟 |
| G2 | 不加第五件工具；四件固定、无 enabled/unload；`cognition.read`／`diary.read` 行为不变 |
| G3 | 不改数值/记忆/世界语义；只改“检索怎么被触发”与相关提示词/读数 |

---

## 三 · 边界

1. **行为变化已批**：提示词少一段、调用数可能变少、找人接线改到工具路径——这是本单的目的，不算回归。
2. **找人不能丢**：B4 是硬闸；只退旁路、把找人弄丢 ⇒ 不合格。
3. **多跳不能偷偷砍**：原来 3000 字/6 跳；退成工具后若受 3 步限制，要在报告里明说并给所有者选（调步限或工具内部批量），不许静默变成 3 跳。
4. 不手改 `product/**`；不新增工具；不动数据。

---

## 四 · 回报

1. 署名＝实际执行者；
2. B1：`grep runRetrievalLoop／retrievalLoop／need:／queries:／why:` 的产品路径读数；
3. B2：脚本化模型的调用/检索次数（调工具 vs 不调 vs 直答）；
4. B3：`roundSystemPrompt` 前后 diff（少哪段）；
5. B4：找人测试的原始输出（留话→转述→回话进流）；
6. B5：步数/回执预算读数；
7. B6：`/turn` 读数 diff；
8. I1–I3：仪器改动或退役签字；负控原文；
9. G1：`gate-fast`、`check-ui`、code-health、`app/data` 0 diff、成品冒烟；
10. `git show --stat` 与“动了哪些文件、为什么”。

---

## 五 · 风险

- 退旁路后模型可能“忘了查”：工具清单要清楚，judge 段保留；B2 的直答/工具两路都要测。
- 找人挂在旧循环上，最容易在退旁路时弄丢：B4 先测，再收。
- 多跳口径变化是最大的隐性回归：B5 必须把“3 步还是 6 步”写成明确数字并让所有者确认。
- `r93`／`r97` 是旧循环的仪器；改它们时别把“无重复检索”这条新判据漏掉。
