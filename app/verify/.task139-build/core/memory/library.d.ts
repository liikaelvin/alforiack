/**
 * core/memory/library.ts —— **记忆库**(写入 / 检索)
 *
 * 出处:`team/spec-stage5.md` §2.1(写入 → 推进 Δt → 同一次检索中出现在结果里)、§4(边界:日记不得成为记忆的写入边)。
 *
 * 纯函数式:库是**不可变数组**,每次写入返回新库;检索**不修改**库(「使用」由调用方显式调用 `markUsed`)。
 */
import type { MemoryConfig, MemoryEntry, RetrievalOutcome } from '../../types/memory.js';
/** 阈值的性质声明(必须随产出报出)。 */
export declare const THRESHOLD_KIND = "\u6D4B\u8BD5\u8F93\u5165 \u00B7 \u975E\u4EA7\u54C1\u6570\u503C(\u6587\u6863\u53EA\u8F7D\u300C\u8D85\u9608\u503C\u624D\u88AB\u68C0\u7D22\u300D\u7684\u673A\u5236,\u672A\u8F7D\u9608\u503C\u6570\u503C)";
/** 写入一条记忆(初始激活值取**统一初始激活值** —— 形状已载)。 */
export declare function writeMemory(library: readonly MemoryEntry[], inputs: {
    readonly id: string;
    readonly text: string;
    readonly atEpochSeconds: number;
}, config: Pick<MemoryConfig, 'initialActivation'>): readonly MemoryEntry[];
/** 记忆库条目数(边界判据用)。 */
export declare function memoryCount(library: readonly MemoryEntry[]): number;
/**
 * **检索**:只召回**激活值 > 阈值**的条目(机制已载);
 * 排序按**激活值降序 → id 升序**(确定性,不依赖插入顺序之外的东西)。
 */
export declare function retrieve(library: readonly MemoryEntry[], atEpochSeconds: number, config: Pick<MemoryConfig, 'retrievalThreshold' | 'halfLifeHours' | 'usageBoost'>): RetrievalOutcome;
/** 显式「使用」若干条(刷新近期性 ＋ 使用计数);**不影响条目数**(边界判据)。 */
export declare function markUsed(library: readonly MemoryEntry[], ids: readonly string[], atEpochSeconds: number, usageBoost: number): readonly MemoryEntry[];
/** 取某条的激活值(观测用)。 */
export declare function activationOf(library: readonly MemoryEntry[], id: string, atEpochSeconds: number, config: Pick<MemoryConfig, 'halfLifeHours' | 'usageBoost'>): number;
