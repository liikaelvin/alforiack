# 任务派发单 · agent 工具：注册表 ＋ 补齐四件固定工具

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-AGENT-TOOLS-20261206` |
| 日期 | 2026-12-06 |
| 派单 | Lead |
| 验收 | Lead（独立验收） |
| 裁决 | 所有者 2026-12-06：现有工具是最小闭环的**固定成员，不设计卸载/启停**；漏掉的 `cognition.read`／`diary.read` 顺手补；`memory.recall` 从旁路迁成工具；标准＝DSH 能力（能力，不逐字） |
| 性质 | 工具注册表 ＋ 工具化；**不改数值/对话行为** |

---

## 一 · 问题（已核）

1. **工具缺两件**：`cognition.read`、`diary.read` 在 `spec-her-tools.md` 有、在产品里**没有工具入口**；`l0.ts` 却告诉模型“可以查认知层／查日记”——空承诺。
2. **`memory.recall` 不是工具**：实现走了 `retrieval-loop` 的 `need/queries/why` 旁路；按 DSH 能力口径，它应是工具。
3. **工具表三处硬编码**：`MODEL_TOOL_NAMES` 只有 `edit_cognition`；`l0` 的工具说明是手写文本；`tool-steps.ts` 的 `specs` 由调用方零散拼。加一个工具要改四处。
4. **规格过期**：`spec-her-tools.md` 还是六件；`DECISIONS #81` 已删 `hand.dispatch`/`hand.status`，`note.write` 已并入 `edit_cognition`；实际应记四件＋交接（交接不是工具）。

### 现有固定集（不管现在住在哪）

| 工具 | 现状 | 要做什么 |
|---|---|---|
| `edit_cognition` | function calling＋`[[tool]]` 文本块，同一执行器 | 迁进注册表；两种表达共用 |
| `memory.recall` | 有实现（`retrieval-tools.ts:searchMemory`），走旁路 | 做成工具；旁路退役 |
| `cognition.read` | **缺工具**；底层 `core/cognition` 读函数在 | 做成工具：self／about-him／notes（`#81` 后无 work） |
| `diary.read` | **缺工具**；底层 `core/diary/library` 读函数在 | 做成工具：from／to／keyword；只读 |
| `note.write` | 已并入 `edit_cognition` | 不单列 |
| `hand.dispatch`／`hand.status` | `#81` 已删 | 不实现 |
| 找人（handoff） | 门铃 `handoff-doorbell` 已接；**不是工具** | 保持现状，不进注册表 |

⇒ **工具只漏这两件**；没有第五件。`handoff` 是交接能力，不是工具。

---

## 二 · 验收

### R. 注册表（固定成员，无卸载）

| # | 判据 |
|---|---|
| R1 | 新增 `core/tools/registry.ts`（或同域件）：一条 = `id`／`schema`／`execute`／`permission`／`failure`／`promptLine`；**没有 `enabled`／unload**，注册即固定 |
| R2 | `tool-steps.ts` 只认注册表：`specs` 从注册表取，`execute` 按 id 分派；循环本身不认识具体工具 |
| R3 | 注册表四条固定：`edit_cognition`、`memory.recall`、`cognition.read`、`diary.read` |
| R4 | 加工具只加注册表条目＋执行器；**不改循环、不改 `l0` 手写文本** |

### T. 四件工具

| # | 判据 |
|---|---|
| T1 | `edit_cognition` 行为与改前逐字相同（note／diary／self／user；先读后写；四类权限）；function calling 与文本块共用同一执行器 |
| T2 | `memory.recall` 走 `tool_calls`：入参 keyword；返回 hits／空回执；3000 字回执预算；多跳＝多次工具调用（步限内）；不再有 `need/queries/why` 特殊相位 |
| T3 | `cognition.read`：`part` = self／about-him／notes（可全给）；只读；`work` 不返回（`#81` 已删）；读不到就如实空，不编 |
| T4 | `diary.read`：from／to／keyword；只读；过去不改；无命中返回空＋一句“没找到”，不编 |
| T5 | 失败语义：工具失败回给模型（不关本轮）；未注册工具调用 ⇒ 拒并点名；步限不变（默认 3） |

### P. 提示词与规格

| # | 判据 |
|---|---|
| P1 | `l0.ts` 的“你能用的东西”从注册表生成；仓库里**没有第二份手写工具清单** |
| P2 | 提示词不再承诺未注册的工具（认知/日记/检索要与注册表一致）；“找人”仍作为交接文本说明保留 |
| P3 | `spec-her-tools.md` 从六件改为**四件＋交接**；写明 `note.write` 并入 `edit_cognition`、`hand.dispatch/status` 删除、交接不是工具 |

### E. 扩展性验收（关键）

| # | 判据 |
|---|---|
| E1 | **加一个测试工具**：只加注册表条目＋执行器 ⇒ schema 出现、能执行、结果回灌；**循环与提示词代码 0 改动** |
| E2 | 删掉测试工具（只删注册表条目）⇒ schema 与提示词同步消失；不用改循环（这是测试，不是产品卸载） |
| E3 | 现有四件行为不变；`gate-fast` 29 步；`app/data` 0 diff；档案不动 |

### C. 仪器（顺手）

| # | 判据 |
|---|---|
| C1 | `r97` 缺 `_tmp/r97/abc-raw.json` ⇒ 明确报“缺输入，先跑 r97-real-model”，不抛 TypeError；①–④ 可独立跑 |

---

## 三 · 边界

1. **不设计卸载/启停**：注册表没有 `enabled`；现有四件固定。
2. 不加第五件工具；`handoff` 不进注册表。
3. 不改数值/对话行为；只改工具入口与提示词来源。
4. 不重写底层检索/认知/日记实现：工具只做**入口与结果形状**，复用既有函数。
5. 不手改 `product/**`。

---

## 四 · 回报

1. 署名＝实际执行者；
2. R1–R4：注册表源码面、`tool-steps` 接法、四条固定条目；
3. T1–T4：每条工具的正向／负向（未命中／未授权／未注册）原始输出；
4. E1/E2：测试工具的加／删两次读数，证明循环与提示词 0 改动；
5. P1/P2：`l0` 生成来源、没有第二份清单的证据；
6. P3：spec 改动 diff；
7. `gate-fast` 29 步、`app/data` 0 diff、档案未动；
8. `git show --stat` 与“动了哪些文件、为什么”。

---

## 五 · 风险

- `memory.recall` 从旁路迁进工具后，多跳会受 `TOOL_STEP_LIMIT=3` 约束；若保留 3 跳以上，要显式调步限或把多跳收在工具内部——必须写清，不许偷偷绕过。
- `cognition.read` 的 `work` 字段已随 `#81` 删除；工具 schema 里不要再留，否则又是空承诺。
- `diary.read` 只读；不要顺手给写入口。
- 注册表最容易变成“第二张工具表”：验收 R2 就是防这个——循环只认 id，不认具体名字。
