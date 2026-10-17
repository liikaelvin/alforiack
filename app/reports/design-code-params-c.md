# 波1 · 参数清单.md 第7节起 ↔ 代码 覆盖对账（片C）

切片：`参数清单.md` 的 `#` 一级节 **第 7 节「七、动力学」至文末**＝ **L232–L1080**（`##` 小节的第 7 个是 L211，口径以规范的 15 个 `#` 节为准）。资产指纹 `sha256_16=97c7c888204f87fd`，1080 行／57278 字节。
口径：只挂账不修；行号一律本资产／代码文件的**物理行号**。代码侧＝`app/src/**`（137 个 `.ts`）。
三态：**已实现**＝有可执行落点；**部分**＝形状/区间已落、数值或某个分支未落；**未见**＝宽模式搜过仍无落点。

| 条款（出处行号） | 代码落点（文件行号） | 三态 |
|---|---|---|
| #43 衰减基础速率**按维度分组**（L236） | `core/numeric/decay.ts` L1–30（头注「速率按维度分组」）；区间 `param-ranges-derived.ts` L68–78、L128–186 | 部分（分维形状＋区间在；逐维点值未落） |
| #44 非对称性＝f(感情基础值)，连续、界 1.1–2.2（L237／L772–885） | `core/numeric/structure.ts` L66–81（`ASYMMETRY_ANCHOR=[1.1,2.2]`＋线性内插）；缺口登记 `undetermined.ts` L135–139 | 部分（有界连续已落；**两根输入 dims 未落**，登记仍「待回查」） |
| #45 焦虑对衰减的调制（L238） | 区间 `param-ranges-derived.ts` L187–198；两分支未裁 L303–308；`decay.ts` 无 `m(·)` 因子 | 部分（区间登记在；调制因子未接进衰减式） |
| #46 世界对衰减的调制「雨→变慢」（L239） | `param-ranges-derived.ts` L199–210（上界 1.0＝方向硬上界）；`core/world/world.ts` 无接线 | 部分 |
| #47/#48 位移刚度 β_emo／β_aff（L240–241） | `core/numeric/dynamics.ts` L20+（`g(d)=1/(1+β·d)`）；`undetermined.ts` L33–43；倍数待裁 `param-ranges-derived.ts` L279–284 | 部分（规律已落；β 数值与相对倍数未定） |
| #49 推动增益 `k`（L242） | **未见**。搜过 `k`／`推动增益`／`push`／`gain`；仅 `param-ranges-derived.ts` L285–290 把「k 是否算第三个框架常数」记为待裁 | 未见 |
| 实际衰减率＝`r_基础 × 非对称性 × m(焦虑) × m(世界)`（L791–797） | `decay.ts` 只落 `r`；`structure.ts` L75–81 只落非对称性 | 部分（无四项乘积的合成落点） |
| #50 ACT-R `B_i = ln(Σ t_j^(−d))`（L273） | `core/memory/activation.ts` L19–30（半衰期指数＋使用增益，**非 ACT-R 对数式**）；`d` 未见 | 部分（有遗忘曲线，形式不同） |
| #51 检索阈值 τ（L274） | `core/memory/library.ts` L12 `THRESHOLD_KIND`（「文档只载机制、未载数值」，阈值由调用方传） | 部分（形状在、数未落） |
| #52 检索噪声 `s`（L275） | **未见**。搜过 `noise`／`噪声`／`sigma`／`s` | 未见 |
| #53 竞争抑制 `k` 取 top 2k（L276） | 区间 `param-ranges-derived.ts` L235–246（2–4 候选）；`memory/library.ts` 无 top-k 选择落点 | 部分 |
| #54 落选者减半系数（L277） | **未见**。搜过 `减半`／`halve`／`loser`／`0.5` | 未见 |
| #55 模糊化阈值 遗忘度 > 70（L278） | **未见**。搜过 `模糊`／`blur`／`遗忘度`／`70`（字面量仅出现在 L109／L125 的推导依据里） | 未见 |
| #56/#57 巩固阈值（强度 ≥8／连续 ≥3 轮）（L279–280） | `param-ranges-derived.ts` L259–270（`pointLike:true`）；`cli/stage5.ts` L220 明写「巩固门槛未载 ⇒ 本轮不实现巩固判定」 | 部分（已载已登记；判定未实现） |
| #58 三级巩固遗忘度上限 100／60／20（L281） | `param-ranges-derived.ts` L247–258（`pointLike:true`，跨度登记） | 部分（登记在；判定未实现） |
| #59 核心记忆上限 ≤5 条（L282） | **未见**独立落点（仅 `param-ranges-derived.ts` L217 作锚点引用） | 未见 |
| #60 单次注入上限 ≤3 条（L283） | **未见**独立落点（仅 L241 作上界引用） | 未见 |
| #61 编码权重＝`min(归一化重要性, 注意力, 情感强度)`（L284／L624–628） | **未见**。搜过 `编码权重`／`encoding`／`weight`／`min(` | 未见（形状已定、零代码落点） |
| #88 核心记忆表 ≤5 条＋29 维偏移（L297） | **未见** | 未见 |
| #89 成长值＝各条偏移之和（L298） | **未见** | 未见 |
| #90 实际底色＝基础值经成长滤镜（L299） | **未见** | 未见 |
| #91 单条 29 维偏移有界（L300） | **未见**（`dynamics.ts` L20 `IMPACT_MAX_STEPS=3` 是冲击封顶，不是成长值） | 未见 |
| #92 整体封顶（L301） | **未见**（唯一沾边＝`param-ranges-derived.ts` L224 `mem_growth_recalc_period`，那是**重算周期**不是封顶） | 未见 |
| #62 天气转移概率矩阵 7×7（L326） | **未见**。搜过 `transition`／`转移`／`matrix`／`7×7`；`core/world/weather.ts` 只有单次按权重抽取 | 未见 |
| #63 天气时长 1–6 小时（L327） | **未见**（`core/world/world.ts` L18 `TICK_SECONDS=3600` 是 tick 契约，非天气时长） | 未见 |
| #64 随机事件概率 ≈5%/小时（L328） | **未见**（`weather.ts` L5 头注只有「每小时独立由种子抽取」） | 未见 |
| #65 全局种子（L329） | `core/world/prng.ts`＋`cli/world.ts` L117–121（`seed: string`，锚点校验） | 已实现 |
| #66 天气概率分布 7 类（L330） | `core/world/weather.ts` L19–40 `selectWeather`（按权重抽取；**权重表由调用方传**，7 类名未见） | 部分 |
| #67 时段切分（八段边界时刻）（L331） | **未见**（`core/phase-order.ts` L30 是**轮内相位 A–G**，不是时段八段） | 未见 |
| #68 环境调制幅度 天气7×时段8（L339） | **未见**。搜过 `调制幅度`／`modulation`／`env` | 未见 |
| #69 时间感知四权重（L340） | `param-ranges.ts` L122–157 四个 id＋区间 0.5–1.5（团队构造）；`core/id-authority.ts` L60–63 source＝「未载」 | 部分（id／区间在；无应用式子） |
| #70 抓取规则＝白名单（L341／L635–641） | **未见**。搜过 `白名单`／`whitelist`／`抓取` | 未见 |
| #71 环境描述模板 7×8＝56（L342） | **未见**。搜过 `环境描述`／`env_desc`／`56` | 未见 |
| #72 一天切点＝默认凌晨 4 点（L350） | **未见**（`core/diary/library.ts` L22–31 `dayKey(epoch, offsetHours)` 用**夹具声明偏移**；L20 `TIMEZONE_SPLIT_STUB` 标「时区口径未载」） | 未见 |
| #73 强制触发周期 24 小时（L351） | `core/diary/library.ts` L25–60 `trigger24h`＋`daysBetween`（86400） | 已实现 |
| #74 补写上限 单次最多 7 天（L352） | `core/diary/library.ts` L92–107 `backfill(library, date, text)` —— **无跨度上限校验** | 部分（机制在；7 天约束未落） |
| #75 封存判据＝合取（长期未重读 ∧ 重评为低）（L353） | **未见**。搜过 `封存`／`archive`／`seal`／`重读` | 未见 |
| #76 自我认知条数上限（L354） | 区间 `param-ranges-derived.ts` L211–222（3–8 条） | 部分（区间登记；上限校验未落） |
| #77 熔断进入（甲 情绪冲击≥θ／乙 评估失败单次即进）（L366） | 乙：`core/fuse.ts` L18／L46 `withFuseB`；`protection/registry.ts` L57–65（`fuse_b` 已覆盖）。甲：`registry.ts` L76–83 `fuse_a` side＝`未载`、`coverage=未测` | 部分（乙已落；**甲零落点**） |
| #78 熔断退出＝连续三轮温和输入（L367） | **未见**。搜过 `连续三轮`／`三`／`温和`／`exit` | 未见 |
| #79 飞升确认次数 ≥3（L368） | **未见**（`core/authority/ascension.ts` L1–20 只落「飞升⇒墓碑」形状，无次数） | 未见 |
| #80 飞升确认冷却时长（L369） | **未见**。搜过 `冷却`／`cooldown`／`interval` | 未见 |
| #81 熔断期间表达＝基线（L370） | `core/fuse.ts` L18／L46「失败即落到基线」 | 已实现 |
| #82 ASEM 权重矩阵（事件类别×情绪维度）（L378／L1012–1045） | `core/numeric/structure.ts` L83–135 `AsemShape`／`checkAsemShape`；`undetermined.ts` L117–127（`asem.matrix_values`／`asem.block_thresholds`「确认未载」） | 部分（形状＋机检在；数值与阈值未载） |
| #83 焦虑更新速率（中短期）（L379） | `param-ranges.ts` L95–103 `rate_attach_anx` `0.02–0.05`；`id-authority.ts` L57 source＝「未载」 | 部分 |
| #84 回避更新速率·双通道（#84i/#84e）（L380／L915–923） | `param-ranges.ts` L104–121 `rate_attach_avo_internal`／`rate_attach_avo_expression`（各 `0.02–0.05`） | 部分（双通道已拆成两个 id；量级差与档位未定） |
| #85 四象限边界（两条线于 anx／avo）＋`aff_security=(1−anx)(1−avo)`（L381／L655／L708） | 公式：`core/numeric/compose.ts` L15–18 `attachmentSecurity`；两条线：`undetermined.ts` L57–61 `stage.boundaries`（数值未定） | 部分（派生式已落；两条线未落） |
| #87 相对论五实例的调制强度（L390） | **未见**。搜过 `相对论`／`relativity`／`五实例` | 未见 |
| #2 评价偏见 `bias_d = Σ(aff_i − aff_i基础值)×w_{d,i}`／`clamp`（L649／L663–675） | `core/numeric/bias.ts` 全文件（式子＋6×6 已落；各元留空、clamp 界未定 `undetermined.ts` L69–79） | 部分 |
| #5 恐惧／愤怒阈值 `c*`（随可控性下移）（L650） | **未见**。搜过 `应对潜能`／`c*`／`可控性`／`threshold` | 未见 |
| #33 形状统计 `win_peak`＋`win_recovery`（含 `α`／`W`）（L651） | **未见**。搜过 `win_peak`／`peak`／`recovery`／`回落` | 未见 |
| #41 关系阶段三轴依次判定（L652） | `core/numeric/structure.ts` L17–54 `STAGE_NAMES`／`STAGE_AXES`／`stageFromAxes`／`ratchetStage`；边界未定 `undetermined.ts` L57–61 | 部分（轴序＋棘轮已落；分区线未落） |
| §五·二 衰减速率＝`1 − lag-1 自回归系数`；`τ = −Δt/ln(ρ)`（L943／L961／L967–970） | `param-ranges-derived.ts` L55–66（`tau_emo_recovery_time`，formula 逐字含 `τ = −Δt/ln(ρ)`）；app 内**无拟合／换算代码** | 部分（等式已登记；反推路径未实现） |

**计数（按上表行计，共 53 行）**：已实现 **3** ／ 部分 **23** ／ 未见 **27**（3 + 23 + 27 = 53）。
（其中 3 行是双号合并行：#47/#48、#56/#57、#91/#92；计数口径＝表行数，不是参数编号数。）

**最值得注意的 1 条缺口**：**§8.1 成长值机制 #88–#92（L297–301）整块零落点**——本轮新补的 5 条「核心记忆表／成长值／实际底色／单条偏移有界／整体封顶」在 `app/src` 内没有任何函数、常量或登记桶；唯一沾边的 `mem_growth_recalc_period`（`param-ranges-derived.ts` L224）是**重算周期**，不覆盖机制本体。缺口性质：**已定形、未落地**（不是数值未定）。

**方法备注（供复核）**：条款＝切片内含公式／阈值／权重／速率／概率／状态迁移／枚举的条文；纯计数与叙事节（§十五 汇总、§十六、§十八）不计为条款。「未见」均先按关键标识符窄搜、再按同义词宽搜一遍；正样本＝同一批 grep 中确有命中的邻近项（如 #65 `seed`、#73 `trigger24h`、#81 `baseline`）。
