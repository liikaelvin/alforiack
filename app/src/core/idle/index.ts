/**
 * core/idle —— **自主行动的循环 ＋ 查期待**（B-27；B-33 改口：上限＝候选数、日记三条件）
 *
 * - `spec.ts`：提示词 v2 **逐字**（由 `team/spec-idle-loop.md` 生成，禁手改）；
 * - `limits.ts`：记号与两条批数（3 条／200 字／`origin:'idle'`；旧的「上限 4 次」已废止并留档）；
 * - `behaviors.ts`【B-33】：两个行为（message／diary）的候选与条件、**上限＝候选数**、日记三条件的前两条；
 * - `gate.ts`：旧的「空闲到多少秒」判定（B-33 起**自主行动不再用它**——时机改由状态腿决定，见 `core/self-act.ts`）；
 * - `reply.ts`：她那句 JSON 的解析与校验；
 * - `cycle.ts`：循环本体（回顾 → 候选清单 → 做一件 → 只问还没做的那几个，上限＝候选数）；
 * - `prompt.ts`：**空闲提示词＝总提示词，只换"用户原话"那一格**（B-28；复用 `renderPrompt` 的说话路）；
 * - `expectation-tool.ts`：「查期待」只读口（不给维名／数值／计票）；
 * - `materials.ts`：「已有材料」块（回顾结果 ＋ 工具声明）。
 *
 * 本目录**不碰盘、不调模型**：读写口都在装配侧（`adapters/idle-wire.ts`）。
 */
export { IDLE_INSTRUCTION, IDLE_SPEC_RULE, IDLE_SPEC_SOURCE, IDLE_FOLLOW_UP } from './spec.js';
export {
  IDLE_ACTIONS, IDLE_DIARY_MAX_CHARS, IDLE_MAX_ITERATIONS_RETIRED, IDLE_MAX_MESSAGES, IDLE_ORIGIN, IDLE_REPLY_JSON_SHAPE,
} from './limits.js';
export type { IdleAction } from './limits.js';
export {
  DAY_PARTS, SELF_ACT_BEHAVIORS, behaviorCandidatesOf, behaviorCapOf, behaviorLabelOf, dayPartOf, localDayKeyOf, localHourOf,
  parseSelfActBehaviorConfig, remainingCandidatesBlock, selfActCapRefusalOf,
} from './behaviors.js';
export type {
  BehaviorAvailabilityInput, BehaviorCandidates, BehaviorVerdict, DayPart, SelfActBehavior, SelfActBehaviorConfig,
} from './behaviors.js';
export { idleGate } from './gate.js';
export type { IdleGateInput, IdleGateReading } from './gate.js';
export { parseIdleReply } from './reply.js';
export type { IdleParseResult, IdleReply } from './reply.js';
export { IDLE_MAX_REVIEW_ROUNDS, idleCycleSummary, idlePromptOf, runIdleCycle } from './cycle.js';
export type {
  IdleCycleDeps, IdleCycleResult, IdleIteration, IdlePrompt, IdlePromptKind, IdleRefusal, IdleStopReason,
} from './cycle.js';
export {
  IDLE_SPEECH_HEAD_LINES, idleSpeechFactoryOf, idleSpeechOf, idleSpeechPairOf,
} from './prompt.js';
export type { IdleSpeechFrame, IdleSpeechPair } from './prompt.js';
export {
  EXPECTATION_EMPTY_TEXT, EXPECTATION_REQUEST_FORM, EXPECTATION_TOOL_ID, EXPECTATION_TOOL_LABEL,
  expectationToolDeclaration, formatDueUtc, lookupExpectations, missingLedgerLookup, parseExpectationLookups,
  pendingExpectationsOf, weightDots,
} from './expectation-tool.js';
export type { ExpectationLookup, ExpectationRow, PendingExpectationRow } from './expectation-tool.js';
export { IDLE_EXPECTATION_NOTHING, IDLE_MATERIALS_TITLE, IDLE_NOTHING_RECALLED, idleMaterialsOf } from './materials.js';
export type { IdleReviewBlock } from './materials.js';
