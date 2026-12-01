/**
 * core/model/wiring.ts —— **模型接线的判定与读数**(阶段 6;纯编排,无定时器)
 *
 * 出处:`team/spec-stage6.md` §2(读数层／判定层)、§5(真触发判据)、§8(C1–C5)。
 *
 * ## 硬口径(逐条落位)
 * - **C1 可核读数**:每次调用记 `latencyMs`／`inputTokens`／`outputTokens`;汇总给 `p50`／`p95`;
 * - **C2 可接受判定**:`p95 ≤ 上限` **且** 每次调用 token ≤ 上限;**无上限 ⇒ 判「无法判定」**
 *   (§2:「不给阈值 ⇒ 只能交付读数,不能交付结论」)—— 本文件**没有任何默认阈值**;
 * - **C3 真触发**:失败计数 ≥ 1 **且** 该次记录 `fail → baseline`;
 * - **C4 不误判**:失败**只看端口侧的失败表示**(reject),**不看生成文本内容**;
 * - **C5 负控制**:强制失败必须被报出(由自检提供样本)。
 *
 * ★ **零真实定时器**:时间只来自注入的 `MillisecondSource`(适配层给);
 *   超时策略以**绝对截止时刻**作为数据下传,由适配层执行。
 */
import type { Llm } from '../../ports/llm.js';
import type { MillisecondSource, WiringCallInput, WiringReadings, WiringThresholds } from '../../types/model-wiring.js';
/** 适配层可选提供 token 用量(端口契约里没有该字段 ⇒ 有则读,无则记 `null`,**不估算**)。 */
export interface UsageReporter {
    takeUsage?(): {
        readonly inputTokens: number;
        readonly outputTokens: number;
    } | null;
}
/** **最近秩法**百分位(确定性;`p` 取 0–1)。 */
export declare function percentile(values: readonly number[], p: number): number;
/**
 * 跑一段接线:逐次调用、逐次记录;失败经**熔断乙**(`withFuseB`)退到基线。
 * `thresholds === null` ⇒ 判定只能是 `无法判定`(C2)。
 */
export declare function runWiring(deps: {
    readonly llm: Llm & UsageReporter;
    readonly clock: MillisecondSource;
}, calls: readonly WiringCallInput[], baseline: string, thresholds: WiringThresholds | null): Promise<WiringReadings>;
