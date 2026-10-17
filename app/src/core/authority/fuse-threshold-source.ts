/**
 * core/authority/fuse-threshold-source.ts —— **阈值 `θ` 只有一个来源：复用 §5.4，不新增第二个阈值**
 * （「未见211·安全/边界（第十组）」②）
 *
 * 依据（原样句，行号实测 `理论总纲.md`）：
 * - L549「**阈值 `θ` 从哪来**:复用 §5.4 已有的那个(「某维 ≥ `θ` 的**冲击**」),」
 * - L550「**不新增第二个阈值** —— 两个阈值会让"她算不算爆了"有两套判据。」
 * - L543（同表「依据」栏）「情绪冲击阈 —— 见 §5.4 那个 `θ`」
 *
 * 口径：**只落结构**（来源闭集恒一条／新增阈值表恒空／判定无第二来源态）。
 * ⚠️ **不新取值**：本件**不写** `θ` 的数值、不写样本量、不写容差——资产里没有这些数（见报告 §五）。
 */

/** L549 抬头与复用句（拆成可机检片段）。 */
export const THRESHOLD_ORIGIN_HEADLINE = '**阈值 `θ` 从哪来**:复用 §5.4 已有的那个';
export const SHOCK_DEFINITION_CLAUSE = '某维 ≥ `θ` 的**冲击**';

/** L550：不新增第二个阈值 —— 两个阈值＝两套判据（这句是「唯一来源」的理由）。 */
export const NO_SECOND_THRESHOLD = '**不新增第二个阈值**';
export const TWO_THRESHOLDS_TWO_JUDGMENTS = '两个阈值会让"她算不算爆了"有两套判据。';

/** 来源闭集（**恰一条**：§5.4 的情绪冲击阈）。填第二条＝L550 禁止的那件事。 */
export const THRESHOLD_SOURCE = ['§5.4 情绪冲击阈'] as const;

/** **恒空**：第二个阈值（L550）。填一条＝让「她算不算爆了」有两套判据。 */
export const ADDITIONAL_THRESHOLDS: readonly string[] = [];

/** 判定两态：复用§5.4／未载。**类型里没有「第二阈值」这一态**。 */
export type ThresholdSourceVerdict = '复用§5.4' | '未载';

export interface ThresholdSourceDecision {
  readonly verdict: ThresholdSourceVerdict;
  readonly code: string;
  readonly note: string;
}

/**
 * 判一个阈值来源名。闭集那条 ⇒ `复用§5.4`；表外 ⇒ `未载`（**不猜**、**不回落成第二阈值**）。
 * `未载` **不等于**「可以另立一个阈值」——L550：不新增第二个阈值。
 */
export function judgeThresholdSource(source: string): ThresholdSourceDecision {
  const hit = THRESHOLD_SOURCE.find((row) => row === source);
  if (hit !== undefined) {
    return { verdict: '复用§5.4', code: 'threshold-source-reused', note: `L549：${hit}——已有那个，不是新立的` };
  }
  return { verdict: '未载', code: 'threshold-source-unrecorded', note: '未载 ≠ 可另立阈值：L550 不新增第二个阈值（两个阈值＝两套判据）' };
}
