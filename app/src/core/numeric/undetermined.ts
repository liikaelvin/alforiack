/**
 * core/numeric/undetermined.ts —— **未定输入的登记与取值纪律**
 *
 * 出处:`team/spec-stage3.md` §3(逐条公式与常数,列明「已载 / 未载」)、§5(不发明数值)、§6(未定项)。
 *
 * ## 铁律
 * 1. 下表各项**一律不得自造、不得填默认值、不得写占位数值**;
 * 2. 任何依赖它们的计算,若调用方**没把值显式传进来**,必须返回 `undetermined`
 *    (带原因),**不许悄悄用 0 / 1 / 常量顶上去**;
 * 3. 取值只能**由调用方传入**(宿主 / 夹具 / 未来的定值文档),代码里**没有默认值**。
 */

import type { Resolved, UndeterminedInputSpec } from '../../types/numeric.js';

/**
 * **未定输入登记表**(spec-stage3 §3 的定量阻塞项,逐条给原因与出处)。
 * 顺序即 spec §3 的行序(便于逐条核对)。
 */
export const UNDETERMINED_INPUTS: readonly UndeterminedInputSpec[] = [
  {
    id: 'emo.decay_rate',
    name: '情绪衰减速率(按维度分组)',
    reason: '具体值文档未载(具体值待定)',
    source: 'spec-stage3 §3 第 3 项;`刺激与接口` §5.13(Δt 注;原 tick 注,2026-10-15 裁定删 tick);`参数清单` #43',
  },
  {
    id: 'aff.regression_coefficient',
    name: '感情回归系数 #30',
    reason: '形状无、数值未定',
    source: 'spec-stage3 §3 第 4 项;`派生量与动力学` §6.3;pending-numbers PN-29',
  },
  {
    id: 'inertia.beta_emo',
    name: '惯性位移刚度 β_emo',
    reason: '机制已载但数值未定',
    source: 'spec-stage3 §3 第 5 项;`派生量与动力学` §七;pending-numbers PN-17',
  },
  {
    id: 'inertia.beta_aff',
    name: '惯性位移刚度 β_aff',
    reason: '机制已载但数值未定',
    source: 'spec-stage3 §3 第 5 项;`派生量与动力学` §七;pending-numbers PN-17',
  },
  {
    id: 'impact.theta',
    name: '冲击 θ(被焦虑调制)',
    reason: '形状已载、数值未定',
    source: 'spec-stage3 §3 第 6 项;`派生量与动力学` §八',
  },
  {
    id: 'impact.cap_c',
    name: '冲击封顶 C',
    reason: '形状已载、数值未定',
    source: 'spec-stage3 §3 第 6 项;`派生量与动力学` §八',
  },
  {
    id: 'stage.boundaries',
    name: '关系阶段边界(四象限线位置)',
    reason: '分区边界数值未定',
    source: 'spec-stage3 §3 第 9 项;§6 第 9 项;pending-numbers PN-06 / PN-07',
  },
  {
    id: 'aff.asymmetry_multiplier',
    name: '非对称性倍率(＝f(感情基础值))',
    reason: '倍率函数**形状只部分载**,数值未定',
    source: 'spec-stage3 §3 第 10 项;`派生量与动力学` §八 与 #44;pending-numbers PN-13',
  },
  {
    id: 'appr.bias_w',
    name: '评价偏见权重矩阵 w 各元(6×6)',
    reason: '口径已裁为 6×6(L-39),但**各元留空**',
    source: 'spec-stage3 §3 第 13 项;`参数清单` §十七·二 L649 / §十七·五 L741–754;Lead 裁定 L-39',
  },
  {
    id: 'appr.bias_clamp_bounds',
    name: '评价钳制 `appr\'_d` 的上下界',
    reason: '尺度约束的具体界未载',
    source: 'spec-stage3 §3 第 13 项;`参数清单` §十七·五(标「本轮未定,登记为缺口」)',
  },
  {
    id: 'core.framework_r',
    name: '框架常数 r',
    reason: '数值未载',
    source: 'spec-stage3 §3 第 14 项;`施工决策` §15.2;pending-numbers PN-17 / PN-18',
  },
  {
    id: 'core.framework_beta_emo',
    name: '框架常数 β_emo',
    reason: '数值未载',
    source: 'spec-stage3 §3 第 14 项;`施工决策` §15.2',
  },
  {
    id: 'core.framework_beta_aff',
    name: '框架常数 β_aff',
    reason: '数值未载',
    source: 'spec-stage3 §3 第 14 项;`施工决策` §15.2',
  },
  {
    id: 'vad.pn_weights',
    name: 'VAD 的 P/N 权重',
    reason: '公式已载,但 P/N 的权重**数值**未载(且不在 L-51 批准范围内)',
    source: 'spec-stage3-appendix §2 第 2 条',
  },
  {
    id: 'vad.arousal_loads',
    name: '唤醒负载值(只给次序)',
    reason: '附录只给负载**次序**(恐惧最高 … 接纳最低),未给数值',
    source: 'spec-stage3-appendix §2 第 6 条',
  },
  {
    id: 'exp.drive_weights',
    name: '表达层驱动权重 #14–#18',
    reason: '**驱动源已载、权重数值未载**:只给「由谁算」(唤醒静息值／效价基线／attach_avo／intimacy),不给权重',
    source: '`参数清单` L133–L137 #14–#18(均 ⚠);`变量关系表` L84–L88(驱动源)',
  },
  {
    id: 'exp.baseline_values',
    name: '表达基线(数值部分)#20',
    reason: '**D 类、5 个数**的落值未载(与驱动权重 #14–#18 二选一即可落,两者皆缺)',
    source: '`参数清单` L142 #20(⚠);`初始化清单` L139(表达六维的当前值＝表达基线)',
  },
  {
    id: 'exp.address_thresholds',
    name: '称呼的三个阈值 #21',
    reason: '**人格参数(I)**:焦虑超阈／回避低于阈／情绪强度高三条判定分界的数值未载',
    source: '`参数清单` L147 #21(⚠);`变量关系表` L89(称呼三阈值 = I,无基线值)',
  },
  {
    id: 'impact.theta_shift_shape',
    name: '阈值随焦虑下移的具体函数式',
    reason: '**部分载**(回查):「焦虑升高则下移」与「θ_min 必须存在」已载,缺的是**具体函数式**',
    source: 'spec-stage3-appendix §4 第 2–3 条;缺口 **G-021**(回查确认:部分载)',
  },
  {
    id: 'asem.matrix_values',
    name: 'ASEM 矩阵的具体数值',
    reason: '**确认未载**(回查):形状已载(事件类别 × 情绪维度),数值不在 L-51 批准范围',
    source: 'spec-stage3-appendix §7 第 4 条;缺口 **G-020**(回查确认:未载)',
  },
  {
    id: 'asem.block_thresholds',
    name: '「对角块强 / 交叉块≈0」的判定阈值',
    reason: '**确认未载**(回查):尺度约束已载(≈0 / 强),阈值数值未载',
    source: 'spec-stage3-appendix §7 第 3–4 条;缺口 **G-020**',
  },
  {
    id: 'stage.axis_criteria',
    name: '关系阶段每轴的判据与轴间顺序',
    reason: '**待回查确认**:只载「当前分区 + 到达过」与三次跃迁跨三根轴;每轴判据与是否可乱序越过未载',
    source: 'spec-stage3-appendix §5 第 1–3 条',
  },
  {
    id: 'asym.input_dimensions',
    name: '非对称性的输入维度 / 符号形式 / 上下界',
    reason: '**待回查确认**:附录 §6 第 4 条登记**三处缺口**:输入是六维里的哪几个 / 符号翻转还是连续函数 / 倍率上下界',
    source: 'spec-stage3-appendix §6 第 4 条',
  },
  {
    id: 'compose.clamp_bounds',
    name: '合成 `final = clamp(基线 + Σ 染色)` 的钳制界',
    reason: '**部分载**(回查):式子已载,缺的是**钳制界的具体值**',
    source: 'spec-stage3 §3 第 11 项;`量化层设计` §五;缺口 **G-019**(回查确认:部分载)',
  },
  // 阶段 5 / 情绪窗口(task-impl-mememo,spec-fix-mememo §1 与 §2)
  {
    id: 'mem.activation_decay_exponent',
    name: '记忆激活值的衰减参数 d',
    reason: '**只有符号、没有数值**:`记忆系统` L256 原样句只给「`d` = 衰减参数」⇒ 缺的是取值(不填默认值)',
    source: '`记忆系统` L252–253(式子)／L256(`d` 的定义);spec-fix-mememo §1「参数／常数对齐」',
  },
  {
    id: 'mem.spreading_amount',
    name: '扩散激活的扩散量',
    reason: '**只有机制、没有数值**:`记忆系统` L264 原样句只说「扩散量取决于**关联强度**」⇒ 关联强度的形式与扩散量的取值都未载(不填默认值、不按 0 处理)',
    source: '`记忆系统` L262(扩散激活)／L264(关联强度);C 类第五批 `c-batch5`',
  },
  // ⚠️ **已移出本表的四项**（PO-18／PO-20，所有者 2026-10-16 批 ⇒ 不再是「未定输入」）：
  // `mem.retrieval_noise_s`／`mem.retrieval_threshold_tau`（`τ`／`s` 团队区间）、
  // `mem.consolidation_retrieval_eta`（`η` 团队区间）、遗忘度曲线三参 `F_max`／`t*`／`α`（曲线默认）。
  // 现值与依据＝`app/data/approved-values-memory.json`（本批唯一集中处）；
  // 落地件＝`core/numeric/consolidation-curve.ts`、`core/memory/initial-activation.ts`、`core/numeric/mem-approved.ts`。
  // ★ **移出的只是「未定」这个判定**：`A_min`／`span`（同样属 PO-20 团队区间）**从未登记过**，故本表无其条目可移。
  {
    id: 'emo.window_freq_level',
    name: '窗口频率 `win_freq` 的「某水平」',
    reason: '**形状有了、判定的线还没有**:五量的形状已载(逐维/占比),但「超过某水平」的那个水平值未载',
    source: '`感情更新机制` L144(`win_freq` 标识符);`参数清单` L170「形状有了,**判定的线还没有**」',
  },
];

/** 未定输入的 id 全集(供机检与产出登记)。 */
export const UNDETERMINED_INPUT_IDS: readonly string[] = UNDETERMINED_INPUTS.map((spec) => spec.id);

/**
 * **口径提醒(Lead 裁定,回查后确立)**:本表凡写「未载」者,一律是
 * **待回查确认**的判断 —— **未回查通过前不得当定论**。
 * (教训:`g(d)` 的形状当时被我写成「未载」,回查发现**其实载有** `1/(1+β·d)`。)
 */
export const UNDETERMINED_CONFIRMATION_NOTE =
  '本表的「未载」判断一律为**待回查确认**;只有档案官回查通过后才成立。';

/**
 * **挂起项 ＋ 触发条件**(Lead 裁定:三项全部**挂起**,**一个数都不许自定**)。
 * 「触发条件」＝什么情况下才需要/才允许补值。
 */
export const SUSPENDED_WITH_TRIGGERS: readonly {
  readonly gap: string;
  readonly id: string;
  readonly state: string;
  readonly trigger: string;
}[] = [
  {
    gap: 'G-019',
    id: 'compose.clamp_bounds',
    state: '部分载(式子已载,缺钳制界的值)',
    trigger: '当 `final = clamp(基线 + Σ 染色)` 需要真实产出时;或所有者/文档给出钳制界',
  },
  {
    gap: 'G-020',
    id: 'asem.matrix_values',
    state: '确认未载(形状已载,数值与「强/≈0」阈值缺)',
    trigger: '当 ASEM 需要真实数值时;或文档回流补出矩阵与阈值',
  },
  {
    gap: 'G-021',
    id: 'impact.theta_shift_shape',
    state: '部分载(「焦虑升高则下移」与 θ_min 已载,缺具体函数式)',
    trigger: '当冲击阈值需要按焦虑连续取值时;或文档给出下移函数式',
  },
];

/**
 * **本阶段未实现**的数值层部分(逐条给原因)。
 * ⚠️ 两类原因要分开写清:
 * - **式子在其出处文档中已载,但未转述进可读 spec** ⇒ 执行者无法照实现(**不是**文档没有);
 * - **式子本身未载**。
 */
export const UNIMPLEMENTED_STAGE3: readonly { readonly scope: string; readonly reason: string }[] = [
  {
    scope: '八步更新式的完整迭代(一个时间步八步)',
    reason: 'spec §3 第 1 项标「已载」,但**逐步公式未转述进可读 spec** ⇒ 本执行者无法照实现;只落了其中式子已转述的部分(衰减 / 回归 / 合成)',
  },
  {
    scope: 'VAD 合成(含净值与矛盾度)',
    reason: 'spec §3 第 7 项标「已载(公式与零点)」,但**公式未转述进可读 spec** ⇒ 未实现',
  },
  {
    scope: '惯性位移刚度 β_emo / β_aff 的规律本身',
    reason: 'spec §3 第 5 项「机制已载(不是第三个参数,是一条规律)」,但**规律未转述** ⇒ 未实现(只登记了数值未定)',
  },
  {
    scope: '冲击 θ 被焦虑调制 / C 封顶 / 阈值随状态下移',
    reason: 'spec §3 第 6 项「形状已载」,但**形状未转述** ⇒ 未实现(只登记了数值未定)',
  },
  {
    scope: '关系阶段的当前分区(分区边界与分区定义)',
    reason: 'spec §3 第 9 项:分区边界数值未定,且分区定义未转述 ⇒ 未实现',
  },
  {
    scope: '非对称性倍率 = f(感情基础值)',
    reason: 'spec §3 第 10 项:倍率函数**形状只部分载**且未转述 ⇒ 未实现',
  },
  {
    scope: 'ASEM 落点 / 形状 / 尺度来源(#82)',
    reason: 'spec §3 第 12 项称式子/形状已载(事件类别 × 情绪维度权重矩阵),但**矩阵形状参数与数值均未转述** ⇒ 未实现',
  },
];

/** 按 id 取登记项(取不到就报错 —— 防止代码里出现**未登记**的"未定"来源)。 */
export function undeterminedSpec(id: string): UndeterminedInputSpec {
  const found = UNDETERMINED_INPUTS.find((spec) => spec.id === id);
  if (found === undefined) {
    throw new Error(`未登记的未定输入 id:${id}`);
  }
  return found;
}

/** 构造一个**已定**结果。 */
export function resolved<T>(value: T): Resolved<T> {
  return { status: 'resolved', value };
}

/** 构造一个**未定**结果(原因取自登记表)。 */
export function undetermined<T>(id: string): Resolved<T> {
  const spec = undeterminedSpec(id);
  return { status: 'undetermined', reason: `${spec.name} —— ${spec.reason}(${spec.source})` };
}

/** 构造一个**未定**结果,原因**自定义**(用于形状/口径类未定,如 6×6 尺度)。 */
export function undeterminedBecause<T>(reason: string): Resolved<T> {
  return { status: 'undetermined', reason };
}

/** 把**已有的未定结果**的原因原样传递(用于把内层的未定向外传播)。 */
export function undeterminedWithReason<T>(reason: string): Resolved<T> {
  return { status: 'undetermined', reason };
}

/**
 * 取一个**必须由调用方显式传入**的数值。
 * ★ 没有传入(或不是有限数值)⇒ `undetermined`;代码里**没有默认值**。
 */
export function requireNumber(value: number | null | undefined, id: string): Resolved<number> {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return undetermined<number>(id);
  }
  return resolved(value);
}

/** 判断一个 `Resolved` 是否为未定。 */
export function isUndetermined<T>(value: Resolved<T>): value is { readonly status: 'undetermined'; readonly reason: string } {
  return value.status === 'undetermined';
}
