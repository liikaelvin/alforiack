# 波2 · 感情更新机制.md（后半）↔ 代码 覆盖对账（片B）

- 基准资产：`感情更新机制.md`（sha256_16=`e1800be13851763c`，932 行，38 405 B）
- 本片切片：**后半＝`# 十、相对论机制` L634 – 文末 L932**（299 行）。前半（L1–633，含 §9.3 弹簧–阻尼 L571–596）**不属本片**，见下方边界注。
- 行数口径：`ctx-probe`。代码侧检索范围：`app/src/**`（`--include=*.ts`，排除 `*.bak`）、`app/data/parameters.json`、`app/reports/`
- 三态：已实现＝代码有与条款**同形**的落点；部分＝只落形状／只登记 id，**数值或消费点缺**；未见＝宽模式检索 0 命中。
- ⚠️ **边界注（易误读）**：任务简报点名的「弹簧–阻尼 L576–579、β 相关 L797／L811」——**L576–579 在前半**（§9.3 两式：偏移量／回归量），本片只覆盖 **L797（`g(x)=1/(1+β·x)`）与 L811–815（平衡式）**。前半两式的代码落点已由前半片负责，本片不重复计入三态。

| 条款（出处行号） | 代码落点（文件行号） | 三态 |
|---|---|---|
| §10.0 相对论＝可套用形式「有效效应 = 基础效应 × 调制因子(参照系)」（L640–644）；五实例表 L650–656 | `app/src/core/phase-order.ts` L68–72（相位 D 读「上轮位移·调制信号」）；`app/src/core/numeric/eight-steps.ts` L51（`perceptionModulation` 作为情绪加项）／L74（感情连续式含 `g`）。**「五实例」这条**作为编号对象 0 命中 | 部分（调制**位置**在；作为**一条可复用原则**的名称与五实例清单未落，且无任何一处把五者登记为同一原则） |
| §10.2 时间感知系数表：`aff_attach_anx` 放大／`aff_longing` 放大／`aff_commitment` 压缩／`aff_attach_avo` 压缩（L681–686） | `app/src/core/id-authority.ts` L60–63（`time_percept_anx`／`_longing`／`_commitment`／`_avoid` 四项**登记**，source 注「未载」）；`app/src/core/compile/param-ranges.ts` L123–157（index 25–28，区间 0.5–1.5，`basisKind: 'team-constructed'`）；`app/src/adapters/ui-api.ts` L345（界面分组名「时间感知」） | 部分（**四个 id 与方向已登记**；四个系数值「团队构造·文档未载」，**无任何函数把它们合成一个系数**） |
| §10.1 主观时长 = 客观时长 × 时间感知系数（L675–677） | 未见。检索词：`subjective`／`perceived`／`主观时长`／`时间感知系数`／`timePercept` —— `app/src` 里 `time_percept_*` 仅出现在 `id-authority.ts`／`param-ranges.ts`／`ui-api.ts`（登记与界面标签），**无乘法实现、无该系数的消费点**。正样本对照：`app/src/ports/clock.ts` L11 注释虽写「衰减／遗忘／主观时长全都能当场算」，但该文件只导出时钟接口，无主观时长函数 | 未见（宽模式复核后仍 0 命中） |
| §10.3 主观时长写入 `aff_longing` 与 `aff_attach_anx` 的输入（L704–705）；§10.3 接口自足说明「主观时长由感知层算出再送进本模块」（L718–722） | 未见。检索词：`aff_longing` 全仓命中共 5 处（`id-authority.ts` L39、`param-ranges.ts` L56、`param-ranges.ts` L133、`approved-config.ts` L96 的 `stage.boundary.longing_commitment` 键名），**无更新式、无入参点** | 未见（`aff_longing` 只有 id／值域／阶段边界键名，**没有更新通道**） |
| §10.5 耦合方向：`aff_longing → 时间感知系数 → 主观时长 → aff_longing` 正反馈（L741–743） | 同上（该边两端都无实现） | 未见 |
| §10.5 裁定「这条边**必须有饱和（或上限）**；时间感知系数**按维有上界**，不是无界乘法；**具体上界待定**」（L753–764） | 未见。检索词：`saturate`／`clampRate`／`upperBound`／`maxMultiplier`／`饱和`／`上界`（`app/src` 全仓）—— `app/src` 0 命中；「上界待定」只在参数侧以区间形式出现（`param-ranges.ts` L123–157 的 0.5–1.5 包络），**不是运行时对系数的钳制** | 未见（**这是本轮最硬的缺口**：裁定已下、形状已定，代码侧连登记都没有） |
| §10.2 注「派生量不得作为任何更新的输入」（L688–695，`aff_security` 移出系数表） | `app/src/core/numeric/eight-steps.ts` L82（第 6 步：`attachSecurity = (1−anx)(1−avo)`，标注「三项都是派生，不得当成可自由填的独立参数」）／L166（实现）；`app/src/core/compile/attachment.ts` L26–27（警告 `aff_security` 的示例≠规格） | 已实现（**规则与落点同形**；`aff_security` 在八步更新里是**输出**而非输入） |
| §10.6 `g(d) = 1/(1+β·d)`，递减、`d=0` 时 `g=1`（L795–798）；平衡式 `s·更新系数·g(d) = d·回归系数`（L811–815） | `app/src/core/numeric/dynamics.ts` L32–37（`softConstraint(d, beta)` 即 `1/(1+beta*d)`）／L40–57（`inertiaPush`：`rawPush × gain × g(d)`）／L63–85（`affectionContinuousStep`：`s·k·g(d) − d·r`）；注释 L17–19 自报出处 `派生量与动力学` **L390／L608** | 已实现（**逐式直连**；`β` 由调用方传入；代码注释出处行号经回查与现版 `派生量与动力学.md` L390／L608 **一致**） |
| §10.6 「只保留 `g`，回复力保持线性，不必再加 `h(d)`」（L832–842） | `app/src/core/numeric/dynamics.ts` L79–84（`回归 = −d × rate`，**无 `h(d)` 项**） | 已实现（结构与建议一致：**单一非线性**） |
| §10.8 实例四 衰减调制：`衰减速率 = r_基础(分维) × 非对称性(感情基础值) × m(焦虑) × m(世界)`（L905）；基础速率**按维分组**（L901） | 分组：`app/src/core/compile/param-ranges-derived.ts` L128／L140／L152／L164／L176（`emo_decay_rate_*` 五档）＋`app/src/core/numeric/approved-config.ts` L76–88（`decayRateByDimension`，逐维收值）＋`app/src/core/numeric/decay.ts` L148–150（逐维衰减）。非对称性：`app/src/core/numeric/structure.ts` L67–80（`asymmetryMultiplier`，锚点 1.1–2.2 线性内插） | 部分（**前两个因子已实现**；**`m(焦虑)` 与 `m(世界)` 两个调制因子在 `app/src` 0 命中**——`mod_anx_on_decay_multiplicative` 只存在于 `param-ranges-derived.ts` L188–196 的区间登记，`approved-config.ts` 里无对应字段） |
| §10.8 定值口径 `衰减速率 = 1 − lag-1 自回归系数`（L907） | `app/src/core/compile/param-ranges-derived.ts` L73–74（`basisRef` 引「参数清单 L943（衰减速率 = 1 − lag-1 自回归系数）」并经 `r = 1/τ` 换算登记） | 部分（口径**作为区间依据被引用**；代码里**没有**把 AR(1) 系数反推成 `r` 的函数） |
| §10.8 实例五 冲击阈值：焦虑→下移、回避→上移、须有下限 `θ_min`（L919–922、L929–930） | `app/src/core/numeric/dynamics.ts` L105–123（`thresholdUnderAnxiety`：结果钳在 `[θ_min, θ_base]`，**对焦虑非增**；下移函数式由调用方注入）；`app/src/core/numeric/approved-config.ts` L44–45／L149–153／L180（`impact.theta = {base, min}`）；`app/src/core/numeric/undetermined.ts` L111–113／L182–185（`impact.theta_shift_shape`：**部分载**） | 部分（**下限 `θ_min` 与单调性已守住**；下移的**具体函数式未载** ⇒ 由调用方注入；**「回避→上移」这一半在代码里 0 命中**——`thresholdUnderAnxiety` 只收 `anxiety`，无 `avo` 入参） |

## 待处置清单（只挂账，未改任何文件）

1. **`app/src/core/numeric/` 缺时间感知层**：资产 L675–677／L741–743／L753–764 已把「主观时长＝客观时长×系数」「系数按维有上界」定为**已裁形状**，但 `app/src` 只有四个 id 的登记（`id-authority.ts` L60–63）与界面分组名（`ui-api.ts` L345），**无实现、无消费点、无饱和登记**。建议：在 `core/numeric/` 新建独立函数＋在 `undetermined.ts` 登记「上界待定」，或明确写入「不实现」。
2. **`aff_longing` 无更新通道**：全局 5 处命中全是 id／值域／阶段边界键名（`id-authority.ts` L39、`param-ranges.ts` L56／L133、`approved-config.ts` L96），资产 L704–705 要求它读**主观时长**。两条缺口同源，建议合并处置。
3. **`m(焦虑)` / `m(世界)` 无运行时字段**：`param-ranges-derived.ts` L188–196／L304–308 已登记乘性分支区间且注明「**本单不代裁**」，但 `approved-config.ts` 的 `Stage3ApprovedConfig`（L31–50）无对应字段，`decay.ts` 的 `decayCurve`（L66–72）只乘 `rate`。资产 L905 的式子在代码里**只落了 2/4 个因子**。
4. **`thresholdUnderAnxiety` 缺「回避→上移」入参**：`dynamics.ts` L109–114 签名只有 `anxiety`，资产 L922 明确回避高则阈值上移。属**形状已载、入参缺失**，建议交实现侧评估（本片只挂账）。
5. **`emo_decay_rate_*` 五档区间与资产口径的对应关系未在本片核对**：`param-ranges-derived.ts` L128–186 的分组口径（全维／正性组／负性组／悲伤／距离组）与资产 L901 的「按情绪维度分组」（悲伤最久／羞耻最短／内疚>羞耻／焦虑>恐惧）**是否同构，本片未判**——属参数清单片与前半片的范围，此处仅登记线索。
