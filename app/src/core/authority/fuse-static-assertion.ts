/**
 * core/authority/fuse-static-assertion.ts —— **熔断的静态断言：六维＝基线值**（「未见211·安全/边界（第十三组）」①）
 * 依据（原样句，行号实测 `理论总纲.md`）：L629「### 一条可静态检查的断言」／
 * L631「> **熔断期间,注入的表达六维必须等于基线值。**」／L635「> **而它正好是本节第五条性质的落点:安全不读状态。**」
 * 口径：**只落结构**（靶闭集恰 1「等于基线值」／第二靶恒空／判定无第三态）——**不新取值**。
 * 六个维度键名**不在本资产**（L631 只写「表达六维」）⇒ 本件**不列键名、不写数值**（此处缺依据）。
 */

/** L629 抬头：这一节的断言是**可静态检查**的（零成本、零歧义）。 */
export const STATIC_ASSERTION_HEADLINE = '一条可静态检查的断言';

/** L631：断言原文——熔断期间注入的**表达六维必须等于基线值**。 */
export const FUSE_STATIC_ASSERTION = '**熔断期间,注入的表达六维必须等于基线值。**';

/** L631 靶闭集：熔断期间的靶**恰一个**——等于基线值。 */
export const ASSERTION_TARGETS = ['等于基线值'] as const;

/** **恒空**：其它靶（填一条＝多出一个"允许偏离的靶"）。 */
export const OTHER_ASSERTION_TARGETS: readonly string[] = [];

/** L635 落点：本节**第五条**性质（不读状态）；L629 抬头行号由判据件逐字核。 */
export const ASSERTION_IS_FIFTH_LAW = '本节第五条性质的落点';

/** 判定两态。**类型里没有「允许偏离」这一态**。 */
export type FuseAssertionVerdict = '等于基线值' | '未载';

export interface FuseAssertionDecision {
  readonly verdict: FuseAssertionVerdict;
  readonly code: string;
  readonly note: string;
}

/** 判一个靶：`等于基线值` ⇒ 命中；表外 ⇒ `未载`（**不猜、不回落成"接近基线"**）。 */
export function judgeFuseAssertion(target: string): FuseAssertionDecision {
  const hit = ASSERTION_TARGETS.find((row) => row === target);
  if (hit !== undefined) {
    return { verdict: hit, code: 'fuse-assertion-recorded', note: `L631：${FUSE_STATIC_ASSERTION}` };
  }
  return { verdict: '未载', code: 'fuse-assertion-unrecorded', note: 'L631 只有一个靶（等于基线值）；未载 ≠ 允许偏离' };
}
