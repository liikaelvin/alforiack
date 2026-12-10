/**
 * core/compile/derived-blockers.ts —— L3 派生量的**缺口登记**（本件不取任何数值）
 *
 * 为什么要这张表：`e2e-loop.mjs` 的 L3② 要求「未取值的派生量**逐条指到登记项**」——
 * 判据查的是本表的 id 必须能在 `core/numeric/undetermined.ts` 的登记表里取到
 * （`undeterminedSpec(id)` 取不到即抛）⇒ **不能新增一个来源而不进登记表**。
 *
 * 出处（只引位点，不引数值）：
 * - `变量关系表.md` L84–L88：句长/动作密度基线 ← **唤醒静息值**；比喻温度基线 ← **效价基线**；
 *   自我暴露基线 ← `aff_attach_avo` 的实际底色；主动行为基线 ← `aff_attach_avo` + `aff_intimacy`；
 *   L89：**称呼三阈值 = `I`（无基线值，落在阈值上）**；L90：`exp_address_form` = 判定。
 * - `参数清单.md` L133–L137 `#14–#18`（驱动权重，均 ⚠️）、L142 `#20` 表达基线（5 个数，D，⚠️）、
 *   L147 `#21` 称呼三阈值（人格，⚠️）。
 *
 * ★ 本表**只说缺什么**：`resolvableAt` 记的是「谁能补」。全部为 `owner-number`
 *   ＝**所有者给数即可算**（L3 编译期就能算），**不是「到 L4 才有数据」**。
 */

/** 一条缺口登记：id 必须与 `core/numeric/undetermined.ts` 的登记项同 id。 */
export interface DerivedBlocker {
  readonly id: string;
  /** 缺的名目（照抄文档用词）。 */
  readonly name: string;
  /** 补上之后能算什么（不写数，只写算式关系）。 */
  readonly unlocks: string;
  /** 谁能补。 */
  readonly resolvableAt: 'owner-number';
}

/** 表达层／VAD 的缺口（顺序固定：可比、可 diff）。 */
export const DERIVED_BLOCKERS: readonly DerivedBlocker[] = [
  { id: 'vad.arousal_loads', name: '唤醒负载值（只给次序）', unlocks: '`emo_arousal` ⇒ 唤醒静息值 ⇒ 句长／动作密度基线', resolvableAt: 'owner-number' },
  { id: 'vad.pn_weights', name: 'VAD 的 P/N 权重', unlocks: '`emo_valence`／`emo_ambivalence` ⇒ 效价基线 ⇒ 比喻温度基线', resolvableAt: 'owner-number' },
  { id: 'exp.drive_weights', name: '表达驱动权重 #14–#18', unlocks: '驱动读数 ＋ 权重 ⇒ 五条基线数值', resolvableAt: 'owner-number' },
  { id: 'exp.baseline_values', name: '表达基线（数值部分）#20', unlocks: '五条基线的落值（与驱动权重二选一即可落）', resolvableAt: 'owner-number' },
  { id: 'exp.address_thresholds', name: '称呼的三个阈值 #21', unlocks: '`exp_address_form` 三路判定的分界', resolvableAt: 'owner-number' },
];

/** 登记项 id 全集（供机检：表里出现未登记 id 即抛）。 */
export const DERIVED_BLOCKER_IDS: readonly string[] = DERIVED_BLOCKERS.map((blocker) => blocker.id);

/**
 * 表达六维**每维**的驱动源与最近缺口。
 * `readable`＝该维的驱动值在 L3 初始表（S4 槽）里**已载**，可以真读到读数；
 * `false`＝驱动本身是上游派生量（`emo_arousal`／`emo_valence`），上游未载 ⇒ 连驱动读数都取不到。
 */
export interface ExpressionDriverPlan {
  /** 与 `core/expression-dimensions.ts` 的 `name` 逐字一致。 */
  readonly dimension: string;
  /** 驱动源（产品件键名；称呼维无外部数值驱动）。 */
  readonly drivers: readonly string[];
  readonly readable: boolean;
  /** 最近缺口（`DERIVED_BLOCKER_IDS` 之一）。 */
  readonly blocker: string;
}

/** 六维驱动计划（顺序＝`EXPRESSION_DIMENSIONS` 顺序）。 */
export const EXPRESSION_DRIVER_PLAN: readonly ExpressionDriverPlan[] = [
  { dimension: '句长', drivers: ['emo_arousal'], readable: false, blocker: 'vad.arousal_loads' },
  { dimension: '动作密度', drivers: ['emo_arousal'], readable: false, blocker: 'vad.arousal_loads' },
  { dimension: '比喻温度', drivers: ['emo_valence'], readable: false, blocker: 'vad.pn_weights' },
  { dimension: '自我暴露', drivers: ['aff_attach_avo'], readable: true, blocker: 'exp.drive_weights' },
  { dimension: '主动', drivers: ['aff_attach_avo', 'aff_intimacy'], readable: true, blocker: 'exp.drive_weights' },
  { dimension: '称呼', drivers: [], readable: false, blocker: 'exp.address_thresholds' },
];
