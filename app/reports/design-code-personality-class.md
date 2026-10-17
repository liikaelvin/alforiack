# 设计↔代码 覆盖对账 · 波4 · 人格分类.md（**全部**）

- 资产切片＝`人格分类.md` **全部**：节 23 个（`##` 21 ＋ `###` 2）→ **L1–483**（本片未再对半切；条目按「含公式／阈值／权重／速率／概率／状态迁移／枚举定义」的条款抽取，共 **28 条**）
- 体积（ctx-probe 口径）：`人格分类.md | 字节=56858 | 行=484 | sha256_16=1c211273b605e2d5 | token粗估=28429 | 占32K=87%`（**>32K 阈值，故未整份读**：按 `grep -n "^#"` 定位节头后分三段 offset+limit 精读）
- 代码侧口径：`app/src/**`、`app/data/*.json`、`app/selfcheck/**`、`app/verify/*.mjs`（**排除** `app/dist/`、`app/verify/.task139-build/`、`*.bak`）
- **已查台账**（先索引用）：`app/reports/design-code-pending.md`（`dL:L22/L24/L25/L27` 已载「anx/avo 值域 0–1、中点 0.5 未落为常量」「rate 带 0.02–0.05」）、`design-code-definition-layer.md`、`design-code-dynamics-derivation.md` —— 本片只做增量与新口径，不重复搬运
- 只读对账，**未改任何资产／代码／账本／规格**
- 三态计数：已实现 **5** · 部分 **17** · 未见 **6**（合计 28 条）

| 条款（出处行号） | 代码落点（文件行号） | 三态 |
|---|---|---|
| §1.1 两套定义：语义定义（给模型）／函数定义（给代码）＝「它在方程里当什么用＋量纲＋尺度由谁定」L16–33 | 语义／函数双栏的结构性区分无代码实体。最接近的机制＝「未载项一律走 `undetermined`，不许默认值」：`app/src/core/numeric/undetermined.ts:1–30`（登记表＋`requireNumber`）、`app/src/core/numeric/index.ts:15–25`（「代码里没有任何默认值或占位数值」）。但**两栏的并排校验器不存在** | 部分 |
| §1.3 **参数没有「升 / 降」**：模板给代码的那一栏在参数上落空，须换为「被哪个式子读、当什么用」L62–78 | 无「参数不填升降」的机检。`app/src/core/compile/param-ranges.ts` 的每条记录只有 `low/high/basisKind/basisRef/note`（见 `:85`、`:98–120`），**无升／降字段可填** ⇒ 该约束是"表结构上没有这两栏"，而非显式断言 | 部分 |
| §1.4 ⑥ **双通道**裁决（单一"差一个量级"作废）；`aff_attach_anx` 同时是六处的量 L87–112 | `app/src/core/id-authority.ts:57–59`（`rate_attach_anx` ／ `rate_attach_avo_internal`／`rate_attach_avo_expression` —— **双通道已落为三个 id**）；`app/src/core/compile/param-ranges.ts:98,107,116`（#22/#23/#24 带 0.02–0.05） | 已实现 |
| §1.5 参数三类（框架／人格／派生量）＋「#44 由人格改归派生量，14 是登记口径」L121–153 | `app/src/core/compile/param-ranges-derived.ts`（派生量不冒充参数表行，`:21`）；`app/src/core/compile/param-ranges.ts:163–180`（`PARAM_RANGE_GAPS` 只登记触发条件、不给数） | 部分 |
| §2.0 **三套口径并存**（14 登记行／人格 13＋派生 1／28 数值）；「32 = 29 人格 + 3 框架」L159–195 | 29 项清单实体＝`app/data/parameters.json`（`src/adapters/compile-inputs.ts:5,80–82` 读它）；**14／13／28／32 这四个计数在代码里都不存在**，也无一致性机检 | 部分 |
| §2.1 #**2** 评价偏见：`bias_d = Σ_i (aff_i − aff_i基础值) × w_{d,i}`、`appr'_d = clamp(...)`、`w` 为 **6 × 6** L201 | `app/src/core/numeric/bias.ts:21`（`BIAS_DIMENSION_COUNT = 6`）、`:33–53`（`checkShape` 机检 6×6）、`:55–84`（`biasForDimension` 逐元求和）、`:86–99`（`appraiseWithBias` 内 `Math.min(Math.max(...))` 钳制）；`:2–5` 自陈「式子已载、权重各元留空」 | 已实现 |
| §2.1 #**7** 十维静息值＝衰减目标（不是拉回 0）；同时是表达基线源；量纲 0–1，尺度="分区含义" L202 | `app/src/core/numeric/decay.ts:1–8,21`（`deviation = 当前值 − 静息值`，连续式含 `d·r`）、`:32`（`variant` 两种离散化**不自选默认**）；`app/src/core/compile/param-ranges.ts:85–94`（#10–#19 逐维 0–1，note 引 `人格分类` L202） | 已实现 |
| §2.1 #**21** 称呼三阈值＝**三路选择器**的**先命中先返回**（① anx 超阈→防御式 ② avo 低于阈∧情绪强度高→直呼 ③ 否则→默认）L203 | **枚举已实现**：`app/src/types/expression.ts:40`（`AddressFormChoice = '默认'｜'直呼'｜'防御式'`）、`app/src/core/expression.ts:19,48`（`kind:'selector'`）、`app/src/adapters/file-inputs.ts:84–101`（只收权威选项名）。**选择器本身未实现**：全库无「先命中先返回」的求值函数（`grep 先命中先返回／selector 求值` 0 命中），`exp_address_form` 靠外部输入 | 部分 |
| §2.1 #**23–28** 感情基础值＝锚：① 回归项 `(基础值 − 当前值) × 回归系数`，**回归系数不被调制** ② 表达基线驱动源 ③ 经成长滤镜→实际底色 L204 | ① `app/src/core/numeric/regression.ts:4–5,29–37,39–47`（逐 tick＋闭式解；`:18` 注「基础值不是未定项，由调用方给」）；**「不被调制」无断言** ② 表达基线驱动式无实现：`grep 自我暴露基线／主动行为基线` 无命中 ③ 成长滤镜：`grep 成长滤镜／实际底色` 无命中 | 部分 |
| §2.1 #**23–28** 量纲：亲密/承诺/信任 **−1–+1**；渴望/焦虑/回避 **0–1**；焦虑回避为强度量、**中点 0.5 有明确语义** L204 | 逐维区间＝`app/src/core/compile/param-ranges.ts:59–74`（#5 `aff_attach_anx`／#6 `aff_attach_avo`，0–1）；**−1–+1 那一档未逐维落**；**中点 0.5 未落为常量** —— `#5` 的 note 明写「只作区间、**不取中点**」（与 `design-code-pending.md` `dL:L22` 同结论） | 部分 |
| §2.1 #**44** 正负通道非对称性：`实际衰减率 = r_基础(分维) × 非对称性(感情基础值) × m(依恋焦虑) × m(世界:雨)`；**类改派生量**、方向 `非对称性 = f(感情基础值)` L205 | 乘子链**无实现**。`app/src/core/numeric/undetermined.ts:61–65`（`aff.asymmetry_multiplier`＝「倍率函数**形状只部分载**，数值未定」）；`app/src/core/numeric/index.ts:18–20`（明列「非对称性倍率的**函数形状**」为未做）；`app/src/core/numeric/approved-config.ts:42` 只有 `asymmetry:{from,to}` 两个端点字段 | 未见 |
| §2.1 #**69** 时间感知系数：`主观时长 = 客观时长 × 系数(状态)`，读**四维**（焦虑↑放大／渴望↑放大／承诺↑压缩／回避↑压缩），**必须有饱和/上限** L206 | **四个 id 与带已落**：`app/src/core/compile/param-ranges.ts:124–157`（#25–#28，`0.5–1.5`，note 自标 **「团队构造 · 文档未载」**、方向引 `人格分类` L206）；`app/src/core/id-authority.ts:60–63`（标「团队自造 · 文档未载」）。**乘法式与饱和上限未实现**：`grep 主观时长／subjectiveDuration` 全库 0 命中；`src/core/perception/` 仅 `perceive.ts:11` 自陈「桩 · 形状未转述」 | 部分 |
| §2.1 #**82** ASEM 权重：落点在**评价层**、形状＝「事件类别 × 情绪维度」矩阵、尺度＝「可替代性必须为 0」 L207 | `app/src/core/numeric/structure.ts:83–92`（`AsemShape`：`diagonalBlocks`／`crossBlocks`）、`:94–120`（`checkAsemShape` 机检 2 个对角块＋交叉块趋零）；`app/src/core/numeric/undetermined.ts:117–124,177–180`（矩阵值／块阈值未定）；`app/src/core/compile/param-ranges.ts:170–174`（`appr_asem_weight` 登记触发条件） | 已实现 |
| §2.1 #**83/#84** 更新速率：落在 `偏移量 = (窗口统计值 − 当前感情值) × 感情更新系数`；单位**只能写真实时间**、**不许写「轮」**；#84 状态由 ✅ 改 ⚠️ L208–209 | 带已落＝`app/src/core/compile/param-ranges.ts:102,111`（#22/#23 `0.02–0.05`）；`Δt` 纪律有正样本＝`app/src/core/compile/param-ranges.ts:111` note（「不得写成文档结论」）＋`app/src/types/time.ts`／`app/src/core/state.ts:22,33,45`（时间输入只有 `elapsed`）。**速率档位未落**：`grep 每 N 轮／perTurn` 无命中 | 部分 |
| §2.1 #~~**86**~~ 依恋安全→时间感知：**已删**，「派生量不得作为任何更新的输入」 L210 | 公式在＝`app/src/core/numeric/compose.ts:17–18`（`attachmentSecurity = (1−anx)(1−avo)`）；`app/src/core/numeric/index.ts:8`（标「✅ 已载」）。`data/parameters.json` 已无 #86 行（`grep 86\b／aff_security` 在 `data/parameters.json` 0 命中） | 已实现 |
| §3.1 **三条判据**（① 出现在式子里 ② 角色明确 ③ 范围或尺度的来源明确）；缺一即"给数就是拍的" L216–233 | 有**等价物**：`app/src/core/compile/param-ranges.ts:85–157` 每条带 `basisKind`＋`basisRef`（③ 的载体），`:163–180` `PARAM_RANGE_GAPS` 对 3 项只给 `trigger`（①②③ 全缺则不给数）。**但"三条判据"这个逐项打分器不存在** | 部分 |
| §3.1 ③ 按角色分派：乘子/权重→式子在合理输入下的行为；阈值→**触发率**；速率→几个 tick 走完；基线/零点→**区间上的分区含义** L226–233 | 无「角色→尺度判据」的分派表。`app/src/core/compile/param-ranges.ts` 的 `basisKind` 是四值枚举（`documented-direction`／`team-constructed`／…），**不是按角色分的四行** | 部分 |
| §3.2 #2/#21/#69 处置：w＝6×6、尺度＝触发率（**触发率本身仍缺**）、#69 形状已裁 L239,241,244 | ① w 6×6 ✅＝`bias.ts:21,33–53`（见上）；② 触发率**无容身之处**：`grep 触发率` 在 `app/src` 0 命中（仅 `param-ranges.ts` 的 `trigger`＝**触发条件文案**，不是触发率数值）；③ #69 上限未落 | 部分 |
| §3.2 #44／§3.2 #82 两条**本轮已结清**（#44 缺 `f` 的输入与形式；#82 形状＋尺度已定）L243,245 | #82＝已实现（见上 `structure.ts`）；**#44 的 `f` 只登记未实现**（见上 `undetermined.ts:61–65`） | 部分 |
| §3.3 计数：14 行里 **✅ 完整 1 行（#7）／不完整 13 行**；28 个数值里完整 12／不完整 16 L250–270 | 无对应机检。可做正样本的只有 `param-ranges.ts` 的逐条 `basisKind`／`note`（**逐项打分器不存在**） | 未见 |
| §3.4 缺口分类：结构缺口**本轮已清空**／刻度缺口＝#21 触发率·#44 倍率·亲密承诺信任渴望的分区含义 L272–286 | `app/src/core/compile/param-ranges.ts:163–180` 的 `PARAM_RANGE_GAPS`（3 项）在**数量**上与「刻度缺口」不是一个集合：`aff_drift_band`(#20)／`appr_asem_weight`(#21)／`appr_bias`(#29)。#21 的触发率、#44 的倍率、四维分区含义**都不在**该枚举里 | 部分 |
| §3.5.3 三层取词：① 静态基线←依恋二维持柱 ② 情绪零点/阈值/表达基线←PAD 或 Big Five（**二选一，不要都上**） ③ 动力学←三参数语言 L335–343 | 无落点。`grep PAD／Big Five／PersDyn／三参数语言` 在 `app/**` 0 命中；最接近＝`app/src/core/numeric/vad.ts`（VAD 合成，属"未做"清单 `index.ts:18–20`） | 未见 |
| §3.5.3 ③「静息值」＝**分布的众数**；速率/衰减＝**分布宽度与回归速度**（**两个数，不是同一个数**）L353–364 | `grep Fleeson／众数／分布` 在 `app/**` 0 命中。**两个数**的区分在代码里无正样本：`decay.ts` 只吃 `deviation`＋`rate` 两个**外部传入**数，不表达"位置 vs 宽度" | 未见 |
| §三·六 **判据一**：跨理论不重复计数——每进一个新维度必须能回答"它与已在库里的哪根轴相关是多少"L372–381 | 无入库前关卡。正样本对照：`app/src/core/compile/prototypes.ts:19–31`（`G-008` 只放**标记与原因**，"不提供任何原型集合、距离函数或占位数值"）——**它是"没有"的标记，不是"相关性门"** | 未见 |
| §三·六 **判据二**：写不出「时间常数或零点」含义的维度不许进那 29 项；与 §3.1 三条判据**互相指认** L383–402 | **未见**。检索词：`时间常数`／`零点`／`入库前`／`候选维度`（`app/src`＋`app/verify`＋`app/selfcheck`）⇒ 仅命中 `undetermined.ts:202`（说的是 stage3 第 7 项的公式未转述，**与入库门无关**）与 `cli/stage5.ts:95`（本地零点，**日记节拍**）。宽模式复核 `grep -rn "29 项"` ⇒ `adapters/compile-inputs.ts:5,80–82`、`cli/compile.ts:25,30` —— 全是**读取**该清单，无**准入**校验 | 未见 |
| §4.1–4.2 「类型 → 预设值」确定性查表（**取型**）；护栏①偏移必须有界（"偏移后的 29 项离原型的距离应小于离任何其他原型的距离"）②可校验优先于准确；最低进入条件＝14 行每行满足三条判据 L408–433 | **表在、数不在**：`app/src/core/compile/attachment.ts:68–75`（`AttachmentDefaultRow.defaultValues` **恒为 `null`**）、`:98–99`（统一理由）、`app/src/core/compile/prototypes.ts:19–31`；**距离函数有、原型没**：`app/src/core/numeric/distance.ts:1–12`（欧氏＋z-score，L-55 口径）；**T1/T2 未执行**＝`app/src/core/compile/scope.ts:94–99`、`chain.ts:536–537,620,794`。**护栏①无判定实现**（`distance.ts` 不接原型） | 部分 |
| §5.1 四条口径冲突**全部结清**（一 #29/#83 两层；二 #86 已删；三 `β` 归框架；四 称呼不是有序档位）L456–466 | 三＝`app/src/core/compile/param-ranges.ts`（`β_emo`/`β_aff` 归框架口径）；二＝`data/parameters.json` 无 #86；四＝`app/src/core/expression.ts:19,48`（`kind:'selector'`，非有序档位）；**一（框架定带宽／人格定档位）的"两层"结构未见** | 部分 |
| §5.2 七条登记：五 差一量级＝**工程假设**＋采双通道；六 #44 类与方向；七 漂移分维**归人格侧**（32 不变、组成变）L475–483 | 五＝`id-authority.ts:57–59`（双通道三 id）＋`param-ranges.ts:111`（note 标「不得写成文档结论」）；**七＝档位定义未落**：`param-ranges.ts:166`（`aff_drift_band`「档位／位置量，不是区间量」只登记触发条件）、`approved-config.ts:38`（`driftBand` 有 `high/base/low` 三档字段，**值来自已批准数值文件**） | 部分 |

## 待处置清单（只挂账，不改）

| # | 文件＋行号 | 事项 | 建议（无处置权） |
|---|---|---|---|
| 1 | `app/src/core/compile/attachment.ts:68–75`、`app/src/core/compile/prototypes.ts:19–31`、`app/src/core/numeric/distance.ts:1–12` | 「类型 → 预设值」表在数不在；距离函数在原型集合不在 → T1/T2 未执行（`G-008`）。**这是本片最值得注意的缺口**：§4.1 那张"确定性查表"是整份文档的落点，而它的两端（原型 `P`、预设值）都恒为 `null` | 待所有者裁定 `Q-011` 粒度后回填；本片不代填 |
| 2 | §2.1 #21 L203 ／ `app/src/adapters/file-inputs.ts:84–101`、`app/src/types/expression.ts:40` | 三路选择器**只落了枚举与校验**，**「先命中先返回」的求值未实现** → 两条阈值（焦虑超阈／回避低于阈）在代码里无消费者 | 建议后续片把 `exp_address_form` 的求值口补上 |
| 3 | §2.1 #83/#84 L208–209 ／ `app/src/core/compile/param-ranges.ts:102,111` | 「量级差」已降为工程假设、`#84` 状态 ✅→⚠️，但 **#22/#23/#24 三条带仍同为 `0.02–0.05`**（无档位区分） | 与 `design-code-pending.md` `dL:L24/L27` 合并处置 |
| 4 | §2.1 #44 L205 ／ `undetermined.ts:61–65`、`approved-config.ts:42` | 非对称倍率 `f(感情基础值)` 形状只"部分载"；代码仅有两个端点字段，无函数 | 等 `f` 的形式裁完再接 |
| 5 | §三·六 判据二 L383–402 | **入库前准入校验（时间常数/零点）在代码侧完全不存在**；判据一（跨理论相关性门）同样不存在 | 属新增能力，需所有者授权，非本片范围 |
| 6 | §3.3 L250–270、§3.4 L272–286 | 「14 行／28 数值／完整 1／不完整 13」等**计数无机检**；`PARAM_RANGE_GAPS`（3 项）与文档列的「刻度缺口」集合不一致 | 建议统一为一份可机检的缺口台账 |
| 7 | §3.5.3 L335–364、§5.2 登记七 L481 | 三层取词／静息值＝分布众数／漂移分维归人格侧 —— **代码侧 0 落点**（`grep PAD／Big Five／PersDyn／众数` 0 命中；`driftBand` 值来自已批准数值文件） | 属设计层条目，挂账即可 |
