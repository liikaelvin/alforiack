/**
 * core/memory/retrieval-probability.ts —— **检索概率**接进检索通路（资产 `记忆系统.md` L266–272）
 *
 * ## 出处（原样句）
 * - L270「`P(A) = 1 / (1 + e^((τ − A_i) / s))`」；
 * - L273「`τ` = 检索阈值;`s` = 噪声参数」；L277–279「`s` 小 → 精确…`s` 大 → 模糊」（噪声参数是设计位点）。
 * - 判定出处：`design-code-memory.md` 表行「检索概率 sigmoid 公式…**部分**：硬阈值取代，`s` 无落点」；
 *   `design-code-pending-master.md` MEM 片 `L266~L272︱P｜检索概率 sigmoid 公式`。
 *
 * ## 本条补的是什么（C 类 · 不必新取值）
 * 改前：`library.ts` 的 `retrievalProbability()` 只是**式子本身**（单条、游离），
 *   `retrieve()` 仍是「激活值 > 阈值」的硬门 —— 式子**没有被任何检索通路调用**，
 *   于是「一条记忆被检索到的概率」在库里取不到（只有 0/1 的门）。
 * 现在：`retrievalProbabilities()` 对**库里的每一条**算 `A_i`（`activation.ts` 的幂律）与 `P(A_i)`，
 *   按概率降序（同概率按 id 升序）留档。**不改 `retrieve()`**：硬门是阶段 5 已成的机制，替换它＝改口径（不在本条）。
 *
 * ## 数值纪律（R9）
 * `τ`／`s`／`d` 一律由调用方经 `config` 传入，本文件**没有默认值**；缺任一 ⇒ `undetermined`（原样带原因）。
 * ⚠️ `s` 的**团队区间**在 `app/data/approved-values-memory.json`（PO-20），本文件不代取文件、不加区间闸（加闸会让既有夹具变红，理由同 `library.ts`）。
 */

import { activationAt } from './activation.js';
import { retrievalProbability, THRESHOLD_KIND } from './library.js';
import { undeterminedBecause } from '../numeric/undetermined.js';
import type { Resolved } from '../../types/numeric.js';
import type { MemoryConfig, MemoryEntry } from '../../types/memory.js';

/** 单条的检索概率读数。 */
export interface ProbabilityRow {
  readonly id: string;
  /** 该条的激活值 `A_i`（幂律，`B_i = ln(Σ t_j^(-d))`）。 */
  readonly activation: number;
  /** `P(A_i) = 1 / (1 + e^((τ − A_i) / s))`。 */
  readonly probability: number;
}

/** 一次「整库检索概率」的留档。 */
export interface ProbabilityOutcome {
  readonly atEpochSeconds: number;
  /** 概率降序（同概率按 id 升序）的逐条读数。 */
  readonly rows: readonly ProbabilityRow[];
  /** 激活值**未定**（如 `d` 未传）而被排除的条目 id（不静默顶成 0）。 */
  readonly undeterminedIds: readonly string[];
  readonly thresholdKind: string;
  /** 概率排序的依据声明（随产出报出）。 */
  readonly orderingNote: string;
}

/** 排序依据声明：`P` 对 `A` 单调递增 ⇒ 概率降序与激活值降序同向（这不是新口径，是式子的性质）。 */
export const PROBABILITY_ORDERING_NOTE =
  'P(A)=1/(1+e^((τ−A)/s)) 对 A 单调递增(s>0)⇒ 概率降序与激活值降序同向;同概率按 id 升序(确定性)';

/**
 * 对**整库**算检索概率。
 *
 * - 每条的 `A_i` 由 `activationAt` 给（`d` 未传 ⇒ 该条进 `undeterminedIds`，**不参与**）；
 * - `τ` 或 `s` 未传／`s` 非正 ⇒ **整体** `undetermined`（逐条算都没有意义，不按 0 顶）；
 * - 空库 ⇒ `rows` 为空数组（**不是** `undetermined`：没有条目可算，这是确定的空）。
 */
export function retrievalProbabilities(
  library: readonly MemoryEntry[],
  atEpochSeconds: number,
  config: Pick<MemoryConfig, 'retrievalThreshold' | 'activationDecayExponent' | 'retrievalNoiseS'>,
): Resolved<ProbabilityOutcome> {
  const probe = retrievalProbability(0, config);
  if (probe.status === 'undetermined') {
    return undeterminedBecause(`检索概率的 τ／s 未由调用方给出 ⇒ 整库概率不可算:${probe.reason}`);
  }
  const rows: ProbabilityRow[] = [];
  const undeterminedIds: string[] = [];
  for (const entry of library) {
    const activation = activationAt(entry, atEpochSeconds, config);
    if (activation.status === 'undetermined') {
      undeterminedIds.push(entry.id);
      continue;
    }
    const probability = retrievalProbability(activation.value, config);
    if (probability.status === 'undetermined') {
      return undeterminedBecause(`检索概率逐条计算时出现未定(${entry.id}):${probability.reason}`);
    }
    rows.push({ id: entry.id, activation: activation.value, probability: probability.value });
  }
  rows.sort((left, right) => (right.probability - left.probability) || left.id.localeCompare(right.id));
  return {
    status: 'resolved',
    value: { atEpochSeconds, rows, undeterminedIds, thresholdKind: THRESHOLD_KIND, orderingNote: PROBABILITY_ORDERING_NOTE },
  };
}
