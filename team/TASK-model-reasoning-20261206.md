# 任务派发单 · 模型配置思考等级 ＋ 四条检查器尾巴

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-MODEL-REASONING-20261206` |
| 日期 | 2026-12-06 |
| 派单 | Lead |
| 验收 | Lead（独立验收） |
| 裁决 | 所有者 2026-12-06 选 **A（接上）** |
| 性质 | 配置接线 ＋ 检查器尾巴；**不改默认行为** |

---

## 一 · 问题（已核）

模型配置页有「思考等级：默认／低／中／高」，保存进 `state/preferences.json` 的 `model.reasoning`；但**聊天请求从来不使用它**。

证据链：

1. UI：`team/ui/app.js:248` 渲染「思考等级」下拉；`:272`／`:308` 把 `reasoning` 存进 `savePrefs`。
2. 产品模型：`app/src/cli/product-model.ts:118-123` 读 `prefs.model` 时只用 `baseUrl`／`model`／`apiKey`，**没读 `reasoning`**。
3. 请求形状：`app/src/types/llm.ts` 的 `LlmRequest` 只有 `system`／`messages`／`onFinishReason`／`tools`／`onToolCalls`／`deadline`，**没有 reasoning 字段**。
4. 适配器：`app/src/adapters/model-local-endpoint.ts` 的请求体只有 `model`／`messages`，**没有 `reasoning_effort`**。
5. 全库只有**记忆整理**（`core/memory/topic-agent-tidy-segment.ts`、creed 三件）用 `reasoningEffort`；**聊天路没用**。

⇒ 用户在模型配置页把「思考等级」从「低」改成「高」，保存成功、界面显示成功，但下一轮聊天**完全一样**——静默无效。

附带同类（本单可一并处理）：

- **单角色模型切换**：`team/ui/app.js:1188-1193` 有 `char-model`／`char-reasoning`／保存按钮，点击只弹「单角色模型切换还没接（当前整台机器共用一个模型）」。是**显式死控件**，至少应禁用/标注，不该让用户填完再弹这句。

---

## 二 · 验收（路 A，已选；路 B 不执行）

### 路 A：接上（已选）

| # | 判据 |
|---|---|
| A1 | `LlmRequest` 增**可选** `reasoningEffort?: 'low' \| 'medium' \| 'high'`；不给 ⇒ 请求体不带该字段，行为与改前逐字相同 |
| A2 | `product-model.ts` 把 `prefs.model.reasoning` 映射进请求（「默认」⇒ 不带；低/中/高 ⇒ low/medium/high） |
| A3 | 云端/本地请求体按同一映射带 `reasoning_effort`；本地端点若不支持 ⇒ **显式忽略并写清**，不静默假装 |
| A4 | 探针证据：同一输入，低 vs 高的**请求体逐字不同**；「默认」的请求体与改前逐字相同 |
| A5 | 不打印/不落盘 API Key；`gate-fast` 29 步；`app/data` 0 diff；成品冒烟 |
| A6 | 单角色模型控件：**禁用并标注**「当前整台机器共用一个模型」，或移除；不许“填完再弹没接” |

路 B（删除控件）未选，不执行。

---

## 二·T · 四条小尾巴（同单收）

| # | 判据 |
|---|---|
| T1 | `build-product` 的冒烟不再固定等 15s：改成**就绪轮询/退避**（总超时给足）；连续 3 次冒烟不再出现“15s 未就绪”；不改产品。 |
| T2 | `h126-scene-internal-check` 脱开 `app/runtime`：改用**受控临时 JSON 夹具**（每次从零构造）；干净环境也 PASS；“旧条目 sha 不变＋只追加”断言保留。 |
| T3 | `r116-weather-clarify` 的注入不再硬编码某一行字符串：从现行废止留档结构**派生**（或形状变了就**明确报“夹具形状已变”**，不许静默红）；判据仍测 `assertWeatherAbolished`。 |
| T4 | `check-shared-purity` 的“模块级可变状态”覆盖**块内模块作用域** `let/var`（如模块顶层 `if (true) { let x = 1 }`）；负控必须红；函数内 `let` 仍不误报；8 个 shared 件仍 PASS。 |
| T5 | 四条都过；`gate-fast` 29 步；`app/data` 0 diff；档案不动。 |

---

## 三 · 边界

1. 只碰模型配置接线/控件；不改模型选择、路由、Key 的既有逻辑。
2. 不发明默认值：`reasoning` 未设就不带；不许偷偷补 `medium`。
3. 不改 `model-routes.json` 的超时/重试字段（那是另一个“未载”口径）。
4. 不手改 `product/**`。

---

## 四 · 回报

1. 署名＝实际执行者；
2. A 路：`LlmRequest` diff、映射表、低/高请求体逐字对比、默认请求体与改前对比；
3. B 路：删除/禁用的界面证据、旧 prefs 兼容读数；
4. `gate-fast` 29 步、`app/data` 0 diff、成品冒烟；
5. T1–T4 的证据：3 次冒烟、干净环境 h126、r116 派生/形状报错、块内 let 负控；
6. `git show --stat` 与“动了哪些文件、为什么”。

---

## 五 · 风险

- 不同供应商对 `reasoning_effort` 的支持不一致：不支持的端点可能 400；要么按供应商判，要么显式忽略并写清——不许静默丢。
- 本地端点若忽略该字段，用户会以为“高”生效：界面要标“本地端点不支持”或直接不显示。
- 旧 prefs 里可能已经有 `reasoning`；删控件时别把整段 prefs 清掉。
