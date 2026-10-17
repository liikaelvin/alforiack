# 波2 · 派生量与动力学.md ↔ 代码 覆盖对账

片名 w2-dynamics｜方法＝按 `##` 节读资产（不整份倒）→ 摘「公式/阈值/权重/速率/概率/状态迁移/枚举」条款 → `grep -rn` 关键标识符找落点 → 三态判定。代码基准 `app/src`（137 个 .ts）。
行数口径＝ctx-probe：`派生量与动力学.md` 字节=28764 行=746（ctx-probe 报 746，`wc -l` 报 745，末行为分隔线 `---`）sha256_16=**f1d1314059d834f6**。
只挂账不修：本表不含修改建议，缺口性质只写一句话。

| 条款（出处行号） | 代码落点（文件行号） | 三态 |
|---|---|---|
| 派生量禁令：不可写／不可作为更新输入／默认不注入（L18–20、L51–54） | 无「派生量」写保护或注入排除校验：`compose.ts` 只做合成；`chain.ts` 结构化块清单不含派生量 | 未见（搜过：派生量、derived、注入包、injection 排除；正样本＝`scope.ts:77–80 UNIMPLEMENTED_THIS_ROUND` 有「登记未实现」先例） |
| 用途三选：内部计算／验证／**显示已删**（L60–62） | `eight-steps.ts:82` 把派生三项列进第 6 步产出；无 `//状态` 类指令（`grep 状态指令` 无命中） | 部分（差：用途未分级，只登记为一步产出） |
| 十维零点＝0、中性＝十维近 0（L72–78） | `approved-config.ts:20–30 EMOTION_DIMENSIONS`（10 项）＋`param-ranges.ts` 十维区间 low=0 | 已实现 |
| 依恋焦虑/回避零点＝0、0.5 是中点、范围 0–1（L78） | `attachment.ts:46–52`（`ATTACHMENT_COORDINATE_RANGE_TEXT='0 – 1'`，坐标 id＝anx/avo） | 已实现 |
| `P=Σ(正维×w)`、`N=Σ(负维×w)`、正 3／负 4／惊讶中性（L89–96） | `vad.ts:30,32,34`（`POSITIVE_DIMENSIONS`/`NEGATIVE_DIMENSIONS`/`NEUTRAL_DIMENSIONS`）＋`:50 mass()` | 已实现 |
| `emo_valence = P − N`；`emo_ambivalence = min(P,N)`（L101–103） | `vad.ts:122–123`（`valence: positive.value - negative.value`、`ambivalence: Math.min(...)`） | 已实现 |
| 第五对不进 P/N、也不进 A/D；VAD＝8 维（L121、L138） | `vad.ts:36 FIFTH_PAIR`＋`:10` 注释「由 **8 维**合成，不是 10 维」；`eight-steps.ts:67` 第 4 步输入仅 `emo8` | 已实现 |
| 唤醒负载次序：恐惧 ＞ 愤怒/惊讶 ＞ 期待 ＞ 喜悦/厌恶 ＞ 悲伤 ＞ 接纳（L144–153） | `vad.ts:38–47 AROUSAL_LOAD_ORDER`（8 项，次序逐位一致） | 已实现 |
| `emo_arousal = min(1, Σ 负载×维)`（L156） | `vad.ts:83 arousal()`（含 `Math.min(1, ...)`）；负载值未载 ⇒ `undetermined.ts:105 vad.arousal_loads` | 部分（差：次序实装，负载点值未载、由调用方注入） |
| 唤醒的三个消费者：句长、动作密度、注意力焦点（L159–160） | `vad.ts:11` 只声明「三个消费者已经在用」；`grep arousal` 全仓无句长/动作密度/注意力焦点接线（命中共 6 处，均为 vad/undetermined/eight-steps） | 未见（搜过：arousal、句长、动作密度、注意力；正样本＝`vad.ts:83 arousal()` 有值） |
| `emo_dominance` 应删、无消费者（L172–178） | `vad.ts:12`「**支配(`emo_dominance`)已删**(§2.5:没有任何消费者)」；全仓 `grep dominan` 仅此 1 处 | 已实现 |
| 支配的负载表（愤怒正最高／恐惧负最高…）（L163–170） | 无落点（同上检索：`dominan` 全仓 1 处，且是删除说明） | 未见（搜过：dominance、支配；正样本＝同节 `emo_arousal` 负载有 `AROUSAL_LOAD_ORDER`） |
| `aff_security=(1−anx)(1−avo)` 乘积型（L216） | `compose.ts:16 attachmentSecurity`＋`eight-steps.ts:163 attachSecurity: (1-anx)*(1-avo)`（内联，未调该函数） | 已实现 |
| 平均型 `1−(anx+avo)/2` 被否、不实装（L190、L212；L205 选乘积型） | 无该式（搜过：平均型、`/2`、anx+avo；`compose.ts:16` 只有乘积型；正样本＝乘积型有落点） | 已实现（排他＝不实装即合规） |
| 依恋四象限分类（dismiss/fearful/secure/preoccupied，L226–236） | 四类名在 `attachment.ts:15 ATTACHMENT_TYPE_NAMES`（安全/迷恋/回避-轻视/恐惧-回避），但**类↔坐标映射文件内自标未载**；象限判定函数无 | 部分（差：四个名字在，anx/avo→象限的判定式未见） |
| 关系阶段＝aff 空间分区、非独立状态（L251–256） | `structure.ts:29 stageFromAxes(axes, boundaries)`（键 `STAGE_AXES`）；不存为独立量 | 已实现 |
| 三次跃迁跨三轴＝亲密／渴望+专属感／承诺+安全（L292–296） | `structure.ts:21 STAGE_AXES=['亲密','渴望+专属感','承诺+安全']`；边界 id 见 `approved-values-stage3.json:56,68,80` | 已实现 |
| 阶段＝1+已越过轴数（L292 三行推出的计数） | `structure.ts:46–48`（`if (value >= boundary) crossed += 1; return 1 + crossed`） | 已实现 |
| 家人 ⇔ 关系信号模糊不再推高焦虑（L307） | `structure.ts:60–61 isFamilyByAmbiguity(...)‥<=0`；调用点 `eight-steps.ts:169` | 已实现 |
| 阶段不需要自己的惯性、派生量不另加动力学（L333–337） | 无阶段专属惯性项：`dynamics.ts` 的惯性只作用于推动量 `inertiaPush`；阶段无速率参数 | 已实现（排他＝无新增即对） |
| 「到达过」＝棘轮、只记最高、不退回（L362–369） | `structure.ts:52 ratchetStage(prev,cur)=Math.max`；`eight-steps.ts:167` 调用 | 已实现 |
| 「到达过」必须**单独持久化**、与当前分区可并存（L282–283、L369） | 无持久化落点：`ratchetStage` 的 `previousStage` 由调用方传入（`eight-steps.ts:159` 默认 1）；状态文件无该字段 | 部分（差：棘轮语义在，跨轮存储未见） |
| 情绪衰减目标＝十维静息值、可为非 0（L431–435） | `decay.ts:21`（`d = 当前值 − 静息值`，静息值由调用方给）；静息值点值无在册项 | 部分（差：偏移口径在，十维静息值数值未载） |
| 衰减速率**按维度分**、非共用 `r`；悲伤最慢一档（L444–461） | `decay.ts:141 decayDimensions(ratesByDimension)`＋`approved-config.ts:33 decayRateByDimension`＋`approved-values-stage3.json:128–236` 十条逐维 `emo.decay_rate.<dim>` | 已实现 |
| 非对称性随人格翻转＝`f(感情基础值)`、`#44` 类改为派生量（L471–483） | `structure.ts:75 asymmetryMultiplier(baseline01)`（端点 1.1–2.2 在 `:67`）；但**输入维度未载**（`:72` 自标缺口），且 approved 的 `aff.asymmetry_multiplier` 只有 from/to | 部分（差：函数在、类改了，`f(感情基础值)` 的输入取哪几维未定） |
| 衰减速率＝1 − lag-1 自回归系数、可由历史数据反推（L492–502） | 只见 provenance 引文：`param-ranges-derived.ts:73`（`衰减速率 = 1 − lag-1 自回归系数`）＋`:61,62`（`τ = −Δt/ln(ρ)`）；**无拟合/反推函数** | 部分（差：出处与推导区间在，逐维反推实现未见） |
| 感情回归＝`(基础值−当前值)×回归系数`（L512） | `regression.ts:26 regressionIterate`（`x += (base-x)*k`）＋闭式解 `:34` | 已实现 |
| 感情衰减系数**不被调制**（L517–520） | `approved-config.ts:136 regressionCoefficient`；`regression.ts` 入参无 anx/状态项 | 已实现（排他＝无调制即对） |
| 焦虑调情绪衰减（相对论第 4 实例，L531） | 只有区间登记 `param-ranges-derived.ts:188 mod_anx_on_decay_multiplicative`（0.5–1.5 倍）与分支待裁 `:304`；**衰减计算链无焦虑因子**（`decay.ts` 无 anx 入参） | 部分（差：区间与分支登记在，调制未接进任何更新式） |
| 回避「收敛快慢」：采双通道（表达层快／内部层慢），量级差作废（L546–556） | 无落点（搜过：双通道、明处、暗处、converge、收敛；全仓 0 命中） | 未见（搜过同上；正样本＝`param-ranges.ts:106,115` 焦虑/回避速率两条区间已登记） |
| `g(d)=1/(1+β·d)`、软约束；软／硬分工（L568–603、L608） | `dynamics.ts:35–37 softConstraint`（逐字同式）＋`:44 inertiaPush`（`rawPush*gain*g(d)`）＋`:63 affectionContinuousStep`（`s·k·g(d) − d·r`） | 已实现 |
| `g(d)` **全层通用**：情绪层也用（L586–594） | 函数本身不分层（`:35` 入参只有 displacement/beta）；但情绪层无调用点——`grep softConstraint` 仅 define/export 与 `eight-steps.ts:74` 的**文字** `headline` | 部分（差：函数通用，情绪层的接线未见） |
| `β` 归**框架**、不因人而异、类型库不留栏（L611–630） | 值在册：`approved-values-stage3.json:260,272`（0.5/0.2）；读点 `approved-config.ts:139–140`；无按角色覆盖路径 | 已实现 |
| `β` 的**类**登记（框架 vs 人格） | `undetermined.ts:89–97` 有 `core.framework_beta_emo/aff`「数值未载」，与 `inertia.beta_emo/aff:36–44`「机制已载但数值未定」**同项双登记**，且两处都已被 approved 值覆盖 | 部分（差：类名对，登记表未随值收敛） |
| 冲击触发阈值 `θ`＝**0.9**（L643） | 在册值＝`approved-values-stage3.json:104–110 impact.theta {base:0.6, min:0.35}`；读点 `approved-config.ts:149–153,180`（`theta.base/min`） | 部分（差：机制在，**资产 L643 写 0.9 而在册点值 0.6** —— 口径待裁） |
| 封顶 `C`＝3 档、单次冲击最多 3 档（L644、L575） | `dynamics.ts:29 IMPACT_MAX_STEPS=3`＋`:87 capImpactSteps`（`Math.min(steps,3)`）；另有幅度上限 `:95 capImpactMagnitude`（`impact.cap_c`=1.0） | 已实现 |
| 阈值随状态下移：焦虑↓阈值、回避↑阈值（L662–665） | `dynamics.ts:109 thresholdUnderAnxiety(thetaBase,thetaMin,anxiety,shift)` 只守 `[θ_min,θ_base]` 且对焦虑非增；**回避侧无参数**；下移形状标未载（`undetermined.ts:183–187 impact.theta_shift_shape`） | 部分（差：焦虑侧边界守卫在，回避侧与形状未见） |
| `θ_min` 必须存在（语义倒推出数值存在性，L689–699） | `dynamics.ts:115–122`（`thetaMin` 缺失即 `undetermined('impact.theta')`；`clamped=min(max(attacked,θ_min),θ_base)`）；值 0.35 在册 | 已实现 |
| 冲击是否成立＝强度 ≥ 阈值（L643、L726） | `dynamics.ts:127 isImpact(intensity, threshold)` | 已实现 |
| 完整更新式八步、每格有归属（L707–734） | `eight-steps.ts:44–90 EIGHT_STEPS`（8 项，side/headline/inputs/outputs/requirement 齐；`:186 runEightSteps` 按 1→8 顺序跑）；第 4/6/7 步有默认实现，1/2/3/5/8 需注入 | 部分（差：骨架与顺序在，第 5 步的动力学注入实现未见） |
| 第 5 步两条通道：连续 `s·k·g(d) − d·r`／离散 冲击(θ 被焦虑调制、C 封顶)（L723–725） | 连续＝`dynamics.ts:63 affectionContinuousStep`；离散＝`:87/:95/:109/:127`；但第 5 步在 `eight-steps.ts` 无默认实现（`:120–126` 只给 undetermined 理由） | 部分（差：两通道函数在，八步入口未接） |
| 第 6 步派生三项都不得当独立参数（L727–729） | `eight-steps.ts:160–171` 现算 attachSecurity / stage / asymmetry；无独立参数位 | 已实现 |

## 计数与最值得注意的一条

- 三态合计（机械计数，见 `_tmp/w2-dynamics/count-tristate.mjs` 输出 = `rows=42 已实现=24 部分=14 未见=4 sum=42`）：**已实现 24 条 · 部分实现 14 条 · 未见 4 条**（共 42 条，与估 42 条一致）。
- 最值得注意的一条：**冲击阈值的在册点值（`impact.theta.base = 0.6`）与本资产 L643 写的「阈值 `θ` = 0.9」不一致**，且同一份在册项带 `min = 0.35`——文档只说「θ_min 必须存在」没给数，两个数谁作准属所有者裁定；与之相邻的「焦虑调衰减」调制因子也停在区间登记（`mod_anx_on_decay_multiplicative`）而没有接进衰减链。
- 附：三处「排他式」条款（1.1 禁令、阶段无自身惯性、回归系数不被调制）中，后两条以「无新增即合规」判已实现，第一条无任何机检落点。

## 待处置清单（只挂账，不改）

| # | 文件＋行号 | 待处置 |
|---|---|---|
| 1 | `app/data/approved-values-stage3.json:104–110` × `派生量与动力学.md:643` | θ 点值 0.6/下限 0.35 与资产「θ=0.9」冲突，待所有者裁口径 |
| 2 | `app/src/core/numeric/decay.ts` 全（无 anx 入参） | 焦虑调衰减（第 4 实例）未接进衰减链；`param-ranges-derived.ts:188,304` 只到区间与分支登记 |
| 3 | `app/src/core/numeric/dynamics.ts:109–124` | `thresholdUnderAnxiety` 无调用点，且回避侧（上移）无参数位 |
| 4 | `app/src/core/numeric/undetermined.ts:36–44,89–97` | `beta_emo/aff` 与 `framework_beta_*` 同项双登记、且已被 approved 值覆盖，登记表未收敛 |
| 5 | `app/src/core/numeric/decay.ts:141` 调用面无 | 「情绪层也用 `g(d)`」（L586–594）无接线；`softConstraint` 只有定义与导出 |
| 6 | `app/src/core/compile/attachment.ts:15,46–52` | 四象限（L226–236）只有类名，anx/avo→象限判定式未见 |
| 7 | `app/src/core/numeric/eight-steps.ts:159,167` | 「到达过」棘轮只活在单次调用内，跨轮持久化未见 |
| 8 | 未见落点 ×`派生量与动力学.md:462,467,546–556` | 双通道（回避表达快／内部慢）、非对称性 `f(感情基础值)` 输入维度两处仍缺实现依据 |
