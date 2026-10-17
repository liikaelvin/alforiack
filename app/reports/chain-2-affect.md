# 贯通段②：窗口统计 → 感情六维 → 表达

> 表头（统一）：`上游量｜下游量｜公式（有无＋行号）｜量纲/值域｜参数（名＋有无值）｜断点？`
> 口径：只查**贯通性**（一条链能否算到底）。断点＝无式子／无值／量纲不符／定义自相矛盾。
> 只查不改；本段只读「窗口统计→感情六维→表达」三块，不碰他段。所有行号为本机实测行号。

## 0. 本段边界

| 项 | 内容 |
|---|---|
| 上边界 | 情绪十维逐轮指纹 → 滑动窗口（8 维进统计） |
| 下边界 | 表达六维（注入断面，只渲染） |
| 覆盖 | win_ 五量 → 感情六维 → 表达六维 |

## 1. 连接表

| 上游量 | 下游量 | 公式（有无＋行号） | 量纲/值域 | 参数（名＋有无值） | 断点？ |
|---|---|---|---|---|---|
| 情绪样本（8 维/轮） | 窗口 | **有**：`selectWindow`＝轮侧∪时侧，`window-stats.ts:72–86`（L114「取较长者」） | 轮 / 秒 | `windowRounds`（**`参数清单.md:168` #32「N 轮(20–30)」**，值格未载）· `windowHours`（同上「24 小时」，值格未载） | 无 |
| 窗口 | `win_mean` | **有**：`window-stats.ts:89–95`（Σ/有效样本数） | 情绪 0–1 → 0–1 | 无 | 无 |
| 窗口 | `win_freq` | **有**：`window-stats.ts:101–109`（≥`level` 命中数 / 窗口轮数） | 占比 0–1 | `emo.window_freq_level`（`window-stats.ts:102` 未给即 `undetermined`；`参数清单.md:172`「判定的线还没有」）**无值** | **B1** |
| 窗口 | `win_trend` | **有**：`window-stats.ts:116–127`（首值 vs 末值，\|Δ\|≤ε ⇒ stable） | 三态 `rising/falling/stable` | `trendEpsilon`（`window-stats.ts:117–119` 未给即 `undetermined`）**无值** | **B2** |
| 窗口 | `win_peak` | **有**：`window-stats.ts:130–136`（max） | 0–1 | 无 | 无 |
| 窗口 | `win_recovery` | **有**：`window-stats.ts:144–171`（峰值存在 ∧ 峰后有样本 ∧ 末值≤`lowBand(peak)` ∧ 峰后≤`recoveryRounds`） | 布尔 | `recoveryLowBand`＝`α·peak`（`参数清单.md` §二 #33：**「`α` 与 `W` 待定」**）· `recoveryRounds`＝`W`（同上待定）**无值** | **B3** |
| 五量 | 感情六维（`aff_intimacy/commitment/trust/longing/attach_anx/attach_avo`） | **半有**：方向有、幅度无。方向＝`window-drift.ts:55–141` 八条规则（逐条对 `感情更新机制.md:263–270`）＋`:143–192` 判定；幅度只留注释「由外层乘」`window-drift.ts:9`／`types/emotion.ts:85` | 方向 ±1（无量纲）；六维值域 −1–+1（`变量列表.md:101–103`）/ 0–1（`:104–106`） | 幅度系数 `aff.drift_coefficient`（`approved-values-stage3.json:41` 值 **0.03**）；判定线 `WindowLevels.high/low`（`types/emotion.ts:112–117`）**无值**（`turn.ts:132–135` 未给即整段 `undetermined`） | **B4** |
| 五量 | `aff_longing`（规则 6 / 规则 8 同条件） | **有**（两行条件同形式）：`window-drift.ts:121–125`（`win_mean` high＋`win_freq` high）与 `:130–133`（`win_mean` high＋`win_recovery` absent） | 同上 | 同 B4 的判定线 | **B5** |
| 感情六维当前值 | 感情六维更新值 | **有**：`感情更新机制.md:244`「偏移量 =（窗口统计值 − 当前感情值）× 感情更新系数」；`compose.ts:43` `clamp(基线 + Σ 染色)` | 左：窗口值 0–1；右：感情值 −1–+1 或 0–1 | `aff.drift_coefficient`＝0.03；`compose.clamp_bounds`（`compose.ts:35–41` 未给即 `undetermined`）**无值** | **B6** |
| 感情六维 | 表达六维（`句长/动作密度/比喻温度/自我暴露/主动/称呼`） | **无**：`expression.ts` 全文 74 行只有键名表 `:37–49` 与渲染 `:69–73`，**无任何输入参数、无任何计算**；驱动只有方向表 `变量定义.md:596–795`＋合成原则 `:796–813` | 表达各维形状不一（`expression.ts:19` interval/scalar/selector） | 无（连参数位都没有） | **B7** |

## 2. 步数与断点

- 本段共 **10 步**（窗口 → mean/freq/trend/peak/recovery 五量 → 八条规则判定 → 方向合成 → 幅度乘系数 → 感情合成钳制 → 表达转换）。
- 贯通断点 **7 条**（B1–B7）；其中**阻断型 4 条**（B1、B4、B6、B7）。

## 3. 断点逐条

- **B1（无值·阻断）**：`win_freq` 的「某水平」未载 ⇒ `window-stats.ts:102` 直接 `undetermined`，`computeWindowStats:227` 整体上抛 ⇒ **五量全出不来**。旁证：`参数清单.md:172`「形状有了，判定的线还没有。」（⚠️ 代码注释把该句记为 `L170`，实测在 **172**；`L167` 处是 #31「双通道」、窗口大小实为 **L168**。位置漂移，不改引用事实。）
- **B2（无值）**：`win_trend` 死区 `trendEpsilon` 未载 ⇒ `window-stats.ts:118` `undetermined`；且**下游无消费者**（全仓 `grep win_trend` 仅命中类型与统计器自身）⇒ 该量算了也没人读。
- **B3（无值）**：`win_recovery` 需要 `α`（低位判据）与 `W`（峰后轮数）⇒ `window-stats.ts:151/154` 两处 `undetermined`；`参数清单.md` §二 #33 原文「**`α` 与 `W` 待定**」。
- **B4（无值·阻断）**：五量→六维的**判定线**（`WindowLevels.high/low`）未载 ⇒ `turn.ts:132–135` 把 `effects` 置为 `undetermined`；`window-drift.ts:162/167` 明写「不补默认值」⇒ 八条规则一条也判不出。
- **B5（定义自相矛盾）**：规则 6「渴望 持续被满足 ⇒ 承诺感↑、渴望↑」与规则 8「渴望 持续未被满足 ⇒ 渴望↓、焦虑↑」的**条件形式同构**（都是 `win_mean` high；差别只落在 `win_freq` high vs `win_recovery` absent），而「持续」「长期」两个词**没有量**（无轮数/无阈值）⇒ 两条可同时命中，`aff_longing` 同时 ↑ 与 ↓，净效应 0（`window-drift.ts:121–139`）。
- **B6（量纲不符·阻断）**：`感情更新机制.md:244` 的公式是 `(窗口统计值 − 当前感情值) × 系数`（**相减/点值式**），而实现只给**规则表＋方向 ±1**（`window-drift.ts:55–141`）：`win_mean`/`win_peak` 值域 0–1，而 `aff_intimacy/commitment/trust` 值域 **−1–+1**（`变量列表.md:101–103`）⇒ 直接相减量纲不符；`aff_longing/attach_anx/attach_avo` 为 0–1（`:104–106`）勉强可减。**两套形态必须先裁定取哪一套**，否则算术过程不唯一。附带：`approved-config.ts:137` 读出的 `driftCoefficient` **无任何消费者**（全仓仅此一处），幅度乘法在实现里不存在。
- **B7（无式子·阻断）**：感情六维→表达六维**没有任何算式**。`变量定义.md:596–795` 只有「输入→↑/↓」的定性驱动表，`:796–813` 只给冲突时的合成原则「下压类驱动优先于上抬类驱动」，**没给幅度**；代码侧 `core/expression.ts` 是**只读渲染器**（`:69–73`），`core/plugin/host.ts:34–41` 的表达断面是**测试常量**（`sentenceLength {0.2,0.4}` 等）⇒ 表达六维目前只能由外部喂值，链到此处**断头**。
