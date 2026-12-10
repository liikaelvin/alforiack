# 任务派发单 · 提示词渲染器收口：l0 ＋ 旧四块一起退役

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-PROMPT-LEGACY-RETIRE-20261207` |
| 日期 | 2026-12-07 |
| 派单 | Lead |
| 验收 | Lead（独立验收） |
| 裁决 | 所有者 2026-12-07：“一起处理掉”——`l0` 与旧四块 `assembleInferencePrompt` 都退役，收敛到 `renderPrompt`＋`prompt-layers-wire`；**系统提示词变化已批** |
| 性质 | 行为变化（提示词系统换）＋退役；不改工具/数值/写入口 |

---

## 一 · 问题（已核）

产品里现在有**四套**提示词件：

| 件 | 现状 |
|---|---|
| `core/prompt/l0.ts`（315 行，`renderL0`） | **产品零引用**；只被 `r30-l0-check`／`r116`／`r117` 旧仪器用 |
| `core/inference-prompt.ts`（`assembleInferencePrompt`，旧四块） | `reply.ts` 的 `systemBase` 仍在用；旧仪器也用 |
| `core/prompt/render.ts`（`renderPrompt`，U1 八段） | 产品说话/评价/醒来在用 |
| `adapters/prompt-layers-wire.ts`（分层 system） | 产品 system 覆盖在用 |

- `reply.ts` 自己写明：`turn.constraint` 递进旧四块，但旧四块把第 ④ 块硬写成兜底句 ⇒ **禁令被静默丢掉**；
- `r30-l0-check` 测的是产品不用的 l0 ⇒ 假信心；
- 四套并存，改一处不知道哪套生效。

目标：**一个 system（layers）＋一套材料（renderPrompt）**；l0 与旧四块退役。

---

## 二 · 验收

### R. 退役与收敛

| # | 判据 |
|---|---|
| R1 | 全仓引用图：l0 产品零引用；`assembleInferencePrompt` 的调用点（`reply.ts`、旧仪器）逐条列出；`renderPrompt`／layers 的调用点列出 |
| R2 | `l0.ts`／`r30-l0-check` 退役；`r116`／`r117` 改用产品渲染器或删 L0 读数；旧四块 `inference-prompt.ts` 退役，`reply.ts` 的 `systemBase` 改由 **layers**（或 `renderPrompt` 的 system）提供 |
| R3 | **独有指令核对**：l0 的 `MISSING`／`DEFAULT_CALL` 等、旧四块的第 ④ 块／`turn.constraint`，逐条核产品 live 路径是否已有；没有就搬进去，**不许随退役丢规则**；旧四块丢 `constraint` 的 bug 顺带修掉 |
| R4 | 行为变化可见：改前/改后 system 提示词逐段 diff（哪几段换了、`constraint` 从丢到在）；所有者已批（本单裁决） |
| R5 | **不再有第二套 system**：layers 与 `renderPrompt` 的 system 若重复，二选一或证明互补；仓库里只有一份“系统”的单一出处 |
| R6 | 退役登记＋所有者签字；`gate-fast` 34 步（含 check-prompt-system-single）；`app/data` 0 diff；成品冒烟；`check-prompt-layers`／`wire`／`log-v2` 绿 |

### G. 门禁

| # | 判据 |
|---|---|
| G1 | `check-prompt-layers`／`check-prompt-layers-wire`／`check-prompt-log-v2`；`check-ui`；`gate-fast` 34 步（含 check-prompt-system-single） |
| G2 | 写入口 5、工具四件、`app/data` 0 diff、档案不动 |
| G3 | 旧仪器（r30/r116/r117、e2e/real-turn 等）若依赖旧四块/l0，逐条改或退役＋签字；不许静默留“测旧路”的绿 |

---

## 三 · 边界

1. **系统提示词变化已批**：这是本单的目的；但旧四块的规则不许丢（R3）。
2. l0 与旧四块退役；`renderPrompt`（材料）＋layers（system）是唯一 live 路径。
3. 不改工具/数值/写入口；不手改 `product/**`。
4. 旧仪器退役要登记＋签字，不许静默删。

---

## 四 · 回报

1. 署名＝实际执行者；
2. R1：引用图（产品/live vs 旧仪器）；
3. R2：删除/改接清单；`reply.ts` 的 `systemBase` 改成什么；
4. R3：独有指令核对表（搬了/已有/确不需要）；`constraint` 修复前后；
5. R4：system 提示词逐段 diff；
6. R5：system 单一出处的证据；
7. R6/G：gate 33、三条 prompt 检查、`app/data` 0 diff、成品冒烟；
8. `git show --stat`。

---

## 五 · 风险

- 旧四块承载“她此刻/她和他之间”的表达口径；layers 是否有同义段要逐条核，不能只删。
- `renderPrompt` 的 system 与 layers 的 system 可能重复；R5 要求二选一，不要留着两套都“能生效”。
- 旧仪器（r30/r116/r117、real-turn/e2e）可能拿旧四块当断言基准；改它们时别把判据放宽。
- 这是一次**行为变化**，跑完全量自检后要给所有者看 system 前后 diff。
