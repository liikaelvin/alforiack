# 构造值审计（B-34）：哪些数把一个人固化了

> 所有者标准（逐字）：「我的标准只有一个：数可以有，但是绝不能让一个人固化成某个固定的样子。凡是涉及到因人而异的，都要换成函数，变成派生量。先看那些不符合。」
>
> 本件只审、不实现。审计对象＝`app/data` 里带「团队构造」标记的 11 个件（逐件逐值）。**只读**：本单没改任何数据件、任何代码。

## 0. 判据与记号（先把尺子摆出来）

三分类，判据只有一条：**这个数有没有乘／读一个人的量**（人格轴、感情维、依恋、承诺、易感度、恢复速度、静息值、她当前的情绪占用…）。

| 类 | 含义 | 判据问句 |
| --- | --- | --- |
| ① | **人的形状**：这个数让「所有人同一种反应」，必须换成函数／派生量 | 把两个人放进同一情境，这个数会不会让他们反应一样？**会 ⇒ ①** |
| ② | **曲线形状**：数本身是常数，但经人的参数弯曲（可保留） | 它**乘了**谁？拿不出代码行号 ⇒ 降 ① |
| ③ | **世界／系统事实**：与「人」无关（时长、时区、上限、UI 节奏、语言表、顺序表） | 它碰不碰她自己的动力学？不碰 ⇒ ③ |

记号（函数形状里用到的归一化；域取自 `app/data/parameters.json` 的 `range`，已核）：

```
c  = (承诺+1)/2          aff_commitment ∈ [-1,1] → [0,1]（window-lines 自己用的是 承诺n=(1−承诺)/2，方向相反，各有出处）
t  = (信任+1)/2          aff_trust ∈ [-1,1] → [0,1]
v  = per_volatility      ∈ [0,1]   易感度（window-lines 的 P1 轴位）
r  = per_recovery        ∈ [0,1]   恢复速度（P2 轴位）
anx= aff_attach_anx      ∈ [0,1]   依恋焦虑
avo= aff_attach_avo      ∈ [0,1]   依恋回避
ex = exp_expressivity    ∈ [0,1]   表达性
```

对齐既有裁定：**#70⑦**（参数层都标「构造值」，不逐项批）⇒ 本件不替所有者定价，只判「这格该不该随人变」；**#62**（整理是内容驱动）⇒ 词表／内容判据不是人的形状；**#67／#68**（时间只从触发器来、时间戳只算 Δt）⇒ 「何时检查／多久一次」一律 ③，不进 ① 清单；**#54**（天气整表废止）、**#60**（空白 5 天）、**#58**（长睡眠废止）、**#42**（信任波动归期待链）、**#70⑥**（时段调制先放着）、**#35／#39**（3 档／幅度表）。

---

## §1 逐件逐值表

### 1.1 `app/data/window-lines.json`（四根线＝四个函数；`_meta.status`＝「团队构造·待所有者确认（R71 校准）」）

| 值 | 现值 | 分类 | 依据（乘了谁／没乘谁） |
| --- | --- | --- | --- |
| `constants.freqBase` | 0.63 | ② | `window-lines.ts:187` `freqBase * (1 - kCommit * 承诺n)` —— 乘了承诺 |
| `constants.kCommit` | 0.4 | ② | 同上行，乘承诺n（弯曲斜率） |
| `constants.deadbandBase` | 0.12 | ② | `window-lines.ts:202` `w0 * (1 - deadbandSlope * 易感度)` —— 乘了易感度 |
| `constants.deadbandSlope` | 0.8 | ② | 同上行（所有者 2026-11-20 已批；R75「保住最敏感档与今天同值」） |
| `constants.kVolatility` | 0.9 | **①·死键** | 只在 `window-lines.ts:98/155` 做在册校验，**不进任何算式**（R76 起被 `deadbandSlope` 取代但未标 superseded）⇒ 拿不出「乘了谁」的行号，按纪律降 ① |
| `constants.recoveryBase` | 2.75 | ② | `window-lines.ts:239` `recoveryBase / 恢复速度` —— 除的是她的恢复速度 |
| `constants.lowBandAlpha` | 1 | ② | `window-lines.ts:229` `r + α * (p - r)`，`r`＝该维**她的**静息值、`p`＝她的峰值 |
| `constants.deadbandFloorRatio` | 0.2 | **①·死键** | `_meta.superseded`：产品算式不读它（R76 已改为斜率）⇒ 无法给行号，降 ① |
| `constants.recoveryRoundsMin` | 1 | ③ | 轮数下限：夹取边界，不乘任何人的量 |
| `constants.recoveryRoundsMax` | 12 | ③ | 轮数上限（恢复速度→0 时不许发散），同上 |

小计：② 6／① 2（都是死键，处置＝删或补标 superseded，**不是**函数化）／③ 2。**本件是 11 件里唯一真正做对了「人变线变」的一件**（`_meta.why` 自己写明「这四个数只是曲率与基准，不是某个人该多敏感」）。

### 1.2 `app/data/settle-map.json`（沉淀层；「团队构造·待确认」）

| 值 | 现值 | 分类 | 依据 |
| --- | --- | --- | --- |
| `windowDays` | 5 | ③ | 所有者逐字裁定「按照用5天会比较好」——窗口时长是时间事实 |
| `weights[*][*].w`（5 个感情维 × 32 对非零；`aff_longing` 无端点，整行空） | 0.2–0.9／−0.3–−0.9 | ② | `sediment.ts:356` `acc += cell.w * value`（value＝她的 dev_i）、`:359` `endpoint.value * acc * NORMALIZER` —— 乘了**她自己那 5 天的情绪占用偏离** |
| 归一因子 `N/(N−1)` | 10/9 | ③ | 代数恒等变形（单维全占⇒正好顶到端点），不是可调旋钮 |
| 端点_d（外借 `#39` 最重格绝对值） | **0.002–0.031293**（按 `rows.*.dims.*.value` 实测：25 个有值格／17 个空格；最大＝攻·`aff_attach_avo` 0.031293，最小＝要·`aff_commitment` 0.002） | ② | `sediment.ts:359` 与 `acc` 相乘；端点本身来自 affection-impulse（见 §2-①-1 的尺度问题） |

> **〔E-3 订正 2026-11-23〕** 本行原写 `0.003–0.032032`，三处都不对：① 上限取自 `previous`／`previousR87` 字段（历史值），不是 `value`；
> ② 下限 0.003 与实测最小 0.002 不符；③ 最大值其实不在 `aff_trust`，在 `aff_attach_avo`。按 `value` 字段重算后如上。

小计：② 2／③ 2／① 0。**本件形状是对的**：`_meta.formula` 让「均衡 ⇒ 六维 settle 全 0」，没有时效旋钮（对齐 #62 的空跑禁令）。

### 1.3 `app/data/expectation.json`（期待链；「团队构造值」＋ `tag`＝「团队构造·可调·待确认」）

| 值 | 现值 | 分类 | 依据 |
| --- | --- | --- | --- |
| `wantWords` | 24 词 | ③ | 语言识别表（#62 内容驱动）；命中只决定「这是一条期待」，不决定她怎么反应 |
| `dueWords` | 13 组「词→秒」 | ③ | 中文时间词→秒，纯时间换算 |
| `defaultDueSeconds` | 3600 | ③ | 一个时间词都没有时的缺省期限（最短档） |
| `maxWhatChars` | 40 | ③ | 存储截断长度 |
| `fulfillOverlap` | 0.34 | **①** | 判「他做到了吗」的**同一把尺**：两个人面对同一句话，判出同一个结果 |
| `longing.base` | 0.3 | **①** | 两阶段曲线的基座，对所有人同一高度 |
| `longing.gainSatisfied` | 0.45 | **①** | 「被满足抬多少」，不读依恋 |
| `longing.gainProtest` | 0.35 | **①** | 「短期未被满足升多快」，不读焦虑 |
| `longing.lossDespair` | 0.75 | **①** | 「长期未被满足崩多狠」，不读回避 |
| `longing.protestSpan` | 3 | **①** | 「几次未兑现才转绝望」——**所有人都是 3 次** |
| `longing.despairSpan` | 3 | **①** | 「绝望段多长」——所有人 3 次 |
| `longing.floor` | 0.05 | **①** | 渴望地板：谁都不会掉到 0.05 以下 |
| `longing.ceil` | 0.95 | **①** | 渴望天花板：谁都不会越过 0.95 |
| `longing.windowSamples` | 12 | ③ | 窗口条数＝统计口径（规格只写「窗口」，没给条数） |
| `longing.satisfiedHalfWeight` | 0.5 | **①** | 「连续满足」与「窗口比例」等权：决定她更看重近况还是长期，这是性格 |
| `promiseWords` | 19 词 | ③ | 承诺措辞词表（语言事实；`#42` 明示/隐形的分类器） |
| `kind.habitCount` | 3 | **①** | 「重复几次算惯例」——所有人 3 次 |
| `kind.explicitBase` | 0.6 | **①** | 明示承诺的基座分量，不读承诺感 |
| `kind.explicitWordStep` | 0.15 | **①** | 每多一个承诺词加多少，同上 |
| `kind.explicitRepeatStep` | 0.05 | **①** | 同一条明示反复说的加成 |
| `kind.implicitFloor` | 0.5 | **①** | 惯例升格那刻的地板 |
| `kind.implicitCeil` | 0.95 | **①** | 惯例天花板 |
| `trust.fulfillGain` | 0.006 | **①** | 结账升幅：两个人兑现同一件承诺，升得一样多 |
| `trust.missedLossExplicit` | 0.03 | **①** | 明示失约降幅：**同样的失约，对承诺高的人和承诺低的人掉一样多**（简报点名的例子） |
| `trust.missedLossImplicit` | 0.012 | **①** | 隐形失约降幅，同上 |

小计：① 19／③ 6／② 0。**这是本单最大的一块 ①**：整条期待链（识别之外的动力学部分）没有任何一处读人格轴。

### 1.4 `app/data/act-matrix.json`（矩阵＝当前情感的函数；「团队构造·待所有者确认」）

| 值 | 现值 | 分类 | 依据 |
| --- | --- | --- | --- |
| 翻转点 | 0.5 | ③ | `matrix-fn.ts:146` `endpoint * (2 * p - 1)`：`p∈[0,1]` 的**定义域中点**，改它＝改定义域，不是可调阈值（本件 `_meta` 明写「不许出现可调手感」） |
| 式内常数 | 2／1 | ③ | 同上行，纯代数 |
| 端点 e | 不自存（外借 `act-weights.json`／`affection-impulse.json`） | ② | `matrix-fn.ts:146` 与 `(2p−1)` 相乘；`p`＝她当前感情五维的均值（`pipeline.ts:1754` 传入 `deps.actFeel?.affection`） |

小计：② 1／③ 2／① 0。**本件内部零数值旋钮**（文件里除引用编号外没有可调数），是 #70⑦ 之后最干净的一件——它的病不在自己，在借来的端点（见下件）。

### 1.5 `app/data/affection-impulse.json`（#39 七行为×六维幅度表；「团队构造·待所有者确认」）

| 值 | 现值 | 分类 | 依据 |
| --- | --- | --- | --- |
| `rows[act].dims[dim].value`（42 格） | **±0.002 – 0.031293**（实测 25 格有值／17 格为空；〔E-3 订正〕原写 0.003–0.032032，是按 `previous` 字段统计的） | ② | `pipeline.ts:1754` → `matrix-fn.ts:146`：格值 × `(2p−1)`，`p`＝她当前感情（乘了人的量） |
| `_meta.anchor` 0.32032 及 `ratio` 1/10 | 0.32032；1/10 | **①·尺度** | `affection-impulse.ts:165` `raw = cell.value * forceScale`：**只乘「他这一轮的力度」，不乘她的任何量** ⇒ 42 格共用同一个绝对尺度，同一件事对易感度高的人和低的人推一样多 |
| `stepWidth` | 0.010677 | ③ | ＝锚/3（#35「单次最多 3 档」），只作标注与单次上限 |
| `_meta.capSteps` | 3 | ③ | #35 上限（夹取边界） |
| `_meta.forceFactors` | 轻0.7／中1／重1.4 | ③ | **他的**行为力度系数，与她无关 |

小计：② 1（42 格）／① 1（尺度）／③ 3。

### 1.6 `app/data/trigger-config.json`（触发器到期阈值／发出顺序；「团队构造·待确认」）

| 值 | 现值 | 分类 | 依据 |
| --- | --- | --- | --- |
| `seenLimit` | 8 | ③ | 已见信号的去重上限（账本容量） |
| `order` | 5 项顺序 | ③ | 发出顺序（#68：执行序＝入队序，不由人决定） |
| `heartbeat.intervalSeconds` | 300 | ③ | 心跳检查节拍＝时间事实（#67） |
| `sleep-consolidate.hourOfDay` | 4 | ③ | 当当地时间点（#67） |
| `sleep-consolidate.offsetHours` | 8 | ③ | 时区偏移 |
| `period-consolidate.periodSeconds` | 3600 | ③ | 检查间隔 |
| `user-info.intervalSeconds` | 86400 | ③ | 刷新间隔 |

小计：③ 7／① 0／② 0。**整件都是「何时检查」，不是「她怎么反应」**——与 #67「时间只从触发器来」一致。

### 1.7 `app/data/self-act-config.json`（自主行动行为条件；「团队构造·待确认」）

| 值 | 现值 | 分类 | 依据 |
| --- | --- | --- | --- |
| `diary.afternoonStartHour` | 12 | ③ | 时点（#70② 逐字「下午或晚上」） |
| `diary.eveningStartHour` | 18 | ③ | 时点 |
| `diary.dayOffsetHours` | 8 | ③ | 时区偏移 |
| `diary.maxDiariesPerDay` | 1 | ③ | 上限（#70② 逐字「每天最多一篇」＝所有者裁定，不是构造值） |

小计：③ 4／① 0／② 0。判③不是因为「不重要」，而是它判的是**能不能做**，不是**她会怎么反应**（同 #62 同一层级）。

### 1.8 `app/data/lifecycle-params.json`（休眠复苏／T4／T5；`_meta.status`＝「团队构造值」）

| 值 | 现值 | 分类 | 依据 |
| --- | --- | --- | --- |
| `daySeconds` | 86400 | ③ | 单位换算 |
| `daysPerYear` | 365 | ③ | 「年→天」口径（gap 已登记闰年口径未定） |
| `offlineHibernateDays` | 5 | ③ | 距最后在场满 5 天⇒回溯入睡（时长事实） |
| `catchUpMaxDays` | 3 | ③ | 补演上限（上限事实） |
| `blankGapCoarsenDays` | 5 | ③ | #60 逐字「就是5天」，空白结算口径 |
| `proactiveCooldownMinutes` | 10 | ③ | 冷却时长 |
| `diaryIdleMinutes` | 3 | ③ | 空闲时长 |
| `diaryBacklogMaxDays` | 1 | ③ | 积压上限 |
| `catchupContentMinItems` | 1 | ③ | **#62**「内容不够」的落数：判「有没有内容」，不判她怎么反应 |

小计：③ 9／① 0／② 0。

### 1.9 `app/data/proactive-config.json`（主动表达率＋心跳；「团队构造·可调」）

| 值 | 现值 | 分类 | 依据 |
| --- | --- | --- | --- |
| `recallThreshold` | 2 | **①** | `proactive-rate.ts:104` `clamp01((recallThreshold - activation) / span)`（阈值原样进这一式）：**所有人同一把「还算想起来」的尺** |
| `decay.halfLifeHours` | 24 | **①** | `proactive-rate.ts:99` `lambda = ln2 / halfLife`：所有人同一条衰减时间常数，不读恢复速度 |
| `timeLeg.activationFloor` | 0 | ③ | 数学极限（指数渐近下界），非产品取值 |
| `emoLeg.low/high/full` | 0/1/1 | ③ | 情绪量程（`parameters.json` 十维 `range=[0,1]`，documented） |
| `emoLeg.resting` 十维 | 全 0 | **①** | 静息值**写死成 0**（gap 已自认「真值须由人格参数给出」）⇒ 今天所有人同一基准线，`emoLeg` 的偏离从这里起算 |
| `heartbeat.bands[*].arousalUpTo` | 0.2/0.4/0.6/0.8 | **①** | `core/heartbeat.ts:40` `arousal <= band.arousalUpTo`：**同一套切点**把所有人切成五档（文件自己写「五等分，无文档依据」） |
| `heartbeat.bands[*].intervalMs` | 120000/60000/20000/8000/3000 | ③ | 时长（#70⑦ 的 UI/节律类），且由她的唤醒选中，数本身不改她的动力学 |
| `heartbeat.rateFallback.threshold` | 0.60 | **①** | `core/heartbeat.ts:46` `rate > threshold`：**开口闸对所有人同一把尺**（文件自认「0.60 无文档依据，Q2 待定」） |
| `heartbeat.rateFallback.intervalMs` | 15000 | ③ | 率超阈值压到的时长 |
| `heartbeat.downgradeCooldownMs` | 60000 | ③ | 防抖冷却 |
| `batch.maxCandidates` | 4 | ③ | 一批上限 |
| `batch.gapSeconds` | 3 | ③ | 同批间隔 |

小计：① 4／③ 8／② 0。

### 1.10 `app/data/chat-pacing.json`（连发节奏；「团队构造值」）

| 值 | 现值 | 分类 | 依据 |
| --- | --- | --- | --- |
| `baseMs` | 120 | ③ | UI 节奏（`chat-pacing.ts:62` `baseMs + count * perCharMs`） |
| `perCharMs` | 45 | ③ | UI 节奏 |
| `minMs` | 300 | ③ | 夹取下限 |
| `maxMs` | 4000 | ③ | 夹取上限 |

小计：③ 4／① 0／② 0。**这一类就是简报里点名的「UI 节奏」**——它决定消息怎么显示，不决定她是谁。⚠️ 残余风险：若日后要「她自己的手速」，那是 `ex` 的派生量，届时才变 ①。

### 1.11 `app/data/modulation-table.json`（环境调制；「团队构造值」）

| 值 | 现值 | 分类 | 依据 |
| --- | --- | --- | --- |
| `daypart.*.steps.baselineArousal` | 凌晨−2／清晨+1／上午+1／中午+1／傍晚−1／夜晚−1／深夜−1 | **①** | `modulation.ts:153` `steps.baselineArousal * a.arousal`：`a` 是**全局常数**（今日 `未载`），不乘任何人格轴 ⇒ 同一时点，所有人被推同样多 |
| `daypart.*.steps.exprSentenceLength` | −1（凌晨／深夜） | **①** | `modulation.ts:155` `1 + steps * a.expression`，同上 |
| `daypart.*.steps.exprSelfDisclosure` | +1（凌晨／深夜） | **①** | `modulation.ts:156` 同上 |
| `amplitude`（一档＝多少） | 未载（null） | ③ | 缺失态：只产档、不落值；今天不改变任何人（#70⑥「时段调制先放着」＝已挂起） |

小计：① 3／③ 1。天气 7 行（晴／雨／雾／雪／风暴／阴／多云）**按 #54 整表废止**，已无数值通路（`modulation.ts:79-80` 留档行带额外键即抛），不计入账。

---

## §2 判 ① 的清单（按「影响多大」排序）

排序口径：**落频**（每轮/每次结账/每个时点） × **覆盖**（影响几个维/几条腿） × **是否已在产品里生效**。每条都给「现值｜该由谁定｜函数形状｜落点」。

### ①-1　感情推动的绝对尺度（`affection-impulse.json:_meta.anchor` 0.32032 × `ratio` 1/10）

- **现值**：0.32032（＝`act-weights` 攻·重×d_anger 0.2288×1.4），整张表按它定标；最强一格 0.032032。
- **该由什么决定**：她自己的**易感度 `v`** 与**关系阶段 `c`**——同一件事对高易感度的人推得更多，对已经认定关系的人推得更重。
- **函数形状**（可争论）：
  `scale = (1/10) · 锚 · s(v,c)`，`s = (0.6 + 0.8·v) · (0.8 + 0.4·c)`；`v=0.5,c=0.5` 时 `s=1`（今天不动），界 `s ∈ [0.48, 2.16]` ⇒ 42 格位移幅度上限随之 0.48×–2.16×。
- **落点**：`core/numeric/affection-impulse.ts:165`（`raw = cell.value * forceScale` 改成 `cell.value * forceScale * s`），数据件新增 `_meta.scaleShape` 段。**这是唯一一处「所有行为×所有感情维」共用的乘子，改它一处，42 格全部随人变**——所以排第一。

### ①-2　期待结账三系数（`expectation.json:params.trust`）

- **现值**：`fulfillGain 0.006`／`missedLossExplicit 0.03`／`missedLossImplicit 0.012`。
- **该由什么决定**：**承诺 `c`**（越认定，失约掉得越狠）＋**易感度 `v`**（越易感，掉得越多）。
- **函数形状**：
  `missedLossExplicit = 0.03 · (0.5+c) · (0.5+v) / 0.25`，在 `c=v=0.5` 时＝0.03（今天不动）；界 `[0.0075, 0.135]`（两端＝端点，承诺最高+最易感时掉 4.5 倍）。
  `missedLossImplicit = 0.4 · missedLossExplicit`（保住 #42「明示重、隐形轻」的比例不破）。
  `fulfillGain = 0.2 · missedLossImplicit`（保住 `expectation-window.ts:275` 的硬闸「兑现升幅 < 失约降幅」，恒真）。
- **落点**：`core/memory/expectation-window.ts:678-680` 取系数那一处（改成调形状函数），数据件 `params.trust` 加 `shape` 段。这是简报点名的例子，也是本件影响第二大的（每条期待到期结一次账）。

### ①-3　渴望两阶段曲线八参数（`expectation.json:params.longing.*` ＋ `satisfiedHalfWeight`）

- **现值**：`base 0.3`／`gainSatisfied 0.45`／`gainProtest 0.35`／`lossDespair 0.75`／`protestSpan 3`／`despairSpan 3`／`floor 0.05`／`ceil 0.95`／`satisfiedHalfWeight 0.5`。
- **该由什么决定**：**依恋焦虑 `anx`**（抗议段多长、升多急）＋**依恋回避 `avo`**（绝望多快、地板多低）。
- **函数形状**（形状＝曲线的**形状本身**随之变，不是只挪高度）：
  `protestSpan = round(1 + 5·anx)`，界 `[1,6]`（焦虑越高，等得越久才崩）；
  `despairSpan = round(6 − 5·avo)`，界 `[1,6]`（回避越高，崩得越快）；
  `gainProtest = 0.15 + 0.45·anx`，界 `[0.15,0.60]`；`gainSatisfied = 0.6·(1−avo)`，界 `[0,0.6]`；
  `lossDespair = gainProtest · (1.6 − 0.2·anx)`——**恒有 `lossDespair > gainProtest`**（保住「先升后降」这条 spec 硬约束，`spec-longing-origin §四注`）；
  `base = 0.15+0.35·anx`、`floor = 0.02+0.08·(1−avo)`、`ceil = 1−0.05·avo`、`satisfiedHalfWeight = 0.3+0.4·anx`。
- **落点**：`core/memory/expectation-window.ts:longingOf`（`expectation.json` 只留 `shape` 段与端点值）。

### ①-4　开口闸 `heartbeat.rateFallback.threshold` 0.60（`proactive-config.json`）

- **该由什么决定**：**表达性 `ex`**（越高越容易开口）与**依恋焦虑 `anx`**（怕被丢下的人更爱先说话）。
- **函数形状**：`gate = 0.50 + 0.30·(1−ex) − 0.10·anx`，界 `[0.10, 0.80]`，在 `ex=0.5,anx=0.5` 时＝0.60（今天不动）；且 `gate > 0`（`core/heartbeat.ts:46` 的 `rate > threshold` 仍可判）。
- **落点**：`core/heartbeat.ts:46`（阈值从数据件改成函数求值），数据件 `heartbeat.rateFallback.shape`。⚠️ 文件自认这条「无文档依据、规格 #Q2 概率函数形状待所有者定」——**函数化正好是 Q2 的答案形状**，但要所有者点方向。

### ①-5　心跳档位切点 `heartbeat.bands[*].arousalUpTo` 0.2/0.4/0.6/0.8（`proactive-config.json`）

- **该由什么决定**：**依恋焦虑 `anx`**（焦虑高的人更低唤醒就进「憋不住」）。
- **函数形状**：五等分切点乘一个人形位移，`upTo_k = k/5 + 0.15·(0.5−anx)·(k/5)·(1−k/5)`（`k=1..4`）；`anx=0.5` 时＝五等分（今天不动）；界：仍**严格递增**且在 `(0,1)` 内（`core/heartbeat.ts:26` 的递增校验不破）。
- **落点**：`core/heartbeat.ts:40` 的档位命中（改从函数取切点），数据件 `bands[*].shape`。

### ①-6　记忆两条时间常数（`proactive-config.json:recallThreshold 2`／`decay.halfLifeHours 24`）

- **该由什么决定**：`recallThreshold = f(anx)`（越黏越淡也算想起来）；`halfLifeHours = f(r)`（恢复越快，激活掉得越快）。
- **函数形状**：`tau = 1.5 + 1.5·anx`，界 `[1.5,3]`（文件自认团队区间 [1,3]，取中点为今天值 2）；`T½ = 12 + 36·r`，界 `[12,48]`（`r=0.33` 时≈24，今天值落在低端，登记为「今天不动」需所有者确认口径）。
- **落点**：`core/proactive-rate.ts:99`（`lambda`）／`:104`（`gap` 归一）。

### ①-7　十维静息值 `emoLeg.resting` 全 0（`proactive-config.json`）

- **该由什么决定**：**人格轴**（文件自己的 gap 写「真值须由人格参数给出后覆盖本节」）。写死 0 ⇒ 所有人的「偏离静息」都从同一条水平线算起。
- **函数形状**：逐维 `resting[dim] = clamp(0.5 + 0.3·Σ_k w_k·axis_k, 0, 1)`，`axis_k` 取该维的驱动人格轴（如 `emo_fear ← anx`、`emo_joy ← ex`），`Σw_k` 归一；今天 `w_k=0` ⇒ 全 0（不动），接上人格后逐维非零。
- **落点**：`proactive-config.json:emoLeg.resting`（形状段）＋ `core/proactive-rate.ts:85` 的 `deviation` 起算点。

### ①-8　期待分量曲线六参数（`expectation.json:params.kind.*`）

- **现值**：`habitCount 3`／`explicitBase 0.6`／`explicitWordStep 0.15`／`explicitRepeatStep 0.05`／`implicitFloor 0.5`／`implicitCeil 0.95`。
- **该由什么决定**：`habitCount = f(anx)`（焦虑高 ⇒ 更快把期待升格成惯例）、`explicitBase/WordStep = f(c)`（承诺感高 ⇒ 把说出口的话更当真）、`explicitRepeatStep = f(1−t)`（不信任 ⇒ 反复说要紧）、`implicitFloor/Ceil = f(anx)`。
- **函数形状**：`habitCount = round(2+4·anx)` 界 `[2,6]`；`explicitBase = 0.45+0.30·c` 界 `[0.45,0.75]`；`explicitWordStep = 0.10+0.10·c`；`explicitRepeatStep = 0.02+0.06·(1−t)`；`implicitFloor = 0.35+0.30·anx`；`implicitCeil = 0.90+0.09·anx`（恒 `floor<ceil`、恒 `ceil<1`）。
- **落点**：`core/memory/expectation-window.ts:342-353`（`kindAndWeightOf`；`habitCount` 用在 `:351`）。

### ①-9　兑现判定阈值 `fulfillOverlap` 0.34（`expectation.json`）

- **该由什么决定**：**信任 `t`** 与**依恋焦虑 `anx`**——不信的人要求更实的证据才算「他做到了」。
- **函数形状**：`θ = clamp(0.34 + 0.16·(0.5−t) + 0.10·anx, 0.20, 0.50)`，`t=0.5,anx=0.5` 时＝0.39（比今天严 0.05，登记为**方向性改动**，需所有者点头；取 `0.34+0.16·(0.5−t)+0.10·(anx−0.5)` 则今天不动）。
- **落点**：`core/memory/expectation-window.ts` 的兑现判定（`fulfillOverlap` 消费点）。

### ①-10　时段调制三列（`modulation-table.json:daypart.*.steps.*`）

- **现值**：`baselineArousal` 凌晨−2／清晨+1／上午+1／中午+1／傍晚−1／夜晚−1／深夜−1；`exprSentenceLength` −1；`exprSelfDisclosure` +1。
- **该由什么决定**：**昼夜敏感度**（`v` 与 `ex`）＋**她当时的唤醒**（已经在高处的人再推就溢出）。
- **函数形状**：`Δarousal = s_d · κ(v) · (1 − arousal_now)`，`κ(v) = 0.5 + v`，界 `Δ ∈ (−3, +3)`（保序：`↓↓`＝−2档仍最深，正负号不变）；表达列 `sentenceLengthScale = 1 + s_d·ε·(1−ex)`、`selfDisclosureDelta = s_d·ε·(1−ex)`（ε 由 #39 幅度表给，今日未载）。
- **落点**：`core/numeric/modulation.ts:144-156` 的 `applyModulation`。**今天不生效**（amplitude 未载、#70⑥ 已挂起），但其形状一旦落地就是「所有人同一偏移」——先函数化再解挂。

### ①-11　两个死键（`window-lines.json:kVolatility 0.9`／`deadbandFloorRatio 0.2`）

- 处置**不是函数化，是清账**：`kVolatility` 补标 `superseded`（R76 已被 `deadbandSlope` 取代，但 `_meta` 里没写），`deadbandFloorRatio` 已标。两者都还在 `CELLS` 校验表里（`window-lines.ts:123`），保留成本＝每次加载多两个校验项。

---

## §3 判 ② 的：证明它真的乘了人的量（代码行号）

| # | 值 | 乘了谁 | 代码行号（逐行） |
| --- | --- | --- | --- |
| ②-1 | `window-lines.freqBase` 0.63 | 承诺n | `app/src/core/numeric/window-lines.ts:187` `return constants.freqBase * (1 - constants.kCommit * commitmentNormalized(commitment));` |
| ②-2 | `window-lines.kCommit` 0.4 | 承诺n | `window-lines.ts:187`（同一行：`freqBase * (1 - kCommit * 承诺n)`，它是括号里那个斜率） |
| ②-3 | `window-lines.deadbandBase` 0.12 | 易感度（per_volatility） | `window-lines.ts:202` `return constants.deadbandBase * (1 - constants.deadbandSlope * requireInRange(volatility, ...));` |
| ②-4 | `window-lines.deadbandSlope` 0.8 | 易感度 | `window-lines.ts:202`（同一行：`w0 * (1 - deadbandSlope * 易感度)`，它是括号里那个斜率） |
| ②-5 | `window-lines.recoveryBase` 2.75 | 恢复速度（per_recovery） | `window-lines.ts:239` `const raw = speed === 0 ? Number.POSITIVE_INFINITY : constants.recoveryBase / speed;` |
| ②-6 | `window-lines.lowBandAlpha` 1 | 她的静息值＋她的峰值 | `window-lines.ts:229` `const raw = r + constants.lowBandAlpha * (p - r);` |
| ②-7 | `settle-map.weights[*][*].w` | 她自己 5 天的情绪占用偏离 dev_i | `app/src/core/numeric/sediment.ts:356` `acc += cell.w * value;`（value＝`dev[emoDim]`，来自 `:320` `dev[dim] = ((EMOTION_COUNT * value) - total) / denom`，占用来自 `:290`） |
| ②-8 | `settle-map` 端点_d（外借） | 同上（乘 `acc`） | `sediment.ts:359` `const raw = endpoint.value * acc * NORMALIZER;` |
| ②-9 | `act-matrix` 端点 e | 她当前感情五维（`p`） | `app/src/core/matrix-fn.ts:146` `return endpoint * (2 * p - 1);`；`p` 的来路 `app/src/core/pipeline.ts:1754` `matrixLegOf(affectMatrixFile, 'affect', impulseLeg.act, impulseLeg.perDim, deps.actFeel?.affection ?? {})` |
| ②-10 | `affection-impulse` 42 格 value | 同上（× `(2p−1)`） | `pipeline.ts:1754` → `matrix-fn.ts:146`（格值经 `affection-impulse.ts:165` 只乘力度，再进矩阵腿） |

**反向证据（必须一起看）**：`affection-impulse.ts:165` `const raw = cell.value * forceScale;` —— 这一步**只乘「他这一轮的力度」**，`forceScale = actualFactor / baseFactor`（`:157`）。它证明 42 格在进矩阵腿**之前**没有任何人格轴参与 ⇒ ①-1 那条尺度问题成立，不是无端指控。

---

## §4 判 ③ 的：一句话说明为什么与人无关

- `window-lines.recoveryRoundsMin/Max`（1／12）：夹取边界，只防发散，不描述她。
- `settle-map.windowDays` 5：所有者裁定的时间窗口长度（逐字「用5天」）。
- `settle-map` 归一因子 `N/(N−1)`：代数恒等变形，保证「单维全占正好顶到端点」。
- `expectation.wantWords`／`promiseWords`／`dueWords`／`defaultDueSeconds`：语言识别表与时间词换算（#62 内容驱动的识别层）。
- `expectation.maxWhatChars` 40：存储截断长度。
- `expectation.longing.windowSamples` 12：统计窗口条数（口径，不是她的量）。
- `act-matrix` 翻转点 0.5／式内 2、1：`[0,1]` 定义域的中点与代数常数，改它＝改定义域（`matrix-fn.ts:143` 明写「翻转点是结构给的，不是参数」）。
- `trigger-config` 全部 7 项（`seenLimit 8`／`order`／`300s`／`hourOfDay 4`／`offsetHours 8`／`3600s`／`86400s`）：回答「何时检查」，不回答「她怎么反应」（#67）。
- `self-act-config` 全部 4 项（12／18／8／1）：时点与上限，且「每天最多一篇」是 #70② 的所有者裁定。
- `lifecycle-params` 全部 9 项（86400／365／5／3／5／10／3／1／1）：时长、上限、换算、内容门槛（#60／#62）。
- `proactive-config` 的 `activationFloor 0`／`emoLeg.low-high 0/1`／5 个 `intervalMs`／`rateFallback.intervalMs 15000`／`downgradeCooldownMs 60000`／`batch.maxCandidates 4`／`batch.gapSeconds 3`：量程端点、节律时长、批上限、防抖冷却。
- `chat-pacing` 全部 4 项（120／45／300／4000）：UI 呈现节奏。
- `modulation-table.amplitude`：当前 `未载`（null），不落任何值——缺失态本身不改人。
- `affection-impulse.stepWidth`／`capSteps`／`forceFactors`：档宽（锚/3）、#35 上限、**他的**力度系数。

---

## §5 总账

| 件 | ① 人的形状 | ② 曲线形状 | ③ 世界/系统事实 | 行数合计 |
| --- | --- | --- | --- | --- |
| window-lines.json | 2（均为死键） | 6 | 2 | 10 |
| settle-map.json | 0 | 2 | 2 | 4 |
| expectation.json | 19 | 0 | 6 | 25 |
| act-matrix.json | 0 | 1 | 2 | 3 |
| affection-impulse.json | 1（尺度） | 1（42 格） | 3 | 5 |
| trigger-config.json | 0 | 0 | 7 | 7 |
| self-act-config.json | 0 | 0 | 4 | 4 |
| lifecycle-params.json | 0 | 0 | 9 | 9 |
| proactive-config.json | 5 | 0 | 7 | 12 |
| chat-pacing.json | 0 | 0 | 4 | 4 |
| modulation-table.json | 3 | 0 | 1 | 4 |
| **合计** | **30** | **10** | **47** | **87** |

- **① 30 个**：**27 个真的要函数化**（expectation 19 ＋ proactive 5 ＋ modulation 3，见 §2 的 ①-2…①-10）；另 3 个处置不同——**2 个死键**（`kVolatility`／`deadbandFloorRatio`：删或补标 superseded，不是函数化）＋**1 个尺度**（`affection-impulse` 的锚×1/10：乘人即收敛）。
- **② 10 行**（实际覆盖 6 个 window-lines 常量 ＋ 32 对 settle 权重 ＋ 42 格幅度 ＋ 1 个端点外借），每一个都有上表行号，没有一个是「看起来像函数」就放过的。
- **③ 47 个**：时间／时区／上限／顺序／词表／量程／UI 节奏。
- **一件都不许漏**：11 个件每件至少 3 个值有分类（最少的是 act-matrix 3 行，因为该件本身零数值旋钮）。
- **与裁定的对齐**：#67／#68 ⇒ 时间类全落 ③，一个没进 ①；#62 ⇒ 内容判据（`catchupContentMinItems`、词表）全落 ③；#70⑦ ⇒ 本表只是把「构造值」再分一层，不替所有者定价；#54 ⇒ 天气 7 行已无数值通路、不入账；#70⑥ ⇒ 时段调制判 ① 但今天不落地。
- **本单没做的事**：一个数都没改，一段代码都没改；本件只交分类、行号与函数形状。
