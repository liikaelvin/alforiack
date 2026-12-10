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

import { withFuseB } from '../fuse.js';
import type { Llm } from '../../ports/llm.js';
import type { CallRecord, MillisecondSource, WiringCallInput, WiringReadings, WiringThresholds } from '../../types/model-wiring.js';

/** 适配层可选提供 token 用量(端口契约里没有该字段 ⇒ 有则读,无则记 `null`,**不估算**)。 */
export interface UsageReporter {
  takeUsage?(): { readonly inputTokens: number; readonly outputTokens: number } | null;
}

/** **最近秩法**百分位(确定性;`p` 取 0–1)。 */
export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) {
    throw new Error('百分位需要至少一个样本(R9)');
  }
  const sorted = [...values].sort((left, right) => left - right);
  const rank = Math.max(1, Math.ceil(p * sorted.length));
  return sorted[rank - 1];
}

/**
 * 跑一段接线:逐次调用、逐次记录;失败经**熔断乙**(`withFuseB`)退到基线。
 * `thresholds === null` ⇒ 判定只能是 `无法判定`(C2)。
 */
export async function runWiring(
  deps: { readonly llm: Llm & UsageReporter; readonly clock: MillisecondSource },
  calls: readonly WiringCallInput[],
  baseline: string,
  thresholds: WiringThresholds | null,
): Promise<WiringReadings> {
  if (calls.length === 0) {
    throw new Error('接线调用数为 0 —— 拒绝继续(R9)');
  }
  const records: CallRecord[] = [];
  for (const call of calls) {
    const startedAt = deps.clock.nowMilliseconds();
    const outcome = await withFuseB(async () => {
      const response = await deps.llm.complete({
        system: call.request.system,
        messages: [{ role: 'user', content: call.request.user }],
        deadline: { __kind: 'timestamp', epochSeconds: call.request.deadlineEpochSeconds },
      });
      return response;
    }, baseline);
    const endedAt = deps.clock.nowMilliseconds();
    const usage = deps.llm.takeUsage?.() ?? null;
    records.push({
      id: call.id,
      latencyMs: endedAt - startedAt,
      inputTokens: usage === null ? null : usage.inputTokens,
      outputTokens: usage === null ? null : usage.outputTokens,
      failed: outcome.tripped,
      failureReason: outcome.tripped ? outcome.reason : '',
      usedBaseline: outcome.usedBaseline,
    });
  }

  const latencies = records.map((record) => record.latencyMs);
  const failureCount = records.filter((record) => record.failed).length;
  const baselineFallbacks = records.filter((record) => record.usedBaseline).map((record) => record.id);
  const tokenReadingsComplete = records.every((record) => record.inputTokens !== null && record.outputTokens !== null);
  const totalInputTokens = records.reduce((acc, record) => acc + (record.inputTokens ?? 0), 0);
  const totalOutputTokens = records.reduce((acc, record) => acc + (record.outputTokens ?? 0), 0);

  const reasons: string[] = [];
  let status: WiringReadings['verdict']['status'];
  if (thresholds === null) {
    status = '无法判定';
    reasons.push('**未给阈值** ⇒ 按 spec §2 只能交付读数、不得宣布"可接受"(阈值文档未载,须由夹具或所有者给)');
  } else if (!tokenReadingsComplete) {
    status = '无法判定';
    reasons.push('token 读数不全(端口未提供用量)⇒ 无法判"每次调用成本"');
  } else {
    const p95 = percentile(latencies, 0.95);
    const latencyOk = p95 <= thresholds.p95LatencyMsMax;
    reasons.push(`p95=${p95}ms(上限 ${thresholds.p95LatencyMsMax})`);
    if (!latencyOk) {
      status = '不通过';
    } else if (thresholds.criteria === 'latency-only') {
      // ★ **本地那套:只判延迟**(单条件)。本地**不产生成本**是事实 ⇒ 判定式无成本项;
      //   **不得**因"成本未载"把整条锁成「无法判定」(那样等于自己给自己上锁)。
      status = '通过';
      reasons.push('本地那套**只判延迟**(本地不产生成本 ⇒ 判定式无成本项)');
    } else if (thresholds.tokensPerCallMax === null) {
      // **API 那套＝延迟 ＋ 成本**;成本上限未载 ⇒ 该项无法判定 ⇒ 整条不得宣布通过。
      status = '无法判定';
      reasons.push('API 那套需「延迟 ＋ 成本」,但**每次调用成本上限未载** ⇒ 该项无法判定 ⇒ 整条不得宣布"通过"');
    } else {
      const maxTokensPerCall = Math.max(...records.map((record) => (record.inputTokens ?? 0) + (record.outputTokens ?? 0)));
      status = maxTokensPerCall <= thresholds.tokensPerCallMax ? '通过' : '不通过';
      reasons.push(`单次 token 峰值=${maxTokensPerCall}(上限 ${thresholds.tokensPerCallMax})`);
    }
  }

  return {
    n: records.length,
    calls: records,
    failureCount,
    baselineFallbacks,
    p50LatencyMs: percentile(latencies, 0.5),
    p95LatencyMs: percentile(latencies, 0.95),
    totalInputTokens,
    totalOutputTokens,
    tokenReadingsComplete,
    verdict: { status, reasons, thresholds },
  };
}
