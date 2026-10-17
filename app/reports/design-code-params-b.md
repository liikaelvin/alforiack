# 波1 · 参数清单.md 第 4–6 节 ↔ 代码 覆盖对账（片B）

- 基准资产：`参数清单.md`（sha256_16=`97c7c888204f87fd`，1080 行，57 278 B）
- 本片切片：`grep -n '^## '` 的第 **4–6** 节 ＝ **L105–L210**（`## 3.2 演化` L105 ／ `## 6.1 基础值` L147 ／ `## 6.2 更新` L160；节内夹的 `# 四、派生量` L116、`# 五、表达层` L129 同属第 4 节区间）
- 行数口径：`ctx-probe`。代码侧检索范围：`app/src`、`app/data/parameters.json`、`app/selfcheck`（`--include=*.ts,*.mjs`）
- ⚠️ **编号口径警告（本片最容易读错的一点）**：资产的 `#NN` **≠** `parameters.json` 的 `index`。例：资产 **#29 漂移系数** ⇒ `parameters.json` **index 22**（L340–354）；资产 **#23–#28 六个基础值** ⇒ `index 1–6`（L7–102）；资产 **#21 称呼三阈值** ⇒ `index 7–9`（L103–150）。下表「代码落点」列一律给**文件＋行号**，需换算处已注明。
- 三态：已实现＝代码有与条款同形/同带的落点；部分＝只落形状或只登记、数值未载；未见＝宽模式检索 0 命中。

| 条款（出处行号） | 代码落点（文件行号） | 三态 |
|---|---|---|
| #7 十维静息值（L109） | `app/data/parameters.json` L151–309（index 10–19 情绪静息值）＋`app/src/core/compile/param-ranges.ts` L85–94（0–1 带）＋`app/src/core/numeric/decay.ts` L2 / L21（拉回静息值 `d=当前值−静息值`） | 部分（十维登记与拉回式在；**静息值本身未落**，`decay.ts` 由调用方传入） |
| #8 每轮更新速率（L110） | `app/src/core/numeric/undetermined.ts` L21（`emo.decay_rate`）＋`app/src/core/numeric/decay.ts` L8（速率按维度分组） | 部分（位置与分组在；速率值未载） |
| #9 惯性残留比例（L111） | `app/src/core/numeric/dynamics.ts` L32 / L40 / L44（`g(d)=1/(1+β·d)`、`inertiaPush`）＋`undetermined.ts` L33 / L39（`inertia.beta_emo`／`beta_aff`） | 部分（软约束式在、β 未载；**「残留比例」这一命名在代码里 0 命中**） |
| #10 世界调制幅度（天气 7 种 × 时段 8 段，L112） | 未见。检索词：`调幅`／`世界调制`／`amplitude`／`modulat`／`天气 7`／`时段 8`（`app/src/core/world/*` 只落天气**抽取**与权重表空则抛错）。正样本对照：`param-ranges-derived.ts` L200 `mod_world_on_decay` 是「世界对**衰减**的倍率 #46」，不是本项 | 未见（宽模式复核后仍 0 命中） |
| #11 P/N 权重（正 3 维＋负 4 维，各归一到 1，L120） | `app/src/core/numeric/vad.ts` L49–68（`mass()`）／L108–113；`undetermined.ts` L99–101（`vad.pn_weights`）；正负维划分 `vad.ts` L33 | 部分（结构＋正负维划分在；**权重数值未载**） |
| #12 唤醒负载 8 维（L121） | `vad.ts` L37–38（`AROUSAL_LOAD_ORDER`）／L82–96（`min(1, Σ 负载×维度)`）；`undetermined.ts` L105–106 | 部分（次序在；负载值未载） |
| #13 矛盾度定值判据 `ambivalence >|净值|`（L122、L124–125） | `vad.ts` L9 / L123（`emo_ambivalence = min(P,N)`）；`app/selfcheck/check-stage3b.mjs` L252–254（P=N=0.8 ⇒ 净值 0、矛盾度 0.8） | 部分（**定义** `min(P,N)` 已落；「矛盾度必须高于净值绝对值」这条**判据**在代码/机检里没有断言或消费点） |
| #14 句长驱动权重 6 输入（L133） | 未见。检索词：`driveWeight`／`驱动权重`／`6 个输入`／`句长`。正样本对照：`app/src/core/expression.ts` L39–43 只落**形状＋渲染**（`kind:'interval'`），无权重 | 未见 |
| #15 动作密度驱动权重 5 输入（L134） | 未见（同上检索词＋`动作密度`：命中仅 `expression.ts` L47、`file-inputs.ts` L101、`types/expression.ts` L15——全是键名/解析，无驱动权重） | 未见 |
| #16 比喻温度的驱动权重 4 输入（L135） | 未见（同上；`比喻温度` 命中全为键名与校验） | 未见 |
| #17 自我暴露的驱动权重 5 输入（L136） | 未见（同上） | 未见 |
| #18 主动行为的驱动权重 5 输入（L137） | 未见（`主动` 仅 `id-authority.ts` L47 `exp_initiative`／`types/expression.ts` L57–58 字段名） | 未见 |
| #19 下压优先的强度比（L138） | 未见。检索词：`下压`／`上抬`／`downpress`／`priority` —— **0 命中** | 未见 |
| #20 表达基线（数值部分，5 个数，L139） | 未见。检索词：`表达基线`／`expression_baseline`／`五个数`。正样本对照：`fuse.ts` L18 / L22 / L37 的 `baseline` 是**熔断兜底文本**，同词不同义 | 未见 |
| #21 称呼的三个阈值（L140） | `app/data/parameters.json` L103–150（index 7／8／9：`addr_threshold_anx`／`addr_threshold_avo`／`exp_address_thr_emo`）＋`param-ranges.ts` L82–84（0–1 带）；消费形式见 `types/expression.ts` L40（三选一 `selector`） | 部分（三项已登记、值域 0–1 已落；**阈值数值未载**） |
| #22 句长的目标区间形式（写区间不写单值，L141） | `app/src/core/expression.ts` L39–43（`kind:'interval'`、渲染 `[min, max]`）；`types/expression.ts` L52；`adapters/file-inputs.ts` L67–68 / L120（区间两端校验） | 已实现 |
| #23–#28 六个基础值（亲密／承诺／信任／渴望／依恋焦虑／依恋回避，L151–156） | `parameters.json` L7–102（index 1–6，range −1–1／0–1，`rangeStatus=documented`）＋`param-ranges.ts` L53–81；出厂值：`app/src/core/compile/attachment.ts` L129–136（`defaultValues` 恒 `null`）＋L152（理由＝Q-011） | 部分（登记＋值域在；**出厂值 null，值本身未落**） |
| #29 漂移系数 · 基准带宽 0.02–0.05（L164、L178、L196–198） | `param-ranges.ts` L95–103（index 22 `rate_attach_anx`，note **直引 `参数清单` L164／L180**＝本片行）＋`parameters.json` L340–354；点值：`app/data/approved-values-stage3.json` L31–42（`aff.drift_coefficient`＝0.03，「基准带宽的中点」，L-51 批准） | 已实现（带宽逐字照录；点值为**已批准中点**，与 `param-ranges.ts` L239「不取中点」是两条口径，见缺口注） |
| #30 回归系数（基础值的拉力，L165） | `app/src/core/numeric/regression.ts` L1–20（`(基础值−当前值)×回归系数`，逐 tick＋闭式解）；`undetermined.ts` L27–28；值：`approved-values-stage3.json` L247–258（`aff.regression_coefficient`＝0.02，tier ③）；装配：`approved-config.ts` L35 字段／L136 取值／L171 装入（缺值时 `?? 0`） | 已实现（式子＋批准值＋装配点齐） |
| #31 两类速率的量级差 ⇒ 双通道（表达层快／内部层慢，L166、L179、L204） | `parameters.json` L356–386（index 23 `rate_attach_avo_internal`／index 24 `rate_attach_avo_expression`）＋`param-ranges.ts` L104–121；`param-ranges.ts` L111 明标「与回避差一个量级」是工程假设、**不得写成文档结论** | 已实现（双通道两侧各有独立 id；旧的「差一个量级」未进代码） |
| #32 窗口大小：N 轮（20–30）**或** 24 小时、取较长（L167） | 未见。检索词：`窗口大小`／`N 轮`／`20–30`／`24 小时`／`sliding window`（`24 小时` 命中 `time.ts` L78、`scheduler.ts` L26＝**日记/时钟节拍**，非本轮窗口）。正样本对照：`phase-order.ts` L16 / L87 只写「情绪滑动窗口 `win_`」这个**阶段名**，无窗口长度参数 | 未见（宽模式复核后仍 0 命中） |
| #33 形状统计：峰值＋回落两个量（L168，承诺感唯一机制） | 未见。检索词：`峰值`／`回落`／`peak`／`shape stat`／`形状统计`（`峰值` 仅 `model/sources.ts` L23、`model/wiring.ts` L107＝显存/token 峰值；`回落` 仅 `ui-api.ts` L32 / L117、`world-persist.ts` L122＝「读回落到盘」，同形不同义） | 未见（宽模式复核后仍 0 命中） |

## 小结

- 口径：本片可实现对账条款 **27 条**（#7–#33）。**已实现 4 ／ 部分 13 ／ 未见 10**。
- 最值得注意的一条缺口：**#14–#18＋#20（表达层驱动权重 5 项＋表达基线）整段未见** —— `app/src/core/expression.ts` 只落「表达六维的形状与渲染」，代码里**没有任何把 6／5／4／5／5 个输入算成表达量的落点**；缺口性质＝**表达层只有输出形状、没有驱动层**。
- 次一条：#33「峰值＋回落」是资产自称的**承诺感唯一机制**，代码侧 0 命中（连 `承诺感` 也只在 `id-authority.ts` L37 的 id 表与 `structure.ts` L21 的阶段轴上出现）。
- 只报不改：以上仅为挂账，未改任何资产／代码／台账。
