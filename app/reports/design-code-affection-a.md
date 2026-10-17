# 设计↔代码 覆盖对账 · 波2 · 感情更新机制.md（**前半**）

- 资产切片＝`感情更新机制.md` **前半**：`##` 节共 23 个，本片取前 12 个 → **L1–426**（§〇 L9 · §一 L37 · §二 L110 · §三 L209 · §四 L319 · §五 L362 · §六 L390；止于 §六 末行 L425，§七「问题一」L430 起归后半）
- 体积（ctx-probe 口径）：`感情更新机制.md | 字节=38405 | 行=932 | sha256_16=e1800be13851763c | token粗估=19203 | 占32K=59%`
- 代码侧口径：`app/src/**`、`app/data/*.json`、`app/selfcheck/**`、`app/verify/*.mjs`（**排除** `app/dist/`、`app/verify/.task139-build/`、`*.bak` 构建/备份副本）
- **已查台账**（先索引用）：`app/reports/design-code-pending.md`、`design-code-variables.md`、`design-code-params-b.md`、`design-code-params-c.md` —— 已载 `dV:L46`（`win_` 五量＝未见）、`pb:L32`（窗口大小＝未见）、`pb:L32＋pc:L59`（#33 形状统计＝未见）、`pc:L13`（β＝部分）。本片只做增量与新口径，不重复搬运。
- 只读对账，**未改任何资产／代码／账本**
- 三态计数：已实现 **6** · 部分 **8** · 未见 **4**（合计 18 条）

| 条款（出处行号） | 代码落点（文件行号） | 三态 |
|---|---|---|
| §〇 上下游表：上游＝`win_` 五量／冲击事件；下游＝感情六维→派生→评价→表达 | 上游「情绪滑动窗口 `win_`」**只作阶段登记**：`app/src/core/phase-order.ts:16`、`:87–89`（`label:'记忆 · 情绪窗口(附录 §8)'`、`writes:['记忆条目','win_']`）。**无窗口实现文件、无写入者** → 见 `dV:L46` 同名条 | 部分 |
| §〇 时基：**漂移＝`Δt`（真实时间）／冲击＝轮**；「每 N 轮或每 4 小时」**已废** | `app/src/core/state.ts:22`（头注「`elapsed` 是**显式输入**(B4)」）、`:33`（`readonly elapsed: DeltaT`）、`:45`（「时间输入**只有** `elapsed` 一个 —— 没有轮数、没有次数、没有真实时钟」）；`app/src/types/time.ts:54`（`TimeBaseKind='step'\|'turn'\|'tick'`）；`app/src/core/time.ts:66–72`（`IntervalRule = (Δt) => boolean`，B5 判定口）。**「每 4 小时」全库无落点（已废落实）** | 已实现 |
| §〇 明确两条**不存在的边**：感情 ← 记忆／日记 皆**不读**（L21–29） | 负向约束无实现体，但下游侧有正样本：`app/src/core/diary/library.ts:4`（「**日记不得写记忆**」）、`app/src/core/memory/library.ts:4`（§4「日记不得成为记忆的写入边」）。**「感情 ← 记忆/日记」这一对**无任何显式断言或机检 | 部分 |
| §〇 四、**需要模型：否** | 无「这一层需要/不需要模型」的机检落点；`app/src/core/numeric/**` 全部为纯数值函数（正样本 `dynamics.ts`、`decay.ts`） | 未见（搜过：`需要模型`／`needsModel`／`model_free`，全库 0 命中） |
| §1.1 感情读**形态**不读事件；上游封闭（不读文本／事件／记忆库／日记库）L50–75 | 无「感情读窗口形态」的实现路径；上游封闭性无断言 | 未见（搜过：`形态`／`shape`／`摘要`／`读窗口`） |
| §1.1 `win_` **逐维**算、五量与六维**是两套量**、且无「写窗口统计量」路径 L64–68 | `phase-order.ts:16,89` 只有 `writes:['记忆条目','win_']` **这一处写声明**，无消费者、无「两套量」的类型区分 | 部分 |
| §1.2 同一事件不同情绪不同拉动（示例表 L83–86） | 无数值落点；示例属文档层 | 未见 |
| §1.3 单次波动不改变感情；无事件感情也会动 L99–106 | 部分对应：`app/src/core/numeric/dynamics.ts:20,32`（`softConstraint`、`inertiaPush`）保证「推动比看起来小」；但**驱动源必须是外部传入的 `d`（位移）**，无「窗口滑动 ⇒ 位移自变」的机制 | 部分 |
| §2.1 窗口＝**20–30 轮或 24 小时，取较长者** L114–124 | **未见**。检索词：`窗口大小`／`N 轮`／`20–30`／`24 小时`／`sliding window`（`24 小时` 命中 `app/src/core/diary/library.ts:40,57,60 trigger24h`、`app/src/ports/scheduler.ts:26`＝**日记节拍**，非本轮窗口）。正样本对照：`app/src/core/world/world.ts:36,51` 有窗口长度字段，但明标「**测试输入 · 非产品数值**」 | 未见 |
| §2.1 窗口由**情绪层**推进，本模块只读不写 L133 | `phase-order.ts:87–89`（`G` 阶段 `writes:['记忆条目','win_']`）；但该阶段**无消费方**，且 `阶段登记` 不区分「谁推进」 | 部分 |
| §2.2 边际统计三量 `win_mean`／`win_freq`／`win_trend`（逐维各一）L143–145 | **未见**。宽模式复核 `grep -rn 'win_mean\|win_freq\|win_trend\|win_peak\|win_recovery' app/src app/data app/selfcheck app/verify`（去 `.bak` 与 `.task139-build`）⇒ **0 命中文件**。正样本＝同层 `dynamics.ts:63 affectionContinuousStep`（数值层已有落点模板，缺的是量本身） | 未见 |
| §2.2 形状统计两量 `win_peak`／`win_recovery` L159–160 | 同上 **0 命中**（与 `pb:L32＋pc:L59` 同结论） | 未见 |
| §2.2 均值 vs 频率两者都要；**承诺感唯一上升条件＝序列模式** L162–181、§四 L325、L336–358 | 无序列模式判定落点。`dynamics.ts:44–57 inertiaPush` 是**标量一步**函数，不持有窗口历史；无「峰值出现 ∧ 回落成立」的谓词 | 未见 |
| §2.2 术语对照：情绪层 **接纳 `emo_acceptance`／趋近 `emo_approach`** 已改名 L195–197 | `app/src/core/id-authority.ts:27`（`emo_acceptance`，名「接纳」）、`:33`（`emo_approach`，名「趋近」）；`app/src/core/compile/param-ranges.ts:87`（#12）／`:93`（#18）；`app/src/core/numeric/approved-config.ts:20,26` | 已实现 |
| §2.2 依恋安全＝**派生量** `aff_security`，不接受直接输入；拉动应落在 `aff_attach_anx`／`aff_attach_avo` L199–202 | 落点同 `定义层` 对账（`compose.ts:16` 派生式）；本片内新证据：`app/src/core/numeric/dynamics.ts:63–79` 的更新式**只作用于传入标量，不区分「可输入量／派生量」** ⇒ 「派生量不得被直接更新」在动力学层无闸门 | 部分 |
| §2.2 **两维有意不进统计**：`emo_disgust` 厌恶、`emo_surprise` 惊讶 L204–205 | **反向证据**：`app/src/core/numeric/vad.ts:32` 属 `NEGATIVE_DIMENSIONS`、`:44` 属 `AROUSAL_LOAD_ORDER`；`emo_surprise` 在 `:34` 属 `NEUTRAL_DIMENSIONS`、`:41` 属 `AROUSAL_LOAD_ORDER`。**「不进窗口统计」这一「有意」语义在全库 0 命中** | 未见 |
| §3.1 漂移执行频率＝**按 `Δt`**，时基＝**tick**，绝不许挂在「步」上 L213、L230–237 | `state.ts:22,33,45,49`（`elapsed` 显式输入 + `DeltaT` 名义类型）；`app/src/core/time.ts:54–60`（`DeltaT.between`＝唯一产生方式，判定 B2）；`app/src/types/time.ts:54`（`step`/`turn`/`tick` 三刻度）。**「漂移取 tick、不得挂 step」这一句无显式断言**（类型层只保证「凭空造 Δt 不成立」） | 部分 |
| §3.1 更新式 `偏移量 = (窗口统计值 − 当前感情值) × 感情更新系数`；**系数 0.02–0.05**，一次只移 1–2 档 L241–250 | 值在册：`app/data/approved-values-stage3.json:38–40`（`"value": 0.03`、`"unit": "每单位真实时间(基准带宽 0.02–0.05 的中点)"`）；读取点 `app/src/core/numeric/approved-config.ts:36,137,172`。**但算式不重合**：`app/src/core/numeric/dynamics.ts:60–79 affectionContinuousStep` 用 `s`（推动源）+ `d`（**位移**）+ `r`（回归速率），而文档式的驱动量是**窗口统计值**、`d` 概念未出现 ⇒ 两者只是形似 | 部分 |
| §3.1 情绪积累→漂移映射表 8 行（L263–270）；读法＝`win_mean`／`win_freq`／`win_peak`＋`win_recovery`（L274–277） | 无逐行驱动表落点；`win_*` 五量 0 命中（见上）。**「渴望长期未被满足 ⇒ 渴望 ↓（习得性无助）」**检索词 `习得性无助`／`无助`／`绝望` ⇒ 全库 **0 命中** | 未见 |
| §3.2 冲击触发：某维 ≥ **极端阈值 θ（如 ≥0.9）**；时基＝轮 L288–292 | `app/src/core/numeric/dynamics.ts:127–129 isImpact(intensity, threshold)`（判定体已落）；阈值在册 `app/src/core/numeric/approved-config.ts:44–45,149–152,180`（`impact.theta.{base,min}`）；下移形状 `dynamics.ts:106–124 thresholdUnderAnxiety`（**形状未载，由调用方注入**，`:119`）。**θ 的 `base` 具体值未落进 `approved-config` 之外的消费点**，且「轮」的时基无断言 | 部分 |
| §3.2 冲击做两件事：①生成一条**长期记忆** ②一次性较大冲击 L296–297 | ②：`dynamics.ts:83–103`（`capImpactSteps`、`capImpactMagnitude`）。①：`app/src/core/ports/store.ts:29`（`长期记忆(三部分②)`）、`app/src/adapters/ui-api-self.ts:14,37`（`/self/memory` **只读**）—— **「冲击 ⇒ 生成一条长期记忆」的写入边未见**（`memory/library.ts:4` 只写「写入 → 推进 Δt → 检索」，触发源非冲击） | 部分 |
| §3.2 约束：冲击不受漂移系数限制，但**单次最多 3 档** L299–302 | `app/src/core/numeric/dynamics.ts:28`（`IMPACT_MAX_STEPS = 3`）、`:87–92 capImpactSteps`（`Math.min(steps, 3)`）；`:84–85` 明写「与 `C` 不是同一单位」 | 已实现 |
| §3.2 冲击示例表 4 行档位（+2~3／−1~2 等）L306–311 | 无数值落点；档位表未进 `app/data/*.json` | 未见 |
| §4 完整拉动对应表：六维 × 方向（L321–334） | 无逐维驱动表落点；仅六维 id／值域在册 `app/src/core/compile/param-ranges.ts:53–56,59,72`、`app/src/core/id-authority.ts:36–41` | 未见 |
| §5 双向闭环（L362–386）：上行＝基线偏移＋评价偏见；下行＝窗口；**闭环可发散，需衰减或钳制** | 上行：`app/src/core/numeric/bias.ts:5,22,55–81`（`bias = Σ(aff−基础值)×w`，权重未载 ⇒ `undetermined`）；下行：无（见 `win_*`）。**「闭环发散 ⇒ 需钳制」无专属落点**；`undetermined.ts:141` 的 `compose.clamp_bounds` 是**初值合成**的钳制界，不是闭环钳制 | 部分 |
| §6 ASEM 层级下移：事件**不直接作用**，须经情绪→窗口 L392–409 | 无 ASEM 通路落点；`app/src/core/compile/param-ranges.ts:170–173`（`PARAM_RANGE_GAPS` 第 21 项 `appr_asem_weight`，权重矩阵**表头亦未见载**） | 未见 |
| §6 不对称性保住：依恋焦虑←恐惧/疏离、依恋回避←愤怒/疏离（L413–416）；统计的是**情绪出现频率**不是事件次数（L421–424） | 维度划分正样本：`app/src/core/numeric/vad.ts:30 POSITIVE_DIMENSIONS`／`:32 NEGATIVE_DIMENSIONS`；但**这是 VAD 的 P/N 划分，不是「哪个情绪喂哪个感情维」的驱动表**，且 `win_freq` 不存在 ⇒ 「频率而非计数」无法落地 | 部分 |

## 待处置清单（文件＋行号，**只挂账不修**）

1. `app/src/core/phase-order.ts:89` —— `writes:['记忆条目','win_']` 是**唯一**的 `win_` 出现处，且**无消费者、无生产者**；§2.2 五量与 §四/§1.1 的整条读数链（形态 → 六维）缺实现。与 `design-code-pending.md` `dV:L46`、`design-code-params-b.md` `pb:L32`、`design-code-params-c.md` `pc:L59` 同源，本条为**增量确认**：宽模式复核 0 命中文件。
2. `app/src/core/numeric/dynamics.ts:60–79` vs 资产 `感情更新机制.md:244` —— `affectionContinuousStep` 的驱动量是 `s`＋`d`（位移），文档式是 `(窗口统计值 − 当前感情值) × 系数`；**「位移」在文档这一片里没有定义**（属 `派生量与动力学`）。两套口径需所有者裁决**是否同一件事**，否则 `aff_drift_band`／`r`／`k` 的挂靠点不明。相关：`app/src/core/compile/scope.ts:58`（`aff_drift_band` 仅登记为规则项）、`app/src/core/numeric/approved-config.ts:39,143–146,173–176`（`driftBand` 只被读取，**无消费者**）。
3. `app/src/core/numeric/vad.ts:32,34,41,44` —— 资产 `感情更新机制.md:204`「`emo_disgust`／`emo_surprise` **有意不进窗口统计**」在代码侧**反向**：两维都进了 `NEGATIVE_DIMENSIONS`／`NEUTRAL_DIMENSIONS`／`AROUSAL_LOAD_ORDER`。需所有者确认**VAD 统计**与**窗口统计**是不是两件事（若是，应各留一处显式排除声明）。
4. `app/src/core/numeric/dynamics.ts:44–57,63–79` —— 惯性通道只保证「推动比看起来小」，**不持有窗口历史**，故 §2.2「峰值出现 ∧ 回落成立」与 §四「承诺感唯一上升条件＝序列模式」**无承载结构**（不是参数缺值，是机制缺类型）。
5. `app/src/core/ports/store.ts:29`＋`app/src/adapters/ui-api-self.ts:14` —— §3.2「冲击 ⇒ 生成一条长期记忆」的**写入边未见**（现只有只读 `memoryCount`／`activationOf`）；`app/src/core/memory/library.ts:4` 的写入触发源也不是冲击。
6. `感情更新机制.md:126–130` 文档**自留观察点**（无对话期间窗口是空样本稀释还是按真实时间滑出）—— 代码侧两种读法**都无落点**，故无法用代码反推；建议与 `刺激与接口.md` §5.13 的 tick 定义一并处置。
7. `app/reports/design-code-pending.md` 建议增列本片新条：`aff:L213＋L230–237`（漂移取 tick／不得挂 step，**仅类型层部分保证**）、`aff:L288–292`（冲击「轮」时基无断言）、`aff:L362–386`（闭环钳制无专属落点）。
