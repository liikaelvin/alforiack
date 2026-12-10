/**
 * core/act-llm.ts —— **低置信句子的模型兜底判行**（级联的第二级）
 *
 * 所有者 2026-12-05 判定：
 * - 「规则不可用：主语变了，宾语变了，承前省略都没招。」
 * - 「LLM 是绝对可以胜任这项工作的。但是：成本和延迟都是很大的一笔账，所以我考虑了本地化。」
 *
 * 所以这一级**不是每轮都跑**：只由调用方在本地判定**拿不准**（`actMargin` 小于阈值）时才调，
 * 一次一句话、一个很短的分类回答。大部分句子仍走本地线性模型（0 ms、零成本）。
 *
 * 纪律：
 * - 只做分类，不做台词（system 明确「只输出 JSON」）；
 * - 解析失败／模型不出合法行为 ⇒ **抛错点名**（调用方据此回退本地判定并记 gap，不静默当「平」）；
 * - 不给「上下文」时不编造（上下文只在给了才进 prompt）。
 */
import type { Llm } from '../ports/llm.js';
import type { Timestamp } from '../types/time.js';

import { ACT_IDS, CERTAINTY_IDS, EMOTION_IDS, FORCE_IDS, type ActId, type CertaintyId, type EmotionId, type ForceId } from './act-judge.js';

/**
 * 兜底判行的接口（只给句子、可选上下文与**绝对截止时刻**）。
 *
 * 〔2026-12-07 修〕改前这里传的是 `timeoutMs: 8000`，而 `LlmRequest.deadline` 的契约是
 * **绝对时刻**（`{__kind:'timestamp', epochSeconds}`）——适配器读 `epochSeconds` 得到 `undefined`
 * ⇒ `NaN * 1000` ⇒ 定时器拿到 NaN（Node 警告 `TimeoutNaNWarning`）⇒ 每次调用都在 1–3ms 内
 * 被判「已到截止时刻」。于是模型判行**从来没成功过**，每轮都静默回退本地。
 */
export interface ActLlmOptions {
  /** 绝对截止时刻（宿主给）；不给 ⇒ 本调用直接抛，调用方按失败回退本地并在 gap 里说明。 */
  readonly deadline?: Timestamp;
  /** 上一句（用户或她），用于处理承前省略；不给就不进 prompt。 */
  readonly context?: string;
}

/** 兜底判行的结果（四项；模型没给的项保持 `undefined`，由调用方决定沿用哪一份）。 */
export interface ActLlmVerdict {
  readonly act: ActId;
  readonly force?: ForceId;
  readonly certainty?: CertaintyId;
  readonly emotion?: EmotionId;
  /** 模型原文（读数用）。 */
  readonly raw: string;
}

const SYSTEM = [
  '你只做一件事：判断「用户这一句」在对话里属于七种行为中的哪一种。',
  '七种行为：',
  '- 露：表露自己的心情、经历、感受（诉苦、分享、撒娇式自述）',
  '- 给：给出/关心/赞美/安慰对方',
  '- 要：向对方要东西、要回应、要安慰、要陪伴',
  '- 挡：拒绝、拉开距离、不让靠近、划清界限',
  '- 攻：指责、攻击、挑衅、逼问、发火',
  '- 退：退让、回避、害怕、道歉、想离开',
  '- 平：日常陈述，不含以上意图',
  '另外判断：力度（轻/中/重）、确定性（确定/试探）、表达情绪（无/喜/悲/怒/惧/厌/惊）。',
  '只输出一行 JSON，不要解释、不要台词：',
  '{"act":"露|给|要|挡|攻|退|平","force":"轻|中|重","certainty":"确定|试探","emotion":"无|喜|悲|怒|惧|厌|惊"}',
].join('\n');

/** 从模型回复里抽出 JSON（容忍前后有废话）。 */
function jsonOf(raw: string): Record<string, unknown> | null {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const parsed: unknown = JSON.parse(raw.slice(start, end + 1));
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? parsed as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

const membership = <T extends string>(value: unknown, allowed: readonly T[]): T | undefined =>
  (typeof value === 'string' && (allowed as readonly string[]).includes(value) ? value as T : undefined);

/**
 * 调一次模型做判行（级联第二级）。
 *
 * @throws 模型没回合法 JSON／没给出合法 `act` ⇒ 抛（调用方回退本地并记 gap）。
 */
export async function judgeActByLlm(sentence: string, llm: Llm, options: ActLlmOptions = {}): Promise<ActLlmVerdict> {
  const text = sentence.trim();
  if (text === '') throw new Error('[act-llm] 句子为空');
  /* `LlmRequest` 的形状：`system` 是**顶层字段**（不是 messages[0]），messages 只放对话。 */
  const requestBase = {
    system: SYSTEM + (options.context === undefined || options.context.trim() === ''
      ? ''
      : `\n\n上一句（用于理解承前省略，不要判断它）：${options.context.trim()}`),
    messages: [{ role: 'user' as const, content: text }],
    maxTokens: 64,
    temperature: 0,
  };
  if (options.deadline === undefined) throw new Error('[act-llm] 缺绝对截止时刻（调用方须给 deadline）⇒ 本次不调模型判行');
  const request = { ...requestBase, deadline: options.deadline };
  const raw = await llm.complete(request as never);
  const parsed = jsonOf(raw);
  if (parsed === null) throw new Error(`[act-llm] 模型回复里没有 JSON：${JSON.stringify(raw.slice(0, 120))}`);
  const act = membership(parsed['act'], ACT_IDS);
  if (act === undefined) throw new Error(`[act-llm] 模型没给出合法 act（读到 ${JSON.stringify(parsed['act'])}，合法：${ACT_IDS.join('／')}）`);
  return Object.freeze({
    act,
    ...(membership(parsed['force'], FORCE_IDS) === undefined ? {} : { force: membership(parsed['force'], FORCE_IDS) }),
    ...(membership(parsed['certainty'], CERTAINTY_IDS) === undefined ? {} : { certainty: membership(parsed['certainty'], CERTAINTY_IDS) }),
    ...(membership(parsed['emotion'], EMOTION_IDS) === undefined ? {} : { emotion: membership(parsed['emotion'], EMOTION_IDS) }),
    raw,
  });
}

/** 本地判定「拿不准」的阈值（第一名与第二名分差小于它 ⇒ 交给模型）。可按实测调。 */
export const ACT_MARGIN_THRESHOLD = 0.5;

/**
 * **判行模式**（所有者 2026-12-05）：
 * > 「留着，但是先注释掉，用回退链直接走 LLM。等后面数据攒起来了，我们训练。」
 *
 * - `'llm'`（**当前默认**）：每句直接走模型判行；本地线性模型只作失败回退。
 * - `'cascade'`：本地先判，拿不准或判「平」才问模型（省调用，但本地判错过「倾诉」类，
 *   见 `_tmp` 重训实验：字级 54%、词级 64%，核心样例仍错）。
 * - `'local'`：只用本地（零成本，仅供对比／缺模型时）。
 */
export type ActJudgeMode = 'llm' | 'cascade' | 'local';

/** 当前生效的判行模式（改这里一处；级联代码保留，等数据攒够再切回）。 */
export const ACT_JUDGE_MODE: ActJudgeMode = 'llm';
