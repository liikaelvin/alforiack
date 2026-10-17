# spec-fix-mememo —— 记忆（激活值式）＋情绪（窗口五量·无助映射）应该怎么改

- 范围：只覆盖已批两卡（记忆系统／情绪与衰减）。世界与天气那张卡**不在本单**（并行任务）。
- 口径：**只定「应该怎么做」，不写代码**；引文＝文件＋行号＋原样句；解释权在所有者，本单只有检索权与建议权。
- 资产原件本单直读（分段，未整份读入 >32K）：
  - `记忆系统.md` L252–253「`B_i = ln( Σ t_j^(-d) )`」；L256「`t_j` = 第 j 次使用该记忆以来经过的时间;`d` = 衰减参数」
  - `记忆系统.md` L245「**激活值决定进不进上下文,遗忘度决定进去之后是完整的还是模糊的。**」；L318「每条记忆的**遗忘度**按艾宾浩斯曲线随时间上升。」
  - `感情更新机制.md` L143–145／L159–160 五量标识符；L204–205「两维未进入统计:`emo_disgust` 厌恶、`emo_surprise` 惊讶。这是**有意的**」
  - `感情更新机制.md` L274–276 读法；L283–284「这个形状必须在实现里保留,不能写成单调递增」；`参数清单.md` L180 窗口大小、L170「形状有了,**判定的线还没有**」

## 1. 激活值式：幂律 vs 指数半衰 —— 推荐 A′（改代码）

**关键事实（决定取舍）**：代码的衰减挂在**检索门**上——`app/src/core/memory/library.ts` L48「`.filter((item) => item.activation > config.retrievalThreshold)`」；资产把这道门定义为**激活值**（L244）。而半衰曲线在资产里**本就有归属**：遗忘度（L318，另一件量）。

| 方案 | 改什么 | 影响面 | 代价 |
|---|---|---|---|
| A 改代码（激活走幂律） | `core/memory/activation.ts` L13–25 换成 `B_i = ln(Σ t_j^(-d))` | `types/memory.ts` L13–21（现只有 `lastUsedAtEpochSeconds`/`useCount`，**算不出 Σ**，须加逐次使用时间戳序列）；`library.ts` L27/L72 写回；查找阈值语义（B_i 为对数标度、可负 ⇒ 阈值夹具须重标定） | 类型＋3 处调用＋4 处夹具＋阈值重标定 |
| B 改资产口径（写死指数半衰） | 改 `记忆系统.md` L252–256 | 无代码改动，但把检索门改成「只看最近一次使用」 | 直接推翻 L258「越频繁被使用、越近期被使用 ⇒ 激活值越高」；且须所有者改资产 |

- **推荐 A′ ＝ 改代码**：半衰期**不是删掉，而是归位**——激活值走幂律 `B_i`，半衰期留给**遗忘度**（新字段，资产 L318 的位置）。
- 一行理由：门这个位置改文案会丢掉 L258 的「越频繁越高」，而半衰期在资产里已有归属（L318），所以唯一不丢语义的一侧是改代码。

**参数／常数对齐（无论 A/B 都必须做）**：
- `d` 只有符号、无数值（L256 原样句仅给「衰减参数」）⇒ 代码侧新增 `activationDecayExponent`，参数 id 建议 `mem.activation_decay_exponent`，登记进 `core/numeric/undetermined.ts` 的 `UNDETERMINED_INPUTS`，**不许有默认值**。
- `MemoryConfig.halfLifeHours`（`types/memory.ts` L30）应改名为遗忘度参数（建议 `forgettingHalfLifeHours`），其消费者是遗忘度字段、**不是**检索门。
- `halfLifeHours` 与 `d` 属**不同公式族的参数，不可互换换算**——这条要对齐的不是名字而是「谁挂在哪个量上」。

## 2. 窗口五量：新增什么、放哪里

- 位点：**新文件** `app/src/core/numeric/window-stats.ts`＋**新类型文件** `app/src/types/emotion.ts`；由 G 相位调用（`core/phase-order.ts` L87–89 已声明 `writes: ['记忆条目', 'win_']`，**当前 0 个生产者**）。
- 与 `core/numeric/dynamics.ts` 的关系＝**生产者／消费者，不合并**：`dynamics.ts` 是无状态标量一步（`inertiaPush`／`affectionContinuousStep`，不持历史），窗口统计是有状态的滑窗聚合，产出「窗口统计值」喂给 `感情更新机制.md` L244「偏移量 = (窗口统计值 − 当前感情值) × 感情更新系数」。**不许把窗口历史塞进 dynamics.ts**。
- 类型（字段名照资产标识符，不改名）：
  - `WindowSample { roundIndex; atEpochSeconds; values: Record<string, number> }`（时基＝轮，`感情更新机制.md` L291–292）
  - `WindowStats { win_mean: Record<string, number>; win_freq: Record<string, number>; win_trend: Record<string, TrendState>; win_peak: Record<string, number>; win_recovery: Record<string, boolean>; dims: readonly string[] }`，`TrendState = 'rising' | 'falling' | 'stable'`
  - `WindowConfig { windowRounds; windowHours; freqLevelByDim; trendEpsilon; recoveryLowBand; recoveryRounds }`
- 计算函数（逐维；八维口径出处 L204–205）：
  - `computeWindowStats(samples: readonly WindowSample[], config: WindowConfig): Resolved<WindowStats>`
  - `winMean(samples, dim): number`；`winFreq(samples, dim, level): number`（占比，分母＝窗口内轮数）；`winTrend(samples, dim, epsilon): TrendState`；`winPeak(samples, dim): number`；`winRecovery(samples, dim, lowBand, rounds): boolean`
- **已载**：窗口大小＝「最近 N 轮(N = 20–30)或 24 小时,取较长者」（`感情更新机制.md` L256，`参数清单.md` L167）。
- **未载（走登记表，不许自造）**：`win_freq` 的「某水平」、`win_trend` 的升/降死区、`win_recovery` 的「低位」与「峰值后多少轮内回落」——依据 `参数清单.md` L180「形状有了,**判定的线还没有**」。

## 3. 习得性无助映射表：表驱动＋计算函数

- 位点：**新文件** `app/src/core/numeric/window-drift.ts`；表 `WINDOW_DRIFT_RULES`（**8 条**，逐条对齐 `感情更新机制.md` L263–270 八行）。
- 字段名：`WindowDriftRule { ruleId; sourceLine; conditions: readonly WindowCondition[]; effects: readonly DriftEffect[]; helplessness?: boolean }`；`WindowCondition { dims; statistic: 'win_mean'|'win_freq'|'win_peak'|'win_recovery'; op: 'high'|'low'|'present'|'absent' }`；`DriftEffect { target; direction: 1 | -1 }`。
- 计算函数：`evaluateWindowDrift(stats: WindowStats, levels: WindowLevels): Resolved<readonly DriftEffect[]>`；另给 `isHelplessnessPattern(stats, levels): boolean`（仅第 8 条为 `true`）。
- 维度映射（id 出处 `core/id-authority.ts` L25–40）：喜悦 `emo_joy`／趋近 `emo_approach`／接纳 `emo_acceptance`／悲伤 `emo_sadness`／疏离 `emo_distance`／恐惧 `emo_fear`／愤怒 `emo_anger`；目标侧：亲密感 `aff_intimacy`／信任 `aff_trust`／渴望 `aff_longing`／依恋焦虑 `aff_attach_anx`／依恋回避 `aff_attach_avo`／承诺感 `aff_commitment`。
- 第 8 条必须写成 `effects: [{ target: 'aff_longing', direction: -1 }, { target: 'aff_attach_anx', direction: 1 }]`——**渴望向下**，依据 L270「**渴望 ↓(习得性无助)**」＋L283–284「不能写成单调递增」。
- 幅度**不进表**：表只给方向（±1）；步长由 L247「系数 0.02 – 0.05」在外层乘。
- **需所有者裁定（资产未载，本单只建议）**：「被安抚／被接住／持续未被满足」在**条件侧**读哪一维的哪一个量——L274–276 只逐字给了三种读法（`win_mean`/`win_freq`、`win_peak` 出现而 `win_recovery` 不成立、`win_recovery` 成立）。落地办法：把它做成**入参**（`WindowLevels`）而非硬编码，别自造读法。

## 4. 判据草案（每条可机检；文件名＋断言＋期望；禁止「exit 0 就算过」）

| # | 文件/仪器 | 断言 | 期望 |
|---|---|---|---|
| C1 | `core/memory/activation.ts` | 无指数半衰式；`Math.log(` 与 `Math.pow(` 各 ≥1 | 命中；`* Math.pow(0.5` 计数 = 0 |
| C2 | 检查器内独立算式 | `t=[1,2,4]h, d=0.5` ⇒ `ln(1+2^-0.5+4^-0.5)` | `0.7916825091…`，容差 1e-9（算式写在检查器里，不调被测函数） |
| C3 | 负控制（必须真报错） | 把旧式 `base*0.5^(Δt/halfLife)` 当被测实现喂进 C2 | 检查器**非零退出**、报 FAIL |
| C4 | `types/memory.ts`＋`undetermined.ts` | 激活路径上 `halfLifeHours` 出现 0 次；新 id 在 `UNDETERMINED_INPUTS`；`approved-values-stage3.json` 无该 id 数值 | 三者同时成立 |
| C5 | `grep -rE "win_(mean\|freq\|trend\|peak\|recovery)" app/src` | 改后 ≥5 处、`types/emotion.ts` 导出 `WindowStats` | 改前基线 = 0，须附改前读数 |
| C6 | 6 轮手写样本 | 五量逐项取期望值（含 `trend` 三态各一例、`recovery` true/false 各一例） | 逐项等值，容差显式写出 |
| C7 | `computeWindowStats` | 输入十维，输出 `dims.length === 8` 且不含 `emo_disgust`／`emo_surprise` | 8 且不含 |
| C8 | `window-drift.ts` | `WINDOW_DRIFT_RULES.length === 8`；`sourceLine` 覆盖 L263–270 各一次 | 8／无重复 |
| C9 | 负控制（必须真报错） | 把第 8 条 `aff_longing` 方向改成 `+1`（单调递增桩） | 检查器**非零退出** |
| C10 | `adapters/ui-api.ts` L97 | `WRITE_ACTIONS.length === 5` | 5（**不新增写入口**） |
| C11 | 接线 | 新增每个导出函数 `grep -rn <name> app/src` 有 ≥1 生产调用点（只在 `index.ts` 重导出**不算**） | 全部 ≥1 |
| C12 | 缺值纪律 | `WindowConfig` 五未载项传 `null` | 返回 `status === 'undetermined'`，**不得**补默认值 |

## 5. 禁止事项（对执行者）

1. 不许为让检查变绿而**改判据**（C1–C12 的期望值先冻结，改前改后同一份）；
2. 不许**空壳／桩**：新增导出必须接线，未接线的必须显式登记，不许只加 `index.ts` 重导出凑计数；
3. 不许**放宽断言**（容差、样本、维度数都不许放）；
4. 不许把未载常数写成默认值／占位值（走 `undetermined` 登记表，依据 `参数清单.md` L170）；
5. 不许新增写入口；不许整份读 >32K 资产（分段读＋报行号）。
