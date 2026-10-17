# 设计↔代码 差异判定 · 模块：情绪与衰减（感情更新／派生量与动力学 ↔ 衰减·β·k·r·平衡式·参数表）

- 资产：`感情更新机制.md`（sha256_16=`e1800be13851763c`，932 行）、`派生量与动力学.md`（sha256_16=`f1d1314059d834f6`，746 行）
- 代码基准：`app/src/**`、`app/data/approved-values-stage3.json`、`app/data/parameters.json`、`app/selfcheck/**`（**排除** `app/dist/`、`app/verify/.task139-build/`、`*.bak`）
- 行数口径＝`ctx-probe`。三态线索来自已完成的 `design-code-affection-a/-b.md`、`design-code-dynamics-derivation.md`、`design-code-params-b.md`；**下表每条均回查资产与代码原文**（原样句为摘引，长句截断）
- 判定三类：**缺失**＝资产写了代码没有（列检索词与复核）/ **过度设计**＝代码有资产没写 / **偏差**＝两边都有但对不上
- 只挂账不修：未改任何资产／代码／规格。计数：**缺失 9 · 过度设计 5 · 偏差 10**（合计 24 条）

| 资产条款（行号＋原样句） | 代码落点（行号＋原样句） | 判定 | 建议 | 优先级 |
|---|---|---|---|---|
| `感情更新机制.md:143–145`「均值 `win_mean` … 频率 `win_freq` … 趋势 `win_trend`」＋`:159–160`「峰值 `win_peak` … 回落 `win_recovery`」 | **0 命中**：`grep win_mean\|win_freq\|win_trend\|win_peak\|win_recovery app/src app/data`（去 dist/.task139-build/.bak）⇒ 仅 `app/reports/**` 命中；`app/src/core/phase-order.ts:89` 只写 `writes:['记忆条目','win_']`（无生产者无消费者） | 缺失 | 修代码 | 高 |
| `感情更新机制.md:263–270`「渴望 持续**未**被满足 ⇒ **渴望 ↓(习得性无助)**」等 8 行映射表 | **0 命中**：检索 `习得性无助`／`无助`／`绝望`／逐行驱动表 ⇒ `app/src` 无落点；无「窗口模式 → 感情维」的映射结构 | 缺失 | 修代码 | 高 |
| `感情更新机制.md:168`「承诺感的唯一上升条件是"冲突后被修复"——那是一个序列模式」＋`:275`「读 `win_peak` 出现而 `win_recovery` 不成立」 | `app/src/core/numeric/dynamics.ts:44–57 inertiaPush(rawPush, displacement, beta, gain)` 为**标量一步**函数，不持有窗口历史；无「峰值出现 ∧ 回落成立」谓词 | 缺失 | 修代码 | 高 |
| `感情更新机制.md:905`「衰减速率 = r_基础(分维) × 非对称性(感情基础值) × m(焦虑) × m(世界)」 | 前 2 因子：`decay.ts:141–151 decayDimensions`＋`approved-config.ts:77–88 collectDecayRates`；后 2 因子：`param-ranges-derived.ts:188 mod_anx_on_decay_multiplicative`／`:200 mod_world_on_decay` **仅区间登记**；`decay.ts` 无 anx／world 入参、`approved-config.ts` 无对应字段 | 缺失 | 修代码 | 高 |
| `感情更新机制.md:753–764`「这条边**必须有饱和（或上限）**…**具体上界待定**」 | **0 命中**：`grep saturat｜maxMultiplier｜饱和｜上界 app/src` ⇒ 无钳制；`param-ranges.ts:124–157` 只登记 `time_percept_*` 四项（0.5–1.5 包络），无运行时上界 | 缺失 | 修代码 | 高 |
| `感情更新机制.md:296–297`「① 生成一条长期记忆 ② 一次性较大冲击」的②＋`派生量与动力学.md:723–725`「连续: s·k·g(d) − d·r ／离散: 冲击」 | `eight-steps.ts:71–78` 第 5 步 headline 在，但 `:123–134 DEFAULT_CODE_STEPS` **只有 4、6 两步**；`affectionContinuousStep`／`capImpactSteps` 无生产调用点（仅 `numeric/index.ts:79–85` 重导出，`:120–126` 只给未定理由） | 缺失 | 修代码 | 高 |
| `派生量与动力学.md:586–594`「**`g(d)` 是全层通用的**」＋表「情绪｜**用**」 | `dynamics.ts:35 softConstraint` 只被 `:56 inertiaPush` 调用；情绪层无调用点（`grep softConstraint` 仅定义／导出／本文件） | 缺失 | 先不管 | 中 |
| `派生量与动力学.md:665`「依恋回避高｜**上移**」 | `dynamics.ts:109–114 thresholdUnderAnxiety(thetaBase, thetaMin, anxiety, shift)` 入参**只有 anxiety**，回避侧无参数位 | 缺失 | 修代码 | 中 |
| `派生量与动力学.md:553–556`「**表达层**:回避**收敛快**…**内部层**:回避**收敛慢**」 | `parameters.json:358 rate_attach_avo_internal`／`:374 rate_attach_avo_expression` 两 id 在册（`param-ranges.ts:106,115`），但**无收敛机制实现**（无调用、无两层更新式） | 缺失 | 修代码 | 中 |
| `派生量与动力学.md:616–618`「情绪｜**小**｜情绪摆得开」「感情｜**大**」 | `approved-values-stage3.json:267 "value": 0.5`（`inertia.beta_emo`）、`:279 "value": 0.2`（`inertia.beta_aff`）⇒ **情绪 β 大于感情 β，方向与资产相反** | 偏差 | 改文案 | 高 |
| `派生量与动力学.md:643`「阈值 `θ` = 0.9｜✅ 已定」 | `approved-values-stage3.json:111 "value": { "base": 0.6, "min": 0.35 }`；读点 `approved-config.ts:45,149–153,180` | 偏差 | 改文案 | 高 |
| `感情更新机制.md:244`「偏移量 = (窗口统计值 − 当前感情值) × 感情更新系数」＋`:247`「系数 0.02 – 0.05」 | `dynamics.ts:63–79 affectionContinuousStep` 返回 `push.value - inputs.d * inputs.rate`，且 `:77 undetermined<number>('aff.drift_coefficient')`（0.03）⇒ 小系数挂在**回复项 r** 上；推动项用 `inertia.push_gain_k`（`json:291 "value": 1.0`） | 偏差 | 修代码 | 高 |
| `派生量与动力学.md:458–459`「**27 种情绪中悲伤持续最久**」「羞耻／惊讶／恐惧／厌恶…『一闪而过』」 | `approved-values-stage3.json:171 emo_sadness=0.02`、`:183 emo_fear=0.02`、`:219 emo_disgust=0.03`、`:159 emo_surprise=0.05` ⇒ **恐惧与悲伤同列最慢档**，与资产「最快一档」冲突 | 偏差 | 改文案 | 高 |
| `派生量与动力学.md:575`「封顶 `C` —— 再大的事,单次冲击最多 3 档」＋`:644`「封顶 `C` = 3 档」 | `dynamics.ts:29 IMPACT_MAX_STEPS = 3`（档数）＋`:95 capImpactMagnitude(value, capC)`（`json:116 impact.cap_c` = 归一化幅度上限）；`:84` 注释「与 `C` 不是同一单位」 | 偏差 | 改文案 | 中 |
| `派生量与动力学.md:460`「**内疚比羞耻久**;焦虑比恐惧久」 | 十维无内疚／羞耻／焦虑维（`approved-config.ts:17–28 EMOTION_DIMENSIONS` 十项）；分组只有 `param-ranges-derived.ts:140/152/164/176`（正性组／负性组／悲伤／距离组）⇒ 资产方向依据不可映射 | 偏差 | 改文案 | 中 |
| `派生量与动力学.md:512`「回归 = (基础值 − 当前值) × 回归系数」 | `regression.ts:26–34 regressionIterate`（`x += (base-x)*k`，取 `aff.regression_coefficient`＝`json:255 "value": 0.02`）**无生产调用点**；与上一条回复项 `− d·drift_coefficient` 两条并存、互不调用 | 偏差 | 修代码 | 中 |
| `感情更新机制.md:204`「两维未进入统计:`emo_disgust` 厌恶、`emo_surprise` 惊讶。这是**有意的**」 | 反向：`vad.ts:32 NEGATIVE_DIMENSIONS`（含 disgust）、`:34 NEUTRAL_DIMENSIONS`（含 surprise）、`:38–46 AROUSAL_LOAD_ORDER`（含两者）；且 `json:152/212` 为两维各配了衰减速率 | 偏差 | 改文案 | 中 |
| `派生量与动力学.md:431`「情绪衰减的目标是**十维静息值**…对某些维度可以不是 0」 | `decay.ts:21 deviation: number`（静息值由调用方给）；`parameters.json:150–165`「喜悦静息值」只登记 `"range": [0,1]`、**无值** ⇒ 十维静息点值未落 | 偏差 | 先不管 | 中 |
| `派生量与动力学.md:492`「**衰减速率 = 1 − lag-1 自回归系数**」 | `param-ranges-derived.ts:73–74 basisRef` 引文（「参数清单 L943（衰减速率 = 1 − lag-1 自回归系数）」）＋`:62 τ = −Δt/ln(ρ)`；**无反推 `r` 的函数** | 偏差 | 先不管 | 低 |
| `感情更新机制.md:795`「推动 = s × 更新系数 × g(d)」（单一系数） | `dynamics.ts:44–56` 推动＝`rawPush * gain * softConstraint(...)`，`:54` 另设 `undetermined('inertia.push_gain_k')` 分支；`json:284–292` 独立批准 `k = 1.0` | 过度设计 | 改文案 | 中 |
| 资产两侧只写连续式（`派生量与动力学.md:568–603`、`感情更新机制.md:806–815`），**未写离散化写法与整数域语义** | `decay.ts:31–34 stepFactor`（`multiplicative`／`exponential`）＋`:87–135` 三套整数语义（iterate／closedForm／rational） | 过度设计 | 先不管 | 中 |
| 资产只给迭代式（`派生量与动力学.md:512`） | `regression.ts:37–43 regressionClosedForm`（`base + (start-base)*(1-k)**n`）＋`:81–138` 整数／有理闭式解 | 过度设计 | 先不管 | 低 |
| `派生量与动力学.md:483`「**非对称性 `= f(感情基础值)`**」＋`:487`「**"哪几个基线值、怎么算"文档里没定** → **登记为缺口**」 | `structure.ts:67 ASYMMETRY_ANCHOR = [1.1, 2.2]`＋`:75–81`「按已批准的**端点 + 线性内插**…`value: from + (to - from) * baseline01`」；`json:99 "value": { "from": 1.1, "to": 2.2, "mode": "linear" }`、`:101 "note": "…函数形式未载(输入维度/符号形式仍待裁)"` | 过度设计 | 先不管 | 中 |
| 资产无「装配／缺项即未定」条款 | `approved-config.ts:114–189 buildApprovedConfig`（22 项聚合、`missing.length > 0` 即 `undeterminedBecause`，`:171–184` 用 `?? 0` 填装配位） | 过度设计 | 先不管 | 低 |

## 已实现（对得上，不判差异）

- `派生量与动力学.md:608 g(d) = 1 / (1 + β·d)` ↔ `dynamics.ts:35–37`（逐字同式）；`:611–630`「`β` 归框架」↔ `json:260–282`，无按角色覆盖路径
- `感情更新机制.md:811–815` 平衡式「s × 更新系数 × g(d) = d × 回归系数」↔ `dynamics.ts:79` 两项同现（**未列为差异项**：资产只给平衡条件，代码给一步式，二者不冲突；「无平衡点解算」属该式之外的缺口，见 `派生量与动力学.md:707–734` 八步条）
- `派生量与动力学.md:444`「衰减速率按维度分」↔ `json:128–243` 十条逐维 `emo.decay_rate.<dim>`＋`approved-config.ts:33`
- `派生量与动力学.md:689–699`「`θ_min` 必须存在」↔ `dynamics.ts:115–122`＋`json:111 min = 0.35`
- `派生量与动力学.md:517–520`「它的系数不被调制」↔ `regression.ts` 入参无状态项（**排他＝无新增即合规**）

## 本模块最该先动的 3 条

1. **M1｜`win_*` 五量整条读数链缺**（`感情更新机制.md:143–160`）：这是「情绪 → 感情」唯一的输入量，代码里连 id 都不存在；第 5 步因此无源可吃。
2. **M9＋M4｜第 5 步未接线 ＋ 衰减调制只落 2/4 个因子**（`eight-steps.ts:123–134`、`decay.ts` 无 anx／world 入参）：数值函数齐但无人调用，等于整条衰减／漂移在运行时不存在。
3. **D1｜`β_emo = 0.5` 大于 `β_aff = 0.2`，与 `派生量与动力学.md:616–618`「情绪 β 小／感情 β 大」方向相反**：这是已批准数值与资产口径的正面冲突，须所有者裁决改哪边（本表建议改文案，理由是 L-51 已批准数值）。
