/**
 * core/refusal.ts —— **拒答标识**（⑤，纯函数）
 *
 * 出处：DeepSeek API「构建 Chatbot」的模型内容安全与 `chat-demo` 的处理方式——
 * 命中后 `stop_reason: "refusal"`，**界面用你自己的拒答文案替换已展示的回答**
 * （`chat-demo` 读的是 `message_delta` 里的 `stop_reason`）。
 *
 * 我们走 OpenAI 兼容口，对应字段是 `choices[0].finish_reason`（`content_filter` 等）——
 * 本件只做**判据**：把服务端给的原因翻成"要不要替换、替换成什么"；读回执、改文案是适配层的事。
 *
 * 纪律：
 * - 不读时钟、不读盘；文案可注入（产品口径不写死在这里）；
 * - **只认服务端的原因**，不靠关键词猜"这句话像不像拒答"（猜错的代价是把她正常的话吞掉）；
 * - 原因不认识 ⇒ `refused:false` 并留原文，不假装是拒答。
 */

/** 服务端可能给的拒答类原因（OpenAI 兼容口与 DeepSeek 两套都收）。 */
const REFUSAL_REASONS = new Set([
  'refusal',
  'content_filter',
  'safety',
  'safety_blocked',
  'blocked',
]);

/** 默认提示语（**不是她的话**：要写明是服务商那头拦下的，她根本没看到）。 */
import { REFUSAL_ONE_SENTENCE } from './protection/refusal-visibility.js';

/**
 * 默认提示语：**沿用次元壁那一句**（世界系统.md L841，一字不改）。
 *
 * 所有者口径（2026-11-27）：安全层是「所有保护角色与用户的机制」的统称；
 * **被模型供应商安全审查拦住，在本设计里就算被次元壁拦住** —— 两者是同一份逻辑，
 * 所以对外只出现一句，不另造「服务商拒绝」这种第三类文案。
 */
export const DEFAULT_REFUSAL_COPY = REFUSAL_ONE_SENTENCE;

export interface RefusalReading {
  readonly refused: boolean;
  /** 命中时该显示的文案；没命中为 `null`。 */
  readonly copy: string | null;
  /** 服务端原样给的原因（没给为 `null`）。 */
  readonly reason: string | null;
}

/** 判一条回执是不是拒答。 */
export function readRefusal(input: { readonly finishReason?: string | null; readonly copy?: string }, ): RefusalReading {
  const reason = typeof input.finishReason === 'string' && input.finishReason.trim() !== '' ? input.finishReason.trim().toLowerCase() : null;
  if (reason === null) return { refused: false, copy: null, reason: null };
  if (!REFUSAL_REASONS.has(reason)) return { refused: false, copy: null, reason };
  const copy = typeof input.copy === 'string' && input.copy.trim() !== '' ? input.copy.trim() : DEFAULT_REFUSAL_COPY;
  return { refused: true, copy, reason };
}

/** 把已展示的回答换成拒答文案（命中时）；没命中原样返回。 */
export function applyRefusal(text: string, reading: RefusalReading): string {
  return reading.refused && reading.copy !== null ? reading.copy : text;
}
