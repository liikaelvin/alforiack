/**
 * core/compile/param-ranges-derived.ts —— **「有据可推」与「文档已给区间」的落地登记**（`task-numerics`）
 *
 * ## 为什么单独一份（**纯搬迁，语义一字未改**）
 * 原 `./param-ranges.ts` 在 `task-numerics` 追加本节后**越 400 行结构红线**（586 行；判据＝
 * `app/selfcheck/check-code-health.mjs` ①）。本节**整块搬到这里**（原文照搬、逐字未改），
 * 由 `./param-ranges.ts` **再导出** ⇒ **对外导出面一字不变**
 * （`import { PARAM_RANGE_DERIVED } from '…/param-ranges.js'` 的调用方**无需改动**）。
 * **判据强度不变**：`check-param-ranges` 的 ①–⑨ 条、三桶期望值、三种 `basisKind` 枚举都未动。
 *
 * ## 依据（搬迁前原注释的出处，照录）
 * - `team/dsh/numeric-derivability-20261015.md`（可推性四态）；
 * - `team/dsh/numeric-intervals-20261015.md`（区间提案：三框架常数／情绪十维衰减／记忆遗忘与成长）。
 *
 * ## 口径（**不是放宽判据**；见搬迁前原注释第 1–6 条，原文已随本节搬运）
 */

import type { ParamRangeBasisKind } from './param-ranges.js';

/** 一条**落地登记**：与 `ParamRangeBand` 同形，但**不参与 `PARAM_RANGE_BANDS` 的三桶对账**
 *  （它们**不在** `app/data/parameters.json` 的 31 行里——不冒充参数表行、不撑大三桶合计）。 */
export interface ParamRangeDerived {
  readonly id: string;
  readonly low: number;
  readonly high: number;
  /** 单位（量纲）；**逐字写清，避免跨桶相减**。 */
  readonly unit: string;
  readonly basisKind: ParamRangeBasisKind;
  /** 依据出处（文件名＋行号）。 */
  readonly basisRef: string;
  /** 推导式（**有据可推**者必写；照录者写"照录"）。 */
  readonly formula: string;
  /** 是否由推导得出（`true`）还是照录文档／提案区间（`false`）。 */
  readonly derived: boolean;
  /** **点值型**（原文已给死值，`low`／`high` 只是跨度登记，不是估计区间）。 */
  readonly pointLike: boolean;
  readonly note: string;
}

/** 一条**待所有者定的选择**（**不得给区间**；只记"等哪一句"）。 */
export interface ParamRangePendingChoice {
  readonly id: string;
  /** 现状（保持未定）。 */
  readonly stillUndetermined: string;
  /** 等哪一句话。 */
  readonly awaitingOwner: string;
  readonly basisRef: string;
}

/**
 * **新增落地条目**（`task-numerics`；逐条带推导式与出处）。
 * ⚠️ 不落地的理由写在各条 `note` 与 `PARAM_RANGE_PENDING_CHOICES` 里；**不为变绿编数**。
 */
export const PARAM_RANGE_DERIVED: readonly ParamRangeDerived[] = [
  {
    id: 'tau_emo_recovery_time',
    low: 0.9,
    high: 6,
    unit: '小时',
    basisKind: 'team-constructed',
    basisRef: "team/dsh/numeric-derivability-20261015.md §1 量2（第 17 行）「τ_emo ∈ (0, 数小时]」＋§2.1 第 1 行（第 45 行）；参数清单 L961（自回归系数 = exp(−Δt/τ)）／L967（τ = −Δt/ln(自回归系数)）；刺激与接口 L1123（情绪衰减时标＝秒–小时）；世界系统 L63／L76（tick＝1 小时，T-117）",
    formula: "τ = −Δt/ln(ρ)；Δt 取 1 h（原「tick＝1 小时」；tick 已删，2026-10-15 所有者裁定）；时标域由文档盖章 τ_emo ∈ (0, 数小时] ⇒ 取可算上界 τ_emo ∈ [0.9, 6] h（6＝team/spec-value-layer.md §8.1 L131 的 1–6 tick（引文照录）；0.9＝末位保留一位小数）",
    derived: true,
    pointLike: false,
    note: "**有据可推**（本条＝推导所得，不是照录）。`numeric-intervals` §3 第 4 条把\"情绪几小时平一次\"呈给所有者认，`numeric-derivability` §2.1 判定**该处本应由程序算** ⇒ 本单照后者落。**落到角色身上仍须逐维拟合自回归系数**（参数清单 L969–L975 反推步骤），**本区间只给\"该落在哪个量级\"，不填点值**。",
  },
  {
    id: 'r_emo_all_dimensions',
    low: 0.0014,
    high: 1.1111,
    unit: '1/小时（＝1/小时（原「1/tick」））',
    basisKind: 'team-constructed',
    basisRef: "team/dsh/numeric-derivability-20261015.md §1 量2（第 17 行：「再代入 r = 1/τ 得 r_emo 的量级」）；参数清单 L943（衰减速率 = 1 − lag-1 自回归系数）／L236（#43：按维度分组，十维各有自己的 r）；变量关系表 L164／L322；team/spec-value-layer.md §8.1 L131（r＝1–6 tick）；team/research/methods-01.md L470／L475（AR(1) 中位数 0.12–0.32，原文自标\"个别研究取值\"）",
    formula: "r_emo = 1/τ_emo；主读数（文档盖章时标）τ_emo ∈ [0.9, 6] h ⇒ r_emo ∈ [1/6, 1/0.9] = [0.1667, 1.1111] 1/h；下界另按保守端 1/720 = 0.0014 ⇒ 登记并集 [0.0014, 1.1111]",
    derived: true,
    pointLike: false,
    note: "**有据可推**（推导所得区间；刻度＝每小时）。⚠️ **不得与文档载值互相印证、更不得相减**：`parameters.json` #22–#24 的 0.02–0.05 是**另一件事**（参数清单 L164／L166 ＋ L256–258 明写情绪十维基础衰减率「与之不是同一件事」）；`numeric-intervals` §1.2 自标**团队构造**，其 §〇 亦记该带宽\"只归 #29\"。**下界 0.0014＝保守端、不是拟合结果**；逐维拟合值仍待历史序列（不给点值）。",
  },
  {
    id: 'r_aff_regression',
    low: 0.0014,
    high: 0.006,
    unit: '1/小时',
    basisKind: 'team-constructed',
    basisRef: "team/dsh/numeric-derivability-20261015.md §2.3（第 61–64 行：「感情回归＝周–月」）；派生量与动力学 L425／理论总纲 L137（周–月）；刺激与接口 L1131（感情回归基础值，不衰减到静息值）",
    formula: "τ_aff ∈ [7, 30] 天 = [168, 720] h ⇒ r_aff = 1/τ_aff ∈ [1/720, 1/168] = [0.0014, 0.0060] 1/h",
    derived: true,
    pointLike: false,
    note: "**有据可推**（时标端点＝文档盖章）。**只给区间、不取中点**。",
  },
  {
    id: 'tau_aff_over_tau_emo',
    low: 28,
    high: 720,
    unit: '倍（无量纲）',
    basisKind: 'team-constructed',
    basisRef: "team/dsh/numeric-derivability-20261015.md §2.3（第 63 行）＋§5（第 117 行：端点比 28–720 已订正）",
    formula: "τ_aff/τ_emo ∈ (7–30 天)/(1–6 小时)：端点比 7 天/6 小时 = 28；30 天/1 小时 = 720",
    derived: true,
    pointLike: false,
    note: "**有据可推**（**这是\"时标比\"，不是\"β 的倍数\"**）。⚠️ 同件第 64 行给出 `β_aff/β_emo = (τ_aff/τ_emo)·(r_aff/r_emo)` ⇒ **β 的倍数仍欠定**（见 PARAM_RANGE_PENDING_CHOICES 第 1 条）。",
  },
  {
    id: 'mem_forgetting_speed_dfdt',
    low: 0.098,
    high: 22.2,
    unit: '遗忘度百分点/小时',
    basisKind: 'team-constructed',
    basisRef: "记忆系统 L303–L305（艾宾浩斯曲线已载：起初最快、后减慢、末段保持）／L309–L312（4 个实测点）／L214（遗忘度 0–100）／L320（阈值「如 70」）；team/dsh/numeric-derivability-20261015.md §1 量3（第 18 行）＋§5 第 109 行（拟合系数由复核复现）",
    formula: "取「遗忘度 F = 100 − 保留率」口径 ⇒ F(t) = 8.5285·lg(t_min) + 40.2852（后 3 点拟合，RMSE 0.66pp）；dF/dt = 8.5285·60/(t_min·ln10) 百分点/小时；端点取文档盖的可见域 20 min 与 1 周 10080 min ⇒ [0.098, 22.20]（20 min 处最快、1 周处最慢，与\"起初最快、后减慢\"同向）",
    derived: true,
    pointLike: false,
    note: "**有据可推（曲线形状＋斜率）**。⚠️ **曲线形式之争文档未决**（同件 §1 量3b：「幂律还是指数?」未见裁定）⇒ 本斜率**只按文档载的 lg 拟合**给出，**不声称是唯一形式下的值**。⚠️ **\"遗忘度\"与\"保留率\"是否同刻度未载**（同件 §2.1 第 3 行、§1d 第 112 行）⇒ 本条**以 F = 100 − 保留率 为前提**，该前提**要人认**。**只给区间、不取中点、不填点值**。",
  },
  {
    id: 'mem_oblivion_span',
    low: 1,
    high: 7,
    unit: '天',
    basisKind: 'team-constructed',
    basisRef: "team/dsh/numeric-derivability-20261015.md §1 量3（第 18 行：后段拟合 F = 8.5285·lg(t_min) + 40.2852，RMSE 0.66pp；F=70 ⇒ t ≈ 3049.2 min ≈ 2.12 天）＋§5 第 109 行（复核复现 3044.1／3049.2 min）＋§5 第 111 行（沿时间轴是内插）；记忆系统 L303–L305／L309–L312／L214／L320／L139；team/dsh/numeric-intervals-20261015.md §1.3（第 56 行：1–7 天）",
    formula: "推导读数：t(F=70) = 10^((70 − 40.2852)/8.5285) = 3049.2 min = 2.12 天（后 3 点拟合；复核复现 3044.1／3049.2 min）；落地区间照录提案 1–7 天（`numeric-intervals` §1.3，团队构造）；**推导读数落在该区间内** ⇒ 本单**不拿拟合值替换提案区间**",
    derived: false,
    pointLike: false,
    note: "**照录提案区间＋一个区间内可复核的推导读数**。⚠️ **本单不另外合成\"阈值跨度\"区间**：那会用到**同一件内两个互相冲突的拟合系数**（后 3 点 a=8.5285／b=40.2852 与 4 点 a=11.0755／b=31.4190），**取哪一族文档未载**（同件 §1 量3b）⇒ **不取、不编**。**唯一要人认的口径＝「遗忘度 70」的刻度**（同件 §2.1／§3 第 4 条）。",
  },
  {
    id: 'emo_decay_rate_all_dimensions_band_a',
    low: 0.02,
    high: 0.05,
    unit: '1/小时（原「1/tick」）',
    basisKind: 'team-constructed',
    basisRef: "team/dsh/numeric-intervals-20261015.md §1.2（第 42 行，A 档·推荐）；参数清单 L236（#43）；派生量与动力学 L496",
    formula: "照录提案 A 档区间（团队构造）",
    derived: false,
    pointLike: false,
    note: "**照录提案**。⚠️ 该件 §1.2 自标**团队构造**，并明写 B 档（0.01–0.10）**需 Lead 认\"越出 L164 不算越界\"** ⇒ **本条只录 A 档，不代裁档位**。与 `r_emo` 的刻度差见该条 note。",
  },
  {
    id: 'emo_decay_rate_positive_group',
    low: 0.03,
    high: 0.05,
    unit: '1/小时（原「1/tick」）',
    basisKind: 'team-constructed',
    basisRef: "team/dsh/numeric-intervals-20261015.md §1.2（第 43 行，正性组：喜悦／期待／惊讶／接纳／趋近）；team/values-proposal-stage3.md L29",
    formula: "照录提案区间（文档只载方向\"正性快于负性\"，无界）",
    derived: false,
    pointLike: false,
    note: "**照录提案**（团队构造）。**不取中点**。",
  },
  {
    id: 'emo_decay_rate_negative_group',
    low: 0.02,
    high: 0.035,
    unit: '1/小时（原「1/tick」）',
    basisKind: 'team-constructed',
    basisRef: "team/dsh/numeric-intervals-20261015.md §1.2（第 44 行，负性组）；team/values-proposal-stage3.md L30",
    formula: "照录提案区间",
    derived: false,
    pointLike: false,
    note: "**照录提案**（团队构造）。**不取中点**。",
  },
  {
    id: 'emo_decay_rate_sadness',
    low: 0.015,
    high: 0.03,
    unit: '1/小时（原「1/tick」）',
    basisKind: 'team-constructed',
    basisRef: "team/dsh/numeric-intervals-20261015.md §1.2（第 45 行）；参数清单 L250–L254（\"悲伤最久\"）",
    formula: "照录提案区间（单列：文档载\"悲伤最久\"）",
    derived: false,
    pointLike: false,
    note: "**照录提案**（团队构造；方向载、界未载）。**不取中点**。",
  },
  {
    id: 'emo_decay_rate_distance_group',
    low: 0.02,
    high: 0.045,
    unit: '1/小时（原「1/tick」）',
    basisKind: 'team-constructed',
    basisRef: "team/dsh/numeric-intervals-20261015.md §1.2（第 46 行，距离组／其余含疏离）；参数清单 L236；派生量与动力学 L429–506",
    formula: "照录提案区间",
    derived: false,
    pointLike: false,
    note: "**照录提案**（团队构造）。**不取中点**。",
  },
  {
    id: 'mod_anx_on_decay_multiplicative',
    low: 0.5,
    high: 1.5,
    unit: '倍（乘性口径）',
    basisKind: 'team-constructed',
    basisRef: "team/dsh/numeric-intervals-20261015.md §1.2（第 47 行）；参数清单 L238（#45）／L799–800（形状已载：m(·) 是 r 的倍率，且\"不能大到让衰减停住\"）",
    formula: "照录提案区间（**乘性分支**：m_anx 是 r 的倍率）",
    derived: false,
    pointLike: false,
    note: "**照录提案 · 两分支之一**。⚠️「乘性还是抑制比例」**文档未载** ⇒ 本区间**以\"乘性\"为前提**；若所有者裁为\"抑制比例\"，应改用 0–1 分支（同件第 47 行）。**本单不代裁**。",
  },
  {
    id: 'mod_world_on_decay',
    low: 0.5,
    high: 1,
    unit: '倍（只能让衰减变慢）',
    basisKind: 'team-constructed',
    basisRef: "team/dsh/numeric-intervals-20261015.md §1.2（第 48 行）；参数清单 L239（#46 原话「雨 → 变慢」）",
    formula: "照录提案区间；**上界 1.0 由文档方向给出**（\"变慢\"非\"加快\"），**下界 0.5 为团队构造**",
    derived: false,
    pointLike: false,
    note: "**照录提案**（上界＝方向推出的硬上界）。**不取中点**。",
  },
  {
    id: 'mem_self_cognition_limit',
    low: 3,
    high: 8,
    unit: '条',
    basisKind: 'team-constructed',
    basisRef: "team/dsh/numeric-intervals-20261015.md §1.3（第 58 行）；记忆系统 L145／L477（核心记忆表 ≤ 5 条＝已载锚点）；参数清单 L354（#76：设上限已定、数值未定）",
    formula: "照录提案区间；锚点＝已载的\"核心记忆 ≤ 5 条\"（两者都应落在\"数得过来\"的量级）",
    derived: false,
    pointLike: false,
    note: "**照录提案**（团队构造；锚点已载）。**不取中点**。",
  },
  {
    id: 'mem_growth_recalc_period',
    low: 1,
    high: 24,
    unit: '小时（原「tick（1 tick＝1 小时）」；tick 已删，2026-10-15 所有者裁定）',
    basisKind: 'team-constructed',
    basisRef: "team/dsh/numeric-intervals-20261015.md §1.3（第 59 行）；记忆系统 L580／L641–643（重算挂 tick）／L634–636（成长值时标＝年）",
    formula: "照录提案区间；上界 24＝把\"及时\"与\"不白算\"分开（团队构造）",
    derived: false,
    pointLike: false,
    note: "**照录提案**。**不取中点**。",
  },
  {
    id: 'mem_top2k_candidates',
    low: 2,
    high: 4,
    unit: '个候选',
    basisKind: 'team-constructed',
    basisRef: "team/dsh/numeric-intervals-20261015.md §1.3（第 62 行）；参数清单 L276（#53「取 top 2k」）／L283（#60 注入上限 ≤3 条）；记忆系统 L298–300",
    formula: "照录提案区间；上界受邻接约束（注入上限 ≤3 条）",
    derived: false,
    pointLike: false,
    note: "**照录提案**（团队构造；整数项）。**不取中点**。",
  },
  {
    id: 'mem_consolidation_thresholds',
    low: 20,
    high: 100,
    unit: '遗忘度上限（核心 20／重要 60／普通 100）',
    basisKind: 'documented-direction',
    basisRef: "记忆系统 L371–L375（三级表）；design-gaps L26（A-8）；参数清单 L279–282（#56–#59）",
    formula: "**照录已载三级门槛**（核心 20／重要 60／普通 100）——**不是区间估计**，low／high 只作跨度登记",
    derived: false,
    pointLike: true,
    note: "**文档已载（无需区间）**：`numeric-intervals` §1.3 第 60 行明写\"已载，无需区间\"。**点值不在此重写**。",
  },
  {
    id: 'mem_consolidation_trigger',
    low: 3,
    high: 8,
    unit: '计数（情感强度 ≥8 ／ 连续 ≥3 轮 ／ 记住指令）',
    basisKind: 'documented-direction',
    basisRef: "team/dsh/numeric-intervals-20261015.md §1.3（第 61 行，转引 记忆系统 L365–L367 与 design-gaps L26 A-8）",
    formula: "**照录已载触发条件**（情感强度 ≥8 ／ 连续 ≥3 轮 ／ `//记住`）——**不是区间估计**，low／high 只作跨度登记",
    derived: false,
    pointLike: true,
    note: "⚠️ **依据只到团队件**：`team/dsh/numeric-intervals-20261015.md` §1.3 第 61 行。**本单未自行读 `记忆系统` L365–L367 原文**（避免整份读 >32K 件）⇒ 只作团队件转引登记。**点值不在此重写**。",
  },
];

/**
 * **保持未定**（`task-numerics` 明确不落）：**等所有者一句话**。
 * ⚠️ 本节**不是缺口桶**（缺口桶是 `PARAM_RANGE_GAPS`，逐条有触发条件）；
 * 本节只记「**已经查清为什么算不出来**」的那几处选择。
 */
export const PARAM_RANGE_PENDING_CHOICES: readonly ParamRangePendingChoice[] = [
  {
    id: 'beta_aff_over_beta_emo_multiplier',
    stillUndetermined: "**β_aff／β_emo 的相对倍数**（`parameters.json` 与本节都不落区间；β 本身不进任何桶）",
    awaitingOwner: "「β_aff 比 β_emo 至少大几倍」**或**先答 `numeric-derivability` §2.3 那句：「**β 是无量纲刚度，还是带档位量纲的系数？**」",
    basisRef: "team/dsh/numeric-derivability-20261015.md §1 量1c（第 16 行「确未载」）＋§2.2 第三行（第 52 行：两层 s 无共同归一化）＋§2.3（第 66／68 行）＋§1d（第 27–29 行检索词清单与正样本）；参数清单 L241（方向原话「感情层,应远大于情绪」）",
  },
  {
    id: 'k_is_third_framework_constant',
    stillUndetermined: "**k 是否算第三个框架常数**（两份正典冲突 ⇒ 本单不押哪一说；k 不进任何桶、不给区间）",
    awaitingOwner: "「认 `参数清单` 那一版（含 k，有编号 #49）」**还是**「认 `变量关系表` 那一版（r／β_emo／β_aff，不含 k）」",
    basisRef: "team/dsh/numeric-derivability-20261015.md §1 量4（第 20 行「两份正典冲突」）＋§3 第 8–9 行；参数清单 L242（k 编为 #49） vs 变量关系表 L322／L337／L347／L381（动力学格＝r／β_emo／β_aff；L381 自称\"收口\"）",
  },
  {
    id: 'beta_dimension_scale_type',
    stillUndetermined: "**β 的量纲口径**（无量纲刚度 vs 带档位量纲的系数）⇒ 连带 §1 量1a 的界值取不到",
    awaitingOwner: "「β 是无量纲的，还是带档位的？」这一句",
    basisRef: "team/dsh/numeric-derivability-20261015.md §1 量1a（第 14 行）＋§2.3（第 66／68 行）",
  },
  {
    id: 'mem_oblivion_threshold_scale',
    stillUndetermined: "「遗忘度 70」＝多少保留率（唯一断点；`parameters.json` #20／#21／#29 保持 `undetermined`）",
    awaitingOwner: "「遗忘度 70 ⇔ 保留率 30%」这一句（认完即可把 `mem_oblivion_span` 收敛到读数 t≈2.12 天）",
    basisRef: "team/dsh/numeric-derivability-20261015.md §2.1 第 3 行（第 46 行）＋§1d 第 112 行（复核判\"确未载\"）＋§3 第 4／10 行",
  },
  {
    id: 'anx_decay_modulation_branch',
    stillUndetermined: "**#45 焦虑对衰减的调制**走哪个分支（乘性倍率 0.5–1.5 vs 抑制比例 0–1）——**本单只落乘性分支，不代裁**",
    awaitingOwner: "「m_anx 是 r 的倍率，还是抑制比例？」这一句",
    basisRef: "team/dsh/numeric-intervals-20261015.md §1.2（第 47 行，两分支）；参数清单 L238（#45）／L799–800",
  },
];

/** **新增落地的计数**（供机检 ⑨ 与 `app/data/numeric-landing-20261015.json` 对账）。 */
export const PARAM_RANGE_DERIVED_TOTAL = {
  /** 由推导得出区间的条数。 */
  derived: PARAM_RANGE_DERIVED.filter((d) => d.derived).length,
  /** 照录文档／提案区间的条数。 */
  recorded: PARAM_RANGE_DERIVED.filter((d) => !d.derived).length,
  /** 点值型（原文已给死值）的条数。 */
  pointLike: PARAM_RANGE_DERIVED.filter((d) => d.pointLike).length,
  /** 登记总条数。 */
  total: PARAM_RANGE_DERIVED.length,
  /** **仍等所有者定**的选择条数。 */
  pendingOwnerChoices: PARAM_RANGE_PENDING_CHOICES.length,
} as const;
