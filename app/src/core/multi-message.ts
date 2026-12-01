/**
 * core/multi-message.ts —— 〔R99〕**连发**：分隔记号、提示词约定、拆条（全仓唯一出处）
 *
 * ## 所有者裁定（逐字）
 * 「我只需要她像个人一样，能连发几句话就可以。用户必须等她说完」「让模型自己决定说多少，就像人打字一样，
 *  可以发一条小作文，也可以一条一条发。我们在代码侧实现真实感：一条一条弹出来，按照字数加延迟：越长打字更长。
 *  用对方正在输入提前占位置。」
 *
 * ## 本件的三件事（只此三件，不判断文风、不按长度切）
 * 1. `MULTI_MESSAGE_MARKER`／`MULTI_MESSAGE_RULE`：提示词里那一句约定（两支说话提示词共用这一份字面量：
 *    `core/prompt/render.ts:assembleSpeech` 与 `core/inference-prompt.ts:assembleInferencePrompt`）；
 * 2. `splitMessages`：服务端按记号**拆条**——**条数由模型定**（模型不写记号 ⇒ 整段一条）；
 *    去空段、`N` 超出上限时把**末尾多出来的合并进最后一条**（不丢字）；
 * 3. `joinMessages`：把拆出来的几条合成「一轮那一句话」——落盘／写记忆／期待识别都只吃这一份
 *    ⇒ **一轮只算一次 turn**（条数不增加任何计数）。
 *
 * ## 纪律
 * - **代码不许按长度切**：这里只有「按记号切」与「上限合并」两种动作，没有任何字数阈值；
 * - 记号**不属于正文**：`splitMessages` 的每一条、`joinMessages` 的结果里都不含记号；
 * - 不可打印的空段（全空白）直接丢——不产生空气泡。
 */

/** 分条记号（提示词里那一行只放它；正文里不许出现）。 */
export const MULTI_MESSAGE_MARKER = '[[msg]]';

/** 一轮最多呈现几条（超出把末尾并进最后一条；上限是呈现上限，不是模型的写作上限）。 */
export const MULTI_MESSAGE_MAX = 8;

/**
 * 提示词约定（逐字；两支说话提示词共用）。
 * - 条数与每条长短都归模型；
 * - 不写记号 ⇒ 整段算一条；
 * - 正文里不许出现记号（它只是分隔符）。
 */
export const MULTI_MESSAGE_RULE = [
  `你也可以把这一轮的话分成几条连着发（像人连着发几条消息）。要分条，就在两条之间单独放一行 ${MULTI_MESSAGE_MARKER}——那一行只放这个记号，前后不写别的内容。`,
  '发几条、每条多长都由你自己定：一条小作文也行，分成几条也行。不想分条就完全不写这个记号，整段算一条。',
  `正文里永远不要出现 ${MULTI_MESSAGE_MARKER}（它只是分条记号，不是内容）。`,
].join('\n');

/** 记号的出现处（字面量转义；拆条只认它）。 */
const MARKER_PATTERN = /\[\[msg\]\]/gu;

/** 纯空白段（拆条后丢掉；不产生空气泡）。 */
const isBlank = (text: string): boolean => text.trim() === '';

/**
 * 按记号拆条。
 * - 不写记号 ⇒ `[整段]`（去首尾空白；空串 ⇒ `[]`）；
 * - 去空段；
 * - 超过 `max` 条 ⇒ 前 `max-1` 条原样，**余下全部并进第 `max` 条**（换行相接，不丢字）。
 */
export function splitMessages(text: string, max: number = MULTI_MESSAGE_MAX): readonly string[] {
  const limit = Number.isFinite(max) && max >= 1 ? Math.floor(max) : MULTI_MESSAGE_MAX;
  const raw = text.split(MARKER_PATTERN).map((part) => part.trim()).filter((part) => !isBlank(part));
  if (raw.length === 0) return Object.freeze([]);
  if (raw.length <= limit) return Object.freeze(raw);
  const head = raw.slice(0, limit - 1);
  const tail = raw.slice(limit - 1).join('\n');
  return Object.freeze([...head, tail]);
}

/** 拆出来的几条 ⇒ 一轮那一句话（落盘／记忆／期待只吃这一份；无记号时与原文相同）。 */
export function joinMessages(messages: readonly string[]): string {
  return messages.map((message) => message.trim()).filter((message) => !isBlank(message)).join('\n');
}
