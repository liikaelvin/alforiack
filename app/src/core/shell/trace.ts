/**
 * core/shell/trace.ts —— **痕迹闭环**(P5;`Q-008＝A` 已批:**保留**)
 *
 * ## 语义(所有者口径,逐字)
 * 「**她记得用过那个东西,也知道「它现在没了」**」⇒
 * - **痕迹保留**:用过的事实**不得抹掉**;
 * - **可追溯**:能看出「**她用过的那个东西现在不在了**」,且**在产出里可见**;
 * - ❌ **不得**自定成"一并清掉"那种做法。
 *
 * ⇒ 本实现:条目**只增不删**;移走时**只把 `present` 置 false**,`usedAtEpochSeconds` 与原文保留。
 */

/** 一条痕迹(**只增不删**)。 */
export interface TraceEntry {
  readonly id: string;
  /** 她**用过**的时刻(保留;不因移走而清)。 */
  readonly usedAtEpochSeconds: number;
  /** 那个东西**现在还在不在**(移走后为 `false`;**条目本身仍保留**)。 */
  readonly present: boolean;
  /** 移走时刻(仍在 ⇒ `null`)。 */
  readonly removedAtEpochSeconds: number | null;
  /** 产出里可见的读数(逐字说明"她用过、现在没了")。 */
  readonly note: string;
}

/** 痕迹账本(不可变式:每次返回新数组)。 */
export type TraceLedger = readonly TraceEntry[];

/** 记一次"用过"(已存在 ⇒ 原样返回,不重复记)。 */
export function recordUsage(ledger: TraceLedger, input: { readonly id: string; readonly atEpochSeconds: number }): TraceLedger {
  if (ledger.some((entry) => entry.id === input.id)) {
    return ledger;
  }
  return [
    ...ledger,
    {
      id: input.id,
      usedAtEpochSeconds: input.atEpochSeconds,
      present: true,
      removedAtEpochSeconds: null,
      note: '她用过;现在还在',
    },
  ];
}

/** 移走那个东西:**只把 `present` 置 false**(痕迹保留;不得删条目)。 */
export function markAbsent(ledger: TraceLedger, input: { readonly id: string; readonly atEpochSeconds: number }): TraceLedger {
  return ledger.map((entry) =>
    entry.id === input.id
      ? {
          ...entry,
          present: false,
          removedAtEpochSeconds: input.atEpochSeconds,
          note: '她用过;它现在没了(痕迹保留)',
        }
      : entry,
  );
}

/** 追溯:取出某条痕迹(条目必须仍在)。 */
export function traceOf(ledger: TraceLedger, id: string): TraceEntry {
  const hit = ledger.find((entry) => entry.id === id);
  if (hit === undefined) {
    throw new Error(`痕迹条目不存在:${id}(痕迹只增不删)`);
  }
  return hit;
}

/** 产出里可见的痕迹读数(逐条;含"现在还在不在")。 */
export function traceReadings(ledger: TraceLedger): readonly string[] {
  return ledger.map((entry) => `${entry.id}: 用过@${String(entry.usedAtEpochSeconds)};现在${entry.present ? '还在' : '没了'};${entry.note}`);
}
