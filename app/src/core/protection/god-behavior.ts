/**
 * core/protection/god-behavior.ts —— **上帝行为**：一条判据 ＋ 五类（举例表）
 *
 * ## 判据出处（逐字；必须落在源码里）
 * - **判据**：`世界系统.md` **L768**「任何「绕过她的世界法则、直接决定结果」的写入。」
 * - **五类**：同件 **L770–L776** 表（`| # | 类 | 例 |`）——「| 一 | **改法则** | … |」五行。
 * - **判据优先、五类只为举例**：`team/spec-god-behavior.md` §1「**五类＝举例，非判据**」
 *   「**不在五类之内但按核心理论越界 ⇒ 仍是上帝行为，同样拦**」。
 * - **拦不拦由规则定**（模型只给参数）：同件 §2；`team/theory-ledger.md` L3677。
 *
 * ## 本件做什么（**枚举类目，不做判定**）
 * 把五类**逐字**落成一张**可机检**的表，并提供**类目匹配**（纯字符串，不调模型、不取值）。
 * ⚠️ **它不决定「拦不拦」**：命中某一类 **≠** 拦（`spec-god-behavior` §1 末两条）；
 *    真判定仍走 `dimension-wall.ts` 的语义参数 ＋ 规则。
 */

/** 五类（**逐字**、**同序**；＝ `世界系统.md` L772–L776 第一列）。 */
export const GOD_BEHAVIOR_CLASSES = ['改法则', '改她', '给她不属于她的', '拿走她的选择', '进去'] as const;

/** 类目名（由表推导的字面量联合，防 `string` 宽化）。 */
export type GodBehaviorClass = (typeof GOD_BEHAVIOR_CLASSES)[number];

/** 类目条数不变量（守卫用；＝ `GOD_BEHAVIOR_CLASSES.length`）。 */
export const GOD_BEHAVIOR_CLASS_COUNT = GOD_BEHAVIOR_CLASSES.length;

/**
 * **判据原句**（逐字；`世界系统.md` L768）。
 * ⚠️ 它是**判据**，不是五类的标题——五类只是它的举例（`spec-god-behavior` §1）。
 */
export const GOD_BEHAVIOR_CRITERION = '任何「绕过她的世界法则、直接决定结果」的写入。';

/** 判据出处（逐字，供产出引用与可定位核对）。 */
export const GOD_BEHAVIOR_SOURCES = {
  criterion: '世界系统.md L768:任何「绕过她的世界法则、直接决定结果」的写入。',
  classes: '世界系统.md L770–L776:五类表(一 改法则／二 改她／三 给她不属于她的／四 拿走她的选择／五 进去)',
  criterionOverClasses:
    'spec-god-behavior §1:五类＝举例，非判据；不在五类之内但按核心理论越界 ⇒ 仍是上帝行为，同样拦',
} as const;

/**
 * **类目匹配**（纯字符串；**不判定拦不拦**）：
 * 入参是调用方给出的、**已声明**的类目名（可能一个都不命中，也可能多个）；
 * 只把**在表内**的那些按**表序**返回，表外的丢弃。
 * 表外的项本身不构成"不是上帝行为"——据 `spec-god-behavior` §1，判据由核心理论给。
 */
export function matchGodBehaviorClasses(declared: readonly string[]): readonly GodBehaviorClass[] {
  return GOD_BEHAVIOR_CLASSES.filter((name) => declared.includes(name));
}
