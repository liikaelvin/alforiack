# 任务派发单 · 提示词渲染器：L0 是 legacy（产品不用）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-PROMPT-L0-LEGACY-20261207` |
| 日期 | 2026-12-07 |
| 派单 | Lead |
| 验收 | Lead（独立验收） |
| 性质 | 退役/接线 legacy 渲染器；不改产品行为（除非选“接线”并由所有者批） |

---

## 一 · 问题（已核）

`core/prompt/l0.ts`（**315 行**）的 `renderL0` **产品代码零引用**；只有三个**旧仪器**在用：

- `app/scripts/r30-l0-check.mjs`（315 行，专测 L0）；
- `app/scripts/r116-weather-clarify.mjs`；
- `app/scripts/r117-readouts.mjs`。

产品实际的三处提示词：

- `core/prompt/render.ts:renderPrompt`（八段材料，U1 统一层；评价/说话/醒来用）；
- `core/inference-prompt.ts:assembleInferencePrompt`（四块旧系统，`reply.ts` 仍在用）；
- `adapters/prompt-layers-wire.ts`（stable/state/action/emergent 分层系统，`reply.ts` 的 system 覆盖）。

⇒ `l0.ts` 是**第四套、非产品**的渲染器；`r30-l0-check` 测的是产品不用的东西，给“L0 已验”的假信心。它和之前 R93–R97 退役是同一类：被测对象已被新的渲染路取代。

---

## 二 · 验收（先裁 A/B）

### A（建议）：退役 legacy

| # | 判据 |
|---|---|
| A1 | 引用扫描证明 `l0.ts` 只被 `r30`／`r116`／`r117` 使用；产品 `app/src` 零 import |
| A2 | 退役 `l0.ts`＋`r30-l0-check`；`r116`／`r117` 改用**产品**渲染器（`renderPrompt`／`assembleInferencePrompt`／`prompt-layers-wire`）或删掉 L0 相关读数；不许保留“测非产品”的仪器 |
| A3 | 登记 `team/RETIRED-*`：逐件写“测什么／为什么退役／现在谁测”；**所有者签字** |
| A4 | `l0` 若有**产品没有**的独有指令（如 `MISSING`／`DEFAULT_CALL` 之类），先核对产品系统是否已有同义句；没有则搬进产品系统，不许随退役丢规则 |
| A5 | `gate-fast` 33 步；`app/data` 0 diff；成品冒烟；`check-prompt-layers`／`wire`／`log-v2` 仍绿 |

### B：接线（若 l0 才是你要的系统）

| # | 判据 |
|---|---|
| B1 | 产品 reply 真正使用 `renderL0`；`renderPrompt`／`assembleInferencePrompt`／`layers` 的对应段让位，**单一事实源** |
| B2 | 行为变化逐项列出，所有者签字；全量自检／门禁 |
| B3 | `r30` 改为测**产品**实际用的那份，不再是“另一套” |

---

## 三 · 边界

1. 默认只退役，不改产品提示词；选 B 才动产品行为，且要所有者批。
2. 不许把 `l0` 的规则/工具在退役时丢了；A4 是硬闸。
3. `r116`／`r117` 是旧读数仪器；改它们时别把天气/读数的判据放宽。
4. 不手改 `product/**`。

---

## 四 · 回报

1. 署名＝实际执行者；
2. A1：全仓引用扫描（产品零引用、只剩三个脚本）；
3. A2/A3：退役文件、r30/r116/r117 的处置、签字；
4. A4：l0 独有指令的核对表（搬了/产品已有/确不需要）；
5. A5：gate 33、三条 prompt 检查、`app/data` 0 diff、成品冒烟；
6. `git show --stat`。

---

## 五 · 风险

- `r30-l0-check` 可能是“L0 设计”的唯一证据；退役前先把 A4 的核对表做完，别把规则一起删。
- `r116`／`r117` 拿 l0 当渲染器；改成产品渲染器后读数会变，要说明变的是“渲染器口径”不是产品行为。
- 产品现有的 `renderPrompt` 与 `assembleInferencePrompt` 也是**两条活路**；本单只处理 l0，不顺手改那两条（要改另裁）。
