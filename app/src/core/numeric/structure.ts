/**
 * core/numeric/structure.ts —— **派生三项的结构**(附录 §5 / §6 / §7)
 *
 * 出处:`team/spec-stage3-appendix.md`
 * - §5 **关系阶段分区**(源 `派生量与动力学` §4.2–4.3 L285–313;`参数清单` #41/#42);
 * - §6 **非对称性倍率函数**(源 `参数清单` #44 L237／L772–889;`人格原型库` L544);
 * - §7 **ASEM 矩阵形状**(源 `参数清单` §六 L982–987／#82 L378／L1017–1036)。
 *
 * 三项在附录 §1 第 6 步里**都是派生量**,**不得**当成可自由填的独立参数(#44 已降为派生量)。
 */

import { undeterminedBecause } from './undetermined.js';
import type { Resolved } from '../../types/numeric.js';

// ─────────────────────── §5 关系阶段(棘轮) ───────────────────────

/** 四个阶段(按跃迁顺序:主仆 → 友达以上 → 恋人未满 → 家人)。 */
export const STAGE_NAMES: readonly string[] = ['主仆', '友达以上', '恋人未满', '家人'];

/** 三次跃迁各自跨的轴(附录 §5 第 1 条)。 */
export const STAGE_AXES: readonly string[] = ['亲密', '渴望+专属感', '承诺+安全'];

/**
 * 判定:**当前分区 + 到达过(棘轮)**。
 * ⇒ `stage = 1 + 已越过的轴数`,且**只记最高到达过**(单调不减)。
 * ⚠️ 附录只写「三次跃迁跨三根轴」与「当前分区＋到达过」;
 *   **轴之间是否可乱序越过、以及每轴的具体判据**,文档未载 ⇒ 记为待裁(见回报)。
 */
export function stageFromAxes(
  axes: Readonly<Record<string, number>>,
  boundaries: Readonly<Record<string, number | null | undefined>> | null | undefined,
): Resolved<number> {
  if (boundaries === null || boundaries === undefined) {
    return undeterminedBecause<number>('关系阶段边界未提供');
  }
  let crossed = 0;
  for (const axis of STAGE_AXES) {
    const boundary = boundaries[axis];
    if (typeof boundary !== 'number') {
      return undeterminedBecause<number>(`轴「${axis}」的边界未提供`);
    }
    const value = axes[axis];
    if (typeof value !== 'number') {
      return undeterminedBecause<number>(`轴「${axis}」的取值未提供`);
    }
    if (value >= boundary) crossed += 1;
  }
  return { status: 'resolved', value: 1 + crossed };
}

/** 棘轮:**只记最高到达过**。 */
export function ratchetStage(previousStage: number, currentStage: number): number {
  return Math.max(previousStage, currentStage);
}

/**
 * 附录 §5 第 3 条:**唯一可精确判定的阶段** ——
 * 家人阶段 ⇔ **关系信号的模糊不再推高依恋焦虑**。
 */
export function isFamilyByAmbiguity(anxietyResponseToAmbiguity: number): boolean {
  return anxietyResponseToAmbiguity <= 0;
}

// ─────────────────────── §6 非对称性倍率 ───────────────────────

/** 实证锚点(附录 §6 第 2 条:1.1 – 2.2,远不到一个量级)。 */
export const ASYMMETRY_ANCHOR: readonly [number, number] = [1.1, 2.2];

/**
 * `非对称性 = f(感情基础值)`:按已批准的**端点 + 线性内插**,
 * 在归一化基线 `baseline01 ∈ [0,1]` 上取值(端点即锚点,结果**必然有界**于 [1.1, 2.2])。
 * ⚠️ **输入是六维里的哪几个 / 符号翻转还是连续 / 倍率上下界** —— 附录 §6 第 4 条列**三处缺口**,待裁;
 *   本函数只保证「有界 + 线性内插」这两条已载事实。
 */
export function asymmetryMultiplier(baseline01: number): Resolved<number> {
  if (!Number.isFinite(baseline01) || baseline01 < 0 || baseline01 > 1) {
    return undeterminedBecause<number>(`非对称性输入必须归一化到 [0,1],收到 ${String(baseline01)}(§6 第 4 条缺口:输入维度未载)`);
  }
  const [from, to] = ASYMMETRY_ANCHOR;
  return { status: 'resolved', value: from + (to - from) * baseline01 };
}

// ─────────────────────── §7 ASEM 矩阵形状 ───────────────────────

/** ASEM 形状:「事件类别 × 情绪维度」的权重矩阵。 */
export interface AsemShape {
  /** 事件类别数(每类一个对角块)。 */
  readonly eventClasses: number;
  /** 情绪维度数。 */
  readonly emotionDimensions: number;
  /** 两个事件类别对应的两个**对角块**必须是方阵、且强。 */
  readonly diagonalBlocks: readonly (readonly (readonly number[])[])[];
  /** 两个**交叉块**(可替代性):**必须趋零**。 */
  readonly crossBlocks: readonly (readonly (readonly number[])[])[];
}

/**
 * 形状与尺度约束自检(附录 §7 第 3 条:两类事件**不能互相替代** ⇒
 * **两个对角块必须强、两个交叉块必须趋零**)。
 *
 * 这里只做**机检**:给出矩阵与"强/≈0"的判定阈值由调用方传入(**阈值文档未载**)。
 */
export function checkAsemShape(
  shape: AsemShape,
  thresholds: { readonly strong: number; readonly nearZero: number } | null | undefined,
): Resolved<readonly string[]> {
  if (thresholds === null || thresholds === undefined) {
    return undeterminedBecause<readonly string[]>(
      'ASEM 的「对角块强 / 交叉块≈0」判定阈值未提供(附录 §7 第 4 条:具体数值仍属定值)',
    );
  }
  const findings: string[] = [];
  if (shape.diagonalBlocks.length !== 2) {
    findings.push(`对角块应为 2 个(两类事件),实际 ${shape.diagonalBlocks.length}`);
  }
  for (const [index, block] of shape.diagonalBlocks.entries()) {
    for (const row of block) {
      if (row.length !== block.length) {
        findings.push(`对角块 ${index} 不是方阵`);
      }
    }
    const weak = block.flat().filter((entry) => entry < thresholds.strong).length;
    if (weak > 0) {
      findings.push(`对角块 ${index} 有 ${weak} 个元未达「强」阈值 ${thresholds.strong}`);
    }
  }
  // 交叉块**必须趋零**(两类事件不能互相替代)。
  for (const [index, block] of shape.crossBlocks.entries()) {
    const offenders = block.flat().filter((entry) => Math.abs(entry) > thresholds.nearZero).length;
    if (offenders > 0) {
      findings.push(`交叉块 ${index} 有 ${offenders} 个元超过「趋零」阈值 ${thresholds.nearZero}`);
    }
  }
  return { status: 'resolved', value: findings };
}
