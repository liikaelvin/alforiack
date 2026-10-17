# 判定 · 世界与天气：缺失／过度设计／偏差（逐条＋建议＋优先级）

- 模块范围：**世界与天气**（两维枚举 · 七种天气静态概率 · 段长与 PRNG 转移式 · tick 只刷缓存 · 昼夜／天气×昼夜 · 环境描述）
- 资产侧：`世界系统.md`（928 行／sha256_16 `2dbbb15d2c0b092b`）、`世界标签库.md`（303 行／`db40188ae3e5d1b9`）、`世界预设库.md`（153 行／`20f79b7c33edfd8c`）；行号＝`ctx-probe` 口径
- 代码侧：`app/src/**`（重点 `core/world/**`、`core/compile/world.ts`、`core/perception/**`、`types/world.ts`）＋ `app/selfcheck/**`、`app/verify/**` 作旁证并**单列标注**
- 线索来源：`design-code-world-system.md`／`-world-tags.md`／`-world-presets.md`（22 片对账）；**本表每条已自行回查资产与代码原文**，新增/订正处已在行内标 `↺` 或 `+`
- 三态计数：**缺失 16 · 过度设计 3 · 偏差 4**（合计 23 条）；另有 1 条**对齐**（不计差异，见下表脚注）
- 只挂账不修：未改任何资产／代码／规格／账本；未落任何凭据类内容

| # | 资产条款（行号＋引文） | 代码落点（行号＋引文） | 判定 | 建议 | 优先级 |
|---|---|---|---|---|---|
| 1 | `世界标签库.md:20`「`\| nature_id \| nat_coast \|`」；`:50／:79／:107` 同构；`:155`「`\| dwell_id \| dwell_city \|`」、`:191／:215／:240` | 无落点。检索 `nature_id\|dwell_id\|nat_coast\|dwell_city`（`app/src`＋`app/selfcheck`）⇒ **0 命中**；正样本 `env_nature` 命中 `adapters/ui-api-mobile-form.ts:42`（证口径有效） | 缺失 | 先不管（中文名暂当 id；若入指纹须所有者裁） | 低 |
| 2 | `世界标签库.md:13`「**集合不许增删** —— 七种天气是世界系统 §5.2 的常数,预设只改权重。」 | `core/world/weather.ts:19–23` `selectWeather(uniform, weights)` 只断言「非空」＋「合计为正」，对**类别集合**不设防；夹具 `selfcheck/fixtures/world-window.json:13–17` 只给 3 名 | 缺失 | 修代码（补「集合＝七名」断言） | 中 |
| 3 | `世界系统.md:454–460` 表「晴 35%｜多云 25%｜雨 15%｜雾 10%｜雪 5%｜风暴 5%｜阴 5%」 | `app/src` 全域七名 **0 命中**（唯一命中 `core/compile/param-ranges-derived.ts:205` 是 `#46 原话「雨 → 变慢」` 的 basisRef，与天气实现无关）；唯一数值处＝夹具 `world-window.json:13–17`（晴5／阴3／雨2，自标「测试输入·非产品数值」） | 缺失 | 先不管（数值属 spec §8.2 挂起；已有卡 `t-mv9a20y1` 待口径） | 中 |
| 4 | `世界系统.md:411`「段时长(k) = 1 + floor( PRNG(全局种子, k, "dur") * 6 )        # 1–6 小时」 | 无落点。检索 `"dur"\|段时长\|段长`（`app/src`）⇒ 唯一命中 `cli/stage5.ts:235`（`段时长=${...declaredDurationHours}h`，属记忆／衰减段，见 `types/memory.ts:108`）＝**同形不同义**；`core/world/prng.ts:35` `createPrng(seed)` 只接单一字符串种子，**无 (k, 域) 派生** | 缺失 | 修代码 | 中 |
| 5 | `世界系统.md:412`「段天气(k) = 加权抽取( PRNG(全局种子, k, "wx"), 段天气(k-1) )   # 马尔可夫」 | `core/world/weather.ts:19` 签名 `selectWeather(uniform, weights)` **无 k-1 形参**；`core/world/world.ts:57` 每 tick 独立抽样。检索 `马尔可夫\|markov\|转移\|transition`（`app/src`）⇒ **0 命中** | 缺失 | 修代码 | 中 |
| 6 | `世界系统.md:423`「持久化 \| **只需一行锚点**:`(段序号 k₀, 起始小时 h₀, 天气 w₀)`」；`:424`「重建 \| 从锚点向前推到当前小时——**最多几十次迭代**」 | `types/world.ts:16–21` `WorldAnchor = { seed; opaque }`，自述「七字段的名称未转述 ⇒ 不解析」；全仓无 `rebuild`／`advanceTo` | 缺失 | 修代码（先落解析与重建入口） | 中 |
| 7 | `世界预设库.md:132`「`\| **k₀** \| 常数 0 \|`」；`:134`「`\| **w₀** 初始天气 \| PRNG(种子, 0, "wx") 在 climate 权重下抽 \|`」；`:135`「**段时长 / 段天气**｜照 世界系统 §5.1 原式」 | `"wx"` 在 `app/src` **0 命中**；`core/world/world.ts:72` `createPrng(inputs.anchor.seed)`；`types/world.ts:37` `time: { epochSeconds }` 无 k₀／w₀ | 缺失 | 修代码 | 中 |
| 8 | `世界系统.md:327`「### tick 是缓存刷新,不是状态推进」；`:425` 表行「\| 每小时 tick \| **只刷新缓存,不决定任何事** \|」 | `core/world/world.ts:57` `const weather = selectWeather(rng.nextFloat(), inputs.weatherWeights);` 位于 `:56 advance()` 内逐 tick 执行，结果写入 `:62 weather` ⇒ **tick 在决定天气** | 偏差 | 改文案（或按所有者裁决改代码：`weather` 应＝按 k 重算的缓存） | 高 |
| 9 | `世界系统.md:410`「# 天气由 时间 决定,不由 调用顺序 决定」；`:415`「**关键性质:同一个 k,永远得到同一个结果。**」 | `core/world/prng.ts:35–51` `createPrng` 是**单一连续流**（第 k 个输出取决于前 k 次调用）；`world.ts:74–76` 循环推进 ⇒ 与「一张可以随时查阅的表」（`:416`）语义不同 | 偏差 | 修代码 | 高 |
| 10 | `世界系统.md:191–199` 表（凌晨／深夜／清晨／上午·中午／下午／傍晚／夜晚 × 唤醒基线·句长·自我暴露） | 无落点。检索 `凌晨\|清晨\|上午\|中午\|下午\|傍晚\|夜晚\|深夜\|昼夜\|daypart\|timeSlot`（`app/src`）⇒ **0 行** | 缺失 | 修代码 | 中 |
| 11 | `世界系统.md:522–531` 昼夜八段**范围表**（00:00–05:00 … 22:00–00:00） | 同 #10；`core/time.ts` 无「时刻 → 段」映射函数 | 缺失 | 修代码 | 低 |
| 12 | `世界系统.md:500`「**组合数是 7 × 8 = 56 种。** 这个量适合**模板化描述**,不需要模型。」；`:482`「两者是**独立变量**」 | 无落点。检索 `56\|7×8\|7 8`（`app/src`）⇒ **0 命中**；两维的**两半皆缺**（天气七名见 #3、昼夜八段见 #10）⇒ 乘积无从生成 | 缺失 | 先不管（依赖 #3／#10 先落地） | 低 |
| 13 | `世界系统.md:476`「**理论只要求一件事:每种天气有一条可读的环境描述。**」；`:466–474` 示例表 | `core/perception/perceive.ts:41` `environment: \`时刻=${tick.atEpochSeconds};天气=${tick.weather}\`` ⇒ 只有「时刻;天气名」，无「可读环境描述」字段 | 缺失 | 修代码（描述层） | 中 |
| 14 | `世界系统.md:177–185` 表（晴→评价／雨→衰减／雾→评价·阈值／雪·风暴·阴→基线＋表达／多云→无调制） | `core/world/weather.ts:19–34` 只回类别名、**无落点语义**；`core/perception/perceive.ts:27–32` `NeutralModulation` 仅 `weather`／`eventCount`；检索 `敏感度\|时间常数\|基线`（world＋perception）⇒ 0 | 缺失 | 先不管（§2.5「调倾向」的承接形状未定，宜与情绪模块合裁） | 低 |
| 15 | `世界系统.md:445`「事件(h) = 抽( PRNG(全局种子, h, "evt"), 预设池 )   # 约 5%/小时」 | `core/world/world.ts:58` `const event = selectWeather(rng.nextFloat(), inputs.eventWeights);` ＋ `:63 events: [event]` ⇒ 长度**恒为 1**，频率全由权重表承担；`0.05` 在 `app/src` 0 命中 | 偏差 | 改文案（或改代码：把 5% 落成「空事件」分支） | 中 |
| 16 | `世界系统.md:512–518`（与现实同步：真实时间戳／真实日期／**默认 UTC+8**／不加速不减速不暂停） | `core/world/world.ts:11`「**零真实时钟**：时间从锚点/夹具给定的初始时刻起…（不读 `Date.now`）」；`:61` `atEpochSeconds: inputs.initialEpochSeconds + (index + 1) * TICK_SECONDS` | 偏差 | 改文案（口径冲突：资产的「实时」与代码的「纯函数」须所有者裁一次） | 高 |
| 17 | `世界系统.md:540–544` 时间感知三层（休眠感知／心跳节律／生命周期锚定）；`:546` 自陈「这一层是感知层职责」 | 检索 `休眠`（`app/src`）⇒ **0 命中** | 缺失 | 先不管（归属感知层，本模块只登记） | 低 |
| 18 | `世界系统.md:571`「\`\| 涨潮 / 退潮 \| 每约 6 小时 \| 推导 \|\`」；`:572`「\`\| 月相变化 \| 每天 \| 推导(实际周期 29.5 天) \|\`」 | 检索 `29.5\|涨潮\|退潮\|月相\|潮汐`（`app/src`）⇒ 唯一命中 `core/phase-order.ts:10` 的**清单字符串**，无字段、无函数 | 缺失 | 先不管（属世界系统其它节，本模块只登记） | 低 |
| 19 | 三件检索 `modelCallCount\|zeroToken\|形状未转述\|provenance` ⇒ **0 命中**（资产只说 `世界系统.md:325`「**全部零 token。** 这一节里没有任何一步需要模型。」） | `types/world.ts:59–82`（`modelCallCount`／`zeroTokenScope`／`shapeStatus{worldStateFields, perceptionSixSteps, anchorSevenFields}`／`provenance`／`anchorSha256`）；`core/world/world.ts:22–31`（`SHAPE_STUB`／`SHAPE_STUB_REGISTERED_AS`／`ZERO_TOKEN_SCOPE`） | 过度设计 | 先不管（取证壳；出处＝`team/spec-stage4.md`，非资产） | 低 |
| 20 | 三件检索 `weatherValueSet\|data-dsh-world-section\|写档案\|看雷达图` ⇒ **0 命中** | `types/world.ts:58` `weatherValueSet`（`selfcheck/check-stage4.mjs:84` 用它断言「天气真的在变」）；`core/compile/world.ts:123–131`（`WORLD_SECTION_MARKER`／`WORLD_REQUIRED_MARKER`／`INIT_STEP_LABELS`／`initStepMarker`） | 过度设计 | 先不管（验收／机检用具） | 低 |
| 21 | `世界标签库.md` 给的是 `nature_id`／`dwell_id`（见 #1），**无** `env_nature`／`env_civ` | `core/compile/world.ts:29–33` `WORLD_PARAM_ID_NATURE='env_nature'`／`WORLD_PARAM_ID_CIV='env_civ'`，注释自述「**团队构造 · 文档未载**」 | 过度设计 | 先不管（已自陈出处） | 低 |
| 22 | `世界标签库.md:271–274` 每自然维下按 **孤居→城市→乡镇→府邸** 排（`\| 1 \| **海洋性 × 孤居** \|`） | `core/compile/world.ts:27` 序＝城市→乡镇→孤居→府邸 ⇒ `world.ts:114 worldCombos()` 首格＝`海洋性×城市` ↺ | 偏差 | 先不管（集合等价、次序不等价；若 16 格要用作键再定序） | 低 |

**口径订正（↺，供后续片沿用）**：`design-code-world-tags.md:31,45` 记「`worldCombos()` 全仓无调用点」。复核：调用点**存在 1 处**＝`app/verify/task176-independent.mjs:129` `const combos = mods.world.worldCombos();`（**独立验证脚本**，非产品路径）⇒ 准确说法是「**产品路径 0 调用**，仅验证脚本消费」。

**对齐（不计差异）**：`世界标签库.md:21／51／80／108`（海洋性／内陆平原／高纬／山地）与 `:156／192／216／241`（城市／乡镇／孤居／府邸）↔ `core/compile/world.ts:24` `WORLD_NATURE_TYPES`／`:27` `WORLD_CIV_TYPES`——**逐字、同序，8／8 全对应**（受 `adapters/ui-api-mobile-form.ts:42–43`、`cli/ui-shell.ts:47` 消费）。

## 本模块最该先动的 3 条

1. **#8 tick 语义（偏差 · 高）** —— `core/world/world.ts:56–65` 每 tick 现场抽天气，与资产 `世界系统.md:327／:425`「只刷新缓存，不决定任何事」**语义相反**。这是本模块唯一的**语义级冲突**：不先裁「`WorldTick.weather` 是当场抽出的决定值、还是按 k 重算的缓存」，#4／#5／#6／#7 全都没有落点坐标。建议：**改文案**（若裁为「重算」，才转「修代码」）。
2. **#3＋#2 七种天气的集合与静态概率（缺失 · 中）** —— 资产 `世界系统.md:454–460` 的七行数值 + `世界标签库.md:13`「集合不许增删」在盘上**都不存在**，`selectWeather` 对类别集合不设防。这是本模块**唯一「有现成收纳器、只缺内容」**的缺口（`weather.ts:19–35` 已可用）。建议：**修代码**（补集合断言；数值部分与卡 `t-mv9a20y1` 的口径一起落）。
3. **#4＋#5＋#7 段式与 PRNG 域派生（缺失 · 中）** —— 段时长式（`:411`）、转移式（`:412`）、`PRNG(种子,·,"wx")`（`世界预设库.md:134`）三条**共用同一个缺件**：`core/world/prng.ts:35` 无「(种子, 步序号, 域)」子流派生，`weather.ts:19` 也无 `k-1` 形参。补一处即通三条。建议：**修代码**（`seedToState`（`prng.ts:11`）可作 `(seed‖k‖域)` 的哈希原语，本表只登记不裁法）。

> 判定与建议均为**建议权**，非裁定权；解释权在所有者。所有「先不管」项已注明理由（数值挂起／归属他节／依赖前置），**不等于**「已判定为不需要」。
