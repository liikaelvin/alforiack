# 报告 · 提示词渲染器收口（l0 ＋ 旧四块退役）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-PROMPT-LEGACY-RETIRE-20261207` |
| 日期 | 2026-12-07 |
| 执行者 | **lead**（本会话；署名＝实际执行者） |
| 结论 | l0 与旧四块**产品件已删**；system 只剩一个出口（`speechSystemOf`），正文＝分层 system；`gate-fast` 34 步（含 check-prompt-system-single） PASS；产品 `/turn` 冒烟通过 |

---

## R1 · 引用图（改前，HEAD `dcadbae`）

| 件 | 产品（live）引用 | 旧仪器引用 |
|---|---|---|
| `core/prompt/l0.ts:renderL0` | **0**（只有注释指向） | `r30-l0-check`／`r77-world-strip`／`r116-weather-clarify`／`r117-readouts` |
| `core/inference-prompt.ts:assembleInferencePrompt` | `core/reply.ts`（`options.prompts` 未注入时的旧路）＋ `adapters/proactive-open.ts` | `h105`／`proactive.mjs`／`r116`／`r117` |
| `core/prompt/render.ts:renderPrompt` | `appraisal`／`appraisal-wake`／`diary/prompt-call`／`idle/prompt`／`protection/semantic-prompt-call`／`reply`（说话） | 多个 |
| `adapters/prompt-layers-wire.ts` | `ui-api-turn-layers`（`PRODUCT_LAYERS_V1=1` 才生效） | `check-prompt-layers-wire`（纯夹具） |

## R2 · 删除/改接清单

| 动作 | 文件 | 说明 |
|---|---|---|
| 删 | `core/prompt/l0.ts`（315 行） | 产品零引用 |
| 删 | `core/inference-prompt.ts`（114 行） | 旧四块 |
| 改接 | `core/reply.ts` | 旧的「`options.prompts` 未注入 ⇒ `assembleInferencePrompt`」整条路删除；**`systemBase` 不再存在**：<br>• 接了统一调用层 ⇒ system＝`speechSystemOf(分层正文, constraint)`＋判据段＋找人段＋now 行；<br>• 没接（产品在未配置模型名时就是这样）⇒ 仍用**分层正文**过同一契约，直接 `llm.complete`（不落 prompt 记录，与改前那条路的记录口径相同） |
| 改接 | `adapters/prompt-layers-wire.ts` | 分层 system **恒定构建**（不再挂 `PRODUCT_LAYERS_V1`）；「现在几岁」并入身份档案 |
| 改接 | `adapters/proactive-open.ts` | 开口提示词走同一契约；顺带修掉 memory/world/derived 三格被静默丢 |
| 新增 | `core/prompt/archive-age.ts` | 从 l0 原样搬来的岁数/中文日期（纯函数） |
| 新增 | `core/prompt/render.ts:speechSystemOf` | **系统的唯一出口**：head 行 ＋ 正文 ＋ 第 ④ 块（constraint／连发约定） |

## R3 · 独有指令核对表

| l0/旧四块的规则 | 产品 live 里有没有 | 处置 |
|---|---|---|
| `MISSING`（「（未填）」） | 没有、也无 UI 读它 | **确不需要**：分层缺字段时是「不渲染」或「（暂无记录）」，不是「未填」 |
| `DEFAULT_CALL`（「你」） | 有：`expression-phrasebook` 的默认称呼档（活口） | **已有**（只把注释里的 l0 指针删掉） |
| 「你要做的」：`贴合你此刻的状态，给出你接下来的动作` | 没有 | **丢弃**：它是 l0 的扮演框架，与产品的「推断角色下一步反应」冲突（本单要收成推理式） |
| 「你要做的」：`表达不求简洁——你想怎么说，就怎么说` | 没有 | **搬进** `RULES_TEXT` |
| 「你要做的」：`你自己选择是否服从用户` | 没有 | **搬进** `RULES_TEXT` |
| 「你能用的东西」四件（读/写/意思） | 有：分层 `TOOLS_TEXT`（注册表 promptLines，P1 唯一来源） | **已有** |
| 「找人」一段 | 有：`handoffAskSection`（两条出话路都在） | **已有** |
| 基本档案（名字/性别/生日/身份/关系/世界） | 有：分层 `身份档案/当前身份/对方档案/当前状态` | **已有** |
| 基本档案里的**现在几岁**（周年口径） | **没有** | **搬进**：`archive-age.ts` ＋ 分层身份档案（缺创生日期/年龄/时刻则不写） |
| 旧四块第 ④ 块（输出要求） | 有：`renderPrompt` 的 `SPEECH_OUTPUT_REQUIREMENT`＋`MULTI_MESSAGE_RULE` | **已有**（收进 `speechSystemOf`） |
| 旧四块的 `turn.constraint` | **分层覆盖那条路上被吞掉**（整段替换 system） | **修掉**：统一过 `speechSystemOf`；`check-prompt-system-single` R5-b 逐字核 |

## R4 · 行为变化（system 逐段 diff，证据在 `_tmp/p1/system-*.txt`）

| | 改前（默认产品路：四块） | 改后（分层正文＋契约） |
|---|---|---|
| 行/字数 | 21 行／701 字 | 64 行／1559 字 |
| 段首 | head 六行 → 「她此刻」→ 原话 → 第 ④ 块 → 判据段 | head 六行 → **【稳定层】行为准则／可用工具／自我认知／身份档案** → 判据段 → 第 ④ 块 |
| 新增 39 行 | — | 行为准则（含搬来的 2 条 l0 规则）、四件工具清单、身份档案（含「现在几岁」）、层引言 |
| 消失 3 行 | 当前感受／你一下子很高兴／今天有点累 | 情绪人话改由分层状态层给（同一份表达层文本）；原话只留在 user 消息里（不再在 system 重复） |
| `constraint` | 在 | **在**（分层覆盖那条路改前**不在**：整段 system＝879 字分层正文，无 head／无 ④） |

所有者已批系统提示词变化（本单裁决）。

## R5 · system 单一出处

- `core/prompt/render.ts:speechSystemOf` 是**唯一**把 head 行／正文／第 ④ 块拼在一起的地方；
  `assembleSpeech`（材料正文）与 `reply.ts`（分层正文）都走它。
- 源码里 `assembleInferencePrompt`／`renderL0` **0 个 import 引用**（只剩历史注释）。
- 探针 `app/scripts/check-prompt-system-single.mjs`（15 项，全绿）：
  - R5-a：`speechSystemOf` 形状（head 六行／正文／constraint／连发约定／缺省兜底）；
  - R5-b：产品 system **逐字**＝`speechSystemOf(分层正文, constraint)`＋判据段；
  - R5-c：产品 system 里没有八段骨架段名（没有第二套 system 在生效）。

## R6/G · 门禁

| 项 | 结果 |
|---|---|
| `gate-fast` | **PASS（34 步；86.8s）** |
| `check-prompt-layers`／`-wire`／`check-prompt-log-v2` | 三绿（在 33 步里） |
| `check-ui` | `RESULT: UI CHECK PASS` |
| code-health | 无新超线、无变长、无陈旧登记（两个被改的文件已压回登记线内：`prompt-layers-wire` 468≤471、`render` 534≤534） |
| `app/data` 0 diff | ✅（`git diff --stat app/data` = 0） |
| 写入口 5／工具四件／档案不动 | ✅ |
| 成品 | `build-product.mjs` 重建；**产品 `/turn` 冒烟**（`check-dataflow-fake`）PASS：`[prompt-dump] chars=1760 hasLog=false hasRecall=true`，readings 有 `toolPath`／`memorySlice` |
| 退役登记 | `team/RETIRED-prompt-legacy-20261207.md`（7 件；待所有者签字） |

## R · `git show --stat`

见提交 `refactor(prompt): l0 与旧四块退役，system 收成单一出口`（42 文件级别，+／− 见提交正文）。

## 残余风险

1. **分层 system 恒定生效**是行为变化：分层读的是运行目录（identity／cognition／beliefs／topic-store…），
   旧档案若缺这些文件，system 会比改前**短**（缺块不编，gaps 只进 stderr／读数）。首次上线请看一眼
   `[prompt-layers-gap]` 行。
2. **没接统一调用层**（未配置模型名/本机模型）时仍能出话，但那条路不落 prompt 记录、不套预算（与改前同口径）。
3. `idle/prompt.ts` 的自主说话仍走 `renderPrompt` 的四块正文（不接分层）——它不在 `/turn` 出话路径上；
   若要一并收进分层，另开一单（会动 idle 的缓存前缀）。
4. `check-code-health` 的两个文件已卡在登记线上，后续再加一行就会红；要动这两个文件请先拆。
