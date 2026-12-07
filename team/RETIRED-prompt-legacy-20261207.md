# 退役登记 · 提示词旧件（l0 ＋ 旧四块）与旧仪器

> 日期：2026-12-07　｜　关联：`TASK-PROMPT-LEGACY-RETIRE-20261207`（所有者裁决：「一起处理掉」）
> 性质：**书面退役**（R6／G3 要求）。**所有者已确认（2026-12-07）**，见 §四／§五。

---

## 一 · 产品件（代码）

| 件 | 行数 | 原来干什么 | 为什么退役 | 现在谁承接 |
|---|---|---|---|---|
| `core/prompt/l0.ts`（`renderL0`） | 315 | L0 开头段：任务／规矩／工具／基本档案／找人 | **产品零引用**（只被 r30/r77/r116/r117 四个旧仪器用） | 规矩并入分层 `RULES_TEXT`；工具＝分层 `TOOLS_TEXT`（注册表 promptLines）；档案＝分层 `身份档案／当前身份／对方档案`；岁数＝`core/prompt/archive-age.ts`；找人＝`core/handoff-request.ts:handoffAskSection` |
| `core/inference-prompt.ts`（`assembleInferencePrompt`） | 114 | 旧四块说话提示词（①她此刻 ②她和他之间 ③原话 ④输出要求） | 与 `renderPrompt` 并存 ⇒ 两套 system；且其材料槽位（memory/world/derived/persona）**静默不渲染** | `core/prompt/render.ts:speechSystemOf`（契约唯一出处）＋ `renderPrompt`（材料）＋ `adapters/prompt-layers-wire.ts`（产品正文） |

## 二 · 仪器（脚本）

| 件 | 行数 | 测什么 | 处置 |
|---|---|---|---|
| `r30-l0-check.mjs` | 300+ | l0 渲染器（岁数／日期／缺失占位／工具块） | 退役：被测对象已删；岁数口径由 `check-prompt-system-single.mjs` R3-b 覆盖 |
| `r77-world-strip.mjs` | 380+ | 世界行去数字／两种同步模式的**文本**对照（经 l0 渲染） | 退役：世界行本身仍在 `core/perception/world-line.ts`（未动），但它只经 l0 出文本 |
| `r116-weather-clarify.mjs` | 550+ | 天气／处境措辞（新路＋旧路逐字相同） | 退役：旧路已删；处境措辞的活口在 `world-line.ts`（未动） |
| `r117-readouts.mjs` | 200+ | 说话提示词开头几行（head）＋世界行 | 退役：head 行的唯一出处 `SPEECH_HEAD_LINES` 仍在，`check-prompt-system-single.mjs` R5-a 覆盖 |
| `h105-retrieval-context-check.mjs` | 200+ | H105 检索式上下文（**八段骨架**的第一轮密封） | 退役：它断言的是 `=== 六 她记得的事 ===` 这类八段段名，而 `speech` 自 R21 起就不是八段（早已是死形状）；「第一轮不给记忆材料」的口径由 `check-tool-retrieval.mjs` T1/T2/T3 覆盖 |

合计 7 件（2 产品件 ＋ 5 仪器）。退役后仓里对 `renderL0`／`assembleInferencePrompt` 的**代码引用**为 0（只剩历史说明注释）。

## 三 · 一并修掉的坑

- **分层覆盖吞掉第 ④ 块**：改前 `PRODUCT_LAYERS_V1=1` 时，`reply.ts` 用分层 system **整段替换**了
  `renderPrompt` 的输出 ⇒ 开头几行、第 ④ 块的「不要解释、不要旁白」与 `turn.constraint` 全部丢失。
  现在统一过 `speechSystemOf`，`check-prompt-system-single.mjs` R5-b 逐字核。
- **主动开口的材料被静默丢**：`proactive-open.ts` 走旧四块时，`memory`／`world`／`derived` 三格不渲染
  ⇒ 她「开口」时其实没看到那条记忆。现改为同一契约，三格都进正文。

## 四 · 签字

- [x] 所有者确认：2026-12-07，以上 7 件按本登记退役（不是静默删）。

## 五 · 所有者对 R3「丢弃项」的确认

- 2026-12-07：**认可丢弃** l0 的「贴合你此刻的状态，给出你接下来的动作」——理由：它是 l0 的扮演框架，与产品的「推理角色下一步反应」冲突；**不搬回**。其余规则/口径按 §一「现在谁承接」处置。
