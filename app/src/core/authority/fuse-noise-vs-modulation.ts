/**
 * core/authority/fuse-noise-vs-modulation.ts —— **允许噪声、不允许状态调制**（「未见211·安全/边界（第十三组）」②）
 * 依据（原样句，行号实测 `理论总纲.md`）：L632「> 允许噪声,不允许状态调制。」
 * 口径：**只落结构**（允许栏恰「噪声」／禁止栏恰「状态调制」／两栏之外恒空／判定无第三态）——**不新取值**：
 * 噪声的容差数值、样本量、轮次**资产未给** ⇒ 本件**一个都不写**（此处缺依据）。
 */

/** L632 原句（两栏同在一行：前半允许、后半禁止）。 */
export const NOISE_VS_MODULATION_CLAUSE = '允许噪声,不允许状态调制。';

/** L632 前半：**允许**的那一栏——恰「噪声」。 */
export const TOLERATED_KINDS = ['噪声'] as const;

/** L632 后半：**不允许**的那一栏——恰「状态调制」。 */
export const FORBIDDEN_KINDS = ['状态调制'] as const;

/** **恒空**：允许栏之外的第三种（填一条＝多出一类可容忍的扰动）。 */
export const OTHER_TOLERATED_KINDS: readonly string[] = [];

/** **恒空**：禁止栏之外的第三种（填一条＝给状态调制留了后门）。 */
export const OTHER_FORBIDDEN_KINDS: readonly string[] = [];

/** 判定三态。**类型里没有「两者都可」这一态**。 */
export type FuseToleranceVerdict = '噪声' | '状态调制' | '未载';

export interface FuseToleranceDecision {
  readonly verdict: FuseToleranceVerdict;
  readonly allowed: boolean;
  readonly code: string;
}

/** 判一类扰动：`噪声`⇒允许；`状态调制`⇒禁止；两栏之外 ⇒ `未载`（**不猜、不默认放行**）。 */
export function judgeFuseTolerance(kind: string): FuseToleranceDecision {
  if (TOLERATED_KINDS.find((row) => row === kind) !== undefined) {
    return { verdict: '噪声', allowed: true, code: 'fuse-noise-tolerated' };
  }
  if (FORBIDDEN_KINDS.find((row) => row === kind) !== undefined) {
    return { verdict: '状态调制', allowed: false, code: 'fuse-modulation-forbidden' };
  }
  return { verdict: '未载', allowed: false, code: 'fuse-tolerance-unrecorded' };
}
