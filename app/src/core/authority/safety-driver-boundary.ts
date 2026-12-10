/**
 * core/authority/safety-driver-boundary.ts —— **这一章的边界：安全机制只由写入行为驱动**（「未见211·安全/边界（第十四组）」③）
 * 依据（原样句，行号实测 `理论总纲.md`）：L656「## 六、这一章的边界」／L658「**这一章不描述她。** 它描述的是**围着她的一圈约束**。」／
 * L660「> **安全机制不由剧情驱动,不由情绪驱动,不由关系驱动。**」／L661「> 它只由**写入行为**驱动。」／
 * L664「> **唯有边界是硬的,边界里的一切才可能是真的。**」
 * 口径：**只落结构**（不作为驱动因的闭集恰 3／驱动因恰 1／两侧之外恒空／判定无第三态）——**不新取值**：
 * 写入行为的判定口径、状态差阈值**资产未给** ⇒ 本件**一个都不写**（此处缺依据）。
 *
 * ⚠️ 与 `fuse-safety-reads-no-state.ts`（第十三组③）**不是同一件事**（**我方推演**）：那件落「安全**读取**不依赖状态」；
 *   本件落「安全**由什么驱动**」（写入行为是唯一驱动因，剧情／情绪／关系不是）。
 */

/** L656 抬头：这是「这一章的边界」——不是对"她"的描述。 */
export const CHAPTER_BOUNDARY_HEADLINE = '这一章的边界';

/** L658 范围：这一章描述的是**围着她的一圈约束**（不描述她）。 */
export const CHAPTER_SCOPE = '围着她的一圈约束';

/** L660 原句：三类**不是**驱动因的东西（剧情／情绪／关系）。 */
export const SAFETY_NOT_DRIVEN_BY = '安全机制不由剧情驱动,不由情绪驱动,不由关系驱动。';

/** L660 闭集：**恰 3** 个"不是驱动因"的来源。 */
export const NON_DRIVER_SOURCES = ['剧情', '情绪', '关系'] as const;

/** L661 唯一驱动因：**写入行为**。 */
export const SAFETY_DRIVER = '写入行为';

/** **恒空**：闭集之外的第三个驱动因（填一条＝多一个能驱动安全的口）。 */
export const OTHER_DRIVERS: readonly string[] = [];

/** L664 结论：边界是硬的，边界里的一切才可能是真的。 */
export const HARD_BOUNDARY = '唯有边界是硬的,边界里的一切才可能是真的。';

/** 判定三态。**类型里没有「多源驱动」这一态**。 */
export type SafetyDriverVerdict = '写入行为' | '不由其驱动' | '未载';

export interface SafetyDriverDecision {
  readonly verdict: SafetyDriverVerdict;
  readonly drives: boolean;
  readonly code: string;
}

/** 判一个候选驱动因：`写入行为`⇒真；剧情／情绪／关系⇒假（**明确不是**）；表外 ⇒ `未载` 且**不默认放行**。 */
export function judgeSafetyDriver(source: string): SafetyDriverDecision {
  if (source === SAFETY_DRIVER) {
    return { verdict: '写入行为', drives: true, code: 'safety-driven-by-write' };
  }
  if (NON_DRIVER_SOURCES.find((row) => row === source) !== undefined) {
    return { verdict: '不由其驱动', drives: false, code: 'safety-not-driven-by-source' };
  }
  return { verdict: '未载', drives: false, code: 'safety-driver-unrecorded' };
}
