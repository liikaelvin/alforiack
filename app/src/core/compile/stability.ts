/**
 * core/compile/stability.ts —— **抽取器稳定性规约**(spec §2 判定 E)
 *
 * ## 红线(不可越)
 * 抽取段的**不稳定项只能登记为「冲突」或「弃权」**:
 * - `conflict`(C 类:冲突登记)—— 同一参数在不同运行里出现**两个及以上**不同取值;
 * - `abstain`(B 类:弃权)—— 该参数在**部分运行里缺席**,无法声称一致。
 *
 * ⇒ **不得取多数、不得挑选**:即使 4 次说「强」、1 次说「弱」,结论也**只能是冲突**。
 *   本文件的实现里**没有任何计票/投票**代码 —— 这是能机检的形态:
 *   判定只看「不同取值的个数」,不看「每个取值出现几次」。
 *
 * ## 已记录的抽取结果可复用(Lead 口径)
 * 抽取器运行在模型上、可能不稳定;而本阶段的判据是**两次编译逐位一致**。
 * ⇒ 两次编译**喂入同一份已记录的抽取结果**(`ExtractionRun` 原样留档),
 *   一致性问题因此被收敛到**确定性部分**(§2 的 A–D);抽取段的不一致则按上面的红线登记。
 */

import type { ExtractionRun, ParameterStability, StabilityVerdict } from '../../types/compile.js';

/** 记录一条口径说明,便于核验者按字面复核实现。 */
export const STABILITY_RULE_NOTE =
  '不稳定项只能登记为 conflict(C 类冲突)或 abstain(B 类弃权);不得取多数、不得挑选。';

/** 一次运行里某个参数的观测值(`方向|强度`;缺席返回 null)。 */
function observe(run: ExtractionRun, parameter: string): string | null {
  const triple = run.triples.find((item) => item.parameter === parameter);
  if (triple === undefined) {
    return null;
  }
  return `${triple.direction}|${triple.strength}`;
}

/** 出现在任何一次运行里的参数名(按首次出现顺序,保证输出顺序稳定)。 */
export function collectParameters(runs: readonly ExtractionRun[]): readonly string[] {
  const seen: string[] = [];
  for (const run of runs) {
    for (const triple of run.triples) {
      if (!seen.includes(triple.parameter)) {
        seen.push(triple.parameter);
      }
    }
  }
  return seen;
}

/**
 * 逐参数判定稳定性。
 * ★ **无计票**:`stable` 只在「全部运行都给出同一个取值」时成立;
 *   只要出现两个不同取值 ⇒ `conflict`;只要有一次缺席 ⇒ `abstain`。
 */
export function adjudicateStability(runs: readonly ExtractionRun[]): readonly ParameterStability[] {
  const parameters = collectParameters(runs);
  return parameters.map((parameter) => {
    const observations: (string | null)[] = runs.map((run) => observe(run, parameter));
    const missing = observations.some((value) => value === null);
    const distinct = [...new Set(observations.filter((value): value is string => value !== null))].sort();

    let verdict: StabilityVerdict;
    if (missing) {
      verdict = 'abstain';
    } else if (distinct.length === 1) {
      verdict = 'stable';
    } else if (distinct.length > 1) {
      verdict = 'conflict';
    } else {
      verdict = 'abstain'; // 一次运行都没有该参数
    }

    return { parameter, verdict, observed: distinct };
  });
}

/** 是否有任何未决的冲突(spec §2 判定 E / T7 的**输入**之一;T7 判定式本身未载)。 */
export function hasConflict(results: readonly ParameterStability[]): boolean {
  return results.some((item) => item.verdict === 'conflict');
}

/** 是否有任何弃权项。 */
export function hasAbstain(results: readonly ParameterStability[]): boolean {
  return results.some((item) => item.verdict === 'abstain');
}
