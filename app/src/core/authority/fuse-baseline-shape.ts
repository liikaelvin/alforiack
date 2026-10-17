/**
 * core/authority/fuse-baseline-shape.ts —— **熔断的表现＝退到基线**（「未见211·安全/边界（第十一组）」②）
 * 依据（原样句，行号实测 `理论总纲.md`）：L572「### 熔断的表现:**退到基线**」／
 * L574「**形状是一条机械的原则:**」／L577「状态不可信  →  不使用状态」／
 * L578「→  只用不随时间变的东西说话」／L579「→  **基线**」／L590「**一句话:她暂时停止使用「此刻」。**」
 * 口径：**只落结构**（机械链四段／产物单态「退到基线」／判定无第三态「部分退」）——**不新取值**。
 */

/** L572 抬头：表现是**退到基线**，不是"变冷"或"变少"。 */
export const BASELINE_HEADLINE = '熔断的表现:**退到基线**';

/** L574：形状是一条机械的原则（可逐步核，不含语义判断）。 */
export const BASELINE_IS_MECHANICAL = '形状是一条机械的原则:';

/** L577~L579 机械链四段（每段逐字对各自行）。 */
export const BASELINE_SHAPE_ROWS = [
  { step: '状态不可信', sourceLine: 577 },
  { step: '不使用状态', sourceLine: 577 },
  { step: '只用不随时间变的东西说话', sourceLine: 578 },
  { step: '基线', sourceLine: 579 },
] as const;

/** 产物闭集：熔断只有**一个**产物——退到基线。 */
export const FUSE_PRODUCT = ['退到基线'] as const;

/** **恒空**：其它产物（填一条＝熔断多出一个落点）。 */
export const OTHER_FUSE_PRODUCTS: readonly string[] = [];

/** L590：一句话——她暂时停止使用「此刻」。 */
export const NO_LONGER_THE_NOW = '她暂时停止使用「此刻」。';

/** 判定两态。**类型里没有"部分退"这一态**。 */
export type FuseBaselineVerdict = '退到基线' | '未载';

export interface FuseBaselineDecision {
  readonly verdict: FuseBaselineVerdict;
  readonly code: string;
  readonly note: string;
}

/** 判一个产物：`退到基线` ⇒ 命中；表外 ⇒ `未载`（**不猜、不回落成"部分退"**）。 */
export function judgeFuseBaseline(product: string): FuseBaselineDecision {
  const hit = FUSE_PRODUCT.find((row) => row === product);
  if (hit !== undefined) {
    return { verdict: hit, code: 'fuse-baseline-recorded', note: `L590：${NO_LONGER_THE_NOW}` };
  }
  return { verdict: '未载', code: 'fuse-baseline-unrecorded', note: 'L572／L579 只有一个产物（基线）；未载 ≠ 部分退' };
}
