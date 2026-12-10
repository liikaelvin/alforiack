/**
 * adapters/belief-decide.ts —— 一次信念判定：**调模型 → 解析 → 引用闸 → 落地**，带原因重问
 *
 * 从 `belief-wire.ts:runBeliefRound` 的循环体抽出（那个函数已登记 95 行，就地加行必触棘轮）。
 *
 * 所有者 2026-12-09：「维护＝能读、能改已有内容……另外的都需要反馈或者多步。」
 * 改前：模型给什么就用什么，`supports`／`counters` 只校验「是非空字符串」——
 * 而面内选举正是按 `supports − counters` 排的，凭空写几个 ref 就能把一条信念顶成核心。
 * 现在：
 * 1. **引用闸**：`supports`／`counters` 里的 ref 必须出现在本桩材料里（材料每条带 ref）；引用不存在的 ⇒ 整条拒；
 * 2. **带原因重问**：拒了就把「哪几个 ref 不在材料里／哪里不合形状」原样带回去，让她只改那一条（≤3 次）；
 * 3. 仍然不过 ⇒ 记 `errors`（不静默、不兜底成 keep）。
 */
import type { BeliefDecision, BeliefMemo, BeliefStore, BeliefApplyReading } from '../core/memory/belief.js';
import { applyBelief, beliefMemoOf } from '../core/memory/belief.js';
import { unknownRefsOf } from '../core/memory/belief-material.js';
import { renderBeliefPromptOf } from './belief-prompt.js';
import type { BeliefRequest } from './belief-wire.js';
import type { Llm } from '../ports/llm.js';
import type { Timestamp } from '../types/time.js';
import type { BeliefParams } from '../core/memory/belief.js';

/** 单桩判定最多问几次（首次 ＋ 2 次带原因重问）。 */
export const BELIEF_MAX_ATTEMPTS = 3;

export interface BeliefDecideInput {
  readonly llm: Llm;
  readonly request: BeliefRequest;
  readonly store: BeliefStore;
  readonly params: BeliefParams;
  readonly at: number;
  readonly deadline: Timestamp;
  /** 桩 → 面（缺 ⇒ 空串；面由调用方给，本件不读盘）。 */
  readonly faceOf: (peg: string) => string;
  /** 解析器由调用方给（`belief-wire.ts` 的 `parseBeliefDecisionOf`）——本件不反向 import，避免环。 */
  readonly parse: (raw: string) => BeliefDecision;
}

export interface BeliefDecideResult {
  readonly store: BeliefStore;
  readonly calls: number;
  readonly promptSize: { readonly systemChars: number; readonly userChars: number };
  readonly applied: BeliefApplyReading | null;
  /** 非 null ⇒ 这一桩最终没落地（原因原样，含最后一次的拒因）。 */
  readonly error: string | null;
}

/** 把「上一轮被拒的原因」拼成追加的一轮用户消息（只带原因与可用 ref，不重发整份材料）。 */
function retryMessageOf(reason: string, allowedRefs: readonly string[]): string {
  return [
    '【上一轮被拒的原因】',
    reason,
    '【本桩材料里可作支撑／反对的 ref（只能从这里取，别的一律不认）】',
    allowedRefs.length === 0 ? '（这一桩没有带原文的条目 ⇒ 不要写 supports／counters）' : allowedRefs.join('、'),
    '按上面那条原因改一次，仍然只输出那一个 JSON 对象。',
  ].join('\n');
}

export async function decideBeliefOf(input: BeliefDecideInput): Promise<BeliefDecideResult> {
  const prompt = renderBeliefPromptOf(input.request.material, input.request.current);
  const promptSize = {
    systemChars: prompt.system.length,
    userChars: prompt.messages.map((message) => message.content).join('').length,
  };
  const allowedRefs = input.request.material.entries.map((entry) => entry.ref);
  let lastReason = '';
  let calls = 0;
  for (let attempt = 1; attempt <= BELIEF_MAX_ATTEMPTS; attempt += 1) {
    const messages = lastReason === ''
      ? prompt.messages
      : [...prompt.messages, { role: 'user' as const, content: retryMessageOf(lastReason, allowedRefs) }];
    calls += 1;
    let raw: string;
    try {
      raw = await input.llm.complete({ system: prompt.system, messages, deadline: input.deadline });
    } catch (error) {
      return { store: input.store, calls, promptSize, applied: null, error: `模型调用失败：${error instanceof Error ? error.message : String(error)}` };
    }
    let decision: BeliefDecision;
    try {
      decision = input.parse(raw);
    } catch (error) {
      lastReason = `形状不合：${error instanceof Error ? error.message : String(error)}`;
      continue;
    }
    /* 引用闸：材料里没有的 ref 一律不认（否则分数可以被凭空写高）。 */
    const unknown = unknownRefsOf({
      refs: (decision as { refs?: readonly string[] }).refs ?? [],
      counters: (decision as { counters?: readonly string[] }).counters ?? [],
    }, input.request.material);
    if (unknown.length > 0) {
      lastReason = `refs／counters 里引用了材料里不存在的 ref：${unknown.join('、')}`;
      continue;
    }
    try {
      const memo: BeliefMemo = beliefMemoOf({ pegId: input.request.peg, entries: input.request.material.entries, chains: input.request.material.chains, params: input.params, at: input.at });
      const applied = applyBelief(input.store, { peg: input.request.peg, face: input.faceOf(input.request.peg), decision, at: input.at, memo });
      return { store: applied.store, calls, promptSize, applied: applied.reading, error: null };
    } catch (error) {
      lastReason = `判定落地失败：${error instanceof Error ? error.message : String(error)}`;
    }
  }
  return { store: input.store, calls, promptSize, applied: null, error: `${String(BELIEF_MAX_ATTEMPTS)} 次都没过：${lastReason}` };
}