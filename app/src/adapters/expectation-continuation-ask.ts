/**
 * adapters/expectation-continuation-ask.ts —— 期待续判的「问一次／问几次」：**带原因重问**
 *
 * 所有者 2026-12-09：「维护＝能读、能改已有内容……另外的都需要反馈或者多步。」
 * 改前：`judgeContinuationSegment` 里 `parseContinuationAnswerOf` 一抛就直接上抛，
 * 靠 charter 层重跑整步——**重跑不带原因**，模型看不到自己错在哪。
 * 现在：拒了就把「哪一条不合法／证据 ref 不在材料里」原样带回去，只让它改那一条（≤3 次）。
 *
 * 抽成独立件：`judgeContinuationSegment` 本身已接近 80 行线。
 */
import type { Llm } from '../ports/llm.js';
import type { Timestamp } from '../types/time.js';
import type { LlmMessage } from '../types/llm.js';
import { parseContinuationAnswerOf, type ContinuationAnswer } from '../core/memory/expectation-continuation.js';

/** 期待续判最多问几次（首次 ＋ 2 次带原因重问）。 */
export const CONTINUATION_MAX_ATTEMPTS = 3;

export interface ContinuationAskInput {
  readonly llm: Llm;
  readonly system: string;
  readonly messages: readonly LlmMessage[];
  readonly deadline: Timestamp;
  /** 材料里出现过的 ref（证据闸：模型给的 refs 必须落在这里）。 */
  readonly allowedRefs: readonly string[];
  /** 解析器（由调用方给，本件不反向 import 调用方的装配）。 */
  readonly parse?: (raw: string) => ContinuationAnswer;
}

export interface ContinuationAskResult {
  readonly raw: string;
  readonly answer: ContinuationAnswer | null;
  readonly calls: number;
  /** 非 null ⇒ 这一轮最终没拿到可用答案（原因含最后一次的拒因）。 */
  readonly error: string | null;
}

/** 答案里所有 ref（链的 refs、新事件的 refs、闭合链的 refs）。 */
function refsOfAnswer(answer: ContinuationAnswer): readonly string[] {
  const out: string[] = [];
  const chains = Array.isArray(answer.chains) ? answer.chains : [];
  for (const chain of chains) {
    if (Array.isArray(chain.refs)) out.push(...chain.refs);
  }
  const events = Array.isArray(answer.newEvents) ? answer.newEvents : [];
  for (const event of events) if (Array.isArray(event.refs)) out.push(...event.refs);
  return out;
}

function retryMessageOf(reason: string, allowedRefs: readonly string[]): string {
  return [
    '【上一轮被拒的原因】',
    reason,
    '【材料里可引用的 ref（只能从这里取）】',
    allowedRefs.length === 0 ? '（这一段没有可用 ref ⇒ 不要写 refs）' : allowedRefs.join('、'),
    '按上面那条原因改一次，仍然只输出那一个 JSON 对象。',
  ].join('\n');
}

/**
 * 问一次；不合格就带原因再问（≤{@link CONTINUATION_MAX_ATTEMPTS} 次）。
 * 两道闸：① 解析不过；② 解析过了但 **refs 里有材料里没有的**（证据必须能回源）。
 */
export async function askContinuationOf(input: ContinuationAskInput): Promise<ContinuationAskResult> {
  const parse = input.parse ?? parseContinuationAnswerOf;
  const known = new Set(input.allowedRefs);
  let lastReason = '';
  let raw = '';
  for (let attempt = 1; attempt <= CONTINUATION_MAX_ATTEMPTS; attempt += 1) {
    const messages = lastReason === ''
      ? input.messages
      : [...input.messages, { role: 'user' as const, content: retryMessageOf(lastReason, input.allowedRefs) }];
    try {
      raw = await input.llm.complete({ system: input.system, messages, deadline: input.deadline });
    } catch (error) {
      return { raw, answer: null, calls: attempt, error: `模型调用失败：${error instanceof Error ? error.message : String(error)}` };
    }
    let answer: ContinuationAnswer;
    try {
      answer = parse(raw);
    } catch (error) {
      lastReason = `形状不合：${error instanceof Error ? error.message : String(error)}`;
      continue;
    }
    const unknown = refsOfAnswer(answer).filter((ref) => !known.has(ref));
    if (unknown.length > 0) {
      lastReason = `refs 里引用了材料里不存在的 ref：${[...new Set(unknown)].join('、')}`;
      continue;
    }
    return { raw, answer, calls: attempt, error: null };
  }
  return { raw, answer: null, calls: CONTINUATION_MAX_ATTEMPTS, error: `${String(CONTINUATION_MAX_ATTEMPTS)} 次都没过：${lastReason}` };
}